import * as THREE from 'three';
import type { TowerType } from '../types';
import type { TextureLibrary } from '../graphics/textures';
import { batchStaticMeshes } from '../graphics/staticBatcher';
import { TILE_SIZE } from '../game/data';

export interface TowerVisualRig {
  root: THREE.Group;
  head: THREE.Object3D;
  barrelGroup?: THREE.Object3D;
  muzzlePoint: THREE.Object3D;
  spikeBed?: THREE.Object3D;
  crusherSlab?: THREE.Object3D;
  crusherPistons?: THREE.Object3D;
  sawBlade?: THREE.Object3D;
  accentMat: THREE.MeshStandardMaterial;
  haloRings: THREE.Object3D[];
  recoil: number;
  spinSpeed: number;
}

const towerPrototypeCache = new WeakMap<TextureLibrary, Map<string, TowerVisualRig>>();

function buildRawTowerRig(type: TowerType, tier: 1 | 2 | 3, tex: TextureLibrary): TowerVisualRig {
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
      : type === 'wall_blades'
      ? tier === 3
        ? 0x80f2ff
        : 0xc2d8ee
      : type === 'wall_flame'
      ? 0xff7824
      : type === 'ceil_laser'
      ? tier === 3
        ? 0xd462ff
        : 0xff3674
      : type === 'ceil_crusher'
      ? 0xffcf54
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
  let crusherSlab: THREE.Object3D | undefined;
  let crusherPistons: THREE.Object3D | undefined;
  let sawBlade: THREE.Object3D | undefined;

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
  } else if (type === 'wall_blades') {
    // Wall-mounted spinning sawblade / tungsten ripper launcher (faces +Z local normal!)
    const backing = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.55, 0.42), steelMat);
    backing.position.set(0, 0, 0.12);
    backing.castShadow = true;
    root.add(backing);

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 0.65), darkMetal);
    frameTop.position.set(0, 0.62, 0.28);
    root.add(frameTop);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 0.65), darkMetal);
    frameBot.position.set(0, -0.62, 0.28);
    root.add(frameBot);

    const slotGlow = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.12), accentMat);
    slotGlow.position.set(0, 0, 0.45);
    root.add(slotGlow);

    sawBlade = new THREE.Group();
    sawBlade.position.set(0, 0, 0.52);
    const discCount = tier === 1 ? 1 : tier === 2 ? 2 : 3;
    for (let i = 0; i < discCount; i++) {
      const offX = (i - (discCount - 1) / 2) * 0.65;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 12), accentMat);
      disc.position.set(offX, 0, 0);
      sawBlade.add(disc);
    }
    root.add(sawBlade);
    muzzlePoint.position.set(0, 0, 0.65);
    root.add(muzzlePoint);
  } else if (type === 'wall_flame') {
    // Wall-mounted roaring plasma incinerator bank (faces +Z local normal!)
    const backing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.65, 0.48), steelMat);
    backing.position.set(0, 0, 0.16);
    backing.castShadow = true;
    root.add(backing);

    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.4, 10), accentMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(0, 0.65, 0.38);
    root.add(tank);

    const nozzleCount = 1 + tier;
    for (let i = 0; i < nozzleCount; i++) {
      const ox = (i - (nozzleCount - 1) / 2) * (1.6 / Math.max(1, nozzleCount - 1));
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.52, 8), darkMetal);
      noz.rotation.x = Math.PI / 2;
      noz.position.set(nozzleCount === 1 ? 0 : ox, -0.1, 0.52);
      root.add(noz);
      const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), accentMat);
      pilot.position.set(nozzleCount === 1 ? 0 : ox, -0.1, 0.78);
      root.add(pilot);
    }
    muzzlePoint.position.set(0, -0.1, 0.85);
    root.add(muzzlePoint);
  } else if (type === 'ceil_laser') {
    // Ceiling-mounted inverted gimbal thermal lance!
    const anchor = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.92, 0.45, 8), steelMat);
    anchor.position.y = -0.15;
    root.add(anchor);

    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.95, 8), darkMetal);
    drop.position.y = -0.78;
    root.add(drop);

    head.position.set(0, -1.25, 0);
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.56 + tier * 0.08, 12, 10), darkMetal);
    head.add(pod);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.07, 7, 18), accentMat);
    ring.rotation.x = Math.PI / 2;
    head.add(ring);
    haloRings.push(ring);

    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 0.75, 8), accentMat);
    emitter.position.y = -0.45;
    head.add(emitter);

    muzzlePoint.position.set(0, -0.85, 0);
    head.add(muzzlePoint);
    root.add(head);
  } else if (type === 'ceil_crusher') {
    // Suspended hydraulic slam-press bolted to ceiling gantries!
    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.68, 2.65), darkMetal);
    housing.position.y = -0.22;
    root.add(housing);

    crusherPistons = new THREE.Group();
    const pistonGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 8);
    for (const sx of [-0.85, 0.85]) {
      for (const sz of [-0.85, 0.85]) {
        const piston = new THREE.Mesh(pistonGeo, steelMat);
        piston.position.set(sx, -0.5, sz);
        crusherPistons.add(piston);
      }
    }
    crusherPistons.position.y = -0.22;
    crusherPistons.scale.y = 0.88;
    root.add(crusherPistons);

    crusherSlab = new THREE.Group();
    crusherSlab.position.y = -1.1; // retracted up against ceiling until triggered!
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(2.48 + tier * 0.2, 0.62, 2.48 + tier * 0.2),
      steelMat
    );
    slab.castShadow = true;
    crusherSlab.add(slab);
    const hazardBand = new THREE.Mesh(
      new THREE.BoxGeometry(2.54 + tier * 0.2, 0.18, 2.54 + tier * 0.2),
      accentMat
    );
    hazardBand.position.y = -0.18;
    crusherSlab.add(hazardBand);

    for (let sx = -1; sx <= 1; sx += 1) {
      for (let sz = -1; sz <= 1; sz += 1) {
        const stud = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 6), accentMat);
        stud.rotation.x = Math.PI;
        stud.position.set(sx * 0.82, -0.58, sz * 0.82);
        crusherSlab.add(stud);
      }
    }
    root.add(crusherSlab);
    muzzlePoint.position.set(0, -1.5, 0);
    root.add(muzzlePoint);
  }

  return {
    root,
    head,
    barrelGroup,
    muzzlePoint,
    spikeBed,
    crusherSlab,
    crusherPistons,
    sawBlade,
    accentMat,
    haloRings,
    recoil: 0,
    spinSpeed: 0,
  };
}

