import * as THREE from 'three';
import { rootedRig } from '../../entities/hive';
import { type HeronArmRig, type HeronHead, HERON_DOWN, createHeronHead, prepareHeron } from '../../entities/hive/heron';
import type { V3 } from '../../entities/hive/flesh';
import { restPose } from '../../entities/hive/rooted';
import { ALIEN_SPECIES } from '../data';
import type { AlienEntity } from '../combatTypes';
import type { SiegeHost } from './host';

/**
 * What lives in the lake. It is on nobody's side: an arm comes up out of the water, hangs over somebody for as long as
 * its shadow gets darker, and falls. While it lies there it can be hurt, and then it is not seen for a good while.
 */
type ArmState =
  | 'gone'
  | 'rise'
  /** Hangs over the place, and its shadow lies there */
  | 'aim'
  | 'slam'
  | 'lie'
  | 'back'
  /** Stands up out of the water and sways */
  | 'loom';

const RISE = 1.15;
const AIM = 2.1;
/** The aim is taken this early: whoever moves after that is not there any more */
const SURE = 0.62;
const FALL = 0.2;
const LIE = 2.8;
const BACK = 1.3;
/** Seconds without the arm after it has been hurt enough */
const SULK = 38;
/** From the shoulder to what it is after */
const REACH: [number, number] = [15, 37];
/** Half the width of what it crushes */
const WIDE = 1.5;
/** Share of a hit that counts, by what it is doing */
const WORTH: Record<ArmState, number> = { gone: 0, rise: 0.4, aim: 0.45, slam: 0.45, lie: 1.35, back: 0.6, loom: 0.3 };

const V = (): THREE.Vector3 => new THREE.Vector3();

/** Points of a shadow, across and along */
const ACROSS = 5;
const LONG = 26;

/** The shadow under an arm: a strip that lies on the deck and gets darker, with the arm's own cold light round it */
class Shade {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly spots = new Float32Array(3 * ACROSS * LONG);
  private readonly there = new Float32Array(ACROSS * LONG);

