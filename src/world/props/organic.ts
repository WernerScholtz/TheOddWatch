import * as THREE from 'three';
import type { Matter } from '../stage/matter';
import type { Model, V3 } from '../stage/model';
import { type PrintRef, print } from '../stage/prints';

/** Building blocks for things that were not machined: ropes, lumps, puddles, folds. Used by the hive, damage, patch and vault libraries. */

// ------------------------------------------------------------------ numbers

const hash = (x: number, y: number, z: number): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth noise, 0..1, about one bump per unit */
export function noise(x: number, y = 0, z = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - ix);
  const v = s(y - iy);
  const w = s(z - iz);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const row = (dy: number, dz: number) => mix(hash(ix, iy + dy, iz + dz), hash(ix + 1, iy + dy, iz + dz), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}

/** Three octaves of `noise`, 0..1 */
export const fbm = (x: number, y = 0, z = 0): number => noise(x, y, z) * 0.55 + noise(x * 2.1 + 7, y * 2.1, z * 2.1 + 3) * 0.29 + noise(x * 4.3, y * 4.3 + 5, z * 4.3) * 0.16;

/** Sharp crests where the noise crosses its middle, 0..1 */
export const ridge = (x: number, y = 0, z = 0): number => 1 - Math.abs(noise(x, y, z) * 2 - 1);

export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Random numbers of its own for one seed, so that adding a part does not reshuffle the others */
export function dice(seed: number): { (): number; between: (a: number, b: number) => number; pick: <T>(list: readonly T[]) => T } {
  let s = (Math.imul(Math.round(seed * 977) + 13, 48271) >>> 0) % 2147483647 || 1;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  r();
  return Object.assign(r, { between: (a: number, b: number) => a + (b - a) * r(), pick: <T>(list: readonly T[]) => list[Math.floor(r() * list.length) % list.length] });
}

// ------------------------------------------------------------------ paint

type Mark = { solid: number; leaf: number; glass: number };

/** Remembers how far a model has got, for `tone` and `inStep` */
export const mark = (m: Model): Mark => ({ solid: m.parts.solid.verts, leaf: m.parts.leaf.verts, glass: m.parts.glass.verts });

/** Multiplies the colour of everything added since `from`, point by point: stains, depth, veins. Return a factor or one per channel. */
export function tone(m: Model, from: Mark, f: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number | V3): void {
  for (const b of ['solid', 'leaf', 'glass'] as const) {
    const g = m.parts[b];
    for (let i = from[b]; i < g.verts; i++) {
      const k = f(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]);
      for (let c = 0; c < 3; c++) g.tint[i * 4 + c] = Math.min(255, g.tint[i * 4 + c] * Math.sqrt(Math.max(0, typeof k === 'number' ? k : k[c])));
    }
  }
}

/** Gives every lamp added since `from` the same place in its rhythm (0..1) */
export function inStep(m: Model, from: Mark, phase: number): void {
  for (const b of ['solid', 'leaf', 'glass'] as const) {
    const g = m.parts[b];
    for (let i = from[b]; i < g.verts; i++) g.fx[i * 4 + 1] = Math.round(phase * 255) & 255;
  }
}

// ------------------------------------------------------------------ shapes

export interface StrandOptions {
  sides?: number;
  segs?: number;
  /** 0 = a clean rod, 0.4 = knotted */
  lump?: number;
  seed?: number;
  /** 1 = round, 0.3 = a strap */
  flat?: number;
  /** Which way a strap lies: its flat side faces this */
  face?: V3;
  /** Twisted from this many plies, for rope and rolled cloth */
  ply?: number;
  /** Turns of the plies per metre */
  turns?: number;
}

