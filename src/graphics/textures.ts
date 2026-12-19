import * as THREE from 'three';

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
  biomassFloor: PBRTextureSet;
  wallStone: PBRTextureSet;
  frostCrystal: PBRTextureSet;
  hazardTrim: THREE.CanvasTexture;
  particleSoft: THREE.CanvasTexture;
  splatDecal: THREE.CanvasTexture;
}

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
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

function fbmTileable(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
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

function worleyTileable(u: number, v: number, cells: number, seed: number): { d1: number; d2: number } {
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

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildNormalFromHeight(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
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
      // 4x4 Gothic basalt flagstones with staggered rows
      const row = Math.floor(v * 4);
      const uShift = (u + (row % 2) * 0.125) % 1;
      const fu = (uShift * 4) % 1;
      const fv = (v * 4) % 1;
      const edgeU = Math.min(fu, 1 - fu);
      const edgeV = Math.min(fv, 1 - fv);
      const bevel = Math.min(1, Math.min(edgeU, edgeV) / 0.08);
      const mortarMask = bevel < 0.45 ? 0 : smoothstep((bevel - 0.45) / 0.55);

      const n1 = fbmTileable(u, v, 8, 4, 11);
      const n2 = fbmTileable(u, v, 24, 2, 77);
      const puddle = fbmTileable(u, v, 4, 3, 203);
      const crack = worleyTileable(u, v, 6, 405);
      const crackLine = Math.max(0, 1 - (crack.d2 - crack.d1) * 18);
      const tileIdHash = hash2(Math.floor(uShift * 4), row, 919);

      const heightVal = mortarMask * (0.48 + n1 * 0.34 + n2 * 0.14 - crackLine * 0.32 + tileIdHash * 0.08);
      h[y * size + x] = heightVal;

      // Dark cool wet basalt with subtle moss/ochre mineral flecks
      const shade = 28 + tileIdHash * 16 + n1 * 22 + n2 * 8 - crackLine * 16;
      const wetFactor = puddle > 0.56 ? smoothstep((puddle - 0.56) / 0.18) : 0;
      const m = mortarMask;
      const r = (shade * (0.85 + 0.15 * m) * (1 - wetFactor * 0.28)) + (1 - m) * -10;
      const g = (shade * (0.93 + 0.07 * m) * (1 - wetFactor * 0.22)) + (1 - m) * -8;
      const b = (shade * (1.08 + 0.08 * m) * (1 - wetFactor * 0.14)) + (1 - m) * -4;

      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(r);
      mapImg.data[p + 1] = clampByte(g);
      mapImg.data[p + 2] = clampByte(b);
      mapImg.data[p + 3] = 255;

      // Puddles are mirror-slick (low roughness), mortar & worn stone are rougher
      const rough = Math.max(0.08, Math.min(0.96, (0.76 - n1 * 0.22 + (1 - m) * 0.22) * (1 - wetFactor * 0.82)));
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
    map: configureTexture(cMap, 12, 8, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 4.2), 12, 8, false),
    roughnessMap: configureTexture(cRough, 12, 8, false),
  };
}

