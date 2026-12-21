import * as THREE from 'three';
import type { AlienAnimState, AlienSpeciesId } from '../types';
import type { TextureLibrary } from '../graphics/textures';
import { batchStaticMeshes } from '../graphics/staticBatcher';

export interface LimbRig {
  pivot: THREE.Object3D;
  phase: number;
  side: number;
  amp: number;
  baseRx: number;
  baseRy: number;
  baseRz: number;
}

export interface TentacleSegmentRig {
  group: THREE.Object3D;
  phase: number;
  idx: number;
  amp: number;
  baseRx: number;
  baseRz: number;
}

export interface AlienVisualRig {
  root: THREE.Group;
  body: THREE.Group;
  head?: THREE.Object3D;
  innerJaw?: THREE.Object3D;
  tailSegments: THREE.Object3D[];
  legs: LimbRig[];
  arms: LimbRig[];
  tentacles: TentacleSegmentRig[][];
  pulsingParts: Array<{ mesh: THREE.Object3D; baseScale: THREE.Vector3; speed: number; amp: number; phase: number }>;
  emissiveMats: Array<{ mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial; baseIntensity: number }>;
  statusMats: Array<{ mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial; baseColor: THREE.Color; baseIntensity: number }>;
  clonedMaterials?: THREE.Material[];
  weakSpotMesh?: THREE.Object3D;
  species: AlienSpeciesId;
  baseY: number;
  hitFlash: number;
  deathTime: number;
  attackPhase: number;
}

/**
 * Generates a tapered organic tube geometry along a CatmullRomCurve3.
 * Essential for realistic tentacles, ribbed tails, horns, fangs, and curved chitin blades.
 */
function createTaperedTube(
  points: THREE.Vector3[],
  radiusFn: (t: number, angle: number) => number,
  tubularSegments = 20,
  radialSegments = 10
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);
      const r = Math.max(0.004, radiusFn(t, theta));
      const nx = cos * N.x + sin * B.x;
      const ny = cos * N.y + sin * B.y;
      const nz = cos * N.z + sin * B.z;
      positions.push(p.x + r * nx, p.y + r * ny, p.z + r * nz);
      uvs.push(t * 2, v);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeSegmentedTentacle(
  segments: number,
  segLen: number,
  baseRadius: number,
  tipRadius: number,
  mat: THREE.Material,
  glowMat: THREE.Material | null,
  phase: number,
  amp = 0.24
): { root: THREE.Group; chain: TentacleSegmentRig[] } {
  const root = new THREE.Group();
  const chain: TentacleSegmentRig[] = [];
  let parent: THREE.Object3D = root;
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const r0 = THREE.MathUtils.lerp(baseRadius, tipRadius, t0);
    const r1 = THREE.MathUtils.lerp(baseRadius, tipRadius, t1);
    const grp = new THREE.Group();
    if (i > 0) grp.position.set(0, -segLen, 0);

    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r0, r1, segLen * 1.12, 9),
      mat
    );
    mesh.position.y = -segLen * 0.5;
    mesh.castShadow = i < 2;
    grp.add(mesh);

    // Organic knuckle/suction bulge
    if (glowMat && i >= 1 && i < segments - 1) {
      const node = new THREE.Mesh(
        new THREE.SphereGeometry(r0 * 0.56, 7, 6),
        glowMat
      );
      node.position.set(0, -segLen * 0.5, r0 * 0.65);
      grp.add(node);
    }

    parent.add(grp);
    chain.push({ group: grp, phase, idx: i, amp, baseRx: 0, baseRz: 0 });
    parent = grp;
  }
  return { root, chain };
}

function makeSegmentedTail(
  segments: number,
  segLen: number,
  baseRadius: number,
  mat: THREE.Material,
  bladeMat: THREE.Material
): { root: THREE.Group; parts: THREE.Object3D[] } {
  const root = new THREE.Group();
  const parts: THREE.Object3D[] = [];
  let parent: THREE.Object3D = root;
  for (let i = 0; i < segments; i++) {
    const t = i / segments;
    const r0 = baseRadius * (1 - t * 0.72);
    const r1 = baseRadius * (1 - (t + 1 / segments) * 0.72);
    const seg = new THREE.Group();
    if (i > 0) seg.position.set(0, 0, -segLen);

    const bone = new THREE.Mesh(
      new THREE.CylinderGeometry(r1, r0, segLen * 1.1, 8),
      mat
    );
    bone.rotation.x = Math.PI / 2;
    bone.position.z = -segLen * 0.5;
    bone.castShadow = i < 2;
    seg.add(bone);

    // Vertebral ridge spine
    const spine = new THREE.Mesh(
      new THREE.ConeGeometry(r0 * 0.42, r0 * 1.65, 5),
      mat
    );
    spine.position.set(0, r0 * 0.9, -segLen * 0.45);
    spine.rotation.x = -0.55;
    seg.add(spine);

    // Razor tip blade on final segment
    if (i === segments - 1) {
      const bladeGeo = createTaperedTube(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.14, -segLen * 0.9),
          new THREE.Vector3(0, -0.02, -segLen * 2.2),
        ],
        (u) => 0.12 * Math.sin(u * Math.PI) * (1.2 - u * 0.4) + 0.01,
        12,
        6
      );
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.scale.set(0.32, 1.3, 1);
      seg.add(blade);
    }

    parent.add(seg);
    parts.push(seg);
    parent = seg;
  }
  return { root, parts };
}

