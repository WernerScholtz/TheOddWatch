import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';
import { BARRICADE_CREST, TILE_SIZE } from '../game/data';

interface FloorRigPalette {
  armorMat: THREE.MeshStandardMaterial;
  gunmetalMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  copperMat: THREE.MeshStandardMaterial;
  ceramicMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  boreDarkMat: THREE.MeshStandardMaterial;
  opticGlassMat: THREE.MeshPhysicalMaterial;
}

function createFloorRigPalette(
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  accentHex: number
): FloorRigPalette {
  const armorMat = new THREE.MeshStandardMaterial({
    map: tex.barricadeArmor.map,
    normalMap: tex.barricadeArmor.normalMap,
    roughnessMap: tex.barricadeArmor.roughnessMap,
    color: tier === 3 ? 0xcad6e6 : tier === 2 ? 0xd0d7e0 : 0xbcc4cc,
    roughness: 0.42,
    metalness: 0.68,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    map: tex.sciFiRibMetal.map,
    normalMap: tex.sciFiRibMetal.normalMap,
    roughnessMap: tex.sciFiRibMetal.roughnessMap,
    color: tier === 3 ? 0x3b4458 : 0x313844,
    roughness: 0.34,
    metalness: 0.86,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce5f0,
    roughness: 0.16,
    metalness: 0.96,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0xd9924c : 0xc67c3e,
    roughness: 0.28,
    metalness: 0.9,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0x9aa8ba : 0x8692a2,
    roughness: 0.56,
    metalness: 0.18,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.84,
    metalness: 0.14,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: tex.hazardTrim,
    color: 0xe6e6e6,
    roughness: 0.52,
    metalness: 0.32,
  });
  const boreDarkMat = new THREE.MeshStandardMaterial({
    color: 0x090b0f,
    roughness: 0.92,
    metalness: 0.18,
  });
  const opticGlassMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.35 + (tier - 1) * 0.2,
    roughness: 0.08,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  return {
    armorMat,
    gunmetalMat,
    chromeMat,
    copperMat,
    ceramicMat,
    rubberMat,
    hazardMat,
    boreDarkMat,
    opticGlassMat,
  };
}

/**
 * Helper to create an extruded YZ-plane side profile (+shapeX -> +Z forward)
 * without negative scale so triangle winding & outward normals remain intact.
 */
function extrudeSideProfile(
  shape: THREE.Shape,
  depth: number,
  bevelThickness = 0.025,
  bevelSize = 0.02,
  bevelSegments = 2
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
  });
  geo.rotateY(-Math.PI / 2); // +shapeX -> +Z forward, +depth -> -X
  geo.translate(depth * 0.5, 0, 0);
  return geo;
}

/**
 * Helper to extrude a symmetric front-facing profile centered around Z = 0.
 */
