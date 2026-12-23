import * as THREE from 'three';

/** Half width covered on either side of the mouth, and height above the deck (metres) */
const HALF = 12;
const TALL = 13;
const DX = 0.2;
const DY = 0.25;
const NX = Math.round((HALF * 2) / DX);
const NY = Math.round(TALL / DY);
/** Distance between the points that sample a surface */
const SAMPLE = 0.17;
/** The part of Patch, above his feet, that must not touch anything */
const BODY_LOW = 0.25;
const BODY_HIGH = 2.2;
const OPEN = -1e6;

/** Where a breach stands: origin on the deck in the middle of the mouth, `n` into the room */
export interface BreachFrame {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
}

/**
 * The solid shape of one breach, taken from the very meshes that are drawn. A breach grows out of a wall,
 * so it is stored as a relief: how far it reaches into the room at every spot of the wall behind it.
 * Everything between that surface and the hull counts as solid.
 *
 * Local frame: X along the wall, Y up from the deck, Z into the room.
 */
export class BreachRelief {
  private readonly front = new Float32Array(NX * NY).fill(OPEN);
  /** Outlines at floor level by feet height, worked out when first needed */
  private readonly outlines = new Map<number, Float32Array>();

  constructor(private readonly f: BreachFrame) {}

  public clone(): BreachRelief {
    const c = new BreachRelief(this.f);
    c.front.set(this.front);
    return c;
  }

