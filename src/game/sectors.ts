import type {
  AlienSpeciesId,
  InteractivePropKind,
  SectorId,
  SectorTheme,
  TileZone,
  TowerType,
  WeaponId,
} from '../types';

export const SECTOR_TILE_SIZE = 3.2;
// Legacy Sector 09 (36x18 @ 3.2m) baseline for honest area multiplier reporting
export const ORIGINAL_MAP_BBOX_SQM = 36 * 18 * SECTOR_TILE_SIZE * SECTOR_TILE_SIZE; // 6,635.52 m²
export const ORIGINAL_MAP_WALKABLE_SQM = 450 * SECTOR_TILE_SIZE * SECTOR_TILE_SIZE; // 4,608.00 m²

export interface SectorWaveEntry {
  species: AlienSpeciesId;
  count: number;
  interval: number;
  delay: number;
}

export interface SectorWaveDef {
  number: number; // 1-indexed inside this sector
  title: string;
  hpScale?: number;
  speedScale?: number;
  bountyScale?: number;
  entries: SectorWaveEntry[];
}

export interface BoostPadAnchor {
  id: string;
  col: number;
  row: number;
  dirX: number; // normalized boost launch direction
  dirZ: number;
  speed: number; // target horizontal boost velocity (m/s)
  color: string;
  label?: string;
}

