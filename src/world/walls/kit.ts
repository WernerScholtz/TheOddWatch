import * as THREE from 'three';
import type { ShipPart } from '../sectorArchitecture';
import { GLOW_MODES, type GlowMode, M, type Matter, TINT } from '../stage/matter';
import { type Model, type Pose, type V3, prop } from '../stage/model';
import { type PrintRef, print, scuff } from '../stage/prints';
import { type PutOptions, type Stage, type WallBay, WallSpot } from '../stage/stage';
import { openingAt } from '../wallChains';

/**
 * Shared pieces for wall styles. A style first asks `survey` for every bay of the map with its joints and holes,
 * then deals modules into bands (foot, main, upper, high) and hides the joints under posts.
 *
 * Relief rules: up to 0.45 m deep between 1.3 and 5 m up, deeper only below 1.2 m, above 5 m or in one bay of five.
 */

/** Parts of the plain ship a full wall style replaces: put them in the dressing's `without` */
export const STYLED: ShipPart[] = ['ribs', 'pipes', 'band', 'skirting', 'neon', 'sconces', 'centrepiece'];

type V2 = [number, number];

// ================================================================== where things go

/** A hole in a bay (room, window, drone doorway), trim included; metres in the bay's own axes */
export interface Hole {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** 0 whole, 1 damaged, 2 mostly torn off */
export type Harm = 0 | 1 | 2;

/** One bay with everything a style needs to know about it */
export interface Bay extends WallBay {
  spot: WallSpot;
  /** Height of the wall from the bay's lowest deck */
  h: number;
  holes: Hole[];
  harm: Harm;
  /** Joint at its left and right end, seen from the hall */
  left: Joint;
  right: Joint;
}

/** Where two bays meet. A post here hides the angle between them. */
export interface Joint {
  /** Faces the hall between both walls */
  spot: WallSpot;
  h: number;
  /** Angle between the walls in degrees: positive = inside corner, negative = outside corner */
  bend: number;
  /** flat: up to 25 degrees. end: nothing on the other side, or a wall that belongs to another style. */
  kind: 'flat' | 'inner' | 'outer' | 'end';
  /** Bay on its left and right, seen from the hall */
  bays: [Bay | null, Bay | null];
  /** The worse of its two bays */
  harm: Harm;
  footed: boolean;
  roofed: boolean;
}

/** One wall from end to end, bays from right to left as seen from the hall */
export interface WallLine {
  bays: Bay[];
  joints: Joint[];
  closed: boolean;
}

/** Reads all walls of the map (or those `where` picks) as lines of bays with their joints and holes worked out */
export function survey(stage: Stage, opts: { width?: number; where?: (bay: WallBay) => boolean } = {}): WallLine[] {
  const lines: WallLine[] = [];
  let run: unknown = null;
  let row: Bay[] = [];
  let last: { bay: Bay; index: number } | null = null;
  stage.eachWall((b, spot) => {
    if (b.run !== run) {
      run = b.run;
      row = [];
      last = null;
    }
    if ((opts.where && !opts.where(b)) || spot.height < 0.6) return;
    const torn = b.hive + stage.rnd() * 1.6 - 0.8;
    const bay: Bay = { ...b, spot, h: spot.height, holes: holesOf(b), harm: torn < 6 ? 2 : torn < 10 ? 1 : 0, left: null!, right: null! };
    if (!last || last.index !== b.index - 1) lines.push({ bays: (row = []), joints: [], closed: b.run.chain.closed && b.index === 0 });
    row.push(bay);
    last = { bay, index: b.index };
  }, opts.width ?? 3.2);
  for (const line of lines) {
    const n = line.bays.length;
    if (n < 3 || n !== line.bays[0].count) line.closed = false;
    for (let i = 0; i <= n; i++) {
      if (i === n && line.closed) continue;
      const right = line.bays[i - 1] ?? (line.closed ? line.bays[n - 1] : null);
      const left = line.bays[i] ?? null;
      const j = jointOf(stage, left, right);
      line.joints.push(j);
      if (right) right.left = j;
      if (left) left.right = j;
    }
  }
  return lines;
}

/** World point of a bay's edge on the plane its modules stand on */
function edge(b: Bay, side: -1 | 1): V2 {
  return [b.x + b.nx * b.front + b.nz * side * (b.w / 2), b.z + b.nz * b.front - b.nx * side * (b.w / 2)];
}

function jointOf(stage: Stage, left: Bay | null, right: Bay | null): Joint {
  const own = (left ?? right)!;
  let [x, z] = left ? edge(left, 1) : edge(right!, -1);
  let nx = own.nx;
  let nz = own.nz;
  let bend = 0;
  if (left && right) {
    const [x1, z1] = edge(right, -1);
    const cross = left.nz * right.nx - left.nx * right.nz;
    bend = (Math.atan2(-cross, left.nx * right.nx + left.nz * right.nz) * 180) / Math.PI;
    // Where the two planes cross; for flat joints that is anywhere, so take the middle
    let px = (x + x1) / 2;
    let pz = (z + z1) / 2;
    if (Math.abs(bend) > 4) {
      const t = ((x1 - x) * right.nx + (z1 - z) * right.nz) / (left.nz * right.nx - left.nx * right.nz);
      const cx = x + left.nz * t;
      const cz = z - left.nx * t;
      if (Math.hypot(cx - px, cz - pz) < 0.9) [px, pz] = [cx, cz];
    }
    x = px;
    z = pz;
    nx = left.nx + right.nx;
    nz = left.nz + right.nz;
    const l = Math.hypot(nx, nz);
    if (l > 0.1) [nx, nz] = [nx / l, nz / l];
    else [nx, nz] = [left.nx, left.nz];
  }
  // The deck right here: the ends of a bay beside stairs stand on different steps
  const pick = [left, right].filter((b): b is Bay => !!b);
  const base = Math.min(...pick.map((b) => b.run.point(Math.max(0, Math.min(b.run.length, b.s + (b === left ? -1 : 1) * (b.w / 2 - 0.03)))).base));
  const topY = Math.max(...pick.map((b) => b.topY));
  const spot = new WallSpot(stage, { x, z, nx, nz, baseY: base, topY, front: 0, back: 0 });
  const kind = !left || !right ? 'end' : Math.abs(bend) <= 25 ? 'flat' : bend > 0 ? 'inner' : 'outer';
  return { spot, h: topY - base, bend, kind, bays: [left, right], harm: Math.max(...pick.map((b) => b.harm)) as Harm, footed: pick.some((b) => b.footed), roofed: pick.every((b) => b.roofed) };
}

/** Rooms, drone doorways and windows as rectangles in the bay's axes */
function holesOf(b: WallBay): Hole[] {
  const out: Hole[] = [];
  const half = b.w / 2;
  for (const o of b.run.openings) {
    if (!openingAt(o, b.x, b.z, b.nx, b.nz, half - 0.05)) continue;
    const mid = (o.x - b.x) * b.nz - (o.z - b.z) * b.nx;
    out.push({ x0: Math.max(-half, mid - o.halfW - 0.14), x1: Math.min(half, mid + o.halfW + 0.14), y0: o.clear[0] - b.baseY, y1: o.clear[1] - b.baseY });
  }
  let from: number | null = null;
  let win: { windowBottomY: number; windowTopY: number } | null = null;
  const n = Math.max(4, Math.round(b.w / 0.25));
  for (let i = 0; i <= n + 1; i++) {
    const x = -half + (Math.min(i, n) / n) * b.w;
    const w = i > n ? null : b.run.point(Math.max(0, Math.min(b.run.length, b.s - x * 0.985))).seg.window;
    if (w && from === null) from = x;
    if (w) win = w;
    if (!w && from !== null && win) {
      out.push({ x0: from, x1: x, y0: win.windowBottomY - 0.4 - b.baseY, y1: win.windowTopY + 0.6 - b.baseY });
      from = null;
    }
  }
  return out;
}

/** Whether a room, a window or a drone doorway runs right through a joint between two heights: no post or lamp there */
export const cutThrough = (j: Joint, y0: number, y1: number): boolean => {
  const [l, r] = j.bays;
  const at = (h: Hole): boolean => h.y0 < y1 - 0.01 && h.y1 > y0 + 0.01;
  return !!(l?.holes.some((h) => at(h) && h.x1 > l.w / 2 - 0.12) || r?.holes.some((h) => at(h) && h.x0 < 0.12 - r.w / 2));
};

/** Whether nothing of a bay is cut out between two heights */
export const isClear = (b: Bay, y0: number, y1: number): boolean => b.holes.every((h) => h.y1 <= y0 + 0.01 || h.y0 >= y1 - 0.01);

/** Height ranges between `y0` and `y1` that are free over the whole width of the bay */
export function freeSpans(b: Bay, y0: number, y1: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let y = y0;
  for (const h of [...b.holes].sort((a, c) => a.y0 - c.y0)) {
    if (h.y1 <= y || h.y0 >= y1) continue;
    if (h.y0 > y) out.push([y, h.y0]);
    y = Math.max(y, h.y1);
  }
  if (y < y1) out.push([y, y1]);
  return out;
}

/** What is left of a bay between two heights once its holes are cut out: rectangles for plain panels */
export function around(b: Bay, y0: number, y1: number, least = 0.12): Hole[] {
  let parts: Hole[] = [{ x0: -b.w / 2, x1: b.w / 2, y0, y1 }];
  for (const h of b.holes) {
    parts = parts.flatMap((p) => {
      if (h.x0 >= p.x1 || h.x1 <= p.x0 || h.y0 >= p.y1 || h.y1 <= p.y0) return [p];
      const lo = Math.max(p.y0, h.y0);
      const hi = Math.min(p.y1, h.y1);
      return [
        { ...p, y1: lo },
        { ...p, y0: hi },
        { x0: p.x0, x1: h.x0, y0: lo, y1: hi },
        { x0: h.x1, x1: p.x1, y0: lo, y1: hi },
      ];
    });
  }
  return parts.filter((p) => p.x1 - p.x0 > least && p.y1 - p.y0 > least);
}

/** Rounds a size so that modules of nearly the same size share one model; steps of 0.2 m unless told otherwise */
export const snap = (v: number, step = 0.2): number => Math.max(step, Math.round(v / step) * step - 0) && Number((Math.max(1, Math.round(v / step)) * step).toFixed(3));

/**
 * Puts a module into a bay. `make` gets the snapped width (and height) and the model is stretched by the last few
 * centimetres, so all walls close without gaps and models are shared.
 */
export function fill(b: Bay, make: (w: number, h: number) => Model, y0: number, y1: number, opts: PutOptions & { x0?: number; x1?: number; z?: number; step?: number } = {}): void {
  const x0 = opts.x0 ?? -b.w / 2;
  const x1 = opts.x1 ?? b.w / 2;
  const w = snap(x1 - x0);
  const h = snap(y1 - y0, opts.step ?? 0.1);
  b.spot.put(make(w, h), (x0 + x1) / 2, opts.z ?? 0, 0, { solid: false, ...opts, y: y0, stretch: [(x1 - x0) / w, (y1 - y0) / h, 1] });
}

// ================================================================== chance and rhythm

export interface Card<T> {
  it: T;
  /** 1 = as often as the others, 0.3 = rare */
  weight?: number;
  /** Bays it can stand in */
  when?: (b: Bay) => boolean;
}

/** Deals modules by weight, never one of the last `gap` again if anything else fits */
export function dealer<T>(rnd: () => number, cards: Array<Card<T>>, gap = 5): (b: Bay) => T | null {
  const recent: Array<Card<T>> = [];
  return (b) => {
    const fits = cards.filter((c) => !c.when || c.when(b));
    if (fits.length === 0) return null;
    let from = fits.filter((c) => !recent.includes(c));
    if (from.length === 0) from = [recent.find((c) => fits.includes(c))!];
    let r = rnd() * from.reduce((n, c) => n + (c.weight ?? 1), 0);
    const pick = from.find((c) => (r -= c.weight ?? 1) <= 0) ?? from[from.length - 1];
    const old = recent.indexOf(pick);
    if (old >= 0) recent.splice(old, 1);
    recent.push(pick);
    if (recent.length > gap) recent.shift();
    return pick.it;
  };
}

/** True once every `min` to `max` calls, never evenly: for lamps, accents, banners */
export function nowAndThen(rnd: () => number, min: number, max: number): () => boolean {
  let left = Math.floor(rnd() * max);
  return () => {
    if (left-- > 0) return false;
    left = min - 1 + Math.floor(rnd() * (max - min + 1));
    return true;
  };
}

/** How a wall lamp is doing: most burn, some flicker, some are dead */
export type LampState = 'steady' | 'faulty' | 'dark';
export const lampState = (rnd: () => number, dark = 0.16, faulty = 0.1): LampState => {
  const r = rnd();
  return r < dark ? 'dark' : r < dark + faulty ? 'faulty' : 'steady';
};
/** Glass of a lamp in that state */
export const bulb = (color: number, power: number, state: LampState): Matter =>
  state === 'dark' ? M.gloss(0x8a8272, { rough: 0.35 }) : M.glow(color, power, GLOW_MODES.includes(state as GlowMode) ? (state as GlowMode) : 'steady');

// ================================================================== cheap shapes, never seen from behind

/** Collects triangles for `Model.geo` */
class Shape {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uv: number[] = [];
  private readonly idx: number[] = [];

