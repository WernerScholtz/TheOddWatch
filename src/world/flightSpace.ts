import * as THREE from 'three';
import type { DroneHatchHandle } from './dungeon';
import type { SectorTerrain } from './terrain';

/** Edge of a collision cell (metres). Each cell also remembers how much of it is really filled. */
const CELL = 0.5;
/** Cells per brick edge */
const B = 8;
const BRICK_BYTES = B * B * B * 6;
/** Route points are this many cells apart */
const NAV = 3;
/** Drones never climb further than this above the highest deck */
const HEADROOM = 15;
/** Ball a drone needs to itself, rotors and hover bob included */
export const DRONE_RADIUS = 1.25;
/** Spacing of the points that sample a surface */
const SAMPLE = 0.22;

export interface FlightContact {
  nx: number;
  ny: number;
  nz: number;
}

/** What a drone has slung underneath: a ball of radius `r`, `drop` metres below it */
export type FlightLoad = 'none' | 'small' | 'large';
const LOADS = {
  small: { r: 0.8, drop: 1.9, shift: 2 },
  large: { r: 1.35, drop: 2.7, shift: 4 },
} as const;

/** Anything standing in the sector that can be built, moved or sold */
export interface FlightTower {
  id: number;
  tier: number;
  type: string;
  mountKind: string;
  rig: { root: THREE.Object3D; head: THREE.Object3D };
}

/** Boxes on a grid, stored in bricks: per cell the low and high corner of whatever fills it, in 1/255 cells */
class CellLayer {
  readonly bricks = new Map<number, Uint8Array>();

  add(brick: number, cell: number, fx: number, fy: number, fz: number): void {
    let b = this.bricks.get(brick);
    if (!b) {
      b = new Uint8Array(BRICK_BYTES);
      for (let i = 0; i < BRICK_BYTES; i += 6) b[i] = b[i + 1] = b[i + 2] = 255;
      this.bricks.set(brick, b);
    }
    const i = cell * 6;
    const x = (fx * 255) | 0;
    const y = (fy * 255) | 0;
    const z = (fz * 255) | 0;
    if (x < b[i]) b[i] = x;
    if (y < b[i + 1]) b[i + 1] = y;
    if (z < b[i + 2]) b[i + 2] = z;
    if (x + 1 > b[i + 3]) b[i + 3] = Math.min(255, x + 1);
    if (y + 1 > b[i + 4]) b[i + 4] = Math.min(255, y + 1);
    if (z + 1 > b[i + 5]) b[i + 5] = Math.min(255, z + 1);
  }

  merge(o: CellLayer): void {
    for (const [k, src] of o.bricks) {
      const dst = this.bricks.get(k);
      if (!dst) {
        this.bricks.set(k, src.slice());
        continue;
      }
      for (let i = 0; i < BRICK_BYTES; i += 6) {
        for (let a = 0; a < 3; a++) {
          if (src[i + a] < dst[i + a]) dst[i + a] = src[i + a];
          if (src[i + 3 + a] > dst[i + 3 + a]) dst[i + 3 + a] = src[i + 3 + a];
        }
      }
    }
  }
}

/** A drone doorway and the hangar behind it. Local frame: X along the wall, Z out into the room, origin on the doors. */
interface Gate {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  halfW: number;
  halfH: number;
  front: number;
  depth: number;
  lip: number;
  shaft: number;
}

/**
 * Everything solid in a sector, for things that fly through it and things that dangle. Decks, walls and
 * tunnel roofs come from the terrain, the drone doorways from their own dimensions, and the rest (pipes, lamps,
 * gantries, cables, crates, the core, towers) from the very meshes that are drawn. Also plans flight routes.
 */
export class FlightSpace {
  private readonly ox: number;
  private readonly oy: number;
  private readonly oz: number;
  private readonly nx: number;
  private readonly ny: number;
  private readonly nz: number;
  private readonly bx: number;
  private readonly by: number;
  private readonly top: number;
  private readonly gates: Gate[];
  private readonly fixed = new CellLayer();
  private built = new CellLayer();
  private readonly towers = new Map<number, { type: string; tier: number; layer: CellLayer }>();
  /** Lowest deck in each cell column; Infinity deep inside bulkheads */
  private readonly floorOf: Float32Array;
  private work: Generator<void> | null;

