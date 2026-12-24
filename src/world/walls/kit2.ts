import * as THREE from 'three';
import { M, type Matter } from '../stage/matter';
import { Model, type Pose, type V3, prop } from '../stage/model';
import { type PrintRef, print } from '../stage/prints';

/**
 * Cheap shapes for walls and ceilings: only what can be seen gets drawn. `Model.box` makes six bevelled faces, a
 * wall panel needs one and its rim. Walking along walls and filling bays is in `walk.ts`.
 */

export type V2 = [number, number];

// ------------------------------------------------------------------ loose quads

/** Open surface collected quad by quad and handed to the model as one part. Uvs are metres. */
export class Skin {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uv: number[] = [];
  private readonly idx: number[] = [];

  vertex(p: V3, n: V3, u: number, v: number): number {
    this.pos.push(...p);
    this.nor.push(...n);
    this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }

  /** Quad through four corners in order round it, turned so that it faces its normals */
  quad(p: [V3, V3, V3, V3], n: V3 | [V3, V3, V3, V3], uv?: [V2, V2, V2, V2]): void {
    const ns = (Array.isArray(n[0]) ? n : [n, n, n, n]) as [V3, V3, V3, V3];
    const avg = [0, 1, 2].map((k) => ns[0][k] + ns[1][k] + ns[2][k] + ns[3][k]);
    const flat = (q: V3): V2 => {
      const ax = Math.abs(avg[0]);
      const ay = Math.abs(avg[1]);
      const az = Math.abs(avg[2]);
      return az >= ax && az >= ay ? [q[0], q[1]] : ax >= ay ? [q[2], q[1]] : [q[0], q[2]];
    };
    const i = p.map((q, k) => this.vertex(q, ns[k], ...(uv ? uv[k] : flat(q))));
    const e1 = [0, 1, 2].map((k) => p[1][k] - p[0][k]);
    const e2 = [0, 1, 2].map((k) => p[2][k] - p[0][k]);
    let g = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (Math.hypot(...(g as V3)) < 1e-9) {
      const e3 = [0, 1, 2].map((k) => p[3][k] - p[0][k]);
      g = [e2[1] * e3[2] - e2[2] * e3[1], e2[2] * e3[0] - e2[0] * e3[2], e2[0] * e3[1] - e2[1] * e3[0]];
    }
    if (g[0] * avg[0] + g[1] * avg[1] + g[2] * avg[2] >= 0) this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    else this.idx.push(i[0], i[2], i[1], i[0], i[3], i[2]);
  }

  tri(p: [V3, V3, V3], n: V3 | [V3, V3, V3]): void {
    const ns = (Array.isArray(n[0]) ? n : [n, n, n]) as [V3, V3, V3];
    this.quad([p[0], p[1], p[2], p[2]], [ns[0], ns[1], ns[2], ns[2]]);
    this.idx.length -= 3;
  }

  get empty(): boolean {
    return this.idx.length === 0;
  }

  /** Puts the collected surface into a model */
  into(m: Model, mat: Matter, pose: Pose & { leaf?: boolean } = {}): void {
    if (this.empty) return;
    const ou = m.random() * 7;
    const ov = m.random() * 7;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv.map((x, i) => x + (i % 2 === 0 ? ou : ov)), 2));
    g.setIndex(this.idx);
    m.geo(g, mat, pose);
  }
}

// ------------------------------------------------------------------ flat things

type Side = 'l' | 'r' | 't' | 'b';

/**
 * Panel seen from the front: a face with a rolled edge and its rim, no back. Centred in X, standing on `at`, its
 * back at `at[2]`. 18 triangles. `sides` leaves out rims that nobody sees.
 */
export function slab(m: Model, w: number, h: number, d: number, mat: Matter, pose: Pose & { bevel?: number; sides?: string } = {}): void {
  const s = new Skin();
  slabInto(s, 0, 0, 0, w, h, d, Math.min(pose.bevel ?? 0.012, d * 0.9, w * 0.4, h * 0.4), pose.sides ?? 'lrtb');
  s.into(m, mat, pose);
}

