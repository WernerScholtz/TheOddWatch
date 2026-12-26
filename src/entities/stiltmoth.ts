import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import { NO_DRAW } from './alienDraw';
import type { AlienVisualRig, LimbRig } from './aliens';

/**
 * Stiltmoth — AA-grade A+B hybrid replacement for the `stalker` species.
 *
 * One nocturnal predator, two iconic silhouettes driven on the GPU by 3-target
 * spherical shoulder-hinge morph targets (zero mid-swing crease or tabletop fold):
 *   - Folded (`flare = 0`): narrow funeral-cloak stalker that slips through 0.9 m
 *     doorways, brooding iridescent compound eyes with recessed amber tapetum
 *     pinpricks, dark obsidian-umber moth ruff bearing a mottled bone-ash
 *     Death's-Head skull marking, and false eyespots half-glimpsed on the flanks.
 *   - Flared (`flare = 1`): swept hawk-moth threat display unveiling smoky glaring
 *     eyespots with raised branching vein normals, deeply scalloped coat-tail
 *     hindwings, sculpted tegulae shoulder pads, armored sternal chest plates,
 *     furred mantis arms, and a segmented barbed lance proboscis.
 */

export interface StiltmothWingRig {
  /** 3-target spherical-hinge morph wings (targets 0/1/2 = cubic Bézier arc to full threat display) */
  foreWings: THREE.Mesh[];
  hindWings: THREE.Mesh[];
  /** Curved segmented barbed lance proboscis */
  proboscis: THREE.Object3D;
  proboscisBaseRotX: number;
  proboscisBasePosZ: number;
  /** Owned per-instance wing materials */
  wingForeMat: THREE.MeshPhysicalMaterial;
  wingHindMat: THREE.MeshPhysicalMaterial;
  /** Current smoothed flare 0..1 */
  flare: number;
  /** Base forewing emissive intensity (synced cleanly with strain styling) */
  baseWingGlow: number;
  /** Foot tip local offsets relative to each leg's lowerPivot for exact ground contact */
  legFootOffsets: THREE.Vector3[];
}

interface StiltmothAssets {
  furDiffuse: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  abdomenMap: THREE.CanvasTexture;
  chitinMap: THREE.CanvasTexture;
  chitinNormal: THREE.CanvasTexture;
  chitinRough: THREE.CanvasTexture;
  hexNormal: THREE.CanvasTexture;
  featherMap: THREE.CanvasTexture;
  featherAlpha: THREE.CanvasTexture;
  wingForeMap: THREE.CanvasTexture;
  wingForeAlpha: THREE.CanvasTexture;
  wingForeNormal: THREE.CanvasTexture;
  wingForeRough: THREE.CanvasTexture;
  wingForeGlow: THREE.CanvasTexture;
  wingHindMap: THREE.CanvasTexture;
  wingHindAlpha: THREE.CanvasTexture;
  wingHindNormal: THREE.CanvasTexture;
  wingHindRough: THREE.CanvasTexture;
  eyeGlintTex: THREE.CanvasTexture;
}

const assetCache = new WeakMap<TextureLibrary, StiltmothAssets>();

