import * as THREE from 'three';
import type { AlienAnimState, AlienSpeciesId, WalkingId } from '../types';
import { createRooted, isRooted } from './hive';
import type { TextureLibrary } from '../graphics/textures';
import { raiseBeast, type Beast } from './beasts';
import { isBoundTo, makeDrawable, type DrawUniforms } from './alienDraw';
import type { StiltmothWingRig } from './stiltmoth';

export interface LimbRig {
  pivot: THREE.Object3D;
  lowerPivot: THREE.Object3D;
  upperRestVec: THREE.Vector3;
  lowerRestVec: THREE.Vector3;
  limbRadius: number;
  side: number;
}

export interface RagdollBodySphere {
  center: THREE.Vector3;
  radius: number;
}

export interface VerletParticle {
  pos: THREE.Vector3;
  prev: THREE.Vector3;
  radius: number;
  invMass: number;
}

export interface LimbRagdollChain {
  hipLocal: THREE.Vector3;
  upperStartDir: THREE.Vector3;
  upperStartQuat: THREE.Quaternion;
  upperLen: number;
  knee: VerletParticle;
  lowerStartDir?: THREE.Vector3;
  lowerStartQuat?: THREE.Quaternion;
  lowerLen: number;
  tip?: VerletParticle;
  splayDir: THREE.Vector3;
  /** Where knee and ankle are drawn to once it is dead, when that begins, and when it lets go for a moment */
  curl?: { knee: THREE.Vector3; tip: THREE.Vector3; wait: number; twitch: number; flat: boolean };
  /** How fast hip and knee are turning, radians a second */
  upperPace: number;
  lowerPace: number;
}

export interface HeadRagdollState {
  neckLocal: THREE.Vector3;
  startDir: THREE.Vector3;
  startQuat: THREE.Quaternion;
  len: number;
  tip: VerletParticle;
  tiltBias: THREE.Vector3;
  /** How fast it is turning, radians a second */
  pace: number;
}

export interface AlienRagdollState {
  initialized: boolean;
  bodyX: number;
  bodyY: number;
  bodyZ: number;
  bodyVx: number;
  bodyVy: number;
  bodyVz: number;
  bounced: boolean;
  bounceCount: number;
  bodyRx: number;
  bodyRy: number;
  bodyRz: number;
  bodyVrx: number;
  bodyVry: number;
  bodyVrz: number;
  bodyTrx: number;
  bodyTry: number;
  bodyTrz: number;
  bodyImpactSpin: number;
  head?: HeadRagdollState;
  legs: LimbRagdollChain[];
  arms: LimbRagdollChain[];
  settleHold: number;
  /** Seconds since it died, was last shot or was let go of */
  quiet: number;
}

export interface AlienVisualRig {
  root: THREE.Group;
  body: THREE.Group;
  head?: THREE.Object3D;
  headTipLocal?: THREE.Vector3;
  legs: LimbRig[];
  arms: LimbRig[];
  stiltmoth?: StiltmothWingRig;
  /** What moves it: everything but what is rooted to the spot */
  beast?: Beast;
  ragdollBodySpheres?: RagdollBodySphere[];
  emissiveMats: Array<{ mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial; baseIntensity: number }>;
  statusMats: Array<{ mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial; baseColor: THREE.Color; baseIntensity: number }>;
  clonedMaterials?: THREE.Material[];
  /** Draws the whole alien through a point, see `alienDraw.ts` */
  draw: DrawUniforms;
  species: AlienSpeciesId;
  /** Of the whole body, 1 is what the species has */
  size?: number;
  baseY: number;
  hitFlash: number;
  crushSquash?: number;
  deathTime: number;
  deathVariant: number;
  deathFlipSign: number;
  deathDuration: number;
  deathGroundY: number;
  deathSupportPoints: THREE.Vector3[];
  deathSettled: boolean;
  ragdoll?: AlienRagdollState;
  attackPhase: number;
}

export function disposeAlienRig(rig: AlienVisualRig): void {
  rig.beast?.dispose();
  if (!rig.clonedMaterials) return;
  for (const m of rig.clonedMaterials) m.dispose();
  rig.clonedMaterials.length = 0;
}

/** A copy of one of this alien's materials that is its own, and goes with it when it is disposed of */
export function ownAlienMaterial(rig: AlienVisualRig, mat: THREE.Material): THREE.Material {
  const own = makeDrawable(mat.clone(), rig.draw);
  rig.clonedMaterials?.push(own);
  return own;
}

/** Gives the alien its own copy of everything it shares with its kind, so `rig.draw` moves all of it */
export function prepareAlienDraw(rig: AlienVisualRig): void {
  const owned = new Map<THREE.Material, THREE.Material>();
  const own = (mat: THREE.Material): THREE.Material => {
    if (isBoundTo(mat, rig.draw)) return mat;
    let copy = owned.get(mat);
    if (!copy) owned.set(mat, (copy = ownAlienMaterial(rig, mat)));
    return copy;
  };
  rig.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
    mesh.frustumCulled = false; // it is about to be somewhere its bounds are not
  });
}

export function createAlienRig(species: AlienSpeciesId, tex: TextureLibrary): AlienVisualRig {
  return isRooted(species) ? createRooted(species, tex) : raiseBeast(species, tex);
}

export function getDeathDurationForSpecies(species: AlienSpeciesId, variant: number): number {
  switch (species as WalkingId) {
    case 'drone':
      return variant === 0 ? 1.4 : variant === 1 ? 1.25 : 1.45;
    case 'stalker':
      return variant === 0 ? 1.65 : variant === 1 ? 1.75 : 1.65;
    case 'squid':
      return variant === 0 ? 1.8 : variant === 1 ? 1.65 : 1.85;
    case 'spitter':
      return variant === 0 ? 1.65 : variant === 1 ? 1.55 : 1.75;
    case 'juggernaut':
      return variant === 0 ? 1.95 : variant === 1 ? 1.8 : 1.9;
    case 'matriarch':
      return variant === 0 ? 2.15 : variant === 1 ? 2.0 : 2.1;
  }
}

const tmpDeathQuat = new THREE.Quaternion();
const tmpDeathPt = new THREE.Vector3();
const tmpDeltaQ = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();
const tmpVecA = new THREE.Vector3();
const tmpVecB = new THREE.Vector3();
const tmpVecD = new THREE.Vector3();
const tmpVecE = new THREE.Vector3();
const tmpBodyQuat = new THREE.Quaternion();
const tmpBodyInvQuat = new THREE.Quaternion();
const tmpUpperWorldQ = new THREE.Quaternion();
const tmpUpperInvQ = new THREE.Quaternion();
const tmpSphereCenter = new THREE.Vector3();
const tmpRootYAxis = new THREE.Vector3(0, 1, 0);
const tmpRootXAxis = new THREE.Vector3(1, 0, 0);
const tmpRootZAxis = new THREE.Vector3(0, 0, 1);

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

function pushOutOfBodySpheres(
  pos: THREE.Vector3,
  radius: number,
  bodyPos: THREE.Vector3,
  bodyQuat: THREE.Quaternion,
  bodyScale: THREE.Vector3,
  spheres: RagdollBodySphere[] | undefined,
  marginScale = 1.0,
  floorY?: number
): boolean {
  if (!spheres || spheres.length === 0) return false;
  let hit = false;
  for (let i = 0; i < spheres.length; i++) {
    const s = spheres[i];
    tmpSphereCenter
      .set(s.center.x * bodyScale.x, s.center.y * bodyScale.y, s.center.z * bodyScale.z)
      .applyQuaternion(bodyQuat)
      .add(bodyPos);
    const minDist = (s.radius * Math.max(bodyScale.x, bodyScale.z) * marginScale) + radius;
    tmpVecA.subVectors(pos, tmpSphereCenter);
    const dSq = tmpVecA.lengthSq();
    if (dSq < minDist * minDist) {
      hit = true;
      const d = Math.sqrt(dSq);
      // If resting on/near the floor underneath a heavy torso, slide horizontally OUTWARD
      // so limbs/tentacles never get pinched between body sphere and floor!
      if (floorY !== undefined && pos.y <= floorY + radius + 0.08 && tmpVecA.y < 0.25) {
        const dy = pos.y - tmpSphereCenter.y;
        const reqH = Math.sqrt(Math.max(0.01, minDist * minDist - dy * dy));
        const hLen = Math.hypot(tmpVecA.x, tmpVecA.z);
        if (hLen > 1e-4) {
          pos.x = tmpSphereCenter.x + (tmpVecA.x / hLen) * reqH;
          pos.z = tmpSphereCenter.z + (tmpVecA.z / hLen) * reqH;
        } else {
          pos.x = tmpSphereCenter.x + reqH;
        }
      } else if (d > 1e-4) {
        pos.addScaledVector(tmpVecA, (minDist - d) / d);
      } else {
        pos.y += minDist;
      }
    }
  }
  return hit;
}

function enforceDistanceConstraint(
  a: VerletParticle,
  b: VerletParticle,
  restLen: number
): void {
  tmpVecA.subVectors(b.pos, a.pos);
  const dSq = tmpVecA.lengthSq();
  if (dSq < 1e-8) return;
  const d = Math.sqrt(dSq);
  const wSum = a.invMass + b.invMass;
  if (wSum <= 0) return;
  const diff = (d - restLen) / (d * wSum);
  if (a.invMass > 0) a.pos.addScaledVector(tmpVecA, diff * a.invMass);
  if (b.invMass > 0) b.pos.addScaledVector(tmpVecA, -diff * b.invMass);
}

