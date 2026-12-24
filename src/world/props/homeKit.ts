import * as THREE from 'three';
import { BATCHES, M, type Matter, PRINT_KIND, kindIndex } from '../stage/matter';
import { type Pose, type V3, Model } from '../stage/model';
import { type PrintRef, print } from '../stage/prints';

/**
 * Workshop for the home and people props: cloth that folds, pillows, upholstery, joinery and handwriting.
 * Nothing here is a prop by itself.
 */

export type V2 = [number, number];
export type Rnd = () => number;

const RAD = Math.PI / 180;

/** Repeatable random numbers for a variant number */
export const dice = (seed: number): Rnd => {
  let s = (Math.abs(Math.round(seed * 7919)) + 17) % 2147483647;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  next();
  next();
  return next;
};
export const pick = <T>(r: Rnd, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(r() * list.length))];
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));

/** The same colour lighter (`k` > 1) or darker (`k` < 1) */
export const shade = (color: number, k: number): number => {
  const f = (s: number) => Math.max(0, Math.min(255, Math.round(((color >> s) & 255) * k)));
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
/** Wood for browns, enamel paint for every other colour: what a cupboard of that colour is made of */
export const timber = (color: number, over: Partial<Matter> = {}): Matter => {
  const c = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  return c.h > 0.03 && c.h < 0.13 && c.s > 0.22 ? M.wood(color, over) : M.plastic(color, { rough: 0.42, wear: 0.6, ...over });
};
/** Bright metal that still shows its colour in a dark hall */
export const chrome = (color = 0xb4b8b8, rough = 0.2): Matter => M.polished(color, { rough, metal: 0.72, wear: 0.4 });
export const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** How much finer than on ship's parts the grain, weave and hide of household things is */
const FINE: Array<[number, V2]> = [[kindIndex('wood'), [0.75, 1.9]], [kindIndex('cloth'), [3.1, 3.1]], [kindIndex('leather'), [1.25, 1.25]]];

/** A model with the grain of small things: finer cloth and wood, and turned or bent wood with its grain along it */
class HomeModel extends Model {
  /** Vertices that came in with a finished model, per batch: [from, to] */
  private readonly done: Array<[string, number, number]> = [];

  private along(mat: Matter, build: () => void): this {
    const p = this.parts[mat.kind === 'leaf' ? 'leaf' : mat.opacity < 1 ? 'glass' : 'solid'];
    const from = p.verts;
    build();
    if (mat.kind === 'wood') {
      for (let i = from; i < p.verts; i++) {
        const u = p.uv[i * 2];
        p.uv[i * 2] = p.uv[i * 2 + 1];
        p.uv[i * 2 + 1] = u;
      }
    }
    return this;
  }
  override tube(...a: Parameters<Model['tube']>): this {
    return this.along(a[2], () => super.tube(...a));
  }
  override lathe(...a: Parameters<Model['lathe']>): this {
    return this.along(a[1], () => super.lathe(...a));
  }
  override add(...a: Parameters<Model['add']>): this {
    const from = BATCHES.map((b) => this.parts[b].verts);
    super.add(...a);
    if (a[0] instanceof HomeModel) BATCHES.forEach((b, i) => this.done.push([b, from[i], this.parts[b].verts]));
    return this;
  }
  finish(): void {
    const scale = new Map(FINE);
    for (const b of BATCHES) {
      const p = this.parts[b];
      const skip = this.done.filter((d) => d[0] === b);
      let k = 0;
      for (let i = 0; i < p.verts; i++) {
        while (k < skip.length && i >= skip[k][2]) k++;
        if (k < skip.length && i >= skip[k][1]) continue;
        const kind = p.surf[i * 4];
        const f = kind === PRINT_KIND ? undefined : scale.get(kind);
        if (f === undefined) continue;
        p.uv[i * 2] *= f[0];
        p.uv[i * 2 + 1] *= f[1];
      }
    }
  }
}

/** Like `prop`, for household things: every set of arguments is modelled once and shared */
export function craft<A extends unknown[]>(build: (m: Model, ...args: A) => void): (...args: A) => Model {
  const made = new Map<string, Model>();
  return (...args) => {
    const key = JSON.stringify(args);
    let m = made.get(key) as HomeModel | undefined;
    if (!m) {
      m = new HomeModel();
      build(m, ...args);
      m.finish();
      made.set(key, m);
    }
    return m;
  };
}

// ------------------------------------------------------------------ cloth

/** Creases of a crumpled cloth `w` x `d` centred on 0,0: long soft ridges, steep on one side. Returns metres of height. */
export function crumple(r: Rnd, w: number, d: number, count: number, height: number, along?: number): (x: number, z: number) => number {
  const folds = Array.from({ length: count }, () => {
    const a = along === undefined ? r() * Math.PI : along + (r() - 0.5) * 1.1;
    return { x: (r() - 0.5) * w, z: (r() - 0.5) * d, c: Math.cos(a), s: Math.sin(a), len: (0.25 + r() * 0.45) * Math.max(w, d), wide: 0.028 + r() * 0.05, h: height * (0.35 + r() * 0.65), bend: (r() - 0.5) * 1.2 };
  });
  return (x, z) => {
    let y = 0;
    for (const f of folds) {
      const dx = x - f.x;
      const dz = z - f.z;
      const run = dx * f.c + dz * f.s;
      const off = dz * f.c - dx * f.s + f.bend * run * run;
      const k = off > 0 ? f.wide * 1.9 : f.wide;
      y = Math.max(y, y * 0.55 + f.h * Math.exp(-(off * off) / (k * k)) * Math.exp(-(run * run) / (f.len * f.len * 0.35)));
    }
    return y;
  };
}

export interface DrapeOptions {
  /** Top it lies on, metres */
  w: number;
  d: number;
  top: number;
  /** How far it hangs over: [left, right, back, front] */
  drop: [number, number, number, number];
  /** Rounding of the edge it hangs over */
  round?: number;
  /** Depth of the folds in the hanging part */
  ripple?: number;
  /** Extra height on top, such as `crumple(...)` */
  lift?: (x: number, z: number) => number;
  cell?: number;
  seed?: number;
  /** Lowest point it can reach, usually the floor */
  floor?: number;
  sway?: number;
}

/** Cloth laid over a flat top, hanging over the edges in folds: tablecloths, blankets, dust sheets, tarpaulins */
export function drape(m: Model, mat: Matter, o: DrapeOptions, pose: Pose = {}): void {
  const rnd = dice((o.seed ?? 1) + 3.3);
  const round = Math.min(o.round ?? 0.03, o.w / 2, o.d / 2);
  const ripple = o.ripple ?? 0.025;
  const [l, r, b, f] = o.drop;
  const full: V2 = [o.w + l + r, o.d + b + f];
  const cell = o.cell ?? 0.06;
  const waves = Array.from({ length: 4 }, () => [rnd() * 6.28, 7 + rnd() * 9]);
  const wave = (t: number): number => (Math.sin(t * waves[0][1] + waves[0][0]) + 0.7 * Math.sin(t * waves[1][1] * 1.6 + waves[1][0]) + 0.4 * Math.sin(t * waves[2][1] * 2.3 + waves[2][0])) / 2.1;
  const over = (e: number): V2 => {
    // Rounds the edge, then hangs straight down: [out, down]
    if (e <= 0) return [0, 0];
    const q = (round * Math.PI) / 2;
    if (e < q) return [round * Math.sin(e / round), round * (1 - Math.cos(e / round))];
    return [round, round + e - q];
  };
  m.surface(
    Math.max(4, Math.round(full[0] / cell)),
    Math.max(4, Math.round(full[1] / cell)),
    (u, v) => {
      const sx = -o.w / 2 - l + u * full[0];
      const sz = o.d / 2 + f - v * full[1];
      const ex = (sx < 0 ? l : r) > 0 ? Math.max(0, Math.abs(sx) - (o.w / 2 - round)) : 0;
      const ez = (sz < 0 ? b : f) > 0 ? Math.max(0, Math.abs(sz) - (o.d / 2 - round)) : 0;
      const e = Math.min(Math.hypot(ex, ez), Math.max(ex, ez) * 1.16);
      const [out, down] = over(e);
      const l2 = Math.hypot(ex, ez) || 1;
      const nx = e > 0 ? (ex / l2) * Math.sign(sx) : 0;
      const nz = e > 0 ? (ez / l2) * Math.sign(sz) : 0;
      const hang = Math.max(0, down - round);
      const t = Math.abs(nx) > Math.abs(nz) ? sz : sx;
      const push = out + hang * 0.06 + (wave(t) * 0.5 + 0.5) * ripple * clamp(hang / 0.14) + Math.min(ex, ez) * 0.42;
      const bx = ex > 0 ? (o.w / 2 - round) * Math.sign(sx) : sx;
      const bz = ez > 0 ? (o.d / 2 - round) * Math.sign(sz) : sz;
      const lift = o.lift ? o.lift(sx, sz) * (1 - clamp(hang / 0.3) * 0.6) : 0;
      let y = o.top - down;
      const low = o.floor ?? -Infinity;
      let spill = 0;
      if (y < low) {
        // What is too long lies on the floor
        spill = (low - y) * 0.8;
        y = low + 0.006 + Math.abs(wave(t * 1.7 + spill * 9)) * 0.03;
      }
      return [bx + nx * (push + spill + (e > 0 ? lift : 0)), y + (e > 0 ? lift * (1 - clamp(hang / 0.1)) : lift), bz + nz * (push + spill + (e > 0 ? lift : 0))];
    },
    mat,
    { ...pose, leaf: true, size: full, sway: o.sway ? (u, v) => clamp((Math.max(Math.abs(u - 0.5) * full[0] - o.w / 2, Math.abs(v - 0.5) * full[1] - o.d / 2) / 0.6) * o.sway!) : undefined }
  );
}

/** Pleated cloth hanging from y = 0 down to `-h`, `w` wide, front to +Z. `pleats` folds of `depth` metres. */
export function hang(m: Model, w: number, h: number, mat: Matter, pose: Pose & { pleats?: number; depth?: number; seed?: number; sway?: number; gather?: number; nv?: number; hem?: (u: number) => number } = {}): void {
  const r = dice((pose.seed ?? 1) + 0.7);
  const pleats = pose.pleats ?? Math.max(2, w * 7);
  const depth = pose.depth ?? 0.03;
  const p0 = r() * 6;
  const p1 = r() * 6;
  const slip = 0.35 + r() * 0.3;
  const nu = Math.max(6, Math.round(pleats * 6));
  m.surface(
    nu,
    pose.nv ?? Math.max(2, Math.round(h / 0.3)),
    (u, v) => {
      const down = 1 - v;
      const a = u * pleats * Math.PI * 2 + p0 + Math.sin(u * 5 + p1) * slip * 2 + down * Math.sin(u * 9 + p1) * 0.5;
      const k = depth * (0.55 + 0.45 * down) * (0.75 + 0.35 * Math.sin(u * 11 + p1));
      const pinch = 1 - (pose.gather ?? 0) * (1 - down) * 0.35;
      return [(u - 0.5) * w * pinch + Math.cos(a) * k * 0.35, -h * down - (pose.hem?.(u) ?? 0) * down, Math.sin(a) * k];
    },
    mat,
    { ...pose, leaf: true, size: [w * 1.4, h], sway: pose.sway ? (_u, v) => (1 - v) * pose.sway! : undefined }
  );
}

/**
 * Runs `build` and lets everything it adds sway as one piece, prints and buttons included. `amount(y)` says how
 * far a point at that height swings: about 0.2 a heavy coat, 0.6 a sheet.
 */
export function sways(m: Model, amount: (y: number, x: number, z: number) => number, build: () => void): void {
  const parts = Object.values(m.parts);
  const from = parts.map((p) => p.verts);
  build();
  const phase = Math.floor(m.random() * 255);
  parts.forEach((p, k) => {
    for (let i = from[k]; i < p.verts; i++) {
      p.fx[i * 4 + 1] = phase;
      p.fx[i * 4 + 2] = Math.round(clamp(amount(p.pos[i * 3 + 1], p.pos[i * 3], p.pos[i * 3 + 2])) * 255);
    }
  });
}

/**
 * Stuffed cushion lying flat, `w` x `d`, `h` thick in the middle, standing on `at`. `square` 2 = a soft pillow
 * with pinched edges, 8 = an upholstered seat pad. `dent` presses a head or a behind into it.
 */
export function pillow(m: Model, w: number, h: number, d: number, mat: Matter, pose: Pose & { square?: number; dent?: number; seed?: number; cells?: number; piping?: Matter; wrinkle?: number } = {}): void {
  const p = pose.square ?? 2.4;
  const q = p > 5 ? 0.34 : 0.55;
  const n = pose.cells ?? (p > 5 ? 9 : 10);
  const r = dice((pose.seed ?? 1) + 1.9);
  const folds = pose.wrinkle ? crumple(r, w, d, 9, pose.wrinkle) : null;
  /** Rows crowd towards the seam, where it curves most */
  const warp = (t: number): number => {
    const s = t * 2 - 1;
    return Math.sign(s) * (1 - Math.pow(1 - Math.abs(s), 1.75));
  };
  const thick = (sx: number, sz: number): number => Math.pow(Math.max(0, (1 - Math.pow(Math.abs(sx), p)) * (1 - Math.pow(Math.abs(sz), p))), q);
  const pull = p > 5 ? 0.012 : 0.055;
  const seam = p > 5 ? 0.24 : 0.38;
  const at = (sx: number, sz: number, side: number): V3 => {
    const tip = 1 - 0.045 * Math.pow(Math.abs(sx * sz), 5);
    const x = sx * w * 0.5 * (1 - pull * Math.cos((sz * Math.PI) / 2)) * tip;
    const z = sz * d * 0.5 * (1 - pull * Math.cos((sx * Math.PI) / 2)) * tip;
    const t = thick(sx, sz);
    let y = side > 0 ? h * seam + h * (1 - seam) * t : h * seam * (1 - t);
    if (side > 0 && pose.dent) y -= pose.dent * Math.exp(-(sx * sx * 3.2 + sz * sz * 3.2)) * t;
    if (side > 0 && folds) y += folds(x, z) * t;
    return [x, y, z];
  };
  m.surface(n, n, (u, v) => at(warp(u), -warp(v), 1), mat, { ...pose, size: [w, d] });
  m.surface(Math.ceil(n / 2), Math.ceil(n / 2), (u, v) => at(warp(u), warp(v), -1), mat, { ...pose, size: [w, d] });
  if (pose.piping) {
    const ring: V3[] = [];
    for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) for (let i = 0; i < 4; i++) ring.push(at(mix(ax, bx, 0.06 + i * 0.29), mix(az, bz, 0.06 + i * 0.29), 1));
    m.tube(ring, 0.006, pose.piping, { ...pose, closed: true, sides: 5, segments: 32 });
  }
}