const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(x: number, y: number, z: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise3(x: number, y: number, z: number): number {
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

function fbm3(x: number, y: number, z: number, octaves = 4): number {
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

function makeCanvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  return c;
}

function makeTex(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
}

function makeRepeatingTex(canvas: HTMLCanvasElement, srgb: boolean, rx = 1, ry = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}

/** Fast 3x3 Sobel heightfield-to-tangent-space-normal converter */
function heightCanvasToNormalCanvas(src: HTMLCanvasElement, strength = 2.6, wrap = false): HTMLCanvasElement {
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

// ------------------------------------------------------------------ procedural PBR textures

function drawWingVeins(g: CanvasRenderingContext2D, S: number, kind: 'fore' | 'hind', strokeStyle: string, widthScale = 1): void {
  g.lineCap = 'round';
  g.strokeStyle = strokeStyle;
  // Thick leading costal spar + radial vein network with natural Y-branches
  const mainCount = kind === 'fore' ? 11 : 9;
  for (let i = 0; i < mainCount; i++) {
    const v = 0.03 + (i / (mainCount - 1)) * 0.94;
    const isCostal = i === 0 || i === 1;
    const baseW = (kind === 'fore' ? (isCostal ? 7.2 : 4.6) : 3.4) * (S / 1024) * widthScale;
    g.lineWidth = baseW;
    const x0 = S * mix(0.42, v, 0.20);
    const cx1 = S * mix(0.46, v, 0.62);
    const cy1 = S * 0.27;
    const cx2 = S * v;
    const cy2 = S * 0.54;
    const xEnd = S * v;
    g.beginPath();
    g.moveTo(x0, 0);
    g.bezierCurveTo(cx1, cy1, cx2, cy2, xEnd, S);
    g.stroke();

    // Organic Y-branch forks in outer half of wing membrane
    if (i >= 1 && i <= mainCount - 2) {
      g.lineWidth = baseW * 0.58;
      const bx = S * mix(0.46, v, 0.84);
      const by = S * (0.42 + (i % 3) * 0.09);
      const forkDir = (i % 2 === 0 ? 1 : -1) * 0.055 * S;
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo(bx + forkDir * 0.6, by + S * 0.24, Math.min(S, Math.max(0, xEnd + forkDir)), S);
      g.stroke();
    }
  }
}

function createWingTextures(kind: 'fore' | 'hind'): {
  map: THREE.CanvasTexture;
  alpha: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
  glow: THREE.CanvasTexture;
} {
  const S = kind === 'fore' ? 1024 : 512;
  const NS = kind === 'fore' ? 512 : 256;
  const rng = makeRng(kind === 'fore' ? 173 : 311);
  const A = new THREE.Color(0x0f0c0c).convertLinearToSRGB();
  const B = new THREE.Color(0x2e2520).convertLinearToSRGB();
  const D = new THREE.Color(0xb6a080).convertLinearToSRGB();

  const colorCanvas = makeCanvas(S, S, (g) => {
    const d = g.createImageData(S, S);
    for (let y = 0; y < S; y++) {
      const u = y / S;
      for (let x = 0; x < S; x++) {
        const v = x / S;
        const n = fbm3(v * 7.5, u * 7.5, 2, 4);
        const f = fbm3(v * 84, u * 24, 4, 2);
        const t = smoothstep(0.28, 0.74, n + 0.16 * Math.sin(u * 25 + n * 8 + Math.sin(v * 7) * 1.4));
        let r = mix(A.r, B.r, t);
        let gg = mix(A.g, B.g, t);
        let b = mix(A.b, B.b, t);

        const band =
          smoothstep(0.032, 0, Math.abs(u - 0.80 - 0.045 * Math.sin(v * 11) - 0.04 * n)) * 0.82 +
          smoothstep(0.020, 0, Math.abs(u - 0.24 - 0.03 * Math.sin(v * 14) - 0.03 * n)) * 0.56 +
          smoothstep(0.020, 0, Math.abs(u - 0.90 - 0.03 * Math.sin(v * 16))) * 0.46;
        const str = kind === 'hind' ? 0.62 : 0.78;
        r = mix(r, D.r, band * str);
        gg = mix(gg, D.g, band * str);
        b = mix(b, D.b, band * str);

        if (kind === 'fore') {
          // Subtle owl-moth barring + dark velvety costal & outer border
          const bar =
            smoothstep(0.022, 0, Math.abs(Math.sin(u * 38 + n * 4.5 + Math.sin(v * 9) * 0.8))) *
            (0.26 + 0.30 * smoothstep(0.28, 0.9, u));
          r = mix(r, D.r * 0.52, bar * 0.46);
          gg = mix(gg, D.g * 0.47, bar * 0.46);
          b = mix(b, D.b * 0.42, bar * 0.46);
          const edge = smoothstep(0.78, 1.0, u) * 0.46 + (1 - smoothstep(0.0, 0.08, v)) * 0.36;
          r *= 1 - edge;
          gg *= 1 - edge;
          b *= 1 - edge;
        }

        // Powdery overlapping moth-scale shingle grain
        const k = (0.64 + 0.66 * f) * (1 - 0.20 * smoothstep(0.86, 1, u));
        const i = (y * S + x) * 4;
        d.data[i] = Math.min(255, Math.max(0, r * k * 255));
        d.data[i + 1] = Math.min(255, Math.max(0, gg * k * 255));
        d.data[i + 2] = Math.min(255, Math.max(0, b * k * 255));
        d.data[i + 3] = 255;
      }
    }
    g.putImageData(d, 0, 0);

    drawWingVeins(g, S, kind, 'rgba(6,5,7,0.74)', 1.0);

    if (kind === 'fore') {
      g.save();
      g.translate(0.45 * S, 0.46 * S);
      g.scale(0.24 * S, 0.26 * S);

      // Deep velvety soot halo surrounding the false eye
      const halo = g.createRadialGradient(0, 0, 0.42, 0, 0, 1.54);
      halo.addColorStop(0, 'rgba(4,3,5,0.96)');
      halo.addColorStop(0.68, 'rgba(6,5,8,0.68)');
      halo.addColorStop(1, 'rgba(6,5,8,0)');
      g.fillStyle = halo;
      g.beginPath();
      g.arc(0, 0, 1.54, 0, Math.PI * 2);
      g.fill();

      // 1,350 layered radial moth-scale strokes transitioning sepia -> warm ochre -> antique bone-gold
      for (let i = 0; i < 1350; i++) {
        const a = rng() * Math.PI * 2;
        const r0 = 0.52 + rng() * 0.16;
        const r1 = 0.84 + rng() * 0.38;
        const tier = rng();
        g.strokeStyle =
          tier < 0.28
            ? 'rgba(16,11,9,0.78)'
            : tier < 0.55
            ? '#6c4d2d'
            : tier < 0.82
            ? '#a47e4c'
            : '#d6c198';
        g.globalAlpha = 0.34 + rng() * 0.30;
        g.lineWidth = 0.012 + rng() * 0.012;
        g.beginPath();
        g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        g.stroke();
      }
      g.globalAlpha = 1;

      // Smoky concentric golden-ochre / sepia iris rings
      const iris = g.createRadialGradient(0, 0, 0.28, 0, 0, 0.96);
      iris.addColorStop(0, '#070304');
      iris.addColorStop(0.44, '#050406');
      iris.addColorStop(0.53, '#6f4f2c');
      iris.addColorStop(0.64, '#a88352');
      iris.addColorStop(0.73, '#d7c299');
      iris.addColorStop(0.83, '#583f28');
      iris.addColorStop(0.91, 'rgba(10,6,6,0.92)');
      iris.addColorStop(1, 'rgba(10,6,6,0)');
      g.globalAlpha = 0.88;
      g.fillStyle = iris;
      g.beginPath();
      g.arc(0, 0, 0.96, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;

      // Deep velvet-void oval pupil
      g.fillStyle = '#020103';
      g.beginPath();
      g.ellipse(0, 0.04, 0.35, 0.50, 0, 0, Math.PI * 2);
      g.fill();

      // Subtle smoky blue-slate inner depth crescent (natural Owl/Saturnia moth optical sheen)
      const mist = g.createRadialGradient(-0.10, -0.06, 0.02, -0.06, 0.0, 0.38);
      mist.addColorStop(0, 'rgba(154,168,178,0.26)');
      mist.addColorStop(0.55, 'rgba(128,112,88,0.15)');
      mist.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = mist;
      g.beginPath();
      g.ellipse(-0.08, -0.03, 0.24, 0.32, -0.22, 0, Math.PI * 2);
      g.fill();

      // Silky curved crescent of powdery silver-ochre moth scales inside the upper-inner pupil rim (zero jagged scratch look!)
      for (let i = 0; i < 88; i++) {
        const uArc = i / 87;
        const ang = -2.52 + uArc * 1.18 + (rng() - 0.5) * 0.06;
        const bell = Math.sin(uArc * Math.PI);
        const rx = 0.215 + (rng() - 0.5) * 0.028;
        const ry = 0.305 + (rng() - 0.5) * 0.036;
        const px = Math.cos(ang) * rx - 0.01;
        const py = Math.sin(ang) * ry + 0.04;
        const dotR = (0.010 + rng() * 0.015) * (0.45 + 0.75 * bell);
        g.fillStyle = i % 3 === 0 ? `rgba(232,216,184,${(0.32 * bell).toFixed(3)})` : `rgba(182,190,196,${(0.24 * bell).toFixed(3)})`;
        g.beginPath();
        g.ellipse(px, py, dotR * 1.35, dotR * 0.72, ang + Math.PI * 0.5, 0, Math.PI * 2);
        g.fill();
      }

      // Brooding dark upper brow shadow across the top of the false eye
      const brow = g.createLinearGradient(0, -1.15, 0, -0.02);
      brow.addColorStop(0, 'rgba(4,3,5,0.96)');
      brow.addColorStop(0.62, 'rgba(5,4,6,0.72)');
      brow.addColorStop(1, 'rgba(5,4,6,0)');
      g.fillStyle = brow;
      g.beginPath();
      g.moveTo(-1.35, -1.25);
      g.lineTo(1.35, -1.25);
      g.lineTo(1.35, -0.24);
      g.quadraticCurveTo(0, 0.08, -1.35, -0.42);
      g.closePath();
      g.fill();
      g.restore();
    }
  });

  // Wing PBR heightfield -> tangent-space normalMap + velvet-vs-vein roughnessMap
  const heightCanvas = makeCanvas(NS, NS, (g) => {
    const d = g.createImageData(NS, NS);
    for (let y = 0; y < NS; y++) {
      const u = y / NS;
      for (let x = 0; x < NS; x++) {
        const v = x / NS;
        // Directional moth-scale micro-shingles
        const sc = fbm3(v * 68, u * 26, 7, 2);
        const ripple = 0.5 + 0.5 * Math.sin(u * 95 + sc * 3.5);
        const val = Math.floor((0.28 + 0.34 * sc + 0.14 * ripple) * 255);
        const idx = (y * NS + x) * 4;
        d.data[idx] = d.data[idx + 1] = d.data[idx + 2] = val;
        d.data[idx + 3] = 255;
      }
    }
    g.putImageData(d, 0, 0);
    // Raised tubular branching wing veins (soft matte organic ridges, never harsh chrome wires!)
    drawWingVeins(g, NS, kind, 'rgba(220,220,220,0.44)', 1.25);
    drawWingVeins(g, NS, kind, 'rgba(240,240,240,0.34)', 0.60);
    if (kind === 'fore') {
      // Subtle raised powdery velvet collar around the eyespot (softens veins passing through the eye)
      g.save();
      g.translate(0.45 * NS, 0.46 * NS);
      g.scale(0.24 * NS, 0.26 * NS);
      const ring = g.createRadialGradient(0, 0, 0.38, 0, 0, 1.05);
      ring.addColorStop(0, 'rgba(92,92,92,0.55)');
      ring.addColorStop(0.55, 'rgba(155,155,155,0.45)');
      ring.addColorStop(0.75, 'rgba(175,175,175,0.45)');
      ring.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = ring;
      g.beginPath();
      g.arc(0, 0, 1.05, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  });
  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, kind === 'fore' ? 1.25 : 1.05, false);

  const roughCanvas = makeCanvas(NS, NS, (g) => {
    // Velvety ultra-matte moth scales (~0.93) with matte costal edge (~0.96) & subtly satiny dark veins (~0.78)
    g.fillStyle = 'rgb(238,238,238)';
    g.fillRect(0, 0, NS, NS);
    const costalMatte = g.createLinearGradient(0, 0, NS * 0.14, 0);
    costalMatte.addColorStop(0, 'rgb(248,248,248)');
    costalMatte.addColorStop(1, 'rgba(248,248,248,0)');
    g.fillStyle = costalMatte;
    g.fillRect(0, 0, NS * 0.14, NS);
    drawWingVeins(g, NS, kind, 'rgba(198,198,198,0.75)', 1.05);
    if (kind === 'fore') {
      g.save();
      g.translate(0.45 * NS, 0.46 * NS);
      g.scale(0.24 * NS, 0.26 * NS);
      g.fillStyle = 'rgba(205,205,205,0.65)';
      g.beginPath();
      g.ellipse(0, 0.04, 0.34, 0.48, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  });

  const alphaCanvas = makeCanvas(S, S, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#000';
    const amt = kind === 'hind' ? 0.82 : 0.65;
    // Organic torn outer trailing lobes + fine frayed hair-fringe notches
    for (let i = 0; i < 32; i++) {
      const x = ((i + rng()) / 32) * S;
      const w = (S * 0.009 + rng() * S * 0.025) * (0.7 + amt * 0.55);
      const h = (S * 0.04 + rng() * S * 0.17) * amt;
      g.beginPath();
      g.moveTo(x - w, S + 4);
      g.quadraticCurveTo(x - w * 0.15, S - h * 0.45, x + (rng() - 0.5) * S * 0.02, S - h);
      g.quadraticCurveTo(x + w * 0.35, S - h * 0.55, x + w, S + 4);
      g.fill();
    }
    // Delicate fibrous trailing edge serration
    g.strokeStyle = '#000';
    for (let i = 0; i < 95; i++) {
      const x = rng() * S;
      const len = S * (0.015 + rng() * 0.042);
      g.lineWidth = Math.max(1.2, S * 0.0022);
      g.beginPath();
      g.moveTo(x, S + 2);
      g.lineTo(x + (rng() - 0.5) * S * 0.008, S - len);
      g.stroke();
    }
    // Subtle edge-adjacent fray nicks ONLY near the outer tattered trailing margin (never mid-wing pinhole dashes!)
    const holes = kind === 'hind' ? 5 : 3;
    for (let i = 0; i < holes; i++) {
      const x = S * (0.14 + 0.74 * rng());
      const y = S * (0.87 + 0.11 * rng());
      const r = S * (0.008 + rng() * 0.012);
      g.beginPath();
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const q = r * (0.65 + 0.65 * rng());
        if (k === 0) g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 1.25);
        else g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 1.25);
      }
      g.fill();
    }
  });

  const glowCanvas = makeCanvas(kind === 'fore' ? 512 : 64, kind === 'fore' ? 512 : 64, (g, w, h) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    if (kind !== 'fore') return;
    // Very faint warm parchment backlit warmth along outer trailing fringe
    const rim = g.createLinearGradient(0, h * 0.72, 0, h);
    rim.addColorStop(0, 'rgba(0,0,0,0)');
    rim.addColorStop(0.65, 'rgba(92,62,32,0.18)');
    rim.addColorStop(1, 'rgba(130,86,42,0.34)');
    g.fillStyle = rim;
    g.fillRect(0, h * 0.72, w, h * 0.28);

    g.save();
    g.translate(0.45 * w, 0.46 * h);
    g.scale(0.24 * w, 0.26 * h);
    const ring = g.createRadialGradient(0, 0, 0.42, 0, 0, 1.05);
    ring.addColorStop(0, 'rgba(0,0,0,0)');
    ring.addColorStop(0.50, 'rgba(130,92,48,0.42)');
    ring.addColorStop(0.72, 'rgba(218,190,144,0.88)');
    ring.addColorStop(0.92, 'rgba(72,48,26,0.32)');
    ring.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ring;
    g.beginPath();
    g.arc(0, 0, 1.05, 0, Math.PI * 2);
    g.fill();

    // Soft smoky internal optical highlight (matches diffuse dappled catchlight, zero rigid worm C!)
    const catchGlow = g.createRadialGradient(-0.10, -0.05, 0.02, -0.08, -0.02, 0.30);
    catchGlow.addColorStop(0, 'rgba(218,200,168,0.44)');
    catchGlow.addColorStop(0.6, 'rgba(165,140,104,0.18)');
    catchGlow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = catchGlow;
    g.beginPath();
    g.arc(-0.08, -0.02, 0.30, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = 'rgba(0,0,0,0.88)';
    g.beginPath();
    g.moveTo(-1.25, -1.25);
    g.lineTo(1.25, -1.25);
    g.lineTo(1.25, -0.24);
    g.quadraticCurveTo(0, 0.06, -1.25, -0.44);
    g.closePath();
    g.fill();
    g.restore();
  });

  return {
    map: makeTex(colorCanvas, true),
    alpha: makeTex(alphaCanvas, false),
    normal: makeTex(normalCanvas, false),
    rough: makeTex(roughCanvas, false),
    glow: makeTex(glowCanvas, true),
  };
}

function createChitinTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const S = 512;
  const rng = makeRng(809);
  const diffuseCanvas = makeCanvas(S, S, (g) => {
    g.fillStyle = '#141010';
    g.fillRect(0, 0, S, S);
    // Longitudinal chitin striations & weathered ochre-umber ridge patina
    for (let i = 0; i < 1600; i++) {
      const x = rng() * S;
      const y = rng() * S;
      const h = 30 + rng() * 110;
      const t = rng();
      g.strokeStyle =
        t > 0.84
          ? 'rgba(84,64,46,0.34)'
          : t > 0.48
          ? 'rgba(42,32,26,0.52)'
          : 'rgba(8,6,7,0.72)';
      g.lineWidth = 0.8 + rng() * 2.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rng() - 0.5) * 4, y + h);
      g.stroke();
    }
    // Subtle transverse chitin segment wear rings
    for (let b = 0; b < 8; b++) {
      const y = ((b + 0.5) / 8) * S;
      const gr = g.createLinearGradient(0, y - 10, 0, y + 10);
      gr.addColorStop(0, 'rgba(68,50,36,0)');
      gr.addColorStop(0.45, 'rgba(72,54,38,0.28)');
      gr.addColorStop(0.55, 'rgba(6,5,6,0.55)');
      gr.addColorStop(1, 'rgba(68,50,36,0)');
      g.fillStyle = gr;
      g.fillRect(0, y - 10, S, 20);
    }
  });

  const heightCanvas = makeCanvas(S, S, (g) => {
    g.fillStyle = '#707070';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1400; i++) {
      const x = rng() * S;
      const y = rng() * S;
      const h = 28 + rng() * 96;
      const v = Math.floor(45 + rng() * 195);
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.lineWidth = 1.0 + rng() * 2.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rng() - 0.5) * 3, y + h);
      g.stroke();
    }
    // Soft micro-pits + subtle organic transverse articulation seams (never harsh corrugated hose rings!)
    for (let b = 0; b < 6; b++) {
      const y = ((b + 0.5) / 6) * S;
      g.strokeStyle = 'rgba(42,42,42,0.42)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(S, y);
      g.stroke();
    }
    for (let i = 0; i < 450; i++) {
      const x = rng() * S;
      const y = rng() * S;
      const r = 1.2 + rng() * 2.5;
      g.fillStyle = 'rgba(34,34,34,0.45)';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  });
  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 1.35, true);

  const roughCanvas = makeCanvas(S, S, (g) => {
    g.fillStyle = 'rgb(168,168,168)'; // ~0.66 baseline matte-oiled chitin
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1200; i++) {
      const x = rng() * S;
      const y = rng() * S;
      const h = 30 + rng() * 90;
      const v = rng() > 0.55 ? 124 : 204; // sleeker crests (0.49) vs dry matte grooves (0.80)
      g.strokeStyle = `rgba(${v},${v},${v},0.42)`;
      g.lineWidth = 1.2 + rng() * 2.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + h);
      g.stroke();
    }
  });

  return {
    map: makeRepeatingTex(diffuseCanvas, true, 1.5, 2.5),
    normal: makeRepeatingTex(normalCanvas, false, 1.5, 2.5),
    rough: makeRepeatingTex(roughCanvas, false, 1.5, 2.5),
  };
}

