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
  eggSacMembrane: PBRTextureSet;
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

export function createTextureLibrary(): TextureLibrary {
  return {
    dungeonStone: makeDungeonStone(),
    wallStone: makeWallStone(),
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
  };
}
