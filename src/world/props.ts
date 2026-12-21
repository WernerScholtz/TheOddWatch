import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import { batchStaticMeshes } from '../graphics/staticBatcher';
import type { PropPromptInfo, WingId } from '../types';
import {
  INTERACTIVE_PROPS,
  SHIP_TILE_SIZE,
  SHIP_WINGS,
  type PropAnchorDef,
  shipGridToWorld,
} from '../game/shipLayout';

export interface PropActivationResult {
  ok: boolean;
  prop: PropAnchorDef;
  targetWorldPos: THREE.Vector3;
}

export interface PropRuntimeState {
  id: string;
  def: PropAnchorDef;
  ready: boolean;
  locked: boolean;
  cooldownRemaining: number;
  activeRemaining: number;
  consoleWorldPos: THREE.Vector3;
  targetWorldPos: THREE.Vector3;
}

export interface CargoDropState {
  active: boolean;
  falling: boolean;
  hitFloor: boolean;
  centerX: number;
  centerZ: number;
  bottomY: number;
  /** Deck height under the drop zone */
  floorY: number;
  halfW: number;
  halfD: number;
  effectRadius: number;
}

export interface ShipPropsSystem {
  group: THREE.Group;
  props: PropAnchorDef[];
  update: (dt: number, elapsed: number, unlockedWings: Iterable<WingId>) => void;
  getNearestProp: (
    x: number,
    z: number,
    maxDist: number,
    unlockedWings: Iterable<WingId>
  ) => PropPromptInfo | null;
  tryActivateProp: (id: string, unlockedWings?: Iterable<WingId>) => PropActivationResult;
  getPropState: (id: string) => PropRuntimeState | null;
  getCargoDropState: () => CargoDropState;
  reset: () => void;
}

// ============================================================================
// Procedural Canvas Textures (Zero External Runtime Dependencies)
// ============================================================================

