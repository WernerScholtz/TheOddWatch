import * as THREE from 'three';
import { clamp01, makeRng, mix, smoothstep } from './noise';
import { freshHold, freshLook, Pelt, type Hold, type Look } from './pelt';

/** Everything on a body that has a direction to it: legs, claws, plates, fins, eyes, hair */

export type Holder = (t: number, out: Hold, p: THREE.Vector3) => void;

export const heldBy = (bone: number): Holder => (_t, out) => {
  out.i[0] = bone;
  out.w[0] = 1;
  out.w[1] = out.w[2] = out.w[3] = 0;
};

/** Bones one after the other: `at[i]` is where bone i begins. `soft` is how wide a joint bends. */
export function heldAlong(bones: number[], at: number[], soft: number | number[]): Holder {
  return (t, out) => {
    let k = 0;
    while (k < bones.length - 1 && t > at[k + 1]) k++;
    // A joint behind and a joint ahead, whichever is nearer
    const s = (i: number): number => (Array.isArray(soft) ? soft[Math.min(i, soft.length - 1)] : soft);
    const back = k > 0 ? 0.5 - 0.5 * smoothstep(0, s(k - 1), t - at[k]) : 0;
    const on = k < bones.length - 1 ? 0.5 - 0.5 * smoothstep(0, s(k), at[k + 1] - t) : 0;
    out.i[0] = bones[k];
    out.i[1] = k > 0 ? bones[k - 1] : 0;
    out.i[2] = k < bones.length - 1 ? bones[k + 1] : 0;
    out.i[3] = 0;
    out.w[1] = back;
    out.w[2] = on;
    out.w[0] = 1 - back - on;
    out.w[3] = 0;
  };
}

/** Between two bones */
export function pair(out: Hold, a: number, b: number, k: number): void {
  out.i[0] = a;
  out.i[1] = b;
  out.i[2] = out.i[3] = 0;
  out.w[0] = 1 - k;
  out.w[1] = k;
  out.w[2] = out.w[3] = 0;
}

/** Between two holds: the four bones that matter most */
export function blend(out: Hold, a: Hold, b: Hold, k: number): void {
  const all = [...a.i.map((n, c) => [n, a.w[c] * (1 - k)]), ...b.i.map((n, c) => [n, b.w[c] * k])].sort((x, y) => y[1] - x[1]).slice(0, 4);
  const sum = all.reduce((t, c) => t + c[1], 0) || 1;
  for (let c = 0; c < 4; c++) {
    out.i[c] = all[c][0];
    out.w[c] = all[c][1] / sum;
  }
}

/** Evenly spread bones that stand on a curve: between two of them their turns run into each other, so nothing shows a joint */
export function heldEvenly(bones: number[]): Holder {
  return (t, out) => {
    const x = clamp01(t) * (bones.length - 1);
    const k = Math.min(bones.length - 2, Math.floor(x));
    pair(out, bones[k], bones[k + 1], smoothstep(0, 1, x - k));
  };
}

/** What a skin of its own has in common */
export interface Cloth {
  a: number;
  b?: number;
  bump?: number;
  /** Tiles of texture in a metre, along and round */
  tile: number | [number, number];
  /** How much light the rest of the body leaves for a point */
  open?: (p: THREE.Vector3, n: THREE.Vector3) => number;
}

