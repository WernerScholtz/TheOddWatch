import * as THREE from 'three';
import { makeDeckClean, makeDeckGrate, makeDeckPlate, makeNoiseTexture } from './deckTextures';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface TextureLibrary {
  dungeonStone: PBRTextureSet;
  gratedSteel: PBRTextureSet;
  barricadeArmor: PBRTextureSet;
  obsidianChitin: PBRTextureSet;
  paleBioFlesh: PBRTextureSet;
  squidMantle: PBRTextureSet;
  acidSac: PBRTextureSet;
  juggernautCarapace: PBRTextureSet;
  matriarchCrest: PBRTextureSet;
  eggSacMembrane: PBRTextureSet;
  biomassFloor: PBRTextureSet;
  wallStone: PBRTextureSet;
  hullPanel: PBRTextureSet;
  sciFiCeilingPanel: PBRTextureSet;
  sciFiRibMetal: PBRTextureSet;
  frostCrystal: PBRTextureSet;
  hazardTrim: THREE.CanvasTexture;
  particleSoft: THREE.CanvasTexture;
  splatDecal: THREE.CanvasTexture;
  bulletMark: THREE.CanvasTexture;
  scorchBurn: THREE.CanvasTexture;
  emberGlow: THREE.CanvasTexture;
  emberBed: THREE.CanvasTexture;
  plasmaSplash: THREE.CanvasTexture;
  frostRime: THREE.CanvasTexture;
  slashMark: THREE.CanvasTexture;
  voidCrater: THREE.CanvasTexture;
  acidSplash: THREE.CanvasTexture;
  impactRing: THREE.CanvasTexture;
  flamePuff: THREE.CanvasTexture;
  shockRing: THREE.CanvasTexture;
  /** Large armour deck plates with tread inserts and bolts; one repeat = 2 tiles */
  deckPlate: PBRTextureSet;
  /** Walkway grating in a welded frame; one repeat = 1 tile */
  deckGrate: PBRTextureSet;
  /** Smooth clean-room panels; one repeat = 2 tiles */
  deckClean: PBRTextureSet;
  /** Four independent tileable noise fields for world-space grime, wetness and resin */
  noise: THREE.DataTexture;
}

export function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function tileableValueNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smoothstep(x - xi);
  const yf = smoothstep(y - yi);

  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;

  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x1, y0, seed);
  const v01 = hash2(x0, y1, seed);
  const v11 = hash2(x1, y1, seed);

  const vx0 = v00 + (v10 - v00) * xf;
  const vx1 = v01 + (v11 - v01) * xf;
  return vx0 + (vx1 - vx0) * yf;
}

