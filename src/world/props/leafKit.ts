import * as THREE from 'three';
import { seededRandom } from '../kit';
import type { DetailKind } from '../stage/detail';
import { BATCHES, type BatchName, PRINT_KIND, kindIndex } from '../stage/matter';
import type { MeshData, Model, V3 } from '../stage/model';
import { type PrintRef, print } from '../stage/prints';

/**
 * Parts bin for everything that grows. Leaves, fronds, stems, bark and whole crowns are written straight into the
 * vertices, because living things need a colour, a sway and a normal of their own at every point.
 */

export type Rnd = () => number;
export const seeded = (seed: number): Rnd => {
  const r = seededRandom(Math.round(seed * 97) + 5);
  r();
  return r;
};

/** Linear colour */
export type RGB = [number, number, number];
const cache = new Map<number, RGB>();
/** 0xrrggbb as linear light */
export function rgb(hex: number): RGB {
  let c = cache.get(hex);
  if (!c) cache.set(hex, (c = new THREE.Color(hex).toArray() as RGB));
  return c;
}
export const mixRGB = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const dim = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
export const pick = <T>(r: Rnd, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(r() * list.length))];

export const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot3 = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/** Soft lumps, about -1..1, that repeat every couple of metres */
export const lumps = (x: number, y: number, z: number, seed = 0): number =>
  (Math.sin(x * 2.1 + seed * 1.7 + Math.sin(z * 1.3 + seed)) + Math.sin(y * 2.7 + seed * 2.3 + Math.sin(x * 1.7)) + Math.sin(z * 2.3 + seed * 0.9 + Math.sin(y * 1.9 + seed))) / 3;

/** How a vertex is painted, beyond its colour */
export interface Skin {
  kind: number;
  /** rough and wear, 4 bits each */
  packed: number;
}
export const skin = (kind: DetailKind, rough: number, wear = 0): Skin => ({ kind: kindIndex(kind), packed: Math.round(clamp01(rough) * 15) * 16 + Math.round(clamp01(wear) * 15) });
const LEAF = skin('leaf', 0.58);
const WAXY = skin('leaf', 0.36);
const STEM = skin('leaf', 0.72);

export function vert(g: MeshData, p: V3, n: V3, u: number, v: number, c: RGB, s: Skin, sway: number): number {
  const i = g.vertex(p[0], p[1], p[2], n[0], n[1], n[2], u, v);
  g.tint[i * 4] = Math.min(255, Math.sqrt(Math.max(0, c[0])) * 255);
  g.tint[i * 4 + 1] = Math.min(255, Math.sqrt(Math.max(0, c[1])) * 255);
  g.tint[i * 4 + 2] = Math.min(255, Math.sqrt(Math.max(0, c[2])) * 255);
  g.surf[i * 4] = s.kind;
  g.surf[i * 4 + 1] = s.packed;
  g.fx[i * 4 + 2] = Math.max(0, Math.min(255, sway * 255));
  return i;
}

/**
 * Runs `build`, then hands every vertex it made to `each`: for colour gradients, sway and dents on ordinary parts.
 * Return nothing; change `v` in place.
 */
export interface Touched {
  p: V3;
  color: RGB;
  sway: number;
}
export function touch(m: Model, build: () => void, each: (v: Touched) => void): void {
  const from = BATCHES.map((b) => m.parts[b].verts);
  build();
  BATCHES.forEach((b: BatchName, k) => {
    const g = m.parts[b];
    for (let i = from[k]; i < g.verts; i++) {
      const c = (o: number) => (g.tint[i * 4 + o] / 255) ** 2;
      const v: Touched = { p: [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], color: [c(0), c(1), c(2)], sway: 0 };
      each(v);
      for (let o = 0; o < 3; o++) {
        g.pos[i * 3 + o] = v.p[o];
        g.tint[i * 4 + o] = Math.min(255, Math.sqrt(Math.max(0, v.color[o])) * 255);
      }
      if (v.sway > 0) {
        g.fx[i * 4 + 1] = 0;
        g.fx[i * 4 + 2] = Math.min(255, v.sway * 255);
      }
    }
  });
}

/** Ordinary parts that hang on something that sways, by the same amount as the stem below them */
export const swaying = (m: Model, amount: number, build: () => void): void => touch(m, build, (v) => (v.sway = amount));

// ---------------------------------------------------------------- leaves

/** What a kind of leaf looks like. Lengths are fractions of the leaf. */
export interface LeafLook {
  color: number;
  /** Colour at the rim and tip; yellowing or burnt edges */
  rim?: number;
  /** How far in the rim colour reaches, 0..1 */
  rimDepth?: number;
  /** Half width along the leaf, 0..1 of `width / 2` */
  outline?: (t: number) => number;
  /** Half width of the other side, where the two differ: torn banana leaves */
  outline2?: (t: number) => number;
  /** Rows of the leaf between base and tip */
  rows?: number;
  /** Exact positions of the rows, for notches and lobes */
  ts?: number[];
  /** Rise of the two halves from the middle rib: 0 flat, 0.4 a deep V, negative = halves hang */
  fold?: number;
  /** How far the leaf bends down over its length (radians), negative = curls up */
  droop?: number;
  /** Ripple of the rim */
  wave?: number;
  /** With `rows: 1`: six corners instead of four, for leaves that are seen from close by. Four triangles. */
  plump?: boolean;
  /** With `rows: 1`: three pointed lobes, for ivy. Four triangles. */
  lobed?: boolean;
  /** With `plump`: a round end instead of a point, for petals */
  blunt?: boolean;
  /** Shiny, like laurel, monstera or banana */
  waxy?: boolean;
  /** Sway at base and tip */
  sway?: [number, number];
}

