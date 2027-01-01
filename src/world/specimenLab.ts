import * as THREE from 'three';
import type { AlienAnimState, AlienSpeciesId } from '../types';
import type { TextureLibrary } from '../graphics/textures';
import { createAlienRig, triggerAlienDeathPose, updateAlienRigAnimation, type AlienVisualRig } from '../entities/aliens';
import { ALIEN_SPECIES } from '../game/data';
import { isRooted, rootedRig } from '../entities/hive';
import { type RootedPose, restPose } from '../entities/hive/rooted';

/** How a rooted specimen is shown: size on the turntable, where to look, how far away to stand */
const ROOTED_VIEW: Partial<Record<AlienSpeciesId, [number, number, number, number]>> = {
  brood: [1, 1.5, 9, 0.24],
  stalk: [0.8, 2.3, 10, 0.08],
  lash: [0.62, 1.7, 9.4, 0.12],
  auntie: [0.82, 1.7, 8.4, 0.08],
  // Half her size, or only her knees would fit in the room
  mother: [0.42, 2.9, 13, 0.1],
};

/** What it does over and over while `Attack` is on: move, seconds, and which way the Mother swings */
const ROUTINE: Partial<Record<AlienSpeciesId, Array<[RootedPose['move'], number, number]>>> = {
  brood: [['rest', 1.4, 0]],
  stalk: [['throw', 1.7, 0], ['rest', 0.8, 0]],
  lash: [['rest', 0.8, 0], ['raise', 0.9, 0], ['slam', 0.25, 0], ['down', 1.3, 0]],
  auntie: [['walk', 2.4, 0], ['reach', 2.6, 0], ['carry', 3.2, 0], ['put', 1.5, 0], ['rest', 1.2, 0]],
  mother: [['rest', 0.8, 0], ['raise', 1.15, 1], ['sweep', 0.42, 1], ['down', 1.4, 1], ['raise', 1.15, -1], ['slam', 0.2, -1], ['down', 1.6, -1], ['call', 3.4, 0], ['throw', 2, 0]],
};

/**
 * Isolated quarantine turntable gallery placed high above/far from the main dungeon
 * so players can orbit & inspect every hyper-realistic alien up close under
 * switchable dramatic studio lighting moods.
 */
export class SpecimenLab {
  public group = new THREE.Group();
  public origin = new THREE.Vector3(0, 0, -140);
  private rigs = new Map<AlienSpeciesId, AlienVisualRig>();
  public activeSpecies: AlienSpeciesId = 'stalker';
  public animState: AlienAnimState = 'walk';
  public lightingMode: 'biolab' | 'dungeon' | 'noir' = 'biolab';

  private keyLight: THREE.SpotLight;
  private rimLight: THREE.DirectionalLight;
  private underLight: THREE.PointLight;
  private fillLight: THREE.HemisphereLight;
  private ringMesh: THREE.Mesh;
  private orbitAngle = 0.48;
  private orbitPitch = 0.22;
  private orbitDist = 6.2;

  /** What a rooted specimen is doing, and for how long */
  private pose = restPose();
  private poseTime = 0;
  private poseStep = 0;

