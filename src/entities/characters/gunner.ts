import * as THREE from 'three';
import type { WeaponId } from '../../types';
import { WEAPON_MAP } from '../../game/data';
import { createWeaponRig, type WeaponRig } from '../weaponRigs';
import type { Vec } from './tailor';
import type { WalkPose, Walker } from './walker';

/**
 * Everything above the hips of somebody with two arms: a back that bends with the aim, a gun that stays on it, and arms
 * that are solved so that both hands are where the gun wants them.
 */

const X = new THREE.Vector3(1, 0, 0);
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

/** Hangs straight down at rest, palm to the thigh, thumb ahead; the elbow bends forwards */
export class Arm {
  readonly shoulder = new THREE.Group();
  readonly elbow = new THREE.Group();
  readonly wrist = new THREE.Group();

  constructor(
    parent: THREE.Object3D,
    readonly side: 1 | -1,
    at: Vec,
    readonly upper: number,
    readonly fore: number
  ) {
    this.shoulder.position.set(...at);
    this.elbow.position.y = -upper;
    this.wrist.position.y = -fore;
    parent.add(this.shoulder);
    this.shoulder.add(this.elbow);
    this.elbow.add(this.wrist);
  }

  /** Puts the wrist at `at` with the hand turned to `hand`; the elbow leans towards `pole`. All in the space of the parent. */
  reach(at: THREE.Vector3, hand: THREE.Quaternion, pole: THREE.Vector3): void {
    const { upper, fore } = this;
    to.subVectors(at, this.shoulder.position);
    const d = THREE.MathUtils.clamp(to.length(), Math.abs(upper - fore) + 0.02, (upper + fore) * 0.996);
    to.normalize();
    const a = Math.acos(THREE.MathUtils.clamp((upper * upper + d * d - fore * fore) / (2 * upper * d), -1, 1));
    const bend = Math.PI - Math.acos(THREE.MathUtils.clamp((upper * upper + fore * fore - d * d) / (2 * upper * fore), -1, 1));
    out.copy(pole).addScaledVector(to, -pole.dot(to)).normalize();
    // Upper arm, then the hinge: the forearm swings from the upper arm towards the hand
    along.copy(to).multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a));
    hinge.crossVectors(to, along).normalize();
    up.copy(along).negate();
    fwd.crossVectors(hinge, up);
    basis.makeBasis(hinge, up, fwd);
    this.shoulder.quaternion.setFromRotationMatrix(basis);
    this.elbow.quaternion.setFromAxisAngle(X, -bend);
    inv.copy(this.shoulder.quaternion).multiply(this.elbow.quaternion).invert();
    this.wrist.quaternion.copy(inv).multiply(hand);
  }
}

const to = new THREE.Vector3();
const out = new THREE.Vector3();
const along = new THREE.Vector3();
const hinge = new THREE.Vector3();
const up = new THREE.Vector3();
const fwd = new THREE.Vector3();
const basis = new THREE.Matrix4();
const inv = new THREE.Quaternion();

/** Where the free hand takes hold of each gun, from its grip and before scaling */
const HOLD: Record<WeaponId, Vec> = {
  pistol: [0.012, -0.09, 0.02],
  shotgun: [0, 0.03, 0.5],
  plasma: [0, 0.01, 0.42],
  laser: [0, 0.01, 0.4],
  cryo: [0, 0.01, 0.4],
  singularity: [0, 0, 0.36],
  rivet: [0, 0, 0.4],
  welder: [0, 0.02, 0.32],
  thornbow: [0, 0.05, 0.3],
};

export interface GunnerPlan {
  /** Joints up the back, each from the one below; the first from the middle of the hips */
  spine: Vec;
  chest: Vec;
  neck: Vec;
  /** Left shoulder from the chest */
  shoulder: Vec;
  upper: number;
  fore: number;
  /** Middle of the closed left fist from the wrist */
  fist: Vec;
  /** Where the grip of the gun is from the chest, and how big guns are held */
  gun: Vec;
  scale: number;
  /** How far the right shoulder is held back */
  stance: number;
  /** Short of breath at rest, 1 = a person */
  breath?: number;
  /** Holds guns in one hand; the other arm goes where `free` says */
  oneHanded?: boolean;
  /** How far the back follows the aim up and down, 1 = a person */
  supple?: number;
  /** Where the elbows lean, right one first */
  elbows?: [Vec, Vec];
}

export interface GunnerInput {
  t: number;
  dt: number;
  aim: number;
  pose: WalkPose;
  dashing: boolean;
  /** Points a tool instead of the gun */
  building: boolean;
  /** Something is about to happen, so the gun is up */
  alert: boolean;
  happy: number;
}

