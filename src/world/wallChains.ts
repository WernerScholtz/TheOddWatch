import type { WindowWallSpan } from '../game/sectors';
import type { TerrainFace } from './terrain';

export interface ChainPoint {
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** Length along the chain */
  s: number;
}

export interface ChainSegment {
  face: TerrainFace;
  a: ChainPoint;
  b: ChainPoint;
  window: WindowWallSpan | null;
}

/** A wall, from one end to the other */
export interface Chain {
  segments: ChainSegment[];
  length: number;
  closed: boolean;
}

/** A hole in a wall: a drone doorway, or a room to look into */
export interface Opening {
  x: number;
  z: number;
  nx: number;
  nz: number;
  halfW: number;
  y0: number;
  y1: number;
  /** Height range that fixtures on the wall must leave free, frame included */
  clear: [number, number];
}

/** Corners sharper than this stay sharp */
export const SMOOTH_DOT = Math.cos((38 * Math.PI) / 180);

/** Position of a world point along an opening's wall */
const along = (o: Opening, x: number, z: number): number => (x - o.x) * o.nz - (z - o.z) * o.nx;
const outOf = (o: Opening, x: number, z: number): number => (x - o.x) * o.nx + (z - o.z) * o.nz;

/** Whether an opening touches a stretch of wall `halfW` to either side of a point that faces `nx`, `nz` */
export const openingAt = (o: Opening, x: number, z: number, nx: number, nz: number, halfW: number): boolean =>
  nx * o.nx + nz * o.nz > 0.5 && Math.abs(along(o, x, z)) < o.halfW + halfW && Math.abs(outOf(o, x, z)) < 3;

/** Joins loose wall faces into long runs with smooth normals and a running length */
export function buildChains(faces: TerrainFace[], windowFor: (f: TerrainFace) => WindowWallSpan | null): Chain[] {
  // Ends meet within a few centimetres: slivers thinner than that leave no face of their own
  const GRID = 0.08;
  const slot = (v: number) => Math.round(v / GRID);
  const key = (i: number, j: number) => i * 100003 + j;
  const byStart = new Map<number, number[]>();
  const byEnd = new Map<number, number[]>();
  const used = new Uint8Array(faces.length);
  faces.forEach((f, i) => {
    for (const [map, k] of [[byStart, key(slot(f.x0), slot(f.z0))], [byEnd, key(slot(f.x1), slot(f.z1))]] as const) {
      const list = map.get(k);
      if (list) list.push(i);
      else map.set(k, [i]);
    }
  });
  const follow = (from: Map<number, number[]>, x: number, z: number, f: TerrainFace): number => {
    let best = -1;
    let bestScore = -Infinity;
    for (let i = slot(x) - 1; i <= slot(x) + 1; i++) {
      for (let j = slot(z) - 1; j <= slot(z) + 1; j++) {
        for (const n of from.get(key(i, j)) ?? []) {
          if (used[n]) continue;
          const g = faces[n];
          const gap = from === byStart ? Math.hypot(g.x0 - x, g.z0 - z) : Math.hypot(g.x1 - x, g.z1 - z);
          const dot = g.nx * f.nx + g.nz * f.nz;
          if (gap > GRID || dot < -0.3) continue;
          const score = dot - gap * 25;
          if (score > bestScore) {
            bestScore = score;
            best = n;
          }
        }
      }
    }
    return best;
  };

  const chains: Chain[] = [];
  for (let seed = 0; seed < faces.length; seed++) {
    if (used[seed]) continue;
    used[seed] = 1;
    const run = [seed];
    for (let f = faces[seed]; ; ) {
      const n = follow(byStart, f.x1, f.z1, f);
      if (n < 0) break;
      used[n] = 1;
      run.push(n);
      f = faces[n];
    }
    for (let f = faces[seed]; ; ) {
      const p = follow(byEnd, f.x0, f.z0, f);
      if (p < 0) break;
      used[p] = 1;
      run.unshift(p);
      f = faces[p];
    }

    const [from, to] = [faces[run[0]], faces[run[run.length - 1]]];
    const closed = run.length > 3 && Math.hypot(from.x0 - to.x1, from.z0 - to.z1) < GRID;
    if (closed) {
      // A loop begins at its sharpest corner, so that no smooth stretch of wall is cut in two
      const dots = run.map((fi, i) => {
        const p = faces[run[(i + run.length - 1) % run.length]];
        return faces[fi].nx * p.nx + faces[fi].nz * p.nz;
      });
      const start = dots.indexOf(Math.min(...dots));
      run.push(...run.splice(0, start));
    }
    const first = faces[run[0]];
    const last = faces[run[run.length - 1]];
    const joint = (a: TerrainFace | null, b: TerrainFace | null, own: TerrainFace): [number, number] => {
      if (!a || !b || a.nx * b.nx + a.nz * b.nz < SMOOTH_DOT) return [own.nx, own.nz];
      const x = a.nx + b.nx;
      const z = a.nz + b.nz;
      const l = Math.hypot(x, z) || 1;
      return [x / l, z / l];
    };
    const segments: ChainSegment[] = [];
    let s = 0;
    run.forEach((fi, i) => {
      const f = faces[fi];
      const prev = i > 0 ? faces[run[i - 1]] : closed ? last : null;
      const next = i < run.length - 1 ? faces[run[i + 1]] : closed ? first : null;
      const [ax, az] = joint(prev, f, f);
      const [bx, bz] = joint(f, next, f);
      const len = Math.hypot(f.x1 - f.x0, f.z1 - f.z0);
      segments.push({
        face: f,
        a: { x: f.x0, z: f.z0, nx: ax, nz: az, s },
        b: { x: f.x1, z: f.z1, nx: bx, nz: bz, s: s + len },
        window: windowFor(f),
      });
      s += len;
    });
    chains.push({ segments, length: s, closed });
  }
  return chains;
}

