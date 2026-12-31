import type { SectorDef } from '../game/sectors';
import type { Mounds } from './mounds';
import type { Steps } from './steps';
import type { TerrainLayer, TerrainRoof } from './terrainShapes';

/** Partition cells per tile edge (0.8 m cells) */
const SUB = 4;
/** Height difference nobody can walk over */
export const MAX_STEP_UP = 0.6;
/** Face heights below this are stair treads, not obstacles */
const CLIFF_MIN = 0.7;

type Vec2 = [number, number];

/** Convex piece of deck / bulkhead top / pit floor, in world X,Z */
export interface TerrainPoly {
  points: Vec2[];
  /** -1 = outer hull */
  layer: number;
  roof: number;
  /** Stair tread index, or -1 */
  tread: number;
}

/** Vertical face between two different heights; its normal points at the lower side */
export interface TerrainFace {
  kind: 'hull' | 'bulkhead' | 'cliff' | 'pit' | 'riser' | 'lintel';
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  nx: number;
  nz: number;
  /** Bottom and top height at each end */
  b0: number;
  b1: number;
  t0: number;
  t1: number;
  /** The side of a bridge, not the mouth of a tunnel */
  bridge?: boolean;
}

export interface TerrainHit {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  dist: number;
  /** `prop`: a crate, desk or machine standing on the deck */
  kind: 'floor' | 'wall' | 'roof' | 'prop';
  /** Props: where the ray leaves the box again, and whether what stands in it can be looked up in `DrawnSurfaces` */
  exit?: number;
  still?: boolean;
}

/** Upright box standing in the way: a crate, a desk, a machine. Turned by `yaw` about Y. */
export interface Obstacle {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  yaw: number;
  y0: number;
  y1: number;
  /** What stands in it is part of the scenery, see `DrawnSurfaces` */
  still?: boolean;
}

/** Things at least this tall hide what is behind them from sentries, lamps and aliens */
const COVER_HEIGHT = 1.5;
/** Edge of a bucket in the obstacle grid (metres) */
const BUCKET = 4;

export type GroundKind = 'floor' | 'slope' | 'pit' | 'solid';

const HULL_INDEX = -1;
const MIXED = -2;

/**
 * Walkable elevation for one sector: exact curved outlines, terraces, stairs, pits and
 * tunnel roofs, with one deck height per X,Z point. Rendering, navigation, collisions,
 * aiming and the minimap all read from here, so they can never disagree.
 */
export class SectorTerrain {
  public readonly halfW: number;
  public readonly halfD: number;
  public readonly polys: TerrainPoly[] = [];
  public readonly faces: TerrainFace[] = [];
  public readonly layers: TerrainLayer[];
  public readonly roofs: TerrainRoof[];
  public readonly ceilingY: number;
  public readonly minY: number;

  private readonly T: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly cell: number;
  private readonly cc: number;
  private readonly cr: number;
  /** Layer index per cell, or MIXED */
  private readonly cellLayer: Int16Array;
  private readonly cellMixed = new Map<number, number[]>();
  private readonly cellRoofs = new Map<number, number[]>();
  /** Roots and the like, to be walked over: set by the dressing */
  public mounds: Mounds | null = null;
  private obstacles: Array<Obstacle & { cos: number; sin: number }> = [];
  private readonly buckets = new Map<number, number[]>();

  // Distance fields sampled on cell corners
  private readonly nc: number;
  private readonly nr: number;
  /** To the nearest wall; negative inside bulkheads */
  private wallD!: Float32Array;
  /** To the nearest wall, ledge or pit rim; negative where nobody can stand */
  private edgeD!: Float32Array;
  /** To any vertical face at all (ray marching) */
  private faceD!: Float32Array;

  /** What is left of building it, for ground that is laid out a little at a time */
  private work: Generator<void> | null = null;

  /** `later`: only begins; `step` does the rest */
  constructor(sector: SectorDef, later = false) {
    this.T = sector.tileSize;
    this.cols = sector.cols;
    this.rows = sector.rows;
    this.halfW = (this.cols * this.T) / 2;
    this.halfD = (this.rows * this.T) / 2;
    this.cell = this.T / SUB;
    this.cc = this.cols * SUB;
    this.cr = this.rows * SUB;
    this.ceilingY = sector.ceilingHeight;
    this.layers = sector.layout.layers;
    this.roofs = sector.layout.roofs;
    this.minY = Math.min(0, ...this.layers.map((l) => Math.min(l.y0, l.y1)));
    this.cellLayer = new Int16Array(this.cc * this.cr);
    this.nc = this.cc + 1;
    this.nr = this.cr + 1;

    this.work = this.build();
    if (!later) this.step(Infinity);
  }

  private *build(): Generator<void> {
    yield* this.partition();
    yield* this.buildFaces();
    this.closeCracks();
    yield;
    this.wallD = yield* this.distanceField((f) => f.kind === 'hull' || f.kind === 'bulkhead', (k) => k === 'solid');
    this.edgeD = yield* this.distanceField(
      (f) => f.kind !== 'riser' && f.kind !== 'lintel',
      (k) => k === 'solid' || k === 'pit'
    );
    this.faceD = yield* this.distanceField(() => true, () => false);
  }

