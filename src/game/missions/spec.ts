import type { AlienSpeciesId, MapId, MissionId, SectorId, TowerType, WeaponId } from '../../types';
import type { SectorPlan } from '../sectorPlans';
import { SECTOR_TILE_SIZE, type SectorDef, type SectorPalette, finalizeSector, makeWaves } from '../sectors';
import type { MissionDef, Spot } from './types';

/** What differs from one mission to the next; the rest is the same for all places off the ship */
export interface MissionSpec {
  id: MissionId;
  mapId: MapId;
  /** 0 for the first mission */
  order: number;
  name: string;
  shortName: string;
  mapName: string;
  blurb: string;
  requires: SectorId;
  cols: number;
  rows: number;
  ceilingHeight: number;
  accent: string;
  palette: SectorPalette;
  scrap: { start: number; clear: number };
  preview: AlienSpeciesId[];
  start: { at: Spot; yaw: number };
  layout: SectorPlan['layout'];
  views?: SectorPlan['views'];
  mission: MissionDef;
}

const WEAPONS: WeaponId[] = ['pistol', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity'];
const TOWERS: TowerType[] = ['barricade', 'sentry', 'arc', 'cryo', 'rail', 'spikes', 'wall_blades', 'wall_flame', 'ceil_laser', 'ceil_crusher', 'mag_plate', 'tar', 'mine', 'wall_ram'];

/** Middle of the four tiles round a spot: where the bucket stands to begin with */
const under = ([c, r]: Spot): Spot[] => [[Math.round(c), Math.round(r)]];

export function defineMission(s: MissionSpec): SectorDef {
  return finalizeSector(
    {
      id: s.id,
      index: 8 + s.order,
      name: s.name,
      shortName: s.shortName,
      subtitle: s.mission.place,
      theme: s.id,
      cols: s.cols,
      rows: s.rows,
      tileSize: SECTOR_TILE_SIZE,
      ceilingHeight: s.ceilingHeight,
      accentColor: s.accent,
      isFinale: false,
      hasSpaceWindows: false,
      hasHullAliens: false,
      defaultUnlocked: false,
      requiresSectors: [s.requires],
      deckX: 0,
      deckY: 0,
      deckW: 0,
      deckH: 0,
      connections: [],
      openGates: [],
      startingScrapBonus: s.scrap.start,
      clearBonusScrap: s.scrap.clear,
      enemyPreview: s.preview,
      unlocksWeaponsOnEnter: WEAPONS,
      unlocksTowersOnEnter: TOWERS,
      palette: s.palette,
      props: [],
      mission: s.mission,
      waves: makeWaves(s.mission.stages.map((stage) => ({ title: stage.title, hpScale: stage.hp, speedScale: stage.speed ?? 1.1, bountyScale: stage.bounty ?? 0.5, gates: [], entries: [] }))),
    },
    {
      layout: s.layout,
      spawnTiles: [],
      coreTiles: under(s.mission.stages[0].camp),
      playerSpawnTile: s.start.at,
      playerStartYaw: s.start.yaw,
      skylights: [],
      views: s.views,
      windows: [],
      props: {},
      decor: [],
    },
    { id: s.mapId, name: s.mapName, blurb: s.blurb }
  );
}
