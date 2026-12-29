import { buildLaunchTrapRig, isLaunchTrap, TRAP_ACCENT } from './trapRigs';
import * as THREE from 'three';
import type { TowerType } from '../types';
import type { TextureLibrary } from '../graphics/textures';
import { batchStaticMeshes } from '../graphics/staticBatcher';
import {
  buildArcRig,
  buildBarricadeRig,
  buildCryoRig,
  buildRailRig,
  buildSpikesRig,
} from './towerRigsFloor';
import {
  buildCeilCrusherRig,
  buildCeilLaserRig,
  buildWallBladesRig,
  buildWallFlameRig,
} from './towerRigsMounted';

export interface TowerVisualRig {
  root: THREE.Group;
  head: THREE.Object3D;
  pitchPivot?: THREE.Object3D;
  recoilGroup?: THREE.Object3D;
  barrelGroup?: THREE.Object3D;
  muzzlePoint: THREE.Object3D;
  muzzleFlash?: THREE.Object3D;
  spikeBed?: THREE.Object3D;
  crusherSlab?: THREE.Object3D;
  crusherPistons?: THREE.Object3D;
  sawBlade?: THREE.Object3D;
  /** Launch plate, ram head, mine body, or what stands on top of a barricade */
  mover?: THREE.Object3D;
  accentMat: THREE.MeshStandardMaterial;
  haloRings: THREE.Object3D[];
  recoil: number;
  spinSpeed: number;
}

const towerPrototypeCache = new WeakMap<TextureLibrary, Map<string, TowerVisualRig>>();