const LANCE = (t: number): number => Math.sin(Math.PI * Math.pow(t, 0.75));

export interface LeafPose {
  at: V3;
  /** The way it grows */
  dir: V3;
  len: number;
  width: number;
  /** Turn about its own length, radians */
  roll?: number;
  /** Brightness */
  shade?: number;
  /** Which way the top of the leaf faces before the roll; world up unless given */
  up?: V3;
  /** Normals lean away from this point, so that a crown is shaded as one round body and not as confetti */
  round?: V3;
  /** 0..1, how much they lean */
  roundness?: number;
  color?: RGB;
  sway?: [number, number];
}

/** One leaf, two halves folded along the middle rib. The cheapest (`rows: 1`) costs two triangles. */
export function leaf(m: Model, look: LeafLook, pose: LeafPose): void {
  const g = m.parts.leaf;
  const s = look.waxy ? WAXY : LEAF;
  const base = pose.color ?? rgb(look.color);
  const k = pose.shade ?? 1;
  const c0 = dim(base, k);
  const c1 = look.rim !== undefined ? dim(rgb(look.rim), k) : dim(base, k * 1.12);
  const depth = look.rimDepth ?? 0.35;
  const [s0, s1] = pose.sway ?? look.sway ?? [0, 0];
  let d = unit(pose.dir);
  let n: V3 = pose.up ?? [0, 1, 0];
  n = add3(n, d, -dot3(n, d));
  if (dot3(n, n) < 1e-4) n = Math.abs(d[0]) < 0.9 ? add3([1, 0, 0], d, -d[0]) : [0, 0, 1];
  n = unit(n);
  if (pose.roll) {
    const b = cross3(d, n);
    n = unit([0, 1, 2].map((i) => n[i] * Math.cos(pose.roll!) + b[i] * Math.sin(pose.roll!)) as V3);
  }
  const rows = look.rows ?? 2;
  const ts = look.ts ?? (rows === 1 ? [0, 0.42, 1] : Array.from({ length: rows + 1 }, (_, i) => i / rows));
  const outline = look.outline ?? LANCE;
  const fold = look.fold ?? 0.2;
  const droop = look.droop ?? 0.4;
  const half = pose.width / 2;

  /** Leans a normal out of the crown and reports whether the leaf looks outward */
  const bend = (p: V3, q: V3): V3 => {
    if (!pose.round) return q;
    const o = unit(sub3(p, pose.round));
    const w = pose.roundness ?? 0.65;
    const f = dot3(q, o) < 0 ? -1 : 1;
    return unit([q[0] * f * (1 - w) + o[0] * w, q[1] * f * (1 - w) + o[1] * w, q[2] * f * (1 - w) + o[2] * w]);
  };
  const flip = pose.round ? dot3(n, sub3(pose.at, pose.round)) < 0 : false;
  const tri = (a: number, b: number, c: number): void => (flip ? g.tri(a, c, b) : g.tri(a, b, c));

  let p = pose.at;
  let last = 0;
  let prev: number[] = [];
  const ribs: Array<{ p: V3; d: V3; n: V3; w: number; w2: number; t: number }> = [];
  for (const t of ts) {
    const step = t - last;
    last = t;
    if (step > 0) {
      // Bend towards the ground, whatever way the leaf points
      const a = droop * step;
      const c = Math.cos(a);
      const si = Math.sin(a);
      const d2: V3 = unit([d[0] * c - n[0] * si, d[1] * c - n[1] * si, d[2] * c - n[2] * si]);
      n = unit([n[0] * c + d[0] * si, n[1] * c + d[1] * si, n[2] * c + d[2] * si]);
      d = d2;
      p = add3(p, d, step * pose.len);
    }
    ribs.push({ p, d, n, w: outline(t) * half, w2: (look.outline2 ?? outline)(t) * half, t });
  }

  if (rows === 1 && (look.plump || look.lobed)) {
    const row = (t: number, w: number): [number, number] => {
      const a = droop * t;
      const q = add3(pose.at, unit([ribs[0].d[0] * Math.cos(a / 2) - ribs[0].n[0] * Math.sin(a / 2), ribs[0].d[1] * Math.cos(a / 2) - ribs[0].n[1] * Math.sin(a / 2), ribs[0].d[2] * Math.cos(a / 2) - ribs[0].n[2] * Math.sin(a / 2)]), pose.len * t);
      const side = unit(cross3(ribs[1].d, ribs[1].n));
      return [1, -1].map((e) => {
        const at = add3(q, side, e * w * half);
        return vert(g, at, bend(at, unit(add3(ribs[1].n, side, -e * (fold + 0.25)))), 0.5 + e * 0.46 * w, t, mixRGB(c0, c1, depth * (0.4 + t * 0.6)), s, lerp(s0, s1, t));
      }) as [number, number];
    };
    const b = vert(g, ribs[0].p, bend(ribs[0].p, ribs[1].n), 0.5, 0, dim(c0, 0.8), s, s0);
    if (look.lobed) {
      const z = vert(g, ribs[2].p, bend(ribs[2].p, ribs[1].n), 0.5, 1, c1, s, s1);
      const [lt, rt] = row(0.2, 1);
      const [ln, rn] = row(0.46, 0.46);
      tri(b, lt, ln);
      tri(b, ln, z);
      tri(b, z, rn);
      tri(b, rn, rt);
      return;
    }
    const [l1, r1] = look.blunt ? row(0.34, 0.8) : row(0.28, 0.92);
    const [l2, r2] = look.blunt ? row(0.82, 0.86) : row(0.66, 0.78);
    const z = vert(g, ribs[2].p, bend(ribs[2].p, ribs[1].n), 0.5, 1, c1, s, s1);
    tri(b, l1, r1);
    tri(l1, l2, r2);
    tri(l1, r2, r1);
    tri(l2, z, r2);
    return;
  }
  if (rows === 1 && !look.ts) {
    // Two triangles that share the middle rib
    const [a, b, c] = ribs;
    const side = unit(cross3(b.d, b.n));
    const mid = add3(a.p, sub3(c.p, a.p), b.t);
    const L = add3(add3(mid, side, half), b.n, fold * half);
    const R = add3(add3(mid, side, -half), b.n, fold * half);
    const nl = unit(add3(b.n, side, -fold));
    const nr = unit(add3(b.n, side, fold));
    const swayAt = (t: number) => lerp(s0, s1, t);
    const i0 = vert(g, a.p, bend(a.p, b.n), 0.5, 0, dim(c0, 0.86), s, s0);
    const i1 = vert(g, c.p, bend(c.p, b.n), 0.5, 1, c1, s, s1);
    const i2 = vert(g, L, bend(L, nl), 0.98, b.t, mixRGB(c0, c1, depth), s, swayAt(b.t));
    const i3 = vert(g, R, bend(R, nr), 0.02, b.t, mixRGB(c0, c1, depth), s, swayAt(b.t));
    tri(i0, i2, i1);
    tri(i0, i1, i3);
    return;
  }

  const vScale = Math.max(1, Math.round((pose.len / Math.max(0.01, pose.width)) * 0.5));
  ribs.forEach((q, i) => {
    const side = unit(cross3(q.d, q.n));
    const sw = lerp(s0, s1, q.t * q.t);
    const cm = mixRGB(c0, c1, clamp01((q.t - 0.7) * 2 * depth));
    const row: number[] = [];
    if (q.w < 1e-4) {
      row.push(vert(g, q.p, bend(q.p, q.n), 0.5, q.t * vScale, i === 0 ? dim(c0, 0.86) : c1, s, sw));
    } else {
      const ripple = (look.wave ?? 0) * half;
      for (const e of [1, 0, -1]) {
        if (e === 0) {
          row.push(vert(g, q.p, bend(q.p, q.n), 0.5, q.t * vScale, dim(cm, 1.06), s, sw));
          continue;
        }
        const w = e > 0 ? q.w : q.w2;
        const up = fold * w + (ripple ? Math.sin(q.t * 19 + e * 2.1) * ripple : 0);
        const at = add3(add3(q.p, side, e * w), q.n, up);
        const nn = unit(add3(q.n, side, -e * fold));
        row.push(vert(g, at, bend(at, nn), 0.5 + e * 0.48 * (w / Math.max(half, 1e-4)), q.t * vScale, mixRGB(cm, c1, depth), s, sw));
      }
    }
    if (i > 0) {
      if (prev.length === 1 && row.length === 3) {
        tri(prev[0], row[0], row[1]);
        tri(prev[0], row[1], row[2]);
      } else if (prev.length === 3 && row.length === 1) {
        tri(prev[0], row[0], prev[1]);
        tri(prev[1], row[0], prev[2]);
      } else if (prev.length === 3 && row.length === 3) {
        for (const o of [0, 1]) {
          tri(prev[o], row[o], row[o + 1]);
          tri(prev[o], row[o + 1], prev[o + 1]);
        }
      }
    }
    prev = row;
  });
}

