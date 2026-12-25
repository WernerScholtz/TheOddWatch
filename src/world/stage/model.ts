import * as THREE from 'three';
import { type BatchName, BATCHES, GLOW_MODES, type GlowMode, type Matter, PRINT_KIND, kindIndex } from './matter';
import type { PrintRef } from './prints';

export type V3 = [number, number, number];
type V2 = [number, number];

/** Where a part sits in its model: metres, degrees. Rotation order is Y (turn), then X (tip), then Z (roll). */
export interface Pose {
  at?: V3;
  /** [tip about X, turn about Y, roll about Z] in degrees */
  rot?: V3;
  scale?: number | V3;
}

/** Size of a run of triangles that nobody has measured yet */
export const LOOSE = -1;
/** A lamp is still seen this many times further away than an unlit thing of its size */
const GLOW_CARRIES = 12;

/** Growable vertex and index arrays for one batch */
export class MeshData {
  pos = new Float32Array(512 * 3);
  nor = new Float32Array(512 * 3);
  uv = new Float32Array(512 * 2);
  /** rgb = square root of linear albedo, a = ambient occlusion */
  tint = new Uint8Array(512 * 4);
  surf = new Uint8Array(512 * 4);
  fx = new Uint8Array(512 * 4);
  /** Which print the uv belongs to, or -1 */
  print = new Int16Array(512);
  idx = new Uint32Array(1024);
  verts = 0;
  count = 0;
  /**
   * Runs of triangles that belong to one part, as [end, size, end, size, ...]: `size` is half its longest side in
   * metres. From far away the stage draws only the large parts; `Infinity` is always drawn, `LOOSE` was never measured.
   */
  readonly spans: number[] = [];

  /** Closes the run of triangles since the last one */
  span(from: number, size: number): void {
    const last = this.spans.length ? this.spans[this.spans.length - 2] : 0;
    if (from > last) this.spans.push(from, LOOSE);
    if (this.count > from) this.spans.push(this.count, size);
  }

  /** Calls `each` for every piece of connected triangles from index `from` to `to`, as long as it was built in one go */
  eachPiece(from: number, to: number, each: (from: number, to: number, firstVert: number, lastVert: number) => void): void {
    let start = from;
    let lo = Infinity;
    let hi = -1;
    for (let i = from; i < to; i += 3) {
      const a = Math.min(this.idx[i], this.idx[i + 1], this.idx[i + 2]);
      const b = Math.max(this.idx[i], this.idx[i + 1], this.idx[i + 2]);
      if (hi >= 0 && (a > hi || b < lo)) {
        each(start, i, lo, hi);
        start = i;
        lo = a;
        hi = b;
      } else {
        lo = Math.min(lo, a);
        hi = Math.max(hi, b);
      }
    }
    if (hi >= 0) each(start, to, lo, hi);
  }

