import * as THREE from 'three';
import type { TextureLibrary } from '../graphics/textures';

interface MountedRigPalette {
  armorMat: THREE.MeshStandardMaterial;
  gunmetalMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  boreDarkMat: THREE.MeshStandardMaterial;
  opticGlassMat: THREE.MeshPhysicalMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  bladeSteelMat: THREE.MeshStandardMaterial;
  copperMat: THREE.MeshStandardMaterial;
}

function createMountedPalette(
  tex: TextureLibrary,
  tier: 1 | 2 | 3,
  accentHex: number
): MountedRigPalette {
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
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.82,
    metalness: 0.15,
  });
  const boreDarkMat = new THREE.MeshStandardMaterial({
    color: 0x090b0f,
    roughness: 0.92,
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
  const hazardMat = new THREE.MeshStandardMaterial({
    map: tex.hazardTrim,
    roughness: 0.56,
    metalness: 0.22,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0xd6b06b : 0xb58644,
    roughness: 0.28,
    metalness: 0.88,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xbd6b42,
    roughness: 0.32,
    metalness: 0.86,
  });
  const bladeSteelMat = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0xdbeeff : tier === 2 ? 0xd0dcea : 0xc2ccd8,
    emissive: tier === 3 ? 0x1c6f88 : 0x000000,
    emissiveIntensity: tier === 3 ? 0.35 : 0,
    roughness: 0.18,
    metalness: 0.94,
  });
  return {
    armorMat,
    gunmetalMat,
    chromeMat,
    rubberMat,
    boreDarkMat,
    opticGlassMat,
    hazardMat,
    brassMat,
    bladeSteelMat,
    copperMat,
  };
}

/**
 * Creates a chamfered rectangular 2D THREE.Shape centered on (0, 0).
 */
function makeChamferRectShape(width: number, height: number, chamfer: number): THREE.Shape {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const c = Math.min(chamfer, hw * 0.45, hh * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + c, -hh);
  s.lineTo(hw - c, -hh);
  s.lineTo(hw, -hh + c);
  s.lineTo(hw, hh - c);
  s.lineTo(hw - c, hh);
  s.lineTo(-hw + c, hh);
  s.lineTo(-hw, hh - c);
  s.lineTo(-hw, -hh + c);
  s.closePath();
  return s;
}

/**
 * Creates a regular octagonal/polygonal 2D THREE.Shape centered on (0, 0).
 */
function makePolygonShape(radius: number, sides: number, angleOffset = Math.PI / sides): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = angleOffset + (i / sides) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/**
 * Creates a circular saw blade with fierce hooked ripper teeth and radial lightening slots.
 * Built in the XY plane facing +Z so spinning around Z works directly.
 */
