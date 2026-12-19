import {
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

export type RoutePreference = 'shortest' | 'north' | 'south';

export interface TowerCostInfo {
  col: number;
  row: number;
  isBarricade: boolean;
  hpRatio: number;
}

const INF = 1e9;
const DIRS: Array<[number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.414],
  [1, -1, 1.414],
  [-1, 1, 1.414],
  [-1, -1, 1.414],
];

/**
 * Multi-room, bridge-aware Dijkstra pathfinder for Sector 09 Citadel.
 * - `void` chasm tiles are permanently impassable to ground units & player.
 * - Three open-floor distance fields (`shortest`, `north`, `south`) make swarms
 *   naturally fan across the twin/triple bridges and Cryo Foundry vs Magma Smelter.
 * - Weighted `breachDist` lets aliens actively attack & shatter barricades/towers
 *   if all open paths across bridges or rooms are sealed off.
 */
export class DungeonPathfinder {
  public blocked: boolean[][] = [];
  public pillarMask: boolean[][] = [];
  public voidMask: boolean[][] = [];
  public openDist: number[][] = [];
  public openNorth: number[][] = [];
  public openSouth: number[][] = [];
  public breachDist: number[][] = [];
  private cellBreakCost: number[][] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.blocked = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
    this.pillarMask = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
    this.voidMask = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
    this.cellBreakCost = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(0));
    this.openDist = this.makeField();
    this.openNorth = this.makeField();
    this.openSouth = this.makeField();
    this.breachDist = this.makeField();

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (CITADEL_MAP[r][c] === 'void') {
          this.voidMask[r][c] = true;
          this.blocked[r][c] = true;
        }
      }
    }
    for (const [c, r] of PILLAR_TILES) {
      this.blocked[r][c] = true;
      this.pillarMask[r][c] = true;
    }
    this.recompute();
  }

  private makeField(): number[][] {
    return Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(INF));
  }

  public inBounds(col: number, row: number): boolean {
    return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
  }

  public isVoid(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return this.voidMask[row][col];
  }

  public isReserved(col: number, row: number): boolean {
    if (SPAWN_TILES.some(([c, r]) => c === col && r === row)) return true;
    if (CORE_TILES.some(([c, r]) => c === col && r === row)) return true;
    if (col === 1 && (row === 5 || row === 6 || row === 11 || row === 12)) return true;
    if (col === GRID_COLS - 3 && (row === 8 || row === 9)) return true;
    return false;
  }

  public isBlocked(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return this.blocked[row][col];
  }

  public isImpassableStatic(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return this.voidMask[row][col] || this.pillarMask[row][col];
  }

  public syncTowers(towers: TowerCostInfo[]): void {
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (!this.pillarMask[r][c] && !this.voidMask[r][c]) {
          this.blocked[r][c] = false;
          this.cellBreakCost[r][c] = 0;
        }
      }
    }
    for (const t of towers) {
      if (!this.inBounds(t.col, t.row) || this.pillarMask[t.row][t.col] || this.voidMask[t.row][t.col]) continue;
      this.blocked[t.row][t.col] = true;
      const hpFactor = 0.65 + 0.35 * Math.max(0.1, t.hpRatio);
      this.cellBreakCost[t.row][t.col] = (t.isBarricade ? 11 : 22) * hpFactor;
    }
    this.recompute();
  }

  private runDijkstra(field: number[][], allowBreak: boolean, bias: RoutePreference): void {
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        field[r][c] = INF;
      }
    }
    const pq: Array<{ c: number; r: number; d: number }> = [];
    for (const [c, r] of CORE_TILES) {
      field[r][c] = 0;
      pq.push({ c, r, d: 0 });
    }

    while (pq.length > 0) {
      let minIdx = 0;
      for (let i = 1; i < pq.length; i++) {
        if (pq[i].d < pq[minIdx].d) minIdx = i;
      }
      const cur = pq[minIdx];
      pq[minIdx] = pq[pq.length - 1];
      pq.pop();
      if (cur.d > field[cur.r][cur.c]) continue;

      for (const [dc, dr, baseStep] of DIRS) {
        const nc = cur.c + dc;
        const nr = cur.r + dr;
        if (!this.inBounds(nc, nr) || this.pillarMask[nr][nc] || this.voidMask[nr][nc]) continue;

        if (dc !== 0 && dr !== 0) {
          if (this.blocked[cur.r][nc] || this.blocked[nr][cur.c]) continue;
        }

        let stepCost = baseStep;
        if (this.blocked[nr][nc]) {
          if (!allowBreak) continue;
          stepCost += this.cellBreakCost[nr][nc] || 14;
        } else if (bias === 'north') {
          stepCost *= nr < 8 ? 0.78 : nr > 9 ? 1.32 : 1.0;
        } else if (bias === 'south') {
          stepCost *= nr > 9 ? 0.78 : nr < 8 ? 1.32 : 1.0;
        }

        const nd = cur.d + stepCost;
        if (nd < field[nr][nc]) {
          field[nr][nc] = nd;
          pq.push({ c: nc, r: nr, d: nd });
        }
      }
    }
  }

  public recompute(): void {
    this.runDijkstra(this.openDist, false, 'shortest');
    this.runDijkstra(this.openNorth, false, 'north');
    this.runDijkstra(this.openSouth, false, 'south');
    this.runDijkstra(this.breachDist, true, 'shortest');
  }

  public areAllPathsSealed(): boolean {
    return SPAWN_TILES.every(([c, r]) => this.openDist[r][c] >= INF * 0.5);
  }

  public wouldSealAllPaths(col: number, row: number): boolean {
    if (!this.inBounds(col, row) || this.pillarMask[row][col] || this.voidMask[row][col]) {
      return this.areAllPathsSealed();
    }
    const prevBlocked = this.blocked[row][col];
    this.blocked[row][col] = true;
    const test = this.makeField();
    this.runDijkstra(test, false, 'shortest');
    this.blocked[row][col] = prevBlocked;
    return SPAWN_TILES.every(([c, r]) => test[r][c] >= INF * 0.5);
  }

  public getSteering(
    x: number,
    z: number,
    pref: RoutePreference,
    lateralBias: number
  ): { dx: number; dz: number; targetBlock: [number, number] | null; breaching: boolean } {
    const [col, row] = worldToGrid(x, z);
    if (!this.inBounds(col, row) || this.voidMask[row][col]) {
      const [cx, cz] = gridToWorld(CORE_TILES[0][0], CORE_TILES[0][1]);
      const d = Math.hypot(cx - x, cz - z) || 1;
      return { dx: (cx - x) / d, dz: (cz - z) / d, targetBlock: null, breaching: false };
    }

    const canReachOpen = this.openDist[row][col] < INF * 0.5;
    const useBreach = !canReachOpen;
    const field = useBreach
      ? this.breachDist
      : pref === 'north'
      ? this.openNorth
      : pref === 'south'
      ? this.openSouth
      : this.openDist;

    let bestCol = col;
    let bestRow = row;
    let bestVal = field[row][col];

    for (const [dc, dr] of DIRS) {
      const nc = col + dc;
      const nr = row + dr;
      if (!this.inBounds(nc, nr) || this.pillarMask[nr][nc] || this.voidMask[nr][nc]) continue;
      if (dc !== 0 && dr !== 0) {
        if (this.blocked[row][nc] || this.blocked[nr][col]) continue;
      }
      if (!useBreach && this.blocked[nr][nc]) continue;

      const v = field[nr][nc];
      if (v < bestVal) {
        bestVal = v;
        bestCol = nc;
        bestRow = nr;
      }
    }

    if (bestCol === col && bestRow === row) {
      const [cx, cz] = gridToWorld(CORE_TILES[0][0], CORE_TILES[0][1]);
      const d = Math.hypot(cx - x, cz - z) || 1;
      return { dx: (cx - x) / d, dz: (cz - z) / d, targetBlock: null, breaching: useBreach };
    }

    if (this.blocked[bestRow][bestCol] && !this.pillarMask[bestRow][bestCol] && !this.voidMask[bestRow][bestCol]) {
      const [tx, tz] = gridToWorld(bestCol, bestRow);
      const dx = tx - x;
      const dz = tz - z;
      const d = Math.hypot(dx, dz) || 1;
      return { dx: dx / d, dz: dz / d, targetBlock: [bestCol, bestRow], breaching: true };
    }

    const [tx, tz] = gridToWorld(bestCol, bestRow);
    const dirX = tx - x;
    const dirZ = tz - z;
    const dLen = Math.hypot(dirX, dirZ) || 1;
    const ndx = dirX / dLen;
    const ndz = dirZ / dLen;
    const spread = Math.min(TILE_SIZE * 0.22, Math.abs(lateralBias)) * Math.sign(lateralBias);
    const sx = tx - ndz * spread - x;
    const sz = tz + ndx * spread - z;
    const sLen = Math.hypot(sx, sz) || 1;
    return { dx: sx / sLen, dz: sz / sLen, targetBlock: null, breaching: useBreach };
  }

  public getOpenDistanceFromSpawn(spawnIndex = 0): number {
    const [sc, sr] = SPAWN_TILES[spawnIndex % SPAWN_TILES.length];
    return this.openDist[sr][sc];
  }
}