function optimizeTowerPrototype(rig: TowerVisualRig): void {
  const rootExclude = new Set<THREE.Object3D>([rig.head, rig.muzzlePoint]);
  if (rig.barrelGroup) rootExclude.add(rig.barrelGroup);
  if (rig.spikeBed) rootExclude.add(rig.spikeBed);
  if (rig.crusherSlab) rootExclude.add(rig.crusherSlab);
  if (rig.crusherPistons) rootExclude.add(rig.crusherPistons);
  if (rig.sawBlade) rootExclude.add(rig.sawBlade);
  for (const h of rig.haloRings) rootExclude.add(h);

  batchStaticMeshes(rig.root, { exclude: rootExclude });

  if (rig.head.children.length > 0) {
    const headExclude = new Set<THREE.Object3D>([rig.muzzlePoint]);
    if (rig.barrelGroup) headExclude.add(rig.barrelGroup);
    for (const h of rig.haloRings) {
      if (h !== rig.head) headExclude.add(h);
    }
    batchStaticMeshes(rig.head, { exclude: headExclude });
  }

  if (rig.barrelGroup) batchStaticMeshes(rig.barrelGroup);
  if (rig.spikeBed) batchStaticMeshes(rig.spikeBed);
  if (rig.crusherSlab) batchStaticMeshes(rig.crusherSlab);
  if (rig.crusherPistons) batchStaticMeshes(rig.crusherPistons);
  if (rig.sawBlade) batchStaticMeshes(rig.sawBlade);
}

function cloneTowerRig(proto: TowerVisualRig): TowerVisualRig {
  const nodeMap = new Map<THREE.Object3D, THREE.Object3D>();
  const cloneNode = (src: THREE.Object3D): THREE.Object3D => {
    let dst: THREE.Object3D;
    if ((src as THREE.Mesh).isMesh) {
      const sm = src as THREE.Mesh;
      const dm = new THREE.Mesh(sm.geometry, sm.material);
      dm.castShadow = sm.castShadow;
      dm.receiveShadow = sm.receiveShadow;
      dst = dm;
    } else if (src.type === 'Group') {
      dst = new THREE.Group();
    } else {
      dst = new THREE.Object3D();
    }
    dst.name = src.name;
    dst.position.copy(src.position);
    dst.rotation.copy(src.rotation);
    dst.scale.copy(src.scale);
    dst.visible = src.visible;
    nodeMap.set(src, dst);
    for (let i = 0; i < src.children.length; i++) {
      dst.add(cloneNode(src.children[i]));
    }
    return dst;
  };

  const root = cloneNode(proto.root) as THREE.Group;
  const mapObj = <T extends THREE.Object3D>(o: T): T => (nodeMap.get(o) as T) ?? o;

  return {
    root,
    head: mapObj(proto.head),
    barrelGroup: proto.barrelGroup ? mapObj(proto.barrelGroup) : undefined,
    muzzlePoint: mapObj(proto.muzzlePoint),
    spikeBed: proto.spikeBed ? mapObj(proto.spikeBed) : undefined,
    crusherSlab: proto.crusherSlab ? mapObj(proto.crusherSlab) : undefined,
    crusherPistons: proto.crusherPistons ? mapObj(proto.crusherPistons) : undefined,
    sawBlade: proto.sawBlade ? mapObj(proto.sawBlade) : undefined,
    accentMat: proto.accentMat,
    haloRings: proto.haloRings.map((h) => mapObj(h)),
    recoil: 0,
    spinSpeed: 0,
  };
}

/**
 * Releases any per-instance resources owned by a cloned tower rig.
 * Shared prototype geometries and materials are intentionally preserved in cache.
 */
export function disposeTowerRig(rig: TowerVisualRig): void {
  rig.root.clear();
}

export function createTowerRig(type: TowerType, tier: 1 | 2 | 3, tex: TextureLibrary): TowerVisualRig {
  let cache = towerPrototypeCache.get(tex);
  if (!cache) {
    cache = new Map();
    towerPrototypeCache.set(tex, cache);
  }
  const key = `${type}:${tier}`;
  let proto = cache.get(key);
  if (!proto) {
    proto = buildRawTowerRig(type, tier, tex);
    optimizeTowerPrototype(proto);
    cache.set(key, proto);
  }
  return cloneTowerRig(proto);
}
