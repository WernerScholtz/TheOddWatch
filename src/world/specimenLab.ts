import * as THREE from 'three';
import type { AlienAnimState, AlienSpeciesId } from '../types';
import type { TextureLibrary } from '../graphics/textures';
import { createAlienRig, updateAlienRigAnimation, type AlienVisualRig } from '../entities/aliens';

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

  constructor(tex: TextureLibrary) {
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

    // Wet reflective obsidian turntable pedestal
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.3, 0.55, 36),
      new THREE.MeshStandardMaterial({
        map: tex.gratedSteel.map,
        normalMap: tex.gratedSteel.normalMap,
        roughness: 0.22,
        metalness: 0.85,
      })
    );
    plinth.position.y = -0.275;
    plinth.receiveShadow = true;
    this.group.add(plinth);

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
      new THREE.TorusGeometry(3.75, 0.06, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x4effc6 })
    );
    this.ringMesh.rotation.x = Math.PI / 2;
    this.ringMesh.position.y = 0.02;
    this.group.add(this.ringMesh);

    // Studio Lighting Rig (tuned to make wet clearcoated chitin pop!)
    this.keyLight = new THREE.SpotLight(0xd9f2ff, 120, 32, Math.PI * 0.28, 0.45, 1.3);
    this.keyLight.position.set(5.5, 9.5, 6.5);
    this.keyLight.target.position.set(0, 1.8, 0);
    this.keyLight.castShadow = true;
    this.group.add(this.keyLight, this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x36e6ff, 3.2);
    this.rimLight.position.set(-6, 5, -7);
    this.group.add(this.rimLight);

    this.underLight = new THREE.PointLight(0x52ff88, 22, 14, 1.5);
    this.underLight.position.set(0, 0.6, 2.2);
    this.group.add(this.underLight);

    this.fillLight = new THREE.HemisphereLight(0x4a6b8a, 0x16121a, 0.85);
    this.group.add(this.fillLight);

    // Pre-build all 6 alien species rigs for instant zero-hitch switching!
    (['drone', 'stalker', 'squid', 'spitter', 'juggernaut', 'matriarch'] as AlienSpeciesId[]).forEach((sp) => {
      const rig = createAlienRig(sp, tex);
      rig.root.visible = sp === this.activeSpecies;
      this.group.add(rig.root);
      this.rigs.set(sp, rig);
    });

    this.applyLighting('biolab');
  }

  public setSpecies(species: AlienSpeciesId): void {
    this.activeSpecies = species;
    for (const [sp, rig] of this.rigs.entries()) {
      rig.root.visible = sp === species;
      rig.deathTime = 0;
    }
    this.orbitDist = species === 'matriarch' ? 9.8 : species === 'juggernaut' ? 7.6 : species === 'squid' ? 7.2 : species === 'drone' ? 4.4 : 6.0;
    this.orbitPitch = species === 'matriarch' ? 0.16 : 0.2;
  }

  public setAnimState(state: AlienAnimState): void {
    this.animState = state;
    const rig = this.rigs.get(this.activeSpecies);
    if (rig) rig.deathTime = 0;
  }

  public applyLighting(mode: 'biolab' | 'dungeon' | 'noir'): void {
    this.lightingMode = mode;
    const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
    if (mode === 'biolab') {
      this.keyLight.color.setHex(0xd8f3ff);
      this.keyLight.intensity = 125;
      this.rimLight.color.setHex(0x36e6ff);
      this.rimLight.intensity = 3.4;
      this.underLight.color.setHex(0x52ff88);
      this.underLight.intensity = 22;
      this.fillLight.intensity = 0.9;
      ringMat.color.setHex(0x4effc6);
    } else if (mode === 'dungeon') {
      this.keyLight.color.setHex(0xffb566);
      this.keyLight.intensity = 140;
      this.rimLight.color.setHex(0x2898ff);
      this.rimLight.intensity = 2.6;
      this.underLight.color.setHex(0xff5e22);
      this.underLight.intensity = 18;
      this.fillLight.intensity = 0.48;
      ringMat.color.setHex(0xffa438);
    } else {
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 65;
      this.rimLight.color.setHex(0xd058ff);
      this.rimLight.intensity = 5.4;
      this.underLight.color.setHex(0x1642ff);
      this.underLight.intensity = 14;
      this.fillLight.intensity = 0.2;
      ringMat.color.setHex(0xc864ff);
    }
  }

  public orbit(dx: number, dy: number): void {
    this.orbitAngle -= dx * 0.008;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.006, -0.1, 1.05);
  }

  public zoom(delta: number): void {
    this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + delta * 0.008, 2.8, 14);
  }

  public update(t: number, dt: number, camera: THREE.PerspectiveCamera, autoRotate: boolean): void {
    const rig = this.rigs.get(this.activeSpecies);
    if (!rig) return;
    if (autoRotate) {
      this.orbitAngle += dt * 0.28;
    }
    updateAlienRigAnimation(rig, t, this.animState, 0, this.animState === 'stun');

    const focusY =
      this.activeSpecies === 'matriarch'
        ? 2.8
        : this.activeSpecies === 'squid'
        ? 2.4
        : this.activeSpecies === 'juggernaut'
        ? 1.9
        : this.activeSpecies === 'drone'
        ? 0.55
        : 1.4;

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
