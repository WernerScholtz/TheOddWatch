import * as THREE from 'three';
import { sectorGridToWorld } from '../../game/sectors';
import { sectorGates } from '../../game/spawnGates';
import { type GantrySpan, GANTRY_CLEARANCE, findGantrySpans } from '../gantries';
import type { GlowMode, Matter } from '../stage/matter';
import { Model, type V3 } from '../stage/model';
import type { PrintRef } from '../stage/prints';
import { Spot, type Stage } from '../stage/stage';
import type { SectorTerrain } from '../terrain';
import { Skin, type SectionOptions, type Station, type V2, sweep } from './kit2';

/**
 * The floor plan seen from below. Halls are curved, so ceilings are laid out along the walls: `Level.at` is the
 * distance to the nearest wall, `lines` runs along the walls at a fixed distance, `veins` run from the walls to the
 * middle, `crossings` bridge a hall at its narrowest. `Overlay` collects the shapes in blocks for culling.
 */

export interface CeilingOptions {
  /** Which part of the map gets this ceiling, in world metres. Default: all of it */
  where?: (x: number, z: number) => boolean;
  /** 0 = bare bones, 1 = normal, 1.5 = crowded */
  density?: number;
  /** Bring hall lamps with light. Default true; then switch off `worklights` */
  lamps?: boolean;
}

/** World height of the underside of a finished ceiling, so that `resinCeiling` can grow on it */
export type Underside = (x: number, z: number) => number;

/** Everything that hangs is seen from below, a few metres away at the least */
const STEP = 0.8;
const BLOCK = 15;

// ------------------------------------------------------------------ distance to the walls

interface Field {
  nx: number;
  nz: number;
  d: Float32Array;
}

/** Exact distance to the nearest of many segments, negative outside, by handing the nearest one from node to node */
function distanceTo(terrain: SectorTerrain, open: (x: number, z: number) => boolean, segs: Array<[number, number, number, number]>): Field {
  const nx = Math.ceil((terrain.halfW * 2) / STEP) + 1;
  const nz = Math.ceil((terrain.halfD * 2) / STEP) + 1;
  const near = new Int32Array(nx * nz).fill(-1);
  const d = new Float32Array(nx * nz).fill(60);
  const measure = (i: number, x: number, z: number): number => {
    const [x0, z0, x1, z1] = segs[i];
    const ex = x1 - x0;
    const ez = z1 - z0;
    const t = Math.max(0, Math.min(1, ((x - x0) * ex + (z - z0) * ez) / (ex * ex + ez * ez || 1)));
    return Math.hypot(x - x0 - ex * t, z - z0 - ez * t);
  };
  const offer = (c: number, r: number, i: number): void => {
    if (i < 0 || c < 0 || r < 0 || c >= nx || r >= nz) return;
    const k = r * nx + c;
    if (near[k] === i) return;
    const v = measure(i, c * STEP - terrain.halfW, r * STEP - terrain.halfD);
    if (v >= d[k]) return;
    d[k] = v;
    near[k] = i;
  };
  segs.forEach(([x0, z0, x1, z1], i) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / STEP));
    for (let k = 0; k <= n; k++) {
      const c = Math.floor((x0 + ((x1 - x0) * k) / n + terrain.halfW) / STEP);
      const r = Math.floor((z0 + ((z1 - z0) * k) / n + terrain.halfD) / STEP);
      for (let a = -1; a <= 2; a++) for (let b = -1; b <= 2; b++) offer(c + a, r + b, i);
    }
  });
  for (let pass = 0; pass < 2; pass++) {
    for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) for (const [a, b] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) if (c + a >= 0 && c + a < nx && r + b >= 0) offer(c, r, near[(r + b) * nx + c + a]);
    for (let r = nz - 1; r >= 0; r--) for (let c = nx - 1; c >= 0; c--) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (c + a >= 0 && c + a < nx && r + b < nz) offer(c, r, near[(r + b) * nx + c + a]);
  }
  for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) if (!open(c * STEP - terrain.halfW, r * STEP - terrain.halfD)) d[r * nx + c] *= -1;
  return { nx, nz, d };
}

