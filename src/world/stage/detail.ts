import * as THREE from 'three';

/**
 * Close-up surface detail for everything the stage workshop makes: one small tileable patch per kind of
 * matter, in a texture array. RG = normal, B = height (0.5 = flat), A = where wear bites first.
 */
export const DETAIL_KINDS = ['paint', 'steel', 'cast', 'plastic', 'rubber', 'cloth', 'wood', 'leather', 'paper', 'smooth', 'stone', 'flesh', 'leaf', 'soil'] as const;
export type DetailKind = (typeof DETAIL_KINDS)[number];

const N = 256;

/** Tileable lattice of random numbers */
class Lattice {
  private readonly v: Float32Array;
  constructor(
    private readonly px: number,
    private readonly py: number,
    seed: number
  ) {
    this.v = new Float32Array(px * py);
    let s = (seed * 48271 + 11) % 2147483647;
    for (let i = 0; i < this.v.length; i++) {
      s = (s * 16807) % 2147483647;
      this.v[i] = s / 2147483647;
    }
  }
  /** Smooth noise 0..1; `x`, `y` in 0..1 over the tile */
  at(x: number, y: number): number {
    const fx = x * this.px;
    const fy = y * this.py;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    let u = fx - i;
    let w = fy - j;
    u = u * u * (3 - 2 * u);
    w = w * w * (3 - 2 * w);
    const c0 = ((i % this.px) + this.px) % this.px;
    const c1 = (c0 + 1) % this.px;
    const r0 = (((j % this.py) + this.py) % this.py) * this.px;
    const r1 = ((((j + 1) % this.py) + this.py) % this.py) * this.px;
    const a = this.v[r0 + c0] + (this.v[r0 + c1] - this.v[r0 + c0]) * u;
    const b = this.v[r1 + c0] + (this.v[r1 + c1] - this.v[r1 + c0]) * u;
    return a + (b - a) * w;
  }
}

/** Distance to the nearest and second nearest of a set of tiled points, in tile units */
function cells(count: number, seed: number): (x: number, y: number) => [number, number] {
  const g = Math.round(Math.sqrt(count));
  const jx = new Lattice(g, g, seed);
  const jy = new Lattice(g, g, seed + 5);
  const pts: Array<[number, number]> = [];
  for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) pts.push([i + jx.at(i / g, j / g), j + jy.at(i / g, j / g)]);
  return (x, y) => {
    const fx = x * g;
    const fy = y * g;
    const ci = Math.floor(fx);
    const cj = Math.floor(fy);
    let a = 9;
    let b = 9;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const i = (ci + di + g) % g;
        const j = (cj + dj + g) % g;
        const p = pts[j * g + i];
        const d = Math.hypot(p[0] - i + ci + di - fx, p[1] - j + cj + dj - fy);
        if (d < a) {
          b = a;
          a = d;
        } else if (d < b) b = d;
      }
    }
    return [a, b];
  };
}

type Field = (x: number, y: number) => [height: number, wear: number];