export interface WindowWallSpan {
  id: string;
  side: 'north' | 'south' | 'east' | 'west';
  /** Tile range along the wall axis (inclusive) */
  start: number;
  end: number;
  /** Offset row/col of the inner floor tile bordering this viewport */
  edgeIndex: number;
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

export interface SectorDef {
  id: SectorId;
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
  spawnTiles: Array<[number, number]>;
  coreTiles: Array<[number, number]>;
  playerSpawnTile: [number, number];
  playerStartYaw: number; // radians
  startingScrapBonus: number;
  clearBonusScrap: number;
  enemyPreview: AlienSpeciesId[];
  unlocksWeaponsOnEnter: WeaponId[];
  unlocksTowersOnEnter: TowerType[];
  palette: SectorPalette;
  grid: TileZone[][];
  pillars: Array<[number, number]>;
  skylights: Array<{ col: number; row: number; radius: number }>;
  windowWalls: WindowWallSpan[];
  boostPads: BoostPadAnchor[];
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

function makeEmptyGrid(cols: number, rows: number): TileZone[][] {
  return Array.from({ length: rows }, () => Array<TileZone>(cols).fill('void'));
}

function fillRect(grid: TileZone[][], c0: number, c1: number, r0: number, r1: number, zone: TileZone): void {
  const rows = grid.length;
  const cols = grid[0].length;
  for (let r = Math.max(0, r0); r <= Math.min(rows - 1, r1); r++) {
    for (let c = Math.max(0, c0); c <= Math.min(cols - 1, c1); c++) {
      grid[r][c] = zone;
    }
  }
}

function fillCircle(grid: TileZone[][], cx: number, cy: number, radius: number, zone: TileZone): void {
  const rows = grid.length;
  const cols = grid[0].length;
  const r2 = radius * radius;
  for (let r = Math.max(0, Math.floor(cy - radius)); r <= Math.min(rows - 1, Math.ceil(cy + radius)); r++) {
    for (let c = Math.max(0, Math.floor(cx - radius)); c <= Math.min(cols - 1, Math.ceil(cx + radius)); c++) {
      const dx = c - cx;
      const dy = r - cy;
      if (dx * dx + dy * dy <= r2) grid[r][c] = zone;
    }
  }
}

function fillOctagon(grid: TileZone[][], cx: number, cy: number, rx: number, ry: number, zone: TileZone): void {
  const rows = grid.length;
  const cols = grid[0].length;
  for (let r = Math.max(0, Math.floor(cy - ry)); r <= Math.min(rows - 1, Math.ceil(cy + ry)); r++) {
    for (let c = Math.max(0, Math.floor(cx - rx)); c <= Math.min(cols - 1, Math.ceil(cx + rx)); c++) {
      const nx = Math.abs(c - cx) / rx;
      const ny = Math.abs(r - cy) / ry;
      if (nx <= 1 && ny <= 1 && nx + ny <= 1.44) {
        grid[r][c] = zone;
      }
    }
  }
}

function placePillars(grid: TileZone[][], list: Array<[number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const rows = grid.length;
  const cols = grid[0].length;
  for (const [c, r] of list) {
    if (r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] !== 'void') {
      grid[r][c] = 'pillar';
      out.push([c, r]);
    }
  }
  return out;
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
// Procedural Sector Layout Builders (7 Outer Wings: 72x54 + Atrium Finale: 88x72)
// ============================================================================

function buildAirlockGrid(): { grid: TileZone[][]; pillars: Array<[number, number]> } {
  const grid = makeEmptyGrid(72, 54);
  // Wide Western Cargo Breach Apron
  fillRect(grid, 2, 20, 4, 49, 'hive');
  // 3 Wide Armored Freight Crossings + Elevated Conduit Bastions
  fillRect(grid, 21, 26, 7, 15, 'bridge');
  fillRect(grid, 21, 26, 17, 18, 'conduit');
  fillRect(grid, 21, 26, 22, 31, 'bridge');
  fillRect(grid, 21, 26, 35, 36, 'conduit');
  fillRect(grid, 21, 26, 38, 46, 'bridge');
  // Colossal Central Cargo Sorting Yard
  fillRect(grid, 27, 48, 3, 50, 'plaza');
  // East Fortified Gatehouse Crossings + Conduit Bastions
  fillRect(grid, 49, 54, 7, 15, 'bridge');
  fillRect(grid, 49, 54, 17, 18, 'conduit');
  fillRect(grid, 49, 54, 22, 31, 'bridge');
  fillRect(grid, 49, 54, 35, 36, 'conduit');
  fillRect(grid, 49, 54, 38, 46, 'bridge');
  // Transfer Reactor Sanctum
  fillRect(grid, 55, 69, 6, 47, 'sanctum');

  const pillars = placePillars(grid, [
    [9, 12], [9, 27], [9, 41],
    [16, 16], [16, 37],
    [32, 10], [32, 21], [32, 32], [32, 43],
    [43, 10], [43, 21], [43, 32], [43, 43],
    [60, 14], [60, 39],
    [64, 19], [64, 34],
  ]);
  return { grid, pillars };
}

function buildCryoGrid(): { grid: TileZone[][]; pillars: Array<[number, number]> } {
  const grid = makeEmptyGrid(72, 54);
  // North & West Sleeper Galleries
  fillRect(grid, 2, 21, 4, 49, 'cryo');
  // Grand Cross Med-Bay Concourse
  fillRect(grid, 22, 49, 3, 20, 'cryo');
  fillRect(grid, 22, 49, 21, 32, 'plaza');
  fillRect(grid, 22, 49, 33, 50, 'cryo');
  // Dramatic liquid-nitrogen chasm pockets bridged by 4 sleek lanes
  fillRect(grid, 26, 32, 11, 18, 'void');
  fillRect(grid, 39, 45, 11, 18, 'void');
  fillRect(grid, 26, 32, 35, 42, 'void');
  fillRect(grid, 39, 45, 35, 42, 'void');
  // Conduit turret bastions overlooking the N2 trenches
  fillRect(grid, 34, 37, 14, 15, 'conduit');
  fillRect(grid, 34, 37, 38, 39, 'conduit');
  fillRect(grid, 20, 21, 18, 19, 'conduit');
  fillRect(grid, 20, 21, 34, 35, 'conduit');
  // East Bio-Quarantine Sanctum
  fillRect(grid, 50, 69, 6, 47, 'sanctum');
  // Clean bridge connectors
  fillRect(grid, 48, 52, 8, 18, 'bridge');
  fillRect(grid, 48, 52, 22, 31, 'bridge');
  fillRect(grid, 48, 52, 35, 45, 'bridge');

  const pillars = placePillars(grid, [
    [10, 12], [10, 26], [10, 41],
    [17, 15], [17, 38],
    [24, 24], [24, 29],
    [47, 24], [47, 29],
    [58, 15], [58, 26], [58, 38],
  ]);
  return { grid, pillars };
}

function buildSmelterGrid(): { grid: TileZone[][]; pillars: Array<[number, number]> } {
  const grid = makeEmptyGrid(72, 54);
  // West Slag Foundry Intake
  fillRect(grid, 2, 18, 4, 49, 'smelter');
  // Central Blast Furnace Crucible
  fillRect(grid, 24, 47, 4, 49, 'smelter');
  fillRect(grid, 31, 40, 21, 32, 'plaza');
  // Molten lava chasms spanned by 3 iron bridges + magma conduit decks
  fillRect(grid, 19, 23, 8, 15, 'bridge');
  fillRect(grid, 19, 23, 17, 18, 'conduit');
  fillRect(grid, 19, 23, 22, 31, 'bridge');
  fillRect(grid, 19, 23, 35, 36, 'conduit');
  fillRect(grid, 19, 23, 38, 45, 'bridge');
  fillRect(grid, 48, 53, 8, 15, 'bridge');
  fillRect(grid, 48, 53, 17, 18, 'conduit');
  fillRect(grid, 48, 53, 22, 31, 'bridge');
  fillRect(grid, 48, 53, 35, 36, 'conduit');
  fillRect(grid, 48, 53, 38, 45, 'bridge');
  // East Turbine Sanctum
  fillRect(grid, 54, 69, 6, 47, 'sanctum');

  const pillars = placePillars(grid, [
    [9, 14], [9, 39],
    [29, 12], [29, 26], [29, 41],
    [42, 12], [42, 26], [42, 41],
    [60, 14], [60, 39],
    [64, 21], [64, 32],
  ]);
  return { grid, pillars };
}

function buildHydroponicsGrid(): { grid: TileZone[][]; pillars: Array<[number, number]> } {
  const grid = makeEmptyGrid(72, 54);
  // Broad octagonal glass conservatory wings
  fillRect(grid, 2, 69, 5, 48, 'hive');
  fillOctagon(grid, 35.5, 26.5, 34, 24, 'plaza');
  // Side glass galleries
  fillRect(grid, 2, 16, 4, 49, 'hive');
  fillRect(grid, 55, 69, 4, 49, 'sanctum');
  // 4 elevated nutrient conduit walkways framing the lush central biodome
  fillRect(grid, 24, 27, 14, 15, 'conduit');
  fillRect(grid, 44, 47, 14, 15, 'conduit');
  fillRect(grid, 24, 27, 38, 39, 'conduit');
  fillRect(grid, 44, 47, 38, 39, 'conduit');
  // Small ornamental irrigation trenches
  fillRect(grid, 29, 42, 9, 11, 'void');
  fillRect(grid, 29, 42, 42, 44, 'void');
  // Re-connect walkways over trenches
  fillRect(grid, 34, 37, 5, 48, 'bridge');

  const pillars = placePillars(grid, [
    [13, 13], [13, 26], [13, 40],
    [22, 19], [22, 34],
    [31, 20], [40, 20], [31, 33], [40, 33],
    [49, 19], [49, 34],
    [59, 13], [59, 26], [59, 40],
  ]);
  return { grid, pillars };
}

function buildCommonsGrid(): { grid: TileZone[][]; pillars: Array<[number, number]> } {
  const grid = makeEmptyGrid(72, 54);
  // Massive ark residential promenade & transit concourse
  fillRect(grid, 2, 69, 4, 49, 'plaza');
  // Monorail sunken viaduct trenches along north & south avenues
  fillRect(grid, 14, 54, 13, 15, 'void');
  fillRect(grid, 14, 54, 38, 40, 'void');
  // Wide retro-futuristic monorail crosswalk bridges
  fillRect(grid, 18, 24, 12, 16, 'bridge');
  fillRect(grid, 33, 39, 12, 16, 'bridge');
  fillRect(grid, 46, 51, 12, 16, 'bridge');
  fillRect(grid, 18, 24, 37, 41, 'bridge');
  fillRect(grid, 33, 39, 37, 41, 'bridge');
  fillRect(grid, 46, 51, 37, 41, 'bridge');
  // Central Plaza Diner & Conduit Turret Islands
  fillRect(grid, 26, 29, 25, 28, 'conduit');
  fillRect(grid, 42, 45, 25, 28, 'conduit');
  fillRect(grid, 56, 69, 6, 47, 'sanctum');
  fillRect(grid, 2, 13, 4, 49, 'hive');

  const pillars = placePillars(grid, [
    [10, 9], [10, 26], [10, 44],
    [29, 18], [42, 18], [29, 35], [42, 35],
    [21, 26], [50, 26],
    [60, 14], [60, 39],
    [64, 21], [64, 32],
  ]);
  return { grid, pillars };
}

function buildBridgeGrid(): { grid: TileZone[][]; pillars: Array<[number, number]> } {
  const grid = makeEmptyGrid(72, 54);
  // Broad Aft Command Concourse
  fillRect(grid, 2, 24, 4, 49, 'plaza');
  // Flanking Officers Tactical Wings
  fillRect(grid, 25, 52, 3, 50, 'sanctum');
  // Sweeping Forward Star-Bow Viewport Amphitheater
  fillOctagon(grid, 56, 26.5, 16, 24, 'sanctum');
  fillRect(grid, 52, 69, 7, 46, 'sanctum');
  // Tactical map holo-deck trenches bridged by glowing glass walkways
  fillRect(grid, 20, 25, 14, 18, 'void');
  fillRect(grid, 20, 25, 35, 38, 'void');
  fillRect(grid, 20, 25, 20, 33, 'bridge');
  fillRect(grid, 33, 36, 12, 13, 'conduit');
  fillRect(grid, 33, 36, 40, 41, 'conduit');
  fillRect(grid, 44, 47, 19, 20, 'conduit');
  fillRect(grid, 44, 47, 33, 34, 'conduit');

  const pillars = placePillars(grid, [
    [9, 13], [9, 26], [9, 40],
    [16, 9], [16, 44],
    [30, 20], [30, 33],
    [40, 16], [40, 37],
    [52, 14], [52, 39],
    [58, 18], [58, 35],
  ]);
  return { grid, pillars };
}

function buildXenocryptGrid(): { grid: TileZone[][]; pillars: Array<[number, number]> } {
  const grid = makeEmptyGrid(72, 54);
  // Outer containment ring walkways
  fillRect(grid, 2, 69, 3, 50, 'hive');
  // Carve dramatic precursor abyss moat around the central Warp Ring
  fillOctagon(grid, 35.5, 26.5, 22, 18, 'void');
  // Monumental central Warp Ring Monolith Chamber
  fillCircle(grid, 35.5, 26.5, 14, 'sanctum');
  // 6 sweeping radial stone/steel causeways converging onto the Warp Ring
  fillRect(grid, 10, 61, 23, 30, 'bridge'); // West-East main axis
  fillRect(grid, 32, 39, 3, 50, 'bridge'); // North-South axis
  fillRect(grid, 15, 25, 8, 15, 'bridge');
  fillRect(grid, 46, 56, 8, 15, 'bridge');
  fillRect(grid, 15, 25, 38, 45, 'bridge');
  fillRect(grid, 46, 56, 38, 45, 'bridge');
  // Re-solidify central chamber floor so bridges merge cleanly
  fillCircle(grid, 35.5, 26.5, 12.5, 'sanctum');
  fillRect(grid, 2, 13, 3, 50, 'hive');
  fillRect(grid, 58, 69, 3, 50, 'sanctum');
  // 4 elevated obsidian conduit bastions guarding the inner ring
  fillRect(grid, 25, 27, 17, 19, 'conduit');
  fillRect(grid, 44, 46, 17, 19, 'conduit');
  fillRect(grid, 25, 27, 34, 36, 'conduit');
  fillRect(grid, 44, 46, 34, 36, 'conduit');

  const pillars = placePillars(grid, [
    [8, 14], [8, 39],
    [16, 19], [16, 34],
    [30, 19], [41, 19], [30, 34], [41, 34],
    [55, 19], [55, 34],
    [62, 14], [62, 39],
  ]);
  return { grid, pillars };
}

function buildGrandAtriumGrid(): { grid: TileZone[][]; pillars: Array<[number, number]> } {
  // COLOSSAL 88x72 (281.6m x 230.4m) GRAND STARLIGHT ATRIUM — 50.0 METER HIGH CEILING!
  const grid = makeEmptyGrid(88, 72);
  // Wide perimeter galactic observation ring + 4 monumental wing breach approaches
  fillRect(grid, 2, 85, 2, 69, 'plaza');
  // Carve 4 dramatic starlight lightwell trenches framing the grand central rotunda
  fillRect(grid, 17, 25, 13, 21, 'void');
  fillRect(grid, 62, 70, 13, 21, 'void');
  fillRect(grid, 17, 25, 50, 58, 'void');
  fillRect(grid, 62, 70, 50, 58, 'void');
  // Monumental central vaulted cathedral floor around the Aegis Prime Core
  fillOctagon(grid, 43.5, 35.5, 24, 21, 'sanctum');
  // 4 grand axial transit causeways bridging from all 4 outer wings straight to the Core!
  fillRect(grid, 2, 85, 30, 41, 'bridge'); // West-East processional
  fillRect(grid, 38, 49, 2, 69, 'bridge'); // North-South processional
  // Overlay central sanctum so it stays crisp marble/titanium
  fillOctagon(grid, 43.5, 35.5, 20, 17, 'sanctum');
  // North Cryo Wing breach zone, South Smelter breach zone, West Cargo breach, East Bridge breach
  fillRect(grid, 2, 12, 26, 45, 'hive');
  fillRect(grid, 75, 85, 26, 45, 'hive');
  fillRect(grid, 34, 53, 2, 10, 'cryo');
  fillRect(grid, 34, 53, 61, 69, 'smelter');
  // 4 colossal elevated Conduit Turret Bastions ring-fencing the Aegis Prime Core
  fillRect(grid, 29, 32, 24, 26, 'conduit');
  fillRect(grid, 55, 58, 24, 26, 'conduit');
  fillRect(grid, 29, 32, 45, 47, 'conduit');
  fillRect(grid, 55, 58, 45, 47, 'conduit');

  // 16 towering 50m-tall fluted cathedral colonnade pillars framing sweeping sightlines
  const pillars = placePillars(grid, [
    [14, 10], [14, 25], [14, 46], [14, 61],
    [28, 12], [28, 59],
    [59, 12], [59, 59],
    [73, 10], [73, 25], [73, 46], [73, 61],
    [35, 28], [52, 28], [35, 43], [52, 43],
  ]);
  return { grid, pillars };
}

// ============================================================================
// Sector Wave Generators (5-7 escalating waves per room = 46 waves total!)
// ============================================================================

function makeWaves(
  specs: Array<{
    title: string;
    hpScale?: number;
    speedScale?: number;
    bountyScale?: number;
    entries: SectorWaveEntry[];
  }>
): SectorWaveDef[] {
  return specs.map((s, i) => ({
    number: i + 1,
    title: s.title,
    hpScale: s.hpScale ?? 1,
    speedScale: s.speedScale ?? 1,
    bountyScale: s.bountyScale ?? 1,
    entries: s.entries,
  }));
}

function finalizeSector(
  base: Omit<SectorDef, 'grid' | 'pillars' | 'walkableTiles' | 'walkableSqm' | 'bboxSqm'>,
  built: { grid: TileZone[][]; pillars: Array<[number, number]> }
): SectorDef {
  const walkableTiles = countWalkableTiles(built.grid);
  const tileArea = base.tileSize * base.tileSize;
  return {
    ...base,
    grid: built.grid,
    pillars: built.pillars,
    walkableTiles,
    walkableSqm: Math.round(walkableTiles * tileArea),
    bboxSqm: Math.round(base.cols * base.rows * tileArea),
  };
}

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
      spawnTiles: [[2, 16], [2, 17], [2, 36], [2, 37]],
      coreTiles: [[65, 26], [65, 27]],
      playerSpawnTile: [56, 26],
      playerStartYaw: Math.PI / 2,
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
      skylights: [
        { col: 12, row: 26, radius: 5.5 },
        { col: 37, row: 16, radius: 6.2 },
        { col: 37, row: 37, radius: 6.2 },
        { col: 62, row: 26, radius: 5.8 },
      ],
      windowWalls: [
        { id: 'al_n', side: 'north', start: 29, end: 46, edgeIndex: 3, windowBottomY: 2.2, windowTopY: 13.5 },
        { id: 'al_s', side: 'south', start: 29, end: 46, edgeIndex: 50, windowBottomY: 2.2, windowTopY: 13.5 },
      ],
      boostPads: [
        { id: 'al_bp_1', col: 50, row: 26, dirX: -1, dirZ: 0, speed: 34, color: '#ffaa3b' },
        { id: 'al_bp_2', col: 25, row: 26, dirX: 1, dirZ: 0, speed: 34, color: '#56e8ff' },
        { id: 'al_bp_3', col: 37, row: 11, dirX: 0, dirZ: 1, speed: 32, color: '#ffaa3b' },
        { id: 'al_bp_4', col: 37, row: 42, dirX: 0, dirZ: -1, speed: 32, color: '#ffaa3b' },
      ],
      props: [
        {
          id: 'al_vent',
          kind: 'airlock_vent',
          label: 'VENT AIRLOCK',
          description: 'Decompresses the west breach bays, yanking small/medium aliens backward.',
          col: 8,
          row: 26,
          targetCol: 2,
          targetRow: 26,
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
          col: 34,
          row: 24,
          targetCol: 34,
          targetRow: 27,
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
          col: 58,
          row: 26,
          targetCol: 58,
          targetRow: 26,
          effectRadius: 30,
          cooldown: 22,
          activeDuration: 8.0,
          accentColor: '#ffd166',
        },
      ],
      waves: makeWaves([
        {
          title: 'First Hull Breach',
          hpScale: 0.9,
          entries: [
            { species: 'drone', count: 16, interval: 0.65, delay: 0 },
            { species: 'drone', count: 12, interval: 0.55, delay: 14 },
          ],
        },
        {
          title: 'Docking Bay Skirmish',
          hpScale: 1.0,
          entries: [
            { species: 'drone', count: 20, interval: 0.55, delay: 0 },
            { species: 'stalker', count: 5, interval: 1.8, delay: 6 },
            { species: 'drone', count: 14, interval: 0.5, delay: 18 },
          ],
        },
        {
          title: 'Freight Bridge Swarm',
          hpScale: 1.08,
          entries: [
            { species: 'drone', count: 22, interval: 0.48, delay: 0 },
            { species: 'stalker', count: 8, interval: 1.4, delay: 5 },
            { species: 'squid', count: 3, interval: 3.0, delay: 12 },
          ],
        },
        {
          title: 'Shadowed Pallets',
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
          hpScale: 1.25,
          bountyScale: 1.15,
          entries: [
            { species: 'drone', count: 32, interval: 0.36, delay: 0 },
            { species: 'stalker', count: 12, interval: 1.0, delay: 4 },
            { species: 'spitter', count: 5, interval: 2.2, delay: 9 },
            { species: 'squid', count: 6, interval: 1.9, delay: 12 },
            { species: 'juggernaut', count: 2, interval: 5.5, delay: 18 },
          ],
        },
      ]),
    },
    buildAirlockGrid()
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
      spawnTiles: [[2, 14], [2, 39], [12, 4]],
      coreTiles: [[64, 26], [64, 27]],
      playerSpawnTile: [56, 26],
      playerStartYaw: Math.PI / 2,
      startingScrapBonus: 550,
      clearBonusScrap: 600,
      enemyPreview: ['stalker', 'squid', 'drone', 'spitter'],
      unlocksWeaponsOnEnter: ['shotgun'],
      unlocksTowersOnEnter: ['cryo', 'wall_blades'],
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
      skylights: [
        { col: 11, row: 26, radius: 5.8 },
        { col: 35, row: 7, radius: 5.2 },
        { col: 35, row: 26, radius: 6.4 },
        { col: 35, row: 46, radius: 5.2 },
        { col: 60, row: 26, radius: 5.8 },
      ],
      windowWalls: [
        { id: 'cr_n', side: 'north', start: 23, end: 48, edgeIndex: 3, windowBottomY: 1.8, windowTopY: 15.0 },
        { id: 'cr_s', side: 'south', start: 23, end: 48, edgeIndex: 50, windowBottomY: 1.8, windowTopY: 15.0 },
      ],
      boostPads: [
        { id: 'cr_bp_1', col: 50, row: 26, dirX: -1, dirZ: 0, speed: 34, color: '#62ebff' },
        { id: 'cr_bp_2', col: 22, row: 26, dirX: 1, dirZ: 0, speed: 34, color: '#62ebff' },
        { id: 'cr_bp_3', col: 35, row: 10, dirX: 0, dirZ: 1, speed: 32, color: '#a8f8ff' },
        { id: 'cr_bp_4', col: 35, row: 43, dirX: 0, dirZ: -1, speed: 32, color: '#a8f8ff' },
      ],
      props: [
        {
          id: 'cr_valve',
          kind: 'cryo_valve',
          label: 'BURST N2 VALVE',
          description: 'Floods the central Med-Bay with liquid-nitrogen mist, flash-freezing swarms.',
          col: 31,
          row: 23,
          targetCol: 35,
          targetRow: 26,
          effectRadius: 20,
          cooldown: 16,
          activeDuration: 5.0,
          accentColor: '#66f0ff',
        },
        {
          id: 'cr_decoy',
          kind: 'holo_decoy',
          label: 'COFFEE DECOY',
          description: 'Broadcasts "FREE COFFEE IN SEC B" lure dragging Stalkers off sleeper lanes.',
          col: 18,
          row: 26,
          targetCol: 18,
          targetRow: 26,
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
          col: 57,
          row: 26,
          targetCol: 57,
          targetRow: 26,
          effectRadius: 30,
          cooldown: 22,
          activeDuration: 8.0,
          accentColor: '#ffd166',
        },
      ],
      waves: makeWaves([
        {
          title: 'Cracked Pod',
          hpScale: 1.15,
          entries: [
            { species: 'stalker', count: 8, interval: 1.4, delay: 0 },
            { species: 'drone', count: 22, interval: 0.45, delay: 3 },
          ],
        },
        {
          title: 'Frost Corridor Flank',
          hpScale: 1.25,
          entries: [
            { species: 'stalker', count: 12, interval: 1.15, delay: 0 },
            { species: 'squid', count: 6, interval: 2.0, delay: 4 },
            { species: 'drone', count: 24, interval: 0.42, delay: 10 },
          ],
        },
        {
          title: 'Sleeper Vault Siege',
          hpScale: 1.35,
          entries: [
            { species: 'spitter', count: 7, interval: 1.8, delay: 0 },
            { species: 'stalker', count: 14, interval: 1.0, delay: 4 },
            { species: 'juggernaut', count: 2, interval: 6.0, delay: 12 },
            { species: 'squid', count: 7, interval: 1.8, delay: 15 },
          ],
        },
        {
          title: 'Absolute Zero Panic',
          hpScale: 1.45,
          entries: [
            { species: 'drone', count: 36, interval: 0.32, delay: 0 },
            { species: 'stalker', count: 16, interval: 0.85, delay: 3 },
            { species: 'spitter', count: 8, interval: 1.5, delay: 8 },
            { species: 'juggernaut', count: 3, interval: 4.5, delay: 14 },
          ],
        },
        {
          title: 'Med-Bay Lockdown',
          hpScale: 1.55,
          bountyScale: 1.2,
          entries: [
            { species: 'stalker', count: 18, interval: 0.8, delay: 0 },
            { species: 'squid', count: 10, interval: 1.4, delay: 3 },
            { species: 'spitter', count: 9, interval: 1.4, delay: 7 },
            { species: 'juggernaut', count: 4, interval: 4.0, delay: 12 },
            { species: 'drone', count: 36, interval: 0.3, delay: 18 },
          ],
        },
      ]),
    },
    buildCryoGrid()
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
      spawnTiles: [[2, 14], [2, 27], [2, 40]],
      coreTiles: [[64, 26], [64, 27]],
      playerSpawnTile: [56, 26],
      playerStartYaw: Math.PI / 2,
      startingScrapBonus: 650,
      clearBonusScrap: 750,
      enemyPreview: ['spitter', 'juggernaut', 'stalker', 'drone'],
      unlocksWeaponsOnEnter: ['plasma'],
      unlocksTowersOnEnter: ['arc', 'wall_flame'],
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
      skylights: [
        { col: 10, row: 26, radius: 5.2 },
        { col: 35, row: 14, radius: 6.0 },
        { col: 35, row: 39, radius: 6.0 },
        { col: 61, row: 26, radius: 5.6 },
      ],
      windowWalls: [
        { id: 'sm_n', side: 'north', start: 26, end: 45, edgeIndex: 4, windowBottomY: 3.0, windowTopY: 18.0 },
        { id: 'sm_s', side: 'south', start: 26, end: 45, edgeIndex: 49, windowBottomY: 3.0, windowTopY: 18.0 },
      ],
      boostPads: [
        { id: 'sm_bp_1', col: 47, row: 26, dirX: -1, dirZ: 0, speed: 35, color: '#ff7224' },
        { id: 'sm_bp_2', col: 25, row: 26, dirX: 1, dirZ: 0, speed: 35, color: '#ffbe54' },
        { id: 'sm_bp_3', col: 35, row: 10, dirX: 0, dirZ: 1, speed: 32, color: '#ff7224' },
        { id: 'sm_bp_4', col: 35, row: 43, dirX: 0, dirZ: -1, speed: 32, color: '#ff7224' },
      ],
      props: [
        {
          id: 'sm_drop',
          kind: 'cargo_drop',
          label: 'DROP SLAG INGOT',
          description: 'Crashes a molten steel ingot across the central crucible bridge.',
          col: 35,
          row: 23,
          targetCol: 35,
          targetRow: 26,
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
          col: 48,
          row: 38,
          targetCol: 50,
          targetRow: 41,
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
          col: 58,
          row: 26,
          targetCol: 58,
          targetRow: 26,
          effectRadius: 32,
          cooldown: 22,
          activeDuration: 8.0,
          accentColor: '#ffd166',
        },
      ],
      waves: makeWaves([
        {
          title: 'Caustic Ignition',
          hpScale: 1.35,
          entries: [
            { species: 'spitter', count: 8, interval: 1.6, delay: 0 },
            { species: 'drone', count: 28, interval: 0.4, delay: 3 },
          ],
        },
        {
          title: 'Slag Bridge Artillery',
          hpScale: 1.45,
          entries: [
            { species: 'spitter', count: 12, interval: 1.35, delay: 0 },
            { species: 'juggernaut', count: 3, interval: 4.5, delay: 5 },
            { species: 'stalker', count: 12, interval: 1.0, delay: 8 },
          ],
        },
        {
          title: 'Crucible Stampede',
          hpScale: 1.6,
          entries: [
            { species: 'juggernaut', count: 5, interval: 3.8, delay: 0 },
            { species: 'drone', count: 36, interval: 0.32, delay: 4 },
            { species: 'spitter', count: 10, interval: 1.4, delay: 10 },
            { species: 'squid', count: 8, interval: 1.6, delay: 14 },
          ],
        },
        {
          title: 'Smelter Meltdown',
          hpScale: 1.75,
          entries: [
            { species: 'spitter', count: 15, interval: 1.15, delay: 0 },
            { species: 'stalker', count: 18, interval: 0.78, delay: 4 },
            { species: 'juggernaut', count: 6, interval: 3.5, delay: 9 },
            { species: 'squid', count: 9, interval: 1.5, delay: 14 },
          ],
        },
        {
          title: 'Furnace Heart Siege',
          hpScale: 1.9,
          bountyScale: 1.25,
          entries: [
            { species: 'juggernaut', count: 8, interval: 3.2, delay: 0 },
            { species: 'spitter', count: 16, interval: 1.1, delay: 4 },
            { species: 'drone', count: 44, interval: 0.28, delay: 8 },
            { species: 'stalker', count: 18, interval: 0.75, delay: 14 },
            { species: 'squid', count: 10, interval: 1.4, delay: 18 },
          ],
        },
      ]),
    },
    buildSmelterGrid()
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
      spawnTiles: [[2, 12], [2, 41], [35, 5], [35, 48]],
      coreTiles: [[64, 26], [64, 27]],
      playerSpawnTile: [56, 26],
      playerStartYaw: Math.PI / 2,
      startingScrapBonus: 800,
      clearBonusScrap: 900,
      enemyPreview: ['squid', 'stalker', 'spitter', 'juggernaut'],
      unlocksWeaponsOnEnter: ['laser'],
      unlocksTowersOnEnter: ['ceil_laser'],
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
      skylights: [
        { col: 20, row: 26, radius: 6.5 },
        { col: 35, row: 26, radius: 8.5 },
        { col: 50, row: 26, radius: 6.5 },
      ],
      windowWalls: [
        { id: 'hy_n', side: 'north', start: 18, end: 52, edgeIndex: 5, windowBottomY: 1.5, windowTopY: 24.0, isPanoramicHero: true },
        { id: 'hy_s', side: 'south', start: 18, end: 52, edgeIndex: 48, windowBottomY: 1.5, windowTopY: 24.0, isPanoramicHero: true },
      ],
      boostPads: [
        { id: 'hy_bp_1', col: 52, row: 26, dirX: -1, dirZ: 0, speed: 36, color: '#4effb0' },
        { id: 'hy_bp_2', col: 19, row: 26, dirX: 1, dirZ: 0, speed: 36, color: '#4effb0' },
        { id: 'hy_bp_3', col: 35, row: 14, dirX: 0, dirZ: 1, speed: 34, color: '#78f4ff' },
        { id: 'hy_bp_4', col: 35, row: 39, dirX: 0, dirZ: -1, speed: 34, color: '#78f4ff' },
      ],
      props: [
        {
          id: 'hy_cryo',
          kind: 'cryo_valve',
          label: 'MIST COOLANT BURST',
          description: 'Releases sub-zero greenhouse mist slowing airborne squids & ground crawlers.',
          col: 28,
          row: 26,
          targetCol: 35,
          targetRow: 26,
          effectRadius: 24,
          cooldown: 16,
          activeDuration: 5.5,
          accentColor: '#66f0ff',
        },
        {
          id: 'hy_decoy',
          kind: 'holo_decoy',
          label: 'POLLEN LURE BEACON',
          description: 'Draws Stalkers & Mind-Squids into the central biodome killzone.',
          col: 42,
          row: 26,
          targetCol: 42,
          targetRow: 26,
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
          col: 58,
          row: 26,
          targetCol: 58,
          targetRow: 26,
          effectRadius: 34,
          cooldown: 22,
          activeDuration: 8.5,
          accentColor: '#ffd166',
        },
      ],
      waves: makeWaves([
        {
          title: 'Canopy Descent',
          hpScale: 1.75,
          entries: [
            { species: 'squid', count: 10, interval: 1.35, delay: 0 },
            { species: 'drone', count: 32, interval: 0.35, delay: 3 },
          ],
        },
        {
          title: 'Overgrown Flankers',
          hpScale: 1.9,
          entries: [
            { species: 'squid', count: 12, interval: 1.25, delay: 0 },
            { species: 'stalker', count: 18, interval: 0.78, delay: 4 },
            { species: 'spitter', count: 10, interval: 1.4, delay: 10 },
          ],
        },
        {
          title: 'Four-Way Bloom',
          hpScale: 2.0,
          entries: [
            { species: 'drone', count: 42, interval: 0.28, delay: 0 },
            { species: 'squid', count: 14, interval: 1.15, delay: 4 },
            { species: 'juggernaut', count: 5, interval: 3.6, delay: 10 },
            { species: 'spitter', count: 12, interval: 1.3, delay: 16 },
          ],
        },
        {
          title: 'Skylight Swarm',
          hpScale: 2.15,
          entries: [
            { species: 'squid', count: 18, interval: 1.0, delay: 0 },
            { species: 'stalker', count: 22, interval: 0.7, delay: 5 },
            { species: 'juggernaut', count: 6, interval: 3.3, delay: 11 },
            { species: 'spitter', count: 14, interval: 1.2, delay: 16 },
          ],
        },
        {
          title: 'Greenhouse Siege',
          hpScale: 2.28,
          entries: [
            { species: 'juggernaut', count: 8, interval: 2.9, delay: 0 },
            { species: 'squid', count: 20, interval: 0.9, delay: 3 },
            { species: 'drone', count: 48, interval: 0.26, delay: 7 },
            { species: 'spitter', count: 15, interval: 1.1, delay: 12 },
          ],
        },
        {
          title: 'Bio-Dome Sovereign',
          hpScale: 2.45,
          bountyScale: 1.3,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 4 },
            { species: 'squid', count: 18, interval: 1.0, delay: 0 },
            { species: 'stalker', count: 20, interval: 0.72, delay: 6 },
            { species: 'juggernaut', count: 6, interval: 3.4, delay: 14 },
          ],
        },
      ]),
    },
    buildHydroponicsGrid()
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
      spawnTiles: [[2, 10], [2, 26], [2, 43], [36, 4]],
      coreTiles: [[64, 26], [64, 27]],
      playerSpawnTile: [56, 26],
      playerStartYaw: Math.PI / 2,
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
      skylights: [
        { col: 14, row: 26, radius: 5.5 },
        { col: 36, row: 26, radius: 6.5 },
        { col: 58, row: 26, radius: 5.5 },
      ],
      windowWalls: [
        { id: 'cm_n', side: 'north', start: 18, end: 52, edgeIndex: 4, windowBottomY: 2.0, windowTopY: 15.5 },
        { id: 'cm_s', side: 'south', start: 18, end: 52, edgeIndex: 49, windowBottomY: 2.0, windowTopY: 15.5 },
      ],
      boostPads: [
        { id: 'cm_bp_1', col: 52, row: 26, dirX: -1, dirZ: 0, speed: 36, color: '#ff70d6' },
        { id: 'cm_bp_2', col: 19, row: 26, dirX: 1, dirZ: 0, speed: 36, color: '#5ae2ff' },
        { id: 'cm_bp_3', col: 36, row: 9, dirX: 0, dirZ: 1, speed: 34, color: '#ff70d6' },
        { id: 'cm_bp_4', col: 36, row: 44, dirX: 0, dirZ: -1, speed: 34, color: '#ff70d6' },
      ],
      props: [
        {
          id: 'cm_decoy',
          kind: 'holo_decoy',
          label: 'DINER JINGLE LURE',
          description: 'Plays the retro galley coffee jingle, pulling alien packs into the plaza.',
          col: 35,
          row: 26,
          targetCol: 35,
          targetRow: 26,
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
          col: 22,
          row: 23,
          targetCol: 22,
          targetRow: 26,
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
          col: 58,
          row: 26,
          targetCol: 58,
          targetRow: 26,
          effectRadius: 34,
          cooldown: 22,
          activeDuration: 8.5,
          accentColor: '#5ae2ff',
        },
      ],
      waves: makeWaves([
        {
          title: 'Rush Hour',
          hpScale: 2.1,
          entries: [
            { species: 'juggernaut', count: 5, interval: 3.4, delay: 0 },
            { species: 'drone', count: 40, interval: 0.3, delay: 2 },
            { species: 'stalker', count: 16, interval: 0.85, delay: 6 },
          ],
        },
        {
          title: 'Heavy Armor Column',
          hpScale: 2.25,
          entries: [
            { species: 'juggernaut', count: 8, interval: 2.9, delay: 0 },
            { species: 'spitter', count: 14, interval: 1.15, delay: 4 },
            { species: 'squid', count: 12, interval: 1.25, delay: 8 },
          ],
        },
        {
          title: 'Monorail Ambush',
          hpScale: 2.4,
          entries: [
            { species: 'stalker', count: 24, interval: 0.65, delay: 0 },
            { species: 'juggernaut', count: 9, interval: 2.7, delay: 5 },
            { species: 'drone', count: 48, interval: 0.25, delay: 10 },
          ],
        },
        {
          title: 'Promenade Stampede',
          hpScale: 2.55,
          entries: [
            { species: 'spitter', count: 18, interval: 1.0, delay: 0 },
            { species: 'squid', count: 16, interval: 1.05, delay: 3 },
            { species: 'juggernaut', count: 10, interval: 2.6, delay: 8 },
          ],
        },
        {
          title: 'Neon Last Stand',
          hpScale: 2.7,
          entries: [
            { species: 'drone', count: 56, interval: 0.22, delay: 0 },
            { species: 'stalker', count: 26, interval: 0.6, delay: 4 },
            { species: 'juggernaut', count: 11, interval: 2.4, delay: 10 },
            { species: 'spitter', count: 18, interval: 0.95, delay: 14 },
          ],
        },
        {
          title: 'Plaza Matriarch Break',
          hpScale: 2.85,
          bountyScale: 1.35,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 3 },
            { species: 'juggernaut', count: 8, interval: 2.8, delay: 0 },
            { species: 'squid', count: 16, interval: 1.0, delay: 5 },
            { species: 'stalker', count: 24, interval: 0.62, delay: 12 },
          ],
        },
      ]),
    },
    buildCommonsGrid()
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
      spawnTiles: [[2, 12], [2, 26], [2, 41], [28, 4]],
      coreTiles: [[63, 26], [63, 27]],
      playerSpawnTile: [56, 26],
      playerStartYaw: Math.PI / 2,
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
      skylights: [
        { col: 14, row: 26, radius: 5.5 },
        { col: 38, row: 26, radius: 7.0 },
        { col: 56, row: 26, radius: 7.2 },
      ],
      windowWalls: [
        { id: 'br_e', side: 'east', start: 9, end: 44, edgeIndex: 69, windowBottomY: 1.0, windowTopY: 21.5, isPanoramicHero: true },
        { id: 'br_n', side: 'north', start: 26, end: 52, edgeIndex: 3, windowBottomY: 1.5, windowTopY: 20.5, isPanoramicHero: true },
        { id: 'br_s', side: 'south', start: 26, end: 52, edgeIndex: 50, windowBottomY: 1.5, windowTopY: 20.5, isPanoramicHero: true },
      ],
      boostPads: [
        { id: 'br_bp_1', col: 52, row: 26, dirX: -1, dirZ: 0, speed: 38, color: '#56e8ff' },
        { id: 'br_bp_2', col: 20, row: 26, dirX: 1, dirZ: 0, speed: 38, color: '#ffd178' },
        { id: 'br_bp_3', col: 38, row: 11, dirX: 0, dirZ: 1, speed: 35, color: '#56e8ff' },
        { id: 'br_bp_4', col: 38, row: 42, dirX: 0, dirZ: -1, speed: 35, color: '#56e8ff' },
      ],
      props: [
        {
          id: 'br_shutter',
          kind: 'blast_shutter',
          label: 'BLAST BULKHEAD',
          description: 'Seals the bridge mid-lane temporarily to funnel swarms into Rail Obelisks.',
          col: 28,
          row: 23,
          targetCol: 22,
          targetRow: 26,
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
          col: 46,
          row: 26,
          targetCol: 46,
          targetRow: 26,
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
          col: 57,
          row: 26,
          targetCol: 57,
          targetRow: 26,
          effectRadius: 34,
          cooldown: 22,
          activeDuration: 9.0,
          accentColor: '#ffd166',
        },
      ],
      waves: makeWaves([
        {
          title: 'Bow Glass Impact',
          hpScale: 2.55,
          entries: [
            { species: 'squid', count: 16, interval: 1.0, delay: 0 },
            { species: 'stalker', count: 22, interval: 0.65, delay: 4 },
            { species: 'spitter', count: 12, interval: 1.2, delay: 8 },
          ],
        },
        {
          title: 'Starlight Flank',
          hpScale: 2.75,
          entries: [
            { species: 'juggernaut', count: 10, interval: 2.5, delay: 0 },
            { species: 'drone', count: 48, interval: 0.24, delay: 4 },
            { species: 'squid', count: 18, interval: 0.9, delay: 10 },
          ],
        },
        {
          title: 'Bridge Breach Alpha',
          hpScale: 2.95,
          entries: [
            { species: 'spitter', count: 20, interval: 0.9, delay: 0 },
            { species: 'stalker', count: 26, interval: 0.58, delay: 3 },
            { species: 'juggernaut', count: 11, interval: 2.4, delay: 9 },
          ],
        },
        {
          title: 'Command Deck Surge',
          hpScale: 3.1,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 6 },
            { species: 'squid', count: 20, interval: 0.88, delay: 0 },
            { species: 'juggernaut', count: 9, interval: 2.6, delay: 12 },
            { species: 'drone', count: 52, interval: 0.22, delay: 16 },
          ],
        },
        {
          title: 'Helm Holdout',
          hpScale: 3.3,
          entries: [
            { species: 'juggernaut', count: 14, interval: 2.2, delay: 0 },
            { species: 'spitter', count: 22, interval: 0.85, delay: 4 },
            { species: 'stalker', count: 28, interval: 0.55, delay: 10 },
          ],
        },
        {
          title: 'Nebula Reckoning',
          hpScale: 3.5,
          bountyScale: 1.4,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 2 },
            { species: 'squid', count: 24, interval: 0.82, delay: 0 },
            { species: 'juggernaut', count: 12, interval: 2.3, delay: 8 },
            { species: 'spitter', count: 20, interval: 0.9, delay: 14 },
          ],
        },
      ]),
    },
    buildBridgeGrid()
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
      spawnTiles: [[2, 10], [2, 26], [2, 43], [35, 3], [35, 50]],
      coreTiles: [[35, 26], [36, 26]],
      playerSpawnTile: [44, 26],
      playerStartYaw: Math.PI / 2,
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
      skylights: [
        { col: 35.5, row: 26.5, radius: 9.0 },
        { col: 14, row: 26, radius: 5.5 },
        { col: 57, row: 26, radius: 5.5 },
      ],
      windowWalls: [
        { id: 'xc_n', side: 'north', start: 18, end: 52, edgeIndex: 3, windowBottomY: 2.0, windowTopY: 25.0, isPanoramicHero: true },
        { id: 'xc_s', side: 'south', start: 18, end: 52, edgeIndex: 50, windowBottomY: 2.0, windowTopY: 25.0, isPanoramicHero: true },
      ],
      boostPads: [
        { id: 'xc_bp_1', col: 14, row: 26, dirX: 1, dirZ: 0, speed: 40, color: '#d05bff' },
        { id: 'xc_bp_2', col: 57, row: 26, dirX: -1, dirZ: 0, speed: 40, color: '#d05bff' },
        { id: 'xc_bp_3', col: 35, row: 8, dirX: 0, dirZ: 1, speed: 38, color: '#56e8ff' },
        { id: 'xc_bp_4', col: 35, row: 45, dirX: 0, dirZ: -1, speed: 38, color: '#56e8ff' },
      ],
      props: [
        {
          id: 'xc_vent',
          kind: 'airlock_vent',
          label: 'WARP SIPHON PULSE',
          description: 'Opens a violet vacuum rift pulling nearby swarms away from the monolith.',
          col: 21,
          row: 26,
          targetCol: 10,
          targetRow: 26,
          effectRadius: 28,
          cooldown: 17,
          activeDuration: 4.8,
          accentColor: '#d05bff',
        },
        {
          id: 'xc_decoy',
          kind: 'holo_decoy',
          label: 'ROYAL LULLABY LURE',
          description: 'Mimics the Star-Egg pulse, distracting Stalkers & Drones into outer lanes.',
          col: 50,
          row: 26,
          targetCol: 50,
          targetRow: 26,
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
          col: 35,
          row: 33,
          targetCol: 35,
          targetRow: 26,
          effectRadius: 38,
          cooldown: 22,
          activeDuration: 9.0,
          accentColor: '#ffd166',
        },
      ],
      waves: makeWaves([
        {
          title: 'The Egg Wakes',
          hpScale: 3.1,
          entries: [
            { species: 'stalker', count: 24, interval: 0.6, delay: 0 },
            { species: 'squid', count: 18, interval: 0.9, delay: 4 },
            { species: 'juggernaut', count: 10, interval: 2.5, delay: 10 },
          ],
        },
        {
          title: 'Abyssal Tide',
          hpScale: 3.3,
          entries: [
            { species: 'drone', count: 60, interval: 0.2, delay: 0 },
            { species: 'spitter', count: 22, interval: 0.85, delay: 4 },
            { species: 'juggernaut', count: 12, interval: 2.3, delay: 9 },
          ],
        },
        {
          title: 'Warp Ring Assault',
          hpScale: 3.55,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 4 },
            { species: 'squid', count: 22, interval: 0.8, delay: 0 },
            { species: 'stalker', count: 26, interval: 0.56, delay: 8 },
          ],
        },
        {
          title: 'Royal Guard Phalanx',
          hpScale: 3.75,
          entries: [
            { species: 'juggernaut', count: 16, interval: 2.0, delay: 0 },
            { species: 'spitter', count: 24, interval: 0.82, delay: 4 },
            { species: 'squid', count: 24, interval: 0.78, delay: 10 },
          ],
        },
        {
          title: 'Sub-Deck Rupture',
          hpScale: 3.95,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 2 },
            { species: 'juggernaut', count: 14, interval: 2.1, delay: 6 },
            { species: 'drone', count: 64, interval: 0.19, delay: 10 },
            { species: 'spitter', count: 24, interval: 0.8, delay: 14 },
          ],
        },
        {
          title: 'Cradle Matriarch Vanguard',
          hpScale: 4.2,
          bountyScale: 1.45,
          entries: [
            { species: 'matriarch', count: 2, interval: 12.0, delay: 3 },
            { species: 'squid', count: 24, interval: 0.76, delay: 0 },
            { species: 'stalker', count: 30, interval: 0.5, delay: 6 },
            { species: 'juggernaut', count: 12, interval: 2.2, delay: 14 },
          ],
        },
      ]),
    },
    buildXenocryptGrid()
  ),

  // ================= SECTOR 8 (FINALE): GRAND STARLIGHT ATRIUM — 50m HIGH CEILING! (7 waves) =================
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
      spawnTiles: [
        [3, 35], [3, 36], // West Cargo Airlock flank
        [84, 35], [84, 36], // East Bridge flank
        [43, 3], [44, 3], // North Cryo flank
        [43, 68], [44, 68], // South Smelter flank
      ],
      coreTiles: [[43, 35], [44, 35], [43, 36], [44, 36]],
      playerSpawnTile: [43, 47],
      playerStartYaw: 0,
      startingScrapBonus: 2200,
      clearBonusScrap: 5000,
      enemyPreview: ['matriarch', 'juggernaut', 'squid', 'spitter', 'stalker', 'drone'],
      unlocksWeaponsOnEnter: ['pistol', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity'],
      unlocksTowersOnEnter: ['barricade', 'sentry', 'arc', 'cryo', 'rail', 'spikes', 'wall_blades', 'wall_flame', 'ceil_laser', 'ceil_crusher'],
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
      skylights: [
        { col: 43.5, row: 35.5, radius: 13.0 }, // Monumental overhead cathedral dome oculus!
        { col: 22, row: 35.5, radius: 7.5 },
        { col: 65, row: 35.5, radius: 7.5 },
        { col: 43.5, row: 17, radius: 7.5 },
        { col: 43.5, row: 54, radius: 7.5 },
      ],
      // COLOSSAL 38m-tall panoramic space windows wrapping ALL FOUR sides of the 50m atrium!
      windowWalls: [
        { id: 'at_n_w', side: 'north', start: 8, end: 32, edgeIndex: 2, windowBottomY: 2.0, windowTopY: 42.0, isPanoramicHero: true },
        { id: 'at_n_e', side: 'north', start: 55, end: 79, edgeIndex: 2, windowBottomY: 2.0, windowTopY: 42.0, isPanoramicHero: true },
        { id: 'at_s_w', side: 'south', start: 8, end: 32, edgeIndex: 69, windowBottomY: 2.0, windowTopY: 42.0, isPanoramicHero: true },
        { id: 'at_s_e', side: 'south', start: 55, end: 79, edgeIndex: 69, windowBottomY: 2.0, windowTopY: 42.0, isPanoramicHero: true },
        { id: 'at_w_n', side: 'west', start: 6, end: 24, edgeIndex: 2, windowBottomY: 2.0, windowTopY: 42.0, isPanoramicHero: true },
        { id: 'at_w_s', side: 'west', start: 47, end: 65, edgeIndex: 2, windowBottomY: 2.0, windowTopY: 42.0, isPanoramicHero: true },
        { id: 'at_e_n', side: 'east', start: 6, end: 24, edgeIndex: 85, windowBottomY: 2.0, windowTopY: 42.0, isPanoramicHero: true },
        { id: 'at_e_s', side: 'east', start: 47, end: 65, edgeIndex: 85, windowBottomY: 2.0, windowTopY: 42.0, isPanoramicHero: true },
      ],
      // Outer expressway ring of Mag-Lev Boost Pads so Patch rockets around all 4 flanks!
      boostPads: [
        { id: 'at_bp_nw', col: 28, row: 18, dirX: 1, dirZ: 0, speed: 44, color: '#ffd166' },
        { id: 'at_bp_ne', col: 59, row: 18, dirX: 0, dirZ: 1, speed: 44, color: '#56e8ff' },
        { id: 'at_bp_se', col: 59, row: 53, dirX: -1, dirZ: 0, speed: 44, color: '#ffd166' },
        { id: 'at_bp_sw', col: 28, row: 53, dirX: 0, dirZ: -1, speed: 44, color: '#56e8ff' },
        { id: 'at_bp_w', col: 22, row: 35, dirX: -1, dirZ: 0, speed: 42, color: '#ffd166' },
        { id: 'at_bp_e', col: 65, row: 35, dirX: 1, dirZ: 0, speed: 42, color: '#ffd166' },
        { id: 'at_bp_n', col: 43, row: 16, dirX: 0, dirZ: -1, speed: 42, color: '#56e8ff' },
        { id: 'at_bp_s', col: 43, row: 55, dirX: 0, dirZ: 1, speed: 42, color: '#56e8ff' },
      ],
      props: [
        {
          id: 'at_repair',
          kind: 'repair_terminal',
          label: 'AEGIS PRIME OVERDRIVE',
          description: 'Full-rotunda patch burst & +35% fire rate overdrive across the central plaza.',
          col: 43,
          row: 41,
          targetCol: 43,
          targetRow: 35,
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
          col: 43,
          row: 22,
          targetCol: 43,
          targetRow: 18,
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
          col: 24,
          row: 32,
          targetCol: 20,
          targetRow: 35,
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
          col: 63,
          row: 35,
          targetCol: 65,
          targetRow: 35,
          effectRadius: 30,
          cooldown: 18,
          activeDuration: 6.5,
          accentColor: '#56e8ff',
        },
      ],
      waves: makeWaves([
        {
          title: 'Four Flanks Open',
          hpScale: 3.4,
          entries: [
            { species: 'drone', count: 50, interval: 0.24, delay: 0 },
            { species: 'stalker', count: 24, interval: 0.62, delay: 3 },
            { species: 'squid', count: 16, interval: 0.95, delay: 6 },
          ],
        },
        {
          title: 'Glass Breakers',
          hpScale: 3.7,
          entries: [
            { species: 'squid', count: 24, interval: 0.78, delay: 0 },
            { species: 'spitter', count: 22, interval: 0.85, delay: 4 },
            { species: 'juggernaut', count: 12, interval: 2.3, delay: 8 },
          ],
        },
        {
          title: 'Starlight Stampede',
          hpScale: 4.0,
          entries: [
            { species: 'juggernaut', count: 16, interval: 2.0, delay: 0 },
            { species: 'stalker', count: 32, interval: 0.48, delay: 4 },
            { species: 'drone', count: 64, interval: 0.19, delay: 8 },
            { species: 'squid', count: 22, interval: 0.8, delay: 14 },
          ],
        },
        {
          title: 'First Sovereign Descent',
          hpScale: 4.25,
          entries: [
            { species: 'matriarch', count: 1, interval: 1.0, delay: 4 },
            { species: 'spitter', count: 26, interval: 0.75, delay: 0 },
            { species: 'juggernaut', count: 14, interval: 2.1, delay: 10 },
            { species: 'squid', count: 26, interval: 0.72, delay: 15 },
          ],
        },
        {
          title: 'Cathedral Crossfire',
          hpScale: 4.5,
          entries: [
            { species: 'drone', count: 72, interval: 0.18, delay: 0 },
            { species: 'stalker', count: 36, interval: 0.45, delay: 3 },
            { species: 'juggernaut', count: 18, interval: 1.9, delay: 8 },
            { species: 'spitter', count: 26, interval: 0.76, delay: 12 },
          ],
        },
        {
          title: 'Twin Matriarch Siege',
          hpScale: 4.8,
          entries: [
            { species: 'matriarch', count: 2, interval: 10.0, delay: 3 },
            { species: 'squid', count: 28, interval: 0.7, delay: 0 },
            { species: 'juggernaut', count: 16, interval: 2.0, delay: 8 },
            { species: 'stalker', count: 32, interval: 0.5, delay: 14 },
          ],
        },
        {
          title: 'APEX FINALE: Quiet Stars',
          hpScale: 5.2,
          bountyScale: 1.6,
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
    },
    buildGrandAtriumGrid()
  ),
];

export const SECTOR_ORDER: SectorId[] = SECTORS.map((s) => s.id);

export const SECTOR_MAP: Record<SectorId, SectorDef> = Object.fromEntries(
  SECTORS.map((s) => [s.id, s])
) as Record<SectorId, SectorDef>;

export const TOTAL_PLAYABLE_WALKABLE_SQM = SECTORS.reduce((sum, s) => sum + s.walkableSqm, 0);
export const TOTAL_PLAYABLE_BBOX_SQM = SECTORS.reduce((sum, s) => sum + s.bboxSqm, 0);
export const WALKABLE_AREA_MULTIPLIER = TOTAL_PLAYABLE_WALKABLE_SQM / ORIGINAL_MAP_WALKABLE_SQM;
export const BBOX_AREA_MULTIPLIER = TOTAL_PLAYABLE_BBOX_SQM / ORIGINAL_MAP_BBOX_SQM;
export const TOTAL_CAMPAIGN_WAVES = SECTORS.reduce((sum, s) => sum + s.waves.length, 0);