/** A line over the deck; its normals point away from the wall it follows */
export interface Line {
  pts: Station[];
  closed: boolean;
  length: number;
}

export interface Crossing {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  length: number;
}

export interface Cell {
  x: number;
  z: number;
  i: number;
  j: number;
  /** Distance to the wall in its middle */
  d: number;
  /** All of it lies in the hall */
  whole: boolean;
  hive: number;
}

/** One flat ceiling: that of the hall, or the underside of the tunnel roofs of one height */
export class Level {
  constructor(
    readonly stage: Stage,
    readonly y: number,
    /** Under a tunnel roof: nothing may stick out past its edge */
    readonly roof: boolean,
    private readonly field: Field,
    readonly where: (x: number, z: number) => boolean,
    private readonly gates: Array<{ x: number; z: number }>,
    readonly skylights: Array<{ x: number; z: number; r: number }>
  ) {}

  /** Metres to the nearest wall, skylight or edge of the roof; negative outside */
  at(x: number, z: number): number {
    const { nx, nz, d } = this.field;
    const fx = Math.max(0, Math.min(nx - 1.001, (x + this.stage.terrain.halfW) / STEP));
    const fz = Math.max(0, Math.min(nz - 1.001, (z + this.stage.terrain.halfD) / STEP));
    const c = Math.floor(fx);
    const r = Math.floor(fz);
    const u = fx - c;
    const v = fz - r;
    const k = r * nx + c;
    let out = (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + nx] * (1 - u) + d[k + nx + 1] * u) * v;
    for (const s of this.skylights) out = Math.min(out, Math.hypot(x - s.x, z - s.z) - s.r);
    return out;
  }

  /** The same ceiling as if it had no skylights, for vaults that go on over them */
  bare(): Level {
    return new Level(this.stage, this.y, this.roof, this.field, this.where, this.gates, []);
  }

  /** The widest it gets: distance from the wall to the middle of the biggest hall */
  get widest(): number {
    let d = 0;
    const { nx, d: all } = this.field;
    const { halfW, halfD } = this.stage.terrain;
    all.forEach((v, i) => {
      if (v > d && this.where((i % nx) * STEP - halfW, Math.floor(i / nx) * STEP - halfD)) d = v;
    });
    return d;
  }

  /** In the hall and in the part that was asked for */
  has(x: number, z: number, inset = 0): boolean {
    return this.at(x, z) > inset && this.where(x, z);
  }

  /** Away from the nearest wall */
  away(x: number, z: number): V2 {
    const e = STEP * 0.6;
    const gx = this.at(x + e, z) - this.at(x - e, z);
    const gz = this.at(x, z + e) - this.at(x, z - e);
    const l = Math.hypot(gx, gz) || 1;
    return [gx / l, gz / l];
  }

  /** Metres to the nearest breach */
  hive(x: number, z: number): number {
    return Math.min(...this.gates.map((g) => Math.hypot(g.x - x, g.z - z)));
  }

  /** Metres from the deck to this ceiling */
  rise(x: number, z: number): number {
    return this.y - this.stage.deckAt(x, z);
  }

  /** Square cells of a grid that show in the hall. `inset`: closer to the wall than this something else covers them. */
  cells(size: number, inset = 0): Cell[] {
    const { halfW, halfD } = this.stage.terrain;
    const out: Cell[] = [];
    const h = size / 2;
    for (let j = 0; (j + 0.5) * size < halfD * 2; j++) {
      for (let i = 0; (i + 0.5) * size < halfW * 2; i++) {
        const x = (i + 0.5) * size - halfW;
        const z = (j + 0.5) * size - halfD;
        const d = this.at(x, z);
        if (d < inset - size) continue;
        let seen: V2 | null = d > inset ? [x, z] : null;
        let whole = d > inset;
        for (const [a, b] of [[-h, -h], [0, -h], [h, -h], [h, 0], [h, h], [0, h], [-h, h], [-h, 0]]) {
          if (this.at(x + a, z + b) > inset) seen ??= [x + a, z + b];
          else whole = false;
        }
        if (seen && this.where(...seen) && (whole || !this.roof)) out.push({ x, z, i, j, d, whole, hive: this.hive(x, z) });
      }
    }
    return out;
  }

  /** Lines along the walls, `d` metres from them, cut where another ceiling begins */
  lines(d: number, minLength = 3): Line[] {
    const { nx, nz } = this.field;
    const { halfW, halfD } = this.stage.terrain;
    const value = new Float32Array(nx * nz);
    for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) value[r * nx + c] = (this.skylights.length ? this.at(c * STEP - halfW, r * STEP - halfD) : this.field.d[r * nx + c]) - d;
    const point = new Map<number, V2>();
    const next = new Map<number, number[]>();
    const cut = (id: number, c0: number, r0: number, c1: number, r1: number): number => {
      const a = value[r0 * nx + c0];
      const b = value[r1 * nx + c1];
      const t = a / (a - b);
      point.set(id, [(c0 + (c1 - c0) * t) * STEP - halfW, (r0 + (r1 - r0) * t) * STEP - halfD]);
      return id;
    };
    const join = (a: number, b: number): void => {
      (next.get(a) ?? next.set(a, []).get(a)!).push(b);
      (next.get(b) ?? next.set(b, []).get(b)!).push(a);
    };
    for (let r = 0; r < nz - 1; r++) {
      for (let c = 0; c < nx - 1; c++) {
        const k = r * nx + c;
        const [a, b, e, f] = [value[k] > 0, value[k + 1] > 0, value[k + nx + 1] > 0, value[k + nx] > 0];
        if (a === b && b === e && e === f) continue;
        const ids: number[] = [];
        if (a !== b) ids.push(cut(k * 2, c, r, c + 1, r));
        if (b !== e) ids.push(cut((k + 1) * 2 + 1, c + 1, r, c + 1, r + 1));
        if (e !== f) ids.push(cut((k + nx) * 2, c, r + 1, c + 1, r + 1));
        if (f !== a) ids.push(cut(k * 2 + 1, c, r, c, r + 1));
        if (ids.length === 2) join(ids[0], ids[1]);
        else if (a) {
          join(ids[0], ids[3]);
          join(ids[1], ids[2]);
        } else {
          join(ids[0], ids[1]);
          join(ids[2], ids[3]);
        }
      }
    }
    const used = new Set<number>();
    const out: Line[] = [];
    const walk = (from: number): number[] => {
      const list = [from];
      used.add(from);
      for (let id = from; ; ) {
        const n = next.get(id)!.find((q) => !used.has(q));
        if (n === undefined) return list;
        used.add(n);
        list.push(n);
        id = n;
      }
    };
    const starts = [...next.keys()].sort((a, b) => next.get(a)!.length - next.get(b)!.length);
    for (const start of starts) {
      if (used.has(start)) continue;
      const ids = walk(start);
      const closed = ids.length > 3 && next.get(ids[0])!.includes(ids[ids.length - 1]) && next.get(ids[0])!.length === 2;
      let pts = ids.map((id) => point.get(id)!);
      for (let n = 0; n < 4; n++) {
        const old = pts;
        pts = old.map((p, i) => {
          const a = old[i - 1] ?? (closed ? old[old.length - 1] : p);
          const b = old[i + 1] ?? (closed ? old[0] : p);
          return i === 0 && !closed ? p : i === old.length - 1 && !closed ? p : [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4];
        });
      }
      out.push(...this.split(pts, closed));
    }
    return out.filter((l) => l.length > minLength);
  }

  /** Cuts a line where `where` says that it belongs to somebody else, and drops points it does not need */
  private split(pts: V2[], closed: boolean): Line[] {
    const mine = pts.map((p) => this.where(...p));
    const list = closed ? [...pts, pts[0]] : pts;
    if (mine.every(Boolean)) return [this.station(slim(list), closed)];
    // Start in a gap, so that a ring is not cut where it happens to begin
    const from = closed ? mine.indexOf(false) : 0;
    const out: Line[] = [];
    let run: V2[] = [];
    for (let i = 0; i <= pts.length; i++) {
      const k = (from + i) % pts.length;
      if (i < pts.length && mine[k]) run.push(pts[k]);
      else {
        if (run.length > 2) out.push(this.station(slim(run), false));
        run = [];
      }
    }
    return out;
  }

  private station(pts: V2[], closed: boolean): Line {
    let s = 0;
    const out: Station[] = pts.map((p, i) => {
      const a = pts[i - 1] ?? (closed ? pts[pts.length - 2] : p);
      const b = pts[i + 1] ?? (closed ? pts[1] : p);
      if (i > 0) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let nx = -(b[1] - a[1]) / l;
      let nz = (b[0] - a[0]) / l;
      const g = this.away(p[0], p[1]);
      if (nx * g[0] + nz * g[1] < 0) {
        nx = -nx;
        nz = -nz;
      }
      return { x: p[0], y: 0, z: p[1], nx, nz, s };
    });
    return { pts: out, closed, length: s };
  }

  /** How far one can go in a direction before something is in the way */
  reach(x: number, z: number, dx: number, dz: number, most = 60, inset = 0): number {
    let t = 0;
    while (t < most) {
      const d = this.at(x + dx * t, z + dz * t) - inset;
      if (d < 0.03) return t;
      t += Math.max(0.1, d * 0.9);
    }
    return most;
  }

  /** Beams from wall to wall, square across the hall, `gap` apart. They never cross each other. */
  crossings(gap: number, longest = 45): Crossing[] {
    const { halfW, halfD } = this.stage.terrain;
    const all: Array<Crossing & { x: number; z: number }> = [];
    for (let z = -halfD + 1; z < halfD; z += 1.6) {
      for (let x = -halfW + 1; x < halfW; x += 1.6) {
        const d = this.at(x, z);
        if (d < 1.2 || !this.where(x, z)) continue;
        const [ax, az] = this.away(x, z);
        if (this.at(x + ax, z + az) > d + 0.55) continue;
        let best: (Crossing & { x: number; z: number }) | null = null;
        for (let i = 0; i < 16; i++) {
          const dx = Math.cos((i * Math.PI) / 16);
          const dz = Math.sin((i * Math.PI) / 16);
          const a = this.reach(x, z, dx, dz, longest);
          const b = this.reach(x, z, -dx, -dz, longest);
          if (best && a + b >= best.length) continue;
          best = { x0: x - dx * b, z0: z - dz * b, x1: x + dx * a, z1: z + dz * a, length: a + b, x: x + (dx * (a - b)) / 2, z: z + (dz * (a - b)) / 2 };
        }
        if (best && best.length < longest) all.push(best);
      }
    }
    const picked: typeof all = [];
    const near = all.map(() => Infinity);
    for (;;) {
      let pick = -1;
      let score = Infinity;
      all.forEach((c, i) => {
        if (near[i] < gap * 0.92) return;
        const v = c.length * 0.12 + (near[i] === Infinity ? 40 : Math.abs(near[i] - gap));
        if (v < score) {
          score = v;
          pick = i;
        }
      });
      if (pick < 0) break;
      const p = all[pick];
      picked.push(p);
      all.forEach((c, i) => {
        if (near[i] < gap * 0.92) return;
        // The nearest any two points of the beams come to each other, or nothing at all where they cross
        const away = Math.min(...[[c.x0, c.z0], [c.x, c.z], [c.x1, c.z1]].map(([x, z]) => toSegment(x, z, p)), ...[[p.x0, p.z0], [p.x1, p.z1]].map(([x, z]) => toSegment(x, z, c)));
        near[i] = Math.min(near[i], crosses(c, p) ? 0 : away < gap * 0.45 ? 0 : Math.hypot(c.x - p.x, c.z - p.z));
      });
    }
    return picked;
  }

  /** Places for lamps and other single things: as far from the walls as can be, at least `gap` apart, not over pits */
  spots(gap: number, edge = 2, wide = 7, pits = false): Array<{ x: number; z: number; d: number }> {
    const { halfW, halfD } = this.stage.terrain;
    const tries: Array<{ x: number; z: number; d: number }> = [];
    for (let z = -halfD + 1; z < halfD; z += 1.6) {
      for (let x = -halfW + 1; x < halfW; x += 1.6) {
        const d = this.at(x, z);
        if (d > edge && this.where(x, z) && (pits || this.stage.terrain.kindAt(x, z) !== 'pit')) tries.push({ x, z, d: Math.min(d, wide) + this.stage.rnd() * 1.2 });
      }
    }
    tries.sort((a, b) => b.d - a.d);
    const out: typeof tries = [];
    for (const t of tries) if (out.every((o) => Math.hypot(o.x - t.x, o.z - t.z) > gap)) out.push(t);
    return out;
  }

  /** Room to hang something `r` wide and `drop` deep here, clear of gantries and of the heads of the aliens */
  clear(x: number, z: number, r: number, drop: number): boolean {
    if (this.at(x, z) < r || this.rise(x, z) - drop < 6.2) return false;
    const y = this.y - drop;
    return gantriesOf(this.stage).every((g) => y > g.deckY + GANTRY_CLEARANCE + 1.2 || toSegment(x, z, g) > r + 2.6);
  }
}

