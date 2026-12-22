import * as THREE from 'three';
import {
  type PBRTextureSet,
  buildNormalFromHeight,
  clampByte,
  configureTexture,
  createCanvas,
  fbmTileable,
  hash2,
  smoothstep,
} from './textures';

/** Tileable noise computed small and read back with bilinear filtering, so large maps stay cheap */
function noiseField(res: number, freq: number, octaves: number, seed: number): (u: number, v: number) => number {
  const data = new Float32Array(res * res);
  for (let y = 0; y < res; y++) {
    for (let x = 0; x < res; x++) data[y * res + x] = fbmTileable(x / res, y / res, freq, octaves, seed);
  }
  return (u, v) => {
    const x = u * res;
    const y = v * res;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const a = (y0 % res) * res;
    const b = ((y0 + 1) % res) * res;
    const c = x0 % res;
    const d = (x0 + 1) % res;
    return (data[a + c] * (1 - fx) + data[a + d] * fx) * (1 - fy) + (data[b + c] * (1 - fx) + data[b + d] * fx) * fy;
  };
}

interface Texel {
  height: number;
  shade: number;
  rough: number;
  warm?: number;
}

function paint(size: number, normalStrength: number, repeat: number, texel: (u: number, v: number) => Texel): PBRTextureSet {
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const t = texel(x / size, y / size);
      const i = y * size + x;
      const p = i * 4;
      const warm = t.warm ?? 0;
      h[i] = t.height;
      mapImg.data[p] = clampByte(t.shade * (0.97 + warm * 0.5));
      mapImg.data[p + 1] = clampByte(t.shade * (0.99 + warm * 0.06));
      mapImg.data[p + 2] = clampByte(t.shade * (1.03 - warm * 0.42));
      mapImg.data[p + 3] = 255;
      const rv = clampByte(Math.max(0.05, Math.min(1, t.rough)) * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  const set = {
    map: configureTexture(cMap, repeat, repeat, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, normalStrength), repeat, repeat, false),
    roughnessMap: configureTexture(cRough, repeat, repeat, false),
  };
  for (const t of Object.values(set)) t.anisotropy = 8;
  return set;
}

/** Plates as [u, v, width, height, style] in quarters of the tile */
type Plate = [number, number, number, number, 'smooth' | 'tread' | 'slot' | 'hatch'];

const DECK_LAYOUT: Plate[] = [
  [0, 0, 2, 1, 'smooth'],
  [2, 0, 1, 2, 'tread'],
  [3, 0, 1, 1, 'slot'],
  [0, 1, 1, 2, 'smooth'],
  [1, 1, 1, 1, 'hatch'],
  [3, 1, 1, 1, 'smooth'],
  [1, 2, 2, 1, 'smooth'],
  [3, 2, 1, 2, 'tread'],
  [0, 3, 1, 1, 'slot'],
  [1, 3, 2, 1, 'smooth'],
];

export function makeDeckPlate(): PBRTextureSet {
  const grain = noiseField(256, 24, 3, 31);
  const wear = noiseField(256, 5, 4, 71);
  const scuff = noiseField(256, 40, 2, 131);
  const owner = new Int8Array(16);
  DECK_LAYOUT.forEach(([c, r, w, h], i) => {
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) owner[y * 4 + x] = i;
  });
  return paint(1024, 2.6, 0.5, (u, v) => {
    const px = u * 4;
    const py = v * 4;
    const idx = owner[Math.floor(py) * 4 + Math.floor(px)];
    const [c, r, w, h, style] = DECK_LAYOUT[idx];
    const dx = Math.min(px - c, c + w - px);
    const dy = Math.min(py - r, r + h - py);
    const edge = Math.min(dx, dy);
    const plate = smoothstep(Math.min(1, Math.max(0, (edge - 0.008) / 0.022)));
    const id = hash2(idx, 7, 419);
    const g = grain(u, v);
    const n = wear(u, v);

    let height = 0.6 * plate + g * 0.035;
    let shade = 92 + (id - 0.5) * 22 + (g - 0.5) * 16 + (n - 0.5) * 34;
    let rough = 0.52 + (n - 0.5) * 0.34 + (g - 0.5) * 0.12;

    // Worn bright edges where boots and claws catch the plate
    const lip = Math.max(0, 1 - Math.abs(edge - 0.034) / 0.02) * (0.35 + n * 0.9);
    shade += lip * 34;
    rough -= lip * 0.14;

    if (style === 'tread' && edge > 0.085) {
      // Raised lozenges in alternating directions
      const tx = px * 11;
      const ty = py * 11;
      const flip = (Math.floor(tx) + Math.floor(ty)) % 2 === 0 ? 1 : -1;
      const ux = (tx % 1) - 0.5;
      const uy = (ty % 1) - 0.5;
      const a = (ux + uy * flip) * 0.7071;
      const b = (uy - ux * flip) * 0.7071;
      const d = Math.hypot(a / 0.42, b / 0.13);
      if (d < 1) {
        const k = 1 - d * d;
        height += 0.2 * k;
        shade += 22 * k;
        rough -= 0.12 * k;
      }
    } else if (style === 'slot' && edge > 0.16) {
      const s = (py * 9) % 1;
      const open = Math.min(1, Math.max(0, (0.24 - Math.abs(s - 0.5)) / 0.05));
      height -= 0.42 * open;
      shade *= 1 - 0.78 * open;
      rough += 0.25 * open;
    } else if (style === 'hatch' && edge > 0.1) {
      const cx = px - c - w / 2;
      const cy = py - r - h / 2;
      const q = Math.max(Math.abs(cx), Math.abs(cy));
      const ring = Math.max(0, 1 - Math.abs(q - 0.33) / 0.014);
      height -= ring * 0.35;
      shade *= 1 - ring * 0.6;
      const grip = Math.hypot(cx * 0.45, cy - 0.2) < 0.045 ? 1 : 0;
      height -= grip * 0.3;
      shade *= 1 - grip * 0.55;
    }

    // Countersunk corner bolts
    const bolt = Math.hypot(dx - 0.062, dy - 0.062);
    if (bolt < 0.021) {
      height += 0.14 * (1 - bolt / 0.021);
      shade += 26;
    } else if (bolt < 0.027) shade *= 0.6;

    const scratch = scuff(u, (v * 0.12) % 1);
    if (scratch > 0.7) shade += (scratch - 0.7) * 90 * plate;
    const rust = n > 0.62 ? (n - 0.62) * 2.2 * (1 - Math.min(1, edge / 0.18)) : 0;

    return { height, shade: shade * (0.3 + 0.7 * plate), rough: rough + (1 - plate) * 0.3 + rust * 0.4, warm: Math.min(1, rust * 1.6) };
  });
}