function buildDrone(tex: TextureLibrary): AlienVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const fleshMat = new THREE.MeshPhysicalMaterial({
    map: tex.paleBioFlesh.map,
    normalMap: tex.paleBioFlesh.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: tex.paleBioFlesh.roughnessMap,
    roughness: 0.32,
    metalness: 0.05,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    sheen: 0.4,
    sheenColor: new THREE.Color(0x9e3a4a),
  });
  const sacMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x9f2c48),
    emissive: new THREE.Color(0xd9385a),
    emissiveIntensity: 0.78,
    roughness: 0.16,
    transparent: true,
    opacity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const darkChitin = new THREE.MeshPhysicalMaterial({
    map: tex.obsidianChitin.map,
    normalMap: tex.obsidianChitin.normalMap,
    roughness: 0.28,
    metalness: 0.2,
    clearcoat: 0.9,
  });

  // Low muscular arachnid thorax
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), fleshMat);
  torso.scale.set(1.05, 0.56, 1.35);
  torso.position.set(0, 0.48, 0);
  torso.castShadow = true;
  body.add(torso);

  // Dorsal carapace armor plates
  for (let i = 0; i < 4; i++) {
    const plate = new THREE.Mesh(
      new THREE.SphereGeometry(0.38 - i * 0.04, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      fleshMat
    );
    plate.position.set(0, 0.54 - i * 0.02, 0.32 - i * 0.24);
    plate.scale.set(1.1, 0.58, 0.75);
    plate.rotation.x = -0.25;
    plate.castShadow = true;
    body.add(plate);
  }

  // Pulsing dorsal bio-sac
  const sac = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), sacMat);
  sac.scale.set(0.95, 0.78, 1.25);
  sac.position.set(0, 0.68, -0.3);
  body.add(sac);

  // Fierce mandibles
  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.58);
  body.add(head);
  for (const s of [-1, 1]) {
    const fangGeo = createTaperedTube(
      [
        new THREE.Vector3(s * 0.16, 0, 0),
        new THREE.Vector3(s * 0.28, -0.08, 0.28),
        new THREE.Vector3(s * 0.08, -0.1, 0.46),
      ],
      (t) => 0.075 * (1 - t * 0.85),
      10,
      7
    );
    const fang = new THREE.Mesh(fangGeo, darkChitin);
    head.add(fang);

    // Beady glossy eyes
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd066 })
    );
    eye.position.set(s * 0.18, 0.12, 0.12);
    head.add(eye);
  }

  // 8 Articulated spider/facehugger legs
  const legs: LimbRig[] = [];
  const zOffsets = [0.42, 0.14, -0.14, -0.42];
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.34, 0.44, zOffsets[i]);
      const legGeo = createTaperedTube(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(s * 0.42, 0.34, (1.5 - i) * 0.14),
          new THREE.Vector3(s * 0.78, -0.05, (1.5 - i) * 0.22),
          new THREE.Vector3(s * 0.92, -0.44, (1.5 - i) * 0.26),
        ],
        (t) => 0.068 * (1 - t * 0.65) + 0.015 * Math.sin(t * Math.PI * 6),
        14,
        7
      );
      const legMesh = new THREE.Mesh(legGeo, fleshMat);
      legMesh.castShadow = true;
      pivot.add(legMesh);
      body.add(pivot);
      legs.push({
        pivot,
        phase: i * 1.15 + (s > 0 ? 0 : Math.PI),
        side: s,
        amp: 0.28,
        baseRx: 0,
        baseRy: 0,
        baseRz: 0,
      });
    }
  }

  // Curled whip tail
  const tail = makeSegmentedTail(7, 0.28, 0.11, fleshMat, darkChitin);
  tail.root.position.set(0, 0.56, -0.58);
  tail.root.rotation.x = 0.75;
  body.add(tail.root);

  return {
    root,
    body,
    head,
    tailSegments: tail.parts,
    legs,
    arms: [],
    tentacles: [],
    pulsingParts: [{ mesh: sac, baseScale: sac.scale.clone(), speed: 4.5, amp: 0.13, phase: 0 }],
    emissiveMats: [{ mat: sacMat, baseIntensity: 0.75 }],
    statusMats: [
      { mat: fleshMat, baseColor: fleshMat.emissive.clone(), baseIntensity: fleshMat.emissiveIntensity },
      { mat: darkChitin, baseColor: darkChitin.emissive.clone(), baseIntensity: darkChitin.emissiveIntensity },
    ],
    weakSpotMesh: sac,
    species: 'drone',
    baseY: 0,
    hitFlash: 0,
    deathTime: 0,
    attackPhase: 0,
  };
}