export function fbmTileable(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += tileableValueNoise(u * freq, v * freq, freq, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

export function worleyTileable(u: number, v: number, cells: number, seed: number): { d1: number; d2: number } {
  const x = u * cells;
  const y = v * cells;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ((xi + dx) % cells + cells) % cells;
      const cy = ((yi + dy) % cells + cells) % cells;
      const px = xi + dx + hash2(cx, cy, seed);
      const py = yi + dy + hash2(cx, cy, seed + 97);
      const dist = Math.hypot(px - x, py - y);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  return { d1, d2 };
}

function makeSciFiCeilingPanel(): PBRTextureSet {
  const size = 512;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const h = new Float32Array(size * size);

  const roundRectDist = (px: number, py: number, cx: number, cy: number, hw: number, hh: number, r: number) => {
    const qx = Math.abs(px - cx) - (hw - r);
    const qy = Math.abs(py - cy) - (hh - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // 2x2 primary coffered bulkhead bays per tile
      const cellU = (u * 2) % 1;
      const cellV = (v * 2) % 1;
      const cellId = hash2(Math.floor(u * 2), Math.floor(v * 2), 811);

      // Outer structural seam frame
      const outerEdge = Math.min(cellU, 1 - cellU, cellV, 1 - cellV);
      const outerSeam = outerEdge < 0.022 ? 0.0 : smoothstep(Math.min(1, (outerEdge - 0.022) / 0.028));

      // Main recessed rounded-rectangle coffer pocket (matching the reference cabin hull!)
      const dOuter = roundRectDist(cellU, cellV, 0.5, 0.5, 0.42, 0.40, 0.085);
      const dInner = roundRectDist(cellU, cellV, 0.5, 0.5, 0.34, 0.31, 0.065);
      // Secondary twin sub-panel split inside alternating bays
      const isSplit = Math.floor(u * 2) === Math.floor(v * 2);
      const subBar = isSplit && Math.abs(cellU - 0.5) < 0.042 && dOuter < 0 ? 1 : 0;

      // Height profile: raised frame rim -> beveled drop -> recessed armor plate
      let hv = 0.78 * outerSeam + 0.12 * (1 - outerSeam);
      if (dOuter < 0) {
        const bevel = Math.min(1, -dOuter / 0.042);
        hv = 0.78 + (0.36 - 0.78) * smoothstep(bevel);
      }
      if (dInner < 0) {
        const bevel2 = Math.min(1, -dInner / 0.026);
        hv = 0.36 + (0.50 - 0.36) * smoothstep(bevel2);
      }
      if (subBar > 0) {
        hv = Math.max(hv, 0.70);
      }

      // Corner rivets along raised frame collar
      let rivet = 0;
      for (const rx of [0.09, 0.91]) {
        for (const ry of [0.09, 0.91]) {
          const rd = Math.hypot(cellU - rx, cellV - ry);
          if (rd < 0.018) rivet = Math.max(rivet, 1 - rd / 0.018);
        }
      }
      hv += rivet * 0.14;

      // Micro panel vents along top/bottom edge of recessed inner plate
      let vent = 0;
      if (Math.abs(cellV - 0.14) < 0.026 && cellU > 0.32 && cellU < 0.68) {
        const slot = (cellU * 26) % 1;
        if (slot < 0.45) vent = 1;
      }
      hv -= vent * 0.24;

      const wear = fbmTileable(u, v, 8, 3, 913);
      const fine = fbmTileable(u, v, 24, 2, 929);
      hv += (wear - 0.5) * 0.06 + (fine - 0.5) * 0.025;
      h[y * size + x] = hv;

      // Clean industrial slate-grey metallic hull (reads crisply under skylight bounce!)
      const edgeHighlight = outerEdge >= 0.022 && outerEdge < 0.065 ? 10 : 0;
      const shade =
        (46 + cellId * 12 + wear * 24 + fine * 6 + edgeHighlight + rivet * 18) *
        (0.42 + 0.58 * outerSeam) *
        (1 - vent * 0.58);
      const recessAO = dOuter < 0 && dInner > 0 ? 0.76 : dInner < 0 ? 0.90 : 1.0;

      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(shade * recessAO * 0.92);
      mapImg.data[p + 1] = clampByte(shade * recessAO * 0.98);
      mapImg.data[p + 2] = clampByte(shade * recessAO * 1.08);
      mapImg.data[p + 3] = 255;

      // Painted composite metal: satin-matte center, smoother specular bevel edges
      const rimShininess = dOuter < 0 && dOuter > -0.05 ? 0.18 : 0;
      const rough = Math.max(
        0.24,
        Math.min(0.88, 0.62 - wear * 0.16 - rimShininess + (1 - outerSeam) * 0.22 + vent * 0.2)
      );
      const rv = clampByte(rough * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  return {
    map: configureTexture(cMap, 1, 1, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 4.2), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
}

function makeSciFiRibMetal(): PBRTextureSet {
  const size = 256;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const h = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const seam = Math.min((v * 4) % 1, 1 - ((v * 4) % 1)) < 0.045 ? 0 : 1;
      const groove = Math.abs(u - 0.5) < 0.06 ? 0.35 : 0;
      const brushed = fbmTileable(u * 2, v * 0.5, 16, 2, 641);
      const wear = fbmTileable(u, v, 6, 3, 647);
      const bolt =
        (Math.abs(u - 0.16) < 0.032 || Math.abs(u - 0.84) < 0.032) &&
        Math.abs(((v * 4) % 1) - 0.5) < 0.05
          ? 1
          : 0;
      h[y * size + x] = seam * (0.72 - groove + brushed * 0.08 + bolt * 0.18);

      const lum = (38 + wear * 20 + brushed * 10 + bolt * 20) * (0.52 + 0.48 * seam) * (1 - groove * 0.35);
      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(lum * 0.92);
      mapImg.data[p + 1] = clampByte(lum * 0.99);
      mapImg.data[p + 2] = clampByte(lum * 1.1);
      mapImg.data[p + 3] = 255;

      const rv = clampByte((0.40 + wear * 0.24 - brushed * 0.08 + (1 - seam) * 0.28) * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  return {
    map: configureTexture(cMap, 1, 1, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 3.0), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
}

export function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function configureTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function buildNormalFromHeight(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const idx = (x: number, y: number) => (((y + size) % size) * size + ((x + size) % size));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = height[idx(x - 1, y)];
      const hR = height[idx(x + 1, y)];
      const hU = height[idx(x, y - 1)];
      const hD = height[idx(x, y + 1)];
      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const p = (y * size + x) * 4;
      data[p] = clampByte((dx * invLen * 0.5 + 0.5) * 255);
      data[p + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      data[p + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeDungeonStone(): PBRTextureSet {
  const size = 512;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const h = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const row = Math.floor(v * 4);
      const uShift = (u + (row % 2) * 0.125) % 1;
      const fu = (uShift * 4) % 1;
      const fv = (v * 4) % 1;
      const edgeU = Math.min(fu, 1 - fu);
      const edgeV = Math.min(fv, 1 - fv);
      const bevel = Math.min(1, Math.min(edgeU, edgeV) / 0.055);
      const m = bevel < 0.35 ? 0 : smoothstep((bevel - 0.35) / 0.65);

      const n1 = fbmTileable(u, v, 8, 4, 11);
      const n2 = fbmTileable(u, v, 24, 3, 77);
      const puddle = fbmTileable(u, v, 3, 3, 203);
      const crack = worleyTileable(u, v, 5, 405);
      const crackLine = Math.max(0, 1 - (crack.d2 - crack.d1) * 24);
      const tileIdHash = hash2(Math.floor(uShift * 4), row, 919);

      h[y * size + x] = m * (0.55 + n1 * 0.25 + n2 * 0.12 - crackLine * 0.22 + tileIdHash * 0.08);

      const wetFactor = puddle > 0.62 ? smoothstep((puddle - 0.62) / 0.22) : 0;
      const shade = 24 + tileIdHash * 14 + n1 * 22 + n2 * 7 - crackLine * 12;
      const r = shade * (0.78 + 0.22 * m) * (1 - wetFactor * 0.25);
      const g = shade * (0.86 + 0.14 * m) * (1 - wetFactor * 0.2);
      const b = shade * (1.02 + 0.12 * m) * (1 - wetFactor * 0.12);

      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(r);
      mapImg.data[p + 1] = clampByte(g);
      mapImg.data[p + 2] = clampByte(b);
      mapImg.data[p + 3] = 255;

      // Realistic basalt: worn stone stays matte-satin, occasional damp puddles gleam
      const rough = Math.max(0.24, Math.min(0.95, (0.88 - n1 * 0.16 + (1 - m) * 0.12) * (1 - wetFactor * 0.62)));
      const rv = clampByte(rough * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  return {
    map: configureTexture(cMap, 9, 6, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 2.8), 9, 6, false),
    roughnessMap: configureTexture(cRough, 9, 6, false),
  };
}

/** Riveted ship-hull plating: tall panels split at uneven heights, some recessed, some louvred */
function makeHullPanel(): PBRTextureSet {
  const size = 512;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const h = new Float32Array(size * size);
  const seams = [
    [0, 0.36, 0.62, 1],
    [0, 0.24, 0.74, 1],
  ];

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const column = Math.floor(u * 2);
      const cu = ((u * 2) % 1) * 0.5;
      const rows = seams[column];
      const row = v < rows[1] ? 0 : v < rows[2] ? 1 : 2;
      const id = hash2(column, row, 419);

      // Distances to the plate's edges, in tile units so bevels are equally wide both ways
      const dv = Math.min(v - rows[row], rows[row + 1] - v);
      const du = Math.min(cu, 0.5 - cu);
      const edge = Math.min(du, dv);
      const plate = smoothstep(Math.min(1, Math.max(0, (edge - 0.004) / 0.009)));

      let height = 0.62 * plate;
      let shade = 0;
      const inner = edge - 0.05;
      const recessed = id > 0.42;
      if (recessed && inner > 0) {
        height -= 0.26 * smoothstep(Math.min(1, inner / 0.012));
        shade -= 9;
        if (id > 0.72 && inner > 0.028) {
          const slat = (v * 26) % 1;
          const open = slat < 0.42;
          height += open ? -0.2 : 0.06;
          shade += open ? -26 : 6;
        }
      }
      const rivet = Math.hypot(du - 0.024, dv - 0.024);
      if (rivet < 0.0062) {
        height += 0.2 * (1 - rivet / 0.0062);
        shade += 14;
      }

      const grain = fbmTileable(u, v, 10, 4, 61);
      const streak = fbmTileable(u * 3, v * 0.4, 6, 3, 97);
      h[y * size + x] = height + grain * 0.05;

      const base = (96 + (id - 0.5) * 26 + (grain - 0.5) * 26 - streak * 22 + shade) * (0.32 + 0.68 * plate);
      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(base * 0.95);
      mapImg.data[p + 1] = clampByte(base);
      mapImg.data[p + 2] = clampByte(base * 1.07);
      mapImg.data[p + 3] = 255;

      const rv = clampByte((0.5 + streak * 0.3 + (1 - plate) * 0.2) * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  return {
    map: configureTexture(cMap, 0.7, 0.7, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 3.4), 0.7, 0.7, false),
    roughnessMap: configureTexture(cRough, 0.7, 0.7, false),
  };
}

function makeWallStone(): PBRTextureSet {
  const size = 512;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const h = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const row = Math.floor(v * 6);
      const uShift = (u + (row % 2) * 0.25) % 1;
      const fu = (uShift * 3) % 1;
      const fv = (v * 6) % 1;
      const bevel = Math.min(Math.min(fu, 1 - fu) * 2.2, Math.min(fv, 1 - fv));
      const m = bevel < 0.05 ? 0 : smoothstep(Math.min(1, (bevel - 0.05) / 0.14));

      const n = fbmTileable(u, v, 8, 4, 41);
      const streak = fbmTileable(u * 2, v * 0.5, 6, 3, 88);
      const tid = hash2(Math.floor(uShift * 3), row, 55);
      h[y * size + x] = m * (0.52 + n * 0.32) + tid * 0.06;

      const base = (20 + tid * 16 + n * 24 - streak * 8) * (0.5 + 0.5 * m);
      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(base * 0.88);
      mapImg.data[p + 1] = clampByte(base * 0.96);
      mapImg.data[p + 2] = clampByte(base * 1.14);
      mapImg.data[p + 3] = 255;

      const rv = clampByte((0.78 - streak * 0.22 + (1 - m) * 0.16) * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  return {
    map: configureTexture(cMap, 8, 2, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 3.2), 8, 2, false),
    roughnessMap: configureTexture(cRough, 8, 2, false),
  };
}

function makeGratedSteel(): PBRTextureSet {
  const size = 256;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const h = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const gu = (u * 8) % 1;
      const gv = (v * 8) % 1;
      const border = Math.min(u, 1 - u, v, 1 - v) < 0.06;
      const barX = Math.abs(gu - 0.5) < 0.14;
      const barY = Math.abs(gv - 0.5) < 0.14;
      const wear = fbmTileable(u, v, 10, 3, 131);
      const metal = border || barX || barY;
      h[y * size + x] = border ? 0.9 : metal ? 0.72 + wear * 0.1 : 0.18;

      const p = (y * size + x) * 4;
      if (metal) {
        const rust = wear > 0.68 ? (wear - 0.68) * 1.4 : 0;
        const lum = 52 + wear * 28;
        mapImg.data[p] = clampByte(lum + rust * 45);
        mapImg.data[p + 1] = clampByte(lum * 1.02 + rust * 12);
        mapImg.data[p + 2] = clampByte(lum * 1.12 - rust * 20);
        const rv = clampByte((0.38 + wear * 0.32 + rust * 0.2) * 255);
        roughImg.data[p] = rv;
        roughImg.data[p + 1] = rv;
        roughImg.data[p + 2] = rv;
      } else {
        mapImg.data[p] = 12;
        mapImg.data[p + 1] = 16;
        mapImg.data[p + 2] = 22;
        roughImg.data[p] = 220;
        roughImg.data[p + 1] = 220;
        roughImg.data[p + 2] = 220;
      }
      mapImg.data[p + 3] = 255;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  return {
    map: configureTexture(cMap, 1, 1, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 2.2), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
}

function makeBarricadeArmor(): PBRTextureSet {
  const size = 256;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const h = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const panelEdge = Math.min((u * 2) % 1, 1 - ((u * 2) % 1), (v * 2) % 1, 1 - ((v * 2) % 1));
      const rib = Math.sin(v * Math.PI * 10) * 0.05;
      const wear = fbmTileable(u, v, 10, 4, 211);
      const chevron = v > 0.74 && v < 0.89 && ((Math.floor(u * 10 + v * 4) % 2) === 0);
      h[y * size + x] = (panelEdge < 0.045 ? 0.3 : 0.72) + rib + wear * 0.08;

      const p = (y * size + x) * 4;
      if (chevron) {
        mapImg.data[p] = clampByte(198 - wear * 45);
        mapImg.data[p + 1] = clampByte(126 - wear * 36);
        mapImg.data[p + 2] = 22;
      } else {
        const lum = (panelEdge < 0.045 ? 24 : 46) + wear * 24;
        mapImg.data[p] = clampByte(lum * 0.94);
        mapImg.data[p + 1] = clampByte(lum * 1.02);
        mapImg.data[p + 2] = clampByte(lum * 1.12);
      }
      mapImg.data[p + 3] = 255;

      const rv = clampByte((0.46 + wear * 0.3 + (panelEdge < 0.045 ? 0.22 : 0)) * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  return {
    map: configureTexture(cMap, 1, 1, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 2.5), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
}

/**
 * Smooth 512px organic biomechanical muscle/chitin texture generator.
 * Replaces harsh Voronoi polygonal lines with sleek H.R. Giger sinewy striations,
 * subtle branching capillaries, wet pore variation, and silky clearcoat roughness.
 */
function makeBiomechanicalSkin(
  baseRgb: [number, number, number],
  sheenRgb: [number, number, number],
  veinRgb: [number, number, number],
  seed: number,
  ribFreq: number,
  opts: {
    normalStrength?: number;
    emissiveVeins?: boolean;
    veinIntensity?: number;
    roughMin?: number;
    roughMax?: number;
  } = {}
): PBRTextureSet {
  const size = 512;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const [cEmis, ctxEmis] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const emisImg = ctxEmis.createImageData(size, size);
  const h = new Float32Array(size * size);

  const normalStrength = opts.normalStrength ?? 1.85;
  const roughMin = opts.roughMin ?? 0.16;
  const roughMax = opts.roughMax ?? 0.56;
  const veinIntensity = opts.veinIntensity ?? 0.65;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Layered organic warped fBM for flowing tendons & capillaries
      const warpX = fbmTileable(u, v, 4, 3, seed + 13) * 0.25;
      const warpY = fbmTileable(u, v, 4, 3, seed + 59) * 0.25;
      const organic = fbmTileable(u + warpX, v + warpY, 6, 4, seed + 7);
      const micro = fbmTileable(u, v, 20, 2, seed + 101);
      const ribs = 0.5 + 0.5 * Math.sin((v + warpY * 0.5) * Math.PI * 2 * ribFreq);

      // Soft branching organic ridge-veins using abs(sin) on warped fbm (never polygonal!)
      const veinField = Math.abs(Math.sin((u + warpX * 1.65) * Math.PI * 6 + organic * 5.2));
      const thinVein = Math.pow(Math.max(0, 1 - veinField * 3.8), 2.4) * (0.4 + 0.6 * organic);

      const hv = 0.35 + ribs * 0.32 + organic * 0.2 + thinVein * 0.16 + micro * 0.06;
      h[y * size + x] = hv;

      const sheen = Math.pow(ribs * organic, 1.4);
      const r = baseRgb[0] * (0.68 + hv * 0.56) + sheenRgb[0] * sheen * 0.45 + veinRgb[0] * thinVein * 0.5;
      const g = baseRgb[1] * (0.68 + hv * 0.56) + sheenRgb[1] * sheen * 0.45 + veinRgb[1] * thinVein * 0.5;
      const b = baseRgb[2] * (0.68 + hv * 0.56) + sheenRgb[2] * sheen * 0.45 + veinRgb[2] * thinVein * 0.5;

      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(r);
      mapImg.data[p + 1] = clampByte(g);
      mapImg.data[p + 2] = clampByte(b);
      mapImg.data[p + 3] = 255;

      // Wet slimy ridges vs damper matte crevices
      const rough = roughMin + (roughMax - roughMin) * (1 - ribs * 0.55 - micro * 0.15);
      const rv = clampByte(Math.max(roughMin, Math.min(roughMax, rough)) * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;

      if (opts.emissiveVeins) {
        const glow = thinVein * veinIntensity * (0.45 + 0.55 * organic);
        emisImg.data[p] = clampByte(veinRgb[0] * glow);
        emisImg.data[p + 1] = clampByte(veinRgb[1] * glow);
        emisImg.data[p + 2] = clampByte(veinRgb[2] * glow);
        emisImg.data[p + 3] = 255;
      }
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  const out: PBRTextureSet = {
    map: configureTexture(cMap, 1, 1, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, normalStrength), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
  if (opts.emissiveVeins) {
    ctxEmis.putImageData(emisImg, 0, 0);
    out.emissiveMap = configureTexture(cEmis, 1, 1, true);
  }
  return out;
}

function makeFrostCrystal(): PBRTextureSet {
  const size = 256;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cell = worleyTileable(u, v, 7, 777);
      const facet = Math.min(1, cell.d2 - cell.d1);
      h[y * size + x] = 0.25 + facet * 0.75;
      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(75 + facet * 130);
      mapImg.data[p + 1] = clampByte(175 + facet * 60);
      mapImg.data[p + 2] = clampByte(225 + facet * 24);
      mapImg.data[p + 3] = 255;
      const rv = clampByte((0.14 + (1 - facet) * 0.35) * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  return {
    map: configureTexture(cMap, 1, 1, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 2.2), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
}

function makeHazardTrim(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256);
  ctx.fillStyle = '#181b21';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#d18a18';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 30, 0);
    ctx.lineTo(i + 286, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,12,16,0.34)';
  ctx.fillRect(0, 0, 256, 256);
  return configureTexture(c, 2, 1, true);
}

function makeParticleSoft(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.2)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function makeSplatDecal(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + hash2(i, 3, 19) * 0.6;
    const dist = hash2(i, 7, 29) * 34;
    const rad = 8 + hash2(i, 11, 37) * 20;
    const cx = 64 + Math.cos(a) * dist;
    const cy = 64 + Math.sin(a) * dist;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.7, 'rgba(200,255,170,0.65)');
    g.addColorStop(1, 'rgba(100,220,100,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function makeBulletMark(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.clearRect(0, 0, size, size);

  // Subtle dusty scorch halo
  const halo = ctx.createRadialGradient(64, 64, 6, 64, 64, 48);
  halo.addColorStop(0, 'rgba(18,16,14,0.92)');
  halo.addColorStop(0.32, 'rgba(26,24,22,0.68)');
  halo.addColorStop(0.65, 'rgba(42,40,38,0.22)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Radial chipped fractures
  ctx.strokeStyle = 'rgba(10,12,15,0.85)';
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (hash2(i, 5, 311) - 0.5) * 0.42;
    const len = 18 + hash2(i, 9, 313) * 30;
    ctx.lineWidth = 1.2 + hash2(i, 13, 317) * 1.6;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 6, 64 + Math.sin(a) * 6);
    const mid = len * 0.52;
    const kink = (hash2(i, 17, 331) - 0.5) * 0.3;
    ctx.lineTo(64 + Math.cos(a + kink) * mid, 64 + Math.sin(a + kink) * mid);
    ctx.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
    ctx.stroke();
  }

  // Bright metallic bevel rim around entry crater
  const rim = ctx.createRadialGradient(64, 64, 6, 64, 64, 18);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(0.55, 'rgba(170,185,205,0.55)');
  rim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(64, 64, 18, 0, Math.PI * 2);
  ctx.fill();

  // Deep pitch-black impact pit
  const pit = ctx.createRadialGradient(64, 64, 0, 64, 64, 11);
  pit.addColorStop(0, 'rgba(4,4,6,1)');
  pit.addColorStop(0.7, 'rgba(12,12,14,0.94)');
  pit.addColorStop(1, 'rgba(20,20,22,0)');
  ctx.fillStyle = pit;
  ctx.beginPath();
  ctx.arc(64, 64, 11, 0, Math.PI * 2);
  ctx.fill();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeScorchBurn(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.clearRect(0, 0, size, size);

  // Outer irregular soot cloud
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + (hash2(i, 2, 401) - 0.5) * 0.4;
    const dist = 6 + hash2(i, 6, 409) * 26;
    const r = 16 + hash2(i, 10, 419) * 24;
    const cx = 64 + Math.cos(a) * dist;
    const cy = 64 + Math.sin(a) * dist;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(10,8,7,0.72)');
    g.addColorStop(0.55, 'rgba(22,15,12,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Jagged radial carbon streaks
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (hash2(i, 14, 421) - 0.5) * 0.3;
    const len = 28 + hash2(i, 18, 431) * 32;
    ctx.strokeStyle = 'rgba(8,6,5,0.68)';
    ctx.lineWidth = 2 + hash2(i, 22, 433) * 3.5;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 6, 64 + Math.sin(a) * 6);
    ctx.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
    ctx.stroke();
  }

  // Dense charred center
  const core = ctx.createRadialGradient(64, 64, 2, 64, 64, 30);
  core.addColorStop(0, 'rgba(4,2,2,0.96)');
  core.addColorStop(0.55, 'rgba(16,10,8,0.82)');
  core.addColorStop(1, 'rgba(26,18,14,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(64, 64, 30, 0, Math.PI * 2);
  ctx.fill();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeEmberGlow(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.clearRect(0, 0, size, size);

  // Soft white-to-grey radial heat bloom (tinted by material color for laser/flame/plasma/rail!)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 48);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,232,190,0.95)');
  g.addColorStop(0.46, 'rgba(255,155,80,0.62)');
  g.addColorStop(0.75, 'rgba(190,52,20,0.2)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Hot glowing molten cracks radiating out
  ctx.strokeStyle = 'rgba(255,245,210,0.92)';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (hash2(i, 3, 503) - 0.5) * 0.35;
    const len = 18 + hash2(i, 7, 509) * 32;
    ctx.lineWidth = 1.6 + hash2(i, 11, 521) * 1.8;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    const kink = (hash2(i, 15, 523) - 0.5) * 0.36;
    ctx.lineTo(64 + Math.cos(a + kink) * len * 0.5, 64 + Math.sin(a + kink) * len * 0.5);
    ctx.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
    ctx.stroke();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** What goes on glowing where fire has lain: crumbs, and cracks in the char, in a patch with no edge to it. Black where it is out. */
function makeEmberBed(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  const img = ctx.createImageData(size, size);
  const ease = (f: number): number => f * f * (3 - 2 * f);
  const noise = (x: number, y: number, seed: number): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = ease(x - xi);
    const v = ease(y - yi);
    return (hash2(xi, yi, seed) * (1 - u) + hash2(xi + 1, yi, seed) * u) * (1 - v) + (hash2(xi, yi + 1, seed) * (1 - u) + hash2(xi + 1, yi + 1, seed) * u) * v;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const bx = x + (noise(x / 9, y / 9, 611) - 0.5) * 14;
      const by = y + (noise(x / 9, y / 9, 613) - 0.5) * 14;
      const crack = Math.pow(1 - Math.abs(noise(bx / 11, by / 11, 617) * 2 - 1), 9);
      const crumb = Math.pow(noise(x / 2.6, y / 2.6, 619), 7) * 2.2;
      const where = noise(x / 17, y / 17, 631);
      const d = Math.hypot(x / 64 - 1, y / 64 - 1) + (where - 0.5) * 0.8;
      const lies = Math.max(0, Math.min(1, (0.72 - d) / 0.5)) * Math.max(0, Math.min(1, (1 - Math.hypot(x / 64 - 1, y / 64 - 1)) / 0.15));
      const heat = Math.min(1, (crack * 0.95 + crumb) * (0.35 + where) * lies * 1.5);
      const k = (y * size + x) * 4;
      img.data[k] = 255 * Math.min(1, heat * 1.6);
      img.data[k + 1] = 255 * Math.pow(heat, 1.3);
      img.data[k + 2] = 255 * Math.pow(heat, 2.4);
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makePlasmaSplash(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 44);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(220,255,245,0.88)');
  g.addColorStop(0.6, 'rgba(140,255,220,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Splashed plasma tendrils and scattered glowing droplets
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (hash2(i, 4, 601) - 0.5) * 0.38;
    const d1 = 10 + hash2(i, 8, 607) * 12;
    const d2 = 28 + hash2(i, 12, 613) * 28;
    const grad = ctx.createLinearGradient(
      64 + Math.cos(a) * d1,
      64 + Math.sin(a) * d1,
      64 + Math.cos(a) * d2,
      64 + Math.sin(a) * d2
    );
    grad.addColorStop(0, 'rgba(255,255,255,0.92)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.4 + hash2(i, 16, 617) * 3.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * d1, 64 + Math.sin(a) * d1);
    ctx.lineTo(64 + Math.cos(a) * d2, 64 + Math.sin(a) * d2);
    ctx.stroke();

    const dropD = d2 + 4 + hash2(i, 20, 619) * 6;
    const dropR = 2.2 + hash2(i, 24, 631) * 3.2;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * dropD, 64 + Math.sin(a) * dropD, dropR, 0, Math.PI * 2);
    ctx.fill();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeFrostRime(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 54);
  g.addColorStop(0, 'rgba(235,252,255,0.92)');
  g.addColorStop(0.38, 'rgba(155,230,255,0.68)');
  g.addColorStop(0.75, 'rgba(95,195,245,0.22)');
  g.addColorStop(1, 'rgba(60,160,220,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Crystalline hexagonal arms + side barbs
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.12;
    const len = 46 + hash2(i, 3, 701) * 12;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
    ctx.stroke();

    for (const frac of [0.38, 0.62, 0.82]) {
      const bx = 64 + Math.cos(a) * len * frac;
      const by = 64 + Math.sin(a) * len * frac;
      const blen = (1.15 - frac * 0.6) * 16;
      ctx.lineWidth = 1.6;
      for (const s of [-0.65, 0.65]) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + s) * blen, by + Math.sin(a + s) * blen);
        ctx.stroke();
      }
    }
  }

  // Scattered ice flecks
  for (let i = 0; i < 18; i++) {
    const a = hash2(i, 5, 709) * Math.PI * 2;
    const d = 18 + hash2(i, 9, 719) * 38;
    ctx.fillStyle = 'rgba(230,250,255,0.72)';
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1.5 + hash2(i, 13, 727) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeSlashMark(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.clearRect(0, 0, size, size);

  // Dark torn metal/stone gash
  ctx.strokeStyle = 'rgba(8,10,14,0.92)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(14, 66);
  ctx.quadraticCurveTo(64, 58, 114, 64);
  ctx.stroke();

  // Secondary parallel ripper scratch
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(22, 50);
  ctx.quadraticCurveTo(64, 46, 106, 52);
  ctx.stroke();

  // Bright scraped steel glint along edge
  ctx.strokeStyle = 'rgba(220,238,255,0.88)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(18, 60);
  ctx.quadraticCurveTo(64, 53, 110, 59);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,205,130,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(26, 71);
  ctx.quadraticCurveTo(64, 64, 102, 69);
  ctx.stroke();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeVoidCrater(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.clearRect(0, 0, size, size);

  const outer = ctx.createRadialGradient(64, 64, 14, 64, 64, 58);
  outer.addColorStop(0, 'rgba(12,2,22,0.96)');
  outer.addColorStop(0.45, 'rgba(56,14,96,0.72)');
  outer.addColorStop(0.75, 'rgba(195,95,255,0.42)');
  outer.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, size, size);

  // Gravity distortion ring
  ctx.strokeStyle = 'rgba(224,140,255,0.86)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(64, 64, 34, 0, Math.PI * 2);
  ctx.stroke();

  // Radial rift cracks
  ctx.strokeStyle = 'rgba(218,125,255,0.78)';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (hash2(i, 4, 809) - 0.5) * 0.25;
    const len = 26 + hash2(i, 8, 811) * 32;
    ctx.lineWidth = 1.4 + hash2(i, 12, 821) * 1.6;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 10, 64 + Math.sin(a) * 10);
    ctx.lineTo(64 + Math.cos(a + 0.14) * len * 0.6, 64 + Math.sin(a + 0.14) * len * 0.6);
    ctx.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
    ctx.stroke();
  }

  // Abyssal center pit
  const pit = ctx.createRadialGradient(64, 64, 0, 64, 64, 18);
  pit.addColorStop(0, 'rgba(4,0,10,1)');
  pit.addColorStop(0.8, 'rgba(18,4,30,0.92)');
  pit.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = pit;
  ctx.beginPath();
  ctx.arc(64, 64, 18, 0, Math.PI * 2);
  ctx.fill();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeAcidSplash(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.clearRect(0, 0, size, size);

  // Irregular glossy bio-acid pool + splash droplets
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + (hash2(i, 3, 907) - 0.5) * 0.5;
    const d = hash2(i, 7, 911) * 38;
    const r = 6 + hash2(i, 11, 919) * 18;
    const cx = 64 + Math.cos(a) * d;
    const cy = 64 + Math.sin(a) * d;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,230,0.95)');
    g.addColorStop(0.55, 'rgba(215,255,155,0.82)');
    g.addColorStop(0.85, 'rgba(140,220,75,0.45)');
    g.addColorStop(1, 'rgba(90,180,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wet outer splatter beads
  for (let i = 0; i < 16; i++) {
    const a = hash2(i, 15, 929) * Math.PI * 2;
    const d = 34 + hash2(i, 19, 937) * 24;
    const r = 2 + hash2(i, 23, 941) * 4;
    ctx.fillStyle = 'rgba(235,255,190,0.88)';
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeImpactRing(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(64, 64, 24, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.52, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.76, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.88, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Billowing puff: lumpy outline and inner folds, so fire and smoke never read as a disc */
function makeFlamePuff(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  const img = ctx.createImageData(size, size);
  const smooth = (x: number, y: number, seed: number): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = hash2(xi, yi, seed) * (1 - u) + hash2(xi + 1, yi, seed) * u;
    const b = hash2(xi, yi + 1, seed) * (1 - u) + hash2(xi + 1, yi + 1, seed) * u;
    return a * (1 - v) + b * v;
  };
  const fbm = (x: number, y: number): number => smooth(x, y, 3) * 0.5 + smooth(x * 2.1, y * 2.1, 7) * 0.28 + smooth(x * 4.3, y * 4.3, 11) * 0.15 + smooth(x * 8.6, y * 8.6, 13) * 0.07;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1;
      const ny = (y / size) * 2 - 1;
      const n = fbm(x / 21, y / 21);
      const d = Math.hypot(nx, ny) + (n - 0.5) * 0.85;
      const edge = Math.max(0, Math.min(1, (0.78 - d) / 0.55)) * Math.max(0, Math.min(1, (1 - Math.hypot(nx, ny)) / 0.18));
      const lit = 0.62 + Math.max(0, Math.min(1, fbm(x / 21 + 0.22, y / 21 + 0.3) - n + 0.5)) * 0.5;
      const k = (y * size + x) * 4;
      img.data[k] = Math.min(255, 255 * lit);
      img.data[k + 1] = Math.min(255, 246 * lit);
      img.data[k + 2] = Math.min(255, 236 * lit);
      img.data[k + 3] = 255 * edge * edge * (3 - 2 * edge);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Pressure wave: soft inside, crisp rim, broken up by radial streaks */
function makeShockRing(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const ny = ((y + 0.5) / size) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const a = Math.atan2(ny, nx);
      const streak = 0.62 + 0.24 * Math.sin(a * 17 + Math.sin(a * 5) * 2) + 0.14 * Math.sin(a * 41 + 1.3);
      const body = r < 0.93 ? Math.pow(Math.max(0, (r - 0.38) / 0.55), 3) * streak : 0;
      const rim = Math.exp(-Math.pow((r - 0.93) / 0.022, 2));
      const k = (y * size + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = 255 * Math.min(1, body * 0.6 + rim * 0.9);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createTextureLibrary(): TextureLibrary {
  return {
    dungeonStone: makeDungeonStone(),
    wallStone: makeWallStone(),
    hullPanel: makeHullPanel(),
    sciFiCeilingPanel: makeSciFiCeilingPanel(),
    sciFiRibMetal: makeSciFiRibMetal(),
    gratedSteel: makeGratedSteel(),
    barricadeArmor: makeBarricadeArmor(),
    obsidianChitin: makeBiomechanicalSkin([11, 16, 22], [18, 52, 60], [32, 92, 84], 101, 12, {
      normalStrength: 1.75,
      roughMin: 0.14,
      roughMax: 0.44,
    }),
    paleBioFlesh: makeBiomechanicalSkin([118, 92, 82], [148, 86, 82], [122, 28, 38], 202, 8, {
      normalStrength: 1.65,
      roughMin: 0.22,
      roughMax: 0.56,
    }),
    squidMantle: makeBiomechanicalSkin([28, 18, 44], [24, 92, 118], [52, 210, 245], 303, 9, {
      normalStrength: 1.5,
      emissiveVeins: true,
      veinIntensity: 0.72,
      roughMin: 0.16,
      roughMax: 0.48,
    }),
    acidSac: makeBiomechanicalSkin([46, 66, 22], [108, 152, 34], [182, 248, 56], 404, 5, {
      normalStrength: 1.4,
      emissiveVeins: true,
      veinIntensity: 0.9,
      roughMin: 0.15,
      roughMax: 0.42,
    }),
    juggernautCarapace: makeBiomechanicalSkin([24, 18, 22], [72, 38, 28], [240, 102, 28], 505, 8, {
      normalStrength: 2.0,
      emissiveVeins: true,
      veinIntensity: 0.48,
      roughMin: 0.24,
      roughMax: 0.58,
    }),
    matriarchCrest: makeBiomechanicalSkin([16, 11, 24], [74, 28, 96], [176, 72, 245], 606, 11, {
      normalStrength: 1.85,
      emissiveVeins: true,
      veinIntensity: 0.52,
      roughMin: 0.15,
      roughMax: 0.44,
    }),
    eggSacMembrane: makeBiomechanicalSkin([38, 14, 48], [96, 36, 108], [220, 88, 255], 656, 6, {
      normalStrength: 1.65,
      emissiveVeins: true,
      veinIntensity: 0.85,
      roughMin: 0.16,
      roughMax: 0.46,
    }),
    biomassFloor: makeBiomechanicalSkin([22, 28, 20], [34, 68, 42], [90, 228, 86], 707, 6, {
      normalStrength: 1.8,
      emissiveVeins: true,
      veinIntensity: 0.55,
      roughMin: 0.2,
      roughMax: 0.54,
    }),
    frostCrystal: makeFrostCrystal(),
    hazardTrim: makeHazardTrim(),
    particleSoft: makeParticleSoft(),
    splatDecal: makeSplatDecal(),
    bulletMark: makeBulletMark(),
    scorchBurn: makeScorchBurn(),
    emberGlow: makeEmberGlow(),
    emberBed: makeEmberBed(),
    plasmaSplash: makePlasmaSplash(),
    frostRime: makeFrostRime(),
    slashMark: makeSlashMark(),
    voidCrater: makeVoidCrater(),
    acidSplash: makeAcidSplash(),
    impactRing: makeImpactRing(),
    flamePuff: makeFlamePuff(),
    shockRing: makeShockRing(),
    deckPlate: makeDeckPlate(),
    deckGrate: makeDeckGrate(),
    deckClean: makeDeckClean(),
    noise: makeNoiseTexture(),
  };
}
