import type {
  AlienSpeciesId,
  InteractivePropKind,
  MapId,
  SectorId,
  SectorTheme,
  ShipSectorId,
  TileZone,
  TowerType,
  WeaponId,
} from '../types';
import type { MissionDef } from './missions/types';
import type { SiegeDef } from './siege/types';
import { rasterizeLayout, type SectorLayout } from '../world/terrainShapes';
import { SECTOR_PLANS, type DecorPlacement, type SectorPlan } from './sectorPlans';

export const SECTOR_TILE_SIZE = 3.2;
// Legacy Sector 09 (36x18 @ 3.2m) baseline for honest area multiplier reporting
export const ORIGINAL_MAP_BBOX_SQM = 36 * 18 * SECTOR_TILE_SIZE * SECTOR_TILE_SIZE; // 6,635.52 m²
export const ORIGINAL_MAP_WALKABLE_SQM = 450 * SECTOR_TILE_SIZE * SECTOR_TILE_SIZE; // 4,608.00 m²

export interface SectorWaveEntry {
  species: AlienSpeciesId;
  count: number;
  interval: number;
  delay: number;
  /** Breaches only this group comes through; without it the group is dealt out over the gates of the wave */
  gates?: number[];
}

export interface SectorWaveDef {
  number: number; // 1-indexed inside this sector
  title: string;
  hpScale?: number;
  speedScale?: number;
  bountyScale?: number;
  /** Which breaches this wave comes through, by number (see `spawnGates.ts`) */
  gates: number[];
  entries: SectorWaveEntry[];
}

export interface WindowWallSpan {
  id: string;
  side: 'north' | 'south' | 'east' | 'west';
  /** Tile range along the wall axis (inclusive) */
  start: number;
  end: number;
  /** Offset row/col of the inner floor tile bordering this viewport */
  edgeIndex: number;
  /** How many tiles the (curved) hull may stray from `edgeIndex` and still be glazed */
  depth: number;
  /** Height of the panoramic window opening in meters */
  windowBottomY: number;
  windowTopY: number;
  /** True for towering curved/angled cathedral glass bays */
  isPanoramicHero?: boolean;
}

export interface SectorPropPlacement {
  id: string;
  kind: InteractivePropKind;
  label: string;
  description: string;
  col: number;
  row: number;
  targetCol: number;
  targetRow: number;
  effectRadius: number;
  cooldown: number;
  activeDuration: number;
  accentColor: string;
}

export interface SectorPalette {
  floorPrimary: number;
  floorSecondary: number;
  bridgeTint: number;
  conduitAccent: number;
  wallTint: number;
  ceilingTint: number;
  lightPrimary: number;
  lightSecondary: number;
  lightAccent: number;
  fogColor: number;
  fogDensity: number;
  spacePalette: 'nebula_blue' | 'cryo_cyan' | 'amber_dust' | 'bio_emerald' | 'violet_void' | 'starlight_gold';
}

/** Another way to the core, for aliens that would rather not take the shortest one */
export interface MapLane {
  name: string;
  /** Middle line in tiles, and how far to each side it reaches */
  points: Array<[number, number]>;
  width: number;
}

/**
 * One playable map. `id` is the sector it belongs to, which decides its look, its story, its gear and its
 * place in the campaign. `mapId` tells the maps of a sector apart; see `maps/index.ts`.
 */
export interface SectorDef {
  id: SectorId;
  mapId: MapId;
  /** Short name in the map chooser, and one line about how it plays */
  mapName: string;
  mapBlurb: string;
  /** Hidden from the deck plan, but still there for the console and old saves */
  retired: boolean;
  /** Routes that some aliens prefer; empty on a map with a single road */
  lanes: MapLane[];
  index: number; // 0..7
  name: string;
  shortName: string;
  subtitle: string;
  theme: SectorTheme;
  cols: number;
  rows: number;
  tileSize: number;
  ceilingHeight: number;
  accentColor: string;
  isFinale: boolean;
  hasSpaceWindows: boolean;
  hasHullAliens: boolean;
  defaultUnlocked: boolean;
  requiresSectors: SectorId[];
  /** Ship holographic deckplan coordinates (0..100 normalized viewport) */
  deckX: number;
  deckY: number;
  deckW: number;
  deckH: number;
  connections: SectorId[];
  /** Neighbouring tiles share a breach; the order numbers the breaches 1, 2, 3... */
  spawnTiles: Array<[number, number]>;
  /** Breaches that are already open when the player arrives */
  openGates: number[];
  coreTiles: Array<[number, number]>;
  playerSpawnTile: [number, number];
  playerStartYaw: number; // radians
  startingScrapBonus: number;
  clearBonusScrap: number;
  enemyPreview: AlienSpeciesId[];
  unlocksWeaponsOnEnter: WeaponId[];
  unlocksTowersOnEnter: TowerType[];
  palette: SectorPalette;
  /** Off the ship: what there is to do instead of holding on; see `missions/` */
  mission?: MissionDef;
  /** A map that is held act by act; see `siege/` */
  siege?: SiegeDef;
  /** Exact vector floor plan with elevation; see `world/terrain.ts` */
  layout: SectorLayout;
  decor: DecorPlacement[];
  /** Tile-resolution summary of `layout` */
  grid: TileZone[][];
  pillars: Array<[number, number]>;
  skylights: Array<{ col: number; row: number; radius: number }>;
  /** Places no weapon gantry may cross: tiles, radius in metres */
  views?: Array<{ col: number; row: number; radius: number }>;
  windowWalls: WindowWallSpan[];
  props: SectorPropPlacement[];
  waves: SectorWaveDef[];
  walkableTiles: number;
  walkableSqm: number;
  bboxSqm: number;
}

export function sectorGridToWorld(sector: Pick<SectorDef, 'cols' | 'rows' | 'tileSize'>, col: number, row: number): [number, number] {
  return [
    (col - (sector.cols - 1) / 2) * sector.tileSize,
    (row - (sector.rows - 1) / 2) * sector.tileSize,
  ];
}

export function sectorWorldToGrid(sector: Pick<SectorDef, 'cols' | 'rows' | 'tileSize'>, x: number, z: number): [number, number] {
  const col = Math.round(x / sector.tileSize + (sector.cols - 1) / 2);
  const row = Math.round(z / sector.tileSize + (sector.rows - 1) / 2);
  return [col, row];
}

function countWalkableTiles(grid: TileZone[][]): number {
  let count = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const z = grid[r][c];
      if (z !== 'void' && z !== 'pillar') count++;
    }
  }
  return count;
}

// ============================================================================
// Sector Wave Generators (5-7 escalating waves per room = 46 waves total!)
// ============================================================================

export interface WaveSpec {
  title: string;
  hpScale?: number;
  speedScale?: number;
  bountyScale?: number;
  gates: number[];
  entries: SectorWaveEntry[];
}

export function makeWaves(specs: WaveSpec[]): SectorWaveDef[] {
  return specs.map((s, i) => ({
    number: i + 1,
    title: s.title,
    hpScale: s.hpScale ?? 1,
    speedScale: s.speedScale ?? 1,
    bountyScale: s.bountyScale ?? 1,
    gates: s.gates,
    entries: s.entries,
  }));
}

