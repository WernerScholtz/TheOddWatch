import { sectorGridToWorld, type SectorDef } from '../game/sectors';
import { MAX_STEP_UP, type SectorTerrain } from './terrain';

/** Metres to each side of a route where most boots come down */
const HALF_TRACK = 1.1;

/**
 * Where two hundred years of boots went, 0..1 per texel of the deck texture (`w` by `h`, `step` metres each).
 * Finds the ways people really take, from every doorway to the core and to the machines, keeps them off the walls,
 * and rubs them into the deck. Returns row by row, north to south.
 */
export function bakeDeckTraffic(terrain: SectorTerrain, sector: SectorDef, w: number, h: number, step: number): Float32Array {
  const n = w * h;
  const cost = new Float32Array(n);
  const high = new Float32Array(n);
  const wx = (c: number): number => (c + 0.5) * step - terrain.halfW;
  const wz = (r: number): number => (r + 0.5) * step - terrain.halfD;
  const cellOf = (x: number, z: number): number => {
    const c = Math.min(w - 1, Math.max(0, Math.floor((x + terrain.halfW) / step)));
    const r = Math.min(h - 1, Math.max(0, Math.floor((z + terrain.halfD) / step)));
    return r * w + c;
  };
  for (let r = 0, i = 0; r < h; r++) {
    for (let c = 0; c < w; c++, i++) {
      const x = wx(c);
      const z = wz(r);
      if (!terrain.isWalkable(x, z)) continue;
      high[i] = terrain.heightAt(x, z);
      cost[i] = 1 + 5 * Math.exp(-Math.max(0, terrain.edgeDistance(x, z)) / 0.9);
    }
  }

  // Cheapest way to the core from everywhere, and the neighbour it goes through
  const far = new Float64Array(n).fill(Infinity);
  const next = new Int32Array(n).fill(-1);
  const heap: Array<[number, number]> = [];
  const push = (d: number, i: number): void => {
    let k = heap.push([d, i]) - 1;
    while (k > 0) {
      const up = (k - 1) >> 1;
      if (heap[up][0] <= heap[k][0]) break;
      [heap[up], heap[k]] = [heap[k], heap[up]];
      k = up;
    }
  };
  const pop = (): [number, number] => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let k = 0; ; ) {
        const l = k * 2 + 1;
        if (l >= heap.length) break;
        const m = l + 1 < heap.length && heap[l + 1][0] < heap[l][0] ? l + 1 : l;
        if (heap[k][0] <= heap[m][0]) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  for (const [c, r] of sector.coreTiles) {
    const i = cellOf(...sectorGridToWorld(sector, c, r));
    far[i] = 0;
    push(0, i);
  }
  while (heap.length) {
    const [d, i] = pop();
    if (d > far[i]) continue;
    const c = i % w;
    const r = (i - c) / w;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c1 = c + dc;
        const r1 = r + dr;
        if ((!dc && !dr) || c1 < 0 || r1 < 0 || c1 >= w || r1 >= h) continue;
        const j = r1 * w + c1;
        if (!cost[j] || Math.abs(high[j] - high[i]) > MAX_STEP_UP + step * 0.5) continue;
        if (dc && dr && (!cost[r * w + c1] || !cost[r1 * w + c])) continue;
        const e = d + ((cost[i] + cost[j]) / 2) * (dc && dr ? 1.4142 : 1);
        if (e + 1e-6 < far[j]) {
          far[j] = e;
          next[j] = i;
          push(e, j);
        }
      }
    }
  }

  const sum = new Float32Array(n);
  /** Presses a track into the deck; `weight` 1 for a main route */
  const tread = (points: Array<[number, number]>, weight: number, half: number): void => {
    const track = new Float32Array(n);
    const reach = half * 2.2;
    for (let k = 1; k < points.length; k++) {
      const [ax, az] = points[k - 1];
      const [bx, bz] = points[k];
      const long = Math.hypot(bx - ax, bz - az) || 1e-6;
      const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach + terrain.halfW) / step));
      const c1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + reach + terrain.halfW) / step));
      const r0 = Math.max(0, Math.floor((Math.min(az, bz) - reach + terrain.halfD) / step));
      const r1 = Math.min(h - 1, Math.ceil((Math.max(az, bz) + reach + terrain.halfD) / step));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const x = wx(c);
          const z = wz(r);
          const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (long * long)));
          const d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) / half;
          track[r * w + c] = Math.max(track[r * w + c], Math.exp(-d * d * 0.7) * weight);
        }
      }
    }
    for (let i = 0; i < n; i++) sum[i] += track[i];
  };
  const walk = (x: number, z: number, weight: number): void => {
    const path: Array<[number, number]> = [];
    let i = cellOf(x, z);
    if (next[i] < 0) return;
    for (let guard = 0; i >= 0 && guard < n; guard++) {
      path.push([wx(i % w), wz(Math.floor(i / w))]);
      i = next[i];
    }
    // People cut corners; a grid does not
    const SOFT = 5;
    const smooth = path.map((_, k): [number, number] => {
      let sx = 0;
      let sz = 0;
      let count = 0;
      const room = Math.min(SOFT, k, path.length - 1 - k);
      for (let m = k - room; m <= k + room; m++) {
        sx += path[m][0];
        sz += path[m][1];
        count++;
      }
      return [sx / count, sz / count];
    });
    tread(smooth.filter((_, k) => k % 2 === 0 || k === smooth.length - 1), weight, HALF_TRACK);
  };

  // One route per doorway: neighbouring spawn tiles share it
  const doors: Array<[number, number, number]> = [];
  for (const [c, r] of sector.spawnTiles) {
    const near = doors.find((d) => Math.hypot(d[0] / d[2] - c, d[1] / d[2] - r) < 4);
    if (near) {
      near[0] += c;
      near[1] += r;
      near[2]++;
    } else doors.push([c, r, 1]);
  }
  for (const [c, r, k] of doors) walk(...sectorGridToWorld(sector, c / k, r / k), 0.9);
  for (const lane of sector.lanes ?? []) {
    tread(lane.points.map(([c, r]) => sectorGridToWorld(sector, c, r)), 0.6, Math.min(2, Math.max(HALF_TRACK, lane.width * sector.tileSize * 0.3)));
  }
  walk(...sectorGridToWorld(sector, sector.playerSpawnTile[0], sector.playerSpawnTile[1]), 0.5);
  for (const p of sector.props) walk(...sectorGridToWorld(sector, p.col, p.row), 0.35);
  // Round the core everybody walks
  for (const [c, r] of sector.coreTiles) {
    const at = sectorGridToWorld(sector, c, r);
    tread([at, [at[0] + 0.01, at[1]]], 0.5 / Math.max(1, sector.coreTiles.length / 4), 4.5);
  }
  for (let i = 0; i < n; i++) sum[i] = cost[i] ? 1 - Math.exp(-sum[i] * 1.25) : 0;
  return sum;
}
