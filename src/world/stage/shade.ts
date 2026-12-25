import * as THREE from 'three';
import type { Steps } from '../steps';
import type { SectorTerrain } from '../terrain';
import type { MeshData } from './model';
import type { FittedRoom } from './wallRuns';

/** Anything higher than this over the deck throws no contact shadow */
const REACH_UP = 3.4;
/** Things that hang higher than this leave the deck below them open */
const HANGS = 1;

const DIRS = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
const RINGS: Array<[number, number]> = [
  [0.3, 1],
  [0.75, 0.75],
  [1.5, 0.4],
];

const DIR_X = DIRS.map((d) => d[0]);
const DIR_Z = DIRS.map((d) => d[1]);
const RADIUS = RINGS.map((r) => r[0]);
const WEIGHT = RINGS.map((r) => r[1]);
/** Where every direction looks, ring by ring (metres) */
const PROBES = DIRS.map(([dx, dz]) => RADIUS.map((r) => [dx * r, dz * r]));

/** Corners of props that are shaded between two breaths */
const AT_ONCE = 50000;

/**
 * Corners are dark. Draws every prop into a height map of the deck, looks along eight directions from every vertex
 * and every patch of floor how much of the hall is hidden, and writes that into the vertices (`tint.a`) and into a
 * texture for the deck. Costs a fraction of a second when a map is built and nothing afterwards; works in steps, so
 * that a map can be built behind the deck plan.
 */
