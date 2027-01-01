import * as THREE from 'three';
import type { PatchMood, WeaponId } from '../types';
import { WEAPON_MAP } from '../game/data';
import { createPatchTextureSet, createPatchVisorTexture } from '../graphics/patchTextures';
import { createSoftBeamMaterial } from '../graphics/softLight';
import { batchStaticMeshes } from '../graphics/staticBatcher';
import { createWeaponRig, type WeaponRig } from './weaponRigs';
import { getGooPalette, type GooEffectKind } from '../graphics/gooVisuals';
import { ContactShadow } from './contactShadow';
import { LEG, PatchGait, solePose, solveLeg, type GaitInput, type LegJoints, type PatchGround } from './patchGait';

export type BodyAct = 'throw' | 'slam' | 'hook' | 'hang';

export interface PlayerVisualRig {
  root: THREE.Group;
  muzzleWorldPos: () => THREE.Vector3;
  muzzleLight: THREE.PointLight;
  setWeapon: (id: WeaponId) => void;
  /** Empty hands until the next `setWeapon` */
  putAway: () => void;
  triggerRecoil: () => void;
  updateAnim: (
    t: number,
    dt: number,
    moving: number,
    dashing: boolean,
    aimPitch?: number,
    grounded?: boolean,
    velY?: number
  ) => void;
  setMood?: (mood: PatchMood) => void;
  triggerHappyBounce?: () => void;
  triggerDoubleJump?: () => void;
  setGooState?: (intensity: number, kind: GooEffectKind, t: number, dt: number) => void;
  /** Plays a move of the arms once, over so many seconds */
  playAct?: (name: BodyAct, seconds: number) => void;
  /** How far a drawn weapon is pulled, 0 to 1 */
  setCharge?: (k: number) => void;
  /** Where the line of a harpoon leaves the arm */
  hookWorldPos?: () => THREE.Vector3;
  /** Top of the head, where a bird would sit */
  crownWorldPos: () => THREE.Vector3;
  /** Puts something else in the hand instead of a gun, for when somebody else has the shift */
  carry?: (tool: THREE.Object3D) => void;
  /** Keeps the shadow under him while the engine lays him on the deck */
  updateDown: () => void;
  /** Called for every boot that comes down; weight is about 1 for a running step */
  onFootPlant: ((pos: THREE.Vector3, left: boolean, weight: number) => void) | null;
  /** How he walks, for checks from outside */
  readonly gait?: PatchGait;
}

