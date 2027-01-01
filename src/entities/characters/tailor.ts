import * as THREE from 'three';
import { GunKit } from '../weaponKit';

/**
 * Sews a body together. Everything is drawn once in metres round the joints of the body as it stands at rest, and ends
 * up in one skinned mesh per material: soft parts are tubes through rings that belong to one joint or are shared by two,
 * so a sleeve bends at the elbow, and hard parts come out of the same parts bin as the guns.
 */

export type Vec = [number, number, number];

export interface Ring {
  /** The joint it hangs on, and its middle in metres from there */
  on: THREE.Object3D;
  at: Vec;
  /** Half its width across, and half its depth */
  w: number;
  d?: number;
  /** A second joint that pulls at it, and how much (0 to 1) */
  also?: [THREE.Object3D, number];
  /** 2 is an ellipse, more is boxier */
  sq?: number;
  /** Darker or lighter than the cloth */
  tint?: number;
}

export interface LoftLook {
  /** Corners round the tube */
  seg?: number;
  /** Steps from one ring to the next */
  steps?: number;
  /** Rounds off the start and the end: how far the dome sticks out, in metres. 0 is a flat lid in the shade, as inside a cuff. */
  start?: number;
  end?: number;
  /** Where the seam goes: the direction the tube counts from, sideways to its run */
  across?: Vec;
  /** Metres to push the surface out: `a` goes 0 to 1 round the tube (0 = across, 0.25 = its other axis), `s` along it */
  shape?: (a: number, s: number) => number;
  /** Extra shade by the same coordinates */
  shade?: (a: number, s: number) => number;
  /** Turns the pattern of the fabric a quarter */
  turn?: boolean;
}

interface Pile {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  joints: number[];
  weights: number[];
  index: number[];
}

const v = (a: Vec): THREE.Vector3 => new THREE.Vector3(...a);
const WHITE = new THREE.Color(1, 1, 1);

