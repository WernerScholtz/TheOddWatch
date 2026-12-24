import type { Matter } from '../stage/matter';
import type { V3 } from '../stage/model';
import { type Level, Overlay, pointAt } from './ceilingsPlan';

/**
 * Vaults over any floor plan. How high the vault stands only depends on the distance to the wall, so corridors get
 * a barrel, round halls a dome, and corners a groin, and all of them join without a seam. Ribs run from the walls to
 * the middle and purlins along the walls, which makes a web of bays to fill.
 */

export interface Shape {
  level: Level;
  /** Height (negative) of the vault at a distance from the wall, and how steep it is there */
  y: (d: number) => number;
  slope: (d: number) => number;
  rise: number;
}

/** Springs `rise` below the ceiling at the walls and reaches it `span` metres out */
export function vaultOf(level: Level, rise: number, span: number, top = -0.12): Shape {
  const t = (d: number): number => Math.max(0, Math.min(1, d / span));
  // Steep at the wall and level in the middle, a little flatter than a quarter circle
  return {
    level,
    rise,
    y: (d) => top - rise * Math.pow(1 - t(d), 1.9) + Math.min(0, d) * 1.4,
    slope: (d) => (d <= 0 ? 1.4 : ((rise * 1.9) / span) * Math.pow(1 - t(d), 0.9)),
  };
}

/** Point of the web on the vault, with the direction that looks down out of it */
export interface Knot {
  p: V3;
  n: V3;
}

export function knotAt(shape: Shape, x: number, z: number): Knot {
  const d = shape.level.at(x, z);
  const [ax, az] = shape.level.away(x, z);
  const s = shape.slope(d);
  const l = Math.hypot(s, 1);
  return { p: [x, shape.y(d), z], n: [(ax * s) / l, -1 / l, (az * s) / l] };
}

/** The vault itself as one smooth sheet, for whatever shows between the bays */
export function sheetOf(over: Overlay, shape: Shape, mat: Matter, lift = 0.05, clip: Level | null = null, step = 1.6): void {
  const { level } = shape;
  const { halfW, halfD } = level.stage.terrain;
  const known = new Map<number, Knot & { d: number }>();
  const nx = Math.ceil((halfW * 2) / step) + 1;
  const knot = (i: number, j: number): Knot & { d: number } => {
    let k = known.get(j * nx + i);
    if (!k) {
      let [x, z] = [i * step - halfW, j * step - halfD];
      const d = level.at(x, z);
      // Points just behind the wall are pulled out to it, so that the edge is as smooth as the wall
      if (d < 0 && d > -step * 1.5) {
        const [ax, az] = level.away(x, z);
        x -= ax * d;
        z -= az * d;
      }
      const a = knotAt(shape, x, z);
      a.p[1] += lift;
      known.set(j * nx + i, (k = { ...a, d }));
    }
    return k;
  };
  for (let j = 0; j * step < halfD * 2; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const q = [knot(i, j), knot(i + 1, j), knot(i + 1, j + 1), knot(i, j + 1)];
      if (q.every((k) => k.d <= 0) || !q.some((k) => level.where(k.p[0], k.p[2])) || (clip && q.some((k) => inSkylight(clip, k.p[0], k.p[2], 0)))) continue;
      // Turn the fold so that it runs along the ridge of the vault
      const turn = Math.abs(q[0].p[1] - q[2].p[1]) > Math.abs(q[1].p[1] - q[3].p[1]) ? 1 : 0;
      const r = turn ? [q[1], q[2], q[3], q[0]] : q;
      over.quad(mat, r.map((k) => k.p) as [V3, V3, V3, V3], r.map((k) => k.n) as [V3, V3, V3, V3]);
    }
  }
}

export interface Bay {
  /** Lower left, lower right, upper right, upper left as seen from the hall */
  q: [Knot, Knot, Knot, Knot];
  /** Its place along the wall and up the vault */
  i: number;
  k: number;
  line: number;
  x: number;
  z: number;
  /** Size in metres */
  w: number;
  h: number;
  hive: number;
}

export interface Web {
  bays: Bay[];
  /** Every rib as knots from the wall to where it ends; rank 3 for every eighth, 0 for the least */
  ribs: Array<{ knots: Knot[]; rank: number; line: number; i: number }>;
  /** Pieces along the ridges, where the ribs of both sides meet */
  spine: Array<[Knot, Knot]>;
  /** Heights of the purlins as distances from the wall */
  d: number[];
}

type P2 = [number, number];
interface Node {
  at: P2;
  rank: number;
  i: number;
  knots: Knot[];
}

const RUN = 0.4;