function clampParticleStep(p: VerletParticle, maxStep: number): void {
  const dx = p.pos.x - p.prev.x;
  const dy = p.pos.y - p.prev.y;
  const dz = p.pos.z - p.prev.z;
  const dSq = dx * dx + dy * dy + dz * dz;
  if (dSq > maxStep * maxStep) {
    const s = maxStep / Math.sqrt(dSq);
    p.prev.set(p.pos.x - dx * s, p.pos.y - dy * s, p.pos.z - dz * s);
  }
}

/** Set while a ragdoll that hangs from a drone is being stepped: its limbs feel the ride and touch the ship */
let slung: {
  world: RagdollWorld;
  /** Pull on the limbs (m/s²) in the rig's own frame, as the body speeds up, slows down and falls */
  ax: number;
  ay: number;
  az: number;
  /** The rig's place in the world */
  x: number;
  y: number;
  z: number;
  cos: number;
  sin: number;
} | null = null;
const limbContact: RagdollContact = { nx: 0, ny: 1, nz: 0 };

function dragParticle(p: VerletParticle, dt: number): void {
  if (!slung) return;
  p.pos.x += slung.ax * dt * dt;
  p.pos.y += slung.ay * dt * dt;
  p.pos.z += slung.az * dt * dt;
}

function collideParticle(p: VerletParticle): void {
  if (!slung) return;
  const { cos, sin } = slung;
  let x = slung.x + p.pos.x * cos + p.pos.z * sin;
  let y = slung.y + p.pos.y;
  let z = slung.z - p.pos.x * sin + p.pos.z * cos;
  let hit = false;
  for (let i = 0; i < 2; i++) {
    const d = slung.world.contact(x, y, z, p.radius, limbContact);
    if (d <= 0) break;
    hit = true;
    x += limbContact.nx * d;
    y += limbContact.ny * d;
    z += limbContact.nz * d;
  }
  if (!hit) return;
  const wx = x - slung.x;
  const wz = z - slung.z;
  p.pos.set(wx * cos - wz * sin, y - slung.y, wx * sin + wz * cos);
  p.prev.lerp(p.pos, 0.4);
}

function createVerletParticle(pos: THREE.Vector3, radius: number, invMass = 1): VerletParticle {
  return {
    pos: pos.clone(),
    prev: pos.clone(),
    radius,
    invMass,
  };
}

/** From the bone that carries a joint to the body */
function carryToBody(joint: THREE.Object3D, at: THREE.Vector3): void {
  for (let p = joint.parent; p && p.type !== 'Group'; p = p.parent) at.applyQuaternion(p.quaternion).add(p.position);
}

function buildLimbRagdollChains(
  rig: AlienVisualRig,
  limbs: LimbRig[],
  bodyQuat: THREE.Quaternion,
  impulseDir: THREE.Vector3 | null,
  isArm: boolean,
  onBack: boolean
): LimbRagdollChain[] {
  const bPos = rig.body.position;
  const bScale = rig.body.scale;
  const floorY = rig.deathGroundY;

  return limbs.map((limb, index) => {
    const curl = isArm ? undefined : rig.beast?.kind.curl?.(index, onBack);
    const hipLocal = limb.pivot.position.clone();
    // A hind leg may hang on the rump, and that on the body
    carryToBody(limb.pivot, hipLocal);
    const hipRoot = tmpVecA
      .set(hipLocal.x * bScale.x, hipLocal.y * bScale.y, hipLocal.z * bScale.z)
      .applyQuaternion(bodyQuat)
      .add(bPos)
      .clone();

    const upperStartQuat = limb.pivot.quaternion.clone();
    const radius = limb.limbRadius ?? 0.08;

    let kneeLocalInPivot: THREE.Vector3;
    let upperLen: number;
    let lowerLen = 0;
    let lowerStartQuat: THREE.Quaternion | undefined;
    let lowerStartDir: THREE.Vector3 | undefined;

    if (limb.lowerPivot && limb.upperRestVec && limb.lowerRestVec) {
      kneeLocalInPivot = limb.upperRestVec.clone();
      upperLen = Math.max(0.18, kneeLocalInPivot.length());
      lowerLen = Math.max(0.18, limb.lowerRestVec.length());
      lowerStartQuat = limb.lowerPivot.quaternion.clone();
      lowerStartDir = limb.lowerRestVec.clone().normalize();
    } else {
      kneeLocalInPivot = new THREE.Vector3(limb.side * 0.4, -0.5, 0.1);
      upperLen = kneeLocalInPivot.length();
    }

    const upperStartDir = kneeLocalInPivot.clone().normalize();
    const kneeInBodyDir = upperStartDir.clone().applyQuaternion(upperStartQuat);
    const kneeRoot = hipRoot.clone().addScaledVector(kneeInBodyDir.clone().applyQuaternion(bodyQuat), upperLen);
    if (kneeRoot.y < floorY + radius) kneeRoot.y = floorY + radius;

    const kneeParticle = createVerletParticle(kneeRoot, radius, 1.0);
    const ix = (impulseDir ? impulseDir.x * randRange(0.008, 0.022) : 0) + randRange(-0.012, 0.012);
    const iz = (impulseDir ? impulseDir.z * randRange(0.008, 0.022) : 0) + randRange(-0.012, 0.012);
    kneeParticle.prev.set(kneeRoot.x - ix, kneeRoot.y - randRange(-0.01, 0.015), kneeRoot.z - iz);

    let tipParticle: VerletParticle | undefined;
    if (limb.lowerPivot && lowerStartQuat && lowerStartDir) {
      const tipInBodyDir = lowerStartDir
        .clone()
        .applyQuaternion(lowerStartQuat)
        .applyQuaternion(upperStartQuat);
      const tipRoot = kneeRoot.clone().addScaledVector(tipInBodyDir.applyQuaternion(bodyQuat), lowerLen);
      if (tipRoot.y < floorY + radius * 0.75) tipRoot.y = floorY + radius * 0.75;
      tipParticle = createVerletParticle(tipRoot, radius * 0.78, 1.0);
      tipParticle.prev.set(tipRoot.x - ix * 1.15, tipRoot.y - randRange(-0.01, 0.018), tipRoot.z - iz * 1.15);
    }

    const splayDir = new THREE.Vector3(
      limb.side * randRange(0.65, 1.15) + randRange(-0.25, 0.25),
      0,
      Math.sign(hipLocal.z || (isArm ? 1 : -1)) * randRange(0.15, 0.75) + randRange(-0.35, 0.35)
    ).normalize();

    return {
      hipLocal,
      upperStartDir,
      upperStartQuat,
      upperLen,
      knee: kneeParticle,
      lowerStartDir,
      lowerStartQuat,
      lowerLen,
      tip: tipParticle,
      splayDir,
      curl: curl && { flat: !onBack, knee: curl[0], tip: curl[1], wait: randRange(0.02, 0.5), twitch: Math.random() < 0.3 ? randRange(1.1, 1.5) : 9 },
      upperPace: 2,
      lowerPace: 2,
    };
  });
}

function buildHeadRagdoll(
  rig: AlienVisualRig,
  bodyQuat: THREE.Quaternion,
  impulseDir: THREE.Vector3 | null
): HeadRagdollState | undefined {
  if (!rig.head) return undefined;
  const neckLocal = rig.head.position.clone();
  const neckRoot = tmpVecA
    .set(neckLocal.x * rig.body.scale.x, neckLocal.y * rig.body.scale.y, neckLocal.z * rig.body.scale.z)
    .applyQuaternion(bodyQuat)
    .add(rig.body.position)
    .clone();

  const localTip = rig.headTipLocal ? rig.headTipLocal.clone() : new THREE.Vector3(0, 0, 0.5);
  const len = Math.max(0.28, localTip.length());
  const startDir = localTip.clone().normalize();
  const startQuat = rig.head.quaternion.clone();
  const tipRoot = neckRoot
    .clone()
    .addScaledVector(startDir.clone().applyQuaternion(startQuat).applyQuaternion(bodyQuat), len);
  if (tipRoot.y < rig.deathGroundY + 0.14) tipRoot.y = rig.deathGroundY + 0.14;

  const tip = createVerletParticle(
    tipRoot,
    rig.species === 'juggernaut' || rig.species === 'matriarch' ? 0.32 : 0.16,
    1
  );
  if (impulseDir) {
    tip.prev.set(
      tipRoot.x - impulseDir.x * 0.018,
      tipRoot.y - 0.006,
      tipRoot.z - impulseDir.z * 0.018
    );
  }
  const tiltBias = new THREE.Vector3(
    rig.deathFlipSign * randRange(0.25, 0.65),
    -0.5,
    randRange(-0.25, 0.25)
  ).normalize();

  return {
    neckLocal,
    startDir,
    startQuat,
    len,
    tip,
    tiltBias,
    pace: 1,
  };
}

export function getCrushMinScaleY(species: AlienSpeciesId): number {
  switch (species as WalkingId) {
    case 'drone':
      return 0.24;
    case 'stalker':
      return 0.28;
    case 'squid':
      return 0.26;
    case 'spitter':
      return 0.30;
    case 'juggernaut':
      return 0.44;
    case 'matriarch':
      return 0.50;
  }
}

/**
 * From a way to fall to the nearest way to lie: rolls the body, in thought, to where its weight cannot sink any lower.
 * A toad ends on its belly or its side like this, and not balanced on its jaw.
 */