  /** Adds a drawn shape, `m` placing it in the local frame */
  public add(geo: THREE.BufferGeometry, m: THREE.Matrix4): void {
    this.outlines.clear();
    const pos = geo.getAttribute('position');
    const index = geo.getIndex();
    const p = Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m));
    const total = index ? index.count : pos.count;
    for (let i = 0; i + 2 < total; i += 3) {
      const a = p[index ? index.getX(i) : i];
      const b = p[index ? index.getX(i + 1) : i + 1];
      const c = p[index ? index.getX(i + 2) : i + 2];
      const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / SAMPLE));
      for (let u = 0; u <= n; u++) {
        for (let v = 0; v <= n - u; v++) {
          const s = u / n;
          const t = v / n;
          const w = 1 - s - t;
          this.point(a.x * w + b.x * s + c.x * t, a.y * w + b.y * s + c.y * t, a.z * w + b.z * s + c.z * t);
        }
      }
    }
  }

  /** Fills everything `inside` says yes to, out to `z` */
  public fill(inside: (x: number, y: number) => boolean, z: number): void {
    this.outlines.clear();
    for (let j = 0; j < NY; j++) {
      for (let i = 0; i < NX; i++) {
        const x = (i + 0.5) * DX - HALF;
        const y = (j + 0.5) * DY;
        if (inside(x, y)) this.point(x, y, z);
      }
    }
  }

  private point(x: number, y: number, z: number): void {
    const i = Math.floor((x + HALF) / DX);
    const j = Math.floor(Math.max(0, y) / DY);
    if (i < 0 || i >= NX || j >= NY) return;
    const k = j * NX + i;
    if (z > this.front[k]) this.front[k] = z;
  }

  /** How far it reaches out over the height of Patch's body, standing `up` metres above the deck */
  private outline(up: number): Float32Array {
    const key = Math.round(THREE.MathUtils.clamp(up, 0, TALL) / DY);
    let line = this.outlines.get(key);
    if (line) return line;
    line = new Float32Array(NX).fill(OPEN);
    const j0 = Math.min(NY, Math.floor((key * DY + BODY_LOW) / DY));
    const j1 = Math.min(NY, Math.ceil((key * DY + BODY_HIGH) / DY));
    for (let j = j0; j < j1; j++) for (let i = 0; i < NX; i++) line[i] = Math.max(line[i], this.front[j * NX + i]);
    this.outlines.set(key, line);
    return line;
  }

  private toLocal(x: number, z: number): [number, number] {
    const { f } = this;
    const dx = x - f.x;
    const dz = z - f.z;
    return [dx * f.nz - dz * f.nx, dx * f.nx + dz * f.nz];
  }

  private toWorld(lx: number, lz: number): [number, number] {
    const { f } = this;
    return [f.x + lx * f.nz + lz * f.nx, f.z - lx * f.nx + lz * f.nz];
  }

  /** Slides an upright body of radius `r` with its feet at `y` out of the breach; null when it does not touch */
  public push(x: number, z: number, r: number, y: number): [number, number] | null {
    let [lx, lz] = this.toLocal(x, z);
    if (Math.abs(lx) > HALF || lz > HALF || lz < -HALF) return null;
    const line = this.outline(y - this.f.y);
    let moved = false;
    for (let step = 0; step < 4; step++) {
      const own = Math.floor((lx + HALF) / DX);
      if (own < 0 || own >= NX) break;
      const inside = line[own] > lz;
      // Inside: the nearest open spot. Outside: the nearest solid one.
      let best = Infinity;
      let px = 0;
      let pz = 0;
      const reach = Math.ceil((inside ? HALF : r) / DX) + 1;
      for (let i = Math.max(0, own - reach); i <= Math.min(NX - 1, own + reach); i++) {
        const cx = THREE.MathUtils.clamp(lx, i * DX - HALF, (i + 1) * DX - HALF);
        const cz = inside ? Math.max(lz, line[i]) : Math.min(lz, line[i]);
        const d = Math.hypot(cx - lx, cz - lz);
        if (d < best) {
          best = d;
          px = cx;
          pz = cz;
        }
      }
      if (inside) {
        const out = r + best;
        const k = best > 1e-4 ? out / best : 0;
        lz += best > 1e-4 ? (pz - lz) * k : out;
        lx += best > 1e-4 ? (px - lx) * k : 0;
      } else {
        if (best >= r - 1e-3) break;
        if (best < 1e-4) lz += r;
        else {
          lx += ((lx - px) / best) * (r - best);
          lz += ((lz - pz) / best) * (r - best);
        }
      }
      moved = true;
    }
    return moved ? this.toWorld(lx, lz) : null;
  }

  /** How deep a point at body height is buried; negative in the open */
  public depth(x: number, z: number, y: number): number {
    const [lx, lz] = this.toLocal(x, z);
    const i = Math.floor((lx + HALF) / DX);
    return i < 0 || i >= NX || lz < -HALF ? OPEN : this.outline(y - this.f.y)[i] - lz;
  }

  /** Straight into the room from wherever a body ended up */
  public clearSpot(x: number, z: number, r: number, y: number): [number, number] {
    const [lx] = this.toLocal(x, z);
    const line = this.outline(y - this.f.y);
    let far = 0;
    for (let i = 0; i < NX; i++) if (Math.abs((i + 0.5) * DX - HALF - lx) <= r + DX) far = Math.max(far, line[i]);
    return this.toWorld(lx, far + r + 0.05);
  }

  /** Whether anything solid comes within `pad` of a point */
  public blocks(x: number, y: number, z: number, pad: number): boolean {
    const [lx, lz] = this.toLocal(x, z);
    if (Math.abs(lx) > HALF + pad || lz > HALF || lz < -HALF) return false;
    const up = y - this.f.y;
    const i0 = Math.max(0, Math.floor((lx - pad + HALF) / DX));
    const i1 = Math.min(NX - 1, Math.floor((lx + pad + HALF) / DX));
    const j0 = Math.max(0, Math.floor((up - pad) / DY));
    const j1 = Math.min(NY - 1, Math.floor((up + pad) / DY));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.front[j * NX + i] + pad > lz) return true;
    return false;
  }

  /** Distance along a ray to the surface, or null */
  public raycast(o: THREE.Vector3, d: THREE.Vector3, max: number): number | null {
    // Only the stretch that passes close to the mouth
    const cx = this.f.x - o.x;
    const cy = this.f.y + 4 - o.y;
    const cz = this.f.z - o.z;
    const mid = cx * d.x + cy * d.y + cz * d.z;
    const off = cx * cx + cy * cy + cz * cz - mid * mid;
    if (off > HALF * HALF) return null;
    const half = Math.sqrt(HALF * HALF - off);
    const end = Math.min(max, mid + half);
    for (let t = Math.max(0, mid - half); t <= end; t += 0.12) {
      if (this.blocks(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, 0)) return Math.max(0, t - 0.06);
    }
    return null;
  }
}