/** Grass, reed or palm leaflet: a tapering ribbon that bends over. `rows` 2 = three triangles. */
export function blade(m: Model, at: V3, dir: V3, len: number, width: number, opts: { droop?: number; rows?: number; c0: RGB; c1: RGB; sway?: [number, number]; facing?: number; n?: V3 }): void {
  const g = m.parts.leaf;
  const rows = opts.rows ?? 2;
  let d = unit(dir);
  let side: V3;
  if (opts.facing !== undefined) side = [Math.cos(opts.facing), 0, Math.sin(opts.facing)];
  else if (opts.n) side = unit(cross3(d, opts.n));
  else side = Math.hypot(d[0], d[2]) > 0.05 ? unit([-d[2], 0, d[0]]) : [1, 0, 0];
  const [s0, s1] = opts.sway ?? [0, 0];
  let p = at;
  let prev: [number, number] | null = null;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const n = unit(cross3(side, d));
    const up = opts.n ? n : unit(add3(n[1] < 0 ? (dim(n as RGB, -1) as V3) : n, [0, 1, 0], 0.7));
    const c = mixRGB(opts.c0, opts.c1, t);
    const w = (width / 2) * (1 - t * t * 0.75);
    if (i === rows) {
      const a = vert(g, p, up, 0.5, len * 2, c, LEAF, s1);
      g.tri(prev![0], prev![1], a);
    } else {
      const a = vert(g, add3(p, side, -w), unit(add3(up, side, -0.35)), 0.2, t * len * 2, c, LEAF, lerp(s0, s1, t * t));
      const b = vert(g, add3(p, side, w), unit(add3(up, side, 0.35)), 0.8, t * len * 2, c, LEAF, lerp(s0, s1, t * t));
      if (prev) {
        g.tri(prev[0], prev[1], b);
        g.tri(prev[0], b, a);
      }
      prev = [a, b];
    }
    const drop = (opts.droop ?? 0.6) / rows;
    d = unit([d[0], d[1] - drop * (1 + t), d[2]]);
    p = add3(p, d, len / rows);
  }
}

