import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fbmTileable } from '../graphics/textures';
import { injectSectorLight } from '../graphics/sectorLight';

/**
 * Parts bin for the salvage drones: the same bevelled plates, turned tubes and worn paint as the towers and hand
 * weapons, but stamped into one vertex-painted geometry per moving part. All solid parts share a single material,
 * so a drone costs one instanced draw per part that moves on its own.
 */

type Pt = [number, number];
export type V3 = [number, number, number];

// ---------------------------------------------------------------------------
// Finishes
// ---------------------------------------------------------------------------

export interface Finish {
  color: number;
  rough: number;
  metal: number;
  /** How strongly panel seams and rivets show (0..1) */
  plate?: number;
  /** How far paint has chipped down to bare metal (0..1) */
  paint?: number;
  /** What bevels are worn back to */
  edge?: Finish;
  /** Light channel, see `LAMP` */
  lamp?: number;
}

/** Channels of the `iGlow` instance attribute. Status and beacon lamps take the drone's status colour. */
export const LAMP = { status: 1, work: 2, beacon: 3, thrust: 4 } as const;

const bare: Finish = { color: 0x9aa4ae, rough: 0.36, metal: 0.9 };
export const FIN = {
  amber: { color: 0xc4740c, rough: 0.52, metal: 0.15, plate: 1, paint: 1, edge: { color: 0xe0a64c, rough: 0.42, metal: 0.5 } },
  /** Small amber parts, too small for panel seams */
  trim: { color: 0xcc7c10, rough: 0.5, metal: 0.15, paint: 0.9, edge: { color: 0xe0a64c, rough: 0.42, metal: 0.5 } },
  iron: { color: 0x39414c, rough: 0.46, metal: 0.72, plate: 1, paint: 0.45, edge: { color: 0x7f8a96, rough: 0.36, metal: 0.88 } },
  frame: { color: 0x2a3038, rough: 0.5, metal: 0.75, paint: 0.25, edge: { color: 0x737e89, rough: 0.38, metal: 0.88 } },
  steel: { color: 0x7d8894, rough: 0.4, metal: 0.88, edge: bare },
  chrome: { color: 0xdce5f0, rough: 0.16, metal: 0.96 },
  copper: { color: 0xc8793c, rough: 0.3, metal: 0.9 },
  brass: { color: 0xd9a441, rough: 0.36, metal: 0.9 },
  rubber: { color: 0x17191d, rough: 0.86, metal: 0.08 },
  ceramic: { color: 0xd9d2c0, rough: 0.5, metal: 0.08, paint: 0.8, edge: { color: 0xf4efe2, rough: 0.5, metal: 0.1 } },
  black: { color: 0x101216, rough: 0.6, metal: 0.2, paint: 0.8 },
  bore: { color: 0x050608, rough: 0.95, metal: 0.1 },
  glass: { color: 0x0a0d10, rough: 0.05, metal: 0.4 },
  status: { color: 0xffffff, rough: 0.25, metal: 0, lamp: LAMP.status },
  work: { color: 0xffe3b8, rough: 0.2, metal: 0, lamp: LAMP.work },
  beacon: { color: 0xffffff, rough: 0.2, metal: 0, lamp: LAMP.beacon },
  thrust: { color: 0xff8a24, rough: 0.3, metal: 0, lamp: LAMP.thrust },
} satisfies Record<string, Finish>;

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------

const SHEET = 512;
/** Sheet repeats per metre */
const UV_SCALE = 1.55;