function extrudeCentered(
  shape: THREE.Shape,
  depth: number,
  bevelThickness = 0.025,
  bevelSize = 0.02,
  bevelSegments = 2
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Rounded-octagon / chamfered square 2D shape centered at (0, 0).
 */
function makeChamferedRectShape(halfW: number, halfD: number, chamfer: number): THREE.Shape {
  const c = Math.min(chamfer, halfW * 0.45, halfD * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-halfW + c, -halfD);
  s.lineTo(halfW - c, -halfD);
  s.lineTo(halfW, -halfD + c);
  s.lineTo(halfW, halfD - c);
  s.lineTo(halfW - c, halfD);
  s.lineTo(-halfW + c, halfD);
  s.lineTo(-halfW, halfD - c);
  s.lineTo(-halfW, -halfD + c);
  s.closePath();
  return s;
}

function makeMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  return m;
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. BARRICADE: Heavy Sloped Composite Blast Bulkhead / Aegis Bastion
//    Footprint strictly <= ±1.54 (TILE_SIZE * 0.9625)
// ═════════════════════════════════════════════════════════════════════════════
export function buildBarricadeRig(
  root: THREE.Group,
  muzzlePoint: THREE.Object3D,
  haloRings: THREE.Object3D[],
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  steelMat: THREE.MeshStandardMaterial,
  darkMetal: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  accentHex: number
): THREE.Object3D {
  const pal = createFloorRigPalette(tier, tex, accentHex);
  const crestH = BARRICADE_CREST[tier];
  // Everything that stands on the deck cap: it sinks into the body when somebody comes to stand up there
  const topworks = new THREE.Group();
  root.add(topworks);

  // ── Grounded Chamfered Foundation Plinth (y = 0 .. 0.24) ───────────────────
  const baseShape = makeChamferedRectShape(1.42, 1.42, 0.26);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  baseGeo.rotateX(Math.PI / 2); // Extrusion goes downward from y = 0.19 -> y = 0.03
  const plinth = makeMesh(baseGeo, darkMetal, true, true);
  plinth.position.y = 0.19;
  root.add(plinth);

  // Hazard toe-kick bumper trim around lower foundation
  const toeGeo = new THREE.BoxGeometry(2.42, 0.11, 0.07);
  for (let i = 0; i < 4; i++) {
    const face = new THREE.Group();
    face.rotation.y = (i * Math.PI) / 2;
    const toe = makeMesh(toeGeo, pal.hazardMat, false, true);
    toe.position.set(0, 0.085, 1.44);
    face.add(toe);
    root.add(face);
  }

  // ── Sloped Trapezoidal Core Bulkhead Spine ─────────────────────────────────
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.26, 0.18);
  bodyShape.lineTo(1.26, 0.18);
  bodyShape.lineTo(1.10, crestH - 0.16);
  bodyShape.lineTo(-1.10, crestH - 0.16);
  bodyShape.closePath();
  const coreGeo = extrudeCentered(bodyShape, 2.22, 0.06, 0.05, 2);
  const core = makeMesh(coreGeo, pal.gunmetalMat, true, true);
  root.add(core);

  // Cross-axis interlocking armor shoulder fill so silhouette is thick from every angle
  const crossShape = new THREE.Shape();
  crossShape.moveTo(-1.14, 0.18);
  crossShape.lineTo(1.14, 0.18);
  crossShape.lineTo(1.02, crestH - 0.16);
  crossShape.lineTo(-1.02, crestH - 0.16);
  crossShape.closePath();
  const crossGeo = extrudeCentered(crossShape, 2.38, 0.05, 0.04, 2);
  crossGeo.rotateY(Math.PI / 2);
  const crossCore = makeMesh(crossGeo, pal.gunmetalMat, true, true);
  root.add(crossCore);

  // ── 4-Sided Sloped Reactive Blast Armor Plates, Vents, Shackles & LEDs ─────
  const plateProfile = new THREE.Shape();
  plateProfile.moveTo(0.0, 0.24);
  plateProfile.lineTo(0.24, 0.24);
  plateProfile.lineTo(0.30, 0.42);
  plateProfile.lineTo(0.14, crestH - 0.22);
  plateProfile.lineTo(-0.04, crestH - 0.22);
  plateProfile.closePath();
  const plateGeo = extrudeSideProfile(plateProfile, 1.88, 0.028, 0.024, 2);

  const skirtProfile = new THREE.Shape();
  skirtProfile.moveTo(0.0, 0.18);
  skirtProfile.lineTo(0.38, 0.18);
  skirtProfile.lineTo(0.26, 0.68);
  skirtProfile.lineTo(0.0, 0.68);
  skirtProfile.closePath();
  const skirtGeo = extrudeSideProfile(skirtProfile, 1.62, 0.025, 0.02, 2);

  const spurProfile = new THREE.Shape();
  spurProfile.moveTo(0.0, 0.22);
  spurProfile.lineTo(0.34, 0.46);
  spurProfile.lineTo(0.42, 0.94);
  spurProfile.lineTo(0.22, crestH - 0.34);
  spurProfile.lineTo(0.0, crestH - 0.30);
  spurProfile.closePath();
  const spurGeo = extrudeSideProfile(spurProfile, 0.28, 0.022, 0.018, 2);

  const ventBackGeo = new THREE.BoxGeometry(1.16, 0.44, 0.08);
  const louverGeo = new THREE.BoxGeometry(1.06, 0.052, 0.10);
  const ledStripGeo = new THREE.BoxGeometry(1.76, 0.052, 0.048);
  const shackleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 0.44, 1.24),
    new THREE.Vector3(-0.14, 0.38, 1.41),
    new THREE.Vector3(0.0, 0.34, 1.45),
    new THREE.Vector3(0.14, 0.38, 1.41),
    new THREE.Vector3(0.14, 0.44, 1.24),
  ]);
  const shackleGeo = new THREE.TubeGeometry(shackleCurve, 12, 0.026, 6, false);

  for (let i = 0; i < 4; i++) {
    const face = new THREE.Group();
    face.rotation.y = (i * Math.PI) / 2;

    const plate = makeMesh(plateGeo, pal.armorMat, true, true);
    plate.position.set(0, 0, 1.06);
    face.add(plate);

    // Recessed vent louver bay
    const ventBay = makeMesh(ventBackGeo, pal.boreDarkMat, false, true);
    ventBay.position.set(0, crestH * 0.56, 1.20);
    ventBay.rotation.x = -0.14;
    face.add(ventBay);

    for (let l = 0; l < 4; l++) {
      const slat = makeMesh(louverGeo, steelMat, true, false);
      slat.position.set(0, crestH * 0.56 - 0.13 + l * 0.088, 1.23 + (3 - l) * 0.012);
      slat.rotation.x = 0.28;
      face.add(slat);
    }

    // Forged steel tie-down shackles flanking lower plate
    for (const sx of [-0.66, 0.66]) {
      const shackle = makeMesh(shackleGeo, pal.chromeMat, true, false);
      shackle.position.x = sx;
      face.add(shackle);
    }

    // Crisp recessed status LED edge strip near crest
    const led = makeMesh(ledStripGeo, accentMat, false, false);
    led.position.set(0, crestH - 0.18, 1.20);
    face.add(led);

    // Side beveled hazard bumper stripe on crest fascia
    const crestTrim = makeMesh(new THREE.BoxGeometry(1.94, 0.085, 0.06), pal.hazardMat, false, true);
    crestTrim.position.set(0, crestH - 0.07, 1.24);
    face.add(crestTrim);

    // Tier 2+: thicker lower reactive shield skirts
    if (tier >= 2) {
      const skirt = makeMesh(skirtGeo, pal.armorMat, true, true);
      skirt.position.set(0, 0, 1.12);
      face.add(skirt);
    }

    // Tier 3: sculpted chevron ram spurs + heavy radiator fin bank under overhang
    if (tier === 3) {
      for (const sx of [-0.42, 0.42]) {
        const spur = makeMesh(spurGeo, steelMat, true, true);
        spur.position.set(sx, 0, 1.10);
        face.add(spur);
      }
      // Subtle angled central ram ridge
      const centerRam = makeMesh(spurGeo, pal.armorMat, true, true);
      centerRam.scale.set(1.25, 0.85, 1.0);
      centerRam.position.set(0, 0.05, 1.10);
      face.add(centerRam);

      // Louvered radiator fin bank under crest overhang
      for (let f = -4; f <= 4; f++) {
        const fin = makeMesh(new THREE.BoxGeometry(0.036, 0.22, 0.14), pal.copperMat, false, false);
        fin.position.set(f * 0.14, crestH - 0.34, 1.24);
        face.add(fin);
      }
    }

    root.add(face);
  }

  // ── Top Steel-Grated Deck Cap & Raised Armored Hatch ───────────────────────
  const capShape = makeChamferedRectShape(1.24, 1.24, 0.22);
  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  capGeo.rotateX(Math.PI / 2);
  const cap = makeMesh(capGeo, steelMat, true, true);
  cap.position.y = crestH + 0.02;
  root.add(cap);

  const hatchCap = makeMesh(new THREE.CylinderGeometry(0.46, 0.56, 0.12, 8), darkMetal, true, true);
  hatchCap.rotation.y = Math.PI / 8;
  hatchCap.position.y = crestH + 0.09;
  root.add(hatchCap);

  // ── Corner Bollards, Hydraulic Base Anchors & Tie Bolts ────────────────────
  const bollardH = crestH + (tier === 3 ? 0.34 : tier === 2 ? 0.22 : 0.14);
  const bollardProfile = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.26, 0.08),
    new THREE.Vector2(0.21, 0.22),
    new THREE.Vector2(0.20, bollardH - 0.18),
    new THREE.Vector2(0.23, bollardH - 0.12),
    new THREE.Vector2(0.18, bollardH),
  ];
  const bollardGeo = new THREE.LatheGeometry(bollardProfile, 8);
  const anchorPadGeo = new THREE.CylinderGeometry(0.19, 0.25, 0.08, 8);
  const anchorArmGeo = new THREE.BoxGeometry(0.32, 0.14, 0.16);
  const boltGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.06, 6);

  const buttressShape = new THREE.Shape();
  buttressShape.moveTo(0.0, 0.14);
  buttressShape.lineTo(0.30, 0.14);
  buttressShape.lineTo(0.16, crestH - 0.06);
  buttressShape.lineTo(0.0, crestH + 0.02);
  buttressShape.closePath();
  const buttressGeo = extrudeSideProfile(buttressShape, 0.14, 0.018, 0.016, 2);

  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const corner = new THREE.Group();
    corner.rotation.y = angle;

    // Corner hydraulic base anchor biting floor (radius 1.48 -> x/z ≈ 1.05, well inside ±1.54!)
    const pad = makeMesh(anchorPadGeo, pal.rubberMat, true, true);
    pad.position.set(1.56, 0.04, 0);
    corner.add(pad);
    const arm = makeMesh(anchorArmGeo, darkMetal, true, true);
    arm.position.set(1.42, 0.16, 0);
    arm.rotation.z = -0.58;
    corner.add(arm);
    const piston = makeMesh(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 8), pal.chromeMat, false, false);
    piston.position.set(1.50, 0.13, 0);
    piston.rotation.z = -0.58;
    corner.add(piston);

    // Bolted armored corner bollard
    const bollard = makeMesh(bollardGeo, darkMetal, true, true);
    bollard.position.set(1.46, 0.10, 0);
    bollard.rotation.y = Math.PI / 8;
    corner.add(bollard);

    // Corner chrome rivets
    for (const ry of [0.34, crestH - 0.30]) {
      const bolt = makeMesh(boltGeo, pal.chromeMat, false, false);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(1.67, ry, 0);
      corner.add(bolt);
    }

    // Subtle glowing corner status cap ring
    const capRing = makeMesh(new THREE.TorusGeometry(0.19, 0.02, 6, 12), accentMat, false, false);
    capRing.rotation.x = Math.PI / 2;
    capRing.position.set(1.46, bollardH - 0.02, 0);
    corner.add(capRing);

    // Tier 3 reinforced diagonal corner buttress ribs
    if (tier === 3) {
      const butt = makeMesh(buttressGeo, pal.armorMat, true, true);
      butt.position.set(1.36, 0, 0);
      butt.rotation.y = Math.PI / 2;
      corner.add(butt);
    }

    // Tier 2+: corner Tesla-coil emitter pylons & curved HV feed cables
    if (tier >= 2) {
      const emitter = new THREE.Group();
      emitter.rotation.y = angle;
      topworks.add(emitter);
      const pylonPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.14, 0.0),
        new THREE.Vector2(0.12, 0.08),
        new THREE.Vector2(0.08, 0.14),
        new THREE.Vector2(0.11, 0.22),
        new THREE.Vector2(0.07, 0.28),
        new THREE.Vector2(0.10, 0.36),
        new THREE.Vector2(0.06, 0.44),
        new THREE.Vector2(0.085, 0.50),
        new THREE.Vector2(0.025, tier === 3 ? 0.68 : 0.56),
        new THREE.Vector2(0.0, tier === 3 ? 0.72 : 0.58),
      ];
      const pylon = makeMesh(new THREE.LatheGeometry(pylonPts, 10), pal.copperMat, true, false);
      pylon.position.set(1.44, bollardH + 0.06, 0);
      pylon.rotation.z = -0.14;
      emitter.add(pylon);

      const emitterOrb = makeMesh(
        new THREE.SphereGeometry(tier === 3 ? 0.085 : 0.068, 10, 8),
        pal.opticGlassMat,
        false,
        false
      );
      emitterOrb.position.set(1.53, bollardH + (tier === 3 ? 0.76 : 0.63), 0);
      emitter.add(emitterOrb);

      // Curved HV power feed cable running from deck hatch to pylon base
      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.46, crestH + 0.08, 0.0),
        new THREE.Vector3(0.86, crestH + 0.18, 0.10),
        new THREE.Vector3(1.22, crestH + 0.10, 0.05),
        new THREE.Vector3(1.40, bollardH + 0.08, 0.0),
      ]);
      const cable = makeMesh(new THREE.TubeGeometry(cableCurve, 12, 0.032, 7, false), pal.rubberMat, true, false);
      emitter.add(cable);
    }

    root.add(corner);
  }

  // ── Tier 2+: Sleek Translucent Arc-Barrier Energy Ribbons Along Crest ──────
  if (tier >= 2) {
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: tier === 3 ? 0.36 : 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ribbonH = tier === 3 ? 0.34 : 0.30;
    const baseY = bollardH + 0.28;

    for (let i = 0; i < 4; i++) {
      const side = new THREE.Group();
      side.rotation.y = (i * Math.PI) / 2;

      const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(2.04, ribbonH), ribbonMat);
      ribbon.position.set(0, baseY, 1.08);
      side.add(ribbon);

      // Thin emitter framing bars top/bottom of ribbon
      const railTop = makeMesh(new THREE.BoxGeometry(2.08, 0.028, 0.032), accentMat, false, false);
      railTop.position.set(0, baseY + ribbonH * 0.5, 1.08);
      side.add(railTop);
      const railBot = makeMesh(new THREE.BoxGeometry(2.08, 0.024, 0.028), pal.chromeMat, false, false);
      railBot.position.set(0, baseY - ribbonH * 0.5, 1.08);
      side.add(railBot);

      if (tier === 3) {
        // Secondary upper plasma-lattice tier
        const ribbon2 = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.22), ribbonMat);
        ribbon2.position.set(0, baseY + 0.38, 1.12);
        side.add(ribbon2);

        const railTop2 = makeMesh(new THREE.BoxGeometry(2.12, 0.024, 0.028), accentMat, false, false);
        railTop2.position.set(0, baseY + 0.49, 1.12);
        side.add(railTop2);

        // Subtle holographic diagonal cross struts
        for (const s of [-1, 1]) {
          const diag = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.62), ribbonMat);
          diag.position.set(s * 0.46, baseY + 0.16, 1.10);
          diag.rotation.z = s * 0.62;
          side.add(diag);
        }
      }

      topworks.add(side);
    }
  }

  // ── Tier 3: Dorsal Rotating Capacitor Beacon (rotates cleanly on Y) ────────
  if (tier === 3) {
    const beaconPed = makeMesh(new THREE.CylinderGeometry(0.24, 0.36, 0.38, 12), pal.gunmetalMat, true, true);
    beaconPed.position.y = crestH + 0.28;
    topworks.add(beaconPed);

    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(0, crestH + 0.58, 0);

    const coreOrb = makeMesh(new THREE.OctahedronGeometry(0.16, 0), pal.opticGlassMat, false, false);
    beaconGroup.add(coreOrb);

    const halo = makeMesh(new THREE.TorusGeometry(0.32, 0.028, 7, 20), accentMat, false, false);
    halo.rotation.x = Math.PI / 2;
    beaconGroup.add(halo);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const fin = makeMesh(new THREE.BoxGeometry(0.04, 0.14, 0.12), steelMat, false, false);
      fin.position.set(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
      fin.rotation.y = -a + Math.PI / 2;
      beaconGroup.add(fin);
    }

    topworks.add(beaconGroup);
    haloRings.push(beaconGroup);
  }

  muzzlePoint.position.set(0, 2.2, 0);
  root.add(muzzlePoint);
  return topworks;
}

