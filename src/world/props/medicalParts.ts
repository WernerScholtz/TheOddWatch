import * as THREE from 'three';
import { type BatchName, type GlowMode, M, type Matter } from '../stage/matter';
import { type Model, type Pose, type V3, arc, prop } from '../stage/model';
import { FONT, type PrintRef, print, text } from '../stage/prints';

/** Parts bin for the hospital, the laboratory and the sleeping decks. Nothing here is a prop on its own. */

export type V2 = [number, number];

/** Enamel white as old hospitals have it, and the colours that go with it */
export const WARD = {
  enamel: 0xa9aba4,
  cream: 0xaaa48f,
  mint: 0x7f9a8c,
  sheet: 0xa8aca8,
  chrome: 0x9ea3a5,
  frame: 0x868c8d,
  vinyl: 0x3f6470,
  frost: 0xb4c6cf,
  dark: 0x24282b,
} as const;

/** One contour of a pill shell: [radius, z], and where the opening differs from the outside also [.., half, lift] */
export type PillRow = [r: number, z: number, half?: number, lift?: number];

/**
 * Shell of a pill shape standing upright in X, Y: `rows` run from the back over the front and into the opening, so
 * the skin faces outwards all the way. Repeat a row for a sharp crease. `puff` pushes single points out, for quilting.
 */
export function pillShell(m: Model, half: number, rows: PillRow[], mat: Matter, opts: Pose & { ends?: number; sides?: number; puff?: (i: number, j: number) => number } = {}): void {
  const ends = opts.ends ?? 9;
  const sides = opts.sides ?? 1;
  const n = 2 * (ends + sides);
  /** Direction from the middle line, and where on that line: 1 = its top, -1 = its bottom */
  const line = Array.from({ length: n }, (_, i) => {
    const k = i % (ends + sides);
    const s = i < ends + sides ? 1 : -1;
    const a = Math.min(1, k / ends) * Math.PI;
    return { x: s * Math.cos(a), y: s * Math.sin(a), c: s * (k <= ends ? 1 : 1 - (2 * (k - ends)) / sides) };
  });
  m.surface(
    n,
    rows.length - 1,
    (u, v) => {
      const i = Math.round(u * n) % n;
      const j = Math.round(v * (rows.length - 1));
      const p = line[i];
      const [r0, z, h = half, lift = 0] = rows[j];
      const r = r0 + (opts.puff?.(i, j) ?? 0);
      return [p.x * r, p.c * h + lift + p.y * r, z];
    },
    mat,
    { ...opts, closeU: true }
  );
}

/** Filled pill facing +Z, bulging by `rise` in the middle: domed glass, a mattress, a lamp lens */
export function pillDome(m: Model, half: number, r: number, rise: number, mat: Matter, opts: Pose & { ends?: number; sides?: number; rings?: number } = {}): void {
  const rings = opts.rings ?? 4;
  // From the rim to the middle line; the last ring collapses onto it
  const rows = Array.from({ length: rings + 1 }, (_, i): PillRow => {
    const a = (i / rings) * (Math.PI / 2);
    return [r * Math.cos(a), rise * Math.sin(a)];
  });
  pillShell(m, half, rows, mat, { ends: 9, ...opts });
}

/** Runs a builder and then repaints the vertices it made: `paint` gets the position and returns a colour factor */
export function repaint(m: Model, batch: BatchName, build: () => void, paint: (x: number, y: number, z: number) => V3 | null): void {
  const g = m.parts[batch];
  const from = g.verts;
  build();
  for (let i = from; i < g.verts; i++) {
    const f = paint(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]);
    if (f) for (let k = 0; k < 3; k++) g.tint[i * 4 + k] = Math.max(0, Math.min(255, g.tint[i * 4 + k] * Math.sqrt(f[k])));
  }
}

/** Runs a builder that makes glass, then sets the opacity of every vertex: frost that creeps in from a rim */
export function frosted(m: Model, build: () => void, opacity: (x: number, y: number, z: number) => number): void {
  const g = m.parts.glass;
  const from = g.verts;
  build();
  for (let i = from; i < g.verts; i++) g.surf[i * 4 + 2] = Math.round(255 * Math.max(0, Math.min(0.94, opacity(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]))));
}

/** Sticks one cell of a sheet of many small pictures: `cols` x `rows` cells, counted from the top left */
export function cellPrint(m: Model, ref: PrintRef, cols: number, rows: number, cell: number, w: number, h: number, pose: Pose & { glow?: number; tint?: THREE.ColorRepresentation } = {}): void {
  const g = m.parts[(pose.glow ?? 0) > 0 ? 'solid' : 'decal'];
  const from = g.verts;
  m.print(ref, w, h, pose);
  const c = cell % cols;
  const r = Math.floor(cell / cols) % rows;
  const pad = 0.012;
  for (let i = from; i < g.verts; i++) {
    g.uv[i * 2] = (c + pad + g.uv[i * 2] * (1 - pad * 2)) / cols;
    g.uv[i * 2 + 1] = 1 - (r + 1 - pad - g.uv[i * 2 + 1] * (1 - pad * 2)) / rows;
  }
}