/** Height of the panel work: seams, access panels and rivets on one tileable sheet, 128 = level */
function drawPanels(): Uint8ClampedArray {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SHEET;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = 'rgb(128,128,128)';
  g.fillRect(0, 0, SHEET, SHEET);
  const seam = (x0: number, y0: number, x1: number, y1: number): void => {
    g.strokeStyle = 'rgb(16,16,16)';
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    // Rivets along one side of the joint
    const len = Math.hypot(x1 - x0, y1 - y0);
    const nx = -(y1 - y0) / len;
    const ny = (x1 - x0) / len;
    for (let s = 18; s < len - 8; s += 34) {
      g.fillStyle = 'rgb(214,214,214)';
      g.beginPath();
      g.arc(x0 + ((x1 - x0) * s) / len + nx * 11, y0 + ((y1 - y0) * s) / len + ny * 11, 3.1, 0, 7);
      g.fill();
    }
  };
  seam(0, 6, SHEET, 6);
  seam(0, 262, SHEET, 262);
  seam(150, 6, 150, 262);
  seam(392, 6, 392, 262);
  seam(270, 262, 270, SHEET);
  seam(470, 262, 470, SHEET);
  // Access panels with rounded corners, one proud and one sunk
  const panel = (x: number, y: number, w: number, h: number, fill: number): void => {
    g.fillStyle = `rgb(${fill},${fill},${fill})`;
    g.strokeStyle = 'rgb(40,40,40)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.roundRect(x, y, w, h, 10);
    g.fill();
    g.stroke();
    for (const [px, py] of [[x + 10, y + 10], [x + w - 10, y + 10], [x + 10, y + h - 10], [x + w - 10, y + h - 10]]) {
      g.fillStyle = 'rgb(70,70,70)';
      g.beginPath();
      g.arc(px, py, 3.4, 0, 7);
      g.fill();
    }
  };
  panel(196, 58, 150, 104, 152);
  panel(40, 322, 170, 120, 106);
  panel(316, 330, 112, 70, 150);
  // Louvres in the sunk one
  g.fillStyle = 'rgb(30,30,30)';
  for (let i = 0; i < 5; i++) g.fillRect(62, 344 + i * 17, 126, 7);
  return g.getImageData(0, 0, SHEET, SHEET).data;
}

let sheets: { wear: THREE.DataTexture; relief: THREE.DataTexture } | null = null;

/** `wear`: R tint, G roughness, B seam shading, A chipped paint. `relief`: normals of the panel work. */
function getSheets(): { wear: THREE.DataTexture; relief: THREE.DataTexture } {
  if (sheets) return sheets;
  const n = SHEET;
  const panels = drawPanels();
  const wear = new Uint8Array(n * n * 4);
  const relief = new Uint8Array(n * n * 4);
  const h = (x: number, y: number): number => panels[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255;
  // Noise at half size: it is all soft enough to blend up
  const m = n / 2;
  const field = (freq: number, oct: number, seed: number): Float32Array => {
    const f = new Float32Array(m * m);
    for (let i = 0; i < f.length; i++) f[i] = fbmTileable((i % m) / m, Math.floor(i / m) / m, freq, oct, seed);
    return f;
  };
  const blotch = field(4, 4, 311);
  const chips = field(20, 4, 727);
  const scores = new Float32Array(m * m);
  for (let i = 0; i < scores.length; i++) scores[i] = fbmTileable((i % m) / m, ((Math.floor(i / m) / m) * 14) % 1, 5, 3, 551);
  const fine = field(64, 2, 919);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const p = (y * n + x) * 4;
      const k = (y >> 1) * m + (x >> 1);
      const here = h(x, y);
      // Grime gathers around the seams, and paint goes first along them
      const near = Math.min(here, h(x - 5, y), h(x + 5, y), h(x, y - 5), h(x, y + 5));
      const seam = 1 - Math.min(1, near / 0.42);
      wear[p] = 255 * THREE.MathUtils.clamp(0.72 + (blotch[k] - 0.5) * 0.75 + (fine[k] - 0.5) * 0.22, 0, 1);
      wear[p + 1] = 255 * THREE.MathUtils.clamp(0.5 + (0.5 - blotch[k]) * 0.8 + (fine[k] - 0.5) * 0.5, 0, 1);
      wear[p + 2] = 255 * THREE.MathUtils.clamp(here < 0.35 ? 0.1 : 1 - seam * 0.5, 0, 1);
      wear[p + 3] = 255 * THREE.MathUtils.clamp((chips[k] - 0.5) * 2.1 + 0.4 + seam * 0.12 + Math.max(0, scores[k] - 0.66) * 3 + (fine[k] - 0.5) * 0.3, 0, 1);
      const dx = (h(x - 1, y) - h(x + 1, y)) * 1.7;
      const dy = (h(x, y - 1) - h(x, y + 1)) * 1.7;
      const inv = 1 / Math.hypot(dx, dy, 1);
      relief[p] = (dx * inv * 0.5 + 0.5) * 255;
      relief[p + 1] = (dy * inv * 0.5 + 0.5) * 255;
      relief[p + 2] = (inv * 0.5 + 0.5) * 255;
      relief[p + 3] = 255;
    }
  }
  const tex = (data: Uint8Array): THREE.DataTexture => {
    const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  sheets = { wear: tex(wear), relief: tex(relief) };
  return sheets;
}

