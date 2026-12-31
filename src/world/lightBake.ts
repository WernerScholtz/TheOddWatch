import * as THREE from 'three';
import type { SectorDef } from '../game/sectors';
import type { FittedRoom } from './stage/wallRuns';
import type { Steps } from './steps';
import type { SectorTerrain } from './terrain';

export interface BakedLight {
  x: number;
  y: number;
  z: number;
  /** Linear RGB; ignored for an emergency beacon (`alarm`) */
  color: THREE.Color;
  /** Brightness close by */
  strength: number;
  /** Nothing arrives beyond this (metres) */
  reach: number;
  /** Distance at which it has dropped to half; default a quarter of the reach */
  core?: number;
  /** Direction it shines in; without one it shines all round */
  aim?: [number, number, number];
  /** An emergency beacon, or on a map with `lanterns` one of those: kept apart, because it is not always on */
  alarm?: boolean;
  /** Light with no single source, such as lava: skips the shadow test */
  soft?: boolean;
}

/** The lamps of one sector as light in the air: x and z over the floor plan, y in layers */
export interface LightField {
  texture: THREE.Data3DTexture;
  /** Where the light at every point comes from (`directions`) */
  way: THREE.Data3DTexture;
  /** Height of the lowest layer, and one over the height from there to the end of the highest */
  range: THREE.Vector2;
}

/** Light samples per tile edge */
const RES = 4;
/** Height between layers (metres) */
const LAYER = 1.9;
/** Cells per light sample in the map that throws the shadows */
const FINE = 2;

/**
 * Adds up every lamp in a sector into a coarse 3D grid. Walls, ledges, tall props and the rims of openings throw
 * soft shadows, so a lit room really shines out through its doorway. For every lamp and column of air one walk
 * across the height map finds the lowest and highest point that still sees the lamp, which serves all layers at once.
 */
