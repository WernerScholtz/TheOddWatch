import type { Vector3 } from 'three';
import type { SectorDungeonVisuals } from '../../world/sectorDungeon';
import type { AlienSpeciesId } from '../../types';
import type { AlienEntity } from '../combatTypes';
import type { CharacterId } from '../characters/roster';
import type { Cutscene } from '../cinematics';
import type { PatchId } from '../patchwork';
import type { MissionHost } from '../missions/host';
import type { SiegeDef, TownGate } from './types';

/** What a siege needs of the engine: most of it is what a mission needs as well */
export interface SiegeHost extends Omit<MissionHost, 'stage' | 'spawn' | 'mortar' | 'hurtBucket' | 'scareBucket' | 'lit'> {
  def: SiegeDef;
  dungeon: SectorDungeonVisuals;
  film(scene: Cutscene): void;
  /** A film is running */
  filming(): boolean;
  /** Makes the ground that of an act, with these doors shut. Whatever stood on ground that is gone is paid back in full. */
  lay(act: number, shut: TownGate[]): void;
  /** One more through a breach, on top of the wave. `tough`: how much of its usual strength it has. */
  send(species: AlienSpeciesId, gate: number, tough: number): AlienEntity;
  /** From now on the dead of this wave are worth so much of what they were */
  cheapen(share: number): void;
  /** Something that is rooted, at this place. It is there until it is told otherwise, and no wave waits for it. */
  grow(species: AlienSpeciesId, x: number, z: number): AlienEntity;
  /** Where whoever plays looks from, and which way */
  sight(): { from: Vector3; dir: Vector3 };
  /** Whoever is on shift */
  who(): CharacterId;
  /** The big repair of this map is done: every lantern burns until the first of them comes */
  mended(): boolean;
  /** Something for the quilt */
  sew(patch: PatchId): void;
  /** The map is held for good after this wave: not so in endless play */
  ends(): boolean;
  pay(scrap: number): void;
  /** Picks up what stands in the way of the wagon, and pays for it */
  makeWay(x: number, z: number, r: number): void;
  /** Nobody is on a break any more: whoever fell in is put down where it is safe */
  rescue(x: number, z: number): void;
  splash(x: number, y: number, z: number, size: number): void;
  slowMotion(seconds: number): void;
}