/** Cells of the marking atlas in pixels: x, y, width, height */
export const MARK = {
  hazard: [0, 0, 1024, 64],
  salvage: [0, 72, 420, 88],
  flying: [430, 72, 330, 88],
  passengers: [770, 72, 254, 88],
  drip: [0, 168, 330, 72],
  load: [340, 168, 330, 72],
  aegis: [680, 168, 344, 72],
  /** First of the unit numbers, eight to a row */
  unit: [0, 256, 128, 96],
} satisfies Record<string, [number, number, number, number]>;
const MARK_W = 1024;
const MARK_H = 1024;
const UNIT_COLS = 8;
const UNIT_ROWS = 4;
/** Number of unique unit stencil cells in the marking atlas (01..32) */
export const UNIT_COUNT = UNIT_COLS * UNIT_ROWS;

function markTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = MARK_W;
  cv.height = MARK_H;
  const g = cv.getContext('2d')!;
  const face = '"Arial Narrow", Arial, sans-serif';
  const text = (s: string, x: number, y: number, size: number, maxW: number, color: string): void => {
    g.fillStyle = color;
    g.font = `700 ${size}px ${face}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s, x, y, maxW);
  };
  const cell = (id: keyof typeof MARK): [number, number, number, number] => MARK[id] as [number, number, number, number];

  const [, , hw, hh] = cell('hazard');
  g.fillStyle = '#121418';
  g.fillRect(0, 0, hw, hh);
  g.fillStyle = '#e8961a';
  for (let x = -64; x < hw; x += 64) {
    g.beginPath();
    g.moveTo(x, hh);
    g.lineTo(x + 32, hh);
    g.lineTo(x + 32 + hh, 0);
    g.lineTo(x + hh, 0);
    g.fill();
  }

  const white = '#e9e2d0';
  let [x, y, w, h] = cell('salvage');
  text('SALVAGE', x + w / 2, y + h / 2 + 4, 98, w - 12, white);
  [x, y, w, h] = cell('flying');
  g.fillStyle = white;
  g.fillRect(x + 3, y + 3, w - 6, h - 6);
  text("How's my flying?", x + w / 2, y + 30, 42, w - 26, '#16181c');
  text('Complaints: deck 7, shouting', x + w / 2, y + 66, 25, w - 26, '#a2300f');
  [x, y, w, h] = cell('passengers');
  text('NO LIVE', x + w / 2, y + 24, 46, w - 14, white);
  text('PASSENGERS', x + w / 2, y + 66, 46, w - 14, white);
  [x, y, w, h] = cell('drip');
  text('MIND THE DRIP', x + w / 2, y + h / 2 + 2, 54, w - 14, white);
  [x, y, w, h] = cell('load');
  text('MAX LOAD', x + w / 2, y + 18, 30, w - 14, '#16181c');
  text('1 MATRIARCH', x + w / 2, y + 51, 42, w - 14, '#16181c');
  [x, y, w, h] = cell('aegis');
  text('AEGIS-IX', x + w / 2, y + 26, 52, w - 14, white);
  text('DECK HYGIENE', x + w / 2, y + 59, 24, w - 14, white);
  [x, y, w, h] = cell('unit');
  for (let i = 0; i < UNIT_COUNT; i++) {
    const cx = x + (i % UNIT_COLS) * w + w / 2;
    const cy = y + Math.floor(i / UNIT_COLS) * h + h / 2;
    text(String(i + 1).padStart(2, '0'), cx, cy + 5, 104, w - 16, white);
    // Stencil bridges
    g.clearRect(cx - 30, cy - h / 2, 4, h);
    g.clearRect(cx + 26, cy - h / 2, 4, h);
  }
  // Scuffs
  let s = 9;
  const rnd = (): number => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.6})`;
    g.save();
    g.translate(rnd() * MARK_W, rnd() * MARK_H);
    g.rotate(rnd() * 0.7 - 0.35);
    g.fillRect(0, 0, 2 + rnd() * rnd() * 34, 1 + rnd() * 2.2);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

/** The one material of every solid drone part. Finish, wear and lamps come from vertex and instance attributes. */
export function createDroneMaterial(): THREE.MeshStandardMaterial {
  const { wear, relief } = getSheets();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, normalMap: relief });
  mat.customProgramCacheKey = () => 'oddwatch-drone';
  mat.onBeforeCompile = (shader) => {
    injectSectorLight(shader);
    shader.uniforms.uWear = { value: wear };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aFin;
        attribute float aLamp;
        attribute vec4 iGlow;
        attribute vec3 iStatus;
        varying vec4 vFin;
        varying vec3 vGlow;`
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        vFin = aFin;
        vGlow = vec3(0.0);
        if (aLamp > 0.5) {
          vGlow = aLamp < 1.5 ? iStatus * iGlow.x : aLamp < 2.5 ? vColor.rgb * iGlow.y : aLamp < 3.5 ? iStatus * iGlow.z : vColor.rgb * iGlow.w;
          // Lenses are dark when off, so lit ones stay saturated
          vColor.rgb = vec3(0.03) + vGlow * 0.04;
        }`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uWear;\nvarying vec4 vFin;\nvarying vec3 vGlow;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec4 drWear = texture2D(uWear, vNormalMapUv);
        vec4 drBroad = texture2D(uWear, vNormalMapUv * 0.31 + 0.17);
        // Bare metal inside a dark rim of primer; whole areas are worse than others
        float drBare = drWear.a + (drBroad.r - 0.72) * 0.45;
        float drChip = smoothstep(0.86, 0.9, drBare) * vFin.w;
        diffuseColor.rgb *= (0.42 + 0.72 * drWear.r) * (0.72 + 0.4 * drBroad.r) * mix(1.0, drWear.b, vFin.z) * (1.0 - 0.55 * vFin.w * smoothstep(0.76, 0.86, drBare));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.133, 0.14), drChip);`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(vFin.x * (0.62 + 0.76 * drWear.g), 0.05, 1.0), 0.42, drChip);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vFin.y, 0.85, drChip);')
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
        mapN.xy *= vFin.z;
        normal = normalize(tbn * mapN);`
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow;');
  };
  return mat;
}