function createRoundedTorsoGeometry(): THREE.LatheGeometry {
  // Smooth, chunky custodial barrel silhouette (radius ~0.34, height 0.50 from y=0 to y=0.50)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.20, 0.008),
    new THREE.Vector2(0.29, 0.05),
    new THREE.Vector2(0.335, 0.13),
    new THREE.Vector2(0.35, 0.25),
    new THREE.Vector2(0.34, 0.37),
    new THREE.Vector2(0.30, 0.455),
    new THREE.Vector2(0.23, 0.495),
    new THREE.Vector2(0.14, 0.50),
    new THREE.Vector2(0.01, 0.50),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedVisorScreenGeometry(): THREE.BufferGeometry {
  // Front-facing curved screen arc centered at +Z (theta from -arc/2 to +arc/2 -> x left to right, zero mirroring!)
  const radius = 0.285;
  const height = 0.215;
  const arc = Math.PI * 0.54;
  const geo = new THREE.CylinderGeometry(radius, radius, height, 24, 1, true, -arc / 2, arc);
  return geo;
}

/** `ground` is the deck he walks on; without one he stands on a flat floor at his own height */
export function createPlayerRig(ground: () => PatchGround | null = () => null): PlayerVisualRig {
  const root = new THREE.Group();
  root.name = 'patch_M08_root';

  const body = new THREE.Group();
  root.add(body);

  // Procedural clearcoat PBR textures & dynamic expressive LED visor
  const patchTex = createPatchTextureSet();
  const visorCtrl = createPatchVisorTexture();

  // Clearcoat enameled safety-yellow industrial chassis
  const yellowMat = new THREE.MeshPhysicalMaterial({
    map: patchTex.chassisMap,
    normalMap: patchTex.chassisNormalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: patchTex.chassisRoughnessMap,
    roughness: 1.0,
    metalness: 0.18,
    clearcoat: 0.88,
    clearcoatRoughness: 0.16,
  });

  // Dedicated M-08 front chest plate material (stencil + band-aid + smiley sticker)
  const chestPlateMat = new THREE.MeshPhysicalMaterial({
    map: patchTex.chestDecalMap,
    normalMap: patchTex.chestDecalNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: patchTex.chestDecalRoughnessMap,
    roughness: 1.0,
    metalness: 0.16,
    clearcoat: 0.82,
    clearcoatRoughness: 0.18,
  });

  // Warm off-white ceramic trim armor
  const ceramicMat = new THREE.MeshPhysicalMaterial({
    map: patchTex.ceramicMap,
    normalMap: patchTex.ceramicNormalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: patchTex.ceramicRoughnessMap,
    roughness: 1.0,
    metalness: 0.08,
    clearcoat: 0.78,
    clearcoatRoughness: 0.2,
  });

  const hazardMat = new THREE.MeshStandardMaterial({
    map: patchTex.hazardBand,
    roughness: 0.42,
    metalness: 0.28,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x222830,
    roughness: 0.46,
    metalness: 0.76,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xc9d2de,
    roughness: 0.16,
    metalness: 0.94,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x171b20,
    roughness: 0.85,
    metalness: 0.06,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99640,
    roughness: 0.3,
    metalness: 0.84,
  });

  const canisterLabelMat = new THREE.MeshPhysicalMaterial({
    map: patchTex.canisterMap,
    roughness: 0.32,
    metalness: 0.1,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
  });

  // Diegetic mood-driven glowing materials
  const coreGlowMat = new THREE.MeshStandardMaterial({
    color: 0x62f4ff,
    emissive: 0x2ce0ff,
    emissiveIntensity: 2.1,
    roughness: 0.12,
  });

  const bootGlowMat = new THREE.MeshStandardMaterial({
    color: 0x5beeff,
    emissive: 0x1ec8f5,
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });

  const beaconTipMat = new THREE.MeshStandardMaterial({
    color: 0xffd25a,
    emissive: 0xff9e1c,
    emissiveIntensity: 2.2,
    roughness: 0.12,
  });

  // =========================================================================
  // PELVIS & SPRINGY HIP SUSPENSION (grounded legs pivot at y = 0.56)
  // =========================================================================
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.56, 0);
  body.add(pelvisGroup);

  const pelvisCore = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.14, 16), jointMat);
  pelvisCore.scale.set(1.12, 1, 0.86);
  pelvisCore.castShadow = true;
  pelvisGroup.add(pelvisCore);

  const hipAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.54, 12), chromeMat);
  hipAxle.rotation.z = Math.PI / 2;
  pelvisGroup.add(hipAxle);

  const waistBand = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.225, 0.065, 20), hazardMat);
  waistBand.position.y = 0.085;
  waistBand.scale.set(1.06, 1, 0.88);
  pelvisGroup.add(waistBand);

  // Reverse-joint stubby hydraulic legs with articulated knee, ankle & telescoping rear piston
  interface LegRig extends LegJoints {
    hip: THREE.Group;
    pistonGroup: THREE.Group;
    updatePiston: (kneeAngle: number) => void;
  }

  const pistonAnchorAY = -0.16;
  const pistonAnchorAZ = -0.05;
  const pistonAnchorBY = -0.19;
  const pistonAnchorBZ = -0.13;
  const hipToKneeY = LEG.kneeY;
  const hipToKneeZ = LEG.kneeZ;

  const makeLeg = (s: 1 | -1): LegRig => {
    const leg = new THREE.Group();
    leg.position.set(s * LEG.hipX, LEG.hipY, 0);

    // Hip drum joint
    const hipDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.11, 14), jointMat);
    hipDrum.rotation.z = Math.PI / 2;
    hipDrum.castShadow = true;
    leg.add(hipDrum);

    const hipCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.13, 12), brassMat);
    hipCap.rotation.z = Math.PI / 2;
    leg.add(hipCap);

    // Upper thigh fairing angled slightly forward (reverse-joint silhouette)
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.24, 0.155), ceramicMat);
    thigh.position.set(s * 0.025, -0.11, 0.045);
    thigh.rotation.x = -0.34;
    thigh.castShadow = true;
    leg.add(thigh);

    const thighGuard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.05), yellowMat);
    thighGuard.position.set(s * 0.025, -0.11, 0.12);
    thighGuard.rotation.x = -0.34;
    leg.add(thighGuard);

    // Articulated knee pivot (resting at s*0.02, -0.23, 0.09 in leg space)
    const kneePivot = new THREE.Group();
    kneePivot.position.set(s * LEG.kneeX, hipToKneeY, hipToKneeZ);
    leg.add(kneePivot);

    // Reverse-joint knee drum
    const knee = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.15, 12), jointMat);
    knee.rotation.z = Math.PI / 2;
    kneePivot.add(knee);

    // Lower shin strut sweeping back to ankle
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.27, 0.11), yellowMat);
    shin.position.set(0, -0.125, -0.07);
    shin.rotation.x = 0.42;
    shin.castShadow = true;
    kneePivot.add(shin);

    // Rear exposed chrome hydraulic piston cylinder (dynamically aims between thigh & shin!)
    const pistonGroup = new THREE.Group();
    pistonGroup.position.set(s * 0.02, pistonAnchorAY, pistonAnchorAZ);
    leg.add(pistonGroup);

    const pistonHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.15, 8), jointMat);
    pistonHousing.position.set(0, -0.075, 0);
    pistonGroup.add(pistonHousing);

    const pistonRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8), chromeMat);
    pistonRod.position.set(0, -0.15, 0);
    pistonGroup.add(pistonRod);

    const updatePiston = (kneeAngle: number) => {
      const cosK = Math.cos(kneeAngle);
      const sinK = Math.sin(kneeAngle);
      const by = hipToKneeY + pistonAnchorBY * cosK - pistonAnchorBZ * sinK;
      const bz = hipToKneeZ + pistonAnchorBY * sinK + pistonAnchorBZ * cosK;
      const dy = pistonAnchorAY - by; // positive when anchor B is below anchor A
      const dz = bz - pistonAnchorAZ;
      const dist = Math.hypot(dy, dz);
      const rodLen = Math.max(0.05, dist - 0.02);
      pistonGroup.rotation.x = Math.atan2(-dz, dy);
      pistonRod.scale.y = rodLen / 0.22;
      pistonRod.position.y = -(dist - rodLen * 0.5);
    };
    updatePiston(0);

    // Chrome rod that slides out of the shin on a long stride
    const rod = new THREE.Group();
    const rodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 12), chromeMat);
    rodMesh.position.set(0, 0.108, 0.052);
    rodMesh.rotation.x = Math.atan2(-LEG.ankleZ, -LEG.ankleY);
    rodMesh.castShadow = true;
    rod.add(rodMesh);
    rod.visible = false;
    kneePivot.add(rod);

    // Articulated ankle pivot (resting at s*0.02, -0.46, -0.02 in leg space)
    const anklePivot = new THREE.Group();
    anklePivot.name = 'patch_boot';
    anklePivot.position.set(0, LEG.ankleY, LEG.ankleZ);
    kneePivot.add(anklePivot);

    // Ankle cuff
    const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), jointMat);
    anklePivot.add(ankle);

    // Wide magnetic floor boot (flat bottom resting cleanly at y = -0.56 -> world y = 0.0!)
    const bootGroup = new THREE.Group();
    bootGroup.position.set(0, LEG.soleY, LEG.soleZ);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.33), rubberMat);
    sole.position.set(0, 0.0225, 0);
    sole.castShadow = true;
    bootGroup.add(sole);

    // Subtle glowing magnetic rim
    const magRim = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.018, 0.342), bootGlowMat);
    magRim.position.set(0, 0.05, 0);
    bootGroup.add(magRim);

    const bootCap = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.075, 0.28), ceramicMat);
    bootCap.position.set(0, 0.088, 0.015);
    bootCap.castShadow = true;
    bootGroup.add(bootCap);

    const toeBumper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.07), yellowMat);
    toeBumper.position.set(0, 0.078, 0.155);
    bootGroup.add(toeBumper);

    anklePivot.add(bootGroup);
    return { side: s, hip: leg, knee: kneePivot, ankle: anklePivot, rod, pistonGroup, updatePiston };
  };

  // Facing +Z, character's anatomical left is +X and right is -X
  const leftLegRig = makeLeg(1);
  const rightLegRig = makeLeg(-1);
  const leftLeg = leftLegRig.hip;
  const rightLeg = rightLegRig.hip;
  // The legs hang off the rig, not the body, so squash and lean never bend a planted boot
  root.add(leftLeg, rightLeg);

  // =========================================================================
  // CHUNKY ROUNDED INDUSTRIAL TORSO (y = 0.62 to 1.12)
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.61, 0);
  body.add(torsoGroup);

  const torsoShell = new THREE.Mesh(createRoundedTorsoGeometry(), yellowMat);
  torsoShell.scale.set(1.06, 1.0, 0.88);
  torsoShell.castShadow = true;
  torsoShell.receiveShadow = true;
  torsoGroup.add(torsoShell);

  // Ceramic-white upper shoulder collar ring
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.048, 12, 24), ceramicMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.scale.set(1.12, 0.92, 1);
  collarRing.position.set(0, 0.45, 0);
  collarRing.castShadow = true;
  torsoGroup.add(collarRing);

  // Front recessed M-08 stencil + band-aid + smiley sticker chest plate
  const chestFrame = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.34, 0.055), jointMat);
  chestFrame.position.set(0, 0.25, 0.285);
  chestFrame.rotation.x = -0.06;
  chestFrame.castShadow = true;
  torsoGroup.add(chestFrame);

  const chestFace = new THREE.Mesh(new THREE.PlaneGeometry(0.345, 0.295), chestPlateMat);
  chestFace.position.set(0, 0.25, 0.315);
  chestFace.rotation.x = -0.06;
  torsoGroup.add(chestFace);

  // Small diegetic heartbeat LED strip just above chest plate
  const chestLed = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.028), coreGlowMat);
  chestLed.position.set(0, 0.435, 0.282);
  torsoGroup.add(chestLed);

  // Side shoulder bumper domes
  for (const s of [-1, 1]) {
    const bumper = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), ceramicMat);
    bumper.scale.set(0.85, 0.92, 1.05);
    bumper.position.set(s * 0.355, 0.32, 0);
    bumper.castShadow = true;
    torsoGroup.add(bumper);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 8, 16), hazardMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(s * 0.40, 0.30, 0);
    torsoGroup.add(ring);
  }

  // =========================================================================
  // REAR CUSTODIAL DOME CANISTER, DIEGETIC CORE RING & DUAL MICRO-THRUSTERS
  // =========================================================================
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.24, -0.27);
  torsoGroup.add(backpack);

  // Dark anodized mounting pack
  const packFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.16), jointMat);
  packFrame.position.set(0, 0.0, -0.04);
  packFrame.castShadow = true;
  backpack.add(packFrame);

  // Pressurized custodial canister tank (centered on back)
  const canisterBody = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.27, 20), canisterLabelMat);
  canisterBody.position.set(0, 0.04, -0.155);
  canisterBody.rotation.y = Math.PI; // face label directly rearward!
  canisterBody.castShadow = true;
  backpack.add(canisterBody);

  const canisterDome = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), ceramicMat);
  canisterDome.position.set(0, 0.175, -0.155);
  backpack.add(canisterDome);

  const canisterBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.135, 0.055, 18), jointMat);
  canisterBase.position.set(0, -0.11, -0.155);
  backpack.add(canisterBase);

  // Brass valve cap on top of dome canister
  const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 10), brassMat);
  valveStem.position.set(0, 0.33, -0.155);
  backpack.add(valveStem);
  const valveWheel = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), brassMat);
  valveWheel.rotation.x = Math.PI / 2;
  valveWheel.position.set(0, 0.36, -0.155);
  backpack.add(valveWheel);

  // Diegetic glowing pressurized core ring encircling the custodial canister!
  const packCoreRing = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.018, 10, 24), coreGlowMat);
  packCoreRing.rotation.x = Math.PI / 2;
  packCoreRing.position.set(0, 0.04, -0.155);
  backpack.add(packCoreRing);

  // Secondary vertical spine energy pip (clearly readable from 3rd-person cam!)
  const spineCore = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), coreGlowMat);
  spineCore.position.set(0, 0.04, -0.305);
  backpack.add(spineCore);

  // Twin angled micro-thrusters with dual exhaust plumes
  const makeThruster = (s: number) => {
    const pod = new THREE.Group();
    pod.position.set(s * 0.245, -0.09, -0.11);
    pod.rotation.set(0.28, s * -0.18, s * 0.08);

    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.16, 14), yellowMat);
    housing.rotation.x = Math.PI / 2;
    housing.castShadow = true;
    pod.add(housing);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.082, 0.11, 14), jointMat);
    nozzle.rotation.x = -Math.PI / 2;
    nozzle.position.z = -0.11;
    pod.add(nozzle);

    const nozzleRim = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.011, 8, 16), brassMat);
    nozzleRim.position.z = -0.16;
    pod.add(nozzleRim);

    const flameShape = { source: 'bottom', sourceFade: 0.05, tailFade: 0.55, tailLevel: 0.15, edgeSoftness: 1.4 } as const;
    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.72, 16, 1, true),
      createSoftBeamMaterial({ ...flameShape, color: 0x3ee8ff, opacity: 1.1 })
    );
    flameOuter.rotation.x = -Math.PI / 2;
    flameOuter.position.z = -0.50;
    flameOuter.visible = false;
    pod.add(flameOuter);

    const flameCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.052, 0.44, 12, 1, true),
      createSoftBeamMaterial({ ...flameShape, color: 0xffffff, opacity: 1.2 })
    );
    flameCore.position.set(0, -0.11, 0);
    flameOuter.add(flameCore);

    backpack.add(pod);
    return flameOuter;
  };

  const thrusterFlameL = makeThruster(-1);
  const thrusterFlameR = makeThruster(1);

  // Right-side backpack power cable socket (character faces +Z, so right is -X)
  const cableSocketPos = new THREE.Vector3(-0.24, 0.08, -0.02);
  const cableSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.08, 10), brassMat);
  cableSocket.rotation.z = Math.PI / 2;
  cableSocket.position.copy(cableSocketPos);
  backpack.add(cableSocket);

  // =========================================================================
  // OVERSIZED EXPRESSIVE HEAD, CURVED LED VISOR & BOUNCY RADIO ANTENNA
  // =========================================================================
  const head = new THREE.Group();
  head.position.set(0, 1.15, 0.02);
  body.add(head);

  // Articulated ribbed neck gimbal
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.135, 0.11, 14), rubberMat);
  neck.position.set(0, -0.04, 0);
  head.add(neck);

  // Rounded chunky head housing (ceramic top + yellow lower wrap)
  const headCore = new THREE.Mesh(new THREE.SphereGeometry(0.295, 24, 20), ceramicMat);
  headCore.scale.set(1.18, 0.86, 0.98);
  headCore.position.set(0, 0.175, -0.01);
  headCore.castShadow = true;
  head.add(headCore);

  const headLowerBand = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.255, 0.145, 24), yellowMat);
  headLowerBand.scale.set(1.12, 1, 0.94);
  headLowerBand.position.set(0, 0.085, -0.01);
  head.add(headLowerBand);

  // Protective visor brow overhang / bezel frame (wraps around edges behind the screen face)
  const visorBezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.298, 0.298, 0.26, 24, 1, true, -Math.PI * 0.31, Math.PI * 0.62),
    jointMat
  );
  visorBezel.position.set(0, 0.18, 0.012);
  visorBezel.scale.set(1.06, 1, 0.94);
  head.add(visorBezel);

  // Dynamic LED visor display screen (facing +Z, unlit bright emissive feel so eyes ALWAYS read crisply!)
  const visorScreenMat = new THREE.MeshBasicMaterial({
    map: visorCtrl.texture,
  });
  const visorScreen = new THREE.Mesh(createCurvedVisorScreenGeometry(), visorScreenMat);
  visorScreen.position.set(0, 0.18, 0.038);
  visorScreen.scale.set(1.055, 1, 0.955);
  head.add(visorScreen);

  // Subtle curved smoked-glass clearcoat lens sitting slightly ahead of the LED matrix
  const visorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x102230,
    transparent: true,
    opacity: 0.15,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
  });
  const visorGlass = new THREE.Mesh(createCurvedVisorScreenGeometry(), visorGlassMat);
  visorGlass.position.set(0, 0.18, 0.047);
  visorGlass.scale.set(1.062, 1.01, 0.962);
  head.add(visorGlass);

  // Cute chunky ear-pod sensor domes
  for (const s of [-1, 1]) {
    const earDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 0.075, 16), jointMat);
    earDrum.rotation.z = Math.PI / 2;
    earDrum.position.set(s * 0.34, 0.17, -0.02);
    earDrum.castShadow = true;
    head.add(earDrum);

    const earCap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.092, 14), yellowMat);
    earCap.rotation.z = Math.PI / 2;
    earCap.position.set(s * 0.345, 0.17, -0.02);
    head.add(earCap);

    const earLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), coreGlowMat);
    earLed.position.set(s * 0.395, 0.17, -0.02);
    head.add(earLed);
  }

  // Bouncy radio antenna with coiled spring base & pulsing beacon tip!
  const antennaMount = new THREE.Group();
  antennaMount.position.set(-0.22, 0.36, -0.06);
  head.add(antennaMount);

  const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.05, 12), brassMat);
  antennaMount.add(antBase);

  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 12), chromeMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 0.03 + i * 0.017;
    antennaMount.add(coil);
  }

  const antennaPivot = new THREE.Group();
  antennaPivot.position.y = 0.065;
  antennaMount.add(antennaPivot);

  const antWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.014, 0.32, 8), chromeMat);
  antWhip.position.y = 0.16;
  antennaPivot.add(antWhip);

  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), beaconTipMat);
  antTip.position.y = 0.335;
  antennaPivot.add(antTip);

  const antHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 10, 10),
    new THREE.MeshBasicMaterial({
      color: 0xffb844,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  antHalo.position.y = 0.335;
  antennaPivot.add(antHalo);

  // =========================================================================
  // LEFT UTILITY GRIPPER ARM + BUILD-MODE HOLOGRAPHIC WRENCH / SCANNER RING
  // (character faces +Z, so anatomical left is +X)
  // =========================================================================
  const leftArm = new THREE.Group();
  leftArm.position.set(0.42, 0.90, 0.02);
  body.add(leftArm);

  const laShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), jointMat);
  laShoulder.castShadow = true;
  leftArm.add(laShoulder);

  const laUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.22, 10), ceramicMat);
  laUpper.position.set(0.02, -0.10, 0.07);
  laUpper.rotation.x = 0.65;
  laUpper.castShadow = true;
  leftArm.add(laUpper);

  const laElbow = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), jointMat);
  laElbow.position.set(0.02, -0.185, 0.145);
  leftArm.add(laElbow);

  const laCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.22, 12), yellowMat);
  laCuff.position.set(0.02, -0.175, 0.28);
  laCuff.rotation.x = Math.PI * 0.44;
  laCuff.castShadow = true;
  leftArm.add(laCuff);

  // Articulated 3-prong mechanical gripper claw
  const clawGroup = new THREE.Group();
  clawGroup.position.set(0.02, -0.155, 0.41);
  leftArm.add(clawGroup);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.05, 10), jointMat);
  wrist.rotation.x = Math.PI / 2;
  clawGroup.add(wrist);

  const pincers: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const pGroup = new THREE.Group();
    pGroup.rotation.z = angle;
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0.038, 0, 0.02);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.125), chromeMat);
    jaw.position.set(0.012, 0, 0.05);
    jaw.rotation.y = -0.18;
    jawPivot.add(jaw);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.055), rubberMat);
    tip.position.set(0.002, 0, 0.115);
    tip.rotation.y = 0.28;
    jawPivot.add(tip);
    pGroup.add(jawPivot);
    clawGroup.add(pGroup);
    pincers.push(jawPivot);
  }

  // Holographic wrench & scanner ring (visible when mood === 'build')
  const buildHoloGroup = new THREE.Group();
  buildHoloGroup.position.set(0, 0.02, 0.28);
  buildHoloGroup.visible = false;
  buildHoloGroup.scale.setScalar(0.01);
  clawGroup.add(buildHoloGroup);

  const holoMat = new THREE.MeshBasicMaterial({
    color: 0x52ffd0,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 24), holoMat);
  buildHoloGroup.add(holoRing);

  const holoInnerRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.006, 6, 16), holoMat);
  buildHoloGroup.add(holoInnerRing);

  // Cute holographic wrench icon spinning gently inside ring
  const holoWrench = new THREE.Group();
  const wrenchShaft = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.145, 0.012), holoMat);
  holoWrench.add(wrenchShaft);
  const wrenchHeadL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.048, 0.012), holoMat);
  wrenchHeadL.position.set(-0.022, 0.075, 0);
  wrenchHeadL.rotation.z = 0.25;
  holoWrench.add(wrenchHeadL);
  const wrenchHeadR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.048, 0.012), holoMat);
  wrenchHeadR.position.set(0.022, 0.075, 0);
  wrenchHeadR.rotation.z = -0.25;
  holoWrench.add(wrenchHeadR);
  const wrenchTail = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 6, 10), holoMat);
  wrenchTail.position.set(0, -0.075, 0);
  holoWrench.add(wrenchTail);
  buildHoloGroup.add(holoWrench);

  // =========================================================================
  // RIGHT MODULAR HARDPOINT WEAPON MOUNT + ALL 6 WEAPONS
  // (character faces +Z, so anatomical right is -X)
  // =========================================================================
  const rightArm = new THREE.Group();
  rightArm.position.set(-0.42, 0.90, 0.04);
  body.add(rightArm);

  const raShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), jointMat);
  raShoulder.castShadow = true;
  rightArm.add(raShoulder);

  const raUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.054, 0.2, 12), ceramicMat);
  raUpper.position.set(-0.02, -0.09, 0.05);
  raUpper.rotation.x = 0.5;
  raUpper.castShadow = true;
  rightArm.add(raUpper);

  const raElbow = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), jointMat);
  raElbow.position.set(-0.02, -0.18, 0.1);
  raElbow.castShadow = true;
  rightArm.add(raElbow);

  // Forearm cuff leading straight into the hand around the grip
  const raCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.076, 0.2, 14), yellowMat);
  raCuff.position.set(-0.04, -0.162, 0.215);
  raCuff.rotation.x = Math.PI * 0.55;
  raCuff.castShadow = true;
  rightArm.add(raCuff);

  const raBand = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.069, 0.036, 14), hazardMat);
  raBand.position.set(-0.047, -0.15, 0.286);
  raBand.rotation.x = Math.PI * 0.55;
  rightArm.add(raBand);

  // Every weapon shares one grip, so one closed hand holds them all
  const gripPos = new THREE.Vector3(-0.06, -0.035, 0.42);
  // Oversized for his frame, so a gun still reads from the camera behind his shoulder
  const gunScale = 1.2;
  const hand = new THREE.Group();
  hand.position.copy(gripPos);
  hand.scale.setScalar(gunScale);
  rightArm.add(hand);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.11, 0.05), jointMat);
  palm.position.set(0, -0.088, -0.066);
  palm.rotation.x = 0.13;
  palm.castShadow = true;
  hand.add(palm);
  for (let i = 0; i < 3; i++) {
    const y = -0.062 - i * 0.034;
    const z = -0.008 - i * 0.006;
    const finger = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0145, 8, 14, Math.PI * 1.25), jointMat);
    finger.rotation.set(Math.PI / 2, 0, -Math.PI * 0.125);
    finger.position.set(0, y, z);
    finger.castShadow = true;
    hand.add(finger);
    for (const sx of [-1, 1]) {
      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.036), yellowMat);
      knuckle.position.set(sx * 0.057, y, z);
      hand.add(knuckle);
    }
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0145, 0.06, 4, 8), jointMat);
  thumb.rotation.x = Math.PI / 2 - 0.15;
  thumb.position.set(0.046, -0.032, -0.02);
  hand.add(thumb);

  const weapons = {} as Record<WeaponId, WeaponRig>;
  (['pistol', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity'] as WeaponId[]).forEach((id) => {
    const w = createWeaponRig(id);
    w.group.position.copy(gripPos);
    w.group.scale.setScalar(gunScale);
    w.group.visible = id === 'plasma';
    rightArm.add(w.group);
    weapons[id] = w;
  });

  // Dynamic Braided Power Cable (backpack right socket -> right weapon hardpoint)
  // Rendered via 2 InstancedMeshes (8 rubber + 4 accent beads) instead of 12 individual draw calls
  const CABLE_SEGMENTS = 12;
  const cableBeadGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.056, 8);
  cableBeadGeo.rotateX(Math.PI / 2);
  const cableAccentMat = new THREE.MeshStandardMaterial({
    color: 0x3adfff,
    emissive: 0x199dc4,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const cableRubberInst = new THREE.InstancedMesh(cableBeadGeo, rubberMat, 8);
  const cableAccentInst = new THREE.InstancedMesh(cableBeadGeo, cableAccentMat, 4);
  cableRubberInst.frustumCulled = false;
  cableAccentInst.frustumCulled = false;
  cableRubberInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cableAccentInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  body.add(cableRubberInst, cableAccentInst);

  // Batch all static sub-meshes on PATCH's rigid articulated parts (cuts ~120 draw calls -> ~26)
  batchStaticMeshes(pelvisGroup);
  batchStaticMeshes(torsoGroup, { exclude: [thrusterFlameL, thrusterFlameR] });
  batchStaticMeshes(head, { exclude: [antennaPivot] });
  batchStaticMeshes(leftArm, { exclude: [clawGroup] });
  batchStaticMeshes(holoWrench);
  const weaponGroups = (Object.keys(weapons) as WeaponId[]).map((k) => weapons[k].group);
  batchStaticMeshes(rightArm, { exclude: weaponGroups });
  for (const legRig of [leftLegRig, rightLegRig]) {
    batchStaticMeshes(legRig.hip, { exclude: [legRig.knee, legRig.pistonGroup] });
    batchStaticMeshes(legRig.knee, { exclude: [legRig.ankle, legRig.rod] });
    batchStaticMeshes(legRig.ankle);
  }

  // Reusable math temporaries for zero-allocation cable flex updates
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  const curPt = new THREE.Vector3();
  const nextPt = new THREE.Vector3();
  const segDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 0, 1);
  const qSeg = new THREE.Quaternion();
  const oneScale = new THREE.Vector3(1, 1, 1);
  const beadMat4 = new THREE.Matrix4();
  const localWeaponPlug = new THREE.Vector3(0.005, -0.01, 0.25);

  const muzzleLight = new THREE.PointLight(0x4effc6, 0, 7.5, 2.0);
  muzzleLight.position.set(-0.45, 0.92, 1.35);
  body.add(muzzleLight);

  // =========================================================================
  // RIG STATE & CONTROLS
  // =========================================================================
  let currentWeapon: WeaponId = 'pistol';
  let recoil = 0;
  let sinceShot = 10;
  let heat = 0;
  let baseMood: PatchMood = 'idle';
  let activeVisorMood: PatchMood = 'idle';
  let happyTimer = 0;
  let happyBounceVel = 0;
  let happyBounceY = 0;
  let buildHoloScale = 0;

  // Jump, stride & landing animation state
  let wasGrounded = true;
  let prevVelY = 0;
  let airMoveBlend = 0;
  let jumpLeadSign = 1; // +1 = right leg leads forward, -1 = left leg leads forward
  let jumpLaunchTimer = 0;
  let landTimer = 0;
  let landStrength = 0;
  let landMoveBlend = 0;
  let bootFlash = 0;
  let doubleJumpBurstTimer = 0;
  /** Lean and roll of the jump pose, on top of what the gait does on the deck */
  let airLean = 0;
  let airRoll = 0;

  const gait = new PatchGait(ground);
  const shadow = new ContactShadow();
  root.add(shadow.mesh);
  gait.onPlant = (foot, weight) => {
    // Each footfall runs up through the body to the antenna
    antPitchVel += 0.9 * weight;
    antRollVel -= foot.side * 0.7 * weight;
    bootFlash = Math.max(bootFlash, 0.22 * weight);
    rig.onFootPlant?.(foot.pos, foot.side > 0, weight);
  };
  const airPose: GaitInput['air'] = { left: { x: 0, y: 0, z: 0, pitch: 0 }, right: { x: 0, y: 0, z: 0, pitch: 0 } };
  const aimQuat = new THREE.Quaternion();
  const pitchQuat = new THREE.Quaternion();
  const pitchAxis = new THREE.Vector3(1, 0, 0);
  const hipPivot = new THREE.Vector3();
  const soleLocal = new THREE.Vector3();
  const bootLocal = new THREE.Quaternion();
  const rootInv = new THREE.Quaternion();
  const hull = new THREE.Vector3();
  let hop = 0;

  const updateShadow = () => {
    const deck = ground();
    hull.set(0, 0.8, 0);
    root.updateMatrixWorld();
    hull.applyMatrix4(body.matrixWorld);
    const under = deck ? deck.heightAt(hull.x, hull.z) : root.position.y;
    const lift = Number.isFinite(under) ? hull.y - under - 0.8 : 0;
    shadow.update(deck, root, hull, lift, gait.left, gait.right, hop);
  };

  // Antenna spring-damper physics
  let antPitch = 0;
  let antPitchVel = 0;
  let antRoll = 0;
  let antRollVel = 0;

  const setMood = (mood: PatchMood) => {
    baseMood = mood;
  };

  const triggerHappyBounce = () => {
    happyTimer = 1.6;
    happyBounceVel = 4.6;
    antPitchVel += 9.5;
    antRollVel += (Math.random() > 0.5 ? 1 : -1) * 6.5;
  };

  const triggerDoubleJump = () => {
    jumpLaunchTimer = 0.24;
    doubleJumpBurstTimer = 0.28;
    bootFlash = 1.0;
    landTimer = 0;
    jumpLeadSign = -jumpLeadSign;
    antPitchVel -= 10.5;
    antRollVel += jumpLeadSign * 4.5;
  };

  const setWeapon = (id: WeaponId) => {
    currentWeapon = id;
    sinceShot = 10;
    heat = 0;
    (Object.keys(weapons) as WeaponId[]).forEach((k) => {
      weapons[k].group.visible = k === id;
    });
    muzzleLight.color.set(WEAPON_MAP[id].color);
    cableAccentMat.color.set(WEAPON_MAP[id].color);
    cableAccentMat.emissive.set(WEAPON_MAP[id].emissive);
  };

  const muzzleWorldPos = () => {
    const out = new THREE.Vector3();
    weapons[currentWeapon].muzzle.getWorldPosition(out);
    return out;
  };

  const triggerRecoil = () => {
    recoil = 1;
    heat = Math.min(1, heat + (WEAPON_MAP[currentWeapon].isContinuous ? 0.018 : 0.35 / WEAPON_MAP[currentWeapon].fireRate + 0.06));
    sinceShot = 0;
    muzzleLight.intensity = 6.0;
    antPitchVel -= 4.2;
  };

  const applyMoodTint = (mood: PatchMood, t: number) => {
    let hex = 0x2ce0ff;
    let inten = 1.9 + Math.sin(t * 3.0) * 0.25;
    if (mood === 'combat') {
      hex = 0xffaa33;
      inten = 2.0 + Math.sin(t * 9.0) * 0.35;
    } else if (mood === 'hit') {
      hex = 0xff5a3c;
      inten = 2.6 + Math.sin(t * 45.0) * 0.6;
    } else if (mood === 'dash') {
      hex = 0x62f8ff;
      inten = 2.8;
    } else if (mood === 'build') {
      hex = 0x52ffd0;
      inten = 2.1 + Math.sin(t * 4.5) * 0.25;
    } else if (mood === 'happy') {
      hex = 0x6bffcc;
      inten = 2.4 + Math.sin(t * 8.0) * 0.4;
    }
    coreGlowMat.color.setHex(hex);
    coreGlowMat.emissive.setHex(hex);
    coreGlowMat.emissiveIntensity = inten;
    bootGlowMat.emissive.setHex(hex);
    beaconTipMat.emissiveIntensity =
      mood === 'combat' || mood === 'hit'
        ? 1.5 + Math.abs(Math.sin(t * 10)) * 1.8
        : 1.2 + Math.abs(Math.sin(t * 2.8)) * 1.2;
  };

  const evalCubicBezier = (
    out: THREE.Vector3,
    t: number,
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3
  ) => {
    const it = 1 - t;
    const w0 = it * it * it;
    const w1 = 3 * it * it * t;
    const w2 = 3 * it * t * t;
    const w3 = t * t * t;
    out.set(
      a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3,
      a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3,
      a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3
    );
  };

  const updateCable = (moveAmount: number, recoilAmount: number) => {
    p0.copy(cableSocketPos).add(backpack.position).add(torsoGroup.position);
    p3.copy(localWeaponPlug).applyEuler(rightArm.rotation).add(rightArm.position);
    p1.set(p0.x - 0.18, p0.y - 0.06, p0.z + 0.04);
    p2.set(p3.x - 0.06, p3.y - 0.15 - moveAmount * 0.03, p3.z - 0.16 + recoilAmount * 0.06);

    let rIdx = 0;
    let aIdx = 0;
    for (let i = 0; i < CABLE_SEGMENTS; i++) {
      const f0 = i / (CABLE_SEGMENTS - 1);
      const f1 = Math.min(1, f0 + 0.06);
      evalCubicBezier(curPt, f0, p0, p1, p2, p3);
      evalCubicBezier(nextPt, f1, p0, p1, p2, p3);
      segDir.copy(nextPt).sub(curPt);
      if (segDir.lengthSq() > 0.00001) {
        segDir.normalize();
        qSeg.setFromUnitVectors(upAxis, segDir);
      }
      beadMat4.compose(curPt, qSeg, oneScale);
      if (i % 3 === 1) {
        cableAccentInst.setMatrixAt(aIdx++, beadMat4);
      } else {
        cableRubberInst.setMatrixAt(rIdx++, beadMat4);
      }
    }
    cableRubberInst.instanceMatrix.needsUpdate = true;
    cableAccentInst.instanceMatrix.needsUpdate = true;
  };
  updateCable(0, 0);

  // =========================================================================
  // STICKY DRIPPING GOO COATING (appears when hit by slow/acid bile & drips off!)
  // =========================================================================
  const gooMat = new THREE.MeshPhysicalMaterial({
    color: 0x16c9d9,
    emissive: 0x0a6c7a,
    emissiveIntensity: 0.42,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const gooBlobGeo = new THREE.SphereGeometry(0.11, 14, 10);
  const gooStrandGeo = new THREE.CapsuleGeometry(0.026, 0.14, 6, 10);
  const gooDropGeo = new THREE.SphereGeometry(0.032, 10, 8);
  gooDropGeo.scale(0.82, 1.38, 0.82);

  interface GooCap {
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    baseScale: THREE.Vector3;
    slideY: number;
    phase: number;
  }
  interface GooStrand {
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    baseScale: THREE.Vector3;
    stretchExtra: number;
    slideY: number;
    phase: number;
  }
  interface GooDrop {
    mesh: THREE.Mesh;
    origin: THREE.Vector3;
    fallDist: number;
    speed: number;
    progress: number;
    phase: number;
  }

  const gooCaps: GooCap[] = [];
  const gooStrands: GooStrand[] = [];
  const gooDrops: GooDrop[] = [];
  const gooMeshes: THREE.Mesh[] = [];

  const addGooCap = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    rz = 0,
    slideY = 0.04
  ) => {
    const m = new THREE.Mesh(gooBlobGeo, gooMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, Math.random() * Math.PI * 2, rz);
    m.visible = false;
    parent.add(m);
    gooMeshes.push(m);
    gooCaps.push({
      mesh: m,
      basePos: new THREE.Vector3(x, y, z),
      baseScale: new THREE.Vector3(sx, sy, sz),
      slideY,
      phase: Math.random() * Math.PI * 2,
    });
  };

  const addGooStrand = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    rz = 0
  ) => {
    const m = new THREE.Mesh(gooStrandGeo, gooMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, 0, rz);
    m.visible = false;
    parent.add(m);
    gooMeshes.push(m);
    gooStrands.push({
      mesh: m,
      basePos: new THREE.Vector3(x, y, z),
      baseScale: new THREE.Vector3(sx, sy, sz),
      stretchExtra: 0.45 + Math.random() * 0.45,
      slideY: 0.09 + Math.random() * 0.06,
      phase: Math.random() * Math.PI * 2,
    });
  };

  const addGooDrop = (parent: THREE.Object3D, x: number, y: number, z: number, fallDist: number) => {
    const m = new THREE.Mesh(gooDropGeo, gooMat);
    m.position.set(x, y, z);
    m.visible = false;
    parent.add(m);
    gooMeshes.push(m);
    gooDrops.push({
      mesh: m,
      origin: new THREE.Vector3(x, y, z),
      fallDist,
      speed: 0.65 + Math.random() * 0.5,
      progress: Math.random(),
      phase: Math.random() * Math.PI * 2,
    });
  };

  // Helmet top dome + rim drapes (super readable from over-the-shoulder camera!)
  addGooCap(head, 0.05, 0.42, -0.06, 1.95, 0.42, 1.45, 0.14, -0.1, 0.04);
  addGooCap(head, -0.17, 0.34, -0.15, 1.15, 0.44, 0.95, 0.38, 0.42, 0.06);
  addGooCap(head, 0.24, 0.29, -0.08, 0.92, 0.46, 0.82, 0.25, -0.58, 0.06);
  addGooStrand(head, 0.11, 0.23, -0.28, 1.15, 1.35, 1.0, 0.12, 0);
  addGooStrand(head, -0.12, 0.21, -0.27, 0.95, 1.15, 0.95, 0.1, 0.08);
  addGooStrand(head, 0.29, 0.16, -0.16, 0.85, 1.25, 0.85, 0.05, -0.22);
  addGooStrand(head, -0.31, 0.15, -0.12, 0.82, 1.05, 0.82, 0.05, 0.22);
  addGooDrop(head, 0.11, 0.1, -0.29, 0.55);
  addGooDrop(head, -0.12, 0.08, -0.28, 0.52);
  addGooDrop(head, 0.32, 0.06, -0.16, 0.48);

  // Backpack canister dome & rear pack (dead center in 3rd-person view!)
  addGooCap(backpack, 0.0, 0.29, -0.16, 1.42, 0.48, 1.32, -0.12, 0, 0.05);
  addGooCap(backpack, -0.14, 0.2, -0.05, 1.05, 0.38, 0.78, 0.1, 0.28, 0.05);
  addGooStrand(backpack, 0.08, 0.05, -0.28, 1.0, 1.3, 0.95, 0.08, -0.05);
  addGooStrand(backpack, -0.09, 0.08, -0.27, 0.88, 1.15, 0.9, 0.08, 0.06);
  addGooStrand(backpack, 0.2, 0.01, -0.12, 0.85, 0.95, 0.85, 0.0, 0.0);
  addGooDrop(backpack, 0.08, -0.08, -0.29, 0.62);
  addGooDrop(backpack, -0.09, -0.06, -0.28, 0.58);

  // Shoulder collar puddles
  addGooCap(torsoGroup, 0.35, 0.43, -0.04, 1.18, 0.38, 1.12, 0.1, -0.24, 0.05);
  addGooCap(torsoGroup, -0.35, 0.43, -0.04, 1.12, 0.36, 1.05, 0.1, 0.24, 0.05);
  addGooDrop(torsoGroup, 0.38, 0.24, -0.06, 0.45);
  addGooDrop(torsoGroup, -0.38, 0.24, -0.06, 0.45);

  // Boots & lower shins (wading through goo!)
  addGooCap(leftLegRig.ankle, 0, 0.02, 0, 1.3, 0.45, 1.45, 0, 0, 0.02);
  addGooCap(rightLegRig.ankle, 0, 0.02, 0, 1.3, 0.45, 1.45, 0, 0, 0.02);

  let currentGooIntensity = 0;
  let activeGooKind: GooEffectKind | null = null;
  const setGooState = (intensity: number, kind: GooEffectKind, t: number, dt: number) => {
    const clamped = Math.max(0, Math.min(1, intensity));
    // Fast splat on, slow smooth melt/drip off
    const rate = clamped > currentGooIntensity ? 12 : 4.2;
    currentGooIntensity += (clamped - currentGooIntensity) * Math.min(1, Math.max(0.001, dt) * rate);
    if (clamped > 0.02 && kind !== activeGooKind) {
      activeGooKind = kind;
      const pal = getGooPalette(kind);
      gooMat.color.set(pal.body);
      gooMat.emissive.setHex(pal.emissive);
    }

    const vis = currentGooIntensity > 0.015;
    if (!vis) {
      for (let i = 0; i < gooMeshes.length; i++) gooMeshes[i].visible = false;
      return;
    }

    // Thick wet opacity stays strong while slowing, then thins & fades cleanly near the end
    const fadeAlpha = Math.pow(currentGooIntensity, 0.65);
    gooMat.opacity = Math.min(0.92, 0.92 * fadeAlpha);
    // Slightly higher sheen/melt droop as the slow effect wears off
    const melt = 1 - currentGooIntensity;

    for (let i = 0; i < gooCaps.length; i++) {
      const c = gooCaps[i];
      const wobble = 1 + 0.06 * Math.sin(t * 4.5 + c.phase);
      c.mesh.visible = true;
      const s = 0.35 + 0.65 * Math.pow(currentGooIntensity, 0.55);
      c.mesh.scale.set(
        c.baseScale.x * s * wobble,
        c.baseScale.y * (0.28 + 0.72 * currentGooIntensity),
        c.baseScale.z * s * (2 - wobble)
      );
      c.mesh.position.set(
        c.basePos.x,
        c.basePos.y - c.slideY * melt,
        c.basePos.z
      );
    }

    for (let i = 0; i < gooStrands.length; i++) {
      const st = gooStrands[i];
      const ooze = 0.5 + 0.5 * Math.sin(t * 2.8 + st.phase);
      const lenScale = (0.45 + 0.55 * currentGooIntensity) * (1 + st.stretchExtra * (0.35 * ooze + 0.65 * melt));
      const thin = Math.max(0.22, Math.pow(currentGooIntensity, 0.72));
      st.mesh.visible = true;
      st.mesh.scale.set(st.baseScale.x * thin, st.baseScale.y * lenScale, st.baseScale.z * thin);
      st.mesh.position.set(
        st.basePos.x,
        st.basePos.y - st.slideY * (0.3 * ooze + melt),
        st.basePos.z
      );
    }

    for (let i = 0; i < gooDrops.length; i++) {
      const d = gooDrops[i];
      d.progress += dt * d.speed * (0.55 + 0.65 * currentGooIntensity);
      if (d.progress >= 1) {
        d.progress -= 1;
      }
      const p = d.progress;
      // Hold under the rim & swell for the first 35%, then pinch off & accelerate downward
      if (p < 0.35) {
        const swell = p / 0.35;
        d.mesh.visible = currentGooIntensity > 0.06;
        d.mesh.position.set(d.origin.x, d.origin.y - swell * 0.04, d.origin.z);
        const ds = (0.35 + 0.75 * swell) * (0.45 + 0.55 * currentGooIntensity);
        d.mesh.scale.set(ds * 0.85, ds * (1.1 + 0.45 * swell), ds * 0.85);
      } else {
        const fallT = (p - 0.35) / 0.65;
        const dropY = d.origin.y - 0.04 - d.fallDist * fallT * fallT;
        d.mesh.visible = currentGooIntensity > 0.06 && fallT < 0.96;
        d.mesh.position.set(d.origin.x, dropY, d.origin.z);
        const ds = (1 - fallT * 0.55) * (0.45 + 0.55 * currentGooIntensity);
        d.mesh.scale.set(ds * 0.68, ds * (1.45 + fallT * 0.5), ds * 0.68);
      }
    }
  };

  const updateAnim = (
    t: number,
    dt: number,
    moving: number,
    dashing: boolean,
    aimPitch = 0,
    grounded = true,
    velY = 0
  ) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    recoil = Math.max(0, recoil - safeDt * 11);
    muzzleLight.intensity = Math.max(0, muzzleLight.intensity - safeDt * 60);

    if (happyTimer > 0) happyTimer = Math.max(0, happyTimer - safeDt);

    // Priority visor mood: dashing -> happy bounce -> explicit baseMood
    const resolvedMood: PatchMood = dashing ? 'dash' : happyTimer > 0 ? 'happy' : baseMood;
    if (resolvedMood !== activeVisorMood) {
      activeVisorMood = resolvedMood;
      visorCtrl.setMood(resolvedMood);
    }
    visorCtrl.update(t, safeDt);
    applyMoodTint(resolvedMood, t);

    // Spring bounce physics for celebratory triggerHappyBounce()
    happyBounceVel += (-happyBounceY * 44 - happyBounceVel * 6.8) * safeDt;
    happyBounceY += happyBounceVel * safeDt;
    const bounceLift = Math.max(-0.06, happyBounceY);

    const moveClamped = Math.min(1, Math.max(0, moving));

    // Detect jump takeoff & touchdown transitions
    if (wasGrounded && !grounded && velY > 0.5) {
      // The boot that is off the deck leads the leap; to the side it is the one on that side
      airMoveBlend = moveClamped;
      const { left, right } = gait;
      const { dirX, dirZ } = gait.out;
      if (moveClamped > 0.05 && Math.abs(dirX) > 0.6) jumpLeadSign = dirX > 0 ? -1 : 1;
      else if (left.planted !== right.planted) jumpLeadSign = left.planted ? 1 : -1;
      else if (moveClamped > 0.05) {
        const ahead = (right.pos.x - left.pos.x) * Math.sin(root.rotation.y) + (right.pos.z - left.pos.z) * Math.cos(root.rotation.y);
        jumpLeadSign = ahead * dirZ >= 0 ? 1 : -1;
      } else jumpLeadSign = Math.sin(t * 0.7) >= 0 ? 1 : -1;
      jumpLaunchTimer = 0.2;
      landTimer = 0;
      antPitchVel -= 7.8 + moveClamped * 2.4;
      antRollVel += jumpLeadSign * 3.2;
    } else if (!wasGrounded && grounded) {
      // Trigger damped landing compression scaled by downward impact velocity
      const impactSpeed = Math.max(0, -prevVelY);
      if (impactSpeed > 1.2) {
        landStrength = THREE.MathUtils.clamp(impactSpeed / 9.4, 0.28, 1.15);
        landTimer = 0.28;
        landMoveBlend = airMoveBlend * 0.5 + moveClamped * 0.5;
        bootFlash = Math.min(1.0, landStrength);
        antPitchVel += 9.5 * landStrength;
        antRollVel -= jumpLeadSign * 2.2 * landStrength;
      }
      jumpLaunchTimer = 0;
    }
    wasGrounded = grounded;
    prevVelY = velY;

    if (jumpLaunchTimer > 0) jumpLaunchTimer = Math.max(0, jumpLaunchTimer - safeDt);
    if (doubleJumpBurstTimer > 0) doubleJumpBurstTimer = Math.max(0, doubleJumpBurstTimer - safeDt);
    if (landTimer > 0) landTimer = Math.max(0, landTimer - safeDt);
    if (bootFlash > 0) bootFlash = Math.max(0, bootFlash - safeDt * 4.5);

    // The magnets idle low and flare as they bite. A steady bright rim reads as a light he
    // hovers on, so it stays dim whenever nothing happens
    bootGlowMat.emissiveIntensity = 0.42 + bootFlash * 2.6;

    // Smoothly track airborne movement intent (preserves standing vs running feel on tap/release)
    if (!grounded) {
      airMoveBlend += (moveClamped - airMoveBlend) * Math.min(1, safeDt * 4.5);
    } else {
      airMoveBlend += (moveClamped - airMoveBlend) * Math.min(1, safeDt * 12);
    }

    // Smooth landing impact envelope (quick punch down peaking at ~1.0 -> springy recovery)
    let landEnv = 0;
    if (landTimer > 0) {
      const p = 1 - landTimer / 0.28; // 0 at touchdown -> 1 recovered
      landEnv = Math.sin(Math.min(1, p * 4.2) * Math.PI * 0.5) * Math.pow(1 - p, 1.55) * 1.48 * landStrength;
    }

    // Target pose variables for legs, body, head & left arm
    let targetLeftHip = 0;
    let targetRightHip = 0;
    let targetLeftKnee = 0;
    let targetRightKnee = 0;
    let targetLeftAnkle = 0;
    let targetRightAnkle = 0;
    let targetLeftSplay = 0;
    let targetRightSplay = 0;

    let targetLean = -recoil * 0.06;
    let targetRoll = 0;
    /** How far the knees give on a landing */
    let crouch = 0;
    let targetSx = 1;
    let targetSy = 1;
    let targetSz = 1;
    // The free arm swings with the boot on the other side
    const bootAhead =
      (gait.left.pos.x - root.position.x) * Math.sin(root.rotation.y) + (gait.left.pos.z - root.position.z) * Math.cos(root.rotation.y);
    let targetLeftArmX = THREE.MathUtils.clamp(bootAhead * 0.8, -0.4, 0.4) + Math.sin(t * 2.1) * 0.04;
    let targetLeftArmZ = 0.04;
    if (dashing) {
      targetLean = grounded ? 0.14 * Math.max(0, gait.out.dirZ) : 0.32;
      targetSx = 0.9;
      targetSy = 0.94;
      targetSz = 1.14;
      if (!grounded) {
        // Sleek airborne jet-boost pose
        targetLeftHip = 0.24;
        targetRightHip = 0.30;
        targetLeftKnee = 0.32;
        targetRightKnee = 0.38;
        targetLeftAnkle = 0.38;
        targetRightAnkle = 0.40;
        targetLeftSplay = 0.05;
        targetRightSplay = 0.05;
        targetLeftArmX = 0.35;
        targetLeftArmZ = 0.18;
      }
    } else if (!grounded) {
      // Normalized vertical velocity: +1 launch, 0 apex, -1 touchdown
      const vn = THREE.MathUtils.clamp(velY / 9.4, -1.2, 1.2);
      const riseW = THREE.MathUtils.clamp(vn, 0, 1);
      const fallW = THREE.MathUtils.clamp(-vn, 0, 1);
      const apexW = Math.max(0, 1 - Math.abs(vn) * 1.45);
      const launchW = Math.pow(jumpLaunchTimer / 0.2, 1.2);
      const runW = THREE.MathUtils.clamp(airMoveBlend, 0, 1);
      const standW = 1 - runW;

      // Normalize phase blend weights cleanly
      const phaseSum = Math.max(0.001, riseW + apexW + fallW);
      const pRise = riseW / phaseSum;
      const pApex = apexW / phaseSum;
      const pFall = fallW / phaseSum;

      // --- STANDING JUMP (symmetric tuck with gentle organic asymmetry) ---
      const stBaseHip = pRise * -0.30 + pApex * -0.44 + pFall * -0.14;
      const stBaseKnee = pRise * 0.56 + pApex * 0.82 + pFall * 0.24;
      const stBaseAnkle = pRise * 0.22 + pApex * 0.14 + pFall * -0.10;
      const stSplay = pRise * 0.06 + pApex * 0.095 + pFall * 0.075;

      // Initial takeoff extension before pulling into the tuck
      const stLeadHip = THREE.MathUtils.lerp(stBaseHip - 0.04, 0.08, launchW);
      const stTrailHip = THREE.MathUtils.lerp(stBaseHip + 0.05, 0.14, launchW);
      const stLeadKnee = THREE.MathUtils.lerp(stBaseKnee + 0.07, -0.04, launchW);
      const stTrailKnee = THREE.MathUtils.lerp(stBaseKnee - 0.05, 0.02, launchW);
      const stAnkle = THREE.MathUtils.lerp(stBaseAnkle, 0.36, launchW);

      const stLean = THREE.MathUtils.lerp(pRise * 0.09 + pApex * 0.03 + pFall * 0.12, 0.06, launchW);
      const stRoll = Math.sin(t * 5.0) * 0.02 * pApex;
      const stArmX = THREE.MathUtils.lerp(pRise * -0.34 + pApex * -0.52 + pFall * -0.68, 0.18, launchW);
      const stArmZ = THREE.MathUtils.lerp(pRise * 0.22 + pApex * 0.30 + pFall * 0.36, 0.14, launchW);
      const stSy = THREE.MathUtils.lerp(1 + pRise * 0.05 - pApex * 0.025 + pFall * 0.065, 1.14, launchW);

      // --- RUNNING JUMP (dynamic split leap anchored to takeoff stride leg) ---
      const rnLeadHip = THREE.MathUtils.lerp(pRise * -0.68 + pApex * -0.52 + pFall * -0.36, -0.58, launchW);
      const rnLeadKnee = THREE.MathUtils.lerp(pRise * 0.74 + pApex * 0.78 + pFall * 0.24, 0.66, launchW);
      const rnLeadAnkle = THREE.MathUtils.lerp(pRise * 0.06 + pApex * 0.10 + pFall * -0.18, -0.04, launchW);

      const rnTrailHip = THREE.MathUtils.lerp(pRise * 0.50 + pApex * 0.26 + pFall * 0.10, 0.56, launchW);
      const rnTrailKnee = THREE.MathUtils.lerp(pRise * 0.26 + pApex * 0.52 + pFall * 0.30, 0.04, launchW);
      const rnTrailAnkle = THREE.MathUtils.lerp(pRise * 0.34 + pApex * 0.26 + pFall * 0.06, 0.44, launchW);
      const rnSplay = 0.045;

      const rnLean = THREE.MathUtils.lerp(pRise * 0.26 + pApex * 0.20 + pFall * 0.22, 0.24, launchW);
      const rnRoll = -jumpLeadSign * (pRise * 0.07 + pApex * 0.04 + pFall * 0.025);
      // Counter-swing left arm opposite left leg (left leg leads when jumpLeadSign < 0)
      const rnArmX =
        jumpLeadSign < 0
          ? pRise * 0.38 + pApex * 0.20 + pFall * -0.12
          : pRise * -0.72 + pApex * -0.58 + pFall * -0.44;
      const rnArmZ = 0.22 + pApex * 0.06;
      const rnSy = THREE.MathUtils.lerp(1 + pRise * 0.04 - pApex * 0.015 + pFall * 0.05, 1.11, launchW);

      // Blend standing <-> running jump poses cleanly
      const leadHip = stLeadHip * standW + rnLeadHip * runW;
      const leadKnee = stLeadKnee * standW + rnLeadKnee * runW;
      const leadAnkle = stAnkle * standW + rnLeadAnkle * runW;
      const trailHip = stTrailHip * standW + rnTrailHip * runW;
      const trailKnee = stTrailKnee * standW + rnTrailKnee * runW;
      const trailAnkle = stAnkle * standW + rnTrailAnkle * runW;
      const airSplay = stSplay * standW + rnSplay * runW;

      if (jumpLeadSign >= 0) {
        targetRightHip = leadHip;
        targetRightKnee = leadKnee;
        targetRightAnkle = leadAnkle;
        targetLeftHip = trailHip;
        targetLeftKnee = trailKnee;
        targetLeftAnkle = trailAnkle;
      } else {
        targetLeftHip = leadHip;
        targetLeftKnee = leadKnee;
        targetLeftAnkle = leadAnkle;
        targetRightHip = trailHip;
        targetRightKnee = trailKnee;
        targetRightAnkle = trailAnkle;
      }
      targetLeftSplay = airSplay;
      targetRightSplay = airSplay;

      targetLean = stLean * standW + rnLean * runW - recoil * 0.05;
      targetRoll = stRoll * standW + rnRoll * runW;
      targetLeftArmX = stArmX * standW + rnArmX * runW;
      targetLeftArmZ = stArmZ * standW + rnArmZ * runW;
      targetSy = stSy * standW + rnSy * runW;
      const radialComp = 1 / Math.sqrt(Math.max(0.75, targetSy));
      targetSx = radialComp;
      targetSz = radialComp;
    } else {
      if (landEnv > 0.004) {
        const runLandScale = THREE.MathUtils.lerp(1.0, 0.72, landMoveBlend);
        crouch = landEnv * runLandScale;
        targetLean += (0.16 + landMoveBlend * 0.06) * crouch;
        targetLeftArmX += 0.14 * crouch;
        targetLeftArmZ += 0.14 * crouch;

        // Impact squash-and-stretch
        targetSy = 1 - 0.15 * crouch;
        const widen = 1 + 0.08 * crouch;
        targetSx = widen;
        targetSz = widen;
      }
    }

    // Celebrate bounce squash-and-stretch (only when not mid-dash or airborne jump)
    if (!dashing && grounded && landEnv < 0.05 && (Math.abs(happyBounceVel) > 0.15 || happyBounceY > 0.02)) {
      const stretch = THREE.MathUtils.clamp(happyBounceVel * 0.032, -0.1, 0.14);
      targetSy = 1 + stretch;
      targetSx = 1 - stretch * 0.5;
      targetSz = 1 - stretch * 0.5;
    }

    // Boots, hips and lean come from the gait; the legs are solved to join them
    solePose(airPose.left, 1, targetLeftHip, targetLeftKnee, targetLeftAnkle, targetLeftSplay);
    solePose(airPose.right, -1, targetRightHip, targetRightKnee, targetRightAnkle, targetRightSplay);
    const walk = gait.update({
      t,
      dt: safeDt,
      root: root.position,
      yaw: root.rotation.y,
      grounded,
      dashing,
      velY,
      crouch: crouch * 0.15,
      air: airPose,
      jumpLead: jumpLeadSign,
    });

    airLean += (targetLean - airLean) * Math.min(1, safeDt * 12);
    airRoll += (targetRoll - airRoll) * Math.min(1, safeDt * 10);
    body.rotation.x = walk.pitch + airLean;
    body.rotation.z = walk.roll + airRoll;

    body.scale.x += (targetSx - body.scale.x) * Math.min(1, safeDt * 16);
    body.scale.y += (targetSy - body.scale.y) * Math.min(1, safeDt * 16);
    body.scale.z += (targetSz - body.scale.z) * Math.min(1, safeDt * 16);

    // The body leans about the hips, which stay where the legs carry them
    hipPivot.set(0, LEG.hipY * body.scale.y, 0).applyEuler(body.rotation);
    body.position.set(walk.hipX, LEG.hipY + walk.hipY + bounceLift, walk.hipZ).sub(hipPivot);
    pelvisGroup.rotation.set(-body.rotation.x * 0.5, walk.hipYaw, 0);
    rootInv.copy(root.quaternion).invert();
    // A happy hop takes the boots along once the legs are stretched
    hop = grounded ? Math.max(0, bounceLift - 0.05) : 0;
    for (const leg of [leftLegRig, rightLegRig]) {
      const foot = leg.side > 0 ? gait.left : gait.right;
      leg.hip.position
        .set(Math.cos(walk.hipYaw) * leg.side * LEG.hipX, 0, -Math.sin(walk.hipYaw) * leg.side * LEG.hipX)
        .applyEuler(body.rotation);
      leg.hip.position.x += walk.hipX;
      leg.hip.position.y += LEG.hipY + walk.hipY + bounceLift;
      leg.hip.position.z += walk.hipZ;
      soleLocal.subVectors(foot.sole, root.position).applyQuaternion(rootInv);
      soleLocal.y += hop;
      bootLocal.copy(rootInv).multiply(foot.quat);
      const footYaw = foot.yaw - root.rotation.y;
      const toHip = footYaw - walk.hipYaw - Math.PI * 2 * Math.round((footYaw - walk.hipYaw) / (Math.PI * 2));
      leg.updatePiston(solveLeg(leg, soleLocal, bootLocal, walk.hipYaw + toHip * 0.5));
    }
    updateShadow();

    // Head look-tracking following aimPitch + subtle counter-pitch during jump lean + curious roll tilt
    const airHeadCounter = !grounded ? -body.rotation.x * 0.45 : -landEnv * 0.08;
    const targetHeadPitch = THREE.MathUtils.clamp(aimPitch * 0.42 + airHeadCounter, -0.34, 0.36) - recoil * 0.05;
    const curiousRoll =
      resolvedMood === 'idle'
        ? Math.sin(t * 0.9) * 0.075
        : resolvedMood === 'build'
        ? 0.09 + Math.sin(t * 1.8) * 0.03
        : resolvedMood === 'happy'
        ? Math.sin(t * 7.5) * 0.09
        : !grounded
        ? -targetRoll * 0.4
        : 0;
    head.rotation.x += (targetHeadPitch - head.rotation.x) * Math.min(1, safeDt * 12);
    head.rotation.z += (curiousRoll - head.rotation.z) * Math.min(1, safeDt * 8);

    // Left utility gripper arm swing, jump balance flare & build-mode inspection pose
    let resolvedLaX = targetLeftArmX;
    let resolvedLaZ = targetLeftArmZ;
    if (resolvedMood === 'build') {
      const buildPoseX = -0.28 + Math.sin(t * 2.6) * 0.04;
      resolvedLaX = grounded ? buildPoseX : THREE.MathUtils.lerp(buildPoseX, targetLeftArmX, 0.45);
      resolvedLaZ = grounded ? 0.06 : THREE.MathUtils.lerp(0.06, targetLeftArmZ, 0.45);
    } else if (happyTimer > 0 && grounded) {
      resolvedLaX = -0.45 + Math.sin(t * 14) * 0.18;
      resolvedLaZ = 0.2;
    }
    leftArm.rotation.x += (resolvedLaX - leftArm.rotation.x) * Math.min(1, safeDt * 11);
    leftArm.rotation.z += (resolvedLaZ - leftArm.rotation.z) * Math.min(1, safeDt * 11);

    // Articulated pincer claw flex
    const clawOpen =
      resolvedMood === 'build'
        ? 0.22 + Math.sin(t * 4.5) * 0.08
        : !grounded
        ? 0.16 + Math.sin(t * 8.0) * 0.04
        : 0.06 + Math.sin(t * 2.0) * 0.05;
    for (const p of pincers) {
      p.rotation.y = -clawOpen;
    }

    // Build-mode holographic wrench & scanner ring animation
    const targetHolo = resolvedMood === 'build' ? 1 : 0;
    buildHoloScale += (targetHolo - buildHoloScale) * Math.min(1, safeDt * 10);
    if (buildHoloScale > 0.02) {
      buildHoloGroup.visible = true;
      buildHoloGroup.scale.setScalar(buildHoloScale);
      holoRing.rotation.z = t * 1.2;
      holoInnerRing.rotation.z = -t * 2.1;
      holoWrench.rotation.z = Math.sin(t * 2.2) * 0.35;
      holoWrench.rotation.y = t * 2.0;
    } else {
      buildHoloGroup.visible = false;
    }

    // Right modular weapon hardpoint recoil kick + subtle vertical jump inertia lag (preserves aim!)
    const armJumpLagY = !grounded ? THREE.MathUtils.clamp(-velY * 0.005, -0.04, 0.04) : -landEnv * 0.03;
    rightArm.position.y += (0.9 + armJumpLagY - rightArm.position.y) * Math.min(1, safeDt * 16);
    rightArm.position.z = 0.04 - recoil * 0.14;
    // The shoulder takes out the lean of the body, so the gun stays on the aim
    pitchQuat.setFromAxisAngle(pitchAxis, aimPitch - recoil * 0.16);
    rightArm.quaternion.copy(aimQuat.setFromEuler(body.rotation).invert()).multiply(pitchQuat);

    // Update braided power cable curving from backpack socket -> weapon breech
    updateCable(moveClamped, recoil);

    // Twin angled micro-thruster exhaust plumes on dash, jump takeoff, OR brighter double-jump burst
    const showDoubleBurst = !dashing && !grounded && doubleJumpBurstTimer > 0;
    const showJumpPuff = !dashing && !grounded && jumpLaunchTimer > 0;
    thrusterFlameL.visible = dashing || showJumpPuff || showDoubleBurst;
    thrusterFlameR.visible = dashing || showJumpPuff || showDoubleBurst;
    if (dashing) {
      const flickerL = 0.85 + Math.random() * 0.45;
      const flickerR = 0.85 + Math.random() * 0.45;
      thrusterFlameL.scale.set(0.95 + Math.random() * 0.15, flickerL, 0.95 + Math.random() * 0.15);
      thrusterFlameR.scale.set(0.95 + Math.random() * 0.15, flickerR, 0.95 + Math.random() * 0.15);
    } else if (showDoubleBurst) {
      const burst = Math.min(1, doubleJumpBurstTimer / 0.28);
      const scaleW = 0.85 + burst * 0.42;
      const scaleL = (0.72 + burst * 0.95) * (0.88 + Math.random() * 0.26);
      thrusterFlameL.scale.set(scaleW, scaleL, scaleW);
      thrusterFlameR.scale.set(scaleW, scaleL, scaleW);
    } else if (showJumpPuff) {
      const puff = Math.min(1, jumpLaunchTimer / 0.2);
      const scaleW = 0.55 + puff * 0.2;
      const scaleL = (0.35 + puff * 0.45) * (0.85 + Math.random() * 0.25);
      thrusterFlameL.scale.set(scaleW, scaleL, scaleW);
      thrusterFlameR.scale.set(scaleW, scaleL, scaleW);
    }

    // Spring-damper bouncy radio antenna physics (reacts to vertical jump velocity too!)
    const airAntPitch = !grounded ? THREE.MathUtils.clamp(-velY * 0.035, -0.35, 0.45) : 0;
    const targetAntPitch =
      (dashing ? -0.58 : -moveClamped * 0.28) * walk.dirZ + airAntPitch + landEnv * 0.28 + Math.sin(t * 2.5) * 0.04;
    const targetAntRoll =
      (dashing ? 0.45 : moveClamped * 0.24) * walk.dirX - (targetRoll + walk.roll) * 1.6 + Math.cos(t * 1.9) * 0.04;
    antPitchVel += ((targetAntPitch - antPitch) * 62 - antPitchVel * 7.2) * safeDt;
    antRollVel += ((targetAntRoll - antRoll) * 58 - antRollVel * 6.8) * safeDt;
    antPitch = THREE.MathUtils.clamp(antPitch + antPitchVel * safeDt, -0.85, 0.75);
    antRoll = THREE.MathUtils.clamp(antRoll + antRollVel * safeDt, -0.65, 0.65);
    antennaPivot.rotation.x = antPitch;
    antennaPivot.rotation.z = antRoll;

    sinceShot += safeDt;
    // Rapid fire builds heat faster than it bleeds off
    heat = Math.max(0, heat - safeDt * 0.45);
    weapons[currentWeapon].update({ t, dt: safeDt, recoil, since: sinceShot, heat });
  };

  const rig: PlayerVisualRig = {
    root,
    muzzleWorldPos,
    muzzleLight,
    setWeapon,
    putAway: () => {
      weapons[currentWeapon].group.visible = false;
    },
    triggerRecoil,
    updateAnim,
    setMood,
    triggerHappyBounce,
    triggerDoubleJump,
    setGooState,
    updateDown: updateShadow,
    crownWorldPos: () => (head.updateWorldMatrix(true, false), head.localToWorld(new THREE.Vector3(0, 0.425, -0.01))),
    carry: (tool) => {
      for (const g of weaponGroups) g.removeFromParent();
      cableRubberInst.visible = cableAccentInst.visible = false;
      tool.position.copy(gripPos);
      rightArm.add(tool);
    },
    onFootPlant: null,
    gait,
  };
  return rig;
}