// ---------------------------------------------------------------- stems and bark

export interface LimbLook {
  color: number;
  /** Colour at the far end */
  end?: number;
  sides?: number;
  kind?: DetailKind | PrintRef;
  rough?: number;
  sway?: [number, number];
  /** Pulls the pattern along the limb: 3 = long furrows */
  grain?: number;
  /** Radius along the limb and round it, on top of the taper: roots, ribs, scars */
  shape?: (t: number, a: number) => number;
  /** Rows between the points given */
  smooth?: number;
}

const slotOf = (m: Model, ref: PrintRef): number => {
  const i = m.prints.indexOf(ref);
  return i >= 0 ? i : m.prints.push(ref) - 1;
};

/** Trunk, branch, stalk or root through points, thinning from `r0` to `r1`. Open at both ends. */
export function limb(m: Model, points: V3[], r0: number, r1: number, look: LimbLook): V3[] {
  const curve = points.length === 2 ? null : new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const segs = Math.max(1, (points.length - 1) * (look.smooth ?? 2));
  const line: V3[] = Array.from({ length: segs + 1 }, (_, i) => (curve ? (curve.getPoint(i / segs).toArray() as V3) : add3(points[0], sub3(points[1], points[0]), i / segs)));
  const sides = look.sides ?? 5;
  const printed = typeof look.kind === 'object';
  const slot = printed ? slotOf(m, look.kind as PrintRef) : -1;
  const s: Skin = printed ? { kind: PRINT_KIND, packed: 0 } : look.kind ? skin(look.kind as DetailKind, look.rough ?? 0.92, 0.3) : STEM;
  const g = look.kind ? m.parts.solid : m.parts.leaf;
  const c0 = rgb(look.color);
  const c1 = rgb(look.end ?? look.color);
  const [s0, s1] = look.sway ?? [0, 0];
  let side: V3 = [0, 0, 0];
  let run = 0;
  let base = 0;
  const around = Math.max(1, Math.round(Math.PI * 2 * r0 * 1.2));
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = line[i];
    const tan = unit(sub3(line[Math.min(segs, i + 1)], line[Math.max(0, i - 1)]));
    if (i === 0) side = unit(cross3(Math.abs(tan[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], tan));
    else {
      side = unit(add3(side, tan, -dot3(side, tan)));
      run += Math.hypot(...sub3(p, line[i - 1]));
    }
    const up = cross3(tan, side);
    const r = lerp(r0, r1, t);
    const c = mixRGB(c0, c1, t);
    const at = g.verts;
    if (i === 0) base = at;
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const o: V3 = add3([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], up, Math.sin(a));
      const rr = r * (look.shape?.(t, a) ?? 1);
      const id = vert(g, add3(p, o, rr), o, printed ? (k / sides) : (k / sides) * around, printed ? 0 : run / (look.grain ?? 1), c, s, lerp(s0, s1, t * t));
      if (printed) {
        // The print repeats mirrored along the limb, so its ends always meet
        const v = (run / (look.grain ?? 1)) % 2;
        g.uv[id * 2 + 1] = v > 1 ? 2 - v : v;
        g.print[id] = slot;
      }
    }
    if (i > 0) {
      for (let k = 0; k < sides; k++) {
        const a = at - sides - 1 + k;
        g.tri(a, a + 1, at + k);
        g.tri(a + 1, at + k + 1, at + k);
      }
    }
  }
  if (look.shape) smoothNormals(g, base, segs, sides);
  return line;
}

/** Recomputes normals of a tube whose radius varies, so furrows and roots catch the light */
function smoothNormals(g: MeshData, base: number, segs: number, sides: number): void {
  const n = sides + 1;
  const P = (i: number, k: number): V3 => {
    const id = (base + Math.max(0, Math.min(segs, i)) * n + ((k + sides) % sides)) * 3;
    return [g.pos[id], g.pos[id + 1], g.pos[id + 2]];
  };
  for (let i = 0; i <= segs; i++) {
    for (let k = 0; k <= sides; k++) {
      const du = sub3(P(i, k + 1), P(i, k - 1));
      const dv = sub3(P(i + 1, k), P(i - 1, k));
      const q = unit(cross3(du, dv));
      const id = (base + i * n + k) * 3;
      const f = q[0] * g.nor[id] + q[1] * g.nor[id + 1] + q[2] * g.nor[id + 2] < 0 ? -1 : 1;
      for (let o = 0; o < 3; o++) g.nor[id + o] = q[o] * f;
    }
  }
}

/** Thin green stalk with three sides, in the leaf batch so that it sways with its flower */
export const stalk = (m: Model, points: V3[], r: number, color: number, sway: [number, number] = [0, 0], r1 = r * 0.7, smooth = 2): V3[] => limb(m, points, r, r1, { color, sides: 3, sway, smooth });

// ---------------------------------------------------------------- fronds

export interface FrondLook {
  color: number;
  tip?: number;
  rib: number;
  /** Pairs of leaflets */
  pairs: number;
  /** Longest leaflet and its width */
  leaflet: number;
  width: number;
  /** Bend of the whole frond over its length, radians */
  droop: number;
  /** How far the leaflets hang down from the rib, 0..1 */
  hang?: number;
  /** Share of the rib that is bare stalk */
  bare?: number;
  /** Length of a leaflet along the frond, 0..1 */
  taper?: (t: number) => number;
  ribR?: number;
  /** Triangles per leaflet: 1 (fern), 2 (bends once) */
  tris?: 1 | 2;
  sway?: number;
}