/** The same into a surface that is being collected, so that fifty slats are one part; `x` is the middle, `y` the foot */
export function slabInto(s: Skin, x: number, y: number, z: number, w: number, h: number, d: number, b = 0.008, sides = 'lrtb'): void {
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const y1 = y + h;
  const z1 = z + d;
  const N: V3 = [0, 0, 1];
  s.quad([[x0 + b, y + b, z1], [x1 - b, y + b, z1], [x1 - b, y1 - b, z1], [x0 + b, y1 - b, z1]], N);
  const rim: Record<Side, { n: V3; a: V2; b: V2; ia: V2; ib: V2 }> = {
    l: { n: [-1, 0, 0], a: [x0, y], b: [x0, y1], ia: [x0 + b, y + b], ib: [x0 + b, y1 - b] },
    r: { n: [1, 0, 0], a: [x1, y], b: [x1, y1], ia: [x1 - b, y + b], ib: [x1 - b, y1 - b] },
    t: { n: [0, 1, 0], a: [x0, y1], b: [x1, y1], ia: [x0 + b, y1 - b], ib: [x1 - b, y1 - b] },
    b: { n: [0, -1, 0], a: [x0, y], b: [x1, y], ia: [x0 + b, y + b], ib: [x1 - b, y + b] },
  };
  for (const k of ['l', 'r', 't', 'b'] as Side[]) {
    const e = rim[k];
    if (b > 0) s.quad([[...e.a, z1 - b], [...e.b, z1 - b], [...e.ib, z1], [...e.ia, z1]], [e.n, e.n, N, N]);
    if (sides.includes(k) && d > b) s.quad([[...e.a, z], [...e.b, z], [...e.b, z1 - b], [...e.a, z1 - b]], e.n);
  }
}

/** Window or picture frame: `w` by `h` outside, bars `t` wide, standing `d` proud. The hole goes right through. */
export function rim(m: Model, w: number, h: number, t: number, d: number, mat: Matter, pose: Pose & { bevel?: number; inner?: number } = {}): void {
  const s = new Skin();
  const b = Math.min(pose.bevel ?? 0.012, t * 0.3, d * 0.8);
  const N: V3 = [0, 0, 1];
  const ring = (k: number): V2[] => [[-w / 2 + k, k], [w / 2 - k, k], [w / 2 - k, h - k], [-w / 2 + k, h - k]];
  const O: V3[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
  const back = pose.inner ?? 0;
  const [o, oi, ii, i] = [ring(0), ring(b), ring(t - b), ring(t)];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    const out = O[k];
    const into: V3 = [-out[0], -out[1], 0];
    s.quad([[...oi[k], d], [...oi[j], d], [...ii[j], d], [...ii[k], d]], N);
    s.quad([[...o[k], d - b], [...o[j], d - b], [...oi[j], d], [...oi[k], d]], [out, out, N, N]);
    s.quad([[...ii[k], d], [...ii[j], d], [...i[j], d - b], [...i[k], d - b]], [N, N, into, into]);
    s.quad([[...o[k], 0], [...o[j], 0], [...o[j], d - b], [...o[k], d - b]], out);
    s.quad([[...i[k], back], [...i[j], back], [...i[j], d - b], [...i[k], d - b]], into);
  }
  s.into(m, mat, pose);
}

// ------------------------------------------------------------------ rolled sections

interface Strip {
  a: V2;
  b: V2;
  na: V2;
  nb: V2;
  /** Running length at both edges */
  u0: number;
  u1: number;
}

/**
 * Edges of a rolled section. Points run upwards (or from left to right) as [out from the wall, along]. Corners
 * sharper than `crease` degrees get a small `bevel`, softer ones are shaded smooth.
 */
