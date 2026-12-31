import * as THREE from 'three';
import { type SurfaceLook, type SurfaceName, surfaceColors } from '../graphics/surfaces';
import { DETAIL_KINDS } from './stage/detail';

/** What it is that was hit: decides what flies off it, what is left on it, and what it sounds like */
export type Stuff = 'metal' | 'wood' | 'stone' | 'china' | 'plastic' | 'cloth' | 'paper' | 'leaf' | 'soil' | 'flesh' | 'glass';

export interface SurfaceTouch {
  point: THREE.Vector3;
  /** Points back at whoever shot */
  normal: THREE.Vector3;
  distance: number;
  stuff: Stuff;
  color: THREE.Color;
  /** Found among the triangles; false where only the deck or the hull is known to be there */
  drawn?: boolean;
  /** It moves about: no mark is left on it, it would be left hanging in the air */
  moving?: boolean;
}

const STUFF: Record<(typeof DETAIL_KINDS)[number], Stuff> = {
  paint: 'metal',
  steel: 'metal',
  cast: 'metal',
  plastic: 'plastic',
  rubber: 'cloth',
  cloth: 'cloth',
  wood: 'wood',
  leather: 'cloth',
  paper: 'paper',
  smooth: 'china',
  stone: 'stone',
  flesh: 'flesh',
  leaf: 'leaf',
  soil: 'soil',
};

/** Deck coverings that are not made of stone or tiles */
const DECK: Partial<Record<SurfaceName, Stuff>> = {
  ...of('wood', 'parquet', 'boards', 'panelling'),
  ...of('cloth', 'carpet', 'hotel', 'studs'),
  ...of('plastic', 'lino', 'vinyl', 'epoxy', 'composite'),
  ...of('metal', 'tread', 'grating', 'plate', 'iron', 'brushed', 'corrugated', 'rivets'),
  ...of('soil', 'soil', 'lawn', 'moss', 'sand'),
  ...of('flesh', 'flesh'),
};
function of(stuff: Stuff, ...names: SurfaceName[]): Partial<Record<SurfaceName, Stuff>> {
  return Object.fromEntries(names.map((n) => [n, stuff]));
}

/** Edge of a column of triangles, seen from above (metres) */
const COL = 0.75;

/** Lines of sight side by side (metres to the side and up), and how many must be shut before the view is */
const EYES = [[0, 0], [0.2, 0.05], [-0.2, 0.05], [0.05, 0.22], [-0.05, -0.22]];
const EYES_SHUT = 4;

interface Part {
  pos: ArrayLike<number>;
  idx: ArrayLike<number>;
  tint: ArrayLike<number>;
  surf: ArrayLike<number>;
  glass: boolean;
  box: THREE.Box3;
  /** Triangles by column, made the first time somebody shoots here */
  cols: { nx: number; nz: number; first: Uint32Array; tris: Uint32Array } | null;
}

/**
 * The scenery exactly as it is drawn. Collisions use boxes and the plane of a wall, which is right for walking and
 * wrong for a bullet: its hole would hang in the air in front of a chair, or be lost behind the panelling. This finds
 * the triangle that a short piece of a shot really meets, what it is made of, and its colour.
 */
export class DrawnSurfaces {
  private readonly parts: Part[];

  constructor(meshes: Array<{ mesh: THREE.Mesh; glass: boolean }>, private readonly decks: Partial<Record<string, SurfaceLook>>) {
    this.parts = meshes.map(({ mesh, glass }) => {
      const g = mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      return { pos: g.attributes.position.array, idx: g.index!.array, tint: g.attributes.aTint.array, surf: g.attributes.aSurf.array, glass, box: g.boundingBox!, cols: null };
    });
  }

  /** Sorts one more piece of the scenery within `r` metres, which takes a few milliseconds, before a shot asks for it */
  prepare(at: THREE.Vector3, r: number): void {
    const next = this.parts.find((p) => !p.cols && p.box.distanceToPoint(at) < r);
    if (next) next.cols = sortTriangles(next);
  }

  /** What the deck of a zone is covered with */
  deck(zone: string): Pick<SurfaceTouch, 'stuff' | 'color'> {
    const look = this.decks[zone];
    if (!look) return { stuff: 'metal', color: new THREE.Color(0x7d858a) };
    const [first] = look.colors ?? surfaceColors(look.name);
    return { stuff: DECK[look.name] ?? 'stone', color: new THREE.Color(first ?? 0x8a8478) };
  }