  v(p: V3, n: V3, u: number, v: number): number {
    this.pos.push(...p);
    this.nor.push(...n);
    this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }

  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }

  /** Four corners, counter-clockwise seen from the front */
  quad(a: number, b: number, c: number, d: number): void {
    this.idx.push(a, b, c, a, c, d);
  }

  flat(p: [V3, V3, V3, V3], n: V3, uv: (p: V3) => V2): void {
    const [a, b, c, d] = p.map((q) => this.v(q, n, ...uv(q)));
    this.quad(a, b, c, d);
  }

  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}

/** Block against a wall without a back: 22 triangles instead of 44. `at` is the middle of its foot on the wall. */
export function slab(m: Model, w: number, h: number, d: number, mat: Matter, at: V3 = [0, 0, 0], opts: { bevel?: number; rot?: V3 } = {}): Model {
  const b = Math.min(opts.bevel ?? 0.012, w * 0.45, h * 0.45, d * 0.9);
  const s = new Shape();
  const shift = m.random() * 5;
  const x = w / 2;
  const f = [[-x + b, b], [x - b, b], [x - b, h - b], [-x + b, h - b]].map(([px, py]) => s.v([px, py, d], [0, 0, 1], px + shift, py + shift));
  s.quad(f[0], f[1], f[2], f[3]);
  // Bottom, right, top, left: outer rim, then the bevel up to the front
  const ring: V2[] = [[-x, 0], [x, 0], [x, h], [-x, h]];
  const sides: V3[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
  const rim: Array<[number, number]> = [];
  sides.forEach((n, i) => {
    const p = ring[i];
    const q = ring[(i + 1) % 4];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const dx = ((q[0] - p[0]) / len) * b;
    const dy = ((q[1] - p[1]) / len) * b;
    const a0 = s.v([p[0] + dx, p[1] + dy, 0], n, shift, shift);
    const b0 = s.v([q[0] - dx, q[1] - dy, 0], n, shift + len, shift);
    const b1 = s.v([q[0] - dx, q[1] - dy, d - b], n, shift + len, shift + d);
    const a1 = s.v([p[0] + dx, p[1] + dy, d - b], n, shift, shift + d);
    s.quad(a0, b0, b1, a1);
    if (b > 0) s.quad(a1, b1, f[(i + 1) % 4], f[i]);
    rim.push([a1, b1]);
  });
  if (b > 0) for (let i = 0; i < 4; i++) s.tri(rim[(i + 3) % 4][1], rim[i][0], f[i]);
  return m.geo(s.done(), mat, { at, rot: opts.rot });
}

/**
 * Moulding along X: `profile` runs up the front as [out, up], from the lower back edge to the upper one. Shallow
 * corners are smooth. `caps` closes the ends.
 */
export function moulding(m: Model, len: number, profile: V2[], mat: Matter, at: V3 = [0, 0, 0], opts: { caps?: boolean; crease?: number } = {}): Model {
  const s = new Shape();
  const crease = Math.cos(((opts.crease ?? 40) * Math.PI) / 180);
  const seg = profile.slice(1).map((q, i) => {
    const p = profile[i];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return { p, q, l, n: [(q[1] - p[1]) / l, -(q[0] - p[0]) / l] as V2 };
  });
  const blend = (a: V2, b?: V2): V2 => {
    if (!b || a[0] * b[0] + a[1] * b[1] < crease) return a;
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  };
  const shift = m.random() * 5;
  let run = shift;
  seg.forEach(({ p, q, l, n }, i) => {
    const n0 = blend(n, seg[i - 1]?.n);
    const n1 = blend(n, seg[i + 1]?.n);
    const v = (x: number, e: V2, nn: V2, r: number) => s.v([x, e[1], e[0]], [0, nn[1], nn[0]], x + shift, r);
    s.quad(v(-len / 2, p, n0, run), v(len / 2, p, n0, run), v(len / 2, q, n1, run + l), v(-len / 2, q, n1, run + l));
    run += l;
  });
  if (opts.caps) {
    const outline = profile.map(([z, y]) => new THREE.Vector2(z, y));
    const tris = THREE.ShapeUtils.triangulateShape(outline, []);
    for (const side of [-1, 1]) {
      const ids = profile.map(([z, y]) => s.v([(side * len) / 2, y, z], [side, 0, 0], z + shift, y));
      for (const [a, b, c] of tris) {
        const [p, q, r] = [a, b, c].map((i) => profile[i]);
        const turn = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
        if (turn > 0 === side < 0) s.tri(ids[a], ids[b], ids[c]);
        else s.tri(ids[a], ids[c], ids[b]);
      }
    }
  }
  return m.geo(s.done(), mat, { at });
}

/** Ready-made profiles for `moulding`, scaled to height `h` and depth `d` */
export const PROFILE = {
  /** Classic cornice: steps out as it rises */
  cornice: (h: number, d: number): V2[] => [[0, 0], [d * 0.22, 0], [d * 0.22, h * 0.18], [d * 0.32, h * 0.22], [d * 0.36, h * 0.38], [d * 0.55, h * 0.52], [d * 0.84, h * 0.6], [d * 0.86, h * 0.74], [d, h * 0.78], [d, h * 0.98], [d * 0.96, h], [0, h]],
  /** Skirting board: flat with a rounded, stepped top */
  skirting: (h: number, d: number): V2[] => [[0, 0], [d, 0], [d, h * 0.7], [d * 0.8, h * 0.76], [d * 0.74, h * 0.88], [d * 0.4, h * 0.97], [0, h]],
  /** Chair rail or string course: bulges in the middle */
  rail: (h: number, d: number): V2[] => [[0, 0], [d * 0.45, h * 0.06], [d * 0.5, h * 0.24], [d * 0.95, h * 0.36], [d, h * 0.5], [d * 0.95, h * 0.64], [d * 0.5, h * 0.76], [d * 0.45, h * 0.94], [0, h]],
  /** Sill or ledge: flat top with a slope to shed water and a drip below */
  sill: (h: number, d: number): V2[] => [[0, 0], [d * 0.86, 0], [d * 0.9, h * 0.2], [d, h * 0.24], [d, h * 0.7], [d * 0.94, h * 0.82], [0, h]],
  /** Plain square strip with a broken edge */
  strip: (h: number, d: number): V2[] => [[0, 0], [d - 0.008, 0], [d, 0.008], [d, h - 0.008], [d - 0.008, h], [0, h]],
  /** Rolled steel pipe rail or bump rail */
  bump: (h: number, d: number): V2[] => Array.from({ length: 9 }, (_, i): V2 => [Math.sin((i / 8) * Math.PI) * d, h / 2 - Math.cos((i / 8) * Math.PI) * (h / 2)]),
};

/** Outline of a rectangular hole for `front`: centre x, bottom y, width, height */
export const rectHole = (x: number, y: number, w: number, h: number): V2[] => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]];
/** Same with a round top; `h` is the full height, `rise` how high the arch is (half the width = a half circle) */
export const archHole = (x: number, y: number, w: number, h: number, rise = w / 2, steps = 10): V2[] => {
  const r = (w * w) / 4 / (2 * rise) + rise / 2;
  const cy = y + h - r;
  const a = Math.asin(Math.min(1, w / 2 / r));
  const from = rise > w / 2 - 1e-6 ? Math.PI / 2 : a;
  return [[x - w / 2, y], [x + w / 2, y], ...Array.from({ length: steps + 1 }, (_, i): V2 => {
    const t = from - (i / steps) * from * 2;
    return [x + Math.sin(t) * r, cy + Math.cos(t) * r];
  })];
};