function buildStalker(tex: TextureLibrary): AlienVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const chitinMat = new THREE.MeshPhysicalMaterial({
    map: tex.obsidianChitin.map,
    normalMap: tex.obsidianChitin.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: tex.obsidianChitin.roughnessMap,
    roughness: 0.26,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.16,
    reflectivity: 0.85,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0x3b3532,
    roughness: 0.44,
    metalness: 0.22,
  });
  const fangMat = new THREE.MeshStandardMaterial({
    color: 0x8b929c,
    roughness: 0.16,
    metalness: 0.88,
  });
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0x05090d,
    roughness: 0.14,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: 0.72,
  });
  const jawGlowMat = new THREE.MeshStandardMaterial({
    color: 0x389a4e,
    emissive: 0x26ff62,
    emissiveIntensity: 0.62,
    roughness: 0.16,
  });

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), chitinMat);
  pelvis.position.set(0, 1.15, -0.05);
  pelvis.scale.set(0.95, 0.85, 1.25);
  pelvis.castShadow = true;
  body.add(pelvis);

  // Tapered sinewy waist & arched ribcage torso
  const torsoGeo = createTaperedTube(
    [
      new THREE.Vector3(0, 1.15, -0.05),
      new THREE.Vector3(0, 1.52, 0.08),
      new THREE.Vector3(0, 1.92, 0.26),
    ],
    (t) => 0.2 + Math.sin(t * Math.PI * 0.82) * 0.2 + 0.03 * Math.sin(t * Math.PI * 10),
    18,
    12
  );
  const torso = new THREE.Mesh(torsoGeo, chitinMat);
  torso.scale.set(1.08, 1, 0.88);
  torso.castShadow = true;
  body.add(torso);

  // Sculpted external ribcage rings
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.24 + Math.sin(t * Math.PI) * 0.12, 0.032, 7, 16, Math.PI * 1.45),
      chitinMat
    );
    rib.position.set(0, 1.42 + t * 0.44, 0.06 + t * 0.2);
    rib.rotation.set(Math.PI * 0.38, 0, Math.PI * 0.775);
    rib.castShadow = true;
    body.add(rib);
  }

  // Iconic 4 curved dorsal biomechanical exhaust tubes!
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const tubeGeo = createTaperedTube(
        [
          new THREE.Vector3(s * (0.14 + j * 0.06), 1.82 - j * 0.18, 0.06),
          new THREE.Vector3(s * (0.24 + j * 0.09), 2.15 - j * 0.14, -0.26),
          new THREE.Vector3(s * (0.26 + j * 0.1), 2.38 - j * 0.1, -0.58 - j * 0.08),
        ],
        (t) => 0.065 * (1 - t * 0.25) + 0.012 * Math.sin(t * Math.PI * 10),
        12,
        8
      );
      const tMesh = new THREE.Mesh(tubeGeo, chitinMat);
      tMesh.castShadow = true;
      body.add(tMesh);
    }
  }

  // Elongated Head assembly with smoked translucent dome over ridged inner skull
  const head = new THREE.Group();
  head.position.set(0, 2.02, 0.38);
  body.add(head);

  // Inner pale bone skull (visible through translucent dome!)
  const innerSkullGeo = createTaperedTube(
    [
      new THREE.Vector3(0, 0.04, 0.45),
      new THREE.Vector3(0, 0.14, 0.12),
      new THREE.Vector3(0, 0.18, -0.45),
      new THREE.Vector3(0, 0.08, -0.92),
    ],
    (t) => 0.145 * Math.sin(Math.pow(t, 0.65) * Math.PI * 0.92) + 0.045,
    14,
    10
  );
  const innerSkull = new THREE.Mesh(innerSkullGeo, boneMat);
  innerSkull.scale.set(0.84, 0.88, 1);
  head.add(innerSkull);

  // Empty dark eye sockets on inner skull
  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x05080a })
    );
    socket.position.set(s * 0.085, 0.09, 0.38);
    head.add(socket);
  }

  // Translucent glossy outer dome
  const domeGeo = createTaperedTube(
    [
      new THREE.Vector3(0, 0.05, 0.56),
      new THREE.Vector3(0, 0.19, 0.15),
      new THREE.Vector3(0, 0.24, -0.58),
      new THREE.Vector3(0, 0.12, -1.16),
    ],
    (t) => 0.2 * Math.sin(Math.pow(t, 0.62) * Math.PI * 0.92) + 0.06,
    18,
    14
  );
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.scale.set(0.82, 0.95, 1);
  dome.castShadow = true;
  head.add(dome);

  // Sculpted organic snarling jaws (zero boxy edges!)
  const upperJawGeo = createTaperedTube(
    [
      new THREE.Vector3(-0.14, -0.06, 0.25),
      new THREE.Vector3(0, -0.04, 0.56),
      new THREE.Vector3(0.14, -0.06, 0.25),
    ],
    (t) => 0.075 * Math.sin(t * Math.PI) + 0.025,
    12,
    8
  );
  head.add(new THREE.Mesh(upperJawGeo, chitinMat));

  const lowerJawGeo = createTaperedTube(
    [
      new THREE.Vector3(-0.12, -0.18, 0.24),
      new THREE.Vector3(0, -0.22, 0.54),
      new THREE.Vector3(0.12, -0.18, 0.24),
    ],
    (t) => 0.055 * Math.sin(t * Math.PI) + 0.02,
    12,
    8
  );
  head.add(new THREE.Mesh(lowerJawGeo, chitinMat));

  // Needle-sharp chrome fangs curving inward
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    const x = -0.11 + u * 0.22;
    const z = 0.54 - Math.pow(Math.abs(u - 0.5) * 2, 2) * 0.14;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.075, 5), fangMat);
    tooth.position.set(x, -0.09, z);
    tooth.rotation.x = Math.PI - 0.18;
    head.add(tooth);
    const lTooth = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.058, 5), fangMat);
    lTooth.position.set(x * 0.9, -0.17, z - 0.02);
    lTooth.rotation.x = 0.18;
    head.add(lTooth);
  }

  // Sinister metallic inner pharyngeal jaw tucked inside the mouth (with subtle acid glint)
  const innerJaw = new THREE.Group();
  innerJaw.position.set(0, -0.12, 0.24);
  const iShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.26, 7), chitinMat);
  iShaft.rotation.x = Math.PI / 2;
  iShaft.position.z = 0.08;
  innerJaw.add(iShaft);
  const iHead = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 6), fangMat);
  iHead.rotation.x = Math.PI / 2;
  iHead.position.z = 0.24;
  innerJaw.add(iHead);
  const iDrool = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), jawGlowMat);
  iDrool.position.set(0, -0.035, 0.22);
  innerJaw.add(iDrool);
  head.add(innerJaw);

  // Articulated Digitigrade Legs
  const legs: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.24, 1.15, -0.04);
    const legGeo = createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.16, -0.45, 0.24),
        new THREE.Vector3(s * 0.12, -0.82, -0.18),
        new THREE.Vector3(s * 0.12, -1.14, 0.08),
      ],
      (t) => 0.12 * (1 - t * 0.55) + 0.015,
      14,
      8
    );
    const lMesh = new THREE.Mesh(legGeo, chitinMat);
    lMesh.castShadow = true;
    hip.add(lMesh);
    // Claws
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.22, 5), boneMat);
      claw.position.set(s * 0.12 + c * 0.055, -1.14, 0.22);
      claw.rotation.x = Math.PI * 0.52;
      hip.add(claw);
    }
    body.add(hip);
    legs.push({ pivot: hip, phase: s > 0 ? 0 : Math.PI, side: s, amp: 0.48, baseRx: 0, baseRy: 0, baseRz: 0 });
  }

  // Long clawed Arms
  const arms: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 0.34, 1.82, 0.22);
    const armGeo = createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.24, -0.38, 0.18),
        new THREE.Vector3(s * 0.22, -0.78, 0.48),
      ],
      (t) => 0.088 * (1 - t * 0.52) + 0.012,
      12,
      8
    );
    const aMesh = new THREE.Mesh(armGeo, chitinMat);
    aMesh.castShadow = true;
    sh.add(aMesh);
    for (let c = -1; c <= 1; c++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.32, 5), boneMat);
      blade.position.set(s * 0.22 + c * 0.045, -0.84, 0.62);
      blade.rotation.x = Math.PI * 0.68;
      sh.add(blade);
    }
    body.add(sh);
    arms.push({ pivot: sh, phase: s > 0 ? Math.PI : 0, side: s, amp: 0.34, baseRx: 0, baseRy: 0, baseRz: 0 });
  }

  // Long sweeping dark obsidian bladed tail
  const tail = makeSegmentedTail(9, 0.34, 0.13, chitinMat, fangMat);
  tail.root.position.set(0, 1.15, -0.25);
  tail.root.rotation.x = 0.22;
  body.add(tail.root);

  return {
    root,
    body,
    head,
    innerJaw,
    tailSegments: tail.parts,
    legs,
    arms,
    tentacles: [],
    pulsingParts: [],
    emissiveMats: [{ mat: jawGlowMat, baseIntensity: 0.62 }],
    statusMats: [
      { mat: chitinMat, baseColor: chitinMat.emissive.clone(), baseIntensity: chitinMat.emissiveIntensity },
      { mat: domeMat, baseColor: domeMat.emissive.clone(), baseIntensity: domeMat.emissiveIntensity },
    ],
    weakSpotMesh: dome,
    species: 'stalker',
    baseY: 0,
    hitFlash: 0,
    deathTime: 0,
    attackPhase: 0,
  };
}