export function* bakeLights(sector: SectorDef, terrain: SectorTerrain, rooms: FittedRoom[], lights: BakedLight[], lanterns = false): Steps<LightField> {
  const w = sector.cols * RES;
  const h = sector.rows * RES;
  const step = sector.tileSize / RES;
  const fw = w * FINE;
  const fh = h * FINE;
  const fs = step / FINE;

  // What blocks the light: ground and walls from below, roofs from above
  const ground = new Float32Array(fw * fh);
  const roof = new Float32Array(fw * fh).fill(Infinity);
  const roofTop = new Float32Array(fw * fh).fill(Infinity);
  const solid = new Uint8Array(fw * fh);
  /** Where a bridge is that people walk on: there is air above it as well */
  const bridged = new Uint8Array(fw * fh);
  let lowest = Infinity;
  let highest = -Infinity;
  for (let r = 0; r < fh; r++) {
    for (let c = 0; c < fw; c++) {
      const x = (c + 0.5) * fs - terrain.halfW;
      const z = (r + 0.5) * fs - terrain.halfD;
      const i = r * fw + c;
      const kind = terrain.kindAt(x, z);
      const y = terrain.heightAt(x, z);
      ground[i] = y;
      if (kind === 'solid') {
        // A planter or a kiosk has air and lamplight above it, a wall does not
        if (y > terrain.ceilingY - 5) solid[i] = 1;
        continue;
      }
      if (kind !== 'pit') {
        lowest = Math.min(lowest, y);
        highest = Math.max(highest, y);
        const top = terrain.coverTop(x, z);
        if (top > y) ground[i] = top;
      }
      const c0 = terrain.roofAt(x, z);
      if (c0) {
        roof[i] = c0.y;
        roofTop[i] = c0.zone ? c0.top : c0.y + 0.6;
        if (c0.zone) bridged[i] = 1;
      }
    }
  }
  for (const o of rooms) {
    const cx = o.x + o.nx * (o.back - o.depth / 2);
    const cz = o.z + o.nz * (o.back - o.depth / 2);
    const reach = Math.hypot(o.roomW, o.depth) / 2 + 2;
    for (let r = Math.max(0, Math.floor((cz - reach + terrain.halfD) / fs)); r <= Math.min(fh - 1, (cz + reach + terrain.halfD) / fs); r++) {
      for (let c = Math.max(0, Math.floor((cx - reach + terrain.halfW) / fs)); c <= Math.min(fw - 1, (cx + reach + terrain.halfW) / fs); c++) {
        const dx = (c + 0.5) * fs - terrain.halfW - o.x;
        const dz = (r + 0.5) * fs - terrain.halfD - o.z;
        const out = dx * o.nx + dz * o.nz;
        const side = Math.abs(dx * o.nz - dz * o.nx);
        const i = r * fw + c;
        if (!solid[i]) continue;
        if (out <= o.back && out > o.back - o.depth && side < o.roomW / 2) {
          ground[i] = o.floorY;
          roof[i] = o.floorY + o.roomH;
          solid[i] = 0;
        } else if (out > o.back && out < o.front + 0.5 && side < o.openW / 2) {
          ground[i] = o.sillY;
          roof[i] = o.sillY + o.openH;
          solid[i] = 0;
        }
      }
    }
  }
  if (!Number.isFinite(lowest)) lowest = highest = 0;

  const y0 = lowest + 0.55;
  const n = Math.max(5, Math.min(lanterns ? 14 : 10, Math.ceil((Math.min(highest + 8.5, terrain.ceilingY) - y0) / LAYER) + 1));
  /** Of every column: whether light gets there, and where its air begins and ends */
  const open = new Uint8Array(w * h);
  const floor = new Float32Array(w * h);
  const lid = new Float32Array(w * h).fill(Infinity);
  const upper = new Float32Array(w * h).fill(Infinity);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      let free = 0;
      let low = Infinity;
      let up = Infinity;
      let top = Infinity;
      for (let q = 0; q < FINE * FINE; q++) {
        const i = (r * FINE + Math.floor(q / FINE)) * fw + c * FINE + (q % FINE);
        if (solid[i]) continue;
        free++;
        low = Math.min(low, ground[i]);
        up = Math.min(up, roof[i]);
        if (bridged[i]) top = Math.min(top, roofTop[i]);
      }
      if (free < 2) continue;
      open[r * w + c] = 1;
      floor[r * w + c] = low;
      lid[r * w + c] = up;
      upper[r * w + c] = top;
    }
  }

  let data = new Float32Array(w * h * n * 4);
  const plane = w * h;
  yield;
  for (const [i, l] of lights.entries()) {
    if (i % 32 === 31) yield;
    const c0 = Math.max(0, Math.floor((l.x - l.reach + terrain.halfW) / step));
    const c1 = Math.min(w - 1, Math.ceil((l.x + l.reach + terrain.halfW) / step));
    const r0 = Math.max(0, Math.floor((l.z - l.reach + terrain.halfD) / step));
    const r1 = Math.min(h - 1, Math.ceil((l.z + l.reach + terrain.halfD) / step));
    const core2 = 1 / Math.pow(l.core ?? l.reach * 0.25, 2);
    const reach2 = l.reach * l.reach;
    const cr = l.alarm ? 0 : l.color.r;
    const cg = l.alarm ? 0 : l.color.g;
    const cb = l.alarm ? 0 : l.color.b;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * w + c;
        if (!open[i]) continue;
        const x = (c + 0.5) * step - terrain.halfW;
        const z = (r + 0.5) * step - terrain.halfD;
        const dx = x - l.x;
        const dz = z - l.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= reach2) continue;
        let yMin = -Infinity;
        let yMax = Infinity;
        if (!l.soft && d2 > 1) {
          const steps = Math.ceil(Math.sqrt(d2) / (fs * 0.9));
          // Skip the lamp's own footing: many hang on a wall or stand in a prop
          const skip = Math.min(0.4, 0.55 / Math.sqrt(d2));
          for (let k = 1; k < steps; k++) {
            const t = k / steps;
            if (t < skip) continue;
            const fc = Math.floor((l.x + dx * t + terrain.halfW) / fs);
            const fr = Math.floor((l.z + dz * t + terrain.halfD) / fs);
            if (fc < 0 || fr < 0 || fc >= fw || fr >= fh) continue;
            const f = fr * fw + fc;
            const g = l.y + (ground[f] - l.y) / t;
            if (g > yMin) yMin = g;
            if (roof[f] !== Infinity) {
              if (l.y < roof[f] + 0.2) yMax = Math.min(yMax, l.y + (roof[f] - l.y) / t);
              else yMin = Math.max(yMin, l.y + (Math.min(roofTop[f], 99) - l.y) / t);
            }
            if (yMin > yMax || yMin > 60) break;
          }
          if (yMin > yMax) continue;
        }
        for (let k = 0; k < n; k++) {
          const at = y0 + k * LAYER;
          const y = at > upper[i] ? Math.max(at, upper[i] + 0.55) : Math.min(Math.max(at, floor[i] + 0.55), Math.max(floor[i] + 0.3, lid[i] - 0.3));
          const dy = y - l.y;
          const q = d2 + dy * dy;
          if (q >= reach2) continue;
          const edge = 1 - q / reach2;
          let e = (l.strength * edge * edge) / (1 + q * core2);
          if (l.aim) {
            const cos = (dx * l.aim[0] + dy * l.aim[1] + dz * l.aim[2]) / Math.sqrt(q + 0.05);
            e *= cos > 0 ? 0.12 + 0.88 * Math.min(1, cos * 1.6) : 0.12 * Math.max(0, 1 + cos * 1.5);
          }
          // Shadow edges half a metre wide
          if (yMin > y - 0.45) e *= Math.max(0, (y - yMin) / 0.9 + 0.5);
          if (yMax < y + 0.45) e *= Math.max(0, (yMax - y) / 0.9 + 0.5);
          if (e < 0.003) continue;
          const p = (k * plane + i) * 4;
          data[p] += cr * e;
          data[p + 1] += cg * e;
          data[p + 2] += cb * e;
          if (l.alarm) data[p + 3] += e;
        }
      }
    }
  }

  yield;
  bounce(data, open, w, h, n, lanterns ? 4 : 3);

  // Soften the shadows once, then bleed light into the walls so that vertical faces pick it up
  const lit = new Uint8Array(open);
  for (let pass = 0; pass < 4; pass++) {
    yield;
    const src = data;
    data = new Float32Array(src.length);
    const before = new Uint8Array(lit);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const i = r * w + c;
        if (pass > 0 && before[i]) {
          for (let k = 0; k < n; k++) for (let q = 0; q < 4; q++) data[(k * plane + i) * 4 + q] = src[(k * plane + i) * 4 + q];
          continue;
        }
        let sum = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr;
            const cc = c + dc;
            if (rr < 0 || cc < 0 || rr >= h || cc >= w) continue;
            const j = rr * w + cc;
            if (!before[j]) continue;
            const m = dr === 0 && dc === 0 ? 4 : dr === 0 || dc === 0 ? 2 : 1;
            sum += m;
            for (let k = 0; k < n; k++) for (let q = 0; q < 4; q++) data[(k * plane + i) * 4 + q] += src[(k * plane + j) * 4 + q] * m;
          }
        }
        if (sum === 0) continue;
        lit[i] = 1;
        for (let k = 0; k < n; k++) for (let q = 0; q < 4; q++) data[(k * plane + i) * 4 + q] /= sum;
      }
    }
  }

  yield;
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = data[i] === 0 ? 0 : THREE.DataUtils.toHalfFloat(Math.min(60, data[i]));
  const texture = new THREE.Data3DTexture(half, w, h, n);
  texture.format = THREE.RGBAFormat;
  texture.type = THREE.HalfFloatType;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  yield;
  return { texture, way: directions(data, w, h, n, step), range: new THREE.Vector2(y0 - LAYER / 2, 1 / (n * LAYER)) };
}

