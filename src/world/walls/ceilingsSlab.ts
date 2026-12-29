import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { blot, print } from '../stage/prints';
import type { Stage } from '../stage/stage';
import { type LampState, discLamp } from './ceilingsLamps';
import { type CeilingOptions, Overlay, type Underside, evenly, hash, levels } from './ceilingsPlan';

/**
 * The company's own ceiling: pale slabs with joints one can hardly see, that seem to float on the light round their
 * edge. Not a screw in sight. It is the cleanest ceiling on the ship, which makes every stain worse.
 */
export interface SlabOptions extends CeilingOptions {
  /** Colour of the slabs */
  tone?: number;
  /** Light round the edge and in the discs */
  glow?: number;
  /** Colour of the small lamps in the camera domes */
  accent?: number;
  /** Share of the slabs that are stained by what runs above them. Default 0.07 */
  stains?: number;
  /** Which ceilings: the hall, the tunnel roofs or all. Default all */
  level?: 'hall' | 'roofs' | 'all';
}

const ROW = 3.2;
const FACE = -0.42;
const JOINT = 0.022;
const VOID = M.steel(0x14171a, { rough: 0.9, wear: 0.1 });
const HANGER = M.steel(0x4a5056, { rough: 0.6, wear: 0.4 });

/** Rusty water that found a joint, in rings; four of them */
const STAIN = print('ceil-slab-stain', 512, 512, (g, w, _h, rnd) => {
  const s = w / 2;
  for (let q = 0; q < 4; q++) {
    const [cx, cy] = [(q % 2) * s + s / 2, Math.floor(q / 2) * s + s / 2];
    for (let k = 5; k > 0; k--) {
      const r = s * (0.1 + k * 0.062);
      const x = cx + (rnd() - 0.5) * s * 0.08;
      const y = cy + (rnd() - 0.5) * s * 0.08;
      blot(g, x, y, r, `rgba(106,78,44,${0.09 + 0.045 * (5 - k)})`, rnd);
      g.strokeStyle = `rgba(92,62,30,${0.2 + rnd() * 0.25})`;
      g.lineWidth = 1 + rnd() * 2.5;
      g.beginPath();
      const lobes = 3 + Math.floor(rnd() * 4);
      const turn = rnd() * 6;
      for (let a = 0; a <= 60; a++) {
        const t = (a / 60) * Math.PI * 2;
        const rr = r * (0.86 + 0.12 * Math.sin(t * lobes + turn) + 0.06 * Math.sin(t * 7 + turn * 2));
        g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr);
      }
      g.stroke();
    }
  }
});

/** Dark dome that watches; it hangs flush under the slab */
const cameraDome = prop((m, tone: number, accent: number) => {
  m.lathe([[0.17, -0.035], [0.2, -0.03], [0.225, 0]], M.ceramic(tone, { rough: 0.24, wear: 0.02 }), { sides: 20 });
  m.lathe([[0, -0.17], [0.06, -0.163], [0.115, -0.13], [0.15, -0.08], [0.165, -0.03]], M.gloss(0x0c0e12, { rough: 0.06 }), { sides: 20 });
  m.ball(0.016, M.glow(accent, 3, 'pulse'), { at: [0.05, -0.165, 0.02], sides: 6 });
});

/** Slits that breathe, let into a slab */
const airSlits = prop((m, tone: number) => {
  m.box(1.5, 0.012, 0.52, M.ceramic(tone, { rough: 0.3, wear: 0.02 }), { at: [0, -0.012, 0], bevel: 0.004 });
  for (let i = 0; i < 5; i++) m.box(1.32, 0.006, 0.028, VOID, { at: [0, -0.017, (i - 2) * 0.092], bevel: 0 });
});

const voice = prop((m, tone: number) => {
  m.lathe([[0.2, -0.02], [0.25, -0.016], [0.265, 0]], M.ceramic(tone, { rough: 0.24, wear: 0.02 }), { sides: 22 });
  m.lathe([[0, -0.012], [0.2, -0.014]], M.steel(0x5a6066, { rough: 0.8, wear: 0.05 }), { sides: 22 });
});

