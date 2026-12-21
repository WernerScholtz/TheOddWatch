import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AlienSpeciesId } from '../types';
import type { DroneHatchHandle } from '../world/dungeon';
import type { AlienVisualRig } from './aliens';

export const CLEANUP_DRONE_COUNT = 15;

export interface CorpseTarget {
  id: number;
  species: AlienSpeciesId;
  pos: THREE.Vector3;
  rig: AlienVisualRig;
  corpseY: number;
  corpseRadius: number;
  corpseHeight: number;
  corpseCarriedBy: number | null;
  corpseDeposited: boolean;
}

export interface CleanupSwarmCallbacks {
  onCorpseLifted: (corpse: CorpseTarget) => void;
  onCorpseDeposited: (corpse: CorpseTarget) => void;
  /** Deck height and overhead clearance along a flight path */
  deckAt: (x: number, z: number) => number;
  ceilingAt: (x: number, z: number) => number;
  /** Nearest point clear of walls */
  slideAlongWalls: (x: number, z: number) => { x: number; z: number };
  onEvent?: (kind: 'hatch_open' | 'grab' | 'deposit', pos: THREE.Vector3) => void;
}

type DroneState =
  | 'docked'
  | 'launching'
  | 'seeking'
  | 'descending'
  | 'grabbing'
  | 'lifting'
  | 'returning'
  | 'entering';

interface CleanupDrone {
  id: number;
  homeHatch: DroneHatchHandle;
  targetHatch: DroneHatchHandle;
  state: DroneState;
  visible: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  bodyPitch: number;
  bodyRoll: number;
  rotorAngle: number;
  /** Preferred height above the deck below */
  cruiseY: number;
  /** Seconds spent pressed against a wall; past a limit the drone cuts straight through */
  wallTimer: number;
  deployDelay: number;
  grabTimer: number;
  clawOpen: number;
  targetCorpseId: number | null;
  swayX: number;
  swayZ: number;
  hoverPhase: number;
  beamColorHex: number;
  beamIntensity: number;
  beamFloorY: number;
  beamVisible: boolean;
}

const ROTOR_CORNERS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

function mergeNormalizedGeometries(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const src of parts) {
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const posAttr = g.getAttribute('position');
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
    }
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') {
        g.deleteAttribute(name);
      }
    }
    normalized.push(g);
    src.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    throw new Error('Failed to merge cleanup drone geometries');
  }
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

function createSoftFloorPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.48)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createInstancedVolumetricBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0.0 },
    },
    vertexShader: `
      attribute float aPhase;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        vec4 localPos = vec4(position, 1.0);
        vec3 localNormal = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          mat3 m = mat3(instanceMatrix);
          vec3 invScaleSq = vec3(
            1.0 / max(1e-6, dot(m[0], m[0])),
            1.0 / max(1e-6, dot(m[1], m[1])),
            1.0 / max(1e-6, dot(m[2], m[2]))
          );
          localNormal = normalize(m * (localNormal * invScaleSq));
        #endif
        vec4 mvPos = modelViewMatrix * localPos;
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * localNormal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        // vUv.y == 1.0 at drone lens, 0.0 at floor; vColor already carries (color * uOpacity) for additive blend
        float floorFade = pow(clamp(vUv.y, 0.0, 1.0), 1.55);
        float lensFade = smoothstep(1.0, 0.9, vUv.y);
        float edge = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float fresnel = pow(edge, 2.0);
        float haze = 0.84 + 0.16 * sin(vUv.y * 22.0 + (uTime + vPhase) * 3.8);
        float alpha = floorFade * lensFade * fresnel * haze;
        if (alpha * max(vColor.r, max(vColor.g, vColor.b)) < 0.002) discard;
        gl_FragColor = vec4(vColor * (0.9 + 0.45 * vUv.y), alpha);
      }
    `,
  });
}

function createInstancedThrusterPlumeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0.0 },
    },
    vertexShader: `
      attribute float aPhase;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        vec4 localPos = vec4(position, 1.0);
        vec3 localNormal = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localNormal = normalize(mat3(instanceMatrix) * localNormal);
        #endif
        vec4 mvPos = modelViewMatrix * localPos;
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * localNormal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vColor;
      varying float vPhase;
      void main() {
        float fade = pow(clamp(vUv.y, 0.0, 1.0), 1.8) * smoothstep(1.0, 0.85, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.35);
        float flicker = 0.86 + 0.14 * sin((uTime + vPhase) * 38.0 + vUv.y * 12.0);
        gl_FragColor = vec4(vColor, fade * edge * flicker);
      }
    `,
  });
}

function getCarryWeightFactor(species: AlienSpeciesId): number {
  switch (species) {
    case 'drone':
      return 1.0;
    case 'stalker':
      return 0.88;
    case 'squid':
      return 0.84;
    case 'spitter':
      return 0.72;
    case 'juggernaut':
      return 0.56;
    case 'matriarch':
      return 0.44;
  }
}

function getCarryAttachOffset(species: AlienSpeciesId): number {
  switch (species) {
    case 'drone':
      return 0.92;
    case 'stalker':
      return 1.25;
    case 'squid':
      return 1.38;
    case 'spitter':
      return 1.48;
    case 'juggernaut':
      return 1.78;
    case 'matriarch':
      return 2.18;
  }
}

export class CleanupDroneSwarm {
  public readonly group = new THREE.Group();
  private drones: CleanupDrone[] = [];
  private hatches: DroneHatchHandle[];
  private callbacks: CleanupSwarmCallbacks;
  private swarmActive = false;
  private hatchWasOpen: boolean[] = [];

  // Instanced meshes covering ALL 15 drones in 10 main + 1 shadow draw calls (down from 450)
  private hullMesh: THREE.InstancedMesh;
  private darkMetalMesh: THREE.InstancedMesh;
  private stripeMesh: THREE.InstancedMesh;
  private eyeMesh: THREE.InstancedMesh;
  private strobeMesh: THREE.InstancedMesh;
  private rotorMesh: THREE.InstancedMesh;
  private clawMesh: THREE.InstancedMesh;
  private thrusterMesh: THREE.InstancedMesh;
  private beamMesh: THREE.InstancedMesh;
  private floorPoolMesh: THREE.InstancedMesh;
  private instancedMeshes: THREE.InstancedMesh[];

