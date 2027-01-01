import * as THREE from 'three';
import type { AlienAnimState } from '../../types';
import type { AlienTacticalPose, AlienVisualRig, LimbRig } from '../aliens';
import { createDrawUniforms, makeDrawable } from '../alienDraw';
import { fleshUniforms, HairMaterial, rimStatus, SkinMaterial, skinShadow, swayFur, type FleshUniforms } from './hide';
import type { ChainPlan, Kind, LegPlan } from './kind';
import { clamp01, drift, mix, smoothstep } from './noise';

/**
 * Everything that moves a beast. Nothing here runs on a clock of its own:
 * - a foot stands still on the deck until the body has gone on far enough, then it swings to where it will be needed, and
 *   the leg is bent to reach it;
 * - the body hangs between the feet on springs, so it dips where a foot is missing and lags when it starts or stops;
 * - what is soft or long (sacs, heads, tails, feelers) follows the body on springs or chains of its own.
 * A species says in `move` what its own parts would like to do, and everything else comes out of that.
 */

/** Where the picture is taken from: whatever is far from it is drawn coarser */
const eye = new THREE.Vector3(NaN, 0, 0);
export const beastEye: Readonly<THREE.Vector3> = eye;
export const setBeastEye = (at: THREE.Vector3): void => void eye.copy(at);

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const v4 = new THREE.Vector3();
const v5 = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const q3 = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');

const TAU = Math.PI * 2;
const TRAIL = 32;
const ANKLE = 0.85;
const part = (x: number): number => x - Math.floor(x);

/** A spring that cannot blow up, whatever the frame rate. `hz` is how quick it is, `firm` 1 does not overshoot. */
export class Spring {
  x = 0;
  v = 0;
  to(goal: number, hz: number, firm: number, dt: number): number {
    const w = hz * TAU;
    const f = 1 + 2 * dt * firm * w;
    const oo = w * w;
    const hoo = dt * oo;
    const hhoo = dt * hoo;
    const k = 1 / (f + hhoo);
    const x = this.x;
    this.x = (f * x + dt * this.v + hhoo * goal) * k;
    this.v = (this.v + hoo * (goal - x)) * k;
    return this.x;
  }
  reset(x = 0): void {
    this.x = x;
    this.v = 0;
  }
}

interface Foot {
  plan: LegPlan;
  upper: THREE.Object3D;
  lower: THREE.Object3D;
  foot?: THREE.Object3D;
  hip: THREE.Vector3;
  l1: number;
  l2: number;
  /** At rest: along the thigh, along the shin, from hip to ankle, and where the knee points */
  thigh: THREE.Vector3;
  shin: THREE.Vector3;
  reach: THREE.Vector3;
  knee: THREE.Vector3;
  /** From the sole to the ankle, and the way from the sole to the hip */
  sole: THREE.Vector3;
  stand: THREE.Vector3;
  swinging: boolean;
  s: number;
  long: number;
  was: number;
  /** Where the sole is: in the space the whole alien stands in while it is down, else relative to the alien */
  down: THREE.Vector3;
  here: THREE.Vector3;
  from: THREE.Vector3;
  jx: number;
  jz: number;
  /** How high above the floor, of its full lift */
  high: number;
  /** Seconds since it was put down */
  rest: number;
  pitch: number;
  /** Held out for something other than walking: where, and how much of it */
  claim: THREE.Vector3;
  claimed: number;
  /** Was claimed in the last picture */
  held?: boolean;
}

interface Chain {
  plan: ChainPlan;
  bones: THREE.Object3D[];
  /** n + 1 points: the joints and the tip */
  pos: THREE.Vector3[];
  was: THREE.Vector3[];
  rest: THREE.Vector3[];
  len: number[];
  dir: THREE.Vector3[];
  /** How far the whole of it turns from its shape at rest, by stretch: x, y and z in radians. Set by the species. */
  bend: THREE.Vector3[];
  /** The foot it stands on, if it is one that walks */
  foot?: Foot;
  /** How much quicker than usual it does what `bend` says: for a blow. Set by the species. */
  haste: number;
  /** How much longer than at rest it is: flesh that is flung out stretches. Set by the species. */
  long: number;
}

export interface Feel {
  crouch: number;
  lean: number;
  pitch: number;
  crush: number;
  recover: number;
  burn: number;
  shock: number;
  hitPitch: number;
  hitRoll: number;
  slow: number;
}

export class Beast {
  readonly kind: Kind;
  readonly rig: AlienVisualRig;
  readonly bones: THREE.Object3D[];
  readonly flesh: FleshUniforms;
  readonly skeleton: THREE.Skeleton;
  private readonly meshes: Array<{ mesh: THREE.SkinnedMesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry }> = [];
  private readonly feet: Foot[] = [];
  private readonly chains: Chain[] = [];
  /** Three turns for each bone */
  private readonly turns: Spring[] = [];
  /** and three sizes, less one, for those that swell */
  private readonly sizes = new Map<number, [Spring, Spring, Spring]>();
  private readonly hang = [new Spring(), new Spring(), new Spring()];
  private readonly tilt = [new Spring(), new Spring(), new Spring()];
  private readonly slosh = [new Spring(), new Spring(), new Spring()];
  /** How full its sacs are, where 1 is how full they usually are */
  full = 1;
  readonly seed = Math.floor(Math.random() * 1e6);

  /** Seconds, at the pace it lives at: slower when it is cold */
  time = Math.random() * 50;
  /** How much it walks, attacks: 0 to 1, never a jump */
  walk = 0;
  rage = 0;
  /** Draws back (below 0, as far as `blow.deep`), strikes (1), recovers */
  strike = 0;
  /** How far it has drawn back, and how far it is in its blow: 0 to 1 */
  drawn = 0;
  blow = 0;
  /** What `strike` was a moment ago: for a second arm that follows the first */
  strikeAgo(seconds: number): number {
    return this.trail[Math.min(TRAIL - 1, Math.round(seconds * 60))];
  }
  private readonly trail = new Array<number>(TRAIL).fill(0);
  private trailT = 0;
  /** The blow has landed, and it pulls itself together again */
  get done(): boolean {
    return this.part === 'back';
  }
  /** From the moment it begins to draw back (0) until the blow lands (1) */
  charge = 0;
  /** True in the one picture in which the blow lands */
  struck = false;
  /** Which way it strikes, and which of its ways */
  strikeSide = 1;
  strikeKind = 0;
  private nextSide = 1;
  /** Chosen while the last one still swings back. The bench sets it */
  nextKind = 0;
  private part: 'rest' | 'draw' | 'hit' | 'hold' | 'back' = 'rest';
  private partT = 0;
  private partLong = 1;
  private partFrom = 0;
  private nextStrike = 0;
  private wasAttacking = false;
  /** How brightly it glows: it flares up as it breathes in, as it puts a foot down and before it strikes */
  ember = 1;
  private stamp = 0;
  /** What is left of its light once it is dead: 1 while it lives */
  private spark = 1;
  /** Steps, in cycles */
  stepT = Math.random();
  /** Metres a second, in its own directions */
  readonly vel = new THREE.Vector3();
  /** How it is pushed about: what trails goes the other way */
  readonly push = new THREE.Vector3();
  /** Radians a second */
  spin = 0;
  /** What the engine asks of it in this picture */
  tac: AlienTacticalPose | undefined;
  /** How hard a cramp has it right now, 0 to 1 */
  cramp = 0;
  readonly feel: Feel = { crouch: 0, lean: 0, pitch: 0, crush: 0, recover: 0, burn: 0, shock: 0, hitPitch: 0, hitRoll: 0, slow: 0 };
  /** What the species asks of its body on top of everything else: metres and radians, set in `move` */
  readonly ask = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  breathT = Math.random() * TAU;
  breathDepth = 1;
  waveT = Math.random() * TAU;
  waveRate = 4;
  waveDepth = 1;
  private readonly was = new THREE.Vector3();
  private wasYaw = 0;
  private fresh = true;
  private readonly lastVel = new THREE.Vector3();
  private air = 0;
  private near = true;
  /** The bones that fall when it dies, how they were turned one picture ago, and how fast they still turn once it is dead */
  private readonly loose: Array<{ bone: number; was: THREE.Quaternion; fling: THREE.Vector3 }> = [];
  private readonly still = new Set<number>();
  private living = false;
  /** How fast anything that hangs on a dead body may still go, and how fast the fastest of it goes: metres a second */
  private freely = 14;
  private fastest = 0;
  private lastDt = 1 / 60;

