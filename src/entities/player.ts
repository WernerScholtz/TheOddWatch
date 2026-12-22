import * as THREE from 'three';
import type { PatchMood, WeaponId } from '../types';
import { WEAPON_MAP } from '../game/data';
import { createPatchTextureSet, createPatchVisorTexture } from '../graphics/patchTextures';
import { createSoftBeamMaterial } from '../graphics/softLight';
import { batchStaticMeshes } from '../graphics/staticBatcher';
import { getGooPalette, type GooEffectKind } from '../graphics/gooVisuals';

export interface PlayerVisualRig {
  root: THREE.Group;
  body: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  thrusterFlame: THREE.Mesh;
  muzzleWorldPos: () => THREE.Vector3;
  muzzleLight: THREE.PointLight;
  setWeapon: (id: WeaponId) => void;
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
}

interface WeaponEntry {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  glowMat: THREE.MeshStandardMaterial;
}

function buildWeaponMesh(
  id: WeaponId,
  patchYellow: THREE.Material,
  ceramicMat: THREE.Material
): WeaponEntry {
  const group = new THREE.Group();
  const spec = WEAPON_MAP[id];
  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x202833,
    roughness: 0.30,
    metalness: 0.86,
  });
  const trimMetal = new THREE.MeshStandardMaterial({
    color: 0x4b5869,
    roughness: 0.36,
    metalness: 0.74,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29342,
    roughness: 0.34,
    metalness: 0.82,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    emissive: spec.emissive,
    emissiveIntensity: 2.0,
    roughness: 0.12,
  });
  const muzzle = new THREE.Object3D();

  // Universal Patch hardpoint locking collar so every weapon looks bolted onto his rig
  const mountCollar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), patchYellow);
  mountCollar.position.set(0, 0.03, 0.02);
  mountCollar.castShadow = true;
  group.add(mountCollar);

  const lockPlug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10), brassMat);
  lockPlug.rotation.x = Math.PI / 2;
  lockPlug.position.set(0.07, 0.04, -0.05);
  group.add(lockPlug);

  if (id === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.56), gunMetal);
    slide.position.set(0, 0.04, 0.25);
    slide.castShadow = true;
    group.add(slide);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.06, 0.32), ceramicMat);
    shroud.position.set(0, 0.11, 0.22);
    group.add(shroud);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.042, 0.38), glowMat);
    strip.position.set(0, 0.045, 0.28);
    group.add(strip);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.18, 10), trimMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, 0.54);
    group.add(barrel);
    muzzle.position.set(0, 0.04, 0.64);
  } else if (id === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.2, 0.92), gunMetal);
    body.position.set(0, 0.04, 0.36);
    body.castShadow = true;
    group.add(body);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.07, 0.52), ceramicMat);
    shield.position.set(0, 0.13, 0.44);
    group.add(shield);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.62), trimMetal);
    barrel.position.set(0, 0.08, 0.68);
    group.add(barrel);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.09, 0.28), patchYellow);
    pump.position.set(0, -0.05, 0.58);
    group.add(pump);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.28), glowMat);
    core.position.set(0, 0.025, 0.36);
    group.add(core);
    muzzle.position.set(0, 0.06, 1.04);
  } else if (id === 'plasma') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 1.0), gunMetal);
    body.position.set(0, 0.04, 0.40);
    body.castShadow = true;
    group.add(body);
    const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.075, 0.46), ceramicMat);
    jacket.position.set(0, 0.125, 0.30);
    group.add(jacket);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 0.82), glowMat);
      rail.position.set(s * 0.11, 0.055, 0.64);
      group.add(rail);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.07), trimMetal);
      brace.position.set(s * 0.11, 0.055, 0.86);
      group.add(brace);
    }
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.054, 0.32, 10), trimMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.185, 0.30);
    group.add(scope);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 10), glowMat);
    lens.position.set(0, 0.185, 0.465);
    group.add(lens);
    muzzle.position.set(0, 0.05, 1.12);
  } else if (id === 'laser') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.04), gunMetal);
    body.position.set(0, 0.04, 0.44);
    body.castShadow = true;
    group.add(body);
    const cowling = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.44), ceramicMat);
    cowling.position.set(0, 0.14, 0.32);
    group.add(cowling);
    // Triple coherent emitter barrels
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.88, 10), trimMetal);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.088, 0.05 + Math.sin(a) * 0.088, 0.88);
      group.add(b);
    }
    const emitter = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.024, 8, 16), glowMat);
    emitter.position.set(0, 0.05, 1.18);
    group.add(emitter);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 6, 14), brassMat);
    collar.position.set(0, 0.05, 0.90);
    group.add(collar);
    muzzle.position.set(0, 0.05, 1.32);
  } else if (id === 'cryo') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.22, 0.94), gunMetal);
    body.position.set(0, 0.04, 0.42);
    body.castShadow = true;
    group.add(body);
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), glowMat);
    tank.position.set(0, 0.21, 0.36);
    group.add(tank);
    const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 8, 16), ceramicMat);
    cageRing.rotation.x = Math.PI / 2;
    cageRing.position.set(0, 0.21, 0.36);
    group.add(cageRing);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.075, 0.42, 12), trimMetal);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.04, 1.02);
    group.add(nozzle);
    const cryoTip = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 6, 14), glowMat);
    cryoTip.position.set(0, 0.04, 1.22);
    group.add(cryoTip);
    muzzle.position.set(0, 0.04, 1.28);
  } else {
    // Singularity Nova Launcher
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.96), gunMetal);
    body.position.set(0, 0.05, 0.40);
    body.castShadow = true;
    group.add(body);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.08, 0.50), ceramicMat);
    shell.position.set(0, 0.165, 0.34);
    group.add(shell);
    for (const s of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, 0.70), trimMetal);
      prong.position.set(s * 0.185, 0.06, 0.96);
      group.add(prong);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.032, 0.48), patchYellow);
      trim.position.set(s * 0.185, 0.125, 0.92);
      group.add(trim);
    }
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), glowMat);
    orb.position.set(0, 0.06, 1.08);
    orb.name = 'novaOrb';
    group.add(orb);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 20), glowMat);
    halo.position.set(0, 0.06, 1.08);
    halo.name = 'novaHalo';
    group.add(halo);
    muzzle.position.set(0, 0.06, 1.32);
  }

  group.add(muzzle);
  return { group, muzzle, glowMat };
}

