import * as THREE from 'three';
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
  root: THREE.Group;
  body: THREE.Group;
  rotors: THREE.Object3D[];
  clawLeft: THREE.Object3D;
  clawRight: THREE.Object3D;
  thrusterMat: THREE.ShaderMaterial;
  beamMesh: THREE.Mesh;
  beamMat: THREE.ShaderMaterial;
  floorPoolMesh: THREE.Mesh;
  floorPoolMat: THREE.MeshBasicMaterial;
  strobeMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  cruiseY: number;
  deployDelay: number;
  grabTimer: number;
  clawOpen: number;
  targetCorpseId: number | null;
  swayX: number;
  swayZ: number;
  hoverPhase: number;
  beamColorHex: number;
  beamIntensity: number;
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
  tex.needsUpdate = true;
  return tex;
}

function createVolumetricBeamMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        // vUv.y == 1.0 at drone lens, 0.0 at floor
        float floorFade = pow(clamp(vUv.y, 0.0, 1.0), 1.55);
        float lensFade = smoothstep(1.0, 0.9, vUv.y);
        float edge = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float fresnel = pow(edge, 2.0);
        float haze = 0.84 + 0.16 * sin(vUv.y * 22.0 + uTime * 3.8);
        float alpha = uOpacity * floorFade * lensFade * fresnel * haze;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor * (0.9 + 0.45 * vUv.y), alpha);
      }
    `,
  });
}

function createThrusterPlumeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0x48e0ff) },
      uOpacity: { value: 0.35 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float fade = pow(clamp(vUv.y, 0.0, 1.0), 1.8) * smoothstep(1.0, 0.85, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.35);
        float flicker = 0.86 + 0.14 * sin(uTime * 38.0 + vUv.y * 12.0);
        gl_FragColor = vec4(uColor, uOpacity * fade * edge * flicker);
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

  // Shared geometries & materials across all 15 drones (low draw call / memory footprint)
  private geoChassis: THREE.BufferGeometry;
  private geoDome: THREE.BufferGeometry;
  private geoStripe: THREE.BufferGeometry;
  private geoArm: THREE.BufferGeometry;
  private geoRing: THREE.BufferGeometry;
  private geoRotor: THREE.BufferGeometry;
  private geoThruster: THREE.BufferGeometry;
  private geoClaw: THREE.BufferGeometry;
  private geoEye: THREE.BufferGeometry;
  private geoStrobe: THREE.BufferGeometry;
  private geoBeam: THREE.BufferGeometry;
  private geoFloorPool: THREE.BufferGeometry;
  private floorPoolTex: THREE.CanvasTexture;
  private spotLights: THREE.SpotLight[] = [];
  private static readonly REAL_SPOTLIGHT_COUNT = 6;

  private matHull: THREE.MeshStandardMaterial;
  private matDarkMetal: THREE.MeshStandardMaterial;
  private matAmber: THREE.MeshStandardMaterial;
  private matRotor: THREE.MeshBasicMaterial;
  private matEye: THREE.MeshBasicMaterial;

  private tmpDesired = new THREE.Vector3();
  private tmpSep = new THREE.Vector3();
  private tmpDir = new THREE.Vector3();

  constructor(hatches: DroneHatchHandle[], callbacks: CleanupSwarmCallbacks) {
    this.group.name = 'CleanupDroneSwarm';
    this.hatches = hatches;
    this.callbacks = callbacks;
    this.hatchWasOpen = hatches.map(() => false);

    this.geoChassis = new THREE.CylinderGeometry(0.46, 0.56, 0.34, 12);
    this.geoDome = new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
    this.geoStripe = new THREE.TorusGeometry(0.51, 0.045, 6, 16);
    this.geoStripe.rotateX(Math.PI / 2);
    this.geoArm = new THREE.BoxGeometry(0.52, 0.09, 0.11);
    this.geoRing = new THREE.TorusGeometry(0.24, 0.04, 6, 14);
    this.geoRing.rotateX(Math.PI / 2);
    this.geoRotor = new THREE.BoxGeometry(0.38, 0.02, 0.06);
    this.geoThruster = new THREE.ConeGeometry(0.14, 0.56, 10, 1, true);
    this.geoThruster.rotateX(Math.PI);
    this.geoClaw = new THREE.BoxGeometry(0.08, 0.52, 0.12);
    this.geoClaw.translate(0, -0.24, 0);
    this.geoEye = new THREE.SphereGeometry(0.11, 8, 8);
    this.geoStrobe = new THREE.SphereGeometry(0.07, 6, 6);
    // Volumetric beam cylinder: top lens radius 0.18 at y=0, flares to radius 1.0 at y=-1.0 (floor)
    this.geoBeam = new THREE.CylinderGeometry(0.18, 1.0, 1.0, 20, 1, true);
    this.geoBeam.translate(0, -0.5, 0);
    this.geoFloorPool = new THREE.PlaneGeometry(2.0, 2.0);
    this.geoFloorPool.rotateX(-Math.PI / 2);
    this.floorPoolTex = createSoftFloorPoolTexture();

    // Fixed pool of 6 real dynamic SpotLights illuminating the actual stone floor, barricades & wet-chitin corpses!
    for (let i = 0; i < CleanupDroneSwarm.REAL_SPOTLIGHT_COUNT; i++) {
      const spot = new THREE.SpotLight(0x62e8ff, 0, 20, 0.46, 0.94, 1.45);
      spot.castShadow = false;
      spot.visible = false;
      this.group.add(spot, spot.target);
      this.spotLights.push(spot);
    }

    this.matHull = new THREE.MeshStandardMaterial({
      color: 0xc2ccd6,
      roughness: 0.38,
      metalness: 0.62,
    });
    this.matDarkMetal = new THREE.MeshStandardMaterial({
      color: 0x202832,
      roughness: 0.46,
      metalness: 0.82,
    });
    this.matAmber = new THREE.MeshStandardMaterial({
      color: 0xffa828,
      emissive: new THREE.Color(0x552e04),
      emissiveIntensity: 0.6,
      roughness: 0.4,
      metalness: 0.35,
    });
    this.matRotor = new THREE.MeshBasicMaterial({
      color: 0x72d8ff,
      transparent: true,
      opacity: 0.65,
    });
    this.matEye = new THREE.MeshBasicMaterial({ color: 0x4effea });

    for (let i = 0; i < CLEANUP_DRONE_COUNT; i++) {
      const hatch = hatches[i % Math.max(1, hatches.length)];
      this.drones.push(this.createDrone(i + 1, hatch, i));
    }
  }

  private createDrone(id: number, hatch: DroneHatchHandle, idx: number): CleanupDrone {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const chassis = new THREE.Mesh(this.geoChassis, this.matHull);
    chassis.castShadow = true;
    body.add(chassis);

    const dome = new THREE.Mesh(this.geoDome, this.matDarkMetal);
    dome.position.y = 0.12;
    dome.scale.set(1.0, 0.7, 1.15);
    body.add(dome);

    const stripe = new THREE.Mesh(this.geoStripe, this.matAmber);
    stripe.position.y = 0.02;
    body.add(stripe);

    // Forward optical sensor eye
    const eye = new THREE.Mesh(this.geoEye, this.matEye);
    eye.position.set(0, 0.04, 0.48);
    eye.scale.set(1.3, 0.7, 0.55);
    body.add(eye);

    // Blinking top strobe beacon
    const strobeMat = new THREE.MeshBasicMaterial({ color: 0xffb830 });
    const strobe = new THREE.Mesh(this.geoStrobe, strobeMat);
    strobe.position.set(0, 0.42, -0.05);
    body.add(strobe);

    // 4 ducted VTOL thruster nacelles with spinning rotors + soft volumetric plumes
    const thrusterMat = createThrusterPlumeMaterial();
    const rotors: THREE.Object3D[] = [];
    const corners: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [sx, sz] of corners) {
      const ang = Math.atan2(sz, sx);
      const arm = new THREE.Mesh(this.geoArm, this.matDarkMetal);
      arm.position.set(sx * 0.42, 0.06, sz * 0.38);
      arm.rotation.y = -ang;
      body.add(arm);

      const nx = sx * 0.68;
      const nz = sz * 0.62;
      const ring = new THREE.Mesh(this.geoRing, this.matDarkMetal);
      ring.position.set(nx, 0.04, nz);
      body.add(ring);

      const rotorGroup = new THREE.Group();
      rotorGroup.position.set(nx, 0.05, nz);
      const bladeA = new THREE.Mesh(this.geoRotor, this.matRotor);
      const bladeB = new THREE.Mesh(this.geoRotor, this.matRotor);
      bladeB.rotation.y = Math.PI * 0.5;
      rotorGroup.add(bladeA, bladeB);
      body.add(rotorGroup);
      rotors.push(rotorGroup);

      const plume = new THREE.Mesh(this.geoThruster, thrusterMat);
      plume.position.set(nx, -0.24, nz);
      body.add(plume);
    }

    // Articulated underslung grapple claws
    const clawLeft = new THREE.Group();
    clawLeft.position.set(-0.24, -0.14, 0.0);
    const clawLMesh = new THREE.Mesh(this.geoClaw, this.matAmber);
    clawLeft.add(clawLMesh);
    body.add(clawLeft);

    const clawRight = new THREE.Group();
    clawRight.position.set(0.24, -0.14, 0.0);
    const clawRMesh = new THREE.Mesh(this.geoClaw, this.matAmber);
    clawRight.add(clawRMesh);
    body.add(clawRight);

    // Soft volumetric searchlight haze cone (stretched dynamically down to floor & fades cleanly to 0!)
    const beamMat = createVolumetricBeamMaterial(0x48e8ff);
    const beamMesh = new THREE.Mesh(this.geoBeam, beamMat);
    beamMesh.position.set(0, -0.2, 0);
    beamMesh.visible = false;
    root.add(beamMesh);

    // Soft Gaussian floor light pool right underneath the drone
    const floorPoolMat = new THREE.MeshBasicMaterial({
      map: this.floorPoolTex,
      color: 0x48e8ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const floorPoolMesh = new THREE.Mesh(this.geoFloorPool, floorPoolMat);
    floorPoolMesh.visible = false;
    this.group.add(floorPoolMesh);

    root.visible = false;
    root.position.copy(hatch.position);
    this.group.add(root);

    return {
      id,
      homeHatch: hatch,
      targetHatch: hatch,
      state: 'docked',
      root,
      body,
      rotors,
      clawLeft,
      clawRight,
      thrusterMat,
      beamMesh,
      beamMat,
      floorPoolMesh,
      floorPoolMat,
      strobeMat,
      pos: hatch.position.clone(),
      vel: new THREE.Vector3(),
      yaw: 0,
      cruiseY: 4.8 + (idx % 5) * 0.48,
      deployDelay: 0,
      grabTimer: 0,
      clawOpen: 0.45,
      targetCorpseId: null,
      swayX: 0,
      swayZ: 0,
      hoverPhase: idx * 0.87,
      beamColorHex: 0x48e8ff,
      beamIntensity: 0,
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
      d.targetCorpseId = null;
      d.deployDelay = 0;
      d.grabTimer = 0;
      d.vel.set(0, 0, 0);
      d.pos.copy(d.homeHatch.position);
      d.root.position.copy(d.homeHatch.position);
      d.root.visible = false;
      d.beamMat.uniforms.uOpacity.value = 0;
      d.beamMesh.visible = false;
      d.floorPoolMat.opacity = 0;
      d.floorPoolMesh.visible = false;
      d.beamIntensity = 0;
    }
    for (const s of this.spotLights) {
      s.intensity = 0;
      s.visible = false;
    }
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
    for (const c of corpses) {
      if (c.corpseDeposited || c.corpseCarriedBy !== null || claimedIds.has(c.id)) continue;
      // Wait briefly until initial death animation has made good progress
      if (c.rig.deathTime < Math.min(0.65, c.rig.deathDuration * 0.72)) continue;
      const dist = Math.hypot(c.pos.x - drone.pos.x, c.pos.z - drone.pos.z);
      // Slight preference for picking corpses off the top of piles so stacks collapse cleanly
      const heightBonus = c.corpseY * 4.5;
      const score = dist - heightBonus;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  private findNearestHatch(pos: THREE.Vector3): DroneHatchHandle {
    let best = this.hatches[0];
    let bestDist = Infinity;
    for (const h of this.hatches) {
      const d = Math.hypot(pos.x - h.exitPoint.x, pos.z - h.exitPoint.z);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  public update(t: number, dt: number, corpses: CorpseTarget[]): void {
    // Build quick lookup of corpses and currently claimed target IDs
    const corpseById = new Map<number, CorpseTarget>();
    const claimedIds = new Set<number>();
    let unclaimedCount = 0;
    for (const c of corpses) {
      if (c.corpseDeposited) continue;
      corpseById.set(c.id, c);
      if (c.corpseCarriedBy !== null) claimedIds.add(c.id);
      else unclaimedCount++;
    }
    for (const d of this.drones) {
      if (d.targetCorpseId !== null) claimedIds.add(d.targetCorpseId);
    }

    // Track which hatches should stay open this frame
    const hatchNeedsOpen = this.hatches.map(() => false);
    let anyWorking = false;

    for (const d of this.drones) {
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
        for (const o of this.drones) {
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
        d.root.visible = false;
        d.floorPoolMesh.visible = false;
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
            d.root.position.copy(d.pos);
            d.vel.set(0, 0, 0);
            d.yaw = Math.atan2(d.homeHatch.normal.x, d.homeHatch.normal.z);
            d.root.visible = true;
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
      d.root.visible = true;

      let targetClawOpen = 0.36;
      let targetBeamOpacity = 0.0;
      let beamColor = 0x48e8ff;
      const beamFloorY = target && d.state !== 'returning' && d.state !== 'entering' ? Math.max(0, target.corpseY) : 0;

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
          const hoverY = Math.max(d.cruiseY, target.corpseY + 3.2);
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
          const liftY = Math.max(d.cruiseY, d.targetHatch.position.y + carryLift);
          this.tmpDesired.set(0, liftY - d.pos.y, 0);
          const liftSpeed = 5.4 * weightMul;
          d.vel.lerp(
            this.tmpDir.set(this.tmpSep.x * 0.4, Math.sign(this.tmpDesired.y) * Math.min(liftSpeed, Math.abs(this.tmpDesired.y) * 3.0), this.tmpSep.z * 0.4),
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
              d.root.visible = false;
              d.floorPoolMesh.visible = false;
              continue;
            }
          }
        }
      }

      // Apply carried corpse attachment with soft pendulum sway under the drone claws
      if (target && target.corpseCarriedBy === d.id) {
        const carryGap = getCarryAttachOffset(target.species);
        d.swayX = THREE.MathUtils.lerp(d.swayX, THREE.MathUtils.clamp(-d.vel.x * 0.045, -0.35, 0.35), Math.min(1, dt * 6));
        d.swayZ = THREE.MathUtils.lerp(d.swayZ, THREE.MathUtils.clamp(-d.vel.z * 0.045, -0.35, 0.35), Math.min(1, dt * 6));
        target.pos.x = d.pos.x + d.swayX;
        target.pos.z = d.pos.z + d.swayZ;
        const desiredCorpseY = Math.max(0, d.pos.y - carryGap);
        target.corpseY = THREE.MathUtils.lerp(target.corpseY, desiredCorpseY, Math.min(1, dt * 10));
        target.rig.root.position.set(target.pos.x, target.corpseY, target.pos.z);
        // Slight dangling spin under heavy load
        target.rig.root.rotation.y += dt * (target.species === 'matriarch' ? 0.35 : 0.75);
      }

      // Update drone visual rig transform, bobbing, banking, rotor spin, claws & beams
      const bob = Math.sin(t * 4.2 + d.hoverPhase) * (carrying ? 0.09 : 0.06);
      d.root.position.set(d.pos.x, d.pos.y + bob, d.pos.z);

      const hSpeed = Math.hypot(d.vel.x, d.vel.z);
      if (hSpeed > 0.35) {
        const targetYaw = Math.atan2(d.vel.x, d.vel.z);
        let diff = targetYaw - d.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        d.yaw += diff * Math.min(1, dt * 7);
      }
      d.root.rotation.y = d.yaw;

      // Bank pitch forward / roll slightly under acceleration or heavy alien load
      const heavyWobble = carrying && weightMul < 0.75 ? Math.sin(t * 11 + d.hoverPhase) * 0.06 : 0;
      const forwardPitch = THREE.MathUtils.clamp(hSpeed * 0.028, 0, 0.28);
      d.body.rotation.x = THREE.MathUtils.lerp(d.body.rotation.x, forwardPitch + heavyWobble, Math.min(1, dt * 8));
      d.body.rotation.z = THREE.MathUtils.lerp(d.body.rotation.z, heavyWobble * 1.4, Math.min(1, dt * 8));

      const spinRate = carrying ? 32 : 24;
      for (const r of d.rotors) r.rotation.y += dt * spinRate;

      d.clawOpen = THREE.MathUtils.lerp(d.clawOpen, targetClawOpen, Math.min(1, dt * 10));
      d.clawLeft.rotation.z = -d.clawOpen;
      d.clawRight.rotation.z = d.clawOpen;

      d.thrusterMat.uniforms.uColor.value.setHex(
        carrying && weightMul < 0.75 ? 0xff7a22 : carrying ? 0xffb032 : 0x48dfff
      );
      d.thrusterMat.uniforms.uOpacity.value = carrying ? 0.56 : 0.34;
      d.thrusterMat.uniforms.uTime.value = t + d.hoverPhase;

      // Soft volumetric searchlight stretching ALL THE WAY to the floor (fades smoothly to 0!)
      const activeBeamHeight = Math.max(0.45, d.pos.y + bob - 0.2 - beamFloorY);
      const beamRadius = 0.35 + activeBeamHeight * 0.42;
      const desiredVolOpacity = Math.min(0.32, targetBeamOpacity * 0.75);
      d.beamIntensity = THREE.MathUtils.lerp(d.beamIntensity, desiredVolOpacity, Math.min(1, dt * 8));
      d.beamColorHex = beamColor;
      d.beamMat.uniforms.uColor.value.setHex(beamColor);
      d.beamMat.uniforms.uOpacity.value = d.beamIntensity;
      d.beamMat.uniforms.uTime.value = t + d.hoverPhase;
      d.beamMesh.visible = d.beamIntensity > 0.008 && d.state !== 'launching' && d.state !== 'entering';
      d.beamMesh.scale.set(beamRadius, activeBeamHeight, beamRadius);

      // Soft Gaussian floor light-pool decal right beneath the drone
      d.floorPoolMat.color.setHex(beamColor);
      d.floorPoolMat.opacity = d.beamMesh.visible ? Math.min(0.55, d.beamIntensity * 1.65) : 0;
      d.floorPoolMesh.visible = d.floorPoolMat.opacity > 0.01;
      d.floorPoolMesh.position.set(d.pos.x, beamFloorY + 0.05, d.pos.z);
      d.floorPoolMesh.scale.setScalar(beamRadius * 1.15);

      const strobeOn = Math.sin(t * 10 + d.hoverPhase) > 0.15;
      d.strobeMat.color.setHex(strobeOn ? (carrying ? 0xff5a22 : 0xffc838) : 0x3b2a14);
    }

    // Assign up to 6 real dynamic Three.js SpotLights to the most prominent active drones
    const litCandidates = this.drones
      .filter((d) => d.root.visible && d.beamIntensity > 0.03 && d.state !== 'launching' && d.state !== 'entering')
      .sort((a, b) => {
        const aScore = (a.state === 'grabbing' || a.state === 'descending' ? 2 : a.state === 'lifting' || a.state === 'returning' ? 1 : 0);
        const bScore = (b.state === 'grabbing' || b.state === 'descending' ? 2 : b.state === 'lifting' || b.state === 'returning' ? 1 : 0);
        return bScore - aScore || b.beamIntensity - a.beamIntensity;
      });
    for (let i = 0; i < this.spotLights.length; i++) {
      const spot = this.spotLights[i];
      const d = litCandidates[i];
      if (!d) {
        spot.intensity = 0;
        spot.visible = false;
        continue;
      }
      spot.visible = true;
      spot.color.setHex(d.beamColorHex);
      spot.position.set(d.pos.x, d.pos.y - 0.18, d.pos.z);
      spot.target.position.set(d.pos.x + d.vel.x * 0.06, 0, d.pos.z + d.vel.z * 0.06);
      spot.distance = Math.max(14, d.pos.y + 8);
      spot.intensity = 34 * (d.beamIntensity / 0.24);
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
