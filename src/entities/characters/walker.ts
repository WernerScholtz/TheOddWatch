import * as THREE from 'three';
import { ContactShadow, type ShadowFoot } from '../contactShadow';
import { PatchGait, gaitLeg, solePose, solveLeg, type GaitInput, type GaitLeg, type LegJoints, type LegSpec, type PatchGround } from '../patchGait';

/**
 * Any body on two legs. It walks with the same planted boots as Patch: the gait works in units of its own, in which
 * every body is as big as he is, and the legs hang in a group scaled back to metres. That way a long leg swings slowly
 * and a short one quickly without a second set of numbers.
 */

export interface WalkInput {
  t: number;
  dt: number;
  /** 0 or 1: wants to move */
  moving: number;
  dashing: boolean;
  grounded: boolean;
  velY: number;
}

export interface WalkPose {
  /** Lean of the body: forward and to the side */
  pitch: number;
  roll: number;
  hipYaw: number;
  speed: number;
  /** Direction of travel seen from the aim: x to the left, z ahead */
  dirX: number;
  dirZ: number;
  /** 1 at the hardest moment of a landing */
  land: number;
  /** 1 in the air, eased */
  air: number;
  /** -1 left boot in front, +1 right boot in front, by how far */
  stride: number;
}

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

/** Joint angles in the air: rising, at the top, falling, and the moment of the leap */
type Phases = [rise: number, top: number, fall: number, leap: number];
interface AirLeg {
  hip: Phases;
  knee: Phases;
  ankle: Phases;
}
const TUCK: AirLeg = { hip: [-0.3, -0.44, -0.14, 0.1], knee: [0.56, 0.82, 0.24, -0.02], ankle: [0.22, 0.14, -0.1, 0.36] };
const LEAD: AirLeg = { hip: [-0.68, -0.52, -0.36, -0.58], knee: [0.74, 0.78, 0.24, 0.66], ankle: [0.06, 0.1, -0.18, -0.04] };
const TRAIL: AirLeg = { hip: [0.5, 0.26, 0.1, 0.56], knee: [0.26, 0.52, 0.3, 0.04], ankle: [0.34, 0.26, 0.06, 0.44] };

export class Walker {
  readonly root = new THREE.Group();
  /** The body: its origin is the middle of the hips, it leans and sinks */
  readonly body = new THREE.Group();
  /** Turns with the step */
  readonly pelvis = new THREE.Group();
  readonly left: LegJoints;
  readonly right: LegJoints;
  readonly gait: PatchGait;
  readonly pose: WalkPose = { pitch: 0, roll: 0, hipYaw: 0, speed: 0, dirX: 0, dirZ: 1, land: 0, air: 0, stride: 0 };
  /** Height of the hips at rest, metres */
  readonly hipHeight: number;
  onPlant: ((at: THREE.Vector3, left: boolean, weight: number) => void) | null = null;

  private readonly legs = new THREE.Group();
  private readonly leg: GaitLeg;
  private readonly shadow: ContactShadow;
  private readonly feet: [ShadowFoot, ShadowFoot];
  private readonly scaled: PatchGround;
  private readonly at = new THREE.Vector3();
  private readonly air: GaitInput['air'] = { left: { x: 0, y: 0, z: 0, pitch: 0 }, right: { x: 0, y: 0, z: 0, pitch: 0 } };
  private wasGrounded = true;
  private lastVelY = 0;
  private leap = 0;
  private landing = 0;
  private landForce = 0;
  private lead = 1;
  private runs = 0;
  private lean = 0;
  private tilt = 0;