/** Feathered leaf of a palm or fern: a bending rib with leaflets on both sides */
export function frond(m: Model, look: FrondLook, at: V3, dir: V3, len: number, r: Rnd, shade = 1, twist = 0): void {
  const g = m.parts.leaf;
  const segs = 7;
  const pts: V3[] = [at];
  const dirs: V3[] = [];
  let d = unit(dir);
  for (let i = 0; i < segs; i++) {
    dirs.push(d);
    pts.push(add3(pts[i], d, len / segs));
    const lean = (look.droop / segs) * (0.5 + (i / segs) * 1.2);
    d = unit([d[0], d[1] - lean, d[2]]);
  }
  dirs.push(d);
  const sway = look.sway ?? 0.5;
  const ribR = look.ribR ?? 0.012;
  // Rib: a flat three-sided strip
  const c = dim(rgb(look.rib), shade);
  let prev: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const side = unit(cross3(dirs[i], [0, 1, 0]));
    const up = unit(cross3(side, dirs[i]));
    const w = ribR * (1 - t * 0.85);
    const row = [
      vert(g, add3(pts[i], side, -w), unit(add3(up, side, -1)), 0.1, t * len, c, STEM, sway * t * t),
      vert(g, add3(pts[i], up, w * 0.9), up, 0.5, t * len, c, STEM, sway * t * t),
      vert(g, add3(pts[i], side, w), unit(add3(up, side, 1)), 0.9, t * len, c, STEM, sway * t * t),
    ];
    if (i > 0)
      for (const o of [0, 1]) {
        g.tri(prev[o], prev[o + 1], row[o + 1]);
        g.tri(prev[o], row[o + 1], row[o]);
      }
    prev = row;
  }
  const bare = look.bare ?? 0.15;
  const taper = look.taper ?? ((t: number) => Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.8)));
  const c0 = dim(rgb(look.color), shade);
  const c1 = dim(rgb(look.tip ?? look.color), shade);
  for (let i = 0; i < look.pairs; i++) {
    const q = i / (look.pairs - 1);
    const t = bare + (1 - bare) * q * 0.985;
    const f = t * segs;
    const k = Math.min(segs - 1, Math.floor(f));
    const p = add3(pts[k], sub3(pts[k + 1], pts[k]), f - k);
    const along = unit(add3(dim(dirs[k] as RGB, 1 - (f - k)) as V3, dirs[k + 1], f - k));
    const side = unit(cross3(along, [0, 1, 0]));
    const up = unit(cross3(side, along));
    for (const e of [-1, 1]) {
      if (r() < 0.03) continue;
      const L = look.leaflet * Math.max(0.12, taper(q)) * (0.88 + r() * 0.24);
      const sweep = lerp(0.35, 1.15, q * q);
      const tw = twist + (r() - 0.5) * 0.22;
      const out = unit(add3(add3([side[0] * e, side[1] * e, side[2] * e], along, sweep), up, 0.22 + tw * e - (look.hang ?? 0.3) * 0.4));
      const flat = unit(cross3(out, cross3(up, out)));
      const wide = unit(cross3(flat, out));
      const w = (look.width / 2) * (0.7 + 0.3 * taper(q));
      const col = mixRGB(c0, c1, q * 0.5 + r() * 0.35);
      const end = mixRGB(col, c1, 0.6);
      const sw = sway * t * t;
      const n = unit(add3(flat, up, 0.5));
      if ((look.tris ?? 2) === 1) {
        const a = vert(g, add3(p, wide, -w), n, 0.2, 0, col, LEAF, sw);
        const b = vert(g, add3(p, wide, w), n, 0.8, 0, col, LEAF, sw);
        const z = vert(g, add3(add3(p, out, L), [0, -1, 0], L * (look.hang ?? 0.3) * 0.5), n, 0.5, 1, end, LEAF, sw + 0.06);
        g.tri(a, b, z);
      } else {
        const mid = add3(p, out, L * 0.42);
        const a = vert(g, p, n, 0.5, 0, col, LEAF, sw);
        const b = vert(g, add3(mid, wide, -w), n, 0.2, 0.4, col, LEAF, sw + 0.03);
        const e2 = vert(g, add3(mid, wide, w), n, 0.8, 0.4, col, LEAF, sw + 0.03);
        const z = vert(g, add3(add3(p, out, L * 0.96), [0, -1, 0], L * (look.hang ?? 0.3)), unit(add3(n, out, 0.4)), 0.5, 1, end, LEAF, sw + 0.12);
        g.tri(a, b, e2);
        g.tri(b, z, e2);
      }
    }
  }
}

// ---------------------------------------------------------------- crowns, hedges and clipped shapes

/**
 * A thick mat of leaves, painted in greys so that the vertices can tint it. It covers the dark inside of crowns and
 * hedges, where real leaves would cost too much and nobody can see that they are missing.
 */