/** Stencils and hazard bands. Quads flagged `aUnit` show the number in the `iUnit` instance attribute. */
export function createMarkMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: markTexture(), transparent: true, depthWrite: false, roughness: 0.62, metalness: 0.1,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  mat.customProgramCacheKey = () => 'oddwatch-drone-marks';
  mat.onBeforeCompile = (shader) => {
    injectSectorLight(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aUnit;\nattribute float iUnit;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vMapUv += aUnit * vec2(mod(iUnit, ${UNIT_COLS.toFixed(1)}) * ${(MARK.unit[2] / MARK_W).toFixed(6)}, -floor(iUnit / ${UNIT_COLS.toFixed(1)}) * ${(MARK.unit[3] / MARK_H).toFixed(6)});`
      );
  };
  return mat;
}

/**
 * Soft light for instanced beams and downwash. Each is a strip that hangs from its instance's origin to one unit
 * below it and always turns its face to the camera, so it fades to nothing on every side and never shows the
 * outline a cone would. `top` and `foot` are its half widths; the instance colour carries the strength.
 */
export function createInstancedSoftLight(opts: { top: number; foot: number; tail: number; flicker: number; speed: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute float iPhase;
      varying vec3 vAt;
      varying vec3 vTint;
      varying float vPhase;
      varying float vFace;
      void main() {
        vPhase = iPhase;
        vTint = instanceColor;
        mat4 m = modelViewMatrix * instanceMatrix;
        vec3 axis = -m[1].xyz;
        vec3 mid = m[3].xyz + axis * -position.y;
        vec3 side = cross(normalize(axis), normalize(-mid));
        // Seen end-on there is no strip to turn: the lamp and the pool on the floor do the work
        vFace = length(side);
        float w = mix(${opts.top.toFixed(3)}, ${opts.foot.toFixed(3)}, -position.y) * length(m[0].xyz);
        vAt = vec3(position.x * w, w, uv.y);
        gl_Position = projectionMatrix * vec4(mid + side / max(vFace, 1e-4) * position.x * w, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vAt;
      varying vec3 vTint;
      varying float vPhase;
      varying float vFace;
      void main() {
        float x = vAt.x / vAt.y;
        // vAt.z is 1 at the source and 0 at the far end
        float along = pow(clamp(vAt.z, 0.0, 1.0), ${opts.tail.toFixed(2)}) * smoothstep(1.0, 0.8, vAt.z);
        float across = max(0.0, exp(-4.2 * x * x) - 0.015);
        float haze = 1.0 - ${opts.flicker.toFixed(2)} * (0.5 + 0.5 * sin(vAt.z * 14.0 + (uTime + vPhase) * ${opts.speed.toFixed(1)}));
        gl_FragColor = vec4(vTint, along * across * haze * smoothstep(0.1, 0.6, vFace));
      }
    `,
  });
}