  private thrusterMat: THREE.ShaderMaterial;
  private beamMat: THREE.ShaderMaterial;
  private thrusterPhases: Float32Array;
  private thrusterPhaseAttr: THREE.InstancedBufferAttribute;
  private beamPhases: Float32Array;
  private beamPhaseAttr: THREE.InstancedBufferAttribute;
  private floorPoolTex: THREE.CanvasTexture;

  // Virtual PointLights captured into DynamicPointLightPool — keeps NUM_SPOT_LIGHTS=0 & NUM_POINT_LIGHTS=8
  // so deploying/retracting drones NEVER triggers WebGL shader recompilations or adds per-pixel spotlight cost.
  private beamLights: THREE.PointLight[] = [];
  private static readonly REAL_BEAM_LIGHT_COUNT = 6;

  // Pre-allocated scratch buffers & math temporaries (zero per-frame heap allocations)
  private corpseById = new Map<number, CorpseTarget>();
  private claimedIds = new Set<number>();
  private hatchNeedsOpen: boolean[] = [];
  private litCandidates: CleanupDrone[] = [];
  private tmpDesired = new THREE.Vector3();
  private tmpSep = new THREE.Vector3();
  private tmpDir = new THREE.Vector3();
  private tmpPos = new THREE.Vector3();
  private tmpScale = new THREE.Vector3(1, 1, 1);
  private tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private tmpQuat = new THREE.Quaternion();
  private tmpBodyMat = new THREE.Matrix4();
  private tmpLocalMat = new THREE.Matrix4();
  private tmpSubMat = new THREE.Matrix4();
  private tmpColor = new THREE.Color();