/** Slab that hangs by two of its hangers, hinged at z = 0 */
const looseSlab = prop((m, w: number, l: number, tone: number) => {
  m.box(l, 0.05, w, M.ceramic(tone, { rough: 0.3, wear: 0.12 }), { at: [0, -0.05, w / 2], bevel: 0.01 });
  for (const x of [-l * 0.35, l * 0.35]) {
    m.box(0.05, 0.05, w * 0.9, HANGER, { at: [x, 0, w / 2], bevel: 0 });
    m.tube([[x, 0.05, w * 0.9], [x + 0.06, 0.3, w * 0.7], [x - 0.03, 0.2, w * 0.4]], 0.008, HANGER, { sides: 3 });
  }
});

const mixHex = (a: number, k: number): number => [16, 8, 0].reduce((n, s) => n | (Math.min(255, Math.round(((a >> s) & 255) * k)) << s), 0);

/** What a slab has become */
type Fate = 'whole' | 'gone' | 'loose' | 'stained';

/** Pale floating slabs over every hall that asks for them */
export function slabCeiling(stage: Stage, opts: SlabOptions = {}): Underside {
  const tone = opts.tone ?? 0xc6cacd;
  const glow = opts.glow ?? 0xe6eeff;
  const accent = opts.accent ?? 0x9e6aff;
  const density = opts.density ?? 1;
  const stains = opts.stains ?? 0.07;
  const all = levels(stage, opts.where, opts.level ?? 'all');
  const skins = [1, 0.965, 1.025].map((k) => M.ceramic(mixHex(tone, k), { rough: 0.34, wear: 0.015 }));
  const band = M.ceramic(mixHex(tone, 1.03), { rough: 0.24, wear: 0.02 });
  const lit = M.glow(glow, 2.4, 'steady');
  const dim = M.gloss(0x8d9296);

  for (const level of all) {
    const over = new Overlay(stage, level.y);
    const wide = Math.max(1.2, level.widest);
    // Low roofs get a slim edge
    const small = level.roof || wide < 3.4;
    const EDGE = small ? 0.55 : 1.5;
    const face = small ? -0.2 : FACE;
    const drop = small ? 0.16 : 0.46;
    // Under a low ceiling the lamps alone light it; a high one needs light thrown up at it
    const low = level.y < 12;

    const fate = new Map<string, Fate>();
    for (const c of level.cells(ROW, EDGE - 0.25)) {
      const half = (c.i + c.j) % 2 === 0;
      const id = `${half ? c.i : c.i - 1},${c.j}`;
      let f = fate.get(id);
      if (!f) {
        const near = Math.max(0, 1 - c.hive / 14);
        const v = hash(half ? c.i : c.i - 1, c.j, 3);
        f = v < near * 0.5 ? 'gone' : v < near * 0.68 && !small ? 'loose' : v > 1 - stains - near * 0.2 ? 'stained' : 'whole';
        fate.set(id, f);
      }
      const h = ROW / 2;
      const x0 = c.x - h + (half ? JOINT : 0);
      const x1 = c.x + h - (half ? 0 : JOINT);
      const [z0, z1] = [c.z - h + JOINT, c.z + h - JOINT];
      let poly: Array<[number, number]> = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
      for (const k of level.skylights) poly = cut(poly, k, k.r + EDGE - 0.3);
      if (poly.length < 3) continue;
      // The dark above the joints
      fan(over, VOID, poly.map(([x, z]) => [x + Math.sign(x - c.x) * JOINT * 2, face + 0.3, z + Math.sign(z - c.z) * JOINT * 2]));
      if (f === 'gone' || f === 'loose') {
        // Edges of the neighbours, and the rails that carried the slab
        for (const s of [-1, 1]) {
          over.quad(skins[1], [[x0, face, c.z + s * h], [x1, face, c.z + s * h], [x1, face + 0.07, c.z + s * h], [x0, face + 0.07, c.z + s * h]], [0, 0, -s]);
          over.bar(HANGER, [x0, face + 0.1, c.z + s * h * 0.55], [x1, face + 0.1, c.z + s * h * 0.55], 0.06, 0.05);
        }
        const x = half ? c.x - h : c.x + h;
        const s = half ? 1 : -1;
        over.quad(skins[1], [[x, face, z0], [x, face, z1], [x, face + 0.07, z1], [x, face + 0.07, z0]], [s, 0, 0]);
        if (f === 'loose' && half && c.whole && level.clear(c.x + h, c.z, 2.2, 3)) over.hang(looseSlab(ROW - 0.1, ROW * 2 - 0.1, tone), c.x + h, z0, 0, face + 0.02, { tip: 28 + hash(c.i, c.j, 8) * 34 });
        continue;
      }
      const v = hash(half ? c.i : c.i - 1, c.j, 5);
      // Never quite level with each other
      const y = face + (hash(half ? c.i : c.i - 1, c.j, 6) - 0.5) * 0.014;
      fan(over, skins[v < 0.62 ? 0 : v < 0.82 ? 1 : 2], poly.map(([x, z]) => [x, y, z]));
      if (!c.whole) continue;
      if (f === 'stained' && half) {
        const r = 0.7 + v * 0.75;
        const [x, z] = [c.x + (v - 0.5) * 0.5, c.z + (hash(c.i, c.j, 9) - 0.5) * (ROW - r * 2) * 0.8];
        const q = Math.floor(v * 97) % 4;
        const [u, w] = [(q % 2) / 2, 0.5 - Math.floor(q / 2) / 2];
        over.picture(STAIN, [[x - r, y - 0.006, z + r], [x + r, y - 0.006, z + r], [x + r, y - 0.006, z - r], [x - r, y - 0.006, z - r]], [0, -1, 0], { uv: [u, w, u + 0.5, w + 0.5] });
      }
      const w = hash(c.i, c.j, 12);
      if (w < 0.05 * density) over.hang(cameraDome(tone, accent), c.x, c.z + 0.8, 0, y);
      else if (w < 0.1 * density) over.hang(voice(tone), c.x, c.z, 0, y);
      else if (w > 1 - 0.07 * density) over.hang(airSlits(tone), c.x, c.z, 0, y);
    }

    // The edge: a dark gap at the wall, a pale band, and the light that the slabs float on
    const lines = level.lines(0.05);
    for (const line of lines) {
      over.sweep(line, [[-0.3, -drop - 0.12], [0.26, -drop - 0.12], [0.26, -drop + 0.1], [-0.3, -drop + 0.1]], VOID, 0, { bevel: 0 });
      over.sweep(
        line,
        small
          ? [[0.14, -drop - 0.2], [EDGE - 0.12, -drop - 0.2], [EDGE - 0.02, -drop - 0.16], [EDGE - 0.02, -drop - 0.06], [0.14, -drop - 0.06]]
          : [[0.2, -drop - 0.5], [0.3, -drop - 0.54], [EDGE - 0.5, -drop - 0.42], [EDGE - 0.12, -drop - 0.32], [EDGE - 0.02, -drop - 0.24], [EDGE - 0.02, -drop - 0.17], [EDGE - 0.12, -drop - 0.14], [0.2, -drop - 0.14]],
        band,
        0,
        { bevel: 0.012 }
      );
      // The gap at the wall turns up into the dark
      if (!small) over.sweep(line, [[-0.3, -drop - 0.3], [0.21, -drop - 0.3], [0.21, -drop - 0.1], [-0.3, -drop - 0.1]], VOID, 0, { bevel: 0 });
      // The tube shows as a hairline above the lip
      evenly(line, 2.4).forEach((p, i, every) => {
        const n = every[i + 1] ?? (line.closed ? every[0] : null);
        if (!n || Math.hypot(n.x - p.x, n.z - p.z) > 3.6) return;
        const dead = hash(i, every.length, 4) < 0.05 + Math.max(0, 1 - level.hive(p.x, p.z) / 12) * 0.8;
        const at = (q: typeof p, o: number, y: number): V3 => [q.x + q.nx * o, y, q.z + q.nz * o];
        const y0 = small ? -drop - 0.06 : -drop - 0.17;
        over.quad(dead ? dim : lit, [at(p, EDGE - 0.06, y0), at(n, EDGE - 0.06, y0), at(n, EDGE - 0.16, face), at(p, EDGE - 0.16, face)], [p.nx * 0.8, -0.6, p.nz * 0.8]);
        if (!dead && !small && !low && i % 5 === 0) over.uplight(p.x + p.nx * 2.6, p.z + p.nz * 2.6, glow, 3, 13);
      });
    }

    // Wide halls: a ring of light in the slabs that follows the walls
    if (!small && wide > 6.5) {
      for (const line of level.lines(Math.min(6.4, wide * 0.62), 9)) {
        over.sweep(line, [[-0.42, face - 0.05], [0.42, face - 0.05], [0.42, face + 0.02], [-0.42, face + 0.02]], band, 0, { bevel: 0.014 });
        const marks = evenly(line, 2.4);
        marks.forEach((p, i) => {
          const n = marks[i + 1] ?? (line.closed ? marks[0] : null);
          if (!n || i % 5 === 4 || Math.hypot(n.x - p.x, n.z - p.z) > 3.6) return;
          const dead = hash(i, marks.length, 14) < 0.06 + Math.max(0, 1 - level.hive(p.x, p.z) / 12) * 0.8;
          const at = (q: typeof p, o: number): V3 => [q.x + q.nx * o, face - 0.054, q.z + q.nz * o];
          over.quad(dead ? dim : lit, [at(p, -0.07), at(n, -0.07), at(n, 0.07), at(p, 0.07)], [0, -1, 0]);
          if (!dead && !low && opts.lamps !== false && i % 10 === 2) over.light(p.x, face - 0.4, p.z, glow, 4, 17);
        });
      }
    }

    if (opts.lamps !== false) {
      for (const p of level.spots(small ? 6 : low ? 14 : 11, small ? 0.9 : 2.4, small ? 5 : low ? 12 : 10)) {
        const near = level.hive(p.x, p.z);
        const v = hash(p.x, p.z);
        const state: LampState = v < Math.max(0, 1 - near / 12) ? 'dead' : v > 0.94 ? 'faulty' : 'lit';
        const r = small ? 0.42 : wide > 6 ? 1.15 : 0.8;
        const f = fate.get(slabAt(level, p.x, p.z));
        if (f === 'gone' || f === 'loose') continue;
        if (!level.where(p.x + r + 0.4, p.z) || !level.where(p.x - r - 0.4, p.z) || !level.where(p.x, p.z + r + 0.4) || !level.where(p.x, p.z - r - 0.4)) continue;
        over.hang(discLamp(r, 0.06, state, glow), p.x, p.z, 0, face);
      }
      if (!small && !low) for (const p of level.spots(17, 2, 11, true)) if (level.hive(p.x, p.z) > 9) over.uplight(p.x, p.z, glow, 2.2, 13);
    }
    over.done();
  }
  return (x, z) => {
    const level = [...all].reverse().find((l) => l.at(x, z) > -0.4) ?? all[0];
    if (level.roof) return level.y - 0.36;
    const t = Math.max(0, Math.min(1, (level.at(x, z) - 1) / 0.8));
    return level.y + (-1 + (FACE + 1) * t * t * (3 - 2 * t));
  };
}