function makeWallStone(): PBRTextureSet {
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
      const row = Math.floor(v * 6);
      const uShift = (u + (row % 2) * 0.25) % 1;
      const fu = (uShift * 2) % 1;
      const fv = (v * 6) % 1;
      const bevel = Math.min(Math.min(fu, 1 - fu) * 2, Math.min(fv, 1 - fv));
      const m = bevel < 0.06 ? 0 : smoothstep(Math.min(1, (bevel - 0.06) / 0.14));

      const rib = Math.sin(u * Math.PI * 16) * 0.05;
      const n = fbmTileable(u, v, 8, 3, 41);
      const streak = fbmTileable(u * 2, v * 0.5, 6, 3, 88);
      const tid = hash2(Math.floor(uShift * 2), row, 55);
      h[y * size + x] = m * (0.5 + n * 0.35 + rib) + tid * 0.05;

      const base = (24 + tid * 18 + n * 24 - streak * 10) * (0.55 + 0.45 * m);
      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(base * 0.88);
      mapImg.data[p + 1] = clampByte(base * 0.96);
      mapImg.data[p + 2] = clampByte(base * 1.15);
      mapImg.data[p + 3] = 255;

      const rv = clampByte((0.68 - streak * 0.3 + (1 - m) * 0.22) * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  return {
    map: configureTexture(cMap, 4, 2, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 4.5), 4, 2, false),
    roughnessMap: configureTexture(cRough, 4, 2, false),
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
      const diamond = Math.abs(((gu + gv) % 1) - 0.5) < 0.12 || Math.abs(((gu - gv + 1) % 1) - 0.5) < 0.12;
      const metal = border || barX || barY || diamond;
      const wear = fbmTileable(u, v, 10, 3, 131);
      const hv = border ? 0.95 : metal ? 0.72 + wear * 0.12 : 0.1;
      h[y * size + x] = hv;

      const p = (y * size + x) * 4;
      if (metal) {
        const rust = wear > 0.64 ? (wear - 0.64) * 1.9 : 0;
        const lum = 64 + wear * 34;
        mapImg.data[p] = clampByte(lum + rust * 55);
        mapImg.data[p + 1] = clampByte(lum * 1.02 + rust * 15);
        mapImg.data[p + 2] = clampByte(lum * 1.1 - rust * 25);
        const rv = clampByte((0.28 + wear * 0.34 + rust * 0.25) * 255);
        roughImg.data[p] = rv;
        roughImg.data[p + 1] = rv;
        roughImg.data[p + 2] = rv;
      } else {
        mapImg.data[p] = 10;
        mapImg.data[p + 1] = 13;
        mapImg.data[p + 2] = 18;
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
    normalMap: configureTexture(buildNormalFromHeight(h, size, 4.0), 1, 1, false),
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
      const rib = Math.sin(v * Math.PI * 12) * 0.08;
      const wear = fbmTileable(u, v, 10, 4, 211);
      const chevron = v > 0.72 && v < 0.88 && ((Math.floor((u * 10 + v * 4)) % 2) === 0);
      h[y * size + x] = (panelEdge < 0.05 ? 0.25 : 0.72) + rib + wear * 0.1;

      const p = (y * size + x) * 4;
      if (chevron) {
        mapImg.data[p] = clampByte(228 - wear * 50);
        mapImg.data[p + 1] = clampByte(152 - wear * 45);
        mapImg.data[p + 2] = clampByte(28);
      } else {
        const lum = (panelEdge < 0.05 ? 28 : 54) + wear * 28 + (wear > 0.72 ? 24 : 0);
        mapImg.data[p] = clampByte(lum * 0.96);
        mapImg.data[p + 1] = clampByte(lum * 1.02);
        mapImg.data[p + 2] = clampByte(lum * 1.12);
      }
      mapImg.data[p + 3] = 255;

      const rv = clampByte((0.36 + wear * 0.35 + (panelEdge < 0.05 ? 0.25 : 0)) * 255);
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
    normalMap: configureTexture(buildNormalFromHeight(h, size, 3.8), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
}

function makeOrganicChitin(
  baseRgb: [number, number, number],
  iridRgb: [number, number, number],
  veinRgb: [number, number, number],
  seed: number,
  ribFreq: number,
  withEmissive = false,
  emissiveThreshold = 0.76
): PBRTextureSet {
  const size = 256;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const [cEmis, ctxEmis] = createCanvas(size);
  const mapImg = ctxMap.createImageData(size, size);
  const roughImg = ctxRough.createImageData(size, size);
  const emisImg = ctxEmis.createImageData(size, size);
  const h = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cell = worleyTileable(u, v, 8, seed);
      const fine = fbmTileable(u, v, 16, 3, seed + 19);
      const ribs = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * ribFreq + fine * 3.1);
      const ridge = Math.max(0, 1 - (cell.d2 - cell.d1) * 6.5);
      const pore = Math.max(0, 1 - cell.d1 * 5.2);

      const hv = 0.45 + ribs * 0.34 - ridge * 0.25 + fine * 0.16 - pore * 0.14;
      h[y * size + x] = hv;

      const irid = Math.max(0, Math.sin(u * Math.PI * 2 + fine * 4.2) * 0.5 + 0.5) * ribs;
      const vein = Math.pow(ridge, 2.2);

      const r = baseRgb[0] * (0.65 + hv * 0.55) + iridRgb[0] * irid * 0.4 + veinRgb[0] * vein * 0.55;
      const g = baseRgb[1] * (0.65 + hv * 0.55) + iridRgb[1] * irid * 0.4 + veinRgb[1] * vein * 0.55;
      const b = baseRgb[2] * (0.65 + hv * 0.55) + iridRgb[2] * irid * 0.4 + veinRgb[2] * vein * 0.55;

      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(r);
      mapImg.data[p + 1] = clampByte(g);
      mapImg.data[p + 2] = clampByte(b);
      mapImg.data[p + 3] = 255;

      // Wet slimy chitin: glossy peaks, damp grooves
      const rough = Math.max(0.06, Math.min(0.75, 0.18 + (1 - ribs) * 0.24 + ridge * 0.25 - fine * 0.1));
      const rv = clampByte(rough * 255);
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;

      if (withEmissive) {
        const glow = Math.max(0, (vein * 0.8 + pore * 0.65 - emissiveThreshold) / (1 - emissiveThreshold));
        emisImg.data[p] = clampByte(veinRgb[0] * glow * 1.35);
        emisImg.data[p + 1] = clampByte(veinRgb[1] * glow * 1.35);
        emisImg.data[p + 2] = clampByte(veinRgb[2] * glow * 1.35);
        emisImg.data[p + 3] = 255;
      }
    }
  }
  ctxMap.putImageData(mapImg, 0, 0);
  ctxRough.putImageData(roughImg, 0, 0);
  const out: PBRTextureSet = {
    map: configureTexture(cMap, 1, 1, true),
    normalMap: configureTexture(buildNormalFromHeight(h, size, 4.6), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
  if (withEmissive) {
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
      const cell = worleyTileable(u, v, 9, 777);
      const facet = Math.min(1, cell.d2 - cell.d1);
      h[y * size + x] = 0.25 + facet * 0.75;
      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(115 + facet * 130);
      mapImg.data[p + 1] = clampByte(205 + facet * 50);
      mapImg.data[p + 2] = clampByte(245 + facet * 10);
      mapImg.data[p + 3] = 255;
      const rv = clampByte((0.08 + (1 - facet) * 0.35) * 255);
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
    normalMap: configureTexture(buildNormalFromHeight(h, size, 3.8), 1, 1, false),
    roughnessMap: configureTexture(cRough, 1, 1, false),
  };
}

function makeHazardTrim(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256);
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#e69b1d';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 288, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  // Grime overlay
  ctx.fillStyle = 'rgba(10,12,16,0.28)';
  ctx.fillRect(0, 0, 256, 256);
  return configureTexture(c, 2, 1, true);
}

function makeParticleSoft(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.22)');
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

export function createTextureLibrary(): TextureLibrary {
  return {
    dungeonStone: makeDungeonStone(),
    wallStone: makeWallStone(),
    gratedSteel: makeGratedSteel(),
    barricadeArmor: makeBarricadeArmor(),
    obsidianChitin: makeOrganicChitin([18, 24, 30], [20, 74, 86], [80, 190, 130], 101, 10, false),
    paleBioFlesh: makeOrganicChitin([142, 122, 106], [190, 118, 104], [130, 32, 46], 202, 7, false),
    squidMantle: makeOrganicChitin([56, 38, 86], [38, 148, 168], [92, 232, 255], 303, 9, true, 0.34),
    acidSac: makeOrganicChitin([68, 92, 34], [156, 224, 62], [195, 255, 72], 404, 5, true, 0.28),
    juggernautCarapace: makeOrganicChitin([34, 24, 28], [94, 46, 34], [255, 118, 36], 505, 8, true, 0.56),
    matriarchCrest: makeOrganicChitin([22, 16, 32], [122, 44, 152], [192, 78, 255], 606, 11, true, 0.42),
    biomassFloor: makeOrganicChitin([28, 36, 26], [42, 86, 48], [110, 255, 96], 707, 6, true, 0.62),
    frostCrystal: makeFrostCrystal(),
    hazardTrim: makeHazardTrim(),
    particleSoft: makeParticleSoft(),
    splatDecal: makeSplatDecal(),
  };
}