/**
 * Pushes a cross-section along a path: upholstered arms, curved backs, mouldings, straps. `section(t)` gives the
 * outline around the path as [side, up] in metres, t = 0..1 along it. Ends are closed.
 */
export function sweep(m: Model, path: V3[], section: (t: number) => V2[], mat: Matter, pose: Pose & { up?: V3; steps?: number; leaf?: boolean; closed?: boolean } = {}): void {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), pose.closed ?? false);
  const steps = pose.steps ?? path.length * 4;
  const up0 = new THREE.Vector3(...(pose.up ?? [0, 1, 0]));
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const p = path.length === 2 ? new THREE.Vector3(...path[0]).lerp(new THREE.Vector3(...path[1]), t) : curve.getPointAt(t);
    const tan = path.length === 2 ? new THREE.Vector3(...path[1]).sub(new THREE.Vector3(...path[0])).normalize() : curve.getTangentAt(t);
    const side = tan.clone().cross(up0).normalize();
    const up = side.clone().cross(tan).normalize();
    return { p, side, up, ring: section(t) };
  });
  const n = frames[0].ring.length;
  const point = (i: number, j: number): V3 => {
    const f = frames[j];
    const [a, b] = f.ring[(n - (i % n)) % n];
    return [f.p.x + f.side.x * a + f.up.x * b, f.p.y + f.side.y * a + f.up.y * b, f.p.z + f.side.z * a + f.up.z * b];
  };
  m.surface(n, steps, (u, v) => point(Math.round(u * n), Math.round(v * steps)), mat, { ...pose, closeU: true });
  if (pose.closed) return;
  for (const [j, flip] of [[0, true], [steps, false]] as Array<[number, boolean]>) {
    const c = frames[j].p;
    m.surface(n, 1, (u, v) => {
      const q = point(Math.round((flip ? 1 - u : u) * n), j);
      return [mix(q[0], c.x, v), mix(q[1], c.y, v), mix(q[2], c.z, v)];
    }, mat, { ...pose, closeU: true });
  }
}

