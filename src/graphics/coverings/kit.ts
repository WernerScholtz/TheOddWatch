/**
 * Building blocks for painted surfaces. Everything here is plain arithmetic (no three.js), so recipes can also be
 * painted and looked at outside the game.
 */

/** One pixel: colour 0..1 in sRGB, height 0..1, roughness 0..1, metalness 0..1 */
export interface Px {
  r: number;
  g: number;
  b: number;
  h: number;
  rough: number;
  metal: number;
}

/**
 * How the deck shader hides that a surface repeats: it cuts the floor along the surface's own joints and fills
 * every piece with a different part of the texture.
 *
 * grid: cells `w` by `h` metres, every other row moved by `shift` cells. strip: endless boards or sheets `w` wide
 * that run along Y. herring: planks `w` wide and `h` long, laid in a herringbone. hex: hexagons `w` wide in rows
 * `h` apart. ragged: no joints; the cut follows noise, for soil and the like. Pieces only move by multiples of `step` cells, so that patterns of
 * several cells stay in order. `turn` also turns and mirrors square cells.
 */
export interface Shuffle {
  kind: 'grid' | 'strip' | 'herring' | 'hex' | 'ragged';
  w: number;
  h: number;
  shift?: number;
  step?: [number, number];
  turn?: boolean;
}

export type Paint = (x: number, y: number, o: Px, i: number) => void;

export interface Recipe {
  /** Metres per repeat; every pattern in it must divide this */
  size: number;
  /** Metres between height 0 and height 1. Twice the true value looks right on screen. */
  relief: number;
  /** Colours a dressing may replace, in the order the recipe uses them */
  colors: number[];
  /** Darkening of low places, 0..1 */
  cavity?: number;
  shuffle?: Shuffle;
  /** What two hundred years of boots leave of it: colour, how far it goes there, and its roughness */
  worn?: { color: number; amount: number; rough: number };
  /** Strength of the fine grain one sees from a metre away */
  grain?: number;
  /** Out of doors, or wet by nature: gets puddles where the map is wet. Other surfaces only when asked. */
  wet?: boolean;
  /** Metres down to whatever is under the holes (height below 0.2) */
  deep?: number;
  /** Prepares one painting; `x` and `y` of the returned painter are metres from the corner, `i` the pixel's number */
  make: (colors: Rgb[], px: number) => Paint;
}

export type Rgb = [number, number, number];

export const rgb = (hex: number): Rgb => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

export const clamp = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const step = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const set = (o: Px, c: Rgb, k = 1): void => {
  o.r = c[0] * k;
  o.g = c[1] * k;
  o.b = c[2] * k;
};
export const toward = (o: Px, c: Rgb, t: number): void => {
  o.r += (c[0] - o.r) * t;
  o.g += (c[1] - o.g) * t;
  o.b += (c[2] - o.b) * t;
};
/** The same with the colour written out, 0..1 */
export const tone = (o: Px, r: number, g: number, b: number, t: number): void => {
  o.r += (r - o.r) * t;
  o.g += (g - o.g) * t;
  o.b += (b - o.b) * t;
};
export const shade = (o: Px, k: number): void => {
  o.r *= k;
  o.g *= k;
  o.b *= k;
};

export const len = (x: number, y: number): number => Math.sqrt(x * x + y * y);
export const fract = (v: number): number => v - Math.floor(v);

/** Random number 0..1 for a pair of whole numbers */
export function hash(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

// ------------------------------------------------------------------ noise, painted once and looked up afterwards

const BITS = 9;
export const FIELD = 1 << BITS;
const MASK = FIELD - 1;
export type Field = Float32Array;
const fields = new Map<string, Field>();

function kept(key: string, make: () => Field): Field {
  let f = fields.get(key);
  if (!f) fields.set(key, (f = make()));
  return f;
}

/** Spreads the values evenly over 0..1, so that `field > 0.8` always means a fifth of the area */
function even(f: Field): Field {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < f.length; i++) {
    if (f[i] < lo) lo = f[i];
    if (f[i] > hi) hi = f[i];
  }
  const BINS = 2048;
  const count = new Float32Array(BINS + 1);
  const k = BINS / (hi - lo || 1);
  for (let i = 0; i < f.length; i++) count[Math.min(BINS - 1, ((f[i] - lo) * k) | 0) + 1]++;
  for (let i = 1; i <= BINS; i++) count[i] += count[i - 1];
  for (let i = 0; i < f.length; i++) {
    const v = (f[i] - lo) * k;
    const b = Math.min(BINS - 1, v | 0);
    f[i] = (count[b] + (count[b + 1] - count[b]) * (v - b)) / f.length;
  }
  return f;
}