function strips(section: V2[], bevel: number, crease: number, closed = false): Strip[] {
  const cos = Math.cos((crease * Math.PI) / 180);
  const unit = (p: V2, q: V2): V2 => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  };
  const len = (p: V2, q: V2) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const pts: Array<{ p: V2; soft: boolean }> = [];
  section.forEach((p, i) => {
    const prev = section[i - 1] ?? (closed ? section[section.length - 1] : undefined);
    const next = section[i + 1] ?? (closed ? section[0] : undefined);
    if (!prev || !next) {
      pts.push({ p, soft: false });
      return;
    }
    const d0 = unit(prev, p);
    const d1 = unit(p, next);
    if (d0[0] * d1[0] + d0[1] * d1[1] > cos) {
      pts.push({ p, soft: true });
      return;
    }
    const b = Math.min(bevel, len(prev, p) * 0.4, len(p, next) * 0.4);
    if (b < 1e-4) {
      pts.push({ p, soft: false });
      return;
    }
    pts.push({ p: [p[0] - d0[0] * b, p[1] - d0[1] * b], soft: true }, { p: [p[0] + d1[0] * b, p[1] + d1[1] * b], soft: true });
  });
  if (closed) pts.push(pts[0]);
  const out: Strip[] = [];
  let u = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = len(pts[i].p, pts[i + 1].p);
    if (l < 1e-6) continue;
    const d = unit(pts[i].p, pts[i + 1].p);
    const n: V2 = [d[1], -d[0]];
    out.push({ a: pts[i].p, b: pts[i + 1].p, na: n, nb: n, u0: u, u1: u + l });
    u += l;
  }
  const flat = out.map((s) => s.na);
  const long = out.map((s) => len(s.a, s.b));
  const blend = (p: V2, q: V2): V2 => {
    const l = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1;
    return [(p[0] + q[0]) / l, (p[1] + q[1]) / l];
  };
  out.forEach((s, i) => {
    const before = i > 0 ? i - 1 : closed ? out.length - 1 : -1;
    const after = i < out.length - 1 ? i + 1 : closed ? 0 : -1;
    const small = long[i] <= bevel * 1.6;
    const join = (j: number): V2 => {
      // The bevel takes the normals of its neighbours, so that light rolls over it and paint chips there
      if (small && long[j] > bevel * 1.6) return flat[j];
      if (!small && long[j] <= bevel * 1.6) return flat[i];
      return flat[i][0] * flat[j][0] + flat[i][1] * flat[j][1] > cos ? blend(flat[i], flat[j]) : flat[i];
    };
    if (before >= 0) s.na = join(before);
    if (after >= 0) s.nb = join(after);
  });
  return out;
}

export interface SectionOptions {
  bevel?: number;
  crease?: number;
  /** Close both ends with a flat cap */
  ends?: boolean;
  /** Join the last point to the first */
  closed?: boolean;
  /** Extra cuts along the length, so that corner shadows can fall across it */
  cuts?: number;
}

function capFaces(section: V2[], put: (tri: [V2, V2, V2]) => void): void {
  const v = section.map(([x, y]) => new THREE.Vector2(x, y));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) put([section[a], section[b], section[c]]);
}

/** Section [out, up] drawn along X: rails, ledges, cornices, slats, corrugated sheet lying down. Centred on `at`. */
export function moulding(m: Model, section: V2[], length: number, mat: Matter, pose: Pose & SectionOptions = {}): void {
  const s = new Skin();
  const n = pose.cuts ?? 1;
  for (const q of strips(section, pose.bevel ?? 0.012, pose.crease ?? 28, pose.closed)) {
    for (let i = 0; i < n; i++) {
      const x0 = -length / 2 + (length * i) / n;
      const x1 = x0 + length / n;
      const na: V3 = [0, q.na[1], q.na[0]];
      const nb: V3 = [0, q.nb[1], q.nb[0]];
      s.quad([[x0, q.a[1], q.a[0]], [x1, q.a[1], q.a[0]], [x1, q.b[1], q.b[0]], [x0, q.b[1], q.b[0]]], [na, na, nb, nb], [[x0, q.u0], [x1, q.u0], [x1, q.u1], [x0, q.u1]]);
    }
  }
  if (pose.ends) for (const e of [-1, 1]) capFaces(section, (t) => s.tri(t.map(([o, y]) => [(e * length) / 2, y, o] as V3) as [V3, V3, V3], [e, 0, 0]));
  s.into(m, mat, pose);
}