  constructor(kind: Kind) {
    this.kind = kind;
    for (const l of kind.legs) {
      this.still.add(l.upper).add(l.lower);
      if (l.foot !== undefined) this.still.add(l.foot);
    }
    for (const b of kind.trunk ?? []) this.still.add(b);
    for (const a of kind.arms) this.still.add(a.upper).add(a.lower);
    if (kind.head !== undefined) this.still.add(kind.head);
    for (const bone of this.still) this.loose.push({ bone, was: new THREE.Quaternion(), fling: new THREE.Vector3() });
    for (const c of kind.chains) for (const b of c.bones) this.still.add(b);
    const { frame } = kind;
    const draw = createDrawUniforms();
    const flesh = (this.flesh = fleshUniforms(kind.complexion));
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.rotation.order = 'YXZ';
    body.position.y = kind.baseY;
    root.add(body);
    this.bones = frame.names.map((name, i) => {
      if (i === 0) return body;
      const b = new THREE.Bone();
      b.name = name;
      return b;
    });
    for (let i = 1; i < this.bones.length; i++) {
      const p = frame.parents[i];
      this.bones[i].position.copy(frame.at[i]).sub(frame.at[p]);
      this.bones[p].add(this.bones[i]);
      for (let c = 0; c < 3; c++) this.turns[i * 3 + c] = new Spring();
    }
    const inverses = frame.at.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    this.skeleton = new THREE.Skeleton(this.bones as THREE.Bone[], inverses);

    const skinMat = new SkinMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.6, metalness: 0, clearcoat: 1, clearcoatRoughness: kind.coatRough }).dress(flesh, draw);
    const shadowMat = skinShadow(flesh, draw);
    /** Never drawn: whoever changes the glow of an alien changes it here */
    const glow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: kind.glow, emissiveIntensity: kind.shine });
    const owned: THREE.Material[] = [skinMat, shadowMat, glow];
    const wear = (geo: { near: THREE.BufferGeometry; far: THREE.BufferGeometry }, mat: THREE.Material, shadow: THREE.Material | null): void => {
      const mesh = new THREE.SkinnedMesh(geo.near, mat);
      mesh.bind(this.skeleton, new THREE.Matrix4());
      mesh.castShadow = Boolean(shadow);
      mesh.receiveShadow = true;
      if (shadow) mesh.customDepthMaterial = shadow;
      // Roomy bounds that were made with the species: the library would work them out from every vertex
      mesh.boundingBox = geo.near.boundingBox!;
      mesh.boundingSphere = geo.near.boundingSphere!;
      body.add(mesh);
      this.meshes.push({ mesh, ...geo });
    };
    if (kind.skin) wear(kind.skin, skinMat, shadowMat);
    const statusMats: AlienVisualRig['statusMats'] = kind.skin ? [{ mat: skinMat, baseColor: new THREE.Color(0), baseIntensity: 0 }] : [];
    const emissiveMats: AlienVisualRig['emissiveMats'] = kind.skin ? [{ mat: glow, baseIntensity: kind.shine }] : [];
    if (kind.coat) {
      const hair = new HairMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.78, metalness: 0, side: THREE.DoubleSide }).dress(flesh, draw);
      wear(kind.coat, hair, null);
      owned.push(hair);
      statusMats.push({ mat: hair as unknown as THREE.MeshStandardMaterial, baseColor: new THREE.Color(0), baseIntensity: 0 });
    }
    if (kind.veil) {
      const clear = new SkinMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }).clear().dress(flesh, draw);
      wear(kind.veil, clear, null);
      owned.push(clear);
      statusMats.push({ mat: clear, baseColor: new THREE.Color(0), baseIntensity: 0 });
    }
    if (kind.wear) {
      const plain = makeDrawable(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), draw);
      owned.push(plain);
      for (const g of kind.wear) {
        const mat = makeDrawable(g.mat.clone(), draw) as THREE.MeshPhysicalMaterial;
        if (g.fur) swayFur(mat, flesh);
        if (g.status) rimStatus(mat);
        const depth = g.depth ? makeDrawable(g.depth.clone(), draw) : plain;
        owned.push(mat);
        if (g.depth) owned.push(depth);
        wear(g.geo, mat, g.cast ? depth : null);
        const { mesh } = this.meshes[this.meshes.length - 1];
        if (g.name) mesh.name = g.name;
        if (g.glows) emissiveMats.push({ mat, baseIntensity: g.glows });
        if (g.status) statusMats.push({ mat, baseColor: mat.emissive.clone(), baseIntensity: 0 });
      }
    }
    this.meshes[0].mesh.onBeforeRender = () => void flesh.uGlow.value.copy(glow.emissive).multiplyScalar(glow.emissiveIntensity * this.spark);

    const limb = (upper: number, lower: number, tip: THREE.Vector3, side: number, radius: number): LimbRig => ({
      pivot: this.bones[upper],
      lowerPivot: this.bones[lower],
      upperRestVec: frame.at[lower].clone().sub(frame.at[upper]),
      lowerRestVec: tip.clone().sub(frame.at[lower]),
      limbRadius: radius,
      side,
    });
    this.rig = {
      root,
      body,
      head: kind.head !== undefined ? this.bones[kind.head] : undefined,
      headTipLocal: kind.headTip?.clone(),
      legs: kind.legs.filter((l) => !l.arm && !l.chain).map((l) => limb(l.upper, l.lower, l.ankle, l.side, l.radius)),
      arms: [...kind.legs.filter((l) => l.arm).map((l) => limb(l.upper, l.lower, l.ankle, l.side, l.radius)), ...kind.arms.map((a) => limb(a.upper, a.lower, a.tip, a.side, a.radius))],
      beast: this,
      ragdollBodySpheres: kind.spheres,
      emissiveMats,
      statusMats,
      clonedMaterials: owned,
      draw,
      species: kind.species,
      baseY: kind.baseY,
      hitFlash: 0,
      deathTime: 0,
      deathVariant: 0,
      deathFlipSign: 1,
      deathDuration: 1.4,
      deathGroundY: 0,
      deathSupportPoints: kind.support,
      deathSettled: false,
      attackPhase: 0,
    };

    for (const plan of kind.legs) {
      const hip = frame.at[plan.upper];
      if (plan.chain) {
        const none = new THREE.Vector3(0, 1, 0);
        this.feet.push({
          plan, upper: body, lower: body, hip, l1: 1, l2: 1, thigh: none, shin: none, reach: none, knee: none, sole: new THREE.Vector3(), stand: none,
          swinging: false, s: 0, long: 0.2, was: 0, down: new THREE.Vector3(), here: plan.toe.clone(), from: new THREE.Vector3(), jx: 0, jz: 0, high: 0, rest: 9, pitch: 0, claim: new THREE.Vector3(), claimed: 0,
        });
        continue;
      }
      const knee = frame.at[plan.lower];
      const thigh = knee.clone().sub(hip);
      const shin = plan.ankle.clone().sub(knee);
      const reach = plan.ankle.clone().sub(hip);
      const along = reach.clone().normalize();
      const out = thigh.clone().addScaledVector(along, -thigh.dot(along)).normalize();
      this.feet.push({
        plan, upper: this.bones[plan.upper], lower: this.bones[plan.lower], foot: plan.foot !== undefined ? this.bones[plan.foot] : undefined,
        hip, l1: thigh.length(), l2: shin.length(), thigh: thigh.clone().normalize(), shin: shin.clone().normalize(), reach: along, knee: out,
        sole: plan.ankle.clone().sub(plan.toe), stand: hip.clone().setY(hip.y + kind.baseY).sub(plan.toe).normalize(), swinging: false, s: 0, long: 0.2, was: 0, down: new THREE.Vector3(), here: plan.toe.clone(), from: new THREE.Vector3(), jx: 0, jz: 0, high: 0, rest: 9, pitch: 0, claim: new THREE.Vector3(), claimed: 0,
      });
    }
    for (const plan of kind.chains) {
      const rest = [...plan.bones.map((b) => frame.at[b]), plan.tip];
      const len: number[] = [];
      const dir: THREE.Vector3[] = [];
      for (let i = 0; i < plan.bones.length; i++) {
        const d = rest[i + 1].clone().sub(rest[i]);
        len.push(d.length());
        dir.push(d.normalize());
      }
      this.chains.push({ plan, bones: plan.bones.map((b) => this.bones[b]), pos: rest.map((p) => p.clone()), was: rest.map((p) => p.clone()), rest, len, dir, bend: plan.bones.map(() => new THREE.Vector3()), haste: 1, long: 1, foot: this.feet.find((f) => f.plan.chain === plan.name) });
    }
    kind.fit?.(this);
  }

  /** The tail, tentacle or feeler of that name: what the species writes into `bend` is how it would like to curl */
  chain(name: string): Chain {
    const c = this.chains.find((k) => k.plan.name === name);
    if (!c) throw new Error(`No chain called ${name}`);
    return c;
  }

  /** Turns a bone, on its way there over a spring. Returns nothing: the bone is set. */
  turn(bone: number, x: number, y: number, z: number, hz: number, firm: number, dt: number): void {
    const at = bone * 3;
    euler.set(this.turns[at].to(x, hz, firm, dt), this.turns[at + 1].to(y, hz, firm, dt), this.turns[at + 2].to(z, hz, firm, dt), 'YXZ');
    this.bones[bone].quaternion.setFromEuler(euler);
  }
  /** Carries a bone that belongs to the body (a head, an arm) as if it hung on another one, and turns it on top of that */
  follow(bone: number, on: number, x: number, y: number, z: number, hz: number, firm: number, dt: number): void {
    const { frame } = this.kind;
    this.turn(bone, x, y, z, hz, firm, dt);
    this.stance(on, qa, v1);
    const b = this.bones[bone];
    b.position.copy(frame.at[bone]).sub(frame.at[on]).applyQuaternion(qa).add(v1);
    b.quaternion.premultiply(qa);
  }
  /** Swells or shrinks a bone over a spring: 1 is its own size */
  puff(bone: number, x: number, y: number, z: number, hz: number, firm: number, dt: number): void {
    let s = this.sizes.get(bone);
    if (!s) this.sizes.set(bone, (s = [new Spring(), new Spring(), new Spring()]));
    this.bones[bone].scale.set(1 + s[0].to(x - 1, hz, firm, dt), 1 + s[1].to(y - 1, hz, firm, dt), 1 + s[2].to(z - 1, hz, firm, dt));
  }
  /** How the body is tipped, and how fast it goes up or down */
  get pitch(): number {
    return this.rig.body.rotation.x + this.rig.root.rotation.x;
  }
  get roll(): number {
    return this.rig.body.rotation.z + this.rig.root.rotation.z;
  }
  get hangSpeed(): number {
    return this.hang[1].v;
  }
  /** A knock that the spring of a bone has to swallow, in radians a second */
  knock(bone: number, x: number, y: number, z: number): void {
    const at = bone * 3;
    this.turns[at].v += x;
    this.turns[at + 1].v += y;
    this.turns[at + 2].v += z;
  }
  /** A knock to the whole body: metres a second */
  jolt(x: number, y: number, z: number): void {
    this.hang[0].v += x;
    this.hang[1].v += y;
    this.hang[2].v += z;
  }
  /** Wanders between -1 and 1, each `channel` for itself. `pace` is how many turns a second. */
  wander(channel: number, pace: number): number {
    return drift(this.seed + channel * 131, this.time * pace);
  }
  /** How high the foot of a leg is, 0 to 1 */
  footUp(leg: number): number {
    return this.feet[leg].high;
  }

  /** Takes a foot off the floor and holds it out to a point, as far as `much` says. Say so again with every picture. */
  holdOut(leg: number, x: number, y: number, z: number, much: number): void {
    const f = this.feet[leg];
    f.claim.set(x, y, z);
    f.claimed = much;
  }

  /** Where whatever it spits or throws leaves its body, in the world */
  muzzle(out: THREE.Vector3): boolean {
    const { muzzle, frame } = this.kind;
    if (!muzzle) return false;
    this.bones[muzzle[0]].localToWorld(out.copy(muzzle[1]).sub(frame.at[muzzle[0]]));
    return true;
  }

  /** From the space the alien stands in to its own, and back */
  private into(v: THREE.Vector3): THREE.Vector3 {
    const { root } = this.rig;
    return v.sub(root.position).applyQuaternion(q1.copy(root.quaternion).invert()).divide(root.scale);
  }
  private out(v: THREE.Vector3): THREE.Vector3 {
    const { root } = this.rig;
    return v.multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
  }

  live(t: number, state: AlienAnimState, slow: number, dt: number, tac: AlienTacticalPose | undefined): void {
    const { kind, rig, feel, ask } = this;
    const { root, body } = rig;
    const pace = Math.max(0.3, 1 - slow * 0.6);
    this.time += dt * pace;
    this.spark = 1;
    this.tac = tac;
    this.living = true;
    this.lastDt = dt;
    for (const l of this.loose) l.was.copy(this.bones[l.bone].quaternion);

    // What has happened to the whole of it since the last picture
    const yaw = root.rotation.y;
    if (this.fresh || v1.subVectors(root.position, this.was).lengthSq() > 2.2) this.settle();
    const slide = v5.set(0, 0, 0);
    if (tac?.treadmill && state === 'walk') slide.set(0, 0, tac.treadmill * pace).applyQuaternion(root.quaternion);
    v1.subVectors(root.position, this.was).divideScalar(dt).add(slide);
    v1.y = 0;
    v1.applyQuaternion(q1.copy(root.quaternion).invert()).divideScalar(root.scale.z);
    this.vel.lerp(v1, 1 - Math.exp(-dt * 14));
    let turned = yaw - this.wasYaw;
    turned -= Math.round(turned / TAU) * TAU;
    this.spin += (turned / dt - this.spin) * (1 - Math.exp(-dt * 10));
    v2.subVectors(this.vel, this.lastVel).divideScalar(dt).clampLength(0, 60);
    v2.x += this.spin * this.vel.z * 0.8;
    this.push.lerp(v2, 1 - Math.exp(-dt * 9));
    this.lastVel.copy(this.vel);
    // Everything that trails goes part of the way with the body
    this.haul(slide, dt);
    this.was.copy(root.position);
    this.wasYaw = yaw;

    const ease = (from: number, to: number, hz: number): number => from + (to - from) * (1 - Math.exp(-dt * hz));
    const speed = Math.hypot(this.vel.x, this.vel.z);
    this.walk = ease(this.walk, clamp01(speed / 0.7), 7);
    const attacking = state === 'attack';
    this.rage = ease(this.rage, attacking ? 1 : 0, attacking ? 16 : 3.5);
    this.strikes(attacking, dt);
    feel.crouch = tac?.crouch ?? 0;
    feel.lean = tac?.lean ?? 0;
    feel.pitch = tac?.pitchOffset ?? 0;
    feel.crush = clamp01(tac?.crushAmount ?? 0);
    feel.recover = clamp01(tac?.recoverAmount ?? 0);
    feel.burn = ease(feel.burn, clamp01(tac?.burnWrithe ?? 0), 8);
    feel.shock = ease(feel.shock, clamp01(tac?.electrocute ?? (state === 'stun' ? 1 : 0)), 20);
    feel.hitPitch = (tac?.hitPitch ?? 0) - (state === 'hit' ? Math.max(0, Math.sin(t * 9.5)) * 0.28 : 0);
    feel.hitRoll = tac?.hitRoll ?? 0;
    feel.slow = slow;
    this.air = ease(this.air, clamp01(((tac?.air ?? 0) - 0.12) * 4), 18);

    const effort = 1 + this.walk * 0.9 + this.rage * 1.1 + feel.burn;
    this.breathT += (dt * pace * TAU * kind.breath * effort) / 60;
    this.breathDepth = 1 + this.walk * 0.25 + this.rage * 0.4;
    this.waveT += dt * pace * this.waveRate * (1 - feel.shock * 0.8);

    // Cramp: long stillness, then a jerk that runs through all of it
    const jerk = feel.shock > 0.01 ? this.spasm(t) * feel.shock : 0;
    this.cramp = Math.abs(jerk);
    ask.x = ask.y = ask.z = ask.rx = ask.ry = ask.rz = 0;
    this.stepBody(dt, pace);
    kind.move(this, dt);
    this.stamp *= Math.exp(-dt * 7);
    this.ember = 0.68 + 0.42 * (0.5 + 0.5 * Math.sin(this.breathT)) + 0.45 * this.stamp + 0.9 * this.drawn + 0.3 * this.blow;

    const shiver = feel.burn * Math.sin(t * 31 + this.seed) * 0.05 + feel.recover * Math.sin(t * 17) * 0.1;

    const [calm, firm] = kind.answer;
    // It throws itself into a blow, as far as it takes to arrive
    if (tac?.near !== undefined) {
      const go = this.part === 'hit' ? 1 : this.blow;
      ask.z += Math.min(0.8, Math.max(0, tac.near - kind.blow.far)) * go;
      if (tac.stoop) {
        ask.y -= kind.blow.stoop * go;
        ask.rx += kind.blow.stoop * 0.34 * go;
      }
    }
    const hz = calm * (1 + 1.8 * this.blow);
    const drop = kind.crouch * Math.max(feel.crouch, feel.shock * 0.32, feel.burn * 0.55) + kind.crouch * feel.crush * 0.9;
    const ox = this.hang[0].to(ask.x + this.over.x, hz, firm, dt) + (tac?.hitOffsetX ?? 0);
    const oy = this.hang[1].to(ask.y - drop + this.over.y, hz, firm, dt) + (tac?.hitOffsetY ?? 0);
    const oz = this.hang[2].to(ask.z + this.over.z, hz, firm, dt) + (tac?.hitOffsetZ ?? 0);
    const rx = this.tilt[0].to(ask.rx + this.sag.x + feel.crouch * 0.2 + feel.pitch - this.push.z * 0.006 + feel.burn * 0.16, hz, firm, dt) + feel.hitPitch + jerk * 0.1 + feel.shock * 0.1 + shiver;
    const ry = this.tilt[1].to(ask.ry, hz, firm, dt) + jerk * 0.09 + shiver * 0.8;
    const rz = this.tilt[2].to(ask.rz + this.sag.z - feel.lean * 0.3 + this.push.x * 0.008, hz, firm, dt) + feel.hitRoll + jerk * 0.08 + shiver * 0.6;
    body.scale.set(1, 1, 1);
    body.rotation.set(rx, ry, rz);
    // It tips about its middle, not about the floor under it
    v1.copy(kind.pivot).applyQuaternion(body.quaternion);
    body.position.set(kind.pivot.x - v1.x + ox, kind.baseY + kind.pivot.y - v1.y + oy, kind.pivot.z - v1.z + oz);

    for (const f of this.feet) if (!f.plan.chain) this.bendLeg(f);
    for (const c of this.chains) this.swingChain(c, dt, false);
    this.flesh.uLive.value.set(this.breathT, this.breathDepth, this.waveT, this.waveDepth);
    this.pour(dt, false);
    v1.copy(this.vel).multiplyScalar(-0.07).addScaledVector(this.push, -0.006);
    v1.x -= this.spin * 0.05;
    v1.y -= this.hang[1].v * 0.12;
    this.flesh.uDrag.value.lerp(v1.clampLength(0, 0.55), 1 - Math.exp(-dt * 9));
    this.sight();
    this.fresh = false;
  }

  /** The moment of its death: everything keeps the speed it has. Gives back that of the body, radians a second */
  letGo(out: THREE.Vector3): THREE.Vector3 {
    for (const { bone, was, fling } of this.loose) {
      fling.set(0, 0, 0);
      if (!this.living) continue;
      q1.copy(was).invert().premultiply(this.bones[bone].quaternion);
      if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
      // For turns as small as those between two pictures
      fling.set(q1.x, q1.y, q1.z).multiplyScalar(2 / this.lastDt).clampLength(0, 16);
    }
    out.set(0, 0, 0);
    if (this.living) out.set(this.tilt[0].v, this.tilt[1].v, this.tilt[2].v).clampLength(0, 3);
    this.living = false;
    return out;
  }

  /** What is left when nothing holds it any more: chains fall, soft parts sink in. Gives back how fast its chains still are. */
  limp(dt: number, p: number): number {
    const { kind, rig } = this;
    this.time += dt;
    v1.subVectors(rig.root.position, this.was);
    this.was.copy(rig.root.position);
    this.wasYaw = rig.root.rotation.y;
    // What was in the middle of a movement goes on with it for a moment
    for (const { bone, fling } of this.loose) {
      const fast = fling.length();
      if (fast < 0.02) continue;
      this.bones[bone].quaternion.premultiply(q1.setFromAxisAngle(v2.copy(fling).divideScalar(fast), fast * dt));
      fling.multiplyScalar(Math.exp(-dt * 8));
    }
    for (const f of this.feet) if (f.plan.foot !== undefined) this.dropFoot(f, dt);
    for (let i = 1; i < this.bones.length; i++) {
      if (this.still.has(i)) continue;
      const a = this.turns[i * 3];
      // What carries a leg straightens: the leg falls from where the body has its hip
      if (kind.legs.some((l) => kind.frame.parents[l.upper] === i)) {
        this.turn(i, 0, 0, 0, 1, 1, dt);
        continue;
      }
      this.turn(i, a.x * 0.995 + 0.002, this.turns[i * 3 + 1].x * 0.995, this.turns[i * 3 + 2].x * 0.995, 1.5, 0.8, dt);
      this.bones[i].scale.lerp(v2.set(1, 1, 1), 0.05);
    }
    kind.knots?.forEach((k, i) => {
      this.stance(k.bone, qa, v1);
      const at = (this.knots[i] ??= new THREE.Vector3());
      this.bodyOut(at.copy(k.center).sub(kind.frame.at[k.bone]).applyQuaternion(qa).add(v1));
    });
    // It comes to rest little by little, and is not stopped in the middle of a movement
    this.freely = 9 * Math.pow(0.008, smoothstep(0.9, 2.8, rig.ragdoll?.quiet ?? 0));
    this.fastest = 0;
    for (const c of this.chains) this.swingChain(c, dt, true);
    const left = 1 - p;
    this.spark = 0.07 + 0.93 * left ** 2.2;
    kind.faint?.(this, dt, left);
    this.breathT += dt * 2 * left;
    this.breathDepth = 0.25 + 0.75 * left * left;
    this.flesh.uLive.value.set(this.breathT, this.breathDepth, (this.waveT += dt * this.waveRate * left * left), this.waveDepth * mix(0.6, 1, left));
    this.pour(dt, true);
    this.flesh.uDrag.value.lerp(v1.multiplyScalar(-0.3).clampLength(0, 0.4), 1 - Math.exp(-dt * 6));
    this.sight();
    this.fresh = true;
    return this.fastest;
  }

  /** A dead foot or hand hangs from its ankle, and lies flat where the deck is in its way */
  private dropFoot(f: Foot, dt: number): void {
    const { body, deathGroundY } = this.rig;
    this.stance(f.plan.foot!, qa, v1);
    const turn = qa.premultiply(body.quaternion);
    const high = v1.applyQuaternion(body.quaternion).y + body.position.y - deathGroundY;
    const now = v2.copy(f.sole).multiplyScalar(-1).applyQuaternion(turn);
    const long = now.length() * 1.5;
    now.normalize();
    const sink = Math.max(-0.25, Math.min(0.96, (high - 0.05 * long) / long - 0.1));
    const flat = Math.hypot(now.x, now.z);
    if (flat < 0.02) return;
    const wide = Math.sqrt(1 - sink * sink) / flat;
    const to = v3.set(now.x * wide, -sink, now.z * wide);
    // The turn is meant in the space of the alien: brought over into that of the shin
    q2.setFromUnitVectors(now, to);
    const shin = q3.copy(turn).multiply(q1.copy(f.foot!.quaternion).invert());
    q2.multiply(shin).premultiply(q1.copy(shin).invert());
    q2.multiply(f.foot!.quaternion);
    // No ankle bends so far that the foot lies back along the shin
    const bent = q2.angleTo(q1.identity());
    const most = this.kind.ankle ?? ANKLE;
    if (bent > most) q2.slerp(q1, 1 - most / bent);
    f.foot!.quaternion.slerp(q2, 1 - Math.exp(-dt * 7));
  }

  /** What is in its sacs stays level, and sloshes when the body starts or stops */
  private pour(dt: number, dead: boolean): void {
    const { brew } = this.kind;
    if (!brew) return;
    v4.set(0, 1, 0);
    if (!dead) v4.addScaledVector(this.push, -0.028).addScaledVector(this.vel, -0.02);
    v4.applyQuaternion(q1.copy(this.rig.body.quaternion).invert()).normalize();
    const { uLevel } = this.flesh;
    const [x, y, z] = this.slosh;
    uLevel.value.set(x.to(v4.x, brew.hz, 0.16, dt), y.to(v4.y, brew.hz, 0.16, dt), z.to(v4.z, brew.hz, 0.16, dt), mix(-1.05, brew.level, this.full));
  }

  /** Somebody shoots what is left of it: what hangs loose swings, in metres a picture and its own directions */
  kick(x: number, y: number, z: number): void {
    const { root } = this.rig;
    v1.set(x, y, z).applyQuaternion(root.quaternion);
    for (const c of this.chains) for (let i = 1; i < c.was.length; i++) c.was[i].addScaledVector(v1, -(0.35 + (0.95 * i) / c.was.length));
  }

  /**
   * Lets a dead back give way, bone by bone, until what is at the end of it lies on the deck. What hangs on it (a head,
   * arms, each given with the bone that carries it) goes down with it. `end` is what has to come down, at rest: without it,
   * the last joint. No bone bends further than `most`. The bones have to be in `trunk`, or they are put back in every picture.
   */
  slump(back: number[], borne: Array<[number, number]>, thick: number, dt: number, end?: THREE.Vector3, most = Math.PI): void {
    const { body, deathGroundY } = this.rig;
    const last = back[back.length - 1];
    this.stance(last, qa, v1);
    if (end) v1.add(v2.copy(end).sub(this.kind.frame.at[last]).applyQuaternion(qa));
    const high = v2.copy(v1).applyQuaternion(body.quaternion).y + body.position.y - deathGroundY;
    const first = v3.copy(this.bones[back[0]].position);
    // Towards the deck, by the shortest way; straight up it falls on its face
    const way = v4.subVectors(v1, first).normalize();
    const down = v5.set(0, -1, 0).applyQuaternion(q1.copy(body.quaternion).invert());
    const hangs = way.dot(down);
    const axis = way.cross(down);
    if (axis.lengthSq() < 0.001) axis.set(1, 0, 0);
    axis.normalize();
    const give = Math.max(-0.6, Math.min(1, (high - thick) * 2.4)) * Math.min(1, (1 - hangs) * 4) * dt * 2.1;
    for (const b of back) {
      const bone = this.bones[b];
      // The axis as the bone before this one sees it
      this.stance(this.kind.frame.parents[b], qa, v1);
      bone.quaternion.premultiply(q2.setFromAxisAngle(v2.copy(axis).applyQuaternion(qa.invert()), give / back.length));
      const bent = bone.quaternion.angleTo(q1.identity());
      if (bent > most) bone.quaternion.slerp(q1, 1 - most / bent);
    }
    for (const [b, on] of borne) {
      this.stance(on, qa, v1);
      this.bones[b].position.copy(this.kind.frame.at[b]).sub(this.kind.frame.at[on]).applyQuaternion(qa).add(v1);
    }
  }

  /**
   * What is full of water runs out flat on the deck, whichever way the body has come to lie: thinner by `much` from above,
   * and wider to all sides. `out` gets the way down, as the bone sees it.
   */
  spread(bone: number, much: number, out: THREE.Vector3): void {
    this.stance(bone, qa, v1);
    out.set(0, -1, 0).applyQuaternion(qa.premultiply(this.rig.body.quaternion).invert());
    const wide = 1 + much * 0.45;
    this.bones[bone].scale.set(mix(wide, 1 - much, out.x * out.x), mix(wide, 1 - much, out.y * out.y), mix(wide, 1 - much, out.z * out.z));
  }

  /**
   * Lets a dead wing, fin or web sink until its tip lies on the deck. `way` is where the tip is from the joint, at rest and
   * in the space of the body; the joints all sit in one place, and share the turn. None of them goes further than `most`.
   */
  droop(joints: number[], way: THREE.Vector3, thick: number, dt: number, most = Math.PI): void {
    const { body, deathGroundY } = this.rig;
    this.stance(joints[joints.length - 1], qa, v1);
    const root = v2.copy(v1).applyQuaternion(body.quaternion).y + body.position.y - deathGroundY;
    const now = v3.copy(way).applyQuaternion(qa).applyQuaternion(body.quaternion);
    const over = root + now.y - thick;
    if (over < 0.01 && over > -0.05) return;
    // Level with the deck on the way out, or hanging, if the joint is high enough
    const axis = v4.set(now.z, 0, -now.x);
    if (axis.lengthSq() < 1e-5) axis.set(1, 0, 0);
    axis.normalize();
    // What is pushed into the deck gives way much sooner than what sinks down to it
    const give = Math.max(-2, Math.min(1, over * (over < 0 ? 9 : 3))) * dt * 5;
    // The axis turns what is above the deck down to it
    axis.applyQuaternion(q1.copy(body.quaternion).invert());
    for (const j of joints) {
      this.stance(this.kind.frame.parents[j], qa, v1);
      const { quaternion } = this.bones[j];
      quaternion.premultiply(q2.setFromAxisAngle(v5.copy(axis).applyQuaternion(qa.invert()), give / joints.length));
      const bent = quaternion.angleTo(q1.identity());
      if (bent > most) quaternion.slerp(q1, 1 - most / bent);
    }
  }

  /**
   * Lays down a dead fin. It hangs on the body by its whole length, so it folds about that line and no other way. Its joints
   * hang one on the other. `line` is that line at rest, `reach` how far the fin goes along it to either side of its joints,
   * `most` how far its root gives to either side before it lies on the flesh.
   */
  fold(joints: number[], tip: THREE.Vector3, line: THREE.Vector3, reach: number, most: [number, number], thick: number, dt: number, left: number): void {
    const { body, deathGroundY } = this.rig;
    const { at, parents } = this.kind.frame;
    this.stance(parents[joints[0]], qa, v1);
    const side = v3.copy(line).applyQuaternion(qa).applyQuaternion(body.quaternion).normalize();
    const low = Math.abs(side.y) * reach;
    joints.forEach((j, i) => {
      let bent = this.folds.get(j) ?? this.turns[j * 3 + 1].x;
      this.stance(j, qa, v1);
      const now = v5.copy(at[joints[i + 1]] ?? tip).sub(at[j]).applyQuaternion(qa).applyQuaternion(body.quaternion);
      // How much higher its edge gets with a little more of this turn
      const rise = (side.z * now.x - side.x * now.z) / (now.length() || 1);
      const over = v1.applyQuaternion(body.quaternion).y + now.y + body.position.y - deathGroundY - low - thick;
      bent -= rise * Math.max(-1, Math.min(1, over * 5)) * dt * (4 + 2 * i) * (1 - left);
      bent = Math.max(i ? -1.1 : -most[0], Math.min(i ? 1.1 : most[1], bent));
      this.folds.set(j, bent);
      this.bones[j].quaternion.setFromAxisAngle(line, bent);
    });
  }
  private readonly folds = new Map<number, number>();

  dispose(): void {
    this.skeleton.dispose();
  }

  /** Puts feet and chains where they belong, with no history */
  private settle(): void {
    const { root } = this.rig;
    this.was.copy(root.position);
    this.wasYaw = root.rotation.y;
    this.vel.set(0, 0, 0);
    this.lastVel.set(0, 0, 0);
    this.push.set(0, 0, 0);
    this.spin = 0;
    for (const f of this.feet) {
      f.swinging = false;
      f.here.copy(f.plan.toe);
      f.here.y = 0;
      this.out(f.down.copy(f.here));
      f.was = part(this.stepT + f.plan.phase);
    }
    for (const c of this.chains) {
      for (let i = 0; i < c.pos.length; i++) {
        this.bodyOut(c.pos[i].copy(c.rest[i]));
        c.was[i].copy(c.pos[i]);
      }
    }
  }

  /** Coarser from far away, and no flicker where the two meet */
  private sight(): void {
    if (eye.x !== eye.x) return;
    const size = this.rig.root.scale.y;
    const d = v1.setFromMatrixPosition(this.rig.root.matrixWorld).distanceTo(eye) / Math.max(0.3, size);
    const near = d < this.kind.farFrom * (this.near ? 1.06 : 0.94);
    if (near !== this.near) this.closeUp(near);
  }

  /** The fine version or the coarse one, until the next picture decides */
  closeUp(near: boolean): void {
    this.near = near;
    for (const m of this.meshes) m.mesh.geometry = near ? m.near : m.far;
  }

  /**
   * A blow has weight because of what comes before it. The engine says how long it is until the next one lands (`tac.blow`),
   * so it can be drawn back in time. If the engine says nothing, it strikes at its own pace.
   */
  private strikes(attacking: boolean, dt: number): void {
    const { draw, hit, hold, back, deep, lead, every } = this.kind.blow;
    const go = (part: Beast['part'], long: number): void => {
      this.part = part;
      this.partT = 0;
      this.partLong = long;
      this.partFrom = this.strike;
    };
    const choose = (): void => {
      this.nextSide = Math.random() < 0.72 ? -this.strikeSide : this.strikeSide;
      // Never the same one twice running
      this.nextKind = (this.strikeKind + 1 + Math.floor(Math.random() * 2)) % 3;
      this.nextStrike = mix(every[0], every[1], Math.random());
    };
    const soon = this.tac?.blow;
    const free = this.part === 'rest' || this.part === 'back';
    this.struck = false;
    this.partT += dt;
    this.nextStrike -= dt;
    if (attacking && !this.wasAttacking && free) {
      // It has landed already, with no time to draw back
      choose();
      go('hit', hit);
    } else if (free && soon !== undefined && soon < draw + lead) {
      choose();
      go('draw', Math.max(0.03, soon - hit - lead));
    } else if (free && attacking && soon === undefined && this.nextStrike <= 0) {
      choose();
      go('draw', draw);
    } else if (this.part === 'draw') {
      if (soon === undefined && !attacking) go('back', back * 0.7);
      else if (soon !== undefined && soon < draw * 1.3 + lead) this.partLong = Math.max(this.partT, this.partT + soon - hit - lead);
    }
    this.wasAttacking = attacking;
    const t = clamp01(this.partT / this.partLong);
    switch (this.part) {
      case 'draw':
        this.strike = mix(this.partFrom, -deep, smoothstep(0, 0.82, t));
        if (t >= 1) go('hit', hit);
        break;
      case 'hit':
        // Gathers speed all the way
        this.strike = mix(this.partFrom, 1, t * t * (1.6 - 0.6 * t));
        if (t >= 1) {
          this.struck = true;
          go('hold', hold);
        }
        break;
      case 'hold':
        this.strike = 1;
        if (t >= 1) go('back', back);
        break;
      case 'back':
        this.strike = mix(this.partFrom, 0, smoothstep(0, 1, t)) - 0.05 * Math.sin(Math.PI * clamp01(t * 1.4 - 0.4)) * Math.max(0, this.partFrom);
        if (t >= 1) go('rest', 1);
        break;
      default:
        this.strike = 0;
    }
    // One blow is over before the next one begins to show, even if that is drawn back for already
    if (this.strike <= 0 || this.part === 'hit') {
      this.strikeSide = this.nextSide;
      this.strikeKind = this.nextKind;
    }
    for (this.trailT += dt; this.trailT >= 1 / 60; this.trailT -= 1 / 60) {
      this.trail.pop();
      this.trail.unshift(this.strike);
    }
    this.charge = this.part === 'draw' ? t * 0.9 : this.part === 'hit' ? 0.9 + 0.1 * t : this.part === 'hold' ? 1 : this.charge * Math.exp(-dt * 6);
    this.drawn = clamp01(-this.strike / deep);
    this.blow = clamp01(this.strike);
  }

  /** -1 to 1, hardly ever not 0 */
  private spasm(t: number): number {
    const w = t * 1.45 + Math.sin(t * 0.91) * 0.28;
    const u = part(w);
    if (u > 0.24) return 0;
    const env = Math.sin((u / 0.24) * Math.PI);
    return env * env * (Math.sin(Math.floor(w) * 2.71) > 0 ? 1 : -1) * (0.7 + 0.3 * Math.sin(u * 60));
  }

  /** Where the feet are pulls the body along, a foot in the air lets it sink on that side */
  private readonly over = new THREE.Vector3();
  private readonly sag = new THREE.Vector3();

  private stepBody(dt: number, pace: number): void {
    const { gait } = this.kind;
    this.over.set(0, 0, 0);
    this.sag.set(0, 0, 0);
    if (!gait) return;
    const { feet, vel, feel } = this;
    const speed = Math.hypot(vel.x, vel.z);
    const moving = speed > 0.1;
    const stride = mix(gait.stride[0], gait.stride[1], clamp01(speed / gait.top));
    const rate = moving ? (speed * gait.duty) / stride : 0;
    this.stepT += rate * dt;
    let swinging = 0;
    for (const f of feet) if (f.swinging) swinging++;
    const spin = Math.max(-3, Math.min(3, this.spin));
    for (let i = 0; i < feet.length; i++) {
      const f = feet[i];
      const at = part(this.stepT + f.plan.phase);
      const splay = 1 - gait.tuck * clamp01(speed / gait.top) + feel.crush * 0.35 + feel.crouch * 0.1 + feel.shock * 0.06 + feel.burn * 0.08;
      const home = v1.copy(f.plan.toe).setY(0);
      home.x *= splay;
      home.z *= splay;
      const stand = rate > 0 ? gait.duty / rate : 0;
      if (rate > 0) {
        home.x += (vel.x / speed) * stride * 0.5;
        home.z += (vel.z / speed) * stride * 0.5;
      }
      const turn = spin * Math.min(0.35, stand) * 0.5;
      if (Math.abs(turn) > 0.01) home.applyAxisAngle(v4.set(0, 1, 0), turn);
      home.x += f.jx;
      home.z += f.jz;
      if (this.air > 0.02) {
        // Nothing under it: the legs hang a little drawn in
        f.swinging = true;
        f.s = 0;
        f.long = 0.11;
        f.pitch *= Math.exp(-dt * 12);
        home.multiplyScalar(0.84).setY(0.16 * this.kind.pivot.y);
        if (feel.shock > 0.05) home.add(v4.set(this.wander(40 + i, 3), this.wander(50 + i, 3) + 0.4, this.wander(60 + i, 3)).multiplyScalar(0.3 * this.kind.pivot.y * feel.shock));
        f.here.lerp(home, 1 - Math.exp(-dt * 12));
        f.from.copy(f.here);
        f.high = 0.5;
        continue;
      }
      if (f.claimed > 0.02) {
        // Let go of, it begins a step from wherever it is
        f.swinging = true;
        f.held = true;
        f.s = 0;
        f.long = Math.max(0.2, gait.step[1] * 0.7);
        f.pitch *= Math.exp(-dt * 12);
        f.here.lerp(f.claim, 1 - Math.exp(-dt * (26 + 50 * this.blow) * f.claimed));
        f.from.copy(f.here);
        f.high = 0.3;
        f.claimed = 0;
        continue;
      }
      if (f.held) {
        // Between the draw and the blow nobody asks for it, for a picture or two
        if (this.part === 'hit') continue;
        f.held = false;
        if (f.here.y < 0.06) {
          // It stands where it came down, and steps back when its turn comes
          f.swinging = false;
          f.high = 0;
          f.rest = 0;
          f.pitch = 0;
          f.here.y = 0;
          this.out(f.down.copy(f.here));
        }
      }
      if (f.swinging) {
        f.s += (dt * (rate > 0 ? 1 : pace)) / f.long;
        if (f.s >= 1) {
          f.swinging = false;
          f.high = 0;
          f.rest = 0;
          f.pitch = 0;
          f.here.copy(home);
          this.out(f.down.copy(home));
          const hard = clamp01(0.35 + speed / (gait.top || 1));
          this.hang[1].v -= gait.dip * hard * 2.4;
          this.stamp = Math.min(1, this.stamp + 0.6 * hard);
          this.kind.step?.(this, i, hard);
        } else {
          // The deck goes by under it, so it comes down with no slip
          const late = (1 - f.s) * f.long;
          home.x += vel.x * late * (rate > 0 ? 1 : 0);
          home.z += vel.z * late * (rate > 0 ? 1 : 0);
          const k = f.s * f.s * (3 - 2 * f.s);
          f.high = Math.pow(Math.sin(Math.PI * Math.pow(f.s, gait.snap)), 0.85);
          f.here.lerpVectors(f.from, home, k);
          const lift = gait.lift * (f.plan.lift ?? 1) * (0.45 + 0.55 * clamp01(speed / gait.top));
          // What is up already is not lifted any higher
          f.here.y = f.from.y * (1 - k) + f.high * lift * (1 - clamp01(f.from.y / lift));
          f.pitch = Math.sin(Math.PI * f.s) * (1 - f.s);
        }
      } else {
        f.rest += dt;
        this.into(f.here.copy(f.down));
        const off = Math.hypot(f.here.x - home.x, f.here.z - home.z);
        const due = rate > 0 && f.was < gait.duty && at >= gait.duty;
        const adrift = off > gait.slack * (rate > 0 ? 2.2 : 1) && swinging <= Math.max(0, Math.floor(feet.length / 3) - 1);
        const torn = off > gait.slack * 2 + stride * 0.75;
        if (due || adrift || torn) {
          f.swinging = true;
          swinging++;
          f.s = 0;
          f.from.copy(f.here);
          const own = rate > 0 ? (1 - gait.duty) / rate : gait.step[1] * 0.7;
          f.long = Math.max(gait.step[0], Math.min(gait.step[1], own));
          f.jx = (Math.random() - 0.5) * gait.loose;
          f.jz = (Math.random() - 0.5) * gait.loose;
        }
      }
      f.was = at;
      const w = 1 / feet.length;
      const { toe } = f.plan;
      if (f.swinging) {
        this.over.y -= gait.dip * f.high * w * 2;
        this.sag.x += f.high * toe.z * gait.dip * w * 2.2;
        this.sag.z -= f.high * toe.x * gait.dip * w * 2.2;
      } else {
        this.over.x += (f.here.x - toe.x) * w * gait.follow;
        this.over.z += (f.here.z - toe.z) * w * gait.follow;
      }
    }
  }

  /** Bends a leg so that its sole is where the foot is */
  private bendLeg(f: Foot): void {
    const { body } = this.rig;
    const inv = qd;
    // The sole keeps its own angle, tipped while it is carried
    q2.setFromAxisAngle(v4.set(1, 0, 0), f.pitch * 0.9);
    // and leans with the leg as the body goes on over it
    v3.copy(f.hip).applyQuaternion(body.quaternion).add(body.position).sub(f.here).normalize();
    q3.setFromUnitVectors(f.stand, v3);
    q2.premultiply(qa.identity().slerp(q3, 0.55));
    inv.copy(body.quaternion).invert();
    const ankle = v1.copy(f.sole).applyQuaternion(q2).add(f.here);
    ankle.sub(body.position).applyQuaternion(inv);
    const d = v2.subVectors(ankle, f.hip);
    let far = d.length();
    d.divideScalar(far || 1);
    far = Math.max(Math.abs(f.l1 - f.l2) * 1.05 + 0.02, Math.min((f.l1 + f.l2) * 0.998, far));
    // The plane of the leg turns with it, so the knee never flips
    q1.setFromUnitVectors(f.reach, d);
    const side = v3.copy(f.knee).applyQuaternion(q1);
    const a = (f.l1 * f.l1 - f.l2 * f.l2 + far * far) / (2 * far);
    const h = Math.sqrt(Math.max(0, f.l1 * f.l1 - a * a));
    const knee = v4.copy(d).multiplyScalar(a).addScaledVector(side, h);
    const shin = v5.copy(d).multiplyScalar(far).sub(knee).normalize();
    knee.normalize();
    const upper = qa.setFromUnitVectors(v1.copy(f.thigh).applyQuaternion(q1), knee).multiply(q1);
    const lower = qb.setFromUnitVectors(v1.copy(f.shin).applyQuaternion(q1), shin).multiply(q1);
    f.upper.quaternion.copy(upper);
    f.lower.quaternion.copy(upper).invert().multiply(lower);
    f.foot?.quaternion.copy(lower).invert().multiply(inv).multiply(q2);
  }

  /** A point of the body at rest, to the space the alien stands in */
  private bodyOut(v: THREE.Vector3): THREE.Vector3 {
    const { body } = this.rig;
    return this.out(v.multiply(body.scale).applyQuaternion(body.quaternion).add(body.position));
  }

  /** The turn and place of a bone in the space of the body, whatever hangs on whatever */
  private stance(bone: number, turn: THREE.Quaternion, at: THREE.Vector3): void {
    turn.identity();
    at.set(0, 0, 0);
    for (let i = bone; i > 0; i = this.kind.frame.parents[i]) {
      const b = this.bones[i];
      at.multiply(b.scale).applyQuaternion(b.quaternion).add(b.position);
      turn.premultiply(b.quaternion);
    }
  }

  /** What is loose comes along with the body as far as it is bound to, the rest it has to be pulled */
  private haul(slide: THREE.Vector3, dt: number): void {
    const { root } = this.rig;
    const turned = qa.setFromAxisAngle(v4.set(0, 1, 0), root.rotation.y - this.wasYaw);
    for (const c of this.chains) {
      const k = c.plan.carry;
      for (let i = 1; i < c.pos.length; i++) {
        for (const p of [c.pos[i], c.was[i]]) {
          const to = v3.subVectors(p, this.was).applyQuaternion(turned).add(root.position).sub(p);
          p.addScaledVector(to, k).addScaledVector(slide, -(1 - k) * dt);
        }
      }
    }
  }

  private swingChain(c: Chain, dt: number, dead: boolean): void {
    const { plan, pos, was, rest, len, dir, bones } = c;
    const { rig } = this;
    const { root, body } = rig;
    const size = root.scale.y;
    if (dead) c.long += (1 - c.long) * Math.min(1, dt * 3);
    const n = bones.length;
    // Where its root is now, and how that is turned
    this.stance(plan.root, qa, v1);
    v2.copy(rest[0]).sub(this.kind.frame.at[plan.root]).applyQuaternion(qa).add(v1);
    this.bodyOut(pos[0].copy(v2));
    was[0].copy(pos[0]);
    const whole = qb.copy(root.quaternion).multiply(body.quaternion).multiply(qa);
    const floor = root.position.y + (dead ? rig.deathGroundY : 0) * size;
    const fall = 9.8 * (dead ? 1 : plan.heavy) * dt;
    // How soon a swing dies away: 1 would not let it go past at all
    const firm = dead ? 0.35 : Math.max(0.2, 0.5 - plan.swing);
    const walks = !dead && c.foot && this.road(c, c.foot, size);
    // The turn of the last stretch goes on into the next, so a bend runs down the length of it
    qc.copy(whole);
    for (let i = 0; i < n; i++) {
      const p = pos[i + 1];
      const old = was[i + 1];
      const t = n > 1 ? i / (n - 1) : 0;
      const r = mix(plan.radius[0], plan.radius[1], t) * size;
      // Metres a second, and never faster than a body can throw it
      const v = v3.subVectors(p, old).divideScalar(dt).clampLength(0, 14 * size);
      v.y -= fall;
      const b = c.bend[i];
      euler.set(b.x, b.y, b.z, 'XYZ');
      qc.multiply(q1.setFromEuler(euler));
      const goal = v4.copy(dir[i]).applyQuaternion(qc).multiplyScalar(len[i] * size * c.long).add(pos[i]);
      if (walks) goal.lerp(track[i + 1], 0.92);
      // A spring that goes the same way at any frame rate, and cannot blow up
      const w = 5.8 * Math.sqrt(mix(plan.stiff[0], plan.stiff[1], t) * (dead ? mix(0.06, 0.012, Math.min(1, t * 3)) * (plan.limp ?? 1) : c.haste * (1 - this.feel.shock * 0.3)));
      const f = 1 + 2 * dt * firm * w;
      const k = 1 / (f + dt * dt * w * w);
      const from = swungFrom.copy(p);
      p.multiplyScalar(f).addScaledVector(v, dt).addScaledVector(goal, dt * dt * w * w).multiplyScalar(k);
      v.addScaledVector(goal.sub(from), dt * w * w).multiplyScalar(k);
      old.copy(p).addScaledVector(v, -dt);
      if (p.y < floor + r) {
        p.y = floor + r;
        // Drags over the deck
        const grip = dead ? 0.6 : 0.25;
        old.x += (p.x - old.x) * grip;
        old.z += (p.z - old.z) * grip;
      }
      if (dead) {
        this.outOfBody(p, old, r, 2.5 * size * dt);
        v3.subVectors(p, from).clampLength(0, this.freely * size * dt);
        p.copy(from).add(v3);
      }
      const away = v5.subVectors(p, pos[i]);
      const l = away.length() || 1;
      away.multiplyScalar((len[i] * size * c.long) / l);
      p.copy(pos[i]).add(away);
      if (dead) this.fastest = Math.max(this.fastest, p.distanceTo(from) / dt);
      // However far this stretch was bent, the next one begins from there
      away.normalize();
      v3.copy(dir[i]).applyQuaternion(qc);
      qc.premultiply(q1.setFromUnitVectors(v3, away));
      // Into the body, and onto the bone
      const bone = bones[i];
      q1.copy(root.quaternion).multiply(body.quaternion).invert();
      bone.quaternion.copy(q1).multiply(qc);
      bone.position.copy(pos[i]);
      this.into(bone.position).sub(body.position).applyQuaternion(q2.copy(body.quaternion).invert()).divide(body.scale);
    }
  }

  /**
   * Lays out where a tentacle that stands on the deck runs: out of the body, down in a bow, and on along the floor. It comes
   * off the floor from the heel to the tip, and goes down again sucker by sucker.
   */
  private road(c: Chain, f: Foot, size: number): boolean {
    const { pos, len } = c;
    const n = len.length;
    while (track.length <= n) track.push(new THREE.Vector3());
    const from = pos[0];
    const to = this.out(roadEnd.copy(f.here));
    const r = mix(c.plan.radius[0], c.plan.radius[1], 0.7) * size;
    to.y += r;
    const floor = this.rig.root.position.y + r;
    const way = roadWay.set(to.x - from.x, 0, to.z - from.z);
    const flat = way.length() || 1;
    way.divideScalar(flat);
    let whole = 0;
    for (const l of len) whole += l * size;
    const on = whole * 0.66;
    const far = Math.hypot(flat, from.y - to.y);
    const spare = Math.sqrt(Math.max(0.02, on * on - far * far)) * 0.5;
    const a = roadA.copy(from).addScaledVector(way, flat * 0.5);
    a.addScaledVector(way, flat * 0.16);
    a.y += spare * 1.15;
    // It bows outwards and comes in low, so that it goes over into what lies on the floor without a kink
    const b = roadB.copy(to).addScaledVector(way, -0.17 * whole);
    b.y += spare * 0.45 + 0.055 * whole;
    // How each of them curls at its end is its own business, and never the same for long
    const curl = c.bend[0].y * 4.2;
    const s = f.swinging ? f.s : 0;
    const settled = f.swinging ? 0 : 1 - Math.exp(-f.rest * 4.5);
    let run = 0;
    for (let i = 1; i <= n; i++) {
      const step = len[i - 1] * size;
      run += step;
      const p = track[i];
      const t = run / on;
      if (t <= 1) {
        const u = 1 - t;
        p.set(0, 0, 0).addScaledVector(from, u * u * u).addScaledVector(a, 3 * u * u * t).addScaledVector(b, 3 * u * t * t).addScaledVector(to, t * t * t);
        continue;
      }
      const q = (run - on) / (whole - on);
      const before = i > 1 ? track[i - 1] : from;
      const turn = curl * q * q;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      p.set(before.x + (way.x * cos - way.z * sin) * step, 0, before.z + (way.z * cos + way.x * sin) * step);
      // The heel comes up first and the tip last. In the second half the tip stands up, and it is the last to lie down.
      const up = f.swinging ? (s < 0.5 ? smoothstep(q * 0.75, q * 0.75 + 0.25, s * 2) : 1) : 0;
      const stand = f.swinging ? smoothstep(0.35, 0.95, s) : 1 - settled;
      p.y = mix(floor, to.y, up) + whole * (0.19 * stand * q + 0.035 * q * q * (1 + Math.sin(this.time * 1.3 + i + curl)));
    }
    return true;
  }

  /** Where the round parts of a dead body are in this picture */
  private readonly knots: THREE.Vector3[] = [];

  /** What lies in the body is eased out of it, by no more than `most` in a picture, and not flung */
  private outOfBody(p: THREE.Vector3, old: THREE.Vector3, r: number, most: number): void {
    this.kind.knots?.forEach((k, i) => this.ease(p, old, this.knots[i], k.radius * this.rig.root.scale.y + r, most));
    for (const s of this.kind.spheres) this.ease(p, old, this.bodyOut(v3.copy(s.center)), s.radius * 0.92 * this.rig.root.scale.y + r, most);
  }
  private ease(p: THREE.Vector3, old: THREE.Vector3, c: THREE.Vector3, need: number, most: number): void {
    const d = c.distanceTo(p);
    if (d >= need || d < 1e-4) return;
    const way = v5.subVectors(p, c).multiplyScalar(Math.min(need - d, most) / d);
    p.add(way);
    old.addScaledVector(way, 0.8);
  }
}

const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const qc = new THREE.Quaternion();
const qd = new THREE.Quaternion();
/** The way a walking tentacle should lie, point by point */
const track: THREE.Vector3[] = [];
const swungFrom = new THREE.Vector3();
const roadEnd = new THREE.Vector3();
const roadWay = new THREE.Vector3();
const roadA = new THREE.Vector3();
const roadB = new THREE.Vector3();