  /** Goes on building for so many milliseconds; true once it is done */
  public step(ms: number): boolean {
    const until = performance.now() + ms;
    while (this.work) {
      if (this.work.next().done) this.work = null;
      else if (performance.now() >= until) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- queries

  public layerIndexAt(x: number, z: number): number {
    const c = Math.floor((x + this.halfW) / this.cell);
    const r = Math.floor((z + this.halfD) / this.cell);
    if (c < 0 || r < 0 || c >= this.cc || r >= this.cr) return HULL_INDEX;
    const cellIdx = r * this.cc + c;
    const li = this.cellLayer[cellIdx];
    if (li !== MIXED) return li;
    const tc = this.toCol(x);
    const tr = this.toRow(z);
    for (const i of this.cellMixed.get(cellIdx)!) {
      if (this.layers[i].shape.sdf(tc, tr) <= 0) return i;
    }
    return HULL_INDEX;
  }

  /** Which deck covering lies there; steps are always decked like a bridge, see `sectorArchitecture` */
  public zoneAt(x: number, z: number): string {
    const l = this.layers[this.layerIndexAt(x, z)];
    return !l ? 'void' : l.kind === 'slope' ? 'bridge' : l.zone;
  }

  public kindAt(x: number, z: number): GroundKind {
    const li = this.layerIndexAt(x, z);
    return li < 0 ? 'solid' : this.layers[li].kind;
  }

  /** Deck height (smooth on stairs); the top of a bulkhead, or the bottom of a pit */
  public heightAt(x: number, z: number): number {
    return this.layerHeight(this.layerIndexAt(x, z), x, z);
  }

  /** Underside of a tunnel roof overhead, or the sector ceiling */
  public ceilingAt(x: number, z: number): number {
    const i = this.roofIndexAt(x, z);
    return i < 0 ? this.ceilingY : this.roofs[i].y;
  }

  /** Tunnel roof slab over a point */
  public roofAt(x: number, z: number): TerrainRoof | null {
    const i = this.roofIndexAt(x, z);
    return i < 0 ? null : this.roofs[i];
  }

  /** A bridge carries whoever is up there and roofs over whoever is not: whether something at height `y` is above it */
  private onBridge(x: number, z: number, y: number): TerrainRoof | null {
    const roof = this.roofs.length > 0 ? this.roofAt(x, z) : null;
    return roof?.zone && y > (roof.y + roof.top) / 2 ? roof : null;
  }

  /** What hangs over something at height `y`: like `ceilingAt`, but a bridge is no ceiling to those who stand on it */
  public overheadAt(x: number, z: number, y: number): number {
    return this.onBridge(x, z, y) ? this.ceilingY : this.ceilingAt(x, z);
  }

  /** The deck below something at height `y`: like `heightAt`, but on a bridge it is the bridge */
  public deckBelow(x: number, z: number, y: number): number {
    return this.onBridge(x, z, y)?.top ?? this.heightAt(x, z);
  }

  /** Whether the deck at height `y` goes on here as a bridge, so that there is no edge to it */
  public bridgedAt(x: number, z: number, y: number): boolean {
    const roof = this.roofs.length > 0 ? this.roofAt(x, z) : null;
    return Boolean(roof?.zone) && Math.abs(roof!.top - y) < 0.05;
  }

  public isWalkable(x: number, z: number): boolean {
    const k = this.kindAt(x, z);
    return k === 'floor' || k === 'slope';
  }

  /** Deck normal: straight up, or tilted on stairs and ramps */
  public normalAt(x: number, z: number): [number, number, number] {
    const [sx, sz] = this.slopeNormal(this.layerIndexAt(x, z), x, z);
    const l = Math.hypot(sx, 1, sz);
    return [sx / l, 1 / l, sz / l];
  }

  /** Deck height as it is drawn: stairs climb in level treads */
  public treadHeightAt(x: number, z: number): number {
    const li = this.layerIndexAt(x, z);
    return this.drawnHeight(li, x, z, this.treadAt(li, x, z));
  }

  /** Deck normal as it is drawn: ramps tilt, stair treads are level */
  public treadNormalAt(x: number, z: number): [number, number, number] {
    const li = this.layerIndexAt(x, z);
    return li >= 0 && this.layers[li].steps > 0 ? [0, 1, 0] : this.normalAt(x, z);
  }

  public wallDistance(x: number, z: number): number {
    return this.sampleField(this.wallD, x, z);
  }

  /** Room to stand: distance to the nearest wall, ledge or pit rim */
  public edgeDistance(x: number, z: number): number {
    return this.sampleField(this.edgeD, x, z);
  }

  /** Unit vector pointing away from the nearest wall */
  public awayFromWall(x: number, z: number): Vec2 {
    return this.gradient(this.wallD, x, z);
  }

  /** Unit vector pointing away from the nearest wall, ledge or pit rim */
  public awayFromEdge(x: number, z: number): Vec2 {
    return this.gradient(this.edgeD, x, z);
  }

  /** Slides a circle out of walls (and ledges & pits when `ledgeRadius` is given) */
  public pushOut(x: number, z: number, radius: number, ledgeRadius = 0): Vec2 {
    let px = x;
    let pz = z;
    for (let i = 0; i < 4; i++) {
      let moved = false;
      const d = this.wallDistance(px, pz);
      if (d < radius) {
        const [gx, gz] = this.gradient(this.wallD, px, pz);
        px += gx * (radius - d);
        pz += gz * (radius - d);
        moved = true;
      }
      if (ledgeRadius > 0) {
        const e = this.edgeDistance(px, pz);
        if (e < ledgeRadius) {
          const [gx, gz] = this.gradient(this.edgeD, px, pz);
          px += gx * (ledgeRadius - e);
          pz += gz * (ledgeRadius - e);
          moved = true;
        }
      }
      if (!moved) break;
    }
    return [px, pz];
  }

  /** True when a walker cannot step straight from one point to the other */
  public blocksWalk(x0: number, z0: number, x1: number, z1: number, step = 0.2): boolean {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.ceil(d / step));
    let prev = this.heightAt(x0, z0);
    for (let i = 1; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const z = z0 + ((z1 - z0) * i) / n;
      if (!this.isWalkable(x, z)) return true;
      const h = this.heightAt(x, z);
      if (Math.abs(h - prev) > MAX_STEP_UP * 0.8) return true;
      prev = h;
    }
    return false;
  }

  /** Same as `blocksWalk` for flyers: only bulkheads are in the way */
  public blocksFlight(x0: number, z0: number, x1: number, z1: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3));
    for (let i = 1; i <= n; i++) {
      if (this.kindAt(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n) === 'solid') return true;
    }
    return false;
  }

  /** Level enough, across the whole footprint, for a tower to stand on */
  public isLevel(points: Array<[number, number]>, tolerance = 0.12): boolean {
    let lo = Infinity;
    let hi = -Infinity;
    for (const [x, z] of points) {
      const li = this.layerIndexAt(x, z);
      if (li < 0 || this.layers[li].kind !== 'floor') return false;
      const h = this.layers[li].y0;
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    return hi - lo <= tolerance;
  }

  /** First deck, wall or tunnel roof along a ray */
  public raycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number
  ): TerrainHit | null {
    const flat = Math.hypot(dx, dz);
    const inside = (t: number): 'floor' | 'roof' | null => {
      const x = ox + dx * t;
      const y = oy + dy * t;
      const z = oz + dz * t;
      if (y <= this.heightAt(x, z)) return 'floor';
      const ri = this.roofIndexAt(x, z);
      if (ri >= 0 && y >= this.roofs[ri].y && y <= this.roofs[ri].top) return 'roof';
      return null;
    };

    let t = 0;
    let prev = 0;
    let hit = inside(0);
    // Starting inside geometry (camera clipping a wall): walk out first
    while (hit && t < Math.min(3, maxDist)) {
      t += 0.1;
      prev = t;
      hit = inside(t);
    }
    if (hit) return null;

    for (let guard = 0; guard < 900 && t < maxDist; guard++) {
      const x = ox + dx * t;
      const y = oy + dy * t;
      const z = oz + dz * t;
      let step = flat > 1e-4 ? (this.sampleField(this.faceD, x, z) * 0.92 - 0.02) / flat : Infinity;
      const li = this.layerIndexAt(x, z);
      const gap = y - this.layerHeight(li, x, z);
      const slope = li >= 0 && this.layers[li].kind === 'slope' ? 0.7 * flat : 0;
      const sink = slope - dy;
      if (sink > 1e-5) step = Math.min(step, gap / sink + 0.004);
      const ri = this.roofIndexAt(x, z);
      if (ri >= 0 && dy > 1e-5 && y < this.roofs[ri].y) step = Math.min(step, (this.roofs[ri].y - y) / dy + 0.004);
      if (ri >= 0 && dy < -1e-5 && y > this.roofs[ri].top) step = Math.min(step, (y - this.roofs[ri].top) / -dy + 0.004);
      prev = t;
      t = Math.min(maxDist, t + Math.max(0.05, Math.min(6, step)));
      hit = inside(t);
      if (hit) break;
    }
    if (!hit) return null;

    let a = prev;
    let b = t;
    for (let i = 0; i < 10; i++) {
      const m = (a + b) / 2;
      const h = inside(m);
      if (h) {
        b = m;
        hit = h;
      } else a = m;
    }
    const x = ox + dx * a;
    const y = oy + dy * a;
    const z = oz + dz * a;
    const base = { x, y, z, dist: a };

    if (hit === 'roof') {
      const ri = this.roofIndexAt(x, z);
      if (ri >= 0) return { ...base, nx: 0, ny: y < this.roofs[ri].y + 0.1 ? -1 : 1, nz: 0, kind: 'roof' };
    } else {
      const li = this.layerIndexAt(x, z);
      if (Math.abs(y - this.layerHeight(li, x, z)) < 0.12) {
        const [sx, sz] = this.slopeNormal(li, x, z);
        const l = Math.hypot(sx, 1, sz);
        return { ...base, nx: sx / l, ny: 1 / l, nz: sz / l, kind: 'floor' };
      }
    }
    const [nx, nz] = this.gradient(this.faceD, x, z);
    // The gradient flips once past the face, so make sure it opposes the ray
    const s = nx * dx + nz * dz > 0 ? -1 : 1;
    return { ...base, nx: nx * s, ny: 0, nz: nz * s, kind: 'wall' };
  }

  /** The ground has changed under everybody who holds on to this. What stands on it stays. */
  public become(other: SectorTerrain): void {
    const { obstacles, buckets, mounds } = this;
    Object.assign(this, other, { obstacles, buckets, mounds });
  }

  /** The props of a map, set once when it is built */
  public setObstacles(list: Obstacle[]): void {
    this.obstacles = list.map((o) => ({ ...o, cos: Math.cos(o.yaw), sin: Math.sin(o.yaw) }));
    this.buckets.clear();
    this.obstacles.forEach((o, i) => {
      const r = Math.hypot(o.halfW, o.halfD);
      for (let c = Math.floor((o.x - r) / BUCKET); c <= Math.floor((o.x + r) / BUCKET); c++) {
        for (let q = Math.floor((o.z - r) / BUCKET); q <= Math.floor((o.z + r) / BUCKET); q++) {
          const k = this.bucketKey(c, q);
          const at = this.buckets.get(k);
          if (at) at.push(i);
          else this.buckets.set(k, [i]);
        }
      }
    });
  }

  public listObstacles(): Obstacle[] {
    return this.obstacles.map(({ x, z, halfW, halfD, yaw, y0, y1, still }) => ({ x, z, halfW, halfD, yaw, y0, y1, still }));
  }

  /** Signed distance from a point to one obstacle, seen from above */
  private obstacleSdf(o: Obstacle & { cos: number; sin: number }, x: number, z: number): number {
    const dx = x - o.x;
    const dz = z - o.z;
    const qx = Math.abs(dx * o.cos - dz * o.sin) - o.halfW;
    const qz = Math.abs(dx * o.sin + dz * o.cos) - o.halfD;
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(0, Math.max(qx, qz));
  }

  private near(x: number, z: number, reach: number, cb: (o: Obstacle & { cos: number; sin: number }) => void): void {
    const seen = new Set<number>();
    for (let c = Math.floor((x - reach) / BUCKET); c <= Math.floor((x + reach) / BUCKET); c++) {
      for (let q = Math.floor((z - reach) / BUCKET); q <= Math.floor((z + reach) / BUCKET); q++) {
        for (const i of this.buckets.get(this.bucketKey(c, q)) ?? []) {
          if (seen.has(i)) continue;
          seen.add(i);
          cb(this.obstacles[i]);
        }
      }
    }
  }

  private bucketKey(c: number, r: number): number {
    return (r + 512) * 4096 + c + 512;
  }

  /** Distance to the nearest prop whose height range touches `y0`..`y1`, up to `reach` */
  public propDistance(x: number, z: number, y0: number, y1: number, reach = 3.2): number {
    let d = reach;
    if (this.obstacles.length === 0) return d;
    this.near(x, z, reach, (o) => {
      if (o.y1 > y0 && o.y0 < y1) d = Math.min(d, this.obstacleSdf(o, x, z));
    });
    return d;
  }

  /** Pushes a circle out of the props it touches between `y0` and `y1` */
  public pushOutOfProps(x: number, z: number, radius: number, y0: number, y1: number): Vec2 {
    if (this.obstacles.length === 0) return [x, z];
    for (let pass = 0; pass < 2; pass++) {
      this.near(x, z, radius, (o) => {
        if (o.y1 <= y0 || o.y0 >= y1) return;
        const dx = x - o.x;
        const dz = z - o.z;
        const lx = dx * o.cos - dz * o.sin;
        const lz = dx * o.sin + dz * o.cos;
        let nx = Math.max(-o.halfW, Math.min(o.halfW, lx));
        let nz = Math.max(-o.halfD, Math.min(o.halfD, lz));
        let ox = lx - nx;
        let oz = lz - nz;
        let d = Math.hypot(ox, oz);
        if (d >= radius) return;
        if (d < 1e-5) {
          // Inside: out through the nearest side
          const px = o.halfW - Math.abs(lx);
          const pz = o.halfD - Math.abs(lz);
          if (px < pz) {
            nx = Math.sign(lx || 1) * o.halfW;
            ox = Math.sign(lx || 1);
            oz = 0;
          } else {
            nz = Math.sign(lz || 1) * o.halfD;
            oz = Math.sign(lz || 1);
            ox = 0;
          }
          d = 1;
        }
        const tx = nx + (ox / d) * radius;
        const tz = nz + (oz / d) * radius;
        x = o.x + tx * o.cos + tz * o.sin;
        z = o.z - tx * o.sin + tz * o.cos;
      });
    }
    return [x, z];
  }

  /** Top of the highest prop or bridge under a foot at `y`, or -Infinity: crates and desks can be stood on */
  public propTop(x: number, z: number, footRadius: number, y: number): number {
    let top = this.bridgeTop(x, z, footRadius, y);
    if (this.obstacles.length === 0) return top;
    this.near(x, z, footRadius, (o) => {
      if (o.y1 <= y && o.y1 > top && this.obstacleSdf(o, x, z) < footRadius) top = o.y1;
    });
    return top;
  }

  /** Top of a bridge under a foot at `y`, or -Infinity */
  public bridgeTop(x: number, z: number, footRadius: number, y: number): number {
    if (this.roofs.length === 0) return -Infinity;
    const c = Math.floor((x + this.halfW) / this.cell);
    const r = Math.floor((z + this.halfD) / this.cell);
    const list = this.cellRoofs.get(r * this.cc + c);
    let top = -Infinity;
    if (!list) return top;
    for (const i of list) {
      const roof = this.roofs[i];
      if (roof.zone && roof.top <= y && roof.top > top && roof.shape.sdf(this.toCol(x), this.toRow(z)) * this.T < footRadius) top = roof.top;
    }
    return top;
  }

  /** Top of a prop tall enough to throw a shadow at this point, or -Infinity */
  public coverTop(x: number, z: number): number {
    let top = -Infinity;
    if (this.obstacles.length === 0) return top;
    for (const i of this.buckets.get(this.bucketKey(Math.floor(x / BUCKET), Math.floor(z / BUCKET))) ?? []) {
      const o = this.obstacles[i];
      if (o.y1 - o.y0 >= COVER_HEIGHT && o.y1 > top && this.obstacleSdf(o, x, z) < 0) top = o.y1;
    }
    return top;
  }

  /** First prop along a ray. `low` also counts the ones too low to hide behind. */
  public raycastProps(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number, low: boolean): TerrainHit | null {
    if (this.obstacles.length === 0) return null;
    let best = maxDist;
    let hit: TerrainHit | null = null;
    const seen = new Set<number>();
    const test = (i: number): void => {
      if (seen.has(i)) return;
      seen.add(i);
      const o = this.obstacles[i];
      if (!low && o.y1 - o.y0 < COVER_HEIGHT) return;
      const px = ox - o.x;
      const pz = oz - o.z;
      const lo = [px * o.cos - pz * o.sin, oy - (o.y0 + o.y1) / 2, px * o.sin + pz * o.cos];
      const ld = [dx * o.cos - dz * o.sin, dy, dx * o.sin + dz * o.cos];
      const half = [o.halfW, (o.y1 - o.y0) / 2, o.halfD];
      let t0 = -Infinity;
      let t1 = Infinity;
      let axis = 0;
      for (let a = 0; a < 3; a++) {
        if (Math.abs(ld[a]) < 1e-9) {
          if (Math.abs(lo[a]) > half[a]) return;
          continue;
        }
        const near = (-Math.sign(ld[a]) * half[a] - lo[a]) / ld[a];
        const far = (Math.sign(ld[a]) * half[a] - lo[a]) / ld[a];
        if (near > t0) {
          t0 = near;
          axis = a;
        }
        t1 = Math.min(t1, far);
      }
      // Rays that start inside a prop pass through it
      if (t0 > t1 || t0 <= 0 || t0 >= best) return;
      best = t0;
      const s = -Math.sign(ld[axis]);
      const n = axis === 0 ? [s * o.cos, 0, -s * o.sin] : axis === 1 ? [0, s, 0] : [s * o.sin, 0, s * o.cos];
      hit = { x: ox + dx * t0, y: oy + dy * t0, z: oz + dz * t0, nx: n[0], ny: n[1], nz: n[2], dist: t0, kind: 'prop', exit: t1, still: o.still };
    };
    // Walk the buckets the ray crosses
    let c = Math.floor(ox / BUCKET);
    let r = Math.floor(oz / BUCKET);
    const sc = dx > 0 ? 1 : -1;
    const sr = dz > 0 ? 1 : -1;
    const stepC = Math.abs(dx) > 1e-9 ? BUCKET / Math.abs(dx) : Infinity;
    const stepR = Math.abs(dz) > 1e-9 ? BUCKET / Math.abs(dz) : Infinity;
    let nextC = Math.abs(dx) > 1e-9 ? ((dx > 0 ? c + 1 : c) * BUCKET - ox) / dx : Infinity;
    let nextR = Math.abs(dz) > 1e-9 ? ((dz > 0 ? r + 1 : r) * BUCKET - oz) / dz : Infinity;
    for (let t = 0; t < best; ) {
      for (const i of this.buckets.get(this.bucketKey(c, r)) ?? []) test(i);
      t = Math.min(nextC, nextR);
      if (nextC < nextR) {
        nextC += stepC;
        c += sc;
      } else {
        nextR += stepR;
        r += sr;
      }
    }
    return hit;
  }

  /**
   * The same for a ray that comes down from above the hull, as on the large map. Full-height walls are drawn
   * from the inside only, so the eye goes through their backs, and tunnel roofs are taken off: this finds the
   * deck, ledge or wall face that is seen there.
   */
  public raycastFromAbove(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number): TerrainHit | null {
    if (dy > -0.05) return null;
    const stride = 0.2;
    const end = Math.min(maxDist, (this.minY - 0.5 - oy) / dy);
    let inRoom = false;
    for (let t = Math.max(0, (this.ceilingY - oy) / dy); t < end; t += stride) {
      const li = this.layerIndexAt(ox + dx * t, oz + dz * t);
      const top = this.layerHeight(li, ox + dx * t, oz + dz * t);
      if (top > this.ceilingY - 0.05) {
        if (!inRoom) continue;
      } else if (oy + dy * t > top) {
        inRoom = true;
        continue;
      }
      // Came in below the deck, so this is the outside of the hull
      if (!inRoom) return null;
      // Went under between the last step and this one: onto the deck, or into the side of something
      let a = Math.max(0, t - stride);
      let b = t;
      for (let i = 0; i < 8; i++) {
        const m = (a + b) / 2;
        const x = ox + dx * m;
        const z = oz + dz * m;
        if (oy + dy * m > this.layerHeight(this.layerIndexAt(x, z), x, z)) a = m;
        else b = m;
      }
      const x = ox + dx * a;
      const y = oy + dy * a;
      const z = oz + dz * a;
      const at = this.layerIndexAt(x, z);
      if (Math.abs(y - this.layerHeight(at, x, z)) < 0.12) {
        const [sx, sz] = this.slopeNormal(at, x, z);
        const l = Math.hypot(sx, 1, sz);
        return { x, y, z, dist: a, nx: sx / l, ny: 1 / l, nz: sz / l, kind: 'floor' };
      }
      const [nx, nz] = this.gradient(this.faceD, x, z);
      const s = nx * dx + nz * dz > 0 ? -1 : 1;
      return { x, y, z, dist: a, nx: nx * s, ny: 0, nz: nz * s, kind: 'wall' };
    }
    return null;
  }

  public hasLineOfSight(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.5) return true;
    return (
      this.raycast(x0, y0, z0, dx / d, dy / d, dz / d, d - 0.25) === null &&
      this.raycastProps(x0, y0, z0, dx / d, dy / d, dz / d, d - 0.25, false) === null
    );
  }

  // ---------------------------------------------------------------- build

  private toCol(x: number): number {
    return (x + this.halfW) / this.T - 0.5;
  }

  private toRow(z: number): number {
    return (z + this.halfD) / this.T - 0.5;
  }

  private layerHeight(li: number, x: number, z: number): number {
    if (li < 0) return this.ceilingY;
    const l = this.layers[li];
    if (l.kind !== 'slope') return Math.min(l.y0, this.ceilingY);
    return l.y0 + (l.y1 - l.y0) * l.along!(this.toCol(x), this.toRow(z));
  }

  /** Height as drawn: stairs snap to their tread */
  private drawnHeight(li: number, x: number, z: number, tread: number): number {
    if (tread < 0) return this.layerHeight(li, x, z);
    const l = this.layers[li];
    return l.y0 + ((l.y1 - l.y0) * (tread + 0.5)) / l.steps;
  }

  public polyHeight(p: TerrainPoly, x: number, z: number): number {
    return this.drawnHeight(p.layer, x, z, p.tread);
  }

  private treadAt(li: number, x: number, z: number): number {
    if (li < 0) return -1;
    const l = this.layers[li];
    if (l.steps <= 0) return -1;
    return Math.min(l.steps - 1, Math.floor(l.along!(this.toCol(x), this.toRow(z)) * l.steps));
  }

  private slopeNormal(li: number, x: number, z: number): Vec2 {
    if (li < 0 || this.layers[li].kind !== 'slope') return [0, 0];
    const e = 0.1;
    return [
      (this.layerHeight(li, x - e, z) - this.layerHeight(li, x + e, z)) / (2 * e),
      (this.layerHeight(li, x, z - e) - this.layerHeight(li, x, z + e)) / (2 * e),
    ];
  }

  private roofIndexAt(x: number, z: number): number {
    if (this.roofs.length === 0) return -1;
    const c = Math.floor((x + this.halfW) / this.cell);
    const r = Math.floor((z + this.halfD) / this.cell);
    const list = this.cellRoofs.get(r * this.cc + c);
    if (!list) return -1;
    const tc = this.toCol(x);
    const tr = this.toRow(z);
    for (const i of list) if (this.roofs[i].shape.sdf(tc, tr) <= 0) return i;
    return -1;
  }

  /** Cuts every cell along the shape outlines, so curved walls stay curved */
  private *partition(): Generator<void> {
    const reach = 0.3; // tiles; safely more than half a cell diagonal
    const half = 0.5 / SUB;

    for (let r = 0; r < this.cr; r++) {
      yield;
      for (let c = 0; c < this.cc; c++) {
        const cellIdx = r * this.cc + c;
        const tc = (c + 0.5) / SUB - 0.5;
        const tr = (r + 0.5) / SUB - 0.5;
        const near: number[] = [];
        let base = HULL_INDEX;
        for (let i = this.layers.length - 1; i >= 0; i--) {
          const b = this.layers[i].shape.box;
          if (tc < b[0] - reach || tr < b[1] - reach || tc > b[2] + reach || tr > b[3] + reach) continue;
          const d = this.layers[i].shape.sdf(tc, tr);
          if (d > reach) continue;
          if (d < -reach) {
            base = i;
            break;
          }
          near.push(i);
        }
        if (near.length === 0) this.cellLayer[cellIdx] = base;
        else {
          this.cellLayer[cellIdx] = MIXED;
          this.cellMixed.set(cellIdx, base >= 0 ? [...near, base] : near);
        }

        const roofs: number[] = [];
        for (let i = 0; i < this.roofs.length; i++) {
          const b = this.roofs[i].shape.box;
          if (tc < b[0] - reach || tr < b[1] - reach || tc > b[2] + reach || tr > b[3] + reach) continue;
          if (this.roofs[i].shape.sdf(tc, tr) < reach) roofs.push(i);
        }
        if (roofs.length > 0) this.cellRoofs.set(cellIdx, roofs);

        if (near.length === 0 && base === HULL_INDEX) continue;

        let open: Vec2[][] = [
          [
            [tc - half, tr - half],
            [tc + half, tr - half],
            [tc + half, tr + half],
            [tc - half, tr + half],
          ],
        ];
        for (const i of near) {
          const rest: Vec2[][] = [];
          for (const p of open) {
            const [inPart, outPart] = splitPoly(p, this.layers[i].shape.sdf);
            if (inPart) this.emitPoly(inPart, i, roofs);
            if (outPart) rest.push(outPart);
          }
          open = rest;
        }
        for (const p of open) this.emitPoly(p, base, roofs);
      }
    }
  }

  private emitPoly(points: Vec2[], layer: number, roofs: number[]): void {
    let open = [points];
    for (const ri of roofs) {
      const rest: Vec2[][] = [];
      for (const p of open) {
        const [inPart, outPart] = splitPoly(p, this.roofs[ri].shape.sdf);
        if (inPart) this.emitTreads(inPart, layer, ri);
        if (outPart) rest.push(outPart);
      }
      open = rest;
    }
    for (const p of open) this.emitTreads(p, layer, -1);
  }

  private emitTreads(points: Vec2[], layer: number, roof: number): void {
    const l = layer >= 0 ? this.layers[layer] : null;
    if (!l || l.steps <= 0) {
      this.pushPoly(points, layer, roof, -1);
      return;
    }
    const along = l.along!;
    const values = points.map(([c, r]) => along(c, r) * l.steps);
    const first = Math.max(0, Math.floor(Math.min(...values)));
    const last = Math.min(l.steps - 1, Math.ceil(Math.max(...values)) - 1);
    let rest: Vec2[] | null = points;
    for (let k = first; k < last && rest; k++) {
      const [lower, upper]: [Vec2[] | null, Vec2[] | null] = splitPoly(rest, (c, r) => along(c, r) * l.steps - (k + 1));
      if (lower) this.pushPoly(lower, layer, roof, k);
      rest = upper;
    }
    if (rest) this.pushPoly(rest, layer, roof, Math.max(first, last));
  }

  private pushPoly(points: Vec2[], layer: number, roof: number, tread: number): void {
    this.polys.push({
      points: points.map(([c, r]) => [(c + 0.5) * this.T - this.halfW, (r + 0.5) * this.T - this.halfD]),
      layer,
      roof,
      tread,
    });
  }

  /**
   * Curved outlines leave slivers a hand wide in the corners of the mesh, whose own face may get lost. Where a face
   * begins but none ends, and one ends a little further along at the same heights, this puts one in between.
   */
  private closeCracks(): void {
    interface End { x: number; z: number; b: number; t: number; face: TerrainFace }
    const at = new Map<string, Array<{ d: 1 | -1; b: number; t: number; x: number; z: number; face: TerrainFace }>>();
    const note = (d: 1 | -1, x: number, z: number, b: number, t: number, face: TerrainFace): void => {
      const key = `${Math.round(x * 40)},${Math.round(z * 40)}`;
      const list = at.get(key);
      if (list) list.push({ d, b, t, x, z, face });
      else at.set(key, [{ d, b, t, x, z, face }]);
    };
    for (const f of this.faces) {
      if (f.kind === 'lintel') continue;
      note(1, f.x0, f.z0, f.b0, f.t0, f);
      note(-1, f.x1, f.z1, f.b1, f.t1, f);
    }
    const starts: End[] = [];
    const ends: End[] = [];
    for (const list of at.values()) {
      const ys = [...new Set(list.flatMap((e) => [e.b, e.t]))].sort((a, b) => a - b);
      let run: { net: number; b: number; t: number } | null = null;
      const close = (): void => {
        if (run && run.t - run.b > 0.1) {
          const r = run;
          const own = list.find((e) => e.d === Math.sign(r.net) && e.t > r.b && e.b < r.t) ?? list[0];
          (r.net > 0 ? starts : ends).push({ x: own.x, z: own.z, b: r.b, t: r.t, face: own.face });
        }
        run = null;
      };
      for (let i = 0; i < ys.length - 1; i++) {
        const y = (ys[i] + ys[i + 1]) / 2;
        const net = list.reduce((n, e) => n + (e.b < y && e.t > y ? e.d : 0), 0);
        if (run && Math.sign(net) === Math.sign(run.net) && net !== 0) run.t = ys[i + 1];
        else {
          close();
          if (net !== 0) run = { net, b: ys[i], t: ys[i + 1] };
        }
      }
      close();
    }
    // Nearest pairs first; a crack is never wider than half a tile
    const pairs: Array<[number, End, End]> = [];
    for (const s of starts) for (const e of ends) {
      const d = Math.hypot(e.x - s.x, e.z - s.z);
      if (d > 0.012 && d < 1.9) pairs.push([d, s, e]);
    }
    pairs.sort((p, q) => p[0] - q[0]);
    for (const [d, s, e] of pairs) {
      const b = Math.max(e.b, s.b);
      const t = Math.min(e.t, s.t);
      if (t - b < 0.1) continue;
      this.faces.push({ kind: s.face.kind === 'riser' && t - b > CLIFF_MIN ? 'cliff' : s.face.kind, x0: e.x, z0: e.z, x1: s.x, z1: s.z, nx: (s.z - e.z) / d, nz: -(s.x - e.x) / d, b0: b, b1: b, t0: t, t1: t });
      // What is left of a tall gap may still find another partner
      for (const q of [s, e]) {
        if (q.t - t > b - q.b) q.b = t;
        else q.t = b;
      }
    }
  }

  /** Whichever side of a polygon edge stands higher owns the vertical face there */
  private *buildFaces(): Generator<void> {
    const eps = 0.05;
    let done = 0;
    for (const p of this.polys) {
      if (++done % 200 === 0) yield;
      const n = p.points.length;
      for (let i = 0; i < n; i++) {
        const [x0, z0] = p.points[i];
        const [x1, z1] = p.points[(i + 1) % n];
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.004) continue;
        // Points run clockwise seen from above (x right, z down), so this is the outward normal
        const nx = (z1 - z0) / len;
        const nz = -(x1 - x0) / len;
        const mx = (x0 + x1) / 2 + nx * eps;
        const mz = (z0 + z1) / 2 + nz * eps;
        const other = this.layerIndexAt(mx, mz);
        const otherTread = this.treadAt(other, mx, mz);
        // Where an outline runs just past a grid line, a sliver of the same ground lies between; it brings its own face
        if (other !== p.layer && (x0 === x1 || z0 === z1) && this.layerIndexAt(mx - nx * (eps - 0.004), mz - nz * (eps - 0.004)) === p.layer) continue;
        const otherRoof = this.roofIndexAt(mx, mz);

        // Tunnel mouths: the roof slab shows its edge. A bridge that arrives at a deck of its own height has none there
        const roof = p.roof >= 0 ? this.roofs[p.roof] : null;
        if (roof && otherRoof < 0 && this.isOpen(p.layer, roof) && this.isOpen(other, roof)) {
          if (!roof.zone || Math.abs(this.layerHeight(other, mx, mz) - roof.top) > eps) {
            this.faces.push({
              kind: 'lintel', x0, z0, x1, z1, nx, nz, b0: roof.y, b1: roof.y, t0: roof.top, t1: roof.top, bridge: Boolean(roof.zone),
            });
          }
        }
        if (other === p.layer && otherTread === p.tread) continue;

        const t0 = this.drawnHeight(p.layer, x0, z0, p.tread);
        const t1 = this.drawnHeight(p.layer, x1, z1, p.tread);
        const b0 = this.drawnHeight(other, x0, z0, otherTread);
        const b1 = this.drawnHeight(other, x1, z1, otherTread);
        const drop = (t0 + t1 - b0 - b1) / 2;
        if (drop <= 0.015) continue;
        const kind: TerrainFace['kind'] =
          p.layer === HULL_INDEX
            ? 'hull'
            : this.layers[p.layer].kind === 'solid'
            ? 'bulkhead'
            : other >= 0 && this.layers[other].kind === 'pit'
            ? 'pit'
            : drop < CLIFF_MIN
            ? 'riser'
            : 'cliff';
        this.faces.push({ kind, x0, z0, x1, z1, nx, nz, b0: Math.min(b0, t0), b1: Math.min(b1, t1), t0, t1 });
      }
    }
  }

  /** Whether there is air under a roof; a bridge may also lead over a wall lower than itself */
  private isOpen(li: number, roof: TerrainRoof): boolean {
    return li >= 0 && (this.layers[li].kind !== 'solid' || (roof.zone !== undefined && this.layers[li].y0 < roof.top));
  }

  private *distanceField(pick: (f: TerrainFace) => boolean, blocked: (k: GroundKind) => boolean): Generator<void, Float32Array> {
    const { nc, nr, cell } = this;
    const segs = this.faces.filter(pick);
    const dist = new Float32Array(nc * nr).fill(1e6);
    const owner = new Int32Array(nc * nr).fill(-1);
    const distTo = (s: TerrainFace, x: number, z: number) => {
      const ex = s.x1 - s.x0;
      const ez = s.z1 - s.z0;
      const t = Math.max(0, Math.min(1, ((x - s.x0) * ex + (z - s.z0) * ez) / (ex * ex + ez * ez)));
      return Math.hypot(x - s.x0 - ex * t, z - s.z0 - ez * t);
    };
    const offer = (idx: number, x: number, z: number, si: number) => {
      const d = distTo(segs[si], x, z);
      if (d < dist[idx]) {
        dist[idx] = d;
        owner[idx] = si;
      }
    };
    segs.forEach((s, si) => {
      const c0 = Math.max(0, Math.floor((Math.min(s.x0, s.x1) + this.halfW) / cell) - 1);
      const c1 = Math.min(nc - 1, Math.ceil((Math.max(s.x0, s.x1) + this.halfW) / cell) + 1);
      const r0 = Math.max(0, Math.floor((Math.min(s.z0, s.z1) + this.halfD) / cell) - 1);
      const r1 = Math.min(nr - 1, Math.ceil((Math.max(s.z0, s.z1) + this.halfD) / cell) + 1);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) offer(r * nc + c, c * cell - this.halfW, r * cell - this.halfD, si);
      }
    });
    yield;
    // Sweep the nearest-segment owner outwards in both directions
    for (let pass = 0; pass < 4; pass++) {
      const fwd = pass % 2 === 0;
      for (let i = 0; i < nc * nr; i++) {
        if (i % (nc * 8) === 0) yield;
        const idx = fwd ? i : nc * nr - 1 - i;
        const c = idx % nc;
        const r = (idx - c) / nc;
        const x = c * cell - this.halfW;
        const z = r * cell - this.halfD;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (c + dc < 0 || c + dc >= nc || r + dr < 0 || r + dr >= nr) continue;
            const o = owner[idx + dr * nc + dc];
            if (o >= 0 && o !== owner[idx]) offer(idx, x, z, o);
          }
        }
      }
    }
    for (let r = 0; r < nr; r++) {
      if (r % 16 === 0) yield;
      for (let c = 0; c < nc; c++) {
        if (blocked(this.kindAt(c * cell - this.halfW, r * cell - this.halfD))) dist[r * nc + c] *= -1;
      }
    }
    return dist;
  }

  private sampleField(field: Float32Array, x: number, z: number): number {
    const fc = Math.max(0, Math.min(this.nc - 1.001, (x + this.halfW) / this.cell));
    const fr = Math.max(0, Math.min(this.nr - 1.001, (z + this.halfD) / this.cell));
    const c = Math.floor(fc);
    const r = Math.floor(fr);
    const u = fc - c;
    const v = fr - r;
    const i = r * this.nc + c;
    return (
      (field[i] * (1 - u) + field[i + 1] * u) * (1 - v) +
      (field[i + this.nc] * (1 - u) + field[i + this.nc + 1] * u) * v
    );
  }

  private gradient(field: Float32Array, x: number, z: number): Vec2 {
    const e = 0.4;
    const gx = this.sampleField(field, x + e, z) - this.sampleField(field, x - e, z);
    const gz = this.sampleField(field, x, z + e) - this.sampleField(field, x, z - e);
    const l = Math.hypot(gx, gz);
    return l > 1e-6 ? [gx / l, gz / l] : [0, 0];
  }
}