function buildMindSquid(tex: TextureLibrary): AlienVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const mantleMat = new THREE.MeshPhysicalMaterial({
    map: tex.squidMantle.map,
    normalMap: tex.squidMantle.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: tex.squidMantle.roughnessMap,
    emissiveMap: tex.squidMantle.emissiveMap,
    emissive: new THREE.Color(0x2fb8e8),
    emissiveIntensity: 0.52,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.16,
    sheen: 0.75,
    sheenColor: new THREE.Color(0x5a28b8),
  });
  const tentacleMat = new THREE.MeshPhysicalMaterial({
    color: 0x251738,
    roughness: 0.28,
    clearcoat: 0.9,
    clearcoatRoughness: 0.18,
  });
  const glowNodeMat = new THREE.MeshStandardMaterial({
    color: 0x4ad4f5,
    emissive: 0x22b8e8,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x7c34c4,
    emissive: 0x621cd4,
    emissiveIntensity: 0.78,
    roughness: 0.18,
    transparent: true,
    opacity: 0.85,
  });

  // Sleek deep-sea vampire-squid bell mantle
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    const y = t * 2.05;
    const bell = t < 0.25 ? 0.54 + Math.sin(t * Math.PI * 2) * 0.22 : Math.sin(Math.pow((t - 0.1) / 0.9, 0.75) * Math.PI) * 0.78;
    const r = Math.max(0.03, bell * (1 + 0.035 * Math.sin(t * Math.PI * 8)));
    profile.push(new THREE.Vector2(r, y));
  }
  const mantle = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), mantleMat);
  mantle.position.set(0, -0.35, 0);
  mantle.scale.set(0.95, 1.05, 1.12);
  mantle.castShadow = true;
  body.add(mantle);

  // Lateral undulating fins
  for (const s of [-1, 1]) {
    const finGeo = new THREE.Shape();
    finGeo.moveTo(0, 0);
    finGeo.quadraticCurveTo(0.82, 0.45, 0.45, 1.15);
    finGeo.quadraticCurveTo(0.18, 1.5, 0, 1.35);
    finGeo.closePath();
    const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finGeo, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), mantleMat);
    fin.position.set(s * 0.42, 0.15, -0.15);
    fin.rotation.y = s > 0 ? -0.35 : Math.PI + 0.35;
    body.add(fin);
  }

  // Pulsing internal neural core visible through ventral collar
  const brainCore = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), coreMat);
  brainCore.position.set(0, 0.45, 0.24);
  body.add(brainCore);

  // Ring of eerie glossy abyssal eyes with cyan pinpoint irises
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x05080f, roughness: 0.05, clearcoat: 1.0 });
  for (let i = 0; i < 6; i++) {
    const a = -1.15 + (i / 5) * 2.3;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), eyeMat);
    eye.position.set(Math.sin(a) * 0.56, -0.12 + (i % 2) * 0.12, Math.cos(a) * 0.62);
    body.add(eye);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 7), glowNodeMat);
    iris.position.set(Math.sin(a) * 0.65, -0.12 + (i % 2) * 0.12, Math.cos(a) * 0.7);
    body.add(iris);
  }

  // Chitinous beak cluster beneath collar
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 6), eyeMat);
    beak.position.set(Math.cos(a) * 0.14, -0.45, Math.sin(a) * 0.14);
    beak.rotation.x = Math.PI + Math.sin(a) * 0.35;
    beak.rotation.z = -Math.cos(a) * 0.35;
    body.add(beak);
  }

  // 6 long undulating multi-segment tentacles flaring menacingly outward + 2 trailing hunting whips
  const tentacles: TentacleSegmentRig[][] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const isWhip = i === 2 || i === 6;
    const segLen = isWhip ? 0.56 : 0.38;
    const { root: tRoot, chain } = makeSegmentedTentacle(
      isWhip ? 7 : 6,
      segLen,
      isWhip ? 0.11 : 0.135,
      0.018,
      tentacleMat,
      glowNodeMat,
      i * 0.9,
      isWhip ? 0.34 : 0.28
    );
    tRoot.position.set(Math.cos(a) * 0.48, -0.32, Math.sin(a) * 0.5);
    tRoot.rotation.z = -Math.cos(a) * (isWhip ? 0.72 : 0.48);
    tRoot.rotation.x = Math.sin(a) * (isWhip ? 0.65 : 0.44);
    body.add(tRoot);
    tentacles.push(chain);
  }

  return {
    root,
    body,
    tailSegments: [],
    legs: [],
    arms: [],
    tentacles,
    pulsingParts: [
      { mesh: mantle, baseScale: mantle.scale.clone(), speed: 2.3, amp: 0.06, phase: 0 },
      { mesh: brainCore, baseScale: brainCore.scale.clone(), speed: 4.1, amp: 0.16, phase: 1.2 },
    ],
    emissiveMats: [
      { mat: mantleMat, baseIntensity: 0.52 },
      { mat: glowNodeMat, baseIntensity: 0.95 },
      { mat: coreMat, baseIntensity: 0.78 },
    ],
    statusMats: [
      { mat: mantleMat, baseColor: mantleMat.emissive.clone(), baseIntensity: mantleMat.emissiveIntensity },
      { mat: tentacleMat, baseColor: tentacleMat.emissive.clone(), baseIntensity: tentacleMat.emissiveIntensity },
    ],
    weakSpotMesh: brainCore,
    species: 'squid',
    baseY: 2.35,
    hitFlash: 0,
    deathTime: 0,
    attackPhase: 0,
  };
}

function buildBileSpitter(tex: TextureLibrary): AlienVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const chitinMat = new THREE.MeshPhysicalMaterial({
    map: tex.obsidianChitin.map,
    normalMap: tex.obsidianChitin.normalMap,
    color: 0x3b4832,
    roughness: 0.3,
    clearcoat: 0.85,
  });
  const sacMat = new THREE.MeshPhysicalMaterial({
    map: tex.acidSac.map,
    normalMap: tex.acidSac.normalMap,
    emissiveMap: tex.acidSac.emissiveMap,
    emissive: new THREE.Color(0xbeff22),
    emissiveIntensity: 1.15,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  // Hunched broad body
  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.76, 18, 14), chitinMat);
  thorax.scale.set(1.08, 0.85, 1.32);
  thorax.position.set(0, 1.05, -0.1);
  thorax.castShadow = true;
  body.add(thorax);

  // Cluster of 5 volatile pulsing acid sacs!
  const pulsingParts: AlienVisualRig['pulsingParts'] = [];
  const sacSpecs: Array<[number, number, number, number]> = [
    [0, 1.72, -0.25, 0.56],
    [-0.48, 1.5, -0.05, 0.38],
    [0.48, 1.52, -0.12, 0.4],
    [-0.36, 1.56, -0.62, 0.34],
    [0.34, 1.48, -0.68, 0.32],
  ];
  let mainSac: THREE.Object3D = thorax;
  sacSpecs.forEach(([x, y, z, r], i) => {
    const sMesh = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), sacMat);
    sMesh.position.set(x, y, z);
    sMesh.scale.set(1, 0.9, 1.12);
    sMesh.castShadow = true;
    body.add(sMesh);
    if (i === 0) mainSac = sMesh;
    pulsingParts.push({ mesh: sMesh, baseScale: sMesh.scale.clone(), speed: 3.1 + i * 0.4, amp: 0.11, phase: i * 0.9 });
  });

  // Triple-split caustic jaw head
  const head = new THREE.Group();
  head.position.set(0, 1.05, 0.9);
  body.add(head);

  const gullet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), sacMat);
  gullet.position.z = 0.08;
  head.add(gullet);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.54, 6), chitinMat);
    jaw.position.set(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.22);
    jaw.rotation.x = Math.PI * 0.55 - Math.sin(a) * 0.3;
    jaw.rotation.z = -Math.cos(a) * 0.3;
    head.add(jaw);
  }

  // Thick four-legged stance
  const legs: LimbRig[] = [];
  const legPos: Array<[number, number, number]> = [
    [-0.64, 0.92, 0.45],
    [0.64, 0.92, 0.45],
    [-0.68, 0.88, -0.58],
    [0.68, 0.88, -0.58],
  ];
  legPos.forEach(([x, y, z], i) => {
    const s = x < 0 ? -1 : 1;
    const p = new THREE.Group();
    p.position.set(x, y, z);
    const geo = createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.35, -0.25, 0.12),
        new THREE.Vector3(s * 0.42, -0.9, 0.2),
      ],
      (t) => 0.19 * (1 - t * 0.45),
      10,
      8
    );
    const m = new THREE.Mesh(geo, chitinMat);
    m.castShadow = true;
    p.add(m);
    body.add(p);
    legs.push({ pivot: p, phase: i * 1.4, side: s, amp: 0.26, baseRx: 0, baseRy: 0, baseRz: 0 });
  });

  const tail = makeSegmentedTail(4, 0.26, 0.16, chitinMat, sacMat);
  tail.root.position.set(0, 0.95, -0.95);
  body.add(tail.root);

  return {
    root,
    body,
    head,
    tailSegments: tail.parts,
    legs,
    arms: [],
    tentacles: [],
    pulsingParts,
    emissiveMats: [{ mat: sacMat, baseIntensity: 1.15 }],
    statusMats: [
      { mat: chitinMat, baseColor: chitinMat.emissive.clone(), baseIntensity: chitinMat.emissiveIntensity },
    ],
    weakSpotMesh: mainSac,
    species: 'spitter',
    baseY: 0,
    hitFlash: 0,
    deathTime: 0,
    attackPhase: 0,
  };
}