export class Gunner {
  readonly spine = new THREE.Group();
  readonly chest = new THREE.Group();
  readonly head = new THREE.Group();
  readonly left: Arm;
  readonly right: Arm;
  /** Carries the guns; +Z is where they point */
  readonly aim = new THREE.Group();
  readonly muzzleLight = new THREE.PointLight(0x4effc6, 0, 7.5, 2);
  readonly weapons = new Map<WeaponId, WeaponRig>();
  weapon: WeaponId = 'shotgun';
  recoil = 0;
  /** 0 to 1: how far a drawn weapon is pulled */
  charge = 0;
  /** How the free hand holds on, if not to the gun: a target in the space of the body, blended in by `reach` */
  readonly free = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), reach: 0 };
  /** Swings the gun out of its aim and the arm with it: metres up and ahead, and radians it is tipped down */
  readonly heave = { up: 0, ahead: 0, tip: 0 };

  private since = 10;
  private heat = 0;
  private ready = 0;
  private bob = 0;
  private lastYaw = 0;
  private swing = 0;
  private readonly poleRight: THREE.Vector3;
  private readonly poleLeft: THREE.Vector3;

  constructor(
    private readonly walker: Walker,
    readonly plan: GunnerPlan,
    guns: Iterable<WeaponId>
  ) {
    const { body } = walker;
    this.poleRight = new THREE.Vector3(...(plan.elbows?.[0] ?? [-0.5, -1, -0.35]));
    this.poleLeft = new THREE.Vector3(...(plan.elbows?.[1] ?? [0.45, -1, 0.05]));
    this.spine.position.set(...plan.spine);
    this.chest.position.set(...plan.chest);
    this.head.position.set(...plan.neck);
    body.add(this.spine, this.aim);
    this.spine.add(this.chest);
    this.chest.add(this.head);
    const [sx, sy, sz] = plan.shoulder;
    this.left = new Arm(this.chest, 1, [sx, sy, sz], plan.upper, plan.fore);
    this.right = new Arm(this.chest, -1, [-sx, sy, sz], plan.upper, plan.fore);
    for (const id of guns) {
      const w = createWeaponRig(id);
      w.group.scale.setScalar(plan.scale * (id === 'pistol' ? 0.86 : 1));
      w.group.visible = false;
      this.aim.add(w.group);
      this.weapons.set(id, w);
    }
    this.muzzleLight.position.set(0, 0.1, 1);
    this.aim.add(this.muzzleLight);
  }

  setWeapon(id: WeaponId): void {
    if (!this.weapons.has(id)) return;
    this.weapon = id;
    this.since = 10;
    this.heat = 0;
    this.charge = 0;
    for (const [k, w] of this.weapons) w.group.visible = k === id;
    this.muzzleLight.color.set(WEAPON_MAP[id].color);
  }

  putAway(): void {
    for (const w of this.weapons.values()) w.group.visible = false;
  }

  kick(): void {
    const w = WEAPON_MAP[this.weapon];
    this.recoil = 1;
    this.since = 0;
    this.heat = Math.min(1, this.heat + (w.isContinuous ? 0.018 : 0.35 / w.fireRate + 0.06));
    this.muzzleLight.intensity = 6;
  }

  muzzle(): THREE.Vector3 {
    return this.weapons.get(this.weapon)!.muzzle.getWorldPosition(new THREE.Vector3());
  }

  update(inp: GunnerInput): void {
    const { t, dt, aim, pose } = inp;
    const { plan, walker } = this;
    this.recoil = Math.max(0, this.recoil - dt * 11);
    this.since += dt;
    this.heat = Math.max(0, this.heat - dt * 0.45);
    this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 60);

    const up = inp.building ? 0 : inp.alert || this.since < 2.5 ? 1 : 0.25;
    this.ready += (up - this.ready) * ease(this.since < 0.2 ? 60 : 9, dt);
    const slack = 1 - this.ready;
    const breathe = Math.sin(t * 1.7) * (plan.breath ?? 1);
    const run = Math.min(1, pose.speed / 8);

    // ---- back and head
    const yaw = walker.root.rotation.y;
    const turned = yaw - this.lastYaw - Math.PI * 2 * Math.round((yaw - this.lastYaw) / (Math.PI * 2));
    this.lastYaw = yaw;
    this.swing += (THREE.MathUtils.clamp(turned / dt, -6, 6) - this.swing) * ease(9, dt);
    this.bob += dt * (3 + pose.speed);
    const twist = -plan.stance * (0.55 + 0.45 * this.ready);
    const bend = aim * (plan.supple ?? 1);
    this.spine.rotation.set(bend * 0.16 - pose.pitch * 0.35 + breathe * 0.008 + pose.land * 0.18, twist * 0.4 + pose.stride * 0.1 * run, -pose.roll * 0.4);
    this.chest.rotation.set(bend * 0.26 - pose.pitch * 0.3 - breathe * 0.01 - this.recoil * 0.05, twist * 0.6 - pose.stride * 0.05 * run, -pose.roll * 0.3);
    const happy = inp.happy > 0 ? Math.sin(t * 11) * 0.12 * Math.min(1, inp.happy) : 0;
    this.head.rotation.set(
      aim * 0.42 - pose.pitch * 0.3 - pose.land * 0.2 + slack * 0.05 + breathe * 0.008,
      -twist + this.swing * 0.03 + Math.sin(t * 0.43) * Math.sin(t * 0.31) * 0.3 * slack * (1 - run),
      happy - this.swing * 0.012
    );

    // ---- the gun hangs from the chest but keeps its own aim
    walker.body.updateMatrixWorld(true);
    chestAt.set(0, 0, 0).applyMatrix4(this.chest.matrixWorld);
    walker.body.worldToLocal(chestAt);
    level.setFromEuler(walker.body.rotation).invert();
    const droop = slack * 0.38 + (inp.building ? 0.25 : 0);
    tip.set(aim * (1 - slack * 0.4) - this.recoil * 0.07 + droop + pose.land * 0.12 + this.heave.tip, slack * 0.42 - this.swing * 0.02, -slack * 0.12, 'YXZ');
    turn.setFromEuler(tip);
    this.aim.quaternion.copy(level).multiply(turn);
    // Turns about a point behind the grip, near the shoulder
    grip.set(plan.gun[0], plan.gun[1], plan.gun[2]);
    grip.x += slack * 0.05 + Math.cos(this.bob * 0.9) * 0.006 * run;
    grip.y += breathe * 0.004 - slack * 0.05 + Math.sin(this.bob * 1.8) * 0.008 * run - pose.land * 0.05;
    grip.y += this.heave.up;
    grip.z += this.heave.ahead - this.recoil * 0.05;
    this.aim.position.copy(grip.applyQuaternion(pitchOnly.setFromAxisAngle(X, aim * 0.75))).applyQuaternion(level).add(chestAt);
    const w = this.weapons.get(this.weapon);
    if (!w) return;
    w.update({ t, dt, recoil: this.recoil, since: this.since, heat: this.heat, charge: this.charge });

    // ---- hands
    this.aim.updateMatrixWorld(true);
    toChest.copy(this.chest.matrixWorld).invert().multiply(w.group.matrixWorld);
    const s = w.group.scale.x;
    chestTurn.setFromRotationMatrix(rotOnly.extractRotation(toChest));
    const [fx, fy, fz] = plan.fist;
    // Right: closed round the grip
    handTurn.copy(chestTurn).multiply(RIGHT);
    handAt.set(0, -0.085, -0.012).applyMatrix4(toChest).sub(fist.set(-fx, fy, fz).applyQuaternion(handTurn));
    this.right.reach(handAt, handTurn, this.poleRight);
    // Left: under the fore-end, or round the other hand on a sidearm
    if (!plan.oneHanded) {
      const small = this.weapon === 'pistol';
      handTurn.copy(chestTurn).multiply(small ? LEFT_WRAP : LEFT_UNDER);
      handAt.set(...HOLD[this.weapon]);
      if (!small) handAt.y -= 0.012 / s;
      handAt.applyMatrix4(toChest).sub(fist.set(fx, fy, fz).applyQuaternion(handTurn));
    }
    if (this.free.reach > 0.001 || plan.oneHanded) {
      // From the space of the body into that of the chest
      freeAt.copy(this.free.at);
      walker.body.localToWorld(freeAt);
      this.chest.worldToLocal(freeAt);
      const k = plan.oneHanded ? 1 : THREE.MathUtils.smoothstep(this.free.reach, 0, 1);
      handAt.lerp(freeAt, k);
      freeTurn.setFromRotationMatrix(rotOnly.extractRotation(this.chest.matrixWorld)).invert();
      freeTurn.multiply(bodyTurn.setFromRotationMatrix(rotOnly.extractRotation(walker.body.matrixWorld))).multiply(this.free.turn);
      handTurn.slerp(freeTurn, k);
    }
    this.left.reach(handAt, handTurn, this.poleLeft);
  }

  dispose(): void {
    for (const w of this.weapons.values()) w.dispose();
  }
}

const euler = (x: number, y: number, z: number): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
/** Fingers ahead, thumb up */
const RIGHT = euler(-Math.PI / 2 + 0.16, 0, 0);
/** Palm up under the barrel, fingers round the far side, wrist trailing */
const LEFT_UNDER = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2 - 0.55).multiply(new THREE.Quaternion().setFromAxisAngle(X, -0.62));
/** Fingers ahead over those of the right hand */
const LEFT_WRAP = euler(-Math.PI / 2 + 0.42, -0.35, 0);
const chestAt = new THREE.Vector3();
const level = new THREE.Quaternion();
const turn = new THREE.Quaternion();
const pitchOnly = new THREE.Quaternion();
const tip = new THREE.Euler();
const grip = new THREE.Vector3();
const toChest = new THREE.Matrix4();
const rotOnly = new THREE.Matrix4();
const chestTurn = new THREE.Quaternion();
const handTurn = new THREE.Quaternion();
const handAt = new THREE.Vector3();
const fist = new THREE.Vector3();
const freeAt = new THREE.Vector3();
const freeTurn = new THREE.Quaternion();
const bodyTurn = new THREE.Quaternion();