/** Swivel castor, `r` the wheel; its top plate is at y = `r` * 2.5 */
export const castor = prop((m, r: number) => {
  m.cyl(r, r * 0.55, M.rubber(0x2a2c2e, { wear: 0.8 }), { at: [r * 0.275, r, -r * 0.35], rot: [0, 0, 90], sides: 12, bevel: r * 0.2 });
  m.cyl(r * 0.45, r * 0.62, M.steel(WARD.chrome), { at: [r * 0.31, r, -r * 0.35], rot: [0, 0, 90], sides: 8, bevel: 0.002 });
  for (const s of [-1, 1]) m.box(r * 0.14, r * 1.35, r * 0.9, M.steel(WARD.frame), { at: [s * r * 0.45, r * 0.85, -r * 0.2], rot: [-14, 0, 0], bevel: 0.002 });
  m.box(r * 1.15, r * 0.22, r * 1.15, M.steel(WARD.frame), { at: [0, r * 2.14, 0], bevel: 0.002 });
  m.cyl(r * 0.28, r * 0.2, M.steel(WARD.chrome), { at: [0, r * 2.3, 0], sides: 8 });
});

/** Four castors under a rectangle; returns the height of what they carry */
export function onCastors(m: Model, w: number, d: number, r: number): number {
  const turn = [20, -40, 75, 160];
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z], i) => m.add(castor(r), { at: [(x * w) / 2, 0, (z * d) / 2], rot: [0, turn[i], 0] }));
  return r * 2.5;
}

/** Bent rail through points with round corners */
export const rail = (m: Model, points: V3[], r: number, mat: Matter = M.steel(WARD.chrome), corner = 0.06): Model => m.tube(points, r, mat, { corner });

/** D-shaped pull handle on a face at z, along X */
export const pull = (m: Model, x: number, y: number, z: number, w: number, mat: Matter = M.steel(WARD.chrome)): Model =>
  m.tube([[x - w / 2, y, z], [x - w / 2, y, z + 0.03], [x + w / 2, y, z + 0.03], [x + w / 2, y, z]], 0.006, mat, { corner: 0.012 });

/** Gas hose, wire or drip line that hangs between two points */
export const hang = (m: Model, a: V3, b: V3, sag: number, r: number, mat: Matter): Model =>
  m.tube([a, [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25 - sag * 0.75, a[2] * 0.75 + b[2] * 0.25], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75 - sag * 0.75, a[2] * 0.25 + b[2] * 0.75], b], r, mat, { segments: 12 });

/** Small printed label: words in the ship's narrow type on a plate colour */
export const label = (key: string, words: string[], ink = '#23221e', back: string | null = '#cfc9b4', w = 256, h = 96): PrintRef =>
  print(`med-label-${key}`, w, h, (g) => {
    if (back) {
      g.fillStyle = back;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = ink;
      g.globalAlpha = 0.5;
      g.lineWidth = 3;
      g.strokeRect(5, 5, w - 10, h - 10);
      g.globalAlpha = 1;
    }
    const step = (h - 14) / words.length;
    words.forEach((t, i) => text(g, t, w / 2, 7 + step * (i + 0.76), Math.min(step * (i === 0 ? 0.82 : 0.66), 60), ink, { align: 'center', weight: i === 0 ? 700 : 400, maxW: w - 26 }));
  });

/** Note in Patch's crooked block capitals on a scrap of card */
export const patchNote = (key: string, words: string[], w = 256, h = 176, back = '#cbb98e'): PrintRef =>
  print(`med-patch-${key}`, w, h, (g, _w, _h, rnd) => {
    g.fillStyle = back;
    g.beginPath();
    g.moveTo(5, 8);
    g.lineTo(w - 4, 3);
    g.lineTo(w - 7, h - 5);
    g.lineTo(3, h - 9);
    g.fill();
    const step = (h - 26) / words.length;
    words.forEach((t, i) => text(g, t, w / 2 + (rnd() - 0.5) * 8, 14 + step * (i + 0.72), Math.min(step * 0.78, 44), '#26231f', { font: FONT.marker, weight: 400, align: 'center', maxW: w - 34, tilt: (rnd() - 0.5) * 3 }));
    g.fillStyle = 'rgba(230,220,180,0.75)';
    g.fillRect(w / 2 - 34, 0, 68, 18);
  });

/** Outline of a crescent moon round 0,0, open to the right: the sign of the lullaby */
export const crescent = (r: number): V2[] => [...arc(0, 0, r, 52, 308, 16), ...arc(r * 0.44, 0, r * 0.81, 283, 77, 12).slice(1, -1)];

/** Brass that still reads as brass in a hall with little to reflect */
export const brass = (over: Partial<Matter> = {}): Matter => M.polished(0x9f8048, { rough: 0.34, metal: 0.55, wear: 0.4, ...over });