function buildJuggernaut(tex: TextureLibrary): AlienVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const armorMat = new THREE.MeshPhysicalMaterial({
    map: tex.juggernautCarapace.map,
    normalMap: tex.juggernautCarapace.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: tex.juggernautCarapace.roughnessMap,
    emissiveMap: tex.juggernautCarapace.emissiveMap,
    emissive: new THREE.Color(0xdc5e18),
    emissiveIntensity: 0.48,
    roughness: 0.36,
    metalness: 0.48,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
  });
  const ventMat = new THREE.MeshStandardMaterial({
    color: 0xff8a24,
    emissive: 0xff5212,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });

  // Hulking armored torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(1.05, 18, 14), armorMat);
  torso.scale.set(1.18, 1.05, 1.25);
  torso.position.set(0, 1.95, 0.05);
  torso.castShadow = true;
  body.add(torso);

  // Layered overlapping dorsal siege plates
  for (let i = 0; i < 4; i++) {
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95 - i * 0.12, 1.08 - i * 0.12, 0.48, 10, 1, false, 0, Math.PI * 1.15),
      armorMat
    );
    plate.rotation.z = Math.PI * 0.5;
    plate.rotation.y = Math.PI * 0.42;
    plate.position.set(0, 2.25 - i * 0.24, 0.42 - i * 0.42);
    plate.castShadow = true;
    body.add(plate);
  }

  // Recessed slatted magma vent armor housings (weak spots!)
  const pulsingParts: AlienVisualRig['pulsingParts'] = [];
  let mainVent: THREE.Object3D = torso;
  for (const s of [-1, 1]) {
    for (let v = 0; v < 2; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.62), ventMat);
      vent.position.set(s * 1.04, 2.15 - v * 0.32, -0.15 - v * 0.48);
      vent.rotation.y = s * -0.18;
      body.add(vent);
      const grate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.66), armorMat);
      grate.position.set(s * 1.05, 2.15 - v * 0.32, -0.15 - v * 0.48);
      body.add(grate);
      if (v === 0 && s === 1) mainVent = vent;
      pulsingParts.push({ mesh: vent, baseScale: vent.scale.clone(), speed: 3.5, amp: 0.1, phase: v });
    }
  }
  // Dorsal armored ridge spikes down back
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65 - i * 0.08, 6), armorMat);
    sp.position.set(0, 2.95 - i * 0.2, 0.2 - i * 0.45);
    sp.rotation.x = -0.55;
    sp.castShadow = true;
    body.add(sp);
  }

  // Flared triceratops-scarab head crest + twin forward siege horns
  const head = new THREE.Group();
  head.position.set(0, 2.1, 1.05);
  body.add(head);

  const crest = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.02, 0.36), armorMat);
  crest.position.set(0, 0.36, -0.18);
  crest.rotation.x = -0.35;
  crest.castShadow = true;
  head.add(crest);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.88), armorMat);
  skull.position.set(0, 0, 0.2);
  head.add(skull);

  for (const s of [-1, 1]) {
    const hornGeo = createTaperedTube(
      [
        new THREE.Vector3(s * 0.56, 0.36, -0.12),
        new THREE.Vector3(s * 0.78, 0.48, 0.65),
        new THREE.Vector3(s * 0.48, 0.68, 1.42),
      ],
      (t) => 0.19 * (1 - t * 0.86),
      14,
      8
    );
    const horn = new THREE.Mesh(hornGeo, armorMat);
    horn.castShadow = true;
    head.add(horn);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), ventMat);
    eye.position.set(s * 0.32, 0.14, 0.58);
    head.add(eye);
  }

  // Massive pillar legs
  const legs: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.82, 1.35, -0.12);
    const lGeo = createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.16, -0.68, 0.18),
        new THREE.Vector3(s * 0.18, -1.34, 0.05),
      ],
      (t) => 0.38 * (1 - t * 0.25),
      10,
      9
    );
    const lm = new THREE.Mesh(lGeo, armorMat);
    lm.castShadow = true;
    hip.add(lm);
    body.add(hip);
    legs.push({ pivot: hip, phase: s > 0 ? 0 : Math.PI, side: s, amp: 0.28, baseRx: 0, baseRy: 0, baseRz: 0 });
  }

  // Crushing siege arms
  const arms: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 1.18, 2.08, 0.42);
    const armGeo = createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.34, -0.56, 0.35),
        new THREE.Vector3(s * 0.28, -1.2, 0.72),
      ],
      (t) => 0.32 * (1 - t * 0.3),
      12,
      8
    );
    const am = new THREE.Mesh(armGeo, armorMat);
    am.castShadow = true;
    sh.add(am);
    body.add(sh);
    arms.push({ pivot: sh, phase: s > 0 ? Math.PI : 0, side: s, amp: 0.32, baseRx: 0, baseRy: 0, baseRz: 0 });
  }

  const tail = makeSegmentedTail(6, 0.38, 0.24, armorMat, ventMat);
  tail.root.position.set(0, 1.45, -1.05);
  body.add(tail.root);

  return {
    root,
    body,
    head,
    tailSegments: tail.parts,
    legs,
    arms,
    tentacles: [],
    pulsingParts,
    emissiveMats: [
      { mat: armorMat, baseIntensity: 0.48 },
      { mat: ventMat, baseIntensity: 1.05 },
    ],
    statusMats: [
      { mat: armorMat, baseColor: armorMat.emissive.clone(), baseIntensity: armorMat.emissiveIntensity },
    ],
    weakSpotMesh: mainVent,
    species: 'juggernaut',
    baseY: 0,
    hitFlash: 0,
    deathTime: 0,
    attackPhase: 0,
  };
}