function createFurStrandTextures(): { diffuse: THREE.CanvasTexture; bump: THREE.CanvasTexture; abdomen: THREE.CanvasTexture } {
  const S = 512;
  const rng = makeRng(47);
  const diffuseCanvas = makeCanvas(S, S, (g) => {
    g.fillStyle = '#0e0b0a';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 6500; i++) {
      const x = rng() * S;
      const y = rng() * S;
      const len = 18 + rng() * 44;
      const lean = (rng() - 0.5) * 9;
      const shade = rng();
      g.strokeStyle =
        shade > 0.90 ? 'rgba(98,84,70,0.40)' : shade > 0.55 ? 'rgba(40,32,27,0.74)' : 'rgba(8,6,7,0.90)';
      g.lineWidth = 0.9 + rng() * 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + lean * 0.5, y + len * 0.5, x + lean, y + len);
      g.stroke();
    }
  });

  const bumpCanvas = makeCanvas(S, S, (g) => {
    g.fillStyle = '#303030';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 6500; i++) {
      const x = rng() * S;
      const y = rng() * S;
      const len = 18 + rng() * 42;
      const lean = (rng() - 0.5) * 8;
      const v = Math.floor(80 + rng() * 175);
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.lineWidth = 1.0 + rng() * 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + lean, y + len);
      g.stroke();
    }
  });

  const abCanvas = makeCanvas(S, S, (g) => {
    g.drawImage(diffuseCanvas, 0, 0);
    for (let b = 0; b < 7; b++) {
      const y = (0.12 + b * 0.12) * S;
      const grad = g.createLinearGradient(0, y - 15, 0, y + 15);
      grad.addColorStop(0, 'rgba(155,140,118,0)');
      grad.addColorStop(0.5, 'rgba(164,148,124,0.58)');
      grad.addColorStop(1, 'rgba(155,140,118,0)');
      g.fillStyle = grad;
      g.fillRect(0, y - 15, S, 30);
    }
  });

  return {
    diffuse: makeRepeatingTex(diffuseCanvas, true, 2, 2),
    bump: makeRepeatingTex(bumpCanvas, false, 2, 2),
    abdomen: makeRepeatingTex(abCanvas, true, 1.5, 1),
  };
}

function createFeatherTextures(): { map: THREE.CanvasTexture; alpha: THREE.CanvasTexture } {
  const W = 512;
  const H = 128;
  const rng = makeRng(613);
  const mapCanvas = makeCanvas(W, H, (g) => {
    // Rich dark root -> warm umber-ash mid -> pale frosty tips along each barb
    const baseGrad = g.createLinearGradient(0, H, 0, 0);
    baseGrad.addColorStop(0, '#221b17');
    baseGrad.addColorStop(0.42, '#5a4a3c');
    baseGrad.addColorStop(0.82, '#9a8974');
    baseGrad.addColorStop(1, '#b8a890');
    g.fillStyle = baseGrad;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 52; i++) {
      const x = (i / 51) * W;
      g.strokeStyle = i % 3 === 0 ? 'rgba(14,11,10,0.48)' : 'rgba(195,180,156,0.22)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, H);
      g.lineTo(x + 14 + (rng() - 0.5) * 6, 0);
      g.stroke();
    }
  });
  const alphaCanvas = makeCanvas(W, H, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    // Delicate rachis anchor
    const web = g.createLinearGradient(0, H, 0, H * 0.85);
    web.addColorStop(0, 'rgba(255,255,255,0.34)');
    web.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = web;
    g.fillRect(10, H * 0.85, W - 20, H * 0.15);

    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    // Organic randomized barb length & slight tip wander breaks up straight ribbon edge in close-up!
    for (let i = 0; i < 52; i++) {
      const t = i / 51;
      const x = 8 + t * (W - 16) + (rng() - 0.5) * 3.2;
      const envelope = Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(t * 0.94 + 0.04))), 0.62);
      const jitter = 0.78 + rng() * 0.30;
      const len = Math.min(H * 0.98, H * envelope * 0.88 * jitter);
      const bend = 16 + (rng() - 0.5) * 10;
      g.lineWidth = 3.2 + rng() * 1.1;
      g.beginPath();
      g.moveTo(x, H);
      g.quadraticCurveTo(x + bend * 0.42, H - len * 0.52, x + bend, H - len);
      g.stroke();
    }
  });
  return { map: makeTex(mapCanvas, true), alpha: makeTex(alphaCanvas, false) };
}

