import {
  CORE_TILES,
  GRID_COLS,
  GRID_ROWS,
  PILLAR_TILES,
  SPAWN_TILES,
  gridToWorld,
  worldToGrid,
} from '../game/data';

export class DungeonPathfinder {
  public blocked: boolean[][] = [];
  public pillarMask: boolean[][] = [];
  public distField: number[][] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.blocked = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
    this.pillarMask = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(false));
    this.distField = Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(Infinity));
    for (const [c, r] of PILLAR_TILES) {
      this.blocked[r][c] = true;
      this.pillarMask[r][c] = true;
    }
    this.recompute();
  }

  public inBounds(col: number, row: number): boolean {
    return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
  }

  public isReserved(col: number, row: number): boolean {
    if (SPAWN_TILES.some(([c, r]) => c === col && r === row)) return true;
    if (CORE_TILES.some(([c, r]) => c === col && r === row)) return true;
    // Keep immediate spawn/core aprons open for clean staging
    if (col === 1 && (row === 5 || row === 6)) return true;
    if (col === GRID_COLS - 2 && (row === 5 || row === 6)) return true;
    return false;
  }

  public isBlocked(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return this.blocked[row][col];
  }

  public setBlocked(col: number, row: number, value: boolean): void {
    if (!this.inBounds(col, row) || this.pillarMask[row][col]) return;
    this.blocked[row][col] = value;
    this.recompute();
  }

  public recompute(): void {
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        this.distField[r][c] = Infinity;
      }
    }
    const queue: Array<[number, number]> = [];
    for (const [c, r] of CORE_TILES) {
      this.distField[r][c] = 0;
      queue.push([c, r]);
    }
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    let head = 0;
    while (head < queue.length) {
      const [cx, cy] = queue[head++];
      const nd = this.distField[cy][cx] + 1;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!this.inBounds(nx, ny)) continue;
        if (this.blocked[ny][nx]) continue;
        if (nd < this.distField[ny][nx]) {
          this.distField[ny][nx] = nd;
          queue.push([nx, ny]);
        }
      }
    }
  }

  public wouldBlockPath(col: number, row: number): boolean {
    if (!this.inBounds(col, row) || this.isReserved(col, row) || this.pillarMask[row][col]) return true;
    const prev = this.blocked[row][col];
    this.blocked[row][col] = true;
    this.recompute();
    const ok = SPAWN_TILES.every(([sc, sr]) => Number.isFinite(this.distField[sr][sc]));
    this.blocked[row][col] = prev;
    this.recompute();
    return !ok;
  }

  public getNextDirection(x: number, z: number): { dx: number; dz: number } {
    const [col, row] = worldToGrid(x, z);
    if (!this.inBounds(col, row)) {
      const [cx, cz] = gridToWorld(CORE_TILES[0][0], CORE_TILES[0][1]);
      const d = Math.hypot(cx - x, cz - z) || 1;
      return { dx: (cx - x) / d, dz: (cz - z) / d };
    }

    let bestCol = col;
    let bestRow = row;
    let bestDist = this.distField[row][col];
    // Prefer straight cardinal progress, tie-break toward center row
    const dirs = [
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, 0],
    ];
    for (const [dc, dr] of dirs) {
      const nc = col + dc;
      const nr = row + dr;
      if (!this.inBounds(nc, nr) || this.blocked[nr][nc]) continue;
      const d = this.distField[nr][nc];
      if (d < bestDist) {
        bestDist = d;
        bestCol = nc;
        bestRow = nr;
      }
    }

    // Also allow gentle diagonal corner-cutting only when both cardinal neighbors are clear
    if (bestCol === col && bestRow === row) {
      const [cx, cz] = gridToWorld(CORE_TILES[0][0], CORE_TILES[0][1]);
      const d = Math.hypot(cx - x, cz - z) || 1;
      return { dx: (cx - x) / d, dz: (cz - z) / d };
    }

    const [tx, tz] = gridToWorld(bestCol, bestRow);
    const dx = tx - x;
    const dz = tz - z;
    const len = Math.hypot(dx, dz) || 1;
    return { dx: dx / len, dz: dz / len };
  }

  public tracePathFromSpawn(spawnIndex = 0): Array<[number, number]> {
    const [startC, startR] = SPAWN_TILES[spawnIndex % SPAWN_TILES.length];
    const pts: Array<[number, number]> = [gridToWorld(startC, startR)];
    let c = startC;
    let r = startR;
    const dirs = [
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, 0],
    ];
    for (let step = 0; step < 120; step++) {
      if (this.distField[r][c] === 0) break;
      let bc = c;
      let br = r;
      let bd = this.distField[r][c];
      for (const [dc, dr] of dirs) {
        const nc = c + dc;
        const nr = r + dr;
        if (!this.inBounds(nc, nr) || this.blocked[nr][nc]) continue;
        if (this.distField[nr][nc] < bd) {
          bd = this.distField[nr][nc];
          bc = nc;
          br = nr;
        }
      }
      if (bc === c && br === r) break;
      c = bc;
      r = br;
      pts.push(gridToWorld(c, r));
    }
    return pts;
  }
}