/** Section [out, sideways] drawn upwards: columns, channels, corrugated sheet. Stands on `at`. */
export function upright(m: Model, section: V2[], height: number, mat: Matter, pose: Pose & SectionOptions = {}): void {
  const s = new Skin();
  const n = pose.cuts ?? 1;
  for (const q of strips(section, pose.bevel ?? 0.012, pose.crease ?? 28, pose.closed)) {
    for (let i = 0; i < n; i++) {
      const y0 = (height * i) / n;
      const y1 = y0 + height / n;
      const na: V3 = [q.na[1], 0, q.na[0]];
      const nb: V3 = [q.nb[1], 0, q.nb[0]];
      s.quad([[q.a[1], y0, q.a[0]], [q.b[1], y0, q.b[0]], [q.b[1], y1, q.b[0]], [q.a[1], y1, q.a[0]]], [na, nb, nb, na], [[q.u0, y0], [q.u1, y0], [q.u1, y1], [q.u0, y1]]);
    }
  }
  if (pose.ends) {
    capFaces(section, (t) => s.tri(t.map(([o, x]) => [x, height, o] as V3) as [V3, V3, V3], [0, 1, 0]));
    capFaces(section, (t) => s.tri(t.map(([o, x]) => [x, 0, o] as V3) as [V3, V3, V3], [0, -1, 0]));
  }
  s.into(m, mat, pose);
}

/** One line of a swept rail: where it is and which way is out */
export interface Station {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  s: number;
}

/** Section [out, up] carried along stations, for rails and ledges that follow a curved wall */
export function sweep(m: Model, stations: Station[], section: V2[], mat: Matter, opts: SectionOptions = {}): void {
  const s = new Skin();
  const at = (t: Station, q: V2): V3 => [t.x + t.nx * q[0], t.y + q[1], t.z + t.nz * q[0]];
  const nor = (t: Station, n: V2): V3 => [t.nx * n[0], n[1], t.nz * n[0]];
  for (const q of strips(section, opts.bevel ?? 0.012, opts.crease ?? 28, opts.closed)) {
    for (let i = 0; i < stations.length - 1; i++) {
      const a = stations[i];
      const b = stations[i + 1];
      s.quad([at(a, q.a), at(b, q.a), at(b, q.b), at(a, q.b)], [nor(a, q.na), nor(b, q.na), nor(b, q.nb), nor(a, q.nb)], [[a.s, q.u0], [b.s, q.u0], [b.s, q.u1], [a.s, q.u1]]);
    }
  }
  if (opts.ends !== false) {
    for (const [t, o] of [[stations[0], stations[1]], [stations[stations.length - 1], stations[stations.length - 2]]]) {
      const l = Math.hypot(t.x - o.x, t.z - o.z) || 1;
      capFaces(section, (tri) => s.tri(tri.map((q) => at(t, q)) as [V3, V3, V3], [(t.x - o.x) / l, 0, (t.z - o.z) / l]));
    }
  }
  s.into(m, mat);
}

// ------------------------------------------------------------------ sections to draw with

/** Rectangle standing `d` proud between two heights */
export const bar = (d: number, y0: number, y1: number, back = 0): V2[] => [[back, y0], [d, y0], [d, y1], [back, y1]];

/** Half round of radius `r` with its middle at [out, y], for pipes that lie against a wall */
export const round = (out: number, y: number, r: number, sides = 9): V2[] =>
  Array.from({ length: sides }, (_, i) => {
    const a = -Math.PI / 2 + (i / sides) * Math.PI * 2;
    return [out + Math.cos(a) * r, y + Math.sin(a) * r] as V2;
  });

/** The same without its back, for pipes nobody can look behind. Not closed; give it `crease: 60`. */
export const front = (out: number, y: number, r: number, n = 5): V2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (-0.66 + (i / n) * 1.32) * Math.PI;
    return [out + Math.cos(a) * r, y + Math.sin(a) * r] as V2;
  });

/** Trapezoid corrugation from -w/2 to w/2: `pitch` per wave, `d` deep, standing on `base` */
export function waves(w: number, pitch: number, d: number, base = 0.02): V2[] {
  const n = Math.max(1, Math.round(w / pitch));
  const p = w / n;
  const out: V2[] = [[base, -w / 2]];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + i * p;
    out.push([base, x + p * 0.18], [base + d, x + p * 0.32], [base + d, x + p * 0.68], [base, x + p * 0.82]);
  }
  out.push([base, w / 2]);
  return out;
}

/** Rolled steel column seen from the front: two flanges and the web between, standing `d` proud, `w` wide */
export const column = (w: number, d: number, t = 0.045): V2[] => [
  [0, -w / 2], [t, -w / 2], [t, -t * 0.8], [d - t, -t * 0.8], [d - t, -w / 2], [d, -w / 2], [d, w / 2], [d - t, w / 2], [d - t, t * 0.8], [t, t * 0.8], [t, w / 2], [0, w / 2],
];

