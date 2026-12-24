import * as THREE from 'three';
import type { AlienSpeciesId } from '../../types';
import type { TextureLibrary } from '../../graphics/textures';
import type { AlienVisualRig } from '../aliens';
import { createDrawUniforms } from '../alienDraw';
import type { FleshUniforms } from './flesh';

/** What a rooted body is told every frame; how it looks follows from that alone */
export interface RootedPose {
  /** Nests and stalks: 0 shut, 1 open. A lash: 0 in its hole, 1 up. */
  open: number;
  /** 0 alive, 1 fallen in and dry */
  dead: number;
  /** 0..1, and its colour: a hit, frost, sparks */
  flash: number;
  tint: number;
  /** 1 = as usual, lower while cold or stunned */
  pace: number;
  /** Where its target is in its own frame (it has been turned to face it already), metres */
  aim: THREE.Vector3;
  /** 0..1 through whatever it is doing: a throw, a blow. While it walks, how fast. */
  act: number;
  /** Which of its moves that is */
  move: 'rest' | 'throw' | 'raise' | 'slam' | 'down' | 'sweep' | 'call' | 'kneel' | 'walk' | 'reach' | 'carry' | 'put';
  /** Share of its health, 0..1 */
  health: number;
}

export const restPose = (): RootedPose => ({ open: 0, dead: 0, flash: 0, tint: 0xffffff, pace: 1, aim: new THREE.Vector3(0, 0, 8), act: 0, move: 'rest', health: 1 });

/** The body of something that has grown where it stands */
export interface RootedRig extends AlienVisualRig {
  pose(dt: number, p: RootedPose): void;
  /** Where something leaves it: the mouth of a nest, the bulb of a stalk, the tip of a lash. World space. */
  mouth(out: THREE.Vector3): THREE.Vector3;
}

/**
 * Rooted things are aliens to everybody who shoots at them, so their body has to pass for one. Nothing in it walks,
 * so all the limbs are missing.
 */
export function asAlienRig(species: AlienSpeciesId, root: THREE.Group, body: THREE.Group): AlienVisualRig {
  const own: THREE.Material[] = [];
  body.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.material) own.push(...[mesh.material].flat());
    if (mesh.customDepthMaterial) own.push(mesh.customDepthMaterial);
  });
  return {
    root,
    body,
    tailSegments: [],
    legs: [],
    arms: [],
    tentacles: [],
    pulsingParts: [],
    emissiveMats: [],
    statusMats: [],
    clonedMaterials: own,
    draw: createDrawUniforms(),
    species,
    baseY: 0,
    hitFlash: 0,
    deathTime: 0,
    deathVariant: 0,
    deathFlipSign: 1,
    deathDuration: 2,
    deathGroundY: 0,
    deathSupportPoints: [],
    deathSettled: true,
    attackPhase: 0,
  };
}

const tint = new THREE.Color();

/** What all of them have in common: time, light, hits, dying */
export function commonPose(u: FleshUniforms, dt: number, p: RootedPose): void {
  u.uTime.value += dt * p.pace;
  u.uFlash.value.copy(tint.setHex(p.tint)).multiplyScalar(p.flash);
  u.uWilt.value = p.dead;
}

export type RootedMaker = (tex: TextureLibrary) => RootedRig;