function buildRipperBladeGeometry(
  outerRadius: number,
  rootRadius: number,
  thickness: number,
  toothCount: number,
  slotCount: number,
  phaseOffset = 0
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / toothCount;

  for (let i = 0; i < toothCount; i++) {
    const a0 = phaseOffset + i * step;
    // Aggressive hooked ripper tooth profile: deep gullet -> sharp forward rake -> curved back
    const gulletA = a0 + step * 0.14;
    const rakeA = a0 + step * 0.30;
    const tipA = a0 + step * 0.34;
    const heelA = a0 + step * 0.72;

    const rGullet = rootRadius * 0.94;
    const rMidBack = rootRadius + (outerRadius - rootRadius) * 0.42;

    const gx = Math.cos(gulletA) * rGullet;
    const gy = Math.sin(gulletA) * rGullet;
    if (i === 0) {
      shape.moveTo(Math.cos(a0) * rootRadius, Math.sin(a0) * rootRadius);
    } else {
      shape.lineTo(Math.cos(a0) * rootRadius, Math.sin(a0) * rootRadius);
    }
    shape.lineTo(gx, gy);
    shape.lineTo(Math.cos(rakeA) * rMidBack, Math.sin(rakeA) * rMidBack);
    shape.lineTo(Math.cos(tipA) * outerRadius, Math.sin(tipA) * outerRadius);
    shape.lineTo(Math.cos(heelA) * rootRadius, Math.sin(heelA) * rootRadius);
  }
  shape.closePath();

  // Radial lightening cutouts / stress-relief slots (CW winding for holes)
  const innerHoleR = rootRadius * 0.42;
  const outerHoleR = rootRadius * 0.76;
  const slotHalfArc = (Math.PI * 2) / (slotCount * 4.4);
  for (let s = 0; s < slotCount; s++) {
    const midA = phaseOffset + (s / slotCount) * Math.PI * 2;
    const aStart = midA + slotHalfArc;
    const aEnd = midA - slotHalfArc;
    const hole = new THREE.Path();
    hole.moveTo(Math.cos(aStart) * innerHoleR, Math.sin(aStart) * innerHoleR);
    hole.lineTo(Math.cos(aStart) * outerHoleR, Math.sin(aStart) * outerHoleR);
    hole.absarc(0, 0, outerHoleR, aStart, aEnd, true);
    hole.lineTo(Math.cos(aEnd) * innerHoleR, Math.sin(aEnd) * innerHoleR);
    hole.absarc(0, 0, innerHoleR, aEnd, aStart, false);
    hole.closePath();
    shape.holes.push(hole);
  }

  // Center spindle bore hole
  const bore = new THREE.Path();
  bore.absarc(0, 0, rootRadius * 0.16, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.18,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 12,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/**
 * Builds a domed pressurized cylinder profile ascending in Y (outward normals guaranteed).
 */
function buildDomedTankGeometry(
  radius: number,
  straightLen: number,
  radialSegments = 18
): THREE.LatheGeometry {
  const half = straightLen * 0.5;
  const domeH = radius * 0.72;
  const pts: THREE.Vector2[] = [];
  const capSteps = 6;
  // Bottom dome (ascending y)
  for (let i = 0; i <= capSteps; i++) {
    const t = i / capSteps;
    const a = -Math.PI * 0.5 + t * (Math.PI * 0.5);
    pts.push(new THREE.Vector2(Math.max(0.002, Math.cos(a) * radius), -half + Math.sin(a) * domeH));
  }
  // Straight barrel slight taper rings for metallic highlight break-up
  pts.push(new THREE.Vector2(radius, -half * 0.4));
  pts.push(new THREE.Vector2(radius, half * 0.4));
  // Top dome (ascending y)
  for (let i = 0; i <= capSteps; i++) {
    const t = i / capSteps;
    const a = t * (Math.PI * 0.5);
    pts.push(new THREE.Vector2(Math.max(0.002, Math.cos(a) * radius), half + Math.sin(a) * domeH));
  }
  return new THREE.LatheGeometry(pts, radialSegments);
}

/**
 * Builds a horizontal energy halo wrapped in a neutral Y-axis Group so
 * engine.ts's `h.rotation.y += ...` spins strictly flat in the XZ plane.
 */
function createHorizontalHaloGroup(
  radius: number,
  tube: number,
  accentMat: THREE.MeshStandardMaterial,
  pipMat: THREE.MeshStandardMaterial,
  pipCount: number
): THREE.Group {
  const group = new THREE.Group();
  const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 32), accentMat);
  torus.rotation.x = Math.PI / 2;
  group.add(torus);

  const pipGeo = new THREE.BoxGeometry(0.10, tube * 2.2, 0.06);
  for (let i = 0; i < pipCount; i++) {
    const a = (i / pipCount) * Math.PI * 2;
    const pip = new THREE.Mesh(pipGeo, pipMat);
    pip.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    pip.rotation.y = -a + Math.PI / 2;
    group.add(pip);
  }
  return group;
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. WALL SAWBLADE RIPPER (`wall_blades`)
// Flush on wall at local z = 0, facing +Z outward into room.
// `sawBlade` spins around local Z axis in engine.ts.
// ═════════════════════════════════════════════════════════════════════════════
export function buildWallBladesRig(
  root: THREE.Group,
  muzzlePoint: THREE.Object3D,
  haloRings: THREE.Object3D[],
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  steelMat: THREE.MeshStandardMaterial,
  darkMetal: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  accentHex: number
): { sawBlade: THREE.Group } {
  const p = createMountedPalette(tex, tier, accentHex);
  const boltGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.06, 6);
  boltGeo.rotateX(Math.PI / 2);

  // Dimensions tuned by tier (always width <= 2.85, height <= 2.0)
  const plateW = tier === 3 ? 2.74 : tier === 2 ? 2.58 : 2.38;
  const plateH = tier === 3 ? 1.88 : tier === 2 ? 1.76 : 1.62;
  const bladeR = tier === 3 ? 0.63 : tier === 2 ? 0.59 : 0.54;
  const bladeRootR = bladeR * 0.78;
  const railInnerY = bladeR + 0.13; // clear physical gap around spinning teeth
  const cheekInnerX = bladeR + 0.19; // clear physical gap left & right

  // ── Heavy Chamfered Wall Backing Plate (z: 0 -> 0.14) ──
  const backingShape = makeChamferRectShape(plateW, plateH, 0.22);
  const backingGeo = new THREE.ExtrudeGeometry(backingShape, {
    depth: 0.13,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  const backing = new THREE.Mesh(backingGeo, p.armorMat);
  backing.position.z = 0.015;
  backing.castShadow = true;
  backing.receiveShadow = true;
  root.add(backing);

  // Recessed dark interior launch bay panel behind blade
  const bayW = cheekInnerX * 2 + 0.12;
  const bayH = railInnerY * 2 + 0.06;
  const bay = new THREE.Mesh(new THREE.BoxGeometry(bayW, bayH, 0.06), p.boreDarkMat);
  bay.position.set(0, 0, 0.16);
  bay.receiveShadow = true;
  root.add(bay);

  // Glowing horizontal ejection slot light strips flanking spindle behind blade plane
  const stripLen = (cheekInnerX - 0.18) * 0.85;
  for (const s of [-1, 1]) {
    const slotGlow = new THREE.Mesh(new THREE.BoxGeometry(stripLen, 0.085, 0.045), p.opticGlassMat);
    slotGlow.position.set(s * (0.24 + stripLen * 0.5), 0, 0.21);
    root.add(slotGlow);

    // Thin dark guard bars across the glowing ejection slot
    for (let k = -1; k <= 1; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.12, 0.055), darkMetal);
      bar.position.set(s * (0.24 + stripLen * 0.5 + k * stripLen * 0.28), 0, 0.23);
      root.add(bar);
    }
  }

  // Perimeter anchor hex bolts
  const bxOff = plateW * 0.5 - 0.14;
  const byOff = plateH * 0.5 - 0.14;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const b = new THREE.Mesh(boltGeo, p.chromeMat);
      b.position.set(sx * bxOff, sy * byOff, 0.17);
      root.add(b);
    }
  }
  for (const sx of [-0.55, 0.55]) {
    for (const sy of [-1, 1]) {
      const b = new THREE.Mesh(boltGeo, steelMat);
      b.position.set(sx, sy * (byOff + 0.01), 0.17);
      root.add(b);
    }
  }

  // ── Beveled Top & Bottom Guide Rails / Deflector Cowlings ──
  const railSpan = cheekInnerX * 2 + 0.44;
  const railH = 0.16 + tier * 0.015;
  const railShape = new THREE.Shape();
  railShape.moveTo(0, 0);
  railShape.lineTo(0.46, 0);
  railShape.lineTo(0.54, railH * 0.35);
  railShape.lineTo(0.48, railH);
  railShape.lineTo(0, railH);
  railShape.closePath();

  const railGeo = new THREE.ExtrudeGeometry(railShape, {
    depth: railSpan,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  // Extrude spans +Z; rotateY(+PI/2) maps +shapeX -> -Z, +depth -> +X.
  // Use rotateY(-PI/2) so +shapeX -> +Z forward with outward winding intact!
  railGeo.rotateY(-Math.PI / 2);
  railGeo.translate(railSpan * 0.5, 0, 0);

  for (const sy of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, p.gunmetalMat);
    rail.position.set(0, sy > 0 ? railInnerY : -railInnerY - railH, 0.11);
    rail.castShadow = true;
    rail.receiveShadow = true;
    root.add(rail);

    // Hazard warning trim strip along outer forward face of each rail
    const trim = new THREE.Mesh(new THREE.BoxGeometry(railSpan - 0.16, 0.068, 0.03), p.hazardMat);
    trim.position.set(0, sy * (railInnerY + railH * 0.52), 0.655);
    root.add(trim);

    // Inner gleaming blade-guide wear strip (satin steel, never touches blade)
    const liner = new THREE.Mesh(new THREE.BoxGeometry(cheekInnerX * 1.92, 0.025, 0.36), p.chromeMat);
    liner.position.set(0, sy * (railInnerY + 0.005), 0.41);
    root.add(liner);
  }

  // ── Armored Side Cheek Housings, Drive-Motor Drums & Hydraulic Shocks ──
  const cheekW = tier === 3 ? 0.42 : tier === 2 ? 0.38 : 0.34;
  const cheekH = railInnerY * 2 + railH * 1.4;
  const cheekShape = makeChamferRectShape(cheekW, cheekH, 0.09);
  const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.02,
    bevelSegments: 2,
  });

  // Lathe-turned drive-motor drum (ascending Y -> rotateX(PI/2) faces +Z)
  const motorPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.175, 0.06),
    new THREE.Vector2(0.175, 0.18),
    new THREE.Vector2(0.155, 0.24),
    new THREE.Vector2(0.155, 0.32),
    new THREE.Vector2(0.115, 0.37),
    new THREE.Vector2(0.01, 0.38),
  ];
  const motorGeo = new THREE.LatheGeometry(motorPts, 16);
  motorGeo.rotateX(Math.PI / 2);

  for (const s of [-1, 1]) {
    const cx = s * (cheekInnerX + cheekW * 0.5);
    const cheek = new THREE.Mesh(cheekGeo, p.armorMat);
    cheek.position.set(cx, 0, 0.12);
    cheek.castShadow = true;
    cheek.receiveShadow = true;
    root.add(cheek);

    // Drive-motor drum embedded in side cheek
    const motor = new THREE.Mesh(motorGeo, p.gunmetalMat);
    motor.position.set(cx, 0, 0.22);
    motor.castShadow = true;
    root.add(motor);

    const motorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.06, 12), p.chromeMat);
    motorCap.rotation.x = Math.PI / 2;
    motorCap.position.set(cx, 0, 0.60);
    root.add(motorCap);

    const motorRing = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.015, 6, 18), accentMat);
    motorRing.position.set(cx, 0, 0.54);
    root.add(motorRing);

    // Vertical hydraulic shock tubes flanking top/bottom of motor drum
    for (const sy of [-1, 1]) {
      const shockOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.34, 8), darkMetal);
      shockOuter.position.set(cx - s * 0.05, sy * (cheekH * 0.30), 0.44);
      shockOuter.castShadow = true;
      root.add(shockOuter);

      const shockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 8), p.chromeMat);
      shockRod.position.set(cx - s * 0.05, sy * (cheekH * 0.18), 0.44);
      root.add(shockRod);
    }

    // Vent louvers on outer side of cheek
    for (let v = 0; v < 3; v++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.22), p.boreDarkMat);
      louver.position.set(cx + s * (cheekW * 0.5 + 0.01), (v - 1) * 0.14, 0.30);
      root.add(louver);
    }

    // Tier 2+: Vertical capacitor tubes & braided power cables feeding the drive motor
    if (tier >= 2) {
      const capX = cx + s * (cheekW * 0.5 + 0.07);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.66, 10), p.brassMat);
      cap.position.set(capX, 0, 0.24);
      cap.castShadow = true;
      root.add(cap);

      const capGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.14, 10), accentMat);
      capGlow.position.set(capX, 0, 0.24);
      root.add(capGlow);

      for (const sy of [-1, 1]) {
        const capCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.06, 10), darkMetal);
        capCollar.position.set(capX, sy * 0.28, 0.24);
        root.add(capCollar);

        const cableCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(capX, sy * 0.34, 0.24),
          new THREE.Vector3(capX - s * 0.02, sy * 0.50, 0.34),
          new THREE.Vector3(cx - s * 0.02, sy * 0.54, 0.42),
          new THREE.Vector3(s * (cheekInnerX + 0.10), sy * 0.42, 0.38),
        ]);
        const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 12, 0.026, 6, false), p.rubberMat);
        cable.castShadow = true;
        root.add(cable);
      }
    }

    // Tier 3: Angled armored deflector shroud wings & high-voltage conduit feeds + status beacon pips
    if (tier === 3) {
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, -0.34);
      wingShape.lineTo(0.24, -0.18);
      wingShape.lineTo(0.24, 0.18);
      wingShape.lineTo(0, 0.34);
      wingShape.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 1,
      });
      wingGeo.rotateY(-Math.PI / 2); // +shapeX -> +Z forward
      wingGeo.translate(0.03, 0, 0);
      const wing = new THREE.Mesh(wingGeo, p.gunmetalMat);
      wing.position.set(cx + s * (cheekW * 0.5 - 0.02), 0, 0.48);
      wing.castShadow = true;
      root.add(wing);

      // High-voltage glowing accent feed line
      const hvCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.30, railInnerY + 0.10, 0.24),
        new THREE.Vector3(s * 0.58, railInnerY + 0.15, 0.34),
        new THREE.Vector3(cx, railInnerY + 0.04, 0.42),
      ]);
      const hvCable = new THREE.Mesh(new THREE.TubeGeometry(hvCurve, 12, 0.024, 6, false), accentMat);
      root.add(hvCable);

      // Corner status beacon pips
      for (const sy of [-1, 1]) {
        const pip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.05), p.opticGlassMat);
        pip.position.set(cx, sy * (cheekH * 0.46), 0.52);
        root.add(pip);
      }
    }
  }

  // Tier 3: Triple dorsal & ventral cooling fins mounted neatly along outer rails
  if (tier === 3) {
    for (const sy of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.28), steelMat);
        fin.position.set(i * 0.54, sy * (railInnerY + railH + 0.005), 0.34);
        fin.castShadow = true;
        root.add(fin);
      }
    }
  }

  // ── Central Rear Drive Spindle Housing (static behind blade) ──
  const spindlePts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.26, 0.09),
    new THREE.Vector2(0.19, 0.15),
    new THREE.Vector2(0.16, 0.28),
    new THREE.Vector2(0.10, 0.32),
    new THREE.Vector2(0.01, 0.32),
  ];
  const spindleGeo = new THREE.LatheGeometry(spindlePts, 16);
  spindleGeo.rotateX(Math.PI / 2);
  const spindle = new THREE.Mesh(spindleGeo, p.gunmetalMat);
  spindle.position.set(0, 0, 0.15);
  root.add(spindle);

  // ── Spinning Circular Ripper Saw Assembly (`sawBlade`, XY plane, axle = Z) ──
  const sawBlade = new THREE.Group();
  sawBlade.position.set(0, 0, 0.48);

  const toothCount = tier === 3 ? 20 : tier === 2 ? 16 : 12;
  const slotCount = tier === 3 ? 8 : tier === 2 ? 6 : 4;
  const primaryGeo = buildRipperBladeGeometry(bladeR, bladeRootR, 0.062, toothCount, slotCount, 0);
  const primaryDisc = new THREE.Mesh(primaryGeo, p.bladeSteelMat);
  primaryDisc.castShadow = true;
  primaryDisc.receiveShadow = true;
  sawBlade.add(primaryDisc);

  if (tier >= 2) {
    // Counter-offset recessed secondary serrated reinforcement disc
    const secR = bladeR * 0.80;
    const secGeo = buildRipperBladeGeometry(secR, secR * 0.78, 0.048, 16, 6, Math.PI / 16);
    const secDisc = new THREE.Mesh(secGeo, darkMetal);
    secDisc.position.z = -0.068;
    secDisc.castShadow = true;
    sawBlade.add(secDisc);

    // Thin machined accent ring dividing the twin blades
    const divRing = new THREE.Mesh(new THREE.TorusGeometry(bladeRootR * 0.78, 0.016, 6, 24), accentMat);
    divRing.position.z = -0.032;
    sawBlade.add(divRing);
  }

  if (tier === 3) {
    // Glowing cyan plasma-edge ring seated cleanly along blade tooth roots
    const plasmaEdge = new THREE.Mesh(new THREE.TorusGeometry(bladeRootR * 0.99, 0.019, 8, 32), p.opticGlassMat);
    plasmaEdge.position.z = 0.0;
    sawBlade.add(plasmaEdge);

    // Inner glowing energy hub ring
    const innerEnergy = new THREE.Mesh(new THREE.TorusGeometry(bladeRootR * 0.40, 0.014, 6, 24), accentMat);
    innerEnergy.position.z = 0.036;
    sawBlade.add(innerEnergy);
  }

  // Central chrome clamping flange hub + 6 hex bolts (spins with saw!)
  const hubFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.175, 0.095, 16), p.chromeMat);
  hubFlange.rotation.x = Math.PI / 2;
  hubFlange.position.z = 0.018;
  hubFlange.castShadow = true;
  sawBlade.add(hubFlange);

  const hubNut = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.125, 6), p.gunmetalMat);
  hubNut.rotation.x = Math.PI / 2;
  hubNut.position.z = 0.038;
  sawBlade.add(hubNut);

  const hubBoltGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.03, 6);
  hubBoltGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hb = new THREE.Mesh(hubBoltGeo, darkMetal);
    hb.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.068);
    sawBlade.add(hb);
  }

  root.add(sawBlade);
  void haloRings; // wall_blades uses spinning sawBlade rather than Y-axis floating halos

  muzzlePoint.position.set(0, 0, 0.72);
  root.add(muzzlePoint);

  return { sawBlade };
}