/** Channel lying open to the wall */
export const channel = (w: number, d: number): V2[] => [[0, -w / 2], [d, -w / 2], [d, w / 2], [0, w / 2]];

// ------------------------------------------------------------------ fastenings and masonry

/** Rivet heads at [x, y, z], pointing towards +Z. 5 triangles each, all one part. */
export function rivets(m: Model, at: V3[], mat: Matter, r = 0.022): void {
  const s = new Skin();
  for (const [x, y, z] of at) {
    const p = (i: number): V2 => [Math.cos((i * Math.PI * 2) / 5 + 0.3), Math.sin((i * Math.PI * 2) / 5 + 0.3)];
    for (let i = 0; i < 5; i++) {
      const [a, b] = [p(i), p(i + 1)];
      const n = (q: V2): V3 => [q[0] * 0.92, q[1] * 0.92, 0.4];
      s.tri([[x + a[0] * r, y + a[1] * r, z], [x + b[0] * r, y + b[1] * r, z], [x, y, z + r * 0.6]], [n(a), n(b), [0, 0, 1]]);
    }
  }
  s.into(m, mat);
}

/** Square-headed bolts at [x, y, z], pointing towards +Z, each turned a little differently. 10 triangles each. */
export function bolts(m: Model, at: V3[], mat: Matter, r = 0.03, h = 0.022): void {
  const s = new Skin();
  for (const [x, y, z] of at) {
    const turn = m.random() * 1.57;
    const p = (i: number): V2 => [Math.cos(turn + (i * Math.PI) / 2) * r, Math.sin(turn + (i * Math.PI) / 2) * r];
    for (let i = 0; i < 4; i++) {
      const a = p(i);
      const b = p(i + 1);
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
      s.quad([[x + a[0], y + a[1], z], [x + b[0], y + b[1], z], [x + b[0] * 0.9, y + b[1] * 0.9, z + h], [x + a[0] * 0.9, y + a[1] * 0.9, z + h]], [(a[0] + b[0]) / l, (a[1] + b[1]) / l, 0]);
    }
    const q = (i: number): V3 => [x + p(i)[0] * 0.9, y + p(i)[1] * 0.9, z + h];
    s.quad([q(0), q(1), q(2), q(3)], [0, 0, 1]);
  }
  s.into(m, mat);
}

/** Evenly spaced numbers from `a` to `b`, both included, about `gap` apart */
export function steps(a: number, b: number, gap: number): number[] {
  const n = Math.max(1, Math.round(Math.abs(b - a) / gap));
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
}

/** Points along the edge of a rectangle, for rivets round a plate; `x` is its middle, `y` its foot */
export function around(x: number, y: number, z: number, w: number, h: number, gap: number, inset = 0.05): V3[] {
  const x0 = x - w / 2 + inset;
  const x1 = x + w / 2 - inset;
  const y0 = y + inset;
  const y1 = y + h - inset;
  return [
    ...steps(x0, x1, gap).flatMap((q): V3[] => [[q, y0, z], [q, y1, z]]),
    ...steps(y0, y1, gap).slice(1, -1).flatMap((q): V3[] => [[x0, q, z], [x1, q, z]]),
  ];
}

/**
 * Masonry between -w/2 and w/2: a dark bed with rows of bricks in front, each with softly rounded shading and a
 * tiny step in or out. `inside(x, y)` leaves bricks out where it says false. `colors` are dealt out at random.
 */