/** Cuts a wall segment where openings begin and end; `holes` are the ones each piece lies in */
export function splitAtOpenings(seg: ChainSegment, openings: Opening[]): Array<{ seg: ChainSegment; holes: Opening[] }> {
  const f = seg.face;
  const len = seg.b.s - seg.a.s;
  const near = openings.filter((o) => openingAt(o, (f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, f.nx, f.nz, len / 2 + 0.2));
  if (near.length === 0) return [{ seg, holes: [] }];
  const ends = near.map((o) => [along(o, seg.a.x, seg.a.z), along(o, seg.b.x, seg.b.z)]);
  const cuts = near.flatMap((o, i) => [-o.halfW, o.halfW].map((u) => (u - ends[i][0]) / (ends[i][1] - ends[i][0] || 1e-6)));
  const stops = [0, ...cuts.filter((t) => t > 1e-4 && t < 1 - 1e-4).sort((p, q) => p - q), 1];
  const mix = (p: number, q: number, t: number) => p + (q - p) * t;
  const point = (t: number): ChainPoint => {
    const nx = mix(seg.a.nx, seg.b.nx, t);
    const nz = mix(seg.a.nz, seg.b.nz, t);
    const l = Math.hypot(nx, nz) || 1;
    return { x: mix(seg.a.x, seg.b.x, t), z: mix(seg.a.z, seg.b.z, t), nx: nx / l, nz: nz / l, s: mix(seg.a.s, seg.b.s, t) };
  };
  return stops.slice(1).map((t1, i) => {
    const t0 = stops[i];
    const a = point(t0);
    const b = point(t1);
    const face: TerrainFace = {
      ...f,
      x0: a.x, z0: a.z, x1: b.x, z1: b.z,
      b0: mix(f.b0, f.b1, t0), b1: mix(f.b0, f.b1, t1),
      t0: mix(f.t0, f.t1, t0), t1: mix(f.t0, f.t1, t1),
    };
    const m = (t0 + t1) / 2;
    return { seg: { ...seg, face, a, b }, holes: near.filter((o, k) => Math.abs(mix(ends[k][0], ends[k][1], m)) < o.halfW) };
  });
}

/** What is left of a height range once openings are taken out of it */
export function spansBetween(y0: number, y1: number, taken: Array<[number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let lo = y0;
  for (const [a, b] of [...taken].sort((p, q) => p[0] - q[0])) {
    if (a > lo) out.push([lo, Math.min(a, y1)]);
    lo = Math.max(lo, b);
    if (lo >= y1) break;
  }
  if (lo < y1) out.push([lo, y1]);
  return out.filter(([a, b]) => b - a > 0.02);
}
