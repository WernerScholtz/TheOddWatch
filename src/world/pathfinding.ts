import type { TileZone, TowerType, WingId } from '../types';
import { sectorGridToWorld, type SectorDef } from '../game/sectors';
import { decorColliders } from './decorFootprints';
import { MAX_STEP_UP, getSectorTerrain, type SectorTerrain } from './terrain';
import {
  ARENA_DEPTH,
  ARENA_WIDTH,
  CITADEL_MAP,
  CONDUIT_HEIGHT,
  CORE_TILES,
  GRID_COLS,
  GRID_ROWS,
  PILLAR_TILES,
  SPAWN_TILES,
  TILE_SIZE,
} from '../game/data';
import {
  CRYO_BULKHEAD_DOORS,
  SHIP_WING_ORDER,
  SHUTTER_LANE_TILES,
  getWingForTile,
} from '../game/shipLayout';
import { SwarmFlowField, type SwarmFlowProblem } from './swarmFlow';

export type RoutePreference = 'shortest' | 'north' | 'south';
export type AlienSizeTier = 'small' | 'medium' | 'large' | 'apex';

export interface FootprintSpec {
  shape: 'obb' | 'circle';
  halfW: number;
  halfD: number;
  radius: number;
}

export interface ObstacleInstance {
  id: number;
  type: TowerType;
  x: number;
  z: number;
  yaw: number;
  isBarricade: boolean;
  hpRatio: number;
  tier?: number;
}

export interface ThreatSource {
  id: number;
  type: TowerType;
  tier: number;
  x: number;
  z: number;
  radius: number;
  weight: number;
  isHazard: boolean;
  isLowBarricade: boolean;
  mountKind: 'floor' | 'wall' | 'ceiling';
  normalX: number;
  normalZ: number;
}

export interface CoverSpot {
  x: number;
  z: number;
  score: number;
  threatDist: number;
  coreDelta: number;
}

export interface HazardAhead {
  type: TowerType;
  x: number;
  z: number;
  dist: number;
  isLowBarricade: boolean;
  radius: number;
}

export interface LeapLanding {
  x: number;
  z: number;
  dist: number;
  overBarricade: boolean;
}

export function getTowerFootprintSpec(type: TowerType): FootprintSpec {
  switch (type) {
    case 'barricade':
      return { shape: 'obb', halfW: TILE_SIZE * 0.46, halfD: TILE_SIZE * 0.46, radius: TILE_SIZE * 0.46 };
    case 'rail':
      return { shape: 'obb', halfW: 1.18, halfD: 1.18, radius: 1.18 };
    case 'sentry':
      return { shape: 'circle', halfW: 1.32, halfD: 1.32, radius: 1.32 };
    case 'arc':
      return { shape: 'circle', halfW: 1.35, halfD: 1.35, radius: 1.35 };
    case 'cryo':
      return { shape: 'circle', halfW: 1.34, halfD: 1.34, radius: 1.34 };
    case 'spikes':
    case 'mag_plate':
    case 'tar':
      return { shape: 'obb', halfW: TILE_SIZE * 0.46, halfD: TILE_SIZE * 0.46, radius: TILE_SIZE * 0.46 };
    case 'mine':
      return { shape: 'circle', halfW: 0.7, halfD: 0.7, radius: 0.7 };
    default:
      return { shape: 'circle', halfW: 1.0, halfD: 1.0, radius: 1.0 };
  }
}

export function getAlienSizeTier(radius: number): AlienSizeTier {
  if (radius <= 0.95) return 'small';
  if (radius <= 1.25) return 'medium';
  if (radius <= 1.65) return 'large';
  return 'apex';
}

export function getAlienPhysicalRadius(radius: number): number {
  if (radius <= 0.85) return 0.76; // Drone
  if (radius <= 0.95) return 0.82; // Stalker
  if (radius <= 1.25) return 1.02; // Spitter
  if (radius <= 1.65) return 1.30; // Juggernaut
  return 1.72; // Brood Matriarch
}

// Minimum center-to-obstacle clearance (meters) required to route through a gap.
// Kept slightly above each tier's physical radius so aliens never snag on approved gaps
// and always reroute around gaps narrower than their body.
const TIER_CLEARANCE: Record<AlienSizeTier, number> = {
  small: 0.88,
  medium: 1.10,
  large: 1.38,
  apex: 1.82,
};

const TIER_ORDER: AlienSizeTier[] = ['small', 'medium', 'large', 'apex'];

export function signedDistToOBB(
  px: number,
  pz: number,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  yaw: number
): number {
  const dx = px - cx;
  const dz = pz - cz;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  // Inverse of Three.js Y rotation (wx = cx + x*c + z*s, wz = cz - x*s + z*c)
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const qx = Math.abs(lx) - halfW;
  const qz = Math.abs(lz) - halfD;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const inside = Math.min(Math.max(qx, qz), 0);
  return out + inside;
}

export function signedDistToFootprint(
  px: number,
  pz: number,
  cx: number,
  cz: number,
  yaw: number,
  fp: FootprintSpec
): number {
  if (fp.shape === 'circle') {
    return Math.hypot(px - cx, pz - cz) - fp.radius;
  }
  return signedDistToOBB(px, pz, cx, cz, fp.halfW, fp.halfD, yaw);
}

export function resolveCircleVsFootprint(
  px: number,
  pz: number,
  circleR: number,
  cx: number,
  cz: number,
  yaw: number,
  fp: FootprintSpec
): { x: number; z: number; hit: boolean } {
  if (fp.shape === 'circle') {
    const dx = px - cx;
    const dz = pz - cz;
    const minDist = fp.radius + circleR;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minDist * minDist) return { x: px, z: pz, hit: false };
    const d = Math.sqrt(d2) || 0.0001;
    const push = minDist - d;
    return { x: px + (dx / d) * push, z: pz + (dz / d) * push, hit: true };
  }

  const dx = px - cx;
  const dz = pz - cz;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  let lx = dx * c - dz * s;
  let lz = dx * s + dz * c;

  const clx = Math.max(-fp.halfW, Math.min(fp.halfW, lx));
  const clz = Math.max(-fp.halfD, Math.min(fp.halfD, lz));
  const rx = lx - clx;
  const rz = lz - clz;
  const d2 = rx * rx + rz * rz;

  if (d2 === 0) {
    // Center is inside OBB: push out to nearest face + circleR
    const penX = fp.halfW - Math.abs(lx);
    const penZ = fp.halfD - Math.abs(lz);
    if (penX < penZ) {
      lx = (lx >= 0 ? 1 : -1) * (fp.halfW + circleR);
    } else {
      lz = (lz >= 0 ? 1 : -1) * (fp.halfD + circleR);
    }
  } else if (d2 < circleR * circleR) {
    const d = Math.sqrt(d2);
    lx = clx + (rx / d) * circleR;
    lz = clz + (rz / d) * circleR;
  } else {
    return { x: px, z: pz, hit: false };
  }

  // Forward Three.js Y rotation back to world space
  return {
    x: cx + lx * c + lz * s,
    z: cz - lx * s + lz * c,
    hit: true,
  };
}

export function footprintsOverlap(
  ax: number,
  az: number,
  aYaw: number,
  a: FootprintSpec,
  bx: number,
  bz: number,
  bYaw: number,
  b: FootprintSpec,
  pad = 0
): boolean {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const r = a.radius + b.radius + pad;
    const dx = ax - bx;
    const dz = az - bz;
    return dx * dx + dz * dz < r * r;
  }
  if (a.shape === 'circle') {
    return signedDistToOBB(ax, az, bx, bz, b.halfW, b.halfD, bYaw) < a.radius + pad;
  }
  if (b.shape === 'circle') {
    return signedDistToOBB(bx, bz, ax, az, a.halfW, a.halfD, aYaw) < b.radius + pad;
  }

  // 2D SAT for OBB vs OBB
  const ca = Math.cos(aYaw);
  const sa = Math.sin(aYaw);
  const cb = Math.cos(bYaw);
  const sb = Math.sin(bYaw);

  const aAxes: Array<[number, number]> = [
    [ca, -sa],
    [sa, ca],
  ];
  const bAxes: Array<[number, number]> = [
    [cb, -sb],
    [sb, cb],
  ];

  const tx = bx - ax;
  const tz = bz - az;
  const ahw = a.halfW + pad * 0.5;
  const ahd = a.halfD + pad * 0.5;
  const bhw = b.halfW + pad * 0.5;
  const bhd = b.halfD + pad * 0.5;

  const axes = [...aAxes, ...bAxes];
  for (const [ux, uz] of axes) {
    const projT = Math.abs(tx * ux + tz * uz);
    const ra =
      ahw * Math.abs(aAxes[0][0] * ux + aAxes[0][1] * uz) +
      ahd * Math.abs(aAxes[1][0] * ux + aAxes[1][1] * uz);
    const rb =
      bhw * Math.abs(bAxes[0][0] * ux + bAxes[0][1] * uz) +
      bhd * Math.abs(bAxes[1][0] * ux + bAxes[1][1] * uz);
    if (projT >= ra + rb) return false;
  }
  return true;
}

export function sampleFootprintPoints(
  cx: number,
  cz: number,
  yaw: number,
  fp: FootprintSpec
): Array<[number, number]> {
  const pts: Array<[number, number]> = [[cx, cz]];
  if (fp.shape === 'circle') {
    const r = fp.radius * 0.88;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
    return pts;
  }
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const hw = fp.halfW * 0.92;
  const hd = fp.halfD * 0.92;
  const locals: Array<[number, number]> = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
    [0, -hd],
    [0, hd],
    [-hw, 0],
    [hw, 0],
  ];
  for (const [lx, lz] of locals) {
    pts.push([cx + lx * c + lz * s, cz - lx * s + lz * c]);
  }
  return pts;
}

const SUB = 4; // 0.8m cells inside 3.2m tiles
export const NAV_CELL = TILE_SIZE / SUB;
export const NAV_COLS = GRID_COLS * SUB; // 144
export const NAV_ROWS = GRID_ROWS * SUB; // 72
const NAV_COUNT = NAV_COLS * NAV_ROWS; // 10,368

const INF = 1e9;
/** Nav cells further apart in height than this belong to different decks */
const DECK_SPLIT = 1.2;
/** Per-frame time slice for re-solving swarm flow after the floor layout changes */
const FLOW_BUDGET_MS = 2.5;
const FLOW_PREFS: RoutePreference[] = ['shortest', 'north', 'south'];
/** SwarmFlowProblem sides (west, east, north, south) as DIRS indices */
const FLOW_SIDE_TO_DIR = [1, 0, 3, 2];
const DIRS: Array<[number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.4142135],
  [1, -1, 1.4142135],
  [-1, 1, 1.4142135],
  [-1, -1, 1.4142135],
];

/**
 * Fine sub-grid (0.8m cell) radius-aware Dijkstra pathfinder for free-placed & rotated
 * barricades/towers across Sector 09 Citadel.
 * - Precomputes exact static signed distance from every nav cell to chasm edges & pillar OBBs.
 * - On obstacle sync, stamps exact rotated-OBB / circle signed distances into `clearance`.
 * - Computes separate open distance fields per alien size tier (`small`, `medium`, `large`, `apex`)
 *   so small drones squeeze through gaps that wide juggernauts & the matriarch must route around.
 * - Falls back to weighted breach fields when no open gap wide enough for an alien exists anywhere,
 *   guiding aliens to attack & shatter the physical blocking tower/barricade in front of them.
 */
export class DungeonPathfinder {
  public cols = GRID_COLS;
  public rows = GRID_ROWS;
  public tileSize = TILE_SIZE;
  public sub = SUB;
  public navCell = TILE_SIZE / SUB;
  public navCols = GRID_COLS * SUB;
  public navRows = GRID_ROWS * SUB;
  private navCount = NAV_COUNT;
  public arenaWidth = ARENA_WIDTH;
  public arenaDepth = ARENA_DEPTH;
  private sectorMode = false;
  private currentMap: TileZone[][] = CITADEL_MAP;
  private pillarList: Array<[number, number]> = PILLAR_TILES;
  private spawnList: Array<[number, number]> = SPAWN_TILES;
  private coreList: Array<[number, number]> = CORE_TILES;
  private northBiasRow = 32;
  private southBiasRow = 38;