/** Rope of anything through points; `r` may change along it (0..1) */
export function strand(m: Model, points: V3[], r: number | ((v: number) => number), mat: Matter, o: StrandOptions = {}): void {
  const pts = points.map((p) => new THREE.Vector3(...p));
  const curve = pts.length === 2 ? new THREE.LineCurve3(pts[0], pts[1]) : new THREE.CatmullRomCurve3(pts);
  const segs = o.segs ?? Math.min(40, Math.max(5, pts.length * 4));
  const sides = o.sides ?? 7;
  const line = curve.getSpacedPoints(segs);
  const len = curve.getLength();
  const R = typeof r === 'number' ? () => r : r;
  const lump = o.lump ?? 0;
  const seed = o.seed ?? 0;
  const N: THREE.Vector3[] = [];
  const B: THREE.Vector3[] = [];
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();
  line.forEach((_, i) => {
    tan.copy(line[Math.min(segs, i + 1)]).sub(line[Math.max(0, i - 1)]).normalize();
    if (o.face) {
      const f = new THREE.Vector3(...o.face);
      side.copy(f).cross(tan);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0).cross(tan);
      side.normalize();
    } else if (i === 0) side.set(Math.abs(tan.y) > 0.9 ? 1 : 0, Math.abs(tan.y) > 0.9 ? 0 : 1, 0).cross(tan).normalize();
    else side.addScaledVector(tan, -side.dot(tan)).normalize();
    N.push(side.clone());
    B.push(tan.clone().cross(side));
  });
  const flat = o.flat ?? 1;
  // Blunt ends are closed, points need no lid
  const c0 = R(0) > 0.007 ? 1 : 0;
  const c1 = R(1) > 0.007 ? 1 : 0;
  const rows = segs + c0 + c1;
  m.surface(
    sides,
    rows,
    (u, row) => {
      const j = Math.round(row * rows);
      const i = Math.max(0, Math.min(segs, j - c0));
      const v = i / segs;
      const lid = (c0 && j === 0) || (c1 && j === rows) ? 0.02 : 1;
      const a = u * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      let k = Math.max(0.0015, R(v));
      if (lump > 0) k *= 1 + lump * 2 * (fbm(c * 1.3 + seed, s * 1.3 + v * len * 3.1, seed * 3.7 + v * len * 1.7) - 0.5);
      k *= lid;
      if (o.ply) k *= 0.88 + 0.24 * Math.abs(Math.cos((a * o.ply) / 2 + v * len * (o.turns ?? 3) * Math.PI));
      const p = line[i];
      const n = N[i];
      const b = B[i];
      return [p.x + (n.x * c + b.x * s * flat) * k, p.y + (n.y * c + b.y * s * flat) * k, p.z + (n.z * c + b.z * s * flat) * k];
    },
    mat,
    // Hive matter runs along its strands; everything else keeps its true scale
    { closeU: true, size: mat.kind === 'flesh' ? [Math.max(0.1, R(0.3) * 9), len * 0.26] : [Math.max(0.02, R(0.5) * 6.28), len] }
  );
}

/** Radius along a strand: thick at both anchors, thin in between */
export const waist =
  (a: number, mid: number, b = a, reach = 3) =>
  (v: number): number =>
    mid + (a - mid) * Math.pow(1 - v, reach) + (b - mid) * Math.pow(v, reach);

/** Like `waist`, with feet that spread where they hold on */
export const rooted =
  (a: number, mid: number, b = a) =>
  (v: number): number =>
    mid + a * (0.6 * Math.pow(1 - v, 4) + 0.7 * Math.pow(1 - v, 16)) + b * (0.6 * Math.pow(v, 4) + 0.7 * Math.pow(v, 16));

/** Radius along a strand that runs out to a point */
export const taper =
  (a: number, b = 0.004, bend = 1) =>
  (v: number): number =>
    b + (a - b) * Math.pow(1 - v, bend);

/** Points between two anchors, sagging `sag` metres in the middle, with some wander */
export function hang(from: V3, to: V3, sag: number, n = 5, wander = 0, seed = 0): V3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const e = Math.sin(t * Math.PI) * wander;
    return [
      mix(from[0], to[0], t) + (noise(t * 3 + seed, 1.7, seed) - 0.5) * 2 * e,
      mix(from[1], to[1], t) - sag * 4 * t * (1 - t) + (noise(t * 3 + seed, 9.1, seed) - 0.5) * 2 * e,
      mix(from[2], to[2], t) + (noise(t * 3 + seed, 5.3, seed) - 0.5) * 2 * e,
    ] as V3;
  });
}