function buildBroodMatriarch(tex: TextureLibrary): AlienVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const crestMat = new THREE.MeshPhysicalMaterial({
    map: tex.matriarchCrest.map,
    normalMap: tex.matriarchCrest.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex.matriarchCrest.roughnessMap,
    emissiveMap: tex.matriarchCrest.emissiveMap,
    emissive: new THREE.Color(0x9830d8),
    emissiveIntensity: 0.46,
    roughness: 0.24,
    metalness: 0.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.16,
  });
  const eggSacMat = new THREE.MeshPhysicalMaterial({
    map: tex.eggSacMembrane.map,
    normalMap: tex.eggSacMembrane.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    emissiveMap: tex.eggSacMembrane.emissiveMap,
    emissive: new THREE.Color(0xa638e8),
    emissiveIntensity: 0.65,
    roughness: 0.26,
    clearcoat: 0.92,
    clearcoatRoughness: 0.18,
  });
  const innerEggMat = new THREE.MeshStandardMaterial({
    color: 0xff9b42,
    emissive: 0xd04aff,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  const boneMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a2434,
    roughness: 0.22,
    metalness: 0.82,
    clearcoat: 0.85,
  });

  // Towering upper torso rising out of writhing tentacle skirt
  const torsoGeo = createTaperedTube(
    [
      new THREE.Vector3(0, 1.4, -0.15),
      new THREE.Vector3(0, 2.55, 0.15),
      new THREE.Vector3(0, 3.65, 0.45),
    ],
    (t) => 0.62 + Math.sin(t * Math.PI * 0.85) * 0.35 + 0.04 * Math.sin(t * Math.PI * 10),
    18,
    14
  );
  const torso = new THREE.Mesh(torsoGeo, crestMat);
  torso.castShadow = true;
  body.add(torso);

  // Ribbed crown ribs
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.68 + Math.sin(t * Math.PI) * 0.24, 0.06, 7, 18, Math.PI * 1.4),
      crestMat
    );
    rib.position.set(0, 2.2 + t * 1.25, 0.12 + t * 0.32);
    rib.rotation.set(Math.PI * 0.4, 0, Math.PI * 0.8);
    body.add(rib);
  }

  // Colossal Queen Head + Soaring Fan Crown Crest!
  const head = new THREE.Group();
  head.position.set(0, 3.85, 0.56);
  body.add(head);

  // Sweeping arched ribbed Xenomorph Queen tiara crest!
  for (let i = -3; i <= 3; i++) {
    const spread = i * 0.36;
    const ribGeo = createTaperedTube(
      [
        new THREE.Vector3(i * 0.16, 0.12, -0.05),
        new THREE.Vector3(spread * 1.1, 0.65 - Math.abs(i) * 0.06, -0.9),
        new THREE.Vector3(spread * 1.35, 1.15 - Math.abs(i) * 0.16, -2.05 + Math.abs(i) * 0.15),
      ],
      (t) => 0.22 * (1 - t * 0.72),
      14,
      8
    );
    const rib = new THREE.Mesh(ribGeo, crestMat);
    rib.castShadow = true;
    head.add(rib);
  }
  // Centered curved tiara webbing (no flat square box!)
  const crownWeb = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI, 0, Math.PI * 0.55),
    crestMat
  );
  crownWeb.scale.set(1.15, 0.36, 1.25);
  crownWeb.position.set(0, 0.35, -0.82);
  crownWeb.rotation.x = -Math.PI * 0.35;
  head.add(crownWeb);

  const skullGeo = createTaperedTube(
    [
      new THREE.Vector3(0, 0, 0.82),
      new THREE.Vector3(0, 0.26, 0.1),
      new THREE.Vector3(0, 0.5, -1.15),
    ],
    (t) => 0.34 * Math.sin(t * Math.PI * 0.86) + 0.12,
    14,
    12
  );
  const skull = new THREE.Mesh(skullGeo, crestMat);
  skull.castShadow = true;
  head.add(skull);

  // Inner jaw + glowing violet eyes
  const innerJaw = new THREE.Group();
  innerJaw.position.set(0, -0.14, 0.52);
  const iTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 7), boneMat);
  iTip.rotation.x = Math.PI / 2;
  iTip.position.z = 0.28;
  innerJaw.add(iTip);
  head.add(innerJaw);

  for (const s of [-1, 1]) {
    for (let e = 0; e < 2; e++) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eggSacMat);
      eye.position.set(s * (0.2 + e * 0.11), 0.14 - e * 0.08, 0.65 - e * 0.12);
      head.add(eye);
    }
  }

  // Huge veined dark egg-sac abdomen studded with glowing protruding eggs & obsidian rib struts!
  const eggSac = new THREE.Mesh(new THREE.SphereGeometry(1.22, 22, 18), eggSacMat);
  eggSac.scale.set(0.95, 0.88, 1.48);
  eggSac.position.set(0, 1.42, -1.75);
  eggSac.castShadow = true;
  body.add(eggSac);

  for (let e = 0; e < 7; e++) {
    const a = (e / 7) * Math.PI * 2;
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), innerEggMat);
    node.position.set(
      Math.cos(a) * 0.72,
      1.35 + Math.sin(a * 2) * 0.35,
      -1.75 + Math.sin(a) * 0.95
    );
    body.add(node);
  }

  for (let i = 0; i < 4; i++) {
    const strut = new THREE.Mesh(
      new THREE.TorusGeometry(1.18 - i * 0.09, 0.088, 8, 22, Math.PI * 1.16),
      crestMat
    );
    strut.position.set(0, 1.48, -1.1 - i * 0.45);
    strut.rotation.z = -Math.PI * 0.08;
    body.add(strut);
  }

  // Four arms: 2 gigantic curved scythe blades + 2 secondary grasping arms
  const arms: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const upper = new THREE.Group();
    upper.position.set(s * 0.88, 3.25, 0.35);
    const scytheGeo = createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.92, 0.45, 0.42),
        new THREE.Vector3(s * 1.42, -0.45, 1.18),
        new THREE.Vector3(s * 1.02, -1.25, 2.05),
      ],
      (t) => (t < 0.4 ? 0.22 * (1 - t * 0.3) : 0.18 * (1 - (t - 0.4) / 0.62)),
      16,
      8
    );
    const scythe = new THREE.Mesh(scytheGeo, boneMat);
    scythe.castShadow = true;
    upper.add(scythe);
    body.add(upper);
    arms.push({ pivot: upper, phase: s > 0 ? 0 : Math.PI, side: s, amp: 0.26, baseRx: 0, baseRy: 0, baseRz: 0 });

    const lower = new THREE.Group();
    lower.position.set(s * 0.68, 2.45, 0.48);
    const sArmGeo = createTaperedTube(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.48, -0.45, 0.56),
        new THREE.Vector3(s * 0.32, -0.92, 1.15),
      ],
      (t) => 0.12 * (1 - t * 0.55),
      10,
      7
    );
    lower.add(new THREE.Mesh(sArmGeo, crestMat));
    body.add(lower);
    arms.push({ pivot: lower, phase: s > 0 ? 1.5 : 4.6, side: s, amp: 0.22, baseRx: 0, baseRy: 0, baseRz: 0 });
  }

  // 8 wide-splayed writhing armored tentacles sweeping outward from the queen's skirt!
  const tentacles: TentacleSegmentRig[][] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const { root: tRoot, chain } = makeSegmentedTentacle(
      6,
      0.48,
      0.22,
      0.04,
      crestMat,
      innerEggMat,
      i * 0.85,
      0.28
    );
    tRoot.position.set(Math.cos(a) * 0.88, 1.72, Math.sin(a) * 0.78 - 0.1);
    tRoot.rotation.z = -Math.cos(a) * 0.92;
    tRoot.rotation.x = Math.sin(a) * 0.82;
    body.add(tRoot);
    tentacles.push(chain);
  }

  return {
    root,
    body,
    head,
    innerJaw,
    tailSegments: [],
    legs: [],
    arms,
    tentacles,
    pulsingParts: [
      { mesh: eggSac, baseScale: eggSac.scale.clone(), speed: 2.8, amp: 0.08, phase: 0 },
    ],
    emissiveMats: [
      { mat: crestMat, baseIntensity: 0.46 },
      { mat: eggSacMat, baseIntensity: 0.65 },
      { mat: innerEggMat, baseIntensity: 0.95 },
    ],
    statusMats: [
      { mat: crestMat, baseColor: crestMat.emissive.clone(), baseIntensity: crestMat.emissiveIntensity },
    ],
    weakSpotMesh: crownWeb,
    species: 'matriarch',
    baseY: 0.15,
    hitFlash: 0,
    deathTime: 0,
    attackPhase: 0,
  };
}