function makeContainerTexture(accentHex: string, label: string, sublabel: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Base industrial painted steel
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, c.width, c.height);

  // Corrugation ribs
  for (let x = 0; x < c.width; x += 24) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 7, c.height);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(x + 7, 0, 4, c.height);
  }

  // Top & bottom trim bands
  ctx.fillStyle = '#1b2028';
  ctx.fillRect(0, 0, c.width, 28);
  ctx.fillRect(0, c.height - 32, c.width, 32);

  // Hazard stripe band along bottom
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, c.height - 28, c.width, 18);
  ctx.clip();
  ctx.fillStyle = '#e8a224';
  ctx.fillRect(0, c.height - 28, c.width, 18);
  ctx.fillStyle = '#191d24';
  for (let x = -32; x < c.width + 32; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, c.height - 28);
    ctx.lineTo(x + 16, c.height - 28);
    ctx.lineTo(x + 2, c.height - 10);
    ctx.lineTo(x - 14, c.height - 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle grime edge vignette
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, 'rgba(0,0,0,0.25)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);

  // Stencil placard backing
  ctx.fillStyle = 'rgba(12, 16, 22, 0.72)';
  ctx.fillRect(48, 68, 416, 108);
  ctx.strokeStyle = 'rgba(255, 224, 150, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(52, 72, 408, 100);

  // Bold stencil lettering
  ctx.fillStyle = '#f2ede0';
  ctx.font = 'bold 40px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, c.width * 0.5, 118);

  ctx.fillStyle = '#ffbe55';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(sublabel, c.width * 0.5, 152);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeConsoleScreenTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#07111a';
  ctx.fillRect(0, 0, c.width, c.height);

  // Scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < c.height; y += 6) {
    ctx.fillRect(0, y, c.width, 2);
  }

  // Border frame
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  // Top bar
  ctx.fillStyle = accent;
  ctx.fillRect(16, 16, c.width - 32, 24);
  ctx.fillStyle = '#081018';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('[F] INTERACT', c.width * 0.5, 33);

  ctx.fillStyle = '#eaf7ff';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(title, c.width * 0.5, 86);

  ctx.fillStyle = accent;
  ctx.font = 'bold 14px monospace';
  ctx.fillText(subtitle, c.width * 0.5, 118);

  // Tiny status waveform
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 24; x <= 232; x += 8) {
    const y = 138 + Math.sin(x * 0.14) * 5;
    if (x === 24) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShipMonolithTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, c.width, c.height);
  const bg = ctx.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, 'rgba(20, 120, 160, 0.28)');
  bg.addColorStop(0.5, 'rgba(10, 62, 92, 0.42)');
  bg.addColorStop(1, 'rgba(18, 108, 145, 0.22)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = '#56e8ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20);

  ctx.fillStyle = '#56e8ff';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('USV AEGIS-IX', 128, 52);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('ARK STATUS // LIVE', 128, 76);

  // Stylized ark hull wireframe
  ctx.strokeStyle = '#7bf0ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(128, 110);
  ctx.lineTo(188, 220);
  ctx.lineTo(176, 330);
  ctx.lineTo(128, 360);
  ctx.lineTo(80, 330);
  ctx.lineTo(68, 220);
  ctx.closePath();
  ctx.stroke();

  // Internal deck rings
  ctx.beginPath();
  ctx.moveTo(92, 200);
  ctx.lineTo(164, 200);
  ctx.moveTo(84, 250);
  ctx.lineTo(172, 250);
  ctx.moveTo(90, 300);
  ctx.lineTo(166, 300);
  ctx.stroke();

  // Glowing core dot
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(128, 250, 11, 0, Math.PI * 2);
  ctx.fill();

  // Breach ping
  ctx.strokeStyle = '#ff6b4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(92, 214, 13, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#cdeeff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SLEEPERS: 40,000', 26, 405);
  ctx.fillStyle = '#6fffb0';
  ctx.fillText('CORE:     NOMINAL', 26, 430);
  ctx.fillStyle = '#ff8566';
  ctx.fillText('AIRLOCK:  BREACH', 26, 455);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('UNIT:     M-08 OK', 26, 480);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeColdVaporTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Build an irregular, multi-lobe soft cloud tuft (no ring artifacts, no hard circle edge)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Core soft lobes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + (rand() - 0.5) * 0.7;
    const dist = 4 + rand() * 14;
    const cx = 64 + Math.cos(a) * dist;
    const cy = 64 + Math.sin(a) * dist;
    const r = 24 + rand() * 16;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.45, 'rgba(240,248,255,0.14)');
    g.addColorStop(1, 'rgba(220,240,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer wispy billowing lobes
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (rand() - 0.5) * 0.55;
    const dist = 16 + rand() * 20;
    const cx = 64 + Math.cos(a) * dist;
    const cy = 64 + Math.sin(a) * dist;
    const r = 18 + rand() * 18;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(250,253,255,0.16)');
    g.addColorStop(0.5, 'rgba(225,244,255,0.07)');
    g.addColorStop(1, 'rgba(210,236,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft radial edge mask so no pixel ever touches the square canvas boundary
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(64, 64, 18, 64, 64, 62);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.62, 'rgba(255,255,255,0.72)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 128, 128);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makePalmTagTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e8c456';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#262b33';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.fillStyle = '#1b2026';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('M-08 CARE', 128, 56);
  ctx.font = 'bold 22px monospace';
  ctx.fillText('WATER 2x WK', 128, 94);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeKidDrawingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Slightly warm cream drawing paper
  ctx.fillStyle = '#f8f2e4';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle paper crease
  ctx.strokeStyle = 'rgba(180,165,135,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 124);
  ctx.stroke();

  // Blue crayon stars & moon
  ctx.fillStyle = '#3f84ff';
  const drawStar = (sx: number, sy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const x = sx + Math.cos(a) * r;
      const y = sy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };
  drawStar(46, 52, 13);
  drawStar(208, 60, 15);
  drawStar(165, 36, 9);

  // Cute yellow Patch robot in crayon style
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Body
  ctx.fillStyle = '#f2b705';
  ctx.strokeStyle = '#3b2e1a';
  ctx.lineWidth = 5;
  ctx.fillRect(88, 108, 80, 74);
  ctx.strokeRect(88, 108, 80, 74);
  // Visor & happy eyes
  ctx.fillStyle = '#243442';
  ctx.fillRect(98, 118, 60, 32);
  ctx.strokeStyle = '#4be3ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(114, 136, 7, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(142, 136, 7, Math.PI, 0);
  ctx.stroke();
  // Antenna
  ctx.strokeStyle = '#3b2e1a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 108);
  ctx.lineTo(136, 80);
  ctx.stroke();
  ctx.fillStyle = '#ff5757';
  ctx.beginPath();
  ctx.arc(138, 76, 8, 0, Math.PI * 2);
  ctx.fill();
  // Waving arms
  ctx.strokeStyle = '#3b2e1a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(88, 145);
  ctx.lineTo(54, 122);
  ctx.moveTo(168, 145);
  ctx.lineTo(202, 112);
  ctx.stroke();
  // Legs
  ctx.beginPath();
  ctx.moveTo(108, 182);
  ctx.lineTo(104, 206);
  ctx.moveTo(148, 182);
  ctx.lineTo(152, 206);
  ctx.stroke();

  // Heart beside Patch
  ctx.fillStyle = '#ff4b6e';
  ctx.beginPath();
  ctx.arc(204, 152, 8, 0, Math.PI * 2);
  ctx.arc(218, 152, 8, 0, Math.PI * 2);
  ctx.moveTo(197, 156);
  ctx.lineTo(211, 174);
  ctx.lineTo(225, 156);
  ctx.fill();

  // Child handwriting caption
  ctx.fillStyle = '#2d4b8c';
  ctx.font = 'bold 21px "Comic Sans MS", cursive, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THANK U PATCH!', 128, 236);

  // Masking tape corners
  ctx.fillStyle = 'rgba(232, 214, 156, 0.85)';
  ctx.save();
  ctx.translate(18, 18);
  ctx.rotate(-0.6);
  ctx.fillRect(-20, -8, 40, 16);
  ctx.restore();
  ctx.save();
  ctx.translate(238, 18);
  ctx.rotate(0.6);
  ctx.fillRect(-20, -8, 40, 16);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCoffeeHoloBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = 'rgba(32, 214, 255, 0.22)';
  ctx.fillRect(0, 14, c.width, 68);
  ctx.strokeStyle = 'rgba(130, 244, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(c.width, 14);
  ctx.moveTo(0, 82);
  ctx.lineTo(c.width, 82);
  ctx.stroke();
  ctx.fillStyle = '#b4fbff';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('★ FREE COFFEE - SEC B ★', c.width * 0.5, 60);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWetFloorSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5bf24';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#1c1d21';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 112, 176);
  ctx.fillStyle = '#1c1d21';
  ctx.beginPath();
  ctx.moveTo(64, 34);
  ctx.lineTo(98, 96);
  ctx.lineTo(30, 96);
  ctx.closePath();
  ctx.stroke();
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', 64, 88);
  ctx.font = 'bold 20px monospace';
  ctx.fillText('COFFEE', 64, 134);
  ctx.fillText('M-08', 64, 162);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDropZoneTexture(accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Dashed outer caution box
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.setLineDash([22, 14]);
  ctx.strokeRect(18, 18, 220, 220);
  ctx.setLineDash([]);

  // Corner brackets
  ctx.lineWidth = 12;
  const len = 38;
  const corners: Array<[number, number, number, number]> = [
    [18, 18, 1, 1],
    [238, 18, -1, 1],
    [18, 238, 1, -1],
    [238, 238, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * len);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * len, y);
    ctx.stroke();
  }

  ctx.fillStyle = accent;
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DROP ZONE', 128, 120);
  ctx.font = 'bold 18px monospace';
  ctx.fillText('CLEAR DECK', 128, 148);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDeckDrainTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d333c';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#c89e4e';
  ctx.lineWidth = 14;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.fillStyle = '#11161c';
  for (let y = 36; y < 224; y += 22) {
    ctx.fillRect(28, y, 200, 12);
  }
  ctx.strokeStyle = '#8b6e35';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 44, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBioPuddleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 118);
  grad.addColorStop(0, 'rgba(130, 255, 110, 0.92)');
  grad.addColorStop(0.55, 'rgba(58, 214, 96, 0.72)');
  grad.addColorStop(1, 'rgba(16, 120, 48, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r = 82 + Math.sin(a * 5) * 18 + Math.cos(a * 3 + 0.8) * 14;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// Cooldown Diegetic Floor Ring Shader
// ============================================================================

function createCooldownRingMesh(radius: number, accentColor: THREE.Color): {
  mesh: THREE.Mesh;
  uniforms: {
    uProgress: { value: number };
    uState: { value: number }; // 0=locked, 1=ready, 2=active, 3=cooldown
    uTime: { value: number };
    uColor: { value: THREE.Color };
  };
} {
  const uniforms = {
    uProgress: { value: 1.0 },
    uState: { value: 1.0 },
    uTime: { value: 0.0 },
    uColor: { value: accentColor.clone() },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform float uState;
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ring = smoothstep(0.68, 0.75, r) * smoothstep(0.99, 0.92, r);
        float outerTick = smoothstep(0.95, 0.98, r) * smoothstep(1.0, 0.985, r);
        if (ring + outerTick < 0.01) discard;

        float angle = atan(p.y, p.x);
        float normAng = fract((angle + 1.5707963) / 6.2831853);

        vec3 col = uColor;
        float alpha = 0.0;

        if (uState < 0.5) {
          // Locked
          col = vec3(0.32, 0.45, 0.62);
          alpha = (ring * 0.16);
        } else if (uState < 1.5) {
          // Ready
          float pulse = 0.78 + 0.22 * sin(uTime * 3.8);
          col = mix(uColor, vec3(0.35, 1.0, 0.62), 0.35);
          alpha = (ring * 0.72 + outerTick * 0.4) * pulse;
        } else if (uState < 2.5) {
          // Active
          float wave = 0.6 + 0.4 * sin(normAng * 18.84 - uTime * 9.0);
          col = mix(uColor, vec3(1.0), 0.35);
          alpha = (ring * 0.95 + outerTick * 0.6) * wave;
        } else {
          // Cooldown fill arc
          float filled = step(normAng, uProgress);
          vec3 bg = vec3(0.28, 0.22, 0.16);
          vec3 fg = vec3(1.0, 0.72, 0.22);
          col = mix(bg, fg, filled);
          alpha = ring * mix(0.22, 0.78, filled);
        }

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.075;
  return { mesh, uniforms };
}

// ============================================================================
// Internal Prop Instance Tracking
// ============================================================================

interface InteractivePropEntry {
  def: PropAnchorDef;
  consolePos: THREE.Vector3;
  targetPos: THREE.Vector3;
  consoleGroup: THREE.Group;
  statusLightMat: THREE.MeshStandardMaterial;
  screenMat: THREE.MeshBasicMaterial;
  beaconLight: THREE.PointLight;
  ringUniforms: {
    uProgress: { value: number };
    uState: { value: number };
    uTime: { value: number };
    uColor: { value: THREE.Color };
  };
  cooldownRemaining: number;
  activeRemaining: number;
  onUpdate: (
    dt: number,
    elapsed: number,
    activeRatio: number,
    cooldownRatio: number,
    isActive: boolean,
    locked: boolean
  ) => void;
  onActivate: () => void;
  onReset: () => void;
}

// ============================================================================
// Main Factory
// ============================================================================

export function createShipProps(tex?: TextureLibrary): ShipPropsSystem {
  const group = new THREE.Group();
  group.name = 'ShipPropsSystem';

  const entries = new Map<string, InteractivePropEntry>();
  const lastUnlocked = new Set<WingId>(
    (Object.keys(SHIP_WINGS) as WingId[]).filter((id) => SHIP_WINGS[id].defaultUnlocked)
  );
  const cargoDropState: CargoDropState = {
    active: false,
    falling: false,
    hitFloor: false,
    centerX: 0,
    centerZ: 0,
    bottomY: 6.0,
    floorY: 0,
    halfW: 1.76,
    halfD: 1.31,
    effectRadius: 7.4,
  };

  // Shared industrial PBR materials
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x202731,
    roughness: 0.42,
    metalness: 0.82,
    normalMap: tex?.gratedSteel.normalMap,
    roughnessMap: tex?.gratedSteel.roughnessMap,
  });
  const slateHullMat = new THREE.MeshStandardMaterial({
    color: 0x3b4756,
    roughness: 0.5,
    metalness: 0.68,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe3b85d,
    roughness: 0.24,
    metalness: 0.9,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    color: tex?.hazardTrim ? 0xffffff : 0xffb336,
    map: tex?.hazardTrim,
    roughness: 0.52,
    metalness: 0.3,
  });
  const frostPipeMat = new THREE.MeshPhysicalMaterial({
    color: 0xbcefff,
    roughness: 0.22,
    metalness: 0.42,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const redSafetyMat = new THREE.MeshStandardMaterial({
    color: 0xc93b3b,
    roughness: 0.38,
    metalness: 0.42,
  });
  const safetyYellowMat = new THREE.MeshStandardMaterial({
    color: 0xf0b024,
    roughness: 0.4,
    metalness: 0.35,
  });
  const ceramicWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    roughness: 0.32,
    metalness: 0.2,
  });

  // Helper to build a distinct tactile console pedestal
  function buildBaseConsole(
    def: PropAnchorDef,
    screenTitle: string,
    screenSubtitle: string,
    facingYaw: number
  ): {
    consoleGroup: THREE.Group;
    statusLightMat: THREE.MeshStandardMaterial;
    screenMat: THREE.MeshBasicMaterial;
    beaconLight: THREE.PointLight;
    ringUniforms: InteractivePropEntry['ringUniforms'];
  } {
    const [cx, cz] = shipGridToWorld(def.col, def.row);
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(cx + def.offsetX, 0, cz + def.offsetZ);
    consoleGroup.rotation.y = facingYaw;
    group.add(consoleGroup);

    const accent = new THREE.Color(def.accentColor);

    // Base plinth
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.96), darkSteelMat);
    base.position.y = 0.12;
    base.castShadow = true;
    base.receiveShadow = true;
    consoleGroup.add(base);

    // Hazard curb rim
    const curb = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 1.04), hazardMat);
    curb.position.y = 0.04;
    consoleGroup.add(curb);

    // Pedestal trunk
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.02, 0.56), slateHullMat);
    trunk.position.y = 0.72;
    trunk.castShadow = true;
    consoleGroup.add(trunk);

    // Slanted head housing
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.42, 0.68), darkSteelMat);
    head.position.set(0, 1.32, 0.04);
    head.rotation.x = 0.36;
    head.castShadow = true;
    consoleGroup.add(head);

    // Screen canvas
    const screenTex = makeConsoleScreenTexture(screenTitle, screenSubtitle, def.accentColor);
    const screenMat = new THREE.MeshBasicMaterial({
      map: screenTex,
      color: 0xffffff,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.48), screenMat);
    screen.position.set(0, 1.56, 0.06);
    screen.rotation.x = -0.58;
    consoleGroup.add(screen);

    // Tactile glowing status strip wrapping pedestal front
    const statusLightMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.2,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.6), statusLightMat);
    strip.position.set(0, 1.04, 0.02);
    consoleGroup.add(strip);

    // Small beacon spire
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.46, 8), darkSteelMat);
    mast.position.set(-0.34, 1.64, -0.2);
    consoleGroup.add(mast);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), statusLightMat);
    bulb.position.set(-0.34, 1.9, -0.2);
    consoleGroup.add(bulb);

    const beaconLight = new THREE.PointLight(accent, 4.5, 9, 1.6);
    beaconLight.position.set(0, 2.0, 0.25);
    consoleGroup.add(beaconLight);

    // Diegetic floor cooldown ring
    const { mesh: ringMesh, uniforms: ringUniforms } = createCooldownRingMesh(1.38, accent);
    consoleGroup.add(ringMesh);

    // Batch static console housing parts (base+head+mast, strip+bulb) while keeping ringMesh/screen intact
    batchStaticMeshes(consoleGroup, { exclude: [ringMesh, screen] });

    return { consoleGroup, statusLightMat, screenMat, beaconLight, ringUniforms };
  }

  // ==========================================================================
  // 1. AIRLOCK VENT LEVER (`prop_airlock_vent`)
  // ==========================================================================
  const ventDef = INTERACTIVE_PROPS.find((p) => p.id === 'prop_airlock_vent')!;
  {
    const { consoleGroup, statusLightMat, screenMat, beaconLight, ringUniforms } =
      buildBaseConsole(ventDef, 'AIRLOCK VENT', 'VACUUM PURGE', Math.PI * 0.5);

    // Big yellow-red emergency lever mounted on console right flank
    const leverPivot = new THREE.Group();
    leverPivot.position.set(0.56, 1.12, 0);
    consoleGroup.add(leverPivot);
    const leverRod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8), darkSteelMat);
    leverRod.position.y = 0.28;
    leverPivot.add(leverRod);
    const leverHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 10), redSafetyMat);
    leverHandle.rotation.z = Math.PI * 0.5;
    leverHandle.position.y = 0.58;
    leverPivot.add(leverHandle);
    const guardArch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.42), safetyYellowMat);
    guardArch.position.set(0.56, 1.0, 0);
    consoleGroup.add(guardArch);

    // Recessed intake vent turbine at targetCol/targetRow
    const [tx, tz] = shipGridToWorld(ventDef.targetCol, ventDef.targetRow);
    const ventBay = new THREE.Group();
    ventBay.position.set(tx - 0.85, 0, tz);
    group.add(ventBay);

    // Heavy bulkhead turbine housing
    const frameRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.34, 10, 24), darkSteelMat);
    frameRing.rotation.y = Math.PI * 0.5;
    frameRing.position.set(0.2, 2.35, 0);
    ventBay.add(frameRing);

    const backingDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.0, 24),
      new THREE.MeshBasicMaterial({ color: 0x05070a, side: THREE.DoubleSide })
    );
    backingDisc.rotation.y = Math.PI * 0.5;
    backingDisc.position.set(0.05, 2.35, 0);
    ventBay.add(backingDisc);

    // Spinning turbine rotor
    const rotor = new THREE.Group();
    rotor.position.set(0.28, 2.35, 0);
    ventBay.add(rotor);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.42, 12), hazardMat);
    hub.rotation.z = Math.PI * 0.5;
    rotor.add(hub);
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.68, 0.42), slateHullMat);
      const a = (i / 6) * Math.PI * 2;
      blade.position.set(0, Math.cos(a) * 0.92, Math.sin(a) * 0.92);
      blade.rotation.x = a;
      blade.rotation.y = 0.45;
      rotor.add(blade);
    }
    batchStaticMeshes(rotor);

    // Active cool/pale white-blue dust-light airflow pulled straight into the turbine
    const dustSprite =
      tex?.particleSoft ??
      (() => {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext('2d')!;
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.3, 'rgba(255,255,255,0.72)');
        g.addColorStop(0.65, 'rgba(255,255,255,0.18)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
        const t = new THREE.CanvasTexture(c);
        t.needsUpdate = true;
        return t;
      })();

    const hubY = 2.35;
    const intakeX = 0.42;
    const maxFunnelX = 16.0;

    type DustLayer = {
      points: THREE.Points;
      mat: THREE.PointsMaterial;
      geo: THREE.BufferGeometry;
      count: number;
      pos: Float32Array;
      col: Float32Array;
      baseR: Float32Array;
      baseG: Float32Array;
      baseB: Float32Array;
      angle: Float32Array;
      radialRatio: Float32Array;
      speed: Float32Array;
      swirl: Float32Array;
      phase: Float32Array;
      peakOpacity: number;
    };

    const dustPalette = [
      [0.89, 0.96, 1.0], // pale icy white-blue
      [0.76, 0.91, 1.0], // soft cool sky
      [0.64, 0.85, 0.99], // light air-blue
      [0.95, 0.98, 1.0], // near-white glint
    ];

    const createDustLayer = (count: number, size: number, peakOpacity: number): DustLayer => {
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const baseR = new Float32Array(count);
      const baseG = new Float32Array(count);
      const baseB = new Float32Array(count);
      const angle = new Float32Array(count);
      const radialRatio = new Float32Array(count);
      const speed = new Float32Array(count);
      const swirl = new Float32Array(count);
      const phase = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const swatch = dustPalette[i % dustPalette.length];
        const tone = 0.72 + Math.random() * 0.28;
        baseR[i] = swatch[0] * tone;
        baseG[i] = swatch[1] * tone;
        baseB[i] = swatch[2] * tone;
        angle[i] = Math.random() * Math.PI * 2;
        radialRatio[i] = 0.14 + Math.pow(Math.random(), 0.75) * 0.86;
        speed[i] = 7.5 + Math.random() * 8.5;
        swirl[i] = (0.45 + Math.random() * 0.95) * (Math.random() < 0.5 ? 1 : -1);
        phase[i] = Math.random() * Math.PI * 2;
        pos[i * 3] = intakeX + Math.random() * (maxFunnelX - intakeX);
        pos[i * 3 + 1] = hubY;
        pos[i * 3 + 2] = 0;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

      const mat = new THREE.PointsMaterial({
        color: 0xffffff,
        map: dustSprite,
        size,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      points.visible = false;
      ventBay.add(points);

      return {
        points,
        mat,
        geo,
        count,
        pos,
        col,
        baseR,
        baseG,
        baseB,
        angle,
        radialRatio,
        speed,
        swirl,
        phase,
        peakOpacity,
      };
    };

    const dustLayers: DustLayer[] = [
      createDustLayer(260, 0.25, 0.88), // crisp small dust-light specks
      createDustLayer(85, 0.52, 0.24), // delicate pale white-blue air mist
    ];

    const seedDustPositions = (layer: DustLayer) => {
      for (let i = 0; i < layer.count; i++) {
        const x = intakeX + Math.random() * (maxFunnelX - intakeX);
        const t = (x - intakeX) / (maxFunnelX - intakeX);
        const funnelR = (1.62 + Math.pow(t, 0.88) * 5.25) * layer.radialRatio[i];
        const a = layer.angle[i];
        layer.pos[i * 3] = x;
        layer.pos[i * 3 + 1] = Math.max(0.16, hubY + Math.sin(a) * funnelR * 0.68);
        layer.pos[i * 3 + 2] = Math.cos(a) * funnelR;
      }
      (layer.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    };

    const updateDustLayer = (layer: DustLayer, dt: number, elapsed: number, intensity: number) => {
      const span = maxFunnelX - intakeX;
      for (let i = 0; i < layer.count; i++) {
        const idx = i * 3;
        let x = layer.pos[idx];
        const distNorm = Math.max(0, Math.min(1, (x - intakeX) / span));

        // Accelerate inward as particles near the turbine intake
        const pullSpeed =
          layer.speed[i] * (0.65 + (1 - distNorm) * 1.65) * (0.35 + 0.65 * intensity);
        x -= pullSpeed * dt;
        if (x < intakeX) {
          x = maxFunnelX - Math.random() * 3.8;
          layer.angle[i] = Math.random() * Math.PI * 2;
          layer.radialRatio[i] = 0.14 + Math.pow(Math.random(), 0.75) * 0.86;
        }

        const t = Math.max(0, Math.min(1, (x - intakeX) / span));
        const swirlRate = layer.swirl[i] * (0.7 + (1 - t) * 2.2);
        layer.angle[i] += swirlRate * dt;

        // Smooth funnel tapering cleanly into the turbine face
        const coneRadius = 1.62 + Math.pow(t, 0.88) * 5.25;
        const r = coneRadius * layer.radialRatio[i];
        const a = layer.angle[i];
        const flutter = Math.sin(elapsed * 5.5 + layer.phase[i]) * 0.12 * t;

        layer.pos[idx] = x;
        layer.pos[idx + 1] = Math.max(0.16, hubY + Math.sin(a) * r * 0.68 + flutter);
        layer.pos[idx + 2] = Math.cos(a) * r + Math.cos(elapsed * 4.2 + layer.phase[i]) * 0.1 * t;

        // Soft fade-in at outer rim and fade-out entering the blades
        const fadeIn = Math.min(1, (1 - t) * 4.2);
        const fadeOut = Math.min(1, t * 5.8);
        const twinkle = 0.82 + 0.18 * Math.sin(elapsed * 9.0 + layer.phase[i]);
        const alpha = fadeIn * fadeOut * twinkle;

        layer.col[idx] = layer.baseR[i] * alpha;
        layer.col[idx + 1] = layer.baseG[i] * alpha;
        layer.col[idx + 2] = layer.baseB[i] * alpha;
      }
      (layer.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (layer.geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    };

    dustLayers.forEach(seedDustPositions);
    let dustOpacityFactor = 0;

    let leverAngle = -0.5;
    entries.set(ventDef.id, {
      def: ventDef,
      consolePos: consoleGroup.position.clone(),
      targetPos: new THREE.Vector3(tx, 0, tz),
      consoleGroup,
      statusLightMat,
      screenMat,
      beaconLight,
      ringUniforms,
      cooldownRemaining: 0,
      activeRemaining: 0,
      onActivate: () => {
        leverAngle = 0.85;
        dustLayers.forEach((layer) => {
          seedDustPositions(layer);
          layer.points.visible = true;
        });
        dustOpacityFactor = Math.max(dustOpacityFactor, 0.25);
      },
      onReset: () => {
        leverAngle = -0.5;
        dustOpacityFactor = 0;
        dustLayers.forEach((layer) => {
          layer.points.visible = false;
          layer.mat.opacity = 0;
          seedDustPositions(layer);
        });
      },
      onUpdate: (dt, elapsed, _activeRatio, _cdRatio, isActive) => {
        const targetLever = isActive ? 0.82 : -0.45;
        leverAngle = THREE.MathUtils.lerp(leverAngle, targetLever, Math.min(1, dt * 8));
        leverPivot.rotation.x = leverAngle;

        rotor.rotation.x += dt * (isActive ? 18.0 : 1.4);

        const targetFactor = isActive ? 1 : 0;
        dustOpacityFactor = THREE.MathUtils.lerp(
          dustOpacityFactor,
          targetFactor,
          Math.min(1, dt * (isActive ? 9 : 4.5))
        );

        if (dustOpacityFactor > 0.01) {
          const pulse = isActive ? 0.92 + 0.08 * Math.sin(elapsed * 12) : 1;
          for (const layer of dustLayers) {
            layer.points.visible = true;
            layer.mat.opacity = layer.peakOpacity * dustOpacityFactor * pulse;
            updateDustLayer(layer, dt, elapsed, dustOpacityFactor);
          }
        } else {
          for (const layer of dustLayers) {
            layer.points.visible = false;
            layer.mat.opacity = 0;
          }
        }
      },
    });
  }

  // ==========================================================================
  // 2. CARGO DROP SWITCH (`prop_cargo_drop`)
  // ==========================================================================
  const cargoDef = INTERACTIVE_PROPS.find((p) => p.id === 'prop_cargo_drop')!;
  {
    const { consoleGroup, statusLightMat, screenMat, beaconLight, ringUniforms } =
      buildBaseConsole(cargoDef, 'CARGO DROP', 'RELEASE CRATE', 0);

    // Pull-switch handle on side
    const pullHandle = new THREE.Group();
    pullHandle.position.set(-0.56, 1.24, 0.02);
    consoleGroup.add(pullHandle);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.32), safetyYellowMat);
    pullHandle.add(bar);

    const [tx, tz] = shipGridToWorld(cargoDef.targetCol, cargoDef.targetRow);
    const cargoRoot = new THREE.Group();
    cargoRoot.position.set(tx, 0, tz);
    group.add(cargoRoot);

    // Painted floor drop-zone warning decal
    const dropDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 3.8),
      new THREE.MeshBasicMaterial({
        map: makeDropZoneTexture('#ffaa3b'),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    dropDecal.rotation.x = -Math.PI * 0.5;
    dropDecal.position.y = 0.035;
    cargoRoot.add(dropDecal);

    // Ceiling winch gantry bracket (spans cleanly into both 10.65m and 11.2m airlock ceilings)
    const ceilingY = 10.55;
    const winchBeam = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 0.9), darkSteelMat);
    winchBeam.position.y = ceilingY + 0.25;
    cargoRoot.add(winchBeam);
    const drumL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 12), hazardMat);
    drumL.rotation.z = Math.PI * 0.5;
    drumL.position.set(-1.15, ceilingY - 0.32, 0);
    cargoRoot.add(drumL);
    const drumR = drumL.clone();
    drumR.position.x = 1.15;
    cargoRoot.add(drumR);

    // Suspended heavy steel freight crate
    const crateH = 2.05;
    const restY = 6.95;
    const floorY = crateH * 0.5 + 0.02;
    const crateTex = makeContainerTexture('#4a5562', 'AEGIS FREIGHT', 'DROP HAZARD // 8T');
    const crateMat = new THREE.MeshStandardMaterial({
      map: crateTex,
      roughness: 0.56,
      metalness: 0.58,
    });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(3.4, crateH, 2.5), crateMat);
    crate.position.y = restY;
    crate.castShadow = true;
    crate.receiveShadow = true;
    cargoRoot.add(crate);

    // Heavy bumper corners on crate
    const bumperGeo = new THREE.BoxGeometry(3.52, 0.22, 2.62);
    const topBump = new THREE.Mesh(bumperGeo, hazardMat);
    topBump.position.y = crateH * 0.5 - 0.1;
    crate.add(topBump);
    const botBump = new THREE.Mesh(bumperGeo, hazardMat);
    botBump.position.y = -crateH * 0.5 + 0.1;
    crate.add(botBump);

    // Dual suspension cables (scaled dynamically between winch and crate top)
    const cableGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.4, metalness: 0.85 });
    const cableL = new THREE.Mesh(cableGeo, cableMat);
    const cableR = new THREE.Mesh(cableGeo, cableMat);
    cargoRoot.add(cableL, cableR);

    // Impact dust ring emitted when crate slams onto the deck
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xffd29a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const dustRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.8, 28), dustMat);
    dustRing.rotation.x = -Math.PI * 0.5;
    dustRing.position.y = 0.08;
    dustRing.visible = false;
    cargoRoot.add(dustRing);

    let crateY = restY;
    let crateVel = 0;
    let dropTime = 0;
    let hitFloor = false;
    let dustTimer = 0;

    cargoDropState.centerX = tx;
    cargoDropState.centerZ = tz;
    cargoDropState.bottomY = crateY - crateH * 0.5;
    cargoDropState.halfW = 3.52 * 0.5;
    cargoDropState.halfD = 2.62 * 0.5;
    cargoDropState.effectRadius = cargoDef.effectRadius;
    cargoDropState.active = false;
    cargoDropState.falling = false;
    cargoDropState.hitFloor = false;

    const syncCargoDropState = (isActive: boolean) => {
      cargoDropState.active = isActive;
      cargoDropState.falling = isActive && !hitFloor;
      cargoDropState.hitFloor = hitFloor;
      cargoDropState.bottomY = crateY - crateH * 0.5;
    };

    const updateCables = () => {
      const topAnchor = ceilingY - 0.35;
      const crateTop = crateY + crateH * 0.5;
      const len = Math.max(0.2, topAnchor - crateTop);
      const midY = (topAnchor + crateTop) * 0.5;
      cableL.scale.set(1, len, 1);
      cableL.position.set(-1.15, midY, 0);
      cableR.scale.set(1, len, 1);
      cableR.position.set(1.15, midY, 0);
    };
    updateCables();

    entries.set(cargoDef.id, {
      def: cargoDef,
      consolePos: consoleGroup.position.clone(),
      targetPos: new THREE.Vector3(tx, 0, tz),
      consoleGroup,
      statusLightMat,
      screenMat,
      beaconLight,
      ringUniforms,
      cooldownRemaining: 0,
      activeRemaining: 0,
      onActivate: () => {
        crateVel = -2.2;
        dropTime = 0;
        hitFloor = false;
        dustTimer = 0;
        syncCargoDropState(true);
      },
      onReset: () => {
        crateY = restY;
        crateVel = 0;
        dropTime = 0;
        hitFloor = false;
        dustTimer = 0;
        crate.position.y = restY;
        crate.rotation.set(0, 0, 0);
        dustRing.visible = false;
        dustMat.opacity = 0;
        updateCables();
        syncCargoDropState(false);
      },
      onUpdate: (dt, elapsed, _activeRatio, cooldownRatio, isActive) => {
        pullHandle.position.y = THREE.MathUtils.lerp(pullHandle.position.y, isActive ? 0.96 : 1.24, Math.min(1, dt * 10));

        if (isActive) {
          dropTime += dt;
          if (!hitFloor || Math.abs(crateVel) > 0.25) {
            crateVel -= 38.0 * dt;
            crateY += crateVel * dt;
            if (crateY <= floorY) {
              crateY = floorY;
              if (!hitFloor) {
                hitFloor = true;
                dustTimer = 0.001;
                crateVel = -crateVel * 0.26;
              } else {
                crateVel = -crateVel * 0.18;
              }
            }
          }
          crate.rotation.z = Math.sin(elapsed * 22) * (hitFloor ? 0.015 : 0.03) * Math.max(0, 1 - dropTime);
        } else if (cooldownRatio > 0 && crateY < restY - 0.02) {
          // Winch smoothly back up over cooldown
          const liftSpeed = (restY - floorY) / Math.max(2.5, cargoDef.cooldown * 0.45);
          crateY = Math.min(restY, crateY + liftSpeed * dt);
          crate.rotation.z = THREE.MathUtils.lerp(crate.rotation.z, 0, Math.min(1, dt * 5));
        } else {
          // Idle micro sway while suspended
          crateY = restY + Math.sin(elapsed * 1.1) * 0.04;
          crate.rotation.z = Math.sin(elapsed * 0.7) * 0.014;
        }

        if (dustTimer > 0) {
          dustTimer += dt;
          const p = Math.min(1, dustTimer / 0.85);
          dustRing.visible = p < 1;
          const s = 0.8 + p * 2.9;
          dustRing.scale.set(s, s, 1);
          dustMat.opacity = (1 - p) * 0.58;
          if (p >= 1) dustTimer = 0;
        }

        crate.position.y = crateY;
        updateCables();
        syncCargoDropState(isActive);
      },
    });
  }

  // ==========================================================================
  // 3. LIQUID-N2 BURST VALVE (`prop_cryo_valve`)
  // ==========================================================================
  const cryoDef = INTERACTIVE_PROPS.find((p) => p.id === 'prop_cryo_valve')!;
  {
    const { consoleGroup, statusLightMat, screenMat, beaconLight, ringUniforms } =
      buildBaseConsole(cryoDef, 'N2 VALVE', 'FLASH FREEZE', 0);

    // Frosty pipe manifold attached right behind the valve pedestal
    const manifold = new THREE.Group();
    manifold.position.set(0, 0, -0.58);
    consoleGroup.add(manifold);
    const pipeL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.6, 12), frostPipeMat);
    pipeL.position.set(-0.28, 1.8, 0);
    manifold.add(pipeL);
    const pipeR = pipeL.clone();
    pipeR.position.x = 0.28;
    manifold.add(pipeR);
    const crossPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.0, 12), frostPipeMat);
    crossPipe.rotation.z = Math.PI * 0.5;
    crossPipe.position.set(0, 1.55, 0);
    manifold.add(crossPipe);

    // Pressure gauge housing
    const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 16), brassMat);
    gaugeBody.rotation.x = Math.PI * 0.5;
    gaugeBody.position.set(0.28, 2.2, 0.2);
    manifold.add(gaugeBody);
    const gaugeFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 16),
      new THREE.MeshBasicMaterial({ color: 0xe6faff })
    );
    gaugeFace.position.set(0.28, 2.2, 0.255);
    manifold.add(gaugeFace);
    const gaugeNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.02), redSafetyMat);
    gaugeNeedle.position.set(0.28, 2.2, 0.265);
    manifold.add(gaugeNeedle);

    // Big spoked wheel valve
    const wheel = new THREE.Group();
    wheel.position.set(-0.28, 1.55, 0.34);
    manifold.add(wheel);
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 10, 20), redSafetyMat);
    wheel.add(wheelRim);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.055, 0.045), redSafetyMat);
      spoke.rotation.z = (i * Math.PI) / 4;
      wheel.add(spoke);
    }
    batchStaticMeshes(wheel);
    batchStaticMeshes(manifold, { exclude: [gaugeNeedle, wheel] });

    // Ruptured floor N2 vent nozzle + pressurized cold vapor/steam cloud scene at target
    const [tx, tz] = shipGridToWorld(cryoDef.targetCol, cryoDef.targetRow);
    const mistRoot = new THREE.Group();
    mistRoot.position.set(tx, 0, tz);
    group.add(mistRoot);

    const floorNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.88, 0.16, 16), frostPipeMat);
    floorNozzle.position.y = 0.08;
    mistRoot.add(floorNozzle);

    const nozzleRim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.055, 8, 20), darkSteelMat);
    nozzleRim.rotation.x = Math.PI * 0.5;
    nozzleRim.position.y = 0.16;
    mistRoot.add(nozzleRim);

    const nozzleCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 16),
      new THREE.MeshBasicMaterial({ color: 0x0a1c26 })
    );
    nozzleCore.rotation.x = -Math.PI * 0.5;
    nozzleCore.position.y = 0.165;
    mistRoot.add(nozzleCore);

    // 4 angled side vent ports around the nozzle collar where cold N2 jets out
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.26, 8), darkSteelMat);
      port.position.set(Math.cos(a) * 0.78, 0.11, Math.sin(a) * 0.78);
      port.rotation.order = 'YXZ';
      port.rotation.z = -(Math.PI * 0.5 - 0.18);
      port.rotation.y = -a;
      mistRoot.add(port);
    }

    // Soft cool pale light reflecting off the cold boiling N2 vapor cloud
    const mistLight = new THREE.PointLight(0xbbeeff, 0, 20, 1.5);
    mistLight.position.set(0, 1.85, 0);
    mistLight.visible = false;
    mistRoot.add(mistLight);

    // Shared drawing-buffer scale helper so gl_PointSize matches FOV & HiDPI accurately
    const tmpDrawSize = new THREE.Vector2();
    const vaporTex = makeColdVaporTexture();
    const frostSprite = tex?.particleSoft ?? vaporTex;

    const makeVaporShaderMat = (
      map: THREE.Texture,
      blending: THREE.Blending,
      maxPointPx: number
    ) => {
      const uniforms = {
        uMap: { value: map },
        uScale: { value: 500 },
        uGlobalAlpha: { value: 0 },
      };
      const mat = new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending,
        vertexShader: `
          attribute float aSize;
          attribute float aAlpha;
          attribute float aRot;
          attribute vec3 aColor;
          uniform float uScale;
          uniform float uGlobalAlpha;
          varying float vAlpha;
          varying float vRot;
          varying vec3 vColor;

          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            float dist = max(0.25, -mvPosition.z);
            float nearFade = smoothstep(0.55, 2.5, dist);
            vAlpha = aAlpha * uGlobalAlpha * nearFade;
            vRot = aRot;
            vColor = aColor;
            gl_PointSize = clamp(aSize * uScale / dist, 1.0, ${maxPointPx.toFixed(1)});
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          varying float vAlpha;
          varying float vRot;
          varying vec3 vColor;

          void main() {
            if (vAlpha < 0.004) discard;
            vec2 uv = gl_PointCoord - 0.5;
            float c = cos(vRot);
            float s = sin(vRot);
            uv = mat2(c, -s, s, c) * uv + 0.5;
            vec4 tex = texture2D(uMap, uv);
            float alpha = tex.a * vAlpha;
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(vColor * (0.9 + 0.1 * tex.r), alpha);
          }
        `,
      });
      return { mat, uniforms };
    };

    // Manifold leak origin expressed in mistRoot local space so one draw call handles both leaks
    const pipeLeakX = consoleGroup.position.x - tx;
    const pipeLeakY = 1.55;
    const pipeLeakZ = consoleGroup.position.z - 0.58 - tz;

    // Role layout:
    //   0..159  = dense low-lying rolling N2 floor fog
    //   160..249 = buoyant mid-air floating steam / vapor billows
    //   250..299 = pressurized floor nozzle cold jets
    //   300..319 = pressurized leak jet from the valve manifold behind the console
    const FLOOR_FOG_COUNT = 160;
    const AIR_STEAM_COUNT = 90;
    const NOZZLE_JET_COUNT = 50;
    const PIPE_LEAK_COUNT = 20;
    const VAPOR_COUNT = FLOOR_FOG_COUNT + AIR_STEAM_COUNT + NOZZLE_JET_COUNT + PIPE_LEAK_COUNT;

    const vPos = new Float32Array(VAPOR_COUNT * 3);
    const vVel = new Float32Array(VAPOR_COUNT * 3);
    const vSize = new Float32Array(VAPOR_COUNT);
    const vAlpha = new Float32Array(VAPOR_COUNT);
    const vRot = new Float32Array(VAPOR_COUNT);
    const vColor = new Float32Array(VAPOR_COUNT * 3);

    const vAge = new Float32Array(VAPOR_COUNT);
    const vMaxAge = new Float32Array(VAPOR_COUNT);
    const vStartSize = new Float32Array(VAPOR_COUNT);
    const vEndSize = new Float32Array(VAPOR_COUNT);
    const vPeakAlpha = new Float32Array(VAPOR_COUNT);
    const vRotSpeed = new Float32Array(VAPOR_COUNT);
    const vSeed = new Float32Array(VAPOR_COUNT);
    const vRole = new Uint8Array(VAPOR_COUNT);

    for (let i = 0; i < VAPOR_COUNT; i++) {
      if (i < FLOOR_FOG_COUNT) vRole[i] = 0;
      else if (i < FLOOR_FOG_COUNT + AIR_STEAM_COUNT) vRole[i] = 1;
      else if (i < FLOOR_FOG_COUNT + AIR_STEAM_COUNT + NOZZLE_JET_COUNT) vRole[i] = 2;
      else vRole[i] = 3;
      vSeed[i] = Math.random() * Math.PI * 2;
    }

    const spawnVapor = (i: number, initialAge = 0) => {
      const role = vRole[i];
      const idx = i * 3;
      const seed = Math.random() * Math.PI * 2;
      vSeed[i] = seed;
      vAge[i] = initialAge;
      vRot[i] = Math.random() * Math.PI * 2;
      vRotSpeed[i] = (0.14 + Math.random() * 0.34) * (Math.random() < 0.5 ? 1 : -1);

      if (role === 0) {
        // Heavy low-lying N2 floor fog rolling outward across the Med-Bay deck
        const a = Math.random() * Math.PI * 2;
        const startR = 0.35 + Math.random() * 2.1;
        vPos[idx] = Math.cos(a) * startR;
        vPos[idx + 1] = 0.28 + Math.random() * 0.72;
        vPos[idx + 2] = Math.sin(a) * startR;
        const speed = 1.65 + Math.random() * 3.1;
        vVel[idx] = Math.cos(a) * speed;
        vVel[idx + 1] = 0.14 + Math.random() * 0.28;
        vVel[idx + 2] = Math.sin(a) * speed;
        vMaxAge[i] = 3.2 + Math.random() * 2.8;
        vStartSize[i] = 1.6 + Math.random() * 1.1;
        vEndSize[i] = 4.6 + Math.random() * 2.2;
        vPeakAlpha[i] = 0.26 + Math.random() * 0.12;
        const tint = Math.random();
        vColor[idx] = 0.65 + tint * 0.13;
        vColor[idx + 1] = 0.77 + tint * 0.1;
        vColor[idx + 2] = 0.85 + tint * 0.08;
      } else if (role === 1) {
        // Airy floating steam/fog billows rising and curling above the fog bank
        const a = Math.random() * Math.PI * 2;
        const startR = 0.4 + Math.random() * 5.2;
        vPos[idx] = Math.cos(a) * startR;
        vPos[idx + 1] = 0.55 + Math.random() * 1.1;
        vPos[idx + 2] = Math.sin(a) * startR;
        const drift = 0.7 + Math.random() * 1.65;
        vVel[idx] = Math.cos(a) * drift;
        vVel[idx + 1] = 0.42 + Math.random() * 0.68;
        vVel[idx + 2] = Math.sin(a) * drift;
        vMaxAge[i] = 3.6 + Math.random() * 2.8;
        vStartSize[i] = 1.9 + Math.random() * 1.2;
        vEndSize[i] = 4.8 + Math.random() * 2.4;
        vPeakAlpha[i] = 0.13 + Math.random() * 0.09;
        const tint = Math.random();
        vColor[idx] = 0.63 + tint * 0.14;
        vColor[idx + 1] = 0.76 + tint * 0.11;
        vColor[idx + 2] = 0.86 + tint * 0.08;
      } else if (role === 2) {
        // Pressurized cold mist jetting from the nozzle center and 4 angled ports
        const useSide = i % 5 !== 0;
        if (useSide) {
          const portIdx = i % 4;
          const baseA = (portIdx / 4) * Math.PI * 2 + Math.PI * 0.25;
          const a = baseA + (Math.random() - 0.5) * 0.36;
          vPos[idx] = Math.cos(baseA) * 0.82;
          vPos[idx + 1] = 0.22 + Math.random() * 0.12;
          vPos[idx + 2] = Math.sin(baseA) * 0.82;
          const speed = 3.8 + Math.random() * 3.4;
          vVel[idx] = Math.cos(a) * speed;
          vVel[idx + 1] = 0.35 + Math.random() * 0.65;
          vVel[idx + 2] = Math.sin(a) * speed;
        } else {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * 0.32;
          vPos[idx] = Math.cos(a) * r;
          vPos[idx + 1] = 0.24;
          vPos[idx + 2] = Math.sin(a) * r;
          const speed = 0.6 + Math.random() * 1.1;
          vVel[idx] = Math.cos(a) * speed;
          vVel[idx + 1] = 2.4 + Math.random() * 1.9;
          vVel[idx + 2] = Math.sin(a) * speed;
        }
        vMaxAge[i] = 1.05 + Math.random() * 0.85;
        vStartSize[i] = 0.68 + Math.random() * 0.45;
        vEndSize[i] = 2.5 + Math.random() * 1.25;
        vPeakAlpha[i] = 0.36 + Math.random() * 0.14;
        vColor[idx] = 0.78;
        vColor[idx + 1] = 0.88;
        vColor[idx + 2] = 0.94;
      } else {
        // Cold N2 hiss venting from the ruptured pipe manifold right behind the valve
        vPos[idx] = pipeLeakX + (Math.random() - 0.5) * 0.18;
        vPos[idx + 1] = pipeLeakY + (Math.random() - 0.5) * 0.18;
        vPos[idx + 2] = pipeLeakZ + (Math.random() - 0.5) * 0.18;
        vVel[idx] = 1.9 + Math.random() * 2.2;
        vVel[idx + 1] = -0.35 + (Math.random() - 0.5) * 0.95;
        vVel[idx + 2] = -0.9 + (Math.random() - 0.5) * 1.1;
        vMaxAge[i] = 1.15 + Math.random() * 0.85;
        vStartSize[i] = 0.48 + Math.random() * 0.32;
        vEndSize[i] = 1.95 + Math.random() * 0.95;
        vPeakAlpha[i] = 0.34 + Math.random() * 0.14;
        vColor[idx] = 0.8;
        vColor[idx + 1] = 0.9;
        vColor[idx + 2] = 0.95;
      }
      vSize[i] = vStartSize[i];
      vAlpha[i] = 0;
    };

    const vaporGeo = new THREE.BufferGeometry();
    const vPosAttr = new THREE.BufferAttribute(vPos, 3);
    const vSizeAttr = new THREE.BufferAttribute(vSize, 1);
    const vAlphaAttr = new THREE.BufferAttribute(vAlpha, 1);
    const vRotAttr = new THREE.BufferAttribute(vRot, 1);
    const vColorAttr = new THREE.BufferAttribute(vColor, 3);
    vaporGeo.setAttribute('position', vPosAttr);
    vaporGeo.setAttribute('aSize', vSizeAttr);
    vaporGeo.setAttribute('aAlpha', vAlphaAttr);
    vaporGeo.setAttribute('aRot', vRotAttr);
    vaporGeo.setAttribute('aColor', vColorAttr);

    const { mat: vaporMat, uniforms: vaporUniforms } = makeVaporShaderMat(
      vaporTex,
      THREE.NormalBlending,
      340
    );
    const vaporPoints = new THREE.Points(vaporGeo, vaporMat);
    vaporPoints.frustumCulled = false;
    vaporPoints.visible = false;
    vaporPoints.renderOrder = 2;
    vaporPoints.onBeforeRender = (renderer, _scene, camera) => {
      renderer.getDrawingBufferSize(tmpDrawSize);
      vaporUniforms.uScale.value = tmpDrawSize.y * 0.5 * camera.projectionMatrix.elements[5];
    };
    mistRoot.add(vaporPoints);

    // Subtle crystalline frost glints suspended inside the cold cloud
    const FROST_COUNT = 64;
    const fPos = new Float32Array(FROST_COUNT * 3);
    const fVel = new Float32Array(FROST_COUNT * 3);
    const fSize = new Float32Array(FROST_COUNT);
    const fAlpha = new Float32Array(FROST_COUNT);
    const fRot = new Float32Array(FROST_COUNT);
    const fColor = new Float32Array(FROST_COUNT * 3);
    const fAge = new Float32Array(FROST_COUNT);
    const fMaxAge = new Float32Array(FROST_COUNT);
    const fSeed = new Float32Array(FROST_COUNT);

    const spawnFrost = (i: number, initialAge = 0) => {
      const idx = i * 3;
      const a = Math.random() * Math.PI * 2;
      const r = 0.5 + Math.random() * 8.2;
      fPos[idx] = Math.cos(a) * r;
      fPos[idx + 1] = 0.35 + Math.random() * 3.1;
      fPos[idx + 2] = Math.sin(a) * r;
      fVel[idx] = Math.cos(a) * (0.4 + Math.random() * 0.9);
      fVel[idx + 1] = -0.08 + Math.random() * 0.24;
      fVel[idx + 2] = Math.sin(a) * (0.4 + Math.random() * 0.9);
      fAge[i] = initialAge;
      fMaxAge[i] = 2.6 + Math.random() * 2.4;
      fSize[i] = 0.09 + Math.random() * 0.12;
      fAlpha[i] = 0;
      fRot[i] = 0;
      fSeed[i] = Math.random() * Math.PI * 2;
      fColor[idx] = 0.78;
      fColor[idx + 1] = 0.92;
      fColor[idx + 2] = 1.0;
    };

    const frostGeo = new THREE.BufferGeometry();
    const fPosAttr = new THREE.BufferAttribute(fPos, 3);
    const fSizeAttr = new THREE.BufferAttribute(fSize, 1);
    const fAlphaAttr = new THREE.BufferAttribute(fAlpha, 1);
    frostGeo.setAttribute('position', fPosAttr);
    frostGeo.setAttribute('aSize', fSizeAttr);
    frostGeo.setAttribute('aAlpha', fAlphaAttr);
    frostGeo.setAttribute('aRot', new THREE.BufferAttribute(fRot, 1));
    frostGeo.setAttribute('aColor', new THREE.BufferAttribute(fColor, 3));

    const { mat: frostMat, uniforms: frostUniforms } = makeVaporShaderMat(
      frostSprite,
      THREE.AdditiveBlending,
      24
    );
    const frostPoints = new THREE.Points(frostGeo, frostMat);
    frostPoints.frustumCulled = false;
    frostPoints.visible = false;
    frostPoints.renderOrder = 3;
    frostPoints.onBeforeRender = (renderer, _scene, camera) => {
      renderer.getDrawingBufferSize(tmpDrawSize);
      frostUniforms.uScale.value = tmpDrawSize.y * 0.5 * camera.projectionMatrix.elements[5];
    };
    mistRoot.add(frostPoints);

    // Dissipation lasts ~3.2s after the valve finishes so the cold fog drifts out gently
    const FADE_OUT_DURATION = 3.2;
    let leakActiveTime = 0;
    let fadeTimer = 0;
    let dissipating = false;
    let fogMasterAlpha = 0;

    const resetVaporState = () => {
      leakActiveTime = 0;
      fadeTimer = 0;
      dissipating = false;
      fogMasterAlpha = 0;
      vaporPoints.visible = false;
      frostPoints.visible = false;
      vaporUniforms.uGlobalAlpha.value = 0;
      frostUniforms.uGlobalAlpha.value = 0;
      mistLight.visible = false;
      mistLight.intensity = 0;
      for (let i = 0; i < VAPOR_COUNT; i++) {
        spawnVapor(i, 999);
        vAlpha[i] = 0;
      }
      for (let i = 0; i < FROST_COUNT; i++) {
        spawnFrost(i, 999);
        fAlpha[i] = 0;
      }
      vAlphaAttr.needsUpdate = true;
      fAlphaAttr.needsUpdate = true;
    };
    resetVaporState();

    entries.set(cryoDef.id, {
      def: cryoDef,
      consolePos: consoleGroup.position.clone(),
      targetPos: new THREE.Vector3(tx, 0, tz),
      consoleGroup,
      statusLightMat,
      screenMat,
      beaconLight,
      ringUniforms,
      cooldownRemaining: 0,
      activeRemaining: 0,
      onActivate: () => {
        leakActiveTime = 0;
        fadeTimer = 0;
        dissipating = false;
        fogMasterAlpha = Math.max(fogMasterAlpha, 0.35);
        // Stagger particle ages slightly so the leak blossoms outward cleanly from the nozzle
        for (let i = 0; i < VAPOR_COUNT; i++) {
          const role = vRole[i];
          if (role === 2 || role === 3) {
            spawnVapor(i, Math.random() * 0.35);
          } else {
            spawnVapor(i, Math.random() * 0.25);
            // Keep initial floor/air cloud tight around the nozzle on frame 1 so it visibly pours out
            const idx = i * 3;
            vPos[idx] *= 0.32;
            vPos[idx + 2] *= 0.32;
          }
        }
        for (let i = 0; i < FROST_COUNT; i++) {
          spawnFrost(i, Math.random() * 0.6);
        }
        vaporPoints.visible = true;
        frostPoints.visible = true;
        mistLight.visible = true;
      },
      onReset: resetVaporState,
      onUpdate: (dt, elapsed, activeRatio, _cdRatio, isActive) => {
        const wheelSpeed = isActive ? 12.0 : dissipating ? THREE.MathUtils.lerp(4.0, 0.25, Math.min(1, fadeTimer / 1.2)) : 0.25;
        wheel.rotation.z += dt * wheelSpeed;
        gaugeNeedle.rotation.z = isActive
          ? -1.1 + Math.sin(elapsed * 22) * 0.28
          : dissipating
            ? THREE.MathUtils.lerp(-0.9, 0.9, Math.min(1, fadeTimer / FADE_OUT_DURATION))
            : 0.9 + Math.sin(elapsed * 2.5) * 0.08;

        if (isActive) {
          leakActiveTime += dt;
          dissipating = false;
          fadeTimer = 0;
          fogMasterAlpha = Math.min(1, fogMasterAlpha + dt * 3.0);
        } else if (fogMasterAlpha > 0.001 || dissipating) {
          dissipating = true;
          fadeTimer += dt;
          const t = Math.min(1, fadeTimer / FADE_OUT_DURATION);
          // Smooth lingering fade over ~3.2s instead of an abrupt cut-off
          fogMasterAlpha = Math.pow(1 - t, 1.45);
          if (t >= 1) {
            resetVaporState();
            return;
          }
        } else {
          return;
        }

        // Nozzle pressure tapers naturally in the final second of the rupture and stops smoothly during fade-out
        const jetRampIn = Math.min(1, leakActiveTime / 0.16);
        const jetPower = isActive
          ? jetRampIn * Math.min(1, activeRatio / 0.22)
          : Math.max(0, 1 - fadeTimer / 0.65);
        const allowAmbientRespawn = isActive && activeRatio > 0.06;

        vaporPoints.visible = true;
        frostPoints.visible = true;
        vaporUniforms.uGlobalAlpha.value = fogMasterAlpha;
        frostUniforms.uGlobalAlpha.value = fogMasterAlpha;

        mistLight.visible = true;
        const lightShimmer = isActive ? 0.9 + 0.1 * Math.sin(elapsed * 11) : 1.0;
        mistLight.intensity = 7.2 * fogMasterAlpha * lightShimmer;

        // Ambient gentle air drift in the Med-Bay so the whole fog bank slowly floats
        const breezeX = Math.sin(elapsed * 0.35) * 0.24;
        const breezeZ = Math.cos(elapsed * 0.28) * 0.18;

        for (let i = 0; i < VAPOR_COUNT; i++) {
          const role = vRole[i];
          const idx = i * 3;
          vAge[i] += dt;

          if (vAge[i] >= vMaxAge[i]) {
            const shouldRespawn =
              role === 2 || role === 3 ? jetPower > 0.08 : allowAmbientRespawn;
            if (shouldRespawn) {
              spawnVapor(i, 0);
            } else {
              vAlpha[i] = 0;
              continue;
            }
          }

          const life = Math.min(1, vAge[i] / vMaxAge[i]);
          const seed = vSeed[i];

          // Gentle turbulent curl so the vapor looks alive and rolling rather than radial rings
          const curlX = Math.sin(elapsed * 1.1 + seed + vPos[idx + 2] * 0.25) * (role === 1 ? 0.55 : 0.38);
          const curlZ = Math.cos(elapsed * 0.95 + seed + vPos[idx] * 0.25) * (role === 1 ? 0.55 : 0.38);

          const drag = role === 2 || role === 3 ? Math.exp(-dt * 1.45) : Math.exp(-dt * 0.42);
          vVel[idx] *= drag;
          vVel[idx + 2] *= drag;

          if (role === 0) {
            // Cold heavy fog stays low over the deck and expands outward lazily
            vVel[idx + 1] *= Math.exp(-dt * 0.9);
            vPos[idx] += (vVel[idx] + curlX + breezeX) * dt;
            vPos[idx + 1] += (vVel[idx + 1] + Math.sin(elapsed * 1.3 + seed) * 0.08) * dt;
            vPos[idx + 2] += (vVel[idx + 2] + curlZ + breezeZ) * dt;
            vPos[idx + 1] = Math.max(0.24, Math.min(2.15, vPos[idx + 1]));
          } else if (role === 1) {
            // Warmed vapor tendrils gently billow upward into floating mid-air fog
            vPos[idx] += (vVel[idx] + curlX + breezeX * 1.4) * dt;
            vPos[idx + 1] += (vVel[idx + 1] + Math.sin(elapsed * 0.8 + seed) * 0.14) * dt;
            vPos[idx + 2] += (vVel[idx + 2] + curlZ + breezeZ * 1.4) * dt;
            vPos[idx + 1] = Math.min(5.2, vPos[idx + 1]);
          } else if (role === 2) {
            // Pressurized floor nozzle jet slows down and rolls slightly upward into the cloud
            vPos[idx] += (vVel[idx] + curlX * 0.6) * dt;
            vPos[idx + 1] += (vVel[idx + 1] + 0.15) * dt;
            vPos[idx + 2] += (vVel[idx + 2] + curlZ * 0.6) * dt;
            vPos[idx + 1] = Math.max(0.18, vPos[idx + 1]);
          } else {
            // Ruptured manifold hiss sinks slightly (dense cold gas!) as it spreads
            vVel[idx + 1] -= 0.45 * dt;
            vPos[idx] += (vVel[idx] + curlX * 0.45) * dt;
            vPos[idx + 1] += vVel[idx + 1] * dt;
            vPos[idx + 2] += (vVel[idx + 2] + curlZ * 0.45) * dt;
            vPos[idx + 1] = Math.max(0.22, vPos[idx + 1]);
          }

          // Softly pool fog inside the Med-Bay walls instead of leaking far out-of-bounds
          if (role !== 3) {
            if (vPos[idx] < -10.5) { vPos[idx] = -10.5; vVel[idx] *= -0.15; }
            else if (vPos[idx] > 12.2) { vPos[idx] = 12.2; vVel[idx] *= -0.15; }
            if (vPos[idx + 2] < -7.6) { vPos[idx + 2] = -7.6; vVel[idx + 2] *= -0.15; }
            else if (vPos[idx + 2] > 8.6) { vPos[idx + 2] = 8.6; vVel[idx + 2] *= -0.15; }
          }

          // Puff slowly expands as cold vapor warms & mixes with room air
          const grow = Math.pow(life, 0.72);
          vSize[i] = vStartSize[i] + (vEndSize[i] - vStartSize[i]) * grow;
          vRot[i] += vRotSpeed[i] * dt;

          // Smooth fade-in and long wispy fade-out per puff
          const fadeIn = Math.min(1, life / 0.16);
          const fadeOut = Math.pow(Math.max(0, 1 - life), 1.35);
          const jetMult = role === 2 || role === 3 ? 0.35 + 0.65 * jetPower : 1.0;
          vAlpha[i] = vPeakAlpha[i] * fadeIn * fadeOut * jetMult;
        }

        for (let i = 0; i < FROST_COUNT; i++) {
          const idx = i * 3;
          fAge[i] += dt;
          if (fAge[i] >= fMaxAge[i]) {
            if (allowAmbientRespawn) {
              spawnFrost(i, 0);
            } else {
              fAlpha[i] = 0;
              continue;
            }
          }
          const life = Math.min(1, fAge[i] / fMaxAge[i]);
          const seed = fSeed[i];
          fPos[idx] += (fVel[idx] + Math.sin(elapsed * 1.6 + seed) * 0.25 + breezeX) * dt;
          fPos[idx + 1] += (fVel[idx + 1] + Math.cos(elapsed * 1.2 + seed) * 0.1) * dt;
          fPos[idx + 2] += (fVel[idx + 2] + Math.cos(elapsed * 1.4 + seed) * 0.25 + breezeZ) * dt;
          if (fPos[idx + 1] < 0.15) fPos[idx + 1] = 0.15;
          const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 8.5 + seed * 3);
          const env = Math.sin(life * Math.PI);
          fAlpha[i] = 0.55 * env * twinkle;
        }

        vPosAttr.needsUpdate = true;
        vSizeAttr.needsUpdate = true;
        vAlphaAttr.needsUpdate = true;
        vRotAttr.needsUpdate = true;
        fPosAttr.needsUpdate = true;
        fAlphaAttr.needsUpdate = true;
      },
    });
  }

  // ==========================================================================
  // 4. HOLO-DECOY PAGER (`prop_holo_decoy`)
  // ==========================================================================
  const holoDef = INTERACTIVE_PROPS.find((p) => p.id === 'prop_holo_decoy')!;
  {
    const { consoleGroup, statusLightMat, screenMat, beaconLight, ringUniforms } =
      buildBaseConsole(holoDef, 'COFFEE PAGER', 'SECTOR B DECOY', 0);

    // Cute retro paging loudspeaker dish & dome button
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 14, 1, true), ceramicWhiteMat);
    dish.rotation.x = Math.PI * 0.35;
    dish.position.set(0.32, 1.72, -0.1);
    consoleGroup.add(dish);
    const domeBtn = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      statusLightMat
    );
    domeBtn.position.set(0, 1.48, 0.34);
    consoleGroup.add(domeBtn);

    // Hologram projector emitter & spinning coffee mug lure at target
    const [tx, tz] = shipGridToWorld(holoDef.targetCol, holoDef.targetRow);
    const holoRoot = new THREE.Group();
    holoRoot.position.set(tx, 0, tz);
    group.add(holoRoot);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.22, 0.16, 24), darkSteelMat);
    pad.position.y = 0.08;
    holoRoot.add(pad);
    const padLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.76, 24),
      new THREE.MeshBasicMaterial({ color: 0x38eaff, transparent: true, opacity: 0.65 })
    );
    padLens.rotation.x = -Math.PI * 0.5;
    padLens.position.y = 0.17;
    holoRoot.add(padLens);

    // Floating hologram assembly
    const holoGroup = new THREE.Group();
    holoGroup.position.y = 2.05;
    holoGroup.visible = false;
    holoRoot.add(holoGroup);

    const holoMat = new THREE.MeshBasicMaterial({
      color: 0x56f0ff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const holoWireMat = new THREE.MeshBasicMaterial({
      color: 0xb8fbff,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
    });

    // Coffee mug body + C-handle + dark coffee rim
    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.48, 1.02, 20), holoMat);
    holoGroup.add(mugBody);
    const mugWire = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.5, 1.04, 12), holoWireMat);
    holoGroup.add(mugWire);
    const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.075, 10, 18, Math.PI * 1.15), holoMat);
    mugHandle.position.set(0.5, 0.02, 0);
    mugHandle.rotation.z = -Math.PI * 0.58;
    holoGroup.add(mugHandle);

    // Rising wavy holographic steam wisps
    const steamWisps: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const wisp = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 6, 12, Math.PI), holoMat);
      wisp.position.set((i - 1) * 0.24, 0.88 + i * 0.28, 0);
      wisp.rotation.z = i % 2 === 0 ? Math.PI * 0.4 : -Math.PI * 0.4;
      holoGroup.add(wisp);
      steamWisps.push(wisp);
    }

    // Rotating "FREE COFFEE" holographic ribbon
    const bannerTex = makeCoffeeHoloBannerTexture();
    const bannerMat = new THREE.MeshBasicMaterial({
      map: bannerTex,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const banner = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.56, 32, 1, true), bannerMat);
    banner.position.y = 0.05;
    holoGroup.add(banner);

    // Beacon pulse rings on floor
    const beaconRings: THREE.Mesh[] = [];
    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: 0x56e8ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 32), beaconRingMat);
      r.rotation.x = -Math.PI * 0.5;
      r.position.y = 0.14;
      r.visible = false;
      holoRoot.add(r);
      beaconRings.push(r);
    }

    entries.set(holoDef.id, {
      def: holoDef,
      consolePos: consoleGroup.position.clone(),
      targetPos: new THREE.Vector3(tx, 0, tz),
      consoleGroup,
      statusLightMat,
      screenMat,
      beaconLight,
      ringUniforms,
      cooldownRemaining: 0,
      activeRemaining: 0,
      onActivate: () => {},
      onReset: () => {
        holoGroup.visible = false;
        beaconRings.forEach((m) => (m.visible = false));
      },
      onUpdate: (_dt, elapsed, _activeRatio, _cdRatio, isActive) => {
        if (isActive) {
          holoGroup.visible = true;
          holoGroup.position.y = 2.15 + Math.sin(elapsed * 3.4) * 0.22;
          mugBody.rotation.y = elapsed * 2.1;
          mugWire.rotation.y = -elapsed * 1.4;
          mugHandle.rotation.y = elapsed * 2.1;
          banner.rotation.y = -elapsed * 0.85;
          bannerTex.offset.x = elapsed * 0.18;
          steamWisps.forEach((w, i) => {
            w.position.y = 0.82 + ((elapsed * 0.9 + i * 0.42) % 1.1);
            w.rotation.y = elapsed * 1.6 + i;
          });
          beaconRings.forEach((ring, i) => {
            ring.visible = true;
            const cycle = (elapsed * 1.2 + i * 0.33) % 1;
            const s = 1.0 + cycle * 6.5;
            ring.scale.set(s, s, 1);
          });
          beaconRingMat.opacity = 0.38 + 0.2 * Math.sin(elapsed * 8);
        } else {
          holoGroup.visible = false;
          beaconRings.forEach((m) => (m.visible = false));
        }
      },
    });
  }

  // ==========================================================================
  // 5. BLAST SHUTTER CONSOLE (`prop_blast_shutter`)
  // ==========================================================================
  const shutterDef = INTERACTIVE_PROPS.find((p) => p.id === 'prop_blast_shutter')!;
  {
    const { consoleGroup, statusLightMat, screenMat, beaconLight, ringUniforms } =
      buildBaseConsole(shutterDef, 'BLAST SHUTTER', 'SEAL SOUTH LANE', -Math.PI * 0.5);

    // Armored red slam button & rotating top emergency lamp
    const slamBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.12, 16), redSafetyMat);
    slamBtn.position.set(0, 1.5, 0.34);
    consoleGroup.add(slamBtn);

    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 12), darkSteelMat);
    lampBase.position.set(0.32, 1.58, -0.18);
    consoleGroup.add(lampBase);
    const rotLamp = new THREE.Group();
    rotLamp.position.set(0.32, 1.72, -0.18);
    consoleGroup.add(rotLamp);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xff4f5e });
    const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), lampMat);
    rotLamp.add(lampGlow);

    // Floor conduit accent linking console west directly toward the East Crossing South Lane shutter
    const [tx, tz] = shipGridToWorld(shutterDef.targetCol, shutterDef.targetRow);
    const startX = consoleGroup.position.x;
    const startZ = consoleGroup.position.z;
    const dx = tx - startX;
    const dz = tz - startZ;
    const segLen = Math.hypot(dx, dz);
    const conduitMat = new THREE.MeshStandardMaterial({
      color: 0xff4f5e,
      emissive: 0xff3b4d,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.4,
    });
    const conduit = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.08, 0.34), conduitMat);
    conduit.position.set((startX + tx) * 0.5, 0.04, (startZ + tz) * 0.5);
    conduit.rotation.y = -Math.atan2(dz, dx);
    group.add(conduit);

    entries.set(shutterDef.id, {
      def: shutterDef,
      consolePos: consoleGroup.position.clone(),
      targetPos: new THREE.Vector3(tx, 0, tz),
      consoleGroup,
      statusLightMat,
      screenMat,
      beaconLight,
      ringUniforms,
      cooldownRemaining: 0,
      activeRemaining: 0,
      onActivate: () => {},
      onReset: () => {
        conduitMat.emissiveIntensity = 0.4;
      },
      onUpdate: (dt, elapsed, _activeRatio, _cdRatio, isActive) => {
        rotLamp.rotation.y += dt * (isActive ? 14.0 : 1.0);
        if (isActive) {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 10);
          conduitMat.emissiveIntensity = 1.6 + pulse * 1.4;
          slamBtn.position.y = THREE.MathUtils.lerp(slamBtn.position.y, 1.44, Math.min(1, dt * 12));
        } else {
          conduitMat.emissiveIntensity = THREE.MathUtils.lerp(conduitMat.emissiveIntensity, 0.35, Math.min(1, dt * 4));
          slamBtn.position.y = THREE.MathUtils.lerp(slamBtn.position.y, 1.5, Math.min(1, dt * 6));
        }
      },
    });
  }

  // ==========================================================================
  // 6. AEGIS REPAIR & OVERCHARGE TERMINAL (`prop_repair_terminal`)
  // ==========================================================================
  const repairDef = INTERACTIVE_PROPS.find((p) => p.id === 'prop_repair_terminal')!;
  {
    const [tx, tz] = shipGridToWorld(repairDef.col, repairDef.row);
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(tx + repairDef.offsetX, 0, tz + repairDef.offsetZ);
    group.add(consoleGroup);

    const accent = new THREE.Color(repairDef.accentColor);

    // Monumental golden-brass plinth
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.68, 0.28, 8), darkSteelMat);
    tier1.position.y = 0.14;
    tier1.receiveShadow = true;
    consoleGroup.add(tier1);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.18, 0.72, 8), brassMat);
    tier2.position.y = 0.64;
    tier2.castShadow = true;
    consoleGroup.add(tier2);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.08, 10, 24), darkSteelMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = 1.02;
    consoleGroup.add(collar);

    const statusLightMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.7,
      roughness: 0.18,
      metalness: 0.4,
    });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });

    // Rotating core prism framed by counter-rotating brass gyro rings
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), statusLightMat);
    prism.position.y = 2.05;
    prism.scale.set(0.85, 1.35, 0.85);
    consoleGroup.add(prism);

    const gyroOuter = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 10, 28), brassMat);
    gyroOuter.position.y = 2.05;
    consoleGroup.add(gyroOuter);
    const gyroInner = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.04, 8, 24), statusLightMat);
    gyroInner.position.y = 2.05;
    consoleGroup.add(gyroInner);

    const beaconLight = new THREE.PointLight(accent, 9.5, 18, 1.4);
    beaconLight.position.y = 2.35;
    consoleGroup.add(beaconLight);

    const { mesh: ringMesh, uniforms: ringUniforms } = createCooldownRingMesh(1.95, accent);
    consoleGroup.add(ringMesh);

    // Expanding golden overcharge floor pulse wave
    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pulseRings: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const pRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.05, 48), pulseMat);
      pRing.rotation.x = -Math.PI * 0.5;
      pRing.position.y = 0.12;
      pRing.visible = false;
      consoleGroup.add(pRing);
      pulseRings.push(pRing);
    }

    entries.set(repairDef.id, {
      def: repairDef,
      consolePos: consoleGroup.position.clone(),
      targetPos: new THREE.Vector3(tx, 0, tz),
      consoleGroup,
      statusLightMat,
      screenMat,
      beaconLight,
      ringUniforms,
      cooldownRemaining: 0,
      activeRemaining: 0,
      onActivate: () => {},
      onReset: () => {
        pulseRings.forEach((m) => (m.visible = false));
        pulseMat.opacity = 0;
      },
      onUpdate: (dt, elapsed, _activeRatio, _cdRatio, isActive) => {
        const speed = isActive ? 5.2 : 1.05;
        prism.rotation.y += dt * speed;
        prism.position.y = 2.05 + Math.sin(elapsed * (isActive ? 5.0 : 2.1)) * 0.14;
        gyroOuter.rotation.x = elapsed * speed * 0.7;
        gyroOuter.rotation.y = elapsed * speed * 0.9;
        gyroInner.rotation.z = -elapsed * speed * 1.1;
        gyroInner.rotation.x = elapsed * speed * 0.5;

        if (isActive) {
          pulseMat.opacity = 0.52;
          pulseRings.forEach((ring, i) => {
            ring.visible = true;
            const cycle = (elapsed * 0.72 + i * 0.5) % 1;
            const s = 0.8 + cycle * 11.2;
            ring.scale.set(s, s, 1);
          });
        } else {
          pulseMat.opacity = THREE.MathUtils.lerp(pulseMat.opacity, 0, Math.min(1, dt * 4));
          if (pulseMat.opacity < 0.02) {
            pulseRings.forEach((m) => (m.visible = false));
          }
        }
      },
    });
  }

  // ==========================================================================
  // NON-INTERACTIVE STORYTELLING DRESSING (Clear of all lanes & doors!)
  // ==========================================================================

  const dressingAnimatedLights: Array<{ light: THREE.PointLight; phase: number; base: number }> = [];
  const dressingGroup = new THREE.Group();
  dressingGroup.name = 'ShipStoryDressing';
  group.add(dressingGroup);

  // --- WING 1: CARGO AIRLOCK DRESSING ---
  {
    const containerTexAmber = makeContainerTexture('#a95d1e', 'AEGIS-IX', 'SECTOR 09 // CARGO');
    const containerTexSlate = makeContainerTexture('#384654', 'ARK SUPPLY', 'HANDLE WITH CARE');
    const cMatAmber = new THREE.MeshStandardMaterial({ map: containerTexAmber, roughness: 0.58, metalness: 0.45 });
    const cMatSlate = new THREE.MeshStandardMaterial({ map: containerTexSlate, roughness: 0.55, metalness: 0.55 });

    const addContainer = (col: number, row: number, y: number, w: number, h: number, d: number, yaw: number, mat: THREE.Material) => {
      const [x, z] = shipGridToWorld(col, row);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y + h * 0.5, z);
      mesh.rotation.y = yaw;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      dressingGroup.add(mesh);
    };

    // Stacked containers tucked along North wall (row 2.2) & South wall (row 14.8)
    addContainer(2.2, 2.2, 0, 4.4, 2.0, 2.1, 0.04, cMatAmber);
    addContainer(2.35, 2.2, 2.0, 3.8, 1.85, 1.95, -0.05, cMatSlate);
    addContainer(6.3, 2.15, 0, 4.2, 2.0, 2.05, -0.08, cMatSlate);
    addContainer(6.4, 14.85, 0, 4.3, 2.0, 2.1, 0.06, cMatAmber);
    addContainer(6.35, 14.85, 2.0, 3.6, 1.8, 1.9, 0.14, cMatSlate);

    // Tipped pallet jack near south-west wall (col 2.5, row 14.7)
    {
      const [px, pz] = shipGridToWorld(2.5, 14.65);
      const jack = new THREE.Group();
      jack.position.set(px, 0.25, pz);
      jack.rotation.set(0.28, 0.65, 0.42);
      const forkL = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.22), safetyYellowMat);
      forkL.position.set(0, 0, -0.28);
      const forkR = forkL.clone();
      forkR.position.z = 0.28;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.8), redSafetyMat);
      body.position.set(-0.85, 0.28, 0);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 8), darkSteelMat);
      handle.position.set(-1.1, 0.85, 0);
      handle.rotation.z = 0.28;
      jack.add(forkL, forkR, body, handle);
      dressingGroup.add(jack);

      // Pair of tiny safety cones beside tipped pallet
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6b22, roughness: 0.45 });
      for (const [ox, oz] of [[1.4, -0.2], [1.75, 0.45]]) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 8), coneMat);
        cone.position.set(px + ox, 0.24, pz + oz);
        dressingGroup.add(cone);
      }
    }

    // Dangling amber work lights overhead in Airlock (well above player & aliens)
    const workBulbMat = new THREE.MeshBasicMaterial({ color: 0xffbd59 });
    for (const [col, row] of [[2.6, 3.4], [6.6, 3.4], [3.0, 13.7], [6.8, 13.7]]) {
      const [lx, lz] = shipGridToWorld(col, row);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.0, 6), darkSteelMat);
      cord.position.set(lx, 9.28, lz);
      dressingGroup.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.34, 10, 1, true), darkSteelMat);
      shade.position.set(lx, 7.28, lz);
      dressingGroup.add(shade);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        workBulbMat
      );
      bulb.position.set(lx, 7.16, lz);
      dressingGroup.add(bulb);
      const pt = new THREE.PointLight(0xffaa3b, 14, 16, 1.5);
      pt.position.set(lx, 6.95, lz);
      dressingGroup.add(pt);
      dressingAnimatedLights.push({ light: pt, phase: col * 1.7 + row, base: 14 });
    }

    // Charming Easter Egg near north-east Airlock corner: spilled coffee mug & crushed mini vacuum-cart!
    {
      const [ex, ez] = shipGridToWorld(7.7, 3.15);
      const eggGroup = new THREE.Group();
      eggGroup.position.set(ex, 0, ez);
      dressingGroup.add(eggGroup);

      // Crushed vintage mini vacuum-cart
      const vac = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.22, 16), ceramicWhiteMat);
      vac.scale.set(1.12, 0.72, 0.92);
      vac.position.set(0, 0.09, 0);
      vac.rotation.set(0.08, 0.5, -0.14);
      eggGroup.add(vac);
      const vacCap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 12), redSafetyMat);
      vacCap.position.set(0.02, 0.17, 0);
      vacCap.rotation.set(0.08, 0.5, -0.14);
      eggGroup.add(vacCap);
      const bentBrush = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 6), darkSteelMat);
      bentBrush.rotation.z = 1.2;
      bentBrush.position.set(-0.32, 0.16, 0.2);
      eggGroup.add(bentBrush);

      // Spilled ceramic coffee mug + dark coffee puddle
      const puddle = new THREE.Mesh(
        new THREE.CircleGeometry(0.38, 16),
        new THREE.MeshStandardMaterial({ color: 0x2d1a0f, roughness: 0.12, metalness: 0.1 })
      );
      puddle.rotation.x = -Math.PI * 0.5;
      puddle.scale.set(1.25, 0.85, 1);
      puddle.position.set(0.68, 0.025, 0.22);
      eggGroup.add(puddle);

      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 12), ceramicWhiteMat);
      mug.rotation.set(Math.PI * 0.5, 0.4, 0.9);
      mug.position.set(0.45, 0.09, 0.16);
      eggGroup.add(mug);

      // Cute tiny yellow A-frame wet floor sign
      const signTex = makeWetFloorSignTexture();
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 });
      const signA = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.54, 0.04), signMat);
      signA.position.set(0.95, 0.26, -0.25);
      signA.rotation.set(-0.22, -0.4, 0);
      eggGroup.add(signA);
      const signB = signA.clone();
      signB.position.set(0.95, 0.26, -0.05);
      signB.rotation.set(0.22, -0.4, 0);
      eggGroup.add(signB);
    }
  }

  // --- GRAND AEGIS ATRIUM DRESSING ---
  {
    const palmTagTex = makePalmTagTexture();
    const palmTagMat = new THREE.MeshBasicMaterial({ map: palmTagTex, side: THREE.DoubleSide });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f9b5e, roughness: 0.52, metalness: 0.08, side: THREE.DoubleSide });
    const potMat = new THREE.MeshStandardMaterial({ color: 0x29323f, roughness: 0.46, metalness: 0.62 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.85 });

    const addPalmPlanter = (col: number, row: number) => {
      const [x, z] = shipGridToWorld(col, row);
      const pGroup = new THREE.Group();
      pGroup.position.set(x, 0, z);
      dressingGroup.add(pGroup);

      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.66, 0.92, 10), potMat);
      pot.position.y = 0.46;
      pot.castShadow = true;
      pGroup.add(pot);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.06, 8, 16), brassMat);
      rim.rotation.x = Math.PI * 0.5;
      rim.position.y = 0.92;
      pGroup.add(rim);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 2.35, 8), trunkMat);
      trunk.position.y = 1.95;
      pGroup.add(trunk);

      // Stylized fanned palm fronds
      for (let i = 0; i < 7; i++) {
        const frond = new THREE.Group();
        frond.position.y = 3.05;
        frond.rotation.y = (i / 7) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.55), leafMat);
        leaf.position.set(0, 0.12, 0.72);
        leaf.rotation.x = Math.PI * 0.36;
        frond.add(leaf);
        pGroup.add(frond);
      }

      // Subtle glowing "M-08" watering tag tucked on the pot rim
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.28), palmTagMat);
      tag.position.set(0, 0.64, 0.85);
      pGroup.add(tag);
    };

    // Atrium perimeter planters (well clear of lanes & Core)
    addPalmPlanter(28.2, 3.4);
    addPalmPlanter(32.8, 3.4);
    addPalmPlanter(28.2, 13.6);
    addPalmPlanter(32.8, 13.6);
    addPalmPlanter(13.6, 15.5);

    // Tall holographic ship-status monoliths flanking the Aegis Core approach
    const monoTex = makeShipMonolithTexture();
    const monoScreenMat = new THREE.MeshBasicMaterial({
      map: monoTex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const addMonolith = (col: number, row: number, yaw: number) => {
      const [x, z] = shipGridToWorld(col, row);
      const m = new THREE.Group();
      m.position.set(x, 0, z);
      m.rotation.y = yaw;
      dressingGroup.add(m);

      const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.56, 0.78), darkSteelMat);
      base.position.y = 0.28;
      m.add(base);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.12, 0.84), brassMat);
      trim.position.y = 0.58;
      m.add(trim);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 3.84), monoScreenMat);
      screen.position.y = 2.68;
      m.add(screen);
    };
    addMonolith(31.6, 6.2, -Math.PI * 0.35);
    addMonolith(31.6, 10.8, -Math.PI * 0.65);

    // Brass floor drains / deck plaques set flush along central axis
    const drainTex = makeDeckDrainTexture();
    const drainMat = new THREE.MeshStandardMaterial({ map: drainTex, roughness: 0.38, metalness: 0.72 });
    for (const [col, row] of [[17.5, 8.5], [28.0, 8.5], [31.5, 8.5]]) {
      const [dx, dz] = shipGridToWorld(col, row);
      const drain = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), drainMat);
      drain.rotation.x = -Math.PI * 0.5;
      drain.position.set(dx, 0.024, dz);
      dressingGroup.add(drain);
    }
  }

  // --- WING 2: CRYO FOUNDRY & MED-BAY DRESSING ---
  {
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x9ceeff,
      emissive: 0x1a98d8,
      emissiveIntensity: 0.32,
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.44,
      clearcoat: 1.0,
    });
    const sleeperMat = new THREE.MeshBasicMaterial({
      color: 0x72e6ff,
      transparent: true,
      opacity: 0.58,
    });

    const cryoLedOkMat = new THREE.MeshBasicMaterial({ color: 0x56e8ff });
    const cryoLedCrackedMat = new THREE.MeshBasicMaterial({ color: 0x55ff6a });

    const addCryoPod = (col: number, row: number, yaw: number, cracked = false) => {
      const [x, z] = shipGridToWorld(col, row);
      const pod = new THREE.Group();
      pod.position.set(x, 0, z);
      pod.rotation.y = yaw;
      dressingGroup.add(pod);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.46, 14), ceramicWhiteMat);
      base.position.y = 0.23;
      pod.add(base);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.68, 0.36, 14), darkSteelMat);
      cap.position.y = 2.86;
      pod.add(cap);

      // Glowing colonist silhouette inside pod
      if (!cracked) {
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), sleeperMat);
        head.position.y = 2.15;
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.92, 10), sleeperMat);
        torso.position.y = 1.5;
        const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.7, 10), sleeperMat);
        legs.position.y = 0.78;
        pod.add(head, torso, legs);

        const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 2.28, 16), glassMat);
        dome.position.y = 1.56;
        pod.add(dome);
      } else {
        // Cracked escaped containment pod leaning slightly open!
        const crackedGlass = new THREE.Mesh(
          new THREE.CylinderGeometry(0.56, 0.56, 1.55, 16, 1, true, 0, Math.PI * 1.25),
          new THREE.MeshPhysicalMaterial({
            color: 0x8dffaa,
            emissive: 0x26d85a,
            emissiveIntensity: 0.45,
            roughness: 0.16,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
          })
        );
        crackedGlass.position.set(0.08, 1.28, 0);
        crackedGlass.rotation.z = 0.16;
        pod.add(crackedGlass);

        // Leaking glowing green bio-resin puddle on floor
        const puddle = new THREE.Mesh(
          new THREE.PlaneGeometry(3.3, 2.8),
          new THREE.MeshBasicMaterial({
            map: makeBioPuddleTexture(),
            transparent: true,
            opacity: 0.88,
            depthWrite: false,
          })
        );
        puddle.rotation.x = -Math.PI * 0.5;
        puddle.position.set(0.45, 0.032, 0.85);
        pod.add(puddle);

        const leakLight = new THREE.PointLight(0x4aff74, 9, 10, 1.6);
        leakLight.position.set(0.4, 0.9, 0.7);
        pod.add(leakLight);
        dressingAnimatedLights.push({ light: leakLight, phase: 2.1, base: 9 });
      }

      // Status collar LED
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.08, 0.08),
        cracked ? cryoLedCrackedMat : cryoLedOkMat
      );
      led.position.set(0, 2.86, 0.68);
      pod.add(led);
    };

    // Illuminated sleeper rows tucked safely along Cryo walls (clear of spawns, vats & bulkheads!)
    addCryoPod(15.2, 1.35, 0);
    addCryoPod(19.6, 1.35, 0);
    addCryoPod(13.38, 2.0, Math.PI * 0.5);
    addCryoPod(13.38, 3.0, Math.PI * 0.5);
    addCryoPod(21.62, 2.0, -Math.PI * 0.5);
    addCryoPod(21.62, 3.0, -Math.PI * 0.5);

    // Cracked containment pod leaking green bio-resin right beside CRYO_SPAWN_TILES ([17,1],[18,1])
    addCryoPod(16.25, 1.38, 0.24, true);

    // Biohazard storage locker in far north-east corner
    {
      const [lx, lz] = shipGridToWorld(22.15, 1.35);
      const locker = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.35, 0.78), safetyYellowMat);
      locker.position.set(lx, 1.18, lz);
      dressingGroup.add(locker);
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.8), darkSteelMat);
      band.position.set(lx, 1.65, lz);
      dressingGroup.add(band);
    }

    // Medical telemetry monitors mounted directly on pillars [16,3] & [19,3] (zero footprint!)
    const medScreenMat = new THREE.MeshBasicMaterial({
      map: makeConsoleScreenTexture('CRYO TELEMETRY', '40,000 STABLE', '#66f0ff'),
    });
    for (const [pc, pr] of [[16, 3], [19, 3]]) {
      const [px, pz] = shipGridToWorld(pc, pr);
      const mount = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.68, 0.1), darkSteelMat);
      mount.position.set(px, 2.25, pz + SHIP_TILE_SIZE * 0.36);
      dressingGroup.add(mount);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.56), medScreenMat);
      scr.position.set(px, 2.25, pz + SHIP_TILE_SIZE * 0.36 + 0.056);
      dressingGroup.add(scr);
    }

    // Charming tiny kid's crayon drawing taped on pillar [16,3] south face & west cryo wall!
    const crayonMat = new THREE.MeshBasicMaterial({ map: makeKidDrawingTexture() });
    const [kpx, kpz] = shipGridToWorld(16, 3);
    const drawing1 = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), crayonMat);
    drawing1.position.set(kpx, 1.38, kpz + SHIP_TILE_SIZE * 0.36 + 0.06);
    drawing1.rotation.z = -0.06;
    dressingGroup.add(drawing1);

    const [kwx, kwz] = shipGridToWorld(13.38, 2.5);
    const drawing2 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), crayonMat);
    drawing2.position.set(kwx + 0.05, 1.5, kwz);
    drawing2.rotation.y = Math.PI * 0.5;
    drawing2.rotation.z = 0.07;
    dressingGroup.add(drawing2);
  }

  // Batch all static storytelling props (~200 meshes -> ~20 single-draw-call meshes)
  batchStaticMeshes(dressingGroup);

  // ==========================================================================
  // Public API Implementation
  // ==========================================================================

  function syncUnlocked(unlockedWings: Iterable<WingId>) {
    lastUnlocked.clear();
    for (const w of unlockedWings) lastUnlocked.add(w);
  }

  function update(dt: number, elapsed: number, unlockedWings: Iterable<WingId>) {
    syncUnlocked(unlockedWings);

    for (const entry of entries.values()) {
      const locked = !lastUnlocked.has(entry.def.wing);

      if (entry.activeRemaining > 0) {
        entry.activeRemaining = Math.max(0, entry.activeRemaining - dt);
      }
      if (entry.cooldownRemaining > 0) {
        entry.cooldownRemaining = Math.max(0, entry.cooldownRemaining - dt);
      }

      const isActive = entry.activeRemaining > 0 && !locked;
      const isCooling = !isActive && entry.cooldownRemaining > 0;
      const activeRatio = entry.def.activeDuration > 0 ? entry.activeRemaining / entry.def.activeDuration : 0;
      const cooldownRatio = entry.def.cooldown > 0 ? 1 - entry.cooldownRemaining / entry.def.cooldown : 1;

      // Update diegetic floor ring & console status strip
      entry.ringUniforms.uTime.value = elapsed;
      if (locked) {
        entry.ringUniforms.uState.value = 0;
        entry.ringUniforms.uProgress.value = 0;
        entry.statusLightMat.emissiveIntensity = 0.15;
        entry.screenMat.color.setHex(0x4a5568);
        entry.beaconLight.intensity = 0.6;
      } else if (isActive) {
        entry.ringUniforms.uState.value = 2;
        entry.ringUniforms.uProgress.value = activeRatio;
        entry.statusLightMat.emissiveIntensity = 2.6 + Math.sin(elapsed * 14) * 0.9;
        entry.screenMat.color.setHex(0xffffff);
        entry.beaconLight.intensity = 9.0 + Math.sin(elapsed * 14) * 2.5;
      } else if (isCooling) {
        entry.ringUniforms.uState.value = 3;
        entry.ringUniforms.uProgress.value = Math.max(0, Math.min(1, cooldownRatio));
        entry.statusLightMat.emissiveIntensity = 0.45;
        entry.screenMat.color.setHex(0x9ca3af);
        entry.beaconLight.intensity = 2.2;
      } else {
        entry.ringUniforms.uState.value = 1;
        entry.ringUniforms.uProgress.value = 1;
        entry.statusLightMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 3.5) * 0.3;
        entry.screenMat.color.setHex(0xffffff);
        entry.beaconLight.intensity = 4.5 + Math.sin(elapsed * 3.5) * 0.8;
      }

      entry.onUpdate(dt, elapsed, activeRatio, entry.cooldownRemaining > 0 ? cooldownRatio : 0, isActive, locked);
    }

    // Subtle organic flicker on ambient work lights & cracked pod light
    for (const item of dressingAnimatedLights) {
      item.light.intensity = item.base * (0.86 + 0.14 * Math.sin(elapsed * 4.5 + item.phase) + 0.05 * Math.sin(elapsed * 17.3 + item.phase));
    }
  }

  function getNearestProp(
    x: number,
    z: number,
    maxDist: number,
    unlockedWings: Iterable<WingId>
  ): PropPromptInfo | null {
    syncUnlocked(unlockedWings);
    let best: InteractivePropEntry | null = null;
    let bestDist = maxDist;

    for (const entry of entries.values()) {
      if (!lastUnlocked.has(entry.def.wing)) continue;
      const d = Math.hypot(entry.consolePos.x - x, entry.consolePos.z - z);
      if (d <= bestDist) {
        bestDist = d;
        best = entry;
      }
    }

    if (!best) return null;
    const ready = best.cooldownRemaining <= 0 && best.activeRemaining <= 0;
    return {
      id: best.def.id,
      kind: best.def.kind,
      label: best.def.label,
      key: 'F',
      ready,
      cooldownRemaining: best.cooldownRemaining,
      cooldownDuration: best.def.cooldown,
      activeRemaining: best.activeRemaining,
      wing: best.def.wing,
      worldPos: [best.consolePos.x, 2.35, best.consolePos.z],
    };
  }

  function tryActivateProp(id: string, unlockedWings?: Iterable<WingId>): PropActivationResult {
    const entry = entries.get(id);
    if (!entry) {
      const fallback = INTERACTIVE_PROPS[0];
      return { ok: false, prop: fallback, targetWorldPos: new THREE.Vector3() };
    }

    if (unlockedWings) {
      syncUnlocked(unlockedWings);
    }
    const locked = !lastUnlocked.has(entry.def.wing);
    const ready = entry.cooldownRemaining <= 0 && entry.activeRemaining <= 0;

    if (locked || !ready) {
      return {
        ok: false,
        prop: entry.def,
        targetWorldPos: entry.targetPos.clone(),
      };
    }

    entry.activeRemaining = entry.def.activeDuration;
    entry.cooldownRemaining = entry.def.cooldown;
    entry.onActivate();

    return {
      ok: true,
      prop: entry.def,
      targetWorldPos: entry.targetPos.clone(),
    };
  }

  function getPropState(id: string): PropRuntimeState | null {
    const entry = entries.get(id);
    if (!entry) return null;
    const locked = !lastUnlocked.has(entry.def.wing);
    return {
      id: entry.def.id,
      def: entry.def,
      ready: !locked && entry.cooldownRemaining <= 0 && entry.activeRemaining <= 0,
      locked,
      cooldownRemaining: entry.cooldownRemaining,
      activeRemaining: entry.activeRemaining,
      consoleWorldPos: entry.consolePos.clone(),
      targetWorldPos: entry.targetPos.clone(),
    };
  }

  function reset() {
    for (const entry of entries.values()) {
      entry.cooldownRemaining = 0;
      entry.activeRemaining = 0;
      entry.onReset();
    }
  }

  function getCargoDropState(): CargoDropState {
    return cargoDropState;
  }

  return {
    group,
    props: INTERACTIVE_PROPS,
    update,
    getNearestProp,
    tryActivateProp,
    getPropState,
    getCargoDropState,
    reset,
  };
}