export function bricks(
  m: Model,
  w: number,
  h: number,
  opts: { at?: V3; bw?: number; bh?: number; gap?: number; proud?: number; colors: Matter[]; bed: Matter; inside?: (x: number, y: number) => boolean; bond?: number }
): void {
  const { bw = 0.44, bh = 0.2, gap = 0.016, proud = 0.05 } = opts;
  const [ax, ay, az] = opts.at ?? [0, 0, 0];
  const rows = Math.max(1, Math.round(h / bh));
  const rh = h / rows;
  const sets = opts.colors.map(() => new Skin());
  const bed = new Skin();
  slabInto(bed, ax, ay, az, w, h, proud - 0.014, 0);
  bed.into(m, opts.bed);
  const tip = 0.2;
  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 0 ? 0 : bw * (opts.bond ?? 0.5);
    for (let x = -w / 2 - shift; x < w / 2 - 0.02; x += bw) {
      const x0 = Math.max(-w / 2, x) + gap / 2;
      const x1 = Math.min(w / 2, x + bw) - gap / 2;
      if (x1 - x0 < 0.05) continue;
      const y0 = r * rh + gap / 2;
      const y1 = (r + 1) * rh - gap / 2;
      const out = az + proud + (m.random() - 0.5) * 0.02 - (m.random() > 0.96 ? 0.03 : 0);
      if (opts.inside && !opts.inside((x0 + x1) / 2, (y0 + y1) / 2)) continue;
      const q = sets[Math.floor(m.random() * sets.length)];
      const l = Math.hypot(tip, tip, 1);
      const n = (a: number, b: number): V3 => [(a * tip) / l, (b * tip) / l, 1 / l];
      q.quad([[ax + x0, ay + y0, out], [ax + x1, ay + y0, out], [ax + x1, ay + y1, out], [ax + x0, ay + y1, out]], [n(-1, -1), n(1, -1), n(1, 1), n(-1, 1)]);
    }
  }
  sets.forEach((s, i) => s.into(m, opts.colors[i]));
}

// ------------------------------------------------------------------ round and square stock

/** Bent rod, hose, cable or rail with just enough sides and joints for its thickness */
export function wire(m: Model, points: V3[], r: number, mat: Matter, opts: Pose & { sides?: number; corner?: number; closed?: boolean; r2?: number } = {}): void {
  const sides = opts.sides ?? (r < 0.02 ? 3 : r < 0.045 ? 5 : r < 0.1 ? 7 : 9);
  m.tube(points, r, mat, { ...opts, sides, segments: opts.closed ? points.length : Math.max(3, Math.round((points.length - 1) * 1.7)) });
}

/** Block that only gets bevels where somebody could see them */
export function block(m: Model, w: number, h: number, d: number, mat: Matter, pose: Pose & { bevel?: number; mid?: boolean } = {}): void {
  const s = [w, h, d].sort((a, b) => a - b);
  m.box(w, h, d, mat, s[1] < 0.13 || s[2] < 0.26 ? { ...pose, bevel: 0 } : pose);
}

/** Round bar, button, flange or lid with sides to match its size */
export function stub(m: Model, r: number, h: number, mat: Matter, pose: Pose & { r2?: number; sides?: number; bevel?: number; open?: boolean } = {}): void {
  m.cyl(r, h, mat, { ...pose, sides: pose.sides ?? (r < 0.03 ? 5 : r < 0.09 ? 8 : r < 0.25 ? 11 : 18), bevel: pose.bevel ?? (r < 0.16 ? 0 : undefined) });
}

// ------------------------------------------------------------------ small hardware

/** Hand wheel facing +Z: rim, spokes, hub. `r` 0.1 for a valve, 0.35 for a door. */
export const handwheel = prop((m, r: number, color: number, spokes: number = 4) => {
  const mat = M.paint(color, { wear: 0.8 });
  const n = r > 0.18 ? 16 : 11;
  wire(m, Array.from({ length: n }, (_, i): V3 => [Math.cos((i * Math.PI * 2) / n) * r, Math.sin((i * Math.PI * 2) / n) * r, 0.05 + r * 0.12]), Math.max(0.01, r * 0.1), mat, { closed: true, sides: 4 });
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2 + 0.4;
    m.tube([[0, 0, 0.05], [Math.cos(a) * r, Math.sin(a) * r, 0.05 + r * 0.12]], Math.max(0.006, r * 0.06), mat, { sides: 3 });
  }
  stub(m, r * 0.2, 0.09, M.steel(0x7c8082), { rot: [90, 0, 0], sides: 6 });
});