  /**
   * `spec` is the leg in metres, `size` how many times as big as Patch the body walks: his hips are at 0.56 m.
   */
  constructor(
    private readonly ground: () => PatchGround | null,
    spec: LegSpec,
    readonly size: number,
    /** How far it leans into a jump and a dash, 1 = like Patch */
    private readonly nimble = 1,
    shadowSize = size
  ) {
    const u = 1 / size;
    this.leg = gaitLeg({
      ...spec,
      hipX: spec.hipX * u, hipY: spec.hipY * u,
      kneeX: spec.kneeX * u, kneeY: spec.kneeY * u, kneeZ: spec.kneeZ * u,
      ankleY: spec.ankleY * u, ankleZ: spec.ankleZ * u,
      soleY: spec.soleY * u, soleZ: spec.soleZ * u, soleHalfW: spec.soleHalfW * u, soleHalfL: spec.soleHalfL * u,
      extend: spec.extend * u,
    });
    this.hipHeight = spec.hipY;
    this.scaled = {
      heightAt: (x, z) => (this.ground()?.heightAt(x * size, z * size) ?? 0) * u,
      treadHeightAt: (x, z) => (this.ground()?.treadHeightAt(x * size, z * size) ?? 0) * u,
      treadNormalAt: (x, z) => this.ground()?.treadNormalAt(x * size, z * size) ?? [0, 1, 0],
    };
    this.gait = new PatchGait(() => (this.ground() ? this.scaled : null), this.leg);
    this.gait.onPlant = (foot, weight) => this.onPlant?.(this.at.copy(foot.pos).multiplyScalar(size), foot.side > 0, weight);

    this.body.position.y = spec.hipY;
    this.body.add(this.pelvis);
    this.legs.scale.setScalar(size);
    this.root.add(this.legs, this.body);
    const make = (side: 1 | -1): LegJoints => {
      const hip = new THREE.Group();
      const knee = new THREE.Group();
      const ankle = new THREE.Group();
      const rod = new THREE.Group();
      hip.position.set(side * this.leg.hipX, this.leg.hipY, 0);
      knee.position.set(side * this.leg.kneeX, this.leg.kneeY, this.leg.kneeZ);
      ankle.position.set(0, this.leg.ankleY, this.leg.ankleZ);
      hip.add(knee);
      knee.add(ankle, rod);
      this.legs.add(hip);
      return { side, hip, knee, ankle, rod };
    };
    this.left = make(1);
    this.right = make(-1);
    this.shadow = new ContactShadow({ soleHalfW: spec.soleHalfW, soleHalfL: spec.soleHalfL, size: shadowSize });
    this.root.add(this.shadow.mesh);
    const foot = (): ShadowFoot => ({ sole: new THREE.Vector3(), pos: new THREE.Vector3(), yaw: 0 });
    this.feet = [foot(), foot()];
  }

  /** Two jumps in a row lead with one leg each */
  leapAgain(): void {
    this.leap = 0.24;
    this.lead = -this.lead;
    this.landing = 0;
  }

  update(inp: WalkInput): WalkPose {
    const { t, dt, dashing, grounded, velY } = inp;
    const { gait, root, body, leg, size, pose } = this;

    // ---- leaving the deck and coming back to it
    if (this.wasGrounded && !grounded && velY > 0.5) {
      this.runs = inp.moving;
      const { left, right } = gait;
      if (inp.moving > 0.05 && Math.abs(gait.out.dirX) > 0.6) this.lead = gait.out.dirX > 0 ? -1 : 1;
      else if (left.planted !== right.planted) this.lead = left.planted ? 1 : -1;
      this.leap = 0.2;
      this.landing = 0;
    } else if (!this.wasGrounded && grounded) {
      const fall = Math.max(0, -this.lastVelY);
      if (fall > 1.2) {
        this.landForce = clamp(fall / 9.4, 0.28, 1.15);
        this.landing = 0.3;
      }
      this.leap = 0;
    }
    this.wasGrounded = grounded;
    this.lastVelY = velY;
    this.leap = Math.max(0, this.leap - dt);
    this.landing = Math.max(0, this.landing - dt);
    this.runs += (inp.moving - this.runs) * ease(grounded ? 12 : 4.5, dt);
    const p = 1 - this.landing / 0.3;
    pose.land = this.landing > 0 ? Math.sin(Math.min(1, p * 4.2) * Math.PI * 0.5) * Math.pow(1 - p, 1.55) * 1.48 * this.landForce : 0;

    let goalLean = 0;
    let goalTilt = 0;
    if (dashing) goalLean = grounded ? 0.2 * Math.max(0, gait.out.dirZ) : 0.32;
    else if (!grounded) goalLean = this.airborne(velY, t);
    if (!grounded && !dashing) goalTilt = -this.lead * 0.05 * this.runs;
    if (dashing && !grounded) {
      solePose(this.air.left, 1, 0.24, 0.32, 0.38, 0.05, leg);
      solePose(this.air.right, -1, 0.3, 0.38, 0.4, 0.05, leg);
    }
    goalLean += 0.16 * pose.land;

    // ---- the gait, in its own units
    const out = gait.update({
      t,
      dt,
      root: unitRoot.copy(root.position).divideScalar(size),
      yaw: root.rotation.y,
      grounded,
      dashing,
      velY: velY / size,
      crouch: pose.land * 0.15,
      air: this.air,
      jumpLead: this.lead,
    });
    this.lean += (goalLean * this.nimble - this.lean) * ease(12, dt);
    this.tilt += (goalTilt * this.nimble - this.tilt) * ease(10, dt);
    pose.pitch = out.pitch * this.nimble + this.lean;
    pose.roll = out.roll * this.nimble + this.tilt;
    pose.hipYaw = out.hipYaw;
    pose.speed = out.speed * size;
    pose.dirX = out.dirX;
    pose.dirZ = out.dirZ;
    pose.air += ((grounded ? 0 : 1) - pose.air) * ease(12, dt);
    const sin = Math.sin(root.rotation.y);
    const cos = Math.cos(root.rotation.y);
    pose.stride = clamp((gait.right.pos.x - gait.left.pos.x) * sin + (gait.right.pos.z - gait.left.pos.z) * cos, -1, 1);

    body.position.set(out.hipX * size, this.hipHeight + out.hipY * size, out.hipZ * size);
    body.rotation.set(pose.pitch, 0, pose.roll);
    this.pelvis.rotation.set(-pose.pitch * 0.5, out.hipYaw, 0);

    rootInv.copy(root.quaternion).invert();
    for (const l of [this.left, this.right]) {
      const foot = l.side > 0 ? gait.left : gait.right;
      l.hip.position
        .set(Math.cos(out.hipYaw) * l.side * leg.hipX, 0, -Math.sin(out.hipYaw) * l.side * leg.hipX)
        .applyEuler(body.rotation);
      l.hip.position.x += out.hipX;
      l.hip.position.y += leg.hipY + out.hipY;
      l.hip.position.z += out.hipZ;
      sole.subVectors(foot.sole, unitRoot).applyQuaternion(rootInv);
      boot.copy(rootInv).multiply(foot.quat);
      const yaw = foot.yaw - root.rotation.y;
      const toHip = yaw - out.hipYaw - Math.PI * 2 * Math.round((yaw - out.hipYaw) / (Math.PI * 2));
      solveLeg(l, sole, boot, out.hipYaw + toHip * 0.5, leg);
    }
    this.updateShadow();
    return pose;
  }

