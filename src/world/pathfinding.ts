import type { TowerType, WingId } from '../types';
import {
  ARENA_DEPTH,
  ARENA_WIDTH,
  CITADEL_MAP,
  CORE_TILES,
  GRID_COLS,
  GRID_ROWS,
  PILLAR_TILES,
  SPAWN_TILES,
  TILE_SIZE,
  gridToWorld,
  worldToGrid,
} from '../game/data';
import {
  CRYO_BULKHEAD_DOORS,
  SHIP_WING_ORDER,
  SHUTTER_LANE_TILES,
  getWingForTile,
} from '../game/shipLayout';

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
      return { shape: 'obb', halfW: TILE_SIZE * 0.46, halfD: TILE_SIZE * 0.46, radius: TILE_SIZE * 0.46 };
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
  public pillarMask: boolean[][] = [];
  public voidMask: boolean[][] = [];
  public conduitMask: boolean[][] = [];
  public lockedTileMask: boolean[][] = [];

  private unlockedWings: Set<WingId> = new Set(SHIP_WING_ORDER);
  private shutterClosed = false;
  private activeSpawnTiles: Array<[number, number]> = SPAWN_TILES.map(([c, r]) => [c, r]);

  private staticBlocked = new Uint8Array(NAV_COUNT);
  private staticClearance = new Float32Array(NAV_COUNT);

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

  private scratchField = new Float32Array(NAV_COUNT);
  private scratchClearance = new Float32Array(NAV_COUNT);
  private heapIdx = new Int32Array(NAV_COUNT * 2);
  private heapDist = new Float32Array(NAV_COUNT * 2);
  private coreNavIndices: number[] = [];
  private spawnNavIndices: number[] = [];

  private obstacles: ObstacleInstance[] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.pillarMask = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
    this.voidMask = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
    this.conduitMask = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
    this.lockedTileMask = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));

    this.unlockedWings = new Set(SHIP_WING_ORDER);
    this.shutterClosed = false;
    this.activeSpawnTiles = SPAWN_TILES.map(([c, r]) => [c, r]);

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (CITADEL_MAP[r][c] === 'void') this.voidMask[r][c] = true;
        if (CITADEL_MAP[r][c] === 'conduit') this.conduitMask[r][c] = true;
      }
    }
    for (const [c, r] of PILLAR_TILES) {
      this.pillarMask[r][c] = true;
    }

    // Core & Spawn nav seed indices
    this.coreNavIndices = [];
    for (const [tc, tr] of CORE_TILES) {
      const [wx, wz] = gridToWorld(tc, tr);
      const [nc, nr] = this.worldToNav(wx, wz);
      this.coreNavIndices.push(nr * NAV_COLS + nc);
    }
    this.rebuildSpawnNavIndices();
    this.rebuildLockedMask();
    this.rebuildStaticNav();

    this.obstacles = [];
    this.syncTowers([]);
  }

  private rebuildSpawnNavIndices(): void {
    this.spawnNavIndices = [];
    for (const [tc, tr] of this.activeSpawnTiles) {
      if (!this.inBounds(tc, tr)) continue;
      const [wx, wz] = gridToWorld(tc, tr);
      const [nc, nr] = this.worldToNav(wx, wz);
      this.spawnNavIndices.push(nr * NAV_COLS + nc);
    }
  }

  private rebuildLockedMask(): void {
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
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

  private rebuildStaticNav(): void {
    // Precompute exact static signed distance to void chasms, structural pillars, conduits, locked wings & active shutters
    const halfTile = TILE_SIZE * 0.5;
    const halfPillar = TILE_SIZE * 0.36; // matches shaft BoxGeometry(TILE_SIZE * 0.72)

    for (let nr = 0; nr < NAV_ROWS; nr++) {
      const wz = this.navToWorldZ(nr);
      const tr = Math.floor(nr / SUB);
      for (let nc = 0; nc < NAV_COLS; nc++) {
        const idx = nr * NAV_COLS + nc;
        const wx = this.navToWorldX(nc);
        const tc = Math.floor(nc / SUB);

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
            const [bx, bz] = gridToWorld(c, r);
            const h = isPillar ? halfPillar : halfTile;
            const d = signedDistToOBB(wx, wz, bx, bz, h, h, 0);
            if (d < minD) minD = d;
          }
        }
        this.staticBlocked[idx] = minD <= 0 ? 1 : 0;
        this.staticClearance[idx] = Math.max(0, minD);
      }
    }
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
  }

  public inBounds(col: number, row: number): boolean {
    return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
  }

  public isVoid(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return this.voidMask[row][col];
  }

  public isReserved(col: number, row: number): boolean {
    if (this.activeSpawnTiles.some(([c, r]) => c === col && r === row)) return true;
    if (SPAWN_TILES.some(([c, r]) => c === col && r === row)) return true;
    if (CORE_TILES.some(([c, r]) => c === col && r === row)) return true;
    if (col === 1 && (row === 5 || row === 6 || row === 11 || row === 12)) return true;
    if (col === GRID_COLS - 3 && (row === 8 || row === 9)) return true;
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
    const [col, row] = worldToGrid(x, z);
    if (this.isReserved(col, row)) return true;
    if (pad <= 0) return false;
    for (const [sc, sr] of this.activeSpawnTiles) {
      const [sx, sz] = gridToWorld(sc, sr);
      if (Math.hypot(x - sx, z - sz) < TILE_SIZE * 0.65 + pad) return true;
    }
    for (const [cc, cr] of CORE_TILES) {
      const [cx, cz] = gridToWorld(cc, cr);
      if (Math.hypot(x - cx, z - cz) < TILE_SIZE * 0.8 + pad) return true;
    }
    return false;
  }

  private navToWorldX(nc: number): number {
    return -ARENA_WIDTH * 0.5 + (nc + 0.5) * NAV_CELL;
  }

  private navToWorldZ(nr: number): number {
    return -ARENA_DEPTH * 0.5 + (nr + 0.5) * NAV_CELL;
  }

  private worldToNav(x: number, z: number): [number, number] {
    const nc = Math.max(0, Math.min(NAV_COLS - 1, Math.floor((x + ARENA_WIDTH * 0.5) / NAV_CELL)));
    const nr = Math.max(0, Math.min(NAV_ROWS - 1, Math.floor((z + ARENA_DEPTH * 0.5) / NAV_CELL)));
    return [nc, nr];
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
    const minC = Math.max(0, Math.floor((obs.x - bound + ARENA_WIDTH * 0.5) / NAV_CELL));
    const maxC = Math.min(NAV_COLS - 1, Math.floor((obs.x + bound + ARENA_WIDTH * 0.5) / NAV_CELL));
    const minR = Math.max(0, Math.floor((obs.z - bound + ARENA_DEPTH * 0.5) / NAV_CELL));
    const maxR = Math.min(NAV_ROWS - 1, Math.floor((obs.z + bound + ARENA_DEPTH * 0.5) / NAV_CELL));

    const hpFactor = 0.65 + 0.35 * Math.max(0.1, obs.hpRatio);
    const breakCost = (obs.isBarricade ? 16 : 30) * hpFactor;

    for (let nr = minR; nr <= maxR; nr++) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * NAV_COLS;
      for (let nc = minC; nc <= maxC; nc++) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx]) continue;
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
  }

  private exactClearanceAt(wx: number, wz: number): number {
    const tc = Math.floor((wx + ARENA_WIDTH * 0.5) / TILE_SIZE);
    const tr = Math.floor((wz + ARENA_DEPTH * 0.5) / TILE_SIZE);
    if (
      !this.inBounds(tc, tr) ||
      this.voidMask[tr][tc] ||
      this.pillarMask[tr][tc] ||
      this.conduitMask[tr][tc] ||
      this.lockedTileMask[tr][tc]
    ) {
      return 0;
    }
    const halfTile = TILE_SIZE * 0.5;
    const halfPillar = TILE_SIZE * 0.36;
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
        const [bx, bz] = gridToWorld(c, r);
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
   * to the highest-clearance spot inside the cell (max +-0.39m). This eliminates half-cell
   * quantization error so e.g. a 2.0m gap straddling two cell boundaries still computes its
   * exact 1.0m center clearance AND aliens steer dead-center through the gap.
   */
  private refineGapCenters(): void {
    const h = NAV_CELL * 0.49;
    const offsets: Array<[number, number]> = [
      [-h, 0],
      [h, 0],
      [0, -h],
      [0, h],
      [-h, -h],
      [h, -h],
      [-h, h],
      [h, h],
    ];
    for (let nr = 0; nr < NAV_ROWS; nr++) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * NAV_COLS;
      for (let nc = 0; nc < NAV_COLS; nc++) {
        const idx = rowOff + nc;
        const wx = this.navToWorldX(nc);
        let bx = wx;
        let bz = wz;
        let bestD = this.clearance[idx];
        if (!this.staticBlocked[idx] && this.towerOwner[idx] < 0 && bestD > 0.01 && bestD < 2.2) {
          for (let k = 0; k < 8; k++) {
            const cx = wx + offsets[k][0];
            const cz = wz + offsets[k][1];
            const d = this.exactClearanceAt(cx, cz);
            if (d > bestD) {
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
    bias: RoutePreference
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

    const staticBlocked = this.staticBlocked;
    const ownerArr = this.towerOwner;
    const breakArr = this.cellBreakCost;

    while (heapSize > 0) {
      const curD = this.heapDist[0];
      const cur = pop();
      if (curD > field[cur]) continue;

      const cc = cur % NAV_COLS;
      const cr = (cur - cc) / NAV_COLS;

      for (let k = 0; k < 8; k++) {
        const dc = DIRS[k][0];
        const dr = DIRS[k][1];
        const baseStep = DIRS[k][2];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= NAV_COLS || nr < 0 || nr >= NAV_ROWS) continue;
        const nIdx = nr * NAV_COLS + nc;
        if (staticBlocked[nIdx]) continue;

        const clr = clearanceArr[nIdx];
        if (!allowBreak) {
          if (clr < req) continue;
          if (dc !== 0 && dr !== 0) {
            if (clearanceArr[cr * NAV_COLS + nc] < req || clearanceArr[nr * NAV_COLS + cc] < req) continue;
          }
        } else {
          if (dc !== 0 && dr !== 0) {
            if (staticBlocked[cr * NAV_COLS + nc] || staticBlocked[nr * NAV_COLS + cc]) continue;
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
          stepCost *= nr < 32 ? 0.78 : nr > 38 ? 1.32 : 1.0;
        } else if (bias === 'south') {
          stepCost *= nr > 38 ? 0.78 : nr < 32 ? 1.32 : 1.0;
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

  public areAllPathsSealed(tier: AlienSizeTier = 'small'): boolean {
    const f = this.openFields[tier];
    return this.spawnNavIndices.every((idx) => f[idx] >= INF * 0.5);
  }

  public testPlacementSealsPaths(candidate: ObstacleInstance): { sealsAll: boolean; sealsLarge: boolean } {
    this.scratchClearance.set(this.clearance);
    this.stampObstacle(candidate, this.scratchClearance, null, null, null);
    // Account for candidate edge alignment by shifting cells strictly adjacent to candidate
    const prevObs = this.obstacles;
    this.obstacles = [...prevObs, candidate];
    const fp = getTowerFootprintSpec(candidate.type);
    const bound = (fp.shape === 'circle' ? fp.radius : Math.hypot(fp.halfW, fp.halfD)) + 2.4;
    const minC = Math.max(0, Math.floor((candidate.x - bound + ARENA_WIDTH * 0.5) / NAV_CELL));
    const maxC = Math.min(NAV_COLS - 1, Math.floor((candidate.x + bound + ARENA_WIDTH * 0.5) / NAV_CELL));
    const minR = Math.max(0, Math.floor((candidate.z - bound + ARENA_DEPTH * 0.5) / NAV_CELL));
    const maxR = Math.min(NAV_ROWS - 1, Math.floor((candidate.z + bound + ARENA_DEPTH * 0.5) / NAV_CELL));
    const h = NAV_CELL * 0.49;
    for (let nr = minR; nr <= maxR; nr++) {
      const wz = this.navToWorldZ(nr);
      const rowOff = nr * NAV_COLS;
      for (let nc = minC; nc <= maxC; nc++) {
        const idx = rowOff + nc;
        if (this.staticBlocked[idx] || this.towerOwner[idx] >= 0) continue;
        const wx = this.navToWorldX(nc);
        if (signedDistToFootprint(wx, wz, candidate.x, candidate.z, candidate.yaw, fp) <= 0) continue;
        let bestD = this.scratchClearance[idx];
        if (bestD > 0.01 && bestD < 2.2) {
          for (const [ox, oz] of [[-h, 0], [h, 0], [0, -h], [0, h], [-h, -h], [h, -h], [-h, h], [h, h]]) {
            const d = this.exactClearanceAt(wx + ox, wz + oz);
            if (d > bestD) bestD = d;
          }
          this.scratchClearance[idx] = bestD;
        }
      }
    }
    this.obstacles = prevObs;

    this.runDijkstra(this.scratchField, this.scratchClearance, 'small', false, 'shortest');
    const sealsAll = this.spawnNavIndices.every((idx) => this.scratchField[idx] >= INF * 0.5);

    let sealsLarge = sealsAll;
    if (!sealsAll) {
      this.runDijkstra(this.scratchField, this.scratchClearance, 'large', false, 'shortest');
      sealsLarge = this.spawnNavIndices.every((idx) => this.scratchField[idx] >= INF * 0.5);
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
    const [nc, nr] = this.worldToNav(x, z);
    const curIdx = nr * NAV_COLS + nc;

    const openField = this.openFields[tier];
    const req = TIER_CLEARANCE[tier];
    const canReachOpen = openField[curIdx] < INF * 0.5;
    const useBreach = !canReachOpen;

    // If an alien somehow sits slightly outside its tier clearance (e.g. pushed near a barricade),
    // allow it to step out toward the nearest cell that IS reachable or open!
    if (!useBreach && this.clearance[curIdx] < req) {
      let bestIdx = -1;
      let bestVal = INF;
      for (const [dc, dr] of DIRS) {
        const c2 = nc + dc;
        const r2 = nr + dr;
        if (c2 < 0 || c2 >= NAV_COLS || r2 < 0 || r2 >= NAV_ROWS) continue;
        const idx2 = r2 * NAV_COLS + c2;
        if (this.staticBlocked[idx2] || this.towerOwner[idx2] >= 0) continue;
        if (openField[idx2] < bestVal) {
          bestVal = openField[idx2];
          bestIdx = idx2;
        }
      }
      if (bestIdx >= 0) {
        const tx = this.navToWorldX(bestIdx % NAV_COLS);
        const tz = this.navToWorldZ(Math.floor(bestIdx / NAV_COLS));
        const d = Math.hypot(tx - x, tz - z) || 1;
        return { dx: (tx - x) / d, dz: (tz - z) / d, targetTowerId: null, breaching: false };
      }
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
      if (c2 < 0 || c2 >= NAV_COLS || r2 < 0 || r2 >= NAV_ROWS) continue;
      const idx2 = r2 * NAV_COLS + c2;
      if (this.staticBlocked[idx2]) continue;

      if (!useBreach) {
        if (this.clearance[idx2] < req) continue;
        if (dc !== 0 && dr !== 0) {
          if (this.clearance[nr * NAV_COLS + c2] < req || this.clearance[r2 * NAV_COLS + nc] < req) continue;
        }
      } else {
        if (dc !== 0 && dr !== 0) {
          if (this.staticBlocked[nr * NAV_COLS + c2] || this.staticBlocked[r2 * NAV_COLS + nc]) continue;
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
      const [cx, cz] = gridToWorld(CORE_TILES[0][0], CORE_TILES[0][1]);
      const d = Math.hypot(cx - x, cz - z) || 1;
      return { dx: (cx - x) / d, dz: (cz - z) / d, targetTowerId: null, breaching: useBreach };
    }

    const bestIdx = bestRow * NAV_COLS + bestCol;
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
      if (c2 < 0 || c2 >= NAV_COLS || r2 < 0 || r2 >= NAV_ROWS) continue;
      const idx2 = r2 * NAV_COLS + c2;
      if (this.staticBlocked[idx2] || this.towerOwner[idx2] >= 0) continue;
      if (!useBreach && this.clearance[idx2] < req) continue;
      const v = field[idx2];
      if (v < secondBest) {
        secondBest = v;
        goalCol = c2;
        goalRow = r2;
      }
    }

    const goalIdx = goalRow * NAV_COLS + goalCol;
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
    for (const obs of this.obstacles) {
      const fp = getTowerFootprintSpec(obs.type);
      const res = resolveCircleVsFootprint(rx, rz, circleR, obs.x, obs.z, obs.yaw, fp);
      if (res.hit) {
        rx = res.x;
        rz = res.z;
        hitTowerId = obs.id;
      }
    }

    // Nearby structural pillars & raised conduit decks
    const [tc, tr] = worldToGrid(rx, rz);
    const halfPillar = TILE_SIZE * 0.36;
    const halfConduit = TILE_SIZE * 0.5;
    const pillarFp: FootprintSpec = { shape: 'obb', halfW: halfPillar, halfD: halfPillar, radius: halfPillar };
    const conduitFp: FootprintSpec = { shape: 'obb', halfW: halfConduit, halfD: halfConduit, radius: halfConduit };
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = tc + dc;
        const r = tr + dr;
        if (!this.inBounds(c, r)) continue;
        if (this.pillarMask[r][c]) {
          const [px, pz] = gridToWorld(c, r);
          const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, pillarFp);
          if (res.hit) {
            rx = res.x;
            rz = res.z;
          }
        } else if (this.conduitMask[r][c] || this.lockedTileMask[r][c]) {
          const [px, pz] = gridToWorld(c, r);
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
   * Iterative push-out resolver for the player trooper. Always runs regardless of jump height
   * against solid world geometry (perimeter walls/curbs, pillars, conduit bastions, and
   * ground-blocking towers/barricades) so the player smoothly slides along surfaces and can
   * never clip or get trapped inside any obstacle.
   */
  public resolvePlayerCollisions(
    x: number,
    z: number,
    circleR: number,
    props: Array<{ shape: 'circle' | 'obb'; x: number; z: number; halfW: number; halfD: number; radius: number }> = []
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const halfTile = TILE_SIZE * 0.5;
    const wallFp: FootprintSpec = {
      shape: 'obb',
      halfW: halfTile + 0.35, // matches perimeter bulkhead curb inner face (0.352m inside border tile)
      halfD: halfTile + 0.35,
      radius: halfTile + 0.35,
    };
    const halfPillar = TILE_SIZE * 0.47; // matches pillar base plinth visual footprint
    const pillarFp: FootprintSpec = { shape: 'obb', halfW: halfPillar, halfD: halfPillar, radius: halfPillar };
    const conduitFp: FootprintSpec = {
      shape: 'obb',
      halfW: halfTile + 0.05, // matches capped conduit end bulkheads & glowing end strip
      halfD: halfTile, // matches side glass, plinth, and top hard-deck rails
      radius: halfTile + 0.05,
    };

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

      // Nearby void perimeter walls/curbs, structural pillars, and conduit bastions
      const [tc, tr] = worldToGrid(rx, rz);
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const c = tc + dc;
          const r = tr + dr;
          if (!this.inBounds(c, r) || this.voidMask[r][c]) {
            const [wx, wz] = gridToWorld(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, wx, wz, 0, wallFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.pillarMask[r][c]) {
            const [px, pz] = gridToWorld(c, r);
            const res = resolveCircleVsFootprint(rx, rz, circleR, px, pz, 0, pillarFp);
            if (res.hit) {
              rx = res.x;
              rz = res.z;
            }
          } else if (this.conduitMask[r][c] || this.lockedTileMask[r][c]) {
            const [cx, cz] = gridToWorld(c, r);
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
}