/** Longest direction a texel can hold, see `slWay` in graphics/sectorLight.ts */
const LONGEST = 1.8;

/**
 * Where the light gets brighter, and how fast against how bright it is: that is where it seems to come from. Worked out
 * here once instead of with six looks into the grid for every pixel of every picture. The lower half of the layers is
 * for the lamps, the upper half for the beacons or lanterns.
 */
function directions(data: Float32Array, w: number, h: number, n: number, step: number): THREE.Data3DTexture {
  const plane = w * h;
  const levels = [new Float32Array(plane * n), new Float32Array(plane * n)];
  for (let i = 0; i < plane * n; i++) {
    levels[0][i] = (Math.min(60, data[i * 4]) + Math.min(60, data[i * 4 + 1]) + Math.min(60, data[i * 4 + 2])) / 3;
    levels[1][i] = Math.min(60, data[i * 4 + 3]) / 3;
  }
  const out = new Uint8Array(plane * n * 2 * 4);
  // How far to either side is looked, in cells
  const across = 1.1 / step;
  const up = 1.5 / LAYER;
  for (let half = 0; half < 2; half++) {
    const L = levels[half];
    const slope = (i: number, at: number, len: number, stride: number, reach: number): number => {
      const look = (to: number): number => {
        const q = Math.min(len - 1, Math.max(0, to));
        const a = Math.floor(q);
        const b = Math.min(len - 1, a + 1);
        const la = L[i + (a - at) * stride];
        return la + (L[i + (b - at) * stride] - la) * (q - a);
      };
      return look(at + reach) - look(at - reach);
    };
    for (let k = 0; k < n; k++) {
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const i = k * plane + r * w + c;
          const o = (half * plane * n + i) * 4;
          const s = 1.6 / (L[i] + 0.03);
          let x = slope(i, c, w, 1, across) * s;
          let y = slope(i, k, n, plane, up) * s;
          let z = slope(i, r, h, w, across) * s;
          const m = 127.5 / Math.max(LONGEST, Math.hypot(x, y, z));
          x *= m;
          y *= m;
          z *= m;
          out[o] = Math.round(127.5 + x);
          out[o + 1] = Math.round(127.5 + y);
          out[o + 2] = Math.round(127.5 + z);
          out[o + 3] = 255;
        }
      }
    }
  }
  const texture = new THREE.Data3DTexture(out, w, h, n * 2);
  texture.format = THREE.RGBAFormat;
  texture.type = THREE.UnsignedByteType;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