  // Two bits per question and cell: 0 = not asked yet, 1 = clear, 2 = blocked
  private readonly known: Uint8Array;
  private readonly tmp: FlightContact = { nx: 0, ny: 1, nz: 0 };
  private readonly gl = { x: 0, y: 0, z: 0 };

  // A* scratch, allocated on the first route
  private readonly mx: number;
  private readonly my: number;
  private readonly mz: number;
  private cost: Float32Array | null = null;
  private from: Int32Array | null = null;
  private stamp: Uint32Array | null = null;
  private done: Uint32Array | null = null;
  private run = 0;

  constructor(
    private readonly terrain: SectorTerrain,
    root: THREE.Object3D,
    hatches: DroneHatchHandle[],
    opts: { skip: Set<THREE.Object3D>; balls: Array<{ x: number; y: number; z: number; r: number }>; posts: Array<{ x: number; z: number; r: number; y0: number; y1: number }> }
  ) {
    let high = 0;
    for (const l of terrain.layers) if (l.kind !== 'solid') high = Math.max(high, l.y0, l.y1);
    this.top = Math.min(terrain.ceilingY, high + HEADROOM);
    this.ox = -terrain.halfW;
    this.oy = terrain.minY - 0.5;
    this.oz = -terrain.halfD;
    this.nx = Math.ceil((terrain.halfW * 2) / CELL);
    this.ny = Math.ceil((this.top - this.oy) / CELL);
    this.nz = Math.ceil((terrain.halfD * 2) / CELL);
    this.bx = Math.ceil(this.nx / B);
    this.by = Math.ceil(this.ny / B);
    this.mx = Math.floor(this.nx / NAV);
    this.my = Math.floor(this.ny / NAV);
    this.mz = Math.floor(this.nz / NAV);
    this.known = new Uint8Array(this.nx * this.ny * this.nz);
    this.floorOf = new Float32Array(this.nx * this.nz);
    this.gates = hatches.map((h) => ({ x: h.position.x, y: h.position.y, z: h.position.z, nx: h.normal.x, nz: h.normal.z, halfW: h.halfW, halfH: h.halfH, front: h.front, depth: h.depth, lip: h.lip, shaft: h.shaft }));
    this.work = this.build(root, opts);
  }

  /** Whether the sector has been scanned */
  public get ready(): boolean {
    return this.work === null;
  }

  /** Scans the sector a few milliseconds at a time */
  public pump(ms: number): void {
    if (!this.work) return;
    const end = performance.now() + ms;
    while (performance.now() < end) {
      if (this.work.next().done) {
        this.work = null;
        this.known.fill(0);
        return;
      }
    }
  }

  // ---------------------------------------------------------------- scanning