export const leafMat: PrintRef = print('leaf-mat', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#2c2f29';
  g.fillRect(0, 0, w, h);
  const layers = 7;
  for (let l = 0; l < layers; l++) {
    const k = l / (layers - 1);
    const n = 150;
    for (let i = 0; i < n; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const a = rnd() * 6.28;
      const len = 34 + rnd() * 26;
      const wide = len * (0.42 + rnd() * 0.16);
      const v = Math.round(66 + k * 142 + (rnd() - 0.5) * 46);
      const warm = rnd() * 16;
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        if (x + ox < -60 || x + ox > w + 60 || y + oy < -60 || y + oy > h + 60) continue;
        g.save();
        g.translate(x + ox, y + oy);
        g.rotate(a);
        const body = (): void => {
          g.beginPath();
          g.moveTo(-len / 2, 0);
          g.bezierCurveTo(-len * 0.2, -wide * 0.75, len * 0.25, -wide * 0.6, len / 2, 0);
          g.bezierCurveTo(len * 0.25, wide * 0.6, -len * 0.2, wide * 0.75, -len / 2, 0);
        };
        g.fillStyle = 'rgba(0,0,0,0.4)';
        g.save();
        g.translate(3, 5);
        body();
        g.fill();
        g.restore();
        g.fillStyle = `rgb(${v + warm},${v + 6},${v - 8})`;
        body();
        g.fill();
        // One half catches more light, and the rib shows
        g.fillStyle = 'rgba(255,255,240,0.13)';
        g.beginPath();
        g.moveTo(-len / 2, 0);
        g.bezierCurveTo(-len * 0.2, -wide * 0.75, len * 0.25, -wide * 0.6, len / 2, 0);
        g.fill();
        g.strokeStyle = 'rgba(245,250,220,0.3)';
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(-len / 2, 0);
        g.lineTo(len / 2, 0);
        g.stroke();
        g.restore();
      }
    }
  }
});

/** One facet of the leafy inside, with its own cut of the leaf mat; corners run round the facet */
export function matQuad(m: Model, p: [V3, V3, V3, V3], n: [V3, V3, V3, V3], c: [RGB, RGB, RGB, RGB], r: Rnd, sway = 0, ref: PrintRef = leafMat, metres = 1.3): void {
  const g = m.parts.solid;
  const slot = slotOf(m, ref);
  const s: Skin = { kind: PRINT_KIND, packed: 0 };
  const du = Math.min(0.96, Math.hypot(...sub3(p[1], p[0])) / metres);
  const dv = Math.min(0.96, Math.hypot(...sub3(p[3], p[0])) / metres);
  const u0 = 0.02 + r() * (0.96 - du);
  const v0 = 0.02 + r() * (0.96 - dv);
  const uv = [[0, 0], [du, 0], [du, dv], [0, dv]];
  const id = p.map((q, i) => {
    // Never quite facing up: dust would settle on it like fog
    const k = vert(g, q, n[i][1] > 0.5 ? unit([n[i][0], Math.max(0.001, Math.hypot(n[i][0], n[i][2])) * 0.6, n[i][2]]) : n[i], u0 + uv[i][0], v0 + uv[i][1], c[i], s, sway);
    g.print[k] = slot;
    return k;
  });
  g.tri(id[0], id[1], id[2]);
  g.tri(id[0], id[2], id[3]);
}

/** The part of a facet where `v` (one value per corner) is above zero, as facets again: cuts a mat to an uneven edge */
export function clipQuad(p: [V3, V3, V3, V3], v: [number, number, number, number]): Array<[V3, V3, V3, V3]> {
  if (v.every((x) => x > 0)) return [p];
  const out: V3[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    if (v[i] > 0) out.push(p[i]);
    if (v[i] > 0 !== v[j] > 0) out.push(add3(p[i], sub3(p[j], p[i]), v[i] / (v[i] - v[j])));
  }
  const list: Array<[V3, V3, V3, V3]> = [];
  for (let i = 1; i + 1 < out.length; i += 2) list.push([out[0], out[i], out[i + 1], out[i + 2] ?? out[i + 1]]);
  return list;
}

/** Round body of leaves: part of a crown, a bush, a piece of topiary. `r` is its size along X, Y and Z. */
export interface Clump {
  at: V3;
  r: V3;
  /** Turn about Y, degrees, for long ones */
  yaw?: number;
  /** Tip about its own X, degrees */
  tip?: number;
  /** 2 = round (default), 5 = a box with round corners */
  square?: number;
}

/** Stretches a direction so that it ends on a rounded box instead of a ball */
const boxed = (c: Clump, d: V3): V3 => {
  const p = c.square ?? 2;
  if (p === 2) return d;
  const k = Math.pow(Math.abs(d[0]) ** p + Math.abs(d[1]) ** p + Math.abs(d[2]) ** p, -1 / p);
  return [d[0] * k, d[1] * k, d[2] * k];
};
const boxedNormal = (c: Clump, d: V3): V3 => {
  const p = (c.square ?? 2) - 1;
  return d.map((x, i) => (Math.sign(x) * Math.abs(x) ** p) / c.r[i]) as V3;
};

export interface CrownLook {
  /** Several greens; each leaf takes one */
  colors: number[];
  /** Now and then a leaf of this colour */
  odd?: number;
  oddShare?: number;
  leaf: LeafLook;
  size: number;
  /** Width over length */
  wide?: number;
  /** Leaves per square metre of clump */
  density: number;
  /** Brightness at the bottom and top of the whole crown */
  light?: [number, number];
  sway?: number;
  /** How much rougher than a ball: 0 clipped, 0.25 wild */
  wild?: number;
  /** Radius of the dark inside, as a share of the clump; 0 = none */
  core?: number;
  coreColor?: number;
  /** Cells of the dark inside, round and up */
  coreCells?: [number, number];
  /** 0 = leaves lie flat on the surface, 1 = they stick straight out */
  stick?: number;
  /** Leaves hang down, as they do on tall trees */
  hang?: number;
  /** Leaves sit on twigs of this many, fanned out flat, instead of one by one */
  spray?: number;
  /** Size of the matted leaves inside, as metres per tile of the leaf mat */
  matScale?: number;
  /** Direction the roundest shading leans from; defaults to the middle of the crown */
  heart?: V3;
}

