import * as THREE from 'three';
import { keepLive } from './liveTextures';
import type { PatchMood } from '../types';

export interface PatchTextureSet {
  chassisMap: THREE.CanvasTexture;
  chassisNormalMap: THREE.CanvasTexture;
  chassisRoughnessMap: THREE.CanvasTexture;
  chestDecalMap: THREE.CanvasTexture;
  chestDecalNormalMap: THREE.CanvasTexture;
  chestDecalRoughnessMap: THREE.CanvasTexture;
  ceramicMap: THREE.CanvasTexture;
  ceramicNormalMap: THREE.CanvasTexture;
  ceramicRoughnessMap: THREE.CanvasTexture;
  canisterMap: THREE.CanvasTexture;
  hazardBand: THREE.CanvasTexture;
  dispose: () => void;
}

export interface PatchVisorController {
  texture: THREE.CanvasTexture;
  setMood: (mood: PatchMood) => void;
  update: (t: number, dt: number) => void;
  dispose: () => void;
}

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function tileableNoise(x: number, y: number, period: number, seed: number): number {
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
    sum += tileableNoise(u * freq, v * freq, freq, seed + i * 37) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function createCanvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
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
  const idx = (x: number, y: number) => ((y + size) % size) * size + ((x + size) % size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = height[idx(x - 1, y)];
      const hR = height[idx(x + 1, y)];
      const hU = height[idx(x, y - 1)];
      const hD = height[idx(x, y + 1)];
      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const p = (y * size + x) * 4;
      data[p] = clampByte((dx * inv * 0.5 + 0.5) * 255);
      data[p + 1] = clampByte((dy * inv * 0.5 + 0.5) * 255);
      data[p + 2] = clampByte((dz * inv * 0.5 + 0.5) * 255);
      data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function drawBandAid(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, angle: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Soft drop shadow
  ctx.fillStyle = 'rgba(20, 14, 6, 0.28)';
  ctx.beginPath();
  ctx.roundRect(-40, -14, 80, 31, 13);
  ctx.fill();

  // Warm fabric adhesive body
  const grad = ctx.createLinearGradient(0, -16, 0, 16);
  grad.addColorStop(0, '#f3d8b8');
  grad.addColorStop(1, '#dfc09a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-40, -15, 80, 30, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 96, 58, 0.48)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Center gauze pad
  ctx.fillStyle = '#faf0e1';
  ctx.beginPath();
  ctx.roundRect(-15, -11, 30, 22, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(155, 120, 82, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Tiny ventilation pinholes on sides
  ctx.fillStyle = 'rgba(128, 92, 56, 0.38)';
  for (const sx of [-1, 1]) {
    for (let r = -1; r <= 1; r++) {
      ctx.beginPath();
      ctx.arc(sx * 25, r * 6, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx * 31, r * 6 + 3 * (r === 1 ? -1 : 0), 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSmileySticker(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, angle: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Subtle shadow + peeled corner sheen
  ctx.fillStyle = 'rgba(18, 12, 4, 0.30)';
  ctx.beginPath();
  ctx.arc(1.5, 2.5, radius + 1.5, 0, Math.PI * 2);
  ctx.fill();

  // White sticker border
  ctx.fillStyle = '#fbf7eb';
  ctx.beginPath();
  ctx.arc(0, 0, radius + 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Cheerful bright sunny disc
  const g = ctx.createRadialGradient(-radius * 0.25, -radius * 0.3, radius * 0.1, 0, 0, radius);
  g.addColorStop(0, '#ffe86b');
  g.addColorStop(1, '#ffb81c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#251e14';
  ctx.lineWidth = Math.max(1.8, radius * 0.1);
  ctx.stroke();

  // Cute rosy cheeks
  ctx.fillStyle = 'rgba(255, 118, 92, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.48, radius * 0.15, radius * 0.16, radius * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(radius * 0.48, radius * 0.15, radius * 0.16, radius * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#1f1b15';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.32, -radius * 0.18, radius * 0.1, radius * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(radius * 0.32, -radius * 0.18, radius * 0.1, radius * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Big earnest smile
  ctx.strokeStyle = '#1f1b15';
  ctx.lineWidth = Math.max(2, radius * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, radius * 0.04, radius * 0.46, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();

  // Tiny gloss highlight arc
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(1.2, radius * 0.07);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.74, Math.PI * 1.15, Math.PI * 1.48);
  ctx.stroke();

  ctx.restore();
}

function makeSafetyYellowChassis(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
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
      // 2x2 armored enamel panels
      const pu = (u * 2) % 1;
      const pv = (v * 2) % 1;
      const edgeDist = Math.min(pu, 1 - pu, pv, 1 - pv);
      const seam = edgeDist < 0.014 ? 0 : smoothstep((edgeDist - 0.014) / 0.02);

      // Subtle bevel dip near seam + edge paint wear
      const edgeWearZone = edgeDist < 0.065 ? 1 - edgeDist / 0.065 : 0;
      const wearNoise = fbmTileable(u, v, 10, 4, 307);
      const fineNoise = fbmTileable(u, v, 28, 2, 419);
      const chip = edgeWearZone > 0.35 && wearNoise > 0.56 ? (wearNoise - 0.56) * 2.2 : 0;

      // Subtle corner rivets
      let rivet = 0;
      for (const rx of [0.07, 0.93]) {
        for (const ry of [0.07, 0.93]) {
          const d = Math.hypot(pu - rx, pv - ry);
          if (d < 0.017) rivet = Math.max(rivet, smoothstep(1 - d / 0.017));
        }
      }

      // Faint brushed enamel variation
      const grime = Math.max(0, fbmTileable(u, v * 0.7, 5, 3, 521) - 0.58) * 0.9;
      h[y * size + x] = seam * (0.76 + fineNoise * 0.03 - chip * 0.14 + rivet * 0.2) + (1 - seam) * 0.18;

      // Rich warm Caterpillar / industrial rescue yellow (#f2b418)
      const panelTint = (hash2(Math.floor(u * 2), Math.floor(v * 2), 881) - 0.5) * 14;
      let r = 242 + panelTint + (wearNoise - 0.5) * 18;
      let g = 181 + panelTint * 0.8 + (wearNoise - 0.5) * 16;
      let b = 28 + (wearNoise - 0.5) * 10;

      // Slight darkening inside seams & grime
      const seamAO = 0.42 + 0.58 * seam;
      r = (r * seamAO - grime * 55) + rivet * 18;
      g = (g * seamAO - grime * 52) + rivet * 14;
      b = (b * seamAO - grime * 28) + rivet * 10;

      // Exposed steel micro-chips along edges
      if (chip > 0.05) {
        const cm = Math.min(1, chip * 1.4);
        r = r * (1 - cm) + 148 * cm;
        g = g * (1 - cm) + 154 * cm;
        b = b * (1 - cm) + 162 * cm;
      }

      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(r);
      mapImg.data[p + 1] = clampByte(g);
      mapImg.data[p + 2] = clampByte(b);
      mapImg.data[p + 3] = 255;

      // Glossy enamel body (0.26-0.36), rougher scuffs/seams/grime (0.58-0.84)
      const rough = Math.max(
        0.2,
        Math.min(0.88, 0.29 + (1 - seam) * 0.42 + grime * 0.35 + chip * 0.28 + (fineNoise - 0.5) * 0.08)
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

  // Subtle fine painted-metal scratches
  ctxMap.save();
  for (let i = 0; i < 40; i++) {
    const sx = hash2(i, 3, 911) * size;
    const sy = hash2(i, 7, 919) * size;
    const len = 10 + hash2(i, 11, 929) * 38;
    const ang = hash2(i, 13, 937) * Math.PI * 2;
    ctxMap.strokeStyle = i % 3 === 0 ? 'rgba(182, 188, 198, 0.34)' : 'rgba(120, 86, 18, 0.20)';
    ctxMap.lineWidth = 0.7 + hash2(i, 17, 941) * 1.1;
    ctxMap.beginPath();
    ctxMap.moveTo(sx, sy);
    ctxMap.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctxMap.stroke();
  }
  ctxMap.restore();

  // Hazard chevron trim band along bottom edge of texture
  const bandTop = size - 54;
  ctxMap.save();
  ctxMap.beginPath();
  ctxMap.rect(0, bandTop, size, 38);
  ctxMap.clip();
  ctxMap.fillStyle = '#1f2329';
  ctxMap.fillRect(0, bandTop, size, 38);
  ctxMap.fillStyle = '#f2b824';
  for (let x = -64; x < size + 64; x += 48) {
    ctxMap.beginPath();
    ctxMap.moveTo(x, bandTop + 38);
    ctxMap.lineTo(x + 22, bandTop + 38);
    ctxMap.lineTo(x + 48, bandTop);
    ctxMap.lineTo(x + 26, bandTop);
    ctxMap.closePath();
    ctxMap.fill();
  }
  // Subtle grime over hazard band
  ctxMap.fillStyle = 'rgba(20, 16, 12, 0.16)';
  ctxMap.fillRect(0, bandTop, size, 38);
  ctxMap.restore();

  // Dark pinstripe framing hazard band
  ctxMap.fillStyle = '#1c2026';
  ctxMap.fillRect(0, bandTop - 4, size, 4);
  ctxMap.fillRect(0, bandTop + 38, size, 4);

  // Subtle stenciled "M-08" + micro icon on upper-left panel
  ctxMap.save();
  ctxMap.fillStyle = 'rgba(28, 30, 34, 0.86)';
  ctxMap.font = 'bold 42px "Arial Black", "Helvetica Neue", sans-serif';
  ctxMap.textAlign = 'left';
  ctxMap.fillText('M-08', 42, 92);
  ctxMap.fillStyle = 'rgba(28, 30, 34, 0.65)';
  ctxMap.font = 'bold 14px monospace';
  ctxMap.fillText('CUSTODIAL · AEGIS-IX', 44, 114);
  ctxMap.restore();

  // Tiny cheerful band-aid + smiley sticker on lower-right chassis panel
  drawBandAid(ctxMap, 378, 355, 0.85, -0.32);
  drawSmileySticker(ctxMap, 405, 162, 26, 0.14);

  // Roughness adjustment for painted stickers (slightly more matte than clearcoat)
  ctxRough.fillStyle = 'rgba(145, 145, 145, 0.5)';
  ctxRough.fillRect(0, bandTop, size, 38);

  return {
    map: configureTex(cMap, 1, 1, true),
    normalMap: configureTex(buildNormalFromHeight(h, size, 2.2), 1, 1, false),
    roughnessMap: configureTex(cRough, 1, 1, false),
  };
}

function makeChestDecal(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [cMap, ctxMap] = createCanvas(size);
  const [cRough, ctxRough] = createCanvas(size);
  const h = new Float32Array(size * size);

  // Warm enameled safety-yellow base gradient
  const bg = ctxMap.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, '#fac832');
  bg.addColorStop(0.55, '#f0b118');
  bg.addColorStop(1, '#d8960f');
  ctxMap.fillStyle = bg;
  ctxMap.fillRect(0, 0, size, size);

  // Subtle recessed metallic panel border
  ctxMap.strokeStyle = 'rgba(42, 34, 16, 0.55)';
  ctxMap.lineWidth = 10;
  ctxMap.beginPath();
  ctxMap.roundRect(22, 22, size - 44, size - 44, 42);
  ctxMap.stroke();

  ctxMap.strokeStyle = 'rgba(255, 240, 178, 0.45)';
  ctxMap.lineWidth = 4;
  ctxMap.beginPath();
  ctxMap.roundRect(30, 30, size - 60, size - 60, 36);
  ctxMap.stroke();

  // Top ceramic header band
  ctxMap.fillStyle = '#ece6d8';
  ctxMap.beginPath();
  ctxMap.roundRect(42, 42, size - 84, 72, 20);
  ctxMap.fill();
  ctxMap.strokeStyle = '#252930';
  ctxMap.lineWidth = 4;
  ctxMap.stroke();

  ctxMap.fillStyle = '#1f252c';
  ctxMap.font = 'bold 28px monospace';
  ctxMap.textAlign = 'center';
  ctxMap.fillText('USV AEGIS-IX · UNIT', size / 2, 88);

  // Big bold "M-08" stencil centerpiece
  ctxMap.fillStyle = '#1b1f24';
  ctxMap.font = '900 138px "Arial Black", "Helvetica Neue", sans-serif';
  ctxMap.textAlign = 'center';
  ctxMap.textBaseline = 'middle';
  ctxMap.fillText('M-08', size / 2, 226);

  // Micro stencil wear line
  ctxMap.fillStyle = '#f0b118';
  ctxMap.fillRect(108, 224, 296, 4);

  // Subtitle badge
  ctxMap.fillStyle = 'rgba(27, 31, 36, 0.85)';
  ctxMap.beginPath();
  ctxMap.roundRect(118, 304, 276, 38, 8);
  ctxMap.fill();
  ctxMap.fillStyle = '#75f0ff';
  ctxMap.font = 'bold 20px monospace';
  ctxMap.fillText('PATCH · CUSTODIAL', size / 2, 324);

  // Diagonal hazard stripe strip along bottom lip
  ctxMap.save();
  ctxMap.beginPath();
  ctxMap.roundRect(38, 396, size - 76, 62, 16);
  ctxMap.clip();
  ctxMap.fillStyle = '#1c2026';
  ctxMap.fillRect(38, 396, size - 76, 62);
  ctxMap.fillStyle = '#f3b71f';
  for (let x = -40; x < size + 80; x += 48) {
    ctxMap.beginPath();
    ctxMap.moveTo(x, 458);
    ctxMap.lineTo(x + 22, 458);
    ctxMap.lineTo(x + 56, 396);
    ctxMap.lineTo(x + 34, 396);
    ctxMap.closePath();
    ctxMap.fill();
  }
  ctxMap.restore();
  ctxMap.strokeStyle = '#1c2026';
  ctxMap.lineWidth = 4;
  ctxMap.beginPath();
  ctxMap.roundRect(38, 396, size - 76, 62, 16);
  ctxMap.stroke();

  // Four corner bolts
  for (const bx of [58, size - 58]) {
    for (const by of [58, size - 58]) {
      ctxMap.fillStyle = '#5f6874';
      ctxMap.beginPath();
      ctxMap.arc(bx, by, 10, 0, Math.PI * 2);
      ctxMap.fill();
      ctxMap.strokeStyle = '#1c2026';
      ctxMap.lineWidth = 2.5;
      ctxMap.stroke();
      ctxMap.beginPath();
      ctxMap.moveTo(bx - 5, by - 4);
      ctxMap.lineTo(bx + 5, by + 4);
      ctxMap.stroke();
    }
  }

  // Cheerful band-aid + smiley sticker slightly askew (gives instant heart!)
  drawBandAid(ctxMap, 118, 360, 0.92, -0.28);
  drawSmileySticker(ctxMap, 408, 162, 38, 0.16);

  // Subtle grime & edge chips
  ctxMap.fillStyle = 'rgba(30, 22, 10, 0.08)';
  for (let i = 0; i < 65; i++) {
    const gx = hash2(i, 2, 701) * size;
    const gy = hash2(i, 5, 709) * size;
    const gr = 1 + hash2(i, 9, 719) * 3;
    ctxMap.beginPath();
    ctxMap.arc(gx, gy, gr, 0, Math.PI * 2);
    ctxMap.fill();
  }

  // Height map for subtle normal bevels
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.min(x, size - 1 - x) / size;
      const dy = Math.min(y, size - 1 - y) / size;
      const rim = Math.min(dx, dy);
      const plate = rim < 0.045 ? 0.25 : rim < 0.065 ? 0.85 : 0.72;
      const micro = fbmTileable(x / size, y / size, 16, 2, 613) * 0.03;
      h[y * size + x] = plate + micro;
    }
  }

  // Roughness map (glossy enamel, slightly rougher border/stickers)
  ctxRough.fillStyle = '#484848'; // ~0.28
  ctxRough.fillRect(0, 0, size, size);
  ctxRough.strokeStyle = '#a0a0a0';
  ctxRough.lineWidth = 18;
  ctxRough.strokeRect(22, 22, size - 44, size - 44);
  ctxRough.fillStyle = '#8e8e8e';
  ctxRough.beginPath();
  ctxRough.arc(408, 162, 40, 0, Math.PI * 2);
  ctxRough.fill();

  return {
    map: configureTex(cMap, 1, 1, true),
    normalMap: configureTex(buildNormalFromHeight(h, size, 2.8), 1, 1, false),
    roughnessMap: configureTex(cRough, 1, 1, false),
  };
}

function makeCeramicWhite(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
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
      const edge = Math.min((u * 2) % 1, 1 - ((u * 2) % 1), (v * 2) % 1, 1 - ((v * 2) % 1));
      const seam = edge < 0.022 ? 0 : smoothstep((edge - 0.022) / 0.03);
      const n = fbmTileable(u, v, 8, 3, 223);
      const dirt = Math.max(0, fbmTileable(u, v, 4, 3, 239) - 0.62) * 0.6;
      h[y * size + x] = seam * 0.8 + (1 - seam) * 0.25 + n * 0.04;

      const shade = (232 + (n - 0.5) * 14) * (0.55 + 0.45 * seam) - dirt * 46;
      const p = (y * size + x) * 4;
      mapImg.data[p] = clampByte(shade);
      mapImg.data[p + 1] = clampByte(shade * 0.985);
      mapImg.data[p + 2] = clampByte(shade * 0.945);
      mapImg.data[p + 3] = 255;

      const rough = Math.max(0.18, Math.min(0.8, 0.26 + (1 - seam) * 0.45 + dirt * 0.35));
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
    map: configureTex(cMap, 1, 1, true),
    normalMap: configureTex(buildNormalFromHeight(h, size, 1.8), 1, 1, false),
    roughnessMap: configureTex(cRough, 1, 1, false),
  };
}

function makeCanisterLabel(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(512, 256);
  // Warm ceramic base
  ctx.fillStyle = '#e7e1d3';
  ctx.fillRect(0, 0, 512, 256);

  // Yellow & charcoal industrial stripes
  ctx.fillStyle = '#f0b118';
  ctx.fillRect(0, 0, 512, 42);
  ctx.fillStyle = '#242930';
  ctx.fillRect(0, 42, 512, 10);
  ctx.fillRect(0, 198, 512, 10);
  ctx.fillStyle = '#f0b118';
  ctx.fillRect(0, 208, 512, 48);

  // Technical markings
  ctx.fillStyle = '#1e242c';
  ctx.font = 'bold 34px "Arial Black", sans-serif';
  ctx.fillText('CUSTODIAL CORE', 28, 106);
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#3c4957';
  ctx.fillText('PRESSURIZED · 14.2 BAR', 28, 138);
  ctx.fillText('DO NOT SHAKE (MUCH)', 28, 166);

  // Tiny smiley sticker on the back tank too!
  drawSmileySticker(ctx, 430, 124, 28, -0.14);

  return configureTex(c, 1, 1, true);
}

function makeHazardBand(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 64);
  ctx.fillStyle = '#1b1f25';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#f2b51d';
  for (let x = -64; x < 320; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 22, 64);
    ctx.lineTo(x + 54, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(0, 0, 256, 64);
  return configureTex(c, 2, 1, true);
}

export function createPatchTextureSet(): PatchTextureSet {
  const chassis = makeSafetyYellowChassis();
  const chest = makeChestDecal();
  const ceramic = makeCeramicWhite();
  const canisterMap = makeCanisterLabel();
  const hazardBand = makeHazardBand();

  const all: THREE.Texture[] = [
    chassis.map,
    chassis.normalMap,
    chassis.roughnessMap,
    chest.map,
    chest.normalMap,
    chest.roughnessMap,
    ceramic.map,
    ceramic.normalMap,
    ceramic.roughnessMap,
    canisterMap,
    hazardBand,
  ];

  return {
    chassisMap: chassis.map,
    chassisNormalMap: chassis.normalMap,
    chassisRoughnessMap: chassis.roughnessMap,
    chestDecalMap: chest.map,
    chestDecalNormalMap: chest.normalMap,
    chestDecalRoughnessMap: chest.roughnessMap,
    ceramicMap: ceramic.map,
    ceramicNormalMap: ceramic.normalMap,
    ceramicRoughnessMap: ceramic.roughnessMap,
    canisterMap,
    hazardBand,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
  ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
  ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
  ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function createPatchVisorTexture(): PatchVisorController {
  const W = 512;
  const H = 256;
  const [canvas, ctx] = createCanvas(W, H);
  const texture = keepLive(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  let mood: PatchMood = 'idle';
  let blinkTimer = 2.6;
  let blinkProgress = 0; // 0 open, 1 closed
  let doubleBlinkQueued = false;
  let moodAge = 0;
  let glanceX = 0;
  let glanceTargetX = 0;
  let glanceY = 0;
  let glanceTargetY = 0;
  let glanceTimer = 1.8;
  let redrawAccum = 0;
  let dirtyImmediate = true;

  const drawFrame = (t: number) => {
    // Deep smoked optical glass faceplate
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.5, W * 0.58);
    bg.addColorStop(0, '#0b1824');
    bg.addColorStop(0.65, '#050b12');
    bg.addColorStop(1, '#020509');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle scanline grid (LED visor matrix feel)
    ctx.fillStyle = 'rgba(110, 220, 255, 0.032)';
    for (let y = 0; y < H; y += 6) {
      ctx.fillRect(0, y, W, 2);
    }

    // Soft glass reflection streak along top-left
    const sheen = ctx.createLinearGradient(0, 0, W * 0.4, H * 0.55);
    sheen.addColorStop(0, 'rgba(170, 235, 255, 0.14)');
    sheen.addColorStop(0.45, 'rgba(170, 235, 255, 0.03)');
    sheen.addColorStop(1, 'rgba(170, 235, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W * 0.55, 0);
    ctx.lineTo(W * 0.22, H * 0.65);
    ctx.lineTo(0, H * 0.45);
    ctx.closePath();
    ctx.fill();

    // Subtle bezel border glow tinted by mood
    const borderCol =
      mood === 'combat'
        ? 'rgba(255, 174, 62, 0.35)'
        : mood === 'hit'
        ? 'rgba(255, 98, 72, 0.45)'
        : mood === 'build'
        ? 'rgba(104, 255, 214, 0.36)'
        : mood === 'happy'
        ? 'rgba(108, 255, 200, 0.36)'
        : 'rgba(82, 228, 255, 0.26)';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(10, 10, W - 20, H - 20, 42);
    ctx.stroke();

    const eyeLX = W * 0.32 + glanceX;
    const eyeRX = W * 0.68 + glanceX;
    const eyeCY = H * 0.52 + glanceY + Math.sin(t * 2.2) * 2.2;
    const openScale = Math.max(0.08, 1 - blinkProgress);

    ctx.save();
    if (mood === 'idle') {
      // Friendly rounded cyan eyes with gentle curious glint
      const ew = 58;
      const eh = 72 * openScale;
      for (const ex of [eyeLX, eyeRX]) {
        ctx.save();
        ctx.shadowColor = '#28e6ff';
        ctx.shadowBlur = 28;
        ctx.fillStyle = '#4ef2ff';
        ctx.beginPath();
        ctx.roundRect(ex - ew / 2, eyeCY - eh / 2, ew, eh, Math.min(26, eh * 0.48));
        ctx.fill();

        // Brighter inner core
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#d8fbff';
        ctx.beginPath();
        ctx.roundRect(ex - ew * 0.32, eyeCY - eh * 0.34, ew * 0.64, eh * 0.64, Math.min(18, eh * 0.35));
        ctx.fill();

        // Curious soft glint dot when open
        if (openScale > 0.45) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex - 11, eyeCY - eh * 0.19, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(ex + 12, eyeCY + eh * 0.14, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      // Subtle tiny happy cheeks dot
      ctx.fillStyle = 'rgba(80, 240, 255, 0.22)';
      ctx.beginPath();
      ctx.ellipse(eyeLX - 34, eyeCY + 44, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(eyeRX + 34, eyeCY + 44, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mood === 'combat') {
      // Determined angled amber-cyan eyes
      const pulse = 0.94 + Math.sin(t * 10) * 0.06;
      const eh = 54 * openScale * pulse;
      for (let i = 0; i < 2; i++) {
        const s = i === 0 ? -1 : 1;
        const ex = i === 0 ? eyeLX : eyeRX;
        ctx.save();
        ctx.translate(ex, eyeCY);
        ctx.rotate(s * -0.18);
        ctx.shadowColor = '#ff9c2a';
        ctx.shadowBlur = 26;
        ctx.fillStyle = '#ffbb3d';
        ctx.beginPath();
        // Sharp determined brow edge angled inward
        ctx.moveTo(-36, -eh * 0.28 + s * 11);
        ctx.lineTo(36, -eh * 0.28 - s * 11);
        ctx.quadraticCurveTo(40, eh * 0.55, 0, eh * 0.58);
        ctx.quadraticCurveTo(-40, eh * 0.55, -36, -eh * 0.28 + s * 11);
        ctx.closePath();
        ctx.fill();

        // Cyan hot pupil focus bar
        ctx.shadowColor = '#58eeff';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#dffbff';
        ctx.beginPath();
        ctx.roundRect(-16, -eh * 0.04, 32, Math.max(4, eh * 0.34), 6);
        ctx.fill();
        ctx.restore();
      }
      // Subtle targeting ticks at corners
      ctx.strokeStyle = 'rgba(255, 190, 80, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(46, 52);
      ctx.lineTo(46, 36);
      ctx.lineTo(74, 36);
      ctx.moveTo(W - 46, 52);
      ctx.lineTo(W - 46, 36);
      ctx.lineTo(W - 74, 36);
      ctx.stroke();
    } else if (mood === 'hit') {
      // Surprised wide rings with glitch flicker
      const jitterX = (Math.sin(t * 73) > 0.2 ? 1 : -1) * (moodAge < 0.25 ? 8 : 3);
      const jitterY = Math.cos(t * 61) * 4;
      const flicker = Math.sin(t * 52) > -0.65 ? 1 : 0.45;
      ctx.globalAlpha = flicker;

      for (const ex of [eyeLX, eyeRX]) {
        const cx = ex + jitterX;
        const cy = eyeCY + jitterY;
        ctx.save();
        ctx.shadowColor = '#ff5a3c';
        ctx.shadowBlur = 24;
        ctx.strokeStyle = '#ff9268';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.stroke();

        // Inner startled tiny dot
        ctx.fillStyle = '#fff0b8';
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Glitch scan bars across visor
      ctx.fillStyle = 'rgba(255, 120, 80, 0.28)';
      const barY = ((t * 420) % H);
      ctx.fillRect(16, barY, W - 32, 9);
      ctx.fillStyle = 'rgba(100, 240, 255, 0.24)';
      ctx.fillRect(28, (barY + 95) % H, W - 56, 5);
    } else if (mood === 'dash') {
      // Squinted aerodynamic speed arcs leaning back
      for (let i = 0; i < 2; i++) {
        const s = i === 0 ? -1 : 1;
        const ex = i === 0 ? eyeLX : eyeRX;
        ctx.save();
        ctx.translate(ex, eyeCY);
        ctx.shadowColor = '#54f0ff';
        ctx.shadowBlur = 28;
        ctx.strokeStyle = '#8ef8ff';
        ctx.lineWidth = 15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s * -38, -22);
        ctx.quadraticCurveTo(s * 12, -2, s * 40, 2);
        ctx.lineTo(s * -36, 20);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(s * -32, -17);
        ctx.lineTo(s * 28, 2);
        ctx.stroke();
        ctx.restore();
      }
      // Subtle horizontal speed streaks
      ctx.fillStyle = 'rgba(110, 245, 255, 0.32)';
      for (let i = 0; i < 4; i++) {
        const sy = 56 + i * 48;
        const sx = ((t * 580 + i * 130) % (W + 120)) - 120;
        ctx.fillRect(sx, sy, 84, 3);
      }
    } else if (mood === 'build') {
      // Focused reticle / sparkle blueprint eyes
      // Left eye: rotating cyan aperture reticle
      ctx.save();
      ctx.translate(eyeLX, eyeCY);
      ctx.shadowColor = '#4effcc';
      ctx.shadowBlur = 22;
      ctx.strokeStyle = '#5effd2';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.rotate(t * 1.4);
      ctx.strokeStyle = '#c8fff0';
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#eafffa';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Right eye: focused rounded scan lens + twinkle
      ctx.save();
      ctx.translate(eyeRX, eyeCY);
      ctx.shadowColor = '#56ecff';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#62f2ff';
      const rh = 58 * openScale;
      ctx.beginPath();
      ctx.roundRect(-28, -rh / 2, 56, rh, Math.min(22, rh * 0.45));
      ctx.fill();
      ctx.fillStyle = '#eaffff';
      ctx.beginPath();
      ctx.roundRect(-16, -rh * 0.28, 32, rh * 0.56, 12);
      ctx.fill();
      ctx.restore();

      // Sparkles flanking visor
      drawSparkle(ctx, eyeRX + 48, eyeCY - 34, 10 + Math.sin(t * 6) * 2.5, '#b6ffea');
      drawSparkle(ctx, eyeLX - 50, eyeCY + 32, 7 + Math.cos(t * 7) * 2, '#9cf8ff');
    } else {
      // 'happy': joyful curved ^ ^ crescent eyes + floating sparkles!
      const bounce = Math.abs(Math.sin(t * 7)) * 6;
      for (const ex of [eyeLX, eyeRX]) {
        ctx.save();
        ctx.translate(ex, eyeCY + 14 - bounce);
        ctx.shadowColor = '#52ffd0';
        ctx.shadowBlur = 28;
        ctx.strokeStyle = '#6effd6';
        ctx.lineWidth = 16;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 8, 34, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#eafff9';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 8, 34, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
        ctx.restore();
      }
      // Rosy happy blush
      ctx.fillStyle = 'rgba(255, 138, 126, 0.42)';
      ctx.beginPath();
      ctx.ellipse(eyeLX - 34, eyeCY + 36, 19, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(eyeRX + 34, eyeCY + 36, 19, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Twinkling happy stars
      drawSparkle(ctx, W * 0.5, 58 + Math.sin(t * 5) * 4, 11 + Math.sin(t * 9) * 3, '#fff19c');
      drawSparkle(ctx, 84, 72 + Math.cos(t * 6) * 5, 9 + Math.cos(t * 8) * 2.5, '#a8ffea');
      drawSparkle(ctx, W - 84, 76 + Math.sin(t * 6.5) * 5, 9 + Math.sin(t * 8.5) * 2.5, '#a8ffea');
    }
    ctx.restore();

    texture.needsUpdate = true;
  };

  drawFrame(0);

  return {
    texture,
    setMood: (next: PatchMood) => {
      if (next !== mood) {
        mood = next;
        moodAge = 0;
        blinkProgress = 0;
        dirtyImmediate = true;
      }
    },
    update: (t: number, dt: number) => {
      moodAge += dt;

      // Occasional subtle curious eye drift in idle/build
      if (mood === 'idle' || mood === 'build') {
        glanceTimer -= dt;
        if (glanceTimer <= 0) {
          glanceTimer = 1.6 + Math.random() * 2.4;
          glanceTargetX = (Math.random() - 0.5) * (mood === 'idle' ? 18 : 10);
          glanceTargetY = (Math.random() - 0.5) * (mood === 'idle' ? 8 : 5);
        }
      } else {
        glanceTargetX = 0;
        glanceTargetY = 0;
      }
      glanceX += (glanceTargetX - glanceX) * Math.min(1, dt * 6);
      glanceY += (glanceTargetY - glanceY) * Math.min(1, dt * 6);

      // Natural blinking cycle (occasional double blink!)
      const prevBlink = blinkProgress;
      if (mood === 'idle' || mood === 'combat' || mood === 'build') {
        blinkTimer -= dt;
        if (blinkTimer <= 0) {
          blinkProgress += dt * 11;
          if (blinkProgress >= 1.0) {
            blinkProgress = 1.0;
            blinkTimer = 0.001; // switch to reopening on next tick via negative flip
            if (doubleBlinkQueued) {
              doubleBlinkQueued = false;
              blinkTimer = 0.14;
            } else {
              doubleBlinkQueued = Math.random() < 0.22;
              blinkTimer = 2.4 + Math.random() * 3.0;
            }
          }
        } else if (blinkProgress > 0) {
          blinkProgress = Math.max(0, blinkProgress - dt * 10);
        }
      } else {
        blinkProgress = 0;
      }

      // Throttle 512x256 canvas blur + GPU texImage2D upload to ~30 Hz (immediate on mood flip / blink)
      redrawAccum += dt;
      const isBlinking = blinkProgress > 0 || prevBlink > 0;
      if (dirtyImmediate || redrawAccum >= (isBlinking ? 1 / 45 : 1 / 30)) {
        redrawAccum = 0;
        dirtyImmediate = false;
        drawFrame(t);
      }
    },
    dispose: () => {
      texture.dispose();
    },
  };
}