type PlannedFields =
  | 'mapId'
  | 'mapName'
  | 'mapBlurb'
  | 'retired'
  | 'lanes'
  | 'layout'
  | 'decor'
  | 'grid'
  | 'pillars'
  | 'spawnTiles'
  | 'coreTiles'
  | 'playerSpawnTile'
  | 'playerStartYaw'
  | 'skylights'
  | 'views'
  | 'windowWalls'
  | 'props'
  | 'walkableTiles'
  | 'walkableSqm'
  | 'bboxSqm';

export interface SectorBase extends Omit<SectorDef, PlannedFields> {
  props: Array<Omit<SectorPropPlacement, 'col' | 'row' | 'targetCol' | 'targetRow'>>;
  /** Only for maps that keep them outside their plan */
  lanes?: MapLane[];
}

const FIRST_MAPS: Record<ShipSectorId, [string, string]> = {
  airlock: ['Freight yard', 'Two docks, a gallery and a tunnel, one sorting lane.'],
  cryo: ['Sleeper hall', 'Pods in rows, a frozen canal and three ways round it.'],
  smelter: ['Casting floor', 'Decks over the lava, joined by bridges.'],
  hydroponics: ['Garden deck', 'Ponds, planters and paths that keep crossing.'],
  commons: ['Amphitheatre', 'A round stage with the core behind it.'],
  bridge: ['Command deck', 'Consoles in tiers under a wall of stars.'],
  xenocrypt: ['The vault', 'A sealed ring round something that should have stayed sealed.'],
  atrium: ['Grand atrium', 'Four gates, one heart, fifty metres of air.'],
};

/** Joins a sector's rules & palette with a floor plan */
export function finalizeSector(
  base: SectorBase,
  plan: SectorPlan = SECTOR_PLANS[base.id as ShipSectorId],
  map: { id: MapId; name: string; blurb: string; retired?: boolean } = { id: base.id as ShipSectorId, name: FIRST_MAPS[base.id as ShipSectorId][0], blurb: FIRST_MAPS[base.id as ShipSectorId][1] }
): SectorDef {
  const grid = rasterizeLayout(plan.layout, base.cols, base.rows);
  const walkableTiles = countWalkableTiles(grid);
  const tileArea = base.tileSize * base.tileSize;
  return {
    ...base,
    mapId: map.id,
    mapName: map.name,
    mapBlurb: map.blurb,
    retired: map.retired ?? false,
    lanes: base.lanes ?? plan.lanes ?? [],
    layout: plan.layout,
    decor: plan.decor,
    grid,
    pillars: [],
    spawnTiles: plan.spawnTiles,
    coreTiles: plan.coreTiles,
    playerSpawnTile: plan.playerSpawnTile,
    playerStartYaw: plan.playerStartYaw,
    skylights: plan.skylights,
    views: plan.views,
    windowWalls: plan.windows.map((w, i) => ({
      id: `${map.id}_win_${i}`,
      side: w.side,
      start: w.start,
      end: w.end,
      edgeIndex: w.edge,
      depth: w.depth ?? 3,
      windowBottomY: w.bottomY,
      windowTopY: Math.min(w.topY, base.ceilingHeight - 1.2),
      isPanoramicHero: w.hero,
    })),
    props: base.props.map((p) => {
      const { at, target } = plan.props[p.id];
      return { ...p, col: at[0], row: at[1], targetCol: target[0], targetRow: target[1] };
    }),
    walkableTiles,
    walkableSqm: Math.round(walkableTiles * tileArea),
    bboxSqm: Math.round(base.cols * base.rows * tileArea),
  };
}