function buildSentryRig(
  root: THREE.Group,
  head: THREE.Group,
  muzzlePoint: THREE.Object3D,
  _haloRings: THREE.Object3D[],
  tier: 1 | 2 | 3,
  barrelCount: 1 | 3 | 6,
  tex: TextureLibrary,
  steelMat: THREE.MeshStandardMaterial,
  darkMetal: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  accentHex: number
): {
  pitchPivot: THREE.Group;
  recoilGroup: THREE.Group;
  barrelGroup: THREE.Group;
  muzzleFlash: THREE.Group;
} {
  // Multi-tone industrial sci-fi PBR materials for rich surface readability
  const armorMat = new THREE.MeshStandardMaterial({
    map: tex.barricadeArmor.map,
    normalMap: tex.barricadeArmor.normalMap,
    roughnessMap: tex.barricadeArmor.roughnessMap,
    color: tier === 3 ? 0xcad6e6 : tier === 2 ? 0xd2d8de : 0xbec5cc,
    roughness: 0.42,
    metalness: 0.68,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    map: tex.sciFiRibMetal.map,
    normalMap: tex.sciFiRibMetal.normalMap,
    roughnessMap: tex.sciFiRibMetal.roughnessMap,
    color: tier === 3 ? 0x3b4458 : 0x323945,
    roughness: 0.34,
    metalness: 0.86,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd9e3ee,
    roughness: 0.16,
    metalness: 0.96,
  });
  const barrelSteelMat = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0x45536b : 0x2f3742,
    roughness: 0.24,
    metalness: 0.92,
  });
  const boreDarkMat = new THREE.MeshStandardMaterial({
    color: 0x090b0f,
    roughness: 0.9,
    metalness: 0.2,
  });
  const opticGlassMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.55,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.82,
    metalness: 0.15,
  });

  // ── 1. ANCHORED QUAD-OUTRIGGER STABILIZER BASE (static `root`) ─────────────
  const plinthBot = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.98, 0.18, 8), darkMetal);
  plinthBot.position.y = 0.09;
  plinthBot.rotation.y = Math.PI / 8;
  plinthBot.castShadow = true;
  plinthBot.receiveShadow = true;
  root.add(plinthBot);

  const plinthTop = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.78, 0.18, 16), steelMat);
  plinthTop.position.y = 0.26;
  plinthTop.castShadow = true;
  plinthTop.receiveShadow = true;
  root.add(plinthTop);

  // Sculpted extruded outrigger leg side profile (reused for all 4 legs)
  const legShape = new THREE.Shape();
  legShape.moveTo(0.0, 0.0);
  legShape.lineTo(0.64, -0.22);
  legShape.lineTo(0.64, -0.34);
  legShape.lineTo(0.24, -0.24);
  legShape.lineTo(0.0, -0.26);
  legShape.closePath();
  const legGeo = new THREE.ExtrudeGeometry(legShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  legGeo.translate(0, 0, -0.08);

  const footPadGeo = new THREE.CylinderGeometry(0.20, 0.26, 0.09, 10);
  const footRimGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.08, 8);
  const pistonOuterGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.34, 8);
  const pistonRodGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.26, 8);
  const boltGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.06, 6);
  const pipGeo = new THREE.BoxGeometry(0.08, 0.03, 0.05);

  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const legGroup = new THREE.Group();
    legGroup.rotation.y = angle;

    const strut = new THREE.Mesh(legGeo, armorMat);
    strut.position.set(0.46, 0.44, 0);
    strut.castShadow = true;
    strut.receiveShadow = true;
    legGroup.add(strut);

    // Hydraulic brace cylinder on top of each outrigger
    const pistonOuter = new THREE.Mesh(pistonOuterGeo, darkMetal);
    pistonOuter.position.set(0.68, 0.42, 0);
    pistonOuter.rotation.z = 0.88;
    pistonOuter.castShadow = true;
    legGroup.add(pistonOuter);

    const pistonRod = new THREE.Mesh(pistonRodGeo, chromeMat);
    pistonRod.position.set(0.90, 0.25, 0);
    pistonRod.rotation.z = 0.88;
    legGroup.add(pistonRod);

    // Circular bolted footpad flush on the deck (y = 0)
    const pad = new THREE.Mesh(footPadGeo, rubberMat);
    pad.position.set(1.08, 0.045, 0);
    pad.castShadow = true;
    pad.receiveShadow = true;
    legGroup.add(pad);

    const padCap = new THREE.Mesh(footRimGeo, steelMat);
    padCap.position.set(1.08, 0.11, 0);
    padCap.castShadow = true;
    legGroup.add(padCap);

    // Corner anchor bolt + glowing micro status pip
    const bolt = new THREE.Mesh(boltGeo, chromeMat);
    bolt.position.set(1.16, 0.10, 0);
    legGroup.add(bolt);

    const pip = new THREE.Mesh(pipGeo, accentMat);
    pip.position.set(0.86, 0.31, 0);
    pip.rotation.z = -0.34;
    legGroup.add(pip);

    root.add(legGroup);
  }

  // Sculpted waisted pedestal column via LatheGeometry (clean industrial silhouette)
  const pedPts = [
    new THREE.Vector2(0.58, 0.34),
    new THREE.Vector2(0.58, 0.44),
    new THREE.Vector2(0.46, 0.50),
    new THREE.Vector2(0.36, 0.68),
    new THREE.Vector2(0.35, 0.94),
    new THREE.Vector2(0.42, 1.08),
    new THREE.Vector2(0.54, 1.16),
    new THREE.Vector2(0.58, 1.24),
    new THREE.Vector2(0.52, 1.32),
  ];
  const pedestal = new THREE.Mesh(new THREE.LatheGeometry(pedPts, 20), gunmetalMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  root.add(pedestal);

  // Slewing ring raceway gear teeth around upper bearing collar
  const raceRing = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.032, 8, 28), accentMat);
  raceRing.rotation.x = Math.PI / 2;
  raceRing.position.y = 1.21;
  root.add(raceRing);

  const toothGeo = new THREE.BoxGeometry(0.08, 0.07, 0.08);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tooth = new THREE.Mesh(toothGeo, steelMat);
    tooth.position.set(Math.cos(a) * 0.56, 1.13, Math.sin(a) * 0.56);
    tooth.rotation.y = -a;
    root.add(tooth);
  }

  // 4 vertical gusset stiffening ribs on pedestal waist
  const gussetShape = new THREE.Shape();
  gussetShape.moveTo(0, 0);
  gussetShape.lineTo(0.20, 0);
  gussetShape.lineTo(0.09, 0.66);
  gussetShape.lineTo(0, 0.66);
  gussetShape.closePath();
  const gussetGeo = new THREE.ExtrudeGeometry(gussetShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 1,
  });
  gussetGeo.translate(0, 0, -0.03);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const gusset = new THREE.Mesh(gussetGeo, armorMat);
    gusset.position.set(Math.cos(a) * 0.34, 0.44, Math.sin(a) * 0.34);
    gusset.rotation.y = -a;
    gusset.castShadow = true;
    root.add(gusset);
  }

  // Twin curved hydraulic power conduits climbing into the slewing collar
  for (const s of [-1, 1]) {
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.58, 0.34, -0.20),
      new THREE.Vector3(s * 0.68, 0.62, -0.28),
      new THREE.Vector3(s * 0.56, 0.96, -0.18),
      new THREE.Vector3(s * 0.46, 1.18, -0.08),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 14, 0.036, 7, false), rubberMat);
    hose.castShadow = true;
    root.add(hose);
  }

  if (tier === 3) {
    // Kept static (not in haloRings): engine rotates haloRings around Y in XYZ Euler order,
    // which tumbles an x=PI/2 torus vertically through the pedestal and floor.
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.04, 8, 28), accentMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.68;
    root.add(halo);
  }

  // ── 2. SLEEK YAW C-YOKE GIMBAL (`head`, rotates around Y) ─────────────────
  head.position.set(0, 1.32, 0);

  const turretHub = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.64, 0.16, 20), steelMat);
  turretHub.position.y = 0.08;
  turretHub.castShadow = true;
  head.add(turretHub);

  // Swept C-yoke cheek profile in YZ plane (extruded along X)
  const yokeShape = new THREE.Shape();
  yokeShape.moveTo(-0.34, 0.06);
  yokeShape.lineTo(0.30, 0.06);
  yokeShape.lineTo(0.24, 0.24);
  yokeShape.quadraticCurveTo(0.20, 0.56, 0.14, 0.72);
  yokeShape.absarc(0, 0.66, 0.17, 0.28, Math.PI - 0.18, false);
  yokeShape.quadraticCurveTo(-0.22, 0.54, -0.30, 0.28);
  yokeShape.closePath();

  const yokeGeo = new THREE.ExtrudeGeometry(yokeShape, {
    depth: 0.13,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.024,
    bevelSegments: 2,
  });
  yokeGeo.rotateY(-Math.PI / 2); // +shapeX maps to local +Z forward, +depth maps to -X
  yokeGeo.translate(0.065, 0, 0);

  const servoDrumGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.14, 14);
  servoDrumGeo.rotateZ(Math.PI / 2);
  const servoCapGeo = new THREE.CylinderGeometry(0.095, 0.115, 0.07, 10);
  servoCapGeo.rotateZ(Math.PI / 2);

  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(yokeGeo, armorMat);
    cheek.position.x = s * 0.56;
    cheek.castShadow = true;
    cheek.receiveShadow = true;
    head.add(cheek);

    // Trunnion servo motor drum on outside of each yoke arm
    const drum = new THREE.Mesh(servoDrumGeo, gunmetalMat);
    drum.position.set(s * 0.68, 0.66, 0);
    drum.castShadow = true;
    head.add(drum);

    const cap = new THREE.Mesh(servoCapGeo, chromeMat);
    cap.position.set(s * 0.76, 0.66, 0);
    head.add(cap);

    const led = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.014, 6, 16), accentMat);
    led.rotation.y = Math.PI / 2;
    led.position.set(s * 0.755, 0.66, 0);
    head.add(led);

    // Tier 2+ reinforced side shoulder armor plates & capacitor canisters
    if (tier >= 2) {
      const capCan = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.36, 10), tier === 3 ? accentMat : steelMat);
      capCan.position.set(s * 0.68, 0.28, -0.22);
      capCan.rotation.x = 0.22;
      capCan.castShadow = true;
      head.add(capCan);
    }
  }

  // Rear counterweight power-pack pod tucked between yoke base
  const packShape = new THREE.Shape();
  packShape.moveTo(-0.46, 0);
  packShape.lineTo(0.46, 0);
  packShape.lineTo(0.40, 0.34);
  packShape.lineTo(-0.40, 0.34);
  packShape.closePath();
  const packGeo = new THREE.ExtrudeGeometry(packShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  packGeo.translate(0, 0, -0.17);
  const powerPack = new THREE.Mesh(packGeo, gunmetalMat);
  powerPack.position.set(0, 0.14, -0.34);
  powerPack.castShadow = true;
  head.add(powerPack);

  // Rear radiator cooling fins & glowing charge bar
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.08), steelMat);
    fin.position.set(i * 0.11, 0.30, -0.52);
    head.add(fin);
  }
  const chargeBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.04), accentMat);
  chargeBar.position.set(0, 0.42, -0.51);
  head.add(chargeBar);

  if (tier === 3) {
    // Swept dorsal stabilizer finlets on counterweight
    for (const s of [-1, 1]) {
      const finlet = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.34), armorMat);
      finlet.position.set(s * 0.28, 0.56, -0.44);
      finlet.rotation.x = -0.38;
      finlet.rotation.z = s * -0.18;
      finlet.castShadow = true;
      head.add(finlet);
    }
  }

  root.add(head);

  // ── 3. ARTICULATED PITCH CRADLE & RECEIVER (`pitchPivot`, rotates around X) ─
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0.66, 0);
  head.add(pitchPivot);

  // Sleek beveled receiver body profile (YZ plane extruded along X)
  const recShape = new THREE.Shape();
  recShape.moveTo(-0.74, -0.12);
  recShape.lineTo(-0.62, -0.22);
  recShape.lineTo(0.42, -0.22);
  recShape.lineTo(0.62, -0.14);
  recShape.lineTo(0.66, 0.08);
  recShape.lineTo(0.50, 0.24);
  recShape.lineTo(-0.26, 0.28);
  recShape.lineTo(-0.56, 0.20);
  recShape.lineTo(-0.76, 0.06);
  recShape.closePath();

  const recGeo = new THREE.ExtrudeGeometry(recShape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.036,
    bevelSegments: 2,
  });
  recGeo.rotateY(-Math.PI / 2); // +shapeX maps to local +Z forward (keeps outward winding!)
  recGeo.translate(0.24, 0, 0);

  const receiver = new THREE.Mesh(recGeo, gunmetalMat);
  receiver.castShadow = true;
  receiver.receiveShadow = true;
  pitchPivot.add(receiver);

  // Beveled top armored cowling carapace shell
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-0.48, 0.14);
  cowlShape.lineTo(0.44, 0.14);
  cowlShape.lineTo(0.58, 0.04);
  cowlShape.lineTo(0.54, 0.19);
  cowlShape.lineTo(0.32, 0.30);
  cowlShape.lineTo(-0.30, 0.33);
  cowlShape.lineTo(-0.54, 0.22);
  cowlShape.closePath();

  const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  cowlGeo.rotateY(-Math.PI / 2); // +shapeX maps to local +Z forward (keeps outward winding!)
  cowlGeo.translate(0.28, 0, 0);

  const cowl = new THREE.Mesh(cowlGeo, armorMat);
  cowl.position.y = 0.02;
  cowl.castShadow = true;
  pitchPivot.add(cowl);

  // Dorsal cooling louver rail & thin status LED strip
  for (let i = 0; i < 4; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.032, 0.07), darkMetal);
    vent.position.set(0, 0.37, -0.22 + i * 0.14);
    vent.rotation.x = 0.22;
    pitchPivot.add(vent);
  }
  const topStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.028, 0.52), accentMat);
  topStrip.position.set(0, 0.36, 0.04);
  pitchPivot.add(topStrip);

  // Underslung twin hydraulic recoil damper rods + rear ejection deflector
  for (const s of [-1, 1]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.72, 10), darkMetal);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(s * 0.18, -0.24, 0.08);
    cyl.castShadow = true;
    pitchPivot.add(cyl);

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.90, 8), chromeMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(s * 0.18, -0.24, 0.24);
    pitchPivot.add(rod);
  }
  const ejectChute = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.24), steelMat);
  ejectChute.position.set(0, -0.20, -0.46);
  ejectChute.rotation.x = 0.42;
  pitchPivot.add(ejectChute);

  // Rear breech handle & balance cap
  const breechRing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.16, 12), steelMat);
  breechRing.rotation.x = Math.PI / 2;
  breechRing.position.set(0, 0.02, -0.76);
  pitchPivot.add(breechRing);

  // Dual-lens Optical Targeting Sensor Pod (right cheek, elevated cleanly above trunnion arc)
  const sensorGroup = new THREE.Group();
  sensorGroup.position.set(-0.33, 0.25, 0.18);
  const sensorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.135, 0.42, 12), darkMetal);
  sensorBody.rotation.x = Math.PI / 2;
  sensorBody.castShadow = true;
  sensorGroup.add(sensorBody);

  const sensorHood = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.14), armorMat);
  sensorHood.position.set(0, 0.12, 0.18);
  sensorHood.rotation.x = 0.14;
  sensorHood.castShadow = true;
  sensorGroup.add(sensorHood);

  const opticLens = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), opticGlassMat);
  opticLens.scale.set(1, 1, 0.42);
  opticLens.position.z = 0.20;
  sensorGroup.add(opticLens);

  const rangeDiode = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), steelMat);
  rangeDiode.rotation.x = Math.PI / 2;
  rangeDiode.position.set(-0.11, -0.05, 0.06);
  sensorGroup.add(rangeDiode);

  const laserDot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), opticGlassMat);
  laserDot.position.set(-0.11, -0.05, 0.18);
  sensorGroup.add(laserDot);

  pitchPivot.add(sensorGroup);

  // Heavy Side Ammunition Drum & Feed Chute (left cheek, clears yoke inner face at ±0.495)
  const drumRadius = tier === 3 ? 0.25 : tier === 2 ? 0.23 : 0.20;
  const drumWidth = tier >= 2 ? 0.19 : 0.17;
  const drumX = 0.34;
  const ammoDrum = new THREE.Mesh(new THREE.CylinderGeometry(drumRadius, drumRadius, drumWidth, 16), tier === 3 ? gunmetalMat : armorMat);
  ammoDrum.rotation.z = Math.PI / 2;
  ammoDrum.position.set(drumX, -0.02, -0.06);
  ammoDrum.castShadow = true;
  pitchPivot.add(ammoDrum);

  const drumCap = new THREE.Mesh(new THREE.CylinderGeometry(drumRadius * 0.62, drumRadius * 0.68, drumWidth + 0.04, 12), darkMetal);
  drumCap.rotation.z = Math.PI / 2;
  drumCap.position.set(drumX, -0.02, -0.06);
  pitchPivot.add(drumCap);

  const drumRing = new THREE.Mesh(new THREE.TorusGeometry(drumRadius * 0.86, 0.018, 6, 18), accentMat);
  drumRing.rotation.y = Math.PI / 2;
  drumRing.position.set(drumX + drumWidth * 0.5, -0.02, -0.06);
  pitchPivot.add(drumRing);

  const chuteCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(drumX, 0.12, 0.04),
    new THREE.Vector3(0.35, 0.20, 0.16),
    new THREE.Vector3(0.25, 0.12, 0.20),
  ]);
  const feedChute = new THREE.Mesh(new THREE.TubeGeometry(chuteCurve, 10, 0.048, 6, false), steelMat);
  pitchPivot.add(feedChute);

  if (tier >= 2) {
    // Sleek forward side armor shroud rails
    for (const s of [-1, 1]) {
      const cheekRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.56), armorMat);
      cheekRail.position.set(s * 0.30, 0.04, 0.60);
      cheekRail.castShadow = true;
      pitchPivot.add(cheekRail);
    }
  }
  if (tier === 3) {
    // Plasma focusing coil ring straddling forward collar (kept static: rotating a Z-axis ring
    // around Y slices it through the collar and barrels).
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.032, 8, 20), accentMat);
    coil.position.set(0, 0.01, 0.72);
    pitchPivot.add(coil);
  }

  // ── 4. RECOILING BARREL CARRIER (`recoilGroup`, slides along -Z) ──────────
  const recoilGroup = new THREE.Group();
  recoilGroup.position.set(0, 0.01, 0);
  pitchPivot.add(recoilGroup);

  // Machined barrel collar shroud connecting receiver nose to barrel(s)
  const collarPts = [
    new THREE.Vector2(0.14, 0.50),
    new THREE.Vector2(0.26, 0.52),
    new THREE.Vector2(0.28, 0.62),
    new THREE.Vector2(0.24, 0.78),
    new THREE.Vector2(0.21, 0.84),
    new THREE.Vector2(0.14, 0.84),
  ];
  const collarGeo = new THREE.LatheGeometry(collarPts, 18);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, steelMat);
  collar.castShadow = true;
  recoilGroup.add(collar);

  const collarAccent = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.018, 6, 20), accentMat);
  collarAccent.position.z = 0.72;
  recoilGroup.add(collarAccent);

  // ── 5. BARREL CLUSTER (`barrelGroup`, count driven by Fortress upgrade!) ──
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0, 0, 0.60);
  recoilGroup.add(barrelGroup);

  const tierLenBonus = (tier - 1) * 0.14;
  let tipZ = 2.22 + tierLenBonus;

  if (barrelCount === 1) {
    // Iconic heavy SINGLE autocannon barrel with fluted jacket & slotted muzzle brake
    const bLen = 1.48 + tierLenBonus;
    const prof = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.145, 0.0),
      new THREE.Vector2(0.145, 0.42),
      new THREE.Vector2(0.112, 0.48),
      new THREE.Vector2(0.100, bLen - 0.24),
      new THREE.Vector2(0.125, bLen - 0.22),
      new THREE.Vector2(0.125, bLen - 0.03),
      new THREE.Vector2(0.088, bLen),
      new THREE.Vector2(0.056, bLen),
      new THREE.Vector2(0.056, bLen - 0.12),
    ];
    const singleGeo = new THREE.LatheGeometry(prof, 18);
    singleGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(singleGeo, barrelSteelMat);
    barrel.castShadow = true;
    barrelGroup.add(barrel);

    // 4 longitudinal cooling jacket ribs on rear half
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.56), darkMetal);
      fin.position.set(Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0.34);
      fin.rotation.z = a;
      barrelGroup.add(fin);
    }

    // Glowing heat band near muzzle brake
    const heatRing = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.018, 6, 18), accentMat);
    heatRing.position.z = bLen - 0.24;
    barrelGroup.add(heatRing);

    // Recessed dark bore tip
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.058, 12), boreDarkMat);
    bore.position.z = bLen + 0.002;
    barrelGroup.add(bore);

    tipZ = 0.60 + bLen + 0.06;
  } else if (barrelCount === 3) {
    // Motorized TRI-BARREL rotary cluster with triangular spoked clamp collars
    const bLen = 1.56 + tierLenBonus;
    const ringRad = 0.125;

    const rotorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, bLen - 0.18, 10), darkMetal);
    rotorCore.rotation.x = Math.PI / 2;
    rotorCore.position.z = (bLen - 0.18) * 0.5;
    barrelGroup.add(rotorCore);

    const bGeo = new THREE.CylinderGeometry(0.052, 0.058, bLen, 10);
    bGeo.rotateX(Math.PI / 2);
    const tipGeo = new THREE.CylinderGeometry(0.064, 0.064, 0.12, 10);
    tipGeo.rotateX(Math.PI / 2);
    const boreGeo = new THREE.CircleGeometry(0.036, 8);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const bx = Math.cos(a) * ringRad;
      const by = Math.sin(a) * ringRad;

      const b = new THREE.Mesh(bGeo, barrelSteelMat);
      b.position.set(bx, by, bLen * 0.5);
      b.castShadow = true;
      barrelGroup.add(b);

      const muzzleTip = new THREE.Mesh(tipGeo, chromeMat);
      muzzleTip.position.set(bx, by, bLen - 0.06);
      barrelGroup.add(muzzleTip);

      const bore = new THREE.Mesh(boreGeo, boreDarkMat);
      bore.position.set(bx, by, bLen + 0.002);
      barrelGroup.add(bore);
    }

    for (const cz of [0.46, 1.06, bLen - 0.24]) {
      const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.075, 18), steelMat);
      clamp.rotation.x = Math.PI / 2;
      clamp.position.z = cz;
      barrelGroup.add(clamp);
    }
    const frontRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.02, 6, 18), accentMat);
    frontRing.position.z = bLen - 0.24;
    barrelGroup.add(frontRing);

    tipZ = 0.60 + bLen + 0.08;
  } else {
    // 6-BARREL VULCAN gatling cluster with heavy spoked clamp discs & plasma crown
    const bLen = 1.66 + tierLenBonus;
    const ringRad = 0.165;

    const rotorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, bLen - 0.16, 12), darkMetal);
    rotorCore.rotation.x = Math.PI / 2;
    rotorCore.position.z = (bLen - 0.16) * 0.5;
    barrelGroup.add(rotorCore);

    const bGeo = new THREE.CylinderGeometry(0.042, 0.048, bLen, 8);
    bGeo.rotateX(Math.PI / 2);
    const tipGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.11, 8);
    tipGeo.rotateX(Math.PI / 2);
    const boreGeo = new THREE.CircleGeometry(0.028, 7);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bx = Math.cos(a) * ringRad;
      const by = Math.sin(a) * ringRad;

      const b = new THREE.Mesh(bGeo, barrelSteelMat);
      b.position.set(bx, by, bLen * 0.5);
      b.castShadow = true;
      barrelGroup.add(b);

      const muzzleTip = new THREE.Mesh(tipGeo, chromeMat);
      muzzleTip.position.set(bx, by, bLen - 0.055);
      barrelGroup.add(muzzleTip);

      const bore = new THREE.Mesh(boreGeo, boreDarkMat);
      bore.position.set(bx, by, bLen + 0.002);
      barrelGroup.add(bore);
    }

    for (const cz of [0.38, 0.90, 1.42]) {
      const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.078, 18), steelMat);
      clamp.rotation.x = Math.PI / 2;
      clamp.position.z = cz;
      barrelGroup.add(clamp);
    }
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.024, 7, 22), accentMat);
    crownRing.position.z = bLen - 0.22;
    barrelGroup.add(crownRing);

    const rearGlow = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.016, 6, 20), accentMat);
    rearGlow.position.z = 0.38;
    barrelGroup.add(rearGlow);

    tipZ = 0.60 + bLen + 0.08;
  }

  // Exact muzzle tip marker inside recoilGroup
  muzzlePoint.position.set(0, 0, tipZ);
  recoilGroup.add(muzzlePoint);

  // Brief additive muzzle flash star burst at tip (hidden until firing)
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0, 0, tipZ + 0.06);
  muzzleFlash.visible = false;
  const flashMat = new THREE.MeshBasicMaterial({
    color: tier === 3 ? 0x5effd4 : 0xffe29c,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashCore = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 6), flashMat);
  flashCore.rotation.x = Math.PI / 2;
  flashCore.position.z = 0.24;
  muzzleFlash.add(flashCore);

  const flashCross1 = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.16), flashMat);
  flashCross1.position.z = 0.02;
  muzzleFlash.add(flashCross1);
  const flashCross2 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.58), flashMat);
  flashCross2.position.z = 0.02;
  muzzleFlash.add(flashCross2);
  recoilGroup.add(muzzleFlash);

  return { pitchPivot, recoilGroup, barrelGroup, muzzleFlash };
}