/** Spinning blades smeared into a disc with soft streaks */
export function createBlurMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute float iPhase;
      varying vec2 vAt;
      varying float vPhase;
      varying float vLight;
      void main() {
        vAt = position.xz;
        vPhase = iPhase;
        vLight = instanceColor.r;
        gl_Position = projectionMatrix * modelViewMatrix * (instanceMatrix * vec4(position, 1.0));
      }
    `,
    fragmentShader: `
      varying vec2 vAt;
      varying float vPhase;
      varying float vLight;
      void main() {
        float r = length(vAt) / 0.272;
        float a = atan(vAt.y, vAt.x) + vPhase;
        float streak = 0.55 + 0.3 * pow(0.5 + 0.5 * sin(a * 5.0 + r * 1.6), 3.0) + 0.15 * sin(a * 10.0 - r * 3.0);
        float tip = smoothstep(0.86, 0.9, r) * (1.0 - smoothstep(0.96, 1.0, r));
        vec3 c = mix(vec3(0.028, 0.03, 0.034), vec3(0.42, 0.23, 0.05), tip);
        float alpha = streak * smoothstep(0.16, 0.3, r) * (1.0 - smoothstep(0.96, 1.0, r)) * 0.62 * vLight;
        gl_FragColor = vec4(c, alpha);
      }
    `,
  });
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

export interface At {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

/** One cross-section of a hull: half width, underside, top and how much the corners are cut */
export interface Section {
  z: number;
  w: number;
  y0: number;
  y1: number;
  cut: number;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/** Stamps finished parts into one geometry. Forward is +Z, up is +Y. */
export class DronePart {
  private p: number[] = [];
  private n: number[] = [];
  private uv: number[] = [];
  private c: number[] = [];
  private fin: number[] = [];
  private lamp: number[] = [];
  private count = 0;

  /** `rim` names the axis of an extrusion whose bevels take the worn edge finish */
  public stamp(src: THREE.BufferGeometry, fin: Finish | ((cx: number, cy: number, cz: number) => Finish), at: At | THREE.Matrix4 = {}, rim?: 'x' | 'y' | 'z'): void {
    const geo = src.index ? src.toNonIndexed() : src;
    const m =
      at instanceof THREE.Matrix4
        ? at
        : new THREE.Matrix4().compose(
            new THREE.Vector3(at.x ?? 0, at.y ?? 0, at.z ?? 0),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0)),
            new THREE.Vector3(1, 1, 1)
          );
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const pos = geo.getAttribute('position');
    const nor = geo.getAttribute('normal');
    const o = rim === 'x' ? 0 : rim === 'y' ? 1 : 2;
    // Every part lies elsewhere on the sheet, so no two wear alike
    const k = ++this.count;
    const ou = (k * 0.618034) % 1;
    const ov = (k * 0.754877) % 1;
    const v = new THREE.Vector3();
    const q = new THREE.Vector3();
    const face = new THREE.Vector3();
    const tint = new THREE.Color();
    const tri = new THREE.Triangle();
    for (let i = 0; i < pos.count; i += 3) {
      face.set(0, 0, 0);
      q.set(0, 0, 0);
      for (let j = i; j < i + 3; j++) {
        face.x += nor.getX(j);
        face.y += nor.getY(j);
        face.z += nor.getZ(j);
        q.x += pos.getX(j) / 3;
        q.y += pos.getY(j) / 3;
        q.z += pos.getZ(j) / 3;
      }
      // Lathes leave empty triangles at their poles
      tri.setFromAttributeAndIndices(pos, i, i + 1, i + 2);
      if (tri.getArea() < 1e-9) continue;
      face.normalize();
      let f = typeof fin === 'function' ? fin(q.x, q.y, q.z) : fin;
      const tilt = Math.abs(face.getComponent(o));
      if (rim && f.edge && tilt > 0.2 && tilt < 0.97) f = f.edge;
      tint.set(f.color);
      const ax = Math.abs(face.x);
      const ay = Math.abs(face.y);
      const az = Math.abs(face.z);
      for (let j = i; j < i + 3; j++) {
        v.fromBufferAttribute(pos, j);
        const u = az > ax && az > ay ? v.x : v.z;
        const w = ay > ax && ay > az ? v.x : v.y;
        this.uv.push(u * UV_SCALE + ou, w * UV_SCALE + ov);
        v.applyMatrix4(m);
        this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nor, j).applyMatrix3(nm).normalize();
        this.n.push(v.x, v.y, v.z);
        this.c.push(tint.r, tint.g, tint.b);
        this.fin.push(f.rough, f.metal, f.plate ?? 0, f.paint ?? 0);
        this.lamp.push(f.lamp ?? 0);
      }
    }
    if (geo !== src) geo.dispose();
    src.dispose();
  }

  /** Front outline in [x, y], `len` deep and centred on its z, with bevelled rims */
  public prism(pts: Pt[] | THREE.Shape, len: number, fin: Finish, at: At | THREE.Matrix4 = {}, bevel = Math.min(0.008, len * 0.25)): void {
    const shape = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    this.stamp(this.extrude(shape, len, bevel), fin, at, 'z');
  }

  /** Side outline in [z, y], `width` thick across X */
  public slab(pts: Pt[], width: number, fin: Finish, at: At = {}, bevel = Math.min(0.008, width * 0.25), holes: Pt[][] = []): void {
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    for (const h of holes) shape.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y))));
    const geo = this.extrude(shape, width, bevel);
    geo.rotateY(-Math.PI / 2);
    this.stamp(geo, fin, at, 'x');
  }

  private extrude(shape: THREE.Shape, len: number, bevel: number): THREE.BufferGeometry {
    const depth = Math.max(0.0005, len - bevel * 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 8,
    });
    geo.translate(0, 0, -depth / 2);
    return geo;
  }

  /** Box with cut corners along its length */
  public block(w: number, h: number, len: number, fin: Finish, at: At | THREE.Matrix4 = {}, cut = Math.min(w, h) * 0.2): void {
    const x = w / 2;
    const y = h / 2;
    this.prism([[-x + cut, -y], [x - cut, -y], [x, -y + cut], [x, y - cut], [x - cut, y], [-x + cut, y], [-x, y - cut], [-x, -y + cut]], len, fin, at);
  }

  /** Plain box, for slats and strips too small to bevel */
  public bar(w: number, h: number, len: number, fin: Finish, at: At | THREE.Matrix4 = {}): void {
    this.stamp(new THREE.BoxGeometry(w, h, len), fin, at);
  }

  /** Turned part: [height, radius] up its Y axis */
  public turn(pts: Pt[], fin: Finish | ((cx: number, cy: number, cz: number) => Finish), at: At | THREE.Matrix4 = {}, seg = 16, crease = 0.6): void {
    this.stamp(toCreasedNormals(new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(r, y)), seg), crease), fin, at);
  }

  /** Closed cylinder between two points */
  public rod(a: V3, b: V3, r: number, fin: Finish, seg = 8, r1 = r): void {
    const from = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(from);
    const len = dir.length();
    const m = new THREE.Matrix4().compose(from, new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir.divideScalar(len)), new THREE.Vector3(1, 1, 1));
    this.turn([[0, 0], [0, r], [len, r1], [len, 0]], fin, m, seg);
  }

  /** Hydraulic cylinder: a fat body and a bright rod */
  public piston(a: V3, b: V3, r: number, fin: Finish = FIN.frame): void {
    const mid: V3 = [a[0] + (b[0] - a[0]) * 0.55, a[1] + (b[1] - a[1]) * 0.55, a[2] + (b[2] - a[2]) * 0.55];
    this.rod(a, mid, r, fin, 8);
    this.rod(mid, b, r * 0.5, FIN.chrome, 6);
  }

  public hose(pts: V3[], r: number, fin: Finish, seg = pts.length * 4, sides = 6): void {
    this.stamp(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, sides, false), fin);
  }

  /** Ring lying flat around the Y axis */
  public ring(r: number, tube: number, fin: Finish, at: At = {}, seg = 24, sides = 6): void {
    const geo = new THREE.TorusGeometry(r, tube, sides, seg);
    geo.rotateX(Math.PI / 2);
    this.stamp(geo, fin, at);
  }

  public ball(r: number, fin: Finish, at: At = {}, seg = 12): void {
    this.stamp(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), fin, at);
  }

  /** Hex bolt heads, standing on a face that points along `up` */
  public bolts(at: V3[], up: V3, r = 0.011, fin: Finish = FIN.chrome): void {
    const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, new THREE.Vector3(...up));
    for (const at3 of at) this.turn([[0, r], [0.011, r * 0.85], [0.011, 0]], fin, new THREE.Matrix4().compose(new THREE.Vector3(...at3), q, new THREE.Vector3(1, 1, 1)), 6);
  }

  /** Armour skinned over cross-sections, with worn bevels along every corner and around both ends */
  public loft(secs: Section[], fin: Finish, bevel = 0.009): void {
    const edge = fin.edge ?? fin;
    const outline = (s: Section, inset: number): Pt[] => {
      const w = s.w - inset;
      const y0 = s.y0 + inset;
      const y1 = s.y1 - inset;
      const c = Math.max(0.004, s.cut - inset * 0.6);
      const corners: Pt[] = [[-w + c, y0], [w - c, y0], [w, y0 + c], [w, y1 - c], [w - c, y1], [-w + c, y1], [-w, y1 - c], [-w, y0 + c]];
      const out: Pt[] = [];
      corners.forEach((p, i) => {
        for (const q of [corners[(i + 7) % 8], corners[(i + 1) % 8]]) {
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          const k = Math.min(0.45, bevel / d);
          out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
        }
      });
      return out;
    };
    const first = secs[0];
    const last = secs[secs.length - 1];
    const dir = Math.sign(last.z - first.z);
    const rings: Array<{ z: number; pts: Pt[]; end: boolean }> = [
      { z: first.z, pts: outline(first, bevel), end: true },
      ...secs.map((s, i) => ({ z: s.z + (i === 0 ? bevel * dir : i === secs.length - 1 ? -bevel * dir : 0), pts: outline(s, 0), end: false })),
      { z: last.z, pts: outline(last, bevel), end: true },
    ];
    const main: number[] = [];
    const worn: number[] = [];
    const quad = (out: number[], a: V3, b: V3, c: V3, d: V3): void => {
      if (dir > 0) out.push(...a, ...b, ...c, ...a, ...c, ...d);
      else out.push(...a, ...c, ...b, ...a, ...d, ...c);
    };
    for (let i = 0; i + 1 < rings.length; i++) {
      const a = rings[i];
      const b = rings[i + 1];
      for (let j = 0; j < 16; j++) {
        const k = (j + 1) % 16;
        quad(j % 2 === 0 || a.end || b.end ? worn : main, [...a.pts[j], a.z], [...a.pts[k], a.z], [...b.pts[k], b.z], [...b.pts[j], b.z]);
      }
    }
    for (const [r, s] of [[rings[0], -1], [rings[rings.length - 1], 1]] as const) {
      const mid: V3 = [0, (r.pts[0][1] + r.pts[8][1]) / 2, r.z];
      for (let j = 0; j < 16; j++) {
        const a: V3 = [...r.pts[j], r.z];
        const b: V3 = [...r.pts[(j + 1) % 16], r.z];
        if (s * dir > 0) main.push(...mid, ...a, ...b);
        else main.push(...mid, ...b, ...a);
      }
    }
    for (const [list, f] of [[main, fin], [worn, edge]] as const) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
      geo.computeVertexNormals();
      this.stamp(toCreasedNormals(geo, 0.35), f);
    }
  }

  public build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    geo.setAttribute('aFin', new THREE.Float32BufferAttribute(this.fin, 4));
    geo.setAttribute('aLamp', new THREE.Float32BufferAttribute(this.lamp, 1));
    const merged = mergeVertices(geo, 1e-4);
    geo.dispose();
    return merged;
  }
}

/** Flat markings: quads cut from the atlas and laid on the hull */
export class MarkSheet {
  private p: number[] = [];
  private n: number[] = [];
  private uv: number[] = [];
  private unit: number[] = [];

  /** `right` and `up` are how the marking reads; it faces `right` x `up`. `span` uses only part of a long cell. */
  public add(id: keyof typeof MARK, at: V3, right: V3, up: V3, h: number, w?: number, span = 1): void {
    const [cx, cy, cw, ch] = MARK[id];
    const r = new THREE.Vector3(...right).normalize();
    const u = new THREE.Vector3(...up).normalize();
    const n = new THREE.Vector3().crossVectors(r, u);
    r.multiplyScalar((w ?? (h * cw) / ch) / 2);
    u.multiplyScalar(h / 2);
    const u0 = cx / MARK_W;
    const u1 = (cx + cw * span) / MARK_W;
    const v0 = 1 - (cy + ch) / MARK_H;
    const v1 = 1 - cy / MARK_H;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      this.p.push(at[0] + r.x * a + u.x * b, at[1] + r.y * a + u.y * b, at[2] + r.z * a + u.z * b);
      this.n.push(n.x, n.y, n.z);
      this.uv.push(a < 0 ? u0 : u1, b < 0 ? v0 : v1);
      this.unit.push(id === 'unit' ? 1 : 0);
    }
  }

  public build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('aUnit', new THREE.Float32BufferAttribute(this.unit, 1));
    return geo;
  }
}