const alienPrototypeCache = new WeakMap<TextureLibrary, Map<AlienSpeciesId, AlienVisualRig>>();

function buildRawAlienRig(species: AlienSpeciesId, tex: TextureLibrary): AlienVisualRig {
  switch (species) {
    case 'drone':
      return buildDrone(tex);
    case 'stalker':
      return buildStalker(tex);
    case 'squid':
      return buildMindSquid(tex);
    case 'spitter':
      return buildBileSpitter(tex);
    case 'juggernaut':
      return buildJuggernaut(tex);
    case 'matriarch':
      return buildBroodMatriarch(tex);
  }
}

function optimizeRigPrototype(rig: AlienVisualRig): void {
  const dynamicNodes = new Set<THREE.Object3D>();
  if (rig.head) dynamicNodes.add(rig.head);
  if (rig.innerJaw) dynamicNodes.add(rig.innerJaw);
  if (rig.weakSpotMesh) dynamicNodes.add(rig.weakSpotMesh);
  for (const p of rig.pulsingParts) dynamicNodes.add(p.mesh);
  for (const l of rig.legs) dynamicNodes.add(l.pivot);
  for (const a of rig.arms) dynamicNodes.add(a.pivot);

  if (rig.tailSegments.length > 0) {
    const tailRoot = rig.tailSegments[0].parent;
    if (tailRoot && tailRoot !== rig.body) dynamicNodes.add(tailRoot);
    for (const seg of rig.tailSegments) dynamicNodes.add(seg);
  }
  for (const chain of rig.tentacles) {
    if (chain.length > 0) {
      const tRoot = chain[0].group.parent;
      if (tRoot && tRoot !== rig.body) dynamicNodes.add(tRoot);
      for (const seg of chain) dynamicNodes.add(seg.group);
    }
  }

  // Batch static sub-meshes on rigid body parts (torso+ribs+plates+tubes, head+teeth+jaws, limbs, tail segments)
  batchStaticMeshes(rig.body, { exclude: dynamicNodes });

  if (rig.head) {
    const headEx = new Set<THREE.Object3D>();
    if (rig.innerJaw) headEx.add(rig.innerJaw);
    if (rig.weakSpotMesh && rig.weakSpotMesh !== rig.head) headEx.add(rig.weakSpotMesh);
    for (const p of rig.pulsingParts) {
      if (p.mesh !== rig.head) headEx.add(p.mesh);
    }
    batchStaticMeshes(rig.head, { exclude: headEx });
  }
  if (rig.innerJaw) {
    batchStaticMeshes(rig.innerJaw);
  }
  for (const l of rig.legs) {
    batchStaticMeshes(l.pivot);
  }
  for (const a of rig.arms) {
    batchStaticMeshes(a.pivot);
  }
  for (let i = 0; i < rig.tailSegments.length; i++) {
    const seg = rig.tailSegments[i];
    const nextSeg = rig.tailSegments[i + 1];
    batchStaticMeshes(seg, nextSeg ? { exclude: [nextSeg] } : undefined);
  }
}

