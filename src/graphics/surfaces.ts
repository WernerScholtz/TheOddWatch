import * as THREE from 'three';
import { fbmTileable, hash2 } from './textures';

/** What a floor or wall is covered with. Drawn once, the first time a map asks for it. */
export interface Surface {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  /** Green channel only, as three.js reads it */
  roughnessMap: THREE.Texture;
  /** Metres one repeat covers */
  size: number;
}

/** How a dressing asks for one */
export interface SurfaceLook {
  name: SurfaceName;
  /** Multiplies the colours; default white, the surface as drawn */
  tint?: number;
  /** Multiply the surface's own roughness, and set its metalness */
  rough?: number;
  metal?: number;
  /** 2 = everything twice as large */
  scale?: number;
  /** Degrees */
  turn?: number;
}

/** One pixel: colour 0..1 in sRGB, height 0..1, roughness 0..1 */
interface Px {
  r: number;
  g: number;
  b: number;
  h: number;
  rough: number;
}

interface Recipe {
  /** Metres per repeat, and pixels across */
  size: number;
  px: number;
  /** Strength of the relief */
  bump: number;
  /** `x` and `y` in metres from the corner of the repeat. Everything must tile at `size`. */
  at: (x: number, y: number, out: Px) => void;
}

// ------------------------------------------------------------------ building blocks

const FIELD = 512;
const fields = new Map<number, Float32Array>();

/** Tileable cloud noise 0..1, precomputed so that a pixel may look it up a dozen times */
function field(seed: number): Float32Array {
  let f = fields.get(seed);
  if (!f) {
    f = new Float32Array(FIELD * FIELD);
    for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) f[y * FIELD + x] = fbmTileable(x / FIELD, y / FIELD, 6, 4, seed);
    fields.set(seed, f);
  }
  return f;
}

/** Noise at `x`, `y` where the field repeats every `span` metres; `span` must divide the surface's size */
function noise(x: number, y: number, span: number, seed = 1): number {
  const f = field(seed);
  const u = (x / span) * FIELD;
  const v = (y / span) * FIELD;
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const fx = u - x0;
  const fy = v - y0;
  const i = (a: number, b: number) => f[(((b % FIELD) + FIELD) % FIELD) * FIELD + (((a % FIELD) + FIELD) % FIELD)];
  return (i(x0, y0) * (1 - fx) + i(x0 + 1, y0) * fx) * (1 - fy) + (i(x0, y0 + 1) * (1 - fx) + i(x0 + 1, y0 + 1) * fx) * fy;
}

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const step = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Distance to the nearest joint of a grid of `w` by `h` cells, and which cell this is. `shift` offsets every other row. */
function cell(x: number, y: number, w: number, h: number, shift = 0): { d: number; col: number; row: number; u: number; v: number } {
  const row = Math.floor(y / h);
  const sx = x + (row % 2) * shift * w;
  const col = Math.floor(sx / w);
  const u = sx - col * w;
  const v = y - row * h;
  return { d: Math.min(u, w - u, v, h - v), col, row, u, v };
}

const set = (o: Px, hex: number, k = 1): void => {
  o.r = clamp((((hex >> 16) & 255) / 255) * k);
  o.g = clamp((((hex >> 8) & 255) / 255) * k);
  o.b = clamp(((hex & 255) / 255) * k);
};
const toward = (o: Px, hex: number, t: number): void => {
  o.r = mix(o.r, ((hex >> 16) & 255) / 255, t);
  o.g = mix(o.g, ((hex >> 8) & 255) / 255, t);
  o.b = mix(o.b, (hex & 255) / 255, t);
};

// ------------------------------------------------------------------ the catalogue