export function* bakeShade(terrain: SectorTerrain, rooms: FittedRoom[], meshes: MeshData[]): Steps<THREE.DataTexture> {
  const w0 = terrain.halfW * 2;
  const d0 = terrain.halfD * 2;
  const cell = Math.max(w0, d0) > 170 ? 0.3 : 0.25;
  const w = Math.ceil(w0 / cell);
  const h = Math.ceil(d0 / cell);
  const cw = w0 / w;
  const ch = d0 / h;
  /** What things stand on; walls are endlessly high */
  const ground = new Float32Array(w * h).fill(Infinity);
  for (let r = 0; r < h; r++) {
    if (r % 64 === 63) yield;
    for (let c = 0; c < w; c++) {
      const x = (c + 0.5) * cw - terrain.halfW;
      const z = (r + 0.5) * ch - terrain.halfD;
      if (terrain.kindAt(x, z) !== 'solid') ground[r * w + c] = terrain.heightAt(x, z);
    }
  }
  for (const o of rooms) {
    const reach = Math.hypot(o.roomW / 2, o.depth) + 0.5;
    eachCell(o.x + o.nx * o.back, o.z + o.nz * o.back, reach, (i, x, z) => {
      const dx = x - o.x;
      const dz = z - o.z;
      const out = dx * o.nx + dz * o.nz - o.back;
      const side = dx * o.nz - dz * o.nx;
      const halfW = out > -0.1 ? o.openW / 2 : o.roomW / 2;
      if (out < 0.6 && out > -o.depth && Math.abs(side) < halfW && ground[i] === Infinity) ground[i] = o.floorY;
    });
  }

  const top = new Float32Array(w * h).fill(-Infinity);
  const low = new Float32Array(w * h).fill(Infinity);
  const mark = (x: number, y: number, z: number): void => {
    const c = Math.floor((x + terrain.halfW) / cw);
    const r = Math.floor((z + terrain.halfD) / ch);
    if (c < 0 || r < 0 || c >= w || r >= h) return;
    const i = r * w + c;
    const g = ground[i];
    if (y < g + 0.05 || y > g + REACH_UP) return;
    if (y > top[i]) top[i] = y;
    if (y < low[i]) low[i] = y;
  };
  yield;
  let work = 0;
  for (const d of meshes) {
    const p = d.pos;
    if ((work += d.count) > AT_ONCE * 6) {
      work = 0;
      yield;
    }
    for (let t = 0; t < d.count; t += 3) {
      const a = d.idx[t] * 3;
      const b = d.idx[t + 1] * 3;
      const e = d.idx[t + 2] * 3;
      const span = Math.max(Math.abs(p[a] - p[b]), Math.abs(p[b] - p[e]), Math.abs(p[a] - p[e]), Math.abs(p[a + 2] - p[b + 2]), Math.abs(p[b + 2] - p[e + 2]), Math.abs(p[a + 2] - p[e + 2]));
      if (span < cell) {
        mark((p[a] + p[b] + p[e]) / 3, Math.max(p[a + 1], p[b + 1], p[e + 1]), (p[a + 2] + p[b + 2] + p[e + 2]) / 3);
        continue;
      }
      const n = Math.min(40, Math.ceil(span / (cell * 0.8)));
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= n - i; j++) {
          const u = i / n;
          const v = j / n;
          const k = 1 - u - v;
          mark(p[a] * k + p[b] * u + p[e] * v, p[a + 1] * k + p[b + 1] * u + p[e + 1] * v, p[a + 2] * k + p[b + 2] * u + p[e + 2] * v);
        }
      }
    }
  }
  for (let i = 0; i < top.length; i++) if (low[i] - ground[i] > HANGS) top[i] = -Infinity;

  /** What stands in the way of the light: walls and props */
  const wall = new Float32Array(w * h);
  for (let i = 0; i < wall.length; i++) wall[i] = Math.max(ground[i], top[i]);
  /** How much of the hall is hidden in each direction from a point: 0 none, 1 all */
  const hides = new Float64Array(DIRS.length);
  const reachC = PROBES.map((p) => p.map(([dx]) => dx / cw));
  const reachR = PROBES.map((p) => p.map(([, dz]) => dz / ch));
  const look = (x: number, y: number, z: number, over: Float32Array): void => {
    const fc = (x + terrain.halfW) / cw;
    const fr = (z + terrain.halfD) / ch;
    for (let k = 0; k < DIRS.length; k++) {
      const oc = reachC[k];
      const or = reachR[k];
      let s = 0;
      for (let q = 0; q < RINGS.length; q++) {
        const weight = WEIGHT[q];
        // The rings further out count for less: nothing there can hide more
        if (s >= weight) break;
        const c = Math.floor(fc + oc[q]);
        const r = Math.floor(fr + or[q]);
        if (c < 0 || r < 0 || c >= w || r >= h) continue;
        const rise = over[r * w + c] - y;
        if (rise <= 0.02) continue;
        const t = rise / RADIUS[q];
        const v = t > 50 ? weight : (weight * t) / Math.sqrt(1 + t * t);
        if (v > s) s = v;
      }
      hides[k] = s;
    }
  };
  yield;

  // Deck: only what the props hide, the walls are in the deck's own shadow map already
  const block = Math.ceil(1.6 / cell);
  const bw = Math.ceil(w / block);
  const bh = Math.ceil(h / block);
  const busy = new Uint8Array(bw * bh);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (top[r * w + c] === -Infinity) continue;
      const bc = Math.floor(c / block);
      const br = Math.floor(r / block);
      for (let q = Math.max(0, br - 1); q <= Math.min(bh - 1, br + 1); q++) busy.fill(1, q * bw + Math.max(0, bc - 1), q * bw + Math.min(bw, bc + 2));
    }
  }
  const deck = new Uint8Array(w * h).fill(255);
  for (let r = 0; r < h; r++) {
    if (r % 64 === 63) yield;
    for (let c = 0; c < w; c++) {
      const i = r * w + c;
      if (ground[i] === Infinity || !busy[Math.floor(r / block) * bw + Math.floor(c / block)]) continue;
      const x = (c + 0.5) * cw - terrain.halfW;
      const z = (r + 0.5) * ch - terrain.halfD;
      let v = 0;
      look(x, ground[i], z, top);
      for (let k = 0; k < DIRS.length; k++) v += hides[k];
      let open = Math.pow(1 - (v / 8) * 0.95, 1.5);
      if (top[i] > -Infinity) open = Math.min(open, low[i] - ground[i] < 0.35 ? 0.24 : 0.42);
      deck[i] = Math.round(Math.max(0.16, open) * 255);
    }
  }

  // The highest thing within reach: whatever is above that is in the open, and there is a lot of it
  const highest = widest(wall, w, h, Math.ceil(RADIUS[RADIUS.length - 1] / Math.min(cw, ch)) + 1);
  yield;
  work = 0;
  for (const d of meshes) {
    for (let i = 0; i < d.verts; i++) {
      if (++work > AT_ONCE) {
        work = 0;
        yield;
      }
      const nx = d.nor[i * 3];
      const ny = d.nor[i * 3 + 1];
      const nz = d.nor[i * 3 + 2];
      const x = d.pos[i * 3] + nx * 0.13;
      const y = d.pos[i * 3 + 1] + ny * 0.03 + 0.02;
      const z = d.pos[i * 3 + 2] + nz * 0.13;
      const c = Math.floor((x + terrain.halfW) / cw);
      const r = Math.floor((z + terrain.halfD) / ch);
      if (c < 0 || r < 0 || c >= w || r >= h) continue;
      const g = ground[r * w + c];
      const flat = 1 - Math.abs(ny);
      let ao = 1;
      if (highest[r * w + c] - y > 0.02) {
        const least = 0.12 + Math.max(0, ny);
        let sum = 0;
        let all = 0;
        look(x, y, z, wall);
        for (let k = 0; k < DIRS.length; k++) {
          const share = least + Math.max(0, DIR_X[k] * nx + DIR_Z[k] * nz) * 2.2 * flat;
          sum += share * hides[k];
          all += share;
        }
        ao -= 0.8 * (sum / all);
      }
      if (g !== Infinity) {
        const over = Math.max(0, y - g);
        // The deck itself hides the lower half of what a side sees, and nearly all of an underside
        ao *= 1 - flat * 0.3 * Math.max(0, 1 - over / 0.5);
        if (ny < 0) ao *= 1 + ny * (0.62 - 0.32 * Math.min(1, over / 1.6));
      }
      d.tint[i * 4 + 3] = Math.round(Math.max(0.14, Math.min(1, ao)) * 255);
    }
  }

  const tex = new THREE.DataTexture(blur(deck, w, h), w, h, THREE.RedFormat);
  tex.unpackAlignment = 1;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;

  function eachCell(x: number, z: number, reach: number, cb: (i: number, x: number, z: number) => void): void {
    const c0 = Math.max(0, Math.floor((x - reach + terrain.halfW) / cw));
    const c1 = Math.min(w - 1, Math.ceil((x + reach + terrain.halfW) / cw));
    const r0 = Math.max(0, Math.floor((z - reach + terrain.halfD) / ch));
    const r1 = Math.min(h - 1, Math.ceil((z + reach + terrain.halfD) / ch));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) cb(r * w + c, (c + 0.5) * cw - terrain.halfW, (r + 0.5) * ch - terrain.halfD);
  }
}

/** The highest value within `n` cells of every cell, along both axes */
function widest(src: Float32Array, w: number, h: number, n: number): Float32Array {
  const rows = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const pass = (from: Float32Array, to: Float32Array, step: number, len: number, line: number, lines: number): void => {
    for (let j = 0; j < lines; j++) {
      const at = j * line;
      for (let i = 0; i < len; i++) {
        let hi = -Infinity;
        for (let q = Math.max(0, i - n); q <= Math.min(len - 1, i + n); q++) {
          const v = from[at + q * step];
          if (v > hi) hi = v;
        }
        to[at + i * step] = hi;
      }
    }
  };
  pass(src, rows, 1, w, w, h);
  pass(rows, out, w, h, 1, w);
  return out;
}

function blur(src: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(src.length);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const i = r * w + c;
      const l = c > 0 ? i - 1 : i;
      const e = c < w - 1 ? i + 1 : i;
      const u = r > 0 ? i - w : i;
      const d = r < h - 1 ? i + w : i;
      out[i] = (src[i] * 4 + src[l] * 2 + src[e] * 2 + src[u] * 2 + src[d] * 2) / 12;
    }
  }
  return out;
}