function comeToRest(rig: AlienVisualRig, rx: number, rz: number): [number, number] {
  const pts = rig.deathSupportPoints;
  const weight = tmpVecB.set(0, 0, 0);
  let all = 0;
  for (const b of rig.ragdollBodySpheres ?? []) {
    const m = b.radius ** 3;
    weight.addScaledVector(b.center, m);
    all += m;
  }
  if (!all || !pts.length) return [rx, rz];
  weight.divideScalar(all);
  const euler = new THREE.Euler(0, 0, 0, rig.body.rotation.order);
  const height = (x: number, z: number): number => {
    tmpDeathQuat.setFromEuler(euler.set(x, 0, z));
    let low = Infinity;
    for (const p of pts) low = Math.min(low, tmpDeathPt.copy(p).applyQuaternion(tmpDeathQuat).y);
    return tmpDeathPt.copy(weight).applyQuaternion(tmpDeathQuat).y - low;
  };
  let at = height(rx, rz);
  // With a long stride first: nobody stays balanced on a nose or a horn
  for (let step = 0.55, n = 0; step > 0.02 && n < 90; n++) {
    let bx = 0;
    let bz = 0;
    let best = at - 1e-4;
    for (const [x, z] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const h = height(rx + x, rz + z);
      if (h < best) [best, bx, bz] = [h, x, z];
    }
    if (!bx && !bz) step /= 2;
    else [at, rx, rz] = [best, rx + bx, rz + bz];
  }
  return [rx, rz];
}

export function triggerAlienDeathPose(
  rig: AlienVisualRig,
  variant?: number,
  flipSign?: number,
  impulseDir?: THREE.Vector3,
  options?: { crushed?: boolean }
): void {
  const crushed = Boolean(options?.crushed);
  const v = crushed ? 1 : variant !== undefined ? ((variant % 3) + 3) % 3 : Math.floor(Math.random() * 3);
  const s = flipSign !== undefined ? (flipSign >= 0 ? 1 : -1) : Math.random() < 0.5 ? -1 : 1;
  rig.deathVariant = v;
  rig.deathFlipSign = s;
  rig.deathDuration = crushed ? Math.min(0.45, getDeathDurationForSpecies(rig.species, v)) : getDeathDurationForSpecies(rig.species, v);
  rig.deathTime = 0;
  rig.deathSettled = false;
  rig.crushSquash = crushed ? 1.0 : 0;

  let imp: THREE.Vector3 | null = null;
  if (impulseDir && !crushed) {
    imp = new THREE.Vector3(impulseDir.x, 0, impulseDir.z);
    if (imp.lengthSq() > 1e-4) imp.normalize();
    else imp = null;
  }

  let bodyTrx = 0;
  let bodyTry = randRange(-0.48, 0.48);
  let bodyTrz = 0;
  let vrx = 0;
  let vry = randRange(-1.4, 1.4);
  let vrz = 0;
  let bodyVy = crushed ? 0 : randRange(0.6, 1.9);
  let bodyVx = crushed ? 0 : imp ? imp.x * randRange(1.4, 2.8) : randRange(-0.35, 0.35);
  let bodyVz = crushed ? 0 : imp ? imp.z * randRange(1.4, 2.8) : randRange(-0.35, 0.35);

  if (rig.species === 'drone') {
    if (v === 0) {
      bodyTrx = randRange(-0.24, 0.24);
      bodyTrz = s * randRange(2.88, 3.12);
      vrz = s * randRange(5.8, 8.6);
      bodyVy = randRange(2.0, 3.1);
    } else if (v === 1) {
      bodyTrx = randRange(-0.14, 0.26);
      bodyTrz = s * randRange(0.18, 0.44);
      vrx = randRange(-2.0, 1.5);
      bodyVy = randRange(0.4, 1.2);
    } else {
      bodyTrx = randRange(-0.2, 0.3);
      bodyTrz = s * randRange(1.36, 1.72);
      vrz = s * randRange(4.4, 6.8);
      bodyVy = randRange(1.1, 2.1);
    }
  } else if (rig.species === 'stalker') {
    if (v === 0) {
      bodyTrx = randRange(1.3, 1.56);
      bodyTrz = s * randRange(0.18, 0.56);
      vrx = randRange(2.8, 4.6);
      bodyVy = randRange(0.3, 0.9);
    } else if (v === 1) {
      bodyTrx = randRange(-1.58, -1.34);
      bodyTrz = s * randRange(0.14, 0.52);
      vrx = randRange(-5.0, -3.0);
      bodyVy = randRange(0.9, 1.9);
    } else {
      bodyTrx = randRange(-0.22, 0.38);
      bodyTrz = s * randRange(1.34, 1.66);
      vrz = s * randRange(3.6, 5.8);
      bodyVy = randRange(0.4, 1.3);
    }
  } else if (rig.species === 'squid') {
    bodyVy = randRange(-0.8, 0.9);
    if (v === 0) {
      bodyTrx = randRange(-0.32, 0.38);
      bodyTrz = s * randRange(1.42, 1.72);
      bodyTry = s * randRange(0.6, 1.8);
      vrz = s * randRange(3.2, 5.2);
    } else if (v === 1) {
      bodyTrx = randRange(1.34, 1.58);
      bodyTrz = s * randRange(0.18, 0.54);
      vrx = randRange(2.8, 4.4);
    } else {
      bodyTrx = randRange(-1.66, -1.38);
      bodyTrz = s * randRange(0.24, 0.68);
      vrx = randRange(-4.0, -2.2);
    }
  } else if (rig.species === 'spitter') {
    if (v === 0) {
      bodyTrx = randRange(-0.18, 0.28);
      bodyTrz = s * randRange(1.32, 1.64);
      vrz = s * randRange(3.0, 4.8);
      bodyVy = randRange(0.4, 1.3);
    } else if (v === 1) {
      bodyTrx = randRange(0.55, 1.1);
      bodyTrz = s * randRange(0.18, 0.48);
      vrx = randRange(2.0, 3.4);
      bodyVy = randRange(0.2, 0.7);
    } else {
      bodyTrx = randRange(-2.85, -2.4);
      bodyTrz = s * randRange(0.18, 0.45);
      vrx = randRange(-4.5, -2.9);
      bodyVy = randRange(1.0, 2.0);
    }
  } else if (rig.species === 'juggernaut') {
    bodyVx *= 0.4;
    bodyVz *= 0.4;
    if (v === 0) {
      bodyTrx = randRange(-0.12, 0.28);
      bodyTrz = s * randRange(1.38, 1.62);
      vrz = s * randRange(1.5, 2.7);
      bodyVy = randRange(0.05, 0.45);
    } else if (v === 1) {
      bodyTrx = randRange(1.22, 1.48);
      bodyTrz = s * randRange(0.15, 0.42);
      vrx = randRange(1.6, 2.9);
      bodyVy = randRange(0.05, 0.35);
    } else {
      bodyTrx = randRange(-2.7, -2.35);
      bodyTrz = s * randRange(0.12, 0.42);
      vrx = randRange(-4.2, -3.0);
      bodyVy = randRange(0.1, 0.55);
    }
  } else {
    bodyVx *= 0.35;
    bodyVz *= 0.35;
    if (v === 0) {
      bodyTrx = randRange(-0.14, 0.28);
      bodyTrz = s * randRange(1.28, 1.56);
      vrz = s * randRange(1.5, 2.5);
      bodyVy = randRange(0.1, 0.6);
    } else if (v === 1) {
      bodyTrx = randRange(1.2, 1.46);
      bodyTrz = s * randRange(0.12, 0.38);
      vrx = randRange(1.5, 2.6);
      bodyVy = randRange(0.05, 0.45);
    } else {
      bodyTrx = randRange(-1.46, -1.24);
      bodyTrz = s * randRange(0.16, 0.46);
      vrx = randRange(-2.5, -1.3);
      bodyVy = randRange(0.15, 0.7);
    }
  }

  if (imp && rig.species !== 'juggernaut' && rig.species !== 'matriarch') {
    vrx += imp.z * randRange(1.0, 2.4);
    vrz -= imp.x * randRange(1.0, 2.4);
  }

  if (rig.beast) {
    // The heavier it is, the slower it begins to topple. It still has the swing of whatever it was doing.
    const heavy = rig.species === 'matriarch' ? 0.25 : rig.species === 'juggernaut' ? 0.4 : 0.55;
    const swing = rig.beast.letGo(tmpVecA);
    vrx = vrx * heavy + swing.x;
    vry = vry * heavy + swing.y;
    vrz = vrz * heavy + swing.z;
    if (rig.species === 'spitter' && v < 2) {
      // So squat a body rolls back on to its belly whichever way it falls: here it stays on its flank, or drops like a sack
      bodyTrx = randRange(-0.08, 0.1);
      bodyTrz = s * (v ? randRange(0.03, 0.12) : randRange(1.05, 1.3));
    } else if (rig.species === 'juggernaut' && v === 2) {
      // A shell this round lies still whichever way up it is: thrown back, it rolls on over its shoulder, legs in the air
      bodyTrx = randRange(-0.35, -0.1);
      bodyTrz = s * randRange(1.9, 2.25);
      vrz += s * randRange(1.2, 2);
    } else if (rig.species === 'squid' && v === 0) {
      // Half on its side and half on its face
      bodyTrx = randRange(0.7, 1);
    } else [bodyTrx, bodyTrz] = comeToRest(rig, bodyTrx, bodyTrz);
  }

  const bodyQuat = tmpBodyQuat.setFromEuler(rig.body.rotation).clone();
  const onBack = tmpVecA.set(0, 1, 0).applyEuler(new THREE.Euler(bodyTrx, 0, bodyTrz, rig.body.rotation.order)).y < 0.2;
  const legs = buildLimbRagdollChains(rig, rig.legs, bodyQuat, imp, false, onBack);
  const arms = buildLimbRagdollChains(rig, rig.arms, bodyQuat, imp, true, onBack);
  const head = buildHeadRagdoll(rig, bodyQuat, imp);

  rig.ragdoll = {
    initialized: true,
    bodyX: rig.body.position.x,
    bodyY: Math.max(rig.deathGroundY, rig.body.position.y),
    bodyZ: rig.body.position.z,
    bodyVx,
    bodyVy,
    bodyVz,
    bounced: false,
    bounceCount: 0,
    bodyRx: rig.body.rotation.x,
    bodyRy: rig.body.rotation.y,
    bodyRz: rig.body.rotation.z,
    bodyVrx: vrx,
    bodyVry: vry,
    bodyVrz: vrz,
    bodyTrx,
    bodyTry,
    bodyTrz,
    bodyImpactSpin: s * randRange(0.45, 0.95),
    head,
    legs,
    arms,
    settleHold: 0,
    quiet: 0,
  };
}

