import * as THREE from 'three';
import { createSoftBeamMaterial } from '../graphics/softLight';
import { getSectorTerrain } from './terrain';
import type { AlienSpeciesId } from '../types';
import type { TextureLibrary } from '../graphics/textures';
import {
  type AlienVisualRig,
  createAlienRig,
  updateAlienRigAnimation,
} from '../entities/aliens';
import {
  type SectorDef,
  type SectorPalette,
  type WindowWallSpan,
  sectorGridToWorld,
} from '../game/sectors';

export interface SpaceExteriorSystem {
  group: THREE.Group;
  setPalette: (palette: SectorPalette['spacePalette']) => void;
  setHullAliensVisible: (visible: boolean) => void;
  /** `eye`: where the camera is; what crawls outside is only drawn while a window shows it */
  update: (t: number, dt: number, eye?: THREE.Vector3) => void;
  dispose: () => void;
}

interface PaletteColors {
  bg: number;
  nebulaA: number;
  nebulaB: number;
  core: number;
  galaxyTint: number;
  planetA: string;
  planetB: string;
  planetC: string;
  rim: number;
  ringColor: number;
  streakColor: number;
  nacelleColor: number;
}

const PALETTE_PRESETS: Record<SectorPalette['spacePalette'], PaletteColors> = {
  nebula_blue: {
    bg: 0x020612,
    nebulaA: 0x1652b8,
    nebulaB: 0x4b2ea8,
    core: 0x8ae8ff,
    galaxyTint: 0x70d8ff,
    planetA: '#2a588c',
    planetB: '#5da6d6',
    planetC: '#1a3357',
    rim: 0x5be8ff,
    ringColor: 0x8fd6ff,
    streakColor: 0x8ceeff,
    nacelleColor: 0x46d8ff,
  },
  cryo_cyan: {
    bg: 0x020a16,
    nebulaA: 0x0e6e94,
    nebulaB: 0x26489a,
    core: 0xb6f7ff,
    galaxyTint: 0x62f0ff,
    planetA: '#3c7ea1',
    planetB: '#9fe6fa',
    planetC: '#1b3e59',
    rim: 0x7ef2ff,
    ringColor: 0xb8f6ff,
    streakColor: 0xaef6ff,
    nacelleColor: 0x5cf0ff,
  },
  amber_dust: {
    bg: 0x08050a,
    nebulaA: 0xa84b1c,
    nebulaB: 0x5a284c,
    core: 0xffd07a,
    galaxyTint: 0xffb35c,
    planetA: '#9a5430',
    planetB: '#e3a164',
    planetC: '#4a2618',
    rim: 0xffb45c,
    ringColor: 0xffd496,
    streakColor: 0xffcf88,
    nacelleColor: 0xffaa44,
  },
  bio_emerald: {
    bg: 0x020d0c,
    nebulaA: 0x128a68,
    nebulaB: 0x1b5c9e,
    core: 0x9effc8,
    galaxyTint: 0x4effb8,
    planetA: '#1d705c',
    planetB: '#66d6a8',
    planetC: '#113a38',
    rim: 0x4effb0,
    ringColor: 0x8effcb,
    streakColor: 0x88ffd2,
    nacelleColor: 0x4effc2,
  },
  violet_void: {
    bg: 0x070312,
    nebulaA: 0x6a26a8,
    nebulaB: 0xb82e8a,
    core: 0xf4a8ff,
    galaxyTint: 0xd06aff,
    planetA: '#542c78',
    planetB: '#a862c8',
    planetC: '#291540',
    rim: 0xd068ff,
    ringColor: 0xe6a8ff,
    streakColor: 0xe8b0ff,
    nacelleColor: 0xc85eff,
  },
  starlight_gold: {
    bg: 0x03081a,
    nebulaA: 0x1e5cb8,
    nebulaB: 0xd98a2b,
    core: 0xffe8a6,
    galaxyTint: 0xffe08a,
    planetA: '#284d85',
    planetB: '#e6b86e',
    planetC: '#182b52',
    rim: 0xffdc80,
    ringColor: 0x98e6ff,
    streakColor: 0xffe8a8,
    nacelleColor: 0xffcf5a,
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGasGiantTexture(palette: PaletteColors): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(4217);

  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0.0, palette.planetC);
  grad.addColorStop(0.18, palette.planetA);
  grad.addColorStop(0.32, palette.planetB);
  grad.addColorStop(0.46, palette.planetA);
  grad.addColorStop(0.55, palette.planetB);
  grad.addColorStop(0.7, palette.planetC);
  grad.addColorStop(0.84, palette.planetA);
  grad.addColorStop(1.0, palette.planetC);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Turbulent zonal cloud bands
  for (let i = 0; i < 42; i++) {
    const y = rand() * c.height;
    const h = 2 + rand() * 14;
    const alpha = 0.08 + rand() * 0.16;
    ctx.fillStyle = i % 3 === 0 ? `rgba(255,250,240,${alpha})` : `rgba(8,14,28,${alpha * 1.1})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= c.width; x += 32) {
      const wave = Math.sin((x / c.width) * Math.PI * 2 * (1 + (i % 3)) + i) * (2 + rand() * 4);
      ctx.lineTo(x, y + wave);
    }
    for (let x = c.width; x >= 0; x -= 32) {
      const wave = Math.sin((x / c.width) * Math.PI * 2 * (1 + (i % 3)) + i + 0.6) * (2 + rand() * 4);
      ctx.lineTo(x, y + h + wave);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Iconic giant storm oval
  const sx = 178;
  const sy = 148;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 46);
  sg.addColorStop(0, 'rgba(255, 215, 165, 0.72)');
  sg.addColorStop(0.45, 'rgba(218, 128, 72, 0.5)');
  sg.addColorStop(1, 'rgba(20, 12, 32, 0)');
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.6, 0.62);
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle pole darkening
  const poleTop = ctx.createLinearGradient(0, 0, 0, 42);
  poleTop.addColorStop(0, 'rgba(4,8,18,0.65)');
  poleTop.addColorStop(1, 'rgba(4,8,18,0)');
  ctx.fillStyle = poleTop;
  ctx.fillRect(0, 0, c.width, 42);

  const poleBot = ctx.createLinearGradient(0, c.height - 42, 0, c.height);
  poleBot.addColorStop(0, 'rgba(4,8,18,0)');
  poleBot.addColorStop(1, 'rgba(4,8,18,0.65)');
  ctx.fillStyle = poleBot;
  ctx.fillRect(0, c.height - 42, c.width, 42);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makePlanetaryRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(9001);

  ctx.clearRect(0, 0, c.width, c.height);
  for (let x = 0; x < c.width; x++) {
    const u = x / c.width; // 0 = inner edge, 1 = outer edge
    const edgeFade = THREE.MathUtils.smoothstep(u, 0.0, 0.1) * (1 - THREE.MathUtils.smoothstep(u, 0.86, 1.0));
    const cassiniGap = u > 0.56 && u < 0.63 ? 0.08 : 1.0;
    const fineGap = u > 0.31 && u < 0.335 ? 0.25 : 1.0;
    const ringlets = 0.5 + 0.5 * Math.sin(u * 95.0) * 0.55 + (rand() - 0.5) * 0.3;
    const alpha = Math.max(0, Math.min(1, edgeFade * cassiniGap * fineGap * (0.28 + ringlets * 0.55)));
    const bright = Math.round(190 + ringlets * 60);
    ctx.fillStyle = `rgba(${bright}, ${Math.min(255, bright + 12)}, 255, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, c.height);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlassCrackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Expanding shock ring
  const rg = ctx.createRadialGradient(128, 128, 2, 128, 128, 118);
  rg.addColorStop(0.0, 'rgba(255, 255, 255, 0.9)');
  rg.addColorStop(0.18, 'rgba(130, 240, 255, 0.55)');
  rg.addColorStop(0.62, 'rgba(120, 225, 255, 0.16)');
  rg.addColorStop(0.84, 'rgba(200, 250, 255, 0.42)');
  rg.addColorStop(1.0, 'rgba(200, 250, 255, 0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();

  // Sharp hairline claw-impact fracture lines
  ctx.strokeStyle = 'rgba(235, 252, 255, 0.92)';
  ctx.lineWidth = 2;
  const rand = mulberry32(777);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    let x = 128;
    let y = 128;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 1; s <= 4; s++) {
      const dist = s * (16 + rand() * 14);
      const jitter = (rand() - 0.5) * 0.25;
      x = 128 + Math.cos(a + jitter) * dist;
      y = 128 + Math.sin(a + jitter) * dist;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Parallel bright claw rake marks
  ctx.strokeStyle = 'rgba(255, 210, 140, 0.92)';
  ctx.lineWidth = 3.5;
  for (const off of [-18, 0, 18]) {
    ctx.beginPath();
    ctx.moveTo(76 + off, 70);
    ctx.lineTo(148 + off, 184);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface ExteriorAlienActor {
  rig: AlienVisualRig;
  kind: 'crawler' | 'squid' | 'matriarch';
  holder: THREE.Group;
  wallCenter: THREE.Vector3;
  wallTangent: THREE.Vector3;
  wallNormal: THREE.Vector3;
  spanHalfLen: number;
  baseY: number;
  minY: number;
  maxY: number;
  phase: number;
  speed: number;
  nextStrikeAt: number;
  strikeTimer: number;
  impactDecal: THREE.Mesh;
  impactMat: THREE.MeshBasicMaterial;
  sparkLight?: THREE.Mesh;
  sparkMat?: THREE.MeshBasicMaterial;
}

export function createSpaceExterior(
  tex: TextureLibrary,
  sector: SectorDef
): SpaceExteriorSystem {
  const group = new THREE.Group();
  group.name = `SpaceExterior_${sector.id}`;

  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];
  const disposablesTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposablesGeo.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposablesMat.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposablesTex.push(t);
    return t;
  };

  let currentPreset = PALETTE_PRESETS[sector.palette.spacePalette];
  const halfW = (sector.cols * sector.tileSize) * 0.5;
  const halfD = (sector.rows * sector.tileSize) * 0.5;

  // ================== 1. HUGE COSMIC SKY DOME (580m) ==================
  const skyUniforms = {
    uTime: { value: 0 },
    uBgColor: { value: new THREE.Color(currentPreset.bg) },
    uNebulaA: { value: new THREE.Color(currentPreset.nebulaA) },
    uNebulaB: { value: new THREE.Color(currentPreset.nebulaB) },
    uCoreColor: { value: new THREE.Color(currentPreset.core) },
    uGalaxyTint: { value: new THREE.Color(currentPreset.galaxyTint) },
  };
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uBgColor;
        uniform vec3 uNebulaA;
        uniform vec3 uNebulaB;
        uniform vec3 uCoreColor;
        uniform vec3 uGalaxyTint;
        varying vec3 vDir;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        float noise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = hash31(i + vec3(0,0,0));
          float n100 = hash31(i + vec3(1,0,0));
          float n010 = hash31(i + vec3(0,1,0));
          float n110 = hash31(i + vec3(1,1,0));
          float n001 = hash31(i + vec3(0,0,1));
          float n101 = hash31(i + vec3(1,0,1));
          float n011 = hash31(i + vec3(0,1,1));
          float n111 = hash31(i + vec3(1,1,1));
          float nx00 = mix(n000, n100, f.x);
          float nx10 = mix(n010, n110, f.x);
          float nx01 = mix(n001, n101, f.x);
          float nx11 = mix(n011, n111, f.x);
          return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
        }

        float fbm(vec3 p) {
          float s = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            s += a * noise3(p);
            p = p * 2.04 + vec3(1.7, 9.2, 4.1);
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec3 d = normalize(vDir);
          // Subtle galactic drift so the ark visibly sails through deep space
          vec3 drift = vec3(uTime * 0.008, 0.0, uTime * 0.004);

          // Tilted Milky Way galactic plane
          vec3 gDir = vec3(d.x, d.y * 0.86 - d.z * 0.51, d.y * 0.51 + d.z * 0.86);
          float plane = exp(-abs(gDir.y) * 4.4);
          float n1 = fbm(d * 2.6 + drift);
          float n2 = fbm(d * 5.2 - drift * 1.4 + vec3(4.0));
          float dustLane = smoothstep(0.36, 0.68, fbm(gDir * 6.5 + vec3(2.1, 0.0, 5.4)));

          vec3 col = uBgColor;
          // Volumetric multi-hue nebula ribbons
          float nebMaskA = smoothstep(0.34, 0.78, n1) * (0.35 + 0.85 * plane);
          float nebMaskB = smoothstep(0.42, 0.82, n2) * (0.28 + 0.72 * plane);
          col += uNebulaA * nebMaskA * 0.72;
          col += uNebulaB * nebMaskB * 0.62;
          // Soft dark dust rift slicing through the bright galactic band
          col *= (1.0 - dustLane * plane * 0.42);
          col += uCoreColor * plane * smoothstep(0.48, 0.86, n1 * n2 * 1.8) * 0.58;

          // Monumental rotating SPIRAL GALAXY in the upper sky dome!
          vec3 galCenter = normalize(vec3(-0.32, 0.56, -0.76));
          vec3 gUp = vec3(0.0, 1.0, 0.0);
          vec3 gRight = normalize(cross(gUp, galCenter));
          vec3 gOrthoUp = normalize(cross(galCenter, gRight));
          float facing = dot(d, galCenter);
          if (facing > 0.35) {
            vec2 gp = vec2(dot(d, gRight), dot(d, gOrthoUp)) / max(0.2, facing);
            // Flatten disk at an iconic tilted angle
            gp.y *= 2.15;
            float gr = length(gp);
            if (gr < 0.72) {
              float ga = atan(gp.y, gp.x) + uTime * 0.032;
              float spiral = sin(ga * 2.0 - log(gr + 0.06) * 6.4);
              float spiral2 = sin(ga * 4.0 - log(gr + 0.05) * 9.8 + 1.2);
              float armMask = smoothstep(0.05, 0.9, spiral * 0.65 + spiral2 * 0.35 + 0.45);
              float disk = exp(-gr * 5.2);
              float bulge = exp(-gr * 16.5);
              float knots = smoothstep(0.52, 0.82, fbm(vec3(gp * 14.0, uTime * 0.02)));
              vec3 galCol = mix(uNebulaB, uGalaxyTint, smoothstep(0.48, 0.06, gr));
              galCol = mix(galCol, uCoreColor, bulge * 0.85);
              col += galCol * (disk * armMask * (0.72 + knots * 0.55) + bulge * 1.15) * 0.95;
            }
          }

          // Multi-scale crisp twinkling starfield layers
          vec3 cell1 = floor(d * 195.0);
          float h1 = hash31(cell1);
          if (h1 > 0.986) {
            float tw = 0.72 + 0.28 * sin(uTime * 2.4 + h1 * 120.0);
            float b = pow((h1 - 0.986) / 0.014, 1.8) * 1.65 * tw;
            vec3 starCol = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.9, 0.72), fract(h1 * 37.3));
            col += starCol * b;
          }
          vec3 cell2 = floor(d * 340.0 + vec3(13.7));
          float h2 = hash31(cell2);
          if (h2 > 0.992) {
            float b = pow((h2 - 0.992) / 0.008, 1.5) * 1.15;
            col += vec3(0.86, 0.94, 1.0) * b * (0.65 + 0.35 * plane);
          }

          // Subtle lower horizon atmospheric bounce glow from the ark hull
          float horizon = exp(-abs(d.y + 0.18) * 6.0);
          col += uNebulaA * horizon * 0.14;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(580, 48, 32)), skyMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -100;
  group.add(skyDome);

  // ================== 2. 3D PARALLAX STARFIELD & WARP STREAKS ==================
  const starCount = 1400;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSpeeds = new Float32Array(starCount);
  const starRand = mulberry32(1337 + sector.index * 97);
  const shipSafeZ = halfD + 18;
  const shipMinY = -20;
  const shipMaxY = sector.ceilingHeight + 18;
  const xWrapHalf = Math.max(430, halfW + 240);
  const xWrapSpan = xWrapHalf * 2;
  const debrisWrapHalf = Math.max(340, halfW + 200);
  const debrisWrapSpan = debrisWrapHalf * 2;

  for (let i = 0; i < starCount; i++) {
    const sx = (starRand() - 0.5) * xWrapSpan;
    const sy = (starRand() - 0.42) * 380;
    let sz = (starRand() - 0.5) * 860;
    // Keep stars strictly outside the ship's full X-drift corridor so none pass through the hull
    if (Math.abs(sz) < shipSafeZ && sy > shipMinY && sy < shipMaxY) {
      const side = sz >= 0 ? 1 : -1;
      sz = side * (shipSafeZ + 25 + starRand() * 140);
    }
    starPositions[i * 3] = sx;
    starPositions[i * 3 + 1] = sy;
    starPositions[i * 3 + 2] = sz;
    starSpeeds[i] = 14 + starRand() * 44;

    const tint = starRand();
    if (tint < 0.25) {
      starColors[i * 3] = 0.68; starColors[i * 3 + 1] = 0.86; starColors[i * 3 + 2] = 1.0;
    } else if (tint < 0.42) {
      starColors[i * 3] = 1.0; starColors[i * 3 + 1] = 0.88; starColors[i * 3 + 2] = 0.66;
    } else {
      starColors[i * 3] = 0.96; starColors[i * 3 + 1] = 0.97; starColors[i * 3 + 2] = 1.0;
    }
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starPointsMat = trackMat(
    new THREE.PointsMaterial({
      size: 2.1,
      sizeAttenuation: true,
      map: tex.particleSoft,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const starPoints = new THREE.Points(starGeo, starPointsMat);
  starPoints.frustumCulled = false;
  group.add(starPoints);

  // Stretched warp slipstream streaks gliding past in -X / -Z
  const streakCount = 150;
  const streakGeo = trackGeo(new THREE.BoxGeometry(1, 0.14, 0.14));
  const streakMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: currentPreset.streakColor,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
  streakMesh.frustumCulled = false;
  group.add(streakMesh);

  interface StreakData {
    x: number;
    y: number;
    z: number;
    len: number;
    speed: number;
  }
  const streaks: StreakData[] = [];
  const streakDummy = new THREE.Object3D();
  for (let i = 0; i < streakCount; i++) {
    let z = (starRand() - 0.5) * 560;
    const x = (starRand() - 0.5) * debrisWrapSpan;
    const y = (starRand() - 0.35) * 210;
    if (Math.abs(z) < shipSafeZ + 20) {
      z = (z >= 0 ? 1 : -1) * (shipSafeZ + 24 + starRand() * 110);
    }
    streaks.push({
      x,
      y,
      z,
      len: 10 + starRand() * 26,
      speed: 75 + starRand() * 115,
    });
  }

  // ================== 3. MONUMENTAL ROTATING RINGED GAS GIANT ==================
  const planetGroup = new THREE.Group();
  planetGroup.position.set(145, 52, -295);
  group.add(planetGroup);

  const planetTex = trackTex(makeGasGiantTexture(currentPreset));
  const planetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: planetTex,
      roughness: 0.85,
      metalness: 0.05,
      emissive: new THREE.Color(currentPreset.rim),
      emissiveMap: planetTex,
      emissiveIntensity: 0.28,
      fog: false,
    })
  );
  const planetSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(68, 48, 36)), planetMat);
  planetSphere.rotation.z = 0.22;
  planetGroup.add(planetSphere);

  // Atmospheric Fresnel rim glow halo
  const haloUniforms = {
    uRimColor: { value: new THREE.Color(currentPreset.rim) },
  };
  const haloMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: haloUniforms,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uRimColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fres = pow(max(0.0, 1.0 - abs(dot(vNormal, vViewDir))), 2.6);
          gl_FragColor = vec4(uRimColor * 1.45, fres * 0.72);
        }
      `,
    })
  );
  const haloSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(74.5, 36, 28)), haloMat);
  planetGroup.add(haloSphere);

  // Translucent multi-band planetary rings
  const ringTex = trackTex(makePlanetaryRingTexture());
  const ringGeo = trackGeo(new THREE.RingGeometry(84, 152, 96, 1));
  // Remap planar UVs radially (u = inner..outer) so ringlets wrap cleanly
  const rPos = ringGeo.attributes.position as THREE.BufferAttribute;
  const rUv = ringGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const px = rPos.getX(i);
    const py = rPos.getY(i);
    const rad = Math.hypot(px, py);
    rUv.setXY(i, THREE.MathUtils.clamp((rad - 84) / (152 - 84), 0, 1), 0.5);
  }
  rUv.needsUpdate = true;
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: ringTex,
      color: currentPreset.ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
    })
  );
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI * 0.5 + 0.34;
  ringMesh.rotation.y = 0.28;
  planetGroup.add(ringMesh);

  // Secondary pale ice moon orbiting near the far south horizon
  const moonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xaabed4,
      emissive: 0x3b608a,
      emissiveIntensity: 0.22,
      roughness: 0.9,
      fog: false,
    })
  );
  const moonMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(18, 24, 18)), moonMat);
  moonMesh.position.set(-220, 44, 285);
  group.add(moonMesh);

  // ================== 4. DRIFTING ASTEROIDS, ICE SHARDS & DERELICT WRECKS ==================
  const rockCount = 72;
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1, 0));
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c5b66,
      roughness: 0.9,
      metalness: 0.12,
      emissive: 0x161b28,
      emissiveIntensity: 0.25,
      fog: false,
    })
  );
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockMesh.frustumCulled = false;
  group.add(rockMesh);

  const iceCount = 36;
  const iceGeo = trackGeo(new THREE.OctahedronGeometry(1, 0));
  const iceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa8f2ff,
      emissive: 0x36a8ff,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.15,
      transparent: true,
      opacity: 0.85,
      fog: false,
    })
  );
  const iceMesh = new THREE.InstancedMesh(iceGeo, iceMat, iceCount);
  iceMesh.frustumCulled = false;
  group.add(iceMesh);

  interface DriftBody {
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rz: number;
    vx: number;
    sx: number;
    sy: number;
    sz: number;
    vrx: number;
    vry: number;
  }
  const rockBodies: DriftBody[] = [];
  const iceBodies: DriftBody[] = [];
  // Keep drifting debris strictly outside hull girders, buttresses, exterior aliens & warp nacelles
  const spawnOutside = (minPad: number, maxSpan: number, maxRadius: number): { x: number; y: number; z: number } => {
    const side: -1 | 1 = starRand() < 0.5 ? -1 : 1;
    const x = (starRand() - 0.5) * Math.max(maxSpan * 1.3, debrisWrapSpan);
    const z = side * (halfD + minPad + maxRadius + starRand() * 140);
    const y = -18 + starRand() * (sector.ceilingHeight + 56);
    return { x, y, z };
  };
  for (let i = 0; i < rockCount; i++) {
    const base = 1.6 + starRand() * 5.2;
    const sx = base * (0.7 + starRand() * 0.7);
    const sy = base * (0.6 + starRand() * 0.7);
    const sz = base * (0.7 + starRand() * 0.7);
    const maxRadius = Math.max(sx, sy, sz);
    const { x, y, z } = spawnOutside(48, 520, maxRadius);
    rockBodies.push({
      x, y, z,
      rx: starRand() * Math.PI * 2,
      ry: starRand() * Math.PI * 2,
      rz: starRand() * Math.PI * 2,
      vx: -(12 + starRand() * 20),
      sx,
      sy,
      sz,
      vrx: (starRand() - 0.5) * 0.55,
      vry: (starRand() - 0.5) * 0.55,
    });
  }
  for (let i = 0; i < iceCount; i++) {
    const base = 0.8 + starRand() * 2.8;
    const sx = base * 0.6;
    const sy = base * 1.85;
    const sz = base * 0.6;
    const maxRadius = Math.max(sx, sy, sz);
    const { x, y, z } = spawnOutside(46, 480, maxRadius);
    iceBodies.push({
      x, y, z,
      rx: starRand() * Math.PI * 2,
      ry: starRand() * Math.PI * 2,
      rz: starRand() * Math.PI * 2,
      vx: -(18 + starRand() * 28),
      sx,
      sy,
      sz,
      vrx: (starRand() - 0.5) * 0.9,
      vry: (starRand() - 0.5) * 0.9,
    });
  }

  // Distant lit derelict cargo/escort wrecks drifting outside the windows
  const wrecks: Array<{ group: THREE.Group; speed: number; beaconMat: THREE.MeshBasicMaterial; phase: number }> = [];
  const wreckHullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2f3b4d,
      roughness: 0.62,
      metalness: 0.75,
      emissive: 0x0c1626,
      emissiveIntensity: 0.35,
      fog: false,
    })
  );
  const wreckConfigs = [
    { x: -120, y: 18, z: -(halfD + 86), scale: 1.5, speed: 6.5 },
    { x: 140, y: 8, z: halfD + 98, scale: 1.25, speed: 8.2 },
    { x: halfW + 130, y: 28, z: -(halfD + 124), scale: 1.7, speed: 5.2 },
  ];
  wreckConfigs.forEach((wc, idx) => {
    const wg = new THREE.Group();
    wg.position.set(wc.x, wc.y, wc.z);
    wg.rotation.set(0.14 * (idx - 1), 0.35 + idx * 0.5, 0.22);
    wg.scale.setScalar(wc.scale);

    const fuselage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 4.2, 6.2)), wreckHullMat);
    wg.add(fuselage);
    const prow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.4, 9, 4)), wreckHullMat);
    prow.rotation.z = -Math.PI * 0.5;
    prow.position.set(15, 0, 0);
    wg.add(prow);
    const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 1.4, 15)), wreckHullMat);
    pylon.position.set(-5, 0.5, 0);
    wg.add(pylon);

    const beaconMat = trackMat(
      new THREE.MeshBasicMaterial({ color: idx === 1 ? 0x52e8ff : 0xff5a36, fog: false })
    );
    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.65, 8, 8)), beaconMat);
    beacon.position.set(10, 2.8, 0);
    wg.add(beacon);

    group.add(wg);
    wrecks.push({ group: wg, speed: wc.speed, beaconMat, phase: idx * 2.1 });
  });

  // ================== 5. EXTERIOR SHIP HULL TRUSSES & WARP NACELLE TRAILS ==================
  const hullSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2836,
      roughness: 0.48,
      metalness: 0.82,
      emissive: 0x091322,
      emissiveIntensity: 0.35,
      fog: false,
    })
  );
  const hullAccentMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: currentPreset.nacelleColor,
      transparent: true,
      opacity: 0.72,
      fog: false,
    })
  );

  // Build sweeping exterior hull sponson girders right below north & south panoramic window walls
  const girderGeo = trackGeo(new THREE.BoxGeometry(sector.cols * sector.tileSize + 60, 2.2, 5.2));
  for (const sz of [-1, 1]) {
    const girder = new THREE.Mesh(girderGeo, hullSteelMat);
    girder.position.set(0, -3.4, sz * (halfD + 7.5));
    group.add(girder);

    const strip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(sector.cols * sector.tileSize + 40, 0.35, 0.45)),
      hullAccentMat
    );
    strip.position.set(0, -2.15, sz * (halfD + 5.1));
    group.add(strip);

    // Outrigger vertical superstructure buttresses outside the flanks
    const buttressGeo = trackGeo(new THREE.BoxGeometry(2.8, sector.ceilingHeight + 16, 4.4));
    for (const bx of [-halfW * 0.82, -halfW * 0.32, halfW * 0.32, halfW * 0.82]) {
      const b = new THREE.Mesh(buttressGeo, hullSteelMat);
      b.position.set(bx, sector.ceilingHeight * 0.42, sz * (halfD + 16));
      b.rotation.x = sz * -0.14;
      group.add(b);
    }
  }

  // Twin colossal glowing Warp Nacelle Engine Trails streaking far astern (-X)
  const nacelleMat = trackMat(
    createSoftBeamMaterial({
      color: currentPreset.nacelleColor,
      opacity: 0.75,
      source: 'bottom',
      sourceFade: 0.04,
      tailFade: 0.6,
      tailLevel: 0.1,
      edgeSoftness: 1.8,
    })
  );
  const nacelleGlowMeshes: THREE.Mesh[] = [];
  for (const sz of [-1, 1]) {
    const housing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(58, 8.5, 11.5)),
      hullSteelMat
    );
    housing.position.set(-halfW - 32, -8, sz * (halfD + 38));
    group.add(housing);

    const plume = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(6.8, 190, 28, 1, true)),
      nacelleMat
    );
    plume.rotation.z = Math.PI * 0.5;
    plume.position.set(-halfW - 155, -8, sz * (halfD + 38));
    group.add(plume);
    nacelleGlowMeshes.push(plume);
  }

  // ================== 6. ANIMATED ALIEN HULL-CRAWLERS & FLYERS OUTSIDE WINDOWS ==================
  const alienRoot = new THREE.Group();
  alienRoot.name = 'ExteriorHullAliens';
  alienRoot.visible = sector.hasHullAliens;
  group.add(alienRoot);

  const exteriorActors: ExteriorAlienActor[] = [];
  const crackTex = trackTex(makeGlassCrackTexture());
  const impactGeo = trackGeo(new THREE.PlaneGeometry(4.2, 4.2));
  const sparkGeo = trackGeo(new THREE.SphereGeometry(0.95, 10, 8));

  const terrain = getSectorTerrain(sector);

  /** World point where the curved hull ends at `along` tiles down a window span, searched from space inward */
  const hullPoint = (span: WindowWallSpan, along: number): THREE.Vector3 => {
    const vertical = span.side === 'north' || span.side === 'south';
    const outward = span.side === 'north' || span.side === 'west' ? -1 : 1;
    const at = (d: number) => {
      const across = span.edgeIndex + outward * d;
      return vertical ? sectorGridToWorld(sector, along, across) : sectorGridToWorld(sector, across, along);
    };
    for (let d = span.depth; d >= -span.depth; d -= 0.1) {
      const [x, z] = at(d);
      if (terrain.kindAt(x, z) !== 'solid') return new THREE.Vector3(x, 0, z);
    }
    const [x, z] = at(0);
    return new THREE.Vector3(x, 0, z);
  };

  /** Flat patrol strip just outside the glass at `frac` along a span, clear of the hull's bulge */
  const getWindowGeometry = (span: WindowWallSpan, frac: number, reach: number) => {
    const along = THREE.MathUtils.lerp(span.start, span.end, frac);
    const swing = reach / sector.tileSize;
    const center = hullPoint(span, along);
    const a = hullPoint(span, along - swing);
    const b = hullPoint(span, along + swing);
    const out =
      span.side === 'north'
        ? new THREE.Vector3(0, 0, -1)
        : span.side === 'south'
        ? new THREE.Vector3(0, 0, 1)
        : new THREE.Vector3(span.side === 'west' ? -1 : 1, 0, 0);
    const tangent = b.clone().sub(a);
    if (tangent.lengthSq() < 1) tangent.set(-out.z, 0, out.x);
    tangent.normalize();
    const normal = new THREE.Vector3(tangent.z, 0, -tangent.x);
    if (normal.dot(out) < 0) normal.negate();
    let bulge = 0;
    for (let i = -4; i <= 4; i++) {
      bulge = Math.max(bulge, hullPoint(span, along + (swing * i) / 4).sub(center).dot(normal));
    }
    return { center: center.addScaledVector(normal, bulge + 0.3), tangent, normal, halfLen: reach };
  };

  if (sector.hasSpaceWindows && sector.hasHullAliens && sector.windowWalls.length > 0) {
    // Prioritize panoramic hero spans so the best viewports get rich animated silhouettes
    const orderedSpans = [...sector.windowWalls].sort(
      (a, b) => (b.isPanoramicHero ? 1 : 0) - (a.isPanoramicHero ? 1 : 0) || (b.end - b.start) - (a.end - a.start)
    );
    const maxActors = sector.id === 'atrium' ? 11 : sector.id === 'bridge' ? 9 : 7;
    const crawlerCycle: AlienSpeciesId[] = ['stalker', 'drone', 'stalker', 'drone'];

    let created = 0;
    let spanIdx = 0;
    while (created < maxActors && spanIdx < orderedSpans.length * 3) {
      const span = orderedSpans[spanIdx % orderedSpans.length];
      const spanLen = (span.end - span.start + 1) * sector.tileSize;
      const wg = getWindowGeometry(span, 0.2 + ((created * 0.37) % 0.6), Math.min(7, spanLen * 0.3));
      const isSquid = created % 3 === 1;
      const species: AlienSpeciesId = isSquid ? 'squid' : crawlerCycle[created % crawlerCycle.length];

      const rig = createAlienRig(species, tex);
      const scale = isSquid ? 1.45 + (created % 2) * 0.35 : species === 'stalker' ? 1.25 : 1.15;
      rig.root.scale.setScalar(scale);

      const holder = new THREE.Group();
      holder.add(rig.root);
      alienRoot.add(holder);

      // Claw-spark & hairline crack ring decal sitting right on the exterior glass plane
      const impactMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: crackTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        })
      );
      const impactDecal = new THREE.Mesh(impactGeo, impactMat);
      impactDecal.visible = false;
      impactDecal.lookAt(wg.normal);
      alienRoot.add(impactDecal);

      let sparkLight: THREE.Mesh | undefined;
      let sparkMat: THREE.MeshBasicMaterial | undefined;
      if (!isSquid) {
        sparkMat = trackMat(
          new THREE.MeshBasicMaterial({
            color: 0xffd27a,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
          })
        );
        sparkLight = new THREE.Mesh(sparkGeo, sparkMat);
        sparkLight.visible = false;
        alienRoot.add(sparkLight);
      }

      const spanHeight = Math.max(4, span.windowTopY - span.windowBottomY);
      exteriorActors.push({
        rig,
        kind: isSquid ? 'squid' : 'crawler',
        holder,
        wallCenter: wg.center,
        wallTangent: wg.tangent,
        wallNormal: wg.normal,
        spanHalfLen: Math.max(4, wg.halfLen),
        baseY: span.windowBottomY + (isSquid ? spanHeight * (0.35 + (created % 3) * 0.2) : 0.8),
        minY: span.windowBottomY + 0.6,
        maxY: span.windowTopY - 1.8,
        phase: created * 1.9 + spanIdx * 0.7,
        speed: isSquid ? 0.24 + (created % 3) * 0.06 : 0.34 + (created % 2) * 0.14,
        nextStrikeAt: 2.2 + (created * 1.7) % 5.5,
        strikeTimer: 0,
        impactDecal,
        impactMat,
        sparkLight,
        sparkMat,
      });

      created++;
      spanIdx++;
    }

    // Colossal backlit shadow silhouette of a Brood Matriarch in Atrium or Xenocrypt!
    if ((sector.id === 'atrium' || sector.id === 'xenocrypt') && orderedSpans.length > 0) {
      const heroSpan = orderedSpans[0];
      const wg = getWindowGeometry(heroSpan, 0.5, 14);
      const rig = createAlienRig('matriarch', tex);
      rig.root.scale.setScalar(sector.id === 'atrium' ? 3.2 : 2.35);
      // Darken albedo slightly for menacing backlit nebula silhouette readability
      rig.root.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.material && (m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const mat = (m.material as THREE.MeshStandardMaterial).clone();
          mat.color.multiplyScalar(0.38);
          mat.emissiveIntensity = Math.max(mat.emissiveIntensity, 0.9);
          mat.fog = false;
          m.material = mat;
          trackMat(mat);
        }
      });

      const holder = new THREE.Group();
      holder.add(rig.root);
      alienRoot.add(holder);

      const impactMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: crackTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        })
      );
      const impactDecal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.5, 9.5)), impactMat);
      impactDecal.visible = false;
      alienRoot.add(impactDecal);

      exteriorActors.push({
        rig,
        kind: 'matriarch',
        holder,
        wallCenter: wg.center,
        wallTangent: wg.tangent,
        wallNormal: wg.normal,
        spanHalfLen: wg.halfLen,
        baseY: heroSpan.windowBottomY + (heroSpan.windowTopY - heroSpan.windowBottomY) * 0.44,
        minY: heroSpan.windowBottomY + 4,
        maxY: heroSpan.windowTopY - 6,
        phase: 0.4,
        speed: 0.085,
        nextStrikeAt: 999,
        strikeTimer: 0,
        impactDecal,
        impactMat,
      });
    }
  }

  // ================== PUBLIC API ==================
  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const tmpScale = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();

  let currentPlanetTex: THREE.CanvasTexture = planetTex;

  function setPalette(palette: SectorPalette['spacePalette']): void {
    currentPreset = PALETTE_PRESETS[palette];
    skyUniforms.uBgColor.value.setHex(currentPreset.bg);
    skyUniforms.uNebulaA.value.setHex(currentPreset.nebulaA);
    skyUniforms.uNebulaB.value.setHex(currentPreset.nebulaB);
    skyUniforms.uCoreColor.value.setHex(currentPreset.core);
    skyUniforms.uGalaxyTint.value.setHex(currentPreset.galaxyTint);
    haloUniforms.uRimColor.value.setHex(currentPreset.rim);
    ringMat.color.setHex(currentPreset.ringColor);
    streakMat.color.setHex(currentPreset.streakColor);
    hullAccentMat.color.setHex(currentPreset.nacelleColor);
    nacelleMat.uniforms.uColor.value.setHex(currentPreset.nacelleColor);

    const newTex = makeGasGiantTexture(currentPreset);
    planetMat.map = newTex;
    planetMat.emissiveMap = newTex;
    planetMat.emissive.setHex(currentPreset.rim);
    planetMat.needsUpdate = true;
    currentPlanetTex.dispose();
    currentPlanetTex = newTex;
  }

  function setHullAliensVisible(visible: boolean): void {
    alienRoot.visible = visible;
  }

  // ---- Which hull aliens can be seen at all: each is a few dozen draw calls behind a wall
  const isWall = (x: number, z: number): boolean => terrain.kindAt(x, z) === 'solid' && terrain.heightAt(x, z) > terrain.ceilingY - 5;
  /** Whether a straight line over the floor plan from the camera reaches a point just inside a window */
  const clear = (eye: THREE.Vector3, x: number, z: number): boolean => {
    const n = Math.ceil(Math.hypot(x - eye.x, z - eye.z) / 0.8);
    for (let i = 1; i < n; i++) if (isWall(eye.x + ((x - eye.x) * i) / n, eye.z + ((z - eye.z) * i) / n)) return false;
    return true;
  };
  const inSight = (actor: ExteriorAlienActor, eye: THREE.Vector3): boolean => {
    if (eye.y > terrain.ceilingY || isWall(eye.x, eye.z)) return true;
    // Through a window one sees along the hull too, further for whatever keeps its distance
    const wide = actor.spanHalfLen + (actor.kind === 'crawler' ? 5 : 20);
    for (let k = -4; k <= 4; k++) {
      const along = (k / 4) * wide;
      const x = actor.wallCenter.x + actor.wallTangent.x * along - actor.wallNormal.x * 1.6;
      const z = actor.wallCenter.z + actor.wallTangent.z * along - actor.wallNormal.z * 1.6;
      if (!isWall(x, z) && clear(eye, x, z)) return true;
    }
    return false;
  };
  let nextLook = 0;

  function update(t: number, dt: number, eye?: THREE.Vector3): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    skyUniforms.uTime.value = t;

    // Drift & slowly rotate the ringed gas giant + moon across the horizon
    planetSphere.rotation.y = t * 0.025;
    ringMesh.rotation.z = t * 0.012;
    planetGroup.position.x = 145 + Math.sin(t * 0.014) * 34;
    planetGroup.position.y = 52 + Math.cos(t * 0.01) * 8;
    moonMesh.position.x = -220 + Math.cos(t * 0.018) * 40;
    moonMesh.rotation.y = t * 0.04;

    // Stream 3D parallax stars past the ship purely along -X outside the hull corridor
    const sPos = starGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < starCount; i++) {
      let sx = sPos.getX(i) - starSpeeds[i] * safeDt;
      if (sx < -xWrapHalf) sx += xWrapSpan;
      sPos.setX(i, sx);
    }
    sPos.needsUpdate = true;

    // Stream elongated warp slipstream streaks purely along -X outside the ship hull
    for (let i = 0; i < streakCount; i++) {
      const s = streaks[i];
      s.x -= s.speed * safeDt;
      if (s.x < -debrisWrapHalf) {
        s.x += debrisWrapSpan;
      }
      tmpPos.set(s.x, s.y, s.z);
      tmpEuler.set(0, 0, 0);
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.set(s.len, 1, 1);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      streakMesh.setMatrixAt(i, tmpMat);
    }
    streakMesh.instanceMatrix.needsUpdate = true;

    // Tumble asteroids & ice shards smoothly past the viewport flanks without crossing the hull
    for (let i = 0; i < rockCount; i++) {
      const b = rockBodies[i];
      b.x += b.vx * safeDt;
      b.rx += b.vrx * safeDt;
      b.ry += b.vry * safeDt;
      if (b.x < -debrisWrapHalf) b.x += debrisWrapSpan;
      streakDummy.position.set(b.x, b.y, b.z);
      streakDummy.rotation.set(b.rx, b.ry, b.rz);
      streakDummy.scale.set(b.sx, b.sy, b.sz);
      streakDummy.updateMatrix();
      rockMesh.setMatrixAt(i, streakDummy.matrix);
    }
    rockMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < iceCount; i++) {
      const b = iceBodies[i];
      b.x += b.vx * safeDt;
      b.rx += b.vrx * safeDt;
      b.ry += b.vry * safeDt;
      if (b.x < -debrisWrapHalf) b.x += debrisWrapSpan;
      streakDummy.position.set(b.x, b.y, b.z);
      streakDummy.rotation.set(b.rx, b.ry, b.rz);
      streakDummy.scale.set(b.sx, b.sy, b.sz);
      streakDummy.updateMatrix();
      iceMesh.setMatrixAt(i, streakDummy.matrix);
    }
    iceMesh.instanceMatrix.needsUpdate = true;

    // Glide derelict escort/cargo wrecks with blinking nav beacons outside the hull
    for (const w of wrecks) {
      w.group.position.x -= w.speed * safeDt;
      if (w.group.position.x < -debrisWrapHalf) w.group.position.x = debrisWrapHalf;
      const blink = Math.sin(t * 3.8 + w.phase) > 0.45;
      w.beaconMat.opacity = blink ? 1.0 : 0.2;
      w.beaconMat.transparent = true;
    }

    // Pulse warp nacelle plumes gently
    nacelleMat.uniforms.uTime.value = t * 6;
    nacelleMat.uniforms.uOpacity.value = 0.65 + 0.15 * Math.sin(t * 7.5);
    const nScale = 0.96 + 0.06 * Math.sin(t * 11.2);
    for (const p of nacelleGlowMeshes) {
      p.scale.set(nScale, 1, nScale);
    }

    // Animate exterior hull-crawlers, swimming Mind-Squids & backlit Matriarch silhouette
    if (alienRoot.visible) {
      if (eye && exteriorActors.length > 0) {
        nextLook = (nextLook + 1) % exteriorActors.length;
        const actor = exteriorActors[nextLook];
        actor.holder.visible = inSight(actor, eye);
        if (!actor.holder.visible) {
          actor.strikeTimer = 0;
          actor.impactDecal.visible = false;
          if (actor.sparkLight) actor.sparkLight.visible = false;
        }
      }
      for (const actor of exteriorActors) {
        if (!actor.holder.visible) continue;
        if (actor.kind === 'crawler') {
          const sweep = Math.sin(t * actor.speed + actor.phase);
          const sweepDir = Math.cos(t * actor.speed + actor.phase) >= 0 ? 1 : -1;
          const lateral = sweep * actor.spanHalfLen;
          const climbH = THREE.MathUtils.clamp(
            actor.baseY + (Math.sin(t * actor.speed * 1.9 + actor.phase * 1.7) * 0.5 + 0.5) * (actor.maxY - actor.minY) * 0.55,
            actor.minY,
            actor.maxY
          );
          const leapIn = actor.strikeTimer > 0 ? Math.sin(actor.strikeTimer * Math.PI * 1.2) : 0;
          const outDist = 2.15 - leapIn * 0.95;

          tmpPos
            .copy(actor.wallCenter)
            .addScaledVector(actor.wallTangent, lateral)
            .addScaledVector(actor.wallNormal, outDist);
          tmpPos.y = climbH;
          actor.holder.position.copy(tmpPos);

          tmpLook.copy(tmpPos).addScaledVector(actor.wallTangent, sweepDir * 3.0);
          if (actor.strikeTimer > 0) {
            tmpLook.copy(tmpPos).addScaledVector(actor.wallNormal, -2.5);
          }
          actor.holder.lookAt(tmpLook);
          updateAlienRigAnimation(
            actor.rig,
            t + actor.phase,
            actor.strikeTimer > 0 ? 'attack' : 'walk',
            0,
            false,
            safeDt
          );

          // Periodically leap up to claw the glass with a glowing spark flash + expanding impact ring!
          actor.nextStrikeAt -= safeDt;
          if (actor.nextStrikeAt <= 0 && actor.strikeTimer <= 0) {
            actor.strikeTimer = 0.85;
            actor.nextStrikeAt = 4.2 + ((Math.sin(t * 13.7 + actor.phase) * 0.5 + 0.5) * 4.5);
            actor.impactDecal.position
              .copy(actor.wallCenter)
              .addScaledVector(actor.wallTangent, lateral)
              .addScaledVector(actor.wallNormal, 0.35);
            actor.impactDecal.position.y = climbH + 0.8;
            actor.impactDecal.lookAt(
              tmpLook.copy(actor.impactDecal.position).add(actor.wallNormal)
            );
            actor.impactDecal.visible = true;
            if (actor.sparkLight) {
              actor.sparkLight.position.copy(actor.impactDecal.position);
              actor.sparkLight.visible = true;
            }
          }
          if (actor.strikeTimer > 0) {
            actor.strikeTimer = Math.max(0, actor.strikeTimer - safeDt);
            const p = 1 - actor.strikeTimer / 0.85;
            actor.impactDecal.scale.setScalar(0.4 + p * 1.45);
            actor.impactMat.opacity = (1 - p) * 0.85;
            if (actor.sparkLight && actor.sparkMat) {
              actor.sparkMat.opacity = Math.max(0, 1 - p * 2.8) * 0.95;
              actor.sparkLight.scale.setScalar(0.6 + Math.sin(p * Math.PI) * 0.9);
            }
            if (actor.strikeTimer === 0) {
              actor.impactDecal.visible = false;
              if (actor.sparkLight) actor.sparkLight.visible = false;
            }
          }
        } else if (actor.kind === 'squid') {
          const sweep = Math.sin(t * actor.speed + actor.phase);
          const sweepDir = Math.cos(t * actor.speed + actor.phase) >= 0 ? 1 : -1;
          const lateral = sweep * actor.spanHalfLen;
          // Gently press right up close to the viewport glass before sweeping away into the stars
          const approach = 0.5 + 0.5 * Math.sin(t * actor.speed * 0.72 + actor.phase * 2.1);
          const outDist = 3.2 + approach * 14.0;
          const hoverY = actor.baseY + Math.sin(t * 0.9 + actor.phase) * 3.8;

          tmpPos
            .copy(actor.wallCenter)
            .addScaledVector(actor.wallTangent, lateral)
            .addScaledVector(actor.wallNormal, outDist);
          tmpPos.y = THREE.MathUtils.clamp(hoverY, actor.minY, actor.maxY);
          actor.holder.position.copy(tmpPos);

          // Press face toward glass when close, glide along window when farther
          if (approach < 0.25) {
            tmpLook.copy(tmpPos).addScaledVector(actor.wallNormal, -3.5);
          } else {
            tmpLook.copy(tmpPos).addScaledVector(actor.wallTangent, sweepDir * 3.5);
          }
          actor.holder.lookAt(tmpLook);
          updateAlienRigAnimation(actor.rig, t + actor.phase, 'walk', 0, false, safeDt);
        } else {
          // Colossal backlit Brood Matriarch crawling majestically across exterior buttresses
          const sweep = Math.sin(t * actor.speed + actor.phase);
          const sweepDir = Math.cos(t * actor.speed + actor.phase) >= 0 ? 1 : -1;
          const lateral = sweep * actor.spanHalfLen;
          const outDist = 18.0 + Math.sin(t * 0.22) * 3.5;

          tmpPos
            .copy(actor.wallCenter)
            .addScaledVector(actor.wallTangent, lateral)
            .addScaledVector(actor.wallNormal, outDist);
          tmpPos.y = actor.baseY + Math.sin(t * 0.17) * 4.5;
          actor.holder.position.copy(tmpPos);

          tmpLook.copy(tmpPos).addScaledVector(actor.wallTangent, sweepDir * 5.0);
          actor.holder.lookAt(tmpLook);
          updateAlienRigAnimation(actor.rig, t * 0.72, 'walk', 0, false, safeDt);
        }
      }
    }
  }

  function dispose(): void {
    currentPlanetTex.dispose();
    for (const g of disposablesGeo) g.dispose();
    for (const m of disposablesMat) m.dispose();
    for (const t of disposablesTex) t.dispose();
    for (const actor of exteriorActors) {
      actor.rig.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((mm) => mm.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    }
  }

  return {
    group,
    setPalette,
    setHullAliensVisible,
    update,
    dispose,
  };
}