// ═════════════════════════════════════════════════════════════════════════════
// 2. ARC STUN PYLON: High-Voltage Tesla Storm Spire
//    NOTE: engine.ts rotates haloRings around BOTH Y and Z on `arc`!
//    Only high free-floating orbital gimbal rings above the dome go in haloRings.
// ═════════════════════════════════════════════════════════════════════════════
export function buildArcRig(
  root: THREE.Group,
  head: THREE.Group,
  muzzlePoint: THREE.Object3D,
  haloRings: THREE.Object3D[],
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  steelMat: THREE.MeshStandardMaterial,
  darkMetal: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  accentHex: number
): void {
  const pal = createFloorRigPalette(tier, tex, accentHex);

  const spireTopY = tier === 3 ? 3.55 : tier === 2 ? 3.22 : 2.86;
  const domeTopY = spireTopY + 0.24;
  const orbY = tier === 3 ? 4.82 : tier === 2 ? 4.30 : 3.82;

  // ── Grounded Multi-Legged Capacitor Base (static `root`, radius <= 1.44) ───
  const plinthPts = [
    new THREE.Vector2(1.26, 0.0),
    new THREE.Vector2(1.26, 0.14),
    new THREE.Vector2(1.16, 0.24),
    new THREE.Vector2(0.86, 0.32),
    new THREE.Vector2(0.80, 0.44),
    new THREE.Vector2(0.58, 0.52),
  ];
  const plinth = makeMesh(new THREE.LatheGeometry(plinthPts, tier === 1 ? 6 : 8), pal.gunmetalMat, true, true);
  root.add(plinth);

  const baseRing = makeMesh(new THREE.TorusGeometry(1.18, 0.032, 6, 24), accentMat, false, false);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.22;
  root.add(baseRing);

  const legCount = tier === 1 ? 3 : 4;
  const spikeShape = new THREE.Shape();
  spikeShape.moveTo(0.0, 0.0);
  spikeShape.lineTo(0.58, -0.22);
  spikeShape.lineTo(0.62, -0.34);
  spikeShape.lineTo(0.24, -0.32);
  spikeShape.lineTo(0.0, -0.28);
  spikeShape.closePath();
  const legGeo = extrudeCentered(spikeShape, 0.16, 0.02, 0.018, 2);

  for (let i = 0; i < legCount; i++) {
    const a = (i / legCount) * Math.PI * 2 + (legCount === 4 ? Math.PI / 4 : 0);
    const legG = new THREE.Group();
    legG.rotation.y = a;

    const leg = makeMesh(legGeo, pal.armorMat, true, true);
    leg.position.set(0.76, 0.38, 0);
    legG.add(leg);

    // Grounding spike footpad
    const pad = makeMesh(new THREE.CylinderGeometry(0.14, 0.22, 0.10, 8), pal.copperMat, true, true);
    pad.position.set(1.26, 0.05, 0);
    legG.add(pad);
    const stake = makeMesh(new THREE.CylinderGeometry(0.055, 0.035, 0.22, 6), pal.chromeMat, false, false);
    stake.position.set(1.26, 0.16, 0);
    legG.add(stake);

    root.add(legG);
  }

  // ── Shared Ceramic Insulator & External Coil Envelope ─────────────────────
  // Every copper winding, standoff rail and power conduit derives its radius
  // from skirtEnvelopeAt(y) so nothing can clip through the white ceramic sheds.
  const discCount = tier === 3 ? 7 : tier === 2 ? 6 : 5;
  const startY = 0.82;
  const endY = spireTopY - 0.28;
  const stepY = (endY - startY) / discCount;
  const firstPeakY = startY + stepY * 0.28;
  const peakSpanY = (discCount - 1) * stepY;
  const skirtBotR = 0.49;
  const skirtTopR = 0.34;
  const coreBotR = 0.27;
  const coreTopR = 0.17;
  const skirtEnvelopeAt = (y: number): number => {
    const t = THREE.MathUtils.clamp((y - firstPeakY) / peakSpanY, 0, 1);
    return THREE.MathUtils.lerp(skirtBotR, skirtTopR, t);
  };

  const coilTubeR = tier === 3 ? 0.032 : 0.028;
  const coilGap = 0.062;
  const coilRadiusAt = (y: number): number => skirtEnvelopeAt(y) + coilTubeR + coilGap;
  const hBot = tier === 1 ? 0.72 : 0.74;
  const hTop = tier === 3 ? spireTopY - 0.48 : tier === 2 ? spireTopY - 0.52 : 1.62;

  // ── Base Capacitor Drums & Braided Power Conduits ──────────────────────────
  const capCount = tier === 1 ? 3 : 4;
  const capAngleOff = tier === 1 ? Math.PI / 3 : 0;
  const drumR = tier === 3 ? 0.91 : 0.90;
  for (let i = 0; i < capCount; i++) {
    const a = (i / capCount) * Math.PI * 2 + capAngleOff;
    const capG = new THREE.Group();
    capG.rotation.y = a;

    const capH = tier === 3 ? 1.24 : tier === 2 ? 0.96 : 0.78;
    const capR = tier === 3 ? 0.20 : tier === 2 ? 0.19 : 0.17;
    const drumPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(capR * 1.12, 0.0),
      new THREE.Vector2(capR * 1.12, 0.10),
      new THREE.Vector2(capR, 0.16),
      new THREE.Vector2(capR, capH - 0.14),
      new THREE.Vector2(capR * 1.08, capH - 0.08),
      new THREE.Vector2(capR * 0.72, capH),
      new THREE.Vector2(0.0, capH),
    ];
    const drum = makeMesh(new THREE.LatheGeometry(drumPts, 14), steelMat, true, true);
    drum.position.set(drumR, 0.22, 0);
    capG.add(drum);

    // Copper cooling bands & glowing charge strip
    for (const bandFrac of [0.35, 0.68]) {
      const band = makeMesh(new THREE.TorusGeometry(capR * 1.04, 0.022, 6, 16), pal.copperMat, false, false);
      band.rotation.x = Math.PI / 2;
      band.position.set(drumR, 0.22 + capH * bandFrac, 0);
      capG.add(band);
    }

    const chargeStrip = makeMesh(
      new THREE.BoxGeometry(0.04, capH * 0.56, 0.06),
      tier >= 2 ? accentMat : pal.opticGlassMat,
      false,
      false
    );
    chargeStrip.position.set(drumR + capR * 1.02, 0.22 + capH * 0.5, 0);
    capG.add(chargeStrip);

    // Curved braided copper power conduit feeding into the outer coil bus (outside ceramic sheds)
    const drumTopY = 0.22 + capH;
    const yJoin = Math.min(drumTopY - 0.10, hTop - 0.12);
    const rJoin = coilRadiusAt(yJoin) + 0.01;
    const condCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(drumR, drumTopY - 0.04, 0),
      new THREE.Vector3(drumR - 0.04, drumTopY + 0.14, 0.04),
      new THREE.Vector3((drumR + rJoin) * 0.52, drumTopY + 0.10, 0.02),
      new THREE.Vector3(rJoin, yJoin, 0),
    ]);
    const conduit = makeMesh(new THREE.TubeGeometry(condCurve, 12, 0.032, 7, false), pal.copperMat, true, false);
    capG.add(conduit);

    const clamp = makeMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.07, 8), darkMetal, false, false);
    clamp.position.set(rJoin + 0.01, yJoin, 0);
    clamp.rotation.z = Math.PI / 2;
    capG.add(clamp);

    root.add(capG);
  }

  // ── Lathe-Turned Ribbed Ceramic HV Insulator Column (static on `root`) ─────
  const colPts: THREE.Vector2[] = [
    new THREE.Vector2(0.48, 0.48),
    new THREE.Vector2(0.44, 0.58),
    new THREE.Vector2(0.30, 0.72),
  ];
  for (let i = 0; i < discCount; i++) {
    const t = i / (discCount - 1);
    const coreR = THREE.MathUtils.lerp(coreBotR, coreTopR, t);
    const skirtR = THREE.MathUtils.lerp(skirtBotR, skirtTopR, t);
    const y0 = startY + i * stepY;
    colPts.push(new THREE.Vector2(coreR, y0));
    colPts.push(new THREE.Vector2(skirtR, y0 + stepY * 0.28));
    colPts.push(new THREE.Vector2(skirtR * 0.92, y0 + stepY * 0.46));
    colPts.push(new THREE.Vector2(coreR * 0.96, y0 + stepY * 0.62));
  }
  colPts.push(new THREE.Vector2(0.20, spireTopY - 0.18));
  colPts.push(new THREE.Vector2(0.34, spireTopY - 0.10));
  const insulatorCol = makeMesh(new THREE.LatheGeometry(colPts, 18), pal.ceramicMat, true, true);
  root.add(insulatorCol);

  // Dark metallic core rings tucked between insulator discs for contrast
  for (let i = 0; i < discCount - 1; i++) {
    const t = i / (discCount - 1);
    const yMid = startY + (i + 0.78) * stepY;
    const collarR = THREE.MathUtils.lerp(0.28, 0.18, t);
    const collar = makeMesh(new THREE.TorusGeometry(collarR, 0.032, 6, 16), darkMetal, false, false);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = yMid;
    root.add(collar);
  }

  // ── External Copper Induction Coil Cage (clear of every ceramic shed) ──────
  const helixPts: THREE.Vector3[] = [];
  const turns = tier === 3 ? 6.0 : tier === 2 ? 4.5 : 2.5;
  const hSegs = Math.round(turns * 24);
  for (let i = 0; i <= hSegs; i++) {
    const t = i / hSegs;
    const ang = t * turns * Math.PI * 2;
    const y = THREE.MathUtils.lerp(hBot, hTop, t);
    const rad = coilRadiusAt(y);
    helixPts.push(new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
  }
  const helixGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), hSegs, coilTubeR, 8, false);
  root.add(makeMesh(helixGeo, pal.copperMat, true, false));

  // Bottom and top collector rings cap the helix ends cleanly
  for (const ringY of [hBot, hTop]) {
    const ring = makeMesh(new THREE.TorusGeometry(coilRadiusAt(ringY), coilTubeR * 1.12, 8, 24), darkMetal, false, false);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ringY;
    root.add(ring);
  }

  // Slim standoff rails holding the external copper coil cage off the plinth
  for (let i = 0; i < capCount; i++) {
    const a = (i / capCount) * Math.PI * 2 + capAngleOff;
    const railG = new THREE.Group();
    railG.rotation.y = a;

    const railPts = [
      new THREE.Vector3(coilRadiusAt(hBot) + 0.032, 0.44, 0),
      new THREE.Vector3(coilRadiusAt(hBot) + 0.022, hBot, 0),
      new THREE.Vector3(coilRadiusAt((hBot + hTop) * 0.5) + 0.022, (hBot + hTop) * 0.5, 0),
      new THREE.Vector3(coilRadiusAt(hTop) + 0.022, hTop, 0),
    ];
    if (tier >= 2) {
      railPts.push(new THREE.Vector3(0.48, spireTopY - 0.12, 0));
    }
    const rail = makeMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 14, 0.020, 6, false), darkMetal, true, false);
    railG.add(rail);

    if (tier === 1) {
      const cap = makeMesh(new THREE.SphereGeometry(0.032, 7, 7), pal.copperMat, false, false);
      cap.position.set(coilRadiusAt(hTop) + 0.022, hTop + 0.01, 0);
      railG.add(cap);
    }

    root.add(railG);
  }

  // ── Crowned Metallic Tesla Torus Dome (stops cleanly below gimbal sphere!) ──
  const domePts = [
    new THREE.Vector2(0.24, spireTopY - 0.14),
    new THREE.Vector2(0.56, spireTopY - 0.12),
    new THREE.Vector2(0.68, spireTopY - 0.02),
    new THREE.Vector2(0.66, spireTopY + 0.10),
    new THREE.Vector2(0.52, spireTopY + 0.19),
    new THREE.Vector2(0.28, domeTopY),
    new THREE.Vector2(0.0, domeTopY),
  ];
  const crownDome = makeMesh(new THREE.LatheGeometry(domePts, 24), steelMat, true, true);
  root.add(crownDome);

  const crownAccent = makeMesh(new THREE.TorusGeometry(0.62, 0.026, 7, 24), accentMat, false, false);
  crownAccent.rotation.x = Math.PI / 2;
  crownAccent.position.y = spireTopY + 0.04;
  root.add(crownAccent);

  // ── Tier 2: 3 Splayed Curved Lightning-Arrestor Dipole Horns ───────────────
  if (tier === 2) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const hornG = new THREE.Group();
      hornG.rotation.y = a;

      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.48, spireTopY - 0.08, 0),
        new THREE.Vector3(0.80, spireTopY - 0.20, 0),
        new THREE.Vector3(1.06, spireTopY - 0.02, 0),
        new THREE.Vector3(0.95, spireTopY + 0.16, 0),
      ]);
      hornG.add(makeMesh(new THREE.TubeGeometry(hornCurve, 14, 0.044, 7, false), darkMetal, true, false));

      const tip = makeMesh(new THREE.ConeGeometry(0.055, 0.20, 8), pal.chromeMat, false, false);
      tip.position.set(0.92, spireTopY + 0.22, 0);
      tip.rotation.z = 0.42;
      hornG.add(tip);

      const collar = makeMesh(new THREE.TorusGeometry(0.072, 0.02, 6, 12), pal.copperMat, false, false);
      collar.position.set(0.82, spireTopY - 0.19, 0);
      collar.rotation.y = Math.PI / 2;
      collar.rotation.x = 0.2;
      hornG.add(collar);

      root.add(hornG);
    }
  }

  // ── Tier 3: 4 Arched Cathedral Buttress Ribs & Crown Prongs ────────────────
  if (tier === 3) {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const ribG = new THREE.Group();
      ribG.rotation.y = a;

      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.16, 0.24, 0),
        new THREE.Vector3(1.10, 1.18, 0),
        new THREE.Vector3(0.84, 2.25, 0),
        new THREE.Vector3(0.56, spireTopY - 0.38, 0),
        new THREE.Vector3(0.42, spireTopY - 0.10, 0),
      ]);
      ribG.add(makeMesh(new THREE.TubeGeometry(ribCurve, 18, 0.068, 7, false), pal.armorMat, true, true));

      // Glowing conductive spine embedded along buttress mid-section
      const spineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.06, 0.85, 0),
        new THREE.Vector3(0.92, 1.85, 0),
        new THREE.Vector3(0.68, spireTopY - 0.62, 0),
      ]);
      ribG.add(makeMesh(new THREE.TubeGeometry(spineCurve, 12, 0.022, 6, false), accentMat, false, false));

      // High-voltage crown prong stopping well below gimbal clearance sphere
      const prongCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.58, spireTopY - 0.02, 0),
        new THREE.Vector3(0.94, spireTopY + 0.02, 0),
        new THREE.Vector3(1.08, spireTopY + 0.14, 0),
      ]);
      ribG.add(makeMesh(new THREE.TubeGeometry(prongCurve, 10, 0.04, 6, false), pal.chromeMat, true, false));

      const prongTip = makeMesh(new THREE.SphereGeometry(0.055, 8, 8), pal.opticGlassMat, false, false);
      prongTip.position.set(1.08, spireTopY + 0.14, 0);
      ribG.add(prongTip);

      root.add(ribG);
    }
  }

  // ── Plasma Spark Orb (`head`, centered at orbY) & Free-Floating Orbital Gimbal Rings ──
  const orbRadius = tier === 3 ? 0.34 : tier === 2 ? 0.29 : 0.25;
  head.position.set(0, orbY, 0);

  const orbNucleus = new THREE.Mesh(
    new THREE.IcosahedronGeometry(orbRadius * 0.62, 1),
    new THREE.MeshBasicMaterial({
      color: 0xe8fdff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  head.add(orbNucleus);

  const orbCore = makeMesh(new THREE.IcosahedronGeometry(orbRadius, 1), pal.opticGlassMat, false, false);
  head.add(orbCore);

  const orbShell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(orbRadius * 1.44, 1),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: tier >= 2 ? 0.42 : 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      wireframe: true,
    })
  );
  head.add(orbShell);

  const orbCorona = new THREE.Mesh(
    new THREE.IcosahedronGeometry(orbRadius * 1.24, 1),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  head.add(orbCorona);

  // Guaranteed clearance check: orbY - maxRingOuterR > domeTopY
  const gimbalSpecs =
    tier === 3
      ? [
          { r: 0.52, tube: 0.032, tiltX: Math.PI / 3, tiltZ: 0.2 },
          { r: 0.72, tube: 0.030, tiltX: -Math.PI / 4, tiltZ: 0.5 },
          { r: 0.90, tube: 0.028, tiltX: Math.PI / 2, tiltZ: -0.35 },
        ]
      : tier === 2
      ? [
          { r: 0.54, tube: 0.030, tiltX: Math.PI / 3, tiltZ: 0.25 },
          { r: 0.72, tube: 0.028, tiltX: -Math.PI / 4, tiltZ: -0.4 },
        ]
      : [{ r: 0.56, tube: 0.032, tiltX: Math.PI / 3, tiltZ: 0.2 }];

  for (let i = 0; i < gimbalSpecs.length; i++) {
    const spec = gimbalSpecs[i];
    const g = new THREE.Group();
    g.position.set(0, orbY, 0);
    g.rotation.set(spec.tiltX, i * 0.9, spec.tiltZ);

    const ring = makeMesh(
      new THREE.TorusGeometry(spec.r, spec.tube, 8, 28),
      i % 2 === 0 ? accentMat : pal.chromeMat,
      false,
      false
    );
    g.add(ring);

    // Micro electrode nodules along orbital ring
    for (let n = 0; n < 3; n++) {
      const na = (n / 3) * Math.PI * 2;
      const nod = makeMesh(new THREE.SphereGeometry(spec.tube * 1.45, 7, 7), accentMat, false, false);
      nod.position.set(Math.cos(na) * spec.r, Math.sin(na) * spec.r, 0);
      g.add(nod);
    }

    root.add(g);
    haloRings.push(g);
  }

  muzzlePoint.position.set(0, orbY, 0);
  root.add(head);
  root.add(muzzlePoint);
}

