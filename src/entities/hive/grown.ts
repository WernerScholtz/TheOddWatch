import * as THREE from 'three';
import type { AlienSpeciesId } from '../../types';
import type { AlienVisualRig } from '../aliens';
import { createDrawUniforms, type DrawUniforms } from '../alienDraw';
import { beastEye, Spring } from '../beasts/beast';
import { fleshUniforms, HairMaterial, SkinMaterial, skinShadow, type Complexion, type FleshUniforms } from '../beasts/hide';
import type { Frame } from '../beasts/kind';
import { mix } from '../beasts/noise';
import type { Pelt } from '../beasts/pelt';
import type { V3 } from './flesh';
import type { RootedPose } from './rooted';

/**
 * The body of something that has grown where it stands, out of the same clay, hide and hair as everything that walks. Its
 * bones are moved by `Reed` (petals, feelers, strands) and `Stem` (stalks, tentacles): every joint and every point of a
 * stem hangs on a spring of its own, so a move starts at the root and arrives at the tip a little later and a little too far.
 */
type Baked = ReturnType<Pelt['bake']>;

/** What all bodies of one sort share. Made once. */
export interface Growth {
  frame: Frame;
  skin: Baked;
  coat?: Baked;
  veil?: Baked;
  complexion: Complexion;
  coatRough: number;
  glow: number;
  /** No point of it ever gets further from its foot, in metres */
  reach: number;
  /** Metres from the eye from which the coarse version will do */
  farFrom: number;
  /** Breaths a second */
  breath: number;
}

const shelf = new Map<string, Growth>();
export function grownOnce(key: string, make: () => Growth): Growth {
  let g = shelf.get(key);
  if (!g) shelf.set(key, (g = make()));
  return g;
}

const GREY = new THREE.Color(0.34, 0.3, 0.27);
const at = new THREE.Vector3();

export class Grown {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly bones: THREE.Object3D[];
  readonly flesh: FleshUniforms;
  readonly draw: DrawUniforms = createDrawUniforms();
  /** Seconds it has lived, slower in the cold */
  time = Math.random() * 40;
  readonly owned: THREE.Material[] = [];
  private readonly worn: Array<THREE.MeshStandardMaterial> = [];
  private readonly meshes: Array<{ mesh: THREE.SkinnedMesh; geo: Baked }> = [];
  private readonly glow: THREE.Color;
  private readonly deep: THREE.Color;
  private near = true;

