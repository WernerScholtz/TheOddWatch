import * as THREE from 'three';

/** Deterministic random numbers, so every visit to a sector looks the same */
export function seededRandom(seed: number): () => number {
  let s = (Math.imul(seed + 1, 48271) >>> 0) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export const placeAt = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)
  );

interface Batch {
  pos: number[];
  nor: number[];
  uv: number[];
  col: number[];
  idx: number[];
}

/**
 * Kit-bashing: stamps thousands of small static shapes into a few merged, vertex-coloured
 * meshes, one per material and map chunk.
 */
export class Kit<M extends string> {
  private readonly batches = new Map<string, Batch>();
  private readonly nm = new THREE.Matrix3();
  private readonly c = new THREE.Color();

  constructor(private readonly chunk = 48) {}

  add(mat: M, geo: THREE.BufferGeometry, m: THREE.Matrix4, color: THREE.ColorRepresentation = 0xffffff, dim = 1): void {
    const e = m.elements;
    const key = `${mat}|${Math.floor(e[12] / this.chunk)},${Math.floor(e[14] / this.chunk)}`;
    let b = this.batches.get(key);
    if (!b) this.batches.set(key, (b = { pos: [], nor: [], uv: [], col: [], idx: [] }));
    const base = b.pos.length / 3;
    const p = geo.getAttribute('position');
    const n = geo.getAttribute('normal');
    const u = geo.getAttribute('uv');
    this.nm.getNormalMatrix(m);
    const k = this.nm.elements;
    this.c.set(color).multiplyScalar(dim);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      b.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const nx = n.getX(i);
      const ny = n.getY(i);
      const nz = n.getZ(i);
      const ax = k[0] * nx + k[3] * ny + k[6] * nz;
      const ay = k[1] * nx + k[4] * ny + k[7] * nz;
      const az = k[2] * nx + k[5] * ny + k[8] * nz;
      const l = Math.hypot(ax, ay, az) || 1;
      b.nor.push(ax / l, ay / l, az / l);
      b.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      b.col.push(this.c.r, this.c.g, this.c.b);
    }
    const flip = m.determinant() < 0;
    const index = geo.getIndex();
    const count = index ? index.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const i0 = base + (index ? index.getX(i) : i);
      const i1 = base + (index ? index.getX(i + 1) : i + 1);
      const i2 = base + (index ? index.getX(i + 2) : i + 2);
      if (flip) b.idx.push(i0, i2, i1);
      else b.idx.push(i0, i1, i2);
    }
  }

  build(
    materials: Record<M, THREE.Material>,
    parent: THREE.Object3D,
    track: (g: THREE.BufferGeometry) => void,
    opts: { castShadow?: M[]; receiveShadow?: boolean } = {}
  ): void {
    for (const [key, b] of this.batches) {
      const mat = key.slice(0, key.indexOf('|')) as M;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geo.setIndex(b.idx);
      geo.computeBoundingSphere();
      track(geo);
      const mesh = new THREE.Mesh(geo, materials[mat]);
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = opts.receiveShadow ?? true;
      mesh.castShadow = opts.castShadow?.includes(mat) ?? false;
      parent.add(mesh);
    }
    this.batches.clear();
  }
}

/** Sagging cable or tapering tendril through the given points */
export function tubeThrough(points: THREE.Vector3[], r0: number, r1 = r0, segments = 12, sides = 6): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, segments, 1, sides, false);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, c);
    const r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
    }
  }
  return geo;
}
