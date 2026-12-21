import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AlienAnimState, AlienSpeciesId } from '../types';
import type { TextureLibrary } from '../graphics/textures';
import { batchStaticMeshes } from '../graphics/staticBatcher';

export interface LimbRig {
  pivot: THREE.Object3D;
  lowerPivot?: THREE.Object3D;
  upperRestVec?: THREE.Vector3;
  lowerRestVec?: THREE.Vector3;
  limbRadius?: number;
  phase: number;
  side: number;
  amp: number;
  baseRx: number;
  baseRy: number;
  baseRz: number;
  lowerBaseRx?: number;
  lowerBaseRy?: number;
  lowerBaseRz?: number;
}

export interface TentacleSegmentRig {
  group: THREE.Object3D;
  phase: number;
  idx: number;
  amp: number;
  baseRx: number;
  baseRz: number;
}

export interface TentacleUniforms {
  uTentacleTime: { value: number };
  uTentacleAmpMul: { value: number };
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
  curlBias: number;
}

export interface HeadRagdollState {
  neckLocal: THREE.Vector3;
  startDir: THREE.Vector3;
  startQuat: THREE.Quaternion;
  len: number;
  tip: VerletParticle;
  tiltBias: THREE.Vector3;
}

export interface TailRagdollState {
  rootLocal: THREE.Vector3;
  nodes: VerletParticle[];
  segLens: number[];
  startDirs: THREE.Vector3[];
  startQuats: THREE.Quaternion[];
  curlSide: number;
  curlFreq: number;
}

export interface TentacleChainState {
  spec: TentacleClusterSpec;
  nodes: VerletParticle[];
  segLen: number;
  restLocalPts: THREE.Vector3[];
  frameNormals: THREE.Vector3[];
  radialSegs: number;
  ringsPerSeg: number;
}

export interface TentacleRagdollSystem {
  group: THREE.Group;
  tubeMesh: THREE.Mesh;
  glowMesh: THREE.Mesh | null;
  tubeGeo: THREE.BufferGeometry;
  glowGeo: THREE.BufferGeometry | null;
  chains: TentacleChainState[];
  glowBasePts: THREE.Vector3[];
  glowVertCountPerNode: number;
  glowNodeRadius: number[];
  maxSpeed: number;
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
  tail?: TailRagdollState;
  jawTargetZ: number;
  jawStartZ: number;
  tentacleStartTime: number;
  tentacleTimeAccum: number;
  tentacleMaxSpeed: number;
  settleHold: number;
}