  /** Half the longest side of the box round some vertices */
  extent(first: number, last: number): number {
    let size = 0;
    for (let k = 0; k < 3; k++) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let v = first; v <= last; v++) {
        const x = this.pos[v * 3 + k];
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
      size = Math.max(size, hi - lo);
    }
    return size / 2;
  }

  /** Gives a size to whatever was written straight into the arrays */
  measure(): void {
    const old = this.spans.splice(0);
    let from = 0;
    const loose = (to: number): void =>
      this.eachPiece(from, to, (_a, b, v0, v1) => {
        let glows = false;
        for (let v = v0; v <= v1 && !glows; v++) glows = this.surf[v * 4 + 3] > 0;
        this.spans.push(b, this.extent(v0, v1) * (glows ? GLOW_CARRIES : 1));
      });
    for (let i = 0; i < old.length; i += 2) {
      if (old[i + 1] === LOOSE) loose(old[i]);
      else this.spans.push(old[i], old[i + 1]);
      from = old[i];
    }
    if (from < this.count) loose(this.count);
  }

  private room(v: number, i: number): void {
    if (this.verts + v > this.print.length) {
      const cap = Math.max(this.verts + v, this.print.length * 2);
      const grow = <T extends Float32Array | Uint8Array | Int16Array>(a: T, k: number): T => {
        const b = new (a.constructor as new (n: number) => T)(cap * k);
        b.set(a);
        return b;
      };
      this.pos = grow(this.pos, 3);
      this.nor = grow(this.nor, 3);
      this.uv = grow(this.uv, 2);
      this.tint = grow(this.tint, 4);
      this.surf = grow(this.surf, 4);
      this.fx = grow(this.fx, 4);
      this.print = grow(this.print, 1);
    }
    if (this.count + i > this.idx.length) {
      const b = new Uint32Array(Math.max(this.count + i, this.idx.length * 2));
      b.set(this.idx);
      this.idx = b;
    }
  }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    this.room(1, 0);
    const i = this.verts++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.nor[i * 3] = nx;
    this.nor[i * 3 + 1] = ny;
    this.nor[i * 3 + 2] = nz;
    this.uv[i * 2] = u;
    this.uv[i * 2 + 1] = v;
    this.tint[i * 4 + 3] = 255;
    this.print[i] = -1;
    return i;
  }

  tri(a: number, b: number, c: number): void {
    this.room(0, 3);
    this.idx[this.count++] = a;
    this.idx[this.count++] = b;
    this.idx[this.count++] = c;
  }

  /** Adds a transformed copy of another mesh; `flip` for mirrored transforms */
  append(o: MeshData, m: THREE.Matrix4, opts: { phase?: number; tint?: THREE.Color | null; low?: number; remap?: (print: number) => number } = {}): void {
    this.room(o.verts, o.count);
    const e = m.elements;
    const nm = new THREE.Matrix3().getNormalMatrix(m).elements;
    const flip = m.determinant() < 0;
    const base = this.verts;
    const phase = opts.phase;
    const t = opts.tint;
    for (let i = 0; i < o.verts; i++) {
      const x = o.pos[i * 3];
      const y = o.pos[i * 3 + 1];
      const z = o.pos[i * 3 + 2];
      const j = base + i;
      this.pos[j * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      this.pos[j * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      this.pos[j * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = o.nor[i * 3];
      const ny = o.nor[i * 3 + 1];
      const nz = o.nor[i * 3 + 2];
      const ax = nm[0] * nx + nm[3] * ny + nm[6] * nz;
      const ay = nm[1] * nx + nm[4] * ny + nm[7] * nz;
      const az = nm[2] * nx + nm[5] * ny + nm[8] * nz;
      const l = Math.hypot(ax, ay, az) || 1;
      this.nor[j * 3] = ax / l;
      this.nor[j * 3 + 1] = ay / l;
      this.nor[j * 3 + 2] = az / l;
    }
    this.uv.set(o.uv.subarray(0, o.verts * 2), base * 2);
    this.tint.set(o.tint.subarray(0, o.verts * 4), base * 4);
    this.surf.set(o.surf.subarray(0, o.verts * 4), base * 4);
    this.fx.set(o.fx.subarray(0, o.verts * 4), base * 4);
    this.print.set(o.print.subarray(0, o.verts), base);
    if (t) {
      const f = [Math.sqrt(t.r), Math.sqrt(t.g), Math.sqrt(t.b)];
      for (let i = base; i < base + o.verts; i++) for (let k = 0; k < 3; k++) this.tint[i * 4 + k] = Math.min(255, this.tint[i * 4 + k] * f[k]);
    }
    if (phase !== undefined) for (let i = base; i < base + o.verts; i++) this.fx[i * 4 + 1] = (this.fx[i * 4 + 1] + phase * 255) & 255;
    if (opts.low !== undefined) {
      // Height above whatever the thing stands on, for the dirt line
      const y0 = opts.low;
      for (let i = base; i < base + o.verts; i++) this.fx[i * 4 + 3] = Math.max(0, Math.min(255, (this.pos[i * 3 + 1] - y0) * 100));
    }
    if (opts.remap) for (let i = base; i < base + o.verts; i++) if (this.print[i] >= 0) this.print[i] = opts.remap(this.print[i]);
    for (let i = 0; i < o.count; i += 3) {
      this.idx[this.count + i] = base + o.idx[i];
      this.idx[this.count + i + 1] = base + o.idx[i + (flip ? 2 : 1)];
      this.idx[this.count + i + 2] = base + o.idx[i + (flip ? 1 : 2)];
    }
    const from = this.count;
    this.verts += o.verts;
    if (this.spans.length ? this.spans[this.spans.length - 2] < from : from > 0) this.spans.push(from, LOOSE);
    const k = Math.cbrt(Math.abs(m.determinant()));
    for (let i = 0; i < o.spans.length; i += 2) this.spans.push(from + o.spans[i], o.spans[i + 1] === LOOSE ? LOOSE : o.spans[i + 1] * k);
    this.count += o.count;
    if ((o.spans[o.spans.length - 2] ?? 0) < o.count) this.spans.push(this.count, LOOSE);
  }
}

/** Upright box that stops Patch, aliens and building, in the model's own space */
export interface SolidBox {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  yaw: number;
  y0: number;
  y1: number;
}

export interface ModelLight {
  at: V3;
  color: number;
  /** Brightness close by: 0.6 a small screen, 1.5 a desk lamp or neon sign, 5 a ceiling lamp 8 m up */
  strength: number;
  /** Nothing arrives beyond this (metres): 2.5 a small screen, 5 a desk lamp, 20 a hall lamp */
  reach: number;
  /** Way it shines; without one it shines all round */
  aim?: V3;
  /** One of the lanterns, which are lit in the course of the map; colour is the same for all of them */
  lantern?: boolean;
}

const RAD = Math.PI / 180;
const poseMatrix = (p: Pose): THREE.Matrix4 => {
  const [rx, ry, rz] = p.rot ?? [0, 0, 0];
  const s = p.scale ?? 1;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...(p.at ?? [0, 0, 0])),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * RAD, ry * RAD, rz * RAD, 'YXZ')),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)
  );
};

/** One strip of a turned shape: two rings with the normals to use at each */
interface RingStrip {
  r0: number;
  y0: number;
  r1: number;
  y1: number;
  /** Outward and upward part of the normal at both rings */
  n0: V2;
  n1: V2;
}