const RECIPES = {
  /** Two-tone linoleum tiles, worn pale where people walked, edges lifting here and there */
  lino: {
    size: 4,
    px: 1024,
    bump: 1.6,
    at(x, y, o) {
      const c = cell(x, y, 0.5, 0.5);
      const wrap = (n: number) => ((n % 8) + 8) % 8;
      const id = hash2(wrap(c.col), wrap(c.row), 7);
      const cloud = noise(x, y, 4, 1);
      const fine = noise(x, y, 0.5, 2);
      set(o, (c.col + c.row) % 2 === 0 ? 0xb3a88f : 0x6d7d74, 0.92 + id * 0.14 + (fine - 0.5) * 0.16);
      // Terrazzo flecks
      if (noise(x, y, 1, 5) > 0.63) toward(o, id > 0.5 ? 0xd8d0bc : 0x4a4f49, 0.35);
      const worn = step(0.5, 0.72, cloud);
      toward(o, 0xa59c88, worn * 0.4);
      const joint = 1 - step(0.002, 0.007, c.d);
      toward(o, 0x2d2a26, joint * 0.8);
      const lift = id > 0.9 ? (c.u / 0.5) * 0.25 : 0;
      o.h = 0.6 + lift - joint * 0.5 + (fine - 0.5) * 0.05 - worn * 0.05;
      o.rough = 0.36 + worn * 0.26 + joint * 0.4 + (fine - 0.5) * 0.12;
    },
  },
  /** Narrow boards, end joints staggered, screws in the ends */
  boards: {
    size: 3.6,
    px: 1024,
    bump: 2.2,
    at(x, y, o) {
      const w = 0.15;
      const board = Math.floor(x / w);
      const u = x - board * w;
      const id = hash2(((board % 24) + 24) % 24, 3, 11);
      const len = 1.8;
      const yy = y + Math.floor(id * 6) * 0.3;
      const piece = Math.floor(yy / len);
      const v = yy - piece * len;
      const tone = hash2(((board % 24) + 24) % 24, ((piece % 2) + 2) % 2, 19);
      const grain = noise(x * 6 + tone * 3.6, y * 0.5, 3.6, 3);
      const cloud = noise(x, y, 3.6, 1);
      set(o, 0x7a5638, 0.72 + tone * 0.42 + (grain - 0.5) * 0.5);
      toward(o, 0x9a8468, step(0.52, 0.75, cloud) * 0.45);
      const gap = 1 - step(0.002, 0.006, Math.min(u, w - u, v, len - v));
      toward(o, 0x17100a, gap * 0.92);
      const screw = Math.min(Math.hypot(u - 0.03, v - 0.05), Math.hypot(u - w + 0.03, v - 0.05), Math.hypot(u - 0.03, v - len + 0.05), Math.hypot(u - w + 0.03, v - len + 0.05));
      if (screw < 0.007) toward(o, 0x3a3835, 0.8);
      o.h = 0.7 - gap * 0.6 + (grain - 0.5) * 0.18 + (tone - 0.5) * 0.06;
      o.rough = 0.55 + (grain - 0.5) * 0.3 + gap * 0.3 - step(0.52, 0.75, cloud) * 0.08;
    },
  },
  /** Ship's deck plate: raised lozenges, worn flat in the middle of the way, weld seams every 1.6 m */
  tread: {
    size: 3.2,
    px: 1024,
    bump: 2.6,
    at(x, y, o) {
      const c = cell(x, y, 1.6, 1.6);
      const wrap = (n: number) => ((n % 2) + 2) % 2;
      const id = hash2(wrap(c.col), wrap(c.row), 5);
      const q = 0.08;
      const gx = Math.floor(x / q);
      const gy = Math.floor(y / q);
      const lx = x - (gx + 0.5) * q;
      const ly = y - (gy + 0.5) * q;
      const flip = (gx + gy) % 2 === 0 ? 1 : -1;
      const a = (lx + ly * flip) * 0.707;
      const b = (ly - lx * flip) * 0.707;
      const lozenge = 1 - step(0.7, 1, Math.hypot(a / 0.034, b / 0.009));
      const cloud = noise(x, y, 3.2, 1);
      const fine = noise(x, y, 0.4, 2);
      const worn = step(0.48, 0.7, cloud);
      const seam = 1 - step(0.006, 0.02, c.d);
      const bead = seam * (0.6 + 0.4 * Math.sin((c.u + c.v) * 260));
      const edge = step(0.03, 0.05, c.d);
      set(o, 0x7f8482, 0.86 + id * 0.16 + (fine - 0.5) * 0.18);
      toward(o, 0xb4b6b2, lozenge * edge * (0.25 + worn * 0.4));
      toward(o, 0x4b3524, step(0.6, 0.78, noise(x, y, 1.6, 4)) * 0.4);
      toward(o, 0x3a3c3c, seam * 0.5);
      o.h = 0.45 + lozenge * edge * (0.4 - worn * 0.18) + bead * 0.3 + (fine - 0.5) * 0.05;
      o.rough = 0.52 - lozenge * worn * 0.2 + (cloud - 0.5) * 0.24;
    },
  },
} satisfies Record<string, Recipe>;