/**
 * Front of a wall, `d` metres before the ship's own, with real holes: the reveals run back to z = 0. Closed at both
 * sides and on top. Put glass, doors and niches behind it.
 */
export function front(m: Model, w: number, h: number, d: number, holes: V2[][], mat: Matter, at: V3 = [0, 0, 0], opts: { bevel?: number; reveal?: Matter; open?: boolean } = {}): Model {
  const b = opts.bevel ?? 0.015;
  const s = new Shape();
  const r = opts.reveal ? new Shape() : s;
  const shift = m.random() * 5;
  const V = ([x, y]: V2): THREE.Vector2 => new THREE.Vector2(x, y);
  const outer = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map((p) => V(p as V2));
  const cut = holes.map((l) => {
    const v = l.map(V).filter((p, i, a) => p.distanceTo(a[(i + 1) % a.length]) > 1e-4);
    if (!THREE.ShapeUtils.isClockWise(v)) v.reverse();
    return v;
  });
  const wide = cut.map((l) =>
    l.map((p, i) => {
      const e0 = p.clone().sub(l[(i + l.length - 1) % l.length]).normalize();
      const e1 = l[(i + 1) % l.length].clone().sub(p).normalize();
      const n0 = new THREE.Vector2(e0.y, -e0.x);
      const n = n0.clone().add(new THREE.Vector2(e1.y, -e1.x)).normalize();
      // Away from the hole, but a hole that stands on the floor keeps its foot there
      const q = p.clone().addScaledVector(n, -b / Math.max(0.4, n.dot(n0)));
      if (p.y < 0.001) q.y = 0;
      return q;
    })
  );
  // Holes down to the floor would touch the outline, so they become part of it
  const doors = wide.map((l, i) => ({ l, i })).filter(({ l }) => l.some((p) => p.y < 0.001));
  let line = outer;
  for (const { l } of doors.sort((p, q) => p.l[0].x - q.l[0].x)) {
    const feet = l.filter((p) => p.y < 0.001).sort((p, q) => p.x - q.x);
    const k = l.indexOf(feet[0]);
    const round = [...l.slice(k), ...l.slice(0, k)];
    const at0 = line.findIndex((p) => p === outer[1]);
    line = [...line.slice(0, at0), ...(round[1].y < 0.001 ? [round[0], ...round.slice(1).reverse()] : round), ...line.slice(at0)];
  }
  const inner = wide.filter((l) => !doors.some((q) => q.l === l));
  const all = [line, ...inner].flat();
  const ids = all.map((p) => s.v([p.x, p.y, d], [0, 0, 1], p.x + shift, p.y + shift));
  for (const [a, c, e] of THREE.ShapeUtils.triangulateShape(line, inner)) s.tri(ids[a], ids[c], ids[e]);
  cut.forEach((l, k) => {
    let run = shift;
    const n = l.map((p, i) => {
      const q = l[(i + 1) % l.length];
      const e = q.clone().sub(p).normalize();
      return new THREE.Vector2(-e.y, e.x).negate();
    });
    l.forEach((p, i) => {
      const j = (i + 1) % l.length;
      const q = l[j];
      const len = p.distanceTo(q);
      if (p.y < 0.001 && q.y < 0.001) return;
      const flat = n[i];
      const at0 = n[(i + l.length - 1) % l.length].dot(flat) > 0.8 ? n[(i + l.length - 1) % l.length].clone().add(flat).normalize() : flat;
      const at1 = n[j].dot(flat) > 0.8 ? n[j].clone().add(flat).normalize() : flat;
      const v = (g: Shape, o: THREE.Vector2, z: number, nn: THREE.Vector2 | null, u: number) => g.v([o.x, o.y, z], nn ? [nn.x, nn.y, 0] : [0, 0, 1], u, z);
      r.quad(v(r, p, d - b, at0, run), v(r, p, 0, at0, run), v(r, q, 0, at1, run + len), v(r, q, d - b, at1, run + len));
      if (b > 0) s.quad(v(s, wide[k][i], d, null, run), v(s, p, d - b, at0, run), v(s, q, d - b, at1, run + len), v(s, wide[k][j], d, null, run + len));
      run += len;
    });
  });
  if (!opts.open) {
    for (const x of [-1, 1]) s.flat(x > 0 ? [[w / 2, 0, d], [w / 2, 0, 0], [w / 2, h, 0], [w / 2, h, d]] : [[-w / 2, 0, 0], [-w / 2, 0, d], [-w / 2, h, d], [-w / 2, h, 0]], [x, 0, 0], (p) => [p[2] + shift, p[1] + shift]);
    s.flat([[-w / 2, h, d], [w / 2, h, d], [w / 2, h, 0], [-w / 2, h, 0]], [0, 1, 0], (p) => [p[0] + shift, p[2] + shift]);
  }
  m.geo(s.done(), mat, { at });
  if (opts.reveal) m.geo(r.done(), opts.reveal, { at });
  return m;
}