function nudgeVerletParticle(
  p: VerletParticle,
  ix: number,
  iy: number,
  iz: number,
  maxStepVel = 0.055
): void {
  let vx = p.pos.x - p.prev.x + ix;
  let vy = p.pos.y - p.prev.y + iy;
  let vz = p.pos.z - p.prev.z + iz;
  const lenSq = vx * vx + vy * vy + vz * vz;
  if (lenSq > maxStepVel * maxStepVel) {
    const s = maxStepVel / Math.sqrt(lenSq);
    vx *= s;
    vy *= s;
    vz *= s;
  }
  p.prev.set(p.pos.x - vx, p.pos.y - vy, p.pos.z - vz);
}

/**
 * Wakes a settled ragdoll corpse and applies a directional local-space momentum impulse
 * to the torso and all Verlet chains (head, limbs, tail, tentacles) without popping
 * completed death visuals.
 */
export function applyAlienRagdollImpulse(
  rig: AlienVisualRig,
  localDir: THREE.Vector3,
  options?: {
    strength?: number;
    upKick?: number;
    flash?: number;
    continuous?: boolean;
    dt?: number;
  }
): void {
  const rd = rig.ragdoll;
  if (!rd || !rd.initialized) return;

  const continuous = Boolean(options?.continuous);
  const dtScale = continuous ? Math.min(0.05, Math.max(0.004, options?.dt ?? 0.016)) * 28 : 1;
  const crushed = (rig.crushSquash ?? 0) > 0.2;
  const crushMul = crushed ? 0.35 : 1.0;
  const str = (options?.strength ?? 1.0) * crushMul * dtScale;
  if (str <= 0.0001) return;

  let dx = localDir.x;
  let dz = localDir.z;
  const dLen = Math.hypot(dx, dz);
  if (dLen > 1e-4) {
    dx /= dLen;
    dz /= dLen;
  } else {
    dx = 0;
    dz = 1;
  }

  // Wake ragdoll while keeping death progress p = 1.0 (no deflation/glow/tentacle reset)
  const dur = Math.max(0.6, rig.deathDuration);
  rig.deathSettled = false;
  rd.settleHold = 0;
  rd.quiet = 0;
  if (rig.deathTime > dur) {
    rig.deathTime = dur;
  }

  // Subtle torso kick + angular rock + slight permanent yaw twist
  const linKick = 1.35 * str;
  rd.bodyVx = THREE.MathUtils.clamp(rd.bodyVx + dx * linKick, -3.2, 3.2);
  rd.bodyVz = THREE.MathUtils.clamp(rd.bodyVz + dz * linKick, -3.2, 3.2);

  const upKick = (options?.upKick ?? 0) * crushMul * (continuous ? dtScale * 0.25 : 1);
  if (upKick > 0) {
    rd.bodyVy = Math.min(2.8, Math.max(rd.bodyVy, 0) + upKick);
  }

  const angKick = 4.6 * str;
  rd.bodyVrx = THREE.MathUtils.clamp(rd.bodyVrx + dz * angKick, -9.0, 9.0);
  rd.bodyVrz = THREE.MathUtils.clamp(rd.bodyVrz - dx * angKick, -9.0, 9.0);
  const spinDir = Math.random() < 0.5 ? -1 : 1;
  rd.bodyVry = THREE.MathUtils.clamp(rd.bodyVry + spinDir * 1.4 * str, -5.0, 5.0);
  rd.bodyTry += spinDir * (continuous ? 0.04 : 0.14) * Math.min(1.5, str);

  // Whip head, limbs, tail & tentacles in the shot direction
  const partKick = 0.026 * str;
  const partUp = continuous ? 0 : Math.min(0.022, Math.max(0.004, upKick * 0.012));
  const maxPartVel = continuous ? 0.032 : 0.058;

  if (rd.head) {
    nudgeVerletParticle(
      rd.head.tip,
      dx * partKick * 1.15 + randRange(-0.006, 0.006) * str,
      partUp * 0.9,
      dz * partKick * 1.15 + randRange(-0.006, 0.006) * str,
      maxPartVel
    );
  }

  const nudgeLimbs = (chains: LimbRagdollChain[]) => {
    for (const ch of chains) {
      const jitterX = randRange(-0.35, 0.35);
      const jitterZ = randRange(-0.35, 0.35);
      nudgeVerletParticle(
        ch.knee,
        (dx + jitterX * 0.4) * partKick * 0.72,
        partUp * 0.65,
        (dz + jitterZ * 0.4) * partKick * 0.72,
        maxPartVel
      );
      if (ch.tip) {
        nudgeVerletParticle(
          ch.tip,
          (dx + jitterX * 0.6) * partKick * 1.05,
          partUp,
          (dz + jitterZ * 0.6) * partKick * 1.05,
          maxPartVel
        );
      }
    }
  };
  nudgeLimbs(rd.legs);
  nudgeLimbs(rd.arms);

  rig.beast?.kick(dx * partKick, partUp, dz * partKick);

  if (options?.flash) {
    rig.hitFlash = Math.max(rig.hitFlash, Math.min(0.24, options.flash));
  }
}

export function computeAlienSupportMinY(rig: AlienVisualRig): number {
  const pts = rig.deathSupportPoints;
  if (!pts || pts.length === 0) return -0.35;
  tmpDeathQuat.setFromEuler(rig.body.rotation);
  const sx = rig.body.scale.x;
  const sy = rig.body.scale.y;
  const sz = rig.body.scale.z;
  let minY = Infinity;
  for (let i = 0; i < pts.length; i++) {
    tmpDeathPt.set(pts[i].x * sx, pts[i].y * sy, pts[i].z * sz).applyQuaternion(tmpDeathQuat);
    if (tmpDeathPt.y < minY) minY = tmpDeathPt.y;
  }
  return minY === Infinity ? -0.35 : minY;
}

/** Lowest Y offset of the alien's torso/head relative to `rig.root.position.y`, including root tilt & scale */
export function computeAlienRootMinY(rig: AlienVisualRig): number {
  const pts = rig.deathSupportPoints;
  if (!pts || pts.length === 0) return 0;
  tmpDeathQuat.setFromEuler(rig.root.rotation);
  tmpBodyQuat.setFromEuler(rig.body.rotation);
  const bsx = rig.body.scale.x;
  const bsy = rig.body.scale.y;
  const bsz = rig.body.scale.z;
  const rsx = rig.root.scale.x;
  const rsy = rig.root.scale.y;
  const rsz = rig.root.scale.z;
  let minY = Infinity;
  for (let i = 0; i < pts.length; i++) {
    tmpDeathPt
      .set(pts[i].x * bsx, pts[i].y * bsy, pts[i].z * bsz)
      .applyQuaternion(tmpBodyQuat)
      .add(rig.body.position);
    tmpDeathPt.set(tmpDeathPt.x * rsx, tmpDeathPt.y * rsy, tmpDeathPt.z * rsz).applyQuaternion(tmpDeathQuat);
    if (tmpDeathPt.y < minY) minY = tmpDeathPt.y;
  }
  return minY === Infinity ? 0 : minY;
}

/**
 * Turns a dead joint to where its bones have come to lie. A body that drops on a leg pushes it out in no time at all, and a
 * bone has weight: it gathers speed, and never whips round. Gives back how fast it turned.
 */
function turnJoint(joint: THREE.Object3D, to: THREE.Quaternion, pace: number, dt: number, most: number): number {
  const angle = joint.quaternion.angleTo(to);
  if (angle < 1e-4) return 0;
  const now = Math.min((angle * (1 - Math.exp(-dt * 30))) / dt, pace + 130 * dt, most);
  joint.quaternion.slerp(to, Math.min(1, (now * dt) / angle));
  return now;
}

const shownKnee = new THREE.Vector3();
const shownTip = new THREE.Vector3();
const overDeckQ = new THREE.Quaternion();
const overDeckWay = new THREE.Vector3();
const overDeckTo = new THREE.Vector3();
/** What lags behind its leg still never dips into the deck: it slides out to the side. `end` gets where the bone ends. */
function keepOverDeck(joint: THREE.Object3D, rest: THREE.Vector3, from: THREE.Vector3, long: number, low: number, under: THREE.Quaternion, end: THREE.Vector3): void {
  const now = end.copy(rest).applyQuaternion(joint.quaternion).applyQuaternion(under);
  const rise = Math.min(0.999, (low - from.y) / long);
  if (now.y < rise && rise > -0.999) {
    const flat = Math.hypot(now.x, now.z);
    if (flat > 1e-3) {
      const wide = Math.sqrt(1 - rise * rise) / flat;
      overDeckWay.set(now.x * wide, rise, now.z * wide);
      // Both ways as the bone that carries it sees them
      overDeckQ.copy(under).invert();
      const to = overDeckTo.copy(overDeckWay).applyQuaternion(overDeckQ);
      const was = now.applyQuaternion(overDeckQ);
      joint.quaternion.premultiply(overDeckQ.setFromUnitVectors(was, to));
      now.copy(overDeckWay);
    }
  }
  end.multiplyScalar(long).add(from);
}