function fields(): Record<DetailKind, { field: Field; bump: number }> {
  const l = (p: number, s: number, q = p) => new Lattice(p, q, s);
  const n4 = l(4, 1);
  const n9 = l(9, 2);
  const n21 = l(21, 3);
  const n64 = l(64, 4);
  const n128 = l(128, 5);
  const streak = l(6, 6, 128);
  const streak2 = l(3, 7, 61);
  const grainX = l(5, 8, 40);
  const grainFine = l(12, 9, 128);
  const pits = cells(196, 10);
  const lumps = cells(49, 11);
  const hide = cells(400, 12);
  const clods = cells(120, 13);
  const scratchA = l(3, 14, 90);
  const scratchB = l(90, 15, 4);
  const fbm = (x: number, y: number) => n4.at(x, y) * 0.5 + n9.at(x, y) * 0.28 + n21.at(x, y) * 0.22;
  /** Thin lines where stretched noise crosses its middle */
  const scratch = (x: number, y: number) => {
    const a = 1 - Math.min(1, Math.abs(scratchA.at(x + y, y) - 0.5) * 30);
    const b = 1 - Math.min(1, Math.abs(scratchB.at(x, y) - 0.5) * 34);
    return Math.max(a * (n9.at(x, y) > 0.52 ? 1 : 0), b * (n9.at(y, x) > 0.58 ? 1 : 0));
  };
  return {
    paint: { bump: 0.5, field: (x, y) => [0.5 + (n64.at(x, y) - 0.5) * 0.16 + (n21.at(x, y) - 0.5) * 0.12 - scratch(x, y) * 0.16, Math.min(1, fbm(x, y) * 0.75 + scratch(x, y) * 0.5)] },
    steel: { bump: 0.4, field: (x, y) => [0.5 + (streak.at(x, y) - 0.5) * 0.4 + (streak2.at(x, y) - 0.5) * 0.2 - scratch(y, x) * 0.12, fbm(x, y)] },
    cast: { bump: 1.5, field: (x, y) => { const [d] = pits(x, y); return [0.55 + (n64.at(x, y) - 0.5) * 0.3 + (n21.at(x, y) - 0.5) * 0.35 - Math.max(0, 0.22 - d) * 1.1, fbm(x, y)]; } },
    plastic: { bump: 0.45, field: (x, y) => [0.5 + (n128.at(x, y) - 0.5) * 0.35, fbm(x, y) * 0.8 + scratch(x, y) * 0.35] },
    rubber: { bump: 0.7, field: (x, y) => [0.5 + (n128.at(x, y) - 0.5) * 0.3 + (n64.at(x, y) - 0.5) * 0.25, fbm(x, y)] },
    cloth: {
      bump: 1.6,
      field: (x, y) => {
        const u = x * 40;
        const v = y * 40;
        const over = (Math.floor(u) + Math.floor(v)) % 2 === 0;
        const a = Math.sin((u % 1) * Math.PI);
        const b = Math.sin((v % 1) * Math.PI);
        return [0.24 + (over ? a : b) * 0.42 + (n64.at(x, y) - 0.5) * 0.3 + (n9.at(x, y) - 0.5) * 0.2, fbm(x, y)];
      },
    },
    wood: {
      bump: 0.8,
      field: (x, y) => {
        const bend = n4.at(x, y) * 0.16 + n9.at(x, y) * 0.03;
        const rings = Math.sin((y + bend) * Math.PI * 2 * 9);
        return [0.5 + rings * 0.16 + (grainX.at(x, y) - 0.5) * 0.25 + (grainFine.at(x, y) - 0.5) * 0.4, fbm(x, y)];
      },
    },
    leather: { bump: 1.3, field: (x, y) => { const [a, b] = hide(x, y); return [0.3 + Math.min(0.4, (b - a) * 0.9) + (n9.at(x, y) - 0.5) * 0.2, fbm(x, y)]; } },
    paper: { bump: 0.5, field: (x, y) => [0.5 + (n128.at(x, y) - 0.5) * 0.28 + (n21.at(x, y) - 0.5) * 0.2 + (streak2.at(x, y) - 0.5) * 0.1, fbm(x, y)] },
    smooth: { bump: 0.12, field: (x, y) => [0.5 + (n9.at(x, y) - 0.5) * 0.06, fbm(x, y) * 0.6 + scratch(x, y) * 0.3] },
    stone: { bump: 1.2, field: (x, y) => [0.5 + (fbm(x, y) - 0.5) * 0.5 + (n64.at(x, y) - 0.5) * 0.35, fbm(y, x)] },
    flesh: { bump: 2.2, field: (x, y) => { const [a, b] = lumps(x, y); return [0.25 + Math.min(0.6, (b - a) * 0.85) + (n21.at(x, y) - 0.5) * 0.25 + (n64.at(x, y) - 0.5) * 0.08, fbm(x, y)]; } },
    leaf: {
      bump: 1.1,
      field: (x, y) => {
        const mid = Math.abs(x - 0.5) * 2;
        const vein = Math.abs((((y + mid * 0.35) * 9) % 1) - 0.5) * 2;
        return [0.5 + Math.min(mid * 5, 1) * 0.14 + Math.min(1, vein * 3) * 0.16 + (n21.at(x, y) - 0.5) * 0.2, fbm(x, y)];
      },
    },
    soil: { bump: 2.4, field: (x, y) => { const [d] = clods(x, y); return [0.7 - d * 0.55 + (n64.at(x, y) - 0.5) * 0.3 + (n21.at(x, y) - 0.5) * 0.2, fbm(x, y)]; } },
  };
}

let shared: THREE.DataArrayTexture | null = null;

/** Built once and kept: every map uses the same patches */
export function detailTexture(): THREE.DataArrayTexture {
  if (shared) return shared;
  const defs = fields();
  const data = new Uint8Array(N * N * 4 * DETAIL_KINDS.length);
  const h = new Float32Array(N * N);
  DETAIL_KINDS.forEach((kind, layer) => {
    const { field, bump } = defs[kind];
    const at = layer * N * N * 4;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const [height, wear] = field(x / N, y / N);
        h[y * N + x] = height;
        data[at + (y * N + x) * 4 + 3] = Math.max(0, Math.min(255, wear * 255));
      }
    }
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        const dx = (h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]) * bump * 2.4;
        const dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * bump * 2.4;
        const l = Math.hypot(dx, dy, 1);
        data[at + i * 4] = 127.5 + (-dx / l) * 127.5;
        data[at + i * 4 + 1] = 127.5 + (-dy / l) * 127.5;
        data[at + i * 4 + 2] = Math.max(0, Math.min(255, h[i] * 255));
      }
    }
  });
  const tex = new THREE.DataArrayTexture(data, N, N, DETAIL_KINDS.length);
  tex.format = THREE.RGBAFormat;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  shared = tex;
  return tex;
}