// ═════════════════════════════════════════════════════════════════════════════
// 3. CRYO SLOW VENT: Cryogenic Containment Obelisk & LN2 Mist Emitter
//    Footprint <= ±1.5; haloRings rotate around Y ONLY.
// ═════════════════════════════════════════════════════════════════════════════
export function buildCryoRig(
  root: THREE.Group,
  head: THREE.Group,
  muzzlePoint: THREE.Object3D,
  haloRings: THREE.Object3D[],
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  steelMat: THREE.MeshStandardMaterial,
  darkMetal: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  accentHex: number
): void {
  const pal = createFloorRigPalette(tier, tex, accentHex);
  const frostTankMat = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0xd2e9f5 : 0xc4dbe8,
    roughness: 0.34,
    metalness: 0.52,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    map: tex.frostCrystal.map,
    normalMap: tex.frostCrystal.normalMap,
    color: 0xbaf5ff,
    emissive: 0x24d2ff,
    emissiveIntensity: 0.85 + (tier - 1) * 0.16,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.92,
  });
  const sightGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x72f6ff,
    emissive: 0x3ae2ff,
    emissiveIntensity: 1.15,
    roughness: 0.1,
    metalness: 0.05,
    clearcoat: 1.0,
  });

  // ── Octagonal Insulated Frost Deck Plinth (y = 0 .. 0.36, r <= 1.38) ───────
  const plinthPts = [
    new THREE.Vector2(1.36, 0.0),
    new THREE.Vector2(1.36, 0.14),
    new THREE.Vector2(1.26, 0.28),
    new THREE.Vector2(1.16, 0.36),
    new THREE.Vector2(0.0, 0.36),
  ];
  const plinth = makeMesh(new THREE.LatheGeometry(plinthPts, 8), pal.gunmetalMat, true, true);
  root.add(plinth);

  // Subtle recessed coolant diffuser glow ring on plinth top
  const diffuserRing = makeMesh(
    new THREE.TorusGeometry(tier === 3 ? 1.10 : 0.98, tier === 3 ? 0.048 : 0.032, 7, 24),
    accentMat,
    false,
    false
  );
  diffuserRing.rotation.x = Math.PI / 2;
  diffuserRing.position.y = 0.35;
  root.add(diffuserRing);

  // 8 bolted flange clamps around deck rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const clamp = makeMesh(new THREE.BoxGeometry(0.18, 0.18, 0.20), steelMat, true, true);
    clamp.position.set(Math.cos(a) * 1.24, 0.24, Math.sin(a) * 1.24);
    clamp.rotation.y = -a;
    root.add(clamp);
  }

  // ── Central Stepped Cryostat Turret Chamber ────────────────────────────────
  const chamberTop = tier === 3 ? 2.48 : tier === 2 ? 2.24 : 2.02;
  const corePts = [
    new THREE.Vector2(0.68, 0.34),
    new THREE.Vector2(0.66, 0.56),
    new THREE.Vector2(0.54, 0.72),
    new THREE.Vector2(0.54, 1.38),
    new THREE.Vector2(0.66, 1.56),
    new THREE.Vector2(0.64, chamberTop - 0.24),
    new THREE.Vector2(0.46, chamberTop - 0.08),
    new THREE.Vector2(0.54, chamberTop),
    new THREE.Vector2(0.36, chamberTop + 0.06),
  ];
  const coreChamber = makeMesh(new THREE.LatheGeometry(corePts, 16), darkMetal, true, true);
  root.add(coreChamber);

  // Radial mist-emitter louver crown around upper chamber
  const louverCount = tier === 3 ? 12 : tier === 2 ? 8 : 6;
  const ventY = chamberTop - 0.36;
  for (let i = 0; i < louverCount; i++) {
    const a = (i / louverCount) * Math.PI * 2;
    const g = new THREE.Group();
    g.rotation.y = a;

    const nozzle = makeMesh(new THREE.BoxGeometry(0.24, tier >= 2 ? 0.28 : 0.18, 0.16), steelMat, true, true);
    nozzle.position.set(0.64, ventY, 0);
    nozzle.rotation.z = tier >= 2 ? -0.32 : -0.18;
    g.add(nozzle);

    const slotGlow = makeMesh(new THREE.BoxGeometry(0.06, 0.14, 0.10), sightGlassMat, false, false);
    slotGlow.position.set(0.71, ventY - 0.02, 0);
    g.add(slotGlow);

    root.add(g);
  }

  // Frosted chrome upper collar cradling the crystal spire
  const collar = makeMesh(new THREE.TorusGeometry(0.46, 0.045, 8, 20), pal.chromeMat, false, false);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = chamberTop + 0.02;
  root.add(collar);

  // ── Symmetric LN2 Pressure Vessels, Cradles & Copper Manifolds ─────────────
  const tankCount = tier === 3 ? 6 : tier === 2 ? 4 : 3;
  const tankR = tier === 3 ? 0.19 : tier === 2 ? 0.22 : 0.25;
  const tankH = tier === 3 ? 1.56 : tier === 2 ? 1.38 : 1.24;
  const tankDist = tier === 3 ? 0.90 : tier === 2 ? 0.86 : 0.82;

  const tankPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(tankR * 0.68, 0.02),
    new THREE.Vector2(tankR, 0.14),
    new THREE.Vector2(tankR, tankH - 0.16),
    new THREE.Vector2(tankR * 0.82, tankH - 0.05),
    new THREE.Vector2(tankR * 0.44, tankH),
    new THREE.Vector2(0.0, tankH),
  ];
  const tankGeo = new THREE.LatheGeometry(tankPts, 14);
  const bandGeo = new THREE.TorusGeometry(tankR * 1.03, 0.022, 6, 16);
  const valveGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.16, 8);

  for (let i = 0; i < tankCount; i++) {
    const a = (i / tankCount) * Math.PI * 2;
    const tG = new THREE.Group();
    tG.rotation.y = a;

    const tank = makeMesh(tankGeo, frostTankMat, true, true);
    tank.position.set(tankDist, 0.34, 0);
    tG.add(tank);

    // Steel cradle strap bands
    for (const bf of [0.24, 0.56, 0.82]) {
      const band = makeMesh(bandGeo, steelMat, false, false);
      band.rotation.x = Math.PI / 2;
      band.position.set(tankDist, 0.34 + tankH * bf, 0);
      tG.add(band);
    }

    // Top pressure relief valve cap
    const valve = makeMesh(valveGeo, pal.chromeMat, false, false);
    valve.position.set(tankDist, 0.34 + tankH + 0.07, 0);
    tG.add(valve);

    // T2+: Vertical cyan liquid-level sight glass bezel on outer tank wall
    if (tier >= 2) {
      const bezel = makeMesh(new THREE.BoxGeometry(0.06, tankH * 0.56, 0.10), darkMetal, false, false);
      bezel.position.set(tankDist + tankR * 0.96, 0.34 + tankH * 0.5, 0);
      tG.add(bezel);
      const glass = makeMesh(new THREE.BoxGeometry(0.04, tankH * 0.48, 0.056), sightGlassMat, false, false);
      glass.position.set(tankDist + tankR * 1.02, 0.34 + tankH * 0.5, 0);
      tG.add(glass);
    }

    // Frosted copper manifold pipe from tank valve arcing into core chamber
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tankDist, 0.34 + tankH + 0.11, 0),
      new THREE.Vector3(tankDist * 0.88, 0.34 + tankH + 0.24, 0),
      new THREE.Vector3(0.62, 0.34 + tankH + 0.08, 0),
      new THREE.Vector3(0.50, 0.34 + tankH - 0.12, 0),
    ]);
    tG.add(makeMesh(new THREE.TubeGeometry(pipeCurve, 12, 0.032, 7, false), pal.copperMat, true, false));

    // Steel cradle bracket linking tank waist to core column
    const strut = makeMesh(new THREE.BoxGeometry(0.32, 0.08, 0.14), pal.gunmetalMat, true, true);
    strut.position.set(tankDist - 0.22, 0.34 + tankH * 0.42, 0);
    tG.add(strut);

    // T3: Twin-tiered outer high-pressure booster canisters
    if (tier === 3) {
      const booster = makeMesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.68, 10),
        pal.armorMat,
        true,
        true
      );
      booster.position.set(tankDist + 0.24, 0.68, 0);
      tG.add(booster);
      const bCap = makeMesh(new THREE.SphereGeometry(0.11, 10, 6), pal.chromeMat, false, false);
      bCap.position.set(tankDist + 0.24, 1.02, 0);
      tG.add(bCap);
    }

    root.add(tG);
  }

  // ── Tier 2+: Twin Frosted Heat-Exchanger Radiator Fin Banks ────────────────
  if (tier >= 2) {
    const bankCount = tier === 3 ? 4 : 2;
    for (let b = 0; b < bankCount; b++) {
      const a = (b / bankCount) * Math.PI * 2 + Math.PI / 4;
      const finG = new THREE.Group();
      finG.rotation.y = a;
      for (let f = -2; f <= 2; f++) {
        const fin = makeMesh(new THREE.BoxGeometry(0.24, 0.68, 0.024), pal.chromeMat, true, false);
        fin.position.set(0.84, 0.88, f * 0.068);
        finG.add(fin);
      }
      root.add(finG);
    }
  }

  // ── Tier 3: 4 Sweeping Arched Cryostat Support Buttress Struts ─────────────
  if (tier === 3) {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const archG = new THREE.Group();
      archG.rotation.y = a;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.22, 0.34, 0),
        new THREE.Vector3(1.18, 1.28, 0),
        new THREE.Vector3(0.92, 2.24, 0),
        new THREE.Vector3(0.56, chamberTop + 0.28, 0),
      ]);
      archG.add(makeMesh(new THREE.TubeGeometry(curve, 16, 0.052, 7, false), pal.armorMat, true, true));
      root.add(archG);
    }
  }

  // ── Apex Faceted Frost Crystal Spire & Orbiting Shards (`haloRings`, Y-only)
  const crystalY = chamberTop + 0.66;
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(0, crystalY, 0);

  const mainCrystal = makeMesh(
    new THREE.OctahedronGeometry(tier === 3 ? 0.56 : tier === 2 ? 0.48 : 0.42, 0),
    crystalMat,
    true,
    false
  );
  mainCrystal.scale.set(0.76, tier === 3 ? 1.62 : 1.48, 0.76);
  crystalGroup.add(mainCrystal);

  if (tier === 3) {
    // Inner glowing nucleus shard + base facet spikes
    const innerCore = makeMesh(new THREE.OctahedronGeometry(0.24, 0), sightGlassMat, false, false);
    innerCore.scale.set(0.7, 1.35, 0.7);
    crystalGroup.add(innerCore);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const sub = makeMesh(new THREE.OctahedronGeometry(0.22, 0), crystalMat, false, false);
      sub.scale.set(0.55, 1.25, 0.55);
      sub.position.set(Math.cos(a) * 0.24, -0.18, Math.sin(a) * 0.24);
      sub.rotation.z = Math.cos(a) * 0.36;
      sub.rotation.x = Math.sin(a) * 0.36;
      crystalGroup.add(sub);
    }
  }

  root.add(crystalGroup);
  haloRings.push(crystalGroup);

  // Orbiting frost prism shard ring for T2 & T3
  if (tier >= 2) {
    const orbitGroup = new THREE.Group();
    orbitGroup.position.set(0, crystalY - 0.08, 0);
    const shardCount = tier === 3 ? 4 : 6;
    const orbitR = tier === 3 ? 0.86 : 0.74;

    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const shard = makeMesh(
        new THREE.OctahedronGeometry(tier === 3 ? 0.16 : 0.11, 0),
        crystalMat,
        false,
        false
      );
      shard.scale.set(0.65, 1.85, 0.65);
      shard.position.set(Math.cos(a) * orbitR, Math.sin(a * 2) * 0.08, Math.sin(a) * orbitR);
      shard.rotation.z = 0.24;
      orbitGroup.add(shard);
    }

    if (tier === 3) {
      const containmentRing = makeMesh(new THREE.TorusGeometry(0.86, 0.022, 6, 28), accentMat, false, false);
      containmentRing.rotation.x = Math.PI / 2;
      orbitGroup.add(containmentRing);
    }

    root.add(orbitGroup);
    haloRings.push(orbitGroup);
  }

  root.add(head);
  muzzlePoint.position.set(0, 1.85, 0);
  root.add(muzzlePoint);
}