function stepLimbRagdolls(
  rig: AlienVisualRig,
  limbs: LimbRig[],
  chains: LimbRagdollChain[],
  dt: number,
  most = 14
): number {
  if (limbs.length === 0 || chains.length === 0) return 0;
  const bPos = rig.body.position;
  const bQuat = tmpBodyQuat.setFromEuler(rig.body.rotation);
  const bInvQuat = tmpBodyInvQuat.copy(bQuat).invert();
  const bScale = rig.body.scale;
  const floorY = rig.deathGroundY;
  const spheres = rig.ragdollBodySpheres;
  const give = rig.beast?.kind.give;

  const substeps = 2;
  const subDt = dt / substeps;
  const gravStep = -23.5 * subDt * subDt;
  const maxStep = 0.14;
  let maxDispSq = 0;

  for (let ci = 0; ci < chains.length; ci++) {
    const chain = chains[ci];
    const limb = limbs[ci];
    if (!limb) continue;

    // The body under it may still be folding up
    chain.hipLocal.copy(limb.pivot.position);
    carryToBody(limb.pivot, chain.hipLocal);
    const hipRoot = tmpVecD
      .set(
        chain.hipLocal.x * bScale.x,
        chain.hipLocal.y * bScale.y,
        chain.hipLocal.z * bScale.z
      )
      .applyQuaternion(bQuat)
      .add(bPos);

    for (let step = 0; step < substeps; step++) {
      const k = chain.knee;
      clampParticleStep(k, maxStep);
      const kOnFloor = k.pos.y <= floorY + k.radius + 0.03;
      const kDamp = kOnFloor ? 0.62 : 0.89;
      const kvx = (k.pos.x - k.prev.x) * kDamp;
      const kvy = (k.pos.y - k.prev.y) * (kOnFloor ? 0.3 : 0.89);
      const kvz = (k.pos.z - k.prev.z) * kDamp;
      k.prev.copy(k.pos);
      k.pos.x += kvx + chain.splayDir.x * (kOnFloor ? 0.0 : 1.8 * subDt * subDt);
      k.pos.y += kvy + gravStep;
      k.pos.z += kvz + chain.splayDir.z * (kOnFloor ? 0.0 : 1.8 * subDt * subDt);

      if (chain.tip) {
        const tp = chain.tip;
        clampParticleStep(tp, maxStep);
        const tOnFloor = tp.pos.y <= floorY + tp.radius + 0.03;
        const tDamp = tOnFloor ? 0.58 : 0.89;
        const tvx = (tp.pos.x - tp.prev.x) * tDamp;
        const tvy = (tp.pos.y - tp.prev.y) * (tOnFloor ? 0.25 : 0.89);
        const tvz = (tp.pos.z - tp.prev.z) * tDamp;
        tp.prev.copy(tp.pos);
        tp.pos.x += tvx + chain.splayDir.x * (tOnFloor ? 0.0 : 2.6 * subDt * subDt);
        tp.pos.y += tvy + gravStep;
        tp.pos.z += tvz + chain.splayDir.z * (tOnFloor ? 0.0 : 2.6 * subDt * subDt);
        dragParticle(tp, subDt);
      }
      dragParticle(k, subDt);
      if (chain.curl && chain.tip) {
        // One leg after the other, and now and then one lets go again for a moment
        const { knee, tip, wait, twitch, flat } = chain.curl;
        const on = THREE.MathUtils.smoothstep(rig.deathTime, wait, wait + 0.8) * (1 - 0.8 * Math.sin(Math.PI * THREE.MathUtils.clamp((rig.deathTime - twitch) / 0.28, 0, 1)));
        const pull = 1 - Math.exp(-subDt * 16 * on);
        k.pos.lerp(tmpVecA.copy(knee).multiply(bScale).applyQuaternion(bQuat).add(bPos), pull);
        tmpVecA.copy(tip).multiply(bScale).applyQuaternion(bQuat).add(bPos);
        // However the body leans, its feet lie on the deck
        if (flat) tmpVecA.y = Math.min(tmpVecA.y, floorY - 0.1);
        chain.tip.pos.lerp(tmpVecA, pull);
      }

      for (let iter = 0; iter < 3; iter++) {
        tmpVecA.subVectors(k.pos, hipRoot);
        const d1 = tmpVecA.length();
        if (d1 > 1e-4) k.pos.copy(hipRoot).addScaledVector(tmpVecA, chain.upperLen / d1);

        if (chain.tip) {
          enforceDistanceConstraint(k, chain.tip, chain.lowerLen);
          tmpVecA.subVectors(k.pos, hipRoot);
          const d1b = tmpVecA.length();
          if (d1b > 1e-4) k.pos.copy(hipRoot).addScaledVector(tmpVecA, chain.upperLen / d1b);
        }
        if (give && limb.upperRestVec) {
          // A joint only goes as far as the skin over it
          tmpVecB.copy(limb.upperRestVec).normalize().applyQuaternion(bQuat);
          tmpVecA.subVectors(k.pos, hipRoot).normalize();
          withinCone(tmpVecA, tmpVecB, give[0]);
          k.pos.copy(hipRoot).addScaledVector(tmpVecA, chain.upperLen);
          if (chain.tip && limb.lowerRestVec) {
            tmpDeltaQ.setFromUnitVectors(tmpVecB, tmpVecA);
            tmpVecB.copy(limb.lowerRestVec).normalize().applyQuaternion(bQuat).applyQuaternion(tmpDeltaQ);
            tmpVecA.subVectors(chain.tip.pos, k.pos).normalize();
            withinCone(tmpVecA, tmpVecB, give[1]);
            chain.tip.pos.copy(k.pos).addScaledVector(tmpVecA, chain.lowerLen);
          }
        }

        if (!chain.curl) {
          pushOutOfBodySpheres(k.pos, k.radius * 0.65, bPos, bQuat, bScale, spheres, 0.86, floorY);
        }
        if (chain.tip) {
          pushOutOfBodySpheres(chain.tip.pos, chain.tip.radius * 0.75, bPos, bQuat, bScale, spheres, 0.9, floorY);
        }

        const kMinY = floorY + k.radius;
        if (k.pos.y < kMinY) {
          k.pos.y = kMinY;
          k.prev.x = k.pos.x - (k.pos.x - k.prev.x) * 0.52;
          k.prev.z = k.pos.z - (k.pos.z - k.prev.z) * 0.52;
          if (k.prev.y < kMinY) k.prev.y = kMinY;
        }
        if (chain.tip) {
          const tMinY = floorY + chain.tip.radius;
          if (chain.tip.pos.y < tMinY) {
            chain.tip.pos.y = tMinY;
            chain.tip.prev.x = chain.tip.pos.x - (chain.tip.pos.x - chain.tip.prev.x) * 0.48;
            chain.tip.prev.z = chain.tip.pos.z - (chain.tip.pos.z - chain.tip.prev.z) * 0.48;
            if (chain.tip.prev.y < tMinY) chain.tip.prev.y = tMinY;
          }
        }
      }
      collideParticle(k);
      if (chain.tip) collideParticle(chain.tip);
    }

    tmpVecA.subVectors(chain.knee.pos, hipRoot);
    if (tmpVecA.lengthSq() > 1e-6) {
      tmpVecA.normalize().applyQuaternion(bInvQuat);
      tmpVecB.copy(chain.upperStartDir).applyQuaternion(chain.upperStartQuat);
      tmpDeltaQ.setFromUnitVectors(tmpVecB, tmpVecA);
      chain.upperPace = turnJoint(limb.pivot, tmpDeltaQ.multiply(chain.upperStartQuat), chain.upperPace, dt, most);
      keepOverDeck(limb.pivot, chain.upperStartDir, hipRoot, chain.upperLen, floorY + chain.knee.radius, bQuat, shownKnee);
    }

    if (limb.lowerPivot && chain.tip && chain.lowerStartDir && chain.lowerStartQuat) {
      tmpUpperWorldQ.copy(bQuat).multiply(limb.pivot.quaternion);
      tmpUpperInvQ.copy(tmpUpperWorldQ).invert();
      tmpVecA.subVectors(chain.tip.pos, chain.knee.pos);
      if (tmpVecA.lengthSq() > 1e-6) {
        tmpVecA.normalize().applyQuaternion(tmpUpperInvQ);
        tmpVecB.copy(chain.lowerStartDir).applyQuaternion(chain.lowerStartQuat);
        tmpDeltaQ.setFromUnitVectors(tmpVecB, tmpVecA);
        chain.lowerPace = turnJoint(limb.lowerPivot, tmpDeltaQ.multiply(chain.lowerStartQuat), chain.lowerPace, dt, most);
        keepOverDeck(limb.lowerPivot, chain.lowerStartDir, shownKnee, chain.lowerLen, floorY + chain.tip.radius, tmpUpperWorldQ.copy(bQuat).multiply(limb.pivot.quaternion), shownTip);
      }
    }

    const kdSq = chain.knee.pos.distanceToSquared(chain.knee.prev);
    const tdSq = chain.tip ? chain.tip.pos.distanceToSquared(chain.tip.prev) : 0;
    if (kdSq > maxDispSq) maxDispSq = kdSq;
    if (tdSq > maxDispSq) maxDispSq = tdSq;
  }

  return Math.sqrt(maxDispSq) / Math.max(0.001, subDt);
}