/** Outline of a rounded rectangle for `sweep`, centred on 0,0 */
export const ringOf = (w: number, h: number, round: number, steps = 3): V2[] => {
  const out: V2[] = [];
  for (const [cx, cy, a0] of [[w / 2 - round, h / 2 - round, 0], [-w / 2 + round, h / 2 - round, 90], [-w / 2 + round, -h / 2 + round, 180], [w / 2 - round, -h / 2 + round, 270]]) {
    for (let i = 0; i <= steps; i++) {
      const a = (a0 + (i / steps) * 90) * RAD;
      out.push([cx + Math.cos(a) * round, cy + Math.sin(a) * round]);
    }
  }
  return out;
};

// ------------------------------------------------------------------ joinery

/** Board with its grain along the longest side. Placed like `Model.box`; keep it unrotated when depth is the longest. */
export function board(m: Model, w: number, h: number, d: number, mat: Matter, pose: Pose & { bevel?: number; mid?: boolean } = {}): void {
  const [rx, ry, rz] = pose.rot ?? [0, 0, 0];
  const at = new THREE.Vector3(...(pose.at ?? [0, 0, 0]));
  if (!pose.mid) at.add(new THREE.Vector3(0, h / 2, 0).applyEuler(new THREE.Euler(rx * RAD, ry * RAD, rz * RAD, 'YXZ')));
  const bevel = pose.bevel ?? Math.min(0.006, Math.min(w, h, d) * 0.2);
  const c: V3 = [at.x, at.y, at.z];
  if (h > w && h >= d) m.box(h, w, d, mat, { at: c, rot: [rx, ry, rz + 90], bevel, mid: true });
  else if (d > w && d > h) m.box(d, h, w, mat, { at: c, rot: [rx, ry + 90, rz], bevel, mid: true });
  else m.box(w, h, d, mat, { at: c, rot: [rx, ry, rz], bevel, mid: true });
}

