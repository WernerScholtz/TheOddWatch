import * as THREE from 'three';

/** Small things everything that grows is made with: chance, noise and a few curves */

export const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash3(x: number, y: number, z: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function noise3(x: number, y: number, z: number): number {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const Z = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const a = f(x - X);
  const b = f(y - Y);
  const c = f(z - Z);
  let r = 0;
  for (let i = 0; i < 8; i++) {
    const p = i & 1;
    const q = (i >> 1) & 1;
    const s = i >> 2;
    r += hash3(X + p, Y + q, Z + s) * (p ? a : 1 - a) * (q ? b : 1 - b) * (s ? c : 1 - c);
  }
  return r;
}

export function fbm3(x: number, y: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x, y, z);
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
    amp *= 0.5;
  }
  return sum / (1 - Math.pow(0.5, octaves));
}

export function makeCanvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  return c;
}

/** Fast 3x3 Sobel heightfield-to-tangent-space-normal converter */
export function heightCanvasToNormalCanvas(src: HTMLCanvasElement, strength = 2.6, wrap = false): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const sctx = src.getContext('2d')!;
  const sdata = sctx.getImageData(0, 0, w, h).data;
  return makeCanvas(w, h, (g) => {
    const out = g.createImageData(w, h);
    const d = out.data;
    const sample = (x: number, y: number): number => {
      const ix = wrap ? ((x % w) + w) % w : x < 0 ? 0 : x >= w ? w - 1 : x;
      const iy = wrap ? ((y % h) + h) % h : y < 0 ? 0 : y >= h ? h - 1 : y;
      return sdata[(iy * w + ix) * 4] / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);
        const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const nz = 1.0;
        const inv = 1 / Math.hypot(dx, dy, nz);
        const idx = (y * w + x) * 4;
        d[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
        d[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
        d[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
        d[idx + 3] = 255;
      }
    }
    g.putImageData(out, 0, 0);
  });
}

/** 0 to 1 and back: smooth wandering with no beat to it. Different seeds wander on their own. */
export function drift(seed: number, t: number): number {
  const k = Math.floor(t);
  const f = t - k;
  const s = f * f * (3 - 2 * f);
  return mix(hash3(seed, k, 7), hash3(seed, k + 1, 7), s) * 2 - 1;
}

/** Round blots at random places, about one in every cube of `1 / size` metres: 1 in the middle of one, 0 between them */
export function blots(p: THREE.Vector3, size: number, seed = 0): number {
  const x = p.x * size + 9;
  const y = p.y * size + 5;
  const z = p.z * size + 7;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const cz = Math.floor(z);
  let best = 0;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      for (let k = -1; k <= 1; k++) {
        const a = hash3(cx + i + seed * 17, cy + j, cz + k);
        const b = hash3(cx + i, cy + j + seed * 13 + 40, cz + k);
        const c = hash3(cx + i, cy + j, cz + k + seed * 11 + 80);
        const d = Math.hypot(cx + i + 0.25 + a * 0.5 - x, cy + j + 0.25 + b * 0.5 - y, cz + k + 0.25 + c * 0.5 - z);
        const r = 0.16 + 0.32 * a * b * 2;
        best = Math.max(best, clamp01((r - d) / (r * 0.5)));
      }
    }
  }
  return best;
}