  constructor(private readonly tex: TextureLibrary) {
    this.group.position.copy(this.origin);

    // Dark cylindrical quarantine room backdrop
    const room = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 18, 36, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x090e16,
        roughness: 0.85,
        metalness: 0.2,
        side: THREE.BackSide,
      })
    );
    room.position.y = 7.5;
    this.group.add(room);

    // Sleek wet dark obsidian turntable pedestal (zero blocky diamond plate glare!)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.35, 0.55, 48),
      new THREE.MeshPhysicalMaterial({
        color: 0x0e131b,
        roughness: 0.28,
        metalness: 0.68,
        clearcoat: 0.85,
        clearcoatRoughness: 0.22,
      })
    );
    plinth.position.y = -0.275;
    plinth.receiveShadow = true;
    this.group.add(plinth);

    for (const r of [1.5, 2.6]) {
      const groove = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.015, 6, 48),
        new THREE.MeshBasicMaterial({ color: 0x35687a, transparent: true, opacity: 0.45 })
      );
      groove.rotation.x = Math.PI / 2;
      groove.position.y = 0.012;
      this.group.add(groove);
    }

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 36),
      new THREE.MeshStandardMaterial({
        map: tex.dungeonStone.map,
        roughnessMap: tex.dungeonStone.roughnessMap,
        roughness: 0.36,
        metalness: 0.32,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.55;
    floor.receiveShadow = true;
    this.group.add(floor);

    this.ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(3.78, 0.032, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x4effc6 })
    );
    this.ringMesh.rotation.x = Math.PI / 2;
    this.ringMesh.position.y = 0.016;
    this.group.add(this.ringMesh);

    // Calibrated Studio Lighting Rig (smooth cinematic highlights, zero blown white dots!)
    this.keyLight = new THREE.SpotLight(0xd9f2ff, 68, 32, Math.PI * 0.3, 0.65, 1.3);
    this.keyLight.position.set(5.5, 9.5, 6.5);
    this.keyLight.target.position.set(0, 1.8, 0);
    this.keyLight.castShadow = true;
    this.group.add(this.keyLight, this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x36e6ff, 2.2);
    this.rimLight.position.set(-6, 5, -7);
    this.group.add(this.rimLight);

    this.underLight = new THREE.PointLight(0x52ff88, 12, 14, 1.5);
    this.underLight.position.set(0, 0.8, 2.8);
    this.group.add(this.underLight);

    this.fillLight = new THREE.HemisphereLight(0x5a7ca0, 0x1a1520, 0.95);
    this.group.add(this.fillLight);

    // Pre-build all 6 alien species rigs for instant zero-hitch switching!
    (['drone', 'stalker', 'squid', 'spitter', 'juggernaut', 'matriarch'] as AlienSpeciesId[]).forEach((sp) => {
      const rig = createAlienRig(sp, tex);
      rig.root.visible = sp === this.activeSpecies;
      this.group.add(rig.root);
      this.rigs.set(sp, rig);
    });

    this.applyLighting('biolab');
    this.setActive(false);
  }

  public setActive(active: boolean): void {
    this.group.visible = active;
    this.keyLight.castShadow = active;
  }

  /** Rooted ones are built when somebody asks to see them: most players do not know yet that they exist */
  private grow(species: AlienSpeciesId): void {
    if (this.rigs.has(species)) return;
    const rig = createAlienRig(species, this.tex);
    rig.root.scale.setScalar(ROOTED_VIEW[species]?.[0] ?? 1);
    this.group.add(rig.root);
    this.rigs.set(species, rig);
  }

  public setSpecies(species: AlienSpeciesId): void {
    this.activeSpecies = species;
    this.grow(species);
    this.pose = restPose();
    this.poseTime = this.poseStep = 0;
    for (const [sp, rig] of this.rigs.entries()) {
      rig.root.visible = sp === species;
      rig.deathTime = 0;
      rig.deathSettled = false;
    }
    if (this.animState === 'die') {
      const rig = this.rigs.get(species);
      if (rig) triggerAlienDeathPose(rig);
    }
    this.orbitAngle = 0.62;
    this.orbitDist = species === 'matriarch' ? 10.6 : species === 'juggernaut' ? 8.2 : species === 'squid' ? 7.6 : species === 'drone' ? 4.4 : 6.2;
    this.orbitPitch = species === 'matriarch' ? 0.16 : 0.2;
    const view = ROOTED_VIEW[species];
    if (view) [, , this.orbitDist, this.orbitPitch] = view;
  }

  /** Runs `work` with just one specimen on the turntable, then puts the current one back */
  public withOnly(species: AlienSpeciesId, work: () => void): void {
    for (const [sp, rig] of this.rigs) rig.root.visible = sp === species;
    work();
    for (const [sp, rig] of this.rigs) rig.root.visible = sp === this.activeSpecies;
  }

  public setAnimState(state: AlienAnimState): void {
    this.animState = state;
    this.pose = restPose();
    this.poseTime = this.poseStep = 0;
    const rig = this.rigs.get(this.activeSpecies);
    if (rig) {
      if (state === 'die') {
        triggerAlienDeathPose(rig);
      } else {
        rig.deathTime = 0;
        rig.deathSettled = false;
      }
    }
  }

  public applyLighting(mode: 'biolab' | 'dungeon' | 'noir'): void {
    this.lightingMode = mode;
    const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
    if (mode === 'biolab') {
      this.keyLight.color.setHex(0xd8f3ff);
      this.keyLight.intensity = 68;
      this.rimLight.color.setHex(0x36e6ff);
      this.rimLight.intensity = 2.4;
      this.underLight.color.setHex(0x52ff88);
      this.underLight.intensity = 10;
      this.fillLight.intensity = 1.05;
      ringMat.color.setHex(0x4effc6);
    } else if (mode === 'dungeon') {
      this.keyLight.color.setHex(0xffb566);
      this.keyLight.intensity = 82;
      this.rimLight.color.setHex(0x2898ff);
      this.rimLight.intensity = 2.1;
      this.underLight.color.setHex(0xff5e22);
      this.underLight.intensity = 10;
      this.fillLight.intensity = 0.62;
      ringMat.color.setHex(0xffa438);
    } else {
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 42;
      this.rimLight.color.setHex(0xd058ff);
      this.rimLight.intensity = 3.8;
      this.underLight.color.setHex(0x1642ff);
      this.underLight.intensity = 9;
      this.fillLight.intensity = 0.28;
      ringMat.color.setHex(0xc864ff);
    }
  }

  public orbit(dx: number, dy: number): void {
    this.orbitAngle -= dx * 0.008;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.006, -0.1, 1.05);
  }

  public zoom(delta: number): void {
    this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + delta * 0.008, 2.8, 16);
  }

  /** Shows what it does when somebody comes near */
  private act(rig: AlienVisualRig, dt: number): void {
    const { pose: p, animState: state } = this;
    this.poseTime += dt;
    const auntie = this.activeSpecies === 'auntie';
    p.open = auntie ? THREE.MathUtils.clamp(p.open + (state === 'die' ? -dt / 2.2 : dt / 1.4), 0, 1) : state === 'idle' || state === 'die' ? 0 : 1;
    p.pace = state === 'stun' ? 0.08 : 1;
    p.tint = state === 'stun' ? 0x7fd8ff : 0xffe2c0;
    p.flash = state === 'stun' ? 0.25 + 0.25 * Math.random() : state === 'hit' ? 0.5 * Math.max(0, 1 - (this.poseTime % 0.7) * 6) : 0;
    // Neither of these two dies. One listens, the other goes home.
    const spared = auntie || this.activeSpecies === 'mother';
    p.move = spared && !auntie && state === 'die' ? 'kneel' : auntie && state === 'walk' ? 'walk' : 'rest';
    p.act = p.move === 'walk' ? 1 : 0;
    p.dead = state === 'die' && !spared ? Math.min(1, p.dead + dt / 1.1) : 0;
    p.health = state === 'die' && !spared ? 0 : 1;
    const steps = state === 'attack' ? ROUTINE[this.activeSpecies] : undefined;
    if (steps) {
      const [move, seconds, side] = steps[this.poseStep % steps.length];
      p.move = move;
      p.act = Math.min(1, this.poseTime / seconds);
      p.aim.y = side;
      if (this.activeSpecies === 'brood') p.open = this.poseStep % 2;
      if (this.poseTime >= seconds) {
        this.poseStep++;
        this.poseTime = 0;
      }
    }
    rootedRig(rig).pose(dt, p);
  }

  public update(t: number, dt: number, camera: THREE.PerspectiveCamera, autoRotate: boolean): void {
    const rig = this.rigs.get(this.activeSpecies);
    if (!rig) return;
    if (autoRotate) {
      this.orbitAngle += dt * 0.28;
    }
    if (isRooted(this.activeSpecies)) this.act(rig, dt);
    else updateAlienRigAnimation(rig, t, this.animState, 0, this.animState === 'stun', dt, { treadmill: ALIEN_SPECIES[this.activeSpecies].speed });

    const focusY =
      ROOTED_VIEW[this.activeSpecies]?.[1] ??
      (this.activeSpecies === 'matriarch'
        ? 2.8
        : this.activeSpecies === 'squid'
        ? 2.4
        : this.activeSpecies === 'juggernaut'
        ? 1.9
        : this.activeSpecies === 'drone'
        ? 0.55
        : 1.4);

    const fx = this.origin.x;
    const fy = this.origin.y + focusY;
    const fz = this.origin.z;

    const cx = fx + Math.sin(this.orbitAngle) * Math.cos(this.orbitPitch) * this.orbitDist;
    const cy = fy + Math.sin(this.orbitPitch) * this.orbitDist;
    const cz = fz + Math.cos(this.orbitAngle) * Math.cos(this.orbitPitch) * this.orbitDist;
    camera.position.set(cx, cy, cz);
    camera.lookAt(fx, fy, fz);
  }
}