/** Open-fronted cabinet of boards `t` thick, with shelves at the given heights. Stands on `at`, centred in X, back at z = -d/2. */
export function carcass(m: Model, w: number, h: number, d: number, mat: Matter, opts: { at?: V3; t?: number; shelves?: number[]; back?: Matter; uprights?: number[] } = {}): void {
  const [x, y, z] = opts.at ?? [0, 0, 0];
  const t = opts.t ?? 0.022;
  for (const s of [-1, 1]) board(m, t, h, d, mat, { at: [x + s * (w / 2 - t / 2), y, z] });
  for (const q of [0, h - t]) board(m, w - t * 2, t, d - 0.004, mat, { at: [x, y + q, z] });
  board(m, w - 0.01, h - 0.01, 0.01, opts.back ?? mat, { at: [x, y + 0.005, z - d / 2 + 0.006], bevel: 0 });
  for (const q of opts.shelves ?? []) board(m, w - t * 2, t, d - 0.03, mat, { at: [x, y + q, z - 0.006] });
  for (const q of opts.uprights ?? []) board(m, t, h - t * 2, d - 0.02, mat, { at: [x + q, y + t, z - 0.004] });
}

/** Framed door or drawer front with a sunk panel, hinged on its left edge: x = 0..w, y = 0..h, front at z = `t` */
export function panelDoor(w: number, h: number, mat: Matter, opts: { t?: number; frame?: number; rails?: number[]; panel?: Matter; glass?: Matter; raised?: boolean } = {}): Model {
  const m = new Model();
  const t = opts.t ?? 0.022;
  const f = opts.frame ?? Math.min(0.07, w * 0.18);
  const rails = [0, ...(opts.rails ?? []), h - f];
  for (const x of [f / 2, w - f / 2]) board(m, f, h, t, mat, { at: [x, 0, t / 2] });
  for (const y of rails) board(m, w - f * 2 + 0.004, f, t, mat, { at: [w / 2, y, t / 2 - 0.001] });
  for (let i = 0; i < rails.length - 1; i++) {
    const y0 = rails[i] + f;
    const y1 = rails[i + 1];
    if (opts.glass) m.box(w - f * 2 + 0.01, y1 - y0 + 0.01, 0.004, opts.glass, { at: [w / 2, y0 - 0.005, t / 2], bevel: 0 });
    else {
      board(m, w - f * 2 + 0.01, y1 - y0 + 0.01, 0.008, opts.panel ?? mat, { at: [w / 2, y0 - 0.005, t / 2 - 0.004], bevel: 0 });
      if (opts.raised) board(m, w - f * 2 - 0.05, y1 - y0 - 0.05, 0.012, opts.panel ?? mat, { at: [w / 2, y0 + 0.025, t / 2 + 0.001], bevel: 0.005 });
    }
  }
  return m;
}