// ═════════════════════════════════════════════════════════════════════════════
// 2. WALL INCINERATOR (`wall_flame`)
// Flush on wall at local z = 0, facing +Z outward into room.
// Nozzle tips at z = 0.84–0.90; muzzlePoint at (0, -0.1, 0.90).
// ═════════════════════════════════════════════════════════════════════════════
const FLAME_NOZZLES: Record<1 | 2 | 3, readonly number[]> = { 1: [-0.46, 0.46], 2: [-0.66, 0, 0.66], 3: [-0.84, -0.28, 0.28, 0.84] };
const flameTipZ = (tier: 1 | 2 | 3): number => (tier === 3 ? 0.89 : 0.85);

/** Where the fire comes out of a Wall Incinerator, in the space of its model */
export const flameMouths = (tier: 1 | 2 | 3): THREE.Vector3[] => FLAME_NOZZLES[tier].map((x) => new THREE.Vector3(x, -0.1, flameTipZ(tier) - 0.04));

export function buildWallFlameRig(
  root: THREE.Group,
  muzzlePoint: THREE.Object3D,
  haloRings: THREE.Object3D[],
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  steelMat: THREE.MeshStandardMaterial,
  darkMetal: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  accentHex: number
): void {
  const p = createMountedPalette(tex, tier, accentHex);
  const boltGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.06, 6);
  boltGeo.rotateX(Math.PI / 2);

  // Compact industrial proportions (width <= 2.75, height <= 2.05)
  const plateW = tier === 3 ? 2.66 : tier === 2 ? 2.48 : 2.26;
  const plateH = tier === 3 ? 1.94 : tier === 2 ? 1.84 : 1.72;

  // ── Armored Bulkhead Backing Plate (z: 0 -> 0.15) ──
  const backingShape = makeChamferRectShape(plateW, plateH, 0.2);
  const backingGeo = new THREE.ExtrudeGeometry(backingShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  const backing = new THREE.Mesh(backingGeo, p.armorMat);
  backing.position.z = 0.015;
  backing.castShadow = true;
  backing.receiveShadow = true;
  root.add(backing);

  // Inner ribbed dark heat-shield backing panel
  const shieldPanel = new THREE.Mesh(new THREE.BoxGeometry(plateW - 0.36, plateH - 0.42, 0.05), p.gunmetalMat);
  shieldPanel.position.set(0, -0.02, 0.17);
  shieldPanel.receiveShadow = true;
  root.add(shieldPanel);

  // Side beveled wall mounting brackets / gusset cheeks
  const gussetShape = new THREE.Shape();
  gussetShape.moveTo(0, -0.58);
  gussetShape.lineTo(0.46, -0.44);
  gussetShape.lineTo(0.38, 0.56);
  gussetShape.lineTo(0, 0.68);
  gussetShape.closePath();
  const gussetGeo = new THREE.ExtrudeGeometry(gussetShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  gussetGeo.rotateY(-Math.PI / 2); // +shapeX -> +Z forward
  gussetGeo.translate(0.06, 0, 0);

  for (const s of [-1, 1]) {
    const gusset = new THREE.Mesh(gussetGeo, p.armorMat);
    gusset.position.set(s * (plateW * 0.5 - 0.14), -0.04, 0.14);
    gusset.castShadow = true;
    gusset.receiveShadow = true;
    root.add(gusset);

    // Side anchor bolts
    for (const sy of [-1, 1]) {
      const bolt = new THREE.Mesh(boltGeo, p.chromeMat);
      bolt.position.set(s * (plateW * 0.5 - 0.14), sy * (plateH * 0.5 - 0.14), 0.18);
      root.add(bolt);
    }

    // Tier 2+: Twin side heat-sink radiator vents
    if (tier >= 2) {
      for (let v = 0; v < 4; v++) {
        const vane = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.048, 0.24), darkMetal);
        vane.position.set(s * (plateW * 0.5 - 0.06), -0.32 + v * 0.13, 0.34);
        vane.rotation.x = 0.26;
        root.add(vane);
      }
    }
  }

  // ── Lower Exhaust Drip Guard & Hazard Trim Apron ──
  const apronW = plateW - 0.22;
  const apron = new THREE.Mesh(new THREE.BoxGeometry(apronW, 0.14, 0.48), steelMat);
  apron.position.set(0, -0.60, 0.34);
  apron.castShadow = true;
  apron.receiveShadow = true;
  root.add(apron);

  const apronLip = new THREE.Mesh(new THREE.BoxGeometry(apronW + 0.04, 0.11, 0.05), p.hazardMat);
  apronLip.position.set(0, -0.60, 0.59);
  root.add(apronLip);

  const dripTray = new THREE.Mesh(new THREE.BoxGeometry(apronW - 0.22, 0.04, 0.34), p.boreDarkMat);
  dripTray.position.set(0, -0.52, 0.35);
  root.add(dripTray);

  // ── Overhead Pressurized Fuel Tank(s) (domed LatheGeometry rotated along X) ──
  const buildHorizontalTank = (
    radius: number,
    straightLen: number,
    posY: number,
    posZ: number,
    tankMat: THREE.Material,
    bandCount: number
  ) => {
    const tankGeo = buildDomedTankGeometry(radius, straightLen, 18);
    tankGeo.rotateZ(Math.PI / 2); // align tank along X axis
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(0, posY, posZ);
    tank.castShadow = true;
    tank.receiveShadow = true;
    root.add(tank);

    // Steel saddle clamping bands
    for (let i = 0; i < bandCount; i++) {
      const u = bandCount === 1 ? 0 : (i / (bandCount - 1) - 0.5) * (straightLen * 0.78);
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(radius + 0.012, 0.022, 7, 22),
        darkMetal
      );
      band.rotation.y = Math.PI / 2;
      band.position.set(u, posY, posZ);
      root.add(band);

      // Bracket strut anchoring saddle back into bulkhead
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, posZ - 0.10), steelMat);
      strut.position.set(u, posY + radius * 0.15, (posZ + 0.12) * 0.5);
      root.add(strut);
    }

    // End-cap brass valve wheel + pressure gauge dome
    for (const s of [-1, 1]) {
      const endX = s * (straightLen * 0.5 + radius * 0.76);
      const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.12, 8), p.brassMat);
      valveStem.rotation.z = Math.PI / 2;
      valveStem.position.set(endX, posY, posZ);
      root.add(valveStem);

      if (s === 1) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 6, 12), p.copperMat);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(endX + 0.06, posY, posZ);
        root.add(wheel);
      }
    }
  };

  const tankMat = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0xb5441d : tier === 2 ? 0xc25120 : 0x9b4826,
    roughness: 0.34,
    metalness: 0.62,
  });

  if (tier === 1) {
    buildHorizontalTank(0.22, 1.38, 0.50, 0.38, tankMat, 3);
  } else if (tier === 2) {
    // Twin stacked staggered high-pressure tanks
    buildHorizontalTank(0.18, 1.48, 0.62, 0.34, tankMat, 3);
    buildHorizontalTank(0.17, 1.38, 0.32, 0.44, p.gunmetalMat, 3);

    // Glowing pressure sight gauge tube on front face of lower tank
    const gaugeFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.52, 8), p.brassMat);
    gaugeFrame.rotation.z = Math.PI / 2;
    gaugeFrame.position.set(0, 0.32, 0.61);
    root.add(gaugeFrame);

    const gaugeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.44, 8), p.opticGlassMat);
    gaugeCore.rotation.z = Math.PI / 2;
    gaugeCore.position.set(0, 0.32, 0.62);
    root.add(gaugeCore);
  } else {
    // T3: Twin high-capacity armored cryo/plasma fuel tanks + sweeping thermal fin shrouds
    buildHorizontalTank(0.19, 1.66, 0.65, 0.35, tankMat, 4);
    buildHorizontalTank(0.18, 1.56, 0.33, 0.46, p.gunmetalMat, 4);

    // Dual glowing phase sight gauges
    for (const s of [-1, 1]) {
      const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.42, 8), p.opticGlassMat);
      gauge.rotation.z = Math.PI / 2;
      gauge.position.set(s * 0.42, 0.33, 0.64);
      root.add(gauge);

      const collarL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 8), p.brassMat);
      collarL.rotation.z = Math.PI / 2;
      collarL.position.set(s * 0.42 - 0.21, 0.33, 0.64);
      root.add(collarL);

      const collarR = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 8), p.brassMat);
      collarR.rotation.z = Math.PI / 2;
      collarR.position.set(s * 0.42 + 0.21, 0.33, 0.64);
      root.add(collarR);
    }

    // Overhead sweeping thermal fin shrouds & warning beacon bars
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.34), p.chromeMat);
      fin.position.set(i * 0.24, 0.87, 0.35);
      fin.castShadow = true;
      root.add(fin);
    }
    for (const s of [-1, 1]) {
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.08), p.opticGlassMat);
      beacon.position.set(s * 0.96, 0.84, 0.34);
      root.add(beacon);
    }
  }

  // Flared protective armored cowling brow above nozzles
  const browW = plateW - 0.28;
  const brow = new THREE.Mesh(new THREE.BoxGeometry(browW, 0.09, 0.42), darkMetal);
  brow.position.set(0, 0.16, 0.34);
  brow.rotation.x = 0.20;
  brow.castShadow = true;
  root.add(brow);

  // ── Heavy Brass/Gunmetal Fuel Manifold Bar (y = -0.10) ──
  const nozzleXs = FLAME_NOZZLES[tier];
  const manifoldW = nozzleXs[nozzleXs.length - 1] * 2 + 0.46;

  const manifoldBar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, manifoldW, 14), p.brassMat);
  manifoldBar.rotation.z = Math.PI / 2;
  manifoldBar.position.set(0, -0.10, 0.31);
  manifoldBar.castShadow = true;
  root.add(manifoldBar);

  // Central dial pressure gauge on manifold
  const dialBody = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.055, 12), p.brassMat);
  dialBody.rotation.x = Math.PI / 2;
  dialBody.position.set(0, 0.04, 0.41);
  root.add(dialBody);
  const dialFace = new THREE.Mesh(new THREE.CircleGeometry(0.056, 12), p.opticGlassMat);
  dialFace.position.set(0, 0.04, 0.44);
  root.add(dialFace);

  // ── Sculpted Lathe-Turned Bell/Fluted Incinerator Nozzles (tips at z = 0.84–0.90) ──
  const nozzlePts =
    tier === 3
      ? [
          new THREE.Vector2(0.02, 0.0),
          new THREE.Vector2(0.145, 0.0),
          new THREE.Vector2(0.145, 0.12),
          new THREE.Vector2(0.115, 0.18),
          new THREE.Vector2(0.115, 0.32),
          new THREE.Vector2(0.155, 0.42),
          new THREE.Vector2(0.185, 0.56),
          new THREE.Vector2(0.145, 0.56),
          new THREE.Vector2(0.115, 0.46),
        ]
      : [
          new THREE.Vector2(0.02, 0.0),
          new THREE.Vector2(0.15, 0.0),
          new THREE.Vector2(0.15, 0.12),
          new THREE.Vector2(0.118, 0.20),
          new THREE.Vector2(0.132, 0.34),
          new THREE.Vector2(0.175, 0.52),
          new THREE.Vector2(0.138, 0.52),
          new THREE.Vector2(0.105, 0.42),
        ];
  const nozzleGeo = new THREE.LatheGeometry(nozzlePts, 16);
  nozzleGeo.rotateX(Math.PI / 2); // +Y -> +Z outward

  const nozzleTipZ = flameTipZ(tier);
  const nozzleStartZ = nozzleTipZ - (tier === 3 ? 0.56 : 0.52);

  for (const nx of nozzleXs) {
    // Machined hex junction block joining manifold to nozzle
    const junc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.14, 6), p.brassMat);
    junc.rotation.x = Math.PI / 2;
    junc.position.set(nx, -0.10, 0.31);
    root.add(junc);

    // Flared bell nozzle barrel
    const noz = new THREE.Mesh(nozzleGeo, darkMetal);
    noz.position.set(nx, -0.10, nozzleStartZ);
    noz.castShadow = true;
    noz.receiveShadow = true;
    root.add(noz);

    // Chrome afterburner bell collar on T3 (or copper collar T1/T2)
    const bellCollar = new THREE.Mesh(
      new THREE.TorusGeometry(tier === 3 ? 0.176 : 0.168, 0.018, 7, 18),
      tier === 3 ? p.chromeMat : p.copperMat
    );
    bellCollar.position.set(nx, -0.10, nozzleTipZ - 0.04);
    root.add(bellCollar);

    // Perforated heat-shield longitudinal fins around each nozzle jacket
    const finCount = tier === 3 ? 6 : 4;
    for (let f = 0; f < finCount; f++) {
      const a = (f / finCount) * Math.PI * 2 + Math.PI / 4;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.048, 0.28), steelMat);
      fin.position.set(nx + Math.cos(a) * 0.15, -0.10 + Math.sin(a) * 0.15, nozzleStartZ + 0.26);
      fin.rotation.z = a;
      root.add(fin);
    }

    // Recessed dark soot bore inside mouth
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.112, 14), p.boreDarkMat);
    bore.position.set(nx, -0.10, nozzleTipZ - 0.08);
    root.add(bore);

    // Glowing pilot igniter ring inside mouth rim
    const pilotRing = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.019, 7, 18), accentMat);
    pilotRing.position.set(nx, -0.10, nozzleTipZ - 0.018);
    root.add(pilotRing);

    if (tier === 3) {
      // Twin opposing pilot electrode prongs & hot plasma arc bead
      for (const ps of [-1, 1]) {
        const prong = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.024, 0.09), p.chromeMat);
        prong.position.set(nx + ps * 0.10, -0.10, nozzleTipZ + 0.015);
        root.add(prong);
      }
      const arcBead = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), p.opticGlassMat);
      arcBead.position.set(nx, -0.10, nozzleTipZ - 0.02);
      root.add(arcBead);
    }

    // Braided curved fuel hose descending from overhead tank down into nozzle junction
    const hoseStartY = tier >= 2 ? 0.24 : 0.42;
    const hoseStartZ = tier >= 2 ? 0.48 : 0.42;
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(nx * 0.88, hoseStartY, hoseStartZ),
      new THREE.Vector3(nx * 1.02, 0.10, hoseStartZ + 0.06),
      new THREE.Vector3(nx, -0.02, 0.36),
      new THREE.Vector3(nx, -0.06, 0.31),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.03, 7, false), p.rubberMat);
    hose.castShadow = true;
    root.add(hose);

    // Brass ferrule collars at hose endpoints
    const topFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 8), p.brassMat);
    topFerrule.position.set(nx * 0.88, hoseStartY, hoseStartZ);
    root.add(topFerrule);
  }

  void haloRings;

  muzzlePoint.position.set(0, -0.10, 0.90);
  root.add(muzzlePoint);
}

