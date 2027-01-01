import * as THREE from 'three';
import { clamp01, mix } from './noise';
import { freshHold, freshLook, Pelt, thinOut, type Hold, type Look } from './pelt';

/**
 * Sculpts a body out of soft lumps that melt into one another, the way a hand works clay, and turns the whole of it into
 * one closed skin. No part is stuck onto another, so nothing shows a seam when it bends.
 */
interface Dab {
  kind: 0 | 1;
  bone: number;
  /** How widely it melts into what is there already */
  k: number;
  cut: boolean;
  tag: number;
  // A cone with round ends from a to b, or an egg round a
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  ra: number;
  rb: number;
  len2: number;
  /** The turn of an egg, as the rows of its inverse */
  m: number[] | null;
  /** A ball round all of it */
  cx: number;
  cy: number;
  cz: number;
  cr: number;
}

export interface DabOptions {
  /** Takes away instead of adding */
  cut?: boolean;
  /** So that the painter knows what it is painting */
  tag?: number;
  /** Radians, for an egg: x, y, z */
  turn?: [number, number, number];
}

/** What the painter and the relief are told about a point */
export interface Spot {
  p: THREE.Vector3;
  n: THREE.Vector3;
  /** 1 in the open, 0 in a deep fold */
  ao: number;
  /** Over 0 on an edge, under 0 in a crease */
  edge: number;
  /** How much of each tag there is here, 0 to 1 */
  of: (tag: number) => number;
}

type XYZ = [number, number, number];

const TAGS = 16;

export class Clay {
  private readonly dabs: Dab[] = [];
  private h = 0.05;
  private nx = 0;
  private ny = 0;
  private nz = 0;
  private x0 = 0;
  private y0 = 0;
  private z0 = 0;
  private f = new Float32Array(0);

  cone(bone: number, a: XYZ, b: XYZ, ra: number, rb: number, k: number, o: DabOptions = {}): this {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    this.dabs.push({
      kind: 0, bone, k, cut: Boolean(o.cut), tag: o.tag ?? 0,
      ax: a[0], ay: a[1], az: a[2], bx: b[0] - a[0], by: b[1] - a[1], bz: b[2] - a[2], ra, rb, len2: Math.max(1e-9, len * len), m: null,
      cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, cz: (a[2] + b[2]) / 2, cr: len / 2 + Math.max(ra, rb),
    });
    return this;
  }