/** Turned knob sticking out towards +Z */
export const knob = (m: Model, at: V3, mat: Matter, r = 0.016): void => {
  m.lathe([[r * 0.5, 0], [r * 0.4, r * 0.7], [r, r * 1.1], [r * 1.05, r * 1.6], [r * 0.7, r * 2.1], [0.0005, r * 2.2]], mat, { at, rot: [90, 0, 0], sides: 10 });
};

/** Bent bar handle, `len` long, along X unless `upright` */
export const pull = (m: Model, at: V3, len: number, mat: Matter, upright = false, r = 0.005): void => {
  const h = len / 2;
  const p: V3[] = upright ? [[0, -h, 0], [0, -h, 0.028], [0, h, 0.028], [0, h, 0]] : [[-h, 0, 0], [-h, 0, 0.028], [h, 0, 0.028], [h, 0, 0]];
  m.tube(p, r, mat, { at, corner: 0.012, sides: 6 });
};

/** Turned wooden leg standing on `at`, with a ring near the top and a ball foot */
export const turnedLeg = (m: Model, at: V3, h: number, r: number, mat: Matter): void => {
  m.lathe([[r * 0.5, 0], [r * 0.75, h * 0.04], [r * 0.5, h * 0.1], [r * 0.9, h * 0.5], [r * 0.95, h * 0.72], [r * 0.6, h * 0.78], [r * 1.05, h * 0.82], [r * 0.7, h * 0.86], [r, h * 0.9], [r, h]], mat, { at, sides: 10 });
};