/** Fielded panel: a flat middle with sloping borders, 10 triangles. Centre x, bottom y, back z. */
export function fielded(m: Model, w: number, h: number, mat: Matter, at: V3, opts: { rim?: number; rise?: number } = {}): Model {
  const rim = Math.min(opts.rim ?? 0.05, w * 0.4, h * 0.4);
  const d = opts.rise ?? 0.02;
  const s = new Shape();
  const shift = m.random() * 5;
  const o: V3[] = [[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0]];
  const i: V3[] = [[-w / 2 + rim, rim, d], [w / 2 - rim, rim, d], [w / 2 - rim, h - rim, d], [-w / 2 + rim, h - rim, d]];
  const uv = (p: V3): V2 => [p[0] + shift, p[1] + shift];
  s.flat([i[0], i[1], i[2], i[3]], [0, 0, 1], uv);
  const l = Math.hypot(rim, d);
  const n: V3[] = [[0, -d / l, rim / l], [d / l, 0, rim / l], [0, d / l, rim / l], [-d / l, 0, rim / l]].map((q) => [q[0] * Math.sign(d), q[1] * Math.sign(d), q[2]] as V3);
  for (let k = 0; k < 4; k++) s.flat([o[k], o[(k + 1) % 4], i[(k + 1) % 4], i[k]], n[k], uv);
  return m.geo(s.done(), mat, { at });
}

/**
 * Field of real tiles with open joints, 10 triangles each: keep it to small, rich areas. Every tile gets one of
 * `mats`; `gone` is the share that has fallen off, `shift` offsets every other row.
 */
export function tiles(m: Model, w: number, h: number, tw: number, th: number, mats: Matter[], at: V3, opts: { gap?: number; rise?: number; shift?: number; gone?: number; pick?: (col: number, row: number) => number } = {}): Model {
  const gap = opts.gap ?? 0.008;
  const nx = Math.max(1, Math.round(w / tw));
  const ny = Math.max(1, Math.round(h / th));
  const cw = w / nx;
  const ch = h / ny;
  for (let r = 0; r < ny; r++) {
    const off = opts.shift && r % 2 === 1 ? opts.shift * cw : 0;
    for (let c = off > 0 ? -1 : 0; c < nx; c++) {
      const x0 = Math.max(0, c * cw + off) + gap / 2;
      const x1 = Math.min(w, (c + 1) * cw + off) - gap / 2;
      if (x1 - x0 < 0.02 || m.random() < (opts.gone ?? 0)) continue;
      const k = opts.pick ? opts.pick(c, r) : Math.floor(m.random() * mats.length);
      if (k < 0) continue;
      fielded(m, x1 - x0, ch - gap, mats[k % mats.length], [at[0] - w / 2 + (x0 + x1) / 2, at[1] + r * ch + gap / 2, at[2]], { rim: 0.006, rise: opts.rise ?? 0.008 });
    }
  }
  return m;
}

/** Row or cloud of rivets, bolts or screws as low domes in one go; points as [x, y, z], facing +Z */
export function studs(m: Model, points: V3[], r: number, mat: Matter, sides = 6): Model {
  const s = new Shape();
  for (const [x, y, z] of points) {
    const top = s.v([x, y, z + r * 0.6], [0, 0, 1], 0.5, 0.5);
    const ring = Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const n = Math.sin(a);
      return [s.v([x + c * r * 0.62, y + n * r * 0.62, z + r * 0.42], [c * 0.6, n * 0.6, 0.53], 0.5 + c * 0.02, 0.5 + n * 0.02), s.v([x + c * r, y + n * r, z], [c * 0.95, n * 0.95, 0.3], 0.5 + c * 0.03, 0.5 + n * 0.03)];
    });
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      s.tri(top, ring[i][0], ring[j][0]);
      s.quad(ring[i][0], ring[i][1], ring[j][1], ring[j][0]);
    }
  }
  return m.geo(s.done(), mat);
}

