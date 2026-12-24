import type * as THREE from 'three';
import type { AlienSpeciesId, WalkingId } from '../../types';
import type { SoundEngine } from '../../audio/sound';
import type { TextureLibrary } from '../../graphics/textures';
import type { SectorTerrain } from '../../world/terrain';
import type { AlienEntity, TowerEntity } from '../combatTypes';
import type { SectorDef } from '../sectors';

/** What a mission needs of the engine */
export interface MissionHost {
  tex: TextureLibrary;
  sound: SoundEngine;
  sector: SectorDef;
  terrain: SectorTerrain;
  parent: THREE.Object3D;
  aliens(): AlienEntity[];
  towers(): TowerEntity[];
  now(): number;
  /** Feet of whoever is on shift */
  player: THREE.Vector3;
  /** Lies on the ground, being started again */
  playerDown(): boolean;
  fighting(): boolean;
  /** A stage is being laid out: what is born from now on is as tough as it says. Returns how much more it can take than its species says */
  stage(n: number): number;
  spawn(species: AlienSpeciesId, x: number, z: number): AlienEntity;
  /** Falls over dead, without a reward */
  fell(a: AlienEntity): void;
  /** Something of a new body gives light, or its body is gone for good */
  lit(root: THREE.Object3D, on: boolean): void;
  /** Lobs acid from a point at another */
  mortar(from: THREE.Vector3, x: number, z: number, tower?: TowerEntity): void;
  hurtPlayer(amount: number, knockX: number, knockZ: number, up: number): void;
  hurtTower(t: TowerEntity, amount: number): void;
  /** Whoever is in the way of one of their own is thrown as well */
  throwAlien(a: AlienEntity, damage: number, dx: number, dz: number, out: number, up: number): void;
  stun(a: AlienEntity, seconds: number): void;
  explode(x: number, y: number, z: number, radius: number, damage: number, push: number): void;
  hurtBucket(amount: number): void;
  /** Costs him this share of all the courage he can have */
  scareBucket(share: number): void;
  /** The place to defend has moved, and with `floorChanged` the floor as well. `from`: where the aliens start now. World metres. */
  rethink(core: [number, number], floorChanged: boolean, from?: Array<[number, number]>): void;
  /** Which way a body on foot goes from here to the core */
  way(x: number, z: number): { dx: number; dz: number };
  burst(x: number, y: number, z: number, n: number, hex: string, speed: number): void;
  ring(x: number, y: number, z: number, r: number, hex: string, life: number): void;
  puff(x: number, y: number, z: number, n: number, hex: string, size: number, life: number): void;
  stain(x: number, z: number, hex: string, size: number): void;
  shake(amount: number, x: number, z: number): void;
  banner(text: string, hex: string): void;
  /** One of the lines each of the four has a version of; once in a mission */
  say(beat: string): void;
}

export type Litter = WalkingId[];