const coneAxis = new THREE.Vector3();
/** Turns `dir` back towards `rest` until it is no more than `most` radians away from it */
function withinCone(dir: THREE.Vector3, rest: THREE.Vector3, most: number): void {
  const angle = dir.angleTo(rest);
  if (angle <= most) return;
  coneAxis.crossVectors(dir, rest);
  if (coneAxis.lengthSq() < 1e-8) return;
  dir.applyAxisAngle(coneAxis.normalize(), angle - most);
}

function stepHeadRagdoll(rig: AlienVisualRig, headState: HeadRagdollState, dt: number, most = 14): number {
  if (!rig.head) return 0;
  const bPos = rig.body.position;
  const bQuat = tmpBodyQuat.setFromEuler(rig.body.rotation);
  const bInvQuat = tmpBodyInvQuat.copy(bQuat).invert();
  const bScale = rig.body.scale;
  const floorY = rig.deathGroundY;

  headState.neckLocal.copy(rig.head.position);
  const neckRoot = tmpVecD
    .set(
      headState.neckLocal.x * bScale.x,
      headState.neckLocal.y * bScale.y,
      headState.neckLocal.z * bScale.z
    )
    .applyQuaternion(bQuat)
    .add(bPos);

  const tp = headState.tip;
  clampParticleStep(tp, 0.14);
  const onFloor = tp.pos.y <= floorY + tp.radius + 0.03;
  const damp = onFloor ? 0.62 : 0.88;
  const vx = (tp.pos.x - tp.prev.x) * damp;
  const vy = (tp.pos.y - tp.prev.y) * (onFloor ? 0.25 : 0.88);
  const vz = (tp.pos.z - tp.prev.z) * damp;
  tp.prev.copy(tp.pos);
  tp.pos.x += vx + headState.tiltBias.x * (onFloor ? 0 : 4.2 * dt * dt);
  tp.pos.y += vy - 20.0 * dt * dt;
  tp.pos.z += vz + headState.tiltBias.z * (onFloor ? 0 : 4.2 * dt * dt);
  dragParticle(tp, dt);

  tmpVecA.subVectors(tp.pos, neckRoot);
  const d = tmpVecA.length();
  if (d > 1e-4) tp.pos.copy(neckRoot).addScaledVector(tmpVecA, headState.len / d);

  const minY = floorY + tp.radius;
  if (tp.pos.y < minY) {
    tp.pos.y = minY;
    tp.prev.x = tp.pos.x - (tp.pos.x - tp.prev.x) * 0.5;
    tp.prev.z = tp.pos.z - (tp.pos.z - tp.prev.z) * 0.5;
    if (tp.prev.y < minY) tp.prev.y = minY;
    tmpVecA.subVectors(tp.pos, neckRoot);
    const d2 = tmpVecA.length();
    if (d2 > 1e-4) tp.pos.copy(neckRoot).addScaledVector(tmpVecA, headState.len / d2);
  }
  collideParticle(tp);

  tmpVecA.subVectors(tp.pos, neckRoot);
  if (tmpVecA.lengthSq() > 1e-6) {
    tmpVecA.normalize().applyQuaternion(bInvQuat);
    tmpVecB.copy(headState.startDir).applyQuaternion(headState.startQuat);
    tmpDeltaQ.setFromUnitVectors(tmpVecB, tmpVecA);
    headState.pace = turnJoint(rig.head, tmpDeltaQ.multiply(headState.startQuat), headState.pace, dt, most);
  }

  return tp.pos.distanceTo(tp.prev) / Math.max(0.001, dt);
}

/** How much flatter a dead one gets */
const SAG: Partial<Record<AlienSpeciesId, number>> = { stalker: 0.2, squid: 0.22, spitter: 0.28, juggernaut: 0.32, matriarch: 0.1 };

function applyRagdollDeathStep(rig: AlienVisualRig, dt: number, p: number): number {
  if (!rig.ragdoll || !rig.ragdoll.initialized) {
    triggerAlienDeathPose(rig);
  }
  const rd = rig.ragdoll!;
  const isHeavy = rig.species === 'juggernaut' || rig.species === 'matriarch';
  const stiffness = isHeavy ? 11.5 : rig.species === 'squid' ? 12.5 : 14.5;
  const damping = isHeavy ? 6.8 : rig.species === 'squid' ? 5.9 : 6.4;

  const ax = (rd.bodyTrx - rd.bodyRx) * stiffness - rd.bodyVrx * damping;
  const ay = (rd.bodyTry - rd.bodyRy) * (stiffness * 0.5) - rd.bodyVry * damping;
  const az = (rd.bodyTrz - rd.bodyRz) * stiffness - rd.bodyVrz * damping;
  rd.bodyVrx += ax * dt;
  rd.bodyVry += ay * dt;
  rd.bodyVrz += az * dt;
  rd.bodyRx += rd.bodyVrx * dt;
  rd.bodyRy += rd.bodyVry * dt;
  rd.bodyRz += rd.bodyVrz * dt;
  rig.body.rotation.set(rd.bodyRx, rd.bodyRy, rd.bodyRz);

  // Nothing holds it up from inside any more: it gets flatter towards the deck, whichever way it has come to lie
  const flat = (SAG[rig.species] ?? 0) * easeOutCubic(p);
  const down = tmpVecA.set(0, 1, 0).applyQuaternion(tmpBodyInvQuat.setFromEuler(rig.body.rotation).invert());
  const wide = 1 + flat * 0.45;
  rig.body.scale.set(
    THREE.MathUtils.lerp(wide, 1 - flat, down.x * down.x),
    THREE.MathUtils.lerp(wide, 1 - flat, down.y * down.y),
    THREE.MathUtils.lerp(wide, 1 - flat, down.z * down.z)
  );

  const skidDrag = Math.exp(-(rd.bounceCount > 0 ? 7.5 : 2.2) * dt);
  rd.bodyVx *= skidDrag;
  rd.bodyVz *= skidDrag;
  rd.bodyX = THREE.MathUtils.clamp(rd.bodyX + rd.bodyVx * dt, -0.75, 0.75);
  rd.bodyZ = THREE.MathUtils.clamp(rd.bodyZ + rd.bodyVz * dt, -0.75, 0.75);

  const minSupportY = computeAlienSupportMinY(rig);
  const floorClampY = rig.deathGroundY - minSupportY;

  const gravity = rig.species === 'squid' ? 16.5 : isHeavy ? 23.0 : 26.5;
  rd.bodyVy -= gravity * dt;
  rd.bodyY += rd.bodyVy * dt;

  if (rd.bodyY <= floorClampY) {
    rd.bodyY = floorClampY;
    if (rd.bodyVy < -2.1 && rd.bounceCount === 0) {
      const impactSpeed = Math.abs(rd.bodyVy);
      rd.bodyVy = impactSpeed * (isHeavy ? 0.11 : rig.species === 'squid' ? 0.18 : 0.21);
      rd.bounced = true;
      rd.bounceCount = 1;
      rd.bodyVrx += rd.bodyImpactSpin * randRange(-0.9, 0.9);
      rd.bodyVrz += rd.bodyImpactSpin * randRange(-1.1, 1.1);
      rd.bodyVx *= 0.45;
      rd.bodyVz *= 0.45;
    } else if (rd.bodyVy < 0) {
      rd.bodyVy = 0;
    }
  }

  rig.body.position.set(rd.bodyX, Math.max(floorClampY, rd.bodyY), rd.bodyZ);

  let maxSubSpeed = Math.max(
    Math.abs(rd.bodyVy),
    Math.abs(rd.bodyVrx),
    Math.abs(rd.bodyVrz),
    Math.abs(rd.bodyVx),
    Math.abs(rd.bodyVz)
  );

  // Left alone it comes to rest: a limb caught between the deck and its own body does not fidget
  rd.quiet += dt;
  const most = (rig.species === 'drone' ? 9 : 14) * Math.pow(0.02, THREE.MathUtils.smoothstep(rd.quiet, 0.8, 2.2));
  if (rd.head) {
    maxSubSpeed = Math.max(maxSubSpeed, stepHeadRagdoll(rig, rd.head, dt, most) * 0.35);
  }
  maxSubSpeed = Math.max(maxSubSpeed, stepLimbRagdolls(rig, rig.legs, rd.legs, dt, most) * 0.35);
  maxSubSpeed = Math.max(maxSubSpeed, stepLimbRagdolls(rig, rig.arms, rd.arms, dt, most) * 0.35);

  const finalMinY = computeAlienSupportMinY(rig);
  const finalClamp = rig.deathGroundY - finalMinY;
  if (rig.body.position.y < finalClamp) {
    rig.body.position.y = finalClamp;
    rd.bodyY = finalClamp;
  }

  void tmpRootYAxis;
  void tmpRootXAxis;
  void tmpRootZAxis;
  void tmpVecE;
  void tmpEuler;
  return maxSubSpeed;
}

export interface RagdollContact {
  nx: number;
  ny: number;
  nz: number;
}

/** Whatever a loose body can bump into */
export interface RagdollWorld {
  /** How deep a ball sits in something solid (0 = clear), with the way out */
  contact: (x: number, y: number, z: number, r: number, out: RagdollContact) => number;
}

/** The torso of a dead alien as one rigid body in the world; head, limbs, tail and tentacles trail from it */
export interface SlungAlien {
  /** Centre of mass */
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  /** Balls that touch things, relative to the centre of mass and unrotated */
  balls: Array<{ at: THREE.Vector3; r: number }>;
  /** Torso origin seen from the centre of mass */
  origin: THREE.Vector3;
  /** Where the claw holds on */
  grip: THREE.Vector3;
  invInertia: number;
  yaw: number;
  /** Height of the centre of mass over the rig's root */
  lift: number;
  /** 0..0.5: how far it is crushed together to get through a gap */
  squeeze: number;
  /** Strongest bump of the last step (m/s), where, and whether anything is touching */
  bump: number;
  bumpAt: THREE.Vector3;
  touching: boolean;
}