/** A loose weapon, for icons and displays */
export function buildWeaponModel(id: WeaponId): THREE.Group {
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2a81d, roughness: 0.42, metalness: 0.25 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.35, metalness: 0.1 });
  const { group } = buildWeaponMesh(id, yellow, ceramic);
  group.visible = true;
  return group;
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

export function createPlayerRig(): PlayerVisualRig {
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
  interface LegRig {
    hip: THREE.Group;
    knee: THREE.Group;
    ankle: THREE.Group;
    pistonGroup: THREE.Group;
    pistonRod: THREE.Mesh;
    updatePiston: (kneeAngle: number) => void;
  }

  const pistonAnchorAY = -0.16;
  const pistonAnchorAZ = -0.05;
  const pistonAnchorBY = -0.19;
  const pistonAnchorBZ = -0.13;
  const hipToKneeY = -0.23;
  const hipToKneeZ = 0.09;
  const kneeToSoleY = -0.33;
  const kneeToSoleZ = -0.05;

  const computeLegSoleDrop = (hipRot: number, kneeRot: number): number => {
    const y1 = hipToKneeY * Math.cos(hipRot) - hipToKneeZ * Math.sin(hipRot);
    const a2 = hipRot + kneeRot;
    const y2 = kneeToSoleY * Math.cos(a2) - kneeToSoleZ * Math.sin(a2);
    // Rest sole sits at y = -0.56 relative to hip pivot; positive return means foot lifted up.
    return Math.max(0, y1 + y2 + 0.56);
  };

  const makeLeg = (s: number): LegRig => {
    const leg = new THREE.Group();
    leg.position.set(s * 0.25, 0.56, 0);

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
    kneePivot.position.set(s * 0.02, hipToKneeY, hipToKneeZ);
    leg.add(kneePivot);

    // Reverse-joint knee drum
    const knee = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.135, 12), jointMat);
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

    // Articulated ankle pivot (resting at s*0.02, -0.46, -0.02 in leg space)
    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.23, -0.11);
    kneePivot.add(anklePivot);

    // Ankle cuff
    const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), jointMat);
    anklePivot.add(ankle);

    // Wide magnetic floor boot (flat bottom resting cleanly at y = -0.56 -> world y = 0.0!)
    const bootGroup = new THREE.Group();
    bootGroup.position.set(0, -0.10, 0.06);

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
    return { hip: leg, knee: kneePivot, ankle: anklePivot, pistonGroup, pistonRod, updatePiston };
  };

  // Facing +Z, character's anatomical left is +X and right is -X
  const leftLegRig = makeLeg(1);
  const rightLegRig = makeLeg(-1);
  const leftLeg = leftLegRig.hip;
  const rightLeg = rightLegRig.hip;
  body.add(leftLeg, rightLeg);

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
  // Expose left plume as canonical thrusterFlame property (both toggle together in updateAnim)
  const thrusterFlame = thrusterFlameL;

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

  const raMount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.30), ceramicMat);
  raMount.position.set(-0.02, -0.04, 0.14);
  raMount.castShadow = true;
  rightArm.add(raMount);

  const raCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.08, 12), hazardMat);
  raCollar.rotation.x = Math.PI / 2;
  raCollar.position.set(-0.02, -0.04, 0.27);
  rightArm.add(raCollar);

  const weapons = {} as Record<WeaponId, WeaponEntry>;
  (['pistol', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity'] as WeaponId[]).forEach((id) => {
    const w = buildWeaponMesh(id, yellowMat, ceramicMat);
    w.group.position.set(-0.02, -0.06, 0.26);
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
  for (const id of Object.keys(weapons) as WeaponId[]) {
    const wg = weapons[id].group;
    if (id === 'singularity') {
      const novaOrb = wg.getObjectByName('novaOrb');
      const novaHalo = wg.getObjectByName('novaHalo');
      const ex: THREE.Object3D[] = [];
      if (novaOrb) ex.push(novaOrb);
      if (novaHalo) ex.push(novaHalo);
      batchStaticMeshes(wg, { exclude: ex });
    } else {
      batchStaticMeshes(wg);
    }
  }
  for (const legRig of [leftLegRig, rightLegRig]) {
    batchStaticMeshes(legRig.hip, { exclude: [legRig.knee, legRig.pistonGroup] });
    batchStaticMeshes(legRig.knee, { exclude: [legRig.ankle] });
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
  const localWeaponPlug = new THREE.Vector3(0.04, 0.0, 0.22);

  const muzzleLight = new THREE.PointLight(0x4effc6, 0, 7.5, 2.0);
  muzzleLight.position.set(-0.45, 0.92, 1.35);
  body.add(muzzleLight);

  // =========================================================================
  // RIG STATE & CONTROLS
  // =========================================================================
  let currentWeapon: WeaponId = 'pistol';
  let recoil = 0;
  let baseMood: PatchMood = 'idle';
  let activeVisorMood: PatchMood = 'idle';
  let happyTimer = 0;
  let happyBounceVel = 0;
  let happyBounceY = 0;
  let buildHoloScale = 0;

  // Jump, stride & landing animation state
  let wasGrounded = true;
  let prevVelY = 0;
  let stridePhase = 0;
  let airMoveBlend = 0;
  let jumpLeadSign = 1; // +1 = right leg leads forward, -1 = left leg leads forward
  let jumpLaunchTimer = 0;
  let landTimer = 0;
  let landStrength = 0;
  let landMoveBlend = 0;
  let bootFlash = 0;
  let doubleJumpBurstTimer = 0;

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
  addGooCap(leftLegRig.hip, 0.02, -0.44, -0.02, 1.3, 0.45, 1.45, 0, 0, 0.02);
  addGooCap(rightLegRig.hip, -0.02, -0.44, -0.02, 1.3, 0.45, 1.45, 0, 0, 0.02);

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
    const strideFreq = 12.2;

    // Detect jump takeoff & touchdown transitions
    if (wasGrounded && !grounded && velY > 0.5) {
      // Capture stride phase at takeoff so running jumps launch seamlessly from the active leg
      airMoveBlend = moveClamped;
      const curStrideSin = Math.sin(stridePhase);
      if (moveClamped > 0.05) {
        jumpLeadSign = curStrideSin >= 0 ? 1 : -1;
      } else {
        jumpLeadSign = Math.sin(t * 0.7) >= 0 ? 1 : -1;
      }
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
        // Advance stride phase slightly so running landings flow into the opposite step
        if (moveClamped > 0.05) {
          stridePhase = jumpLeadSign > 0 ? Math.PI * 1.15 : Math.PI * 0.15;
        }
      }
      jumpLaunchTimer = 0;
    }
    wasGrounded = grounded;
    prevVelY = velY;

    if (jumpLaunchTimer > 0) jumpLaunchTimer = Math.max(0, jumpLaunchTimer - safeDt);
    if (doubleJumpBurstTimer > 0) doubleJumpBurstTimer = Math.max(0, doubleJumpBurstTimer - safeDt);
    if (landTimer > 0) landTimer = Math.max(0, landTimer - safeDt);
    if (bootFlash > 0) bootFlash = Math.max(0, bootFlash - safeDt * 4.5);

    // Subtle magnetic boot glow pulse on touchdown
    if (bootFlash > 0.01) {
      bootGlowMat.emissiveIntensity = 1.4 + bootFlash * 2.2;
    } else {
      bootGlowMat.emissiveIntensity = 1.4;
    }

    // Smoothly track airborne movement intent (preserves standing vs running feel on tap/release)
    if (!grounded) {
      airMoveBlend += (moveClamped - airMoveBlend) * Math.min(1, safeDt * 4.5);
    } else {
      airMoveBlend += (moveClamped - airMoveBlend) * Math.min(1, safeDt * 12);
    }

    // Advance walk stride cycle while grounded & moving
    if (grounded && moveClamped > 0.05) {
      stridePhase += safeDt * strideFreq * (0.65 + moveClamped * 0.35);
    }
    const strideSin = Math.sin(stridePhase);
    const strideCos = Math.cos(stridePhase);
    const walkStride = moveClamped > 0.05 ? strideSin * 0.62 * moveClamped : 0;

    // Smooth landing impact envelope (quick punch down peaking at ~1.0 -> springy recovery)
    let landEnv = 0;
    if (landTimer > 0) {
      const p = 1 - landTimer / 0.28; // 0 at touchdown -> 1 recovered
      landEnv = Math.sin(Math.min(1, p * 4.2) * Math.PI * 0.5) * Math.pow(1 - p, 1.55) * 1.48 * landStrength;
    }

    // Target pose variables for legs, body, head & left arm
    let targetLeftHip = walkStride;
    let targetRightHip = -walkStride;
    let targetLeftKnee = 0;
    let targetRightKnee = 0;
    let targetLeftAnkle = 0;
    let targetRightAnkle = 0;
    let targetLeftSplay = 0;
    let targetRightSplay = 0;

    let targetLean = moveClamped * 0.14 - recoil * 0.06;
    let targetRoll = moveClamped > 0.05 ? strideSin * 0.068 * moveClamped : Math.sin(t * 1.4) * 0.012;
    let targetBodyY = moveClamped > 0.05 ? Math.abs(strideCos) * 0.075 * moveClamped : Math.sin(t * 2.4) * 0.016;
    let targetSx = 1;
    let targetSy = 1;
    let targetSz = 1;
    let targetLeftArmX = -walkStride * 0.48 + Math.sin(t * 2.1) * 0.04;
    let targetLeftArmZ = 0.04;
    let legLerpSpeed = 16;
    let bodyPosLerp = 22;

    if (dashing) {
      targetLean = 0.28 + (grounded ? 0 : 0.04);
      targetRoll *= 0.25;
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
      } else {
        targetLeftKnee = 0.16;
        targetRightKnee = 0.16;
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
      targetBodyY = 0; // Root position handles true jump arc; keep local chassis centered
      targetLeftArmX = stArmX * standW + rnArmX * runW;
      targetLeftArmZ = stArmZ * standW + rnArmZ * runW;
      targetSy = stSy * standW + rnSy * runW;
      const radialComp = 1 / Math.sqrt(Math.max(0.75, targetSy));
      targetSx = radialComp;
      targetSz = radialComp;
      legLerpSpeed = 14;
      bodyPosLerp = 14;
    } else {
      // Grounded walk/idle with gentle natural knee lift on swinging leg + landing crouch
      if (moveClamped > 0.05) {
        const leftSwingLift = Math.max(0, -strideSin) * 0.20 * moveClamped;
        const rightSwingLift = Math.max(0, strideSin) * 0.20 * moveClamped;
        targetLeftKnee = leftSwingLift;
        targetRightKnee = rightSwingLift;
        targetLeftAnkle = -leftSwingLift * 0.45;
        targetRightAnkle = -rightSwingLift * 0.45;
      }

      if (landEnv > 0.004) {
        const runLandScale = THREE.MathUtils.lerp(1.0, 0.72, landMoveBlend);
        const crouch = landEnv * runLandScale;
        const cHip = -0.44 * crouch;
        const cKnee = 0.86 * crouch;
        targetLeftHip += cHip;
        targetRightHip += cHip;
        targetLeftKnee += cKnee;
        targetRightKnee += cKnee;
        // Counter-rotate ankles so flat magnetic boots stay planted on the floor
        targetLeftAnkle = -(targetLeftHip + targetLeftKnee) * Math.min(1, crouch * 1.4);
        targetRightAnkle = -(targetRightHip + targetRightKnee) * Math.min(1, crouch * 1.4);
        targetLeftSplay = 0.08 * crouch;
        targetRightSplay = 0.08 * crouch;

        targetLean += (0.16 + landMoveBlend * 0.06) * crouch;
        targetLeftArmX += 0.14 * crouch;
        targetLeftArmZ += 0.14 * crouch;

        // Impact squash-and-stretch
        targetSy = 1 - 0.15 * crouch;
        const widen = 1 + 0.08 * crouch;
        targetSx = widen;
        targetSz = widen;
        legLerpSpeed = 24;
        bodyPosLerp = 28;
      }
    }

    // Celebrate bounce squash-and-stretch (only when not mid-dash or airborne jump)
    if (!dashing && grounded && landEnv < 0.05 && (Math.abs(happyBounceVel) > 0.15 || happyBounceY > 0.02)) {
      const stretch = THREE.MathUtils.clamp(happyBounceVel * 0.032, -0.1, 0.14);
      targetSy = 1 + stretch;
      targetSx = 1 - stretch * 0.5;
      targetSz = 1 - stretch * 0.5;
    }

    // Apply smooth articulated leg poses
    const legAlpha = Math.min(1, safeDt * legLerpSpeed);
    leftLegRig.hip.rotation.x += (targetLeftHip - leftLegRig.hip.rotation.x) * legAlpha;
    rightLegRig.hip.rotation.x += (targetRightHip - rightLegRig.hip.rotation.x) * legAlpha;
    leftLegRig.hip.rotation.z += (targetLeftSplay - leftLegRig.hip.rotation.z) * legAlpha;
    rightLegRig.hip.rotation.z += (-targetRightSplay - rightLegRig.hip.rotation.z) * legAlpha;

    leftLegRig.knee.rotation.x += (targetLeftKnee - leftLegRig.knee.rotation.x) * legAlpha;
    rightLegRig.knee.rotation.x += (targetRightKnee - rightLegRig.knee.rotation.x) * legAlpha;

    leftLegRig.ankle.rotation.x += (targetLeftAnkle - leftLegRig.ankle.rotation.x) * legAlpha;
    rightLegRig.ankle.rotation.x += (targetRightAnkle - rightLegRig.ankle.rotation.x) * legAlpha;

    // Keep rear hydraulic pistons cleanly anchored between upper thighs & shins
    leftLegRig.updatePiston(leftLegRig.knee.rotation.x);
    rightLegRig.updatePiston(rightLegRig.knee.rotation.x);

    // Lower body on grounded landing crouch by exact knee geometry drop so boots stay flush on floor
    let landingHipDrop = 0;
    if (grounded && landEnv > 0.004) {
      const dropL = computeLegSoleDrop(leftLegRig.hip.rotation.x, leftLegRig.knee.rotation.x);
      const dropR = computeLegSoleDrop(rightLegRig.hip.rotation.x, rightLegRig.knee.rotation.x);
      landingHipDrop = Math.min(dropL, dropR) * Math.min(1, landEnv * 2.2);
    }

    // Adorable chunky body lean, waddle roll, and vertical hop / landing compression
    body.rotation.x += (targetLean - body.rotation.x) * Math.min(1, safeDt * 12);
    body.rotation.z += (targetRoll - body.rotation.z) * Math.min(1, safeDt * 10);

    const finalBodyY = targetBodyY + bounceLift - landingHipDrop;
    body.position.y += (finalBodyY - body.position.y) * Math.min(1, safeDt * bodyPosLerp);

    body.scale.x += (targetSx - body.scale.x) * Math.min(1, safeDt * 16);
    body.scale.y += (targetSy - body.scale.y) * Math.min(1, safeDt * 16);
    body.scale.z += (targetSz - body.scale.z) * Math.min(1, safeDt * 16);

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
    rightArm.rotation.x = aimPitch - recoil * 0.16;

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
      (dashing ? -0.58 : -moveClamped * 0.28) + airAntPitch + landEnv * 0.28 + Math.sin(t * 2.5) * 0.04;
    const targetAntRoll = targetRoll * 2.4 + Math.cos(t * 1.9) * 0.04;
    antPitchVel += ((targetAntPitch - antPitch) * 62 - antPitchVel * 7.2) * safeDt;
    antRollVel += ((targetAntRoll - antRoll) * 58 - antRollVel * 6.8) * safeDt;
    antPitch = THREE.MathUtils.clamp(antPitch + antPitchVel * safeDt, -0.85, 0.75);
    antRoll = THREE.MathUtils.clamp(antRoll + antRollVel * safeDt, -0.65, 0.65);
    antennaPivot.rotation.x = antPitch;
    antennaPivot.rotation.z = antRoll;

    // Singularity Nova Launcher pulsing orb & rotating gyro halo
    if (currentWeapon === 'singularity') {
      const nova = weapons.singularity.group.getObjectByName('novaOrb');
      const halo = weapons.singularity.group.getObjectByName('novaHalo');
      if (nova) nova.scale.setScalar(0.92 + Math.sin(t * 8) * 0.14);
      if (halo) {
        halo.rotation.z = t * 3.2;
        halo.rotation.x = Math.sin(t * 2.4) * 0.55;
      }
    }
  };

  return {
    root,
    body,
    rightArm,
    leftArm,
    leftLeg,
    rightLeg,
    thrusterFlame,
    muzzleWorldPos,
    muzzleLight,
    setWeapon,
    triggerRecoil,
    updateAnim,
    setMood,
    triggerHappyBounce,
    triggerDoubleJump,
    setGooState,
  };
}