  private *build(
    root: THREE.Object3D,
    opts: { skip: Set<THREE.Object3D>; balls: Array<{ x: number; y: number; z: number; r: number }>; posts: Array<{ x: number; z: number; r: number; y0: number; y1: number }> }
  ): Generator<void> {
    const t = this.terrain;
    for (let k = 0; k < this.nz; k++) {
      for (let i = 0; i < this.nx; i++) {
        const x = this.ox + (i + 0.5) * CELL;
        const z = this.oz + (k + 0.5) * CELL;
        let low = Infinity;
        if (t.wallDistance(x, z) > -0.45) {
          for (const [dx, dz] of [[0, 0], [-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) {
            if (t.kindAt(x + dx, z + dz) !== 'solid') low = Math.min(low, t.heightAt(x + dx, z + dz));
          }
        }
        this.floorOf[k * this.nx + i] = low;
      }
      if (k % 4 === 3) yield;
    }

    root.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    // The dark backs of the walls share the shape of the walls themselves
    const walls = new Set<THREE.BufferGeometry>();
    for (const o of opts.skip) if ((o as THREE.Mesh).isMesh) walls.add((o as THREE.Mesh).geometry);
    const visit = (o: THREE.Object3D): void => {
      if (opts.skip.has(o)) return;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && !walls.has(mesh.geometry) && isSolid(mesh)) meshes.push(mesh);
      for (const c of o.children) visit(c);
    };
    visit(root);
    for (const m of meshes) yield* this.scan(m, this.fixed);
    for (const b of opts.balls) this.fill(b.x, b.z, b.r, b.y - b.r, b.y + b.r, (y) => Math.sqrt(Math.max(0, b.r * b.r - (y - b.y) * (y - b.y))));
    for (const p of opts.posts) this.fill(p.x, p.z, p.r, p.y0, p.y1, () => p.r);
  }

  /** Solid round shape, for things that turn or move in place */
  private fill(cx: number, cz: number, reach: number, y0: number, y1: number, radiusAt: (y: number) => number): void {
    for (let y = y0; y <= y1; y += CELL * 0.5) {
      const r = radiusAt(y);
      for (let z = cz - reach; z <= cz + reach; z += CELL * 0.5) {
        for (let x = cx - reach; x <= cx + reach; x += CELL * 0.5) {
          if ((x - cx) * (x - cx) + (z - cz) * (z - cz) <= r * r) this.point(this.fixed, x, y, z);
        }
      }
    }
  }

  private *scan(mesh: THREE.Mesh, layer: CellLayer): Generator<void> {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const index = geo.getIndex();
    const total = index ? index.count : pos.count;
    const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : null;
    const m = new THREE.Matrix4();
    const verts = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    let work = 0;
    for (let n = 0; n < (inst ? inst.count : 1); n++) {
      if (inst) {
        inst.getMatrixAt(n, m);
        m.premultiply(mesh.matrixWorld);
      } else m.copy(mesh.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        if (i % 2048 === 2047) yield;
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        verts[i * 3] = v.x;
        verts[i * 3 + 1] = v.y;
        verts[i * 3 + 2] = v.z;
      }
      for (let i = 0; i + 2 < total; i += 3) {
        const a = (index ? index.getX(i) : i) * 3;
        const b = (index ? index.getX(i + 1) : i + 1) * 3;
        const c = (index ? index.getX(i + 2) : i + 2) * 3;
        work += this.triangle(layer, verts, a, b, c);
        if (work > 6000) {
          work = 0;
          yield;
        }
      }
    }
  }

  /** Covers a triangle with points no further apart than `SAMPLE`; returns how many it took */
  private triangle(layer: CellLayer, p: Float32Array, a: number, b: number, c: number): number {
    if (p[a + 1] > this.top && p[b + 1] > this.top && p[c + 1] > this.top) return 1;
    const len = (i: number, j: number) => Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]);
    const ab = len(a, b);
    const bc = len(b, c);
    const ca = len(c, a);
    // Fan out from the corner opposite the shortest edge, so slivers stay cheap
    let o = a;
    let u = b;
    let w = c;
    let base = bc;
    if (ab <= bc && ab <= ca) {
      o = c;
      u = a;
      w = b;
      base = ab;
    } else if (ca <= ab && ca <= bc) {
      o = b;
      u = c;
      w = a;
      base = ca;
    }
    const rows = Math.max(1, Math.ceil(Math.max(ab, bc, ca) / SAMPLE));
    let count = 0;
    for (let i = 0; i <= rows; i++) {
      const s = i / rows;
      const cols = Math.max(1, Math.ceil((base * s) / SAMPLE));
      for (let j = 0; j <= cols; j++) {
        const q = j / cols;
        const at = (k: number) => p[o + k] + (p[u + k] - p[o + k]) * s * (1 - q) + (p[w + k] - p[o + k]) * s * q;
        this.point(layer, at(0), at(1), at(2));
        count++;
        if (i === 0) break;
      }
    }
    return count;
  }

  private point(layer: CellLayer, x: number, y: number, z: number): void {
    const gx = (x - this.ox) / CELL;
    const gy = (y - this.oy) / CELL;
    const gz = (z - this.oz) / CELL;
    if (gx < 0 || gy < 0 || gz < 0 || gx >= this.nx || gy >= this.ny || gz >= this.nz) return;
    const i = gx | 0;
    const j = gy | 0;
    const k = gz | 0;
    if (y < this.floorOf[k * this.nx + i] + 0.05) return;
    for (const g of this.gates) {
      const l = this.toGate(g, x, y, z);
      if (l.z < 0.3 && l.z > -g.depth - 1 && Math.abs(l.x) < g.halfW + 0.4 && l.y < g.halfH + 0.4 && l.y > -g.halfH - g.shaft - 0.6) return;
    }
    layer.add(this.brickAt(i >> 3, j >> 3, k >> 3), ((k & 7) * B + (j & 7)) * B + (i & 7), gx - i, gy - j, gz - k);
  }

  private brickAt(i: number, j: number, k: number): number {
    return (k * this.by + j) * this.bx + i;
  }

  /** Brings the towers up to date, one new one per call. True once all of them are in. */
  public syncTowers(towers: FlightTower[]): boolean {
    let fresh: CellLayer | null = null;
    let gone = false;
    let settled = true;
    for (const tw of towers) {
      const old = this.towers.get(tw.id);
      if (old && old.type === tw.type && old.tier === tw.tier) continue;
      if (fresh) {
        settled = false;
        break;
      }
      fresh = new CellLayer();
      this.scanTower(tw, fresh);
      this.towers.set(tw.id, { type: tw.type, tier: tw.tier, layer: fresh });
      gone = old !== undefined;
    }
    if (settled && this.towers.size > towers.length) {
      const live = new Set(towers.map((t) => t.id));
      for (const id of [...this.towers.keys()]) if (!live.has(id)) this.towers.delete(id);
      gone = true;
    }
    if (gone) {
      this.built = new CellLayer();
      for (const t of this.towers.values()) this.built.merge(t.layer);
    } else if (fresh) this.built.merge(fresh);
    if (gone || fresh) this.known.fill(0);
    return settled;
  }

  private scanTower(tw: FlightTower, layer: CellLayer): void {
    const all = (o: THREE.Object3D, skip: THREE.Object3D | null): void => {
      if (o === skip) return;
      if ((o as THREE.Mesh).isMesh && isSolid(o as THREE.Mesh)) for (const _ of this.scan(o as THREE.Mesh, layer)) void _;
      for (const c of o.children) all(c, skip);
    };
    tw.rig.root.updateMatrixWorld(true);
    const head = tw.rig.head;
    if (tw.mountKind === 'wall' || head === tw.rig.root) {
      all(tw.rig.root, null);
      return;
    }
    // Turrets turn, so their heads keep every direction free
    all(tw.rig.root, head);
    const yaw = head.rotation.y;
    for (let i = 0; i < 8; i++) {
      head.rotation.y = yaw + (i * Math.PI) / 4;
      head.updateMatrixWorld(true);
      all(head, null);
    }
    head.rotation.y = yaw;
    head.updateMatrixWorld(true);
  }

  // ---------------------------------------------------------------- contacts

  private toGate(g: Gate, x: number, y: number, z: number): { x: number; y: number; z: number } {
    const dx = x - g.x;
    const dz = z - g.z;
    this.gl.x = dx * g.nz - dz * g.nx;
    this.gl.y = y - g.y;
    this.gl.z = dx * g.nx + dz * g.nz;
    return this.gl;
  }

  /** The doorway a point is in or right in front of */
  private gateAround(x: number, y: number, z: number): Gate | null {
    for (const g of this.gates) {
      if (Math.abs(x - g.x) > 9 || Math.abs(z - g.z) > 9) continue;
      const l = this.toGate(g, x, y, z);
      const slack = l.z < 0.2 ? 0.5 : 0;
      if (l.z > g.front + 2 || l.z < -g.depth - 1 || Math.abs(l.x) > g.halfW + slack || l.y > g.halfH + slack) continue;
      if (l.y > -g.halfH - slack || (l.z < 0 && l.y > -g.halfH - g.shaft - 1)) return g;
    }
    return null;
  }

  /** Whether a point is past the doors of a hangar */
  public inHangar(x: number, y: number, z: number): boolean {
    const g = this.gateAround(x, y, z);
    return g !== null && this.toGate(g, x, y, z).z < 0;
  }

  /** How deep a ball sits in the nearest solid thing (0 = clear), and the way out */
  public contact(x: number, y: number, z: number, r: number, out: FlightContact): number {
    const gate = this.gateAround(x, y, z);
    if (gate) return this.gateContact(gate, x, y, z, r, out);

    const t = this.terrain;
    let best = 0;
    const set = (d: number, nx: number, ny: number, nz: number): void => {
      if (d <= best) return;
      best = d;
      out.nx = nx;
      out.ny = ny;
      out.nz = nz;
    };

    const wall = t.wallDistance(x, z);
    if (wall < r) {
      const [ax, az] = t.awayFromWall(x, z);
      set(r - wall, ax, 0, az);
    }
    let floor = -Infinity;
    if (wall > 0) floor = t.heightAt(x, z);
    const roof = t.roofAt(x, z);
    if (roof && y > (roof.y + roof.top) / 2) floor = Math.max(floor, roof.top);
    else set(y + r - (roof ? roof.y : t.ceilingY), 0, -1, 0);
    // Much lower than the deck means the ball came at a ledge from the side; the ledge's own face answers that
    if (floor - y < 0.7) set(floor + r - y, 0, 1, 0);

    const x0 = Math.max(0, Math.floor((x - r - this.ox) / CELL));
    const y0 = Math.max(0, Math.floor((y - r - this.oy) / CELL));
    const z0 = Math.max(0, Math.floor((z - r - this.oz) / CELL));
    const x1 = Math.min(this.nx - 1, Math.floor((x + r - this.ox) / CELL));
    const y1 = Math.min(this.ny - 1, Math.floor((y + r - this.oy) / CELL));
    const z1 = Math.min(this.nz - 1, Math.floor((z + r - this.oz) / CELL));
    for (let bk = z0 >> 3; bk <= z1 >> 3; bk++) {
      for (let bj = y0 >> 3; bj <= y1 >> 3; bj++) {
        for (let bi = x0 >> 3; bi <= x1 >> 3; bi++) {
          const id = this.brickAt(bi, bj, bk);
          for (let layer = 0; layer < 2; layer++) {
            const data = (layer === 0 ? this.fixed : this.built).bricks.get(id);
            if (!data) continue;
            for (let k = Math.max(z0, bk << 3); k <= Math.min(z1, (bk << 3) + 7); k++) {
              for (let j = Math.max(y0, bj << 3); j <= Math.min(y1, (bj << 3) + 7); j++) {
                for (let i = Math.max(x0, bi << 3); i <= Math.min(x1, (bi << 3) + 7); i++) {
                  const c = (((k & 7) * B + (j & 7)) * B + (i & 7)) * 6;
                  if (data[c + 3] < data[c]) continue;
                  const lx = this.ox + (i + data[c] / 255) * CELL;
                  const ly = this.oy + (j + data[c + 1] / 255) * CELL;
                  const lz = this.oz + (k + data[c + 2] / 255) * CELL;
                  const hx = this.ox + (i + data[c + 3] / 255) * CELL;
                  const hy = this.oy + (j + data[c + 4] / 255) * CELL;
                  const hz = this.oz + (k + data[c + 5] / 255) * CELL;
                  const dx = x - Math.min(hx, Math.max(lx, x));
                  const dy = y - Math.min(hy, Math.max(ly, y));
                  const dz = z - Math.min(hz, Math.max(lz, z));
                  const d2 = dx * dx + dy * dy + dz * dz;
                  if (d2 >= r * r) continue;
                  if (d2 > 1e-8) {
                    const d = Math.sqrt(d2);
                    if (r - d > best) set(r - d, dx / d, dy / d, dz / d);
                  } else {
                    // Centre inside the box: leave by the nearest side
                    const exits = [x - lx, hx - x, y - ly, hy - y, z - lz, hz - z];
                    let e = 0;
                    for (let q = 1; q < 6; q++) if (exits[q] < exits[e]) e = q;
                    const s = e % 2 === 0 ? -1 : 1;
                    set(r + exits[e], e < 2 ? s : 0, e === 2 || e === 3 ? s : 0, e > 3 ? s : 0);
                  }
                }
              }
            }
          }
        }
      }
    }
    return best;
  }

  private gateContact(g: Gate, x: number, y: number, z: number, r: number, out: FlightContact): number {
    const l = this.toGate(g, x, y, z);
    const lx = l.x;
    const ly = l.y;
    const lz = l.z;
    let best = 0;
    const set = (d: number, u: number, v: number, w: number): void => {
      if (d <= best) return;
      best = d;
      out.nx = u * g.nz + w * g.nx;
      out.ny = v;
      out.nz = -u * g.nx + w * g.nz;
    };
    const edge = (a: number, b: number, put: (d: number, a: number, b: number) => void): void => {
      const d = Math.hypot(a, b);
      if (d < r && d > 1e-5) put(r - d, a / d, b / d);
    };
    if (lz >= g.front) {
      // In front of the frame: only its inner edges are in reach
      const ahead = lz - g.front;
      edge(g.halfW - Math.abs(lx), ahead, (d, a, b) => set(d, lx > 0 ? -a : a, 0, b));
      edge(g.halfH - Math.abs(ly), ahead, (d, a, b) => set(d, 0, ly > 0 ? -a : a, b));
      return best;
    }
    set(Math.abs(lx) + r - g.halfW, lx > 0 ? -1 : 1, 0, 0);
    set(ly + r - g.halfH, 0, -1, 0);
    set(-g.depth + r - lz, 0, 0, 1);
    if (lz > -g.lip) set(-g.halfH + r - ly, 0, 1, 0);
    else if (ly > -g.halfH) edge(ly + g.halfH, lz + g.lip, (d, a, b) => set(d, 0, a, b));
    else {
      set(lz + r + g.lip, 0, 0, -1);
      set(-g.halfH - g.shaft + r - ly, 0, 1, 0);
    }
    return best;
  }

  /** Moves a ball out of everything it touches. False when it cannot be freed. */
  public free(p: THREE.Vector3, r: number): boolean {
    for (let i = 0; i < 8; i++) {
      const d = this.contact(p.x, p.y, p.z, r, this.tmp);
      if (d <= 0.004) return true;
      p.x += this.tmp.nx * d;
      p.y += this.tmp.ny * d;
      p.z += this.tmp.nz * d;
    }
    return this.contact(p.x, p.y, p.z, r, this.tmp) < 0.03;
  }

  /** Whether a ball can travel in a straight line */
  public sweep(a: THREE.Vector3, b: THREE.Vector3, r: number, stopShort = 0): boolean {
    const d = a.distanceTo(b);
    const n = Math.max(1, Math.ceil(d / 0.35));
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      if (d * (1 - s) < stopShort) break;
      if (this.contact(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s, a.z + (b.z - a.z) * s, r, this.tmp) > 0) return false;
    }
    return true;
  }

  /** First surface under a point: a deck, or the top of a tunnel */
  public groundBelow(x: number, y: number, z: number): number {
    const roof = this.terrain.roofAt(x, z);
    if (roof && y > roof.top) return roof.top;
    return this.terrain.kindAt(x, z) === 'solid' ? y - 3 : this.terrain.heightAt(x, z);
  }

  /** Top of the first thing between a point and `down`, moved to where it really is within its cell; null when there is none */
  public topBelow(x: number, y: number, z: number, down: number): THREE.Vector3 | null {
    const i = this.ci(x);
    const k = this.ck(z);
    if (i < 0 || k < 0 || i >= this.nx || k >= this.nz) return null;
    for (let j = Math.min(this.ny - 1, this.cj(y)); j >= Math.max(0, this.cj(down)); j--) {
      const data = this.fixed.bricks.get(this.brickAt(i >> 3, j >> 3, k >> 3));
      const c = (((k & 7) * B + (j & 7)) * B + (i & 7)) * 6;
      if (!data || data[c + 3] < data[c]) continue;
      const at = (n: number, lo: number, o: number, v: number): number => Math.min(o + (n + data[c + 3 + lo] / 255) * CELL, Math.max(o + (n + data[c + lo] / 255) * CELL, v));
      return new THREE.Vector3(at(i, 0, this.ox, x), this.oy + (j + data[c + 4] / 255) * CELL, at(k, 2, this.oz, z));
    }
    return null;
  }

  // ---------------------------------------------------------------- routes

  /** Whether a drone, or the load under it, would touch something with the drone in this cell */
  private blocked(i: number, j: number, k: number, load: FlightLoad): boolean {
    if (i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz) return true;
    const c = (k * this.ny + j) * this.nx + i;
    const shift = load === 'none' ? 0 : LOADS[load].shift;
    const seen = (this.known[c] >> shift) & 3;
    if (seen) return seen === 2;
    const r = load === 'none' ? DRONE_RADIUS + 0.12 : LOADS[load].r;
    const drop = load === 'none' ? 0 : LOADS[load].drop;
    const hit = this.contact(this.ox + (i + 0.5) * CELL, this.oy + (j + 0.5) * CELL - drop, this.oz + (k + 0.5) * CELL, r, this.tmp) > 0;
    this.known[c] |= (hit ? 2 : 1) << shift;
    return hit;
  }

  /** Whether there is room for a drone at a point */
  public roomAt(p: THREE.Vector3): boolean {
    return !this.blocked(this.ci(p.x), this.cj(p.y), this.ck(p.z), 'none');
  }

  private ci = (x: number): number => Math.floor((x - this.ox) / CELL);
  private cj = (y: number): number => Math.floor((y - this.oy) / CELL);
  private ck = (z: number): number => Math.floor((z - this.oz) / CELL);

  /** Straight flight between two points with room to spare */
  public clearFlight(a: THREE.Vector3, b: THREE.Vector3, load: FlightLoad): boolean {
    const n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.4));
    for (let q = 0; q <= n; q++) {
      const s = q / n;
      const i = this.ci(a.x + (b.x - a.x) * s);
      const j = this.cj(a.y + (b.y - a.y) * s);
      const k = this.ck(a.z + (b.z - a.z) * s);
      if (this.blocked(i, j, k, 'none') || (load !== 'none' && this.blocked(i, j, k, load))) return false;
    }
    return true;
  }

  /** The open route point nearest to `p` */
  private snap(p: THREE.Vector3): number {
    const a = Math.round((this.ci(p.x) - 1) / NAV);
    const b = Math.round((this.cj(p.y) - 1) / NAV);
    const c = Math.round((this.ck(p.z) - 1) / NAV);
    for (const [span, scale] of [[2, 0.8], [3, 0.6]] as const) {
      const near: Array<{ n: number; d: number; x: number; y: number; z: number }> = [];
      for (let k = Math.max(0, c - span); k <= Math.min(this.mz - 1, c + span); k++) {
        for (let j = Math.max(0, b - span); j <= Math.min(this.my - 1, b + span); j++) {
          for (let i = Math.max(0, a - span); i <= Math.min(this.mx - 1, a + span); i++) {
            if (this.blocked(i * NAV + 1, j * NAV + 1, k * NAV + 1, 'none')) continue;
            const x = this.ox + (i * NAV + 1.5) * CELL;
            const y = this.oy + (j * NAV + 1.5) * CELL;
            const z = this.oz + (k * NAV + 1.5) * CELL;
            near.push({ n: (k * this.my + j) * this.mx + i, d: (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2, x, y, z });
          }
        }
      }
      near.sort((u, v) => u.d - v.d);
      for (const q of near) if (this.sweep(p, this.tmpV.set(q.x, q.y, q.z), DRONE_RADIUS * scale)) return q.n;
    }
    return -1;
  }
  private readonly tmpV = new THREE.Vector3();

  /**
   * Way round everything from one point to another, or null when there is none. Searches in small bites, and only
   * one search may run at a time.
   */
  public *route(a: THREE.Vector3, b: THREE.Vector3, load: FlightLoad): Generator<void, THREE.Vector3[] | null> {
    if (this.clearFlight(a, b, load)) return [b.clone()];
    yield;
    // Searches from the far end, so a goal in a closed-off pocket is found out at once
    const start = this.snap(b);
    yield;
    const goal = this.snap(a);
    yield;
    if (start < 0 || goal < 0) return null;
    const { mx, my, mz } = this;
    const size = mx * my * mz;
    this.cost ??= new Float32Array(size);
    this.from ??= new Int32Array(size);
    this.stamp ??= new Uint32Array(size);
    this.done ??= new Uint32Array(size);
    const { cost, from, stamp, done } = this;
    const run = ++this.run;
    const gi = goal % mx;
    const gj = Math.floor(goal / mx) % my;
    const gk = Math.floor(goal / (mx * my));
    const guess = (i: number, j: number, k: number) => Math.hypot(i - gi, j - gj, k - gk) * 1.4;

    const heap: number[] = [];
    const keys: number[] = [];
    const push = (n: number, f: number): void => {
      let q = heap.length;
      heap.push(n);
      keys.push(f);
      while (q > 0) {
        const up = (q - 1) >> 1;
        if (keys[up] <= f) break;
        heap[q] = heap[up];
        keys[q] = keys[up];
        q = up;
      }
      heap[q] = n;
      keys[q] = f;
    };
    const pop = (): number => {
      const top = heap[0];
      const n = heap.pop()!;
      const f = keys.pop()!;
      const len = heap.length;
      if (len > 0) {
        let q = 0;
        for (;;) {
          let c = q * 2 + 1;
          if (c >= len) break;
          if (c + 1 < len && keys[c + 1] < keys[c]) c++;
          if (keys[c] >= f) break;
          heap[q] = heap[c];
          keys[q] = keys[c];
          q = c;
        }
        heap[q] = n;
        keys[q] = f;
      }
      return top;
    };

    stamp[start] = run;
    cost[start] = 0;
    from[start] = -1;
    push(start, 0);
    let found = false;
    for (let guard = 0; guard < 400000 && heap.length > 0; guard++) {
      if (guard % 24 === 23) yield;
      const n = pop();
      if (done[n] === run) continue;
      done[n] = run;
      if (n === goal) {
        found = true;
        break;
      }
      const i = n % mx;
      const j = Math.floor(n / mx) % my;
      const k = Math.floor(n / (mx * my));
      for (let dk = -1; dk <= 1; dk++) {
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            if (di === 0 && dj === 0 && dk === 0) continue;
            const x = i + di;
            const y = j + dj;
            const z = k + dk;
            if (x < 0 || y < 0 || z < 0 || x >= mx || y >= my || z >= mz) continue;
            const m = (z * my + y) * mx + x;
            if (done[m] === run) continue;
            const cx = i * NAV + 1;
            const cy = j * NAV + 1;
            const cz = k * NAV + 1;
            if (this.blocked(cx + di * 3, cy + dj * 3, cz + dk * 3, 'none')) continue;
            if (this.blocked(cx + di, cy + dj, cz + dk, 'none') || this.blocked(cx + di * 2, cy + dj * 2, cz + dk * 2, 'none')) continue;
            let step = Math.sqrt(di * di + dj * dj * 1.6 + dk * dk);
            // A load may scrape through a tight spot when there is no other way
            if (load !== 'none' && this.blocked(cx + di * 3, cy + dj * 3, cz + dk * 3, load)) step *= 3;
            const c = cost[n] + step;
            if (stamp[m] === run && cost[m] <= c) continue;
            stamp[m] = run;
            cost[m] = c;
            from[m] = n;
            push(m, c + guess(x, y, z));
          }
        }
      }
    }
    if (!found) return null;

    const raw: THREE.Vector3[] = [];
    for (let n = goal; n >= 0; n = from[n]) {
      raw.push(
        new THREE.Vector3(
          this.ox + ((n % mx) * NAV + 1.5) * CELL,
          this.oy + ((Math.floor(n / mx) % my) * NAV + 1.5) * CELL,
          this.oz + (Math.floor(n / (mx * my)) * NAV + 1.5) * CELL
        )
      );
    }
    raw.push(b.clone());
    // Pull the route tight
    const out: THREE.Vector3[] = [];
    let at = a;
    for (let i = 0; i < raw.length; ) {
      let far = i;
      for (let q = Math.min(raw.length - 1, i + 24); q > i; q -= Math.max(1, (q - i) >> 2)) {
        yield;
        if (this.clearFlight(at, raw[q], load)) {
          far = q;
          break;
        }
      }
      out.push(raw[far]);
      at = raw[far];
      i = far + 1;
    }
    return out;
  }
}

/** Drawn and hard: no light beams, holograms, sprites, glows or hidden parts */
function isSolid(mesh: THREE.Mesh): boolean {
  if (!mesh.visible) return false;
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!mat || mat.visible === false) return false;
  return !(mat.transparent && (!mat.depthWrite || mat.opacity < 0.6 || mat.blending === THREE.AdditiveBlending));
}