// ═════════════════════════════════════════════════════════════════════════════
// 3. CEILING BEAM GIMBAL (`ceil_laser`)
// Mounted flush on ceiling at local y = 0, hanging downward into -Y.
// `head` (rotates Y) at y = -0.82; `pitchPivot` (rotates X) at (0, -0.58, 0).
// Barrel aims along local +Z so +X rotation pitches DOWN toward the floor!
// ═════════════════════════════════════════════════════════════════════════════
export function buildCeilLaserRig(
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
): { pitchPivot: THREE.Group; recoilGroup: THREE.Group; muzzleFlash: THREE.Group } {
  const p = createMountedPalette(tex, tier, accentHex);

  // ── 1. STATIC CEILING ANCHOR FLANGE & HANGING PEDESTAL (y: 0 -> -0.78) ────
  const flangeR = tier === 3 ? 1.18 : tier === 2 ? 1.08 : 0.98;
  const flangeShape = makePolygonShape(flangeR, 8, Math.PI / 8);
  const flangeGeo = new THREE.ExtrudeGeometry(flangeShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  // Rotate so flat face lies flush against ceiling (y = 0) and extends down into -Y
  flangeGeo.rotateX(Math.PI / 2);
  const flange = new THREE.Mesh(flangeGeo, p.armorMat);
  flange.position.y = -0.02;
  flange.castShadow = true;
  flange.receiveShadow = true;
  root.add(flange);

  // Perimeter anchor bolts flush under ceiling flange
  const boltGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.08, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = new THREE.Mesh(boltGeo, p.chromeMat);
    b.position.set(Math.cos(a) * (flangeR - 0.16), -0.20, Math.sin(a) * (flangeR - 0.16));
    root.add(b);
  }

  // Waisted hanging pedestal column (LatheGeometry ascending y from -0.78 to -0.16!)
  const pedPts = [
    new THREE.Vector2(0.50, -0.78),
    new THREE.Vector2(0.56, -0.74),
    new THREE.Vector2(0.56, -0.66),
    new THREE.Vector2(0.46, -0.60),
    new THREE.Vector2(0.36, -0.48),
    new THREE.Vector2(0.38, -0.34),
    new THREE.Vector2(0.54, -0.24),
    new THREE.Vector2(0.68, -0.18),
    new THREE.Vector2(0.68, -0.16),
  ];
  const pedestal = new THREE.Mesh(new THREE.LatheGeometry(pedPts, 20), p.gunmetalMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  root.add(pedestal);

  // Slewing bearing raceway ring & gear teeth around lower collar
  const raceRing = new THREE.Mesh(new THREE.TorusGeometry(0.565, 0.028, 8, 28), accentMat);
  raceRing.rotation.x = Math.PI / 2;
  raceRing.position.y = -0.71;
  root.add(raceRing);

  const toothGeo = new THREE.BoxGeometry(0.075, 0.065, 0.075);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tooth = new THREE.Mesh(toothGeo, steelMat);
    tooth.position.set(Math.cos(a) * 0.555, -0.65, Math.sin(a) * 0.555);
    tooth.rotation.y = -a;
    root.add(tooth);
  }

  // Twin curved high-voltage power conduits from ceiling flange down into column waist
  for (const s of [-1, 1]) {
    const conduitCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * (flangeR - 0.24), -0.18, -0.18),
      new THREE.Vector3(s * 0.66, -0.36, -0.22),
      new THREE.Vector3(s * 0.48, -0.56, -0.14),
      new THREE.Vector3(s * 0.40, -0.68, -0.06),
    ]);
    const conduit = new THREE.Mesh(new THREE.TubeGeometry(conduitCurve, 14, 0.036, 7, false), p.rubberMat);
    conduit.castShadow = true;
    root.add(conduit);
  }

  // Tier 2+: 4 sculpted extruded anchor buttresses hugging flange-to-column transition
  if (tier >= 2) {
    const butShape = new THREE.Shape();
    butShape.moveTo(0, 0);
    butShape.lineTo(0.42, 0);
    butShape.lineTo(0.18, -0.44);
    butShape.lineTo(0, -0.44);
    butShape.closePath();
    const butGeo = new THREE.ExtrudeGeometry(butShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 1,
    });
    butGeo.translate(0, 0, -0.035);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const but = new THREE.Mesh(butGeo, p.armorMat);
      but.position.set(Math.cos(a) * 0.36, -0.18, Math.sin(a) * 0.36);
      but.rotation.y = -a;
      but.castShadow = true;
      root.add(but);
    }
  }

  // Horizontal Y-axis floating thermal energy halos (wrapped in neutral Groups!)
  if (tier === 2) {
    const halo = createHorizontalHaloGroup(0.78, 0.028, accentMat, p.chromeMat, 4);
    halo.position.y = -0.48;
    root.add(halo);
    haloRings.push(halo);
  } else if (tier === 3) {
    const haloInner = createHorizontalHaloGroup(0.84, 0.032, p.opticGlassMat, p.chromeMat, 6);
    haloInner.position.y = -0.44;
    root.add(haloInner);
    haloRings.push(haloInner);

    const haloOuter = createHorizontalHaloGroup(1.06, 0.024, accentMat, darkMetal, 4);
    haloOuter.position.y = -0.60;
    root.add(haloOuter);
    haloRings.push(haloOuter);
  }

  // ── 2. INVERTED U-YOKE GIMBAL (`head`, rotates around Y) ────────────────────
  head.position.set(0, -0.82, 0);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 0.14, 20), steelMat);
  hub.position.y = -0.04;
  hub.castShadow = true;
  head.add(hub);

  // Swept inverted U-yoke cheek profile (extruded along X, inner faces at ±0.48)
  const yokeShape = new THREE.Shape();
  yokeShape.moveTo(-0.30, -0.04);
  yokeShape.lineTo(0.28, -0.04);
  yokeShape.lineTo(0.22, -0.22);
  yokeShape.quadraticCurveTo(0.18, -0.48, 0.14, -0.60);
  yokeShape.absarc(0, -0.58, 0.16, -0.18, Math.PI + 0.18, true);
  yokeShape.quadraticCurveTo(-0.20, -0.46, -0.26, -0.24);
  yokeShape.closePath();

  const yokeGeo = new THREE.ExtrudeGeometry(yokeShape, {
    depth: 0.13,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  yokeGeo.rotateY(-Math.PI / 2); // +shapeX -> +Z forward, outward winding intact!
  yokeGeo.translate(0.065, 0, 0);

  const servoDrumGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.13, 14);
  servoDrumGeo.rotateZ(Math.PI / 2);
  const servoCapGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.065, 10);
  servoCapGeo.rotateZ(Math.PI / 2);

  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(yokeGeo, p.armorMat);
    cheek.position.x = s * 0.545;
    cheek.castShadow = true;
    cheek.receiveShadow = true;
    head.add(cheek);

    // Trunnion servo motor drum on outside of each yoke arm
    const drum = new THREE.Mesh(servoDrumGeo, p.gunmetalMat);
    drum.position.set(s * 0.66, -0.58, 0);
    drum.castShadow = true;
    head.add(drum);

    const cap = new THREE.Mesh(servoCapGeo, p.chromeMat);
    cap.position.set(s * 0.74, -0.58, 0);
    head.add(cap);

    const led = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 6, 16), accentMat);
    led.rotation.y = Math.PI / 2;
    led.position.set(s * 0.735, -0.58, 0);
    head.add(led);

    // Tier 3: Dual vertical capacitor drums bolted onto outer yoke shoulders
    if (tier === 3) {
      const capDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.34, 10), p.gunmetalMat);
      capDrum.position.set(s * 0.66, -0.24, -0.14);
      capDrum.castShadow = true;
      head.add(capDrum);

      const capGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.09, 10), p.opticGlassMat);
      capGlow.position.set(s * 0.66, -0.24, -0.14);
      head.add(capGlow);
    }
  }

  // Rear upper counterweight thermal capacitor core tucked safely behind receiver swing arc (z <= -0.50)
  const cwShape = makeChamferRectShape(0.68, 0.24, 0.05);
  const cwGeo = new THREE.ExtrudeGeometry(cwShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  const counterweight = new THREE.Mesh(cwGeo, p.gunmetalMat);
  counterweight.position.set(0, -0.16, -0.72);
  counterweight.castShadow = true;
  head.add(counterweight);

  const cwGlow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.04), p.opticGlassMat);
  cwGlow.position.set(0, -0.16, -0.75);
  head.add(cwGlow);

  root.add(head);

  // ── 3. ARTICULATED PITCH EMITTER CRADLE (`pitchPivot`, rotates around X) ───
  const pitchPivot = new THREE.Group();
  pitchPivot.position.set(0, -0.58, 0);
  head.add(pitchPivot);

  // Compact receiver profile (rear stays >= -0.34 so it clears hub across full -0.35..+1.48 rad pitch!)
  const recShape = new THREE.Shape();
  recShape.moveTo(-0.34, -0.09);
  recShape.lineTo(-0.24, -0.17);
  recShape.lineTo(0.42, -0.17);
  recShape.lineTo(0.56, -0.10);
  recShape.lineTo(0.58, 0.08);
  recShape.lineTo(0.44, 0.20);
  recShape.lineTo(-0.18, 0.21);
  recShape.lineTo(-0.34, 0.11);
  recShape.closePath();

  const recGeo = new THREE.ExtrudeGeometry(recShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.028,
    bevelSegments: 2,
  });
  recGeo.rotateY(-Math.PI / 2); // +shapeX -> +Z forward
  recGeo.translate(0.22, 0, 0);

  const receiver = new THREE.Mesh(recGeo, p.gunmetalMat);
  receiver.castShadow = true;
  receiver.receiveShadow = true;
  pitchPivot.add(receiver);

  // Beveled top armored cowling shell
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-0.26, 0.11);
  cowlShape.lineTo(0.44, 0.11);
  cowlShape.lineTo(0.54, 0.03);
  cowlShape.lineTo(0.48, 0.16);
  cowlShape.lineTo(0.30, 0.24);
  cowlShape.lineTo(-0.18, 0.24);
  cowlShape.lineTo(-0.30, 0.16);
  cowlShape.closePath();

  const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 0.50,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  cowlGeo.rotateY(-Math.PI / 2);
  cowlGeo.translate(0.25, 0, 0);

  const cowl = new THREE.Mesh(cowlGeo, p.armorMat);
  cowl.castShadow = true;
  pitchPivot.add(cowl);

  // Upper cooling fins along dorsal spine
  const dorsalFinCount = tier === 3 ? 6 : 4;
  for (let i = 0; i < dorsalFinCount; i++) {
    const fz = -0.16 + (i / (dorsalFinCount - 1)) * 0.44;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.036, 0.042), steelMat);
    fin.position.set(0, 0.27, fz);
    pitchPivot.add(fin);
  }
  const topStrip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.024, 0.44), p.opticGlassMat);
  topStrip.position.set(0, 0.28, 0.06);
  pitchPivot.add(topStrip);

  // Underslung precision targeting optic lens pod
  const optGroup = new THREE.Group();
  optGroup.position.set(0, -0.22, 0.22);
  const optBody = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.34, 12), darkMetal);
  optBody.rotation.x = Math.PI / 2;
  optBody.castShadow = true;
  optGroup.add(optBody);
  const optLens = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), p.opticGlassMat);
  optLens.scale.set(1, 1, 0.45);
  optLens.position.z = 0.16;
  optGroup.add(optLens);
  pitchPivot.add(optGroup);

  // Tier 2+: Twin side focusing capacitor pods (total width <= 0.72, clears yoke ±0.48!)
  if (tier >= 2) {
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.50, 10), darkMetal);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(s * 0.31, -0.02, 0.14);
      pod.castShadow = true;
      pitchPivot.add(pod);

      const podGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.18, 10), accentMat);
      podGlow.rotation.x = Math.PI / 2;
      podGlow.position.set(s * 0.31, -0.02, 0.20);
      pitchPivot.add(podGlow);

      // Forward recessed focusing rail cheeks
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.52), p.armorMat);
      rail.position.set(s * 0.26, 0.01, 0.62);
      rail.castShadow = true;
      pitchPivot.add(rail);
    }
  }

  // Tier 3: Sweeping side stabilizer fins positioned forward of yoke plane (z > 0.32)
  if (tier === 3) {
    for (const s of [-1, 1]) {
      const stabShape = new THREE.Shape();
      stabShape.moveTo(0, -0.06);
      stabShape.lineTo(0.42, -0.02);
      stabShape.lineTo(0.56, 0.08);
      stabShape.lineTo(0.08, 0.10);
      stabShape.closePath();
      const stabGeo = new THREE.ExtrudeGeometry(stabShape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 1,
      });
      stabGeo.rotateY(-Math.PI / 2);
      stabGeo.translate(0.018, 0, 0);
      const stab = new THREE.Mesh(stabGeo, p.armorMat);
      stab.position.set(s * 0.26, 0.15, 0.34);
      stab.rotation.z = s * -0.45;
      stab.castShadow = true;
      pitchPivot.add(stab);
    }
  }

  // ── 4. RECOILING THERMAL LANCE BARREL (`recoilGroup`, slides along -Z) ────
  const recoilGroup = new THREE.Group();
  recoilGroup.position.set(0, 0.01, 0);
  pitchPivot.add(recoilGroup);

  const lanceLen = tier === 3 ? 1.50 : tier === 2 ? 1.32 : 1.14;
  const barrelStartZ = 0.44;
  const lancePts = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.23, 0.14),
    new THREE.Vector2(0.17, 0.22),
    new THREE.Vector2(0.15, 0.36),
    new THREE.Vector2(0.18, 0.38),
    new THREE.Vector2(0.18, 0.44),
    new THREE.Vector2(0.125, 0.46),
    new THREE.Vector2(0.12, lanceLen - 0.26),
    new THREE.Vector2(0.155, lanceLen - 0.22),
    new THREE.Vector2(0.155, lanceLen - 0.04),
    new THREE.Vector2(0.105, lanceLen),
    new THREE.Vector2(0.068, lanceLen),
    new THREE.Vector2(0.068, lanceLen - 0.14),
  ];
  const lanceGeo = new THREE.LatheGeometry(lancePts, 18);
  lanceGeo.rotateX(Math.PI / 2); // +Y -> +Z
  const lance = new THREE.Mesh(lanceGeo, p.gunmetalMat);
  lance.position.z = barrelStartZ;
  lance.castShadow = true;
  recoilGroup.add(lance);

  // Ribbed heatsink radiator fins along barrel middle
  const ringCount = tier === 3 ? 5 : tier === 2 ? 4 : 3;
  for (let i = 0; i < ringCount; i++) {
    const rz = barrelStartZ + 0.50 + i * 0.12;
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.032, 16), steelMat);
    fin.rotation.x = Math.PI / 2;
    fin.position.z = rz;
    recoilGroup.add(fin);
  }

  // Glowing focusing crystal optic ring seated near emitter tip
  const tipZ = barrelStartZ + lanceLen;
  const focusRing = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.022, 8, 22), p.opticGlassMat);
  focusRing.position.z = tipZ - 0.24;
  recoilGroup.add(focusRing);

  // Slotted emitter shroud bars + recessed dark thermal aperture bore
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.22), p.chromeMat);
    guard.position.set(Math.cos(a) * 0.135, Math.sin(a) * 0.135, tipZ - 0.11);
    guard.rotation.z = a;
    recoilGroup.add(guard);
  }
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.068, 12), p.boreDarkMat);
  bore.position.z = tipZ + 0.002;
  recoilGroup.add(bore);

  const lensCore = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), p.opticGlassMat);
  lensCore.scale.set(1, 1, 0.45);
  lensCore.position.z = tipZ - 0.02;
  recoilGroup.add(lensCore);

  // Tier 3: Tri-prong forward magnetic focusing claws around muzzle tip
  let finalTipZ = tipZ + 0.04;
  if (tier === 3) {
    const clawShape = new THREE.Shape();
    clawShape.moveTo(0, -0.025);
    clawShape.lineTo(0.28, -0.045);
    clawShape.lineTo(0.36, 0.025);
    clawShape.lineTo(0.24, 0.055);
    clawShape.lineTo(0, 0.032);
    clawShape.closePath();
    const clawGeo = new THREE.ExtrudeGeometry(clawShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    clawGeo.rotateY(-Math.PI / 2); // +shapeX -> +Z forward
    clawGeo.translate(0.021, 0, 0);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const clawPivot = new THREE.Group();
      clawPivot.rotation.z = a;
      const claw = new THREE.Mesh(clawGeo, p.armorMat);
      claw.position.set(0, 0.145, tipZ - 0.16);
      claw.rotation.x = 0.08;
      claw.castShadow = true;
      clawPivot.add(claw);

      const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.24), p.opticGlassMat);
      railGlow.position.set(0, 0.125, tipZ + 0.02);
      clawPivot.add(railGlow);

      recoilGroup.add(clawPivot);
    }
    finalTipZ = tipZ + 0.18;
  }

  // Exact muzzle tip marker inside recoilGroup
  muzzlePoint.position.set(0, 0, finalTipZ);
  recoilGroup.add(muzzlePoint);

  // Brief additive muzzle flash star burst at tip (hidden until firing; never mutates shared mats)
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0, 0, finalTipZ + 0.05);
  muzzleFlash.visible = false;
  const flashMat = new THREE.MeshBasicMaterial({
    color: tier === 3 ? 0xe5a2ff : 0xff7da6,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashCore = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.52, 6), flashMat);
  flashCore.rotation.x = Math.PI / 2;
  flashCore.position.z = 0.22;
  muzzleFlash.add(flashCore);

  const flashCross1 = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.14), flashMat);
  flashCross1.position.z = 0.02;
  muzzleFlash.add(flashCross1);
  const flashCross2 = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.54), flashMat);
  flashCross2.position.z = 0.02;
  muzzleFlash.add(flashCross2);
  recoilGroup.add(muzzleFlash);

  return { pitchPivot, recoilGroup, muzzleFlash };
}