  /** Legs in the air: a tuck from standing, a split leap from a run. Returns the lean that goes with it. */
  private airborne(velY: number, t: number): number {
    const vn = clamp(velY / 9.4, -1.2, 1.2);
    const rise = clamp(vn, 0, 1);
    const fall = clamp(-vn, 0, 1);
    const top = Math.max(0, 1 - Math.abs(vn) * 1.45);
    const sum = Math.max(0.001, rise + top + fall);
    const go = Math.pow(this.leap / 0.24, 1.2);
    const at = (a: Phases): number => lerp((a[0] * rise + a[1] * top + a[2] * fall) / sum, a[3], go);
    const run = clamp(this.runs, 0, 1);
    for (const side of [1, -1] as const) {
      const first = (side < 0) === (this.lead > 0);
      const leap = first ? LEAD : TRAIL;
      const mix = (k: keyof AirLeg): number => lerp(at(TUCK[k]), at(leap[k]), run);
      const o = side > 0 ? this.air.left : this.air.right;
      const idle = Math.sin(t * 5 + side) * 0.03 * (1 - run);
      solePose(o, side, mix('hip') + (first ? -0.04 : 0.05) * (1 - run) + idle, mix('knee'), mix('ankle'), 0.05, this.leg);
    }
    return lerp(lerp(0.09 * rise + 0.12 * fall, 0.06, go), 0.23, run);
  }

  /** The smudge under the body; also while it is laid on the deck */
  updateShadow(): void {
    const deck = this.ground();
    const { root, body, size } = this;
    root.updateMatrixWorld();
    hull.set(0, 0, 0).applyMatrix4(body.matrixWorld);
    const under = deck ? deck.heightAt(hull.x, hull.z) : root.position.y;
    const lift = Number.isFinite(under) ? hull.y - under - this.hipHeight : 0;
    [this.gait.left, this.gait.right].forEach((f, i) => {
      this.feet[i].sole.copy(f.sole).multiplyScalar(size);
      this.feet[i].pos.copy(f.pos).multiplyScalar(size);
      this.feet[i].yaw = f.yaw;
    });
    this.shadow.update(deck, root, hull, lift, this.feet[0], this.feet[1], 0);
  }
}

const unitRoot = new THREE.Vector3();
const rootInv = new THREE.Quaternion();
const sole = new THREE.Vector3();
const boot = new THREE.Quaternion();
const hull = new THREE.Vector3();