/** Books standing between x0 and x1 on a shelf at height `y`; spines at z = `front`. Some lean, some lie in a stack. */
export function bookRow(m: Model, x0: number, x1: number, y: number, front: number, room: number, r: Rnd, opts: { full?: number; tones?: number[] } = {}): void {
  const tones = opts.tones ?? BOOK_TONES;
  const end = x0 + (x1 - x0) * (opts.full ?? 1);
  let x = x0;
  while (x < end - 0.02) {
    const w = 0.016 + r() * r() * 0.045;
    const h = Math.min(room - 0.02, 0.17 + r() * 0.1);
    const d = Math.min(0.2, 0.12 + r() * 0.06);
    if (r() > 0.93 && end - x > 0.24) {
      // A few laid flat
      let up = 0;
      for (let i = 0; i < 2 + Math.floor(r() * 3) && up < room - 0.06; i++) {
        const t = 0.02 + r() * 0.025;
        book(m, 0.17 + r() * 0.04, t, d, pick(r, tones), { at: [x + 0.11 + (r() - 0.5) * 0.015, y + up, front - d / 2], rot: [0, (r() - 0.5) * 14, 0] }, true);
        up += t;
      }
      x += 0.23;
      continue;
    }
    const lean = r() > 0.9 ? 9 + r() * 9 : 0;
    book(m, w, h, d, pick(r, tones), { at: [x + w / 2 + Math.sin(lean * RAD) * h * 0.5, y, front - d / 2 - r() * 0.012], rot: [0, 0, lean] });
    x += w + 0.0015 + Math.sin(lean * RAD) * h * 0.75;
  }
}