const crosses = (a: Crossing, b: Crossing): boolean => {
  const side = (o: Crossing, x: number, z: number): number => (o.x1 - o.x0) * (z - o.z0) - (o.z1 - o.z0) * (x - o.x0);
  return side(a, b.x0, b.z0) * side(a, b.x1, b.z1) < 0 && side(b, a.x0, a.z0) * side(b, a.x1, a.z1) < 0;
};

export const toSegment = (x: number, z: number, s: { x0: number; z0: number; x1: number; z1: number }): number => {
  const ex = s.x1 - s.x0;
  const ez = s.z1 - s.z0;
  const t = Math.max(0, Math.min(1, ((x - s.x0) * ex + (z - s.z0) * ez) / (ex * ex + ez * ez || 1)));
  return Math.hypot(x - s.x0 - ex * t, z - s.z0 - ez * t);
};

/** Drops points of a line that lie within 3 cm of a straight one */
function slim(pts: V2[], off = 0.03): V2[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: V2[] = [[0, pts.length - 1]];
  // A ring starts and ends in one point: cut it in half first
  if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01) {
    const mid = pts.length >> 1;
    keep[mid] = 1;
    stack.splice(0, 1, [0, mid], [mid, pts.length - 1]);
  }
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const s = { x0: pts[a][0], z0: pts[a][1], x1: pts[b][0], z1: pts[b][1] };
    let worst = off;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = toSegment(...pts[i], s);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at < 0) continue;
    keep[at] = 1;
    stack.push([a, at], [at, b]);
  }
  return pts.filter((_, i) => keep[i]);
}

