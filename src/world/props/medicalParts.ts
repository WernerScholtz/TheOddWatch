import * as THREE from 'three';
import { M, type BatchName, type Matter } from '../stage/matter';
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

/** Points of a pill outline: `half` is half its straight length, `ends` the steps round each end. Counter-clockwise. */
function pillLine(half: number, ends: number): Array<{ cy: number; x: number; y: number }> {
  const out: Array<{ cy: number; x: number; y: number }> = [];
  for (const [cy, from] of [[half, 0], [-half, Math.PI]]) {
    for (let i = 0; i <= ends; i++) {
      const a = from + (i / ends) * Math.PI;
      out.push({ cy, x: Math.cos(a), y: Math.sin(a) });
    }
  }
  return out;
}

/**
 * Shell of a pill shape standing upright in X, Y: `profile` runs from the back over the front and into the opening
 * as [radius, z]. Repeat a point for a sharp crease. `puff` pushes single points out, for quilting.
 */
export function pillShell(m: Model, half: number, profile: V2[], mat: Matter, opts: Pose & { ends?: number; puff?: (i: number, j: number) => number } = {}): void {
  const line = pillLine(half, opts.ends ?? 9);
  const n = line.length;
  m.surface(
    n,
    profile.length - 1,
    (u, v) => {
      const i = Math.round(u * n) % n;
      const j = Math.round(v * (profile.length - 1));
      const p = line[i];
      const r = profile[j][0] + (opts.puff?.(i, j) ?? 0);
      return [p.x * r, p.cy + p.y * r, profile[j][1]];
    },
    mat,
    { ...opts, closeU: true }
  );
}

/** Filled pill facing +Z, bulging by `rise` in the middle: domed glass, a mattress, a lamp lens */
export function pillDome(m: Model, half: number, r: number, rise: number, mat: Matter, opts: Pose & { ends?: number; rings?: number } = {}): void {
  const line = pillLine(half, opts.ends ?? 9);
  const n = line.length;
  const rings = opts.rings ?? 4;
  m.surface(
    n,
    rings,
    (u, v) => {
      const p = line[Math.round(u * n) % n];
      // From the rim to the middle line; the last ring collapses onto it
      const k = Math.cos((v * Math.PI) / 2);
      const s = Math.sin((v * Math.PI) / 2);
      return [p.x * r * k, p.cy + p.y * r * k, rise * s];
    },
    mat,
    { ...opts, closeU: true, size: [n * 0.1, r] }
  );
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