  public pillarMask: boolean[][] = [];
  public voidMask: boolean[][] = [];
  public conduitMask: boolean[][] = [];
  public lockedTileMask: boolean[][] = [];

  private unlockedWings: Set<WingId> = new Set(SHIP_WING_ORDER);
  private shutterClosed = false;
  private activeSpawnTiles: Array<[number, number]> = SPAWN_TILES.map(([c, r]) => [c, r]);

  private staticBlocked = new Uint8Array(NAV_COUNT);
  private staticClearance = new Float32Array(NAV_COUNT);
  // Flyers cross ledges and pits; in the legacy flat map these alias the ground arrays
  private airBlocked = this.staticBlocked;
  private airClearance = this.staticClearance;
  /** Bit k set: a ledge, pit or thin wall cuts the step towards DIRS[k] */
  private cutLinks = new Uint8Array(NAV_COUNT);
  private airCutLinks = new Uint8Array(NAV_COUNT);
  /** Deck height at each cell centre */
  private cellY = new Float32Array(NAV_COUNT);
  private terrain: SectorTerrain | null = null;
  /** Themed set pieces standing on the deck */
  private staticProps: Array<{ x: number; z: number; radius: number }> = [];

  private clearance = new Float32Array(NAV_COUNT);
  private safeX = new Float32Array(NAV_COUNT);
  private safeZ = new Float32Array(NAV_COUNT);
  private towerOwner = new Int32Array(NAV_COUNT); // -1 if none, else tower entity ID
  private cellBreakCost = new Float32Array(NAV_COUNT);

  private openFields: Record<AlienSizeTier, Float32Array> = {
    small: new Float32Array(NAV_COUNT),
    medium: new Float32Array(NAV_COUNT),
    large: new Float32Array(NAV_COUNT),
    apex: new Float32Array(NAV_COUNT),
  };
  private northFields: Record<AlienSizeTier, Float32Array> = {
    small: new Float32Array(NAV_COUNT),
    medium: new Float32Array(NAV_COUNT),
    large: new Float32Array(NAV_COUNT),
    apex: new Float32Array(NAV_COUNT),
  };
  private southFields: Record<AlienSizeTier, Float32Array> = {
    small: new Float32Array(NAV_COUNT),
    medium: new Float32Array(NAV_COUNT),
    large: new Float32Array(NAV_COUNT),
    apex: new Float32Array(NAV_COUNT),
  };
  private breachFields: Record<AlienSizeTier, Float32Array> = {
    small: new Float32Array(NAV_COUNT),
    medium: new Float32Array(NAV_COUNT),
    large: new Float32Array(NAV_COUNT),
    apex: new Float32Array(NAV_COUNT),
  };
  // Static-only airborne fields (ignore barricades, floor traps & placed ground towers,
  // while respecting solid perimeter walls, pillars, conduit decks, closed bulkheads & shutters)
  private airOpenField = new Float32Array(NAV_COUNT);
  private airNorthField = new Float32Array(NAV_COUNT);
  private airSouthField = new Float32Array(NAV_COUNT);

  private scratchField = new Float32Array(NAV_COUNT);
  private scratchClearance = new Float32Array(NAV_COUNT);
  private heapIdx = new Int32Array(NAV_COUNT * 2);
  private heapDist = new Float32Array(NAV_COUNT * 2);
  private coreNavIndices: number[] = [];
  private spawnNavIndices: number[] = [];
  /** Spawn tiles of the breaches in use; null counts all of them */
  private gateTiles: Array<[number, number]> | null = null;

  // Swarm flow steering: one lazily solved potential per size tier & lane (plus airborne)
  private flowFields = new Map<string, SwarmFlowField>();
  private solvedClearance = new Float32Array(0);

  private obstacles: ObstacleInstance[] = [];
  private threatSources: ThreatSource[] = [];
  private threatField = new Float32Array(NAV_COUNT);
  private deathHeat = new Float32Array(NAV_COUNT);
  private deathHeatAccum = 0;

  constructor() {
    this.reset();
  }

  private gridToWorldXY(col: number, row: number): [number, number] {
    return [
      (col - (this.cols - 1) / 2) * this.tileSize,
      (row - (this.rows - 1) / 2) * this.tileSize,
    ];
  }

  private worldToGridCR(x: number, z: number): [number, number] {
    return [
      Math.round(x / this.tileSize + (this.cols - 1) / 2),
      Math.round(z / this.tileSize + (this.rows - 1) / 2),
    ];
  }

  private allocateNavArrays(): void {
    const n = this.navCount;
    if (this.staticBlocked.length === n) return;
    this.staticBlocked = new Uint8Array(n);
    this.staticClearance = new Float32Array(n);
    this.cutLinks = new Uint8Array(n);
    this.airCutLinks = new Uint8Array(n);
    this.cellY = new Float32Array(n);
    this.clearance = new Float32Array(n);
    this.safeX = new Float32Array(n);
    this.safeZ = new Float32Array(n);
    this.towerOwner = new Int32Array(n);
    this.cellBreakCost = new Float32Array(n);
    this.openFields = {
      small: new Float32Array(n),
      medium: new Float32Array(n),
      large: new Float32Array(n),
      apex: new Float32Array(n),
    };
    this.northFields = {
      small: new Float32Array(n),
      medium: new Float32Array(n),
      large: new Float32Array(n),
      apex: new Float32Array(n),
    };
    this.southFields = {
      small: new Float32Array(n),
      medium: new Float32Array(n),
      large: new Float32Array(n),
      apex: new Float32Array(n),
    };
    this.breachFields = {
      small: new Float32Array(n),
      medium: new Float32Array(n),
      large: new Float32Array(n),
      apex: new Float32Array(n),
    };
    this.airOpenField = new Float32Array(n);
    this.airNorthField = new Float32Array(n);
    this.airSouthField = new Float32Array(n);
    this.scratchField = new Float32Array(n);
    this.scratchClearance = new Float32Array(n);
    this.heapIdx = new Int32Array(n * 2);
    this.heapDist = new Float32Array(n * 2);
    this.threatField = new Float32Array(n);
    this.deathHeat = new Float32Array(n);
  }