/** Tileable value noise added up over octaves; `fx` and `fy` are the bumps per repeat of the coarsest one */
function octaves(fx: number, fy: number, count: number, seed: number, fade = 0.5): Field {
  const out = new Float32Array(FIELD * FIELD);
  const ix = new Int32Array(FIELD);
  const wx = new Float32Array(FIELD);
  let amp = 1;
  for (let o = 0; o < count; o++) {
    const lat = new Float32Array(fx * fy);
    for (let i = 0; i < lat.length; i++) lat[i] = hash(i % fx, (i / fx) | 0, seed + o * 31);
    for (let x = 0; x < FIELD; x++) {
      const u = (x / FIELD) * fx;
      ix[x] = u | 0;
      const t = u - ix[x];
      wx[x] = t * t * (3 - 2 * t);
    }
    for (let y = 0; y < FIELD; y++) {
      const v = (y / FIELD) * fy;
      const j = v | 0;
      const t = v - j;
      const wy = t * t * (3 - 2 * t);
      const r0 = j * fx;
      const r1 = ((j + 1) % fy) * fx;
      for (let x = 0; x < FIELD; x++) {
        const a = ix[x];
        const b = a + 1 === fx ? 0 : a + 1;
        const w = wx[x];
        const top = lat[r0 + a] + (lat[r0 + b] - lat[r0 + a]) * w;
        const low = lat[r1 + a] + (lat[r1 + b] - lat[r1 + a]) * w;
        out[y * FIELD + x] += (top + (low - top) * wy) * amp;
      }
    }
    amp *= fade;
    fx = Math.min(FIELD, fx * 2);
    fy = Math.min(FIELD, fy * 2);
  }
  return out;
}

/** Tileable gradient noise: rounder blots than value noise, without its square corners */
function gradients(bumps: number, count: number, seed: number): Field {
  const out = new Float32Array(FIELD * FIELD);
  let n = bumps;
  let amp = 1;
  const ix = new Int32Array(FIELD);
  const fx = new Float32Array(FIELD);
  const wx = new Float32Array(FIELD);
  for (let o = 0; o < count; o++) {
    const gx = new Float32Array(n * n);
    const gy = new Float32Array(n * n);
    for (let i = 0; i < gx.length; i++) {
      const a = hash(i % n, (i / n) | 0, seed + o * 31) * 6.2832;
      gx[i] = Math.cos(a);
      gy[i] = Math.sin(a);
    }
    for (let x = 0; x < FIELD; x++) {
      const u = ((x + 0.5) / FIELD) * n;
      ix[x] = u | 0;
      const t = u - ix[x];
      fx[x] = t;
      wx[x] = t * t * t * (t * (t * 6 - 15) + 10);
    }
    for (let y = 0; y < FIELD; y++) {
      const v = ((y + 0.5) / FIELD) * n;
      const j = v | 0;
      const t = v - j;
      const wy = t * t * t * (t * (t * 6 - 15) + 10);
      const r0 = j * n;
      const r1 = (j + 1 === n ? 0 : j + 1) * n;
      for (let x = 0, k = y * FIELD; x < FIELD; x++, k++) {
        const a = ix[x];
        const b = a + 1 === n ? 0 : a + 1;
        const f = fx[x];
        const n00 = gx[r0 + a] * f + gy[r0 + a] * t;
        const n10 = gx[r0 + b] * (f - 1) + gy[r0 + b] * t;
        const n01 = gx[r1 + a] * f + gy[r1 + a] * (t - 1);
        const n11 = gx[r1 + b] * (f - 1) + gy[r1 + b] * (t - 1);
        const top = n00 + (n10 - n00) * wx[x];
        const low = n01 + (n11 - n01) * wx[x];
        out[k] += (top + (low - top) * wy) * amp;
      }
    }
    amp *= 0.52;
    n = Math.min(FIELD / 2, n * 2);
  }
  return out;
}

