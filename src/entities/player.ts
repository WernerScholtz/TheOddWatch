import * as THREE from 'three';
import type { WeaponId } from '../types';
import { WEAPON_MAP } from '../game/data';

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
  updateAnim: (t: number, dt: number, moving: number, dashing: boolean, aimPitch?: number) => void;
}

function buildWeaponMesh(id: WeaponId): { group: THREE.Group; muzzle: THREE.Object3D; glowMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const spec = WEAPON_MAP[id];
  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x202732,
    roughness: 0.34,
    metalness: 0.85,
  });
  const trimMetal = new THREE.MeshStandardMaterial({
    color: 0x455061,
    roughness: 0.4,
    metalness: 0.72,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    emissive: spec.emissive,
    emissiveIntensity: 1.9,
    roughness: 0.12,
  });
  const muzzle = new THREE.Object3D();

  if (id === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.56), gunMetal);
    slide.position.set(0, 0.04, 0.24);
    group.add(slide);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.4), glowMat);
    strip.position.set(0, 0.06, 0.26);
    group.add(strip);
    muzzle.position.set(0, 0.04, 0.56);
  } else if (id === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.96), gunMetal);
    body.position.set(0, 0.04, 0.36);
    group.add(body);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.62), trimMetal);
    barrel.position.set(0, 0.08, 0.68);
    group.add(barrel);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.3), glowMat);
    core.position.set(0, 0.02, 0.36);
    group.add(core);
    muzzle.position.set(0, 0.06, 1.06);
  } else if (id === 'plasma') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.05), gunMetal);
    body.position.set(0, 0.04, 0.42);
    group.add(body);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.85), glowMat);
      rail.position.set(s * 0.11, 0.06, 0.65);
      group.add(rail);
    }
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.34, 8), trimMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.19, 0.32);
    group.add(scope);
    muzzle.position.set(0, 0.05, 1.15);
  } else if (id === 'laser') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.12), gunMetal);
    body.position.set(0, 0.04, 0.48);
    group.add(body);
    // Triple coherent emitter barrels
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.9, 8), trimMetal);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.09, 0.05 + Math.sin(a) * 0.09, 0.92);
      group.add(b);
    }
    const emitter = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 12), glowMat);
    emitter.position.set(0, 0.05, 1.25);
    group.add(emitter);
    muzzle.position.set(0, 0.05, 1.38);
  } else if (id === 'cryo') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 1.0), gunMetal);
    body.position.set(0, 0.04, 0.44);
    group.add(body);
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), glowMat);
    tank.position.set(0, 0.22, 0.38);
    group.add(tank);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.42, 8), trimMetal);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.04, 1.08);
    group.add(nozzle);
    muzzle.position.set(0, 0.04, 1.32);
  } else {
    // Singularity Nova Launcher
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 1.02), gunMetal);
    body.position.set(0, 0.05, 0.42);
    group.add(body);
    for (const s of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.72), trimMetal);
      prong.position.set(s * 0.2, 0.06, 1.02);
      group.add(prong);
    }
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), glowMat);
    orb.position.set(0, 0.06, 1.12);
    orb.name = 'novaOrb';
    group.add(orb);
    muzzle.position.set(0, 0.06, 1.38);
  }

  group.add(muzzle);
  return { group, muzzle, glowMat };
}