export interface Sweep extends Omit<Cloth, 'a'> {
  /** The first of its two textures. What has an inside and an outside can have one for each; they meet along its rim. */
  a: number | ((t: number, a: number) => number);
  path: THREE.Vector3[];
  rings: number;
  sides: number;
  /** Half the width and half the height at t (0 to 1). A third number is the half height of the underside. */
  size: (t: number) => number | [number, number] | [number, number, number];
  /** Which way is up for the cross-section */
  up?: THREE.Vector3 | ((t: number) => THREE.Vector3);
  /** Multiplies the radius at t and angle (0 to 1: 0 is the right side, 0.25 the top) */
  shape?: (t: number, a: number) => number;
  /** Moves a finished point: for folds, curls and waves */
  bend?: (p: THREE.Vector3, t: number, a: number) => void;
  hold: number | Holder;
  paint: (l: Look, t: number, a: number, p: THREE.Vector3, n: THREE.Vector3) => void;
  /** Stretches of t that need more rings: t -> t */
  pace?: (t: number) => number;
  /** Closes the first end as well */
  shut?: boolean;
  /** For the far version: every so many rings and sides */
  thin?: [number, number];
  /** Of no use from far away */
  closeOnly?: boolean;
}

const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();

/** A tube, horn, blade or plate along a curve. It always comes to an end at t = 1. */
export function sweep(pelt: Pelt, o: Sweep): { first: number; index: number } {
  const { rings, sides } = o;
  const curve = o.path.length > 2 ? new THREE.CatmullRomCurve3(o.path, false, 'centripetal') : new THREE.LineCurve3(o.path[0], o.path[1]);
  const long = curve.getLength();
  const row = sides + 1;
  const P: THREE.Vector3[] = [];
  const T: number[] = [];
  const tan = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();
  const top = new THREE.Vector3();
  const c = new THREE.Vector3();
  const was = new THREE.Vector3();
  let wide = 0;
  for (let i = 0; i <= rings; i++) {
    const t = o.pace ? o.pace(i / rings) : i / rings;
    T.push(t);
    curve.getPointAt(clamp01(t), c);
    curve.getTangentAt(clamp01(t), tan);
    if (typeof o.up === 'function') up.copy(o.up(t));
    else if (o.up) up.copy(o.up);
    else if (i > 0) up.copy(was);
    else if (Math.abs(tan.y) > 0.9) up.set(0, 0, 1);
    top.copy(up).addScaledVector(tan, -up.dot(tan)).normalize();
    was.copy(top);
    side.crossVectors(tan, top);
    const s = o.size(t);
    const w = typeof s === 'number' ? s : s[0];
    const hi = typeof s === 'number' ? s : s[1];
    const lo = typeof s === 'number' ? s : (s[2] ?? s[1]);
    wide = Math.max(wide, (w + (hi + lo) / 2) * Math.PI);
    for (let j = 0; j <= sides; j++) {
      const a = (j % sides) / sides;
      const th = a * Math.PI * 2;
      const r = o.shape ? o.shape(t, a) : 1;
      const x = Math.cos(th) * w * r;
      const y = Math.sin(th) * (th < Math.PI ? hi : lo) * r;
      const p = new THREE.Vector3().copy(c).addScaledVector(side, -x).addScaledVector(top, y);
      o.bend?.(p, t, a);
      P.push(p);
    }
  }
  // Normals of the grid, joined at the seam
  const N = P.map(() => new THREE.Vector3());
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = P[i * row + j];
      const b = P[i * row + j + 1];
      const d = P[(i + 1) * row + j];
      const e = P[(i + 1) * row + j + 1];
      e1.subVectors(e, a);
      e2.subVectors(d, b);
      e1.cross(e2);
      for (const k of [i * row + j, i * row + ((j + 1) % sides), (i + 1) * row + j, (i + 1) * row + ((j + 1) % sides)]) N[k].add(e1);
    }
  }
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j < sides; j++) {
      const n = N[i * row + j];
      if (n.lengthSq() < 1e-16) n.copy(curve.getTangentAt(clamp01(T[i]), e1));
      n.normalize();
    }
    N[i * row + sides].copy(N[i * row]);
  }
  const [tu, tv] = typeof o.tile === 'number' ? [o.tile, o.tile] : o.tile;
  const round = Math.max(1, Math.round(wide * tv));
  const look = freshLook();
  const plain = freshLook();
  const hold = freshHold();
  const holder = typeof o.hold === 'number' ? heldBy(o.hold) : o.hold;
  const first = pelt.count;
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j <= sides; j++) {
      const k = i * row + j;
      Object.assign(look, plain);
      o.paint(look, T[i], j / sides, P[k], N[k]);
      holder(T[i], hold, P[k]);
      const layer = typeof o.a === 'number' ? o.a : o.a(T[i], j / sides);
      pelt.add(P[k], N[k], look, o.open ? 0.15 + 0.85 * o.open(P[k], N[k]) : 1, T[i] * long * tu, (j / sides) * round, 0, true, layer, o.b ?? layer, o.bump ?? 1, hold);
    }
  }
  const index = pelt.near.length;
  const list = (out: number[], si: number, sj: number): void => {
    for (let i = 0; i < rings; i += si) {
      const i2 = Math.min(rings, i + si);
      for (let j = 0; j < sides; j += sj) {
        const j2 = Math.min(sides, j + sj);
        const a = first + i * row + j;
        const b = first + i * row + j2;
        const d = first + i2 * row + j;
        const e = first + i2 * row + j2;
        out.push(a, b, e, a, e, d);
      }
    }
    for (const [i, on] of [[rings, true], [0, Boolean(o.shut)]] as Array<[number, boolean]>) {
      if (!on) continue;
      for (let j = sj; j < sides - 1; j += sj) {
        const a = first + i * row;
        const b = first + i * row + j;
        const d = first + i * row + Math.min(sides - 1, j + sj);
        if (i) out.push(a, b, d);
        else out.push(a, d, b);
      }
    }
  };
  list(pelt.near, 1, 1);
  if (!o.closeOnly) {
    const [si, sj] = o.thin ?? [2, 2];
    list(pelt.far, si, sj);
  }
  return { first, index };
}