/** Top of the torso as it lies: where a claw takes hold */
export function alienGripPoint(rig: AlienVisualRig, out: THREE.Vector3): THREE.Vector3 {
  let main = rig.ragdollBodySpheres?.[0];
  for (const b of rig.ragdollBodySpheres ?? []) if (b.radius > main!.radius) main = b;
  if (!main) return out.copy(rig.root.position);
  out.copy(main.center).multiply(rig.body.scale).applyEuler(rig.body.rotation).add(rig.body.position).multiply(rig.root.scale);
  out.applyEuler(rig.root.rotation).add(rig.root.position);
  out.y += main.radius * 0.7 * rig.root.scale.y;
  return out;
}

/** Turns a settled corpse into a loose body that can be lifted. `side` (-1..1) shifts the grip off centre. */
export function slingAlien(rig: AlienVisualRig, side: number): SlungAlien {
  const rd = rig.ragdoll;
  const root = rig.root;
  const yaw = tmpEuler.setFromQuaternion(root.quaternion, 'YXZ').y;
  const upright = new THREE.Quaternion().setFromAxisAngle(tmpRootYAxis.set(0, 1, 0), yaw);
  const tilt = upright.clone().invert().multiply(root.quaternion);
  const bodyQuat = upright.clone().multiply(tilt).multiply(tmpBodyQuat.setFromEuler(rig.body.rotation));
  const bodyPos = rig.body.position.clone().multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);

  const s = rig.body.scale;
  const spheres = rig.ragdollBodySpheres ?? [{ center: new THREE.Vector3(0, 0.6, 0), radius: 0.5 }];
  const com = new THREE.Vector3();
  let mass = 0;
  let main = 0;
  spheres.forEach((b, i) => {
    const m = b.radius ** 3;
    com.addScaledVector(b.center, m);
    mass += m;
    if (b.radius > spheres[main].radius) main = i;
  });
  com.divideScalar(mass).multiply(s);
  const balls = spheres.map((b) => ({ at: b.center.clone().multiply(s).sub(com), r: b.radius * 0.94 }));
  let inertia = 0;
  spheres.forEach((b, i) => (inertia += (b.radius ** 3 / mass) * (0.4 * b.radius * b.radius + balls[i].at.lengthSq())));

  // Held by whichever side of the torso faces up, a little off centre so it hangs crooked
  const inv = bodyQuat.clone().invert();
  const grip = new THREE.Vector3(side * 0.45, 0.85, side * 0.2).normalize().applyQuaternion(inv).multiplyScalar(balls[main].r).add(balls[main].at);
  const pos = com.clone().applyQuaternion(bodyQuat).add(bodyPos);

  // The root stops leaning and moves under the centre of mass, taking the loose parts along
  const lift = pos.y - root.position.y;
  const shift = new THREE.Vector3(root.position.x - pos.x, 0, root.position.z - pos.z).applyQuaternion(upright.clone().invert());
  const move = (p: VerletParticle): void => {
    p.pos.applyQuaternion(tilt).add(shift);
    p.prev.applyQuaternion(tilt).add(shift);
  };
  if (rd) {
    for (const ch of [...rd.legs, ...rd.arms]) {
      move(ch.knee);
      if (ch.tip) move(ch.tip);
      ch.splayDir.multiplyScalar(0.3);
    }
    if (rd.head) move(rd.head.tip);
    rd.quiet = 0;
  }
  rig.deathSettled = false;

  return {
    pos,
    quat: bodyQuat,
    vel: new THREE.Vector3(),
    spin: new THREE.Vector3(side * 1.1, side * 0.8, -side * 0.7),
    balls,
    origin: com.clone().negate(),
    grip,
    invInertia: 1 / Math.max(0.02, inertia),
    yaw,
    lift,
    squeeze: 0,
    bump: 0,
    bumpAt: new THREE.Vector3(),
    touching: false,
  };
}

const slungHit: RagdollContact = { nx: 0, ny: 1, nz: 0 };
const slungR = new THREE.Vector3();
const slungN = new THREE.Vector3();
const slungAxis = new THREE.Vector3();
const slungFrom = new THREE.Vector3();
const slungQ0 = new THREE.Quaternion();
const slungDq = new THREE.Quaternion();
const slungVel0 = new THREE.Vector3();

/** Turns a body by a small rotation vector */
function turnBody(q: THREE.Quaternion, v: THREE.Vector3): void {
  const a = v.length();
  if (a < 1e-8) return;
  q.premultiply(slungDq.setFromAxisAngle(slungAxis.copy(v).divideScalar(a), Math.min(a, 0.6)));
}

/** Pushes the point `r` (from the centre of mass) by `depth` along `n`, moving and turning the body */
function nudgeBody(b: SlungAlien, r: THREE.Vector3, n: THREE.Vector3, depth: number): void {
  slungFrom.crossVectors(r, n);
  const wRot = slungFrom.lengthSq() * b.invInertia;
  const push = depth / (1 + wRot);
  b.pos.addScaledVector(n, push);
  turnBody(b.quat, slungFrom.multiplyScalar(push * b.invInertia));
}

/**
 * Moves a slung body for one frame: gravity, the cable it hangs from (when there is one), and everything it
 * bumps into. The claw at `hook` never gives way; a snagged body leaves the cable stretched, which the drone feels.
 */
export function stepSlungAlien(
  rig: AlienVisualRig,
  b: SlungAlien,
  dt: number,
  world: RagdollWorld,
  hook: THREE.Vector3 | null,
  cable: number
): void {
  if (dt <= 0) return;
  const steps = Math.max(2, Math.ceil(dt / 0.006));
  const h = dt / steps;
  // What weighs tonnes turns over slowly
  const whirl = THREE.MathUtils.clamp(3 + 1.6 * Math.sqrt(b.invInertia), 4, 9);
  slungVel0.copy(b.vel);
  b.bump = 0;
  b.touching = false;
  const start = slungR.clone();
  const q0 = slungQ0.clone();
  for (let s = 0; s < steps; s++) {
    b.vel.y -= 19 * h;
    b.vel.multiplyScalar(1 - 0.35 * h);
    b.spin.multiplyScalar(1 - 1.5 * h);
    start.copy(b.pos);
    q0.copy(b.quat);
    b.pos.addScaledVector(b.vel, h);
    turnBody(b.quat, slungR.copy(b.spin).multiplyScalar(h));

    for (let it = 0; it < 3; it++) {
      if (hook) {
        slungR.copy(b.grip).applyQuaternion(b.quat);
        slungN.copy(hook).sub(b.pos).sub(slungR);
        const d = slungN.length();
        if (d > cable) nudgeBody(b, slungR, slungN.divideScalar(d), Math.min(0.03, d - cable));
      }
      for (const ball of b.balls) {
        slungR.copy(ball.at).applyQuaternion(b.quat);
        const r = ball.r * (1 - b.squeeze);
        const depth = world.contact(b.pos.x + slungR.x, b.pos.y + slungR.y, b.pos.z + slungR.z, r, slungHit);
        if (depth <= 0) continue;
        slungN.set(slungHit.nx, slungHit.ny, slungHit.nz);
        if (it === 0) {
          const hard = -(b.vel.dot(slungN) + slungAxis.crossVectors(b.spin, slungR).dot(slungN));
          if (hard > b.bump) {
            b.bump = hard;
            b.bumpAt.copy(b.pos).add(slungR).addScaledVector(slungN, -r);
          }
          b.touching = true;
        }
        slungR.addScaledVector(slungN, -r);
        // Eased out rather than popped free, so a body that starts in a pile does not jump
        nudgeBody(b, slungR, slungN, Math.min(depth, 0.08));
        // Scraping along slows it down
        slungR.copy(b.pos).sub(start);
        slungR.addScaledVector(slungN, -slungR.dot(slungN));
        b.pos.addScaledVector(slungR, -0.12);
      }
    }

    b.vel.copy(b.pos).sub(start).divideScalar(h);
    const speed = b.vel.length();
    if (speed > 16) b.vel.multiplyScalar(16 / speed);
    slungDq.copy(b.quat).multiply(q0.invert());
    const w = slungDq.w < 0 ? -1 : 1;
    b.spin.set(slungDq.x, slungDq.y, slungDq.z).multiplyScalar((2 * w) / h);
    const turn = b.spin.length();
    if (turn > whirl) b.spin.multiplyScalar(whirl / turn);
    b.quat.normalize();
  }

  // ---------------------------------------------------------------- show it
  if ((rig.crushSquash ?? 0) > 0.01) {
    // A flattened body falls back into shape as it is picked up
    rig.crushSquash = (rig.crushSquash ?? 0) * Math.exp(-dt * 3);
    const sy = THREE.MathUtils.lerp(1, Math.min(0.58, getCrushMinScaleY(rig.species) * 1.18), rig.crushSquash);
    const sxz = Math.min(1.42, 1 / Math.sqrt(Math.max(0.24, sy)));
    rig.root.scale.set(sxz, sy, sxz).multiplyScalar(rig.size ?? 1);
  } else rig.root.scale.setScalar(rig.size ?? 1);
  const root = rig.root;
  root.position.set(b.pos.x, b.pos.y - b.lift, b.pos.z);
  root.rotation.set(0, b.yaw, 0);
  tmpBodyInvQuat.setFromAxisAngle(tmpRootYAxis.set(0, 1, 0), -b.yaw);
  rig.body.position.copy(b.origin).applyQuaternion(b.quat).applyQuaternion(tmpBodyInvQuat);
  rig.body.position.y += b.lift;
  rig.body.position.divide(root.scale);
  rig.body.quaternion.copy(tmpBodyInvQuat).multiply(b.quat);

  const rd = rig.ragdoll;
  if (!rd) return;
  // Limbs lag behind changes of speed and trail a little in the wind
  const pull = slungVel0.sub(b.vel).divideScalar(dt).addScaledVector(b.vel, -1.1);
  const most = pull.length();
  if (most > 55) pull.multiplyScalar(55 / most);
  pull.applyQuaternion(tmpBodyInvQuat);
  const cos = Math.cos(b.yaw);
  const sin = Math.sin(b.yaw);
  slung = { world, ax: pull.x, ay: pull.y, az: pull.z, x: root.position.x, y: root.position.y, z: root.position.z, cos, sin };
  const ground = rig.deathGroundY;
  rig.deathGroundY = -1e4;
  // A heavy paw swings, and does not flutter
  const loose = rig.species === 'juggernaut' || rig.species === 'matriarch' ? 4.5 : 10;
  if (rd.head) stepHeadRagdoll(rig, rd.head, dt, loose);
  stepLimbRagdolls(rig, rig.legs, rd.legs, dt, loose);
  stepLimbRagdolls(rig, rig.arms, rd.arms, dt, loose);
  rig.beast?.limp(dt, 1);
  rig.deathGroundY = ground;
  slung = null;
}