/** Clouds; every value 0..1 equally common */
export const clouds = (seed: number, bumps = 5, detail = 5): Field => kept(`c${seed},${bumps},${detail}`, () => even(gradients(bumps, detail, seed)));

/** Long fibres along Y: wood, brushed metal, running water */
export const fibres = (seed: number, across = 64, along = 3): Field => kept(`f${seed},${across},${along}`, () => even(octaves(across, along, 3, seed, 0.6)));

/** Every pixel by itself */
export const speckle = (seed: number): Field =>
  kept(`s${seed}`, () => {
    const f = new Float32Array(FIELD * FIELD);
    for (let i = 0; i < f.length; i++) f[i] = hash(i, seed, 77);
    return f;
  });

/** Random points, `n` across, and how far every pixel is from the line between its two nearest ones: cells, cracks */
export interface Cells {
  /** Distance to the border, in cells */
  edge: Field;
  /** Random number of the cell */
  id: Field;
}
const cellFields = new Map<string, Cells>();
export function cells(seed: number, n: number, jitter = 0.9): Cells {
  const key = `${seed},${n},${jitter}`;
  const old = cellFields.get(key);
  if (old) return old;
  const px = new Float32Array(n * n);
  const py = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    px[i] = 0.5 + (hash(i, 1, seed) - 0.5) * jitter;
    py[i] = 0.5 + (hash(i, 2, seed) - 0.5) * jitter;
  }
  const edge = new Float32Array(FIELD * FIELD);
  const id = new Float32Array(FIELD * FIELD);
  for (let y = 0; y < FIELD; y++) {
    const v = (y / FIELD) * n;
    const j = v | 0;
    for (let x = 0; x < FIELD; x++) {
      const u = (x / FIELD) * n;
      const i = u | 0;
      let d1 = 9;
      let d2 = 9;
      let ax = 0;
      let ay = 0;
      let bx = 0;
      let by = 0;
      let who = 0;
      for (let q = -1; q <= 1; q++) {
        const jj = j + q < 0 ? n - 1 : j + q >= n ? 0 : j + q;
        for (let p = -1; p <= 1; p++) {
          const ii = i + p < 0 ? n - 1 : i + p >= n ? 0 : i + p;
          const k = jj * n + ii;
          const dx = i + p + px[k] - u;
          const dy = j + q + py[k] - v;
          const d = dx * dx + dy * dy;
          if (d < d1) {
            d2 = d1;
            bx = ax;
            by = ay;
            d1 = d;
            ax = dx;
            ay = dy;
            who = k;
          } else if (d < d2) {
            d2 = d;
            bx = dx;
            by = dy;
          }
        }
      }
      const lx = bx - ax;
      const ly = by - ay;
      edge[y * FIELD + x] = ((ax + bx) * lx + (ay + by) * ly) / (2 * Math.sqrt(lx * lx + ly * ly) + 1e-6);
      id[y * FIELD + x] = hash(who, 5, seed);
    }
  }
  const made = { edge, id };
  cellFields.set(key, made);
  return made;
}

/** Reads a field that repeats every 1 in `u` and `v`, smoothly */
export function look(f: Field, u: number, v: number): number {
  const x = u * FIELD;
  const y = v * FIELD;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const a = x0 & MASK;
  const b = (x0 + 1) & MASK;
  const c = (y0 & MASK) << BITS;
  const d = ((y0 + 1) & MASK) << BITS;
  const top = f[c + a] + (f[c + b] - f[c + a]) * fx;
  const low = f[d + a] + (f[d + b] - f[d + a]) * fx;
  return top + (low - top) * fy;
}

/** The nearest value, for fine grain and for numbers that must not blend */
export const pick = (f: Field, u: number, v: number): number => f[((Math.floor(v * FIELD) & MASK) << BITS) + (Math.floor(u * FIELD) & MASK)];

// ------------------------------------------------------------------ tiles

/** Where a pixel sits in a tile: read it right after `tile` */
export const T = { u: 0, v: 0, col: 0, row: 0, d: 0, id: 0 };