export interface AlienVisualRig {
  root: THREE.Group;
  body: THREE.Group;
  head?: THREE.Object3D;
  headTipLocal?: THREE.Vector3;
  innerJaw?: THREE.Object3D;
  tailSegments: THREE.Object3D[];
  legs: LimbRig[];
  arms: LimbRig[];
  tentacles: TentacleSegmentRig[][];
  tentacleUniforms?: TentacleUniforms;
  tentacleMeshes?: THREE.Mesh[];
  tentacleSpecs?: TentacleClusterSpec[];
  tentacleMatProto?: THREE.Material;
  tentacleGlowMatProto?: THREE.Material | null;
  tentacleShaderMats?: Array<{ mat: THREE.Material; cacheKey: string }>;
  ragdollTentacles?: TentacleRagdollSystem;
  ragdollBodySpheres?: RagdollBodySphere[];
  pulsingParts: Array<{ mesh: THREE.Object3D; baseScale: THREE.Vector3; speed: number; amp: number; phase: number }>;
  emissiveMats: Array<{ mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial; baseIntensity: number }>;
  statusMats: Array<{ mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial; baseColor: THREE.Color; baseIntensity: number }>;
  clonedMaterials?: THREE.Material[];
  weakSpotMesh?: THREE.Object3D;
  species: AlienSpeciesId;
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

interface TentacleClusterSpec {
  origin: THREE.Vector3;
  rotX: number;
  rotZ: number;
  segments: number;
  segLen: number;
  baseRadius: number;
  tipRadius: number;
  phase: number;
  amp: number;
}

function applyTentacleWaveShader(
  mat: THREE.Material,
  uniforms: TentacleUniforms,
  cacheKey: string
): void {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTentacleTime = uniforms.uTentacleTime;
    shader.uniforms.uTentacleAmpMul = uniforms.uTentacleAmpMul;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aTentacleMeta;
        attribute vec3 aTentacleBendX;
        attribute vec3 aTentacleBendZ;
        uniform float uTentacleTime;
        uniform float uTentacleAmpMul;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          float tU = aTentacleMeta.x;
          float tPhase = aTentacleMeta.y;
          float tAmp = aTentacleMeta.z;
          float tLen = aTentacleMeta.w;
          float tWeight = tU * tU;
          float tWave1 = sin(uTentacleTime * 3.4 + tPhase - tU * 3.72);
          float tWave2 = cos(uTentacleTime * 2.5 + tPhase - tU * 3.30);
          float tScale = tWeight * tLen * tAmp * uTentacleAmpMul;
          transformed += aTentacleBendX * (tWave1 * tScale * 0.95) + aTentacleBendZ * (tWave2 * tScale * 0.72);
        }`
      );
  };
  mat.needsUpdate = true;
}

/**
 * Builds an entire multi-tentacle skirt (all tubes + bioluminescent suction nodes) as just 2 draw calls
 * animated purely in the vertex shader (including matching undulating shadow depth pass).
 */
function buildShaderTentacleCluster(
  specs: TentacleClusterSpec[],
  tentacleMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  glowMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | null,
  cachePrefix: string
): {
  tentacleMesh: THREE.Mesh;
  glowMesh: THREE.Mesh | null;
  uniforms: TentacleUniforms;
  shaderMats: Array<{ mat: THREE.Material; cacheKey: string }>;
} {
  const uniforms: TentacleUniforms = {
    uTentacleTime: { value: 0 },
    uTentacleAmpMul: { value: 1 },
  };
  const tubeGeos: THREE.BufferGeometry[] = [];
  const nodeGeos: THREE.BufferGeometry[] = [];
  const radialSegs = 9;
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const mat4 = new THREE.Matrix4();
  const oneScale = new THREE.Vector3(1, 1, 1);

  for (const s of specs) {
    const totalLen = s.segments * s.segLen;
    const rings = s.segments * 2;
    euler.set(s.rotX, 0, s.rotZ, 'XYZ');
    quat.setFromEuler(euler);
    mat4.compose(s.origin, quat, oneScale);

    const bendX = new THREE.Vector3(0, 0, -1).applyQuaternion(quat).normalize();
    const bendZ = new THREE.Vector3(1, 0, 0).applyQuaternion(quat).normalize();

    const positions: number[] = [];
    const uvs: number[] = [];
    const metas: number[] = [];
    const bendXs: number[] = [];
    const bendZs: number[] = [];
    const indices: number[] = [];

    for (let r = 0; r <= rings; r++) {
      const u = r / rings;
      const y = -u * totalLen;
      const rad = Math.max(
        0.008,
        THREE.MathUtils.lerp(s.baseRadius, s.tipRadius, u) * (1 + 0.06 * Math.sin(u * s.segments * Math.PI * 2))
      );
      for (let j = 0; j <= radialSegs; j++) {
        const v = j / radialSegs;
        const theta = v * Math.PI * 2;
        positions.push(Math.cos(theta) * rad, y, Math.sin(theta) * rad);
        uvs.push(u * 2, v);
        metas.push(u, s.phase, s.amp, totalLen);
        bendXs.push(bendX.x, bendX.y, bendX.z);
        bendZs.push(bendZ.x, bendZ.y, bendZ.z);
      }
    }

    const stride = radialSegs + 1;
    for (let r = 0; r < rings; r++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = r * stride + j;
        const b = (r + 1) * stride + j;
        const c = (r + 1) * stride + (j + 1);
        const d = r * stride + (j + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    // Close base cap (u = 0) and tip cap (u = 1) so tubes are watertight from every angle
    const baseCenterIdx = positions.length / 3;
    positions.push(0, 0, 0);
    uvs.push(0, 0.5);
    metas.push(0, s.phase, s.amp, totalLen);
    bendXs.push(bendX.x, bendX.y, bendX.z);
    bendZs.push(bendZ.x, bendZ.y, bendZ.z);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(baseCenterIdx, j, j + 1);
    }

    const tipCenterIdx = positions.length / 3;
    const tipRingStart = rings * stride;
    positions.push(0, -totalLen, 0);
    uvs.push(2, 0.5);
    metas.push(1, s.phase, s.amp, totalLen);
    bendXs.push(bendX.x, bendX.y, bendX.z);
    bendZs.push(bendZ.x, bendZ.y, bendZ.z);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(tipCenterIdx, tipRingStart + j + 1, tipRingStart + j);
    }

    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    tGeo.setAttribute('aTentacleMeta', new THREE.Float32BufferAttribute(metas, 4));
    tGeo.setAttribute('aTentacleBendX', new THREE.Float32BufferAttribute(bendXs, 3));
    tGeo.setAttribute('aTentacleBendZ', new THREE.Float32BufferAttribute(bendZs, 3));
    tGeo.setIndex(indices);
    tGeo.computeVertexNormals();
    tGeo.applyMatrix4(mat4);
    const nonIdx = tGeo.toNonIndexed();
    tGeo.dispose();
    tubeGeos.push(nonIdx);

    if (glowMat) {
      for (let i = 1; i < s.segments - 1; i++) {
        const uNode = (i + 0.5) / s.segments;
        const r0 = THREE.MathUtils.lerp(s.baseRadius, s.tipRadius, i / s.segments);
        const sph = new THREE.SphereGeometry(r0 * 0.56, 7, 6);
        sph.translate(0, -uNode * totalLen, r0 * 0.65);
        sph.applyMatrix4(mat4);
        const nGeo = sph.index ? sph.toNonIndexed() : sph;
        if (nGeo !== sph) sph.dispose();
        const vCount = nGeo.getAttribute('position').count;
        const nMetas = new Float32Array(vCount * 4);
        const nBx = new Float32Array(vCount * 3);
        const nBz = new Float32Array(vCount * 3);
        for (let k = 0; k < vCount; k++) {
          nMetas[k * 4] = uNode;
          nMetas[k * 4 + 1] = s.phase;
          nMetas[k * 4 + 2] = s.amp;
          nMetas[k * 4 + 3] = totalLen;
          nBx[k * 3] = bendX.x;
          nBx[k * 3 + 1] = bendX.y;
          nBx[k * 3 + 2] = bendX.z;
          nBz[k * 3] = bendZ.x;
          nBz[k * 3 + 1] = bendZ.y;
          nBz[k * 3 + 2] = bendZ.z;
        }
        nGeo.setAttribute('aTentacleMeta', new THREE.BufferAttribute(nMetas, 4));
        nGeo.setAttribute('aTentacleBendX', new THREE.BufferAttribute(nBx, 3));
        nGeo.setAttribute('aTentacleBendZ', new THREE.BufferAttribute(nBz, 3));
        nodeGeos.push(nGeo);
      }
    }
  }

  const mergedTube = mergeGeometries(tubeGeos, false)!;
  for (const g of tubeGeos) g.dispose();
  mergedTube.computeBoundingSphere();
  if (mergedTube.boundingSphere) mergedTube.boundingSphere.radius += 2.2;

  const tubeCacheKey = `${cachePrefix}-tube-v1`;
  applyTentacleWaveShader(tentacleMat, uniforms, tubeCacheKey);

  const tentacleMesh = new THREE.Mesh(mergedTube, tentacleMat);
  tentacleMesh.castShadow = true;
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  applyTentacleWaveShader(depthMat, uniforms, 'xenocrypt-tentacle-depth-v1');
  tentacleMesh.customDepthMaterial = depthMat;

  const shaderMats: Array<{ mat: THREE.Material; cacheKey: string }> = [
    { mat: tentacleMat, cacheKey: tubeCacheKey },
  ];

  let glowMesh: THREE.Mesh | null = null;
  if (glowMat && nodeGeos.length > 0) {
    const mergedGlow = mergeGeometries(nodeGeos, false)!;
    for (const g of nodeGeos) g.dispose();
    mergedGlow.computeBoundingSphere();
    if (mergedGlow.boundingSphere) mergedGlow.boundingSphere.radius += 2.2;
    const glowCacheKey = `${cachePrefix}-glow-v1`;
    applyTentacleWaveShader(glowMat, uniforms, glowCacheKey);
    glowMesh = new THREE.Mesh(mergedGlow, glowMat);
    glowMesh.castShadow = false;
    shaderMats.push({ mat: glowMat, cacheKey: glowCacheKey });
  }

  return { tentacleMesh, glowMesh, uniforms, shaderMats };
}

/**
 * Helper to create a 2-segment articulated limb (upper hip/shoulder + lower knee/elbow pivot)
 * so every alien's legs and arms bend naturally while alive AND go completely limp on death.
 */
function createArticulatedLimb(options: {
  hipPos: THREE.Vector3;
  upperPoints: THREE.Vector3[];
  lowerPoints: THREE.Vector3[]; // relative to kneePos (last point of upperPoints)
  upperRadiusFn: (t: number) => number;
  lowerRadiusFn: (t: number) => number;
  upperMat: THREE.Material;
  lowerMat?: THREE.Material;
  tubularUpper?: number;
  tubularLower?: number;
  radialSegments?: number;
  limbRadius: number;
  phase: number;
  side: number;
  amp: number;
  castShadow?: boolean;
}): LimbRig {
  const kneePos = options.upperPoints[options.upperPoints.length - 1];
  const tipPos = options.lowerPoints[options.lowerPoints.length - 1];
  const pivot = new THREE.Group();
  pivot.position.copy(options.hipPos);

  const upperGeo = createTaperedTube(
    options.upperPoints,
    options.upperRadiusFn,
    options.tubularUpper ?? 8,
    options.radialSegments ?? 8
  );
  const upperMesh = new THREE.Mesh(upperGeo, options.upperMat);
  upperMesh.castShadow = options.castShadow ?? true;
  pivot.add(upperMesh);

  // Small joint cap at knee/elbow so bending never exposes a hollow gap
  const jointR = Math.max(0.025, options.upperRadiusFn(1) * 1.02);
  const jointCap = new THREE.Mesh(new THREE.SphereGeometry(jointR, 8, 7), options.upperMat);
  jointCap.position.copy(kneePos);
  pivot.add(jointCap);

  const lowerPivot = new THREE.Group();
  lowerPivot.position.copy(kneePos);
  const lowerGeo = createTaperedTube(
    options.lowerPoints,
    options.lowerRadiusFn,
    options.tubularLower ?? 10,
    options.radialSegments ?? 8
  );
  const lowerMesh = new THREE.Mesh(lowerGeo, options.lowerMat ?? options.upperMat);
  lowerMesh.castShadow = options.castShadow ?? true;
  lowerPivot.add(lowerMesh);
  pivot.add(lowerPivot);

  return {
    pivot,
    lowerPivot,
    upperRestVec: kneePos.clone(),
    lowerRestVec: tipPos.clone(),
    limbRadius: options.limbRadius,
    phase: options.phase,
    side: options.side,
    amp: options.amp,
    baseRx: 0,
    baseRy: 0,
    baseRz: 0,
    lowerBaseRx: 0,
    lowerBaseRy: 0,
    lowerBaseRz: 0,
  };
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

  // 8 Articulated 2-segment spider/facehugger legs (hip + bending knee!)
  const legs: LimbRig[] = [];
  const zOffsets = [0.42, 0.14, -0.14, -0.42];
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const z1 = (1.5 - i) * 0.14;
      const z2 = (1.5 - i) * 0.22;
      const z3 = (1.5 - i) * 0.26;
      const limb = createArticulatedLimb({
        hipPos: new THREE.Vector3(s * 0.34, 0.44, zOffsets[i]),
        upperPoints: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(s * 0.22, 0.24, z1 * 0.55),
          new THREE.Vector3(s * 0.42, 0.34, z1),
        ],
        lowerPoints: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(s * 0.36, -0.39, z2 - z1),
          new THREE.Vector3(s * 0.50, -0.78, z3 - z1),
        ],
        upperRadiusFn: (t) => 0.068 * (1 - t * 0.26) + 0.012 * Math.sin(t * Math.PI * 3),
        lowerRadiusFn: (t) => 0.052 * (1 - t * 0.62) + 0.01 * Math.sin(t * Math.PI * 3),
        upperMat: fleshMat,
        tubularUpper: 8,
        tubularLower: 9,
        radialSegments: 7,
        limbRadius: 0.045,
        phase: i * 1.15 + (s > 0 ? 0 : Math.PI),
        side: s,
        amp: 0.28,
      });
      body.add(limb.pivot);
      legs.push(limb);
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
    headTipLocal: new THREE.Vector3(0, 0, 0.42),
    tailSegments: tail.parts,
    legs,
    arms: [],
    tentacles: [],
    ragdollBodySpheres: [
      { center: new THREE.Vector3(0, 0.48, 0), radius: 0.44 },
      { center: new THREE.Vector3(0, 0.6, -0.28), radius: 0.32 },
    ],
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
    deathVariant: 0,
    deathFlipSign: 1,
    deathDuration: 0.9,
    deathGroundY: 0,
    deathSupportPoints: [],
    deathSettled: false,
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

  // Articulated 2-segment Digitigrade Legs (hip + knee!)
  const legs: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const limb = createArticulatedLimb({
      hipPos: new THREE.Vector3(s * 0.24, 1.15, -0.04),
      upperPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.11, -0.22, 0.15),
        new THREE.Vector3(s * 0.16, -0.45, 0.24),
      ],
      lowerPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-s * 0.04, -0.37, -0.42),
        new THREE.Vector3(-s * 0.04, -0.69, -0.16),
      ],
      upperRadiusFn: (t) => 0.12 * (1 - t * 0.26) + 0.014,
      lowerRadiusFn: (t) => 0.095 * (1 - t * 0.45) + 0.012,
      upperMat: chitinMat,
      tubularUpper: 8,
      tubularLower: 10,
      radialSegments: 8,
      limbRadius: 0.07,
      phase: s > 0 ? 0 : Math.PI,
      side: s,
      amp: 0.48,
    });
    // Claws attached to lower shin pivot so they stay with the foot when knee bends
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.22, 5), boneMat);
      claw.position.set(-s * 0.04 + c * 0.055, -0.69, -0.02);
      claw.rotation.x = Math.PI * 0.52;
      limb.lowerPivot!.add(claw);
    }
    body.add(limb.pivot);
    legs.push(limb);
  }

  // Long articulated clawed Arms (shoulder + elbow!)
  const arms: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const limb = createArticulatedLimb({
      hipPos: new THREE.Vector3(s * 0.34, 1.82, 0.22),
      upperPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.14, -0.2, 0.08),
        new THREE.Vector3(s * 0.24, -0.38, 0.18),
      ],
      lowerPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-s * 0.01, -0.2, 0.16),
        new THREE.Vector3(-s * 0.02, -0.4, 0.3),
      ],
      upperRadiusFn: (t) => 0.088 * (1 - t * 0.24) + 0.012,
      lowerRadiusFn: (t) => 0.07 * (1 - t * 0.38) + 0.01,
      upperMat: chitinMat,
      tubularUpper: 8,
      tubularLower: 9,
      radialSegments: 8,
      limbRadius: 0.055,
      phase: s > 0 ? Math.PI : 0,
      side: s,
      amp: 0.34,
    });
    for (let c = -1; c <= 1; c++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.32, 5), boneMat);
      blade.position.set(-s * 0.02 + c * 0.045, -0.46, 0.44);
      blade.rotation.x = Math.PI * 0.68;
      limb.lowerPivot!.add(blade);
    }
    body.add(limb.pivot);
    arms.push(limb);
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
    headTipLocal: new THREE.Vector3(0, 0.1, -0.95),
    innerJaw,
    tailSegments: tail.parts,
    legs,
    arms,
    tentacles: [],
    ragdollBodySpheres: [
      { center: new THREE.Vector3(0, 1.22, -0.02), radius: 0.32 },
      { center: new THREE.Vector3(0, 1.65, 0.15), radius: 0.36 },
      { center: new THREE.Vector3(0, 2.02, 0.32), radius: 0.28 },
    ],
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
    deathVariant: 0,
    deathFlipSign: 1,
    deathDuration: 1.0,
    deathGroundY: 0,
    deathSupportPoints: [],
    deathSettled: false,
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

  // 6 long undulating GPU-animated tentacles flaring menacingly outward + 2 trailing hunting whips
  const tentacleSpecs: TentacleClusterSpec[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const isWhip = i === 2 || i === 6;
    tentacleSpecs.push({
      origin: new THREE.Vector3(Math.cos(a) * 0.48, -0.32, Math.sin(a) * 0.5),
      rotX: Math.sin(a) * (isWhip ? 0.65 : 0.44),
      rotZ: -Math.cos(a) * (isWhip ? 0.72 : 0.48),
      segments: isWhip ? 7 : 6,
      segLen: isWhip ? 0.56 : 0.38,
      baseRadius: isWhip ? 0.11 : 0.135,
      tipRadius: 0.018,
      phase: i * 0.9,
      amp: isWhip ? 0.34 : 0.28,
    });
  }
  const tentacleGlowMat = glowNodeMat.clone();
  const tCluster = buildShaderTentacleCluster(tentacleSpecs, tentacleMat, tentacleGlowMat, 'squid-tentacle');
  body.add(tCluster.tentacleMesh);
  const tentacleMeshes: THREE.Mesh[] = [tCluster.tentacleMesh];
  if (tCluster.glowMesh) {
    body.add(tCluster.glowMesh);
    tentacleMeshes.push(tCluster.glowMesh);
  }

  return {
    root,
    body,
    tailSegments: [],
    legs: [],
    arms: [],
    tentacles: [],
    tentacleUniforms: tCluster.uniforms,
    tentacleMeshes,
    tentacleSpecs,
    tentacleMatProto: tentacleMat,
    tentacleGlowMatProto: tentacleGlowMat,
    tentacleShaderMats: tCluster.shaderMats,
    ragdollBodySpheres: [
      { center: new THREE.Vector3(0, 0.78, 0.04), radius: 0.78 },
      { center: new THREE.Vector3(0, 0.08, 0.02), radius: 0.58 },
    ],
    pulsingParts: [
      { mesh: mantle, baseScale: mantle.scale.clone(), speed: 2.3, amp: 0.06, phase: 0 },
      { mesh: brainCore, baseScale: brainCore.scale.clone(), speed: 4.1, amp: 0.16, phase: 1.2 },
    ],
    emissiveMats: [
      { mat: mantleMat, baseIntensity: 0.52 },
      { mat: glowNodeMat, baseIntensity: 0.95 },
      { mat: tentacleGlowMat, baseIntensity: 0.95 },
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
    deathVariant: 0,
    deathFlipSign: 1,
    deathDuration: 1.15,
    deathGroundY: 0,
    deathSupportPoints: [],
    deathSettled: false,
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

  // Thick articulated 2-segment four-legged stance
  const legs: LimbRig[] = [];
  const legPos: Array<[number, number, number]> = [
    [-0.64, 0.92, 0.45],
    [0.64, 0.92, 0.45],
    [-0.68, 0.88, -0.58],
    [0.68, 0.88, -0.58],
  ];
  legPos.forEach(([x, y, z], i) => {
    const s = x < 0 ? -1 : 1;
    const limb = createArticulatedLimb({
      hipPos: new THREE.Vector3(x, y, z),
      upperPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.2, -0.1, 0.06),
        new THREE.Vector3(s * 0.35, -0.25, 0.12),
      ],
      lowerPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.04, -0.34, 0.05),
        new THREE.Vector3(s * 0.07, -0.65, 0.08),
      ],
      upperRadiusFn: (t) => 0.19 * (1 - t * 0.18),
      lowerRadiusFn: (t) => 0.156 * (1 - t * 0.34),
      upperMat: chitinMat,
      tubularUpper: 7,
      tubularLower: 8,
      radialSegments: 8,
      limbRadius: 0.11,
      phase: i * 1.4,
      side: s,
      amp: 0.26,
    });
    body.add(limb.pivot);
    legs.push(limb);
  });

  const tail = makeSegmentedTail(4, 0.26, 0.16, chitinMat, sacMat);
  tail.root.position.set(0, 0.95, -0.95);
  body.add(tail.root);

  return {
    root,
    body,
    head,
    headTipLocal: new THREE.Vector3(0, 0, 0.45),
    tailSegments: tail.parts,
    legs,
    arms: [],
    tentacles: [],
    ragdollBodySpheres: [
      { center: new THREE.Vector3(0, 1.05, -0.1), radius: 0.72 },
      { center: new THREE.Vector3(0, 1.65, -0.28), radius: 0.52 },
    ],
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
    deathVariant: 0,
    deathFlipSign: 1,
    deathDuration: 1.05,
    deathGroundY: 0,
    deathSupportPoints: [],
    deathSettled: false,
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

  // Massive articulated 2-segment pillar legs
  const legs: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const limb = createArticulatedLimb({
      hipPos: new THREE.Vector3(s * 0.82, 1.35, -0.12),
      upperPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.09, -0.35, 0.1),
        new THREE.Vector3(s * 0.16, -0.68, 0.18),
      ],
      lowerPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.01, -0.34, -0.07),
        new THREE.Vector3(s * 0.02, -0.66, -0.13),
      ],
      upperRadiusFn: (t) => 0.38 * (1 - t * 0.12),
      lowerRadiusFn: (t) => 0.34 * (1 - t * 0.16),
      upperMat: armorMat,
      tubularUpper: 7,
      tubularLower: 8,
      radialSegments: 9,
      limbRadius: 0.26,
      phase: s > 0 ? 0 : Math.PI,
      side: s,
      amp: 0.28,
    });
    body.add(limb.pivot);
    legs.push(limb);
  }

  // Crushing articulated 2-segment siege arms
  const arms: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const limb = createArticulatedLimb({
      hipPos: new THREE.Vector3(s * 1.18, 2.08, 0.42),
      upperPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.2, -0.3, 0.18),
        new THREE.Vector3(s * 0.34, -0.56, 0.35),
      ],
      lowerPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-s * 0.03, -0.34, 0.2),
        new THREE.Vector3(-s * 0.06, -0.64, 0.37),
      ],
      upperRadiusFn: (t) => 0.32 * (1 - t * 0.14),
      lowerRadiusFn: (t) => 0.28 * (1 - t * 0.2),
      upperMat: armorMat,
      tubularUpper: 7,
      tubularLower: 8,
      radialSegments: 8,
      limbRadius: 0.22,
      phase: s > 0 ? Math.PI : 0,
      side: s,
      amp: 0.32,
    });
    body.add(limb.pivot);
    arms.push(limb);
  }

  const tail = makeSegmentedTail(6, 0.38, 0.24, armorMat, ventMat);
  tail.root.position.set(0, 1.45, -1.05);
  body.add(tail.root);

  return {
    root,
    body,
    head,
    headTipLocal: new THREE.Vector3(0, 0.42, 0.95),
    tailSegments: tail.parts,
    legs,
    arms,
    tentacles: [],
    ragdollBodySpheres: [
      { center: new THREE.Vector3(0, 1.95, 0.05), radius: 1.05 },
      { center: new THREE.Vector3(0, 1.85, -0.45), radius: 0.85 },
    ],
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
    deathVariant: 0,
    deathFlipSign: 1,
    deathDuration: 1.32,
    deathGroundY: 0,
    deathSupportPoints: [],
    deathSettled: false,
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

  // Four articulated 2-segment arms: 2 gigantic curved scythe blades + 2 secondary grasping arms
  const arms: LimbRig[] = [];
  for (const s of [-1, 1]) {
    const upper = createArticulatedLimb({
      hipPos: new THREE.Vector3(s * 0.88, 3.25, 0.35),
      upperPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.48, 0.28, 0.2),
        new THREE.Vector3(s * 0.92, 0.45, 0.42),
      ],
      lowerPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.5, -0.9, 0.76),
        new THREE.Vector3(s * 0.1, -1.7, 1.63),
      ],
      upperRadiusFn: (t) => 0.22 * (1 - t * 0.18),
      lowerRadiusFn: (t) => 0.18 * (1 - t * 0.92),
      upperMat: boneMat,
      tubularUpper: 8,
      tubularLower: 12,
      radialSegments: 8,
      limbRadius: 0.11,
      phase: s > 0 ? 0 : Math.PI,
      side: s,
      amp: 0.26,
    });
    body.add(upper.pivot);
    arms.push(upper);

    const lower = createArticulatedLimb({
      hipPos: new THREE.Vector3(s * 0.68, 2.45, 0.48),
      upperPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.28, -0.2, 0.28),
        new THREE.Vector3(s * 0.48, -0.45, 0.56),
      ],
      lowerPoints: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-s * 0.08, -0.24, 0.3),
        new THREE.Vector3(-s * 0.16, -0.47, 0.59),
      ],
      upperRadiusFn: (t) => 0.12 * (1 - t * 0.24),
      lowerRadiusFn: (t) => 0.092 * (1 - t * 0.42),
      upperMat: crestMat,
      tubularUpper: 7,
      tubularLower: 8,
      radialSegments: 7,
      limbRadius: 0.075,
      phase: s > 0 ? 1.5 : 4.6,
      side: s,
      amp: 0.22,
      castShadow: false,
    });
    body.add(lower.pivot);
    arms.push(lower);
  }

  // 8 wide-splayed writhing armored tentacles sweeping outward from the queen's skirt (GPU-animated)!
  const tentacleSpecs: TentacleClusterSpec[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    tentacleSpecs.push({
      origin: new THREE.Vector3(Math.cos(a) * 0.88, 1.72, Math.sin(a) * 0.78 - 0.1),
      rotX: Math.sin(a) * 0.82,
      rotZ: -Math.cos(a) * 0.92,
      segments: 6,
      segLen: 0.48,
      baseRadius: 0.22,
      tipRadius: 0.04,
      phase: i * 0.85,
      amp: 0.28,
    });
  }
  const tentacleCrestMat = crestMat.clone();
  const tentacleNodeMat = innerEggMat.clone();
  const tCluster = buildShaderTentacleCluster(tentacleSpecs, tentacleCrestMat, tentacleNodeMat, 'matriarch-tentacle');
  body.add(tCluster.tentacleMesh);
  const tentacleMeshes: THREE.Mesh[] = [tCluster.tentacleMesh];
  if (tCluster.glowMesh) {
    body.add(tCluster.glowMesh);
    tentacleMeshes.push(tCluster.glowMesh);
  }

  return {
    root,
    body,
    head,
    headTipLocal: new THREE.Vector3(0, 0.5, -1.2),
    innerJaw,
    tailSegments: [],
    legs: [],
    arms,
    tentacles: [],
    tentacleUniforms: tCluster.uniforms,
    tentacleMeshes,
    tentacleSpecs,
    tentacleMatProto: tentacleCrestMat,
    tentacleGlowMatProto: tentacleNodeMat,
    tentacleShaderMats: tCluster.shaderMats,
    ragdollBodySpheres: [
      { center: new THREE.Vector3(0, 2.35, 0.1), radius: 0.92 },
      { center: new THREE.Vector3(0, 1.45, -1.35), radius: 1.15 },
      { center: new THREE.Vector3(0, 1.38, -2.45), radius: 0.92 },
    ],
    pulsingParts: [
      { mesh: eggSac, baseScale: eggSac.scale.clone(), speed: 2.8, amp: 0.08, phase: 0 },
    ],
    emissiveMats: [
      { mat: crestMat, baseIntensity: 0.46 },
      { mat: tentacleCrestMat, baseIntensity: 0.46 },
      { mat: eggSacMat, baseIntensity: 0.65 },
      { mat: innerEggMat, baseIntensity: 0.95 },
      { mat: tentacleNodeMat, baseIntensity: 0.95 },
    ],
    statusMats: [
      { mat: crestMat, baseColor: crestMat.emissive.clone(), baseIntensity: crestMat.emissiveIntensity },
      { mat: tentacleCrestMat, baseColor: tentacleCrestMat.emissive.clone(), baseIntensity: tentacleCrestMat.emissiveIntensity },
    ],
    weakSpotMesh: crownWeb,
    species: 'matriarch',
    baseY: 0.15,
    hitFlash: 0,
    deathTime: 0,
    deathVariant: 0,
    deathFlipSign: 1,
    deathDuration: 1.48,
    deathGroundY: 0,
    deathSupportPoints: [],
    deathSettled: false,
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
  for (const l of rig.legs) {
    dynamicNodes.add(l.pivot);
    if (l.lowerPivot) dynamicNodes.add(l.lowerPivot);
  }
  for (const a of rig.arms) {
    dynamicNodes.add(a.pivot);
    if (a.lowerPivot) dynamicNodes.add(a.lowerPivot);
  }

  if (rig.tailSegments.length > 0) {
    const tailRoot = rig.tailSegments[0].parent;
    if (tailRoot && tailRoot !== rig.body) dynamicNodes.add(tailRoot);
    for (const seg of rig.tailSegments) dynamicNodes.add(seg);
  }
  if (rig.tentacleMeshes) {
    for (const tm of rig.tentacleMeshes) dynamicNodes.add(tm);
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
    batchStaticMeshes(l.pivot, l.lowerPivot ? { exclude: [l.lowerPivot] } : undefined);
    if (l.lowerPivot) batchStaticMeshes(l.lowerPivot);
  }
  for (const a of rig.arms) {
    batchStaticMeshes(a.pivot, a.lowerPivot ? { exclude: [a.lowerPivot] } : undefined);
    if (a.lowerPivot) batchStaticMeshes(a.lowerPivot);
  }
  for (let i = 0; i < rig.tailSegments.length; i++) {
    const seg = rig.tailSegments[i];
    const nextSeg = rig.tailSegments[i + 1];
    batchStaticMeshes(seg, nextSeg ? { exclude: [nextSeg] } : undefined);
  }

  // Precompute up to 26 extreme convex hull support points in `rig.body` local space
  // so every death animation pose clamps flush onto the floor or corpse pile with zero sinking.
  rig.body.updateMatrixWorld(true);
  const invBody = new THREE.Matrix4().copy(rig.body.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const dirs: THREE.Vector3[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (dx === 0 && dy === 0 && dz === 0) continue;
        dirs.push(new THREE.Vector3(dx, dy, dz).normalize());
      }
    }
  }
  const bestDot = new Float32Array(dirs.length).fill(-Infinity);
  const bestPt: THREE.Vector3[] = dirs.map(() => new THREE.Vector3());
  // Exclude tails, legs, arms, and flexible GPU tentacles so the CORE torso/head/pelvis/crest
  // always rests solidly flat on the floor/pile — NEVER balancing mid-air on a tail tip or stiff leg!
  const excludedSupportNodes = new Set<THREE.Object3D>(rig.tentacleMeshes ?? []);
  for (const l of rig.legs) excludedSupportNodes.add(l.pivot);
  for (const a of rig.arms) excludedSupportNodes.add(a.pivot);
  if (rig.tailSegments.length > 0) {
    const tailRoot = rig.tailSegments[0].parent;
    if (tailRoot && tailRoot !== rig.body) excludedSupportNodes.add(tailRoot);
    for (const seg of rig.tailSegments) excludedSupportNodes.add(seg);
  }

  const isExcludedSupport = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== rig.body) {
      if (excludedSupportNodes.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  rig.body.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    if (isExcludedSupport(obj)) return;
    const mesh = obj as THREE.Mesh;
    const posAttr = mesh.geometry?.getAttribute('position');
    if (!posAttr || posAttr.count === 0) return;
    relMat.multiplyMatrices(invBody, mesh.matrixWorld);
    const step = Math.max(1, Math.floor(posAttr.count / 160));
    for (let i = 0; i < posAttr.count; i += step) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(relMat);
      for (let d = 0; d < dirs.length; d++) {
        const dot = v.dot(dirs[d]);
        if (dot > bestDot[d]) {
          bestDot[d] = dot;
          bestPt[d].copy(v);
        }
      }
    }
  });

  const uniquePts: THREE.Vector3[] = [];
  for (let d = 0; d < dirs.length; d++) {
    if (bestDot[d] === -Infinity) continue;
    const p = bestPt[d];
    if (!uniquePts.some((q) => q.distanceToSquared(p) < 0.0064)) {
      uniquePts.push(p.clone());
    }
  }
  // Slightly trim Y of bottom leg tips for thick-bodied creatures so torsos touch cleanly
  rig.deathSupportPoints = uniquePts;
}

function cloneAlienRig(proto: AlienVisualRig): AlienVisualRig {
  // Only clone materials that are animated per-instance (emissive pulse / hit flash / stun / chill / tentacle shader)
  const animatedProtoMats = new Set<THREE.Material>();
  for (const e of proto.emissiveMats) animatedProtoMats.add(e.mat);
  for (const s of proto.statusMats) animatedProtoMats.add(s.mat);
  if (proto.tentacleShaderMats) {
    for (const tm of proto.tentacleShaderMats) animatedProtoMats.add(tm.mat);
  }

  const tentacleUniforms: TentacleUniforms | undefined = proto.tentacleUniforms
    ? { uTentacleTime: { value: 0 }, uTentacleAmpMul: { value: 1 } }
    : undefined;
  const tentacleShaderKeyMap = new Map<THREE.Material, string>();
  if (proto.tentacleShaderMats) {
    for (const tm of proto.tentacleShaderMats) tentacleShaderKeyMap.set(tm.mat, tm.cacheKey);
  }

  const matMap = new Map<THREE.Material, THREE.Material>();
  const clonedMaterials: THREE.Material[] = [];
  for (const m of animatedProtoMats) {
    const c = m.clone();
    const shaderKey = tentacleShaderKeyMap.get(m);
    if (shaderKey && tentacleUniforms) {
      applyTentacleWaveShader(c, tentacleUniforms, shaderKey);
    }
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
      if (sm.customDepthMaterial && tentacleUniforms) {
        const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
        applyTentacleWaveShader(depthMat, tentacleUniforms, 'xenocrypt-tentacle-depth-v1');
        dm.customDepthMaterial = depthMat;
        clonedMaterials.push(depthMat);
      }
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
    headTipLocal: proto.headTipLocal ? proto.headTipLocal.clone() : undefined,
    innerJaw: proto.innerJaw ? mapObj(proto.innerJaw) : undefined,
    tailSegments: proto.tailSegments.map((s) => mapObj(s)),
    legs: proto.legs.map((l) => ({
      ...l,
      pivot: mapObj(l.pivot),
      lowerPivot: l.lowerPivot ? mapObj(l.lowerPivot) : undefined,
      upperRestVec: l.upperRestVec ? l.upperRestVec.clone() : undefined,
      lowerRestVec: l.lowerRestVec ? l.lowerRestVec.clone() : undefined,
    })),
    arms: proto.arms.map((a) => ({
      ...a,
      pivot: mapObj(a.pivot),
      lowerPivot: a.lowerPivot ? mapObj(a.lowerPivot) : undefined,
      upperRestVec: a.upperRestVec ? a.upperRestVec.clone() : undefined,
      lowerRestVec: a.lowerRestVec ? a.lowerRestVec.clone() : undefined,
    })),
    tentacles: proto.tentacles.map((chain) => chain.map((seg) => ({ ...seg, group: mapObj(seg.group) }))),
    tentacleUniforms,
    tentacleMeshes: proto.tentacleMeshes ? proto.tentacleMeshes.map((m) => mapObj(m)) : undefined,
    tentacleSpecs: proto.tentacleSpecs,
    tentacleMatProto: proto.tentacleMatProto,
    tentacleGlowMatProto: proto.tentacleGlowMatProto,
    ragdollBodySpheres: proto.ragdollBodySpheres,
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
    deathVariant: 0,
    deathFlipSign: 1,
    deathDuration: proto.deathDuration,
    deathGroundY: 0,
    deathSupportPoints: proto.deathSupportPoints,
    deathSettled: false,
    attackPhase: 0,
  };
}

export function disposeAlienRig(rig: AlienVisualRig): void {
  if (rig.ragdollTentacles) {
    rig.ragdollTentacles.tubeGeo.dispose();
    rig.ragdollTentacles.glowGeo?.dispose();
    rig.ragdollTentacles = undefined;
  }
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

export function getDeathDurationForSpecies(species: AlienSpeciesId, variant: number): number {
  switch (species) {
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
const tmpDeathInvQuat = new THREE.Quaternion();
const tmpDeathPt = new THREE.Vector3();
const tmpDeltaQ = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();
const tmpVecA = new THREE.Vector3();
const tmpVecB = new THREE.Vector3();
const tmpVecC = new THREE.Vector3();
const tmpVecD = new THREE.Vector3();
const tmpVecE = new THREE.Vector3();
const tmpBodyQuat = new THREE.Quaternion();
const tmpBodyInvQuat = new THREE.Quaternion();
const tmpUpperWorldQ = new THREE.Quaternion();
const tmpUpperInvQ = new THREE.Quaternion();
const tmpParentQ = new THREE.Quaternion();
const tmpParentInvQ = new THREE.Quaternion();
const tmpTangent = new THREE.Vector3();
const tmpPrevTangent = new THREE.Vector3();
const tmpNormal = new THREE.Vector3();
const tmpBinormal = new THREE.Vector3();
const tmpTransportQ = new THREE.Quaternion();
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

/**
 * Creates a clean copy of a tentacle material WITHOUT the live vertex-wave shader
 * so CPU-simulated Verlet ragdoll tentacles render smooth physical normals.
 */
function clonePlainMaterial(
  src: THREE.Material
): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
  const phys = src as THREE.MeshPhysicalMaterial;
  if (phys.isMeshPhysicalMaterial) {
    const m = new THREE.MeshPhysicalMaterial({
      color: phys.color.clone(),
      map: phys.map,
      normalMap: phys.normalMap,
      normalScale: phys.normalScale.clone(),
      roughnessMap: phys.roughnessMap,
      emissiveMap: phys.emissiveMap,
      emissive: phys.emissive.clone(),
      emissiveIntensity: phys.emissiveIntensity,
      roughness: phys.roughness,
      metalness: phys.metalness,
      clearcoat: phys.clearcoat,
      clearcoatRoughness: phys.clearcoatRoughness,
      sheen: phys.sheen,
      sheenColor: phys.sheenColor ? phys.sheenColor.clone() : undefined,
      transparent: phys.transparent,
      opacity: phys.opacity,
    });
    return m;
  }
  const std = src as THREE.MeshStandardMaterial;
  return new THREE.MeshStandardMaterial({
    color: std.color.clone(),
    map: std.map,
    normalMap: std.normalMap,
    normalScale: std.normalScale ? std.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: std.roughnessMap,
    emissiveMap: std.emissiveMap,
    emissive: std.emissive.clone(),
    emissiveIntensity: std.emissiveIntensity,
    roughness: std.roughness,
    metalness: std.metalness,
    transparent: std.transparent,
    opacity: std.opacity,
  });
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

function createVerletParticle(pos: THREE.Vector3, radius: number, invMass = 1): VerletParticle {
  return {
    pos: pos.clone(),
    prev: pos.clone(),
    radius,
    invMass,
  };
}

/**
 * Lazily builds the merged dynamic Verlet tentacle tube + bioluminescent node geometry
 * for squid & matriarch. Alive rigs never allocate this, preserving full live FPS.
 */
function ensureTentacleRagdollSystem(rig: AlienVisualRig): TentacleRagdollSystem | null {
  if (rig.ragdollTentacles) return rig.ragdollTentacles;
  const specs = rig.tentacleSpecs;
  if (!specs || specs.length === 0 || !rig.tentacleMatProto) return null;

  const radialSegs = 8;
  const ringsPerSeg = 2;
  let totalTubeVerts = 0;
  let totalTubeIndices = 0;
  const chains: TentacleChainState[] = [];
  const glowNodeRadius: number[] = [];

  for (const s of specs) {
    const nodeCount = s.segments + 1;
    const ringCount = s.segments * ringsPerSeg + 1;
    const stride = radialSegs + 1;
    totalTubeVerts += ringCount * stride + 2;
    totalTubeIndices += (ringCount - 1) * radialSegs * 6 + radialSegs * 6;

    const nodes: VerletParticle[] = [];
    const restLocalPts: THREE.Vector3[] = [];
    const euler = new THREE.Euler(s.rotX, 0, s.rotZ, 'XYZ');
    const q = new THREE.Quaternion().setFromEuler(euler);
    const dir = new THREE.Vector3(0, -1, 0).applyQuaternion(q).normalize();

    for (let i = 0; i < nodeCount; i++) {
      const u = i / s.segments;
      const r = THREE.MathUtils.lerp(s.baseRadius, s.tipRadius, u);
      const localPt = s.origin.clone().addScaledVector(dir, i * s.segLen);
      restLocalPts.push(localPt);
      nodes.push(createVerletParticle(localPt, Math.max(0.025, r), i === 0 ? 0 : 1));
    }

    const frameNormals: THREE.Vector3[] = nodes.map(() => new THREE.Vector3(1, 0, 0));
    chains.push({
      spec: s,
      nodes,
      segLen: s.segLen,
      restLocalPts,
      frameNormals,
      radialSegs,
      ringsPerSeg,
    });

    if (rig.tentacleGlowMatProto) {
      for (let i = 1; i < s.segments - 1; i++) {
        const r0 = THREE.MathUtils.lerp(s.baseRadius, s.tipRadius, i / s.segments);
        glowNodeRadius.push(r0 * 0.56);
      }
    }
  }

  const tubePositions = new Float32Array(totalTubeVerts * 3);
  const tubeNormals = new Float32Array(totalTubeVerts * 3);
  const tubeUvs = new Float32Array(totalTubeVerts * 2);
  const tubeIndices = new Uint32Array(totalTubeIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const ch of chains) {
    const s = ch.spec;
    const rings = s.segments * ringsPerSeg;
    const stride = radialSegs + 1;
    const startV = vOffset;

    for (let r = 0; r <= rings; r++) {
      const u = r / rings;
      for (let j = 0; j <= radialSegs; j++) {
        const v = j / radialSegs;
        tubeUvs[vOffset * 2] = u * 2;
        tubeUvs[vOffset * 2 + 1] = v;
        vOffset++;
      }
    }
    const baseCapV = vOffset++;
    tubeUvs[baseCapV * 2] = 0;
    tubeUvs[baseCapV * 2 + 1] = 0.5;
    const tipCapV = vOffset++;
    tubeUvs[tipCapV * 2] = 2;
    tubeUvs[tipCapV * 2 + 1] = 0.5;

    for (let r = 0; r < rings; r++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = startV + r * stride + j;
        const b = startV + (r + 1) * stride + j;
        const c = startV + (r + 1) * stride + (j + 1);
        const d = startV + r * stride + (j + 1);
        tubeIndices[iOffset++] = a;
        tubeIndices[iOffset++] = d;
        tubeIndices[iOffset++] = b;
        tubeIndices[iOffset++] = b;
        tubeIndices[iOffset++] = d;
        tubeIndices[iOffset++] = c;
      }
    }
    for (let j = 0; j < radialSegs; j++) {
      tubeIndices[iOffset++] = baseCapV;
      tubeIndices[iOffset++] = startV + j;
      tubeIndices[iOffset++] = startV + j + 1;
    }
    const tipRingStart = startV + rings * stride;
    for (let j = 0; j < radialSegs; j++) {
      tubeIndices[iOffset++] = tipCapV;
      tubeIndices[iOffset++] = tipRingStart + j + 1;
      tubeIndices[iOffset++] = tipRingStart + j;
    }
  }

  const tubeGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(tubePositions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const normAttr = new THREE.BufferAttribute(tubeNormals, 3);
  normAttr.setUsage(THREE.DynamicDrawUsage);
  tubeGeo.setAttribute('position', posAttr);
  tubeGeo.setAttribute('normal', normAttr);
  tubeGeo.setAttribute('uv', new THREE.BufferAttribute(tubeUvs, 2));
  tubeGeo.setIndex(new THREE.BufferAttribute(tubeIndices, 1));

  const tubeMat = clonePlainMaterial(rig.tentacleMatProto);
  rig.clonedMaterials?.push(tubeMat);
  rig.statusMats.push({
    mat: tubeMat,
    baseColor: tubeMat.emissive.clone(),
    baseIntensity: tubeMat.emissiveIntensity,
  });

  const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
  tubeMesh.castShadow = true;
  tubeMesh.frustumCulled = false;

  const group = new THREE.Group();
  group.add(tubeMesh);

  let glowMesh: THREE.Mesh | null = null;
  let glowGeo: THREE.BufferGeometry | null = null;
  const glowBasePts: THREE.Vector3[] = [];
  let glowVertCountPerNode = 0;

  if (rig.tentacleGlowMatProto && glowNodeRadius.length > 0) {
    const unitSphere = new THREE.SphereGeometry(1, 6, 5);
    const unitNonIdx = unitSphere.index ? unitSphere.toNonIndexed() : unitSphere;
    if (unitNonIdx !== unitSphere) unitSphere.dispose();
    const uPos = unitNonIdx.getAttribute('position');
    const uNorm = unitNonIdx.getAttribute('normal');
    glowVertCountPerNode = uPos.count;
    for (let k = 0; k < glowVertCountPerNode; k++) {
      glowBasePts.push(new THREE.Vector3(uPos.getX(k), uPos.getY(k), uPos.getZ(k)));
    }

    const gPositions = new Float32Array(glowNodeRadius.length * glowVertCountPerNode * 3);
    const gNormals = new Float32Array(glowNodeRadius.length * glowVertCountPerNode * 3);
    for (let ni = 0; ni < glowNodeRadius.length; ni++) {
      let ptr = ni * glowVertCountPerNode * 3;
      for (let k = 0; k < glowVertCountPerNode; k++) {
        gNormals[ptr++] = uNorm.getX(k);
        gNormals[ptr++] = uNorm.getY(k);
        gNormals[ptr++] = uNorm.getZ(k);
      }
    }
    unitNonIdx.dispose();
    glowGeo = new THREE.BufferGeometry();
    const gPosAttr = new THREE.BufferAttribute(gPositions, 3);
    gPosAttr.setUsage(THREE.DynamicDrawUsage);
    glowGeo.setAttribute('position', gPosAttr);
    glowGeo.setAttribute('normal', new THREE.BufferAttribute(gNormals, 3));

    const glowMat = clonePlainMaterial(rig.tentacleGlowMatProto);
    rig.clonedMaterials?.push(glowMat);
    rig.emissiveMats.push({ mat: glowMat, baseIntensity: glowMat.emissiveIntensity });

    glowMesh = new THREE.Mesh(glowGeo, glowMat);
    glowMesh.castShadow = false;
    glowMesh.frustumCulled = false;
    group.add(glowMesh);
  }

  group.visible = false;
  rig.root.add(group);

  const sys: TentacleRagdollSystem = {
    group,
    tubeMesh,
    glowMesh,
    tubeGeo,
    glowGeo,
    chains,
    glowBasePts,
    glowVertCountPerNode,
    glowNodeRadius,
    maxSpeed: 0,
  };
  rig.ragdollTentacles = sys;
  return sys;
}

function resetTentacleRagdoll(
  rig: AlienVisualRig,
  sys: TentacleRagdollSystem,
  impulseDir: THREE.Vector3 | null,
  bodyVelY: number
): void {
  const bPos = rig.body.position;
  const bQuat = tmpBodyQuat.setFromEuler(rig.body.rotation);
  const bScale = rig.body.scale;
  const floorY = rig.deathGroundY;
  const liveTime = rig.tentacleUniforms?.uTentacleTime.value ?? 0;

  for (let ci = 0; ci < sys.chains.length; ci++) {
    const ch = sys.chains[ci];
    const s = ch.spec;
    const totalLen = s.segments * s.segLen;
    const euler = new THREE.Euler(s.rotX, 0, s.rotZ, 'XYZ');
    const qLocal = new THREE.Quaternion().setFromEuler(euler);
    const bendX = new THREE.Vector3(0, 0, -1).applyQuaternion(qLocal).normalize();
    const bendZ = new THREE.Vector3(1, 0, 0).applyQuaternion(qLocal).normalize();

    for (let i = 0; i < ch.nodes.length; i++) {
      const u = i / s.segments;
      const wWeight = u * u * totalLen * s.amp;
      const wave1 = Math.sin(liveTime * 3.4 + s.phase - u * 3.72);
      const wave2 = Math.cos(liveTime * 2.5 + s.phase - u * 3.3);
      tmpVecA
        .copy(ch.restLocalPts[i])
        .addScaledVector(bendX, wave1 * wWeight * 0.95)
        .addScaledVector(bendZ, wave2 * wWeight * 0.72);
      tmpVecA.set(tmpVecA.x * bScale.x, tmpVecA.y * bScale.y, tmpVecA.z * bScale.z);
      tmpVecA.applyQuaternion(bQuat).add(bPos);
      if (tmpVecA.y < floorY + ch.nodes[i].radius) tmpVecA.y = floorY + ch.nodes[i].radius;

      const node = ch.nodes[i];
      node.pos.copy(tmpVecA);
      const drag = i === 0 ? 0 : Math.min(1, u * 0.75);
      const ix = impulseDir ? impulseDir.x * randRange(0.008, 0.02) * drag : 0;
      const iz = impulseDir ? impulseDir.z * randRange(0.008, 0.02) * drag : 0;
      const iy = THREE.MathUtils.clamp(bodyVelY * 0.004, -0.015, 0.015) * drag;
      node.prev.set(node.pos.x - ix, node.pos.y - iy, node.pos.z - iz);
    }

    tmpTangent.subVectors(ch.nodes[1].pos, ch.nodes[0].pos).normalize();
    tmpNormal.set(1, 0, 0);
    if (Math.abs(tmpTangent.dot(tmpNormal)) > 0.85) tmpNormal.set(0, 0, 1);
    tmpBinormal.crossVectors(tmpTangent, tmpNormal).normalize();
    ch.frameNormals[0].crossVectors(tmpBinormal, tmpTangent).normalize();
  }
  sys.maxSpeed = 1.0;
  updateTentacleRagdollMesh(sys);
}

function stepTentacleRagdoll(
  rig: AlienVisualRig,
  sys: TentacleRagdollSystem,
  dt: number
): void {
  const bPos = rig.body.position;
  const bQuat = tmpBodyQuat.setFromEuler(rig.body.rotation);
  const bScale = rig.body.scale;
  const floorY = rig.deathGroundY;
  const spheres = rig.ragdollBodySpheres;

  const substeps = 3;
  const subDt = dt / substeps;
  const gravStep = -19.5 * subDt * subDt;
  const maxStep = 0.095;
  let maxDispSq = 0;

  for (let step = 0; step < substeps; step++) {
    for (let ci = 0; ci < sys.chains.length; ci++) {
      const ch = sys.chains[ci];
      const rootNode = ch.nodes[0];
      tmpVecA.copy(ch.restLocalPts[0]);
      tmpVecA.set(tmpVecA.x * bScale.x, tmpVecA.y * bScale.y, tmpVecA.z * bScale.z);
      tmpVecA.applyQuaternion(bQuat).add(bPos);
      if (tmpVecA.y < floorY + rootNode.radius * 0.5) tmpVecA.y = floorY + rootNode.radius * 0.5;
      rootNode.pos.copy(tmpVecA);
      rootNode.prev.copy(tmpVecA);

      for (let i = 1; i < ch.nodes.length; i++) {
        const p = ch.nodes[i];
        clampParticleStep(p, maxStep);
        const onFloor = p.pos.y <= floorY + p.radius + 0.025;
        const damping = onFloor ? 0.68 : 0.92;
        const vx = (p.pos.x - p.prev.x) * damping;
        const vy = (p.pos.y - p.prev.y) * (onFloor ? 0.45 : 0.92);
        const vz = (p.pos.z - p.prev.z) * damping;
        p.prev.copy(p.pos);
        p.pos.x += vx;
        p.pos.y += vy + gravStep;
        p.pos.z += vz;
      }
    }

    for (let iter = 0; iter < 4; iter++) {
      for (let ci = 0; ci < sys.chains.length; ci++) {
        const ch = sys.chains[ci];
        for (let i = 0; i < ch.nodes.length - 1; i++) {
          enforceDistanceConstraint(ch.nodes[i], ch.nodes[i + 1], ch.segLen);
        }
        // Very brief soft collar-exit compliance during initial collapse only (fades to 0 so dead tentacles go 100% limp)
        if (ch.nodes.length > 2 && rig.deathTime < 0.45) {
          const collarGain = 0.04 * (1 - rig.deathTime / 0.45);
          tmpVecB.subVectors(ch.restLocalPts[1], ch.restLocalPts[0]).normalize().applyQuaternion(bQuat);
          tmpVecC.copy(ch.nodes[0].pos).addScaledVector(tmpVecB, ch.segLen * 0.85);
          ch.nodes[1].pos.lerp(tmpVecC, collarGain);
          enforceDistanceConstraint(ch.nodes[0], ch.nodes[1], ch.segLen);
        }

        for (let i = 1; i < ch.nodes.length; i++) {
          const p = ch.nodes[i];
          if (i >= 2) {
            pushOutOfBodySpheres(p.pos, p.radius, bPos, bQuat, bScale, spheres, 1.0, floorY);
          } else {
            pushOutOfBodySpheres(p.pos, p.radius * 0.5, bPos, bQuat, bScale, spheres, 0.86, floorY);
          }
          const minY = floorY + p.radius * 0.92;
          if (p.pos.y < minY) {
            p.pos.y = minY;
            const fx = p.pos.x - p.prev.x;
            const fz = p.pos.z - p.prev.z;
            p.prev.x = p.pos.x - fx * 0.55;
            p.prev.z = p.pos.z - fz * 0.55;
            if (p.prev.y < minY) p.prev.y = minY;
          }
        }
      }

      if (iter === 0) {
        for (let a = 0; a < sys.chains.length; a++) {
          const chA = sys.chains[a];
          for (let b = a + 1; b < sys.chains.length; b++) {
            const chB = sys.chains[b];
            for (let i = 2; i < chA.nodes.length; i++) {
              if (i >= chB.nodes.length) break;
              const pA = chA.nodes[i];
              const pB = chB.nodes[i];
              const minD = (pA.radius + pB.radius) * 1.15;
              tmpVecA.subVectors(pB.pos, pA.pos);
              const dSq = tmpVecA.lengthSq();
              if (dSq > 1e-6 && dSq < minD * minD) {
                const d = Math.sqrt(dSq);
                const push = ((minD - d) * 0.25) / d;
                pA.pos.addScaledVector(tmpVecA, -push);
                pB.pos.addScaledVector(tmpVecA, push);
              }
            }
          }
        }
      }
    }
  }

  for (let ci = 0; ci < sys.chains.length; ci++) {
    const ch = sys.chains[ci];
    for (let i = 1; i < ch.nodes.length; i++) {
      const p = ch.nodes[i];
      const dx = p.pos.x - p.prev.x;
      const dy = p.pos.y - p.prev.y;
      const dz = p.pos.z - p.prev.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > maxDispSq) maxDispSq = dSq;
    }
  }
  sys.maxSpeed = Math.sqrt(maxDispSq) / Math.max(0.001, subDt);
  updateTentacleRagdollMesh(sys);
}

function updateTentacleRagdollMesh(sys: TentacleRagdollSystem): void {
  const posAttr = sys.tubeGeo.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = sys.tubeGeo.getAttribute('normal') as THREE.BufferAttribute;
  const posArr = posAttr.array as Float32Array;
  const normArr = normAttr.array as Float32Array;

  let vOffset = 0;
  let glowNodeIdx = 0;
  const gPosAttr = sys.glowGeo ? (sys.glowGeo.getAttribute('position') as THREE.BufferAttribute) : null;
  const gPosArr = gPosAttr ? (gPosAttr.array as Float32Array) : null;

  for (let ci = 0; ci < sys.chains.length; ci++) {
    const ch = sys.chains[ci];
    const s = ch.spec;
    const nodes = ch.nodes;
    const nCount = nodes.length;
    const rings = s.segments * ch.ringsPerSeg;
    const radialSegs = ch.radialSegs;

    let prevT = tmpPrevTangent;
    let curN = tmpNormal.copy(ch.frameNormals[0]);
    for (let r = 0; r <= rings; r++) {
      const u = r / rings;
      const fIdx = u * (nCount - 1);
      const i0 = Math.min(nCount - 2, Math.floor(fIdx));
      const frac = fIdx - i0;
      const p0 = nodes[Math.max(0, i0 - 1)].pos;
      const p1 = nodes[i0].pos;
      const p2 = nodes[i0 + 1].pos;
      const p3 = nodes[Math.min(nCount - 1, i0 + 2)].pos;

      const t2 = frac * frac;
      const t3 = t2 * frac;
      tmpVecA.set(
        0.5 * (2 * p1.x + (-p0.x + p2.x) * frac + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        0.5 * (2 * p1.y + (-p0.y + p2.y) * frac + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
        0.5 * (2 * p1.z + (-p0.z + p2.z) * frac + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3)
      );

      tmpTangent.set(
        0.5 * ((-p0.x + p2.x) + 2 * (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * frac + 3 * (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t2),
        0.5 * ((-p0.y + p2.y) + 2 * (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * frac + 3 * (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t2),
        0.5 * ((-p0.z + p2.z) + 2 * (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * frac + 3 * (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t2)
      );
      if (tmpTangent.lengthSq() < 1e-6) tmpTangent.subVectors(p2, p1);
      tmpTangent.normalize();

      if (r === 0) {
        if (Math.abs(tmpTangent.dot(curN)) > 0.92) {
          curN.set(0, 0, 1);
          if (Math.abs(tmpTangent.dot(curN)) > 0.92) curN.set(0, 1, 0);
        }
        tmpBinormal.crossVectors(tmpTangent, curN).normalize();
        curN.crossVectors(tmpBinormal, tmpTangent).normalize();
        ch.frameNormals[0].copy(curN);
      } else {
        tmpTransportQ.setFromUnitVectors(prevT, tmpTangent);
        curN.applyQuaternion(tmpTransportQ).normalize();
        tmpBinormal.crossVectors(tmpTangent, curN).normalize();
        curN.crossVectors(tmpBinormal, tmpTangent).normalize();
      }
      prevT.copy(tmpTangent);

      const rad = Math.max(
        0.008,
        THREE.MathUtils.lerp(s.baseRadius, s.tipRadius, u) * (1 + 0.05 * Math.sin(u * s.segments * Math.PI * 2))
      );

      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2;
        const c = Math.cos(theta);
        const sn = Math.sin(theta);
        const nx = c * curN.x + sn * tmpBinormal.x;
        const ny = c * curN.y + sn * tmpBinormal.y;
        const nz = c * curN.z + sn * tmpBinormal.z;
        const idx3 = vOffset * 3;
        posArr[idx3] = tmpVecA.x + nx * rad;
        posArr[idx3 + 1] = tmpVecA.y + ny * rad;
        posArr[idx3 + 2] = tmpVecA.z + nz * rad;
        normArr[idx3] = nx;
        normArr[idx3 + 1] = ny;
        normArr[idx3 + 2] = nz;
        vOffset++;
      }

      if (gPosArr && ch.ringsPerSeg === 2 && r > 1 && r < rings - 1 && r % 2 === 1) {
        const nodeSegIdx = (r - 1) / 2;
        if (nodeSegIdx >= 1 && nodeSegIdx < s.segments - 1 && glowNodeIdx < sys.glowNodeRadius.length) {
          const gr = sys.glowNodeRadius[glowNodeIdx];
          const gx = tmpVecA.x + curN.x * (rad * 0.62);
          const gy = tmpVecA.y + curN.y * (rad * 0.62);
          const gz = tmpVecA.z + curN.z * (rad * 0.62);
          let gPtr = glowNodeIdx * sys.glowVertCountPerNode * 3;
          for (let k = 0; k < sys.glowVertCountPerNode; k++) {
            const bp = sys.glowBasePts[k];
            gPosArr[gPtr++] = gx + bp.x * gr;
            gPosArr[gPtr++] = gy + bp.y * gr;
            gPosArr[gPtr++] = gz + bp.z * gr;
          }
          glowNodeIdx++;
        }
      }
    }

    const bNode = nodes[0].pos;
    tmpTangent.subVectors(nodes[1].pos, bNode).normalize();
    posArr[vOffset * 3] = bNode.x;
    posArr[vOffset * 3 + 1] = bNode.y;
    posArr[vOffset * 3 + 2] = bNode.z;
    normArr[vOffset * 3] = -tmpTangent.x;
    normArr[vOffset * 3 + 1] = -tmpTangent.y;
    normArr[vOffset * 3 + 2] = -tmpTangent.z;
    vOffset++;

    const tNode = nodes[nCount - 1].pos;
    tmpTangent.subVectors(tNode, nodes[nCount - 2].pos).normalize();
    posArr[vOffset * 3] = tNode.x;
    posArr[vOffset * 3 + 1] = tNode.y;
    posArr[vOffset * 3 + 2] = tNode.z;
    normArr[vOffset * 3] = tmpTangent.x;
    normArr[vOffset * 3 + 1] = tmpTangent.y;
    normArr[vOffset * 3 + 2] = tmpTangent.z;
    vOffset++;
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  if (gPosAttr) gPosAttr.needsUpdate = true;
}

function buildLimbRagdollChains(
  rig: AlienVisualRig,
  limbs: LimbRig[],
  bodyQuat: THREE.Quaternion,
  bodyTrz: number,
  bodyTrx: number,
  impulseDir: THREE.Vector3 | null,
  isArm: boolean
): LimbRagdollChain[] {
  const bPos = rig.body.position;
  const bScale = rig.body.scale;
  const floorY = rig.deathGroundY;
  const isDrone = rig.species === 'drone';
  const isFlipped = Math.abs(bodyTrz) > 2.2 || bodyTrx < -2.0;

  return limbs.map((limb) => {
    const hipLocal = limb.pivot.position.clone();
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
      curlBias: isDrone && isFlipped ? randRange(0.65, 1.1) : 0,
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
  };
}

function buildTailRagdoll(
  rig: AlienVisualRig,
  impulseDir: THREE.Vector3 | null
): TailRagdollState | undefined {
  const segs = rig.tailSegments;
  if (segs.length === 0) return undefined;
  rig.root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
  const invBody = new THREE.Matrix4().copy(rig.body.matrixWorld).invert();

  const rootLocal = new THREE.Vector3(0, 0, 0)
    .applyMatrix4(segs[0].matrixWorld)
    .applyMatrix4(invBody);

  const nodes: VerletParticle[] = [];
  const segLens: number[] = [];
  const startDirs: THREE.Vector3[] = [];
  const startQuats: THREE.Quaternion[] = [];

  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const nextSeg = segs[i + 1];
    const segLen = nextSeg ? Math.max(0.18, Math.abs(nextSeg.position.z)) : 0.32;
    segLens.push(segLen);
    startDirs.push(new THREE.Vector3(0, 0, -1));
    startQuats.push(seg.quaternion.clone());

    const p0 = new THREE.Vector3(0, 0, 0).applyMatrix4(seg.matrixWorld).applyMatrix4(invRoot);
    const radius = Math.max(0.06, 0.14 * (1 - (i / segs.length) * 0.55));
    const node = createVerletParticle(p0, radius, i === 0 ? 0 : 1);
    if (impulseDir && i > 0) {
      const f = i / segs.length;
      node.prev.set(p0.x - impulseDir.x * 0.015 * f, p0.y, p0.z - impulseDir.z * 0.015 * f);
    }
    nodes.push(node);
  }
  const lastSeg = segs[segs.length - 1];
  const lastLen = segLens[segLens.length - 1];
  const tipPos = new THREE.Vector3(0, 0, -lastLen).applyMatrix4(lastSeg.matrixWorld).applyMatrix4(invRoot);
  nodes.push(createVerletParticle(tipPos, 0.06, 1));

  return {
    rootLocal,
    nodes,
    segLens,
    startDirs,
    startQuats,
    curlSide: Math.random() < 0.5 ? -1 : 1,
    curlFreq: randRange(0.28, 0.52),
  };
}

export function getCrushMinScaleY(species: AlienSpeciesId): number {
  switch (species) {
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
      bodyTrx = randRange(-1.56, -1.34);
      bodyTrz = s * randRange(0.12, 0.42);
      vrx = randRange(-2.7, -1.5);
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

  const bodyQuat = tmpBodyQuat.setFromEuler(rig.body.rotation).clone();
  const legs = buildLimbRagdollChains(rig, rig.legs, bodyQuat, bodyTrz, bodyTrx, imp, false);
  const arms = buildLimbRagdollChains(rig, rig.arms, bodyQuat, bodyTrz, bodyTrx, imp, true);
  const head = buildHeadRagdoll(rig, bodyQuat, imp);
  const tail = buildTailRagdoll(rig, imp);

  if (rig.tentacleSpecs && rig.tentacleSpecs.length > 0) {
    const sys = ensureTentacleRagdollSystem(rig);
    if (sys) {
      resetTentacleRagdoll(rig, sys, imp, bodyVy);
      sys.group.visible = true;
      if (rig.tentacleMeshes) {
        for (const tm of rig.tentacleMeshes) tm.visible = false;
      }
    }
  }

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
    tail,
    jawStartZ: rig.innerJaw ? rig.innerJaw.position.z : 0.32,
    jawTargetZ: 0.32 + randRange(0.08, 0.34),
    tentacleStartTime: rig.tentacleUniforms?.uTentacleTime.value ?? 0,
    tentacleTimeAccum: 0,
    tentacleMaxSpeed: 1.0,
    settleHold: 0,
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

  if (rd.tail) {
    const n = rd.tail.nodes.length;
    for (let i = 1; i < n; i++) {
      const f = i / Math.max(1, n - 1);
      nudgeVerletParticle(
        rd.tail.nodes[i],
        dx * partKick * (0.45 + f * 0.85),
        partUp * f,
        dz * partKick * (0.45 + f * 0.85),
        maxPartVel
      );
    }
  }

  if (rig.ragdollTentacles && rig.ragdollTentacles.group.visible) {
    for (const ch of rig.ragdollTentacles.chains) {
      const n = ch.nodes.length;
      for (let i = 1; i < n; i++) {
        const f = i / Math.max(1, n - 1);
        nudgeVerletParticle(
          ch.nodes[i],
          (dx + randRange(-0.22, 0.22)) * partKick * (0.35 + f * 0.95),
          partUp * (0.5 + f * 0.6),
          (dz + randRange(-0.22, 0.22)) * partKick * (0.35 + f * 0.95),
          maxPartVel
        );
      }
    }
  }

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

function stepLimbRagdolls(
  rig: AlienVisualRig,
  limbs: LimbRig[],
  chains: LimbRagdollChain[],
  dt: number
): number {
  if (limbs.length === 0 || chains.length === 0) return 0;
  const bPos = rig.body.position;
  const bQuat = tmpBodyQuat.setFromEuler(rig.body.rotation);
  const bInvQuat = tmpBodyInvQuat.copy(bQuat).invert();
  const bScale = rig.body.scale;
  const floorY = rig.deathGroundY;
  const spheres = rig.ragdollBodySpheres;

  const substeps = 2;
  const subDt = dt / substeps;
  const gravStep = -23.5 * subDt * subDt;
  const maxStep = 0.14;
  let maxDispSq = 0;

  for (let ci = 0; ci < chains.length; ci++) {
    const chain = chains[ci];
    const limb = limbs[ci];
    if (!limb) continue;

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
      k.pos.y += kvy + gravStep + (chain.curlBias > 0 ? 11.5 * chain.curlBias * subDt * subDt : 0);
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
        tp.pos.x += tvx + (chain.curlBias > 0 ? -chain.splayDir.x * 7.5 * chain.curlBias * subDt * subDt : chain.splayDir.x * (tOnFloor ? 0.0 : 2.6 * subDt * subDt));
        tp.pos.y += tvy + gravStep;
        tp.pos.z += tvz + (chain.curlBias > 0 ? -chain.splayDir.z * 3.0 * chain.curlBias * subDt * subDt : chain.splayDir.z * (tOnFloor ? 0.0 : 2.6 * subDt * subDt));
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

        if (chain.curlBias === 0) {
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
    }

    tmpVecA.subVectors(chain.knee.pos, hipRoot);
    if (tmpVecA.lengthSq() > 1e-6) {
      tmpVecA.normalize().applyQuaternion(bInvQuat);
      tmpVecB.copy(chain.upperStartDir).applyQuaternion(chain.upperStartQuat);
      tmpDeltaQ.setFromUnitVectors(tmpVecB, tmpVecA);
      limb.pivot.quaternion.copy(tmpDeltaQ).multiply(chain.upperStartQuat);
    }

    if (limb.lowerPivot && chain.tip && chain.lowerStartDir && chain.lowerStartQuat) {
      tmpUpperWorldQ.copy(bQuat).multiply(limb.pivot.quaternion);
      tmpUpperInvQ.copy(tmpUpperWorldQ).invert();
      tmpVecA.subVectors(chain.tip.pos, chain.knee.pos);
      if (tmpVecA.lengthSq() > 1e-6) {
        tmpVecA.normalize().applyQuaternion(tmpUpperInvQ);
        tmpVecB.copy(chain.lowerStartDir).applyQuaternion(chain.lowerStartQuat);
        tmpDeltaQ.setFromUnitVectors(tmpVecB, tmpVecA);
        limb.lowerPivot.quaternion.copy(tmpDeltaQ).multiply(chain.lowerStartQuat);
      }
    }

    const kdSq = chain.knee.pos.distanceToSquared(chain.knee.prev);
    const tdSq = chain.tip ? chain.tip.pos.distanceToSquared(chain.tip.prev) : 0;
    if (kdSq > maxDispSq) maxDispSq = kdSq;
    if (tdSq > maxDispSq) maxDispSq = tdSq;
  }

  return Math.sqrt(maxDispSq) / Math.max(0.001, subDt);
}

function stepHeadRagdoll(rig: AlienVisualRig, headState: HeadRagdollState, dt: number): number {
  if (!rig.head) return 0;
  const bPos = rig.body.position;
  const bQuat = tmpBodyQuat.setFromEuler(rig.body.rotation);
  const bInvQuat = tmpBodyInvQuat.copy(bQuat).invert();
  const bScale = rig.body.scale;
  const floorY = rig.deathGroundY;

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

  tmpVecA.subVectors(tp.pos, neckRoot);
  if (tmpVecA.lengthSq() > 1e-6) {
    tmpVecA.normalize().applyQuaternion(bInvQuat);
    tmpVecB.copy(headState.startDir).applyQuaternion(headState.startQuat);
    tmpDeltaQ.setFromUnitVectors(tmpVecB, tmpVecA);
    rig.head.quaternion.copy(tmpDeltaQ).multiply(headState.startQuat);
  }

  return tp.pos.distanceTo(tp.prev) / Math.max(0.001, dt);
}

function stepTailRagdoll(rig: AlienVisualRig, tail: TailRagdollState, dt: number): number {
  const segs = rig.tailSegments;
  if (segs.length === 0) return 0;
  const bPos = rig.body.position;
  const bQuat = tmpBodyQuat.setFromEuler(rig.body.rotation);
  const bScale = rig.body.scale;
  const floorY = rig.deathGroundY;
  const spheres = rig.ragdollBodySpheres;

  const substeps = 2;
  const subDt = dt / substeps;
  const gravStep = -21.0 * subDt * subDt;
  const maxStep = 0.14;
  let maxDispSq = 0;

  for (let step = 0; step < substeps; step++) {
    const rootNode = tail.nodes[0];
    tmpVecA
      .set(
        tail.rootLocal.x * bScale.x,
        tail.rootLocal.y * bScale.y,
        tail.rootLocal.z * bScale.z
      )
      .applyQuaternion(bQuat)
      .add(bPos);
    if (tmpVecA.y < floorY + rootNode.radius * 0.85) tmpVecA.y = floorY + rootNode.radius * 0.85;
    rootNode.pos.copy(tmpVecA);
    rootNode.prev.copy(tmpVecA);

    for (let i = 1; i < tail.nodes.length; i++) {
      const p = tail.nodes[i];
      clampParticleStep(p, maxStep);
      const onFloor = p.pos.y <= floorY + p.radius + 0.03;
      const damp = onFloor ? 0.62 : 0.91;
      const vx = (p.pos.x - p.prev.x) * damp;
      const vy = (p.pos.y - p.prev.y) * (onFloor ? 0.35 : 0.91);
      const vz = (p.pos.z - p.prev.z) * damp;
      p.prev.copy(p.pos);
      const curl = onFloor ? 0 : Math.sin(i * 0.9) * tail.curlSide * tail.curlFreq * 3.0 * subDt * subDt;
      p.pos.x += vx + curl;
      p.pos.y += vy + gravStep;
      p.pos.z += vz;
    }

    for (let iter = 0; iter < 4; iter++) {
      for (let i = 0; i < tail.segLens.length; i++) {
        enforceDistanceConstraint(tail.nodes[i], tail.nodes[i + 1], tail.segLens[i]);
      }
      for (let i = 1; i < tail.nodes.length; i++) {
        const p = tail.nodes[i];
        if (i >= 2) pushOutOfBodySpheres(p.pos, p.radius, bPos, bQuat, bScale, spheres, 0.95, floorY);
        const minY = floorY + p.radius;
        if (p.pos.y < minY) {
          p.pos.y = minY;
          p.prev.x = p.pos.x - (p.pos.x - p.prev.x) * 0.5;
          p.prev.z = p.pos.z - (p.pos.z - p.prev.z) * 0.5;
          if (p.prev.y < minY) p.prev.y = minY;
        }
      }
    }
  }

  rig.root.updateMatrixWorld(true);
  rig.root.getWorldQuaternion(tmpDeathInvQuat).invert();
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const parent = seg.parent!;
    parent.getWorldQuaternion(tmpParentQ);
    tmpParentQ.premultiply(tmpDeathInvQuat);
    tmpParentInvQ.copy(tmpParentQ).invert();

    tmpVecA.subVectors(tail.nodes[i + 1].pos, tail.nodes[i].pos);
    if (tmpVecA.lengthSq() > 1e-6) {
      tmpVecA.normalize().applyQuaternion(tmpParentInvQ);
      seg.quaternion.setFromUnitVectors(tail.startDirs[i], tmpVecA);
      seg.updateMatrixWorld(true);
    }
  }

  for (let i = 1; i < tail.nodes.length; i++) {
    const dSq = tail.nodes[i].pos.distanceToSquared(tail.nodes[i].prev);
    if (dSq > maxDispSq) maxDispSq = dSq;
  }
  return Math.sqrt(maxDispSq) / Math.max(0.001, subDt);
}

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

  if (rig.species === 'squid' || rig.species === 'spitter') {
    const deflate = easeOutCubic(p);
    rig.body.scale.set(
      THREE.MathUtils.lerp(1, 1.12, deflate),
      THREE.MathUtils.lerp(1, 0.8, deflate),
      THREE.MathUtils.lerp(1, 1.07, deflate)
    );
  } else {
    rig.body.scale.set(1, 1, 1);
  }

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

  if (rd.head) {
    maxSubSpeed = Math.max(maxSubSpeed, stepHeadRagdoll(rig, rd.head, dt) * 0.35);
  }
  if (rig.innerJaw) {
    rig.innerJaw.position.z = THREE.MathUtils.lerp(
      rig.innerJaw.position.z,
      rd.jawTargetZ,
      Math.min(1, dt * 5.2)
    );
  }

  maxSubSpeed = Math.max(maxSubSpeed, stepLimbRagdolls(rig, rig.legs, rd.legs, dt) * 0.35);
  maxSubSpeed = Math.max(maxSubSpeed, stepLimbRagdolls(rig, rig.arms, rd.arms, dt) * 0.35);

  if (rd.tail) {
    maxSubSpeed = Math.max(maxSubSpeed, stepTailRagdoll(rig, rd.tail, dt) * 0.3);
  }

  if (rig.ragdollTentacles && rig.ragdollTentacles.group.visible) {
    stepTentacleRagdoll(rig, rig.ragdollTentacles, dt);
    rd.tentacleMaxSpeed = rig.ragdollTentacles.maxSpeed;
    maxSubSpeed = Math.max(maxSubSpeed, rd.tentacleMaxSpeed * 0.32);
  }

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

export interface AlienTacticalPose {
  crouch?: number; // 0..1 lowers stance & pitches predator torso forward
  lean?: number; // -1..1 banks into turns / orbital strafes
  pitchOffset?: number; // radians (leap lunge, bull charge, rally roar)
  stretchY?: number; // squash & stretch multiplier around 1.0
  animSpeedMult?: number; // stride speed multiplier
  flareHex?: number; // 0 = no tactical emissive tint
  flareIntensity?: number; // 0..1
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
  const animMult = tactical?.animSpeedMult ?? 1;
  const speedScale = (stunActive ? 0.15 : Math.max(0.28, 1 - slowFactor * 0.65)) * animMult;
  const st = t * speedScale;
  const safeDt = Math.min(0.05, Math.max(0.001, dt));

  if (state === 'die') {
    rig.deathTime += safeDt;
    const dur = Math.max(0.6, rig.deathDuration);
    const p = Math.min(1, rig.deathTime / dur);
    const cs = rig.crushSquash ?? 0;
    if (cs > 0.01) {
      const sy = THREE.MathUtils.lerp(1, Math.min(0.58, getCrushMinScaleY(rig.species) * 1.18), cs);
      const sxz = Math.min(1.42, 1 / Math.sqrt(Math.max(0.24, sy)));
      rig.root.scale.set(sxz, sy, sxz);
    } else {
      rig.root.scale.setScalar(1);
    }
    const maxSpeed = applyRagdollDeathStep(rig, safeDt, p);

    if (p >= 1 && maxSpeed < 0.18) {
      if (rig.ragdoll) rig.ragdoll.settleHold += safeDt;
    } else if (rig.ragdoll) {
      rig.ragdoll.settleHold = 0;
    }
    rig.deathSettled =
      p >= 1 &&
      ((rig.ragdoll?.settleHold ?? 0) >= 0.25 || rig.deathTime >= dur + 1.6);

    const deflateMul = THREE.MathUtils.lerp(1, 0.85, easeOutCubic(p));
    for (const ps of rig.pulsingParts) {
      ps.mesh.scale.set(
        ps.baseScale.x * deflateMul,
        ps.baseScale.y * deflateMul,
        ps.baseScale.z * deflateMul
      );
    }

    // Fix: NEVER scrub uTentacleTime backward (which caused violent thrashing as clock t grew!)
    if (rig.tentacleUniforms && rig.ragdoll) {
      const rate = Math.max(0, 1 - easeOutCubic(p));
      rig.ragdoll.tentacleTimeAccum += safeDt * rate * 0.35;
      rig.tentacleUniforms.uTentacleTime.value =
        rig.ragdoll.tentacleStartTime + rig.ragdoll.tentacleTimeAccum;
      rig.tentacleUniforms.uTentacleAmpMul.value = THREE.MathUtils.lerp(0.9, 0.08, easeOutCubic(p));
    }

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
  if (rig.ragdollTentacles && rig.ragdollTentacles.group.visible) {
    rig.ragdollTentacles.group.visible = false;
  }
  if (rig.tentacleMeshes) {
    for (const tm of rig.tentacleMeshes) {
      if (!tm.visible) tm.visible = true;
    }
  }
  const crouch = tactical?.crouch ?? 0;
  const lean = tactical?.lean ?? 0;
  const pitchOffset = tactical?.pitchOffset ?? 0;
  const stretchY = tactical?.stretchY ?? 1;
  const crush = Math.max(0, Math.min(1, tactical?.crushAmount ?? 0));
  const recover = Math.max(0, Math.min(1, tactical?.recoverAmount ?? 0));
  const burnWrithe = Math.max(0, Math.min(1, tactical?.burnWrithe ?? 0));
  const electrocute = Math.max(0, Math.min(1, tactical?.electrocute ?? (stunActive ? 1 : 0)));

  // Demo hit preview (e.g. Specimen Lab) still reads cleanly via physical recoil, not white strobe
  const demoHitWave = state === 'hit' ? Math.max(0, Math.sin(t * 9.5)) : 0;
  const hitPitch = (tactical?.hitPitch ?? 0) - demoHitWave * 0.28;
  const hitRoll = (tactical?.hitRoll ?? 0) + demoHitWave * 0.12 * Math.sin(t * 14);
  const hitOffsetX = tactical?.hitOffsetX ?? 0;
  const hitOffsetZ = (tactical?.hitOffsetZ ?? 0) - demoHitWave * 0.14;
  const hitOffsetY = tactical?.hitOffsetY ?? 0;

  // Apply volume-preserving squash when flattened by the ceiling crusher
  const minCrushY = getCrushMinScaleY(rig.species);
  const effectiveSy = crush > 0.001
    ? THREE.MathUtils.lerp(stretchY, minCrushY, crush)
    : stretchY;
  const invSqrtY = Math.min(1.52, 1 / Math.sqrt(Math.max(0.24, effectiveSy)));

  rig.root.scale.set(invSqrtY, effectiveSy, invSqrtY);
  rig.body.scale.set(1, 1, 1);

  const struggleSway = recover > 0.01 ? Math.sin(t * 17.5) * 0.11 * recover : 0;
  const strugglePitch = recover > 0.01 ? Math.sin(t * 11.5) * 0.14 * recover : 0;
  const burnJitter = burnWrithe > 0.01 ? Math.sin(t * 24) * 0.09 * burnWrithe : 0;
  const elecJitter = electrocute > 0.01 ? Math.sin(t * 52) * 0.085 * electrocute : 0;

  rig.body.position.x = hitOffsetX + (electrocute > 0.01 ? Math.sin(t * 64) * 0.045 * electrocute : 0);
  rig.body.position.z = hitOffsetZ;
  rig.body.rotation.y = burnJitter * 0.9 + struggleSway * 0.45;
  const freq = state === 'walk' ? 6.5 : 2.1;
  const bobAmp = rig.species === 'squid' ? 0.34 : state === 'walk' ? 0.1 : 0.04;
  const crouchDrop = rig.species === 'matriarch' ? crouch * 0.42 : rig.species === 'juggernaut' ? crouch * 0.38 : rig.species === 'drone' ? crouch * 0.16 : crouch * 0.48;
  const burnDrop = burnWrithe * (rig.species === 'matriarch' ? 0.28 : 0.22);
  const baseHeight = rig.baseY - crouchDrop - burnDrop + Math.sin(st * freq) * bobAmp * (1 - crouch * 0.45) * (1 - crush * 0.92);
  rig.body.position.y = Math.max(-0.12, baseHeight * (1 - crush * 0.85) + hitOffsetY * (1 - crush * 0.8));

  const walkPitch = state === 'walk'
    ? (rig.species === 'squid' ? 0.14 : 0.06) + Math.sin(st * freq * 0.5) * 0.04
    : state === 'attack'
    ? 0.22 * Math.sin(t * 9)
    : 0;
  rig.body.rotation.x =
    walkPitch * (1 - crush * 0.85) +
    crouch * 0.24 +
    burnWrithe * 0.22 +
    pitchOffset +
    hitPitch * (1 - crush * 0.65) +
    strugglePitch +
    crush * (rig.species === 'squid' ? 0.28 : 0.16);
  rig.body.rotation.z =
    elecJitter +
    Math.sin(st * freq * 0.5) * (state === 'walk' ? 0.06 : 0.02) * (1 - crush * 0.88) -
    lean * 0.34 +
    hitRoll * (1 - crush * 0.7) +
    struggleSway +
    burnJitter * 0.6;

  if (rig.head) {
    rig.head.rotation.z = hitRoll * 0.55 + elecJitter * 1.4;
    rig.head.rotation.y = Math.sin(st * 1.9) * 0.16 * (1 - crush * 0.7) + burnJitter * 1.4;
    rig.head.rotation.x =
      (state === 'attack'
        ? -0.2 + Math.sin(t * 14) * 0.24
        : Math.sin(st * 1.4) * 0.06) * (1 - crush * 0.7) +
      hitPitch * 0.95 +
      burnWrithe * 0.34 +
      crush * 0.42;
  }
  if (rig.innerJaw) {
    const thrust = state === 'attack' ? Math.max(0, Math.sin(t * 16)) * 0.48 : Math.max(0, Math.sin(st * 1.6) - 0.82) * 1.2;
    rig.innerJaw.position.z = 0.32 + thrust * (1 - crush * 0.7);
  }

  // Keep stride moving smoothly on regular hits instead of freezing into a separate 'hit' pose!
  const recoverWalkScale = crush > 0.05 ? Math.max(0.12, 1 - crush * 0.92) : 1;
  const walkAmp = (state === 'walk' || state === 'hit' ? 1 : state === 'attack' ? 0.5 : 0.12) * recoverWalkScale;
  for (const leg of rig.legs) {
    const lFreq = rig.species === 'drone' ? 13.0 : rig.species === 'juggernaut' ? 4.4 : 7.8;
    const wave = Math.sin(st * lFreq + leg.phase);
    const crushSplay = crush * (rig.species === 'juggernaut' || rig.species === 'matriarch' ? 0.48 : 0.78);
    const struggleKick = recover > 0.05 ? Math.sin(t * 16 + leg.phase) * 0.22 * recover : 0;
    leg.pivot.rotation.y = leg.baseRy;
    leg.pivot.rotation.x = leg.baseRx + wave * leg.amp * walkAmp + struggleKick + hitPitch * 0.18;
    leg.pivot.rotation.z =
      leg.baseRz +
      Math.max(0, Math.cos(st * lFreq + leg.phase)) * leg.amp * 0.35 * leg.side * walkAmp +
      leg.side * crushSplay;
    if (leg.lowerPivot) {
      const kneeFlex = Math.max(0, Math.sin(st * lFreq + leg.phase + 0.9)) * 0.26 * walkAmp + crush * 0.35;
      leg.lowerPivot.rotation.set(
        (leg.lowerBaseRx ?? 0) + (rig.species === 'drone' ? 0 : kneeFlex),
        leg.lowerBaseRy ?? 0,
        (leg.lowerBaseRz ?? 0) + (rig.species === 'drone' ? kneeFlex * leg.side : 0)
      );
    }
  }

  for (const arm of rig.arms) {
    const attackSwing = state === 'attack' ? Math.sin(t * 13 + arm.phase) * 0.85 - 0.4 : 0;
    const walkSwing = state === 'walk' || state === 'hit'
      ? Math.sin(st * 7.8 + arm.phase) * arm.amp * recoverWalkScale
      : Math.sin(st * 2.2 + arm.phase) * 0.08 * recoverWalkScale;
    const burnFlail = burnWrithe > 0.05 ? Math.sin(t * 22 + arm.phase) * 0.38 * burnWrithe - 0.35 * burnWrithe : 0;
    const crushSplay = crush * 0.82;
    const elecClamp = electrocute > 0.05 ? arm.side * 0.25 * electrocute : 0;
    arm.pivot.rotation.y = arm.baseRy;
    arm.pivot.rotation.x = arm.baseRx + walkSwing + attackSwing + burnFlail - hitPitch * 0.55;
    arm.pivot.rotation.z = arm.baseRz + (state === 'attack' ? -arm.side * 0.3 : 0) - arm.side * crushSplay + elecClamp + hitRoll * 0.35;
    if (arm.lowerPivot) {
      const elbowFlex = (state === 'attack' ? Math.sin(t * 13 + arm.phase + 0.6) * 0.45 - 0.2 : Math.sin(st * 7.8 + arm.phase + 0.8) * 0.14 * walkAmp) + burnWrithe * 0.45;
      arm.lowerPivot.rotation.set(
        (arm.lowerBaseRx ?? 0) + elbowFlex,
        arm.lowerBaseRy ?? 0,
        (arm.lowerBaseRz ?? 0)
      );
    }
  }

  // Sinuous whip tails (lag behind torso recoil for organic follow-through!)
  rig.tailSegments.forEach((seg, idx) => {
    const falloff = 0.14 + idx * 0.03;
    const whipMul = 0.55 - idx * 0.08;
    seg.rotation.z = hitRoll * Math.max(0.15, whipMul);
    seg.rotation.y = Math.sin(st * 4.2 - idx * 0.65) * falloff * (state === 'walk' ? 1.35 : 0.85) * (1 - crush * 0.75);
    seg.rotation.x = Math.cos(st * 3.1 - idx * 0.5) * 0.08 + (idx === 0 ? 0.12 : -0.04) - hitPitch * Math.max(0.15, whipMul);
  });

  // Undulating squid & matriarch tentacles (GPU vertex shader + fallback bone chains)
  if (rig.tentacleUniforms) {
    rig.tentacleUniforms.uTentacleTime.value = st;
    rig.tentacleUniforms.uTentacleAmpMul.value =
      (state === 'attack' ? 1.45 : 1.0) * (1 + burnWrithe * 0.65 + recover * 0.45) * (1 - crush * 0.68);
  }
  for (const chain of rig.tentacles) {
    for (const seg of chain) {
      const wave = Math.sin(st * 3.4 + seg.phase - seg.idx * 0.62);
      const wave2 = Math.cos(st * 2.5 + seg.phase - seg.idx * 0.55);
      const mul = (state === 'attack' ? 1.45 : 1) * (1 - crush * 0.65);
      seg.group.rotation.x = seg.baseRx + wave * seg.amp * mul * (0.45 + seg.idx * 0.16) - hitPitch * 0.25;
      seg.group.rotation.z = seg.baseRz + wave2 * seg.amp * 0.72 * mul * (0.35 + seg.idx * 0.15) + hitRoll * 0.25;
    }
  }

  // Pulsing sacs / vents / mantle
  for (const p of rig.pulsingParts) {
    const pulse = 1 + Math.sin(st * p.speed + p.phase) * p.amp * (state === 'attack' ? 1.6 : 1);
    p.mesh.scale.set(p.baseScale.x * pulse, p.baseScale.y * pulse, p.baseScale.z * (1 + (pulse - 1) * 0.7));
  }

  // Subtle emissive feedback (NO blinding full-body white strobe on every hit!)
  rig.hitFlash = Math.max(0, rig.hitFlash - safeDt * 6.5);
  const flareHex = tactical?.flareHex ?? 0;
  const flareIntensity = tactical?.flareIntensity ?? 0;
  const hitTintHex = tactical?.hitTintHex ?? 0;
  const hitTintIntensity = Math.min(0.35, tactical?.hitTintIntensity ?? 0);

  for (const em of rig.emissiveMats) {
    em.mat.emissiveIntensity =
      em.baseIntensity * (0.85 + 0.35 * Math.sin(t * 5.2)) +
      rig.hitFlash * 0.28 +
      burnWrithe * 0.32 +
      flareIntensity * 1.45;
  }
  for (const sm of rig.statusMats) {
    if (stunActive) {
      sm.mat.emissive.setHex(0x38d4ff);
      sm.mat.emissiveIntensity = 0.38 + 0.28 * Math.abs(Math.sin(t * 36));
    } else if (burnWrithe > 0.08) {
      sm.mat.emissive.setHex(0xff5a18);
      sm.mat.emissiveIntensity = 0.18 + 0.10 * Math.abs(Math.sin(t * 19));
    } else if (flareHex && flareIntensity > 0.12) {
      sm.mat.emissive.setHex(flareHex);
      sm.mat.emissiveIntensity = flareIntensity * 0.58;
    } else if (slowFactor > 0.1) {
      sm.mat.emissive.setHex(0x2fb8ff);
      sm.mat.emissiveIntensity = slowFactor * 0.52;
    } else if (hitTintHex && hitTintIntensity > 0.03) {
      sm.mat.emissive.setHex(hitTintHex);
      sm.mat.emissiveIntensity = hitTintIntensity;
    } else {
      sm.mat.emissive.copy(sm.baseColor);
      sm.mat.emissiveIntensity = sm.baseIntensity + rig.hitFlash * 0.08;
    }
  }
}