function cloneAlienRig(proto: AlienVisualRig): AlienVisualRig {
  // Only clone materials that are animated per-instance (emissive pulse / hit flash / stun / chill)
  const animatedProtoMats = new Set<THREE.Material>();
  for (const e of proto.emissiveMats) animatedProtoMats.add(e.mat);
  for (const s of proto.statusMats) animatedProtoMats.add(s.mat);

  const matMap = new Map<THREE.Material, THREE.Material>();
  const clonedMaterials: THREE.Material[] = [];
  for (const m of animatedProtoMats) {
    const c = m.clone();
    matMap.set(m, c);
    clonedMaterials.push(c);
  }

  const nodeMap = new Map<THREE.Object3D, THREE.Object3D>();
  const cloneNode = (src: THREE.Object3D): THREE.Object3D => {
    let dst: THREE.Object3D;
    if ((src as THREE.Mesh).isMesh) {
      const sm = src as THREE.Mesh;
      const srcMat = sm.material;
      const dstMat = Array.isArray(srcMat)
        ? srcMat.map((m) => matMap.get(m) ?? m)
        : (matMap.get(srcMat) ?? srcMat);
      const dm = new THREE.Mesh(sm.geometry, dstMat);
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
  const mapMat = <T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>(m: T): T =>
    (matMap.get(m) as T) ?? m;

  return {
    root,
    body: mapObj(proto.body),
    head: proto.head ? mapObj(proto.head) : undefined,
    innerJaw: proto.innerJaw ? mapObj(proto.innerJaw) : undefined,
    tailSegments: proto.tailSegments.map((s) => mapObj(s)),
    legs: proto.legs.map((l) => ({ ...l, pivot: mapObj(l.pivot) })),
    arms: proto.arms.map((a) => ({ ...a, pivot: mapObj(a.pivot) })),
    tentacles: proto.tentacles.map((chain) => chain.map((seg) => ({ ...seg, group: mapObj(seg.group) }))),
    pulsingParts: proto.pulsingParts.map((p) => ({
      ...p,
      mesh: mapObj(p.mesh),
      baseScale: p.baseScale.clone(),
    })),
    emissiveMats: proto.emissiveMats.map((e) => ({ mat: mapMat(e.mat), baseIntensity: e.baseIntensity })),
    statusMats: proto.statusMats.map((s) => ({
      mat: mapMat(s.mat),
      baseColor: s.baseColor.clone(),
      baseIntensity: s.baseIntensity,
    })),
    clonedMaterials,
    weakSpotMesh: proto.weakSpotMesh ? mapObj(proto.weakSpotMesh) : undefined,
    species: proto.species,
    baseY: proto.baseY,
    hitFlash: 0,
    deathTime: 0,
    attackPhase: 0,
  };
}

export function disposeAlienRig(rig: AlienVisualRig): void {
  if (!rig.clonedMaterials) return;
  for (const m of rig.clonedMaterials) m.dispose();
  rig.clonedMaterials.length = 0;
}

export function createAlienRig(species: AlienSpeciesId, tex: TextureLibrary): AlienVisualRig {
  let cache = alienPrototypeCache.get(tex);
  if (!cache) {
    cache = new Map();
    alienPrototypeCache.set(tex, cache);
  }
  let proto = cache.get(species);
  if (!proto) {
    proto = buildRawAlienRig(species, tex);
    optimizeRigPrototype(proto);
    cache.set(species, proto);
  }
  return cloneAlienRig(proto);
}

export function updateAlienRigAnimation(
  rig: AlienVisualRig,
  t: number,
  state: AlienAnimState,
  slowFactor: number, // 0..1
  stunActive: boolean
): void {
  const speedScale = stunActive ? 0.15 : Math.max(0.28, 1 - slowFactor * 0.65);
  const st = t * speedScale;

  // Breathing / hover / walk body sway
  if (state === 'die') {
    rig.deathTime += 0.016;
    const p = Math.min(1, rig.deathTime / 0.85);
    rig.body.rotation.x = THREE.MathUtils.lerp(0, Math.PI * 0.44, p);
    rig.body.position.y = THREE.MathUtils.lerp(rig.baseY, -0.25, p);
    rig.root.scale.setScalar(THREE.MathUtils.lerp(1, 0.72, p));
  } else {
    rig.deathTime = 0;
    rig.root.scale.setScalar(1);
    const freq = state === 'walk' ? 6.5 : 2.1;
    const bobAmp = rig.species === 'squid' ? 0.34 : state === 'walk' ? 0.1 : 0.04;
    rig.body.position.y = rig.baseY + Math.sin(st * freq) * bobAmp;
    rig.body.rotation.x =
      state === 'walk'
        ? (rig.species === 'squid' ? 0.14 : 0.06) + Math.sin(st * freq * 0.5) * 0.04
        : state === 'attack'
        ? 0.22 * Math.sin(t * 9)
        : 0;
    rig.body.rotation.z = stunActive
      ? Math.sin(t * 48) * 0.09
      : Math.sin(st * freq * 0.5) * (state === 'walk' ? 0.06 : 0.02);
  }

  // Head tracking & pharyngeal inner jaw thrust!
  if (rig.head) {
    rig.head.rotation.y = Math.sin(st * 1.9) * 0.16;
    rig.head.rotation.x =
      state === 'attack'
        ? -0.2 + Math.sin(t * 14) * 0.24
        : state === 'hit'
        ? -0.4
        : Math.sin(st * 1.4) * 0.06;
  }
  if (rig.innerJaw) {
    const thrust = state === 'attack' ? Math.max(0, Math.sin(t * 16)) * 0.48 : Math.max(0, Math.sin(st * 1.6) - 0.82) * 1.2;
    rig.innerJaw.position.z = 0.32 + thrust;
  }

  // Articulated legs
  const walkAmp = state === 'walk' ? 1 : state === 'attack' ? 0.5 : 0.12;
  for (const leg of rig.legs) {
    const freq = rig.species === 'drone' ? 13.0 : rig.species === 'juggernaut' ? 4.4 : 7.8;
    const wave = Math.sin(st * freq + leg.phase);
    leg.pivot.rotation.x = leg.baseRx + wave * leg.amp * walkAmp;
    leg.pivot.rotation.z = leg.baseRz + Math.max(0, Math.cos(st * freq + leg.phase)) * leg.amp * 0.35 * leg.side * walkAmp;
  }

  // Clawed / scythe arms
  for (const arm of rig.arms) {
    const attackSwing = state === 'attack' ? Math.sin(t * 13 + arm.phase) * 0.85 - 0.4 : 0;
    const walkSwing = state === 'walk' ? Math.sin(st * 7.8 + arm.phase) * arm.amp : Math.sin(st * 2.2 + arm.phase) * 0.08;
    arm.pivot.rotation.x = arm.baseRx + walkSwing + attackSwing;
    arm.pivot.rotation.z = arm.baseRz + (state === 'attack' ? -arm.side * 0.3 : 0);
  }

  // Sinuous whip tails
  rig.tailSegments.forEach((seg, idx) => {
    const falloff = 0.14 + idx * 0.03;
    seg.rotation.y = Math.sin(st * 4.2 - idx * 0.65) * falloff * (state === 'walk' ? 1.35 : 0.85);
    seg.rotation.x = Math.cos(st * 3.1 - idx * 0.5) * 0.08 + (idx === 0 ? 0.12 : -0.04);
  });

  // Undulating squid & matriarch tentacles
  for (const chain of rig.tentacles) {
    for (const seg of chain) {
      const wave = Math.sin(st * 3.4 + seg.phase - seg.idx * 0.62);
      const wave2 = Math.cos(st * 2.5 + seg.phase - seg.idx * 0.55);
      const mul = state === 'attack' ? 1.45 : 1;
      seg.group.rotation.x = seg.baseRx + wave * seg.amp * mul * (0.45 + seg.idx * 0.16);
      seg.group.rotation.z = seg.baseRz + wave2 * seg.amp * 0.72 * mul * (0.35 + seg.idx * 0.15);
    }
  }

  // Pulsing sacs / vents / mantle
  for (const p of rig.pulsingParts) {
    const pulse = 1 + Math.sin(st * p.speed + p.phase) * p.amp * (state === 'attack' ? 1.6 : 1);
    p.mesh.scale.set(p.baseScale.x * pulse, p.baseScale.y * pulse, p.baseScale.z * (1 + (pulse - 1) * 0.7));
  }

  // Emissive status flashes (hit flash, frost chill, stun flicker)
  rig.hitFlash = Math.max(0, rig.hitFlash - 0.08);
  const flashVal = state === 'hit' ? 0.8 : rig.hitFlash;
  for (const em of rig.emissiveMats) {
    em.mat.emissiveIntensity = em.baseIntensity * (0.85 + 0.35 * Math.sin(t * 5.2)) + flashVal * 1.4;
  }
  for (const sm of rig.statusMats) {
    if (flashVal > 0.05) {
      sm.mat.emissive.setHex(0xffeedd);
      sm.mat.emissiveIntensity = flashVal * 0.9;
    } else if (stunActive) {
      sm.mat.emissive.setHex(0x38d4ff);
      sm.mat.emissiveIntensity = 0.42 + 0.35 * Math.abs(Math.sin(t * 36));
    } else if (slowFactor > 0.1) {
      sm.mat.emissive.setHex(0x2fb8ff);
      sm.mat.emissiveIntensity = slowFactor * 0.58;
    } else {
      sm.mat.emissive.copy(sm.baseColor);
      sm.mat.emissiveIntensity = sm.baseIntensity;
    }
  }
}