/** Tiles `w` by `h`, `nx` by `ny` of them per repeat, every other row moved by `shift` tiles. Fills `T`. */
export function tile(x: number, y: number, w: number, h: number, nx: number, ny: number, shift = 0): void {
  const row = Math.floor(y / h);
  const sx = x + (row & 1) * shift * w;
  const col = Math.floor(sx / w);
  T.u = sx - col * w;
  T.v = y - row * h;
  T.col = ((col % nx) + nx) % nx;
  T.row = ((row % ny) + ny) % ny;
  T.id = T.row * nx + T.col;
  const du = T.u < w - T.u ? T.u : w - T.u;
  const dv = T.v < h - T.v ? T.v : h - T.v;
  T.d = du < dv ? du : dv;
}

/** `count` rows of random numbers per tile, looked up as `table[id * per + k]` */
export function dice(count: number, per: number, seed: number): Float32Array {
  const t = new Float32Array(count * per);
  for (let i = 0; i < t.length; i++) t[i] = hash(i, 9, seed);
  return t;
}

// ------------------------------------------------------------------ loose things

export interface Chips {
  /** 0 = nothing here, otherwise 1..255 */
  id: Uint8Array;
  /** 1 in the middle of a chip, 0 at its rim */
  h: Float32Array;
}

/** Throws angular chips on the surface: stones in terrazzo and asphalt, gravel, flakes. Radius in metres. */
export function chips(px: number, size: number, count: number, r0: number, r1: number, seed: number, round = 0): Chips {
  const id = new Uint8Array(px * px);
  const h = new Float32Array(px * px);
  const SIDES = 6;
  const cs = new Float32Array(SIDES);
  const sn = new Float32Array(SIDES);
  const k = px / size;
  const wrap = px - 1;
  const pow2 = (px & wrap) === 0;
  for (let n = 0; n < count; n++) {
    const cx = hash(n, 1, seed) * px;
    const cy = hash(n, 2, seed) * px;
    const big = hash(n, 3, seed);
    const r = (r0 + (r1 - r0) * big * big) * k;
    const turn = hash(n, 4, seed) * 6.283;
    const flat = 0.62 + hash(n, 5, seed) * 0.38;
    for (let s = 0; s < SIDES; s++) {
      const a = turn + ((s + (hash(n, 6 + s, seed) - 0.5) * 0.7) / SIDES) * 6.283;
      const reach = r * (s % 3 === 0 ? flat : 0.82 + hash(n, 16 + s, seed) * 0.3);
      cs[s] = Math.cos(a) / reach;
      sn[s] = Math.sin(a) / reach;
    }
    const color = 1 + ((hash(n, 30, seed) * 254) | 0);
    const R = Math.ceil(r * 1.2);
    for (let y = -R; y <= R; y++) {
      const fy = Math.floor(cy) + y;
      const row = (pow2 ? fy & wrap : ((fy % px) + px) % px) * px;
      const dy = fy + 0.5 - cy;
      for (let x = -R; x <= R; x++) {
        const fx = Math.floor(cx) + x;
        const dx = fx + 0.5 - cx;
        let d = -1;
        for (let s = 0; s < SIDES; s++) {
          const e = dx * cs[s] + dy * sn[s];
          if (e > d) d = e;
        }
        if (round > 0) d = d * (1 - round) + (Math.sqrt(dx * dx + dy * dy) / r) * round;
        if (d >= 1) continue;
        const i = row + (pow2 ? fx & wrap : ((fx % px) + px) % px);
        id[i] = color;
        h[i] = 1 - d;
      }
    }
  }
  return { id, h };
}