/**
 * A prop, modelled once and stamped many times. Metres, Y up, standing on y = 0 with its front facing +Z.
 *
 * Every part takes the matter it is made of and a `Pose`. Boxes, plates and turned parts have real bevels: they
 * catch the light and that is where paint chips, so give anything bigger than a hand at least 0.01 m.
 */
export class Model {
  readonly parts: Record<BatchName, MeshData> = { solid: new MeshData(), leaf: new MeshData(), glass: new MeshData(), decal: new MeshData() };
  readonly prints: PrintRef[] = [];
  readonly solids: SolidBox[] = [];
  readonly lights: ModelLight[] = [];
  private seed = 1;

  // ---------------------------------------------------------------- solid shapes

  /** Box centred on `at` in X and Z, standing on it in Y (use `mid: true` to centre it in Y too) */
  box(w: number, h: number, d: number, mat: Matter, pose: Pose & { bevel?: number; mid?: boolean } = {}): this {
    const b = Math.min(pose.bevel ?? Math.min(0.02, Math.min(w, h, d) * 0.16), Math.min(w, h, d) * 0.49);
    const hw = w / 2;
    const hh = h / 2;
    const hd = d / 2;
    return this.part(mat, pose, pose.mid ? 0 : hh, (g) => {
      const [ou, ov] = this.uvShift();
      // Four corners per face, pulled in by the bevel; bevels and corners reuse them, so the light rolls over the edge
      const faces: Array<{ n: V3; u: V3; v: V3; hu: number; hv: number; hn: number }> = [
        { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], hu: hd, hv: hh, hn: hw },
        { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], hu: hd, hv: hh, hn: hw },
        { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], hu: hw, hv: hd, hn: hh },
        { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], hu: hw, hv: hd, hn: hh },
        { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], hu: hw, hv: hh, hn: hd },
        { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], hu: hw, hv: hh, hn: hd },
      ];
      const corner = new Map<string, number[]>();
      for (const f of faces) {
        const ids: number[] = [];
        for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const p = [0, 1, 2].map((k) => f.n[k] * f.hn + f.u[k] * su * (f.hu - b) + f.v[k] * sv * (f.hv - b));
          const id = g.vertex(p[0], p[1], p[2], f.n[0], f.n[1], f.n[2], su * f.hu + ou, sv * f.hv + ov);
          ids.push(id);
          const key = [0, 1, 2].map((k) => Math.sign(f.n[k] + f.u[k] * su + f.v[k] * sv)).join();
          (corner.get(key) ?? corner.set(key, []).get(key)!).push(id);
        }
        g.tri(ids[0], ids[1], ids[2]);
        g.tri(ids[0], ids[2], ids[3]);
      }
      if (b <= 0) return;
      const P = (i: number) => new THREE.Vector3(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]);
      const face = (a: number, c: number, e: number) => {
        const pa = P(a);
        const n = P(c).sub(pa).cross(P(e).sub(pa));
        const out = pa.clone().add(P(c)).add(P(e));
        if (n.dot(out) >= 0) g.tri(a, c, e);
        else g.tri(a, e, c);
      };
      for (const ids of corner.values()) face(ids[0], ids[1], ids[2]);
      const keys = [...corner.keys()];
      for (let i = 0; i < 8; i++) {
        for (let j = i + 1; j < 8; j++) {
          const ka = keys[i].split(',').map(Number);
          const kb = keys[j].split(',').map(Number);
          const same = [0, 1, 2].filter((k) => ka[k] === kb[k]);
          if (same.length !== 2) continue;
          // The two faces that meet along this edge
          const on = (list: number[], axis: number) => list.find((id) => Math.abs(g.nor[id * 3 + axis]) > 0.5)!;
          const [a0, a1] = same.map((k) => on(corner.get(keys[i])!, k));
          const [b0, b1] = same.map((k) => on(corner.get(keys[j])!, k));
          face(a0, b0, b1);
          face(a0, b1, a1);
        }
      }
    });
  }

  /** Cylinder or cone standing on `at`, with bevelled rims. `r2` = radius at the top. */
  cyl(r: number, h: number, mat: Matter, pose: Pose & { r2?: number; sides?: number; bevel?: number; open?: boolean } = {}): this {
    const r2 = pose.r2 ?? r;
    const b = pose.open ? 0 : Math.min(pose.bevel ?? Math.min(0.012, r * 0.18), h * 0.45, Math.max(r, r2) * 0.9);
    const profile: Array<[number, number]> = [];
    if (!pose.open) profile.push([0, 0]);
    if (r > b) profile.push([r - b, 0]);
    if (b > 0) profile.push([r, b]);
    else profile.push([r, 0]);
    profile.push([r2, h - b]);
    if (b > 0 && r2 > b) profile.push([r2 - b, h]);
    if (!pose.open) profile.push([0, h]);
    return this.lathe(profile, mat, { ...pose, bevels: b > 0 });
  }

  /**
   * Turned shape: `profile` runs from bottom to top as [radius, height]. Shallow corners are smooth, sharp ones
   * stay crisp (`crease`, degrees). With `bevels`, short segments between two long ones shade like an edge.
   */
  lathe(profile: V2[], mat: Matter, pose: Pose & { sides?: number; crease?: number; bevels?: boolean; arc?: number } = {}): this {
    const strips: RingStrip[] = [];
    for (let i = 0; i < profile.length - 1; i++) {
      const [r0, y0] = profile[i];
      const [r1, y1] = profile[i + 1];
      const l = Math.hypot(r1 - r0, y1 - y0);
      if (l < 1e-6) continue;
      const n: V2 = [(y1 - y0) / l, (r0 - r1) / l];
      strips.push({ r0, y0, r1, y1, n0: n, n1: n });
    }
    const crease = Math.cos((pose.crease ?? 32) * RAD);
    const flat = strips.map((s) => s.n0);
    strips.forEach((s, i) => {
      const len = Math.hypot(s.r1 - s.r0, s.y1 - s.y0);
      const near = (j: number) => strips[j] && Math.hypot(strips[j].r1 - strips[j].r0, strips[j].y1 - strips[j].y0) > len * 1.4;
      if (pose.bevels && near(i - 1) && near(i + 1) && len < 0.05) {
        s.n0 = flat[i - 1];
        s.n1 = flat[i + 1];
        return;
      }
      const blend = (a: V2, b: V2): V2 => {
        const x = a[0] + b[0];
        const y = a[1] + b[1];
        const l = Math.hypot(x, y) || 1;
        return [x / l, y / l];
      };
      const dot = (a: V2, b: V2) => a[0] * b[0] + a[1] * b[1];
      if (i > 0 && dot(flat[i], flat[i - 1]) > crease) s.n0 = blend(flat[i], flat[i - 1]);
      if (i < strips.length - 1 && dot(flat[i], flat[i + 1]) > crease) s.n1 = blend(flat[i], flat[i + 1]);
    });
    const rMax = Math.max(...profile.map((p) => p[0]));
    const sides = pose.sides ?? (rMax < 0.03 ? 7 : rMax < 0.12 ? 12 : rMax < 0.5 ? 18 : 28);
    const arc = (pose.arc ?? 360) * RAD;
    return this.part(mat, pose, 0, (g) => {
      const [ou, ov] = this.uvShift();
      let run = 0;
      for (const s of strips) {
        const len = Math.hypot(s.r1 - s.r0, s.y1 - s.y0);
        const cap = Math.abs(s.y1 - s.y0) < 1e-6;
        const base = g.verts;
        for (let k = 0; k <= sides; k++) {
          const a = (k / sides) * arc;
          const c = Math.cos(a);
          const n = Math.sin(a);
          for (const [r, y, m, v] of [[s.r0, s.y0, s.n0, run], [s.r1, s.y1, s.n1, run + len]] as Array<[number, number, V2, number]>) {
            g.vertex(n * r, y, c * r, n * m[0], m[1], c * m[0], cap ? n * r + ou : a * rMax + ou, cap ? c * r + ov : v + ov);
          }
        }
        for (let k = 0; k < sides; k++) {
          const i = base + k * 2;
          if (s.r0 > 1e-6) g.tri(i, i + 2, i + 1);
          if (s.r1 > 1e-6) g.tri(i + 1, i + 2, i + 3);
        }
        run += len;
      }
    });
  }

  ball(r: number, mat: Matter, pose: Pose & { sides?: number } = {}): this {
    const n = 8;
    const profile: V2[] = Array.from({ length: n + 1 }, (_, i) => [Math.sin((i / n) * Math.PI) * r, -Math.cos((i / n) * Math.PI) * r]);
    profile[0][0] = profile[n][0] = 0;
    return this.lathe(profile, mat, { ...pose, crease: 60, sides: pose.sides ?? (r < 0.1 ? 10 : 18) });
  }

  /** Pipe, cable, rail or rod through points. `corner` rounds a polyline; without it the points become one smooth curve. */
  tube(points: V3[], r: number, mat: Matter, opts: Pose & { sides?: number; corner?: number; segments?: number; r2?: number; closed?: boolean } = {}): this {
    const pts = points.map((p) => new THREE.Vector3(...p));
    let line: THREE.Vector3[];
    if (opts.corner !== undefined || pts.length === 2) {
      line = [pts[0]];
      for (let i = 1; i < pts.length - 1; i++) {
        const a = pts[i - 1].clone().sub(pts[i]);
        const b = pts[i + 1].clone().sub(pts[i]);
        const c = Math.min(opts.corner ?? 0, a.length() * 0.49, b.length() * 0.49);
        if (c < 1e-4) {
          line.push(pts[i]);
          continue;
        }
        const p0 = pts[i].clone().add(a.setLength(c));
        const p1 = pts[i].clone().add(b.setLength(c));
        const curve = new THREE.QuadraticBezierCurve3(p0, pts[i], p1);
        line.push(...curve.getPoints(4));
      }
      line.push(pts[pts.length - 1]);
    } else {
      const curve = new THREE.CatmullRomCurve3(pts, opts.closed ?? false);
      line = curve.getSpacedPoints(opts.segments ?? Math.min(60, Math.max(6, pts.length * 5)));
    }
    const sides = opts.sides ?? (r < 0.02 ? 5 : r < 0.06 ? 7 : r < 0.2 ? 11 : 16);
    return this.part(mat, opts, 0, (g) => {
      const [ou, ov] = this.uvShift();
      const tan = new THREE.Vector3();
      const side = new THREE.Vector3();
      const up = new THREE.Vector3();
      let run = 0;
      const base = g.verts;
      line.forEach((p, i) => {
        tan.copy(line[Math.min(line.length - 1, i + 1)]).sub(line[Math.max(0, i - 1)]).normalize();
        // Carry the frame along so the tube does not twist
        if (i === 0) side.set(Math.abs(tan.y) > 0.9 ? 1 : 0, Math.abs(tan.y) > 0.9 ? 0 : 1, 0).cross(tan).normalize();
        else side.addScaledVector(tan, -side.dot(tan)).normalize();
        up.copy(tan).cross(side);
        if (i > 0) run += p.distanceTo(line[i - 1]);
        const rr = r + ((opts.r2 ?? r) - r) * (i / (line.length - 1));
        for (let k = 0; k <= sides; k++) {
          const a = (k / sides) * Math.PI * 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          const nx = side.x * c + up.x * s;
          const ny = side.y * c + up.y * s;
          const nz = side.z * c + up.z * s;
          g.vertex(p.x + nx * rr, p.y + ny * rr, p.z + nz * rr, nx, ny, nz, a * r + ou, run + ov);
        }
      });
      const n = sides + 1;
      for (let i = 0; i < line.length - 1; i++) {
        for (let k = 0; k < sides; k++) {
          const a = base + i * n + k;
          g.tri(a, a + 1, a + n);
          g.tri(a + 1, a + n + 1, a + n);
        }
      }
      if (opts.closed) return;
      for (const [i, sgn] of [[0, -1], [line.length - 1, 1]]) {
        const at = line[i];
        tan.copy(line[Math.min(line.length - 1, i + 1)]).sub(line[Math.max(0, i - 1)]).normalize().multiplyScalar(sgn);
        const c = g.vertex(at.x, at.y, at.z, tan.x, tan.y, tan.z, ou, ov);
        const ring = Array.from({ length: n }, (_, k) => {
          const s = base + i * n + k;
          return g.vertex(g.pos[s * 3], g.pos[s * 3 + 1], g.pos[s * 3 + 2], tan.x, tan.y, tan.z, g.uv[s * 2], ov);
        });
        for (let k = 0; k < sides; k++) {
          if (sgn > 0) g.tri(c, ring[k], ring[k + 1]);
          else g.tri(c, ring[k + 1], ring[k]);
        }
      }
    });
  }

  /**
   * Flat shape with thickness: a sign, a gusset, a cut-out. Outline in X,Y (counter-clockwise or not), pushed out
   * from z = 0 to z = `depth`. `holes` are cut right through.
   */
  plate(outline: V2[], depth: number, mat: Matter, pose: Pose & { bevel?: number; holes?: V2[][] } = {}): this {
    const b = Math.min(pose.bevel ?? Math.min(0.012, depth * 0.3), depth * 0.49);
    const toV = (l: V2[]) => l.map(([x, y]) => new THREE.Vector2(x, y));
    const outer = toV(outline);
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse();
    const holes = (pose.holes ?? []).map((h) => {
      const v = toV(h);
      if (!THREE.ShapeUtils.isClockWise(v)) v.reverse();
      return v;
    });
    /** Pulled in by the bevel along the bisector of every corner */
    const inset = (l: THREE.Vector2[]): THREE.Vector2[] =>
      l.map((p, i) => {
        const a = l[(i + l.length - 1) % l.length];
        const c = l[(i + 1) % l.length];
        const e0 = p.clone().sub(a).normalize();
        const e1 = c.clone().sub(p).normalize();
        const n0 = new THREE.Vector2(-e0.y, e0.x);
        const n1 = new THREE.Vector2(-e1.y, e1.x);
        const m = n0.clone().add(n1).normalize();
        return p.clone().addScaledVector(m, b / Math.max(0.35, m.dot(n0)));
      });
    return this.part(mat, pose, 0, (g) => {
      const [ou, ov] = this.uvShift();
      const rings = [outer, ...holes];
      const inner = rings.map(inset);
      const tris = THREE.ShapeUtils.triangulateShape(inner[0], inner.slice(1));
      const all = inner.flat();
      for (const [z, nz] of [[depth, 1], [0, -1]]) {
        const base = g.verts;
        for (const p of all) g.vertex(p.x, p.y, z, 0, 0, nz, p.x + ou, p.y + ov);
        for (const [i, j, k] of tris) {
          if (nz > 0) g.tri(base + i, base + j, base + k);
          else g.tri(base + i, base + k, base + j);
        }
      }
      rings.forEach((ring, ri) => {
        const soft = (i: number) => {
          const p = ring[i];
          const e0 = p.clone().sub(ring[(i + ring.length - 1) % ring.length]).normalize();
          const e1 = ring[(i + 1) % ring.length].clone().sub(p).normalize();
          return e0.dot(e1) > 0.82 ? new THREE.Vector2(e0.y + e1.y, -e0.x - e1.x).normalize() : null;
        };
        let run = 0;
        ring.forEach((p, i) => {
          const j = (i + 1) % ring.length;
          const q = ring[j];
          const e = q.clone().sub(p);
          const len = e.length();
          e.normalize();
          const flat = new THREE.Vector2(e.y, -e.x);
          const n0 = soft(i) ?? flat;
          const n1 = soft(j) ?? flat;
          const ip = inner[ri][i];
          const iq = inner[ri][j];
          const v = (pt: THREE.Vector2, z: number, nx: number, ny: number, nz: number, u: number) => g.vertex(pt.x, pt.y, z, nx, ny, nz, u + ou, z + ov);
          const quad = (a: number, c: number, d: number, f: number) => {
            g.tri(a, c, d);
            g.tri(a, d, f);
          };
          const s0 = v(p, b, n0.x, n0.y, 0, run);
          const s1 = v(q, b, n1.x, n1.y, 0, run + len);
          const s2 = v(q, depth - b, n1.x, n1.y, 0, run + len);
          const s3 = v(p, depth - b, n0.x, n0.y, 0, run);
          quad(s0, s1, s2, s3);
          if (b > 0) {
            quad(s3, s2, v(iq, depth, 0, 0, 1, run + len), v(ip, depth, 0, 0, 1, run));
            quad(v(ip, 0, 0, 0, -1, run), v(iq, 0, 0, 0, -1, run + len), s1, s0);
          }
          run += len;
        });
      });
    });
  }

  /**
   * Free surface: `f(u, v)` with both 0..1 gives a point. Cloth, tarps, sails, blankets, resin, leaves, bent sheet.
   * `leaf: true` draws both sides. `closeU` joins the last column to the first.
   */
  surface(nu: number, nv: number, f: (u: number, v: number) => V3, mat: Matter, opts: Pose & { leaf?: boolean; sway?: (u: number, v: number) => number; closeU?: boolean; size?: V2 } = {}): this {
    return this.part(
      mat,
      opts,
      0,
      (g) => {
        const [ou, ov] = this.uvShift();
        const p = new Map<number, THREE.Vector3>();
        const at = (i: number, j: number): THREE.Vector3 => {
          const ii = opts.closeU ? (i + nu) % nu : Math.max(0, Math.min(nu, i));
          const jj = Math.max(0, Math.min(nv, j));
          const k = jj * (nu + 1) + ii;
          let v = p.get(k);
          if (!v) p.set(k, (v = new THREE.Vector3(...f(ii / nu, jj / nv))));
          return v;
        };
        const w = opts.size?.[0] ?? at(0, nv >> 1).distanceTo(at(nu >> 1, nv >> 1)) * 2;
        const h = opts.size?.[1] ?? at(nu >> 1, 0).distanceTo(at(nu >> 1, nv >> 1)) * 2;
        const base = g.verts;
        const du = new THREE.Vector3();
        const dv = new THREE.Vector3();
        for (let j = 0; j <= nv; j++) {
          for (let i = 0; i <= nu; i++) {
            const q = at(i, j);
            du.copy(at(i + 1, j)).sub(at(i - 1, j));
            dv.copy(at(i, j + 1)).sub(at(i, j - 1));
            du.cross(dv);
            if (du.lengthSq() < 1e-14) du.set(0, 1, 0);
            du.normalize();
            const id = g.vertex(q.x, q.y, q.z, du.x, du.y, du.z, (i / nu) * w + ou, (j / nv) * h + ov);
            if (opts.sway) g.fx[id * 4 + 2] = Math.max(0, Math.min(255, opts.sway(i / nu, j / nv) * 255));
          }
        }
        for (let j = 0; j < nv; j++) {
          for (let i = 0; i < nu; i++) {
            const a = base + j * (nu + 1) + i;
            g.tri(a, a + 1, a + nu + 2);
            g.tri(a, a + nu + 2, a + nu + 1);
          }
        }
      },
      opts.leaf ? 'leaf' : undefined
    );
  }

  /**
   * Flat sheet facing +Z, standing on `at`, cut into cells so that corner shadows can fall across it: walls, floors
   * and ceilings of rooms, big boards. One side only.
   */
  sheet(w: number, h: number, mat: Matter, pose: Pose & { cell?: number } = {}): this {
    const c = pose.cell ?? 0.5;
    return this.surface(Math.max(1, Math.round(w / c)), Math.max(1, Math.round(h / c)), (u, v) => [(u - 0.5) * w, v * h, 0], mat, { ...pose, size: [w, h] });
  }

  /** Any three.js geometry, for shapes nothing here can make. Its uv is taken as metres. */
  geo(geometry: THREE.BufferGeometry, mat: Matter, pose: Pose & { leaf?: boolean } = {}): this {
    return this.part(
      mat,
      pose,
      0,
      (g) => {
        const p = geometry.getAttribute('position');
        const n = geometry.getAttribute('normal');
        const u = geometry.getAttribute('uv');
        const base = g.verts;
        for (let i = 0; i < p.count; i++) g.vertex(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), u ? u.getX(i) : 0, u ? u.getY(i) : 0);
        const index = geometry.getIndex();
        const count = index ? index.count : p.count;
        for (let i = 0; i < count; i += 3) {
          const k = (o: number) => base + (index ? index.getX(i + o) : i + o);
          g.tri(k(0), k(1), k(2));
        }
      },
      pose.leaf ? 'leaf' : undefined
    );
  }

  // ---------------------------------------------------------------- prints

  /**
   * A printed quad facing +Z, centred on `at`: poster, label, stencil, sticker, screen. Drawn as a decal with the
   * print's own transparency, so lay it 2 mm off the surface below. With `glow` it is a lit screen or sign.
   */
  print(ref: PrintRef, w: number, h: number, pose: Pose & { glow?: number; glowMode?: GlowMode; tint?: THREE.ColorRepresentation; bend?: number } = {}): this {
    const lit = (pose.glow ?? 0) > 0;
    const slot = this.printSlot(ref);
    const mat: Matter = { kind: 'smooth', color: pose.tint ?? 0xffffff, rough: 0.6, metal: 0, wear: 0.3, glow: pose.glow ?? 0, glowMode: pose.glowMode ?? 'screen', opacity: 1 };
    return this.part(
      mat,
      pose,
      0,
      (g) => {
        const n = pose.bend ? Math.max(6, Math.ceil((w / pose.bend) * 3)) : 1;
        const base = g.verts;
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          // `bend` is the radius of the cylinder the print is wrapped round
          const a = pose.bend ? ((u - 0.5) * w) / pose.bend : 0;
          const x = pose.bend ? Math.sin(a) * pose.bend : (u - 0.5) * w;
          const z = pose.bend ? (Math.cos(a) - 1) * pose.bend : 0;
          for (const v of [0, 1]) {
            const id = g.vertex(x, (v - 0.5) * h, z, Math.sin(a), 0, Math.cos(a), u, v);
            g.print[id] = slot;
          }
        }
        for (let i = 0; i < n; i++) {
          const k = base + i * 2;
          g.tri(k, k + 2, k + 3);
          g.tri(k, k + 3, k + 1);
        }
      },
      lit ? 'solid' : 'decal',
      true
    );
  }

  private printSlot(ref: PrintRef): number {
    const i = this.prints.indexOf(ref);
    if (i >= 0) return i;
    this.prints.push(ref);
    return this.prints.length - 1;
  }

  // ---------------------------------------------------------------- composition

  /** Puts another model in this one, solids and lights included */
  add(other: Model, pose: Pose & { tint?: THREE.ColorRepresentation } = {}): this {
    const m = poseMatrix(pose);
    const tint = pose.tint !== undefined ? new THREE.Color(pose.tint) : null;
    const slots = other.prints.map((p) => this.printSlot(p));
    for (const b of BATCHES) if (other.parts[b].verts > 0) this.parts[b].append(other.parts[b], m, { tint, phase: this.random(), remap: (p) => slots[p] });
    const p = new THREE.Vector3();
    const yaw = (pose.rot?.[1] ?? 0) * RAD;
    const s = typeof pose.scale === 'number' ? pose.scale : 1;
    for (const o of other.solids) {
      p.set(o.x, o.y0, o.z).applyMatrix4(m);
      this.solids.push({ x: p.x, z: p.z, halfW: o.halfW * s, halfD: o.halfD * s, yaw: o.yaw + yaw, y0: p.y, y1: p.y + (o.y1 - o.y0) * s });
    }
    for (const l of other.lights) {
      p.set(...l.at).applyMatrix4(m);
      this.lights.push({ ...l, at: [p.x, p.y, p.z], aim: l.aim && new THREE.Vector3(...l.aim).transformDirection(m).toArray() });
    }
    return this;
  }

  /** Marks space nobody can walk through. Low things (under 0.5 m) should not have one: Patch steps over them. */
  solid(w: number, h: number, d: number, at: V3 = [0, 0, 0], yawDeg = 0): this {
    this.solids.push({ x: at[0], z: at[2], halfW: w / 2, halfD: d / 2, yaw: yawDeg * RAD, y0: at[1], y1: at[1] + h });
    return this;
  }

  /** Light that goes into the baked lamp map, wherever the model is put. Costs nothing at run time. */
  light(at: V3, color: number, strength: number, reach: number, aim?: V3): this {
    this.lights.push({ at, color, strength, reach, aim });
    return this;
  }

  /** Light of a lantern: see `lantern` in `GlowMode` */
  lantern(at: V3, strength: number, reach: number): this {
    this.lights.push({ at, color: 0xffffff, strength, reach, lantern: true });
    return this;
  }

  /** Deterministic random number for this model */
  random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  get triangles(): number {
    return BATCHES.reduce((n, b) => n + this.parts[b].count / 3, 0);
  }

  // ---------------------------------------------------------------- inside

  private uvShift(): V2 {
    return [this.random() * 7, this.random() * 7];
  }

  /** Runs a shape builder, then writes the matter into its new vertices and moves them into place */
  private part(mat: Matter, pose: Pose, lift: number, build: (g: MeshData) => void, batch?: BatchName, printed = false): this {
    const g = this.parts[batch ?? (mat.opacity < 1 ? 'glass' : mat.kind === 'leaf' ? 'leaf' : 'solid')];
    const from = g.verts;
    const fromIdx = g.count;
    build(g);
    const m = poseMatrix(pose);
    if (lift) m.multiply(new THREE.Matrix4().makeTranslation(0, lift, 0));
    const e = m.elements;
    const nm = new THREE.Matrix3().getNormalMatrix(m).elements;
    const c = new THREE.Color(mat.color);
    const r = Math.min(255, Math.sqrt(c.r) * 255);
    const gg = Math.min(255, Math.sqrt(c.g) * 255);
    const bb = Math.min(255, Math.sqrt(c.b) * 255);
    const kind = printed ? PRINT_KIND : kindIndex(mat.kind);
    const packed = Math.round(Math.max(0, Math.min(1, mat.rough)) * 15) * 16 + Math.round(Math.max(0, Math.min(1, mat.wear)) * 15);
    const third = Math.round((mat.opacity < 1 ? mat.opacity : mat.metal) * 255);
    const glow = Math.min(255, (mat.glow / 8) * 255);
    const mode = GLOW_MODES.indexOf(mat.glowMode);
    const phase = Math.floor(this.random() * 255);
    if (g.count > fromIdx) {
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (let i = from; i < g.verts; i++) for (let k = 0; k < 3; k++) {
        const v = g.pos[i * 3 + k];
        if (v < lo[k]) lo[k] = v;
        if (v > hi[k]) hi[k] = v;
      }
      const scale = Math.cbrt(Math.abs(m.determinant()));
      g.span(fromIdx, mat.kind === 'leaf' ? Infinity : (Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2) * scale * (mat.glow > 0 ? GLOW_CARRIES : 1));
    }
    for (let i = from; i < g.verts; i++) {
      const x = g.pos[i * 3];
      const y = g.pos[i * 3 + 1];
      const z = g.pos[i * 3 + 2];
      g.pos[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      g.pos[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      g.pos[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = g.nor[i * 3];
      const ny = g.nor[i * 3 + 1];
      const nz = g.nor[i * 3 + 2];
      const ax = nm[0] * nx + nm[3] * ny + nm[6] * nz;
      const ay = nm[1] * nx + nm[4] * ny + nm[7] * nz;
      const az = nm[2] * nx + nm[5] * ny + nm[8] * nz;
      const l = Math.hypot(ax, ay, az) || 1;
      g.nor[i * 3] = ax / l;
      g.nor[i * 3 + 1] = ay / l;
      g.nor[i * 3 + 2] = az / l;
      g.tint[i * 4] = r;
      g.tint[i * 4 + 1] = gg;
      g.tint[i * 4 + 2] = bb;
      g.surf[i * 4] = kind;
      g.surf[i * 4 + 1] = packed;
      g.surf[i * 4 + 2] = third;
      g.surf[i * 4 + 3] = glow;
      g.fx[i * 4] = mode;
      g.fx[i * 4 + 1] = phase;
    }
    if (m.determinant() < 0) {
      for (let i = fromIdx; i < g.count; i += 3) {
        const t = g.idx[i + 1];
        g.idx[i + 1] = g.idx[i + 2];
        g.idx[i + 2] = t;
      }
    }
    return this;
  }
}

const shelves: Array<Map<string, Model>> = [];

/** Lets go of all modelled props once a map has been put together: together they weigh more than the map itself */
export function clearShelves(): void {
  for (const s of shelves) s.clear();
}

/**
 * Turns a builder into a prop: `const crate = prop((m, color: number) => { m.box(...); })`, then `crate(TINT.teal)`.
 * Every set of arguments is modelled once per map and shared, so call it as often as you like.
 */
export function prop<A extends unknown[]>(build: (m: Model, ...args: A) => void): (...args: A) => Model {
  const made = new Map<string, Model>();
  shelves.push(made);
  return (...args) => {
    const key = JSON.stringify(args);
    let m = made.get(key);
    if (!m) {
      m = new Model();
      build(m, ...args);
      m.parts.solid.measure();
      made.set(key, m);
    }
    return m;
  };
}

/** Points on an arc in the X,Y plane, for `plate` outlines; angles in degrees */
export const arc = (cx: number, cy: number, r: number, from: number, to: number, steps = 8): V2[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = (from + ((to - from) * i) / steps) * RAD;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });

/** Rectangle outline with round corners, centred on 0,0 */
export const roundRect = (w: number, h: number, r: number, steps = 4): V2[] => [
  ...arc(w / 2 - r, h / 2 - r, r, 0, 90, steps),
  ...arc(-w / 2 + r, h / 2 - r, r, 90, 180, steps),
  ...arc(-w / 2 + r, -h / 2 + r, r, 180, 270, steps),
  ...arc(w / 2 - r, -h / 2 + r, r, 270, 360, steps),
];