/** Row of rivet points for `studs`, from one place to another */
export const rowOf = (from: V3, to: V3, n: number): V3[] => Array.from({ length: n }, (_, i): V3 => {
  const t = n === 1 ? 0.5 : i / (n - 1);
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
});

/** Air grille: a frame with tilted slats before a dark duct. Centre x, bottom y, back z. */
export function louvre(m: Model, w: number, h: number, mat: Matter, at: V3, opts: { slats?: number; bent?: boolean; frame?: number } = {}): Model {
  const f = opts.frame ?? 0.045;
  const [x, y, z] = at;
  front(m, w, h, 0.05, [rectHole(0, f, w - f * 2, h - f * 2)], mat, at, { bevel: 0.008 });
  const s = new Shape();
  s.flat([[-w / 2 + f, f, 0.004], [w / 2 - f, f, 0.004], [w / 2 - f, h - f, 0.004], [-w / 2 + f, h - f, 0.004]], [0, 0, 1], (p) => [p[0], p[1]]);
  m.geo(s.done(), M.rubber(0x0c0d0e), { at });
  const n = opts.slats ?? Math.max(3, Math.round((h - f * 2) / 0.06));
  const slat = new Shape();
  for (let i = 0; i < n; i++) {
    const y0 = f + ((i + 0.15) * (h - f * 2)) / n;
    const sag = opts.bent && i === Math.floor(n * 0.6) ? 0.03 : 0;
    const d = (h - f * 2) / n;
    const hw = w / 2 - f;
    slat.flat([[-hw, y0 - sag, 0.04], [hw, y0 + sag, 0.04], [hw, y0 + sag + d * 0.75, 0.012], [-hw, y0 - sag + d * 0.75, 0.012]], [0, 0.45, 0.89], (p) => [p[0], p[1]]);
    slat.flat([[-hw, y0 - sag - 0.006, 0.038], [hw, y0 + sag - 0.006, 0.038], [hw, y0 + sag, 0.04], [-hw, y0 - sag, 0.04]], [0, -0.6, 0.8], (p) => [p[0], p[1]]);
  }
  m.geo(slat.done(), mat, { at: [x, y, z] });
  return m;
}

/** Pipe on the wall through [x, y] points at distance `out`, with a clip every metre or so along straight pieces */
export function wallPipe(m: Model, points: V2[], r: number, mat: Matter, out = r + 0.03, opts: { clip?: Matter; corner?: number; every?: number; z?: number } = {}): Model {
  const z0 = opts.z ?? 0;
  m.tube(points.map(([x, y]): V3 => [x, y, z0 + out]), r, mat, { corner: opts.corner ?? r * 2.4 });
  if (!opts.clip) return m;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.floor(l / (opts.every ?? 1.1));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const upright = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
      const [cw, ch] = upright ? [r * 2 + 0.09, 0.035] : [0.035, r * 2 + 0.09];
      slab(m, cw, ch, out + r + 0.008, opts.clip, [x, y - ch / 2, z0], { bevel: 0.005 });
    }
  }
  return m;
}

/** One flat quad facing +Z: glass, a dark void, a lit pane. Centre x, bottom y, z. */
export function pane(m: Model, w: number, h: number, mat: Matter, at: V3): Model {
  const s = new Shape();
  s.flat([[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0]], [0, 0, 1], (p) => [p[0], p[1]]);
  return m.geo(s.done(), mat, { at });
}

/** Railing bars, bed-stead rods, trellis laths: square uprights without ends, 8 triangles each. `t` = thickness. */
export function bars(m: Model, xs: number[], y0: number, y1: number, z: number, t: number, mat: Matter): Model {
  const s = new Shape();
  const r = t / 2;
  for (const x of xs) {
    const c: V2[] = [[-r, r], [r, r], [r, -r], [-r, -r]];
    const n: V3[] = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = c[k];
      const [bx, bz] = c[(k + 1) % 4];
      s.flat([[x + ax, y0, z + az], [x + bx, y0, z + bz], [x + bx, y1, z + bz], [x + ax, y1, z + az]], n[k], (p) => [p[0] + p[2], p[1]]);
    }
  }
  return m.geo(s.done(), mat);
}

/** `n` positions from `a` to `b`, ends included */
export const spread = (a: number, b: number, n: number): number[] => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / Math.max(1, n - 1));

export interface Rect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** A rectangle with others cut out of it, as rectangles */
export const minus = (from: Rect, holes: Rect[]): Rect[] =>
  holes.reduce<Rect[]>(
    (parts, h) =>
      parts.flatMap((p) => {
        if (h.x0 >= p.x1 || h.x1 <= p.x0 || h.y0 >= p.y1 || h.y1 <= p.y0) return [p];
        const lo = Math.max(p.y0, h.y0);
        const hi = Math.min(p.y1, h.y1);
        return [{ ...p, y1: lo }, { ...p, y0: hi }, { x0: p.x0, x1: h.x0, y0: lo, y1: hi }, { x0: h.x1, x1: p.x1, y0: lo, y1: hi }].filter((q) => q.x1 - q.x0 > 0.01 && q.y1 - q.y0 > 0.01);
      }),
    [from]
  );

/**
 * Covers rectangles of a wall with a repeating print (`joints`) at its true size, `size` metres for one print, so
 * bricks stay bricks however wide the bay is. `z` is the plane it lies on.
 */
export function cover(m: Model, ref: PrintRef, size: V2, rects: Rect[], z: number, tint?: THREE.ColorRepresentation): Model {
  const d = m.parts.decal;
  for (const r of rects) {
    for (let i = Math.floor(r.x0 / size[0]); i * size[0] < r.x1 - 0.005; i++) {
      for (let j = Math.floor(r.y0 / size[1]); j * size[1] < r.y1 - 0.005; j++) {
        const x0 = Math.max(r.x0, i * size[0]);
        const x1 = Math.min(r.x1, (i + 1) * size[0]);
        const y0 = Math.max(r.y0, j * size[1]);
        const y1 = Math.min(r.y1, (j + 1) * size[1]);
        if (x1 - x0 < 0.005 || y1 - y0 < 0.005) continue;
        const from = d.verts;
        m.print(ref, x1 - x0, y1 - y0, { at: [(x0 + x1) / 2, (y0 + y1) / 2, z + 0.002], tint });
        for (let k = from; k < d.verts; k++) {
          d.uv[k * 2] = (x0 + d.uv[k * 2] * (x1 - x0)) / size[0] - i;
          d.uv[k * 2 + 1] = (y0 + d.uv[k * 2 + 1] * (y1 - y0)) / size[1] - j;
        }
      }
    }
  }
  return m;
}

/**
 * Many leaves in one go, 2 triangles each: `spots` are [x, y, z] with the way a leaf points as a second vector.
 * Folded along the middle, so they catch light on both halves. `sway` 0..1 moves them in the draught.
 */