/** Point on a line, `s` metres along it */
export function pointAt(line: Line, s: number): Station {
  const { pts } = line;
  const t = Math.max(0, Math.min(line.length, s));
  let i = 1;
  while (i < pts.length - 1 && pts[i].s < t) i++;
  const [a, b] = [pts[i - 1], pts[i]];
  const u = (t - a.s) / Math.max(1e-6, b.s - a.s);
  const nx = a.nx + (b.nx - a.nx) * u;
  const nz = a.nz + (b.nz - a.nz) * u;
  const l = Math.hypot(nx, nz) || 1;
  return { x: a.x + (b.x - a.x) * u, y: 0, z: a.z + (b.z - a.z) * u, nx: nx / l, nz: nz / l, s: t };
}

/** The line again with a point every `gap` metres, for pictures that repeat along it */
export function evenly(line: Line, gap: number): Station[] {
  const n = Math.max(1, Math.round(line.length / gap));
  return Array.from({ length: n + 1 }, (_, i) => pointAt(line, (line.length * i) / n));
}

const spansOf = new WeakMap<Stage, GantrySpan[]>();
function gantriesOf(stage: Stage): GantrySpan[] {
  let g = spansOf.get(stage);
  if (!g) spansOf.set(stage, (g = findGantrySpans(stage.map, stage.terrain, stage.map.isFinale ? 14 : 10)));
  return g;
}