export function makeDeckGrate(): PBRTextureSet {
  const wear = noiseField(128, 6, 3, 91);
  return paint(512, 3.0, 1, (u, v) => {
    const n = wear(u, v);
    const frame = Math.min(u, 1 - u, v, 1 - v);
    if (frame < 0.05) {
      const k = smoothstep(Math.min(1, frame / 0.012));
      const mid = Math.min((u * 4) % 1, 1 - ((u * 4) % 1), (v * 4) % 1, 1 - ((v * 4) % 1));
      const bolt = frame > 0.016 && frame < 0.034 && mid < 0.03;
      return { height: 0.75 * k + (bolt ? 0.12 : 0), shade: (82 + n * 34 + (bolt ? 26 : 0)) * (0.35 + 0.65 * k), rough: 0.44 + n * 0.28 };
    }
    // Load bars one way, thin twisted cross rods the other
    const gu = Math.abs(((u * 24) % 1) - 0.5);
    const gv = Math.abs(((v * 7) % 1) - 0.5);
    const bar = Math.min(1, Math.max(0, (0.2 - gu) / 0.07));
    const rod = Math.min(1, Math.max(0, (0.07 - gv) / 0.025));
    const metal = Math.max(bar, rod * 0.82);
    const rust = n > 0.64 ? (n - 0.64) * 2 : 0;
    return {
      height: metal * 0.8,
      shade: 9 + metal * (74 + n * 40),
      rough: 0.86 - metal * (0.46 - n * 0.24) + rust * 0.2,
      warm: metal * Math.min(1, rust),
    };
  });
}

export function makeDeckClean(): PBRTextureSet {
  const cloud = noiseField(256, 4, 4, 51);
  const grain = noiseField(256, 48, 2, 57);
  return paint(1024, 1.9, 0.5, (u, v) => {
    // Running bond of long composite panels
    const row = Math.floor(v * 4);
    const su = (u + (row % 2) * 0.25) % 1;
    const col = Math.floor(su * 2);
    const dx = Math.min((su * 2) % 1, 1 - ((su * 2) % 1)) * 2;
    const dy = Math.min((v * 4) % 1, 1 - ((v * 4) % 1));
    const edge = Math.min(dx, dy);
    const plate = smoothstep(Math.min(1, Math.max(0, (edge - 0.012) / 0.02)));
    const id = hash2(col, row, 613);
    const n = cloud(u, v);
    const g = grain(u, v);
    const inset = id > 0.7 && edge > 0.12 && edge < 0.128 ? 1 : 0;
    const cap = Math.hypot(dx - 0.09, dy - 0.09) < 0.02 ? 1 : 0;
    return {
      height: 0.5 * plate - inset * 0.2 - cap * 0.1 + g * 0.012,
      shade: (142 + (id - 0.5) * 26 + (n - 0.5) * 30 + (g - 0.5) * 8 - inset * 60 - cap * 46) * (0.34 + 0.66 * plate),
      rough: 0.3 + n * 0.3 + (1 - plate) * 0.4,
    };
  });
}

export function makeNoiseTexture(): THREE.DataTexture {
  const res = 256;
  const data = new Uint8Array(res * res * 4);
  const fields: Array<[number, number, number]> = [
    [4, 5, 11],
    [7, 4, 211],
    [16, 4, 401],
    [32, 3, 601],
  ];
  fields.forEach(([freq, octaves, seed], ch) => {
    for (let y = 0; y < res; y++) {
      for (let x = 0; x < res; x++) {
        data[(y * res + x) * 4 + ch] = Math.round(fbmTileable(x / res, y / res, freq, octaves, seed) * 255);
      }
    }
  });
  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
