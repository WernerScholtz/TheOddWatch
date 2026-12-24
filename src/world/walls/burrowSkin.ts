import * as THREE from 'three';
import { HIVE } from '../props/hive';
import { mark } from '../props/organic';
import type { Matter } from '../stage/matter';
import { Model, type V3 } from '../stage/model';
import type { Stage } from '../stage/stage';

/**
 * A skin of resin over anything that can be described by a grid: walls, ceilings. Where it runs out it is cut along
 * the line on which its strength reaches zero, so its edge never shows the grid.
 */
export interface SkinPoint {
  p: V3;
  /** Which way is out */
  n: V3;
  /** Strength: there is skin where this is over 0 */
  t: number;
  /** Colour, one factor per channel */
  c: V3;
}

export interface SkinGrid {
  /** Cells either way */
  nu: number;
  nv: number;
  at(i: number, j: number): SkinPoint;
  uv(i: number, j: number): [number, number];
  /** How much of the grid goes into one mesh */
  tile?: [number, number];
  mat?: Matter;
  over: boolean;
  /** Height of the deck near a point, for the map view */
  low(p: V3): number;
}

/** Lays the skin on the stage; returns its triangles */
export function laySkin(stage: Stage, g: SkinGrid): number {
  const { nu, nv } = g;
  const W = nu + 1;
  const pos = new Float32Array(W * (nv + 1) * 3);
  const out = new Float32Array(W * (nv + 1) * 3);
  const col = new Float32Array(W * (nv + 1) * 3);
  const str = new Float32Array(W * (nv + 1));
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const k = j * W + i;
      const q = g.at(i, j);
      pos.set(q.p, k * 3);
      out.set(q.n, k * 3);
      col.set(q.c, k * 3);
      str[k] = q.t;
    }
  }
  const nor = new Float32Array(pos.length);
  const [a, b, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const P = (v: THREE.Vector3, k: number, l: number): THREE.Vector3 => v.set(pos[k * 3] - pos[l * 3], pos[k * 3 + 1] - pos[l * 3 + 1], pos[k * 3 + 2] - pos[l * 3 + 2]);
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const k = j * W + i;
      P(a, j * W + Math.min(nu, i + 1), j * W + Math.max(0, i - 1));
      P(b, Math.min(nv, j + 1) * W + i, Math.max(0, j - 1) * W + i);
      n.crossVectors(a, b);
      if (n.lengthSq() < 1e-12) n.set(out[k * 3], out[k * 3 + 1], out[k * 3 + 2]);
      n.normalize();
      if (n.x * out[k * 3] + n.y * out[k * 3 + 1] + n.z * out[k * 3 + 2] < 0) n.negate();
      nor.set([n.x, n.y, n.z], k * 3);
    }
  }

  let triangles = 0;
  const [tu, tv] = g.tile ?? [24, 16];
  for (let j0 = 0; j0 < nv; j0 += tv) {
    for (let i0 = 0; i0 < nu; i0 += tu) {
      const [i1, j1] = [Math.min(nu, i0 + tu), Math.min(nv, j0 + tv)];
      const mid = ((j0 + j1) >> 1) * W + ((i0 + i1) >> 1);
      const o: V3 = [pos[mid * 3], pos[mid * 3 + 1], pos[mid * 3 + 2]];
      const vp: number[] = [];
      const vn: number[] = [];
      const vt: number[] = [];
      const vc: number[] = [];
      const idx: number[] = [];
      const made = new Map<number, number>();
      const vertex = (k: number, l: number, t: number, side: number): number => {
        const key = k * 3 + side;
        const had = made.get(key);
        if (had !== undefined) return had;
        for (let c = 0; c < 3; c++) vp.push(pos[k * 3 + c] + (pos[l * 3 + c] - pos[k * 3 + c]) * t - o[c]);
        for (let c = 0; c < 3; c++) vn.push(nor[k * 3 + c] + (nor[l * 3 + c] - nor[k * 3 + c]) * t);
        for (let c = 0; c < 3; c++) vc.push(col[k * 3 + c] + (col[l * 3 + c] - col[k * 3 + c]) * t);
        const [ua, ub] = [g.uv(k % W, Math.floor(k / W)), g.uv(l % W, Math.floor(l / W))];
        vt.push(ua[0] + (ub[0] - ua[0]) * t, ua[1] + (ub[1] - ua[1]) * t);
        made.set(key, vp.length / 3 - 1);
        return vp.length / 3 - 1;
      };
      for (let j = j0; j < j1; j++) {
        for (let i = i0; i < i1; i++) {
          const ring = [j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i];
          const poly: number[] = [];
          for (let q = 0; q < 4; q++) {
            const [k, l] = [ring[q], ring[(q + 1) % 4]];
            if (str[k] > 0) poly.push(vertex(k, k, 0, 0));
            if (str[k] > 0 !== str[l] > 0) {
              const [x, y] = k < l ? [k, l] : [l, k];
              poly.push(vertex(x, y, str[x] / (str[x] - str[y]), y - x === 1 ? 1 : 2));
            }
          }
          for (let q = 2; q < poly.length; q++) {
            const t = [poly[0], poly[q - 1], poly[q]];
            // Turned to where its points look
            a.set(vp[t[1] * 3] - vp[t[0] * 3], vp[t[1] * 3 + 1] - vp[t[0] * 3 + 1], vp[t[1] * 3 + 2] - vp[t[0] * 3 + 2]);
            b.set(vp[t[2] * 3] - vp[t[0] * 3], vp[t[2] * 3 + 1] - vp[t[0] * 3 + 1], vp[t[2] * 3 + 2] - vp[t[0] * 3 + 2]);
            n.crossVectors(a, b);
            const s = t.reduce((sum, v) => sum + n.x * vn[v * 3] + n.y * vn[v * 3 + 1] + n.z * vn[v * 3 + 2], 0);
            idx.push(t[0], ...(s >= 0 ? [t[1], t[2]] : [t[2], t[1]]));
          }
        }
      }
      if (idx.length === 0) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(vn, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(vt, 2));
      geo.setIndex(idx);
      const m = new Model();
      const from = mark(m).solid;
      m.geo(geo, g.mat ?? HIVE.resin);
      const { tint } = m.parts.solid;
      for (let v = 0; v < vc.length / 3; v++) for (let c = 0; c < 3; c++) tint[(from + v) * 4 + c] = Math.min(255, tint[(from + v) * 4 + c] * Math.sqrt(Math.max(0, vc[v * 3 + c])));
      stage.stamp(m, new THREE.Matrix4().makeTranslation(...o), { solid: false, low: g.low(o), room: -1, over: g.over });
      triangles += idx.length / 3;
    }
  }
  return triangles;
}

/** Colour of resin: `high` 0..1 from the hollows to the crests, `thin` 0..1 where light gets through, `warm` stains */
export const resinTone = (high: number, thin: number, warm: number): V3 => {
  const k = 0.07 + 1.6 * high * high + 0.25 * high;
  return [k + thin * 0.8 + warm * 0.5, k + thin * 0.42 + warm * 0.36, k + thin * 0.22 + warm * 0.28];
};

/** Pose with X along the wall, Y up and Z out of it */
export const wallPose = (x: number, y: number, z: number, nx: number, nz: number, roll = 0, tip = 0): THREE.Matrix4 =>
  new THREE.Matrix4()
    .makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz))
    .multiply(new THREE.Matrix4().makeRotationZ(roll))
    .multiply(new THREE.Matrix4().makeRotationX(tip))
    .setPosition(x, y, z);