/** Print cut to a pill shape, `half` and `r` as for `pillShell`; it fills the print's middle, corners are lost */
export function pillPrint(m: Model, ref: PrintRef, half: number, r: number, at: V3, opts: { glow?: number; glowMode?: GlowMode; tint?: THREE.ColorRepresentation } = {}): void {
  const g = m.parts[(opts.glow ?? 0) > 0 ? 'solid' : 'decal'];
  const from = g.verts;
  m.print(ref, r * 2, (half + r) * 2, { at, bend: 1e4, ...opts });
  for (let i = from; i < g.verts; i++) {
    const x = (g.uv[i * 2] - 0.5) * 2 * r;
    const y = half + Math.sqrt(Math.max(0, r * r - x * x));
    const s = g.uv[i * 2 + 1] > 0.5 ? 1 : -1;
    g.pos[i * 3 + 1] = at[1] + s * y;
    g.uv[i * 2 + 1] = 0.5 + (s * y) / (2 * (half + r));
  }
}

/** Fine fabric: linen, felt, pyjamas, upholstery. `M.cloth` has a coarse weave and is for knitted things. */
export const linen = (color: THREE.ColorRepresentation, over: Partial<Matter> = {}): Matter => M.paper(color, { rough: 0.95, wear: 0.3, ...over });

/**
 * Cloth laid over a bed of width `w` and top height `y`, from `z0` at the foot to `z1` at the head. It hangs `drop`
 * down both sides, and `front` down the foot. `crumple` 0 is hospital corners, 1 is somebody who overslept.
 */
export function drape(m: Model, w: number, y: number, z0: number, z1: number, drop: number, mat: Matter, opts: { front?: number; crumple?: number; seed?: number; nu?: number; nv?: number } = {}): void {
  const front = opts.front ?? 0;
  const mess = opts.crumple ?? 0;
  const k = opts.seed ?? 1;
  const [nu, nv] = [opts.nu ?? 22, opts.nv ?? 18];
  const full = w / 2 + drop;
  const long = z0 - z1 + front;
  m.surface(
    nu,
    nv,
    (u, v) => {
      const s = (u - 0.5) * 2 * full;
      const t = v * long;
      const over = Math.max(0, Math.abs(s) - w / 2);
      const foot = Math.max(0, front - t);
      const wave = Math.sin(t * 21 + k) * 0.5 + Math.sin(t * 13 + k * 2.3) * 0.5;
      const ruck = mess * (0.02 * Math.sin(s * 19 + t * 11 + k) + 0.028 * Math.abs(Math.sin(t * 9 - s * 7 + k * 1.7)) + 0.012 * Math.sin(s * 41 - t * 23));
      const x = Math.sign(s) * (Math.min(Math.abs(s), w / 2) + 0.006 + Math.min(over, 0.02) + (over > 0 ? 0.014 * wave * Math.min(1, over * 8) : 0));
      const z = z0 - Math.max(0, t - front) + (foot > 0 ? 0.012 + 0.01 * Math.sin(s * 17 + k) * Math.min(1, foot * 8) : 0);
      return [x, y + 0.006 + Math.max(0, ruck) * (over > 0 || foot > 0 ? 0.3 : 1) - Math.max(over, foot) - Math.min(over, foot) * 0.25, z];
    },
    mat,
    { leaf: true, size: [full * 2, long] }
  );
}

/** Pillow lying on y = 0, `w` x `d`; `dent` 0..1 where a head has been */
export const pillow = prop((m, w: number, d: number, dent: number, color: number) => {
  const c = linen(color);
  for (const s of [1, -1]) {
    m.surface(14, 10, (u, v) => {
      const x = (u - 0.5) * 2;
      const z = (v - 0.5) * 2 * s;
      const puff = Math.pow(Math.max(0, (1 - x * x) * (1 - z * z)), 0.4);
      const hole = s > 0 ? dent * 0.06 * Math.exp(-(x * x * 6 + z * z * 5)) : 0;
      return [(x * w * (1 - 0.05 * (1 - Math.abs(z)))) / 2, 0.055 + s * 0.055 * puff - hole, (-z * d * (1 - 0.06 * (1 - Math.abs(x)))) / 2];
    }, c, { size: [w, d] });
  }
});

/** Wire-spoked wheel in the Y, Z plane, centre at the origin, `r` its radius */
export const spokeWheel = prop((m, r: number) => {
  const ring = (rad: number, thick: number, x: number, mat: Matter, sides: number) => m.tube(Array.from({ length: 20 }, (_, i): V3 => [x, Math.cos(i * 0.31416) * rad, Math.sin(i * 0.31416) * rad]), thick, mat, { closed: true, segments: 36, sides });
  ring(r - 0.014, 0.015, 0, M.rubber(0x25282a, { wear: 0.7 }), 7);
  ring(r - 0.032, 0.008, 0, M.steel(WARD.chrome), 5);
  m.cyl(0.026, 0.07, M.steel(WARD.chrome), { at: [0.035, 0, 0], rot: [0, 0, 90], sides: 12 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const b = a + (i % 2 ? 0.35 : -0.35);
    m.tube([[i % 2 ? 0.024 : -0.024, Math.cos(b) * 0.022, Math.sin(b) * 0.022], [0, Math.cos(a) * (r - 0.034), Math.sin(a) * (r - 0.034)]], 0.0016, M.steel(WARD.chrome), { sides: 3 });
  }
});