function buildRawTowerRig(
  type: TowerType,
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  variant = 1
): TowerVisualRig {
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

  const accentHex = isLaunchTrap(type)
    ? TRAP_ACCENT[type][tier - 1]
    : type === 'barricade'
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

  let pitchPivot: THREE.Object3D | undefined;
  let recoilGroup: THREE.Object3D | undefined;
  let barrelGroup: THREE.Object3D | undefined;
  let muzzleFlash: THREE.Object3D | undefined;
  let spikeBed: THREE.Object3D | undefined;
  let crusherSlab: THREE.Object3D | undefined;
  let crusherPistons: THREE.Object3D | undefined;
  let sawBlade: THREE.Object3D | undefined;
  let mover: THREE.Object3D | undefined;

  if (isLaunchTrap(type)) {
    mover = buildLaunchTrapRig(type, root, { tier, tex, steel: steelMat, dark: darkMetal, accent: accentMat });
    root.add(muzzlePoint);
  } else if (type === 'barricade') {
    mover = buildBarricadeRig(root, muzzlePoint, haloRings, tier, tex, steelMat, darkMetal, accentMat, accentHex);
  } else if (type === 'sentry') {
    const barrelCount: 1 | 3 | 6 = variant >= 6 ? 6 : variant >= 3 ? 3 : 1;
    const built = buildSentryRig(
      root,
      head,
      muzzlePoint,
      haloRings,
      tier,
      barrelCount,
      tex,
      steelMat,
      darkMetal,
      accentMat,
      accentHex
    );
    pitchPivot = built.pitchPivot;
    recoilGroup = built.recoilGroup;
    barrelGroup = built.barrelGroup;
    muzzleFlash = built.muzzleFlash;
  } else if (type === 'arc') {
    buildArcRig(root, head, muzzlePoint, haloRings, tier, tex, steelMat, darkMetal, accentMat, accentHex);
  } else if (type === 'cryo') {
    buildCryoRig(root, head, muzzlePoint, haloRings, tier, tex, steelMat, darkMetal, accentMat, accentHex);
  } else if (type === 'rail') {
    const built = buildRailRig(root, head, muzzlePoint, haloRings, tier, tex, steelMat, darkMetal, accentMat, accentHex);
    pitchPivot = built.pitchPivot;
    recoilGroup = built.recoilGroup;
    muzzleFlash = built.muzzleFlash;
  } else if (type === 'spikes') {
    const built = buildSpikesRig(root, muzzlePoint, haloRings, tier, tex, steelMat, darkMetal, accentMat, accentHex);
    spikeBed = built.spikeBed;
  } else if (type === 'wall_blades') {
    const built = buildWallBladesRig(root, muzzlePoint, haloRings, tier, tex, steelMat, darkMetal, accentMat, accentHex);
    sawBlade = built.sawBlade;
  } else if (type === 'wall_flame') {
    buildWallFlameRig(root, muzzlePoint, haloRings, tier, tex, steelMat, darkMetal, accentMat, accentHex);
  } else if (type === 'ceil_laser') {
    const built = buildCeilLaserRig(root, head, muzzlePoint, haloRings, tier, tex, steelMat, darkMetal, accentMat, accentHex);
    pitchPivot = built.pitchPivot;
    recoilGroup = built.recoilGroup;
    muzzleFlash = built.muzzleFlash;
  } else if (type === 'ceil_crusher') {
    const built = buildCeilCrusherRig(root, muzzlePoint, haloRings, tier, tex, steelMat, darkMetal, accentMat, accentHex);
    crusherSlab = built.crusherSlab;
    crusherPistons = built.crusherPistons;
  }

  return {
    root,
    head,
    pitchPivot,
    recoilGroup,
    barrelGroup,
    muzzlePoint,
    muzzleFlash,
    spikeBed,
    crusherSlab,
    crusherPistons,
    sawBlade,
    mover,
    accentMat,
    haloRings,
    recoil: 0,
    spinSpeed: 0,
  };
}