export const BOOK_TONES = [0x5e2620, 0x27384e, 0x46543a, 0x7d6234, 0x2a2b30, 0x5d4a5e, 0x8d846e, 0x2f4d50, 0x6b4a34, 0x9a8a5c];

/** One closed book standing on `at` with its spine to +Z, or lying flat with the spine to +Z */
export function book(m: Model, w: number, h: number, d: number, color: number, pose: Pose = {}, flat = false): void {
  const cover = M.leather(color, { rough: 0.66 });
  const pages = M.paper(0xb9ae92);
  if (flat) {
    m.box(w, h, d, cover, { ...pose, bevel: 0 });
    m.box(w + 0.001, h - 0.007, d - 0.012, pages, { ...pose, at: [pose.at![0], pose.at![1] + 0.0035, pose.at![2] - 0.007], bevel: 0 });
    return;
  }
  m.box(w, h, d, cover, { ...pose, bevel: 0 });
  m.box(w - 0.006, 0.003, d - 0.014, pages, { ...pose, at: [pose.at![0] - Math.sin((pose.rot?.[2] ?? 0) * RAD) * (h - 0.001), pose.at![1] + Math.cos((pose.rot?.[2] ?? 0) * RAD) * (h - 0.001), pose.at![2] - 0.004], bevel: 0 });
  if (w > 0.022) m.box(w + 0.001, h * 0.09, 0.002, M.leather(shade(color, 1.7)), { ...pose, at: [pose.at![0] - Math.sin((pose.rot?.[2] ?? 0) * RAD) * h * 0.72, pose.at![1] + h * 0.72, pose.at![2] + d / 2], bevel: 0 });
}

// ------------------------------------------------------------------ paper

/** One print per key, so that props which share a drawing share its place in the atlas */
const prints = new Map<string, PrintRef>();
export const once = (key: string, w: number, h: number, draw: PrintRef['draw']): PrintRef => prints.get(key) ?? prints.set(key, print(key, w, h, draw)).get(key)!;

/** Opaque label round a cylinder of radius `r` standing on y = 0, facing +Z; also right on glass, where a decal would vanish */
export const wrapLabel = (m: Model, ref: PrintRef, w: number, h: number, y: number, r: number): void => {
  m.print(ref, w, h, { at: [0, y, r + 0.0018], bend: r + 0.0018, glow: 0.001, glowMode: 'steady' });
};

/** Thin sheet of paper or card lying on `at` (or upright with `rot: [90, 0, 0]` left out and `flat: false`), print on its face, one corner curling */
export function leafOf(m: Model, ref: PrintRef, w: number, pose: Pose & { back?: number; curl?: number } = {}): void {
  const h = (w * ref.h) / ref.w;
  m.add(new Model().box(w, h, 0.0012, M.paper(pose.back ?? 0xc9bfa4), { mid: true, bevel: 0 }).print(ref, w * 0.998, h * 0.998, { at: [0, 0, 0.0016] }), pose);
}