export interface Sheet extends Cloth {
  nu: number;
  nv: number;
  at: (u: number, v: number, out: THREE.Vector3) => void;
  thick: number;
  hold: (u: number, v: number, out: Hold, p: THREE.Vector3) => void;
  /** `back` is true for the side that `at` turns away (u across v is the front) */
  paint: (l: Look, u: number, v: number, p: THREE.Vector3, n: THREE.Vector3, back: boolean) => void;
  thin?: [number, number];
  /** Its two edges meet, like a bell or a bag */
  round?: boolean;
  /** Only the front of it */
  front?: boolean;
}

/** A fin, a web or any other skin that is seen from both sides. What waves in it waves the same way on both. */
export function sheet(pelt: Pelt, o: Sheet): void {
  const { nu, nv } = o;
  const row = nv + 1;
  const P: THREE.Vector3[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const p = new THREE.Vector3();
    o.at(i / nu, j / nv, p);
    P.push(p);
  }
  const N = P.map((_, k) => {
    const i = Math.floor(k / row);
    const j = k % row;
    e1.subVectors(P[Math.min(nu, i + 1) * row + j], P[Math.max(0, i - 1) * row + j]);
    const j1 = o.round ? (j + 1 > nv ? 1 : j + 1) : Math.min(nv, j + 1);
    const j0 = o.round ? (j - 1 < 0 ? nv - 1 : j - 1) : Math.max(0, j - 1);
    e2.subVectors(P[i * row + j1], P[i * row + j0]);
    // At a pole all points of a row are one
    if (e2.lengthSq() < 1e-12) {
      const near = i === 0 ? 1 : nu - 1;
      e2.subVectors(P[near * row + j1], P[near * row + j0]);
    }
    const n = new THREE.Vector3().crossVectors(e1, e2);
    return n.lengthSq() < 1e-16 ? n.set(0, 1, 0) : n.normalize();
  });
  const look = freshLook();
  const plain = freshLook();
  const hold = freshHold();
  const [tu, tv] = typeof o.tile === 'number' ? [o.tile, o.tile] : o.tile;
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (const back of o.front ? [false] : [false, true]) {
    const first = pelt.count;
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const k = i * row + j;
        n.copy(N[k]);
        if (back) n.negate();
        p.copy(P[k]).addScaledVector(n, o.thick / 2);
        Object.assign(look, plain);
        o.paint(look, i / nu, j / nv, p, n, back);
        if (back) {
          look.wave = -look.wave;
          look.swell = -look.swell;
        }
        o.hold(i / nu, j / nv, hold, p);
        pelt.add(p, n, look, o.open ? 0.15 + 0.85 * o.open(p, n) : 1, (i / nu) * tu, (j / nv) * tv, 0, true, o.a, o.b ?? o.a, o.bump ?? 1, hold);
      }
    }
    const list = (out: number[], si: number, sj: number): void => {
      for (let i = 0; i < nu; i += si) {
        const i2 = Math.min(nu, i + si);
        for (let j = 0; j < nv; j += sj) {
          const j2 = Math.min(nv, j + sj);
          const a = first + i * row + j;
          const b = first + i * row + j2;
          const d = first + i2 * row + j;
          const e = first + i2 * row + j2;
          if (back) out.push(a, e, d, a, b, e);
          else out.push(a, d, e, a, e, b);
        }
      }
    };
    list(pelt.near, 1, 1);
    const [si, sj] = o.thin ?? [2, 2];
    list(pelt.far, si, sj);
  }
}