interface Raw {
  y: number;
  roof: boolean;
  field: Field;
}
const rawLevels = new WeakMap<Stage, Raw[]>();

/** The ceilings of a map: that of the hall first, then every height of tunnel roof */
export function levels(stage: Stage, where: (x: number, z: number) => boolean = () => true, which: 'hall' | 'roofs' | 'all' = 'all'): Level[] {
  const { terrain, map } = stage;
  let raw = rawLevels.get(stage);
  if (!raw) {
    raw = [];
    const top = terrain.ceilingY;
    const walls = terrain.faces.filter((f) => f.kind === 'hull' || f.kind === 'bulkhead');
    const open = (x: number, z: number): boolean => terrain.kindAt(x, z) !== 'solid' || terrain.heightAt(x, z) < top - 1;
    raw.push({ y: top, roof: false, field: distanceTo(terrain, open, walls.filter((f) => Math.max(f.t0, f.t1) > top - 1).map((f) => [f.x0, f.z0, f.x1, f.z1])) });
    for (const y of new Set(terrain.roofs.map((r) => r.y))) {
      const edges = [...walls, ...terrain.faces.filter((f) => f.kind === 'lintel' && Math.abs(f.b0 - y) < 0.01)];
      raw.push({ y, roof: true, field: distanceTo(terrain, (x, z) => terrain.kindAt(x, z) !== 'solid' && Math.abs(terrain.ceilingAt(x, z) - y) < 0.01, edges.map((f) => [f.x0, f.z0, f.x1, f.z1])) });
    }
    rawLevels.set(stage, raw);
  }
  const gates = sectorGates(map);
  const sky = map.skylights.map((s) => {
    const [x, z] = sectorGridToWorld(map, s.col, s.row);
    return { x, z, r: s.radius * map.tileSize * 0.52 + 0.7 };
  });
  return raw.filter((r) => which === 'all' || r.roof === (which === 'roofs')).map((r) => new Level(stage, r.y, r.roof, r.field, where, gates, r.roof ? [] : sky));
}