// ═════════════════════════════════════════════════════════════════════════════
// 4. RAIL OBELISK: Full Articulated Twin-Rail Electromagnetic Gauss Cannon
//    Matches sentry gimbal quality: yaw C-yoke, pitchPivot, recoilGroup, flash.
//    NOTE: haloRings rotate around Y ONLY, so only horizontal pedestal halo!
// ═════════════════════════════════════════════════════════════════════════════
export function buildRailRig(
  root: THREE.Group,
  head: THREE.Group,
  muzzlePoint: THREE.Object3D,
  haloRings: THREE.Object3D[],
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  steelMat: THREE.MeshStandardMaterial,
  darkMetal: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  accentHex: number
): {
  pitchPivot: THREE.Group;
  recoilGroup: THREE.Group;
  muzzleFlash: THREE.Group;
} {
  const pal = createFloorRigPalette(tier, tex, accentHex);

  // ── 1. Anchored Heavy Quad-Outrigger Pedestal (static `root`, r <= 1.44) ──
  const plinthBot = makeMesh(new THREE.CylinderGeometry(0.92, 1.08, 0.20, 8), darkMetal, true, true);
  plinthBot.rotation.y = Math.PI / 8;
  plinthBot.position.y = 0.10;
  root.add(plinthBot);

  const plinthTop = makeMesh(new THREE.CylinderGeometry(0.72, 0.84, 0.18, 16), steelMat, true, true);
  plinthTop.position.y = 0.29;
  root.add(plinthTop);

  const legShape = new THREE.Shape();
  legShape.moveTo(0.0, 0.0);
  legShape.lineTo(0.66, -0.24);
  legShape.lineTo(0.66, -0.36);
  legShape.lineTo(0.24, -0.26);
  legShape.lineTo(0.0, -0.28);
  legShape.closePath();
  const legGeo = extrudeCentered(legShape, 0.18, 0.025, 0.02, 2);

  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const legG = new THREE.Group();
    legG.rotation.y = a;

    const strut = makeMesh(legGeo, pal.armorMat, true, true);
    strut.position.set(0.52, 0.46, 0);
    legG.add(strut);

    const pad = makeMesh(new THREE.CylinderGeometry(0.21, 0.27, 0.09, 10), pal.rubberMat, true, true);
    pad.position.set(1.14, 0.045, 0);
    legG.add(pad);

    const padCap = makeMesh(new THREE.CylinderGeometry(0.14, 0.17, 0.08, 8), steelMat, true, true);
    padCap.position.set(1.14, 0.11, 0);
    legG.add(padCap);

    const piston = makeMesh(new THREE.CylinderGeometry(0.048, 0.054, 0.34, 8), darkMetal, true, false);
    piston.position.set(0.76, 0.44, 0);
    piston.rotation.z = 0.88;
    legG.add(piston);
    const rod = makeMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.26, 8), pal.chromeMat, false, false);
    rod.position.set(0.98, 0.27, 0);
    rod.rotation.z = 0.88;
    legG.add(rod);

    const bolt = makeMesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 6), pal.chromeMat, false, false);
    bolt.position.set(1.22, 0.10, 0);
    legG.add(bolt);

    const copperBus = makeMesh(new THREE.BoxGeometry(0.46, 0.04, 0.05), pal.copperMat, false, false);
    copperBus.position.set(0.84, 0.20, 0);
    copperBus.rotation.z = -0.34;
    legG.add(copperBus);

    root.add(legG);
  }

  // Sculpted waisted high-torque slewing pedestal via LatheGeometry
  const pedPts = [
    new THREE.Vector2(0.66, 0.38),
    new THREE.Vector2(0.66, 0.48),
    new THREE.Vector2(0.52, 0.56),
    new THREE.Vector2(0.42, 0.78),
    new THREE.Vector2(0.41, 1.08),
    new THREE.Vector2(0.50, 1.24),
    new THREE.Vector2(0.64, 1.34),
    new THREE.Vector2(0.68, 1.42),
    new THREE.Vector2(0.62, 1.48),
  ];
  root.add(makeMesh(new THREE.LatheGeometry(pedPts, 20), pal.gunmetalMat, true, true));

  const raceRing = makeMesh(new THREE.TorusGeometry(0.66, 0.032, 8, 28), accentMat, false, false);
  raceRing.rotation.x = Math.PI / 2;
  raceRing.position.y = 1.38;
  root.add(raceRing);

  const toothGeo = new THREE.BoxGeometry(0.085, 0.075, 0.085);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const tooth = makeMesh(toothGeo, steelMat, false, false);
    tooth.position.set(Math.cos(a) * 0.64, 1.29, Math.sin(a) * 0.64);
    tooth.rotation.y = -a;
    root.add(tooth);
  }

  const gussetShape = new THREE.Shape();
  gussetShape.moveTo(0, 0);
  gussetShape.lineTo(0.24, 0);
  gussetShape.lineTo(0.11, 0.74);
  gussetShape.lineTo(0, 0.74);
  gussetShape.closePath();
  const gussetGeo = extrudeCentered(gussetShape, 0.07, 0.015, 0.012, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const g = makeMesh(gussetGeo, pal.armorMat, true, true);
    g.position.set(Math.cos(a) * 0.38, 0.48, Math.sin(a) * 0.38);
    g.rotation.y = -a;
    root.add(g);
  }

  // Twin curved braided power cables feeding up into the yaw hub
  for (const s of [-1, 1]) {
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.66, 0.38, -0.24),
      new THREE.Vector3(s * 0.78, 0.74, -0.34),
      new THREE.Vector3(s * 0.64, 1.12, -0.22),
      new THREE.Vector3(s * 0.54, 1.38, -0.10),
    ]);
    root.add(makeMesh(new THREE.TubeGeometry(cableCurve, 14, 0.042, 7, false), pal.rubberMat, true, false));
  }

  // Tier 3 ONLY: horizontal Y-axis pedestal power halo (rotates safely around Y!)
  if (tier === 3) {
    const pedHaloG = new THREE.Group();
    pedHaloG.position.set(0, 0.76, 0);
    const haloRing = makeMesh(new THREE.TorusGeometry(0.92, 0.036, 8, 28), accentMat, false, false);
    haloRing.rotation.x = Math.PI / 2;
    pedHaloG.add(haloRing);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const node = makeMesh(new THREE.BoxGeometry(0.10, 0.06, 0.08), pal.chromeMat, false, false);
      node.position.set(Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92);
      node.rotation.y = -a;
      pedHaloG.add(node);
    }
    root.add(pedHaloG);
    haloRings.push(pedHaloG);
  }

  // ── 2. Sculpted Yaw C-Yoke Gimbal (`head`, rotates around Y) ───────────────
  head.position.set(0, 1.48, 0);

  const hub = makeMesh(new THREE.CylinderGeometry(0.74, 0.72, 0.18, 20), steelMat, true, true);
  hub.position.y = 0.09;
  head.add(hub);

  const yokeShape = new THREE.Shape();
  yokeShape.moveTo(-0.42, 0.08);
  yokeShape.lineTo(0.32, 0.08);
  yokeShape.lineTo(0.26, 0.28);
  yokeShape.quadraticCurveTo(0.22, 0.62, 0.15, 0.78);
  yokeShape.absarc(0, 0.72, 0.18, 0.28, Math.PI - 0.18, false);
  yokeShape.quadraticCurveTo(-0.26, 0.58, -0.38, 0.30);
  yokeShape.closePath();
  const yokeGeo = extrudeSideProfile(yokeShape, 0.14, 0.028, 0.024, 2);

  const drumGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.15, 14);
  drumGeo.rotateZ(Math.PI / 2);
  const capGeo = new THREE.CylinderGeometry(0.105, 0.125, 0.075, 10);
  capGeo.rotateZ(Math.PI / 2);

  for (const s of [-1, 1]) {
    const cheek = makeMesh(yokeGeo, pal.armorMat, true, true);
    cheek.position.x = s * 0.64; // inner face around ±0.57
    head.add(cheek);

    const drum = makeMesh(drumGeo, pal.gunmetalMat, true, true);
    drum.position.set(s * 0.77, 0.72, 0);
    head.add(drum);

    const cap = makeMesh(capGeo, pal.chromeMat, false, false);
    cap.position.set(s * 0.85, 0.72, 0);
    head.add(cap);

    const led = makeMesh(new THREE.TorusGeometry(0.14, 0.015, 6, 16), accentMat, false, false);
    led.rotation.y = Math.PI / 2;
    led.position.set(s * 0.84, 0.72, 0);
    head.add(led);

    if (tier >= 2) {
      // Shoulder capacitor canister
      const can = makeMesh(
        new THREE.CylinderGeometry(0.095, 0.095, 0.42, 12),
        tier === 3 ? pal.copperMat : steelMat,
        true,
        true
      );
      can.position.set(s * 0.76, 0.32, -0.26);
      can.rotation.x = 0.24;
      head.add(can);
    }

    if (tier === 3) {
      // Swept dorsal stabilizer winglet on rear yoke
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.lineTo(0.46, 0.18);
      wingShape.lineTo(0.42, 0.34);
      wingShape.lineTo(0.0, 0.14);
      wingShape.closePath();
      const wingGeo = extrudeCentered(wingShape, 0.048, 0.012, 0.01, 1);
      const wing = makeMesh(wingGeo, pal.armorMat, true, true);
      wing.position.set(s * 0.56, 0.48, -0.46);
      wing.rotation.y = s * -0.45;
      wing.rotation.z = s * 0.28;
      head.add(wing);
    }
  }

  // Rear counterweight capacitor reactor pack
  const packShape = new THREE.Shape();
  packShape.moveTo(-0.52, 0);
  packShape.lineTo(0.52, 0);
  packShape.lineTo(0.44, 0.40);
  packShape.lineTo(-0.44, 0.40);
  packShape.closePath();
  const pack = makeMesh(extrudeCentered(packShape, 0.42, 0.03, 0.025, 2), pal.gunmetalMat, true, true);
  pack.position.set(0, 0.16, -0.42);
  head.add(pack);

  for (let i = -2; i <= 2; i++) {
    const fin = makeMesh(new THREE.BoxGeometry(0.036, 0.28, 0.10), steelMat, false, false);
    fin.position.set(i * 0.13, 0.36, -0.64);
    head.add(fin);
  }
  const chargeBar = makeMesh(new THREE.BoxGeometry(0.56, 0.06, 0.042), accentMat, false, false);
  chargeBar.position.set(0, 0.48, -0.62);
  head.add(chargeBar);

  if (tier === 3) {
    // Twin-bank rear fusion reactor pods flanking the counterweight pack, clear of the
    // pitching receiver (|x| <= 0.29) and breech collar (|x| <= 0.26) across all elevations
    for (const s of [-1, 1]) {
      const podX = s * 0.48;
      const podY = 0.34;
      const pod = makeMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 12), pal.armorMat, true, true);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(podX, podY, -0.60);
      head.add(pod);
      const podCore = makeMesh(new THREE.CylinderGeometry(0.092, 0.092, 0.024, 12), pal.boreDarkMat, false, false);
      podCore.rotation.x = Math.PI / 2;
      podCore.position.set(podX, podY, -0.782);
      head.add(podCore);
      const glowRing = makeMesh(new THREE.TorusGeometry(0.112, 0.020, 6, 16), accentMat, false, false);
      glowRing.position.set(podX, podY, -0.79);
      head.add(glowRing);
    }
  }

  root.add(head);

  // ── 3. Articulated Pitch Cradle & Breech (`pitchPivot`, rotates around X) ─
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, 0.72, 0);
  head.add(pitchPivot);

  const recShape = new THREE.Shape();
  recShape.moveTo(-0.88, -0.14);
  recShape.lineTo(-0.72, -0.26);
  recShape.lineTo(0.46, -0.26);
  recShape.lineTo(0.66, -0.16);
  recShape.lineTo(0.68, 0.12);
  recShape.lineTo(0.52, 0.28);
  recShape.lineTo(-0.34, 0.32);
  recShape.lineTo(-0.68, 0.24);
  recShape.lineTo(-0.88, 0.06);
  recShape.closePath();
  const receiver = makeMesh(extrudeSideProfile(recShape, 0.50, 0.04, 0.032, 2), pal.gunmetalMat, true, true);
  pitchPivot.add(receiver);

  // Top beveled armor cowling carapace
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-0.60, 0.18);
  cowlShape.lineTo(0.48, 0.18);
  cowlShape.lineTo(0.60, 0.06);
  cowlShape.lineTo(0.54, 0.24);
  cowlShape.lineTo(0.28, 0.36);
  cowlShape.lineTo(-0.42, 0.38);
  cowlShape.lineTo(-0.66, 0.24);
  cowlShape.closePath();
  const cowl = makeMesh(extrudeSideProfile(cowlShape, 0.56, 0.03, 0.022, 2), pal.armorMat, true, true);
  cowl.position.y = 0.02;
  pitchPivot.add(cowl);

  // Rear circular ceramic high-voltage breech collar
  const breechPts = [
    new THREE.Vector2(0.10, 0.0),
    new THREE.Vector2(0.26, 0.0),
    new THREE.Vector2(0.26, 0.08),
    new THREE.Vector2(0.20, 0.14),
    new THREE.Vector2(0.24, 0.20),
    new THREE.Vector2(0.14, 0.24),
  ];
  const breechGeo = new THREE.LatheGeometry(breechPts, 16);
  breechGeo.rotateX(-Math.PI / 2);
  const breech = makeMesh(breechGeo, pal.ceramicMat, true, false);
  breech.position.set(0, 0.02, -0.86);
  pitchPivot.add(breech);

  // Dorsal cooling louver slats & magnetic bus strip
  for (let i = 0; i < 5; i++) {
    const vent = makeMesh(new THREE.BoxGeometry(0.36, 0.032, 0.075), darkMetal, false, false);
    vent.position.set(0, 0.41, -0.34 + i * 0.15);
    vent.rotation.x = 0.2;
    pitchPivot.add(vent);
  }
  const busStrip = makeMesh(new THREE.BoxGeometry(0.085, 0.03, 0.62), accentMat, false, false);
  busStrip.position.set(0, 0.41, 0.02);
  pitchPivot.add(busStrip);

  // Underslung twin hydraulic recoil damper rods
  for (const s of [-1, 1]) {
    const cyl = makeMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.80, 10), darkMetal, true, false);
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(s * 0.19, -0.28, 0.08);
    pitchPivot.add(cyl);

    const rod = makeMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.96, 8), pal.chromeMat, false, false);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(s * 0.19, -0.28, 0.28);
    pitchPivot.add(rod);
  }

  // Tier 2+: sculpted side induction capacitor pods clearing yoke inner face (±0.57)
  if (tier >= 2) {
    const podShape = new THREE.Shape();
    podShape.moveTo(-0.34, -0.10);
    podShape.lineTo(0.36, -0.10);
    podShape.lineTo(0.46, 0.02);
    podShape.lineTo(0.32, 0.14);
    podShape.lineTo(-0.30, 0.14);
    podShape.closePath();
    const podGeo = extrudeSideProfile(podShape, 0.15, 0.02, 0.018, 2);

    for (const s of [-1, 1]) {
      const pod = makeMesh(podGeo, steelMat, true, true);
      pod.position.set(s * 0.38, 0.02, 0.02);
      pitchPivot.add(pod);

      const podLed = makeMesh(new THREE.BoxGeometry(0.032, 0.055, 0.56), accentMat, false, false);
      podLed.position.set(s * 0.465, 0.02, 0.02);
      pitchPivot.add(podLed);
    }
  }

  // Tier 1-2: sleek cheek rangefinder; Tier 3: full dorsal optic rail-sighting scope pod
  if (tier < 3) {
    const scope = makeMesh(new THREE.BoxGeometry(0.18, 0.14, 0.44), darkMetal, true, false);
    scope.position.set(-0.34, 0.28, 0.22);
    pitchPivot.add(scope);
    const lens = makeMesh(new THREE.SphereGeometry(0.056, 10, 8), pal.opticGlassMat, false, false);
    lens.scale.set(1, 1, 0.4);
    lens.position.set(-0.34, 0.28, 0.44);
    pitchPivot.add(lens);
  } else {
    const mount = makeMesh(new THREE.BoxGeometry(0.22, 0.14, 0.52), steelMat, true, false);
    mount.position.set(0, 0.48, 0.06);
    pitchPivot.add(mount);
    const scopeCyl = makeMesh(new THREE.CylinderGeometry(0.11, 0.13, 0.62, 12), darkMetal, true, false);
    scopeCyl.rotation.x = Math.PI / 2;
    scopeCyl.position.set(0, 0.60, 0.14);
    pitchPivot.add(scopeCyl);
    const hood = makeMesh(new THREE.BoxGeometry(0.26, 0.05, 0.18), pal.armorMat, true, false);
    hood.position.set(0, 0.72, 0.38);
    hood.rotation.x = 0.14;
    pitchPivot.add(hood);
    const lens = makeMesh(new THREE.SphereGeometry(0.092, 12, 10), pal.opticGlassMat, false, false);
    lens.scale.set(1, 1, 0.38);
    lens.position.set(0, 0.60, 0.45);
    pitchPivot.add(lens);
  }

  // ── 4. Recoiling Twin-Rail Electromagnetic Accelerator (`recoilGroup`, -Z) ─
  const recoilGroup = new THREE.Group();
  recoilGroup.position.set(0, 0.02, 0);
  pitchPivot.add(recoilGroup);

  const collarPts = [
    new THREE.Vector2(0.16, 0.52),
    new THREE.Vector2(0.32, 0.54),
    new THREE.Vector2(0.34, 0.64),
    new THREE.Vector2(0.28, 0.80),
    new THREE.Vector2(0.24, 0.88),
    new THREE.Vector2(0.16, 0.88),
  ];
  const collarGeo = new THREE.LatheGeometry(collarPts, 18);
  collarGeo.rotateX(Math.PI / 2);
  recoilGroup.add(makeMesh(collarGeo, steelMat, true, true));

  const railLen = tier === 3 ? 3.16 : tier === 2 ? 2.68 : 2.22;
  const railStart = 0.54;
  const tipZ = railStart + railLen;

  // Sculpted dual parallel electromagnetic rail arms
  const armShape = new THREE.Shape();
  armShape.moveTo(0, -0.14);
  armShape.lineTo(railLen - 0.18, -0.12);
  armShape.lineTo(railLen, -0.05);
  armShape.lineTo(railLen, 0.09);
  armShape.lineTo(railLen - 0.24, 0.16);
  armShape.lineTo(0, 0.16);
  armShape.closePath();
  const armGeo = extrudeSideProfile(armShape, 0.18, 0.022, 0.018, 2);

  for (const s of [-1, 1]) {
    const railArm = makeMesh(armGeo, pal.armorMat, true, true);
    railArm.position.set(s * 0.26, 0, railStart);
    recoilGroup.add(railArm);

    // Inner exposed copper electromagnetic conductor bus facing core channel
    const conductor = makeMesh(
      new THREE.BoxGeometry(0.048, 0.11, railLen - 0.24),
      pal.copperMat,
      false,
      false
    );
    conductor.position.set(s * 0.145, 0.0, railStart + (railLen - 0.24) * 0.5 + 0.08);
    recoilGroup.add(conductor);

    // Outer recessed plasma bleed vent strip
    if (tier >= 2) {
      const ventStrip = makeMesh(
        new THREE.BoxGeometry(0.028, 0.05, railLen * 0.62),
        accentMat,
        false,
        false
      );
      ventStrip.position.set(s * 0.36, 0.02, railStart + railLen * 0.44);
      recoilGroup.add(ventStrip);
    }

    // Muzzle blast suppressor claw tine at tip
    const tine = makeMesh(new THREE.BoxGeometry(0.11, 0.075, tier === 3 ? 0.42 : 0.26), pal.chromeMat, true, false);
    tine.position.set(s * 0.29, 0.0, tipZ + (tier === 3 ? 0.10 : 0.04));
    tine.rotation.y = s * -0.14;
    recoilGroup.add(tine);
  }

  // Central recessed glowing plasma/magnetic core channel
  const coreChannel = makeMesh(
    new THREE.BoxGeometry(0.12, 0.085, railLen - 0.10),
    pal.opticGlassMat,
    false,
    false
  );
  coreChannel.position.set(0, 0, railStart + (railLen - 0.10) * 0.5 + 0.02);
  recoilGroup.add(coreChannel);

  // Structural yoke bridge clamps tying top & bottom of rails cleanly together
  const bridgePositions = tier === 3 ? [0.92, 1.66, 2.40] : tier === 2 ? [0.94, 1.68] : [0.96, 1.56];
  for (const bz of bridgePositions) {
    for (const sy of [-1, 1]) {
      const bridge = makeMesh(new THREE.BoxGeometry(0.56, 0.075, 0.16), darkMetal, true, true);
      bridge.position.set(0, sy * 0.18, bz);
      recoilGroup.add(bridge);
    }
  }

  // Tier 2+: Dorsal & Ventral magnetic shroud plates spanning rear section of rails
  if (tier >= 2) {
    const shroudLen = railLen * (tier === 3 ? 0.68 : 0.56);
    for (const sy of [-1, 1]) {
      const shroud = makeMesh(new THREE.BoxGeometry(0.42, 0.065, shroudLen), pal.gunmetalMat, true, true);
      shroud.position.set(0, sy * 0.21, railStart + shroudLen * 0.5 + 0.10);
      recoilGroup.add(shroud);
    }

    // Static magnetic accelerator coil frames (NEVER in haloRings, avoids Y-axis clipping!)
    // Elliptical loop cleanly clears the outer rail arms (+-0.372), vent strips (+-0.374),
    // bridges (+-0.28 x +-0.218), and top/bottom shrouds (+-0.21 x +-0.243) with uniform air gap.
    class RailCoilCurve extends THREE.Curve<THREE.Vector3> {
      constructor(private readonly rx: number, private readonly ry: number) {
        super();
      }
      override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
        const a = t * Math.PI * 2;
        return target.set(Math.cos(a) * this.rx, Math.sin(a) * this.ry, 0);
      }
    }
    const coilGeo = new THREE.TubeGeometry(new RailCoilCurve(0.52, 0.40), 32, 0.036, 8, true);
    const coilPositions = tier === 3 ? [1.66, 2.40] : [1.86];
    for (const cz of coilPositions) {
      const coilFrame = makeMesh(coilGeo, accentMat, false, false);
      coilFrame.position.set(0, 0.01, cz);
      recoilGroup.add(coilFrame);
    }
  }

  // Tier 3: Dramatic flared forward upper/lower electromagnetic claw fins
  if (tier === 3) {
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.76, 0.08);
    finShape.lineTo(0.92, 0.28);
    finShape.lineTo(0.62, 0.22);
    finShape.lineTo(0, 0.08);
    finShape.closePath();
    const finGeo = extrudeSideProfile(finShape, 0.14, 0.018, 0.014, 2);

    const upperFin = makeMesh(finGeo, pal.armorMat, true, true);
    upperFin.position.set(0, 0.18, tipZ - 0.88);
    recoilGroup.add(upperFin);

    const lowerFin = makeMesh(finGeo, pal.armorMat, true, true);
    lowerFin.rotation.z = Math.PI;
    lowerFin.position.set(0, -0.18, tipZ - 0.88);
    recoilGroup.add(lowerFin);
  }

  muzzlePoint.position.set(0, 0, tipZ + 0.12);
  recoilGroup.add(muzzlePoint);

  // Per-instance additive muzzle flash (hidden initially; animated via visible/scale/rotation only)
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0, 0, tipZ + 0.22);
  muzzleFlash.visible = false;
  const flashMat = new THREE.MeshBasicMaterial({
    color: tier === 3 ? 0xe08bff : 0xff6e98,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.92, 6), flashMat);
  flashCone.rotation.x = Math.PI / 2;
  flashCone.position.z = 0.42;
  muzzleFlash.add(flashCone);

  const flashCross1 = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.18), flashMat);
  flashCross1.position.z = 0.04;
  muzzleFlash.add(flashCross1);
  const flashCross2 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.76), flashMat);
  flashCross2.position.z = 0.04;
  muzzleFlash.add(flashCross2);

  recoilGroup.add(muzzleFlash);

  return { pitchPivot, recoilGroup, muzzleFlash };
}

