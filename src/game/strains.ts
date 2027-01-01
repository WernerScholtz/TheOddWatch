import * as THREE from 'three';
import { ownAlienMaterial, type AlienVisualRig } from '../entities/aliens';
import type { AlienSpeciesId, AlienStrain } from '../types';

export interface StrainDef {
  id: AlienStrain;
  name: string;
  tag: string;
  tint: number;
  hp: number;
  speed: number;
  bounty: number;
  scale: number;
  note: string;
  weakness: string;
}

export const STRAINS: Record<AlienStrain, StrainDef> = {
  volatile: {
    id: 'volatile',
    name: 'Volatile Drone',
    tag: 'Walking bomb',
    tint: 0xff9a1e,
    hp: 1.15,
    speed: 1.18,
    bounty: 1.4,
    scale: 1.14,
    note: 'Its back sac is packed with pressurized acid. Pop it in the middle of the swarm, not next to your turrets.',
    weakness: 'Pick it off at range. The blast hurts other aliens just as much as your defenses.',
  },
  ghost: {
    id: 'ghost',
    name: 'Ghost Stiltmoth',
    tag: 'Cloaked hunter',
    tint: 0x7fd8ff,
    hp: 0.9,
    speed: 1.08,
    bounty: 1.8,
    scale: 1,
    note: "Bends light around its hide. Sentries can't lock onto it, though it still shows up on the map.",
    weakness: 'Fire, frost, sealant, or any direct hit breaks its cloak briefly.',
  },
  alpha: {
    id: 'alpha',
    name: 'Alpha',
    tag: 'Pack leader',
    tint: 0xff2438,
    hp: 2.7,
    speed: 0.94,
    bounty: 3,
    scale: 1.3,
    note: 'Bigger, tougher, and it regenerates the second you stop shooting it.',
    weakness: 'Keep the pressure on. It only heals if nothing hits it for three seconds.',
  },
};

/** Which spawns of a wave are special: none early on, more variety deeper into the ship */
export function strainForSpawn(sector: number, wave: number, species: AlienSpeciesId, index: number): AlienStrain | null {
  const depth = sector * 5 + wave;
  if (species === 'drone' && depth >= 4 && index % 9 === 6) return 'volatile';
  if (species === 'stalker' && depth >= 7 && index % 5 === 3) return 'ghost';
  if (depth >= 8 && species !== 'drone' && species !== 'matriarch' && index % 11 === 7) return 'alpha';
  if (depth >= 9 && species === 'drone' && index % 23 === 17) return 'alpha';
  return null;
}

/** Repaints a freshly cloned rig; every material touched belongs to this one alien */
export function styleStrain(rig: AlienVisualRig, strain: AlienStrain): THREE.Material[] {
  const def = STRAINS[strain];
  const tint = new THREE.Color(def.tint);
  rig.size = (rig.size ?? 1) * def.scale;
  const owned = new Map<THREE.Material, THREE.Material>();
  const cloned = new Set(rig.clonedMaterials ?? []);
  if (strain === 'ghost') {
    // Every surface has to fade, so nothing may stay shared
    rig.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material)) return;
      let mat = m.material as THREE.Material;
      if (!cloned.has(mat)) {
        let c = owned.get(mat);
        if (!c) {
          c = ownAlienMaterial(rig, mat);
          owned.set(mat, c);
        }
        m.material = mat = c;
      }
      mat.transparent = true;
      const std = mat as THREE.MeshStandardMaterial;
      if (std.alphaTest > 0) {
        std.alphaTest = 0;
        std.depthWrite = false;
        mat.needsUpdate = true;
      }
      owned.set(mat, mat);
      m.castShadow = false;
    });
  }
  for (const e of rig.emissiveMats) {
    e.mat.emissive.lerp(tint, 0.9);
    e.mat.color.lerp(tint, 0.55);
    e.baseIntensity = Math.max(e.baseIntensity, 0.6) * (strain === 'volatile' ? 2.1 : 1.5);
  }
  for (const s of rig.statusMats) {
    s.baseColor.copy(tint);
    s.baseIntensity = strain === 'ghost' ? 0.05 : strain === 'alpha' ? 0.045 : 0.07;
    if (strain === 'alpha') s.mat.color.lerp(new THREE.Color(0x4a0a10), 0.5);
    if (strain === 'volatile') s.mat.color.lerp(new THREE.Color(0xb86a1c), 0.35);
  }
  if (rig.stiltmoth) {
    const sm = rig.stiltmoth;
    sm.wingForeMat.emissive.lerp(tint, 0.85);
    const hindStatus = rig.statusMats.find((s) => s.mat === sm.wingHindMat);
    if (strain === 'alpha') {
      // wingHindMat is in statusMats so its color is already lerped toward 0x4a0a10 by 0.5
      sm.wingForeMat.color.lerp(new THREE.Color(0x4a0a10), 0.5);
      sm.baseWingGlow = 0.38;
      if (hindStatus) hindStatus.baseIntensity = 0.012;
      // Preserve dark-obsidian vs blood-ash Death's-Head skull contrast on Alpha's vertex-colored fur!
      const furStatus = rig.statusMats.find((s) => s.mat.vertexColors);
      if (furStatus) {
        furStatus.mat.color.setHex(0xd4a2a4);
        furStatus.baseIntensity = 0.014;
      }
    } else if (strain === 'ghost') {
      sm.wingForeMat.color.lerp(tint, 0.30);
      sm.wingHindMat.color.lerp(tint, 0.30);
      sm.baseWingGlow = 0.28;
      if (hindStatus) hindStatus.baseIntensity = 0.02;
    }
  }
  return [...new Set(owned.values())];
}