/** Pressure gauge facing +Z, needle at `turn` (0..1) */
export const gauge = prop((m, r: number, turn: number, glow: number = 0) => {
  m.lathe([[0, 0], [r, 0], [r * 1.08, r * 0.12], [r * 1.08, r * 0.4], [r, r * 0.5], [r * 0.9, r * 0.36], [0, r * 0.36]], M.polished(0x9a7a3c, { rough: 0.35, wear: 0.6 }), { rot: [90, 0, 0], sides: 12 });
  m.print(DIAL, r * 1.8, r * 1.8, { at: [0, 0, r * 0.37 + 0.002], glow, glowMode: 'steady' });
  const a = 225 - turn * 270;
  m.box(r * 0.07, r * 0.78, 0.004, M.paint(0x14110d), { at: [0, 0, r * 0.4], rot: [0, 0, a - 90], bevel: 0 });
});

const DIAL: PrintRef = print('w2-dial', 96, 96, (g, w) => {
  const c = w / 2;
  g.fillStyle = '#d8d0b8';
  g.beginPath();
  g.arc(c, c, c - 1, 0, 7);
  g.fill();
  for (let i = 0; i <= 18; i++) {
    const a = ((135 + i * 15) * Math.PI) / 180;
    const r0 = i % 3 === 0 ? 0.62 : 0.74;
    g.strokeStyle = i > 14 ? '#8a2a1a' : '#26211a';
    g.lineWidth = i % 3 === 0 ? 4 : 2;
    g.beginPath();
    g.moveTo(c + Math.cos(a) * c * r0, c + Math.sin(a) * c * r0);
    g.lineTo(c + Math.cos(a) * c * 0.88, c + Math.sin(a) * c * 0.88);
    g.stroke();
  }
});

/** Links of chain from [x, y, z] straight down, turned by a quarter each. Seen from the front only, unless `round`. */
export function chain(m: Model, at: V3, length: number, mat: Matter, link = 0.09, round = false): void {
  const s = new Skin();
  const n = Math.max(1, Math.round(length / (link * 0.72)));
  const w = link * 0.36;
  const t = link * 0.11;
  for (let i = 0; i < n; i++) {
    const y = at[1] - (i + 0.5) * link * 0.72;
    for (const back of round ? [1, -1] : [1]) {
      for (const flip of round ? [i % 2 === 1, i % 2 === 0] : [i % 2 === 1]) {
        // Face on: two bars with a bridge at both ends. Edge on: one bar.
        const put = (a: number, b: number): V3 => (round && flip === (i % 2 === 0) ? [at[0], y + b, at[2] + a] : [at[0] + a, y + b, at[2] + (flip ? t : 0)]);
        const face: V3 = round && flip === (i % 2 === 0) ? [back, 0, 0] : [0, 0, back];
        if (flip) s.quad([put(-t, -link / 2), put(t, -link / 2), put(t, link / 2), put(-t, link / 2)], face);
        else {
          for (const e of [-1, 1]) {
            s.quad([put(e * w - t, -link / 2), put(e * w + t, -link / 2), put(e * w + t, link / 2), put(e * w - t, link / 2)], face);
            s.quad([put(-w, e * link * 0.5 - t), put(w, e * link * 0.5 - t), put(w, e * link * 0.5 + t), put(-w, e * link * 0.5 + t)], face);
          }
        }
      }
    }
  }
  s.into(m, mat);
}

// ------------------------------------------------------------------ shadows, dirt and scars

/** Dark at the top and nothing at the foot: the shadow under a ledge */
const SHADE = print('w2-shade', 16, 96, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, 'rgba(0,0,0,0.82)');
  s.addColorStop(0.25, 'rgba(0,0,0,0.42)');
  s.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
});

/** Shadow under something that sticks out: its top edge at `y`, fading out `h` below. Lay it a few millimetres off the panel. */
export const shadeBelow = (m: Model, x: number, y: number, z: number, w: number, h: number): void => {
  m.print(SHADE, w, h, { at: [x, y - h / 2, z] });
};

/** The same standing on its foot: dark at the bottom, for corners above ledges and floors */
export const shadeAbove = (m: Model, x: number, y: number, z: number, w: number, h: number): void => {
  m.print(SHADE, w, h, { at: [x, y + h / 2, z], rot: [0, 0, 180] });
};