  constructor(readonly kind: Growth) {
    const { frame } = kind;
    this.root.add(this.body);
    this.flesh = fleshUniforms(kind.complexion);
    this.glow = new THREE.Color(kind.glow);
    this.deep = this.flesh.uDeep.value.clone();
    this.bones = frame.names.map((name, i) => {
      if (i === 0) return this.body;
      const b = new THREE.Bone();
      b.name = name;
      return b;
    });
    for (let i = 1; i < this.bones.length; i++) {
      const p = frame.parents[i];
      this.bones[i].position.copy(frame.at[i]).sub(frame.at[p]);
      this.bones[p].add(this.bones[i]);
    }
    const skeleton = new THREE.Skeleton(this.bones as THREE.Bone[], frame.at.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
    const bare = { color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0, metalness: 0 };
    const wear = (geo: Baked, mat: THREE.MeshStandardMaterial, shadow: THREE.Material | null): void => {
      const mesh = new THREE.SkinnedMesh(geo.near, mat);
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.castShadow = Boolean(shadow);
      mesh.receiveShadow = true;
      if (shadow) {
        mesh.customDepthMaterial = shadow;
        this.owned.push(shadow);
      }
      mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)).applyMatrix4(new THREE.Matrix4().makeScale(kind.reach, kind.reach, kind.reach));
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), kind.reach);
      this.body.add(mesh);
      this.owned.push(mat);
      this.worn.push(mat);
      this.meshes.push({ mesh, geo });
    };
    wear(kind.skin, new SkinMaterial({ ...bare, roughness: 0.6, clearcoat: 1, clearcoatRoughness: kind.coatRough }).dress(this.flesh, this.draw), skinShadow(this.flesh, this.draw));
    if (kind.coat) wear(kind.coat, new HairMaterial({ ...bare, roughness: 0.78, side: THREE.DoubleSide }).dress(this.flesh, this.draw), null);
    if (kind.veil) wear(kind.veil, new SkinMaterial({ ...bare, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }).clear().dress(this.flesh, this.draw), null);
  }

  /** So that it passes for an alien with whoever shoots at it: nothing in it walks, so all the limbs are missing */
  asAlien(species: AlienSpeciesId): AlienVisualRig {
    return {
      root: this.root,
      body: this.body,
      legs: [],
      arms: [],
      emissiveMats: [],
      statusMats: [],
      clonedMaterials: this.owned,
      draw: this.draw,
      species,
      baseY: 0,
      hitFlash: 0,
      deathTime: 0,
      deathVariant: 0,
      deathFlipSign: 1,
      deathDuration: 2,
      deathGroundY: 0,
      deathSupportPoints: [],
      deathSettled: true,
      attackPhase: 0,
    };
  }

  bone(name: string): THREE.Object3D {
    return this.bones[this.kind.frame.n(name)];
  }
  reed(name: string, n: number, axis: THREE.Vector3, soft = 0.6): Reed {
    return new Reed(Array.from({ length: n }, (_, i) => this.bone(`${name}_${i}`)), axis, soft);
  }

  set visible(on: boolean) {
    for (const m of this.meshes) m.mesh.visible = on;
  }

  /** Breath, light, hits and dying: the same for all of them. `shine`: how strongly it glows. */
  live(dt: number, p: RootedPose, shine: number): void {
    this.time += dt * p.pace;
    const { flesh, kind } = this;
    const left = 1 - p.dead;
    flesh.uLive.value.set(this.time * kind.breath * Math.PI * 2, left, this.time * 2.4, 0.15 + 0.85 * left);
    flesh.uGlow.value.copy(this.glow).multiplyScalar(shine * left * left);
    flesh.uDeep.value.copy(this.deep).lerp(at2.setRGB(GREY.r, GREY.g, GREY.b), p.dead * 0.75);
    for (const m of this.worn) {
      m.emissive.setHex(p.tint);
      m.emissiveIntensity = p.flash * 2.2;
    }
    if (beastEye.x !== beastEye.x) return;
    const d = at.setFromMatrixPosition(this.root.matrixWorld).distanceTo(beastEye) / Math.max(0.3, this.root.scale.y);
    const near = d < kind.farFrom * (this.near ? 1.06 : 0.94);
    if (near === this.near) return;
    this.near = near;
    for (const m of this.meshes) m.mesh.geometry = near ? m.geo.near : m.geo.far;
  }
}
const at2 = new THREE.Color();

const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();

/** Bones one after the other, each on the one before: a petal, a feeler, a finger */
export class Reed {
  private readonly curl: Spring[];
  private readonly side: Spring[];
  private readonly across: THREE.Vector3;

  /** `axis` is what it curls about: a positive turn about it is a positive curl. `soft`: how much slower its tip is than its root. */
  constructor(private readonly bones: THREE.Object3D[], private readonly axis: THREE.Vector3, private readonly soft: number) {
    this.curl = bones.map(() => new Spring());
    this.side = bones.map(() => new Spring());
    this.across = new THREE.Vector3(0, 1, 0).addScaledVector(axis, -axis.y).normalize().cross(axis).normalize();
  }

  /** What each joint would like: radians of curl and of leaning over sideways */
  to(dt: number, hz: number, firm: number, curl: (i: number, t: number) => number, side?: (i: number, t: number) => number): void {
    const n = this.bones.length;
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0;
      const quick = hz * (1 - this.soft * t);
      qa.setFromAxisAngle(this.axis, this.curl[i].to(curl(i, t), quick, firm, dt));
      if (side) qa.multiply(qb.setFromAxisAngle(this.across, this.side[i].to(side(i, t), quick, firm, dt)));
      this.bones[i].quaternion.copy(qa);
    }
  }
}

const vx = new THREE.Vector3();
const vy = new THREE.Vector3();
const vz = new THREE.Vector3();
const va = new THREE.Vector3();
const basis = new THREE.Matrix4();

/** Bones on a curve that five points pull at, drawn along +Y. All of them are children of the body. */
export class Stem {
  /** The points as they are, and how fast they go */
  readonly points: THREE.Vector3[];
  private readonly speed: THREE.Vector3[];
  /** What counts as sideways to it */
  readonly side = new THREE.Vector3(1, 0, 0);
  /** A wave that runs out along it: metres at the tip, waves from end to end, turns a second */
  readonly wave = { deep: 0, many: 1.1, hz: 0.4 };
  private t = Math.random() * 9;
  /** How high its middle leaps when it has come down hard, in metres; lying there, it drags its tip about half as far */
  leap = 0;
  private since = 9;
  private lies = 0;
  private floored = false;

  constructor(private readonly bones: THREE.Object3D[], private readonly length: number, from: readonly V3[]) {
    this.points = from.map((p) => new THREE.Vector3(...p));
    this.speed = from.map(() => new THREE.Vector3());
  }