export function createPlayerRig(): PlayerVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x3b4858,
    roughness: 0.36,
    metalness: 0.72,
  });
  const undersuitMat = new THREE.MeshStandardMaterial({
    color: 0x171b22,
    roughness: 0.65,
    metalness: 0.2,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x7ef2ff,
    emissive: 0x26c8ff,
    emissiveIntensity: 1.85,
    roughness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xffa83b,
    emissive: 0xff7b1c,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });

  // Legs
  const makeLeg = (s: number) => {
    const leg = new THREE.Group();
    leg.position.set(s * 0.22, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.26), armorMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.46, 0.24), armorMat);
    shin.position.set(0, -0.66, -0.02);
    shin.castShadow = true;
    leg.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.14, 0.36), undersuitMat);
    boot.position.set(0, -0.85, 0.07);
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Armored Torso & Shoulder Pauldrons
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.74, 0.42), armorMat);
  torso.position.y = 1.28;
  torso.castShadow = true;
  body.add(torso);

  const chestStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.46), visorMat);
  chestStrip.position.y = 1.38;
  body.add(chestStrip);

  // Backpack Reactor + Dash Thruster
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.26), undersuitMat);
  pack.position.set(0, 1.32, -0.32);
  pack.castShadow = true;
  body.add(pack);
  const packRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 6, 12), visorMat);
  packRing.position.set(0, 1.36, -0.46);
  body.add(packRing);

  const thrusterFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.95, 8),
    new THREE.MeshBasicMaterial({
      color: 0x52ecff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    })
  );
  thrusterFlame.rotation.x = -Math.PI / 2;
  thrusterFlame.position.set(0, 1.15, -0.82);
  thrusterFlame.visible = false;
  body.add(thrusterFlame);

  // Helmet + Glowing Tactical Visor
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), armorMat);
  helmet.scale.set(0.96, 1.04, 1.12);
  helmet.position.set(0, 1.88, 0.02);
  helmet.castShadow = true;
  body.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.18), visorMat);
  visor.position.set(0, 1.89, 0.22);
  body.add(visor);

  for (const s of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), armorMat);
    pauldron.scale.set(1.15, 0.82, 1.1);
    pauldron.position.set(s * 0.44, 1.56, 0);
    pauldron.castShadow = true;
    body.add(pauldron);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.34), accentMat);
    stripe.position.set(s * 0.44, 1.72, 0);
    body.add(stripe);
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.46, 1.48, 0);
  const laMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.2), undersuitMat);
  laMesh.position.set(0, -0.2, 0.14);
  laMesh.rotation.x = 0.72;
  leftArm.add(laMesh);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 1.46, 0.06);
  const raMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.2), armorMat);
  raMesh.position.set(0, -0.1, 0.24);
  raMesh.rotation.x = Math.PI * 0.48;
  rightArm.add(raMesh);
  body.add(rightArm);

  // Build & attach all 6 weapons (toggle visibility on switch)
  const weapons = {} as Record<WeaponId, { group: THREE.Group; muzzle: THREE.Object3D; glowMat: THREE.MeshStandardMaterial }>;
  (['pistol', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity'] as WeaponId[]).forEach((id) => {
    const w = buildWeaponMesh(id);
    w.group.position.set(0.02, -0.06, 0.22);
    w.group.visible = id === 'plasma';
    rightArm.add(w.group);
    weapons[id] = w;
  });

  const muzzleLight = new THREE.PointLight(0x4effc6, 0, 12, 1.6);
  muzzleLight.position.set(0.45, 1.45, 1.45);
  body.add(muzzleLight);

  let currentWeapon: WeaponId = 'plasma';
  let recoil = 0;

  const setWeapon = (id: WeaponId) => {
    currentWeapon = id;
    (Object.keys(weapons) as WeaponId[]).forEach((k) => {
      weapons[k].group.visible = k === id;
    });
    muzzleLight.color.set(WEAPON_MAP[id].color);
  };

  const muzzleWorldPos = () => {
    const out = new THREE.Vector3();
    weapons[currentWeapon].muzzle.getWorldPosition(out);
    return out;
  };

  const triggerRecoil = () => {
    recoil = 1;
    muzzleLight.intensity = 16;
  };

  const updateAnim = (t: number, dt: number, moving: number, dashing: boolean, aimPitch = 0) => {
    recoil = Math.max(0, recoil - dt * 11);
    muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 95);

    const stride = moving > 0.05 ? Math.sin(t * 11.5) * 0.58 * Math.min(1, moving) : 0;
    leftLeg.rotation.x = stride;
    rightLeg.rotation.x = -stride;
    leftArm.rotation.x = -stride * 0.4;
    rightArm.position.z = 0.06 - recoil * 0.16;
    rightArm.rotation.x = aimPitch - recoil * 0.18;

    body.position.y = moving > 0.05 ? Math.abs(Math.cos(t * 11.5)) * 0.09 : Math.sin(t * 2.5) * 0.025;
    thrusterFlame.visible = dashing;
    if (dashing) {
      thrusterFlame.scale.set(1, 0.9 + Math.random() * 0.4, 1);
    }

    const nova = weapons.singularity.group.getObjectByName('novaOrb');
    if (nova && currentWeapon === 'singularity') {
      const s = 0.9 + Math.sin(t * 8) * 0.16;
      nova.scale.setScalar(s);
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
  };
}