export function leaves(m: Model, spots: Array<{ at: V3; to: V3; size: number }>, mat: Matter, sway = 0.12): Model {
  const s = new Shape();
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const nor = new THREE.Vector3();
  for (const { at, to, size } of spots) {
    dir.set(...to).normalize();
    side.crossVectors(dir, up);
    if (side.lengthSq() < 0.02) side.set(1, 0, 0);
    side.normalize();
    nor.crossVectors(side, dir).normalize();
    if (nor.z < 0) nor.negate();
    const p = (f: number, a: number, h: number): V3 => [at[0] + (dir.x * f + side.x * a + nor.x * h) * size, at[1] + (dir.y * f + side.y * a + nor.y * h) * size, at[2] + (dir.z * f + side.z * a + nor.z * h) * size];
    const n = (a: number): V3 => {
      const q = nor.clone().addScaledVector(side, a).normalize();
      return [q.x, q.y, q.z];
    };
    const root = s.v(p(0, 0, 0), n(0), 0.5, 0);
    const tip = s.v(p(1, 0, -0.12), n(0), 0.5, 1);
    const l = s.v(p(0.42, -0.42, 0.12), n(-0.5), 0, 0.45);
    const r = s.v(p(0.42, 0.42, 0.12), n(0.5), 1, 0.45);
    s.tri(root, r, tip);
    s.tri(root, tip, l);
  }
  const from = m.parts.leaf.verts;
  m.geo(s.done(), mat, { leaf: true });
  if (sway > 0) for (let i = from; i < m.parts.leaf.verts; i++) m.parts.leaf.fx[i * 4 + 2] = sway * 255;
  return m;
}

/** Bush, window box or pot filling: a heap of leaves about w x h x d, with a few flowers. Centre x, bottom y, middle z. */
export function bush(m: Model, w: number, h: number, d: number, at: V3, n: number, green: number, flower?: number): Model {
  const spots = (k: number, size: number): Array<{ at: V3; to: V3; size: number }> =>
    Array.from({ length: k }, () => {
      const a = m.random() * 6.283;
      const r = Math.sqrt(m.random());
      const y = m.random();
      const lean = 1 - y * 0.6;
      const x = Math.cos(a) * r * lean;
      const z = Math.sin(a) * r * lean;
      return { at: [at[0] + (x * w) / 2, at[1] + y * h * (1 - r * 0.35), at[2] + (z * d) / 2] as V3, to: [x * 1.2 + (m.random() - 0.5) * 0.8, 0.5 + m.random() * 0.7, z * 1.2 + 0.25 + (m.random() - 0.5) * 0.6] as V3, size: size * (0.7 + m.random() * 0.6) };
    });
  const c = new THREE.Color(green);
  leaves(m, spots(Math.ceil(n / 2), 0.15), M.leaf(c.clone().multiplyScalar(0.62).getHex()));
  leaves(m, spots(Math.floor(n / 2), 0.13), M.leaf(green));
  if (flower !== undefined) leaves(m, spots(Math.ceil(n * 0.22), 0.075).map((q) => ({ ...q, at: [q.at[0], q.at[1] + h * 0.18, q.at[2] + 0.03] as V3 })), M.leaf(flower));
  return m;
}

/** Handwheel valve facing +Z, spindle at `at` */
export function valve(m: Model, r: number, wheel: Matter, at: V3): Model {
  const ring = Array.from({ length: 10 }, (_, i): V3 => [at[0] + Math.cos((i / 10) * 6.283) * r, at[1] + Math.sin((i / 10) * 6.283) * r, at[2] + 0.1]);
  m.tube(ring, r * 0.13, wheel, { closed: true, segments: 14, sides: 5 });
  for (const a of [0.3, 2.4, 4.5]) m.tube([[at[0], at[1], at[2] + 0.1], [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, at[2] + 0.1]], r * 0.09, wheel, { sides: 5 });
  m.cyl(r * 0.2, 0.12, M.steel(0x8a8f92), { at, rot: [90, 0, 0], sides: 8 });
  return m;
}

// ================================================================== drawn joints

/**
 * Joints between bricks, tiles or boards as a see-through print: shadow and light along every edge, tone that differs
 * from brick to brick. Lay it 2 mm before a plain slab of any colour, stretched over it. `cols` x `rows` bricks.
 */
export const joints = (key: string, cols: number, rows: number, look: { px?: [number, number]; mortar?: string; width?: number; shift?: number; tone?: number; chips?: number; upright?: boolean } = {}) => {
  const [w, h] = look.px ?? [640, 512];
  return print(`joints-${key}`, w, h, (g, W, H, rnd) => {
    const bw = W / cols;
    const bh = H / rows;
    const j = look.width ?? 3;
    const tone = look.tone ?? 0.16;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 1 ? (look.shift ?? 0.5) * bw : 0;
      for (let c = off > 0 ? -1 : 0; c < cols; c++) {
        const x = c * bw + off;
        const y = r * bh;
        const t = rnd();
        g.fillStyle = t < 0.5 ? `rgba(0,0,0,${(0.5 - t) * 2 * tone * 1.5})` : `rgba(255,240,215,${(t - 0.5) * 2 * tone})`;
        g.fillRect(x, y, bw, bh);
        // Light catches the upper edge, the lower one is in shadow
        g.fillStyle = 'rgba(255,250,235,0.2)';
        if (look.upright) g.fillRect(x + j, y, 1.8, bh);
        else g.fillRect(x + j, y + j, bw - j * 2, 1.6);
        g.fillStyle = 'rgba(0,0,0,0.3)';
        if (!look.upright) g.fillRect(x + j, y + bh - j - 1.4, bw - j * 2, 2);
        g.fillRect(x + bw - j - 1, y + j, 1.6, bh - j * 2);
        if (rnd() < (look.chips ?? 0.06)) {
          g.fillStyle = 'rgba(20,14,8,0.4)';
          g.beginPath();
          g.ellipse(x + (rnd() < 0.5 ? j : bw - j), y + rnd() * bh, 2 + rnd() * bw * 0.12, 2 + rnd() * bh * 0.2, rnd() * 3, 0, 7);
          g.fill();
        }
      }
    }
    g.fillStyle = look.mortar ?? 'rgba(24,20,16,0.82)';
    // `upright`: boards that run through, so no joints across
    for (let r = 0; r <= rows && !look.upright; r++) g.fillRect(0, r * bh - j / 2, W, j);
    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 1 ? (look.shift ?? 0.5) * bw : 0;
      for (let c = 0; c <= cols; c++) if (c * bw + off <= W) g.fillRect(c * bw + off - j / 2, r * bh, j, bh);
    }
  });
};

/** Water that ran down a wall for two hundred years, 0.8 x 1.6 m */
export const streaks = print('wall-streaks', 128, 256, (g, w, h, rnd) => {
  for (let i = 0; i < 26; i++) {
    const x = rnd() * w;
    const l = h * (0.25 + rnd() * 0.75);
    const s = g.createLinearGradient(0, 0, 0, l);
    s.addColorStop(0, `rgba(28,20,12,${0.12 + rnd() * 0.24})`);
    s.addColorStop(1, 'rgba(28,20,12,0)');
    g.fillStyle = s;
    g.fillRect(x, 0, 1 + rnd() * rnd() * 9, l);
  }
});