/** Splits a convex polygon by the zero line of `f` into its negative and positive parts */
function splitPoly(points: Vec2[], f: (c: number, r: number) => number): [Vec2[] | null, Vec2[] | null] {
  const v = points.map(([c, r]) => {
    const d = f(c, r);
    return Math.abs(d) < 1e-7 ? 0 : d;
  });
  if (v.every((d) => d <= 0)) return [points, null];
  if (v.every((d) => d >= 0)) return [null, points];
  const neg: Vec2[] = [];
  const pos: Vec2[] = [];
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    if (v[i] <= 0) neg.push(points[i]);
    if (v[i] >= 0) pos.push(points[i]);
    if ((v[i] < 0 && v[j] > 0) || (v[i] > 0 && v[j] < 0)) {
      // Cut from the same end every time so neighbouring cells agree on the point
      const swap = points[i][0] > points[j][0] || (points[i][0] === points[j][0] && points[i][1] > points[j][1]);
      const a = swap ? points[j] : points[i];
      const b = swap ? points[i] : points[j];
      let lo = 0;
      let hi = 1;
      const signA = Math.sign(swap ? v[j] : v[i]);
      for (let k = 0; k < 16; k++) {
        const m = (lo + hi) / 2;
        if (Math.sign(f(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m)) === signA) lo = m;
        else hi = m;
      }
      const t = (lo + hi) / 2;
      const cut: Vec2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      neg.push(cut);
      pos.push(cut);
    }
  }
  return [neg.length >= 3 ? neg : null, pos.length >= 3 ? pos : null];
}