  public configureForSector(sector: SectorDef): void {
    this.sectorMode = true;
    this.terrain = getSectorTerrain(sector);
    this.staticProps = sector.decor.flatMap((d) =>
      decorColliders(d, ...sectorGridToWorld(sector, d.col, d.row))
    );
    this.cols = sector.cols;
    this.rows = sector.rows;
    this.tileSize = sector.tileSize;
    this.sub = sector.cols >= 56 || sector.rows >= 56 ? 2 : 4;
    this.navCell = this.tileSize / this.sub;
    this.navCols = this.cols * this.sub;
    this.navRows = this.rows * this.sub;
    this.navCount = this.navCols * this.navRows;
    this.arenaWidth = this.cols * this.tileSize;
    this.arenaDepth = this.rows * this.tileSize;
    this.currentMap = sector.grid;
    this.pillarList = sector.pillars;
    this.spawnList = sector.spawnTiles;
    this.gateTiles = null;
    this.coreList = sector.coreTiles;
    this.northBiasRow = Math.floor(this.navRows * 0.44);
    this.southBiasRow = Math.floor(this.navRows * 0.56);

    this.allocateNavArrays();

    this.pillarMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.voidMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.conduitMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.lockedTileMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));

    this.unlockedWings = new Set(SHIP_WING_ORDER);
    this.shutterClosed = false;
    this.activeSpawnTiles = this.spawnList.map(([c, r]) => [c, r]);

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const z = this.currentMap[r][c];
        if (z === 'void') this.voidMask[r][c] = true;
        if (z === 'conduit') this.conduitMask[r][c] = true;
        if (z === 'pillar') this.pillarMask[r][c] = true;
      }
    }
    for (const [c, r] of this.pillarList) {
      if (this.inBounds(c, r)) this.pillarMask[r][c] = true;
    }

    this.coreNavIndices = [];
    for (const [tc, tr] of this.coreList) {
      if (!this.inBounds(tc, tr)) continue;
      const [wx, wz] = this.gridToWorldXY(tc, tr);
      const [nc, nr] = this.worldToNav(wx, wz);
      this.coreNavIndices.push(nr * this.navCols + nc);
    }
    this.rebuildSpawnNavIndices();
    this.rebuildLockedMask();
    this.rebuildStaticNav();

    this.obstacles = [];
    this.threatSources = [];
    this.threatField.fill(0);
    this.deathHeat.fill(0);
    this.deathHeatAccum = 0;
    this.flowFields.clear();
    this.solvedClearance = new Float32Array(0);
    this.syncTowers([]);
    this.primeSwarmFlow();
  }

  public reset(): void {
    this.sectorMode = false;
    this.terrain = null;
    this.staticProps = [];
    this.cols = GRID_COLS;
    this.rows = GRID_ROWS;
    this.tileSize = TILE_SIZE;
    this.sub = SUB;
    this.navCell = TILE_SIZE / SUB;
    this.navCols = GRID_COLS * SUB;
    this.navRows = GRID_ROWS * SUB;
    this.navCount = NAV_COUNT;
    this.arenaWidth = ARENA_WIDTH;
    this.arenaDepth = ARENA_DEPTH;
    this.currentMap = CITADEL_MAP;
    this.pillarList = PILLAR_TILES;
    this.spawnList = SPAWN_TILES;
    this.coreList = CORE_TILES;
    this.northBiasRow = 32;
    this.southBiasRow = 38;

    this.allocateNavArrays();

    this.pillarMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.voidMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.conduitMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.lockedTileMask = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));

    this.unlockedWings = new Set(SHIP_WING_ORDER);
    this.shutterClosed = false;
    this.activeSpawnTiles = this.spawnList.map(([c, r]) => [c, r]);

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.currentMap[r][c] === 'void') this.voidMask[r][c] = true;
        if (this.currentMap[r][c] === 'conduit') this.conduitMask[r][c] = true;
      }
    }
    for (const [c, r] of this.pillarList) {
      this.pillarMask[r][c] = true;
    }

    // Core & Spawn nav seed indices
    this.coreNavIndices = [];
    for (const [tc, tr] of this.coreList) {
      const [wx, wz] = this.gridToWorldXY(tc, tr);
      const [nc, nr] = this.worldToNav(wx, wz);
      this.coreNavIndices.push(nr * this.navCols + nc);
    }
    this.rebuildSpawnNavIndices();
    this.rebuildLockedMask();
    this.rebuildStaticNav();

    this.obstacles = [];
    this.threatSources = [];
    this.threatField.fill(0);
    this.deathHeat.fill(0);
    this.deathHeatAccum = 0;
    this.flowFields.clear();
    this.solvedClearance = new Float32Array(0);
    this.syncTowers([]);
    this.primeSwarmFlow();
  }

  private rebuildSpawnNavIndices(): void {
    this.spawnNavIndices = [];
    for (const [tc, tr] of this.activeSpawnTiles) {
      if (!this.inBounds(tc, tr)) continue;
      const [wx, wz] = this.gridToWorldXY(tc, tr);
      const [nc, nr] = this.worldToNav(wx, wz);
      this.spawnNavIndices.push(nr * this.navCols + nc);
    }
  }

  private rebuildLockedMask(): void {
    if (this.sectorMode) {
      for (let r = 0; r < this.rows; r++) {
        this.lockedTileMask[r].fill(false);
      }
      return;
    }
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const wing = getWingForTile(c, r);
        this.lockedTileMask[r][c] = wing !== null && !this.unlockedWings.has(wing);
      }
    }
    // Bulkhead doorway tiles stay locked whenever their wing is sealed
    for (const door of CRYO_BULKHEAD_DOORS) {
      if (!this.unlockedWings.has(door.wing)) {
        for (const [c, r] of door.blockedTiles) {
          if (this.inBounds(c, r)) this.lockedTileMask[r][c] = true;
        }
      }
    }
    // Temporary emergency blast shutter seals the East Crossing South Lane
    if (this.shutterClosed) {
      for (const [c, r] of SHUTTER_LANE_TILES) {
        if (this.inBounds(c, r)) this.lockedTileMask[r][c] = true;
      }
    }
  }

  /** Distance to the nearest set piece; the big ones block aliens as well as PATCH */
  private propDistance(x: number, z: number): number {
    let d = Infinity;
    for (const p of this.staticProps) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.radius);
    return d;
  }

  private rebuildTerrainNav(terrain: SectorTerrain): void {
    const n = this.navCount;
    this.airBlocked = new Uint8Array(n);
    this.airClearance = new Float32Array(n);
    this.cutLinks.fill(0);
    this.airCutLinks.fill(0);
    for (let idx = 0; idx < n; idx++) {
      const nc = idx % this.navCols;
      const nr = (idx - nc) / this.navCols;
      const x = this.navToWorldX(nc);
      const z = this.navToWorldZ(nr);
      const kind = terrain.kindAt(x, z);
      const deck = terrain.heightAt(x, z);
      const props = Math.min(this.propDistance(x, z), terrain.propDistance(x, z, deck + 0.35, deck + 2.4));
      const ground = kind === 'floor' || kind === 'slope' ? Math.min(3.2, terrain.edgeDistance(x, z), props) : 0;
      const air = kind === 'solid' ? 0 : Math.min(3.2, terrain.wallDistance(x, z), this.propDistance(x, z), terrain.propDistance(x, z, deck + 2, deck + 5));
      this.staticClearance[idx] = Math.max(0, ground);
      this.staticBlocked[idx] = ground <= 0 ? 1 : 0;
      this.airClearance[idx] = Math.max(0, air);
      this.airBlocked[idx] = air <= 0 ? 1 : 0;
      this.cellY[idx] = terrain.heightAt(x, z);
    }
    for (let nr = 0; nr < this.navRows; nr++) {
      for (let nc = 0; nc < this.navCols; nc++) {
        const idx = nr * this.navCols + nc;
        const x = this.navToWorldX(nc);
        const z = this.navToWorldZ(nr);
        for (let k = 0; k < 8; k++) {
          const c2 = nc + DIRS[k][0];
          const r2 = nr + DIRS[k][1];
          if (c2 < 0 || c2 >= this.navCols || r2 < 0 || r2 >= this.navRows) continue;
          const idx2 = r2 * this.navCols + c2;
          if (idx2 < idx) continue; // links are symmetric: DIRS pairs up as 0/1, 2/3, 4/7, 5/6
          const back = k < 4 ? k ^ 1 : 11 - k;
          const x2 = this.navToWorldX(c2);
          const z2 = this.navToWorldZ(r2);
          if (!this.staticBlocked[idx] && !this.staticBlocked[idx2] && terrain.blocksWalk(x, z, x2, z2)) {
            this.cutLinks[idx] |= 1 << k;
            this.cutLinks[idx2] |= 1 << back;
          }
          if (!this.airBlocked[idx] && !this.airBlocked[idx2] && terrain.blocksFlight(x, z, x2, z2)) {
            this.airCutLinks[idx] |= 1 << k;
            this.airCutLinks[idx2] |= 1 << back;
          }
        }
      }
    }
    this.recomputeAir();
  }

  private rebuildStaticNav(): void {
    if (this.terrain) {
      this.rebuildTerrainNav(this.terrain);
      return;
    }
    this.airBlocked = this.staticBlocked;
    this.airClearance = this.staticClearance;
    this.cutLinks.fill(0);
    this.airCutLinks.fill(0);
    this.cellY.fill(0);
    // Precompute exact static signed distance to void chasms, structural pillars, conduits, locked wings & active shutters
    const halfTile = this.tileSize * 0.5;
    const halfPillar = this.tileSize * 0.36; // matches shaft BoxGeometry(tileSize * 0.72)
    const nCols = this.navCols;
    const nRows = this.navRows;
    const sub = this.sub;

    for (let nr = 0; nr < nRows; nr++) {
      const wz = this.navToWorldZ(nr);
      const tr = Math.floor(nr / sub);
      for (let nc = 0; nc < nCols; nc++) {
        const idx = nr * nCols + nc;
        const wx = this.navToWorldX(nc);
        const tc = Math.floor(nc / sub);

        if (
          this.voidMask[tr][tc] ||
          this.pillarMask[tr][tc] ||
          this.conduitMask[tr][tc] ||
          this.lockedTileMask[tr][tc]
        ) {
          this.staticBlocked[idx] = 1;
          this.staticClearance[idx] = 0;
          continue;
        }

        let minD = 3.2;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const c = tc + dc;
            const r = tr + dr;
            const isVoid = !this.inBounds(c, r) || this.voidMask[r][c];
            const isPillar = this.inBounds(c, r) && this.pillarMask[r][c];
            const isConduit = this.inBounds(c, r) && this.conduitMask[r][c];
            const isLocked = this.inBounds(c, r) && this.lockedTileMask[r][c];
            if (!isVoid && !isPillar && !isConduit && !isLocked) continue;
            const [bx, bz] = this.gridToWorldXY(c, r);
            const h = isPillar ? halfPillar : halfTile;
            const d = signedDistToOBB(wx, wz, bx, bz, h, h, 0);
            if (d < minD) minD = d;
          }
        }
        this.staticBlocked[idx] = minD <= 0 ? 1 : 0;
        this.staticClearance[idx] = Math.max(0, minD);
      }
    }
    this.recomputeAir();
  }

  private recomputeAir(): void {
    this.runDijkstra(this.airOpenField, this.airClearance, 'medium', false, 'shortest', true);
    this.runDijkstra(this.airNorthField, this.airClearance, 'medium', false, 'north', true);
    this.runDijkstra(this.airSouthField, this.airClearance, 'medium', false, 'south', true);
  }

  /**
   * Dynamically unlocks or locks spaceship wings while preserving ALL placed towers/obstacles intact.
   * Recomputes static clearances and all 4 size-tier Dijkstra fields immediately when state changes.
   */
  public setUnlockedWings(wings: Iterable<WingId>): void {
    const next = new Set<WingId>(wings);
    let changed = next.size !== this.unlockedWings.size;
    if (!changed) {
      for (const w of next) {
        if (!this.unlockedWings.has(w)) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) return;
    this.unlockedWings = next;
    this.rebuildLockedMask();
    this.rebuildStaticNav();
    this.syncTowers(this.obstacles);
    this.invalidateSwarmFlow();
  }

  public isWingUnlocked(wing: WingId): boolean {
    return this.unlockedWings.has(wing);
  }

  /**
   * Dynamically closes or opens the temporary East Crossing South Lane emergency blast shutter
   * without resetting or removing any placed towers/obstacles.
   */
  public setShutterClosed(closed: boolean): void {
    if (this.shutterClosed === closed) return;
    this.shutterClosed = closed;
    this.rebuildLockedMask();
    this.rebuildStaticNav();
    this.syncTowers(this.obstacles);
    this.invalidateSwarmFlow();
  }

  public isShutterClosed(): boolean {
    return this.shutterClosed;
  }

  /**
   * Updates active spawn tiles evaluated by `areAllPathsSealed` and `testPlacementSealsPaths`
   * (e.g. adding CRYO_SPAWN_TILES once Wing 2 unlocks).
   */
  public setActiveSpawnTiles(tiles: Array<[number, number]>): void {
    this.activeSpawnTiles = tiles.map(([c, r]) => [c, r]);
    this.rebuildSpawnNavIndices();
    this.invalidateSwarmFlow();
  }

  public inBounds(col: number, row: number): boolean {
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
  }

  public isVoid(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return this.voidMask[row][col];
  }

  public isReserved(col: number, row: number): boolean {
    if (this.activeSpawnTiles.some(([c, r]) => c === col && r === row)) return true;
    if (this.spawnList.some(([c, r]) => c === col && r === row)) return true;
    if (this.coreList.some(([c, r]) => c === col && r === row)) return true;
    if (this.sectorMode) {
      // Reserve immediate 1-tile lip in front of spawns and 1-tile ring around core dais
      for (const [sc, sr] of this.spawnList) {
        if (Math.abs(col - sc) <= 1 && Math.abs(row - sr) <= 1) return true;
      }
      for (const [cc, cr] of this.coreList) {
        if (Math.abs(col - cc) <= 1 && Math.abs(row - cr) <= 1) return true;
      }
      return false;
    }
    if (col === 1 && (row === 5 || row === 6 || row === 11 || row === 12)) return true;
    if (col === this.cols - 3 && (row === 8 || row === 9)) return true;
    return false;
  }

  public isImpassableStatic(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return (
      this.voidMask[row][col] ||
      this.pillarMask[row][col] ||
      this.conduitMask[row][col] ||
      this.lockedTileMask[row][col]
    );
  }

  public isPointReserved(x: number, z: number, pad = 0): boolean {
    const [col, row] = this.worldToGridCR(x, z);
    if (this.isReserved(col, row)) return true;
    if (pad <= 0) return false;
    for (const [sc, sr] of this.activeSpawnTiles) {
      const [sx, sz] = this.gridToWorldXY(sc, sr);
      if (Math.hypot(x - sx, z - sz) < this.tileSize * 0.65 + pad) return true;
    }
    for (const [cc, cr] of this.coreList) {
      const [cx, cz] = this.gridToWorldXY(cc, cr);
      if (Math.hypot(x - cx, z - cz) < this.tileSize * 0.8 + pad) return true;
    }
    return false;
  }

  private navToWorldX(nc: number): number {
    return -this.arenaWidth * 0.5 + (nc + 0.5) * this.navCell;
  }

  private navToWorldZ(nr: number): number {
    return -this.arenaDepth * 0.5 + (nr + 0.5) * this.navCell;
  }

  private navIndex(x: number, z: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    return nr * this.navCols + nc;
  }

  private worldToNav(x: number, z: number): [number, number] {
    const nc = Math.max(0, Math.min(this.navCols - 1, Math.floor((x + this.arenaWidth * 0.5) / this.navCell)));
    const nr = Math.max(0, Math.min(this.navRows - 1, Math.floor((z + this.arenaDepth * 0.5) / this.navCell)));
    return [nc, nr];
  }

  private deckY(x: number, z: number): number {
    return this.terrain ? this.terrain.heightAt(x, z) : 0;
  }

  private stampObstacle(
    obs: ObstacleInstance,
    clearanceArr: Float32Array,
    ownerArr: Int32Array | null,
    costArr: Float32Array | null,
    blockedArr: Uint8Array | null
  ): void {
    const fp = getTowerFootprintSpec(obs.type);
    const bound = (fp.shape === 'circle' ? fp.radius : Math.hypot(fp.halfW, fp.halfD)) + 2.6;
    const minC = Math.max(0, Math.floor((obs.x - bound + this.arenaWidth * 0.5) / this.navCell));
    const maxC = Math.min(this.navCols - 1, Math.floor((obs.x + bound + this.arenaWidth * 0.5) / this.navCell));
    const minR = Math.max(0, Math.floor((obs.z - bound + this.arenaDepth * 0.5) / this.navCell));
    const maxR = Math.min(this.navRows - 1, Math.floor((obs.z + bound + this.arenaDepth * 0.5) / this.navCell));

    const hpFactor = 0.65 + 0.35 * Math.max(0.1, obs.hpRatio);
    const breakCost = (obs.isBarricade ? 16 : 30) * hpFactor;
    const nCols = this.navCols;
    const baseY = this.deckY(obs.x, obs.z);

    for (let nr = minR; nr <= maxR; nr++) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * nCols;
      for (let nc = minC; nc <= maxC; nc++) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx] || Math.abs(this.cellY[idx] - baseY) > DECK_SPLIT) continue;
        const wx = this.navToWorldX(nc);
        const d = signedDistToFootprint(wx, wz, obs.x, obs.z, obs.yaw, fp);
        if (d <= 0) {
          clearanceArr[idx] = 0;
          if (ownerArr) ownerArr[idx] = obs.id;
          if (costArr && (costArr[idx] === 0 || breakCost < costArr[idx])) costArr[idx] = breakCost;
          if (blockedArr) blockedArr[idx] = 1;
        } else if (d < clearanceArr[idx]) {
          clearanceArr[idx] = d;
        }
      }
    }
  }

  public syncTowers(obstacles: ObstacleInstance[]): void {
    this.obstacles = obstacles;
    this.clearance.set(this.staticClearance);
    this.towerOwner.fill(-1);
    this.cellBreakCost.fill(0);

    for (const obs of obstacles) {
      this.stampObstacle(obs, this.clearance, this.towerOwner, this.cellBreakCost, null);
    }
    this.refineGapCenters();
    this.recompute();
    // Damage syncs leave the floor plan untouched; only re-solve flow when it really moved
    const same =
      this.solvedClearance.length === this.clearance.length &&
      this.clearance.every((v, i) => v === this.solvedClearance[i]);
    if (!same) {
      this.solvedClearance = this.clearance.slice();
      this.invalidateSwarmFlow();
    }
  }

  private invalidateSwarmFlow(): void {
    for (const f of this.flowFields.values()) f.invalidate();
  }

  private getFlowField(key: string): SwarmFlowField {
    let f = this.flowFields.get(key);
    if (!f) {
      f = new SwarmFlowField();
      this.flowFields.set(key, f);
    }
    return f;
  }

  /** Nav cells within `radius` metres of a tile centre */
  private cellsAround(col: number, row: number, radius: number): number[] {
    const [x, z] = this.gridToWorldXY(col, row);
    const [minC, minR] = this.worldToNav(x - radius, z - radius);
    const [maxC, maxR] = this.worldToNav(x + radius, z + radius);
    const out: number[] = [];
    for (let nr = minR; nr <= maxR; nr++) {
      for (let nc = minC; nc <= maxC; nc++) {
        if (Math.hypot(this.navToWorldX(nc) - x, this.navToWorldZ(nr) - z) <= radius) out.push(nr * this.navCols + nc);
      }
    }
    return out;
  }

  private flowProblem(key: string): SwarmFlowProblem {
    const [kind, pref] = key.split(':') as [AlienSizeTier | 'air', RoutePreference];
    const air = kind === 'air';
    const tier: AlienSizeTier = kind === 'air' ? 'medium' : kind;
    const clearance = air ? this.airClearance : this.clearance;
    const blocked = air ? this.airBlocked : this.staticBlocked;
    const cuts = air ? this.airCutLinks : this.cutLinks;
    const reach = air ? this.airOpenField : this.openFields[tier];
    const req = TIER_CLEARANCE[tier];
    const north = this.northBiasRow;
    const south = this.southBiasRow;
    return {
      cols: this.navCols,
      rows: this.navRows,
      open: (idx) => !blocked[idx] && clearance[idx] >= req && reach[idx] < INF * 0.5,
      linked: (idx, side) => (cuts[idx] & (1 << FLOW_SIDE_TO_DIR[side])) === 0,
      rowWeight:
        pref === 'north'
          ? (r) => (r < north ? 1.8 : r > south ? 0.55 : 1)
          : pref === 'south'
          ? (r) => (r > south ? 1.8 : r < north ? 0.55 : 1)
          : () => 1,
      sinks: this.coreList.flatMap(([c, r]) => this.cellsAround(c, r, 4.2)),
      sources: this.activeSpawnTiles.map(([c, r]) => this.cellsAround(c, r, 3.0)),
    };
  }

  /**
   * Solves the field every other one can borrow from right away, and queues the rest
   * for `pumpFlow` to work through during wave prep.
   */
  private primeSwarmFlow(): void {
    for (const kind of [...TIER_ORDER, 'air']) {
      for (const pref of FLOW_PREFS) this.getFlowField(`${kind}:${pref}`);
    }
    const key = 'small:shortest';
    this.getFlowField(key).solve(this.flowProblem(key), Infinity);
  }

  /** Call once per frame: refreshes stale swarm flow fields within a small time budget */
  public pumpFlow(): void {
    const deadline = performance.now() + FLOW_BUDGET_MS;
    for (const [key, field] of this.flowFields) {
      if (!field.dirty) continue;
      if (!field.solve(this.flowProblem(key), deadline) || performance.now() >= deadline) return;
    }
  }

  /**
   * Spread-out direction for an alien at `(x, z)`. While a lane's own field is still
   * solving (or out of date) it borrows the first one `pumpFlow` finishes. Null hands steering back to the distance field
   * (off the solved floor, or the flow would step somewhere this alien does not fit).
   */
  private sampleSwarmFlow(
    x: number,
    z: number,
    kind: AlienSizeTier | 'air',
    pref: RoutePreference
  ): { dx: number; dz: number } | null {
    let field = this.getFlowField(`${kind}:${pref}`);
    if (!field.ready || field.dirty) {
      const base = this.getFlowField(`${kind === 'air' ? 'air' : 'small'}:shortest`);
      if (base.ready && (!base.dirty || !field.ready)) field = base;
    }
    const air = kind === 'air';
    const y = this.deckY(x, z);
    const dir = field.sample(
      (x + this.arenaWidth * 0.5) / this.navCell - 0.5,
      (z + this.arenaDepth * 0.5) / this.navCell - 0.5,
      (i) => air || Math.abs(this.cellY[i] - y) < DECK_SPLIT
    );
    if (!dir) return null;
    const [nc, nr] = this.worldToNav(x + dir.dx * this.navCell, z + dir.dz * this.navCell);
    const idx = nr * this.navCols + nc;
    const clearance = air ? this.airClearance : this.clearance;
    const blocked = air ? this.airBlocked : this.staticBlocked;
    const req = TIER_CLEARANCE[kind === 'air' ? 'medium' : kind];
    if (blocked[idx] || clearance[idx] < req) return null;
    return air || Math.abs(this.cellY[idx] - y) < DECK_SPLIT ? dir : null;
  }

  private exactClearanceAt(wx: number, wz: number): number {
    if (this.terrain) {
      if (!this.terrain.isWalkable(wx, wz)) return 0;
      const y = this.deckY(wx, wz);
      let d = Math.min(3.2, this.terrain.edgeDistance(wx, wz), this.propDistance(wx, wz));
      for (const obs of this.obstacles) {
        if (Math.abs(obs.x - wx) > 6 || Math.abs(obs.z - wz) > 6) continue;
        if (Math.abs(this.deckY(obs.x, obs.z) - y) > DECK_SPLIT) continue;
        d = Math.min(d, signedDistToFootprint(wx, wz, obs.x, obs.z, obs.yaw, getTowerFootprintSpec(obs.type)));
      }
      return Math.max(0, d);
    }
    const tc = Math.floor((wx + this.arenaWidth * 0.5) / this.tileSize);
    const tr = Math.floor((wz + this.arenaDepth * 0.5) / this.tileSize);
    if (
      !this.inBounds(tc, tr) ||
      this.voidMask[tr][tc] ||
      this.pillarMask[tr][tc] ||
      this.conduitMask[tr][tc] ||
      this.lockedTileMask[tr][tc]
    ) {
      return 0;
    }
    const halfTile = this.tileSize * 0.5;
    const halfPillar = this.tileSize * 0.36;
    let minD = 3.2;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = tc + dc;
        const r = tr + dr;
        const isVoid = !this.inBounds(c, r) || this.voidMask[r][c];
        const isPillar = this.inBounds(c, r) && this.pillarMask[r][c];
        const isConduit = this.inBounds(c, r) && this.conduitMask[r][c];
        const isLocked = this.inBounds(c, r) && this.lockedTileMask[r][c];
        if (!isVoid && !isPillar && !isConduit && !isLocked) continue;
        const [bx, bz] = this.gridToWorldXY(c, r);
        const h = isPillar ? halfPillar : halfTile;
        const d = signedDistToOBB(wx, wz, bx, bz, h, h, 0);
        if (d < minD) minD = d;
      }
    }
    for (const obs of this.obstacles) {
      const fp = getTowerFootprintSpec(obs.type);
      const d = signedDistToFootprint(wx, wz, obs.x, obs.z, obs.yaw, fp);
      if (d < minD) minD = d;
    }
    return Math.max(0, minD);
  }

  /**
   * Within each free nav cell near walls/barricades, shifts its navigation anchor point
   * to the highest-clearance spot inside the cell (max +-0.49*navCell). When `sub === 2`,
   * samples both inner (0.24) and outer (0.48) rings (16 offsets) for millimeter-accurate gaps.
   */
  private refineGapCenters(): void {
    const h = this.navCell * 0.48;
    const h2 = this.navCell * 0.24;
    const offsets: Array<[number, number]> =
      this.sub === 2
        ? [
            [-h2, 0], [h2, 0], [0, -h2], [0, h2],
            [-h2, -h2], [h2, -h2], [-h2, h2], [h2, h2],
            [-h, 0], [h, 0], [0, -h], [0, h],
            [-h, -h], [h, -h], [-h, h], [h, h],
          ]
        : [
            [-h, 0], [h, 0], [0, -h], [0, h],
            [-h, -h], [h, -h], [-h, h], [h, h],
          ];
    const nRows = this.navRows;
    const nCols = this.navCols;
    const oLen = offsets.length;
    for (let nr = 0; nr < nRows; nr++) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * nCols;
      for (let nc = 0; nc < nCols; nc++) {
        const idx = rowOff + nc;
        const wx = this.navToWorldX(nc);
        let bx = wx;
        let bz = wz;
        let bestD = this.clearance[idx];
        if (!this.staticBlocked[idx] && this.towerOwner[idx] < 0 && bestD > 0.01 && bestD < 2.2) {
          for (let k = 0; k < oLen; k++) {
            const cx = wx + offsets[k][0];
            const cz = wz + offsets[k][1];
            const d = this.exactClearanceAt(cx, cz);
            if (d > bestD && Math.abs(this.deckY(cx, cz) - this.cellY[idx]) < 0.5) {
              bestD = d;
              bx = cx;
              bz = cz;
            }
          }
          this.clearance[idx] = bestD;
        }
        this.safeX[idx] = bx;
        this.safeZ[idx] = bz;
      }
    }
  }

  private runDijkstra(
    field: Float32Array,
    clearanceArr: Float32Array,
    tier: AlienSizeTier,
    allowBreak: boolean,
    bias: RoutePreference,
    air = false
  ): void {
    field.fill(INF);
    const req = TIER_CLEARANCE[tier];
    let heapSize = 0;

    const push = (idx: number, d: number) => {
      let i = heapSize++;
      this.heapIdx[i] = idx;
      this.heapDist[i] = d;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (this.heapDist[p] <= this.heapDist[i]) break;
        const ti = this.heapIdx[p];
        const td = this.heapDist[p];
        this.heapIdx[p] = this.heapIdx[i];
        this.heapDist[p] = this.heapDist[i];
        this.heapIdx[i] = ti;
        this.heapDist[i] = td;
        i = p;
      }
    };

    const pop = (): number => {
      const top = this.heapIdx[0];
      heapSize--;
      if (heapSize > 0) {
        this.heapIdx[0] = this.heapIdx[heapSize];
        this.heapDist[0] = this.heapDist[heapSize];
        let i = 0;
        while (true) {
          const l = (i << 1) + 1;
          const r = l + 1;
          let s = i;
          if (l < heapSize && this.heapDist[l] < this.heapDist[s]) s = l;
          if (r < heapSize && this.heapDist[r] < this.heapDist[s]) s = r;
          if (s === i) break;
          const ti = this.heapIdx[i];
          const td = this.heapDist[i];
          this.heapIdx[i] = this.heapIdx[s];
          this.heapDist[i] = this.heapDist[s];
          this.heapIdx[s] = ti;
          this.heapDist[s] = td;
          i = s;
        }
      }
      return top;
    };

    for (const seed of this.coreNavIndices) {
      field[seed] = 0;
      push(seed, 0);
    }

    const staticBlocked = air ? this.airBlocked : this.staticBlocked;
    const cuts = air ? this.airCutLinks : this.cutLinks;
    const ownerArr = this.towerOwner;
    const breakArr = this.cellBreakCost;
    const nCols = this.navCols;
    const nRows = this.navRows;
    const nRowBias = this.northBiasRow;
    const sRowBias = this.southBiasRow;
    const hDist = this.heapDist;

    while (heapSize > 0) {
      const curD = hDist[0];
      const cur = pop();
      if (curD > field[cur]) continue;

      const cc = cur % nCols;
      const cr = (cur - cc) / nCols;

      for (let k = 0; k < 8; k++) {
        const dc = DIRS[k][0];
        const dr = DIRS[k][1];
        const baseStep = DIRS[k][2];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= nCols || nr < 0 || nr >= nRows) continue;
        const nIdx = nr * nCols + nc;
        if (staticBlocked[nIdx] || cuts[cur] & (1 << k)) continue;

        const clr = clearanceArr[nIdx];
        if (!allowBreak) {
          if (clr < req) continue;
          if (dc !== 0 && dr !== 0) {
            if (clearanceArr[cr * nCols + nc] < req || clearanceArr[nr * nCols + cc] < req) continue;
          }
        } else {
          if (dc !== 0 && dr !== 0) {
            if (staticBlocked[cr * nCols + nc] || staticBlocked[nr * nCols + cc]) continue;
          }
        }

        let stepCost = baseStep;
        if (allowBreak) {
          if (ownerArr[nIdx] >= 0) {
            stepCost += breakArr[nIdx] || 18;
          } else if (clr < req) {
            // Very narrow gap between barricades: steer aliens toward breaking the barricade itself!
            stepCost += 52;
          }
        } else if (bias === 'north') {
          stepCost *= nr < nRowBias ? 0.78 : nr > sRowBias ? 1.32 : 1.0;
        } else if (bias === 'south') {
          stepCost *= nr > sRowBias ? 0.78 : nr < nRowBias ? 1.32 : 1.0;
        }

        const nd = curD + stepCost;
        if (nd < field[nIdx]) {
          field[nIdx] = nd;
          push(nIdx, nd);
        }
      }
    }
  }

  public recompute(): void {
    for (const tier of TIER_ORDER) {
      this.runDijkstra(this.openFields[tier], this.clearance, tier, false, 'shortest');
      this.runDijkstra(this.northFields[tier], this.clearance, tier, false, 'north');
      this.runDijkstra(this.southFields[tier], this.clearance, tier, false, 'south');
      this.runDijkstra(this.breachFields[tier], this.clearance, tier, true, 'shortest');
    }
  }

  /**
   * Tells the "is every way sealed" checks which breaches the wave comes through. The flow fields keep
   * all of them as sources, so routes do not shift when a gate opens or rests.
   */
  public setGatesInUse(tiles: Array<[number, number]> | null): void {
    this.gateTiles = tiles;
  }

  /** Whether no breach in use has a way through in `field` */
  private allSealed(field: Float32Array): boolean {
    const used = this.activeSpawnTiles.flatMap(([c, r], i) => (!this.gateTiles || this.gateTiles.some((t) => t[0] === c && t[1] === r) ? [this.spawnNavIndices[i]] : []));
    return (used.length > 0 ? used : this.spawnNavIndices).every((idx) => field[idx] >= INF * 0.5);
  }

  public areAllPathsSealed(tier: AlienSizeTier = 'small'): boolean {
    return this.allSealed(this.openFields[tier]);
  }

  public testPlacementSealsPaths(candidate: ObstacleInstance): { sealsAll: boolean; sealsLarge: boolean } {
    this.scratchClearance.set(this.clearance);
    this.stampObstacle(candidate, this.scratchClearance, null, null, null);
    // Account for candidate edge alignment by shifting cells strictly adjacent to candidate
    const prevObs = this.obstacles;
    this.obstacles = [...prevObs, candidate];
    const fp = getTowerFootprintSpec(candidate.type);
    const bound = (fp.shape === 'circle' ? fp.radius : Math.hypot(fp.halfW, fp.halfD)) + 2.4;
    const nCols = this.navCols;
    const nRows = this.navRows;
    const minC = Math.max(0, Math.floor((candidate.x - bound + this.arenaWidth * 0.5) / this.navCell));
    const maxC = Math.min(nCols - 1, Math.floor((candidate.x + bound + this.arenaWidth * 0.5) / this.navCell));
    const minR = Math.max(0, Math.floor((candidate.z - bound + this.arenaDepth * 0.5) / this.navCell));
    const maxR = Math.min(nRows - 1, Math.floor((candidate.z + bound + this.arenaDepth * 0.5) / this.navCell));
    const h = this.navCell * 0.48;
    for (let nr = minR; nr <= maxR; nr++) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * nCols;
      for (let nc = minC; nc <= maxC; nc++) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx] || this.towerOwner[idx] >= 0) continue;
        const wx = this.navToWorldX(nc);
        if (signedDistToFootprint(wx, wz, candidate.x, candidate.z, candidate.yaw, fp) <= 0) continue;
        let bestD = this.scratchClearance[idx];
        if (bestD > 0.01 && bestD < 2.2) {
          for (const [ox, oz] of [[-h, 0], [h, 0], [0, -h], [0, h], [-h, -h], [h, -h], [-h, h], [h, h]]) {
            const d = this.exactClearanceAt(wx + ox, wz + oz);
            if (d > bestD && Math.abs(this.deckY(wx + ox, wz + oz) - this.cellY[idx]) < 0.5) bestD = d;
          }
          this.scratchClearance[idx] = bestD;
        }
      }
    }
    this.obstacles = prevObs;

    this.runDijkstra(this.scratchField, this.scratchClearance, 'small', false, 'shortest');
    const sealsAll = this.allSealed(this.scratchField);

    let sealsLarge = sealsAll;
    if (!sealsAll) {
      this.runDijkstra(this.scratchField, this.scratchClearance, 'large', false, 'shortest');
      sealsLarge = this.allSealed(this.scratchField);
    }
    return { sealsAll, sealsLarge };
  }

  public getSteering(
    x: number,
    z: number,
    pref: RoutePreference,
    lateralBias: number,
    alienRadius: number
  ): { dx: number; dz: number; targetTowerId: number | null; breaching: boolean } {
    const tier = getAlienSizeTier(alienRadius);
    const nCols = this.navCols;
    const nRows = this.navRows;
    const [nc, nr] = this.worldToNav(x, z);
    const curIdx = nr * nCols + nc;

    const openField = this.openFields[tier];
    const req = TIER_CLEARANCE[tier];
    const canReachOpen = openField[curIdx] < INF * 0.5;
    const useBreach = !canReachOpen;

    // If an alien somehow sits slightly outside its tier clearance (e.g. pushed near a barricade),
    // allow it to step out toward the nearest cell that IS reachable or open!
    if (!useBreach && this.clearance[curIdx] < req) {
      let bestIdx = -1;
      let bestVal = INF;
      for (let k = 0; k < 8; k++) {
        const [dc, dr] = DIRS[k];
        if (this.cutLinks[curIdx] & (1 << k)) continue;
        const c2 = nc + dc;
        const r2 = nr + dr;
        if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= nRows) continue;
        const idx2 = r2 * nCols + c2;
        if (this.staticBlocked[idx2] || this.towerOwner[idx2] >= 0) continue;
        if (openField[idx2] < bestVal) {
          bestVal = openField[idx2];
          bestIdx = idx2;
        }
      }
      if (bestIdx >= 0) {
        const tx = this.navToWorldX(bestIdx % nCols);
        const tz = this.navToWorldZ(Math.floor(bestIdx / nCols));
        const d = Math.hypot(tx - x, tz - z) || 1;
        return { dx: (tx - x) / d, dz: (tz - z) / d, targetTowerId: null, breaching: false };
      }
    }

    if (!useBreach) {
      const flow = this.sampleSwarmFlow(x, z, tier, pref);
      if (flow) return { dx: flow.dx, dz: flow.dz, targetTowerId: null, breaching: false };
    }

    const field = useBreach
      ? this.breachFields[tier]
      : pref === 'north'
      ? this.northFields[tier]
      : pref === 'south'
      ? this.southFields[tier]
      : openField;

    let bestCol = nc;
    let bestRow = nr;
    let bestVal = field[curIdx];

    for (let k = 0; k < 8; k++) {
      const dc = DIRS[k][0];
      const dr = DIRS[k][1];
      const c2 = nc + dc;
      const r2 = nr + dr;
      if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= nRows) continue;
      const idx2 = r2 * nCols + c2;
      if (this.staticBlocked[idx2] || this.cutLinks[curIdx] & (1 << k)) continue;

      if (!useBreach) {
        if (this.clearance[idx2] < req) continue;
        if (dc !== 0 && dr !== 0) {
          if (this.clearance[nr * nCols + c2] < req || this.clearance[r2 * nCols + nc] < req) continue;
        }
      } else {
        if (dc !== 0 && dr !== 0) {
          if (this.staticBlocked[nr * nCols + c2] || this.staticBlocked[r2 * nCols + nc]) continue;
        }
      }

      const v = field[idx2];
      if (v < bestVal) {
        bestVal = v;
        bestCol = c2;
        bestRow = r2;
      }
    }

    if (bestCol === nc && bestRow === nr) {
      const [cx, cz] = this.gridToWorldXY(this.coreList[0][0], this.coreList[0][1]);
      const d = Math.hypot(cx - x, cz - z) || 1;
      return { dx: (cx - x) / d, dz: (cz - z) / d, targetTowerId: null, breaching: useBreach };
    }

    const bestIdx = bestRow * nCols + bestCol;
    const owner = this.towerOwner[bestIdx];
    if (useBreach && owner >= 0) {
      const tx = this.navToWorldX(bestCol);
      const tz = this.navToWorldZ(bestRow);
      const d = Math.hypot(tx - x, tz - z) || 1;
      return { dx: (tx - x) / d, dz: (tz - z) / d, targetTowerId: owner, breaching: true };
    }

    // Look ahead one extra step along the gradient for silky-smooth curving movement around angled barricades
    let goalCol = bestCol;
    let goalRow = bestRow;
    let secondBest = bestVal;
    for (let k = 0; k < 8; k++) {
      const c2 = bestCol + DIRS[k][0];
      const r2 = bestRow + DIRS[k][1];
      if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= nRows) continue;
      const idx2 = r2 * nCols + c2;
      if (this.staticBlocked[idx2] || this.towerOwner[idx2] >= 0 || this.cutLinks[bestIdx] & (1 << k)) continue;
      if (!useBreach && this.clearance[idx2] < req) continue;
      const v = field[idx2];
      if (v < secondBest) {
        secondBest = v;
        goalCol = c2;
        goalRow = r2;
      }
    }

    const goalIdx = goalRow * nCols + goalCol;
    const tx = this.safeX[goalIdx] || this.navToWorldX(goalCol);
    const tz = this.safeZ[goalIdx] || this.navToWorldZ(goalRow);
    const dirX = tx - x;
    const dirZ = tz - z;
    const dLen = Math.hypot(dirX, dirZ) || 1;
    const ndx = dirX / dLen;
    const ndz = dirZ / dLen;

    // Only apply lateral swarm spread when there's plenty of room so wide aliens stay centered through chokes!
    const roomToSpare = Math.max(0, this.clearance[bestIdx] - req);
    const spread = Math.min(roomToSpare * 0.55, Math.abs(lateralBias)) * Math.sign(lateralBias);
    const sx = tx - ndz * spread - x;
    const sz = tz + ndx * spread - z;
    const sLen = Math.hypot(sx, sz) || 1;
    return {
      dx: sx / sLen,
      dz: sz / sLen,
      targetTowerId: useBreach && owner >= 0 ? owner : null,
      breaching: useBreach,
    };
  }

  public getAirSteering(
    x: number,
    z: number,
    pref: RoutePreference,
    lateralBias: number
  ): { dx: number; dz: number } {
    const nCols = this.navCols;
    const nRows = this.navRows;
    const [nc, nr] = this.worldToNav(x, z);
    const curIdx = nr * nCols + nc;
    const req = TIER_CLEARANCE.medium;
    const field =
      pref === 'north'
        ? this.airNorthField
        : pref === 'south'
        ? this.airSouthField
        : this.airOpenField;

    // If spawned or pushed slightly into a low-clearance border next to a wall/pillar/conduit,
    // step smoothly out toward the nearest reachable open-air cell.
    if (this.airOpenField[curIdx] >= INF * 0.5 || this.airClearance[curIdx] < req) {
      let bestIdx = -1;
      let bestVal = INF;
      for (const [dc, dr] of DIRS) {
        const c2 = nc + dc;
        const r2 = nr + dr;
        if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= nRows) continue;
        const idx2 = r2 * nCols + c2;
        if (this.airBlocked[idx2]) continue;
        if (this.airOpenField[idx2] < bestVal) {
          bestVal = this.airOpenField[idx2];
          bestIdx = idx2;
        }
      }
      if (bestIdx >= 0) {
        const tx = this.navToWorldX(bestIdx % nCols);
        const tz = this.navToWorldZ(Math.floor(bestIdx / nCols));
        const d = Math.hypot(tx - x, tz - z) || 1;
        return { dx: (tx - x) / d, dz: (tz - z) / d };
      }
    }

    const flow = this.sampleSwarmFlow(x, z, 'air', pref);
    if (flow) return flow;

    let bestCol = nc;
    let bestRow = nr;
    let bestVal = field[curIdx];

    for (let k = 0; k < 8; k++) {
      const dc = DIRS[k][0];
      const dr = DIRS[k][1];
      const c2 = nc + dc;
      const r2 = nr + dr;
      if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= nRows) continue;
      const idx2 = r2 * nCols + c2;
      if (this.airBlocked[idx2] || this.airClearance[idx2] < req || this.airCutLinks[curIdx] & (1 << k)) continue;
      if (dc !== 0 && dr !== 0) {
        if (
          this.airClearance[nr * nCols + c2] < req ||
          this.airClearance[r2 * nCols + nc] < req
        ) {
          continue;
        }
      }
      const v = field[idx2];
      if (v < bestVal) {
        bestVal = v;
        bestCol = c2;
        bestRow = r2;
      }
    }

    if (bestCol === nc && bestRow === nr) {
      const [cx, cz] = this.gridToWorldXY(this.coreList[0][0], this.coreList[0][1]);
      const d = Math.hypot(cx - x, cz - z) || 1;
      return { dx: (cx - x) / d, dz: (cz - z) / d };
    }

    // Look ahead one extra step for smooth curving around pillars, conduits & corridor corners
    let goalCol = bestCol;
    let goalRow = bestRow;
    let secondBest = bestVal;
    for (let k = 0; k < 8; k++) {
      const c2 = bestCol + DIRS[k][0];
      const r2 = bestRow + DIRS[k][1];
      if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= nRows) continue;
      const idx2 = r2 * nCols + c2;
      if (this.airBlocked[idx2] || this.airClearance[idx2] < req) continue;
      const v = field[idx2];
      if (v < secondBest) {
        secondBest = v;
        goalCol = c2;
        goalRow = r2;
      }
    }

    const tx = this.navToWorldX(goalCol);
    const tz = this.navToWorldZ(goalRow);
    const dirX = tx - x;
    const dirZ = tz - z;
    const dLen = Math.hypot(dirX, dirZ) || 1;
    const ndx = dirX / dLen;
    const ndz = dirZ / dLen;

    const bestIdx = bestRow * nCols + bestCol;
    const roomToSpare = Math.max(0, this.airClearance[bestIdx] - req);
    const spread = Math.min(roomToSpare * 0.55, Math.abs(lateralBias)) * Math.sign(lateralBias);
    const sx = tx - ndz * spread - x;
    const sz = tz + ndx * spread - z;
    const sLen = Math.hypot(sx, sz) || 1;
    return { dx: sx / sLen, dz: sz / sLen };
  }

  /**
   * Resolves airborne circle collisions against solid static architecture only
   * (perimeter bulkhead walls, pillars, conduit bastions, sealed bulkheads & blast shutters).
   * Intentionally skips placed ground barricades, floor traps, and ground turrets so flying
   * aliens soar cleanly over them.
   */
  public resolveAirCollisions(x: number, z: number, circleR: number): { x: number; z: number } {
    if (this.terrain) {
      const [ax, az] = this.terrain.pushOut(x, z, circleR + 0.2);
      return { x: ax, z: az };
    }
    let rx = x;
    let rz = z;
    const halfTile = this.tileSize * 0.5;
    const wallFp: FootprintSpec = {
      shape: 'obb',
      halfW: halfTile + 0.3, // matches exact inner face of wallEdgeGeo
      halfD: halfTile + 0.3,
      radius: halfTile + 0.3,
    };
    const halfPillar = this.tileSize * 0.36;
    const pillarFp: FootprintSpec = { shape: 'obb', halfW: halfPillar, halfD: halfPillar, radius: halfPillar };
    const conduitFp: FootprintSpec = { shape: 'obb', halfW: halfTile, halfD: halfTile, radius: halfTile };

    for (let iter = 0; iter < 2; iter++) {
      const [tc, tr] = this.worldToGridCR(rx, rz);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const c = tc + dc;
          const r = tr + dr;
          if (!this.inBounds(c, r) || this.voidMask[r][c]) {
            const [wx, wz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, wx, wz, 0, wallFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.pillarMask[r][c]) {
            const [px, pz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, pillarFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.conduitMask[r][c] || this.lockedTileMask[r][c]) {
            const [cx, cz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, cx, cz, 0, conduitFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          }
        }
      }
    }

    return { x: rx, z: rz };
  }

  public getOpenDistanceFromSpawn(spawnIndex = 0, tier: AlienSizeTier = 'small'): number {
    const idx = this.spawnNavIndices[spawnIndex % this.spawnNavIndices.length];
    return this.openFields[tier][idx];
  }

  public getObstacleAt(x: number, z: number): ObstacleInstance | null {
    for (const obs of this.obstacles) {
      const fp = getTowerFootprintSpec(obs.type);
      if (signedDistToFootprint(x, z, obs.x, obs.z, obs.yaw, fp) <= 0.1) return obs;
    }
    return null;
  }

  public resolveAllCollisions(
    x: number,
    z: number,
    circleR: number
  ): { x: number; z: number; hitTowerId: number | null } {
    let rx = x;
    let rz = z;
    let hitTowerId: number | null = null;

    // Blocking towers & rotated barricades
    const y = this.deckY(x, z);
    for (const obs of this.obstacles) {
      if (this.terrain && Math.abs(this.deckY(obs.x, obs.z) - y) > DECK_SPLIT) continue;
      const fp = getTowerFootprintSpec(obs.type);
      const res = resolveCircleVsFootprint(rx, rz, circleR, obs.x, obs.z, obs.yaw, fp);
      if (res.hit) {
        rx = res.x;
        rz = res.z;
        hitTowerId = obs.id;
      }
    }

    if (this.terrain) {
      for (const p of this.staticProps) {
        const d = Math.hypot(rx - p.x, rz - p.z);
        const min = p.radius + circleR;
        if (d < min && d > 1e-4) {
          rx = p.x + ((rx - p.x) / d) * min;
          rz = p.z + ((rz - p.z) / d) * min;
        }
      }
      [rx, rz] = this.terrain.pushOutOfProps(rx, rz, circleR, y + 0.35, y + 2);
      const [px, pz] = this.terrain.pushOut(rx, rz, circleR, Math.min(0.7, circleR));
      // Never shoved up onto a higher deck or into a pit
      const cut = !this.terrain.isWalkable(px, pz) || this.terrain.heightAt(px, pz) > y + MAX_STEP_UP;
      return cut ? { x, z, hitTowerId } : { x: px, z: pz, hitTowerId };
    }

    // Nearby structural pillars & raised conduit decks
    const [tc, tr] = this.worldToGridCR(rx, rz);
    const halfPillar = this.tileSize * 0.36;
    const halfConduit = this.tileSize * 0.5;
    const pillarFp: FootprintSpec = { shape: 'obb', halfW: halfPillar, halfD: halfPillar, radius: halfPillar };
    const conduitFp: FootprintSpec = { shape: 'obb', halfW: halfConduit, halfD: halfConduit, radius: halfConduit };
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = tc + dc;
        const r = tr + dr;
        if (!this.inBounds(c, r)) continue;
        if (this.pillarMask[r][c]) {
          const [px, pz] = this.gridToWorldXY(c, r);
          const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, pillarFp);
          if (res.hit) {
            rx = res.x;
            rz = res.z;
          }
        } else if (this.conduitMask[r][c] || this.lockedTileMask[r][c]) {
          const [px, pz] = this.gridToWorldXY(c, r);
          const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, conduitFp);
          if (res.hit) {
            rx = res.x;
            rz = res.z;
          }
        }
      }
    }

    return { x: rx, z: rz, hitTowerId };
  }

  /**
   * Returns the walkable support elevation under the player's boots at `(x, z)`.
   * Center conduit bastions (`CONDUIT_HEIGHT`) are walkable once the player clears their deck top.
   */
  public getPlayerSupportHeight(x: number, z: number, footRadius = 0.44, playerY = 0): number {
    if (this.terrain) {
      // Highest deck, crate or ledge under either boot that PATCH could step onto
      let best = this.terrain.heightAt(x, z);
      if (best > playerY + MAX_STEP_UP) best = -Infinity;
      const r = footRadius * 0.7;
      for (let k = 0; k < 8; k++) {
        const n = k < 4 ? 1 : Math.SQRT1_2;
        const px = x + DIRS[k][0] * r * n;
        const pz = z + DIRS[k][1] * r * n;
        const h = this.terrain.heightAt(px, pz);
        if (h > best && h <= playerY + MAX_STEP_UP) best = h;
      }
      best = Math.max(best, this.terrain.propTop(x, z, r, playerY + MAX_STEP_UP));
      return best === -Infinity ? playerY : best;
    }
    const halfTile = this.tileSize * 0.5;
    const halfW = halfTile + 0.05; // matches conduitFp width (capped ends)
    const halfD = halfTile;        // matches conduitFp depth (top hard-deck rails)
    const [tc, tr] = this.worldToGridCR(x, z);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = tc + dc;
        const r = tr + dr;
        if (!this.inBounds(c, r) || !this.conduitMask[r][c]) continue;
        const [cx, cz] = this.gridToWorldXY(c, r);
        const dx = Math.max(0, Math.abs(x - cx) - halfW);
        const dz = Math.max(0, Math.abs(z - cz) - halfD);
        if (dx * dx + dz * dz <= footRadius * footRadius) {
          return CONDUIT_HEIGHT;
        }
      }
    }
    return 0;
  }

  /**
   * Iterative push-out resolver for the player trooper. Always runs against solid world
   * geometry (perimeter walls/curbs, locked wing bulkheads, pillars, props, and ground-blocking
   * towers/barricades) so the player smoothly slides along surfaces and never clips or gets stuck.
   * When `allowConduitClear` is true, elevated conduit decks become walkable above deck height
   * with a smooth silhouette radius ramp when stepping off an edge (preventing edge snaps).
   */
  public resolvePlayerCollisions(
    x: number,
    z: number,
    circleR: number,
    props: Array<{ shape: 'circle' | 'obb'; x: number; z: number; halfW: number; halfD: number; radius: number }> = [],
    playerY = 0,
    allowConduitClear = false,
    conduitFootR = 0.44
  ): { x: number; z: number } {
    if (this.terrain) return this.resolvePlayerOnTerrain(this.terrain, x, z, circleR, props, playerY);
    let rx = x;
    let rz = z;
    const halfTile = this.tileSize * 0.5;
    const wallFp: FootprintSpec = {
      shape: 'obb',
      halfW: halfTile + 0.35, // matches perimeter bulkhead curb inner face (0.352m inside border tile)
      halfD: halfTile + 0.35,
      radius: halfTile + 0.35,
    };
    const halfPillar = this.tileSize * 0.47; // matches pillar base plinth visual footprint
    const pillarFp: FootprintSpec = { shape: 'obb', halfW: halfPillar, halfD: halfPillar, radius: halfPillar };
    const conduitFp: FootprintSpec = {
      shape: 'obb',
      halfW: halfTile + 0.05, // matches capped conduit end bulkheads & glowing end strip
      halfD: halfTile, // matches side glass, plinth, and top hard-deck rails
      radius: halfTile + 0.05,
    };

    const conduitLipY = CONDUIT_HEIGHT - 0.02;
    const conduitRampBottomY = CONDUIT_HEIGHT - 0.62;
    let skipConduits = false;
    let conduitCollideR = circleR;
    if (allowConduitClear) {
      if (playerY >= conduitLipY) {
        skipConduits = true;
      } else if (playerY > conduitRampBottomY) {
        const t = (conduitLipY - playerY) / (conduitLipY - conduitRampBottomY);
        conduitCollideR = conduitFootR + (circleR - conduitFootR) * t;
      }
    }

    for (let iter = 0; iter < 3; iter++) {
      // Static room props (cryo vats, furnaces, hive eggs, core dais)
      for (const p of props) {
        const res = resolveCircleVsFootprint(rx, rz, circleR, p.x, p.z, 0, p);
        if (res.hit) {
          rx = res.x;
          rz = res.z;
        }
      }

      // Blocking towers & rotated barricades
      for (const obs of this.obstacles) {
        const fp = getTowerFootprintSpec(obs.type);
        const res = resolveCircleVsFootprint(rx, rz, circleR, obs.x, obs.z, obs.yaw, fp);
        if (res.hit) {
          rx = res.x;
          rz = res.z;
        }
      }

      // Nearby void perimeter walls/curbs, structural pillars, locked doors, and conduit bastions
      const [tc, tr] = this.worldToGridCR(rx, rz);
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const c = tc + dc;
          const r = tr + dr;
          if (!this.inBounds(c, r) || this.voidMask[r][c]) {
            const [wx, wz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, wx, wz, 0, wallFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.pillarMask[r][c]) {
            const [px, pz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, pillarFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.lockedTileMask[r][c]) {
            const [cx, cz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, cx, cz, 0, conduitFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.conduitMask[r][c] && !skipConduits) {
            const [cx, cz] = this.gridToWorldXY(c, r);
            const res = resolveCircleVsFootprint(rx, rz, conduitCollideR, cx, cz, 0, conduitFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          }
        }
      }
    }

    return { x: rx, z: rz };
  }

  /** Too high to step onto from `playerY`, or a pit */
  public blocksPlayer(x: number, z: number, playerY: number): boolean {
    if (!this.terrain) return false;
    return this.terrain.kindAt(x, z) === 'pit' || this.terrain.heightAt(x, z) > playerY + MAX_STEP_UP;
  }

  private resolvePlayerOnTerrain(
    terrain: SectorTerrain,
    x: number,
    z: number,
    circleR: number,
    props: Array<{ shape: 'circle' | 'obb'; x: number; z: number; halfW: number; halfD: number; radius: number }>,
    playerY: number
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const pushFrom = (dist: number, away: [number, number], radius: number) => {
      if (dist >= radius) return;
      // Look just past the edge: low crates and drops do not stop PATCH, walls and pits do
      const probe = dist < 0 ? 0 : dist + 0.2;
      if (!this.blocksPlayer(rx - away[0] * probe, rz - away[1] * probe, playerY)) return;
      rx += away[0] * (radius - dist);
      rz += away[1] * (radius - dist);
    };
    for (let iter = 0; iter < 3; iter++) {
      for (const p of props) {
        const res = resolveCircleVsFootprint(rx, rz, circleR, p.x, p.z, 0, p);
        rx = res.x;
        rz = res.z;
      }
      for (const obs of this.obstacles) {
        const deck = this.deckY(obs.x, obs.z);
        if (deck > playerY + 2.2 || deck < playerY - 2.6) continue;
        const res = resolveCircleVsFootprint(rx, rz, circleR, obs.x, obs.z, obs.yaw, getTowerFootprintSpec(obs.type));
        rx = res.x;
        rz = res.z;
      }
      // Props no higher than a step are walked onto, and their tops are floor to anyone who jumps up there
      [rx, rz] = terrain.pushOutOfProps(rx, rz, circleR, playerY + MAX_STEP_UP, playerY + 1.9);
      pushFrom(terrain.wallDistance(rx, rz), terrain.awayFromWall(rx, rz), circleR + 0.3);
      pushFrom(terrain.edgeDistance(rx, rz), terrain.awayFromEdge(rx, rz), circleR + 0.1);
    }
    return { x: rx, z: rz };
  }

  // ---------------------------------------------------------------------------
  // Spatial Tactical Intelligence (Threat Field, Death Heat, LOS, Cover, Leaps)
  // ---------------------------------------------------------------------------

  public syncThreatSources(sources: ThreatSource[]): void {
    this.threatSources = sources;
    this.threatField.fill(0);
    const nCols = this.navCols;
    const nRows = this.navRows;
    for (const s of sources) {
      if (s.weight <= 0 || s.radius <= 0.1) continue;
      // Directional wall traps project danger primarily forward along their normal
      const isDirWall = s.mountKind === 'wall' && (s.normalX !== 0 || s.normalZ !== 0);
      const minC = Math.max(0, Math.floor((s.x - s.radius + this.arenaWidth * 0.5) / this.navCell));
      const maxC = Math.min(nCols - 1, Math.floor((s.x + s.radius + this.arenaWidth * 0.5) / this.navCell));
      const minR = Math.max(0, Math.floor((s.z - s.radius + this.arenaDepth * 0.5) / this.navCell));
      const maxR = Math.min(nRows - 1, Math.floor((s.z + s.radius + this.arenaDepth * 0.5) / this.navCell));
      const invR = 1 / s.radius;
      for (let nr = minR; nr <= maxR; nr++) {
        const wz = this.navToWorldZ(nr);
        const dz = wz - s.z;
        const rowOff = nr * nCols;
        for (let nc = minC; nc <= maxC; nc++) {
          const idx = rowOff + nc;
          if (this.staticBlocked[idx]) continue;
          const wx = this.navToWorldX(nc);
          const dx = wx - s.x;
          const d = Math.hypot(dx, dz);
          if (d >= s.radius) continue;
          let falloff = 1 - d * invR;
          falloff = falloff * (0.45 + 0.55 * falloff);
          if (isDirWall && d > 0.35) {
            const align = (dx * s.normalX + dz * s.normalZ) / d;
            if (align < 0.25) continue;
            falloff *= Math.min(1.15, (align - 0.15) * 1.3);
          }
          this.threatField[idx] = Math.min(14, this.threatField[idx] + s.weight * falloff);
        }
      }
    }
  }

  public recordDeathAt(x: number, z: number, severity = 1.0): void {
    this.stampDeathHeat(x, z, 4.8, 1.8 * severity);
  }

  public recordHazardHitAt(x: number, z: number, severity = 0.65): void {
    this.stampDeathHeat(x, z, 3.6, 1.15 * severity);
  }

  private stampDeathHeat(x: number, z: number, radius: number, peak: number): void {
    const nCols = this.navCols;
    const nRows = this.navRows;
    const minC = Math.max(0, Math.floor((x - radius + this.arenaWidth * 0.5) / this.navCell));
    const maxC = Math.min(nCols - 1, Math.floor((x + radius + this.arenaWidth * 0.5) / this.navCell));
    const minR = Math.max(0, Math.floor((z - radius + this.arenaDepth * 0.5) / this.navCell));
    const maxR = Math.min(nRows - 1, Math.floor((z + radius + this.arenaDepth * 0.5) / this.navCell));
    const invR = 1 / radius;
    for (let nr = minR; nr <= maxR; nr++) {
      const wz = this.navToWorldZ(nr);
      const dz = wz - z;
      const rowOff = nr * nCols;
      for (let nc = minC; nc <= maxC; nc++) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx]) continue;
        const dx = this.navToWorldX(nc) - x;
        const d = Math.hypot(dx, dz);
        if (d >= radius) continue;
        const w = (1 - d * invR);
        this.deathHeat[idx] = Math.min(8.0, this.deathHeat[idx] + peak * w * w);
      }
    }
  }

  public decayDeathHeat(dt: number): void {
    this.deathHeatAccum += dt;
    if (this.deathHeatAccum < 0.25) return;
    const step = this.deathHeatAccum;
    this.deathHeatAccum = 0;
    const factor = Math.pow(0.5, step / 15.0);
    const nCount = this.navCount;
    for (let i = 0; i < nCount; i++) {
      const v = this.deathHeat[i] * factor;
      this.deathHeat[i] = v < 0.02 ? 0 : v;
    }
  }

  public getThreatAt(x: number, z: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    const idx = nr * this.navCols + nc;
    return this.threatField[idx] + this.deathHeat[idx];
  }

  public getStaticThreatAt(x: number, z: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    return this.threatField[nr * this.navCols + nc];
  }

  public getDeathHeatAt(x: number, z: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    return this.deathHeat[nr * this.navCols + nc];
  }

  public getFlowDistance(x: number, z: number, radius: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    const tier = getAlienSizeTier(radius);
    return this.openFields[tier][nr * this.navCols + nc];
  }

  public getAirFlowDistance(x: number, z: number): number {
    const [nc, nr] = this.worldToNav(x, z);
    return this.airOpenField[nr * this.navCols + nc];
  }

  public getLaneThreat(pref: RoutePreference, fromX?: number): number {
    // Sample crossing corridors dynamically scaled to current arena dimensions
    const rowMin = this.sectorMode
      ? Math.floor(this.rows * (pref === 'north' ? 0.14 : pref === 'south' ? 0.62 : 0.42))
      : pref === 'north' ? 2 : pref === 'south' ? 11 : 8;
    const rowMax = this.sectorMode
      ? Math.floor(this.rows * (pref === 'north' ? 0.36 : pref === 'south' ? 0.86 : 0.58))
      : pref === 'north' ? 6 : pref === 'south' ? 15 : 9;
    let sum = 0;
    let peak = 0;
    let count = 0;
    let blockedCount = 0;
    const minCol = Math.floor(this.cols * 0.25);
    const maxCol = Math.floor(this.cols * 0.72);
    const colStart = fromX !== undefined ? Math.max(minCol, Math.min(maxCol, this.worldToGridCR(fromX, 0)[0])) : minCol;
    const step = this.sectorMode ? 2 : 1;
    for (let r = rowMin; r <= rowMax; r += step) {
      for (let c = colStart; c <= maxCol; c += step) {
        if (!this.inBounds(c, r) || this.voidMask[r][c] || this.conduitMask[r][c] || this.pillarMask[r][c]) continue;
        if (this.lockedTileMask[r][c]) {
          blockedCount++;
          continue;
        }
        const [wx, wz] = this.gridToWorldXY(c, r);
        const val = this.getThreatAt(wx, wz) + this.getDeathHeatAt(wx, wz) * 0.6;
        sum += val;
        if (val > peak) peak = val;
        count++;
      }
    }
    if (count === 0) return 999;
    return (sum / count) * 0.65 + peak * 0.28 + blockedCount * 6.0;
  }

  public getBestOpenLane(fromX?: number): RoutePreference {
    const n = this.getLaneThreat('north', fromX);
    const c = this.getLaneThreat('shortest', fromX);
    const s = this.getLaneThreat('south', fromX);
    if (Math.max(n, c, s) - Math.min(n, c, s) < 0.15) return 'shortest';
    if (n <= c && n <= s) return 'north';
    if (s <= c && s <= n) return 'south';
    return 'shortest';
  }

  /** Solid architecture at a point; flyers may pass over ledges and pits */
  private isArchitecture(x: number, z: number, flying: boolean): boolean {
    if (this.terrain) return flying ? this.terrain.kindAt(x, z) === 'solid' : !this.terrain.isWalkable(x, z);
    const [tc, tr] = this.worldToGridCR(x, z);
    if (!this.inBounds(tc, tr)) return true;
    return this.voidMask[tr][tc] || this.conduitMask[tr][tc] || this.lockedTileMask[tr][tc] || this.pillarMask[tr][tc];
  }

  public sampleGroundSafe(x: number, z: number, radius: number): boolean {
    if (this.isArchitecture(x, z, false)) return false;
    const [nc, nr] = this.worldToNav(x, z);
    const idx = nr * this.navCols + nc;
    if (this.staticBlocked[idx] || this.towerOwner[idx] >= 0) return false;
    const req = TIER_CLEARANCE[getAlienSizeTier(radius)];
    return this.clearance[idx] >= req;
  }

  public sampleAirSafe(x: number, z: number): boolean {
    if (this.isArchitecture(x, z, true)) return false;
    const [nc, nr] = this.worldToNav(x, z);
    const idx = nr * this.navCols + nc;
    return !this.airBlocked[idx] && this.airClearance[idx] >= TIER_CLEARANCE.medium * 0.92;
  }

  public hasGroundLOS(x0: number, z0: number, x1: number, z1: number, includeObstacles = true): boolean {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.8) return true;
    if (this.terrain) {
      const eye = 1.5;
      if (!this.terrain.hasLineOfSight(x0, this.deckY(x0, z0) + eye, z0, x1, this.deckY(x1, z1) + eye, z1)) return false;
      if (!includeObstacles) return true;
    }
    const steps = Math.ceil(dist / (this.navCell * 0.72));
    const stepX = dx / steps;
    const stepZ = dz / steps;
    const nCols = this.navCols;
    for (let i = 1; i < steps; i++) {
      const px = x0 + stepX * i;
      const pz = z0 + stepZ * i;
      const [nc, nr] = this.worldToNav(px, pz);
      const idx = nr * nCols + nc;
      if (this.staticBlocked[idx] && !this.terrain) return false;
      if (includeObstacles && this.towerOwner[idx] >= 0) return false;
    }
    return true;
  }

  public getNearestThreatPoint(
    x: number,
    z: number,
    maxDist = 20
  ): { x: number; z: number; weight: number; type: TowerType } | null {
    let best: { x: number; z: number; weight: number; type: TowerType } | null = null;
    let bestScore = 0;
    for (const s of this.threatSources) {
      if (s.weight <= 0.2 || s.isLowBarricade) continue;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d > maxDist || d < 0.2) continue;
      const score = s.weight / (1 + d * 0.14);
      if (score > bestScore) {
        bestScore = score;
        best = { x: s.x, z: s.z, weight: s.weight, type: s.type };
      }
    }
    return best;
  }

  public getSafeEscapeVector(x: number, z: number, radius: number, flying = false): { dx: number; dz: number } {
    const nCols = this.navCols;
    const nRows = this.navRows;
    const [nc, nr] = this.worldToNav(x, z);
    const req = TIER_CLEARANCE[flying ? 'medium' : getAlienSizeTier(radius)];
    const curThreat = this.threatField[nr * nCols + nc] + this.deathHeat[nr * nCols + nc];
    let bestX = 0;
    let bestZ = 0;
    let bestDelta = 0.05;
    for (let k = 0; k < 8; k++) {
      const dc = DIRS[k][0] * 2;
      const dr = DIRS[k][1] * 2;
      const c2 = nc + dc;
      const r2 = nr + dr;
      if (c2 < 0 || c2 >= nCols || r2 < 0 || r2 >= nRows) continue;
      const idx2 = r2 * nCols + c2;
      if (flying) {
        if (this.airBlocked[idx2] || this.airClearance[idx2] < req * 0.9) continue;
      } else {
        if (this.staticBlocked[idx2] || this.clearance[idx2] < req || this.towerOwner[idx2] >= 0) continue;
        if (Math.abs(this.cellY[idx2] - this.cellY[nr * nCols + nc]) > DECK_SPLIT) continue;
      }
      const t = this.threatField[idx2] + this.deathHeat[idx2];
      const delta = curThreat - t;
      if (delta > bestDelta) {
        bestDelta = delta;
        const wx = this.navToWorldX(c2) - x;
        const wz = this.navToWorldZ(r2) - z;
        const l = Math.hypot(wx, wz) || 1;
        bestX = wx / l;
        bestZ = wz / l;
      }
    }
    return { dx: bestX, dz: bestZ };
  }

  /**
   * Finds a genuine LOS-breaking cover tile behind a structural pillar or blocking barricade
   * relative to (threatX, threatZ). Strictly validates floor clearance, non-void tiles, and
   * forward/lateral core progress so aliens never retreat endlessly to spawn.
   */
  public findBestCoverSpot(
    ax: number,
    az: number,
    threatX: number,
    threatZ: number,
    radius: number,
    maxRange = 10.5
  ): CoverSpot | null {
    const tier = getAlienSizeTier(radius);
    const req = TIER_CLEARANCE[tier];
    const nCols = this.navCols;
    const nRows = this.navRows;
    const [anc, anr] = this.worldToNav(ax, az);
    const curCoreDist = this.openFields[tier][anr * nCols + anc];
    if (curCoreDist >= INF * 0.5) return null;

    const span = Math.ceil(maxRange / this.navCell);
    const minC = Math.max(0, anc - span);
    const maxC = Math.min(nCols - 1, anc + span);
    const minR = Math.max(0, anr - span);
    const maxR = Math.min(nRows - 1, anr + span);

    let best: CoverSpot | null = null;
    const stride = this.sub === 2 ? 1 : 2; // ~1.6m sampling in both modes

    for (let nr = minR; nr <= maxR; nr += stride) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * nCols;
      for (let nc = minC; nc <= maxC; nc += stride) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx] || this.towerOwner[idx] >= 0) continue;
        if (this.clearance[idx] < req) continue;
        const wx = this.navToWorldX(nc);
        const distFromAlien = Math.hypot(wx - ax, wz - az);
        if (distFromAlien < 1.8 || distFromAlien > maxRange) continue;

        if (this.isArchitecture(wx, wz, false)) continue;
        if (Math.abs(this.cellY[idx] - this.cellY[anr * nCols + anc]) > DECK_SPLIT) continue;

        // Prevent fleeing far back toward spawn
        const candCoreDist = this.openFields[tier][idx];
        if (candCoreDist >= INF * 0.5) continue;
        const coreDelta = candCoreDist - curCoreDist;
        if (coreDelta > 4.2) continue;

        // Must actually be close to an opaque obstacle (pillar or barricade)
        const nearWall =
          this.clearance[idx] < req + 1.45 ||
          this.staticClearance[idx] < req + 1.65;
        if (!nearWall) continue;

        // Must truly break ground LOS from the threat source!
        if (this.hasGroundLOS(wx, wz, threatX, threatZ, true)) continue;

        const threatHere = this.threatField[idx] + this.deathHeat[idx];
        const threatDist = Math.hypot(wx - threatX, wz - threatZ);
        const score =
          5.0 -
          distFromAlien * 0.34 -
          threatHere * 0.55 -
          Math.max(0, coreDelta) * 0.42 +
          Math.min(1.6, Math.max(0, -coreDelta) * 0.35);

        if (!best || score > best.score) {
          best = { x: wx, z: wz, score, threatDist, coreDelta };
        }
      }
    }
    return best;
  }

  /**
   * Detects the nearest floor trap, directional wall hazard, or low Tier-1 barricade
   * directly ahead along (dirX, dirZ) within `lookAhead`.
   */
  public findHazardAhead(
    ax: number,
    az: number,
    dirX: number,
    dirZ: number,
    lookAhead = 5.2,
    allowLowBarricade = true
  ): HazardAhead | null {
    const dl = Math.hypot(dirX, dirZ);
    if (dl < 0.01) return null;
    const ux = dirX / dl;
    const uz = dirZ / dl;
    let best: HazardAhead | null = null;
    for (const s of this.threatSources) {
      if (!s.isHazard && !(allowLowBarricade && s.isLowBarricade)) continue;
      const toX = s.x - ax;
      const toZ = s.z - az;
      const dist = Math.hypot(toX, toZ);
      if (dist < 0.6 || dist > lookAhead) continue;
      const dot = (toX * ux + toZ * uz) / dist;
      const cone = s.isLowBarricade ? 0.62 : 0.48;
      if (dot < cone) continue;
      if (!best || dist < best.dist) {
        best = {
          type: s.type,
          x: s.x,
          z: s.z,
          dist,
          isLowBarricade: s.isLowBarricade,
          radius: s.radius,
        };
      }
    }
    return best;
  }

  /**
   * Finds a guaranteed safe ballistic leap landing point along (dirX, dirZ),
   * optionally allowing arcs to vault over a single Tier-1 low barricade while
   * strictly refusing walls, pillars, conduits, void chasms, or fortified Tier 2/3 walls.
   */
  public findSafeLeapLanding(
    ax: number,
    az: number,
    dirX: number,
    dirZ: number,
    minDist: number,
    maxDist: number,
    radius: number,
    allowOverLowBarricade = false
  ): LeapLanding | null {
    const dl = Math.hypot(dirX, dirZ);
    if (dl < 0.01) return null;
    const ux = dirX / dl;
    const uz = dirZ / dl;
    const curThreat = this.getThreatAt(ax, az);

    const angles = [0, 0.34, -0.34, 0.62, -0.62];
    const dists = [maxDist, (minDist + maxDist) * 0.52, minDist];
    const nCols = this.navCols;

    for (const ang of angles) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const dx = ux * ca - uz * sa;
      const dz = ux * sa + uz * ca;

      for (const dist of dists) {
        const lx = ax + dx * dist;
        const lz = az + dz * dist;
        if (!this.sampleGroundSafe(lx, lz, radius)) continue;
        // Stay on (roughly) the same deck, and never strand anyone on a sniper perch
        const landY = this.deckY(lx, lz);
        if (Math.abs(landY - this.deckY(ax, az)) > DECK_SPLIT) continue;
        if (this.terrain && this.breachFields.small[this.navIndex(lx, lz)] >= INF * 0.5) continue;

        // Verify no solid static geometry (wall/pillar/conduit/void) intersects the flight line
        // and no fortified (Tier 2/3) barricade blocks the vault.
        const samples = Math.ceil(dist / 0.7);
        let arcClear = true;
        let overBarricade = false;
        for (let i = 1; i < samples; i++) {
          const t = i / samples;
          const sx = ax + dx * dist * t;
          const sz = az + dz * dist * t;
          // Pits may be cleared in one bound; walls and raised decks may not
          const cut = this.terrain
            ? this.terrain.heightAt(sx, sz) > landY + 1.8
            : this.isArchitecture(sx, sz, false);
          if (cut) {
            arcClear = false;
            break;
          }
          const [nc, nr] = this.worldToNav(sx, sz);
          const owner = this.towerOwner[nr * nCols + nc];
          if (owner >= 0) {
            if (!allowOverLowBarricade) {
              arcClear = false;
              break;
            }
            const obs = this.obstacles.find((o) => o.id === owner);
            if (!obs || !obs.isBarricade || (obs.tier ?? 1) > 1) {
              arcClear = false;
              break;
            }
            overBarricade = true;
          }
        }
        if (!arcClear) continue;

        // Prefer landing spots that aren't worse than jumping straight into a massive trap
        const landThreat = this.getThreatAt(lx, lz);
        if (landThreat > curThreat + 3.5 && !overBarricade) continue;

        return { x: lx, z: lz, dist, overBarricade };
      }
    }
    return null;
  }
}