  /** The first thing on the way from `o` along the unit vector `d`, no further than `far` */
  touch(o: THREE.Vector3, d: THREE.Vector3, far: number): SurfaceTouch | null {
    const part = this.search(o, d, far);
    return part && this.describe(part, this.foundTri, o, d, this.foundAt);
  }

  /**
   * How far one can see from `o` along the unit vector `d` before something solid that is wider than a pole, a cable or
   * a lamp stands in the way, `far` if nothing does. One looks through leaves and glass.
   */
  clear(o: THREE.Vector3, d: THREE.Vector3, far: number): number {
    side.set(-d.z, 0, d.x).normalize();
    up.crossVectors(side, d);
    let hits = 0;
    let nearest = far;
    for (let i = 0; i < EYES.length; i++) {
      probe.copy(o).addScaledVector(side, EYES[i][0]).addScaledVector(up, EYES[i][1]);
      const part = this.search(probe, d, far);
      if (part) {
        const stuff = this.stuffOf(part, part.idx[this.foundTri]);
        if (stuff !== 'leaf' && stuff !== 'glass') {
          hits++;
          nearest = Math.min(nearest, this.foundAt);
        }
      }
      if (hits + EYES.length - 1 - i < EYES_SHUT) return far;
    }
    return nearest;
  }

  private foundTri = 0;
  private foundAt = 0;

  private search(o: THREE.Vector3, d: THREE.Vector3, far: number): Part | null {
    let best = far;
    let part: Part | null = null;
    let tri = 0;
    for (const p of this.parts) {
      const [t0, t1] = span(p.box, o, d, best);
      if (t0 > t1) continue;
      const { nx, nz, first, tris } = (p.cols ??= sortTriangles(p));
      // Column by column, as seen from above
      let c = clampInt((o.x + d.x * t0 - p.box.min.x) / COL, nx);
      let r = clampInt((o.z + d.z * t0 - p.box.min.z) / COL, nz);
      const sc = d.x > 0 ? 1 : -1;
      const sr = d.z > 0 ? 1 : -1;
      const next = (at: number, s: number, lo: number, from: number, dir: number): number => (Math.abs(dir) < 1e-9 ? Infinity : (lo + (s > 0 ? at + 1 : at) * COL - from) / dir);
      let tc = next(c, sc, p.box.min.x, o.x, d.x);
      let tr = next(r, sr, p.box.min.z, o.z, d.z);
      const wc = Math.abs(d.x) < 1e-9 ? Infinity : COL / Math.abs(d.x);
      const wr = Math.abs(d.z) < 1e-9 ? Infinity : COL / Math.abs(d.z);
      let t = t0;
      while (t <= Math.min(t1, best) && c >= 0 && r >= 0 && c < nx && r < nz) {
        const k = r * nx + c;
        for (let i = first[k]; i < first[k + 1]; i++) {
          const hit = meet(p, tris[i], o, d, best);
          if (hit < best) {
            best = hit;
            part = p;
            tri = tris[i];
          }
        }
        if (tc < tr) {
          t = tc;
          tc += wc;
          c += sc;
        } else {
          t = tr;
          tr += wr;
          r += sr;
        }
      }
    }
    this.foundTri = tri;
    this.foundAt = best;
    return part;
  }

  private stuffOf(p: Part, corner: number): Stuff {
    const kind = DETAIL_KINDS[p.surf[corner * 4]] ?? 'smooth';
    return p.glass || p.surf[corner * 4 + 3] > 0 ? 'glass' : kind === 'smooth' && p.surf[corner * 4 + 2] > 128 ? 'metal' : STUFF[kind];
  }