const cache = new WeakMap<SectorDef, SectorTerrain>();
const grounds = new WeakMap<SectorDef, SectorTerrain>();

/**
 * The acts of a siege are one map whose ground changes: `all` of them share one terrain, and this makes it the ground of
 * one of them. Whoever holds on to it has the new ground at once.
 */
export function layGround(all: SectorDef[], which: SectorDef): SectorTerrain {
  const live = cache.get(all[0]) ?? new SectorTerrain(all[0], true);
  let ground = grounds.get(which);
  if (!ground) grounds.set(which, (ground = new SectorTerrain(which)));
  ground.step(Infinity);
  live.become(ground);
  for (const s of all) cache.set(s, live);
  return live;
}

/** Lays out the ground of a later act, `ms` at a time, so that nothing stands still when it is needed. Null until it is ready. */
export function readyGround(which: SectorDef, ms: number): SectorTerrain | null {
  let ground = grounds.get(which);
  if (!ground) grounds.set(which, (ground = new SectorTerrain(which, true)));
  return ground.step(ms) ? ground : null;
}

/** The terrain of a map, a little at a time; `getSectorTerrain` has it from then on */
export function* layOut(sector: SectorDef): Steps<SectorTerrain> {
  let t = cache.get(sector);
  if (!t) {
    t = new SectorTerrain(sector, true);
    while (!t.step(4)) yield;
    cache.set(sector, t);
  }
  return t;
}

/** Built on first use and kept: layouts change only from one act of a siege to the next */
export function getSectorTerrain(sector: SectorDef): SectorTerrain {
  let t = cache.get(sector);
  if (!t) {
    t = new SectorTerrain(sector);
    cache.set(sector, t);
  }
  return t;
}