// ------------------------------------------------------------------ collecting shapes

interface Block {
  m: Model;
  ox: number;
  oz: number;
  skins: Map<Matter, Skin>;
}

export interface PictureOptions {
  /** Part of the picture: left, bottom, right, top, 0..1 */
  uv?: [number, number, number, number];
  glow?: number;
  mode?: GlowMode;
  tint?: THREE.ColorRepresentation;
}

/**
 * Shapes in world metres, heights counted from the ceiling (so mostly negative), kept in blocks of 15 m so that
 * whatever is behind the camera is not drawn. Call `done` at the end.
 */
export class Overlay {
  readonly spot: Spot;
  private readonly blocks = new Map<string, Block>();
  triangles = 0;

  constructor(
    private readonly stage: Stage,
    readonly y: number
  ) {
    this.spot = new Spot(stage, new THREE.Matrix4(), 0);
  }

  private block(x: number, z: number): Block {
    const [c, r] = [Math.floor(x / BLOCK), Math.floor(z / BLOCK)];
    const key = `${c},${r}`;
    let b = this.blocks.get(key);
    if (!b) this.blocks.set(key, (b = { m: new Model(), ox: (c + 0.5) * BLOCK, oz: (r + 0.5) * BLOCK, skins: new Map() }));
    return b;
  }

  /** The block model round a point, for parts of your own; `to` turns world metres into its own */
  into(x: number, z: number, build: (m: Model, to: (p: V3) => V3) => void): void {
    const b = this.block(x, z);
    build(b.m, (p) => [p[0] - b.ox, p[1], p[2] - b.oz]);
  }

  quad(mat: Matter, p: [V3, V3, V3, V3], n: V3 | [V3, V3, V3, V3], uv?: [V2, V2, V2, V2]): void {
    const b = this.block((p[0][0] + p[2][0]) / 2, (p[0][2] + p[2][2]) / 2);
    let s = b.skins.get(mat);
    if (!s) b.skins.set(mat, (s = new Skin()));
    s.quad(p.map((q): V3 => [q[0] - b.ox, q[1], q[2] - b.oz]) as [V3, V3, V3, V3], n, uv);
  }