/** Smooth value through a row of numbers */
function spline(p: number[], i: number, t: number): number {
  const a = p[Math.max(0, i - 1)];
  const b = p[i];
  const c = p[Math.min(p.length - 1, i + 1)];
  const d = p[Math.min(p.length - 1, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

export class Tailor {
  private readonly joints: THREE.Object3D[] = [];
  private readonly rest: THREE.Matrix4[] = [];
  private readonly piles = new Map<THREE.Material, Pile>();
  private readonly toRoot: THREE.Matrix4;
  /** Stock paint and metal, copied: a material on skinned and on plain meshes would switch shaders every frame */
  private readonly own = new Map<THREE.Material, THREE.Material>();

  /** `root` carries the joints in their rest pose; nothing may be turned yet */
  constructor(private readonly root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    this.toRoot = root.matrixWorld.clone().invert();
  }

  private joint(o: THREE.Object3D): number {
    let i = this.joints.indexOf(o);
    if (i < 0) {
      i = this.joints.push(o) - 1;
      this.rest.push(new THREE.Matrix4().multiplyMatrices(this.toRoot, o.matrixWorld));
    }
    return i;
  }

  /** Where a joint is at rest, in metres from the root */
  place(o: THREE.Object3D): THREE.Vector3 {
    return new THREE.Vector3().setFromMatrixPosition(this.rest[this.joint(o)]);
  }

  private pile(mat: THREE.Material): Pile {
    let p = this.piles.get(mat);
    if (!p) this.piles.set(mat, (p = { position: [], normal: [], uv: [], color: [], joints: [], weights: [], index: [] }));
    return p;
  }

  // ------------------------------------------------------------------ soft parts

  loft(mat: THREE.Material, rings: Ring[], look: LoftLook = {}): void {
    const seg = look.seg ?? 24;
    const steps = look.steps ?? 4;
    const tile = (mat.userData.tile as number | undefined) ?? 0.4;
    const mid = rings.map((r) => this.place(r.on).add(v(r.at)));
    const row = (f: (r: Ring) => number): number[] => rings.map(f);
    const [xs, ys, zs] = [mid.map((m) => m.x), mid.map((m) => m.y), mid.map((m) => m.z)];
    const [ws, ds] = [row((r) => r.w), row((r) => r.d ?? r.w)];
    const [sqs, tints] = [row((r) => r.sq ?? 2), row((r) => r.tint ?? 1)];

    interface Cut {
      c: THREE.Vector3;
      w: number;
      d: number;
      sq: number;
      tint: number;
      pull: Map<number, number>;
      s: number;
      flat?: boolean;
    }
    const cuts: Cut[] = [];
    const pullOf = (r: Ring): Map<number, number> => {
      const m = new Map<number, number>();
      const k = r.also ? r.also[1] : 0;
      m.set(this.joint(r.on), 1 - k);
      if (r.also) m.set(this.joint(r.also[0]), (m.get(this.joint(r.also[0])) ?? 0) + k);
      return m;
    };
    const pulls = rings.map(pullOf);
    const blend = (a: Map<number, number>, b: Map<number, number>, t: number): Map<number, number> => {
      const m = new Map<number, number>();
      for (const [j, k] of a) m.set(j, (m.get(j) ?? 0) + k * (1 - t));
      for (const [j, k] of b) m.set(j, (m.get(j) ?? 0) + k * t);
      return m;
    };
    const last = rings.length - 1;
    for (let i = 0; i < last; i++) {
      for (let n = 0; n < steps + (i === last - 1 ? 1 : 0); n++) {
        const t = n / steps;
        cuts.push({
          c: new THREE.Vector3(spline(xs, i, t), spline(ys, i, t), spline(zs, i, t)),
          w: Math.max(0.0005, spline(ws, i, t)),
          d: Math.max(0.0005, spline(ds, i, t)),
          sq: sqs[i] + (sqs[i + 1] - sqs[i]) * t,
          tint: tints[i] + (tints[i + 1] - tints[i]) * t,
          pull: blend(pulls[i], pulls[i + 1], t),
          s: (i + t) / last,
        });
      }
    }
    // Domes run the tube on into itself
    const dome = (at: Cut, way: THREE.Vector3, high: number): Cut[] => {
      const n = 4;
      return Array.from({ length: n }, (_, i) => {
        const a = ((i + 1) / n) * Math.PI * 0.5;
        const k = Math.max(0.02, Math.cos(a));
        return { ...at, c: at.c.clone().addScaledVector(way, Math.sin(a) * high), w: at.w * k, d: at.d * k, sq: 2 + (at.sq - 2) * k };
      });
    };
    if (look.end) cuts.push(...dome(cuts[cuts.length - 1], cuts[cuts.length - 1].c.clone().sub(cuts[cuts.length - 2].c).normalize(), look.end));
    if (look.start) cuts.unshift(...dome(cuts[0], cuts[0].c.clone().sub(cuts[1].c).normalize(), look.start).reverse());

    const side = v(look.across ?? [1, 0, 0]);
    const points: THREE.Vector3[][] = [];
    const along: number[] = [];
    const ways: THREE.Vector3[] = [];
    let run = 0;
    let girth = 0;
    cuts.forEach((c, i) => {
      if (i) run += c.c.distanceTo(cuts[i - 1].c);
      along.push(run);
      girth += Math.PI * (c.w + c.d);
      const t = cuts[Math.min(cuts.length - 1, i + 1)].c.clone().sub(cuts[Math.max(0, i - 1)].c).normalize();
      ways.push(t);
      const x = side.clone().addScaledVector(t, -side.dot(t)).normalize();
      const z = new THREE.Vector3().crossVectors(x, t);
      const line: THREE.Vector3[] = [];
      for (let k = 0; k <= seg; k++) {
        const a = k / seg;
        const cos = Math.cos(a * Math.PI * 2);
        const sin = Math.sin(a * Math.PI * 2);
        const r = 1 / Math.pow(Math.pow(Math.abs(cos), c.sq) + Math.pow(Math.abs(sin), c.sq), 1 / c.sq);
        const px = cos * r * c.w;
        const pz = sin * r * c.d;
        const out = look.shape ? look.shape(a % 1, c.s) / Math.max(1e-4, Math.hypot(px, pz)) : 0;
        line.push(c.c.clone().addScaledVector(x, px * (1 + out)).addScaledVector(z, pz * (1 + out)));
      }
      points.push(line);
    });
    const around = Math.max(1, Math.round(girth / cuts.length / tile));

    const p = this.pile(mat);
    const base = p.position.length / 3;
    const du = new THREE.Vector3();
    const dv = new THREE.Vector3();
    const put = (at: THREE.Vector3, n: THREE.Vector3, tu: number, tv: number, tint: number, pull: Map<number, number>): void => {
      p.position.push(at.x, at.y, at.z);
      p.normal.push(n.x, n.y, n.z);
      if (look.turn) p.uv.push(tv, tu);
      else p.uv.push(tu, tv);
      p.color.push(tint, tint, tint);
      const list = [...pull].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = list.reduce((m, x) => m + x[1], 0) || 1;
      for (let k = 0; k < 4; k++) {
        p.joints.push(list[k]?.[0] ?? 0);
        p.weights.push((list[k]?.[1] ?? 0) / sum);
      }
    };
    for (let i = 0; i < cuts.length; i++) {
      for (let k = 0; k <= seg; k++) {
        const a = k / seg;
        du.subVectors(points[i][(k + 1) % seg], points[i][(k - 1 + seg) % seg]);
        dv.subVectors(points[Math.min(cuts.length - 1, i + 1)][k], points[Math.max(0, i - 1)][k]);
        const n = new THREE.Vector3().crossVectors(du, dv).normalize();
        const shade = look.shade ? look.shade(a % 1, cuts[i].s) : 1;
        put(points[i][k], n, a * around, along[i] / tile, cuts[i].tint * shade, cuts[i].pull);
      }
    }
    // Which way round the tube faces out
    const facing = new THREE.Vector3().subVectors(points[0][0], cuts[0].c);
    const probe = new THREE.Vector3().crossVectors(
      du.subVectors(points[0][1], points[0][seg - 1]),
      dv.subVectors(points[1][0], points[0][0])
    );
    const out = probe.dot(facing) >= 0;
    if (!out) for (let i = base * 3; i < p.normal.length; i++) p.normal[i] *= -1;
    const w = seg + 1;
    for (let i = 0; i < cuts.length - 1; i++) {
      for (let k = 0; k < seg; k++) {
        const a = base + i * w + k;
        if (out) p.index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
        else p.index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    }
    const lid = (i: number, way: THREE.Vector3): void => {
      const c = cuts[i];
      const first = p.position.length / 3;
      put(c.c, way, 0, 0, c.tint * 0.3, c.pull);
      for (let k = 0; k <= seg; k++) put(points[i][k], way, (points[i][k].x - c.c.x) / tile, (points[i][k].z - c.c.z + points[i][k].y - c.c.y) / tile, c.tint * 0.5, c.pull);
      const turned = new THREE.Vector3().crossVectors(points[i][0].clone().sub(c.c), points[i][1].clone().sub(c.c)).dot(way) > 0;
      for (let k = 0; k < seg; k++) p.index.push(...(turned ? [first, first + 1 + k, first + 2 + k] : [first, first + 2 + k, first + 1 + k]));
    };
    if (look.start === 0) lid(0, ways[0].clone().negate());
    if (look.end === 0) lid(cuts.length - 1, ways[ways.length - 1]);
  }

  // ------------------------------------------------------------------ hard parts

  /** A shape on one joint; `at` is in metres from it */
  add(mat: THREE.Material, geo: THREE.BufferGeometry, on: THREE.Object3D, at: THREE.Matrix4 | Vec = [0, 0, 0], tint: number | THREE.Color = 1): void {
    const g = geo.clone();
    if (at instanceof THREE.Matrix4) g.applyMatrix4(at);
    else g.translate(...at);
    const from = this.place(on);
    const p = this.pile(mat);
    const base = p.position.length / 3;
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const col = tint instanceof THREE.Color ? tint : WHITE.clone().multiplyScalar(tint);
    const j = this.joint(on);
    for (let i = 0; i < pos.count; i++) {
      p.position.push(pos.getX(i) + from.x, pos.getY(i) + from.y, pos.getZ(i) + from.z);
      p.normal.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      p.uv.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
      p.color.push(col.r, col.g, col.b);
      p.joints.push(j, 0, 0, 0);
      p.weights.push(1, 0, 0, 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) p.index.push(base + g.index.getX(i));
    else for (let i = 0; i < pos.count; i++) p.index.push(base + i);
    g.dispose();
  }

  /** Whatever the parts bin makes, bolted to one joint */
  hard(on: THREE.Object3D, build: (kit: GunKit) => void, at: THREE.Matrix4 | null = null): void {
    const kit = new GunKit();
    build(kit);
    kit.group.updateMatrixWorld(true);
    kit.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      let mat = m.material as THREE.Material;
      if (kit.isStock(mat)) {
        if (!this.own.has(mat)) this.own.set(mat, mat.clone());
        mat = this.own.get(mat)!;
      }
      this.add(mat, m.geometry, on, at ? new THREE.Matrix4().multiplyMatrices(at, m.matrixWorld) : m.matrixWorld);
      m.geometry.dispose();
    });
  }

  // ------------------------------------------------------------------ the finished body

  /** One skinned mesh per material, on `root`. Joints may move from here on. */
  finish(): THREE.SkinnedMesh[] {
    const bones = this.joints as unknown as THREE.Bone[];
    const skeleton = new THREE.Skeleton(bones, this.rest.map((m) => m.clone().invert()));
    const out: THREE.SkinnedMesh[] = [];
    for (const [mat, p] of this.piles) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p.position, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(p.normal, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      if ((mat as THREE.MeshStandardMaterial).vertexColors) g.setAttribute('color', new THREE.Float32BufferAttribute(p.color, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(p.joints, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(p.weights, 4));
      g.setIndex(p.index);
      const mesh = new THREE.SkinnedMesh(g, mat);
      mesh.name = mat.name === 'badge' ? 'badge' : 'body';
      mesh.frustumCulled = false;
      mesh.castShadow = !mat.transparent;
      mesh.receiveShadow = !mat.transparent;
      mesh.raycast = () => {};
      this.root.add(mesh);
      mesh.bind(skeleton, new THREE.Matrix4());
      out.push(mesh);
    }
    this.piles.clear();
    return out;
  }
}