/** Follows the steepest way in from the wall, from one purlin to the next; `done` is false where a ridge comes first */
function climb(level: Level, from: P2, to: number): { p: P2; done: boolean } {
  let [x, z] = from;
  let d = level.at(x, z);
  let [gx, gz] = level.away(x, z);
  for (let n = 0; n < 60; n++) {
    if (to - d < 0.02) return { p: [x, z], done: true };
    const [ax, az] = level.away(x, z);
    if (ax * gx + az * gz < 0.3) return { p: [x, z], done: false };
    const l = Math.hypot(ax + gx, az + gz);
    [gx, gz] = [(ax + gx) / l, (az + gz) / l];
    const step = Math.min(RUN, Math.max(0.05, to - d));
    const q: P2 = [x + gx * step, z + gz * step];
    const e = level.at(...q);
    if (e < d + step * 0.22) return { p: [x, z], done: false };
    [x, z] = q;
    d = e;
  }
  return { p: [x, z], done: d >= to - 0.1 };
}

/**
 * Ribs about `gap` apart at the walls, purlins about `step` apart measured along the vault. Works its way in from the
 * walls purlin by purlin: where ribs crowd together one of them ends, where they spread a new one starts between.
 */
export function webOf(shape: Shape, gap: number, step: number, d0 = 0.35): Web {
  const { level } = shape;
  const d: number[] = [d0];
  while (d[d.length - 1] < level.widest) d.push(d[d.length - 1] + step / Math.hypot(1, shape.slope(d[d.length - 1])));
  const out: Web = { bays: [], ribs: [], spine: [], d };
  const far = (a: P2, b: P2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
  level.lines(d0).forEach((line, li) => {
    const n = line.closed ? Math.max(8, Math.round(line.length / gap / 8) * 8) : Math.max(1, Math.round(line.length / gap));
    const node = (at: P2, rank: number, i: number): Node => {
      const v: Node = { at, rank, i, knots: [knotAt(shape, ...at)] };
      out.ribs.push({ knots: v.knots, rank, line: li, i });
      return v;
    };
    let front = Array.from({ length: n + (line.closed ? 0 : 1) }, (_, i) => {
      const p = pointAt(line, (line.length * i) / n);
      return node([p.x, p.z], i % 8 === 0 ? 3 : i % 4 === 0 ? 2 : i % 2 === 0 ? 1 : 0, i);
    });
    let extra = 1000;
    for (let k = 0; k < d.length - 1 && front.length > 1; k++) {
      const ends = front.map((v) => climb(level, v.at, d[k + 1]));
      const tops = ends.map((e) => knotAt(shape, ...e.p));
      front.forEach((v, i) => far(v.at, ends[i].p) > 0.12 && v.knots.push(tops[i]));
      front.forEach((a, i) => {
        const j = i + 1 < front.length ? i + 1 : line.closed && front.length > 2 ? 0 : -1;
        if (j < 0) return;
        const b = front[j];
        const w = far(a.at, b.at);
        if (w > gap * 2.6) return;
        const [ea, eb] = [ends[i], ends[j]];
        const w1 = far(ea.p, eb.p);
        const rise = Math.max(far(a.at, ea.p), far(b.at, eb.p));
        if (!ea.done && !eb.done && w1 < gap * 2.4) out.spine.push([tops[i], tops[j]]);
        if (rise < 0.2 || w1 > gap * 3.4) return;
        let q: Bay['q'] = [knotAt(shape, ...a.at), knotAt(shape, ...b.at), tops[j], tops[i]];
        // Left and right as seen by somebody who looks up at it from the hall
        const [e, f] = [q[1].p[0] - q[0].p[0], q[1].p[2] - q[0].p[2]];
        if (f * q[0].n[0] - e * q[0].n[2] > 0) q = [q[1], q[0], q[3], q[2]];
        const [x, z] = [(q[0].p[0] + q[1].p[0] + q[2].p[0] + q[3].p[0]) / 4, (q[0].p[2] + q[1].p[2] + q[2].p[2] + q[3].p[2]) / 4];
        const h = Math.hypot(q[3].p[0] - q[0].p[0], q[3].p[1] - q[0].p[1], q[3].p[2] - q[0].p[2]);
        out.bays.push({ q, i: a.i, k, line: li, x, z, w: (w + w1) / 2, h, hive: level.hive(x, z) });
      });
      const next: Node[] = [];
      front.forEach((v, i) => {
        if (!ends[i].done) return;
        v.at = ends[i].p;
        const prev = next[next.length - 1];
        if (!prev) return void next.push(v);
        const w = far(prev.at, v.at);
        if (w < gap * 0.52) {
          if (v.rank > prev.rank) next[next.length - 1] = v;
          return;
        }
        if (w > gap * 1.65 && w < gap * 3.4) {
          const mid = climb(level, [(prev.at[0] + v.at[0]) / 2, (prev.at[1] + v.at[1]) / 2], d[k + 1]);
          if (level.at(...mid.p) < d[k + 1] + 0.6) next.push(node(mid.p, 0, extra++));
        }
        next.push(v);
      });
      if (line.closed && next.length > 2 && far(next[0].at, next[next.length - 1].at) < gap * 0.52) next.pop();
      front = next;
    }
  });
  return out;
}

/** Beam along knots of the vault: `w` wide, standing `deep` out of it into the hall */
export function rib(over: Overlay, mat: Matter, knots: Knot[], w: number, deep: number, lift = 0): void {
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, b] = [knots[i], knots[i + 1]];
    const l = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]) || 1;
    const s: V3 = [-(b.p[2] - a.p[2]) / l, 0, (b.p[0] - a.p[0]) / l];
    const v = (k: Knot, o: number, h: number): V3 => [k.p[0] + s[0] * o + k.n[0] * h, k.p[1] + k.n[1] * h, k.p[2] + s[2] * o + k.n[2] * h];
    const h = w / 2;
    over.quad(mat, [v(a, -h, deep), v(b, -h, deep), v(b, h, deep), v(a, h, deep)], [a.n, b.n, b.n, a.n], [[0, 0], [l, 0], [l, w], [0, w]]);
    for (const q of [-1, 1]) over.quad(mat, [v(a, q * h, lift), v(b, q * h, lift), v(b, q * h, deep), v(a, q * h, deep)], [s[0] * q, 0, s[2] * q], [[0, 0], [l, 0], [l, deep], [0, deep]]);
  }
}