function optimizeTowerPrototype(rig: TowerVisualRig): void {
  const rootExclude = new Set<THREE.Object3D>([rig.head, rig.muzzlePoint]);
  if (rig.pitchPivot) rootExclude.add(rig.pitchPivot);
  if (rig.recoilGroup) rootExclude.add(rig.recoilGroup);
  if (rig.barrelGroup) rootExclude.add(rig.barrelGroup);
  if (rig.muzzleFlash) rootExclude.add(rig.muzzleFlash);
  if (rig.spikeBed) rootExclude.add(rig.spikeBed);
  if (rig.crusherSlab) rootExclude.add(rig.crusherSlab);
  if (rig.crusherPistons) rootExclude.add(rig.crusherPistons);
  if (rig.sawBlade) rootExclude.add(rig.sawBlade);
  if (rig.mover) rootExclude.add(rig.mover);
  for (const h of rig.haloRings) rootExclude.add(h);

  batchStaticMeshes(rig.root, { exclude: rootExclude });

  if (rig.head.children.length > 0) {
    const headExclude = new Set<THREE.Object3D>([rig.muzzlePoint]);
    if (rig.pitchPivot) headExclude.add(rig.pitchPivot);
    if (rig.recoilGroup) headExclude.add(rig.recoilGroup);
    if (rig.barrelGroup) headExclude.add(rig.barrelGroup);
    if (rig.muzzleFlash) headExclude.add(rig.muzzleFlash);
    for (const h of rig.haloRings) {
      if (h !== rig.head) headExclude.add(h);
    }
    batchStaticMeshes(rig.head, { exclude: headExclude });
  }

  if (rig.pitchPivot && rig.pitchPivot.children.length > 0) {
    const pitchExclude = new Set<THREE.Object3D>([rig.muzzlePoint]);
    if (rig.recoilGroup) pitchExclude.add(rig.recoilGroup);
    if (rig.barrelGroup) pitchExclude.add(rig.barrelGroup);
    if (rig.muzzleFlash) pitchExclude.add(rig.muzzleFlash);
    for (const h of rig.haloRings) pitchExclude.add(h);
    batchStaticMeshes(rig.pitchPivot, { exclude: pitchExclude });
  }

  if (rig.recoilGroup && rig.recoilGroup.children.length > 0) {
    const recoilExclude = new Set<THREE.Object3D>([rig.muzzlePoint]);
    if (rig.barrelGroup) recoilExclude.add(rig.barrelGroup);
    if (rig.muzzleFlash) recoilExclude.add(rig.muzzleFlash);
    batchStaticMeshes(rig.recoilGroup, { exclude: recoilExclude });
  }

  if (rig.barrelGroup) batchStaticMeshes(rig.barrelGroup);
  if (rig.spikeBed) batchStaticMeshes(rig.spikeBed);
  if (rig.crusherSlab) batchStaticMeshes(rig.crusherSlab);
  if (rig.crusherPistons) batchStaticMeshes(rig.crusherPistons);
  if (rig.sawBlade) batchStaticMeshes(rig.sawBlade);
  if (rig.mover) batchStaticMeshes(rig.mover, { exclude: rig.haloRings });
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
    pitchPivot: proto.pitchPivot ? mapObj(proto.pitchPivot) : undefined,
    recoilGroup: proto.recoilGroup ? mapObj(proto.recoilGroup) : undefined,
    barrelGroup: proto.barrelGroup ? mapObj(proto.barrelGroup) : undefined,
    muzzlePoint: mapObj(proto.muzzlePoint),
    muzzleFlash: proto.muzzleFlash ? mapObj(proto.muzzleFlash) : undefined,
    spikeBed: proto.spikeBed ? mapObj(proto.spikeBed) : undefined,
    crusherSlab: proto.crusherSlab ? mapObj(proto.crusherSlab) : undefined,
    crusherPistons: proto.crusherPistons ? mapObj(proto.crusherPistons) : undefined,
    sawBlade: proto.sawBlade ? mapObj(proto.sawBlade) : undefined,
    mover: proto.mover ? mapObj(proto.mover) : undefined,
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

export function createTowerRig(
  type: TowerType,
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  variant = 1
): TowerVisualRig {
  let cache = towerPrototypeCache.get(tex);
  if (!cache) {
    cache = new Map();
    towerPrototypeCache.set(tex, cache);
  }
  const key = type === 'sentry' ? `${type}:${tier}:${variant}` : `${type}:${tier}`;
  let proto = cache.get(key);
  if (!proto) {
    proto = buildRawTowerRig(type, tier, tex, variant);
    optimizeTowerPrototype(proto);
    cache.set(key, proto);
  }
  return cloneTowerRig(proto);
}