export interface Orb extends Cloth {
  at: THREE.Vector3;
  /** Half its size along its own x, y and z (z is where it looks) */
  r: [number, number, number];
  /** Where it looks */
  to: THREE.Vector3;
  up?: THREE.Vector3;
  rings: number;
  sides: number;
  /** 0 is the middle of the front, 1 the back */
  span?: number;
  hold: number | Holder;
  /** u and v across its face, from the middle */
  paint: (l: Look, u: number, v: number, back: number, n: THREE.Vector3) => void;
  closeOnly?: boolean;
}

/** An eye, or any round thing that looks somewhere: rings round the axis it looks along */
export function orb(pelt: Pelt, o: Orb): void {
  const z = o.to.clone().normalize();
  const x = new THREE.Vector3().crossVectors(o.up ?? new THREE.Vector3(0, 1, 0), z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const first = pelt.count;
  const look = freshLook();
  const plain = freshLook();
  const hold = freshHold();
  const holder = typeof o.hold === 'number' ? heldBy(o.hold) : o.hold;
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const row = o.sides + 1;
  const tile = typeof o.tile === 'number' ? o.tile : o.tile[0];
  for (let i = 0; i <= o.rings; i++) {
    const back = (i / o.rings) * (o.span ?? 1);
    // Rings lie closer together round the middle, where the pupil is
    const phi = Math.pow(back, 1.15) * Math.PI;
    for (let j = 0; j <= o.sides; j++) {
      const a = ((j % o.sides) / o.sides) * Math.PI * 2;
      const u = Math.sin(phi) * Math.cos(a);
      const v = Math.sin(phi) * Math.sin(a);
      const w = Math.cos(phi);
      p.copy(o.at).addScaledVector(x, u * o.r[0]).addScaledVector(y, v * o.r[1]).addScaledVector(z, w * o.r[2]);
      n.set(0, 0, 0).addScaledVector(x, u / o.r[0]).addScaledVector(y, v / o.r[1]).addScaledVector(z, w / o.r[2]).normalize();
      Object.assign(look, plain);
      o.paint(look, u, v, back, n);
      holder(back, hold, p);
      pelt.add(p, n, look, o.open ? 0.15 + 0.85 * o.open(p, n) : 1, u * o.r[0] * tile, v * o.r[1] * tile, 0, true, o.a, o.b ?? o.a, o.bump ?? 1, hold);
    }
  }
  const list = (out: number[], si: number, sj: number): void => {
    for (let i = 0; i < o.rings; i += si) {
      const i2 = Math.min(o.rings, i + si);
      for (let j = 0; j < o.sides; j += sj) {
        const j2 = Math.min(o.sides, j + sj);
        const a = first + i * row + j;
        const b = first + i * row + j2;
        const d = first + i2 * row + j;
        const e = first + i2 * row + j2;
        if (i > 0) out.push(a, e, b);
        out.push(a, d, e);
      }
    }
  };
  list(pelt.near, 1, 1);
  if (!o.closeOnly) list(pelt.far, 2, 2);
}

export interface Hair {
  /** Which triangles of the pelt it grows on: from and to in its near list */
  from: number;
  to: number;
  count: number;
  seed: number;
  /** Joints of one lock of hair: 1 is straight, 2 bends once. The shader splits every lock into strands. */
  segs?: number;
  /** 0 or less: nothing grows here */
  len: (p: THREE.Vector3, n: THREE.Vector3) => number;
  width: number;
  /** How much it stands up rather than lies along the comb */
  lift: number | ((p: THREE.Vector3, n: THREE.Vector3) => number);
  mess: number;
  /** Which way it is combed */
  comb: (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Vector3) => void;
  col: (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void;
  curl?: number;
  /** Starts under the skin */
  bury?: number;
  /** How easily the wind takes it */
  loose?: number;
  /** Of every so many one is also seen from far away, and that one is wider */
  far?: number;
  /** How much darker the root is than the tip */
  root?: number;
  open?: (p: THREE.Vector3, n: THREE.Vector3) => number;
}

/** Grows hair on a part of `skin` and puts it into `coat`. Each hair moves with the skin it stands on. */
export function grow(coat: Pelt, skin: Pelt, o: Hair): void {
  const rng = makeRng(o.seed);
  const segs = o.segs ?? 2;
  const tris = (o.to - o.from) / 3;
  const areas = new Float64Array(tris);
  const { pos, nor, near } = skin;
  let all = 0;
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let t = 0; t < tris; t++) {
    const [i, j, k] = [near[o.from + t * 3] * 3, near[o.from + t * 3 + 1] * 3, near[o.from + t * 3 + 2] * 3];
    // Bald places do not count
    p.set((pos[i] + pos[j] + pos[k]) / 3, (pos[i + 1] + pos[j + 1] + pos[k + 1]) / 3, (pos[i + 2] + pos[j + 2] + pos[k + 2]) / 3);
    n.set(nor[i] + nor[j] + nor[k], nor[i + 1] + nor[j + 1] + nor[k + 1], nor[i + 2] + nor[j + 2] + nor[k + 2]).normalize();
    A.fromArray(pos, i);
    B.fromArray(pos, j).sub(A);
    C.fromArray(pos, k).sub(A);
    if (o.len(p, n) > 0.002) all += B.cross(C).length();
    areas[t] = all;
  }
  if (!all) return;
  const comb = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const X = new THREE.Vector3();
  const q = new THREE.Vector3();
  const nn = new THREE.Vector3();
  const color = new THREE.Color();
  const look = freshLook();
  const hold = freshHold();
  const every = o.far ?? 3;
  for (let tries = 0, built = 0; tries < o.count * 3 && built < o.count; tries++) {
    const r = rng() * all;
    let lo = 0;
    let hi = tris - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (areas[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    let u = rng();
    let v = rng();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const w = 1 - u - v;
    const at = o.from + lo * 3;
    const i0 = near[at];
    const i1 = near[at + 1];
    const i2 = near[at + 2];
    for (let c = 0; c < 3; c++) {
      p.setComponent(c, pos[i0 * 3 + c] * w + pos[i1 * 3 + c] * u + pos[i2 * 3 + c] * v);
      n.setComponent(c, nor[i0 * 3 + c] * w + nor[i1 * 3 + c] * u + nor[i2 * 3 + c] * v);
    }
    n.normalize();
    const base = o.len(p, n);
    if (base <= 0.002) continue;
    const host = w > u && w > v ? i0 : u > v ? i1 : i2;
    for (let c = 0; c < 4; c++) {
      hold.i[c] = skin.boneI[host * 4 + c];
      hold.w[c] = skin.boneW[host * 4 + c];
    }
    const len = base * (0.7 + 0.6 * rng());
    o.comb(p, n, comb);
    const lift = typeof o.lift === 'function' ? o.lift(p, n) : o.lift;
    Y.copy(n).multiplyScalar(lift).add(comb).add(X.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(o.mess));
    if (Y.lengthSq() < 1e-5) Y.copy(n);
    Y.normalize();
    // Never into the skin
    const into = Y.dot(n);
    if (into < 0.08) Y.addScaledVector(n, 0.08 - into).normalize();
    Z.copy(comb).addScaledVector(Y, -comb.dot(Y));
    if (Z.lengthSq() < 1e-4) Z.set(0.3, -1, 0.2).addScaledVector(Y, -Z.dot(Y));
    Z.normalize();
    X.crossVectors(Y, Z).normalize();
    if (Z.dot(n) < 0) X.negate();
    o.col(p, n, color);
    const open = o.open ? 0.2 + 0.8 * o.open(p, n) : 0.2 + 0.8 * skin.tint[host * 4 + 3];
    const wide = built % every === 0;
    const half = o.width * 0.5 * (0.7 + 0.6 * rng()) * (wide ? 1.3 : 1);
    const light = 0.74 + 0.48 * rng();
    const curl = o.curl ?? 0.34;
    const bury = -(o.bury ?? 0.005);
    const phase = rng() * 6.28;
    const loose = (o.loose ?? 1) * len;
    const first = coat.count;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const along = s === segs ? 0.86 * len : bury + t * (1 - 0.16 * t) * (len - bury);
      const droop = curl * t * t * len;
      // It grows out of the skin in the colour of the skin
      const k = mix(o.root ?? 0.3, 1.04, Math.pow(t, 0.84)) * light;
      const own = Math.pow(t, 0.6);
      nn.copy(n).multiplyScalar(0.85).addScaledVector(Y, 0.15).normalize();
      look.r = mix(skin.tint[host * 4] * (0.4 + (o.root ?? 0.3)), color.r * k, own);
      look.g = mix(skin.tint[host * 4 + 1] * (0.4 + (o.root ?? 0.3)), color.g * k, own);
      look.b = mix(skin.tint[host * 4 + 2] * (0.4 + (o.root ?? 0.3)), color.b * k, own);
      look.swell = t * t * loose;
      look.phase = phase;
      const wd = half * (1 - t * t * 0.35);
      for (const sign of [-1, 1]) {
        q.copy(p).addScaledVector(Y, along).addScaledVector(Z, droop).addScaledVector(X, wd * sign);
        addHair(coat, q, nn, look, open, hold, sign, t);
      }
    }
    for (let s = 0; s < segs; s++) {
      const a = first + s * 2;
      coat.near.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      if (wide) coat.far.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    built++;
  }
}

/** Hair has no texture and no gloss of its own, so it carries less */
function addHair(coat: Pelt, p: THREE.Vector3, n: THREE.Vector3, l: Look, ao: number, hold: Hold, across: number, along: number): void {
  coat.pos.push(p.x, p.y, p.z);
  coat.nor.push(n.x, n.y, n.z);
  coat.tint.push(clamp01(l.r), clamp01(l.g), clamp01(l.b), ao);
  coat.live.push(l.swell, l.phase, across, along);
  coat.boneI.push(...hold.i);
  coat.boneW.push(...hold.w);
}

/** Runs a piece of work and tells which triangles it made, for the hair that grows on them */
export function grown(pelt: Pelt, work: () => void): { from: number; to: number } {
  const from = pelt.near.length;
  work();
  return { from, to: pelt.near.length };
}