  tri(mat: Matter, p: [V3, V3, V3], n: V3 | [V3, V3, V3]): void {
    const b = this.block(p[0][0], p[0][2]);
    let s = b.skins.get(mat);
    if (!s) b.skins.set(mat, (s = new Skin()));
    s.tri(p.map((q): V3 => [q[0] - b.ox, q[1], q[2] - b.oz]) as [V3, V3, V3], n);
  }

  /**
   * Straight bar between two points: its middle runs at the bottom, it is `h` high. Only what is seen from below:
   * underside, both sides, and small bevels when `bevel` is given. `ends` closes it.
   */
  bar(mat: Matter, a: V3, b: V3, w: number, h: number, bevel = 0, ends = false): void {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const dx = (b[0] - a[0]) / l;
    const dz = (b[2] - a[2]) / l;
    const out: V3 = [-dz, 0, dx];
    const at = (p: V3, o: number, y: number): V3 => [p[0] + out[0] * o, p[1] + y, p[2] + out[2] * o];
    const down: V3 = [0, -1, 0];
    const k = w / 2 - bevel;
    const uv = (v0: number, v1: number): [V2, V2, V2, V2] => [[0, v0], [l, v0], [l, v1], [0, v1]];
    this.quad(mat, [at(a, -k, 0), at(b, -k, 0), at(b, k, 0), at(a, k, 0)], down, uv(0, w));
    for (const s of [-1, 1]) {
      const n: V3 = [out[0] * s, 0, out[2] * s];
      if (bevel > 0) this.quad(mat, [at(a, s * k, 0), at(b, s * k, 0), at(b, (s * w) / 2, bevel), at(a, (s * w) / 2, bevel)], [down, down, n, n], uv(w, w + bevel));
      if (h > bevel) this.quad(mat, [at(a, (s * w) / 2, bevel), at(b, (s * w) / 2, bevel), at(b, (s * w) / 2, h), at(a, (s * w) / 2, h)], n, uv(w + bevel, w + h));
    }
    if (ends) for (const [p, s] of [[a, -1], [b, 1]] as Array<[V3, number]>) this.quad(mat, [at(p, -w / 2, 0), at(p, w / 2, 0), at(p, w / 2, h), at(p, -w / 2, h)], [dx * s, 0, dz * s]);
  }

  /** Square bar between any two points: both sides and the face that looks down. For trusses and braces. */
  strut(mat: Matter, a: V3, b: V3, w: number, deep = w): void {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const t: V3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
    const h = Math.hypot(t[0], t[2]);
    const s: V3 = h > 0.02 ? [-t[2] / h, 0, t[0] / h] : [1, 0, 0];
    // Down, but square to the bar
    const d: V3 = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
    if (d[1] > 0) d.forEach((v, i) => (d[i] = -v));
    const v = (p: V3, o: number, q: number): V3 => [p[0] + s[0] * o + d[0] * q, p[1] + s[1] * o + d[1] * q, p[2] + s[2] * o + d[2] * q];
    const [x, y] = [w / 2, deep / 2];
    this.quad(mat, [v(a, -x, y), v(b, -x, y), v(b, x, y), v(a, x, y)], d, [[0, 0], [l, 0], [l, w], [0, w]]);
    for (const q of [-1, 1]) this.quad(mat, [v(a, q * x, -y), v(b, q * x, -y), v(b, q * x, y), v(a, q * x, y)], [s[0] * q, s[1] * q, s[2] * q], [[0, 0], [l, 0], [l, deep], [0, deep]]);
  }