  /** At once, without a swing */
  reset(to: readonly V3[]): void {
    to.forEach((p, i) => (this.points[i].set(...p), this.speed[i].set(0, 0, 0)));
  }

  /** `quick`: about how many times a second it could get there; the tip is slower and swings further. `firm` 1 does not overshoot. */
  lean(dt: number, to: readonly V3[], quick: number, firm = 0.55, loose = 0.35): void {
    this.t += dt;
    this.since += dt;
    this.lies += ((this.floored ? 1 : 0) - this.lies) * (1 - Math.exp(-dt * (this.floored ? 2 : 9)));
    this.floored = false;
    for (let i = 0; i < 5; i++) {
      const w = quick * (1 - (loose * i) / 4) * Math.PI * 2;
      const z = firm * (1 - 0.25 * (i / 4));
      const f = 1 + 2 * dt * z * w;
      const k = 1 / (f + dt * dt * w * w);
      const p = this.points[i];
      const v = this.speed[i];
      for (let c = 0; c < 3; c++) {
        const x = p.getComponent(c);
        const goal = to[i][c];
        const s = v.getComponent(c);
        p.setComponent(c, (f * x + dt * s + dt * dt * w * w * goal) * k);
        v.setComponent(c, (s + dt * w * w * (goal - x)) * k);
      }
    }
  }

  /** A point of it that may not go lower than `y`: it comes down on the deck there, and bounces a little */
  land(i: number, y: number): void {
    const p = this.points[i];
    this.floored = true;
    if (p.y >= y) return;
    p.y = y;
    const v = this.speed[i];
    if (v.y < -4 && this.since > 1) this.since = 0;
    v.y = Math.abs(v.y) * 0.22;
  }

  at(t: number, out: THREE.Vector3): THREE.Vector3 {
    const s = 1 - t;
    const p = this.points;
    out.set(0, 0, 0).addScaledVector(p[0], s ** 4).addScaledVector(p[1], 4 * s ** 3 * t).addScaledVector(p[2], 6 * s * s * t * t).addScaledVector(p[3], 4 * s * t ** 3).addScaledVector(p[4], t ** 4);
    const { deep, many, hz } = this.wave;
    if (deep) {
      const a = (this.t * hz - t * many) * Math.PI * 2;
      const far = deep * t * t * (1.2 - 0.2 * t);
      out.addScaledVector(this.side, Math.sin(a) * far);
      out.y += Math.cos(a * 0.8 + 1) * far * 0.35;
    }
    if (this.leap) {
      // The blow runs out along it: first the middle comes up once more, then the tip, each time lower
      const q = this.since - 0.16 * t;
      const free = Math.min(1, t * 3.2) ** 2;
      if (q > 0 && q < 1.2) out.y += this.leap * free * (1 - 0.45 * t) * Math.exp(-q * 4.2) * Math.abs(Math.sin(q * 11));
      out.addScaledVector(this.side, Math.min(0.8, this.leap * 0.55) * this.lies * t ** 3 * Math.sin(Math.max(0, this.since - 0.5) * 2.1));
    }
    return out;
  }

  along(t: number, out: THREE.Vector3): THREE.Vector3 {
    return this.at(Math.min(1, t + 0.012), out).sub(this.at(Math.max(0, t - 0.012), va)).normalize();
  }

  /** Nothing of it is to be seen */
  hide(): void {
    for (const b of this.bones) {
      b.scale.setScalar(1e-5);
      b.position.copy(this.points[0]);
    }
  }

  /** Sets the bones. Drawn out it gets thinner, pushed together thicker. */
  set(): void {
    const n = this.bones.length;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const b = this.bones[i];
      const a = Math.max(0, t - 0.5 / (n - 1));
      const e = Math.min(1, t + 0.5 / (n - 1));
      this.at(e, vy).sub(this.at(a, va));
      const long = vy.length() / ((e - a) * this.length);
      if (long > 1e-5) vy.normalize();
      else vy.set(0, 1, 0);
      vx.copy(this.side).addScaledVector(vy, -this.side.dot(vy)).normalize();
      vz.crossVectors(vx, vy);
      b.quaternion.setFromRotationMatrix(basis.makeBasis(vx, vy, vz));
      const stretch = THREE.MathUtils.clamp(long, 0.45, 1.7);
      b.scale.set(mix(1, 1 / Math.sqrt(stretch), 0.6), stretch, mix(1, 1 / Math.sqrt(stretch), 0.6));
      this.at(t, b.position);
    }
  }
}