const slabAt = (level: { stage: Stage }, x: number, z: number): string => {
  const { halfW, halfD } = level.stage.terrain;
  const [i, j] = [Math.floor((x + halfW) / ROW), Math.floor((z + halfD) / ROW)];
  return `${(i + j) % 2 === 0 ? i : i - 1},${j}`;
};

/** Flat polygon that looks down */
const fan = (over: Overlay, mat: Parameters<Overlay['tri']>[0], p: V3[]): void => {
  if (p.length === 4) return over.quad(mat, p as [V3, V3, V3, V3], [0, -1, 0]);
  for (let i = 2; i < p.length; i++) over.tri(mat, [p[0], p[i - 1], p[i]], [0, -1, 0]);
};

/** Cuts off what lies within `r` of a point, along a straight line */
const cut = (poly: Array<[number, number]>, k: { x: number; z: number }, r: number): Array<[number, number]> => {
  if (poly.length < 3) return poly;
  const [cx, cz] = [poly.reduce((s, p) => s + p[0], 0) / poly.length - k.x, poly.reduce((s, p) => s + p[1], 0) / poly.length - k.z];
  const l = Math.hypot(cx, cz) || 1;
  const [nx, nz] = [cx / l, cz / l];
  const d = poly.map(([x, z]) => (x - k.x) * nx + (z - k.z) * nz - r);
  const out: Array<[number, number]> = [];
  poly.forEach((p, i) => {
    const j = (i + 1) % poly.length;
    if (d[i] >= 0) out.push(p);
    if (d[i] >= 0 !== d[j] >= 0) {
      const t = d[i] / (d[i] - d[j]);
      out.push([p[0] + (poly[j][0] - p[0]) * t, p[1] + (poly[j][1] - p[1]) * t]);
    }
  });
  return out;
};