  egg(bone: number, c: XYZ, r: XYZ, k: number, o: DabOptions = {}): this {
    let m: number[] | null = null;
    if (o.turn) {
      const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.turn)).elements;
      m = [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]];
    }
    this.dabs.push({
      kind: 1, bone, k, cut: Boolean(o.cut), tag: o.tag ?? 0,
      ax: c[0], ay: c[1], az: c[2], bx: r[0], by: r[1], bz: r[2], ra: 0, rb: 0, len2: 1, m,
      cx: c[0], cy: c[1], cz: c[2], cr: Math.max(...r),
    });
    return this;
  }

  /** A run of cones through points. `bone` may name one for each stretch. */
  cord(bone: number | number[], pts: XYZ[], radii: number[], k: number, o: DabOptions = {}): this {
    for (let i = 0; i < pts.length - 1; i++) this.cone(Array.isArray(bone) ? bone[Math.min(i, bone.length - 1)] : bone, pts[i], pts[i + 1], radii[i], radii[i + 1], k, o);
    return this;
  }

  private static to(d: Dab, x: number, y: number, z: number): number {
    const px = x - d.ax;
    const py = y - d.ay;
    const pz = z - d.az;
    if (d.kind === 0) {
      let t = (px * d.bx + py * d.by + pz * d.bz) / d.len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - d.bx * t;
      const qy = py - d.by * t;
      const qz = pz - d.bz * t;
      return Math.sqrt(qx * qx + qy * qy + qz * qz) - (d.ra + (d.rb - d.ra) * t);
    }
    let ex = px;
    let ey = py;
    let ez = pz;
    const m = d.m;
    if (m) {
      ex = m[0] * px + m[1] * py + m[2] * pz;
      ey = m[3] * px + m[4] * py + m[5] * pz;
      ez = m[6] * px + m[7] * py + m[8] * pz;
    }
    ex /= d.bx;
    ey /= d.by;
    ez /= d.bz;
    const k0 = Math.sqrt(ex * ex + ey * ey + ez * ez);
    ex /= d.bx;
    ey /= d.by;
    ez /= d.bz;
    const k1 = Math.sqrt(ex * ex + ey * ey + ez * ez);
    return k1 < 1e-6 ? -Math.min(d.bx, d.by, d.bz) : (k0 * (k0 - 1)) / k1;
  }

  private static sum(list: Dab[], x: number, y: number, z: number): number {
    let s = 1e3;
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      const v = Clay.to(d, x, y, z);
      if (d.cut) {
        const h = Math.max(d.k - Math.abs(s + v), 0) / d.k;
        s = Math.max(s, -v) + h * h * d.k * 0.25;
      } else {
        const h = Math.max(d.k - Math.abs(s - v), 0) / d.k;
        s = Math.min(s, v) - h * h * d.k * 0.25;
      }
    }
    return s;
  }

  /** Works the lumps into a skin of cells `h` wide. Everything after this looks at the result. */
  fire(h: number): this {
    this.h = h;
    const lo = new THREE.Vector3(1e9, 1e9, 1e9);
    const hi = new THREE.Vector3(-1e9, -1e9, -1e9);
    let kMost = 0;
    for (const d of this.dabs) {
      kMost = Math.max(kMost, d.k);
      if (d.cut) continue;
      if (d.kind === 0) {
        for (const [x, y, z, r] of [[d.ax, d.ay, d.az, d.ra], [d.ax + d.bx, d.ay + d.by, d.az + d.bz, d.rb]]) {
          lo.min(new THREE.Vector3(x - r, y - r, z - r));
          hi.max(new THREE.Vector3(x + r, y + r, z + r));
        }
      } else {
        lo.min(new THREE.Vector3(d.cx - d.cr, d.cy - d.cr, d.cz - d.cr));
        hi.max(new THREE.Vector3(d.cx + d.cr, d.cy + d.cr, d.cz + d.cr));
      }
    }
    const pad = h * 3 + kMost * 0.3;
    const B = 8;
    const size = (a: number, b: number): number => Math.ceil(((b - a + pad * 2) / h) / B) * B + 1;
    this.nx = size(lo.x, hi.x);
    this.ny = size(lo.y, hi.y);
    this.nz = size(lo.z, hi.z);
    this.x0 = lo.x - pad;
    this.y0 = lo.y - pad;
    this.z0 = lo.z - pad;
    const { nx, ny, nz } = this;
    const f = (this.f = new Float32Array(nx * ny * nz).fill(NaN));
    const R = (B * h * Math.sqrt(3)) / 2;
    const near: Dab[] = [];
    const away = new Float32Array(this.dabs.length);
    for (let bz = 0; bz < nz - 1; bz += B) {
      for (let by = 0; by < ny - 1; by += B) {
        for (let bx = 0; bx < nx - 1; bx += B) {
          const cx = this.x0 + (bx + B / 2) * h;
          const cy = this.y0 + (by + B / 2) * h;
          const cz = this.z0 + (bz + B / 2) * h;
          let least = 1e9;
          for (let i = 0; i < this.dabs.length; i++) {
            const d = this.dabs[i];
            const ball = Math.hypot(cx - d.cx, cy - d.cy, cz - d.cz) - d.cr;
            away[i] = ball > R + least + d.k ? ball : Clay.to(d, cx, cy, cz);
            if (!d.cut) least = Math.min(least, away[i]);
          }
          near.length = 0;
          for (let i = 0; i < this.dabs.length; i++) {
            const d = this.dabs[i];
            // An egg that is flat reads its distance short: give it more room
            const room = d.kind === 1 ? R * 2.2 : R * 1.25;
            if (away[i] < (d.cut ? room + d.k : Math.max(0, least + R) + room + d.k)) near.push(d);
          }
          const mid = near.length ? Clay.sum(near, cx, cy, cz) : least;
          const quiet = Math.abs(mid) > R * 2.4 + 0.02;
          for (let z = bz; z <= bz + B; z++) {
            for (let y = by; y <= by + B; y++) {
              let at = bx + nx * (y + ny * z);
              for (let x = bx; x <= bx + B; x++, at++) {
                if (quiet) {
                  if (f[at] !== f[at]) f[at] = mid;
                } else f[at] = Clay.sum(near, this.x0 + x * h, this.y0 + y * h, this.z0 + z * h);
              }
            }
          }
        }
      }
    }
    return this;
  }

  /** How far a point is from the skin, roughly when it is far */
  away(x: number, y: number, z: number): number {
    const { nx, ny, nz, f, h } = this;
    const gx = (x - this.x0) / h;
    const gy = (y - this.y0) / h;
    const gz = (z - this.z0) / h;
    const ix = Math.max(0, Math.min(nx - 2, Math.floor(gx)));
    const iy = Math.max(0, Math.min(ny - 2, Math.floor(gy)));
    const iz = Math.max(0, Math.min(nz - 2, Math.floor(gz)));
    const fx = clamp01(gx - ix);
    const fy = clamp01(gy - iy);
    const fz = clamp01(gz - iz);
    const at = ix + nx * (iy + ny * iz);
    const X = nx;
    const Z = nx * ny;
    const in0 = mix(mix(f[at], f[at + 1], fx), mix(f[at + X], f[at + X + 1], fx), fy);
    const in1 = mix(mix(f[at + Z], f[at + Z + 1], fx), mix(f[at + Z + X], f[at + Z + X + 1], fx), fy);
    const out = Math.max(0, -gx, gx - (nx - 1), -gy, gy - (ny - 1), -gz, gz - (nz - 1)) * h;
    return mix(in0, in1, fz) + out;
  }

  slope(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const e = this.h * 0.7;
    out.set(this.away(x + e, y, z) - this.away(x - e, y, z), this.away(x, y + e, z) - this.away(x, y - e, z), this.away(x, y, z + e) - this.away(x, y, z - e));
    return out.lengthSq() < 1e-14 ? out.set(0, 1, 0) : out.normalize();
  }

  /** How open a point is: 1 with nothing near it, towards 0 in a fold. Also for what is not part of the clay. */
  open(p: THREE.Vector3, n: THREE.Vector3, reach = 0.35): number {
    let o = 0;
    let w = 1;
    let all = 0;
    for (let i = 1; i <= 5; i++) {
      const s = (reach * i * i) / 25;
      const d = this.away(p.x + n.x * s, p.y + n.y * s, p.z + n.z * s);
      o += w * clamp01((s - d) / s);
      all += w;
      w *= 0.8;
    }
    return clamp01(1 - 1.15 * (o / all));
  }

  /** The nearest point of the skin to a point: for what has to sit on it */
  seat(p: THREE.Vector3, n?: THREE.Vector3): THREE.Vector3 {
    const g = n ?? new THREE.Vector3();
    for (let i = 0; i < 4; i++) {
      const d = this.away(p.x, p.y, p.z);
      this.slope(p.x, p.y, p.z, g);
      p.addScaledVector(g, -d);
    }
    return p;
  }

  /** Which bones carry a point near the skin */
  hold(x: number, y: number, z: number, soft: number, out: Hold, tags?: Float32Array, tagSoft = soft): Hold {
    let least = 1e9;
    const n = this.dabs.length;
    if (reach.length < n) reach = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const d = this.dabs[i];
      if (d.cut && !tags) {
        reach[i] = 1e9;
        continue;
      }
      reach[i] = Clay.to(d, x, y, z);
      if (!d.cut) least = Math.min(least, reach[i]);
    }
    sums.clear();
    let allTags = 0;
    tags?.fill(0);
    for (let i = 0; i < n; i++) {
      const d = this.dabs[i];
      if (d.cut) {
        if (tags && d.tag) tags[d.tag] = Math.max(tags[d.tag], clamp01(1 - Math.abs(reach[i]) / (d.k + this.h)));
        continue;
      }
      if (tags) {
        const w = Math.exp((least - reach[i]) / tagSoft);
        tags[d.tag] += w;
        allTags += w;
      }
      const w = Math.exp((least - reach[i]) / soft);
      if (w < 0.004) continue;
      sums.set(d.bone, (sums.get(d.bone) ?? 0) + w);
    }
    if (tags && allTags > 0) {
      for (const d of this.dabs) if (!d.cut) seen.add(d.tag);
      for (const t of seen) tags[t] /= allTags;
      seen.clear();
    }
    const top = [...sums].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = top.reduce((a, t) => a + t[1], 0) || 1;
    for (let i = 0; i < 4; i++) {
      out.i[i] = top[i]?.[0] ?? 0;
      out.w[i] = (top[i]?.[1] ?? 0) / total;
    }
    return out;
  }

  /** Puts the skin into a pelt */
  skin(
    pelt: Pelt,
    o: {
      a: number;
      b?: number;
      /** Tiles of texture in a metre */
      tile: number;
      bump?: number;
      /** How softly one bone gives way to the next, in metres. Hardly at all where a mouth opens. */
      soft?: number | ((p: THREE.Vector3) => number);
      /** The same for the tags that the painter asks about: small where a plate ends sharply */
      sharp?: number;
      reach?: number;
      /** Raises or lowers the skin, in metres */
      relief?: (s: Spot) => number;
      paint: (l: Look, s: Spot) => void;
      /** Cells of the far version, in metres */
      far?: number;
    }
  ): void {
    const { nx, ny, nz, f, h } = this;
    const own = new Int32Array(nx * ny * nz).fill(-1);
    const P: number[] = [];
    const quads: number[] = [];
    const X = nx;
    const Z = nx * ny;
    const corner = [0, 1, X, X + 1, Z, Z + 1, Z + X, Z + X + 1];
    const edges = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];
    for (let z = 0; z < nz - 1; z++) {
      for (let y = 0; y < ny - 1; y++) {
        for (let x = 0; x < nx - 1; x++) {
          const at = x + X * y + Z * z;
          let mask = 0;
          for (let c = 0; c < 8; c++) if (f[at + corner[c]] < 0) mask |= 1 << c;
          if (mask === 0 || mask === 255) continue;
          let sx = 0;
          let sy = 0;
          let sz = 0;
          let hits = 0;
          for (let e = 0; e < 24; e += 2) {
            const a = edges[e];
            const b = edges[e + 1];
            if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
            const fa = f[at + corner[a]];
            const t = fa / (fa - f[at + corner[b]]);
            sx += (a & 1) + ((b & 1) - (a & 1)) * t;
            sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
            hits++;
          }
          own[at] = P.length / 3;
          P.push(this.x0 + (x + sx / hits) * h, this.y0 + (y + sy / hits) * h, this.z0 + (z + sz / hits) * h);
        }
      }
    }
    for (let z = 1; z < nz - 1; z++) {
      for (let y = 1; y < ny - 1; y++) {
        for (let x = 1; x < nx - 1; x++) {
          const at = x + X * y + Z * z;
          const inside = f[at] < 0;
          // The four cells round each edge that goes on from here along x, y and z
          if (inside !== f[at + 1] < 0) quad(quads, own[at - X - Z], own[at - Z], own[at], own[at - X], inside);
          if (inside !== f[at + X] < 0) quad(quads, own[at - Z - 1], own[at - 1], own[at], own[at - Z], inside);
          if (inside !== f[at + Z] < 0) quad(quads, own[at - 1 - X], own[at - X], own[at], own[at - 1], inside);
        }
      }
    }
    const n = P.length / 3;
    const tags = new Float32Array(TAGS);
    const spot: Spot = { p: new THREE.Vector3(), n: new THREE.Vector3(), ao: 1, edge: 0, of: (t) => tags[t] };
    const N = new Float32Array(n * 3);
    const raised = new Float32Array(n);
    const soft = o.soft ?? 0.06;
    const keep: Array<{ hold: Hold; tags: Float32Array; edge: number; ao: number }> = [];
    for (let i = 0; i < n; i++) {
      const { p, n: g } = spot;
      p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      for (let k = 0; k < 2; k++) {
        this.slope(p.x, p.y, p.z, g);
        p.addScaledVector(g, -Math.max(-h * 0.6, Math.min(h * 0.6, this.away(p.x, p.y, p.z))));
      }
      this.slope(p.x, p.y, p.z, g);
      const hold = this.hold(p.x, p.y, p.z, typeof soft === 'number' ? soft : soft(p), freshHold(), tags, o.sharp);
      const w = h * 2.2;
      const round = this.away(p.x + w, p.y, p.z) + this.away(p.x - w, p.y, p.z) + this.away(p.x, p.y + w, p.z) + this.away(p.x, p.y - w, p.z) + this.away(p.x, p.y, p.z + w) + this.away(p.x, p.y, p.z - w);
      spot.edge = Math.max(-1, Math.min(1, round / (w * 1.6)));
      spot.ao = this.open(p, g, o.reach ?? 0.35);
      keep.push({ hold, tags: tags.slice(), edge: spot.edge, ao: spot.ao });
      raised[i] = o.relief ? o.relief(spot) : 0;
      P[i * 3] = p.x;
      P[i * 3 + 1] = p.y;
      P[i * 3 + 2] = p.z;
      N[i * 3] = g.x;
      N[i * 3 + 1] = g.y;
      N[i * 3 + 2] = g.z;
    }
    if (o.relief) {
      for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) P[i * 3 + c] += N[i * 3 + c] * raised[i];
      normals(P, quads, N);
    }
    const look = freshLook();
    const fresh = freshLook();
    const first = pelt.count;
    for (let i = 0; i < n; i++) {
      const k = keep[i];
      tags.set(k.tags);
      spot.p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      spot.n.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
      spot.ao = k.ao;
      spot.edge = k.edge;
      Object.assign(look, fresh);
      o.paint(look, spot);
      pelt.add(spot.p, spot.n, look, 0.12 + 0.88 * k.ao, spot.p.x * o.tile, spot.p.y * o.tile, spot.p.z * o.tile, false, o.a, o.b ?? o.a, o.bump ?? 1, k.hold);
    }
    const from = pelt.near.length;
    for (let i = 0; i < quads.length; i += 4) {
      const [a, b, c, d] = [quads[i], quads[i + 1], quads[i + 2], quads[i + 3]];
      // The shorter way across
      const q = (u: number, v: number): number => (P[u * 3] - P[v * 3]) ** 2 + (P[u * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[u * 3 + 2] - P[v * 3 + 2]) ** 2;
      if (q(a, c) < q(b, d)) pelt.near.push(first + a, first + b, first + c, first + a, first + c, first + d);
      else pelt.near.push(first + a, first + b, first + d, first + b, first + c, first + d);
    }
    thinOut(pelt, from, o.far ?? h * 2.3);
  }
}

