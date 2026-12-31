import * as THREE from 'three';
import { injectSectorLight } from '../graphics/sectorLight';
import type { Stuff, SurfaceTouch } from '../world/drawnSurfaces';

/**
 * What a bullet does to the scenery: a hole that suits what was hit, and bits of it in its own colour that fly off,
 * bounce once or twice and lie about for a moment. Everything is drawn in two calls, however much is going on.
 */

const MARKS = 220;
const BITS = 420;
const MARK_LIFE = 26;

type MarkLook = 'dent' | 'hole' | 'splinter' | 'crater' | 'star' | 'chip' | 'wound' | 'mud';
const LOOKS: MarkLook[] = ['dent', 'hole', 'splinter', 'crater', 'star', 'chip', 'wound', 'mud'];

interface BitShape {
  /** Edges in metres, before the random part */
  size: [number, number, number];
  /** How much of its speed the air takes per second */
  drag: number;
  bounce: number;
}

interface Reaction {
  mark: MarkLook | null;
  /** Metres across */
  size: number;
  /** Seconds the edge of the hole glows */
  hot: number;
  bits: number;
  shape: BitShape;
  speed: number;
  sparks: number;
  puff: number;
}

const SPLINTER: BitShape = { size: [0.011, 0.009, 0.085], drag: 1.2, bounce: 0.25 };
const CHIP: BitShape = { size: [0.026, 0.016, 0.03], drag: 0.6, bounce: 0.34 };
const FLAKE: BitShape = { size: [0.024, 0.003, 0.019], drag: 2.6, bounce: 0.2 };
const SHARD: BitShape = { size: [0.034, 0.004, 0.048], drag: 0.5, bounce: 0.3 };
const TUFT: BitShape = { size: [0.02, 0.012, 0.022], drag: 6, bounce: 0 };
const LEAF: BitShape = { size: [0.075, 0.003, 0.05], drag: 5, bounce: 0 };
const SCRAP: BitShape = { size: [0.045, 0.002, 0.036], drag: 5, bounce: 0 };
const CLOD: BitShape = { size: [0.03, 0.026, 0.03], drag: 0.8, bounce: 0.08 };
const DROP: BitShape = { size: [0.022, 0.022, 0.03], drag: 0.5, bounce: 0 };

const REACTIONS: Record<Stuff, Reaction> = {
  metal: { mark: 'dent', size: 0.15, hot: 0.9, bits: 3, shape: FLAKE, speed: 3.4, sparks: 7, puff: 0 },
  wood: { mark: 'splinter', size: 0.26, hot: 0, bits: 8, shape: SPLINTER, speed: 3.8, sparks: 0, puff: 0.5 },
  stone: { mark: 'crater', size: 0.23, hot: 0, bits: 7, shape: CHIP, speed: 3.6, sparks: 2, puff: 1 },
  china: { mark: 'chip', size: 0.2, hot: 0, bits: 7, shape: CHIP, speed: 3.8, sparks: 0, puff: 0.4 },
  plastic: { mark: 'hole', size: 0.15, hot: 0.3, bits: 5, shape: FLAKE, speed: 3.4, sparks: 0, puff: 0 },
  cloth: { mark: 'hole', size: 0.12, hot: 0, bits: 6, shape: TUFT, speed: 2.6, sparks: 0, puff: 0.7 },
  paper: { mark: 'hole', size: 0.11, hot: 0, bits: 5, shape: SCRAP, speed: 2.6, sparks: 0, puff: 0 },
  leaf: { mark: null, size: 0, hot: 0, bits: 6, shape: LEAF, speed: 2.2, sparks: 0, puff: 0 },
  soil: { mark: 'mud', size: 0.24, hot: 0, bits: 8, shape: CLOD, speed: 3.6, sparks: 0, puff: 0.8 },
  flesh: { mark: 'wound', size: 0.24, hot: 0, bits: 7, shape: DROP, speed: 3, sparks: 0, puff: 0 },
  glass: { mark: 'star', size: 0.36, hot: 0, bits: 9, shape: SHARD, speed: 3, sparks: 0, puff: 0 },
};