/** Four claws dragged through paint down to bright metal, 1 x 1 m */
export const claws = print('wall-claws', 256, 256, (g, w, h, rnd) => {
  for (let i = 0; i < 4; i++) {
    const x = 36 + i * 46 + rnd() * 12;
    const y = 14 + rnd() * 40;
    const l = h * (0.55 + rnd() * 0.25);
    const bend = 34 + rnd() * 18;
    for (const [c, k] of [['rgba(0,0,0,0.5)', 13], ['rgba(168,166,158,0.95)', 8], ['rgba(16,14,13,0.95)', 4.5]] as Array<[string, number]>) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + bend * 0.4 + k, y + l * 0.5, x + bend, y + l);
      g.quadraticCurveTo(x + bend * 0.4 - k, y + l * 0.55, x, y);
      g.fill();
    }
  }
  scuff(g, w, h, rnd, 0.08);
});

/** Black, ragged hole with scorched edges for `burst`, 1 x 1 m */
const raggedHole = print('wall-hole', 256, 256, (g, w, _h, rnd) => {
  const ring = (r: number): void => {
    g.beginPath();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const k = r * (0.74 + rnd() * 0.36);
      g.lineTo(w / 2 + Math.cos(a) * k, w / 2 + Math.sin(a) * k);
    }
    g.closePath();
    g.fill();
  };
  const s = g.createRadialGradient(w / 2, w / 2, w * 0.22, w / 2, w / 2, w * 0.5);
  s.addColorStop(0, 'rgba(12,8,6,0.9)');
  s.addColorStop(1, 'rgba(12,8,6,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, w, w);
  g.fillStyle = '#060505';
  ring(w * 0.36);
});

// ================================================================== what the hive leaves

/** Sheet of wall panelling bent away from the wall, fixed along its top (or bottom with `up`), torn at the free end */
export const bentPanel = prop((m, w: number, h: number, skin: Matter, curl: number, seed: number, up: boolean = false) => {
  const jag = (u: number) => 0.06 * Math.sin(u * 17 + seed) + 0.05 * Math.sin(u * 41 + seed * 2.3);
  m.surface(7, 7, (u, v) => {
    const t = Math.max(0, v - 0.12) / 0.88;
    const lean = curl * (0.75 + 0.5 * Math.abs(Math.sin(seed + u * 2.2)));
    const drop = h * (v + jag(u) * v);
    const a = t * lean * 1.25;
    const y = drop * (1 - 0.35 * t * Math.min(1, a));
    return [(u - 0.5) * w * (1 - t * 0.08), up ? y : -y, 0.02 + Math.sin(Math.min(1.5, a)) * h * t * 0.55];
  }, skin, { leaf: true });
});

/** Panel burst open from behind: petals of torn plate round a black hole, cables hanging out. Centre at y = 0. */
export const burst = prop((m, r: number, skin: Matter, seed: number) => {
  m.print(raggedHole, r * 2.6, r * 2.6, { at: [0, 0, 0.004] });
  let s = seed * 97 + 13;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const n = 6 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + rnd() * 0.4;
    const half = (3.14 / n) * (0.7 + rnd() * 0.35);
    const len = r * (0.45 + rnd() * 0.5);
    const lift = 0.5 + rnd() * 0.75;
    m.surface(2, 3, (u, v) => {
      const b = a + (u - 0.5) * 2 * half * (1 - v * 0.75);
      const out = r - v * len * 0.35 + v * v * len * 0.2;
      return [Math.cos(b) * out, Math.sin(b) * out, 0.006 + Math.sin(v * lift) * len];
    }, skin, { leaf: true });
  }
  for (let i = 0; i < 3; i++) {
    const x = (rnd() - 0.5) * r;
    m.tube([[x * 0.4, r * 0.3, 0.01], [x, -r * 0.1, 0.12 + rnd() * 0.1], [x * 1.4, -r * (0.9 + rnd() * 0.6), 0.05 + rnd() * 0.08]], 0.012 + rnd() * 0.012, M.rubber([0x16181a, 0x5a1c16, 0x1c2c3a][i]), { segments: 7, sides: 5 });
  }
});

/** What is behind the panelling: hull plate, ribs, stringers, insulation, ducts and cables. Fills w x h, 0.24 m deep. */
export const hullBones = prop((m, w: number, h: number, seed: number) => {
  let s = seed * 331 + 71;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  m.sheet(w, h, M.cast(0x1d2023, { wear: 0.8 }), { at: [0, 0, 0.012], cell: 1.1 });
  const iron = M.paint(0x3c4245, { wear: 0.9 });
  const n = Math.max(1, Math.round(w / 1.1));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n + (rnd() - 0.5) * 0.12;
    slab(m, 0.05, h, 0.2, iron, [x, 0, 0], { bevel: 0.006 });
    slab(m, 0.16, h, 0.022, iron, [x, 0, 0.19], { bevel: 0.005 });
    studs(m, rowOf([x - 0.05, 0.2, 0.212], [x - 0.05, h - 0.2, 0.212], Math.max(2, Math.round(h / 0.5))), 0.016, M.steel(0x7a7f80), 5);
  }
  for (let y = 0.5 + rnd() * 0.4; y < h - 0.2; y += 1.1 + rnd() * 0.3) moulding(m, w, [[0, 0], [0.12, 0], [0.12, 0.05], [0, 0.05]], iron, [0, y, 0]);
  // Insulation in the bays between the ribs, slumped and torn
  for (let i = 0; i <= n; i++) {
    if (rnd() < 0.25) continue;
    const x0 = -w / 2 + ((i - 0.5) * w) / n;
    const bw = Math.min(w / n - 0.14, 0.95);
    const x = Math.max(-w / 2 + bw / 2, Math.min(w / 2 - bw / 2, x0 + w / n / 2));
    const y0 = rnd() * h * 0.5;
    const y1 = Math.min(h, y0 + 0.7 + rnd() * h * 0.5);
    const p = rnd() * 6;
    m.surface(4, 6, (u, v) => {
      const sag = v < 0.5 ? (0.5 - v) * 0.12 : 0;
      return [x + (u - 0.5) * bw * (1 - 0.18 * Math.abs(Math.sin(v * 5 + p))), y0 + v * (y1 - y0) - 0.08 * Math.sin(u * 8 + p) * (1 - v), 0.03 + Math.sin(u * Math.PI) * 0.09 + sag + 0.02 * Math.sin(v * 13 + u * 6 + p)];
    }, M.cloth(rnd() < 0.6 ? 0x9c8a52 : 0x8d8f88, { wear: 0.9 }));
  }
  const tone = [0x16181a, 0x4e1a15, 0x1b2b3a, 0x46401c, 0x20342a];
  for (let i = 0; i < 4; i++) {
    const y = h * (0.35 + rnd() * 0.6);
    m.tube([[-w / 2, y, 0.16], [-w * 0.2, y - 0.08 - rnd() * 0.25, 0.23], [w * 0.2, y - 0.05 - rnd() * 0.3, 0.22], [w / 2, y + (rnd() - 0.5) * 0.2, 0.16]], 0.014 + rnd() * 0.012, M.rubber(tone[i]), { segments: 8, sides: 5 });
  }
  if (h > 1.6) {
    const x = (rnd() - 0.5) * w * 0.6;
    m.tube([[x, h * 0.72, 0.2], [x + 0.05, h * 0.5, 0.3], [x - 0.12, h * 0.3, 0.22 + rnd() * 0.1]], 0.02, M.rubber(0x16181a), { segments: 8 });
    wallPipe(m, [[-w / 2, h * 0.86], [w / 2, h * 0.86]], 0.07, M.cast(0x6a5a44, { wear: 0.8 }), 0.12);
  }
});