const streaks = (key: string, w: number, h: number, count: number, color: () => string) =>
  print(key, w, h, (g, pw, ph, rnd) => {
    for (let i = 0; i < count; i++) {
      const x = rnd() * pw;
      const len = ph * (0.25 + rnd() * rnd() * 0.75);
      const wide = 1 + rnd() * rnd() * 7;
      const s = g.createLinearGradient(0, 0, 0, len);
      const c = color();
      s.addColorStop(0, `rgba(${c},${0.25 + rnd() * 0.35})`);
      s.addColorStop(0.5, `rgba(${c},${0.12 + rnd() * 0.16})`);
      s.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = s;
      g.beginPath();
      g.moveTo(x - wide, 0);
      g.lineTo(x + wide, 0);
      g.quadraticCurveTo(x + wide * 0.5, len * 0.6, x + wide * 0.15, len);
      g.lineTo(x - wide * 0.15, len);
      g.quadraticCurveTo(x - wide * 0.5, len * 0.6, x - wide, 0);
      g.fill();
    }
  });

/** Water and rust that ran down a wall; lay it with its top under a ledge or a bolt row */
export const RUST_RUNS: PrintRef[] = [0, 1].map((i) => streaks(`w2-rust-${i}`, 192, 224, 16, () => (i === 0 ? '74,38,16' : '46,30,18')));
/** Oil and black water */
export const OIL_RUNS = streaks('w2-oil', 160, 256, 13, () => '10,9,8');
/** Pale lime and salt */
export const SALT_RUNS = streaks('w2-salt', 160, 192, 12, () => '176,170,150');

/** Dirt splashed up from the deck: dense below, gone at the top */
export const SPLASH = print('w2-splash', 256, 112, (g, w, h, rnd) => {
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w;
    const r = 8 + rnd() * 26;
    const y = h - rnd() * rnd() * h * 0.55;
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(22,18,14,${0.2 + rnd() * 0.16})`);
    s.addColorStop(1, 'rgba(22,18,14,0)');
    g.fillStyle = s;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
});

/** Smoke stain: black at the foot, licking upwards */
export const SOOT = print('w2-soot', 160, 256, (g, w, h, rnd) => {
  for (let i = 0; i < 70; i++) {
    const t = rnd();
    const x = w / 2 + (rnd() - 0.5) * w * (0.35 + t * 0.35);
    const y = h * (1 - t * 0.86);
    const r = (0.1 + rnd() * 0.17) * w * (1.15 - t * 0.3);
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(6,5,5,${(1 - t) * 0.3})`);
    s.addColorStop(1, 'rgba(6,5,5,0)');
    g.fillStyle = s;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
});

/** Paint scraped off sideways by two centuries of forklifts, bright metal showing */
export const SCRAPES = print('w2-scrapes', 384, 72, (g, w, h, rnd) => {
  for (let i = 0; i < 34; i++) {
    const y = h * (0.12 + rnd() * 0.76);
    const x = rnd() * w * 0.8;
    const l = w * (0.05 + rnd() * rnd() * 0.5);
    g.strokeStyle = rnd() > 0.4 ? `rgba(150,152,150,${0.3 + rnd() * 0.5})` : `rgba(40,24,16,${0.3 + rnd() * 0.5})`;
    g.lineWidth = 0.7 + rnd() * 3.4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + l * 0.6, y + (rnd() - 0.5) * 5);
    g.lineTo(x + l, y + (rnd() - 0.5) * 9);
    g.stroke();
  }
});

/** Four long gouges with bright lips: something wanted to get in */
export const CLAWS: PrintRef[] = [0, 1].map((v) =>
  print(`w2-claws-${v}`, 192, 256, (g, w, h, rnd) => {
    const n = v === 0 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const x = w * (0.18 + (i * 0.62) / (n - 1)) + (rnd() - 0.5) * 10;
      const y0 = h * (0.03 + rnd() * 0.14);
      const y1 = h * (0.72 + rnd() * 0.24);
      const lean = w * (v === 0 ? -0.16 : 0.2);
      for (const [wide, c, o] of [[11, 'rgba(158,156,148,0.6)', -1.5], [7.5, 'rgba(12,10,9,0.96)', 0]] as Array<[number, string, number]>) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x + o, y0);
        g.quadraticCurveTo(x + wide + lean * 0.4 + o, (y0 + y1) / 2, x + lean + o, y1);
        g.quadraticCurveTo(x - wide * 0.4 + lean * 0.4 + o, (y0 + y1) / 2, x + o, y0);
        g.fill();
      }
    }
  })
);