/** Thin wandering lines: heel marks, scratches, cracks. 1 on the line, 0 beside it. */
export function strokes(px: number, size: number, count: number, len: number, width: number, seed: number, bend = 1): Float32Array {
  const out = new Float32Array(px * px);
  const k = px / size;
  for (let n = 0; n < count; n++) {
    let x = hash(n, 1, seed) * px;
    let y = hash(n, 2, seed) * px;
    let a = hash(n, 3, seed) * 6.283;
    const turn = (hash(n, 4, seed) - 0.5) * 0.05 * bend;
    const l = len * k * (0.4 + hash(n, 5, seed) * 0.6);
    const w = Math.max(0.8, width * k * (0.6 + hash(n, 6, seed) * 0.8));
    const dark = 0.4 + hash(n, 7, seed) * 0.6;
    const R = Math.ceil(w);
    for (let s = 0; s < l; s++) {
      const taper = Math.min(1, (s / l) * 5, ((l - s) / l) * 5) * dark;
      for (let q = -R; q <= R; q++) {
        for (let p = -R; p <= R; p++) {
          const v = (1 - Math.sqrt(p * p + q * q) / (w + 0.6)) * taper;
          if (v <= 0) continue;
          const i = (((Math.floor(y + q) % px) + px) % px) * px + (((Math.floor(x + p) % px) + px) % px);
          if (v > out[i]) out[i] = v;
        }
      }
      a += turn + (hash(n * 911 + s, 8, seed) - 0.5) * 0.12 * bend;
      x += Math.cos(a);
      y += Math.sin(a);
    }
  }
  return out;
}

// ------------------------------------------------------------------ painting

export interface Painted {
  /** RGB in sRGB, A = height */
  color: Uint8Array;
  normal: Uint8Array;
  /** G = roughness, B = metalness, as three.js reads them; R = open sky (1 = nothing above it) */
  rough: Uint8Array;
}

/** Runs a recipe over `px` by `px` pixels */
export function paint(recipe: Recipe, colors: number[] | undefined, px: number): Painted {
  const { size, relief } = recipe;
  const at = recipe.make((colors ? recipe.colors.map((c, i) => colors[i] ?? c) : recipe.colors).map(rgb), px);
  const n = px * px;
  const color = new Uint8Array(n * 4);
  const rough = new Uint8Array(n * 4);
  const normal = new Uint8Array(n * 4);
  const height = new Float32Array(n);
  const o: Px = { r: 0, g: 0, b: 0, h: 0, rough: 0, metal: 0 };
  const d = size / px;
  for (let y = 0, i = 0; y < px; y++) {
    for (let x = 0; x < px; x++, i++) {
      o.metal = 0;
      at((x + 0.5) * d, (y + 0.5) * d, o, i);
      const p = i * 4;
      height[i] = o.h;
      color[p] = clamp(o.r) * 255 + 0.5;
      color[p + 1] = clamp(o.g) * 255 + 0.5;
      color[p + 2] = clamp(o.b) * 255 + 0.5;
      color[p + 3] = clamp(o.h) * 255 + 0.5;
      rough[p + 1] = clamp(o.rough) * 255 + 0.5;
      rough[p + 2] = clamp(o.metal) * 255 + 0.5;
      rough[p + 3] = 255;
    }
  }
  // Slope from the neighbours, and shadow in whatever lies lower than what surrounds it
  const k = relief / (2 * d);
  const reach = Math.max(2, Math.round(0.012 / d));
  const deep = (recipe.cavity ?? 0.5) * 2.2;
  for (let y = 0, i = 0; y < px; y++) {
    const up = (y === 0 ? px - 1 : y - 1) * px;
    const down = (y === px - 1 ? 0 : y + 1) * px;
    const far = ((y + px - reach) % px) * px;
    const near = ((y + reach) % px) * px;
    const row = y * px;
    for (let x = 0; x < px; x++, i++) {
      const dx = (height[row + (x === px - 1 ? 0 : x + 1)] - height[row + (x === 0 ? px - 1 : x - 1)]) * k;
      const dy = (height[down + x] - height[up + x]) * k;
      const l = 0.5 / Math.sqrt(dx * dx + dy * dy + 1);
      const p = i * 4;
      normal[p] = (0.5 - dx * l) * 255 + 0.5;
      normal[p + 1] = (0.5 - dy * l) * 255 + 0.5;
      normal[p + 2] = (0.5 + l) * 255 + 0.5;
      normal[p + 3] = 255;
      const e = x + reach < px ? x + reach : x + reach - px;
      const w = x - reach >= 0 ? x - reach : x - reach + px;
      const hollow = (height[row + e] + height[row + w] + height[far + x] + height[near + x]) * 0.25 - height[i];
      const open = hollow > 0 ? Math.max(0.25, 1 - hollow * deep) : 1;
      rough[p] = open * 255;
      if (open < 1) {
        color[p] *= open;
        color[p + 1] *= open;
        color[p + 2] *= open;
      }
    }
  }
  return { color, normal, rough };
}