/** Corners of a bay moved inwards by `inset` metres and `out` metres into the hall */
export function insetBay(b: Bay, inset: number, out: number): [V3, V3, V3, V3] {
  const u = Math.min(0.45, inset / Math.max(0.1, b.w));
  const v = Math.min(0.45, inset / Math.max(0.1, b.h));
  const p = (s: number, t: number): V3 => {
    const c = [0, 1, 2].map((i) => (b.q[0].p[i] * (1 - s) + b.q[1].p[i] * s) * (1 - t) + (b.q[3].p[i] * (1 - s) + b.q[2].p[i] * s) * t) as V3;
    const n = b.q[t < 0.5 ? 0 : 3].n;
    return [c[0] + n[0] * out, c[1] + n[1] * out, c[2] + n[2] * out];
  };
  return [p(u, v), p(1 - u, v), p(1 - u, 1 - v), p(u, 1 - v)];
}

export const facing = (b: Bay): V3 => {
  const s = [0, 1, 2].map((i) => b.q[0].n[i] + b.q[1].n[i] + b.q[2].n[i] + b.q[3].n[i]) as V3;
  const l = Math.hypot(...s) || 1;
  return [s[0] / l, s[1] / l, s[2] / l];
};

/** Collar round a skylight, from the vault up to the ship's own ceiling */
export function collars(over: Overlay, shape: Shape, level: Level, inside: Matter, ring: Matter): void {
  for (const s of level.skylights) {
    const n = 40;
    const p = (i: number, r: number): [number, number] => [s.x + Math.cos((i / n) * 6.2832) * r, s.z + Math.sin((i / n) * 6.2832) * r];
    const y = (i: number): number => shape.y(shape.level.at(...p(i, s.r)));
    for (let i = 0; i < n; i++) {
      const [a, b] = [p(i, s.r), p(i + 1, s.r)];
      const [ya, yb] = [y(i), y(i + 1)];
      const inward: V3 = [s.x - a[0], 0, s.z - a[1]];
      const l = Math.hypot(...inward);
      over.quad(inside, [[a[0], ya - 0.3, a[1]], [b[0], yb - 0.3, b[1]], [b[0], 0.1, b[1]], [a[0], 0.1, a[1]]], [inward[0] / l, 0, inward[2] / l]);
      // The sheet of the vault stops short of the hole; this fills what is left
      const [c, d] = [p(i, s.r + 2.6), p(i + 1, s.r + 2.6)];
      const under = (q: [number, number]): V3 => [q[0], shape.y(shape.level.at(...q)) + 0.03, q[1]];
      over.quad(inside, [under(a), under(b), under(d), under(c)], [0, -1, 0]);
      over.bar(ring, [a[0], ya - 0.42, a[1]], [b[0], yb - 0.42, b[1]], 0.5, 0.5, 0.05);
    }
  }
}

/** Is this bay in the hole of a skylight? */
export const inSkylight = (level: Level, x: number, z: number, edge = 0.4): boolean => level.skylights.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + edge);