let reach = new Float32Array(64);
const sums = new Map<number, number>();
const seen = new Set<number>();

function quad(out: number[], a: number, b: number, c: number, d: number, inside: boolean): void {
  if (a < 0 || b < 0 || c < 0 || d < 0) return;
  if (inside) out.push(a, b, c, d);
  else out.push(d, c, b, a);
}

/** Smooth normals of a mesh of quads, by area */
function normals(P: number[], quads: number[], N: Float32Array): void {
  N.fill(0);
  for (let i = 0; i < quads.length; i += 4) {
    const a = quads[i] * 3;
    const b = quads[i + 1] * 3;
    const c = quads[i + 2] * 3;
    const d = quads[i + 3] * 3;
    // The two diagonals span the face
    const ux = P[c] - P[a];
    const uy = P[c + 1] - P[a + 1];
    const uz = P[c + 2] - P[a + 2];
    const vx = P[d] - P[b];
    const vy = P[d + 1] - P[b + 1];
    const vz = P[d + 2] - P[b + 2];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    for (const v of [a, b, c, d]) {
      N[v] += x;
      N[v + 1] += y;
      N[v + 2] += z;
    }
  }
  for (let i = 0; i < N.length; i += 3) {
    const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
    N[i] /= l;
    N[i + 1] /= l;
    N[i + 2] /= l;
  }
}