// ═════════════════════════════════════════════════════════════════════════════
// 5. SPIKE TRAP: Flush Armored Recessed Grate & Impaling Spear Bed
//    engine.ts moves spikeBed.position.y between -1.35 (recessed) and 0.05 (up).
//    Spike local tips stay <= 1.38..1.44 so they hide beneath the grate lip!
// ═════════════════════════════════════════════════════════════════════════════
export function buildSpikesRig(
  root: THREE.Group,
  muzzlePoint: THREE.Object3D,
  _haloRings: THREE.Object3D[],
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  steelMat: THREE.MeshStandardMaterial,
  darkMetal: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  accentHex: number
): { spikeBed: THREE.Group } {
  const pal = createFloorRigPalette(tier, tex, accentHex);
  const halfOuter = TILE_SIZE * 0.48; // 1.536 <= 1.55
  const frameH = tier === 3 ? 0.14 : tier === 2 ? 0.13 : 0.11;
  const innerHalf = 1.24;
  const borderW = halfOuter - innerHalf; // ~0.296

  // ── Recessed Sump Floor Plate (y = 0.015 prevents z-fighting with dungeon deck)
  const sumpMat =
    tier === 3
      ? new THREE.MeshStandardMaterial({
          color: 0x1a3b14,
          emissive: 0x62ff24,
          emissiveIntensity: 0.78,
          roughness: 0.25,
          metalness: 0.12,
        })
      : pal.boreDarkMat;
  const sump = makeMesh(new THREE.BoxGeometry(innerHalf * 2 + 0.08, 0.02, innerHalf * 2 + 0.08), sumpMat, false, true);
  sump.position.y = 0.012;
  root.add(sump);

  // ── Beveled Steel Perimeter Curb Beams & Hazard Chevrons ───────────────────
  const beamLong = new THREE.BoxGeometry(halfOuter * 2, frameH, borderW);
  const beamShort = new THREE.BoxGeometry(borderW, frameH, innerHalf * 2);
  const curbMat = tier === 3 ? pal.gunmetalMat : steelMat;

  for (const s of [-1, 1]) {
    const bZ = makeMesh(beamLong, curbMat, true, true);
    bZ.position.set(0, frameH * 0.5, s * (innerHalf + borderW * 0.5));
    root.add(bZ);

    const bX = makeMesh(beamShort, curbMat, true, true);
    bX.position.set(s * (innerHalf + borderW * 0.5), frameH * 0.5, 0);
    root.add(bX);

    // Outer hazard warning chevron fascia strips (T1 & T2) or glowing acid groove strips (T3)
    const stripMat = tier === 3 ? accentMat : pal.hazardMat;
    const stripZ = makeMesh(new THREE.BoxGeometry(halfOuter * 1.62, 0.036, 0.08), stripMat, false, true);
    stripZ.position.set(0, frameH + 0.004, s * (innerHalf + borderW * 0.55));
    root.add(stripZ);

    const stripX = makeMesh(new THREE.BoxGeometry(0.08, 0.036, halfOuter * 1.62), stripMat, false, true);
    stripX.position.set(s * (innerHalf + borderW * 0.55), frameH + 0.004, 0);
    root.add(stripX);

    // T2+: Recessed telemetry edge LED strip along inner curb wall
    if (tier >= 2) {
      const ledZ = makeMesh(new THREE.BoxGeometry(innerHalf * 1.96, 0.028, 0.034), accentMat, false, false);
      ledZ.position.set(0, frameH - 0.025, s * (innerHalf + 0.01));
      root.add(ledZ);

      const ledX = makeMesh(new THREE.BoxGeometry(0.034, 0.028, innerHalf * 1.96), accentMat, false, false);
      ledX.position.set(s * (innerHalf + 0.01), frameH - 0.025, 0);
      root.add(ledX);
    }
  }

  // Chamfered corner anchor caps with chrome hex bolts (and T3 corner acid-injector nozzles)
  const capGeo = new THREE.BoxGeometry(borderW + 0.08, frameH + 0.03, borderW + 0.08);
  const boltGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.035, 6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (innerHalf + borderW * 0.5);
      const cz = sz * (innerHalf + borderW * 0.5);
      const cornerCap = makeMesh(capGeo, darkMetal, true, true);
      cornerCap.position.set(cx, (frameH + 0.03) * 0.5, cz);
      root.add(cornerCap);

      const bolt = makeMesh(boltGeo, pal.chromeMat, false, false);
      bolt.position.set(cx, frameH + 0.035, cz);
      root.add(bolt);

      if (tier === 3) {
        const angleToCenter = Math.atan2(-cz, -cx);
        const nozzle = makeMesh(new THREE.CylinderGeometry(0.04, 0.068, 0.16, 8), pal.copperMat, true, false);
        nozzle.position.set(cx - sx * 0.12, frameH + 0.06, cz - sz * 0.12);
        nozzle.rotation.order = 'YXZ';
        nozzle.rotation.y = -angleToCenter + Math.PI / 2;
        nozzle.rotation.x = 1.08;
        root.add(nozzle);

        const glowTip = makeMesh(new THREE.SphereGeometry(0.032, 7, 7), accentMat, false, false);
        glowTip.position.set(cx - sx * 0.18, frameH + 0.03, cz - sz * 0.18);
        root.add(glowTip);
      }
    }
  }

  // ── Perforated Steel Grate Cross-Ribs Leaving Open Spike Channels ─────────
  const gridN = tier === 1 ? 3 : 4;
  const span = tier === 1 ? 1.72 : 1.92;
  const cellStep = span / (gridN - 1);
  // Place steel divider bars mid-way between spike rows/columns so spikes rise cleanly through gaps!
  const ribH = 0.048;
  const ribW = tier === 1 ? 0.14 : 0.105;
  const ribGeoX = new THREE.BoxGeometry(innerHalf * 2 + 0.04, ribH, ribW);
  const ribGeoZ = new THREE.BoxGeometry(ribW, ribH, innerHalf * 2 + 0.04);

  for (let i = 0; i < gridN - 1; i++) {
    const pos = -span * 0.5 + (i + 0.5) * cellStep;
    const rx = makeMesh(ribGeoX, darkMetal, false, true);
    rx.position.set(0, frameH - 0.035, pos);
    root.add(rx);
    const rz = makeMesh(ribGeoZ, darkMetal, false, true);
    rz.position.set(pos, frameH - 0.035, 0);
    root.add(rz);
  }

  // ── Moving Impaling Spike Bed (`spikeBed.position.y`: -1.35 .. +0.05) ──────
  const spikeBed = new THREE.Group();

  const steelSpikeMat = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0x697686 : tier === 2 ? 0xd0dce8 : 0xdce4ee,
    roughness: 0.18,
    metalness: 0.94,
  });
  const venomTipMat = new THREE.MeshStandardMaterial({
    color: 0xb0ff3d,
    emissive: 0x52ff1e,
    emissiveIntensity: 0.95,
    roughness: 0.16,
    metalness: 0.35,
  });

  // Hydraulic lift cross-bars linking spike rows underneath (T2 & T3)
  if (tier >= 2) {
    for (let r = 0; r < gridN; r++) {
      const z = (r / (gridN - 1) - 0.5) * span;
      const bar = makeMesh(new THREE.BoxGeometry(span + 0.18, 0.06, 0.08), pal.gunmetalMat, false, false);
      bar.position.set(0, 0.10, z);
      spikeBed.add(bar);
    }
  }

  // Sculpted spike geometry staying cleanly below grate lip when retracted!
  // T1 tip = 1.36 (at -1.35 -> world y 0.01 < grate 0.11)
  // T2 tip = 1.40 (at -1.35 -> world y 0.05 < grate 0.13)
  // T3 tip = 1.43 (at -1.35 -> world y 0.08 < grate 0.14)
  const tipY = tier === 3 ? 1.43 : tier === 2 ? 1.40 : 1.36;
  const collarGeo = new THREE.CylinderGeometry(0.11, 0.145, 0.12, 6);
  const shaftGeoT1 = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.095, 0.12),
      new THREE.Vector2(0.082, 0.72),
      new THREE.Vector2(0.052, 1.06),
      new THREE.Vector2(0.0, tipY),
    ],
    6
  );

  // Barbed side fin profile for T2/T3
  const barbShape = new THREE.Shape();
  barbShape.moveTo(0, 0.52);
  barbShape.lineTo(0.135, 0.72);
  barbShape.lineTo(0.06, 0.80);
  barbShape.lineTo(0.145, 0.96);
  barbShape.lineTo(0.055, 1.06);
  barbShape.lineTo(0.0, 1.24);
  barbShape.closePath();
  const barbGeo = extrudeCentered(barbShape, 0.022, 0.005, 0.005, 1);

  for (let gx = 0; gx < gridN; gx++) {
    for (let gz = 0; gz < gridN; gz++) {
      const u = (gx / (gridN - 1) - 0.5) * span;
      const v = (gz / (gridN - 1) - 0.5) * span;
      const spG = new THREE.Group();
      spG.position.set(u, 0, v);

      const collar = makeMesh(collarGeo, darkMetal, false, false);
      collar.position.y = 0.08;
      spG.add(collar);

      if (tier === 1) {
        const shaft = makeMesh(shaftGeoT1, steelSpikeMat, true, false);
        spG.add(shaft);
      } else if (tier === 2) {
        const shaft = makeMesh(
          new THREE.LatheGeometry(
            [
              new THREE.Vector2(0.095, 0.12),
              new THREE.Vector2(0.072, 0.82),
              new THREE.Vector2(0.044, 1.12),
              new THREE.Vector2(0.0, tipY),
            ],
            6
          ),
          steelSpikeMat,
          true,
          false
        );
        spG.add(shaft);

        // Twin forged barbed side fins
        for (const s of [-1, 1]) {
          const fin = makeMesh(barbGeo, steelSpikeMat, true, false);
          fin.rotation.y = s === -1 ? Math.PI : 0;
          spG.add(fin);
        }
      } else {
        // Tier 3: venomous serrated tri-blade harpoon spike with glowing acid-etched tip
        const coreShaft = makeMesh(
          new THREE.CylinderGeometry(0.042, 0.076, 1.02, 6),
          steelSpikeMat,
          true,
          false
        );
        coreShaft.position.y = 0.62;
        spG.add(coreShaft);

        for (let b = 0; b < 3; b++) {
          const blade = makeMesh(barbGeo, steelSpikeMat, true, false);
          blade.rotation.y = (b / 3) * Math.PI * 2;
          spG.add(blade);
        }

        const venomTip = makeMesh(new THREE.ConeGeometry(0.068, 0.34, 6), venomTipMat, true, false);
        venomTip.position.y = tipY - 0.17;
        spG.add(venomTip);
      }

      spikeBed.add(spG);
    }
  }

  spikeBed.position.y = -1.35; // retracted cleanly underneath grate until triggered
  root.add(spikeBed);

  muzzlePoint.position.set(0, 0.5, 0);
  root.add(muzzlePoint);

  return { spikeBed };
}