/** The sectors in campaign order, each with its original map. All maps, and which one is played first: `maps/index.ts`. */
export const SECTORS: SectorDef[] = [
  // ================= SECTOR 1: CARGO AIRLOCK & DOCKING BAY (5 waves) =================
  finalizeSector(
    {
      id: 'airlock',
      index: 0,
      name: 'Cargo Airlock & Docking Bay',
      shortName: 'Cargo Airlock',
      subtitle: 'Wing 01 // Breach Deck & Freight Yard',
      theme: 'airlock',
      cols: 72,
      rows: 54,
      tileSize: SECTOR_TILE_SIZE,
      ceilingHeight: 16.0,
      accentColor: '#ffaa3b',
      isFinale: false,
      hasSpaceWindows: true,
      hasHullAliens: true,
      defaultUnlocked: true,
      requiresSectors: [],
      deckX: 8,
      deckY: 36,
      deckW: 16,
      deckH: 24,
      connections: ['cryo', 'smelter', 'atrium'],
      startingScrapBonus: 0,
      clearBonusScrap: 450,
      enemyPreview: ['drone', 'stalker', 'squid'],
      unlocksWeaponsOnEnter: ['pistol'],
      unlocksTowersOnEnter: ['barricade', 'sentry', 'spikes'],
      palette: {
        floorPrimary: 0x8ea08e,
        floorSecondary: 0x7c8e9e,
        bridgeTint: 0x9aaec2,
        conduitAccent: 0xffaa3b,
        wallTint: 0x6f7b8a,
        ceilingTint: 0xbac4d0,
        lightPrimary: 0xffbe68,
        lightSecondary: 0x5be8ff,
        lightAccent: 0x62ff82,
        fogColor: 0x060b12,
        fogDensity: 0.0028,
        spacePalette: 'amber_dust',
      },
      props: [
        {
          id: 'al_vent',
          kind: 'airlock_vent',
          label: 'VENT AIRLOCK',
          description: 'Decompresses the west breach bays, yanking small/medium aliens backward.',
          effectRadius: 24,
          cooldown: 18,
          activeDuration: 4.5,
          accentColor: '#ff6b4a',
        },
        {
          id: 'al_cargo',
          kind: 'cargo_drop',
          label: 'DROP FREIGHT CRATE',
          description: 'Releases an overhead shipping crate onto the main sorting lane.',
          effectRadius: 10.5,
          cooldown: 20,
          activeDuration: 1.8,
          accentColor: '#ffaa3b',
        },
        {
          id: 'al_repair',
          kind: 'repair_terminal',
          label: 'OVERCHARGE RIGS',
          description: 'Patches chassis & nearby barricades, supercharging turrets (+35% ROF).',
          effectRadius: 30,
          cooldown: 22,
          activeDuration: 8.0,
          accentColor: '#ffd166',
        },
      ],
      // Gates: 1 north dock (gallery), 2 south dock (service tunnel). The opening shows gate 1 being torn open.
      openGates: [1],
      waves: makeWaves([
        {
          title: 'First Hull Breach',
          gates: [1],
          hpScale: 0.9,
          entries: [
            { species: 'drone', count: 16, interval: 0.65, delay: 0 },
            { species: 'drone', count: 12, interval: 0.55, delay: 14 },
          ],
        },
        {
          title: 'Docking Bay Skirmish',
          gates: [2],
          hpScale: 1,
          entries: [
            { species: 'drone', count: 20, interval: 0.55, delay: 0 },
            { species: 'stalker', count: 5, interval: 1.8, delay: 6 },
            { species: 'drone', count: 14, interval: 0.5, delay: 18 },
          ],
        },
        {
          title: 'Freight Bridge Swarm',
          gates: [1, 2],
          hpScale: 1.08,
          entries: [
            { species: 'drone', count: 22, interval: 0.48, delay: 0 },
            { species: 'stalker', count: 8, interval: 1.4, delay: 5 },
            { species: 'squid', count: 3, interval: 3.0, delay: 12 },
          ],
        },
        {
          title: 'Shadowed Pallets',
          gates: [1],
          hpScale: 1.15,
          entries: [
            { species: 'stalker', count: 10, interval: 1.15, delay: 0 },
            { species: 'drone', count: 28, interval: 0.42, delay: 4 },
            { species: 'squid', count: 5, interval: 2.2, delay: 10 },
            { species: 'spitter', count: 3, interval: 2.8, delay: 16 },
          ],
        },
        {
          title: 'Airlock Holdout',
          gates: [1, 2],
          hpScale: 1.25,
          bountyScale: 1.09,
          entries: [
            { species: 'drone', count: 32, interval: 0.36, delay: 0 },
            { species: 'stalker', count: 12, interval: 1.0, delay: 4 },
            { species: 'spitter', count: 5, interval: 2.2, delay: 9 },
            { species: 'squid', count: 6, interval: 1.9, delay: 12 },
            { species: 'juggernaut', count: 2, interval: 5.5, delay: 18 },
          ],
        },
      ]),
    }
  ),

  // ================= SECTOR 2: CRYO FOUNDRY & SLEEPER MED-BAY (5 waves) =================
  finalizeSector(
    {
      id: 'cryo',
      index: 1,
      name: 'Cryo Foundry & Sleeper Med-Bay',
      shortName: 'Cryo Med-Bay',
      subtitle: 'Wing 02 // 40,000 Sleeper Containment',
      theme: 'cryo',
      cols: 72,
      rows: 54,
      tileSize: SECTOR_TILE_SIZE,
      ceilingHeight: 18.0,
      accentColor: '#72e8ff',
      isFinale: false,
      hasSpaceWindows: true,
      hasHullAliens: true,
      defaultUnlocked: false,
      requiresSectors: ['airlock'],
      deckX: 25,
      deckY: 12,
      deckW: 16,
      deckH: 20,
      connections: ['airlock', 'hydroponics', 'atrium'],
      startingScrapBonus: 550,
      clearBonusScrap: 600,
      enemyPreview: ['stalker', 'squid', 'drone', 'spitter'],
      unlocksWeaponsOnEnter: ['shotgun'],
      unlocksTowersOnEnter: ['mag_plate', 'cryo', 'wall_blades', 'tar'],
      palette: {
        floorPrimary: 0x9bd6ff,
        floorSecondary: 0x7cb8e0,
        bridgeTint: 0xaad8ee,
        conduitAccent: 0x56f0ff,
        wallTint: 0x7ca2be,
        ceilingTint: 0xc2d8e8,
        lightPrimary: 0x5ae2ff,
        lightSecondary: 0xc8f4ff,
        lightAccent: 0x3b8cff,
        fogColor: 0x050e1a,
        fogDensity: 0.0026,
        spacePalette: 'cryo_cyan',
      },
      props: [
        {
          id: 'cr_valve',
          kind: 'cryo_valve',
          label: 'BURST COOLANT VALVE',
          description: 'Floods the central Med-Bay with liquid-nitrogen mist, flash-freezing swarms.',
          effectRadius: 20,
          cooldown: 16,
          activeDuration: 5.0,
          accentColor: '#66f0ff',
        },
        {
          id: 'cr_decoy',
          kind: 'holo_decoy',
          label: 'COFFEE DECOY',
          description: 'Broadcasts "FREE COFFEE IN SEC B" lure dragging Stiltmoths off sleeper lanes.',
          effectRadius: 22,
          cooldown: 18,
          activeDuration: 6.0,
          accentColor: '#56e8ff',
        },
        {
          id: 'cr_repair',
          kind: 'repair_terminal',
          label: 'MED-BAY OVERCHARGE',
          description: 'Repairs Patch & nearby barricades, boosting turrets (+35% ROF).',
          effectRadius: 30,
          cooldown: 22,
          activeDuration: 8.0,
          accentColor: '#ffd166',
        },
      ],
      // Gates: 1 north lobby (sleeper arc), 2 south lobby (roofed arc), 3 the quay in the middle, straight over the frozen lake.
      openGates: [],
      waves: makeWaves([
        {
          title: 'Cracked Pod',
          gates: [1],
          hpScale: 1.24,
          bountyScale: 0.95,
          entries: [
            { species: 'stalker', count: 8, interval: 1.4, delay: 0 },
            { species: 'drone', count: 22, interval: 0.45, delay: 3 },
          ],
        },
        {
          title: 'Frost Corridor Flank',
          gates: [2],
          hpScale: 1.35,
          bountyScale: 0.95,
          entries: [
            { species: 'stalker', count: 12, interval: 1.15, delay: 0 },
            { species: 'squid', count: 6, interval: 2.0, delay: 4 },
            { species: 'drone', count: 24, interval: 0.42, delay: 10 },
          ],
        },
        {
          title: 'Sleeper Vault Siege',
          gates: [1, 2],
          hpScale: 1.46,
          bountyScale: 0.95,
          entries: [
            { species: 'spitter', count: 7, interval: 1.8, delay: 0 },
            { species: 'stalker', count: 14, interval: 1.0, delay: 4 },
            { species: 'juggernaut', count: 2, interval: 6.0, delay: 12 },
            { species: 'squid', count: 7, interval: 1.8, delay: 15 },
          ],
        },
        {
          title: 'Absolute Zero Panic',
          gates: [2, 3],
          hpScale: 1.57,
          bountyScale: 0.95,
          entries: [
            { species: 'drone', count: 36, interval: 0.32, delay: 0 },
            { species: 'stalker', count: 16, interval: 0.85, delay: 3 },
            { species: 'spitter', count: 8, interval: 1.5, delay: 8 },
            { species: 'juggernaut', count: 3, interval: 4.5, delay: 14 },
          ],
        },
        {
          title: 'Med-Bay Lockdown',
          gates: [1, 2, 3],
          hpScale: 1.67,
          bountyScale: 1.06,
          entries: [
            { species: 'stalker', count: 18, interval: 0.8, delay: 0 },
            { species: 'squid', count: 10, interval: 1.4, delay: 3 },
            { species: 'spitter', count: 9, interval: 1.4, delay: 7 },
            { species: 'juggernaut', count: 4, interval: 4.0, delay: 12 },
            { species: 'drone', count: 36, interval: 0.3, delay: 18 },
          ],
        },
      ]),
    }
  ),

  // ================= SECTOR 3: MAGMA SMELTER & FURNACE VAULT (5 waves) =================
  finalizeSector(
    {
      id: 'smelter',
      index: 2,
      name: 'Magma Smelter & Furnace Vault',
      shortName: 'Magma Smelter',
      subtitle: 'Wing 03 // Engineering Slag Crucible',
      theme: 'smelter',
      cols: 72,
      rows: 54,
      tileSize: SECTOR_TILE_SIZE,
      ceilingHeight: 22.0,
      accentColor: '#ff7224',
      isFinale: false,
      hasSpaceWindows: true,
      hasHullAliens: true,
      defaultUnlocked: false,
      requiresSectors: ['airlock'],
      deckX: 25,
      deckY: 68,
      deckW: 16,
      deckH: 20,
      connections: ['airlock', 'commons', 'atrium'],
      startingScrapBonus: 650,
      clearBonusScrap: 750,
      enemyPreview: ['spitter', 'juggernaut', 'stalker', 'drone'],
      unlocksWeaponsOnEnter: ['plasma'],
      unlocksTowersOnEnter: ['arc', 'wall_flame', 'mine'],
      palette: {
        floorPrimary: 0xb88464,
        floorSecondary: 0x8f6048,
        bridgeTint: 0x7e7674,
        conduitAccent: 0xff6e24,
        wallTint: 0x6e5a50,
        ceilingTint: 0x907c70,
        lightPrimary: 0xff7828,
        lightSecondary: 0xffbe54,
        lightAccent: 0xff3b18,
        fogColor: 0x120804,
        fogDensity: 0.0028,
        spacePalette: 'amber_dust',
      },
      props: [
        {
          id: 'sm_drop',
          kind: 'cargo_drop',
          label: 'DROP SLAG INGOT',
          description: 'Crashes a molten steel ingot across the central crucible bridge.',
          effectRadius: 11.5,
          cooldown: 19,
          activeDuration: 1.8,
          accentColor: '#ff7224',
        },
        {
          id: 'sm_shutter',
          kind: 'blast_shutter',
          label: 'SEAL FURNACE GATE',
          description: 'Closes an armored furnace lane temporarily, rerouting ground packs.',
          effectRadius: 8,
          cooldown: 26,
          activeDuration: 14,
          accentColor: '#ff4f5e',
        },
        {
          id: 'sm_repair',
          kind: 'repair_terminal',
          label: 'THERMAL OVERCHARGE',
          description: 'Patches chassis & nearby barricades, supercharging turrets (+35% ROF).',
          effectRadius: 32,
          cooldown: 22,
          activeDuration: 8.0,
          accentColor: '#ffd166',
        },
      ],
      // Gates: 1 middle alley (the broad span), 2 north crossing, 3 south slag tunnel.
      openGates: [],
      waves: makeWaves([
        {
          title: 'Caustic Ignition',
          gates: [1],
          hpScale: 1.67,
          bountyScale: 0.85,
          entries: [
            { species: 'spitter', count: 8, interval: 1.6, delay: 0 },
            { species: 'drone', count: 28, interval: 0.4, delay: 3 },
          ],
        },
        {
          title: 'Slag Bridge Artillery',
          gates: [2],
          hpScale: 1.8,
          bountyScale: 0.85,
          entries: [
            { species: 'spitter', count: 12, interval: 1.35, delay: 0 },
            { species: 'juggernaut', count: 3, interval: 4.5, delay: 5 },
            { species: 'stalker', count: 12, interval: 1.0, delay: 8 },
          ],
        },
        {
          title: 'Crucible Stampede',
          gates: [1, 3],
          hpScale: 1.99,
          bountyScale: 0.85,
          entries: [
            { species: 'juggernaut', count: 5, interval: 3.8, delay: 0 },
            { species: 'drone', count: 36, interval: 0.32, delay: 4 },
            { species: 'spitter', count: 10, interval: 1.4, delay: 10 },
            { species: 'squid', count: 8, interval: 1.6, delay: 14 },
          ],
        },
        {
          title: 'Smelter Meltdown',
          gates: [2, 3],
          hpScale: 2.17,
          bountyScale: 0.85,
          entries: [
            { species: 'spitter', count: 15, interval: 1.15, delay: 0 },
            { species: 'stalker', count: 18, interval: 0.78, delay: 4 },
            { species: 'juggernaut', count: 6, interval: 3.5, delay: 9 },
            { species: 'squid', count: 9, interval: 1.5, delay: 14 },
          ],
        },
        {
          title: 'Furnace Heart Siege',
          gates: [1, 2, 3],
          hpScale: 2.35,
          bountyScale: 0.98,
          entries: [
            { species: 'juggernaut', count: 8, interval: 3.2, delay: 0 },
            { species: 'spitter', count: 16, interval: 1.1, delay: 4 },
            { species: 'drone', count: 44, interval: 0.28, delay: 8 },
            { species: 'stalker', count: 18, interval: 0.75, delay: 14 },
            { species: 'squid', count: 10, interval: 1.4, delay: 18 },
          ],
        },
      ]),
    }
  ),

  // ================= SECTOR 4: BIO-HYDROPONICS CONSERVATORY (6 waves) =================
  finalizeSector(
    {
      id: 'hydroponics',
      index: 3,
      name: 'Bio-Hydroponics Conservatory',
      shortName: 'Hydroponics',
      subtitle: 'Wing 04 // Overgrown Starlight Biodome',
      theme: 'hydroponics',
      cols: 72,
      rows: 54,
      tileSize: SECTOR_TILE_SIZE,
      ceilingHeight: 28.0,
      accentColor: '#4effb0',
      isFinale: false,
      hasSpaceWindows: true,
      hasHullAliens: true,
      defaultUnlocked: false,
      requiresSectors: ['cryo'],
      deckX: 43,
      deckY: 6,
      deckW: 16,
      deckH: 18,
      connections: ['cryo', 'bridge', 'atrium'],
      startingScrapBonus: 800,
      clearBonusScrap: 900,
      enemyPreview: ['squid', 'stalker', 'spitter', 'juggernaut'],
      unlocksWeaponsOnEnter: ['laser'],
      unlocksTowersOnEnter: ['ceil_laser', 'wall_ram'],
      palette: {
        floorPrimary: 0x5da882,
        floorSecondary: 0x458068,
        bridgeTint: 0x8eaeb4,
        conduitAccent: 0x4effb8,
        wallTint: 0x487066,
        ceilingTint: 0x88b4a8,
        lightPrimary: 0x5cffb8,
        lightSecondary: 0x70e8ff,
        lightAccent: 0xaaff55,
        fogColor: 0x041210,
        fogDensity: 0.0022,
        spacePalette: 'bio_emerald',
      },
      props: [
        {
          id: 'hy_cryo',
          kind: 'cryo_valve',
          label: 'MIST COOLANT BURST',
          description: 'Releases sub-zero greenhouse mist slowing airborne squids & ground crawlers.',
          effectRadius: 24,
          cooldown: 16,
          activeDuration: 5.5,
          accentColor: '#66f0ff',
        },
        {
          id: 'hy_decoy',
          kind: 'holo_decoy',
          label: 'POLLEN LURE BEACON',
          description: 'Draws Stiltmoths & Mind-Squids into the central biodome killzone.',
          effectRadius: 24,
          cooldown: 18,
          activeDuration: 6.5,
          accentColor: '#4effb0',
        },
        {
          id: 'hy_repair',
          kind: 'repair_terminal',
          label: 'SOLAR OVERCHARGE',
          description: 'Overcharges every turret around the Conservatory Sanctum (+35% ROF).',
          effectRadius: 34,
          cooldown: 22,
          activeDuration: 8.5,
          accentColor: '#ffd166',
        },
      ],
      // Gates: 1 north-west glade, 2 south-west glade, 3 and 4 the short root tunnels north and south.
      openGates: [],
      waves: makeWaves([
        {
          title: 'Canopy Descent',
          gates: [1],
          hpScale: 2.58,
          bountyScale: 0.72,
          entries: [
            { species: 'squid', count: 10, interval: 1.35, delay: 0 },
            { species: 'drone', count: 32, interval: 0.35, delay: 3 },
          ],
        },
        {
          title: 'Overgrown Flankers',
          gates: [1, 2],
          hpScale: 2.81,
          bountyScale: 0.72,
          entries: [
            { species: 'squid', count: 12, interval: 1.25, delay: 0 },
            { species: 'stalker', count: 18, interval: 0.78, delay: 4 },
            { species: 'spitter', count: 10, interval: 1.4, delay: 10 },
          ],
        },
        {
          title: 'Root Tunnel Bloom',
          gates: [3],
          hpScale: 2.95,
          bountyScale: 0.72,
          entries: [
            { species: 'drone', count: 42, interval: 0.28, delay: 0 },
            { species: 'squid', count: 14, interval: 1.15, delay: 4 },
            { species: 'juggernaut', count: 5, interval: 3.6, delay: 10 },
            { species: 'spitter', count: 12, interval: 1.3, delay: 16 },
          ],
        },
        {
          title: 'Skylight Swarm',
          gates: [2, 3],
          hpScale: 3.17,
          bountyScale: 0.72,
          entries: [
            { species: 'squid', count: 18, interval: 1.0, delay: 0 },
            { species: 'stalker', count: 22, interval: 0.7, delay: 5 },
            { species: 'juggernaut', count: 6, interval: 3.3, delay: 11 },
            { species: 'spitter', count: 14, interval: 1.2, delay: 16 },
          ],
        },
        {
          title: 'Greenhouse Siege',
          gates: [1, 2, 4],
          hpScale: 3.36,
          bountyScale: 0.72,
          entries: [
            { species: 'juggernaut', count: 8, interval: 2.9, delay: 0 },
            { species: 'squid', count: 20, interval: 0.9, delay: 3 },
            { species: 'drone', count: 48, interval: 0.26, delay: 7 },
            { species: 'spitter', count: 15, interval: 1.1, delay: 12 },
          ],
        },
        {
          title: 'Bio-Dome Sovereign',
          gates: [1, 2, 3, 4],
          hpScale: 3.61,
          bountyScale: 0.85,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 4 },
            { species: 'squid', count: 10, interval: 1.0, delay: 0 },
            { species: 'stalker', count: 10, interval: 0.72, delay: 6 },
            { species: 'juggernaut', count: 3, interval: 3.4, delay: 14 },
            { species: 'squid', count: 8, interval: 1.4, delay: 44 },
            { species: 'juggernaut', count: 3, interval: 3.4, delay: 58 },
            { species: 'stalker', count: 10, interval: 1.4, delay: 82 },
          ],
        },
      ]),
    }
  ),

  // ================= SECTOR 5: CREW COMMONS & TRANSIT PLAZA (6 waves) =================
  finalizeSector(
    {
      id: 'commons',
      index: 4,
      name: 'Crew Commons & Transit Plaza',
      shortName: 'Crew Commons',
      subtitle: 'Wing 05 // Monorail Promenade & Galley',
      theme: 'commons',
      cols: 72,
      rows: 54,
      tileSize: SECTOR_TILE_SIZE,
      ceilingHeight: 18.5,
      accentColor: '#ff70d6',
      isFinale: false,
      hasSpaceWindows: true,
      hasHullAliens: true,
      defaultUnlocked: false,
      requiresSectors: ['smelter'],
      deckX: 43,
      deckY: 74,
      deckW: 16,
      deckH: 18,
      connections: ['smelter', 'xenocrypt', 'atrium'],
      startingScrapBonus: 950,
      clearBonusScrap: 1100,
      enemyPreview: ['juggernaut', 'spitter', 'stalker', 'squid'],
      unlocksWeaponsOnEnter: ['cryo'],
      unlocksTowersOnEnter: ['ceil_crusher'],
      palette: {
        floorPrimary: 0x9aa4c2,
        floorSecondary: 0x7e88a6,
        bridgeTint: 0xaab4ce,
        conduitAccent: 0xff6ad5,
        wallTint: 0x626c8c,
        ceilingTint: 0xa4aed0,
        lightPrimary: 0xff7ae0,
        lightSecondary: 0x5ae2ff,
        lightAccent: 0xffd166,
        fogColor: 0x0c0716,
        fogDensity: 0.0024,
        spacePalette: 'violet_void',
      },
      props: [
        {
          id: 'cm_decoy',
          kind: 'holo_decoy',
          label: 'DINER JINGLE LURE',
          description: 'Plays the retro galley coffee jingle, pulling alien packs into the plaza.',
          effectRadius: 26,
          cooldown: 18,
          activeDuration: 6.5,
          accentColor: '#ff70d6',
        },
        {
          id: 'cm_drop',
          kind: 'cargo_drop',
          label: 'DROP VENDING POD',
          description: 'Drops a reinforced vending monolith directly onto the central avenue.',
          effectRadius: 11.5,
          cooldown: 19,
          activeDuration: 1.8,
          accentColor: '#ffd166',
        },
        {
          id: 'cm_repair',
          kind: 'repair_terminal',
          label: 'TRANSIT OVERCHARGE',
          description: 'Restores barricades and supercharges plaza turrets (+35% ROF).',
          effectRadius: 34,
          cooldown: 22,
          activeDuration: 8.5,
          accentColor: '#5ae2ff',
        },
      ],
      // Gates: 1 west forecourt (straight over the plaza), 2 north-west lane, 3 south-west lane (transit tunnel), 4 north (roof-top promenade).
      openGates: [],
      waves: makeWaves([
        {
          title: 'Rush Hour',
          gates: [1],
          hpScale: 3.95,
          bountyScale: 0.6,
          entries: [
            { species: 'juggernaut', count: 5, interval: 3.4, delay: 0 },
            { species: 'drone', count: 40, interval: 0.3, delay: 2 },
            { species: 'stalker', count: 16, interval: 0.85, delay: 6 },
          ],
        },
        {
          title: 'Heavy Armor Column',
          gates: [2],
          hpScale: 4.3,
          bountyScale: 0.6,
          entries: [
            { species: 'juggernaut', count: 8, interval: 2.9, delay: 0 },
            { species: 'spitter', count: 14, interval: 1.15, delay: 4 },
            { species: 'squid', count: 12, interval: 1.25, delay: 8 },
          ],
        },
        {
          title: 'Monorail Ambush',
          gates: [1, 3],
          hpScale: 4.6,
          bountyScale: 0.6,
          entries: [
            { species: 'stalker', count: 24, interval: 0.65, delay: 0 },
            { species: 'juggernaut', count: 9, interval: 2.7, delay: 5 },
            { species: 'drone', count: 48, interval: 0.25, delay: 10 },
          ],
        },
        {
          title: 'Promenade Stampede',
          gates: [2, 4],
          hpScale: 4.9,
          bountyScale: 0.6,
          entries: [
            { species: 'spitter', count: 18, interval: 1.0, delay: 0 },
            { species: 'squid', count: 16, interval: 1.05, delay: 3 },
            { species: 'juggernaut', count: 10, interval: 2.6, delay: 8 },
          ],
        },
        {
          title: 'Neon Last Stand',
          gates: [1, 3, 4],
          hpScale: 5.2,
          bountyScale: 0.6,
          entries: [
            { species: 'drone', count: 56, interval: 0.22, delay: 0 },
            { species: 'stalker', count: 26, interval: 0.6, delay: 4 },
            { species: 'juggernaut', count: 11, interval: 2.4, delay: 10 },
            { species: 'spitter', count: 18, interval: 0.95, delay: 14 },
          ],
        },
        {
          title: 'Plaza Matriarch Break',
          gates: [1, 2, 3, 4],
          hpScale: 5.45,
          bountyScale: 0.73,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 3 },
            { species: 'juggernaut', count: 4, interval: 2.8, delay: 0 },
            { species: 'squid', count: 8, interval: 1.0, delay: 5 },
            { species: 'stalker', count: 12, interval: 0.62, delay: 12 },
            { species: 'juggernaut', count: 4, interval: 2.8, delay: 38 },
            { species: 'squid', count: 8, interval: 1.4, delay: 56 },
            { species: 'stalker', count: 12, interval: 1.2, delay: 76 },
          ],
        },
      ]),
    }
  ),

  // ================= SECTOR 6: STARLIGHT COMMAND BRIDGE (6 waves) =================
  finalizeSector(
    {
      id: 'bridge',
      index: 5,
      name: 'Starlight Command Bridge',
      shortName: 'Command Bridge',
      subtitle: 'Wing 06 // Forward Panoramic Star-Bow',
      theme: 'bridge',
      cols: 72,
      rows: 54,
      tileSize: SECTOR_TILE_SIZE,
      ceilingHeight: 24.0,
      accentColor: '#56e8ff',
      isFinale: false,
      hasSpaceWindows: true,
      hasHullAliens: true,
      defaultUnlocked: false,
      requiresSectors: ['hydroponics'],
      deckX: 62,
      deckY: 16,
      deckW: 16,
      deckH: 22,
      connections: ['hydroponics', 'xenocrypt', 'atrium'],
      startingScrapBonus: 1150,
      clearBonusScrap: 1300,
      enemyPreview: ['squid', 'juggernaut', 'spitter', 'stalker'],
      unlocksWeaponsOnEnter: [],
      unlocksTowersOnEnter: ['rail'],
      palette: {
        floorPrimary: 0xb2c8dc,
        floorSecondary: 0x8ea4ba,
        bridgeTint: 0xaad4ec,
        conduitAccent: 0x56e8ff,
        wallTint: 0x5e768e,
        ceilingTint: 0xaec2d4,
        lightPrimary: 0x62ebff,
        lightSecondary: 0xffd178,
        lightAccent: 0x56e8ff,
        fogColor: 0x030812,
        fogDensity: 0.0018,
        spacePalette: 'nebula_blue',
      },
      props: [
        {
          id: 'br_shutter',
          kind: 'blast_shutter',
          label: 'BLAST BULKHEAD',
          description: 'Seals the bridge mid-lane temporarily to funnel swarms into Rail Obelisks.',
          effectRadius: 9,
          cooldown: 24,
          activeDuration: 14,
          accentColor: '#ff4f5e',
        },
        {
          id: 'br_cryo',
          kind: 'cryo_valve',
          label: 'HALON PURGE',
          description: 'Freezes invading waves crossing the forward Command Amphitheater.',
          effectRadius: 24,
          cooldown: 16,
          activeDuration: 5.5,
          accentColor: '#66f0ff',
        },
        {
          id: 'br_repair',
          kind: 'repair_terminal',
          label: 'BRIDGE OVERDRIVE',
          description: 'Patches barricades & supercharges Command Bridge turrets (+35% ROF).',
          effectRadius: 34,
          cooldown: 22,
          activeDuration: 9.0,
          accentColor: '#ffd166',
        },
      ],
      // Gates: 1 back corridor, 2 north-west flank, 3 south-west flank, 4 the officers' gate, close to the core.
      openGates: [],
      waves: makeWaves([
        {
          title: 'Bow Glass Impact',
          gates: [1],
          hpScale: 5.55,
          bountyScale: 0.52,
          entries: [
            { species: 'squid', count: 16, interval: 1.0, delay: 0 },
            { species: 'stalker', count: 22, interval: 0.65, delay: 4 },
            { species: 'spitter', count: 12, interval: 1.2, delay: 8 },
          ],
        },
        {
          title: 'Starlight Flank',
          gates: [2],
          hpScale: 5.99,
          bountyScale: 0.52,
          entries: [
            { species: 'juggernaut', count: 10, interval: 2.5, delay: 0 },
            { species: 'drone', count: 48, interval: 0.24, delay: 4 },
            { species: 'squid', count: 18, interval: 0.9, delay: 10 },
          ],
        },
        {
          title: 'Bridge Breach Alpha',
          gates: [1, 3],
          hpScale: 6.42,
          bountyScale: 0.52,
          entries: [
            { species: 'spitter', count: 20, interval: 0.9, delay: 0 },
            { species: 'stalker', count: 26, interval: 0.58, delay: 3 },
            { species: 'juggernaut', count: 11, interval: 2.4, delay: 9 },
          ],
        },
        {
          title: 'Command Deck Surge',
          gates: [1, 4],
          hpScale: 6.75,
          bountyScale: 0.52,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 6 },
            { species: 'squid', count: 10, interval: 0.88, delay: 0 },
            { species: 'juggernaut', count: 5, interval: 2.6, delay: 12 },
            { species: 'drone', count: 26, interval: 0.22, delay: 16 },
            { species: 'juggernaut', count: 4, interval: 2.6, delay: 40 },
            { species: 'squid', count: 10, interval: 1.2, delay: 54 },
            { species: 'drone', count: 26, interval: 0.5, delay: 76 },
          ],
        },
        {
          title: 'Helm Holdout',
          gates: [2, 3, 4],
          hpScale: 7.17,
          bountyScale: 0.52,
          entries: [
            { species: 'juggernaut', count: 14, interval: 2.2, delay: 0 },
            { species: 'spitter', count: 22, interval: 0.85, delay: 4 },
            { species: 'stalker', count: 28, interval: 0.55, delay: 10 },
          ],
        },
        {
          title: 'Nebula Reckoning',
          gates: [1, 2, 3, 4],
          hpScale: 7.62,
          bountyScale: 0.65,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 2 },
            { species: 'squid', count: 12, interval: 0.82, delay: 0 },
            { species: 'juggernaut', count: 6, interval: 2.3, delay: 8 },
            { species: 'spitter', count: 10, interval: 0.9, delay: 14 },
            { species: 'juggernaut', count: 6, interval: 2.3, delay: 38 },
            { species: 'spitter', count: 10, interval: 1.4, delay: 54 },
            { species: 'squid', count: 12, interval: 1.2, delay: 72 },
          ],
        },
      ]),
    }
  ),

  // ================= SECTOR 7: SUB-DECK XENOCRYPT & WARP RING (6 waves) =================
  finalizeSector(
    {
      id: 'xenocrypt',
      index: 6,
      name: 'Sub-Deck Xenocrypt & Warp Ring',
      shortName: 'Xenocrypt Vault',
      subtitle: 'Wing 07 // Abyssal Royal Cradle',
      theme: 'xenocrypt',
      cols: 72,
      rows: 54,
      tileSize: SECTOR_TILE_SIZE,
      ceilingHeight: 30.0,
      accentColor: '#c864ff',
      isFinale: false,
      hasSpaceWindows: true,
      hasHullAliens: true,
      defaultUnlocked: false,
      requiresSectors: ['commons'],
      deckX: 62,
      deckY: 62,
      deckW: 16,
      deckH: 22,
      connections: ['commons', 'bridge', 'atrium'],
      startingScrapBonus: 1400,
      clearBonusScrap: 1700,
      enemyPreview: ['matriarch', 'juggernaut', 'squid', 'spitter'],
      unlocksWeaponsOnEnter: ['singularity'],
      unlocksTowersOnEnter: [],
      palette: {
        floorPrimary: 0x665884,
        floorSecondary: 0x463a62,
        bridgeTint: 0x7a68a0,
        conduitAccent: 0xd05bff,
        wallTint: 0x403656,
        ceilingTint: 0x5c4e7a,
        lightPrimary: 0xc864ff,
        lightSecondary: 0x48e0ff,
        lightAccent: 0xff4f7a,
        fogColor: 0x0a0414,
        fogDensity: 0.0022,
        spacePalette: 'violet_void',
      },
      props: [
        {
          id: 'xc_vent',
          kind: 'airlock_vent',
          label: 'WARP SIPHON PULSE',
          description: 'Opens a violet vacuum rift pulling nearby swarms away from the monolith.',
          effectRadius: 28,
          cooldown: 17,
          activeDuration: 4.8,
          accentColor: '#d05bff',
        },
        {
          id: 'xc_decoy',
          kind: 'holo_decoy',
          label: 'ROYAL LULLABY LURE',
          description: 'Mimics the Star-Egg pulse, distracting Stiltmoths & Drones into outer lanes.',
          effectRadius: 28,
          cooldown: 18,
          activeDuration: 6.5,
          accentColor: '#56e8ff',
        },
        {
          id: 'xc_repair',
          kind: 'repair_terminal',
          label: 'MONOLITH OVERDRIVE',
          description: 'Patches chassis & barricades and supercharges all inner-ring turrets (+35% ROF).',
          effectRadius: 38,
          cooldown: 22,
          activeDuration: 9.0,
          accentColor: '#ffd166',
        },
      ],
      // Gates: 1 south-west and 2 north, the two long spirals; 3 north-west, 4 south-east and 5 west are much shorter.
      openGates: [],
      waves: makeWaves([
        {
          title: 'The Egg Wakes',
          gates: [1],
          hpScale: 7.94,
          bountyScale: 0.46,
          entries: [
            { species: 'stalker', count: 24, interval: 0.6, delay: 0 },
            { species: 'squid', count: 18, interval: 0.9, delay: 4 },
            { species: 'juggernaut', count: 10, interval: 2.5, delay: 10 },
          ],
        },
        {
          title: 'Abyssal Tide',
          gates: [1, 2],
          hpScale: 8.45,
          bountyScale: 0.46,
          entries: [
            { species: 'drone', count: 60, interval: 0.2, delay: 0 },
            { species: 'spitter', count: 22, interval: 0.85, delay: 4 },
            { species: 'juggernaut', count: 12, interval: 2.3, delay: 9 },
          ],
        },
        {
          title: 'Warp Ring Assault',
          gates: [2, 3],
          hpScale: 9.07,
          bountyScale: 0.46,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 4 },
            { species: 'squid', count: 11, interval: 0.8, delay: 0 },
            { species: 'stalker', count: 13, interval: 0.56, delay: 8 },
            { species: 'squid', count: 11, interval: 1.6, delay: 46 },
            { species: 'stalker', count: 13, interval: 2, delay: 82 },
          ],
        },
        {
          title: 'Royal Guard Phalanx',
          gates: [1, 4],
          hpScale: 9.59,
          bountyScale: 0.46,
          entries: [
            { species: 'juggernaut', count: 16, interval: 2.0, delay: 0 },
            { species: 'spitter', count: 24, interval: 0.82, delay: 4 },
            { species: 'squid', count: 24, interval: 0.78, delay: 10 },
          ],
        },
        {
          title: 'Sub-Deck Rupture',
          gates: [3, 4, 5],
          hpScale: 10.1,
          bountyScale: 0.46,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 2 },
            { species: 'juggernaut', count: 7, interval: 2.1, delay: 6 },
            { species: 'drone', count: 32, interval: 0.19, delay: 10 },
            { species: 'spitter', count: 12, interval: 0.8, delay: 14 },
            { species: 'juggernaut', count: 7, interval: 2.1, delay: 34 },
            { species: 'spitter', count: 12, interval: 1.2, delay: 46 },
            { species: 'drone', count: 32, interval: 0.5, delay: 60 },
          ],
        },
        {
          title: 'Cradle Matriarch Vanguard',
          gates: [1, 2, 3, 4, 5],
          hpScale: 10.74,
          bountyScale: 0.58,
          entries: [
            { species: 'matriarch', count: 2, interval: 12.0, delay: 3 },
            { species: 'squid', count: 12, interval: 0.76, delay: 0 },
            { species: 'stalker', count: 15, interval: 0.5, delay: 6 },
            { species: 'juggernaut', count: 6, interval: 2.2, delay: 14 },
            { species: 'juggernaut', count: 6, interval: 2.6, delay: 46 },
            { species: 'squid', count: 12, interval: 1.4, delay: 68 },
            { species: 'stalker', count: 15, interval: 1.6, delay: 98 },
          ],
        },
      ]),
    }
  ),

  // ================= SECTOR 8 (FINALE): GRAND STARLIGHT ATRIUM, 50m HIGH CEILING! (7 waves) =================
  finalizeSector(
    {
      id: 'atrium',
      index: 7,
      name: 'Grand Starlight Atrium',
      shortName: 'Starlight Atrium',
      subtitle: 'CENTRAL HUB FINALE // 50m Vaulted Space Cathedral',
      theme: 'atrium',
      cols: 88,
      rows: 72,
      tileSize: SECTOR_TILE_SIZE,
      ceilingHeight: 50.0, // MASSIVE 50-METER-HIGH CATHEDRAL CEILING!
      accentColor: '#ffd166',
      isFinale: true,
      hasSpaceWindows: true,
      hasHullAliens: true,
      defaultUnlocked: false,
      requiresSectors: ['bridge', 'xenocrypt'],
      deckX: 40,
      deckY: 32,
      deckW: 22,
      deckH: 36,
      connections: ['airlock', 'cryo', 'smelter', 'hydroponics', 'commons', 'bridge', 'xenocrypt'],
      startingScrapBonus: 2200,
      clearBonusScrap: 5000,
      enemyPreview: ['matriarch', 'juggernaut', 'squid', 'spitter', 'stalker', 'drone'],
      unlocksWeaponsOnEnter: ['pistol', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity'],
      unlocksTowersOnEnter: ['barricade', 'sentry', 'arc', 'cryo', 'rail', 'spikes', 'wall_blades', 'wall_flame', 'ceil_laser', 'ceil_crusher', 'mag_plate', 'tar', 'mine', 'wall_ram'],
      palette: {
        floorPrimary: 0xc2d8e4,
        floorSecondary: 0x9ab8cc,
        bridgeTint: 0xb0cade,
        conduitAccent: 0xffd166,
        wallTint: 0x627488,
        ceilingTint: 0xc6d4e0,
        lightPrimary: 0xffd27a,
        lightSecondary: 0x6ceeff,
        lightAccent: 0x80f4ff,
        fogColor: 0x030710,
        fogDensity: 0.0011,
        spacePalette: 'starlight_gold',
      },
      // COLOSSAL 38m-tall panoramic space windows wrapping ALL FOUR sides of the 50m atrium!
      props: [
        {
          id: 'at_repair',
          kind: 'repair_terminal',
          label: 'AEGIS PRIME OVERDRIVE',
          description: 'Full-rotunda patch burst & +35% fire rate overdrive across the central plaza.',
          effectRadius: 46,
          cooldown: 20,
          activeDuration: 10.0,
          accentColor: '#ffd166',
        },
        {
          id: 'at_cryo',
          kind: 'cryo_valve',
          label: 'ATRIUM CRYO RING',
          description: 'Floods the North approach with sub-zero N2 mist.',
          effectRadius: 26,
          cooldown: 16,
          activeDuration: 5.5,
          accentColor: '#66f0ff',
        },
        {
          id: 'at_drop',
          kind: 'cargo_drop',
          label: 'DROP CHANDELIER CRATE',
          description: 'Slams an armored ballast block onto the West processional bridge.',
          effectRadius: 13.0,
          cooldown: 18,
          activeDuration: 1.8,
          accentColor: '#ffaa3b',
        },
        {
          id: 'at_decoy',
          kind: 'holo_decoy',
          label: 'COFFEE GRAND BROADCAST',
          description: 'Projects a giant spinning holographic mug on the East approach!',
          effectRadius: 30,
          cooldown: 18,
          activeDuration: 6.5,
          accentColor: '#56e8ff',
        },
      ],
      // Gates: 1 west, 2 east, 3 north, 4 south. The north and south halls are the short ones.
      openGates: [],
      waves: makeWaves([
        {
          title: 'The Western Doors',
          gates: [1],
          hpScale: 11.26,
          bountyScale: 0.27,
          entries: [
            { species: 'drone', count: 50, interval: 0.24, delay: 0 },
            { species: 'stalker', count: 24, interval: 0.62, delay: 3 },
            { species: 'squid', count: 16, interval: 0.95, delay: 6 },
          ],
        },
        {
          title: 'Glass Breakers',
          gates: [2],
          hpScale: 12.26,
          bountyScale: 0.27,
          entries: [
            { species: 'squid', count: 24, interval: 0.78, delay: 0 },
            { species: 'spitter', count: 22, interval: 0.85, delay: 4 },
            { species: 'juggernaut', count: 12, interval: 2.3, delay: 8 },
          ],
        },
        {
          title: 'Starlight Stampede',
          gates: [1, 2],
          hpScale: 13.25,
          bountyScale: 0.27,
          entries: [
            { species: 'juggernaut', count: 16, interval: 2.0, delay: 0 },
            { species: 'stalker', count: 32, interval: 0.48, delay: 4 },
            { species: 'drone', count: 64, interval: 0.19, delay: 8 },
            { species: 'squid', count: 22, interval: 0.8, delay: 14 },
          ],
        },
        {
          title: 'First Sovereign Descent',
          gates: [3],
          hpScale: 14.08,
          bountyScale: 0.27,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 4 },
            { species: 'spitter', count: 26, interval: 0.75, delay: 0 },
            { species: 'juggernaut', count: 14, interval: 2.1, delay: 10 },
            { species: 'squid', count: 26, interval: 0.72, delay: 15 },
          ],
        },
        {
          title: 'Cathedral Crossfire',
          gates: [3, 4],
          hpScale: 14.9,
          bountyScale: 0.27,
          entries: [
            { species: 'drone', count: 72, interval: 0.18, delay: 0 },
            { species: 'stalker', count: 36, interval: 0.45, delay: 3 },
            { species: 'juggernaut', count: 18, interval: 1.9, delay: 8 },
            { species: 'spitter', count: 26, interval: 0.76, delay: 12 },
          ],
        },
        {
          title: 'Twin Matriarch Siege',
          gates: [1, 2, 4],
          hpScale: 15.89,
          bountyScale: 0.27,
          entries: [
            { species: 'matriarch', count: 2, interval: 10.0, delay: 3 },
            { species: 'squid', count: 28, interval: 0.7, delay: 0 },
            { species: 'juggernaut', count: 16, interval: 2.0, delay: 8 },
            { species: 'stalker', count: 32, interval: 0.5, delay: 14 },
          ],
        },
        {
          title: 'Quiet Stars',
          gates: [1, 2, 3, 4],
          hpScale: 17.23,
          bountyScale: 0.37,
          entries: [
            { species: 'matriarch', count: 3, interval: 14.0, delay: 4 },
            { species: 'drone', count: 80, interval: 0.17, delay: 0 },
            { species: 'squid', count: 32, interval: 0.65, delay: 3 },
            { species: 'spitter', count: 28, interval: 0.72, delay: 8 },
            { species: 'juggernaut', count: 20, interval: 1.85, delay: 12 },
            { species: 'stalker', count: 36, interval: 0.48, delay: 18 },
          ],
        },
      ]),
    }
  ),
];

export const SECTOR_ORDER: SectorId[] = SECTORS.map((s) => s.id);

export const SECTOR_MAP: Record<SectorId, SectorDef> = Object.fromEntries(
  SECTORS.map((s) => [s.id, s])
) as Record<SectorId, SectorDef>;

/** Chapter two: `maps/index.ts` adds its places here, so that everybody who looks one up by id finds it */
export function registerSectors(more: SectorDef[]): void {
  for (const s of more) SECTOR_MAP[s.id] = s;
}

export const TOTAL_PLAYABLE_WALKABLE_SQM = SECTORS.reduce((sum, s) => sum + s.walkableSqm, 0);
export const TOTAL_PLAYABLE_BBOX_SQM = SECTORS.reduce((sum, s) => sum + s.bboxSqm, 0);
export const WALKABLE_AREA_MULTIPLIER = TOTAL_PLAYABLE_WALKABLE_SQM / ORIGINAL_MAP_WALKABLE_SQM;
export const BBOX_AREA_MULTIPLIER = TOTAL_PLAYABLE_BBOX_SQM / ORIGINAL_MAP_BBOX_SQM;
export const TOTAL_CAMPAIGN_WAVES = SECTORS.reduce((sum, s) => sum + s.waves.length, 0);