  /** Section [away from the wall, up] carried along a line */
  sweep(line: Line | Station[], section: V2[], mat: Matter, y = 0, opts: SectionOptions = {}): void {
    const all = Array.isArray(line) ? line : line.pts;
    const ring = !Array.isArray(line) && line.closed;
    let from = 0;
    while (from < all.length - 1) {
      let to = from + 1;
      while (to < all.length - 1 && all[to].s - all[from].s < BLOCK * 0.8) to++;
      const part = all.slice(from, to + 1);
      const mid = part[part.length >> 1];
      const first = from === 0 && !ring;
      const last = to === all.length - 1 && !ring;
      this.into(mid.x, mid.z, (m, w) => {
        const local = part.map((p) => {
          const q = w([p.x, y + p.y, p.z]);
          return { ...p, x: q[0], y: q[1], z: q[2] };
        });
        sweep(m, local, section, mat, { ...opts, ends: opts.ends !== false && (first || last) });
      });
      from = to;
    }
  }

  /** Four corners of a picture as seen from its front: bottom left, bottom right, top right, top left */
  picture(ref: PrintRef, p: [V3, V3, V3, V3], n: V3, o: PictureOptions = {}): void {
    const e = [0, 1, 2].map((i) => p[1][i] + p[2][i] - p[0][i] - p[3][i]);
    const f = [0, 1, 2].map((i) => p[3][i] + p[2][i] - p[0][i] - p[1][i]);
    // Handed in the wrong way round it would not be drawn at all: turn it over
    if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] < 0) p = [p[1], p[0], p[3], p[2]];
    const b = this.block((p[0][0] + p[2][0]) / 2, (p[0][2] + p[2][2]) / 2);
    b.m.print(ref, 1, 1, { glow: o.glow, glowMode: o.mode ?? 'steady', tint: o.tint });
    const g = (o.glow ?? 0) > 0 ? b.m.parts.solid : b.m.parts.decal;
    const [u0, v0, u1, v1] = o.uv ?? [0, 0, 1, 1];
    // `print` lays its corners out as bottom left, top left, bottom right, top right
    [[p[0], u0, v0], [p[3], u0, v1], [p[1], u1, v0], [p[2], u1, v1]].forEach(([q, u, v], i) => {
      const k = g.verts - 4 + i;
      g.pos.set([(q as V3)[0] - b.ox, (q as V3)[1], (q as V3)[2] - b.oz], k * 3);
      g.nor.set(n, k * 3);
      g.uv.set([u as number, v as number], k * 2);
    });
  }

  /** A model that hangs from the ceiling at `x`, `z`; `y` below it counts negative */
  hang(model: Model, x: number, z: number, yaw = 0, y = 0, opts: { scale?: number; stretch?: V3; tip?: number; roll?: number; tint?: THREE.ColorRepresentation } = {}): void {
    this.triangles += model.triangles;
    this.spot.put(model, x, z, yaw, { ...opts, abs: this.y + y, over: true, solid: false });
  }

  light(x: number, y: number, z: number, color: number, strength: number, reach: number, aim: V3 | undefined = [0, -1, 0]): void {
    this.stage.lights.push({ x, y: this.y + y, z, color, strength, reach, aim });
  }

  /**
   * Light on the ceiling itself. The baked light only reaches about 8.5 m over the highest deck, and whatever hangs
   * higher takes the light of its top layer, so a lamp that shines up has to stand just below that.
   */
  uplight(x: number, z: number, color: number, strength: number, reach = 13): void {
    const { terrain } = this.stage;
    const deck = Math.max(0, ...terrain.layers.filter((l) => l.kind === 'floor' || l.kind === 'slope').map((l) => Math.max(l.y0, l.y1)));
    const y = Math.min(this.y - 0.8, deck + 7.2);
    this.stage.lights.push({ x, y, z, color, strength, reach, aim: [0, 1, 0] });
  }

  done(): number {
    for (const b of this.blocks.values()) {
      for (const [mat, s] of b.skins) s.into(b.m, mat);
      this.triangles += b.m.triangles;
      this.spot.put(b.m, b.ox, b.oz, 0, { abs: this.y, over: true, solid: false });
    }
    this.blocks.clear();
    return this.triangles;
  }
}

/** Turn in degrees that points a model's X axis from one point to another */
export const heading = (x0: number, z0: number, x1: number, z1: number): number => (Math.atan2(-(z1 - z0), x1 - x0) * 180) / Math.PI;

/** Random number that only depends on where: the same for both ceilings that meet there */
export const hash = (a: number, b: number, c = 0): number => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