  /** Whether a mark of radius `r` lies flat there, or would stick out past the edge of a chair leg */
  fits(t: SurfaceTouch, r: number): boolean {
    if (!t.drawn) return true;
    side.set(t.normal.y, t.normal.z, t.normal.x).cross(t.normal).normalize();
    up.crossVectors(t.normal, side);
    back.copy(t.normal).negate();
    for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
      probe.copy(t.point).addScaledVector(t.normal, 0.05).addScaledVector(side, a).addScaledVector(up, b);
      if (!this.touch(probe, back, 0.08)) return false;
    }
    return true;
  }

  private describe(p: Part, tri: number, o: THREE.Vector3, d: THREE.Vector3, distance: number): SurfaceTouch {
    const [a, b, c] = [p.idx[tri], p.idx[tri + 1], p.idx[tri + 2]];
    va.fromArray(p.pos as number[], a * 3);
    vb.fromArray(p.pos as number[], b * 3).sub(va);
    vc.fromArray(p.pos as number[], c * 3).sub(va);
    const normal = new THREE.Vector3().crossVectors(vb, vc).normalize();
    if (normal.dot(d) > 0) normal.negate();
    // Kept as square roots, see `MeshData.tint`
    const lin = (k: number): number => (p.tint[a * 4 + k] / 255) ** 2;
    return { point: o.clone().addScaledVector(d, distance), normal, distance, stuff: this.stuffOf(p, a), color: new THREE.Color(lin(0), lin(1), lin(2)), drawn: true };
  }
}

const side = new THREE.Vector3();
const up = new THREE.Vector3();
const back = new THREE.Vector3();
const probe = new THREE.Vector3();
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vc = new THREE.Vector3();

const clampInt = (v: number, n: number): number => Math.min(n - 1, Math.max(0, Math.floor(v)));

/** Where a ray enters and leaves a box; enters after it leaves when it misses */
function span(b: THREE.Box3, o: THREE.Vector3, d: THREE.Vector3, far: number): [number, number] {
  let t0 = 0;
  let t1 = far;
  for (const k of ['x', 'y', 'z'] as const) {
    if (Math.abs(d[k]) < 1e-9) {
      if (o[k] < b.min[k] || o[k] > b.max[k]) return [1, 0];
      continue;
    }
    const a = (b.min[k] - o[k]) / d[k];
    const c = (b.max[k] - o[k]) / d[k];
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
  }
  return [t0, t1];
}

function sortTriangles(p: Part): NonNullable<Part['cols']> {
  const { pos, idx, box } = p;
  const nx = Math.max(1, Math.ceil((box.max.x - box.min.x) / COL));
  const nz = Math.max(1, Math.ceil((box.max.z - box.min.z) / COL));
  const first = new Uint32Array(nx * nz + 1);
  const each = (cb: (cell: number, tri: number) => void): void => {
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
      const c0 = clampInt((Math.min(pos[a], pos[b], pos[c]) - box.min.x) / COL, nx);
      const c1 = clampInt((Math.max(pos[a], pos[b], pos[c]) - box.min.x) / COL, nx);
      const r0 = clampInt((Math.min(pos[a + 2], pos[b + 2], pos[c + 2]) - box.min.z) / COL, nz);
      const r1 = clampInt((Math.max(pos[a + 2], pos[b + 2], pos[c + 2]) - box.min.z) / COL, nz);
      for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) cb(r * nx + q, t);
    }
  };
  each((k) => first[k + 1]++);
  for (let i = 0; i < nx * nz; i++) first[i + 1] += first[i];
  const at = first.slice();
  const tris = new Uint32Array(first[nx * nz]);
  each((k, t) => (tris[at[k]++] = t));
  return { nx, nz, first, tris };
}

/** Distance to a triangle from either side, or Infinity */
function meet(p: Part, tri: number, o: THREE.Vector3, d: THREE.Vector3, far: number): number {
  const { pos, idx } = p;
  const a = idx[tri] * 3;
  const b = idx[tri + 1] * 3;
  const c = idx[tri + 2] * 3;
  const [ax, ay, az] = [pos[a], pos[a + 1], pos[a + 2]];
  const e1x = pos[b] - ax;
  const e1y = pos[b + 1] - ay;
  const e1z = pos[b + 2] - az;
  const e2x = pos[c] - ax;
  const e2y = pos[c + 1] - ay;
  const e2z = pos[c + 2] - az;
  const px = d.y * e2z - d.z * e2y;
  const py = d.z * e2x - d.x * e2z;
  const pz = d.x * e2y - d.y * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return Infinity;
  const inv = 1 / det;
  const sx = o.x - ax;
  const sy = o.y - ay;
  const sz = o.z - az;
  const u = (sx * px + sy * py + sz * pz) * inv;
  if (u < 0 || u > 1) return Infinity;
  const qx = sy * e1z - sz * e1y;
  const qy = sz * e1x - sx * e1z;
  const qz = sx * e1y - sy * e1x;
  const v = (d.x * qx + d.y * qy + d.z * qz) * inv;
  if (v < 0 || u + v > 1) return Infinity;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t > 0 && t < far ? t : Infinity;
}