export interface HitHost {
  floor(x: number, z: number): number;
  sparks(at: THREE.Vector3, normal: THREE.Vector3, n: number, hex: string, speed: number): void;
  puff(at: THREE.Vector3, normal: THREE.Vector3, hex: string, size: number): void;
  sound(stuff: Stuff, at: THREE.Vector3): void;
  /** Whether a mark of that radius has something to lie on */
  fits(t: SurfaceTouch, r: number): boolean;
}

const Z = new THREE.Vector3(0, 0, 1);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const q = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const m4 = new THREE.Matrix4();
const col = new THREE.Color();
const PALE = new THREE.Color(0xe4eef0);

interface Bit {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  axis: THREE.Vector3;
  spin: number;
  size: THREE.Vector3;
  shape: BitShape;
  age: number;
  life: number;
  still: boolean;
}

export class SurfaceHits {
  readonly group = new THREE.Group();
  private readonly marks: THREE.InstancedMesh;
  /** Which picture, when it was made, how long its edge glows, how long it stays */
  private readonly info: THREE.InstancedBufferAttribute;
  private readonly now = { value: 0 };
  private readonly bitsMesh: THREE.InstancedMesh;
  private readonly bits: Bit[] = [];
  private nextMark = 0;
  private nextBit = 0;
  private lying = 0;