export type SurfaceName = keyof typeof RECIPES;
export const SURFACE_NAMES = Object.keys(RECIPES) as SurfaceName[];

const made = new Map<SurfaceName, Surface>();

/** Paints a surface, or hands out the one it painted before */
export function surface(name: SurfaceName): Surface {
  const old = made.get(name);
  if (old) return old;
  const { size, px, bump, at }: Recipe = RECIPES[name];
  const color = new Uint8ClampedArray(px * px * 4);
  const rough = new Uint8Array(px * px * 4);
  const height = new Float32Array(px * px);
  const o: Px = { r: 0, g: 0, b: 0, h: 0, rough: 0 };
  for (let y = 0; y < px; y++) {
    for (let x = 0; x < px; x++) {
      at(((x + 0.5) / px) * size, ((y + 0.5) / px) * size, o);
      const i = (y * px + x) * 4;
      color[i] = o.r * 255;
      color[i + 1] = o.g * 255;
      color[i + 2] = o.b * 255;
      color[i + 3] = 255;
      rough[i + 1] = clamp(o.rough) * 255;
      rough[i + 3] = 255;
      height[y * px + x] = o.h;
    }
  }
  const normal = new Uint8Array(px * px * 4);
  const k = (bump * px) / 512;
  for (let y = 0; y < px; y++) {
    const up = ((y + px - 1) % px) * px;
    const down = ((y + 1) % px) * px;
    for (let x = 0; x < px; x++) {
      const dx = (height[y * px + ((x + 1) % px)] - height[y * px + ((x + px - 1) % px)]) * k;
      const dy = (height[down + x] - height[up + x]) * k;
      const l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * px + x) * 4;
      normal[i] = (-dx * l * 0.5 + 0.5) * 255;
      normal[i + 1] = (-dy * l * 0.5 + 0.5) * 255;
      normal[i + 2] = (l * 0.5 + 0.5) * 255;
      normal[i + 3] = 255;
    }
  }
  const tex = (data: Uint8Array | Uint8ClampedArray, srgb: boolean): THREE.DataTexture => {
    const t = new THREE.DataTexture(data as Uint8Array, px, px, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const s: Surface = { map: tex(color, true), normalMap: tex(normal, false), roughnessMap: tex(rough, false), size };
  made.set(name, s);
  return s;
}

/** Puts a surface on a material whose UVs run at one unit per `uvSize` metres */
export function applySurface(mat: THREE.MeshStandardMaterial, look: SurfaceLook, uvSize: number, track: (t: THREE.Texture) => void): void {
  const s = surface(look.name);
  const k = uvSize / (s.size * (look.scale ?? 1));
  const own = (t: THREE.Texture): THREE.Texture => {
    const c = t.clone();
    c.repeat.set(k, k);
    c.rotation = ((look.turn ?? 0) * Math.PI) / 180;
    c.needsUpdate = true;
    track(c);
    return c;
  };
  mat.map = own(s.map);
  mat.normalMap = own(s.normalMap);
  mat.roughnessMap = own(s.roughnessMap);
  mat.color.set(look.tint ?? 0xffffff);
  mat.roughness = look.rough ?? 1;
  mat.metalness = look.metal ?? 0.05;
}