/** Lump standing round `at`: a stone, a sac, a bun. `size` = half axes. `warp` moves its points. */
export function blob(
  m: Model,
  at: V3,
  size: number | V3,
  mat: Matter,
  o: { sides?: number; rings?: number; lump?: number; seed?: number; rot?: V3; warp?: (p: V3, u: number, v: number) => V3 } = {}
): void {
  const [rx, ry, rz] = typeof size === 'number' ? [size, size, size] : size;
  const big = Math.max(rx, ry, rz);
  const seed = o.seed ?? 0;
  const lump = o.lump ?? 0;
  m.surface(
    o.sides ?? (big < 0.06 ? 8 : big < 0.3 ? 12 : 18),
    o.rings ?? (big < 0.06 ? 5 : big < 0.3 ? 8 : 12),
    (u, v) => {
      const a = u * Math.PI * 2;
      const f = v * Math.PI;
      const x = Math.cos(a) * Math.sin(f);
      const y = -Math.cos(f);
      const z = -Math.sin(a) * Math.sin(f);
      const k = 1 + lump * 2 * (fbm(x * 1.6 + seed * 3.1, y * 1.6 + seed, z * 1.6 - seed) - 0.5);
      const p: V3 = [x * rx * k, y * ry * k, z * rz * k];
      return o.warp ? o.warp(p, u, v) : p;
    },
    mat,
    { at, rot: o.rot, closeU: true }
  );
}

/** Outline of a spill: radius factor for an angle, 0.6..1 */
export const spill = (a: number, seed: number, fingers = 0.5): number => {
  const x = Math.cos(a);
  const y = Math.sin(a);
  return clamp(0.68 + (noise(x * 1.3 + seed * 1.7, y * 1.3 - seed) - 0.5) * 0.66 + (noise(x * 3.1 + seed, y * 3.1 + seed * 2.3) - 0.42) * fingers * 0.5, 0.35, 1);
};

/** Puddle with a rounded rim, lying on y = 0 (or on `at`). Give it a glass matter for water or slime. */
export function pool(m: Model, w: number, d: number, mat: Matter, o: { at?: V3; seed?: number; high?: number; fingers?: number; sides?: number; rot?: V3 } = {}): void {
  const seed = o.seed ?? 1;
  const high = o.high ?? 0.008;
  const stops = [0, 0.45, 0.8, 0.93, 1];
  m.surface(
    o.sides ?? 56,
    stops.length - 1,
    (u, v) => {
      const a = u * Math.PI * 2;
      const e = spill(a, seed, o.fingers ?? 0.5);
      const t = stops[Math.round(v * (stops.length - 1))];
      return [Math.cos(a) * e * t * (w / 2), t > 0.98 ? 0 : high * Math.sqrt(1 - t * t * 0.9), Math.sin(a) * e * t * (d / 2)];
    },
    mat,
    { at: o.at, rot: o.rot, closeU: true }
  );
}

/** Drop that hangs from `at` on a thread */
export function drip(m: Model, at: V3, len: number, r: number, mat: Matter, sides = 5): void {
  strand(m, [at, [at[0] + r * 0.4, at[1] - len * 0.5, at[2]], [at[0], at[1] - len, at[2]]], (v) => (v > 0.82 ? r * 0.55 * Math.sqrt(Math.max(0.02, 1 - Math.pow((v - 0.91) / 0.09, 2))) : r * (0.16 + 0.84 * Math.pow(1 - v, 3))), mat, { sides, segs: 9 });
}

/** Cloth thrown over things: `top(x, z)` gives the height it lies on, `f` may add folds */
export function drape(m: Model, w: number, d: number, top: (x: number, z: number) => number, mat: Matter, o: { nu?: number; nv?: number; at?: V3; rot?: V3 } = {}): void {
  m.surface(o.nu ?? 16, o.nv ?? 16, (u, v) => { const x = (u - 0.5) * w; const z = (0.5 - v) * d; return [x, top(x, z), z]; }, mat, { at: o.at, rot: o.rot, leaf: true, size: [w, d] });
}

// ------------------------------------------------------------------ prints

const kept = new Map<string, PrintRef>();

/** A print that several props share: the first call for a key draws it, later ones reuse it */
export function sharedPrint(key: string, w: number, h: number, draw: PrintRef['draw']): PrintRef {
  let p = kept.get(key);
  if (!p) kept.set(key, (p = print(key, w, h, draw)));
  return p;
}