function createHexNormal(): THREE.CanvasTexture {
  const hCanvas = makeCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#202020';
    g.fillRect(0, 0, w, h);
    const s = 30;
    for (let r = -1; r < h / (s * 0.866) + 2; r++) {
      for (let col = -1; col < w / s + 2; col++) {
        const x = col * s + (((r % 2) + 2) % 2) * (s * 0.5);
        const y = r * s * 0.866;
        const q = g.createRadialGradient(x, y, 0, x, y, s * 0.52);
        q.addColorStop(0, '#dadada');
        q.addColorStop(0.62, '#a8a8a8');
        q.addColorStop(0.90, '#4a4a4a');
        q.addColorStop(1, '#202020');
        g.fillStyle = q;
        g.beginPath();
        g.arc(x, y, s * 0.51, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  return makeRepeatingTex(heightCanvasToNormalCanvas(hCanvas, 0.95, true), false, 5, 3.5);
}

function createEyeGlintTex(): THREE.CanvasTexture {
  const c = makeCanvas(128, 128, (g) => {
    const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    q.addColorStop(0, 'rgba(255,232,175,1)');
    q.addColorStop(0.11, 'rgba(255,152,44,0.88)');
    q.addColorStop(0.28, 'rgba(186,66,12,0.30)');
    q.addColorStop(0.55, 'rgba(92,22,4,0.06)');
    q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 128, 128);
  });
  return makeTex(c, true);
}

function getAssets(tex: TextureLibrary): StiltmothAssets {
  const existing = assetCache.get(tex);
  if (existing) return existing;
  const fur = createFurStrandTextures();
  const chitin = createChitinTextures();
  const feather = createFeatherTextures();
  const fore = createWingTextures('fore');
  const hind = createWingTextures('hind');
  const assets: StiltmothAssets = {
    furDiffuse: fur.diffuse,
    furBump: fur.bump,
    abdomenMap: fur.abdomen,
    chitinMap: chitin.map,
    chitinNormal: chitin.normal,
    chitinRough: chitin.rough,
    hexNormal: createHexNormal(),
    featherMap: feather.map,
    featherAlpha: feather.alpha,
    wingForeMap: fore.map,
    wingForeAlpha: fore.alpha,
    wingForeNormal: fore.normal,
    wingForeRough: fore.rough,
    wingForeGlow: fore.glow,
    wingHindMap: hind.map,
    wingHindAlpha: hind.alpha,
    wingHindNormal: hind.normal,
    wingHindRough: hind.rough,
    eyeGlintTex: createEyeGlintTex(),
  };
  assetCache.set(tex, assets);
  return assets;
}

// ------------------------------------------------------------------ geometry helpers (NaN-safe!)

function buildSurf(
  fn: (u: number, v: number) => THREE.Vector3,
  nu: number,
  nv: number,
  flipWinding = false
): THREE.BufferGeometry {
  const p: number[] = [];
  const uv: number[] = [];
  const ix: number[] = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const q = fn(u, v);
      p.push(
        Number.isFinite(q.x) ? q.x : 0,
        Number.isFinite(q.y) ? q.y : 0,
        Number.isFinite(q.z) ? q.z : 0
      );
      uv.push(v, u);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + nv + 1;
      if (flipWinding) ix.push(a, a + 1, b, b, a + 1, b + 1);
      else ix.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

function buildTube(
  pts: THREE.Vector3[],
  rad: (u: number, a?: number) => number,
  ns = 20,
  nr = 9,
  bump = 0
): { geo: THREE.BufferGeometry; curve: THREE.CatmullRomCurve3 } {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const frames = curve.computeFrenetFrames(ns, false);
  const geo = buildSurf((u, v) => {
    const i = Math.min(ns, Math.max(0, Math.round(u * ns)));
    const P = curve.getPointAt(clamp01(u));
    const a = -v * Math.PI * 2;
    let r = Math.max(0.0008, rad(clamp01(u), a));
    if (bump) r *= 1 + bump * (fbm3(P.x * 14, P.y * 14, P.z * 14 + Math.cos(a) * 2, 3) - 0.5);
    return P.addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
  }, ns, nr);
  return { geo, curve };
}

function buildBlob(
  c: THREE.Vector3,
  s: THREE.Vector3,
  fn?: (d: THREE.Vector3) => number,
  nu = 18,
  nv = 24
): THREE.BufferGeometry {
  return buildSurf((u, v) => {
    const a = u * Math.PI;
    const b = v * Math.PI * 2 + Math.PI; // UV seam behind (-Z), never down the face
    const d = V(Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b));
    const k = fn ? fn(d) : 1;
    return V(c.x + d.x * s.x * k, c.y + d.y * s.y * k, c.z + d.z * s.z * k);
  }, nu, nv);
}

/** Curved corneal spherical-cap patch hugging the compound eye (flipWinding=true so front normals face +Z outward!) */
function buildEyeGlintCap(radius: number, halfAngle = 0.25, segs = 5): THREE.BufferGeometry {
  return buildSurf((u, v) => {
    const theta = (u - 0.5) * 2 * halfAngle;
    const phi = (v - 0.5) * 2 * halfAngle;
    const ct = Math.cos(theta);
    const x = Math.sin(phi) * ct * radius;
    const y = Math.sin(theta) * radius;
    const z = Math.cos(phi) * ct * radius;
    return V(x, y, z);
  }, segs, segs, true);
}

function mergeIndexedPair(gL: THREE.BufferGeometry, gR: THREE.BufferGeometry): THREE.BufferGeometry {
  const pL = gL.attributes.position.array as Float32Array;
  const pR = gR.attributes.position.array as Float32Array;
  const nL = gL.attributes.normal.array as Float32Array;
  const nR = gR.attributes.normal.array as Float32Array;
  const uL = gL.attributes.uv.array as Float32Array;
  const uR = gR.attributes.uv.array as Float32Array;
  const iL = gL.index!.array;
  const iR = gR.index!.array;
  const vOff = gL.attributes.position.count;

  const pos = new Float32Array(pL.length + pR.length);
  pos.set(pL, 0);
  pos.set(pR, pL.length);
  const norm = new Float32Array(nL.length + nR.length);
  norm.set(nL, 0);
  norm.set(nR, nL.length);
  const uv = new Float32Array(uL.length + uR.length);
  uv.set(uL, 0);
  uv.set(uR, uL.length);
  const idx = new Uint32Array(iL.length + iR.length);
  idx.set(iL, 0);
  for (let k = 0; k < iR.length; k++) idx[iL.length + k] = iR[k] + vOff;

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}

/** Unit-sphere SLERP from unit vector `a` to unit vector `b` with outward lateral guard */
function slerpDir(a: THREE.Vector3, b: THREE.Vector3, t: number, side: number): THREE.Vector3 {
  const dot = Math.max(-0.999, Math.min(0.999, a.dot(b)));
  const omega = Math.acos(dot);
  if (omega < 1e-4) return a.clone().lerp(b, t).normalize();
  const sinO = Math.sin(omega);
  const res = a
    .clone()
    .multiplyScalar(Math.sin((1 - t) * omega) / sinO)
    .addScaledVector(b, Math.sin(t * omega) / sinO);
  // Guarantee mid-arc always swings outward around the flanks (+s*X), never through the thorax
  if (res.x * side < 0.08) res.x = side * Math.max(res.x * side, 0.08 * Math.sin(t * Math.PI));
  return res.normalize();
}

/**
 * Merged L+R 3-target spherical-hinge morph wing pair in ONE draw call:
 *   base     = folded funeral cloak (f = 0)
 *   target 0 = 1/3 spherical shoulder-hinge arc (f = 0.333)
 *   target 1 = 2/3 spherical shoulder-hinge arc (f = 0.667)
 *   target 2 = full flared hawk-moth threat display (f = 1.0)
 *
 * Unfurls the cloak's vertical shoulder drape into a taut sweeping costal spar as the wing
 * rotates spherically around the anatomical shoulder hinge — ZERO tabletop kink at f = 0.25/0.50/0.75!
 */
function buildPairMorphWingGeo(
  closedForSide: (s: number) => (u: number, v: number) => THREE.Vector3,
  openForSide: (s: number) => (u: number, v: number) => THREE.Vector3,
  hingeForSide: (s: number) => THREE.Vector3,
  nu = 24,
  nv = 24,
  isFore = true
): THREE.BufferGeometry {
  const poseForSide = (s: number, tau: number) => {
    const cFn = closedForSide(s);
    const oFn = openForSide(s);
    const H = hingeForSide(s);
    const straighten = smoothstep(0.0, 0.58, tau) * (isFore ? 0.90 : 0.78);
    return (u: number, v: number) => {
      const p0 = cFn(u, v);
      const p1 = oFn(u, v);
      if (u < 1e-3) return p0.clone().lerp(p1, tau);

      // Straighten the cloak's vertical shoulder-drape bend into a taut radial spar as wing unfurls
      const tip0 = cFn(1, v);
      const taut0 = H.clone().lerp(tip0, u);
      const startPt = p0.clone().lerp(taut0, straighten);

      const d0 = startPt.sub(H);
      const d1 = p1.clone().sub(H);
      const r0 = d0.length();
      const r1 = d1.length();
      if (r0 < 1e-4 || r1 < 1e-4) return p0.clone().lerp(p1, tau);

      const u0 = d0.divideScalar(r0);
      const u1 = d1.divideScalar(r1);
      // Slight graceful camber/sweep rearward during mid-opening
      const dir = slerpDir(u0, u1, tau, s);
      const arcSin = Math.sin(tau * Math.PI);
      const r = mix(r0, r1, tau) * (1 + (isFore ? 0.03 : 0.02) * arcSin);
      const out = H.clone().addScaledVector(dir, r);
      out.z -= (isFore ? 0.08 : 0.05) * arcSin * Math.pow(u, 1.15);
      return out;
    };
  };

  const closedGeo = mergeIndexedPair(buildSurf(closedForSide(-1), nu, nv, true), buildSurf(closedForSide(1), nu, nv, false));
  const pose1Geo = mergeIndexedPair(buildSurf(poseForSide(-1, 1 / 3), nu, nv, true), buildSurf(poseForSide(1, 1 / 3), nu, nv, false));
  const pose2Geo = mergeIndexedPair(buildSurf(poseForSide(-1, 2 / 3), nu, nv, true), buildSurf(poseForSide(1, 2 / 3), nu, nv, false));
  const openGeo = mergeIndexedPair(buildSurf(openForSide(-1), nu, nv, true), buildSurf(openForSide(1), nu, nv, false));

  closedGeo.morphAttributes.position = [pose1Geo.attributes.position, pose2Geo.attributes.position, openGeo.attributes.position];
  closedGeo.morphAttributes.normal = [pose1Geo.attributes.normal, pose2Geo.attributes.normal, openGeo.attributes.normal];
  closedGeo.morphTargetsRelative = false;

  closedGeo.computeBoundingBox();
  pose1Geo.computeBoundingBox();
  pose2Geo.computeBoundingBox();
  openGeo.computeBoundingBox();
  const box = closedGeo.boundingBox!
    .clone()
    .union(pose1Geo.boundingBox!)
    .union(pose2Geo.boundingBox!)
    .union(openGeo.boundingBox!);
  const sphere = new THREE.Sphere();
  box.getBoundingSphere(sphere);
  closedGeo.boundingBox = box;
  closedGeo.boundingSphere = sphere;
  return closedGeo;
}

/** Applies exact piecewise-smooth 3-target hinge weights (passes through all 4 exact spherical poses) */
export function applyStiltmothWingMorph(sm: StiltmothWingRig, fRaw: number): void {
  const applyTo = (meshes: THREE.Mesh[], f: number) => {
    const fc = clamp01(f);
    let w0 = 0;
    let w1 = 0;
    let w2 = 0;
    if (fc <= 1 / 3) {
      w0 = fc * 3;
    } else if (fc <= 2 / 3) {
      const t = (fc - 1 / 3) * 3;
      w0 = 1 - t;
      w1 = t;
    } else {
      const t = (fc - 2 / 3) * 3;
      w1 = 1 - t;
      w2 = t;
    }
    for (let i = 0; i < meshes.length; i++) {
      const inf = meshes[i].morphTargetInfluences;
      if (inf && inf.length >= 3) {
        inf[0] = w0;
        inf[1] = w1;
        inf[2] = w2;
      }
    }
  };
  const f = clamp01(fRaw);
  const hf = clamp01(f * 1.06 - 0.03);
  applyTo(sm.foreWings, f);
  applyTo(sm.hindWings, hf);
}

/** Curved feather-vane ribbon running along an antenna curve on side `side` (+1 / -1) */
function buildAntennaVane(curve: THREE.CatmullRomCurve3, side: number, width: number, ns = 18): THREE.BufferGeometry {
  const p: number[] = [];
  const uv: number[] = [];
  const ix: number[] = [];
  const up = V(0, 1, 0);
  for (let i = 0; i <= ns; i++) {
    const t = i / ns;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const outDir = up.clone().cross(tan).cross(tan);
    if (outDir.lengthSq() < 1e-4) outDir.set(side, 0, 0);
    outDir.normalize().multiplyScalar(side);
    const tip = pt.clone().addScaledVector(outDir, width).addScaledVector(tan, width * 0.25);
    p.push(pt.x, pt.y, pt.z, tip.x, tip.y, tip.z);
    uv.push(t, 0, t, 1);
    if (i < ns) {
      const a = i * 2;
      ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/**
 * Generates a single merged vertex-colored fur-blade BufferGeometry scattered over
 * a surface mesh — lush organic shaggy moth mane in ONE draw call!
 */
function buildMergedFurMesh(
  sourceGeo: THREE.BufferGeometry,
  count: number,
  opts: {
    seed: number;
    segs?: number;
    len: (p: THREE.Vector3, n: THREE.Vector3) => number;
    width: number;
    lift: number | ((p: THREE.Vector3, n: THREE.Vector3) => number);
    mess: number | ((p: THREE.Vector3, n: THREE.Vector3) => number);
    comb: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Vector3;
    col: (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void;
    curl?: number | ((p: THREE.Vector3, n: THREE.Vector3) => number);
    bury?: number;
  }
): THREE.BufferGeometry {
  const rng = makeRng(opts.seed);
  const segs = opts.segs ?? 2;
  const posAttr = sourceGeo.attributes.position;
  const normAttr = sourceGeo.attributes.normal;
  const idx = sourceGeo.index;
  const triCount = idx ? idx.count / 3 : posAttr.count / 3;

  const cdf = new Float64Array(triCount);
  let sum = 0;
  const a = V();
  const b = V();
  const c = V();
  const e1 = V();
  const e2 = V();
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(posAttr, i0);
    b.fromBufferAttribute(posAttr, i1);
    c.fromBufferAttribute(posAttr, i2);
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    sum += e1.cross(e2).length();
    cdf[t] = sum;
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const na = V();
  const nb = V();
  const nc = V();
  const p = V();
  const n = V();
  const Y = V();
  const Z = V();
  const X = V();
  const tmpColor = new THREE.Color();
  const bury = opts.bury ?? -0.005;
  let vertBase = 0;

  for (let attempt = 0, built = 0; attempt < count * 3 && built < count; attempt++) {
    const r = rng() * sum;
    let lo = 0;
    let hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    const i0 = idx ? idx.getX(lo * 3) : lo * 3;
    const i1 = idx ? idx.getX(lo * 3 + 1) : lo * 3 + 1;
    const i2 = idx ? idx.getX(lo * 3 + 2) : lo * 3 + 2;

    let u = rng();
    let v = rng();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const w = 1 - u - v;

    p.set(0, 0, 0)
      .addScaledVector(a.fromBufferAttribute(posAttr, i0), w)
      .addScaledVector(b.fromBufferAttribute(posAttr, i1), u)
      .addScaledVector(c.fromBufferAttribute(posAttr, i2), v);
    n.set(0, 0, 0)
      .addScaledVector(na.fromBufferAttribute(normAttr, i0), w)
      .addScaledVector(nb.fromBufferAttribute(normAttr, i1), u)
      .addScaledVector(nc.fromBufferAttribute(normAttr, i2), v)
      .normalize();

    const baseLen = opts.len(p, n);
    if (baseLen <= 0.002) continue;
    const len = baseLen * (0.72 + 0.56 * rng());
    const cd = opts.comb(p, n);
    const liftVal = typeof opts.lift === 'function' ? opts.lift(p, n) : opts.lift;
    const messVal = typeof opts.mess === 'function' ? opts.mess(p, n) : opts.mess;
    const curlVal = typeof opts.curl === 'function' ? opts.curl(p, n) : (opts.curl ?? 0.34);

    Y.copy(n)
      .multiplyScalar(liftVal)
      .add(cd)
      .add(X.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(messVal));
    if (Y.lengthSq() < 1e-5) Y.copy(n);
    Y.normalize();

    Z.copy(cd).addScaledVector(Y, -cd.dot(Y));
    if (Z.lengthSq() < 1e-4) {
      Z.set(0.3, -1, 0.2);
      Z.addScaledVector(Y, -Z.dot(Y));
    }
    Z.normalize();
    X.crossVectors(Y, Z).normalize();
    // Ensure triangle geometric winding (X × Y = Z) faces same hemisphere as host outward normal `n`
    if (Z.dot(n) < 0) X.negate();

    opts.col(p, n, tmpColor);
    const shade = 0.72 + 0.50 * rng();
    const wHalf = opts.width * 0.5 * (0.76 + 0.48 * rng());

    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const wScale = 1 - t * t * 0.82;
      const along = bury + t * (1 - 0.16 * t) * (len - bury);
      const droop = curlVal * t * t * len;
      const k = mix(0.15, 1.04, Math.pow(t, 0.84)) * shade;

      const cx = p.x + Y.x * along + Z.x * droop;
      const cy = p.y + Y.y * along + Z.y * droop;
      const cz = p.z + Y.z * along + Z.z * droop;

      const wx = X.x * wHalf * wScale;
      const wy = X.y * wHalf * wScale;
      const wz = X.z * wHalf * wScale;
      positions.push(cx - wx, cy - wy, cz - wz, cx + wx, cy + wy, cz + wz);

      const nx = n.x * 0.86 + Y.x * 0.14;
      const ny = n.y * 0.86 + Y.y * 0.14;
      const nz = n.z * 0.86 + Y.z * 0.14;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nLen, ny / nLen, nz / nLen, nx / nLen, ny / nLen, nz / nLen);

      colors.push(tmpColor.r * k, tmpColor.g * k, tmpColor.b * k, tmpColor.r * k, tmpColor.g * k, tmpColor.b * k);
    }

    const tipAlong = 0.84 * len;
    const tipDroop = curlVal * len;
    const tipK = 1.04 * shade;
    positions.push(p.x + Y.x * tipAlong + Z.x * tipDroop, p.y + Y.y * tipAlong + Z.y * tipDroop, p.z + Y.z * tipAlong + Z.z * tipDroop);
    const tnx = n.x * 0.82 + Y.x * 0.18;
    const tny = n.y * 0.82 + Y.y * 0.18;
    const tnz = n.z * 0.82 + Y.z * 0.18;
    const tnLen = Math.hypot(tnx, tny, tnz) || 1;
    normals.push(tnx / tnLen, tny / tnLen, tnz / tnLen);
    colors.push(tmpColor.r * tipK, tmpColor.g * tipK, tmpColor.b * tipK);

    for (let s = 0; s < segs - 1; s++) {
      const a0 = vertBase + s * 2;
      indices.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2);
    }
    const last = vertBase + (segs - 1) * 2;
    const tipIdx = vertBase + segs * 2;
    indices.push(last, last + 1, tipIdx);

    vertBase += segs * 2 + 1;
    built++;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

// ------------------------------------------------------------------ main builder

export function buildStiltmoth(tex: TextureLibrary): AlienVisualRig {
  const assets = getAssets(tex);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Patinated fluted arthropod chitin with procedural normal + roughness + subtle ochre ridge wear
  const chitinMat = new THREE.MeshPhysicalMaterial({
    color: 0x382f2a,
    map: assets.chitinMap,
    normalMap: assets.chitinNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: assets.chitinRough,
    roughness: 0.96,
    metalness: 0.04,
    specularIntensity: 0.38,
    clearcoat: 0.12,
    clearcoatRoughness: 0.50,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  // Deep light-trapping obsidian-velvet under-pelt (low dielectric specularIntensity kills flat grey plastic glare!)
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0x342a24,
    map: assets.furDiffuse,
    bumpMap: assets.furBump,
    bumpScale: 0.036,
    roughness: 0.96,
    specularIntensity: 0.08,
    sheen: 0.18,
    sheenRoughness: 0.84,
    sheenColor: new THREE.Color(0x2e2520),
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  const abdomenMat = new THREE.MeshPhysicalMaterial({
    color: 0xa69b90,
    map: assets.abdomenMap,
    bumpMap: assets.furBump,
    bumpScale: 0.030,
    roughness: 0.92,
    specularIntensity: 0.12,
    sheen: 0.28,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x50463d),
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  // Single vertex-colored material for ALL shaggy fur (low specularIntensity keeps obsidian fur genuinely velvety black!)
  const furMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
    specularIntensity: 0.14,
    sheen: 0.22,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0x4a4138),
    side: THREE.DoubleSide,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  // Glistening wet obsidian chitin for talon tips, barbs & proboscis lance
  const clawMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0809,
    normalMap: assets.chitinNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.22,
    metalness: 0.08,
    specularIntensity: 0.72,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });

  // Brooding pitch-obsidian compound eyes: glossy curved wet cornea over subtle dark oil-slick faceted ommatidia
  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x020104,
    roughness: 0.34,
    specularIntensity: 0.15,
    normalMap: assets.hexNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.20,
    iridescenceIOR: 1.38,
    iridescenceThicknessRange: [280, 460],
  });

  const eyeGlintMat = new THREE.MeshStandardMaterial({
    color: 0xffc668,
    map: assets.eyeGlintTex,
    emissive: 0xff8a24,
    emissiveMap: assets.eyeGlintTex,
    emissiveIntensity: 1.85,
    roughness: 0.12,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const featherMat = new THREE.MeshStandardMaterial({
    color: 0xb6aa9a,
    map: assets.featherMap,
    alphaMap: assets.featherAlpha,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });

  const wingForeMat = new THREE.MeshPhysicalMaterial({
    color: 0xefe9e1,
    map: assets.wingForeMap,
    alphaMap: assets.wingForeAlpha,
    alphaTest: 0.44,
    normalMap: assets.wingForeNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: assets.wingForeRough,
    roughness: 0.96,
    specularIntensity: 0.16,
    side: THREE.DoubleSide,
    sheen: 0.22,
    sheenRoughness: 0.74,
    sheenColor: new THREE.Color(0x4c464e),
    emissive: new THREE.Color(0xcaa472),
    emissiveMap: assets.wingForeGlow,
    emissiveIntensity: 0.13,
  });

  const wingHindMat = new THREE.MeshPhysicalMaterial({
    color: 0xd6cec6,
    map: assets.wingHindMap,
    alphaMap: assets.wingHindAlpha,
    alphaTest: 0.44,
    normalMap: assets.wingHindNormal,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughnessMap: assets.wingHindRough,
    roughness: 0.96,
    specularIntensity: 0.16,
    side: THREE.DoubleSide,
    sheen: 0.24,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x4a454d),
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  const addMesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const addHorn = (
    parent: THREE.Object3D,
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    r: number,
    mat: THREE.Material = clawMat,
    ns = 5,
    nr = 4
  ) => addMesh(parent, buildTube([a, b, c], (u) => r * Math.pow(Math.max(0, 1 - u), 0.78) + 0.001, ns, nr).geo, mat);

  /** Sculpted muscular fluted limb segment with flared condyle ends & optional tarsal articulation rings */
  const addSculptedSeg = (
    parent: THREE.Object3D,
    a: THREE.Vector3,
    b: THREE.Vector3,
    r0: number,
    rm: number,
    r1: number,
    mat: THREE.Material = chitinMat,
    bow = 0.018,
    ns = 12,
    nr = 7,
    ringFreq = 0
  ): { mesh: THREE.Mesh; geo: THREE.BufferGeometry } => {
    const d = b.clone().sub(a);
    const ref = Math.abs(d.clone().normalize().z) > 0.9 ? V(0, 1, 0) : V(0, 0, 1);
    const side = ref.cross(d).normalize().multiplyScalar(bow);
    const geo = buildTube(
      [a, a.clone().lerp(b, 0.35).add(side), a.clone().lerp(b, 0.7).add(side.clone().multiplyScalar(0.6)), b],
      (u, ang = 0) => {
        const base = mix(mix(r0, rm, smoothstep(0, 0.28, u)), r1, smoothstep(0.32, 1, u));
        // Flared armored condyle cuffs at proximal & distal ends
        const cuff = 1 + 0.16 * Math.exp(-Math.pow(u * 9.5, 2)) + 0.14 * Math.exp(-Math.pow((1 - u) * 9.5, 2));
        // Longitudinal fluted chitin keel ridges
        const flute = 1 + 0.075 * Math.cos(ang * 3) + 0.04 * Math.cos(ang);
        const rings = ringFreq > 0 ? 1 + 0.065 * Math.sin(u * Math.PI * ringFreq) : 1;
        return base * cuff * flute * rings;
      },
      ns,
      nr,
      0.16
    ).geo;
    return { mesh: addMesh(parent, geo, mat), geo };
  };

  /** Armored sculpted condyle joint cap (replaces shiny plain spheres on knees/elbows/ankles) */
  const addCondyle = (parent: THREE.Object3D, center: THREE.Vector3, rx: number, ry: number, rz: number) =>
    addMesh(
      parent,
      buildBlob(
        center,
        V(rx, ry, rz),
        (d) => {
          const crest = 0.16 * Math.max(0, d.z) * Math.exp(-d.x * d.x * 6);
          const knobs = 0.12 * Math.abs(d.x) * Math.exp(-d.y * d.y * 5);
          return 1 + crest + knobs + 0.06 * (fbm3(d.x * 7, d.y * 7, d.z * 7, 2) - 0.5);
        },
        7,
        8
      ),
      chitinMat
    );

  const jointNoise = (d: THREE.Vector3) => 1 + 0.08 * (fbm3(d.x * 6, d.y * 6, d.z * 6, 2) - 0.5);

  // ------------------------------------------------------------------ thorax, sternal chitin plates & tegulae
  const thC = V(0, 1.62, 0.08);
  const thGeo = buildBlob(
    thC,
    V(0.220, 0.39, 0.218),
    (d) => 1 + 0.09 * (fbm3(d.x * 3 + 3, d.y * 3, d.z * 3, 3) - 0.5) + 0.10 * Math.max(0, d.z) * Math.max(0, d.y) - 0.06 * Math.max(0, -d.y),
    14,
    18
  );
  addMesh(body, thGeo, skinMat);

  // 4 narrow deeply-tucked V-chevron ventral sternal keel crests partially veiled by plush thoracic fur
  for (let pIdx = 0; pIdx < 4; pIdx++) {
    const py = 1.64 - pIdx * 0.102;
    const pw = 0.098 - pIdx * 0.012;
    const ph = 0.082;
    const pz = 0.240 - pIdx * 0.022;
    const plateGeo = buildSurf((u, v) => {
      const xFrac = (v - 0.5) * 2;
      const yFrac = u - 0.5;
      const arch = Math.pow(Math.max(0, Math.cos(xFrac * Math.PI * 0.5)), 1.75);
      const chevron = -Math.abs(xFrac) * 0.044;
      const keel = 0.016 * Math.exp(-xFrac * xFrac * 10.5);
      const overlap = smoothstep(0.18, 0.94, u) * 0.012;
      const yTaper = 1 - 0.44 * xFrac * xFrac;
      return V(
        xFrac * pw,
        py - yFrac * ph * yTaper + chevron,
        pz - 0.044 * (1 - arch) + arch * 0.040 + keel + overlap - yFrac * 0.010
      );
    }, 5, 8);
    addMesh(body, plateGeo, chitinMat);
  }

  // Banded hanging abdomen behind the stilt legs
  const abPts = [V(0, 1.42, -0.06), V(0, 1.20, -0.22), V(0, 0.94, -0.30), V(0, 0.69, -0.26), V(0, 0.52, -0.15)];
  const abGeo = buildTube(
    abPts,
    (u) => (0.16 * Math.sin(Math.PI * Math.pow(clamp01(u * 0.97 + 0.02), 0.62)) + 0.014) * (1 + 0.11 * Math.abs(Math.sin(u * Math.PI * 8))),
    18,
    10,
    0.10
  ).geo;
  addMesh(body, abGeo, abdomenMat);

  // Neck
  const neckBase = V(0, 1.89, 0.10);
  const headPos = V(0, 2.21, 0.18);
  addMesh(
    body,
    buildTube([neckBase, neckBase.clone().lerp(headPos, 0.5).add(V(0, 0.02, -0.03)), headPos], (u) => mix(0.088, 0.068, u), 8, 7, 0.2).geo,
    skinMat
  );

  // ------------------------------------------------------------------ dark nocturnal ruff + Death's-Head skull + tegulae
  const sootCol = new THREE.Color(0x0a0808);
  const darkUmber = new THREE.Color(0x201814);
  const warmUmber = new THREE.Color(0x463528);
  const rimTaupe = new THREE.Color(0x645544);
  const skullBone = new THREE.Color(0xa6947a);
  const skullMid = new THREE.Color(0x7c6a52);

  const ruffCore = V(0, 1.91, 0.12);
  // Solid dark velvety under-collar provides plush body volume and casts a clean smooth shoulder shadow
  addMesh(body, buildBlob(ruffCore, V(0.220, 0.132, 0.205), jointNoise, 10, 14), skinMat);

  // Sculpted plush-furred tegulae tucked snugly along the dorsal wing roots (zero bald shoulder bumps!)
  for (const s of [-1, 1]) {
    const tegGeo = buildBlob(
      V(s * 0.155, 1.89, -0.055),
      V(0.082, 0.068, 0.145),
      (d) => {
        const taperBack = 1 - 0.30 * Math.max(0, -d.z);
        const ridge = 0.10 * Math.max(0, d.y) * Math.max(0, s * d.x);
        return taperBack + ridge + 0.06 * (fbm3(d.x * 7, d.y * 7, d.z * 7, 2) - 0.5);
      },
      8,
      10
    );
    addMesh(body, tegGeo, skinMat);
    const tegFur = buildMergedFurMesh(tegGeo, 380, {
      seed: s < 0 ? 1371 : 1381,
      segs: 1,
      len: () => 0.088,
      width: 0.012,
      lift: 0.24,
      mess: 0.24,
      curl: 0.34,
      comb: (p) => V(s * 0.65, p.y > 1.91 ? -0.35 : -0.70, -0.78),
      col: (p, _n, out) => {
        const n = fbm3(p.x * 12, p.y * 12, p.z * 12, 2);
        out.copy(n > 0.64 ? warmUmber : n > 0.28 ? darkUmber : sootCol);
      },
    });
    const tm = addMesh(body, tegFur, furMat);
    tm.castShadow = false;
  }

  const ruffSeedGeo = buildBlob(ruffCore, V(0.246, 0.150, 0.224), undefined, 16, 22);
  const ruffFurGeo = buildMergedFurMesh(ruffSeedGeo, 2550, {
    seed: 1301,
    segs: 2,
    len: (p) => {
      if (p.y > ruffCore.y + 0.064 && Math.hypot(p.x, p.z - ruffCore.z) < 0.072) return 0;
      const frontSkull = smoothstep(0.18, 0.30, p.z) * smoothstep(0.21, 0.11, Math.abs(p.x));
      // Shorter velvety front down keeps the Death's-Head eye sockets razor-crisp; shaggy obsidian mane around flanks!
      const base = mix(0.172, 0.100, frontSkull);
      const crownTrim = p.y > ruffCore.y + 0.05 ? 0.84 : 1.0;
      return base * crownTrim * (0.78 + 0.44 * fbm3(p.x * 9, p.y * 9, p.z * 9, 2));
    },
    width: 0.0085,
    lift: (p) => {
      const frontSkull = smoothstep(0.18, 0.30, p.z) * smoothstep(0.21, 0.11, Math.abs(p.x));
      return mix(0.40, 0.22, frontSkull);
    },
    mess: (p) => {
      const frontSkull = smoothstep(0.18, 0.30, p.z) * smoothstep(0.21, 0.11, Math.abs(p.x));
      return mix(0.28, 0.13, frontSkull);
    },
    curl: (p) => {
      const frontSkull = smoothstep(0.18, 0.30, p.z) * smoothstep(0.21, 0.11, Math.abs(p.x));
      return mix(0.45, 0.32, frontSkull);
    },
    comb: (p) =>
      V(
        (p.x - ruffCore.x) * 1.75,
        -0.84 + (p.y > ruffCore.y ? 0.34 : 0),
        (p.z - ruffCore.z) * 1.50
      ),
    col: (p, _n, out) => {
      const n = fbm3(p.x * 13, p.y * 13, p.z * 13, 2);
      const shoulderRim = smoothstep(ruffCore.y - 0.06, ruffCore.y + 0.09, p.y);
      // Dark nocturnal obsidian-soot & scorched-umber outer mantle (subtle frosty umber ONLY on upper rim)
      out.copy(sootCol).lerp(darkUmber, smoothstep(0.25, 0.72, n));
      if (n > 0.56) out.lerp(warmUmber, (n - 0.56) * 1.50);
      out.lerp(rimTaupe, shoulderRim * smoothstep(0.56, 0.88, n) * 0.42);

      // Haunting Death's-Head Hawkmoth skull pattern centered cleanly across the front chest arc
      const front = smoothstep(0.16, 0.29, p.z);
      if (front > 0.04) {
        const dy = p.y - (ruffCore.y + 0.002);
        const jawTaper = dy < 0 ? 1 + Math.abs(dy) * 3.2 : 1;
        const cranium = Math.hypot(p.x * 1.12 * jawTaper, dy * 1.20);
        // Distinct sunken dark eye sockets + narrow nasal cleft squarely framed by mottled bone-ash brow & cheeks
        const eyeL = Math.hypot((p.x + 0.056) * 1.28, (p.y - (ruffCore.y + 0.016)) * 1.20);
        const eyeR = Math.hypot((p.x - 0.056) * 1.28, (p.y - (ruffCore.y + 0.016)) * 1.20);
        const nose = Math.hypot(p.x * 2.30, (p.y - (ruffCore.y - 0.044)) * 1.60);

        const umberHalo = smoothstep(0.22, 0.155, cranium) * front;
        const boneMask = smoothstep(0.175, 0.112, cranium) * front;
        const eyeVoid = smoothstep(0.068, 0.038, Math.min(eyeL, eyeR)) * front;
        const noseVoid = smoothstep(0.048, 0.022, nose) * front;
        const hollow = Math.max(eyeVoid, noseVoid);

        out.lerp(warmUmber, umberHalo * 0.72);
        const mottledBone = skullMid.clone().lerp(skullBone, clamp01(0.32 + 0.68 * n));
        out.lerp(mottledBone, boneMask * 0.90);
        out.lerp(sootCol, hollow * 0.99);
      }
    },
  });
  const ruffMesh = addMesh(body, ruffFurGeo, furMat);
  ruffMesh.castShadow = false;

  // Dense dark plush thoracic fur draping over chest & partially veiling the recessed sternal chitin keel
  const chestFurGeo = buildMergedFurMesh(thGeo, 1320, {
    seed: 1409,
    segs: 2,
    len: (p) => {
      const keelPart = 1 - 0.28 * smoothstep(0.08, 0.015, Math.abs(p.x)) * smoothstep(0.20, 0.29, p.z) * smoothstep(1.22, 1.48, p.y) * smoothstep(1.76, 1.56, p.y);
      return 0.122 * smoothstep(1.16, 1.52, p.y) * keelPart;
    },
    width: 0.0115,
    lift: 0.18,
    mess: 0.26,
    curl: 0.38,
    comb: (p) => V(p.x * 0.50, -1.0, 0.14),
    col: (p, _n, out) => {
      const n = fbm3(p.x * 9, p.y * 9, p.z * 9, 2);
      out.copy(n > 0.68 ? warmUmber : n > 0.36 ? darkUmber : sootCol);
    },
  });
  const chestFurMesh = addMesh(body, chestFurGeo, furMat);
  chestFurMesh.castShadow = false;

  // Shaggy pale-banded moth abdomen fuzz
  const abdomenFurGeo = buildMergedFurMesh(abGeo, 580, {
    seed: 1451,
    segs: 1,
    len: (p) => 0.064 * smoothstep(0.48, 0.72, p.y),
    width: 0.011,
    lift: 0.17,
    mess: 0.25,
    curl: 0.28,
    comb: () => V(0, -1.0, 0.08),
    col: (p, _n, out) => {
      const band = Math.sin((1.40 - p.y) * 26);
      out.copy(band > 0.32 ? skullMid : sootCol).multiplyScalar(band > 0.32 ? 0.74 : 1.0);
    },
  });
  const abdomenFurMesh = addMesh(body, abdomenFurGeo, furMat);
  abdomenFurMesh.castShadow = false;

  // ------------------------------------------------------------------ stilt legs (sculpted chitin + plush femur fur cuffs!)
  const legs: LimbRig[] = [];
  const legFootOffsets: THREE.Vector3[] = [];
  for (const s of [-1, 1]) {
    const hipW = V(s * 0.12, 1.25, -0.04);
    const knW = V(s * 0.29, 1.13, 0.25);
    const anW = V(s * 0.29, 0.56, -0.18);
    const ftW = V(s * 0.33, 0.032, 0.05);

    const knRel = knW.clone().sub(hipW);
    const anRel = anW.clone().sub(knW);
    const ftRel = ftW.clone().sub(knW);

    const legPivot = new THREE.Group();
    legPivot.position.copy(hipW);
    addCondyle(legPivot, V(0, 0, 0), 0.062, 0.064, 0.058);
    const femur = addSculptedSeg(legPivot, V(0, 0, 0), knRel, 0.066, 0.078, 0.038, skinMat, 0.018, 12, 7, 0);
    addCondyle(legPivot, knRel, 0.046, 0.050, 0.054);

    // Full-circumference lush dark moth fur sleeve combed distally down the muscular femur
    const femurDir = knRel.clone().normalize();
    const femurFur = buildMergedFurMesh(femur.geo, 340, {
      seed: s < 0 ? 1601 : 1607,
      segs: 1,
      bury: -0.002,
      len: () => 0.072,
      width: 0.011,
      lift: 0.34,
      mess: 0.28,
      curl: 0.30,
      comb: (_p, n) => V(femurDir.x * 0.85 + n.x * 0.35, femurDir.y * 0.70 - 0.55, femurDir.z * 0.85 + n.z * 0.35).normalize(),
      col: (p, _n, out) => {
        out.copy(fbm3(p.x * 12, p.y * 12, p.z * 12, 2) > 0.58 ? darkUmber : sootCol);
      },
    });
    const ffMesh = addMesh(legPivot, femurFur, furMat);
    ffMesh.castShadow = false;

    const lowerPivot = new THREE.Group();
    lowerPivot.position.copy(knRel);
    addSculptedSeg(lowerPivot, V(0, 0, 0), anRel, 0.036, 0.044, 0.023, chitinMat, 0.015, 12, 7, 10);
    addCondyle(lowerPivot, anRel, 0.028, 0.032, 0.032);
    // Ringed tarsal stilt shin
    addSculptedSeg(lowerPivot, anRel, ftRel, 0.023, 0.020, 0.014, chitinMat, 0.010, 12, 6, 14);

    for (let i = 0; i < 4; i++) {
      const p = anRel.clone().multiplyScalar(0.22 + i * 0.19);
      addHorn(lowerPivot, p, p.clone().add(V(s * 0.012, -0.038, -0.052)), p.clone().add(V(s * 0.016, -0.085, -0.082)), 0.0095, clawMat, 4, 4);
    }
    for (const a of [-0.52, 0, 0.52]) {
      const e = ftRel.clone().add(V(Math.sin(a) * 0.11 + s * 0.01, -0.014, Math.cos(a) * 0.11));
      addHorn(lowerPivot, ftRel, ftRel.clone().lerp(e, 0.55).add(V(0, 0.030, 0)), e.clone().add(V(Math.sin(a) * 0.055, -0.018, Math.cos(a) * 0.055)), 0.0165, clawMat, 5, 4);
    }
    addHorn(lowerPivot, ftRel, ftRel.clone().add(V(0, 0.02, -0.05)), ftRel.clone().add(V(0, -0.030, -0.105)), 0.0125, clawMat, 5, 4);

    legPivot.add(lowerPivot);
    body.add(legPivot);
    legFootOffsets.push(ftRel.clone().add(V(0, -0.032, 0)));
    legs.push({
      pivot: legPivot,
      lowerPivot,
      upperRestVec: knRel.clone(),
      lowerRestVec: ftRel.clone(),
      limbRadius: 0.042,
      phase: s > 0 ? 0 : Math.PI,
      side: s,
      amp: 0.28,
      baseRx: 0,
      baseRy: 0,
      baseRz: 0,
      lowerBaseRx: 0,
      lowerBaseRy: 0,
      lowerBaseRz: 0,
    });
  }

  // ------------------------------------------------------------------ 4 sculpted mantis arms (with lush fur sleeves on upper arms!)
  const arms: LimbRig[] = [];
  const armSpecs = [
    { sh: [0.185, 1.73, 0.165], el: [0.36, 1.48, 0.30], wr: [0.20, 1.42, 0.62], fDir: [-0.08, -0.62, 0.78], k: 1.0, phaseAdd: 0, amp: 0.18, furry: true },
    { sh: [0.175, 1.45, 0.175], el: [0.28, 1.18, 0.28], wr: [0.15, 1.06, 0.56], fDir: [-0.08, -0.78, 0.60], k: 0.74, phaseAdd: Math.PI * 0.55, amp: 0.14, furry: false },
  ];
  for (const s of [-1, 1]) {
    for (const sp of armSpecs) {
      const shW = V(s * sp.sh[0], sp.sh[1], sp.sh[2]);
      const elW = V(s * sp.el[0], sp.el[1], sp.el[2]);
      const wrW = V(s * sp.wr[0], sp.wr[1], sp.wr[2]);
      const elRel = elW.clone().sub(shW);
      const wrRel = wrW.clone().sub(elW);
      const k = sp.k;

      addSculptedSeg(body, V(s * 0.06, shW.y + 0.02, thC.z + 0.02), shW, 0.050 * k, 0.044 * k, 0.036 * k, skinMat, 0.012, 8, 6, 0);

      const armPivot = new THREE.Group();
      armPivot.position.copy(shW);
      addCondyle(armPivot, V(0, 0, 0), 0.034 * k, 0.038 * k, 0.036 * k);
      const upperArm = addSculptedSeg(armPivot, V(0, 0, 0), elRel, 0.040 * k, 0.044 * k, 0.025 * k, sp.furry ? skinMat : chitinMat, 0.015, 10, 6, sp.furry ? 0 : 6);
      addCondyle(armPivot, elRel, 0.027 * k, 0.029 * k, 0.032 * k);

      if (sp.furry) {
        const armDir = elRel.clone().normalize();
        const armFur = buildMergedFurMesh(upperArm.geo, 280, {
          seed: s < 0 ? 1701 : 1709,
          segs: 1,
          bury: -0.002,
          len: () => 0.066,
          width: 0.0105,
          lift: 0.34,
          mess: 0.28,
          curl: 0.28,
          comb: (_p, n) => V(armDir.x * 0.85 + n.x * 0.35, armDir.y * 0.72 - 0.50, armDir.z * 0.85 + n.z * 0.35).normalize(),
          col: (p, _n, out) => {
            out.copy(fbm3(p.x * 12, p.y * 12, p.z * 12, 2) > 0.56 ? darkUmber : sootCol);
          },
        });
        const afMesh = addMesh(armPivot, armFur, furMat);
        afMesh.castShadow = false;
      }

      const lowerPivot = new THREE.Group();
      lowerPivot.position.copy(elRel);
      addSculptedSeg(lowerPivot, V(0, 0, 0), wrRel, 0.027 * k, 0.032 * k, 0.017 * k, chitinMat, 0.014, 10, 6, 8);
      addCondyle(lowerPivot, wrRel, 0.023 * k, 0.027 * k, 0.024 * k);

      const nDir = wrRel.clone().normalize();
      for (let i = 0; i < 4; i++) {
        const p = wrRel.clone().multiplyScalar(0.18 + i * 0.19);
        const q = V(-s * 0.25, -0.7, 0.55).addScaledVector(nDir, -V(-s * 0.25, -0.7, 0.55).dot(nDir)).normalize();
        addHorn(lowerPivot, p, p.clone().addScaledVector(q, 0.03), p.clone().addScaledVector(q, 0.058).addScaledVector(nDir, 0.03), 0.0075 * k, clawMat, 4, 4);
      }

      const dir = V(s * sp.fDir[0], sp.fDir[1], sp.fDir[2]).normalize();
      const sd = V(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
      const bk = V().crossVectors(sd, dir);
      if (bk.z < 0) bk.negate();
      for (let f = 0; f < 4; f++) {
        const spread = (f - 1.5) * 0.30;
        const len = 0.36 * k * (f === 0 || f === 3 ? 0.78 : 1);
        const d = dir.clone().addScaledVector(sd, spread).normalize();
        const p0 = wrRel.clone().addScaledVector(d, 0.015);
        const p1 = p0.clone().addScaledVector(d, len * 0.36).addScaledVector(bk, 0.034);
        const p2 = p0.clone().addScaledVector(d, len * 0.68).addScaledVector(bk, 0.026);
        const p3 = p0.clone().addScaledVector(d, len).addScaledVector(bk, -0.050);
        addMesh(lowerPivot, buildTube([p0, p1, p2], (u) => 0.0115 * k * (1 - 0.32 * u) * (1 + 0.14 * Math.exp(-Math.pow((u - 0.52) * 10, 2))), 6, 4).geo, chitinMat);
        addHorn(lowerPivot, p2, p2.clone().lerp(p3, 0.55).addScaledVector(bk, 0.012), p3, 0.0108 * k, clawMat, 5, 4);
      }

      armPivot.add(lowerPivot);
      body.add(armPivot);
      arms.push({
        pivot: armPivot,
        lowerPivot,
        upperRestVec: elRel.clone(),
        lowerRestVec: wrRel.clone(),
        limbRadius: 0.032 * k,
        phase: (s > 0 ? Math.PI : 0) + sp.phaseAdd,
        side: s,
        amp: sp.amp,
        baseRx: 0,
        baseRy: 0,
        baseRz: 0,
        lowerBaseRx: 0,
        lowerBaseRy: 0,
        lowerBaseRz: 0,
      });
    }
  }

  // ------------------------------------------------------------------ extreme close-up AA head, eyes, palp sheaths, segmented proboscis & antennae
  const head = new THREE.Group();
  head.position.copy(headPos);
  head.rotation.set(0.22, 0, 0);
  body.add(head);

  const skullGeo = buildBlob(
    V(0, 0, 0),
    V(0.100, 0.158, 0.118),
    (d) => {
      const lo = Math.max(0, -d.y);
      const brow = 0.16 * Math.exp(-Math.pow((d.y - 0.52) * 5.0, 2)) * Math.max(0, d.z);
      const hollow = -0.12 * Math.exp(-(d.x * d.x * 38 + (d.y - 0.22) * (d.y - 0.22) * 9)) * Math.max(0, d.z);
      return 1 - 0.38 * lo * lo + brow + hollow + 0.05 * (fbm3(d.x * 5, d.y * 5, d.z * 5, 2) - 0.5);
    },
    14,
    18
  );
  const skull = addMesh(head, skullGeo, skinMat);

  const eyeCenters = [V(-0.068, 0.032, 0.057), V(0.068, 0.032, 0.057)];
  const er = 0.068;

  // Dense overlapping dark obsidian-velvet head down (zero bald patches!)
  const headDustCol = new THREE.Color(0x4c4036);
  const headFurGeo = buildMergedFurMesh(skullGeo, 2250, {
    seed: 1511,
    segs: 1,
    bury: -0.004,
    len: (p) => {
      const dEye = Math.min(p.distanceTo(eyeCenters[0]), p.distanceTo(eyeCenters[1]));
      if (dEye < er * 0.85) return 0;
      return p.z < -0.02 ? 0.060 : mix(0.028, 0.050, smoothstep(0.015, 0.10, Math.abs(p.x)));
    },
    width: 0.0064,
    lift: 0.22,
    mess: 0.22,
    curl: 0.24,
    comb: (p) => V(p.x * 4.2, -0.58 + (p.y > 0.05 ? 0.85 : -0.25), 0.16).normalize(),
    col: (p, _n, out) => {
      const front = smoothstep(-0.02, 0.08, p.z);
      const cleft = smoothstep(0.034, 0.004, Math.abs(p.x)) * smoothstep(-0.13, 0.02, p.y);
      const n = fbm3(p.x * 22, p.y * 22, p.z * 22, 2);
      out.copy(sootCol).lerp(darkUmber, 0.42).lerp(headDustCol, front * (0.20 + 0.30 * n)).multiplyScalar(1 - 0.72 * cleft);
    },
  });
  const headFurMesh = addMesh(head, headFurGeo, furMat);
  headFurMesh.castShadow = false;

  // Brooding hooded compound eyes + outward-facing curved tapetum eyeshine caps + furred labial palp sheaths
  const glintCapGeo = buildEyeGlintCap(er * 1.030, 0.22, 4);
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? -1 : 1;
    const ep = eyeCenters[i];
    const eye = addMesh(head, new THREE.SphereGeometry(er, 18, 14), eyeMat);
    eye.position.copy(ep);
    eye.scale.set(0.76, 1.06, 0.80);
    eye.rotation.set(0.14, s * 0.52, s * -0.28);

    // Deep organic overhanging brow hood (hugs eye socket seamlessly in dark velvet)
    const rimPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const a = mix(0.20, Math.PI - 0.12, k / 10);
      rimPts.push(V(Math.cos(a) * er * 0.78, Math.sin(a) * er * 0.99 + er * 0.08, Math.sin(a) * er * 0.24 - er * 0.03));
    }
    const rg = buildTube(rimPts, (u) => 0.0082 * Math.sin(u * Math.PI) + 0.0022, 12, 5, 0.26).geo;
    rg.applyQuaternion(eye.quaternion);
    rg.translate(ep.x, ep.y, ep.z);
    addMesh(head, rg, skinMat);

    // Curved tapetum pinprick dome matching eye ellipsoid scale +3.2%, facing +Z outward!
    const glint = new THREE.Mesh(glintCapGeo, eyeGlintMat);
    glint.position.copy(ep);
    glint.scale.set(0.76, 1.06, 0.80);
    glint.rotation.set(0.12, s * 0.38, s * -0.18);
    head.add(glint);

    // Sculpted furry labial palp sheath anchoring hooked mandible into the lower cheek
    const sheathGeo = buildBlob(
      V(s * 0.036, -0.092, 0.075),
      V(0.030, 0.044, 0.038),
      (d) => 1 + 0.18 * Math.max(0, -d.y) * Math.max(0, d.z) + 0.08 * (fbm3(d.x * 9, d.y * 9, d.z * 9, 2) - 0.5),
      7,
      9
    );
    addMesh(head, sheathGeo, skinMat);
    const sheathFur = buildMergedFurMesh(sheathGeo, 130, {
      seed: i === 0 ? 1561 : 1567,
      segs: 1,
      bury: -0.002,
      len: () => 0.030,
      width: 0.0056,
      lift: 0.24,
      mess: 0.22,
      curl: 0.24,
      comb: () => V(s * 0.35, -0.82, 0.48),
      col: (_p, _n, out) => {
        out.copy(darkUmber).lerp(sootCol, 0.45);
      },
    });
    const sfMesh = addMesh(head, sheathFur, furMat);
    sfMesh.castShadow = false;

    // Hooked mandible palp emerging cleanly from its furred labial sheath
    addHorn(head, V(s * 0.034, -0.094, 0.078), V(s * 0.078, -0.146, 0.146), V(s * 0.015, -0.228, 0.174), 0.0155, clawMat, 9, 5);
  }

  // Segmented, ringed, longitudinally-ribbed glistening wet assassin proboscis + 14 recurved barbs
  const proboscis = new THREE.Group();
  proboscis.position.set(0, -0.092, 0.068);
  const lp = [V(0, 0, 0), V(0, -0.06, 0.08), V(0.004, -0.195, 0.16), V(-0.005, -0.355, 0.20), V(0.004, -0.450, 0.295)];
  const lance = buildTube(
    lp,
    (u, ang = 0) => {
      const taper = 0.0175 * Math.pow(Math.max(0, 1 - u), 0.54) + 0.0018;
      // Distinct arthropod chitin annuli rings + longitudinal feeding-channel ribs
      const rings = 1 + 0.13 * Math.sin(u * Math.PI * 26) * smoothstep(0.05, 0.18, u) * smoothstep(0.98, 0.84, u);
      const ribs = 1 + 0.09 * Math.cos(ang * 2);
      return taper * rings * ribs;
    },
    26,
    7,
    0.08
  );
  addMesh(proboscis, lance.geo, clawMat);
  for (let i = 0; i < 14; i++) {
    const u = 0.22 + (i / 13) * 0.68;
    const pt = lance.curve.getPointAt(u);
    const a = i * 2.38;
    const d = V(Math.cos(a) * 0.72, 0.58, -0.46 + Math.sin(a) * 0.50).normalize().multiplyScalar(0.027 * (1 - 0.30 * u));
    addHorn(proboscis, pt, pt.clone().addScaledVector(d, 0.55), pt.clone().add(d), 0.0044, clawMat, 4, 4);
  }
  head.add(proboscis);

  // Feathered comb antennae with organic jittered tips
  for (const s of [-1, 1]) {
    const pts = [
      V(s * 0.030, 0.118, 0.07),
      V(s * 0.088, 0.22, 0.12),
      V(s * 0.23, 0.315, 0.13),
      V(s * 0.35, 0.285, 0.08),
      V(s * 0.43, 0.165, 0.03),
    ];
    const built = buildTube(pts, (u) => 0.008 * (1 - 0.7 * u), 14, 5);
    addMesh(head, built.geo, chitinMat);
    const vaneL = addMesh(head, buildAntennaVane(built.curve, -1, 0.092, 18), featherMat);
    const vaneR = addMesh(head, buildAntennaVane(built.curve, 1, 0.098, 18), featherMat);
    vaneL.castShadow = vaneR.castShadow = false;
  }

  // ------------------------------------------------------------------ merged L+R 3-target spherical-hinge morph wings
  const sh = V(0, 1.94, -0.02);
  const cloakShape = (gap: number, gapTop: number, flare: number, len: number, wide: number, leanBack: number, s: number) => (u: number, v: number) => {
    const th = mix(gap + gapTop * (1 - u) + flare * u * u, Math.PI * 1.02, v);
    const e = smoothstep(0, 0.18, u);
    const fold = Math.sin(th * 14 + Math.sin(u * 3 + th * 2) * 1.3) * 0.028 * smoothstep(0.12, 0.9, u) + Math.sin(th * 7 + 1.7) * 0.032 * u;
    const r = mix(0.05, mix(0.29, 0.37 + wide, Math.pow(Math.max(0, u), 1.35)), e) + fold;
    const y = sh.y + 0.045 * Math.sin(Math.PI * clamp01(u * 5)) - u * len * (1 + 0.03 * Math.sin(th * 9)) * (1 - 0.06 * Math.cos(th));
    return V(s * Math.sin(th) * r * 1.15, y, sh.z + 0.02 + Math.cos(th) * r * 1.02 - u * leanBack);
  };
  const hawkForeProf = (v: number) =>
    1.56 * (0.58 + 0.52 * Math.sin(Math.PI * Math.pow(Math.max(0, v), 0.48))) * (1 - 0.16 * Math.pow(Math.max(0, v), 1.6)) * (0.94 + 0.075 * Math.cos(v * 18));
  const hawkHindProf = (v: number) =>
    1.22 * (0.54 + 0.48 * Math.sin(Math.PI * Math.pow(clamp01(v), 0.85))) * (0.87 + 0.14 * Math.sin(v * 18));
  const hawkShape = (a0: number, a1: number, shape: (v: number) => number, sweep: number, cup: number, dy: number, dz: number, rootX: number, s: number) => (u: number, v: number) => {
    const a = mix(a0, a1, v);
    const prof = shape(v);
    const r = u * prof;
    const sw = sweep * Math.pow(Math.max(0, 1 - v), 2.2) * u * u;
    const edgeSoft = smoothstep(0.0, 0.16, v);
    // Gently tuck leading costal edge backward slightly so it never catches a flat specular crease
    const costalTuck = -0.044 * (1 - smoothstep(0.0, 0.18, v)) * u;
    const cp =
      cup * Math.pow(Math.max(0, u), 1.6) * (0.55 + 0.45 * Math.sin(v * Math.PI)) +
      0.022 * Math.sin(v * 12) * u * edgeSoft +
      0.032 * Math.sin(u * 5 + v * 4) * u * edgeSoft +
      costalTuck;
    return V(s * (rootX + Math.cos(a) * r + sw), sh.y - 0.04 + dy + Math.sin(a) * r + sw * 0.36, sh.z - 0.10 + dz + cp);
  };

  const foreDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    alphaMap: assets.wingForeAlpha,
    alphaTest: 0.44,
    side: THREE.DoubleSide,
  });
  const hindDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    alphaMap: assets.wingHindAlpha,
    alphaTest: 0.44,
    side: THREE.DoubleSide,
  });

  const foreGeo = buildPairMorphWingGeo(
    (s) => cloakShape(0.54, 0.16, 0.36, 1.44, 0.25, 0.24, s),
    (s) => hawkShape(1.04, -0.32, hawkForeProf, 0.35, 0.32, 0.05, -0.02, 0.08, s),
    (s) => V(s * 0.09, sh.y, sh.z - 0.04),
    24,
    24,
    true
  );
  const foreMesh = addMesh(body, foreGeo, wingForeMat);
  foreMesh.morphTargetInfluences = [0, 0, 0];
  foreMesh.customDepthMaterial = foreDepthMat;
  foreMesh.name = 'stiltmoth_fore';

  const hindGeo = buildPairMorphWingGeo(
    (s) => cloakShape(1.05, 0.28, 0.22, 1.38, 0.16, 0.32, s),
    (s) => hawkShape(-0.34, -1.28, hawkHindProf, 0.08, 0.06, -0.14, -0.06, 0.02, s),
    (s) => V(s * 0.06, sh.y - 0.14, sh.z - 0.08),
    18,
    26,
    false
  );
  const hindMesh = addMesh(body, hindGeo, wingHindMat);
  hindMesh.morphTargetInfluences = [0, 0, 0];
  hindMesh.customDepthMaterial = hindDepthMat;
  hindMesh.name = 'stiltmoth_hind';

  const foreWings: THREE.Mesh[] = [foreMesh];
  const hindWings: THREE.Mesh[] = [hindMesh];

  return {
    root,
    body,
    head,
    headTipLocal: V(0, 0.14, 0.18),
    tailSegments: [],
    legs,
    arms,
    tentacles: [],
    stiltmoth: {
      foreWings,
      hindWings,
      proboscis,
      proboscisBaseRotX: proboscis.rotation.x,
      proboscisBasePosZ: proboscis.position.z,
      wingForeMat,
      wingHindMat,
      flare: 0,
      baseWingGlow: 0.13,
      legFootOffsets,
    },
    ragdollBodySpheres: [
      { center: V(0, 1.02, -0.20), radius: 0.22 },
      { center: V(0, 1.62, 0.08), radius: 0.28 },
      { center: V(0, 2.21, 0.18), radius: 0.19 },
    ],
    pulsingParts: [],
    emissiveMats: [
      { mat: eyeGlintMat, baseIntensity: 1.85 },
    ],
    statusMats: [
      { mat: chitinMat, baseColor: chitinMat.emissive.clone(), baseIntensity: 0 },
      { mat: skinMat, baseColor: skinMat.emissive.clone(), baseIntensity: 0 },
      { mat: abdomenMat, baseColor: abdomenMat.emissive.clone(), baseIntensity: 0 },
      { mat: furMat, baseColor: furMat.emissive.clone(), baseIntensity: 0 },
      { mat: wingHindMat, baseColor: wingHindMat.emissive.clone(), baseIntensity: 0 },
    ],
    weakSpotMesh: skull,
    species: 'stalker',
    baseY: 0,
    hitFlash: 0,
    deathTime: 0,
    deathVariant: 0,
    deathFlipSign: 1,
    deathDuration: 1.65,
    deathGroundY: 0,
    deathSupportPoints: [],
    deathSettled: false,
    attackPhase: 0,
    draw: NO_DRAW,
  };
}

/** Updates Stiltmoth's 3-target hinged wings & barbed proboscis smoothly every frame */
export function updateStiltmothPose(
  sm: StiltmothWingRig,
  t: number,
  state: 'idle' | 'walk' | 'attack' | 'hit' | 'stun' | 'die',
  dt: number,
  opts: {
    requestedFlare?: number;
    stunActive: boolean;
    stunBurst?: number;
    stunTwitch?: number;
    stunArc?: number;
    hitFlash: number;
    crush: number;
    burnWrithe: number;
    deathGlowMul?: number;
    flareIntensity?: number;
  }
): void {
  let target = opts.requestedFlare ?? 0;
  let rate = 9.0;
  const stunBurst = opts.stunBurst ?? 0;
  const stunTwitch = opts.stunTwitch ?? 0;
  const stunArc = opts.stunArc ?? 0;

  if (state === 'die') {
    target = 0.14 + 0.05 * Math.sin(t * 0.5);
    rate = 3.2;
  } else if (opts.crush > 0.08) {
    target = 0.72 * opts.crush;
    rate = 14.0;
  } else if (opts.stunActive) {
    // Locked half-spread wings in rigid shock, snapping wider on involuntary spasm bursts
    target = 0.54 + 0.30 * stunBurst + 0.045 * stunTwitch;
    rate = stunBurst > 0.05 ? 22.0 : 10.0;
  } else if (state === 'stun') {
    target = 0.72;
    rate = 11.0;
  } else if (opts.burnWrithe > 0.1) {
    target = 0.75 + 0.22 * Math.sin(t * 22);
    rate = 16.0;
  } else if (state === 'attack') {
    target = 0.96 + 0.04 * Math.sin(t * 14);
    rate = 12.5;
  } else if (state === 'hit') {
    target = 0.35 + 0.25 * Math.max(0, Math.sin(t * 11));
    rate = 14.0;
  } else if (opts.requestedFlare === undefined) {
    if (state === 'idle') {
      target = 0.14 + 0.68 * Math.pow(Math.max(0, Math.sin(t * 0.65)), 3);
    } else {
      target = 0.06 + 0.05 * Math.sin(t * 3.8);
    }
    rate = 5.5;
  }

  if (opts.hitFlash > 0.25 && state !== 'die') {
    target = Math.min(1, Math.max(0, target + (target > 0.5 ? -0.22 : 0.24) * opts.hitFlash));
  }

  sm.flare = THREE.MathUtils.lerp(sm.flare, clamp01(target), Math.min(1, dt * rate));
  applyStiltmothWingMorph(sm, sm.flare);

  const thrust = opts.stunActive
    ? 0.08 + 0.42 * stunBurst + Math.max(0, stunTwitch) * 0.12
    : state === 'attack'
    ? Math.max(0, Math.sin(t * 13))
    : Math.max(0, Math.sin(t * 1.8) - 0.85) * 2.4;
  sm.proboscis.rotation.x = sm.proboscisBaseRotX - thrust * 0.52 * (1 - opts.crush * 0.7);
  sm.proboscis.position.z = sm.proboscisBasePosZ + thrust * 0.055 * (1 - opts.crush * 0.7);

  const deathMul = opts.deathGlowMul ?? 1;
  const pulse = state === 'die' ? 1 : 0.90 + 0.15 * Math.sin(t * 4.2);
  sm.wingForeMat.emissiveIntensity =
    sm.baseWingGlow * (0.65 + 1.35 * sm.flare) * pulse * deathMul +
    opts.hitFlash * 0.14 * deathMul +
    stunArc * 0.48 * deathMul +
    (opts.flareIntensity ?? 0) * 0.45 * deathMul;
}

const tmpFoot = new THREE.Vector3();
const tmpFootQ1 = new THREE.Quaternion();
const tmpFootQ2 = new THREE.Quaternion();
const tmpFootQB = new THREE.Quaternion();

/**
 * Grounds Stiltmoth's supporting stilt talon cleanly onto y = 0 across walk, idle, attack & crouch,
 * bending the knees organically when crouching so feet never float or plunge through the deck.
 */
export function groundStiltmothFeet(
  rig: AlienVisualRig,
  crouch: number,
  crush: number,
  hitOffsetY: number
): void {
  const sm = rig.stiltmoth;
  if (!sm || crush > 0.05) return;

  // Articulated knee crouch (replaces raw vertical translation sink!)
  if (crouch > 0.005) {
    const hipBend = -crouch * 0.44;
    const kneeBend = crouch * 0.46;
    for (let i = 0; i < rig.legs.length; i++) {
      const leg = rig.legs[i];
      leg.pivot.rotation.x += hipBend;
      if (leg.lowerPivot) leg.lowerPivot.rotation.x += kneeBend;
    }
  }

  tmpFootQB.setFromEuler(rig.body.rotation);
  let minFootY = Infinity;
  for (let i = 0; i < rig.legs.length; i++) {
    const leg = rig.legs[i];
    const footOff = sm.legFootOffsets[i];
    if (!footOff) continue;
    tmpFoot.copy(footOff);
    if (leg.lowerPivot) {
      tmpFootQ2.setFromEuler(leg.lowerPivot.rotation);
      tmpFoot.applyQuaternion(tmpFootQ2).add(leg.lowerPivot.position);
    }
    tmpFootQ1.setFromEuler(leg.pivot.rotation);
    tmpFoot.applyQuaternion(tmpFootQ1).add(leg.pivot.position);
    tmpFoot.applyQuaternion(tmpFootQB);
    if (tmpFoot.y < minFootY) minFootY = tmpFoot.y;
  }
  if (Number.isFinite(minFootY)) {
    // Clamp lowest supporting talon flush onto y = 0 (+ upward hit jolt if popped by spikes)
    rig.body.position.y = -minFootY + Math.max(0, hitOffsetY);
  }
}