const turnClump = (c: Clump, v: V3): V3 => {
  const a = ((c.tip ?? 0) * Math.PI) / 180;
  const b = ((c.yaw ?? 0) * Math.PI) / 180;
  const y = v[1] * Math.cos(a) - v[2] * Math.sin(a);
  const z = v[1] * Math.sin(a) + v[2] * Math.cos(a);
  return [v[0] * Math.cos(b) + z * Math.sin(b), y, -v[0] * Math.sin(b) + z * Math.cos(b)];
};
const unturnClump = (c: Clump, v: V3): V3 => {
  const a = ((c.tip ?? 0) * Math.PI) / 180;
  const b = ((c.yaw ?? 0) * Math.PI) / 180;
  const x = v[0] * Math.cos(b) - v[2] * Math.sin(b);
  const z = v[0] * Math.sin(b) + v[2] * Math.cos(b);
  return [x, v[1] * Math.cos(a) + z * Math.sin(a), -v[1] * Math.sin(a) + z * Math.cos(a)];
};

/** How deep a point is inside a clump: under 1 is inside */
const within = (c: Clump, at: V3): number => {
  const q = unturnClump(c, sub3(at, c.at));
  const p = c.square ?? 2;
  return Math.pow(Math.abs(q[0] / c.r[0]) ** p + Math.abs(q[1] / c.r[1]) ** p + Math.abs(q[2] / c.r[2]) ** p, 1 / p);
};