  constructor(private readonly host: HitHost) {
    const quad = new THREE.PlaneGeometry(1, 1);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
    this.info.setUsage(THREE.DynamicDrawUsage);
    quad.setAttribute('aInfo', this.info);
    this.marks = new THREE.InstancedMesh(quad, markMaterial(this.now), MARKS);
    const chip = new THREE.BoxGeometry(1, 1, 1);
    // One corner pulled in, or everything that flies off is a small brick
    const at = chip.attributes.position;
    for (let i = 0; i < at.count; i++) if (at.getX(i) > 0 && at.getZ(i) > 0) at.setXYZ(i, 0.1, at.getY(i) * 0.6, 0.3);
    chip.computeVertexNormals();
    this.bitsMesh = new THREE.InstancedMesh(chip, new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 }), BITS);
    for (const o of [this.marks, this.bitsMesh]) {
      o.frustumCulled = false;
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      o.setColorAt(0, PALE);
      this.group.add(o);
    }
    for (let i = 0; i < MARKS; i++) this.marks.setMatrixAt(i, ZERO);
    for (let i = 0; i < BITS; i++) {
      this.bitsMesh.setMatrixAt(i, ZERO);
      this.bits.push({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), axis: new THREE.Vector3(0, 1, 0), spin: 0, size: new THREE.Vector3(), shape: CHIP, age: 1, life: 0, still: true });
    }
    this.marks.renderOrder = 1;
    this.bitsMesh.receiveShadow = true;
  }

  /** `force`: 1 = a pistol bullet. `bare`: something else leaves the mark (a scorch, frost) */
  hit(t: SurfaceTouch, force: number, hot: string, bare = false): void {
    const r = REACTIONS[t.stuff];
    this.host.sound(t.stuff, t.point);
    if (r.sparks && !bare) {
      this.host.sparks(t.point, t.normal, Math.ceil(r.sparks * Math.min(1.4, force)), t.stuff === 'metal' ? hot : '#ffd9a0', 8.5);
    }
    if (r.puff) this.host.puff(t.point, t.normal, `#${col.copy(t.color).lerp(PALE, 0.25).getHexString()}`, r.puff);
    if (r.mark && !bare && !t.moving) this.mark(t, r, force);
    const n = Math.round(r.bits * force);
    for (let i = 0; i < n; i++) this.throwBit(t, r);
    this.bitsMesh.instanceColor!.needsUpdate = true;
  }

  private mark(t: SurfaceTouch, r: Reaction, force: number): void {
    let size = r.size * (0.8 + Math.random() * 0.4) * (0.75 + force * 0.25);
    if (!this.host.fits(t, size * 0.3)) {
      size *= 0.45;
      if (!this.host.fits(t, size * 0.3)) return;
    }
    const i = this.nextMark;
    this.nextMark = (i + 1) % MARKS;
    q.setFromUnitVectors(Z, t.normal).multiply(q2.setFromAxisAngle(Z, Math.random() * Math.PI * 2));
    this.marks.setMatrixAt(i, m4.compose(p.copy(t.point).addScaledVector(t.normal, 0.006 + (i % 7) * 0.0006), q, s.set(size, size, 1)));
    // What shows inside the hole: the same stuff without its paint, its dirt or its varnish
    this.marks.setColorAt(i, t.stuff === 'flesh' ? col.copy(t.color).multiplyScalar(0.8) : t.stuff === 'metal' ? col.setHex(0xb8b4aa) : col.copy(t.color).lerp(PALE, t.stuff === 'soil' ? 0.02 : 0.42));
    this.info.setXYZW(i, LOOKS.indexOf(r.mark!), this.now.value, r.hot, MARK_LIFE * (0.8 + Math.random() * 0.4));
    this.marks.instanceMatrix.needsUpdate = true;
    this.marks.instanceColor!.needsUpdate = true;
    this.info.needsUpdate = true;
  }

  private throwBit(t: SurfaceTouch, r: Reaction): void {
    const i = this.nextBit;
    this.nextBit = (i + 1) % BITS;
    const b = this.bits[i];
    const k = 0.6 + Math.random() * 0.9;
    b.shape = r.shape;
    b.size.set(...r.shape.size).multiplyScalar(k);
    b.pos.copy(t.point).addScaledVector(t.normal, 0.03);
    b.vel
      .set(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5)
      .multiplyScalar(1.5)
      .add(t.normal)
      .multiplyScalar(r.speed * (0.4 + Math.random() * 0.8));
    b.quat.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    b.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    b.spin = (Math.random() - 0.5) * (r.shape.drag > 4 ? 9 : 34);
    b.age = 0;
    b.life = 2.2 + Math.random() * 2.4;
    b.still = false;
    // Wood is paler where it has just been broken; everything else keeps its colour, more or less
    col.copy(t.color);
    if (t.stuff === 'wood') col.lerp(PALE, 0.12 + Math.random() * 0.25);
    else if (t.stuff === 'glass') col.lerp(PALE, 0.6);
    else col.multiplyScalar(0.75 + Math.random() * 0.45);
    this.bitsMesh.setColorAt(i, col);
    this.lying = Math.max(this.lying, b.life);
  }

  update(dt: number): void {
    this.now.value += dt;
    if (this.lying <= 0) return;
    this.lying -= dt;
    for (let i = 0; i < BITS; i++) {
      const b = this.bits[i];
      if (b.age >= b.life) continue;
      b.age += dt;
      if (b.age >= b.life) {
        this.bitsMesh.setMatrixAt(i, ZERO);
        continue;
      }
      if (!b.still) this.fly(b, dt);
      const fade = Math.min(1, (b.life - b.age) / 0.35);
      this.bitsMesh.setMatrixAt(i, m4.compose(b.pos, b.quat, s.copy(b.size).multiplyScalar(fade)));
    }
    this.bitsMesh.instanceMatrix.needsUpdate = true;
  }

  private fly(b: Bit, dt: number): void {
    const { shape } = b;
    b.vel.y -= 11 * dt;
    b.vel.multiplyScalar(Math.exp(-shape.drag * dt));
    // What is flat and light rocks on its way down
    if (shape.drag > 4) {
      b.vel.x += Math.sin(b.age * 7 + b.spin) * 2.4 * dt;
      b.vel.z += Math.cos(b.age * 6 + b.spin * 2) * 2.4 * dt;
    }
    b.pos.addScaledVector(b.vel, dt);
    b.quat.premultiply(q.setFromAxisAngle(b.axis, b.spin * dt));
    const floor = this.host.floor(b.pos.x, b.pos.z) + b.size.y;
    if (b.pos.y > floor || b.pos.y < floor - 0.8) return;
    b.pos.y = floor;
    if (b.vel.y < -1.4 && shape.bounce > 0) {
      b.vel.y *= -shape.bounce;
      b.vel.x *= 0.6;
      b.vel.z *= 0.6;
      b.spin *= 0.6;
      return;
    }
    // Comes to rest flat
    b.still = true;
    b.quat.setFromAxisAngle(p.set(0, 1, 0), b.spin * 3);
  }

  clear(): void {
    for (let i = 0; i < MARKS; i++) this.marks.setMatrixAt(i, ZERO);
    for (let i = 0; i < BITS; i++) {
      this.bits[i].age = this.bits[i].life;
      this.bitsMesh.setMatrixAt(i, ZERO);
    }
    this.marks.instanceMatrix.needsUpdate = true;
    this.bitsMesh.instanceMatrix.needsUpdate = true;
  }

  /** Takes the marks off something that is about to change its shape */
  wipe(at: THREE.Vector3, r: number): void {
    for (let i = 0; i < MARKS; i++) {
      this.marks.getMatrixAt(i, m4);
      if (p.setFromMatrixPosition(m4).distanceTo(at) < r) this.marks.setMatrixAt(i, ZERO);
    }
    this.marks.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ marks

/** Red: how much of the bare stuff shows. Green: shade. Blue: where it glows while it is hot. Alpha: how much of it there is */
function markAtlas(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S * 4;
  c.height = S * 2;
  const g = c.getContext('2d')!;
  let seed = 11;
  const rnd = (): number => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const paint: Record<MarkLook, () => void> = {
    dent: () => {
      blob(g, rnd, 44, 0.7, 'rgb(150,140,0)', 0.4);
      blob(g, rnd, 31, 0.5, 'rgb(255,215,0)', 0.95);
      blob(g, rnd, 24, 0.2, 'rgb(150,120,40)', 1);
      g.translate(2, -2);
      blob(g, rnd, 17, 0.12, 'rgb(60,40,255)', 1);
      g.fillStyle = 'rgba(255,255,30,0.9)';
      g.beginPath();
      g.arc(0, 3, 20, 0.3, 2.6);
      g.arc(0, -1, 19, 2.5, 0.4, true);
      g.fill();
    },
    hole: () => {
      blob(g, rnd, 38, 0.2, 'rgb(120,120,0)', 0.55);
      blob(g, rnd, 26, 0.22, 'rgb(30,20,190)', 1);
    },
    splinter: () => {
      for (let i = 0; i < 16; i++) {
        const a = (i % 2 ? 0 : Math.PI) + (rnd() - 0.5) * 1.1;
        const len = 26 + rnd() * 34;
        g.save();
        g.rotate(a);
        g.fillStyle = `rgba(255,${180 + rnd() * 75},0,${0.75 + rnd() * 0.25})`;
        g.beginPath();
        g.moveTo(4, -4 - rnd() * 6);
        g.lineTo(len, (rnd() - 0.5) * 7);
        g.lineTo(4, 4 + rnd() * 6);
        g.fill();
        g.restore();
      }
      blob(g, rnd, 15, 0.3, 'rgb(60,25,60)', 1);
    },
    crater: () => {
      blob(g, rnd, 50, 0.3, 'rgb(200,205,0)', 0.7);
      blob(g, rnd, 34, 0.26, 'rgb(255,235,0)', 1);
      blob(g, rnd, 17, 0.3, 'rgb(120,70,40)', 1);
      cracks(g, rnd, 7, 26, 58, 'rgba(60,40,0,0.8)', 1.6);
    },
    star: () => {
      cracks(g, rnd, 13, 6, 62, 'rgba(255,255,0,0.95)', 1.5);
      for (const r of [16, 29]) {
        g.strokeStyle = 'rgba(255,255,0,0.55)';
        g.lineWidth = 1.1;
        g.beginPath();
        for (let i = 0; i <= 13; i++) {
          const a = (i / 13) * Math.PI * 2;
          g.lineTo(Math.cos(a) * r * (0.85 + rnd() * 0.3), Math.sin(a) * r * (0.85 + rnd() * 0.3));
        }
        g.stroke();
      }
      blob(g, rnd, 12, 0.3, 'rgb(255,250,0)', 0.9);
      blob(g, rnd, 6, 0.2, 'rgb(20,10,60)', 1);
    },
    chip: () => {
      blob(g, rnd, 32, 0.34, 'rgb(255,245,0)', 1);
      blob(g, rnd, 13, 0.3, 'rgb(140,80,40)', 1);
      cracks(g, rnd, 5, 20, 56, 'rgba(50,30,0,0.75)', 1.4);
    },
    wound: () => {
      blob(g, rnd, 46, 0.36, 'rgb(230,90,0)', 0.7);
      blob(g, rnd, 30, 0.3, 'rgb(255,40,0)', 0.95);
      blob(g, rnd, 14, 0.24, 'rgb(90,8,0)', 1);
      g.fillStyle = 'rgba(255,60,0,0.8)';
      g.beginPath();
      g.moveTo(-5, 12);
      g.quadraticCurveTo(-3, 50, 1, 60);
      g.quadraticCurveTo(5, 48, 5, 12);
      g.fill();
    },
    mud: () => {
      blob(g, rnd, 46, 0.4, 'rgb(150,120,0)', 0.6);
      blob(g, rnd, 26, 0.34, 'rgb(90,45,0)', 0.95);
    },
  };
  LOOKS.forEach((look, i) => {
    g.save();
    g.beginPath();
    g.rect((i % 4) * S, Math.floor(i / 4) * S, S, S);
    g.clip();
    g.translate(((i % 4) + 0.5) * S, (Math.floor(i / 4) + 0.5) * S);
    paint[look]();
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  // From a few metres away a hole is ten pixels wide: without this the black round it would run into it
  t.premultiplyAlpha = true;
  t.anisotropy = 4;
  return t;
}

type G = CanvasRenderingContext2D;

/** A ragged round spot */
function blob(g: G, rnd: () => number, r: number, ragged: number, color: string, alpha: number): void {
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = r * (1 - ragged / 2 + rnd() * ragged);
    g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  g.fill();
  g.globalAlpha = 1;
}

function cracks(g: G, rnd: () => number, n: number, from: number, to: number, color: string, width: number): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  for (let i = 0; i < n; i++) {
    const a = ((i + rnd() * 0.7) / n) * Math.PI * 2;
    const len = from + (to - from) * (0.45 + rnd() * 0.55);
    const bend = (rnd() - 0.5) * 0.4;
    g.beginPath();
    g.moveTo(Math.cos(a) * from * 0.6, Math.sin(a) * from * 0.6);
    g.lineTo(Math.cos(a + bend) * len * 0.6, Math.sin(a + bend) * len * 0.6);
    g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    g.stroke();
  }
}

function markMaterial(now: { value: number }): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: markAtlas(),
    roughness: 0.7,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  mat.onBeforeCompile = (shader) => {
    injectSectorLight(shader);
    shader.uniforms.uMarkNow = now;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aInfo;\nuniform float uMarkNow;\nvarying vec2 vMark;\nvarying float vHot;\nvarying float vGone;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        float age = uMarkNow - aInfo.y;
        vMark = ( vec2( mod( aInfo.x, 4.0 ), 1.0 - floor( aInfo.x / 4.0 ) ) + uv ) / vec2( 4.0, 2.0 );
        vHot = aInfo.z > 0.0 ? exp( -age * 2.6 / aInfo.z ) : 0.0;
        vGone = 1.0 - smoothstep( aInfo.w - 4.0, aInfo.w, age );`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMark;\nvarying float vHot;\nvarying float vGone;')
      .replace(
        '#include <map_fragment>',
        `vec4 mk = texture2D( map, vMark );
        mk.rgb /= max( mk.a, 0.004 );
        diffuseColor.a = mk.a * vGone;`
      )
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vColor * mk.r * mk.g;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3( 2.6, 0.85, 0.16 ) * mk.b * vHot;');
  };
  return mat;
}