/** Hive resin grown over a wall: veins, sheets and hanging drops. Fills about w x h from the deck up. */
export const resin = prop((m, w: number, h: number, seed: number) => {
  let s = seed * 211 + 31;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const skin = M.flesh(0x2b1a22);
  const wet = M.flesh(0x46262a, { rough: 0.2 });
  for (let i = 0; i < 5; i++) {
    let x = (rnd() - 0.5) * w * 0.7;
    const pts: V3[] = [[x, -0.05, 0.1]];
    const top = h * (0.4 + rnd() * 0.6);
    for (let y = top / 5; y <= top + 0.01; y += top / 5) {
      x += (rnd() - 0.5) * w * 0.22;
      pts.push([Math.max(-w / 2, Math.min(w / 2, x)), y, 0.06 + rnd() * 0.1]);
    }
    m.tube(pts, 0.1 + rnd() * 0.07, i % 2 ? skin : wet, { r2: 0.015, segments: 12, sides: 6 });
  }
  for (let i = 0; i < 2; i++) {
    const x = (rnd() - 0.5) * w * 0.6;
    const y = rnd() * h * 0.6;
    const r = 0.35 + rnd() * 0.4;
    m.surface(8, 6, (u, v) => {
      const a = u * 6.283;
      const k = r * v * (0.8 + 0.3 * Math.sin(a * 3 + seed) + 0.16 * Math.sin(a * 7));
      return [x + Math.cos(a) * k, y + Math.sin(a) * k * 1.2, 0.02 + (1 - v * v) * 0.16 + 0.03 * Math.sin(a * 5 + v * 9)];
    }, skin, { closeU: true });
  }
});

/** Dresses a bay the hive has torn open, up to `h` metres: bones of the ship, a few panels still hanging on, resin */
export function wreck(b: Bay, rnd: () => number, h: number, look: { skin: Matter; trim: Matter; depth?: number }): void {
  const top = Math.min(h, b.h);
  for (const p of around(b, 0, top)) {
    fill(b, (w, q) => hullBones(w, q, 1 + Math.floor(rnd() * 5)), p.y0, p.y1, { x0: p.x0, x1: p.x1, step: 0.5 });
  }
  if (!isClear(b, 0, Math.min(top, 3))) return;
  const d = (look.depth ?? 0.22) - 0.02;
  for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) {
    const w = snap(b.w * (0.3 + rnd() * 0.3), 0.3);
    const x = (rnd() - 0.5) * (b.w - w);
    const y = top * (0.35 + rnd() * 0.6);
    const tall = snap(Math.min(1.8, y * 0.7), 0.4);
    b.spot.put(bentPanel(w, tall, look.skin, 0.3 + Math.floor(rnd() * 3) * 0.25, 1 + Math.floor(rnd() * 4)), x, d, 0, { y, roll: (rnd() - 0.5) * 16, solid: false });
  }
  if (rnd() < 0.8) b.spot.put(resin(snap(b.w, 0.4), snap(Math.min(4, top), 0.5), 1 + Math.floor(rnd() * 4)), 0, 0.12, 0, { solid: false });
}

/** Marks of the hive on a module that still stands: claws, a burst panel, streaks */
export function scar(b: Bay, rnd: () => number, h: number, z: number, skin: Matter): void {
  const y = 1.2 + rnd() * Math.max(0.2, Math.min(2.4, h - 2.2));
  const x = (rnd() - 0.5) * b.w * 0.5;
  if (!isClear(b, y - 0.8, y + 0.8)) return;
  if (rnd() < 0.55) b.spot.put(burst(snap(0.4 + rnd() * 0.25, 0.1), skin, 1 + Math.floor(rnd() * 5)), x, z + 0.005, 0, { y, solid: false });
  else b.spot.stick(claws, x, y, 1 + rnd() * 0.5, { roll: (rnd() - 0.5) * 60, z: z + 0.006 });
}

// ================================================================== the ship above the panelling

/** Bare ship over a dressed wall, cheap: deep ribs, plates, one big duct or pipe. For anything from 9 m up. */
export const shipAbove = prop((m, w: number, h: number, color: number, kind: number) => {
  const plate = M.paint(color, { wear: 0.35 });
  const dark = M.paint(new THREE.Color(color).multiplyScalar(0.62).getHex(), { wear: 0.4 });
  const n = Math.max(1, Math.round(h / 4.5));
  for (let i = 0; i < n; i++) {
    const y = (i * h) / n;
    if (kind % 2 === 0) fielded(m, w - 0.3, h / n - 0.24, plate, [0, y + 0.12, 0.02], { rim: 0.12, rise: 0.07 });
    else for (const s of [-1, 1]) fielded(m, w / 2 - 0.2, h / n - 0.24, plate, [(s * w) / 4, y + 0.12, 0.02], { rim: 0.1, rise: 0.07 });
    moulding(m, w, PROFILE.strip(0.18, 0.14), dark, [0, y + h / n - 0.09, 0]);
  }
  if (kind % 3 === 1) m.cyl(0.24, h, dark, { at: [w * 0.18, 0, 0.3], open: true, sides: 9 });
  if (kind % 3 === 2) slab(m, 0.8, h, 0.4, plate, [-w * 0.16, 0, 0], { bevel: 0.03 });
});

/** Cable tray, conduits and a fat pipe running along the top of a front, joined from bay to bay; 0.5 m high */
export const cableRun = prop((m, w: number, seed: number) => {
  let s = seed * 57 + 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const steel = M.steel(0x6d7476, { wear: 0.6 });
  moulding(m, w, [[0.06, 0], [0.42, 0], [0.42, 0.07], [0.405, 0.07], [0.405, 0.012], [0.06, 0.012]], steel);
  for (const x of [-w / 4, w / 4]) slab(m, 0.05, 0.09, 0.4, M.cast(TINT.iron), [x, -0.09, 0]);
  const tone = [0x16181a, 0x2a2320, 0x44201a, 0x1c2a34];
  for (let i = 0; i < 4; i++) {
    const z = 0.12 + i * 0.075;
    m.tube([[-w / 2, 0.035, z], [-w * 0.2, 0.03 + rnd() * 0.05, z + (rnd() - 0.5) * 0.05], [w * 0.2, 0.03 + rnd() * 0.05, z + (rnd() - 0.5) * 0.05], [w / 2, 0.035, z]], 0.016 + rnd() * 0.012, M.rubber(tone[i]), { sides: 5, segments: 6 });
  }
  m.cyl(0.1, w, M.paint(TINT.hull, { wear: 0.7 }), { at: [-w / 2, 0.3, 0.16], rot: [0, 0, -90], open: true, sides: 9 });
  m.cyl(0.135, 0.06, M.cast(TINT.iron), { at: [w * 0.31, 0.3, 0.16], rot: [0, 0, -90], sides: 9 });
});

/** Pose helper for things that lie along X: turns a standing `cyl` or `lathe` on its side, centred on `at` */
export const lying = (len: number, at: V3): Pose => ({ at: [at[0] - len / 2, at[1], at[2]], rot: [0, 0, -90] });