// ═════════════════════════════════════════════════════════════════════════════
// 4. CEILING HYDRAULIC CRUSHER (`ceil_crusher`)
// Mounted flush on ceiling at local y = 0, hanging downward into -Y.
// Exact animation contracts:
//  - `crusherSlab` starts at y = -1.1; underside crush face/studs near local y = -0.48
//  - slab outer width/depth = 2.48 + tier * 0.2 (slabHalf = 1.24 + tier * 0.1)
//  - `crusherPistons` starts at y = -0.22 with geometry spanning y = 0 down to y = -1.0
//  - `muzzlePoint` at (0, -1.5, 0) on `root`
// ═════════════════════════════════════════════════════════════════════════════
export function buildCeilCrusherRig(
  root: THREE.Group,
  muzzlePoint: THREE.Object3D,
  haloRings: THREE.Object3D[],
  tier: 1 | 2 | 3,
  tex: TextureLibrary,
  steelMat: THREE.MeshStandardMaterial,
  darkMetal: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  accentHex: number
): { crusherSlab: THREE.Group; crusherPistons: THREE.Group } {
  const p = createMountedPalette(tex, tier, accentHex);

  const slabSize = 2.48 + tier * 0.2; // EXACT contract: T1=2.68, T2=2.88, T3=3.08
  const pistonOff = 0.78 + tier * 0.06; // T1=0.84, T2=0.90, T3=0.96

  // ── 1. STATIC CEILING GANTRY HOUSING (y: 0 down to -0.52) ──────────────────
  const housingSize = slabSize + 0.08;
  const housingShape = makeChamferRectShape(housingSize, housingSize, 0.28);
  const housingGeo = new THREE.ExtrudeGeometry(housingShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  housingGeo.rotateX(Math.PI / 2); // flush at ceiling, extends downward into -Y
  const housing = new THREE.Mesh(housingGeo, p.gunmetalMat);
  housing.position.y = -0.02;
  housing.castShadow = true;
  housing.receiveShadow = true;
  root.add(housing);

  // Heavy lower perimeter gantry collar rim (y: -0.34 -> -0.50)
  const rimH = 0.14;
  const rimW = 0.24;
  const halfH = housingSize * 0.5;
  for (const s of [-1, 1]) {
    const beamZ = new THREE.Mesh(new THREE.BoxGeometry(housingSize + 0.04, rimH, rimW), darkMetal);
    beamZ.position.set(0, -0.42, s * (halfH - rimW * 0.5 + 0.02));
    beamZ.castShadow = true;
    root.add(beamZ);

    const beamX = new THREE.Mesh(new THREE.BoxGeometry(rimW, rimH, housingSize - rimW * 1.4), darkMetal);
    beamX.position.set(s * (halfH - rimW * 0.5 + 0.02), -0.42, 0);
    beamX.castShadow = true;
    root.add(beamX);

    // Hazard warning trim bands wrapping all 4 outer sides of the gantry fascia
    const hazZ = new THREE.Mesh(new THREE.BoxGeometry(housingSize - 0.36, 0.11, 0.035), p.hazardMat);
    hazZ.position.set(0, -0.26, s * (halfH + 0.035));
    root.add(hazZ);

    const hazX = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, housingSize - 0.36), p.hazardMat);
    hazX.position.set(s * (halfH + 0.035), -0.26, 0);
    root.add(hazX);
  }

  // Diagonal corner girder gussets
  const cornerGussetShape = new THREE.Shape();
  cornerGussetShape.moveTo(0, 0);
  cornerGussetShape.lineTo(0.28, 0);
  cornerGussetShape.lineTo(0.08, -0.42);
  cornerGussetShape.lineTo(0, -0.42);
  cornerGussetShape.closePath();
  const cornerGussetGeo = new THREE.ExtrudeGeometry(cornerGussetShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  cornerGussetGeo.translate(0, 0, -0.04);

  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const g = new THREE.Mesh(cornerGussetGeo, p.armorMat);
    g.position.set(Math.cos(a) * (halfH - 0.28), -0.06, Math.sin(a) * (halfH - 0.28));
    g.rotation.y = -a;
    g.castShadow = true;
    root.add(g);
  }

  // Twin overhead hydraulic pump drums & curved hoses feeding corner piston sockets
  const pumpGeo = buildDomedTankGeometry(0.16, 0.72, 14);
  pumpGeo.rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) {
    const pump = new THREE.Mesh(pumpGeo, p.armorMat);
    pump.position.set(0, -0.34, s * 0.42);
    pump.castShadow = true;
    root.add(pump);

    const pumpBand = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.018, 6, 18), p.brassMat);
    pumpBand.rotation.y = Math.PI / 2;
    pumpBand.position.set(0, -0.34, s * 0.42);
    root.add(pumpBand);

    for (const sx of [-1, 1]) {
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.42, -0.34, s * 0.42),
        new THREE.Vector3(sx * 0.62, -0.44, s * 0.56),
        new THREE.Vector3(sx * pistonOff, -0.42, s * pistonOff),
      ]);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, 0.032, 6, false), p.rubberMat);
      root.add(hose);
    }
  }

  // 4 recessed ceiling piston sockets
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.22, 12), darkMetal);
      socket.position.set(sx * pistonOff, -0.38, sz * pistonOff);
      socket.castShadow = true;
      root.add(socket);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 7, 16), p.brassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(sx * pistonOff, -0.49, sz * pistonOff);
      root.add(collar);
    }
  }

  // Tier 2+: Heavy double-webbed gantry reinforcement cross-beams
  if (tier >= 2) {
    for (const axis of [0, Math.PI / 2]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(housingSize - 0.36, 0.14, 0.18), steelMat);
      cross.position.y = -0.44;
      cross.rotation.y = axis;
      cross.castShadow = true;
      root.add(cross);
    }
  }

  // Tier 3: Corner warning beacon pips + horizontal pulsing charge halo ring
  if (tier === 3) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), p.opticGlassMat);
        beacon.position.set(sx * (halfH - 0.18), -0.50, sz * (halfH - 0.18));
        root.add(beacon);
      }
    }
    const chargeHalo = createHorizontalHaloGroup(0.68, 0.032, p.opticGlassMat, p.chromeMat, 6);
    chargeHalo.position.y = -0.56;
    root.add(chargeHalo);
    haloRings.push(chargeHalo);
  }

  // ── 2. TELESCOPING HYDRAULIC PISTONS (`crusherPistons`, y: 0 down to -1.0) ──
  const crusherPistons = new THREE.Group();
  crusherPistons.position.y = -0.22;
  crusherPistons.scale.y = 0.88; // retracted (-0.22 - 0.88 = -1.10)

  const shaftGeo = new THREE.CylinderGeometry(0.088, 0.088, 1.0, 12);
  const sleeveGeo = new THREE.CylinderGeometry(0.135, 0.138, 0.24, 12);
  const sealGeo = new THREE.CylinderGeometry(0.152, 0.152, 0.035, 12);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * pistonOff;
      const pz = sz * pistonOff;

      // Full-length gleaming chrome ram spanning strictly y = 0 down to y = -1.0
      const shaft = new THREE.Mesh(shaftGeo, p.chromeMat);
      shaft.position.set(px, -0.5, pz);
      shaft.castShadow = true;
      crusherPistons.add(shaft);

      // Upper outer dark sleeve collar (short so vertical scaling feels natural)
      const sleeve = new THREE.Mesh(sleeveGeo, darkMetal);
      sleeve.position.set(px, -0.12, pz);
      sleeve.castShadow = true;
      crusherPistons.add(sleeve);

      const seal = new THREE.Mesh(sealGeo, p.brassMat);
      seal.position.set(px, -0.24, pz);
      crusherPistons.add(seal);
    }
  }
  root.add(crusherPistons);

  // ── 3. SLAMMING ANVIL PRESS (`crusherSlab`, starts at y = -1.1) ────────────
  const crusherSlab = new THREE.Group();
  crusherSlab.position.y = -1.1;

  const halfS = slabSize * 0.5;
  // Main beveled cast-steel anvil slab (local y: +0.12 down to -0.34)
  const slabShape = makeChamferRectShape(slabSize, slabSize, 0.22);
  const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  slabGeo.rotateX(Math.PI / 2);
  const slabCore = new THREE.Mesh(slabGeo, tier === 3 ? p.gunmetalMat : p.armorMat);
  slabCore.position.y = 0.09; // spans +0.12 down to -0.36
  slabCore.castShadow = true;
  slabCore.receiveShadow = true;
  crusherSlab.add(slabCore);

  // Lower forged impact skirt plate (sits right at y = -0.34)
  const impactPlate = new THREE.Mesh(
    new THREE.BoxGeometry(slabSize - 0.16, 0.08, slabSize - 0.16),
    darkMetal
  );
  impactPlate.position.y = -0.35;
  impactPlate.receiveShadow = true;
  crusherSlab.add(impactPlate);

  // Recessed top stiffening cross-ribs on anvil crown
  const ribCrossLen = slabSize - 0.56;
  for (const rot of [0, Math.PI / 2]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(ribCrossLen, 0.09, 0.22), steelMat);
    rib.position.y = 0.14;
    rib.rotation.y = rot;
    rib.castShadow = true;
    crusherSlab.add(rib);
  }
  // Central anvil top cap boss
  const centerBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 8), darkMetal);
  centerBoss.position.y = 0.16;
  crusherSlab.add(centerBoss);

  // 4 corner bolted piston socket bosses receiving the telescoping rams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 12), darkMetal);
      boss.position.set(sx * pistonOff, 0.16, sz * pistonOff);
      boss.castShadow = true;
      crusherSlab.add(boss);

      const bossRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 6, 16), p.chromeMat);
      bossRing.rotation.x = Math.PI / 2;
      bossRing.position.set(sx * pistonOff, 0.24, sz * pistonOff);
      crusherSlab.add(bossRing);

      // Tier 3: Shock-absorber reinforcement collar towers around corner bosses
      if (tier === 3) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 8), p.armorMat);
        tower.position.set(sx * pistonOff, 0.10, sz * pistonOff);
        tower.castShadow = true;
        crusherSlab.add(tower);
      }
    }
  }

  // Industrial hazard warning band wrapping slab perimeter
  for (const s of [-1, 1]) {
    const stripZ = new THREE.Mesh(new THREE.BoxGeometry(slabSize - 0.30, 0.12, 0.036), p.hazardMat);
    stripZ.position.set(0, -0.14, s * (halfS + 0.035));
    crusherSlab.add(stripZ);

    const stripX = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.12, slabSize - 0.30), p.hazardMat);
    stripX.position.set(s * (halfS + 0.035), -0.14, 0);
    crusherSlab.add(stripX);
  }

  // Tier 2+: Corner armor bumper blocks, kinetic charge vents & forged edge teeth brackets
  if (tier >= 2) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), darkMetal);
        bumper.position.set(sx * (halfS - 0.08), -0.10, sz * (halfS - 0.08));
        bumper.castShadow = true;
        crusherSlab.add(bumper);
      }
    }

    for (const s of [-1, 1]) {
      // Glowing kinetic charge vent behind louver bars on all 4 faces
      const ventZ = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.09, 0.045), p.opticGlassMat);
      ventZ.position.set(0, 0.01, s * (halfS + 0.03));
      crusherSlab.add(ventZ);
      const ventX = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, 0.86), p.opticGlassMat);
      ventX.position.set(s * (halfS + 0.03), 0.01, 0);
      crusherSlab.add(ventX);

      // Louver slats over vents
      for (let k = -1; k <= 1; k++) {
        const barZ = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.13, 0.055), steelMat);
        barZ.position.set(k * 0.24, 0.01, s * (halfS + 0.04));
        crusherSlab.add(barZ);
        const barX = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.036), steelMat);
        barX.position.set(s * (halfS + 0.04), 0.01, k * 0.24);
        crusherSlab.add(barX);
      }

      // Forged steel edge teeth brackets protruding down along lower lip
      for (let t = -1; t <= 1; t++) {
        const toothZ = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), steelMat);
        toothZ.rotation.x = Math.PI;
        toothZ.rotation.y = Math.PI / 4;
        toothZ.position.set(t * 0.64, -0.39, s * (halfS - 0.14));
        crusherSlab.add(toothZ);

        const toothX = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), steelMat);
        toothX.rotation.x = Math.PI;
        toothX.rotation.y = Math.PI / 4;
        toothX.position.set(s * (halfS - 0.14), -0.39, t * 0.64);
        crusherSlab.add(toothX);
      }
    }
  }

  // Tier 3: Dual-stepped titanium crown, plasma-heat edge strips & underside magma emitter
  if (tier === 3) {
    const stepShape = makeChamferRectShape(slabSize - 0.48, slabSize - 0.48, 0.18);
    const stepGeo = new THREE.ExtrudeGeometry(stepShape, {
      depth: 0.10,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    stepGeo.rotateX(Math.PI / 2);
    const upperStep = new THREE.Mesh(stepGeo, p.armorMat);
    upperStep.position.y = 0.20;
    upperStep.castShadow = true;
    crusherSlab.add(upperStep);

    for (const s of [-1, 1]) {
      const heatZ = new THREE.Mesh(new THREE.BoxGeometry(slabSize - 0.12, 0.055, 0.04), accentMat);
      heatZ.position.set(0, -0.31, s * (halfS + 0.032));
      crusherSlab.add(heatZ);

      const heatX = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, slabSize - 0.12), accentMat);
      heatX.position.set(s * (halfS + 0.032), -0.31, 0);
      crusherSlab.add(heatX);

      // Angled outer deflector skirts
      const skirtZ = new THREE.Mesh(new THREE.BoxGeometry(slabSize - 0.22, 0.08, 0.12), darkMetal);
      skirtZ.position.set(0, -0.31, s * (halfS + 0.05));
      skirtZ.rotation.x = s * 0.42;
      crusherSlab.add(skirtZ);

      const skirtX = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, slabSize - 0.22), darkMetal);
      skirtX.position.set(s * (halfS + 0.05), -0.31, 0);
      skirtX.rotation.z = s * -0.42;
      crusherSlab.add(skirtX);
    }

    // Glowing recessed underside kinetic core plate
    const corePlate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.84), p.opticGlassMat);
    corePlate.position.y = -0.385;
    crusherSlab.add(corePlate);
  }

  // ── Forged Pyramidal Tungsten Crush Studs (tips at local y ≈ -0.48 to -0.52) ──
  const gridN = tier === 1 ? 3 : 4; // T1: 9 studs, T2 & T3: 16 denser hammer spikes
  const studSpan = slabSize - 0.72;
  const studBaseGeo = new THREE.CylinderGeometry(0.135, 0.155, 0.05, 4);
  studBaseGeo.rotateY(Math.PI / 4);
  const studConeGeo = new THREE.ConeGeometry(tier === 1 ? 0.135 : 0.115, 0.18, 4);
  studConeGeo.rotateX(Math.PI);
  studConeGeo.rotateY(Math.PI / 4);

  const studTipGlowGeo = new THREE.ConeGeometry(0.062, 0.075, 4);
  studTipGlowGeo.rotateX(Math.PI);
  studTipGlowGeo.rotateY(Math.PI / 4);

  const tungstenMat = new THREE.MeshStandardMaterial({
    color: tier === 3 ? 0x454e5e : 0x5c6675,
    roughness: 0.28,
    metalness: 0.92,
  });

  for (let gx = 0; gx < gridN; gx++) {
    for (let gz = 0; gz < gridN; gz++) {
      const sx = (gx / (gridN - 1) - 0.5) * studSpan;
      const sz = (gz / (gridN - 1) - 0.5) * studSpan;

      const base = new THREE.Mesh(studBaseGeo, darkMetal);
      base.position.set(sx, -0.385, sz);
      crusherSlab.add(base);

      const spike = new THREE.Mesh(studConeGeo, tungstenMat);
      spike.position.set(sx, -0.43, sz);
      spike.castShadow = true;
      crusherSlab.add(spike);

      if (tier === 3) {
        const hotTip = new THREE.Mesh(studTipGlowGeo, accentMat);
        hotTip.position.set(sx, -0.485, sz);
        crusherSlab.add(hotTip);
      }
    }
  }

  root.add(crusherSlab);
  muzzlePoint.position.set(0, -1.5, 0);
  root.add(muzzlePoint);

  return { crusherSlab, crusherPistons };
}