export interface AlienTacticalPose {
  crouch?: number; // 0..1 lowers stance & pitches predator torso forward
  lean?: number; // -1..1 banks into turns / orbital strafes
  pitchOffset?: number; // radians (leap lunge, bull charge, rally roar)
  stretchY?: number; // squash & stretch multiplier around 1.0
  animSpeedMult?: number; // stride speed multiplier
  flareHex?: number; // 0 = no tactical emissive tint
  flareIntensity?: number; // 0..1
  wingFlare?: number; // 0..1 hinged wing threat display (Stiltmoth)
  // Momentum-driven hit reactions & tower-specific physical responses
  hitPitch?: number; // radians: directional torso knockback pitch
  hitRoll?: number; // radians: directional torso knockback roll
  hitOffsetX?: number; // local X torso jolt (meters)
  hitOffsetZ?: number; // local Z torso jolt (meters)
  hitOffsetY?: number; // local Y jolt (meters, e.g. spike pop / laser pin)
  crushAmount?: number; // 0..1 smashed flat to the floor by ceiling crusher
  recoverAmount?: number; // 0..1 struggling to push back up off the floor
  burnWrithe?: number; // 0..1 cowering/writhing while burning from incinerator
  electrocute?: number; // 0..1 sharp electric twitch from arc pylon
  hitTintHex?: number; // subtle elemental/energy rim tint (replaces blinding white flash)
  hitTintIntensity?: number; // 0..0.35 subtle pulse
  /** Metres its feet are off the deck while it leaps */
  air?: number;
  /** Walks on the spot, as if it went this many metres a second */
  treadmill?: number;
  /** Seconds until its next blow or shot goes off */
  blow?: number;
  /** Metres from its middle to the skin of the one it strikes, if that one is at arm's length */
  near?: number;
  /** Whoever it strikes is small, and it comes down for it */
  stoop?: boolean;
}

/** A flash of the current that runs through it, now and then: brief, and never in time */
function computeArcFlash(t: number): number {
  const warped = t * 1.45 + Math.sin(t * 0.91) * 0.28;
  const u = warped - Math.floor(warped);
  const env = u < 0.22 ? Math.sin((u / 0.22) * Math.PI) : 0;
  const sparkRaw = t * 3.1 + Math.sin(t * 1.7) * 0.4;
  const sparkU = sparkRaw - Math.floor(sparkRaw);
  const spark = sparkU < 0.14 ? Math.sin((sparkU / 0.14) * Math.PI) : 0;
  return Math.min(1, env * env * 0.95 + spark * spark * 0.55);
}

/** What has been done to it shows in its glow, never as a white flash over the whole body */
function showStatus(
  rig: AlienVisualRig,
  t: number,
  slowFactor: number,
  stunActive: boolean,
  dt: number,
  burnWrithe: number,
  arcFlash: number,
  tactical?: AlienTacticalPose
): void {
  rig.hitFlash = Math.max(0, rig.hitFlash - dt * 6.5);
  const flareHex = tactical?.flareHex ?? 0;
  const flareIntensity = tactical?.flareIntensity ?? 0;
  const hitTintHex = tactical?.hitTintHex ?? 0;
  const hitTintIntensity = Math.min(0.35, tactical?.hitTintIntensity ?? 0);

  for (const em of rig.emissiveMats) {
    em.mat.emissiveIntensity =
      em.baseIntensity * (rig.beast?.ember ?? 0.85 + 0.35 * Math.sin(t * 5.2)) +
      rig.hitFlash * 0.28 +
      burnWrithe * 0.32 +
      (stunActive ? arcFlash * 0.55 : 0) +
      flareIntensity * 1.45;
  }
  for (const sm of rig.statusMats) {
    if (stunActive) {
      sm.mat.emissive.setHex(0x38d4ff);
      sm.mat.emissiveIntensity = 0.1 + 0.9 * arcFlash;
    } else if (burnWrithe > 0.08) {
      sm.mat.emissive.setHex(0xff5a18);
      sm.mat.emissiveIntensity = 0.09 + 0.07 * Math.abs(Math.sin(t * 19));
    } else if (flareHex && flareIntensity > 0.12) {
      sm.mat.emissive.setHex(flareHex);
      sm.mat.emissiveIntensity = flareIntensity * 0.26;
    } else if (slowFactor > 0.1) {
      sm.mat.emissive.setHex(0x2fb8ff);
      sm.mat.emissiveIntensity = slowFactor * 0.13;
    } else if (hitTintHex && hitTintIntensity > 0.03) {
      sm.mat.emissive.setHex(hitTintHex);
      sm.mat.emissiveIntensity = hitTintIntensity;
    } else {
      sm.mat.emissive.copy(sm.baseColor);
      sm.mat.emissiveIntensity = sm.baseIntensity + rig.hitFlash * 0.08;
    }
  }
}

export function updateAlienRigAnimation(
  rig: AlienVisualRig,
  t: number,
  state: AlienAnimState,
  slowFactor: number, // 0..1
  stunActive: boolean,
  dt = 0.016,
  tactical?: AlienTacticalPose
): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));

  if (state === 'die') {
    rig.deathTime += safeDt;
    const dur = Math.max(0.6, rig.deathDuration);
    const p = Math.min(1, rig.deathTime / dur);
    const cs = rig.crushSquash ?? 0;
    if (cs > 0.01) {
      const sy = THREE.MathUtils.lerp(1, Math.min(0.58, getCrushMinScaleY(rig.species) * 1.18), cs);
      const sxz = Math.min(1.42, 1 / Math.sqrt(Math.max(0.24, sy)));
      rig.root.scale.set(sxz, sy, sxz).multiplyScalar(rig.size ?? 1);
    } else {
      rig.root.scale.setScalar(rig.size ?? 1);
    }
    const maxSpeed = applyRagdollDeathStep(rig, safeDt, p);
    const trailing = rig.beast?.limp(safeDt, p) ?? 0;

    if (p >= 1 && maxSpeed < 0.18) {
      if (rig.ragdoll) rig.ragdoll.settleHold += safeDt;
    } else if (rig.ragdoll) {
      rig.ragdoll.settleHold = 0;
    }
    rig.deathSettled =
      p >= 1 &&
      (((rig.ragdoll?.settleHold ?? 0) >= 0.25 && trailing < 0.12) || rig.deathTime >= dur + 2);

    const glowMul = THREE.MathUtils.lerp(1.0, 0.2, easeOutCubic(p));
    rig.hitFlash = Math.max(0, rig.hitFlash - safeDt * 6.0);
    for (const em of rig.emissiveMats) {
      em.mat.emissiveIntensity = em.baseIntensity * glowMul + rig.hitFlash * 0.25;
    }
    for (const sm of rig.statusMats) {
      sm.mat.emissive.copy(sm.baseColor);
      sm.mat.emissiveIntensity = sm.baseIntensity * glowMul;
    }
    return;
  }

  rig.deathTime = 0;
  rig.deathSettled = false;
  rig.crushSquash = 0;
  if (rig.ragdoll) rig.ragdoll.initialized = false;
  const stretchY = tactical?.stretchY ?? 1;
  const crush = Math.max(0, Math.min(1, tactical?.crushAmount ?? 0));
  const burnWrithe = Math.max(0, Math.min(1, tactical?.burnWrithe ?? 0));
  const electrocute = Math.max(0, Math.min(1, tactical?.electrocute ?? (stunActive ? 1 : 0)));
  const arcFlash = electrocute > 0.005 || stunActive ? computeArcFlash(t) : 0;

  // Apply volume-preserving squash when flattened by the ceiling crusher
  const effectiveSy = crush > 0.001 ? THREE.MathUtils.lerp(stretchY, getCrushMinScaleY(rig.species), crush) : stretchY;
  const invSqrtY = Math.min(1.52, 1 / Math.sqrt(Math.max(0.24, effectiveSy)));
  rig.root.scale.set(invSqrtY, effectiveSy, invSqrtY).multiplyScalar(rig.size ?? 1);

  rig.beast?.live(t, state, slowFactor, safeDt, tactical);
  showStatus(rig, t, slowFactor, stunActive, safeDt, burnWrithe, arcFlash, tactical);
}