  constructor(hatches: DroneHatchHandle[], callbacks: CleanupSwarmCallbacks) {
    this.group.name = 'CleanupDroneSwarm';
    this.hatches = hatches;
    this.callbacks = callbacks;
    this.hatchWasOpen = hatches.map(() => false);
    this.hatchNeedsOpen = hatches.map(() => false);

    // Build merged static sub-geometries per material for instanced rendering
    const geoChassis = new THREE.CylinderGeometry(0.46, 0.56, 0.34, 12);

    const darkParts: THREE.BufferGeometry[] = [];
    const domeGeo = new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
    domeGeo.scale(1.0, 0.7, 1.15);
    domeGeo.translate(0, 0.12, 0);
    darkParts.push(domeGeo);

    for (const [sx, sz] of ROTOR_CORNERS) {
      const ang = Math.atan2(sz, sx);
      const armGeo = new THREE.BoxGeometry(0.52, 0.09, 0.11);
      armGeo.rotateY(-ang);
      armGeo.translate(sx * 0.42, 0.06, sz * 0.38);
      darkParts.push(armGeo);

      const ringGeo = new THREE.TorusGeometry(0.24, 0.04, 6, 14);
      ringGeo.rotateX(Math.PI / 2);
      ringGeo.translate(sx * 0.68, 0.04, sz * 0.62);
      darkParts.push(ringGeo);
    }
    const geoDarkMetal = mergeNormalizedGeometries(darkParts);

    const geoStripe = new THREE.TorusGeometry(0.51, 0.045, 6, 16);
    geoStripe.rotateX(Math.PI / 2);
    geoStripe.translate(0, 0.02, 0);

    const geoEye = new THREE.SphereGeometry(0.11, 8, 8);
    geoEye.scale(1.3, 0.7, 0.55);
    geoEye.translate(0, 0.04, 0.48);

    const geoStrobe = new THREE.SphereGeometry(0.07, 6, 6);
    geoStrobe.translate(0, 0.42, -0.05);

    // Crossed twin rotor blades merged into a single geometry (4 instances per drone)
    const bladeA = new THREE.BoxGeometry(0.38, 0.02, 0.06);
    const bladeB = new THREE.BoxGeometry(0.38, 0.02, 0.06);
    bladeB.rotateY(Math.PI * 0.5);
    const geoRotor = mergeNormalizedGeometries([bladeA, bladeB]);

    const geoClaw = new THREE.BoxGeometry(0.08, 0.52, 0.12);
    geoClaw.translate(0, -0.24, 0);

    // Merge all 4 thruster plumes of a drone into a single rigid geometry (1 instance per drone)
    const plumeParts: THREE.BufferGeometry[] = [];
    for (const [sx, sz] of ROTOR_CORNERS) {
      const plumeGeo = new THREE.ConeGeometry(0.14, 0.56, 10, 1, true);
      plumeGeo.rotateX(Math.PI);
      plumeGeo.translate(sx * 0.68, -0.24, sz * 0.62);
      plumeParts.push(plumeGeo);
    }
    const geoThrusterQuad = mergeNormalizedGeometries(plumeParts);
    this.thrusterPhases = new Float32Array(CLEANUP_DRONE_COUNT);
    this.thrusterPhaseAttr = new THREE.InstancedBufferAttribute(this.thrusterPhases, 1);
    this.thrusterPhaseAttr.setUsage(THREE.DynamicDrawUsage);
    geoThrusterQuad.setAttribute('aPhase', this.thrusterPhaseAttr);

    // Volumetric beam cylinder: top lens radius 0.18 at y=0, flares to radius 1.0 at y=-1.0 (floor)
    const geoBeam = new THREE.CylinderGeometry(0.18, 1.0, 1.0, 20, 1, true);
    geoBeam.translate(0, -0.5, 0);
    this.beamPhases = new Float32Array(CLEANUP_DRONE_COUNT);
    this.beamPhaseAttr = new THREE.InstancedBufferAttribute(this.beamPhases, 1);
    this.beamPhaseAttr.setUsage(THREE.DynamicDrawUsage);
    geoBeam.setAttribute('aPhase', this.beamPhaseAttr);

    const geoFloorPool = new THREE.PlaneGeometry(2.0, 2.0);
    geoFloorPool.rotateX(-Math.PI / 2);
    this.floorPoolTex = createSoftFloorPoolTexture();

    const matHull = new THREE.MeshStandardMaterial({
      color: 0xc2ccd6,
      roughness: 0.38,
      metalness: 0.62,
    });
    const matDarkMetal = new THREE.MeshStandardMaterial({
      color: 0x202832,
      roughness: 0.46,
      metalness: 0.82,
    });
    const matAmber = new THREE.MeshStandardMaterial({
      color: 0xffa828,
      emissive: new THREE.Color(0x552e04),
      emissiveIntensity: 0.6,
      roughness: 0.4,
      metalness: 0.35,
    });
    const matRotor = new THREE.MeshBasicMaterial({
      color: 0x72d8ff,
      transparent: true,
      opacity: 0.65,
    });
    const matEye = new THREE.MeshBasicMaterial({ color: 0x4effea });
    const matStrobe = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const matFloorPool = new THREE.MeshBasicMaterial({
      map: this.floorPoolTex,
      color: 0xffffff,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.thrusterMat = createInstancedThrusterPlumeMaterial();
    this.beamMat = createInstancedVolumetricBeamMaterial();

    const makeInstanced = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      maxCount: number,
      options?: { castShadow?: boolean; withColor?: boolean }
    ): THREE.InstancedMesh => {
      const im = new THREE.InstancedMesh(geo, mat, maxCount);
      im.frustumCulled = false;
      im.castShadow = Boolean(options?.castShadow);
      im.receiveShadow = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (options?.withColor) {
        im.setColorAt(0, this.tmpColor.setHex(0xffffff));
        if (im.instanceColor) im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      im.count = 0;
      this.group.add(im);
      return im;
    };

    this.hullMesh = makeInstanced(geoChassis, matHull, CLEANUP_DRONE_COUNT, { castShadow: true });
    this.darkMetalMesh = makeInstanced(geoDarkMetal, matDarkMetal, CLEANUP_DRONE_COUNT);
    this.stripeMesh = makeInstanced(geoStripe, matAmber, CLEANUP_DRONE_COUNT);
    this.eyeMesh = makeInstanced(geoEye, matEye, CLEANUP_DRONE_COUNT);
    this.strobeMesh = makeInstanced(geoStrobe, matStrobe, CLEANUP_DRONE_COUNT, { withColor: true });
    this.rotorMesh = makeInstanced(geoRotor, matRotor, CLEANUP_DRONE_COUNT * 4);
    this.clawMesh = makeInstanced(geoClaw, matAmber, CLEANUP_DRONE_COUNT * 2);
    this.thrusterMesh = makeInstanced(geoThrusterQuad, this.thrusterMat, CLEANUP_DRONE_COUNT, { withColor: true });
    this.beamMesh = makeInstanced(geoBeam, this.beamMat, CLEANUP_DRONE_COUNT, { withColor: true });
    this.floorPoolMesh = makeInstanced(geoFloorPool, matFloorPool, CLEANUP_DRONE_COUNT, { withColor: true });

    this.instancedMeshes = [
      this.hullMesh,
      this.darkMetalMesh,
      this.stripeMesh,
      this.eyeMesh,
      this.strobeMesh,
      this.rotorMesh,
      this.clawMesh,
      this.thrusterMesh,
      this.beamMesh,
      this.floorPoolMesh,
    ];

    // Virtual PointLights captured by DynamicPointLightPool — illuminate the floor, barricades & wet-chitin corpses
    // underneath active searchlight cones with zero shader recompiles and zero extra hardware light budget!
    for (let i = 0; i < CleanupDroneSwarm.REAL_BEAM_LIGHT_COUNT; i++) {
      const light = new THREE.PointLight(0x62e8ff, 0, 15, 1.45);
      light.castShadow = false;
      light.visible = true;
      light.position.set(0, -100, 0);
      this.group.add(light);
      this.beamLights.push(light);
    }

    for (let i = 0; i < CLEANUP_DRONE_COUNT; i++) {
      const hatch = hatches[i % Math.max(1, hatches.length)];
      this.drones.push(this.createDrone(i + 1, hatch, i));
    }
  }

  /**
   * Pre-compiles the instanced drone shaders & uploads the floor-pool texture during startup
   * so deploying the swarm at wave end causes zero WebGL program compilation stalls.
   */
  public warmup(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): void {
    renderer.initTexture(this.floorPoolTex);
    this.tmpBodyMat.makeScale(0, 0, 0);
    this.tmpBodyMat.setPosition(0, -100, 0);
    for (const im of this.instancedMeshes) {
      im.setMatrixAt(0, this.tmpBodyMat);
      im.instanceMatrix.needsUpdate = true;
      im.count = 1;
    }
    renderer.compile(this.group, camera, scene);
    for (const im of this.instancedMeshes) {
      im.count = 0;
    }
  }

  private createDrone(id: number, hatch: DroneHatchHandle, idx: number): CleanupDrone {
    return {
      id,
      homeHatch: hatch,
      targetHatch: hatch,
      state: 'docked',
      visible: false,
      pos: hatch.position.clone(),
      vel: new THREE.Vector3(),
      yaw: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      rotorAngle: idx * 0.65,
      cruiseY: 4.8 + (idx % 5) * 0.48,
      wallTimer: 0,
      deployDelay: 0,
      grabTimer: 0,
      clawOpen: 0.45,
      targetCorpseId: null,
      swayX: 0,
      swayZ: 0,
      hoverPhase: idx * 0.87,
      beamColorHex: 0x48e8ff,
      beamIntensity: 0,
      beamFloorY: 0,
      beamVisible: false,
    };
  }

  public deploy(): void {
    this.swarmActive = true;
    const perHatchCounter = new Map<number, number>();
    for (const d of this.drones) {
      if (d.state === 'docked') {
        const slot = perHatchCounter.get(d.homeHatch.id) ?? 0;
        perHatchCounter.set(d.homeHatch.id, slot + 1);
        d.deployDelay = slot * 0.42 + Math.random() * 0.22;
      }
    }
  }

  public reset(): void {
    this.swarmActive = false;
    for (const h of this.hatches) {
      h.openTarget = false;
    }
    for (let i = 0; i < this.hatchWasOpen.length; i++) {
      this.hatchWasOpen[i] = false;
    }
    for (const d of this.drones) {
      d.state = 'docked';
      d.visible = false;
      d.targetCorpseId = null;
      d.deployDelay = 0;
      d.grabTimer = 0;
      d.vel.set(0, 0, 0);
      d.pos.copy(d.homeHatch.position);
      d.bodyPitch = 0;
      d.bodyRoll = 0;
      d.beamIntensity = 0;
      d.beamFloorY = 0;
      d.beamVisible = false;
    }
    for (const im of this.instancedMeshes) {
      im.count = 0;
    }
    for (const light of this.beamLights) {
      light.intensity = 0;
      light.position.set(0, -100, 0);
    }
  }

  public setHatches(nextHatches: DroneHatchHandle[]): void {
    if (nextHatches.length === 0) return;
    this.hatches = nextHatches;
    this.hatchWasOpen = nextHatches.map(() => false);
    for (let i = 0; i < this.drones.length; i++) {
      const h = this.hatches[i % this.hatches.length];
      this.drones[i].homeHatch = h;
      this.drones[i].targetHatch = h;
    }
    this.reset();
  }

  public isAnyActive(): boolean {
    if (this.swarmActive) return true;
    return this.drones.some((d) => d.state !== 'docked');
  }

  public getActiveDroneCount(): number {
    let count = 0;
    for (const d of this.drones) {
      if (d.state !== 'docked') count++;
    }
    return count;
  }

  public getCarryingCount(): number {
    let count = 0;
    for (const d of this.drones) {
      if (d.state === 'lifting' || d.state === 'returning' || d.state === 'entering') count++;
    }
    return count;
  }

  private findClaimableCorpse(
    drone: CleanupDrone,
    corpses: CorpseTarget[],
    claimedIds: Set<number>
  ): CorpseTarget | null {
    let best: CorpseTarget | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < corpses.length; i++) {
      const c = corpses[i];
      if (c.corpseDeposited || c.corpseCarriedBy !== null || claimedIds.has(c.id)) continue;
      // Wait briefly until initial death animation has made good progress
      if (c.rig.deathTime < Math.min(0.65, c.rig.deathDuration * 0.72)) continue;
      const dist = Math.hypot(c.pos.x - drone.pos.x, c.pos.z - drone.pos.z);
      // Slight preference for picking corpses off the top of piles so stacks collapse cleanly
      const heightBonus = (c.corpseY - this.callbacks.deckAt(c.pos.x, c.pos.z)) * 4.5;
      const score = dist - heightBonus;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  /** Slides a cruising drone around walls and over ledges, and under tunnel roofs */
  private keepClearOfHull(d: CleanupDrone, dt: number): void {
    const clear = this.callbacks.slideAlongWalls(d.pos.x, d.pos.z);
    const push = Math.hypot(clear.x - d.pos.x, clear.z - d.pos.z);
    d.wallTimer = push > 0.01 ? d.wallTimer + dt : Math.max(0, d.wallTimer - dt * 0.6);
    if (d.wallTimer < 1.6) {
      d.pos.x = clear.x;
      d.pos.z = clear.z;
    } else if (push < 0.01) {
      d.wallTimer = 0;
    }
    const low = this.callbacks.deckAt(d.pos.x, d.pos.z) + 1.4;
    const high = Math.max(low, this.callbacks.ceilingAt(d.pos.x, d.pos.z) - 0.8);
    const y = THREE.MathUtils.clamp(d.pos.y, low, high);
    d.pos.y = THREE.MathUtils.lerp(d.pos.y, y, Math.min(1, dt * 7));
  }

  private findNearestHatch(pos: THREE.Vector3): DroneHatchHandle {
    let best = this.hatches[0];
    let bestDist = Infinity;
    for (let i = 0; i < this.hatches.length; i++) {
      const h = this.hatches[i];
      const d = Math.hypot(pos.x - h.exitPoint.x, pos.z - h.exitPoint.z);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  public update(t: number, dt: number, corpses: CorpseTarget[]): void {
    // Fast path when completely idle
    if (!this.swarmActive) {
      let anyUndocked = false;
      for (let i = 0; i < this.drones.length; i++) {
        if (this.drones[i].state !== 'docked') {
          anyUndocked = true;
          break;
        }
      }
      if (!anyUndocked) {
        if (this.hullMesh.count !== 0) {
          for (const im of this.instancedMeshes) im.count = 0;
          for (const light of this.beamLights) {
            light.intensity = 0;
            light.position.set(0, -100, 0);
          }
          for (let i = 0; i < this.hatches.length; i++) {
            this.hatches[i].openTarget = false;
            this.hatchWasOpen[i] = false;
          }
        }
        return;
      }
    }

    // Build quick lookup of corpses and currently claimed target IDs (reusing pre-allocated collections)
    const corpseById = this.corpseById;
    const claimedIds = this.claimedIds;
    corpseById.clear();
    claimedIds.clear();
    let unclaimedCount = 0;
    for (let i = 0; i < corpses.length; i++) {
      const c = corpses[i];
      if (c.corpseDeposited) continue;
      corpseById.set(c.id, c);
      if (c.corpseCarriedBy !== null) claimedIds.add(c.id);
      else unclaimedCount++;
    }
    for (let i = 0; i < this.drones.length; i++) {
      const id = this.drones[i].targetCorpseId;
      if (id !== null) claimedIds.add(id);
    }

    // Track which hatches should stay open this frame
    const hatchNeedsOpen = this.hatchNeedsOpen;
    for (let i = 0; i < hatchNeedsOpen.length; i++) hatchNeedsOpen[i] = false;
    let anyWorking = false;

    this.thrusterMat.uniforms.uTime.value = t;
    this.beamMat.uniforms.uTime.value = t;

    let bodyCount = 0;
    let rotorCount = 0;
    let clawCount = 0;
    let beamCount = 0;
    let poolCount = 0;
    this.litCandidates.length = 0;

    for (let di = 0; di < this.drones.length; di++) {
      const d = this.drones[di];
      let target = d.targetCorpseId !== null ? corpseById.get(d.targetCorpseId) ?? null : null;
      if (d.targetCorpseId !== null && (!target || target.corpseDeposited)) {
        d.targetCorpseId = null;
        target = null;
      }

      const carrying =
        d.state === 'lifting' || d.state === 'returning' || d.state === 'entering';
      const weightMul = target && carrying ? getCarryWeightFactor(target.species) : 1.0;

      // Compute drone-to-drone separation vector so the swarm weaves gracefully
      this.tmpSep.set(0, 0, 0);
      if (d.state !== 'docked' && d.state !== 'launching' && d.state !== 'entering') {
        for (let oi = 0; oi < this.drones.length; oi++) {
          const o = this.drones[oi];
          if (o === d || o.state === 'docked' || o.state === 'entering') continue;
          const sx = d.pos.x - o.pos.x;
          const sy = d.pos.y - o.pos.y;
          const sz = d.pos.z - o.pos.z;
          const dist2 = sx * sx + sy * sy + sz * sz;
          const minDist = 2.4;
          if (dist2 > 0.001 && dist2 < minDist * minDist) {
            const dist = Math.sqrt(dist2);
            const strength = ((minDist - dist) / minDist) * 4.2;
            this.tmpSep.x += (sx / dist) * strength;
            this.tmpSep.y += (sy / dist) * strength * 0.4;
            this.tmpSep.z += (sz / dist) * strength;
          }
        }
      }

      if (d.state === 'docked') {
        d.visible = false;
        d.beamVisible = false;
        d.beamIntensity = 0;
        if (this.swarmActive && unclaimedCount > 0) {
          if (d.deployDelay > 0) {
            d.deployDelay -= dt;
            hatchNeedsOpen[d.homeHatch.id] = true;
            anyWorking = true;
            continue;
          }
          const picked = this.findClaimableCorpse(d, corpses, claimedIds);
          if (picked) {
            d.targetCorpseId = picked.id;
            claimedIds.add(picked.id);
            // Spawn deep inside the recessed 3D hangar tunnel so drones literally emerge out of the bay!
            d.pos.copy(d.homeHatch.position).addScaledVector(d.homeHatch.normal, -3.2);
            d.vel.set(0, 0, 0);
            d.yaw = Math.atan2(d.homeHatch.normal.x, d.homeHatch.normal.z);
            d.visible = true;
            d.state = 'launching';
            hatchNeedsOpen[d.homeHatch.id] = true;
            anyWorking = true;
          } else {
            anyWorking = true; // wait for death animation to finish settling
          }
        }
        continue;
      }

      anyWorking = true;
      d.visible = true;

      let targetClawOpen = 0.36;
      let targetBeamOpacity = 0.0;
      let beamColor = 0x48e8ff;
      const deckY = this.callbacks.deckAt(d.pos.x, d.pos.z);
      const beamFloorY =
        target && d.state !== 'returning' && d.state !== 'entering' ? Math.max(deckY, target.corpseY) : deckY;

      if (d.state === 'launching') {
        hatchNeedsOpen[d.homeHatch.id] = true;
        if (d.homeHatch.openProgress < 0.62) {
          d.vel.set(0, 0, 0);
        } else {
          this.tmpDesired.copy(d.homeHatch.exitPoint).sub(d.pos);
          const dist = this.tmpDesired.length();
          if (dist < 0.45) {
            d.state = 'seeking';
          } else {
            this.tmpDesired.normalize().multiplyScalar(9.5);
            d.vel.lerp(this.tmpDesired, Math.min(1, dt * 8));
            d.pos.addScaledVector(d.vel, dt);
          }
        }
      } else if (d.state === 'seeking') {
        if (!target || (target.corpseCarriedBy !== null && target.corpseCarriedBy !== d.id)) {
          const repick = this.findClaimableCorpse(d, corpses, claimedIds);
          if (repick) {
            d.targetCorpseId = repick.id;
            claimedIds.add(repick.id);
            target = repick;
          } else {
            d.targetCorpseId = null;
            d.targetHatch = this.findNearestHatch(d.pos);
            d.state = 'returning';
          }
        }
        if (target && d.state === 'seeking') {
          targetClawOpen = 0.58;
          targetBeamOpacity = 0.14;
          const hoverY = Math.min(
            Math.max(deckY + d.cruiseY, target.corpseY + 3.2),
            this.callbacks.ceilingAt(target.pos.x, target.pos.z) - 0.9
          );
          this.tmpDesired.set(target.pos.x - d.pos.x, hoverY - d.pos.y, target.pos.z - d.pos.z);
          const hDist = Math.hypot(this.tmpDesired.x, this.tmpDesired.z);
          const speed = THREE.MathUtils.clamp(hDist * 2.2, 4.0, 11.8);
          this.tmpDir.copy(this.tmpDesired).normalize().multiplyScalar(speed).add(this.tmpSep);
          d.vel.lerp(this.tmpDir, Math.min(1, dt * 5.2));
          d.pos.addScaledVector(d.vel, dt);
          if (hDist < 1.15 && Math.abs(d.pos.y - hoverY) < 1.6) {
            d.state = 'descending';
          }
        }
      } else if (d.state === 'descending') {
        if (!target || (target.corpseCarriedBy !== null && target.corpseCarriedBy !== d.id)) {
          d.targetCorpseId = null;
          d.state = 'seeking';
        } else {
          targetClawOpen = 0.85;
          targetBeamOpacity = 0.28;
          beamColor = 0xffb830;
          const grabY = target.corpseY + getCarryAttachOffset(target.species) + 0.35;
          this.tmpDesired.set(target.pos.x - d.pos.x, grabY - d.pos.y, target.pos.z - d.pos.z);
          const dist = this.tmpDesired.length();
          const speed = THREE.MathUtils.clamp(dist * 3.2, 2.6, 8.0);
          this.tmpDir.copy(this.tmpDesired).normalize().multiplyScalar(speed);
          d.vel.lerp(this.tmpDir, Math.min(1, dt * 7.5));
          d.pos.addScaledVector(d.vel, dt);
          if (dist < 0.42) {
            d.grabTimer = 0.28;
            d.state = 'grabbing';
            target.corpseCarriedBy = d.id;
            this.callbacks.onEvent?.('grab', target.pos);
          }
        }
      } else if (d.state === 'grabbing') {
        if (!target) {
          d.state = 'seeking';
        } else {
          targetClawOpen = 0.14;
          targetBeamOpacity = 0.42;
          beamColor = 0xff9b28;
          d.vel.multiplyScalar(Math.pow(0.05, dt));
          d.pos.x = THREE.MathUtils.lerp(d.pos.x, target.pos.x, Math.min(1, dt * 10));
          d.pos.z = THREE.MathUtils.lerp(d.pos.z, target.pos.z, Math.min(1, dt * 10));
          d.grabTimer -= dt;
          if (d.grabTimer <= 0) {
            this.callbacks.onCorpseLifted(target);
            d.targetHatch = this.findNearestHatch(d.pos);
            d.state = 'lifting';
          }
        }
      } else if (d.state === 'lifting') {
        if (!target) {
          d.targetHatch = this.findNearestHatch(d.pos);
          d.state = 'returning';
        } else {
          targetClawOpen = 0.08;
          targetBeamOpacity = 0.26;
          beamColor = 0xff9020;
          const carryLift = Math.min(0.68, getCarryAttachOffset(target.species) * 0.3);
          const liftY = Math.min(
            Math.max(deckY + d.cruiseY, d.targetHatch.position.y + carryLift),
            this.callbacks.ceilingAt(d.pos.x, d.pos.z) - 0.9
          );
          this.tmpDesired.set(0, liftY - d.pos.y, 0);
          const liftSpeed = 5.4 * weightMul;
          d.vel.lerp(
            this.tmpDir.set(
              this.tmpSep.x * 0.4,
              Math.sign(this.tmpDesired.y) * Math.min(liftSpeed, Math.abs(this.tmpDesired.y) * 3.0),
              this.tmpSep.z * 0.4
            ),
            Math.min(1, dt * 5.0)
          );
          d.pos.addScaledVector(d.vel, dt);
          if (Math.abs(d.pos.y - liftY) < 0.55) {
            d.state = 'returning';
          }
        }
      } else if (d.state === 'returning') {
        const hatch = d.targetHatch;
        const distToExit = d.pos.distanceTo(hatch.exitPoint);
        if (distToExit < 9.0) hatchNeedsOpen[hatch.id] = true;

        targetClawOpen = target ? 0.08 : 0.35;
        targetBeamOpacity = target ? 0.24 : 0.0;
        beamColor = 0xff9020;

        this.tmpDesired.copy(hatch.exitPoint).sub(d.pos);
        const speed = THREE.MathUtils.clamp(distToExit * 2.0, 4.0, 10.6 * weightMul);
        this.tmpDir.copy(this.tmpDesired).normalize().multiplyScalar(speed).add(this.tmpSep);
        d.vel.lerp(this.tmpDir, Math.min(1, dt * 4.8));
        d.pos.addScaledVector(d.vel, dt);

        if (distToExit < 1.15) {
          d.state = 'entering';
        }
      } else if (d.state === 'entering') {
        const hatch = d.targetHatch;
        hatchNeedsOpen[hatch.id] = true;
        targetClawOpen = target ? 0.08 : 0.3;
        targetBeamOpacity = target ? 0.2 : 0.0;

        if (hatch.openProgress < 0.6) {
          // Hover neatly in front of the bay waiting for door leaves to clear
          this.tmpDesired.copy(hatch.exitPoint).sub(d.pos).multiplyScalar(3.5);
          d.vel.lerp(this.tmpDesired, Math.min(1, dt * 6));
          d.pos.addScaledVector(d.vel, dt);
        } else {
          // Fly deep into the recessed hangar bay tunnel before depositing & closing doors
          const carryLift = target ? Math.min(0.68, getCarryAttachOffset(target.species) * 0.3) : 0;
          this.tmpDesired.copy(hatch.position).addScaledVector(hatch.normal, -3.2);
          this.tmpDesired.y += carryLift;
          this.tmpDesired.sub(d.pos);
          const dist = this.tmpDesired.length();
          this.tmpDir.copy(this.tmpDesired).normalize().multiplyScalar(8.4 * weightMul);
          d.vel.lerp(this.tmpDir, Math.min(1, dt * 8));
          d.pos.addScaledVector(d.vel, dt);
          if (dist < 0.72) {
            if (target) {
              this.callbacks.onCorpseDeposited(target);
              this.callbacks.onEvent?.('deposit', hatch.position);
              d.targetCorpseId = null;
              target = null;
            }
            // Check immediately if more corpses remain -> head right back out for another round trip!
            const nextCorpse = this.swarmActive ? this.findClaimableCorpse(d, corpses, claimedIds) : null;
            if (nextCorpse) {
              d.homeHatch = hatch;
              d.targetCorpseId = nextCorpse.id;
              claimedIds.add(nextCorpse.id);
              d.yaw = Math.atan2(hatch.normal.x, hatch.normal.z);
              d.state = 'launching';
            } else {
              d.homeHatch = hatch;
              d.state = 'docked';
              d.visible = false;
              d.beamVisible = false;
              d.beamIntensity = 0;
              continue;
            }
          }
        }
      }

      if (d.state === 'seeking' || d.state === 'returning' || d.state === 'lifting') this.keepClearOfHull(d, dt);

      // Apply carried corpse attachment with soft pendulum sway under the drone claws
      if (target && target.corpseCarriedBy === d.id) {
        const carryGap = getCarryAttachOffset(target.species);
        d.swayX = THREE.MathUtils.lerp(
          d.swayX,
          THREE.MathUtils.clamp(-d.vel.x * 0.045, -0.35, 0.35),
          Math.min(1, dt * 6)
        );
        d.swayZ = THREE.MathUtils.lerp(
          d.swayZ,
          THREE.MathUtils.clamp(-d.vel.z * 0.045, -0.35, 0.35),
          Math.min(1, dt * 6)
        );
        target.pos.x = d.pos.x + d.swayX;
        target.pos.z = d.pos.z + d.swayZ;
        const desiredCorpseY = Math.max(deckY, d.pos.y - carryGap);
        target.corpseY = THREE.MathUtils.lerp(target.corpseY, desiredCorpseY, Math.min(1, dt * 10));
        target.rig.root.position.set(target.pos.x, target.corpseY, target.pos.z);
        // Slight dangling spin under heavy load
        target.rig.root.rotation.y += dt * (target.species === 'matriarch' ? 0.35 : 0.75);
      }

      // Update drone visual rig transform, bobbing, banking, rotor spin, claws & beams
      const bob = Math.sin(t * 4.2 + d.hoverPhase) * (carrying ? 0.09 : 0.06);
      const drawY = d.pos.y + bob;

      const hSpeed = Math.hypot(d.vel.x, d.vel.z);
      if (hSpeed > 0.35) {
        const targetYaw = Math.atan2(d.vel.x, d.vel.z);
        let diff = targetYaw - d.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        d.yaw += diff * Math.min(1, dt * 7);
      }

      // Bank pitch forward / roll slightly under acceleration or heavy alien load
      const heavyWobble = carrying && weightMul < 0.75 ? Math.sin(t * 11 + d.hoverPhase) * 0.06 : 0;
      const forwardPitch = THREE.MathUtils.clamp(hSpeed * 0.028, 0, 0.28);
      d.bodyPitch = THREE.MathUtils.lerp(d.bodyPitch, forwardPitch + heavyWobble, Math.min(1, dt * 8));
      d.bodyRoll = THREE.MathUtils.lerp(d.bodyRoll, heavyWobble * 1.4, Math.min(1, dt * 8));

      const spinRate = carrying ? 32 : 24;
      d.rotorAngle += dt * spinRate;

      d.clawOpen = THREE.MathUtils.lerp(d.clawOpen, targetClawOpen, Math.min(1, dt * 10));

      // Compose body transform: T(pos) * Ry(yaw) * Rx(bodyPitch) * Rz(bodyRoll)
      this.tmpPos.set(d.pos.x, drawY, d.pos.z);
      this.tmpEuler.set(d.bodyPitch, d.yaw, d.bodyRoll, 'YXZ');
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(1, 1, 1);
      this.tmpBodyMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);

      const bi = bodyCount++;
      this.hullMesh.setMatrixAt(bi, this.tmpBodyMat);
      this.darkMetalMesh.setMatrixAt(bi, this.tmpBodyMat);
      this.stripeMesh.setMatrixAt(bi, this.tmpBodyMat);
      this.eyeMesh.setMatrixAt(bi, this.tmpBodyMat);
      this.strobeMesh.setMatrixAt(bi, this.tmpBodyMat);

      const strobeOn = Math.sin(t * 10 + d.hoverPhase) > 0.15;
      this.tmpColor.setHex(strobeOn ? (carrying ? 0xff5a22 : 0xffc838) : 0x3b2a14);
      this.strobeMesh.setColorAt(bi, this.tmpColor);

      // 4 thruster plumes (merged quad geometry, additive color pre-scaled by opacity)
      this.thrusterMesh.setMatrixAt(bi, this.tmpBodyMat);
      const plumeHex = carrying && weightMul < 0.75 ? 0xff7a22 : carrying ? 0xffb032 : 0x48dfff;
      const plumeOpacity = carrying ? 0.56 : 0.34;
      this.tmpColor.setHex(plumeHex).multiplyScalar(plumeOpacity);
      this.thrusterMesh.setColorAt(bi, this.tmpColor);
      this.thrusterPhases[bi] = d.hoverPhase;

      // 4 spinning ducted rotors
      this.tmpEuler.set(0, d.rotorAngle, 0, 'YXZ');
      this.tmpQuat.setFromEuler(this.tmpEuler);
      for (let ci = 0; ci < 4; ci++) {
        const [sx, sz] = ROTOR_CORNERS[ci];
        this.tmpPos.set(sx * 0.68, 0.05, sz * 0.62);
        this.tmpLocalMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.tmpSubMat.multiplyMatrices(this.tmpBodyMat, this.tmpLocalMat);
        this.rotorMesh.setMatrixAt(rotorCount++, this.tmpSubMat);
      }

      // 2 articulated underslung grapple claws
      this.tmpPos.set(-0.24, -0.14, 0);
      this.tmpEuler.set(0, 0, -d.clawOpen, 'YXZ');
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpLocalMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.tmpSubMat.multiplyMatrices(this.tmpBodyMat, this.tmpLocalMat);
      this.clawMesh.setMatrixAt(clawCount++, this.tmpSubMat);

      this.tmpPos.set(0.24, -0.14, 0);
      this.tmpEuler.set(0, 0, d.clawOpen, 'YXZ');
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpLocalMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.tmpSubMat.multiplyMatrices(this.tmpBodyMat, this.tmpLocalMat);
      this.clawMesh.setMatrixAt(clawCount++, this.tmpSubMat);

      // Soft volumetric searchlight stretching ALL THE WAY to the floor (fades smoothly to 0!)
      const activeBeamHeight = Math.max(0.45, drawY - 0.2 - beamFloorY);
      const beamRadius = 0.35 + activeBeamHeight * 0.42;
      const desiredVolOpacity = Math.min(0.32, targetBeamOpacity * 0.75);
      d.beamIntensity = THREE.MathUtils.lerp(d.beamIntensity, desiredVolOpacity, Math.min(1, dt * 8));
      d.beamColorHex = beamColor;
      d.beamFloorY = beamFloorY;
      d.beamVisible = d.beamIntensity > 0.008 && d.state !== 'launching' && d.state !== 'entering';

      if (d.beamVisible) {
        const bIdx = beamCount++;
        this.tmpPos.set(d.pos.x, drawY - 0.2, d.pos.z);
        this.tmpEuler.set(0, d.yaw, 0, 'YXZ');
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.set(beamRadius, activeBeamHeight, beamRadius);
        this.tmpSubMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.beamMesh.setMatrixAt(bIdx, this.tmpSubMat);
        this.tmpColor.setHex(beamColor).multiplyScalar(d.beamIntensity);
        this.beamMesh.setColorAt(bIdx, this.tmpColor);
        this.beamPhases[bIdx] = d.hoverPhase;

        // Soft Gaussian floor light-pool decal right beneath the drone
        const poolOpacity = Math.min(0.55, d.beamIntensity * 1.65);
        if (poolOpacity > 0.01) {
          const pIdx = poolCount++;
          const poolScale = beamRadius * 1.15;
          this.tmpPos.set(d.pos.x, beamFloorY + 0.05, d.pos.z);
          this.tmpQuat.identity();
          this.tmpScale.set(poolScale, poolScale, poolScale);
          this.tmpSubMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
          this.floorPoolMesh.setMatrixAt(pIdx, this.tmpSubMat);
          this.tmpColor.setHex(beamColor).multiplyScalar(poolOpacity);
          this.floorPoolMesh.setColorAt(pIdx, this.tmpColor);
        }

        if (d.beamIntensity > 0.03) {
          this.litCandidates.push(d);
        }
      }
    }

    // Commit instance counts & dirty flags
    this.hullMesh.count = bodyCount;
    this.darkMetalMesh.count = bodyCount;
    this.stripeMesh.count = bodyCount;
    this.eyeMesh.count = bodyCount;
    this.strobeMesh.count = bodyCount;
    this.thrusterMesh.count = bodyCount;
    this.rotorMesh.count = rotorCount;
    this.clawMesh.count = clawCount;
    this.beamMesh.count = beamCount;
    this.floorPoolMesh.count = poolCount;

    if (bodyCount > 0) {
      this.hullMesh.instanceMatrix.needsUpdate = true;
      this.darkMetalMesh.instanceMatrix.needsUpdate = true;
      this.stripeMesh.instanceMatrix.needsUpdate = true;
      this.eyeMesh.instanceMatrix.needsUpdate = true;
      this.strobeMesh.instanceMatrix.needsUpdate = true;
      if (this.strobeMesh.instanceColor) this.strobeMesh.instanceColor.needsUpdate = true;
      this.thrusterMesh.instanceMatrix.needsUpdate = true;
      if (this.thrusterMesh.instanceColor) this.thrusterMesh.instanceColor.needsUpdate = true;
      this.thrusterPhaseAttr.needsUpdate = true;
    }
    if (rotorCount > 0) this.rotorMesh.instanceMatrix.needsUpdate = true;
    if (clawCount > 0) this.clawMesh.instanceMatrix.needsUpdate = true;
    if (beamCount > 0) {
      this.beamMesh.instanceMatrix.needsUpdate = true;
      if (this.beamMesh.instanceColor) this.beamMesh.instanceColor.needsUpdate = true;
      this.beamPhaseAttr.needsUpdate = true;
    }
    if (poolCount > 0) {
      this.floorPoolMesh.instanceMatrix.needsUpdate = true;
      if (this.floorPoolMesh.instanceColor) this.floorPoolMesh.instanceColor.needsUpdate = true;
    }

    // Assign up to 6 pooled virtual PointLights to the most prominent active searchlight beams
    if (this.litCandidates.length > 1) {
      this.litCandidates.sort((a, b) => {
        const aScore =
          a.state === 'grabbing' || a.state === 'descending'
            ? 2
            : a.state === 'lifting' || a.state === 'returning'
            ? 1
            : 0;
        const bScore =
          b.state === 'grabbing' || b.state === 'descending'
            ? 2
            : b.state === 'lifting' || b.state === 'returning'
            ? 1
            : 0;
        return bScore - aScore || b.beamIntensity - a.beamIntensity;
      });
    }
    for (let i = 0; i < this.beamLights.length; i++) {
      const light = this.beamLights[i];
      const d = this.litCandidates[i];
      if (!d) {
        light.intensity = 0;
        continue;
      }
      light.color.setHex(d.beamColorHex);
      // Position the pooled light right over the illuminated floor/corpse target so wet chitin & stone shine
      light.position.set(
        d.pos.x + d.vel.x * 0.05,
        Math.min(d.pos.y - 0.35, d.beamFloorY + 1.65),
        d.pos.z + d.vel.z * 0.05
      );
      light.distance = 14.5;
      light.intensity = 28 * (d.beamIntensity / 0.24);
    }

    // Update hidden wall hatch open targets and fire open sound once per hatch activation
    for (let i = 0; i < this.hatches.length; i++) {
      this.hatches[i].openTarget = hatchNeedsOpen[i];
      if (hatchNeedsOpen[i] && !this.hatchWasOpen[i]) {
        this.callbacks.onEvent?.('hatch_open', this.hatches[i].position);
      }
      this.hatchWasOpen[i] = hatchNeedsOpen[i];
    }

    // Shut swarm down cleanly once every corpse is gone and all drones are docked
    if (!anyWorking && unclaimedCount === 0) {
      this.swarmActive = false;
    }
  }
}