/** Share of the light on the deck that comes back up from it */
const BOUNCE = 0.3;

/** Light that falls on the deck comes back, spread wide: it is what shows walls and ceilings no lamp points at */
function bounce(data: Float32Array, open: Uint8Array, w: number, h: number, n: number, C: 3 | 4): void {
  const plane = w * h;
  let src = new Float32Array(plane * C);
  let mass = new Float32Array(plane);
  for (let i = 0; i < plane; i++) {
    if (!open[i]) continue;
    mass[i] = 1;
    for (let q = 0; q < C; q++) src[i * C + q] = data[i * 4 + q];
  }
  // Two passes of a running box blur each way come close to a soft round spread
  const R = 6;
  const sweep = (count: number, len: number, at: (line: number, k: number) => number): void => {
    const out = new Float32Array(src.length);
    const outMass = new Float32Array(mass.length);
    for (let line = 0; line < count; line++) {
      const sum = [0, 0, 0, 0, 0];
      for (let k = -R; k < len + R; k++) {
        const add = k + R < len ? at(line, k + R) : -1;
        const drop = k - R - 1 >= 0 ? at(line, k - R - 1) : -1;
        for (const [j, sgn] of [[add, 1], [drop, -1]]) {
          if (j < 0) continue;
          for (let q = 0; q < C; q++) sum[q] += src[j * C + q] * sgn;
          sum[C] += mass[j] * sgn;
        }
        if (k < 0 || k >= len) continue;
        const i = at(line, k);
        for (let q = 0; q < C; q++) out[i * C + q] = sum[q] / (R * 2 + 1);
        outMass[i] = sum[C] / (R * 2 + 1);
      }
    }
    src = out;
    mass = outMass;
  };
  for (let pass = 0; pass < 2; pass++) {
    sweep(h, w, (r, c) => r * w + c);
    sweep(w, h, (c, r) => r * w + c);
  }
  for (let i = 0; i < plane; i++) {
    if (!open[i] || mass[i] < 1e-4) continue;
    // Halls full of walls lose more of it than open ones
    const k = BOUNCE / Math.max(mass[i], 0.35);
    for (let l = 0; l < n; l++) for (let q = 0; q < C; q++) data[(l * plane + i) * 4 + q] += src[i * C + q] * k * (1 - (0.45 * l) / n);
  }
}
