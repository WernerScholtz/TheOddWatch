import * as THREE from 'three';
import type { TowerType } from '../types';
import type { TextureLibrary } from '../graphics/textures';
import { TILE_SIZE } from '../game/data';

export interface TowerVisualRig {
  root: THREE.Group;
  head: THREE.Object3D;
  barrelGroup?: THREE.Object3D;
  muzzlePoint: THREE.Object3D;
  spikeBed?: THREE.Object3D;
  accentMat: THREE.MeshStandardMaterial;
  haloRings: THREE.Object3D[];
  recoil: number;
  spinSpeed: number;
}

export function createTowerRig(type: TowerType, tier: 1 | 2 | 3, tex: TextureLibrary): TowerVisualRig {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const muzzlePoint = new THREE.Object3D();
  const haloRings: THREE.Object3D[] = [];

  const steelMat = new THREE.MeshStandardMaterial({
    map: tex.gratedSteel.map,
    normalMap: tex.gratedSteel.normalMap,
    roughnessMap: tex.gratedSteel.roughnessMap,
    roughness: 0.38,
    metalness: 0.82,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0x262938 : 0x1c222d,
    roughness: 0.32,
    metalness: 0.88,
  });

  const accentHex =
    type === 'barricade'
      ? tier === 3
        ? 0x4ae8ff
        : tier === 2
        ? 0x3ec8ff
        : 0xf5a623
      : type === 'sentry'
      ? tier === 3
        ? 0x4effc6
        : 0xffb74d
      : type === 'arc'
      ? tier === 3
        ? 0x8ef2ff
        : 0x38bfff
      : type === 'cryo'
      ? 0x72f6ff
      : type === 'rail'
      ? tier === 3
        ? 0xd66bff
        : 0xff4c78
      : tier === 3
      ? 0xa4ff36
      : 0xd8dde8;

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.9 + (tier - 1) * 0.18,
    roughness: 0.22,
    metalness: 0.3,
  });

  let barrelGroup: THREE.Object3D | undefined;
  let spikeBed: THREE.Object3D | undefined;

  if (type === 'barricade') {
    const armorMat = new THREE.MeshStandardMaterial({
      map: tex.barricadeArmor.map,
      normalMap: tex.barricadeArmor.normalMap,
      roughnessMap: tex.barricadeArmor.roughnessMap,
      roughness: 0.46,
      metalness: 0.62,
    });
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE * 0.92, 1.55 + tier * 0.2, TILE_SIZE * 0.92),
      armorMat
    );
    wall.position.y = (1.55 + tier * 0.2) * 0.5;
    wall.castShadow = true;
    wall.receiveShadow = true;
    root.add(wall);

    // Beveled armored shoulder pylons
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.0 + tier * 0.28, 0.45), darkMetal);
        cap.position.set(sx * 1.16, (2.0 + tier * 0.28) * 0.5, sz * 1.16);
        cap.castShadow = true;
        root.add(cap);
      }
    }

    // Armored steel blast cap + sleek thin glowing LED edge strip (never a blown-out slab!)
    const capPlate = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.16, TILE_SIZE * 0.94),
      darkMetal
    );
    capPlate.position.y = 1.62 + tier * 0.2;
    capPlate.castShadow = true;
    root.add(capPlate);

    for (const s of [-1, 1]) {
      const stripZ = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_SIZE * 0.86, 0.08, 0.08),
        accentMat
      );
      stripZ.position.set(0, 1.56 + tier * 0.2, s * (TILE_SIZE * 0.46));
      root.add(stripZ);

      const stripX = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, TILE_SIZE * 0.86),
        accentMat
      );
      stripX.position.set(s * (TILE_SIZE * 0.46), 1.56 + tier * 0.2, 0);
      root.add(stripX);
    }

    if (tier >= 2) {
      // Glowing Tesla rails / energy barrier fence
      for (let i = 0; i < (tier === 3 ? 2 : 1); i++) {
        const shield = new THREE.Mesh(
          new THREE.BoxGeometry(TILE_SIZE * 0.82, 0.65, 0.14),
          new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.42,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        shield.position.set(0, 2.18 + tier * 0.15, i === 0 ? 0.9 : -0.9);
        root.add(shield);
      }
    }
    muzzlePoint.position.set(0, 2.0, 0);
    root.add(muzzlePoint);
  } else if (type === 'sentry') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.32, 0.72, 8), steelMat);
    base.position.y = 0.36;
    base.castShadow = true;
    base.receiveShadow = true;
    root.add(base);

    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.68, 1.1, 8), darkMetal);
    riser.position.y = 1.15;
    riser.castShadow = true;
    root.add(riser);

    head.position.set(0, 1.88, 0);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.68, 1.28), darkMetal);
    housing.castShadow = true;
    head.add(housing);

    const eyeStripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.14), accentMat);
    eyeStripe.position.set(0, 0.24, 0.62);
    head.add(eyeStripe);

    barrelGroup = new THREE.Group();
    barrelGroup.position.set(0, 0, 0.65);
    const bCount = tier === 1 ? 2 : tier === 2 ? 4 : 6;
    for (let i = 0; i < bCount; i++) {
      const a = (i / bCount) * Math.PI * 2;
      const rad = bCount === 2 ? 0.22 : 0.26;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.55 + tier * 0.18, 7), steelMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0.65);
      b.castShadow = true;
      barrelGroup.add(b);
    }
    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 12), accentMat);
    muzzleRing.position.z = 1.3;
    barrelGroup.add(muzzleRing);

    head.add(barrelGroup);
    muzzlePoint.position.set(0, 0, 2.05);
    head.add(muzzlePoint);
    root.add(head);

    if (tier === 3) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 20), accentMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.85;
      root.add(halo);
      haloRings.push(halo);
    }
  } else if (type === 'arc') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.65, 6), steelMat);
    base.position.y = 0.325;
    base.castShadow = true;
    root.add(base);

    const spireH = 2.6 + tier * 0.45;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, spireH, 8), darkMetal);
    pole.position.y = 0.65 + spireH * 0.5;
    pole.castShadow = true;
    root.add(pole);

    // Stacked Tesla insulator coil rings
    const ringCount = 2 + tier;
    for (let i = 0; i < ringCount; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.68 - i * 0.07, 0.09, 8, 18),
        i % 2 === 0 ? accentMat : darkMetal
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.35 + i * 0.52;
      root.add(ring);
      if (i % 2 === 0) haloRings.push(ring);
    }

    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.36 + tier * 0.06, 1),
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.95,
        roughness: 0.18,
      })
    );
    orb.position.y = 0.9 + spireH;
    head.add(orb);
    haloRings.push(orb);

    muzzlePoint.position.set(0, 0.9 + spireH, 0);
    root.add(head);
    root.add(muzzlePoint);
  } else if (type === 'cryo') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.34, 0.58, 8), steelMat);
    base.position.y = 0.29;
    base.castShadow = true;
    root.add(base);

    // Liquid nitrogen canisters
    const tankCount = 2 + tier;
    for (let i = 0; i < tankCount; i++) {
      const a = (i / tankCount) * Math.PI * 2;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.45, 10), accentMat);
      tank.position.set(Math.cos(a) * 0.68, 1.15, Math.sin(a) * 0.68);
      root.add(tank);
    }

    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 1.65 + tier * 0.25, 6), darkMetal);
    core.position.y = 1.2;
    core.castShadow = true;
    root.add(core);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.52 + tier * 0.1, 0),
      new THREE.MeshPhysicalMaterial({
        map: tex.frostCrystal.map,
        normalMap: tex.frostCrystal.normalMap,
        emissive: 0x2fd8ff,
        emissiveIntensity: 0.95,
        roughness: 0.1,
        clearcoat: 1.0,
      })
    );
    crystal.scale.set(0.85, 1.5, 0.85);
    crystal.position.y = 2.65 + tier * 0.25;
    root.add(crystal);
    haloRings.push(crystal);

    muzzlePoint.position.set(0, 1.8, 0);
    root.add(muzzlePoint);
  } else if (type === 'rail') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 2.35), steelMat);
    base.position.y = 0.36;
    base.castShadow = true;
    base.receiveShadow = true;
    root.add(base);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.88, 1.45, 6), darkMetal);
    neck.position.y = 1.4;
    neck.castShadow = true;
    root.add(neck);

    head.position.set(0, 2.42, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.85, 1.85), darkMetal);
    body.castShadow = true;
    head.add(body);

    // Dual parallel electromagnetic railgun arms flanking glowing core channel
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 3.1 + tier * 0.45), steelMat);
      rail.position.set(s * 0.42, 0.04, 1.45);
      rail.castShadow = true;
      head.add(rail);
    }
    const coreStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 2.95 + tier * 0.4), accentMat);
    coreStrip.position.set(0, 0.04, 1.42);
    head.add(coreStrip);

    if (tier >= 2) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.075, 7, 16), accentMat);
      coil.position.set(0, 0.04, 2.05);
      head.add(coil);
      haloRings.push(coil);
    }
    if (tier === 3) {
      const coil2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 7, 16), accentMat);
      coil2.position.set(0, 0.04, 3.0);
      head.add(coil2);
      haloRings.push(coil2);
    }

    muzzlePoint.position.set(0, 0.04, 3.15 + tier * 0.35);
    head.add(muzzlePoint);
    root.add(head);
  } else if (type === 'spikes') {
    // Classic Orcs-Must-Die recessed steel spike grate floor trap!
    const frame = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.94, 0.1, TILE_SIZE * 0.94), steelMat);
    frame.position.y = 0.05;
    frame.receiveShadow = true;
    root.add(frame);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.96, 0.06, TILE_SIZE * 0.96), accentMat);
    trim.position.y = 0.03;
    root.add(trim);

    spikeBed = new THREE.Group();
    const spikeMat = new THREE.MeshStandardMaterial({
      color: tier === 3 ? 0x9bff45 : 0xdce4ee,
      emissive: tier === 3 ? 0x52ff24 : 0x000000,
      emissiveIntensity: tier === 3 ? 0.55 : 0,
      roughness: 0.18,
      metalness: 0.92,
    });
    const gridN = tier === 1 ? 3 : 4;
    for (let gx = 0; gx < gridN; gx++) {
      for (let gz = 0; gz < gridN; gz++) {
        const u = (gx / (gridN - 1) - 0.5) * 2.1;
        const v = (gz / (gridN - 1) - 0.5) * 2.1;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.4 + tier * 0.25, 6), spikeMat);
        sp.position.set(u, 0.65, v);
        sp.castShadow = true;
        spikeBed.add(sp);
      }
    }
    spikeBed.position.y = -1.35; // recessed beneath floor until triggered
    root.add(spikeBed);
    muzzlePoint.position.set(0, 0.5, 0);
    root.add(muzzlePoint);
  }

  return {
    root,
    head,
    barrelGroup,
    muzzlePoint,
    spikeBed,
    accentMat,
    haloRings,
    recoil: 0,
    spinSpeed: 0,
  };
}