/** Fills clumps with leaves round a dark, matted inside. Trees, bushes, topiary and hedges are all made with it. */
export function crown(m: Model, clumps: Clump[], look: CrownLook, r: Rnd): void {
  let lo = Infinity;
  let hi = -Infinity;
  const heart: V3 = [0, 0, 0];
  for (const c of clumps) {
    lo = Math.min(lo, c.at[1] - c.r[1]);
    hi = Math.max(hi, c.at[1] + c.r[1]);
    for (let i = 0; i < 3; i++) heart[i] += c.at[i] / clumps.length;
  }
  heart[1] = lo + (hi - lo) * 0.35;
  const mid = look.heart ?? heart;
  const [l0, l1] = look.light ?? [0.55, 1.1];
  const bright = (y: number): number => lerp(l0, l1, clamp01((y - lo) / Math.max(0.1, hi - lo)));
  const wild = look.wild ?? 0.15;
  const core = look.core ?? 0.8;
  const sway = look.sway ?? 0.25;
  const green = look.colors.map(rgb);
  const mats = rgb(look.coreColor ?? look.colors[0]);

  clumps.forEach((c, ci) => {
    const seed = ci * 3.7 + 1;
    if (core > 0) {
      const [nu, nv] = look.coreCells ?? [8, 5];
      // Boxy clumps get more cells near their edges, or they would be bevelled away
      const crisp = (t: number): number => {
        if ((c.square ?? 2) < 4) return t;
        const q = t - Math.floor(t);
        return Math.floor(t) + 0.5 + 0.5 * Math.sign(q - 0.5) * Math.pow(Math.abs(2 * q - 1), 1.8);
      };
      const point = (i: number, j: number): V3 => {
        const a = (crisp((((i + nu) % nu) / nu) * 4) * Math.PI) / 2;
        const b = (crisp((j / nv) * 2) * Math.PI) / 2;
        const d = boxed(c, [Math.sin(b) * Math.cos(a), -Math.cos(b), Math.sin(b) * Math.sin(a)]);
        const k = core * (1 + wild * 0.9 * lumps(d[0] * 2.4, d[1] * 2.4, d[2] * 2.4, seed));
        return add3(c.at, turnClump(c, [d[0] * c.r[0] * k, d[1] * c.r[1] * k, d[2] * c.r[2] * k]));
      };
      const normal = (p: V3): V3 => unit(add3(unit(sub3(p, c.at)), unit(sub3(p, mid)), 0.6));
      const tone = (p: V3): RGB => dim(mats, bright(p[1]) * 0.95);
      for (let j = 0; j < nv; j++) {
        for (let i = 0; i < nu; i++) {
          const q = [point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j)] as [V3, V3, V3, V3];
          if (clumps.some((o, k) => k !== ci && q.every((p) => within(o, p) < core * 0.9))) continue;
          matQuad(m, q, q.map(normal) as [V3, V3, V3, V3], q.map(tone) as [RGB, RGB, RGB, RGB], r, sway, leafMat, look.matScale);
        }
      }
    }
    // Surface of an ellipsoid, near enough
    const [a, b, d] = c.r;
    const area = 4 * Math.PI * Math.pow((Math.pow(a * b, 1.6) + Math.pow(a * d, 1.6) + Math.pow(b * d, 1.6)) / 3, 1 / 1.6);
    const per = look.spray ?? 1;
    const n = Math.round((area * look.density) / per);
    const spin = r() * 6;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const q = Math.sqrt(1 - y * y);
      const t = i * 2.39996 + spin + r() * 0.4;
      const s = boxed(c, [q * Math.cos(t), y, q * Math.sin(t)]);
      const k = (core > 0 ? lerp(core, 1, 0.35 + r() * 0.65) : 0.55 + 0.45 * Math.sqrt(r())) * (1 + wild * lumps(s[0] * 2.4, s[1] * 2.4, s[2] * 2.4, seed));
      const at = add3(c.at, turnClump(c, [s[0] * a * k, s[1] * b * k, s[2] * d * k]));
      if (clumps.some((o, j) => j !== ci && within(o, at) < core * 0.96 - 0.02)) continue;
      const out = unit(turnClump(c, boxedNormal(c, s)));
      const ang = r() * Math.PI * 2;
      const tx = unit(cross3(out, Math.abs(out[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
      const ty = cross3(tx, out);
      const flat = add3([tx[0] * Math.cos(ang), tx[1] * Math.cos(ang), tx[2] * Math.cos(ang)], ty, Math.sin(ang));
      const stick = (look.stick ?? 0.45) * (0.5 + r());
      const dir = unit(add3(add3(flat, out, stick * 1.2), [0, -1, 0], (look.hang ?? 0.25) * (0.6 + r() * 0.8)));
      const odd = look.odd !== undefined && r() < (look.oddShare ?? 0.05);
      const color = odd ? rgb(look.odd!) : pick(r, green);
      const deep = clamp01((k / (1 + wild) - core) / (1 - core + 0.001));
      const shade = bright(at[1]) * lerp(0.74, 1.06, deep) * (0.84 + r() * 0.32);
      const wide = unit(cross3(dir, out));
      for (let j = 0; j < per; j++) {
        const L = look.size * (0.72 + r() * 0.56);
        const f = per === 1 ? 0 : j / (per - 1);
        // The last leaf sits at the end of the twig, the others fan out to both sides
        const turn = per === 1 || j === per - 1 ? 0 : (j % 2 ? 1 : -1) * lerp(1.15, 0.7, f);
        leaf(m, look.leaf, {
          at: per === 1 ? at : add3(at, dir, f * look.size * per * 0.24),
          dir: turn ? add3([dir[0] * Math.cos(turn), dir[1] * Math.cos(turn), dir[2] * Math.cos(turn)], wide, Math.sin(turn)) : dir,
          up: out,
          roll: (r() - 0.5) * (per === 1 ? 1.1 : 0.7),
          len: L,
          width: L * (look.wide ?? 0.5) * (0.85 + r() * 0.3),
          shade: shade * (0.92 + r() * 0.16),
          color,
          round: add3(c.at, sub3(mid, c.at), 0.5),
          roundness: 0.62,
          sway: [sway, sway * 1.5],
        });
      }
    }
  });
}

// ---------------------------------------------------------------- bark

/** Birch bark in greys: smooth white with dark lips. Wraps round the trunk once. */
export const birchBark: PrintRef = print('birch-bark', 256, 384, (g, w, h, rnd) => {
  g.fillStyle = '#dcd8cd';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(${120 + rnd() * 60},${105 + rnd() * 50},${85 + rnd() * 40},${0.05 + rnd() * 0.12})`;
    const y = rnd() * h;
    g.fillRect(0, y, w, 1 + rnd() * 9);
  }
  for (let i = 0; i < 90; i++) {
    const y = rnd() * h;
    const x = rnd() * w;
    const l = 6 + rnd() * rnd() * 90;
    g.fillStyle = `rgba(34,29,25,${0.45 + rnd() * 0.5})`;
    for (const o of [0, -w]) {
      g.beginPath();
      g.ellipse(x + o + l / 2, y, l / 2, 0.8 + rnd() * 2.2, 0, 0, 7);
      g.fill();
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = rnd() * w;
    const y = 30 + rnd() * (h - 60);
    const s = 9 + rnd() * 16;
    g.fillStyle = 'rgba(28,24,21,0.92)';
    g.beginPath();
    g.moveTo(x - s * 1.7, y + s * 0.8);
    g.quadraticCurveTo(x, y - s * 1.5, x + s * 1.7, y + s * 0.8);
    g.quadraticCurveTo(x, y - s * 0.1, x - s * 1.7, y + s * 0.8);
    g.fill();
  }
});

/** Furrowed bark in greys, for limbs near the eye. Wraps round once. */
export const oakBark: PrintRef = print('oak-bark', 384, 512, (g, w, h, rnd) => {
  g.fillStyle = '#5f5c57';
  g.fillRect(0, 0, w, h);
  // Long plates between dark furrows
  for (let i = 0; i < 520; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const pw = 7 + rnd() * 15;
    const ph = 26 + rnd() * 64;
    const v = 96 + rnd() * 84;
    const tilt = (rnd() - 0.5) * 0.12;
    const cracks = [rnd(), rnd(), rnd()];
    for (const ox of [0, w, -w])
      for (const oy of [0, h, -h]) {
        if (x + ox < -20 || x + ox > w + 20 || y + oy < -90 || y + oy > h + 90) continue;
        g.save();
        g.translate(x + ox, y + oy);
        g.rotate(tilt);
        g.fillStyle = 'rgba(18,16,14,0.85)';
        g.beginPath();
        g.ellipse(2, 2, pw / 2 + 2.5, ph / 2 + 3, 0, 0, 7);
        g.fill();
        g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.92})`;
        g.beginPath();
        g.ellipse(0, 0, pw / 2, ph / 2, 0, 0, 7);
        g.fill();
        g.fillStyle = 'rgba(255,250,235,0.16)';
        g.beginPath();
        g.ellipse(-pw * 0.16, -2, pw * 0.2, ph * 0.4, 0, 0, 7);
        g.fill();
        g.strokeStyle = 'rgba(20,16,12,0.35)';
        g.lineWidth = 1;
        for (const c of cracks) {
          const cy = (c - 0.5) * ph * 0.8;
          g.beginPath();
          g.moveTo(-pw * 0.45, cy);
          g.lineTo(pw * 0.45, cy + (((c * 7) % 1) - 0.5) * 6);
          g.stroke();
        }
        g.restore();
      }
  }
});