  constructor(parent: THREE.Object3D) {
    const geo = new THREE.BufferGeometry();
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j < LONG; j++) for (let i = 0; i < ACROSS; i++) {
      uv.push(i / (ACROSS - 1), j / (LONG - 1));
      if (i < ACROSS - 1 && j < LONG - 1) {
        const a = j * ACROSS + i;
        index.push(a, a + ACROSS, a + 1, a + 1, a + ACROSS, a + ACROSS + 1);
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.spots, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aThere', new THREE.BufferAttribute(this.there, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      uniforms: { uNear: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'attribute float aThere; varying vec2 vUv; varying float vThere; void main(){ vUv = uv; vThere = aThere; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vThere;
        uniform float uNear, uTime;
        void main(){
          // Wide and faint while the arm is high, narrow and black when it is about to land
          float x = abs(vUv.x * 2. - 1.) * mix(1.05, 1.5, uNear);
          float ends = smoothstep(0., .22, vUv.y) * smoothstep(1., .86, vUv.y);
          float core = smoothstep(1., mix(.1, .62, uNear), x) * ends;
          float rim = exp(-pow((x - 1.) / .085, 2.)) * smoothstep(0., .12, vUv.y) * smoothstep(1., .93, vUv.y);
          float beat = .62 + .38 * sin(uTime * mix(5., 26., uNear) - vUv.y * 9.);
          float glow = rim * beat * (.16 + .7 * uNear);
          float dark = core * mix(.25, .82, uNear);
          float a = max(dark, glow * .8) * vThere;
          if (a < .004) discard;
          gl_FragColor = vec4(mix(vec3(.004, .01, .016), vec3(.22, .95, 1.25), glow / max(.001, dark + glow)), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
    parent.add(this.mesh);
  }

  /** From `at`, along `yaw`, on whatever deck is there at about the height of `y` */
  lay(host: SiegeHost, at: THREE.Vector3, yaw: number, from: number, to: number, y: number): void {
    const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
    for (let j = 0; j < LONG; j++) for (let i = 0; i < ACROSS; i++) {
      const s = (i / (ACROSS - 1) - 0.5) * 2 * (WIDE + 1);
      const l = from + ((to - from) * j) / (LONG - 1);
      const x = at.x + fx * l + fz * s;
      const z = at.z + fz * l - fx * s;
      const k = j * ACROSS + i;
      const deck = host.terrain.isWalkable(x, z);
      const h = deck ? host.terrain.treadHeightAt(x, z) : y;
      this.there[k] = deck && Math.abs(h - y) < 2.6 ? 1 : 0;
      this.spots.set([x, h + 0.07, z], k * 3);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.aThere.needsUpdate = true;
  }

  show(near: number, t: number): void {
    this.mesh.visible = near >= 0;
    this.mesh.material.uniforms.uNear.value = Math.max(0, near);
    this.mesh.material.uniforms.uTime.value = t;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

class Arm {
  a: AlienEntity | null = null;
  rig: HeronArmRig | null = null;
  state: ArmState = 'gone';
  /** Seconds until it can come again */
  sulk = 0;
  t = 0;
  /** Seconds each part takes this time */
  private aimFor = AIM;
  private lieFor = LIE;
  /** Nobody is hurt: it is after the bridge, or only stretching */
  tame = false;
  private readonly base = V();
  private readonly aim = V();
  private yaw = 0;
  private far = 18;
  private arch = 11;
  private readonly pose = restPose();
  private pale = 0;
  private wet = 0;
  /** Until the next slap of water at its foot, and how long it has been out */
  private slap = 0;
  private age = 0;
  private readonly to: V3[] = HERON_DOWN.map((p): V3 => [...p]);
  readonly shade: Shade;

  constructor(
    private readonly host: SiegeHost,
    private readonly seed: number,
    private readonly track: (arm: Arm) => THREE.Vector3 | null
  ) {
    this.shade = new Shade(host.parent);
  }

  get busy(): boolean {
    return this.state !== 'gone';
  }

  /** A body is only made when it is needed, and again if somebody has cleared the deck */
  private wake(): HeronArmRig {
    if (!this.a || this.a.dead || !this.host.aliens().includes(this.a)) {
      this.a = this.host.grow('heron', this.base.x, this.base.z);
      this.rig = rootedRig(this.a.rig) as HeronArmRig;
    }
    this.rig!.hide();
    return this.rig!;
  }

  /** Comes up at `base` and goes for `target` */
  strike(base: THREE.Vector3, target: THREE.Vector3, arch: number, opts: { tame?: boolean; aim?: number; lie?: number } = {}): void {
    this.base.copy(base);
    this.arch = arch;
    this.tame = opts.tame ?? false;
    this.aimFor = opts.aim ?? AIM;
    this.lieFor = opts.lie ?? LIE;
    this.point(target);
    this.wake();
    this.rig!.root.position.copy(base);
    this.go('rise');
  }

  /** Stands up where it is, leaning towards a point, until it is sent away */
  loom(base: THREE.Vector3, towards: THREE.Vector3): void {
    this.base.copy(base);
    this.tame = true;
    this.point(towards);
    this.wake();
    this.rig!.root.position.copy(base);
    this.go('loom');
  }

  leave(): void {
    if (this.state !== 'gone') this.go('back');
  }

  /** It has had enough */
  hurt(): void {
    this.sulk = SULK;
    this.go('back');
    if (this.a) this.a.hp = this.a.maxHp;
    this.host.sound.playLashRaise(this.base);
  }

  private point(target: THREE.Vector3): void {
    this.aim.copy(target);
    const [dx, dz] = [target.x - this.base.x, target.z - this.base.z];
    this.yaw = Math.atan2(dx, dz);
    this.far = Math.max(8, Math.hypot(dx, dz));
  }

  private go(state: ArmState): void {
    const { host, base } = this;
    if (state === 'rise' || state === 'loom') {
      host.splash(base.x, base.y, base.z, 3.2);
      host.dungeon.lake?.ring(base.x, base.z, 0.6);
      host.sound.playLashRaise(base);
    }
    if (state === 'gone') {
      host.splash(base.x, base.y, base.z, 2.4);
      this.rig?.hide();
    }
    this.state = state;
    this.t = 0;
  }

  get worth(): number {
    return WORTH[this.state];
  }

  /** Something a gun would aim at now */
  get exposed(): boolean {
    return !this.tame && (this.state === 'aim' || this.state === 'slam' || this.state === 'lie');
  }

  /** Points of the spine, in its own frame: +Z looks at what it is after */
  private shape(): { quick: number; sway: number } {
    const { to, far: D } = this;
    const h = this.aim.y - this.base.y;
    const set = (...p: V3[]): void => p.forEach((q, i) => (to[i] = q));
    switch (this.state) {
      case 'rise':
        set([0, -6, 0], [0, h + this.arch * 0.9, -2], [0, h + this.arch + 5, 0], [0, h + this.arch + 7, D * 0.24], [0, h + this.arch + 2, D * 0.42]);
        return { quick: 3.4, sway: 1.4 };
      case 'aim': {
        // Rears back before it falls
        const k = Math.min(1, this.t / this.aimFor);
        const back = Math.max(0, k - 0.72) / 0.28;
        set([0, -6, 0], [0, h + this.arch, D * 0.02 - back * 2], [0, h + this.arch + 7 + back * 2, D * 0.12 - back * 3], [0, h + this.arch + 9 + back * 3, D * 0.52 - back * 5], [0, h + this.arch + 1 + back * 7, D * 0.86 - back * 4]);
        return { quick: 3.4, sway: 1.5 * (1 - back) };
      }
      case 'slam':
      case 'lie':
        set([0, -6, 0], [0, h + this.arch, 0], [0, h + 2, D * 0.36], [0, h - 0.9, D * 0.62], [0, h + 0.4, D + 2.4]);
        return { quick: this.state === 'slam' ? 26 : 16, sway: 0.12 };
      case 'loom':
        set([0, -6, 0], [0, h + 7, -1.5], [0, h + 15, -1], [0, h + 18, 5], [0, h + 12, 10]);
        return { quick: 2.2, sway: 3 };
      case 'back':
        set([0, -14, 0], [0, h * 0.4 + 4 - this.t * 9, 1], [0, h * 0.5 + 6 - this.t * 16, 2], [0, 5 - this.t * 16, 5], [0, 1 - this.t * 14, 6]);
        return { quick: 4.4, sway: 0.4 };
      default:
        set(...HERON_DOWN.map((p): V3 => [...p]));
        return { quick: 6, sway: 0 };
    }
  }

  update(dt: number, clock: number): void {
    this.sulk = Math.max(0, this.sulk - dt);
    const { a, rig, host } = this;
    if (this.state === 'gone' || !a || !rig) {
      this.shade.show(-1, clock);
      return;
    }
    const p = this.pose;
    const cold = a.slowTimer > 0 ? a.slowAmount : 0;
    const shocked = a.stunTimer > 0;
    this.pale = Math.max(a.flashTimer > 0 ? 1 : 0, this.pale - dt * 6);
    p.flash = Math.max(this.pale * (0.1 + 0.2 * this.worth), shocked ? 0.25 * Math.random() : 0, cold * 0.2);
    p.tint = shocked ? 0x7fd8ff : cold > 0 ? 0x9fe4ff : 0xffe2c0;
    p.pace = shocked && !this.tame ? 0.15 : 1 - cold * 0.6;
    p.health = a.hp / a.maxHp;
    const step = dt * p.pace;
    this.t += step;
    a.vel.set(0, 0, 0);
    a.launch = null;
    rig.glow = this.state === 'aim' ? 1.4 + 2.4 * Math.min(1, this.t / this.aimFor) : this.state === 'lie' ? 0.5 : 1;

    if (this.state === 'rise' && this.t > RISE) {
      this.go('aim');
      if (!this.tame) host.sound.playLashRaise(this.aim);
    } else if (this.state === 'aim') {
      const k = this.t / this.aimFor;
      if (!this.tame) {
        if (k < SURE) {
          const next = this.track(this);
          if (next) this.point(this.tmp.copy(this.aim).lerp(next, Math.min(1, step * 5)));
        }
        this.shade.lay(host, this.base, this.yaw, this.far * 0.55, this.far + 4.4, this.aim.y);
        this.drip(step);
      }
      if (k > 1) this.go('slam');
    } else if (this.state === 'slam' && this.t > FALL) {
      if (!this.tame) this.blow();
      this.go('lie');
    } else if (this.state === 'lie' && this.t > this.lieFor) this.go('back');
    else if (this.state === 'back' && this.t > BACK) this.go('gone');

    this.shade.show(!this.tame && this.state === 'aim' ? Math.min(1, this.t / this.aimFor) : !this.tame && this.state === 'slam' ? 1 : -1, clock);
    const { quick, sway } = this.shape();
    rig.root.rotation.y = this.yaw;
    rig.reach(step, this.to, quick, sway, this.seed);
    rig.pose(dt, p);
    rig.root.updateMatrixWorld();
    this.wade(step);
    this.offer(a, rig);
  }

  private readonly tmp = V();
  private readonly spot = V();
  private readonly best = V();

  /** It is hit wherever one aims at it: its middle, for everybody else, is the place nearest to the line of sight */
  private offer(a: AlienEntity, rig: HeronArmRig): void {
    const { from, dir } = this.host.sight();
    const [t0, t1] = this.state === 'lie' ? [0.6, 0.97] : [0.35, 0.95];
    let near = Infinity;
    for (let i = 0; i <= 9; i++) {
      rig.at(t0 + ((t1 - t0) * i) / 9, this.spot);
      const d = this.tmp.copy(this.spot).sub(from);
      const along = Math.max(0, d.dot(dir));
      const off = d.addScaledVector(dir, -along).lengthSq();
      if (off < near) {
        near = off;
        this.best.copy(this.spot);
      }
    }
    a.pos.copy(this.best);
    a.aimAt = 0;
    a.hoverY = 0;
  }

  /** The lake closes round its foot: it foams there and slaps, and water runs down it for as long as it is fresh out */
  private wade(dt: number): void {
    const { host, base, state } = this;
    this.age = state === 'rise' ? this.t : this.age + dt;
    this.slap -= dt;
    if (this.slap > 0) return;
    const wild = state === 'rise' || state === 'back' || state === 'slam';
    this.slap = wild ? 0.05 : 0.14;
    const a = Math.random() * Math.PI * 2;
    const r = 1.5 + Math.random() * 0.5;
    const [x, z] = [base.x + Math.sin(a) * r, base.z + Math.cos(a) * r];
    host.dungeon.lake?.stir(x, z, 0.9, wild ? 0.1 : 0.05, wild ? 0.9 : 0.5);
    host.burst(x, base.y + 0.1, z, wild ? 2 : 1, '#d6eef2', wild ? 2.6 : 1.1);
    if (Math.random() * 2.6 < this.age) return;
    this.rig!.at(0.25 + Math.random() * 0.6, this.spot);
    host.burst(this.spot.x, this.spot.y - 0.6, this.spot.z, 2, '#9fd8e8', 0.8);
  }

  /** Lake water runs off it on to the place it is after */
  private drip(dt: number): void {
    this.wet -= dt;
    if (this.wet > 0) return;
    this.wet = 0.07;
    this.rig!.at(0.6 + Math.random() * 0.4, this.spot);
    this.host.burst(this.spot.x, this.spot.y, this.spot.z, 1, '#9fd8e8', 1.4);
    if (Math.random() < 0.3) this.host.burst(this.aim.x + (Math.random() - 0.5) * 3, this.aim.y + 0.1, this.aim.z + (Math.random() - 0.5) * 3, 2, '#cfeef6', 2.2);
  }

  private blow(): void {
    const { host, base, aim, yaw, far } = this;
    const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
    const under = (x: number, y: number, z: number, r: number): number => {
      const along = (x - base.x) * fx + (z - base.z) * fz;
      const side = (x - base.x) * fz - (z - base.z) * fx;
      return along > far * 0.58 && along < far + 3 + r && Math.abs(side) < WIDE + r && Math.abs(y - aim.y) < 2.6 ? (side >= 0 ? 1 : -1) : 0;
    };
    host.sound.playLashSlam(aim);
    host.sound.playExplosion(aim, 0.7);
    host.shake(1.5, aim.x, aim.z);
    for (let l = far * 0.62; l < far + 3; l += 1.7) {
      const [x, z] = [base.x + fx * l, base.z + fz * l];
      if (!host.terrain.isWalkable(x, z)) continue;
      const y = host.terrain.heightAt(x, z);
      host.puff(x, y + 0.3, z, 3, '#8d8576', 2.3, 1.1);
      host.burst(x, y + 0.3, z, 5, '#bfe6f0', 6);
      if (Math.round(l) % 3 === 0) host.ring(x, y + 0.15, z, 4, '#bfe6f0', 0.4);
    }
    const p = host.player;
    const hit = host.playerDown() ? 0 : under(p.x, p.y, p.z, 0.45);
    if (hit) host.hurtPlayer(34, fz * hit * 16 + fx * 4, -fx * hit * 16 + fz * 4, 7);
    for (const t of [...host.towers()]) if (t.mountKind === 'floor' && under(t.pos.x, t.pos.y, t.pos.z, 0.7)) host.hurtTower(t, 130);
    for (const o of host.aliens()) {
      if (o.dead || ALIEN_SPECIES[o.species].rooted || o.flying) continue;
      const s = under(o.pos.x, o.pos.y, o.pos.z, o.radius);
      if (s) host.throwAlien(o, 420, fz * s + fx * 0.3, -fx * s + fz * 0.3, 11, 8);
    }
  }

  dispose(): void {
    this.shade.dispose();
  }
}

/** Its head against the size it was drawn at, and how high its eyes are then over the water */
const HEAD_SIZE = 1.65;
export const EYES = 8.4 * HEAD_SIZE;
/** How the two things hang on its head that it has picked up in two hundred years, and their size */
const TANGLED: Array<{ turn: V3; size: number }> = [
  { turn: [0.42, -0.5, -0.26], size: 1.7 },
  { turn: [0.55, 0.15, 0.5], size: 1.6 },
];

/** Tiles between the middle of the hill and where its head comes up, and on which side */
export interface HeronPlace {
  mid: [number, number];
  /** Where the head comes up, world metres */
  head: [number, number];
}

export class Heron {
  private readonly arms: Arm[];
  private head: HeronHead | null = null;
  /** The head as something one can shoot at. It does not mind much. */
  private skull: AlienEntity | null = null;
  private up = 0;
  private shut = 0;
  private flash = 0;
  private blink = 0;
  private clock = 0;
  /** Seconds until the next arm; Infinity: it is asleep */
  private wait = Infinity;
  /** Seconds between two, at least and on top of that */
  private pace: [number, number] = [14, 6];
  /** So many arms may be busy at a time */
  private many = 1;
  private stretch = 12;
  private met = false;
  private readonly look = V();
  private readonly face = V();

  constructor(
    private readonly host: SiegeHost,
    private readonly place: HeronPlace
  ) {
    // While the hill is being built, not when it first looks over the roofs
    prepareHeron();
    this.arms = Array.from({ length: 7 }, (_, i) => new Arm(host, i * 1.7 + 0.4, (arm) => this.prey.get(arm) ?? null));
  }

  private readonly prey = new Map<Arm, THREE.Vector3>();

  // ------------------------------------------------------------------ what the siege tells it

  /** How often it takes an interest in the hill. `[Infinity, 0]`: not at all */
  mood(pace: [number, number], many: number): void {
    if (pace[0] === this.pace[0] && many === this.many) return;
    this.pace = pace;
    this.many = many;
    this.wait = Number.isFinite(pace[0]) ? pace[0] * 0.6 : Infinity;
  }

  /** 0 its head is under water, 1 it looks over the roofs */
  rise(up: number, atOnce = false): void {
    if (up > 0 && !this.head) this.show();
    if (up > 0 && this.up === 0) {
      const [x, z] = this.place.head;
      this.host.dungeon.lake?.ring(x, z, 1.8);
      if (!atOnce) {
        this.host.sound.playCineSting('roar', true);
        this.host.splash(x, this.level, z, 5);
      }
    }
    this.up = up;
    if (atOnce) for (let i = 0; i < 40; i++) this.head?.update(0.2, up, this.face, 0, 0);
  }

  /** Something very bright shines at it */
  dazzle(k: number): void {
    this.flash = k;
    this.shut = k > 0 ? 1 : 0;
  }

  /** Every arm back into the water */
  leave(): void {
    for (const a of this.arms) a.leave();
  }

  /** At once, before a wave begins again */
  still(): void {
    for (const a of this.arms) {
      if (a.busy) a.leave();
      a.sulk = 0;
    }
    this.shut = this.flash = this.up = 0;
  }

  /** Four arms take a bridge between them: `a` and `b` are its ends, the blow falls after `fall` seconds */
  take(a: THREE.Vector3, b: THREE.Vector3, fall: number): void {
    const run = this.look.copy(b).sub(a).setY(0);
    const len = run.length() || 1;
    const [dx, dz] = [run.x / len, run.z / len];
    [0.18, 0.42, 0.62, 0.88].forEach((k, i) => {
      const s = i % 2 ? 1 : -1;
      const on = V().copy(a).lerp(b, k).setY(a.y - 0.4);
      const out = 11 + (i % 3) * 2;
      const base = V().set(on.x - dz * s * out + dx * (i - 1.5), this.level, on.z + dx * s * out + dz * (i - 1.5));
      this.arms[i].strike(base, on.addScaledVector(V().set(-dz * s, 0, dx * s), -4), 12 + (i % 2) * 2, { tame: true, aim: fall - RISE - FALL, lie: 1.1 });
    });
  }

  /** So many of them stand round the hill and wait */
  surround(spots: Array<[number, number]>, towards: [number, number], y: number): void {
    const to = V().set(towards[0], y, towards[1]);
    spots.forEach(([x, z], i) => {
      const arm = this.arms[this.arms.length - 1 - i];
      if (arm && !arm.busy) arm.loom(V().set(x, this.level, z), to);
    });
  }

  private get level(): number {
    return this.host.dungeon.lake?.level ?? 0;
  }

  private show(): void {
    this.head = createHeronHead(this.host.tex);
    const { root } = this.head;
    const [x, z] = this.place.head;
    root.position.set(x, this.level, z);
    root.scale.setScalar(HEAD_SIZE);
    root.rotation.y = Math.atan2(this.place.mid[0] - x, this.place.mid[1] - z);
    this.host.parent.add(root);
    for (const [i, hook] of this.head.hooks.entries()) {
      const o = this.host.dungeon.puppets.get(`catch_${i}`);
      if (!o) continue;
      const { turn, size } = TANGLED[i];
      o.position.set(0, 0, 0);
      o.rotation.set(...turn);
      o.scale.setScalar(size);
      hook.add(o);
    }
    root.updateMatrixWorld();
    this.face.set(0, 9, 5).applyMatrix4(root.matrixWorld);
  }

  // ------------------------------------------------------------------ the clock

  update(dt: number): void {
    this.clock += dt;
    for (const a of this.arms) a.update(dt, this.clock);
    if (this.host.fighting() && !this.host.filming()) {
      this.wait -= dt;
      if (this.wait <= 0) {
        const busy = this.arms.filter((a) => a.busy && !a.tame).length;
        this.wait = busy < this.many && this.reach() ? this.pace[0] + Math.random() * this.pace[1] : 1;
      }
    }
    if (!this.head) return;
    this.head.root.position.y = this.level;
    this.look.copy(this.host.player);
    this.look.y += 1.4;
    this.blink = Math.max(0, this.blink - dt);
    this.head.update(dt, this.up, this.look, Math.max(this.shut, this.blink > 0 ? 1 : 0), this.flash);
    this.watch();
  }

  /** Its head is there to be shot at, for as long as it looks */
  private watch(): void {
    const { host } = this;
    if (this.up === 0) {
      if (this.skull) this.skull.opacity = 1;
      return;
    }
    if (!this.skull || !host.aliens().includes(this.skull)) {
      this.skull = host.grow('heron', this.face.x, this.face.z);
      (rootedRig(this.skull.rig) as HeronArmRig).hide();
      this.skull.radius = 8;
    }
    const s = this.skull;
    s.pos.copy(this.face);
    s.aimAt = 0;
    s.hp = s.maxHp;
    if (s.flashTimer > 0.05) this.blink = 0.7;
  }

  /** One arm goes for somebody */
  private reach(): boolean {
    const arm = this.arms.find((a) => !a.busy && a.sulk <= 0);
    const prey = this.choose();
    if (!arm || !prey) return false;
    const from = this.shoulder(prey);
    if (!from) return false;
    this.prey.set(arm, prey);
    arm.strike(from.base, prey, from.arch);
    if (!this.met) {
      this.met = true;
      this.host.banner('Get out from under the shadow', '#8fe8ff');
      this.host.say('siege_arm');
    }
    return true;
  }

  /** Whoever is on shift more often than not, or wherever there is a crowd. It does not care whose. */
  private choose(): THREE.Vector3 | null {
    const { host } = this;
    if (!host.playerDown() && Math.random() < 0.6 && this.shoulder(host.player)) return host.player;
    let best: AlienEntity | null = null;
    let most = 0;
    const walkers = host.aliens().filter((a) => !a.dead && !a.flying && !ALIEN_SPECIES[a.species].rooted);
    for (const a of walkers) {
      const n = walkers.reduce((k, o) => k + (Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z) < 5 ? 1 : 0), Math.random() * 2);
      if (n > most) {
        most = n;
        best = a;
      }
    }
    if (best) return best.pos;
    return host.playerDown() ? null : host.player;
  }

  /** A place in the water from which it gets there without a house in the way */
  private shoulder(p: THREE.Vector3): { base: THREE.Vector3; arch: number } | null {
    const { terrain } = this.host;
    const [mx, mz] = this.place.mid;
    const out = Math.atan2(p.z - mz, p.x - mx);
    let best: { base: THREE.Vector3; arch: number } | null = null;
    let least = Infinity;
    for (let i = 0; i < 15; i++) {
      const a = out + (((i + 1) >> 1) * (i % 2 ? 1 : -1) * Math.PI) / 14 + (Math.random() - 0.5) * 0.12;
      const [ux, uz] = [Math.cos(a), Math.sin(a)];
      let d = REACH[0];
      while (d < REACH[1] && !(terrain.kindAt(p.x + ux * d, p.z + uz * d) === 'pit' && terrain.kindAt(p.x + ux * (d + 2.4), p.z + uz * (d + 2.4)) === 'pit')) d += 1.6;
      if (d >= REACH[1]) continue;
      d += 1.6;
      let over = 0;
      for (let l = 3; l < d - 1; l += 1.6) {
        const [x, z] = [p.x + ux * l, p.z + uz * l];
        // What stands close to its end counts for more: it has to come down there
        if (terrain.kindAt(x, z) === 'solid') over = Math.max(over, terrain.heightAt(x, z) + 3 - p.y + Math.max(0, 9 - l) * 1.6);
      }
      const cost = over * 2.4 + d * 0.5 + Math.abs(a - out) * 3;
      if (cost < least) {
        least = cost;
        best = { base: V().set(p.x + ux * d, this.level, p.z + uz * d), arch: 11 + Math.max(0, over - 3) * 1.6 };
      }
    }
    return best;
  }

  /** Between two storms: an arm far out in the lake, that only stretches */
  yawn(dt: number, spots: Array<[number, number]>): void {
    this.stretch -= dt;
    if (this.stretch > 0) return;
    this.stretch = 24 + Math.random() * 22;
    const arm = this.arms.find((a) => !a.busy);
    if (!arm || spots.length === 0) return;
    const [x, z] = spots[Math.floor(Math.random() * spots.length)];
    const a = Math.random() * Math.PI * 2;
    arm.strike(V().set(x, this.level, z), V().set(x + Math.cos(a) * 16, this.level - 1.5, z + Math.sin(a) * 16), 5, { tame: true, aim: 3.2, lie: 0.2 });
  }

  // ------------------------------------------------------------------ for whoever shoots at it

  private armOf(a: AlienEntity): Arm | null {
    return this.arms.find((x) => x.a === a) ?? null;
  }

  worth(a: AlienEntity): number {
    return a === this.skull ? 0.03 : (this.armOf(a)?.worth ?? 0);
  }

  exposed(a: AlienEntity): boolean {
    return this.armOf(a)?.exposed ?? false;
  }

  strikeDown(a: AlienEntity): 'spared' | 'sent' {
    const arm = this.armOf(a);
    if (!arm) return 'spared';
    arm.hurt();
    this.host.sew('heron');
    const { x, y, z } = a.pos;
    this.host.burst(x, y + 0.5, z, 30, '#7fd8f0', 10);
    this.host.stain(x, z, '#16323c', 2.4);
    return 'sent';
  }

  dispose(): void {
    for (const a of this.arms) a.dispose();
    // Those two belong to the map
    for (const hook of this.head?.hooks ?? []) hook.clear();
    this.head?.root.removeFromParent();
    this.head?.dispose();
  }
}
