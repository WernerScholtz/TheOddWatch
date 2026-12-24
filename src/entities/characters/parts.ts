import * as THREE from 'three';
import type { LegJoints } from '../patchGait';
import type { Arm } from './gunner';
import type { Ring, Tailor, Vec } from './tailor';

/** Hands, boots, straps and prints: the pieces more than one body needs */

/**
 * A gloved hand closed round a handle. The handle runs along the z axis of the wrist through `fist` (mirrored for the
 * right hand); `r` is the thickness of a finger.
 */
export function glove(t: Tailor, mat: THREE.Material, arm: Arm, fist: Vec, look: { r?: number; fingers?: number; long?: number; tint?: number } = {}): void {
  const s = arm.side;
  const w = arm.wrist;
  const r = look.r ?? 0.0125;
  const n = look.fingers ?? 4;
  const tint = look.tint ?? 1;
  const pitch = (r * 2 * 0.9 * 4) / n;
  const wide = (pitch * n) / 2;
  const cx = -s * Math.abs(fist[0]);
  const cy = fist[1];
  const long = look.long ?? 1;
  // Palm, from the wrist to the knuckles
  t.loft(
    mat,
    [
      { on: w, at: [0, 0.02, 0], w: r * 2.1, d: wide * 0.62, tint },
      { on: w, at: [0, -0.015, 0.001], w: r * 2.1, d: wide * 0.72, tint },
      { on: w, at: [s * r * 0.3, -0.05, 0.002], w: r * 2, d: wide * 1.02, sq: 2.6, tint },
      { on: w, at: [s * r * 0.5, cy * 0.86, 0], w: r * 1.5, d: wide * 1.02, sq: 2.6, tint: tint * 0.95 },
    ],
    { seg: 16, steps: 3, start: 0.006, end: 0.008 }
  );
  const rx = Math.abs(fist[0]) + r * 0.7;
  const ry = 0.04 * long;
  for (let i = 0; i < n; i++) {
    const z = ((n - 1) / 2 - i) * pitch;
    const small = i === n - 1 && n > 3 ? 0.88 : 1;
    const rings: Ring[] = [0.42, 0.05, -0.32, -0.66, -1.0, -1.26].map((a, k) => ({
      on: w,
      at: [cx + s * Math.cos(a * Math.PI) * rx, cy + Math.sin(a * Math.PI) * ry * small, z] as Vec,
      // Thicker over the knuckles
      w: r * (k === 1 ? 1.16 : k === 3 ? 1.06 : k === 5 ? 0.86 : 1) * small,
      tint: tint * (k === 1 ? 1.08 : 1 - k * 0.03),
    }));
    t.loft(mat, rings, { seg: 10, steps: 3, start: r * 0.5, end: r * 0.8, across: [0, 0, 1] });
  }
  t.loft(
    mat,
    [
      { on: w, at: [-s * r * 0.4, -0.022, wide * 0.62], w: r * 1.35, tint },
      { on: w, at: [-s * r * 2, cy * 0.62, wide * 1.12], w: r * 1.25, tint },
      { on: w, at: [cx * 1.5, cy * 0.92, wide * 1.12], w: r * 1.08, tint },
      { on: w, at: [cx * 2.1, cy * 1.2, wide * 0.95], w: r * 0.92, tint: tint * 1.05 },
    ],
    { seg: 10, steps: 3, start: r * 0.6, end: r * 0.8 }
  );
}

/** A flat strap laid through points; `lie` is the way its width runs */
export function strap(t: Tailor, mat: THREE.Material, pts: Array<{ on: THREE.Object3D; at: Vec; also?: [THREE.Object3D, number] }>, half: number, thick: number, lie: Vec = [1, 0, 0], tint = 1): void {
  t.loft(mat, pts.map((p) => ({ ...p, w: half, d: thick, sq: 5, tint })), { seg: 12, steps: 4, start: 0, end: 0, across: lie, turn: true });
}

/** A band round an oval waist, thigh or head */
export function band(rx: number, rz: number, height: number, thick: number, seg = 36): THREE.BufferGeometry {
  const h = height / 2;
  const b = Math.min(0.004, thick * 0.4);
  const g = new THREE.LatheGeometry(
    [
      [0, -h], [thick - b, -h], [thick, -h + b], [thick, h - b], [thick - b, h], [0, h],
    ].map(([r, y]) => new THREE.Vector2(1 + r / rx, y)),
    seg
  );
  g.scale(rx, 1, rz);
  g.computeVertexNormals();
  return g;
}

export interface BootLook {
  leather: THREE.Material;
  sole: THREE.Material;
  /** Half width and half length of the sole, and how far under the ankle and ahead of it its middle is */
  halfW: number;
  halfL: number;
  drop: number;
  ahead: number;
  /** Height of the shaft over the ankle */
  shaft: number;
  tint?: number;
  /** Steel cap over the toes */
  cap?: THREE.Material;
}

/** A work boot with a heel, a welt and a shaft that folds at the ankle */
export function workBoot(t: Tailor, leg: LegJoints, b: BootLook): void {
  const { ankle, knee } = leg;
  const w = b.halfW;
  const l = b.halfL;
  const y0 = -b.drop;
  const z = (k: number): number => b.ahead + k * l;
  const tint = b.tint ?? 1;
  const outline = (grow: number): THREE.Shape => {
    const s = new THREE.Shape();
    const side = leg.side;
    // Slightly turned in, like a real last
    const p = (x: number, k: number): [number, number] => [x * w * grow - side * k * w * 0.1, -(b.ahead + k * l * (0.985 + 0.015 * grow))];
    s.moveTo(...p(0.62, -0.98));
    s.bezierCurveTo(...p(0.95, -0.95), ...p(0.78, -0.3), ...p(0.84, 0.05));
    s.bezierCurveTo(...p(1.05, 0.42), ...p(0.98, 0.98), ...p(0.12, 1));
    s.bezierCurveTo(...p(-0.8, 0.98), ...p(-1.02, 0.4), ...p(-0.84, 0.02));
    s.bezierCurveTo(...p(-0.78, -0.3), ...p(-0.95, -0.95), ...p(-0.62, -0.98));
    s.closePath();
    return s;
  };
  const slab = (shape: THREE.Shape, y: number, h: number, bevel: number): THREE.BufferGeometry => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, y + bevel, 0);
    return g;
  };
  t.add(b.sole, slab(outline(1.06), y0, 0.02, 0.004), ankle);
  t.add(b.leather, slab(outline(1.09), y0 + 0.019, 0.008, 0.003), ankle, [0, 0, 0], tint * 0.75);
  // Lugs and a heel block give the sole a broken edge
  const lug = new THREE.BoxGeometry(w * 2.1, 0.012, l * 0.09);
  for (let i = 0; i < 6; i++) t.add(b.sole, lug, ankle, [0, y0 + 0.006, z(0.05 + i * 0.16)]);
  t.loft(
    b.leather,
    [
      { on: ankle, at: [0, y0 + 0.05, z(-0.9)], w: w * 0.66, d: 0.026, tint: tint * 0.85 },
      { on: ankle, at: [0, y0 + 0.062, z(-0.62)], w: w * 0.78, d: 0.042, tint },
      { on: ankle, at: [0, y0 + 0.064, z(-0.2)], w: w * 0.8, d: 0.046, tint },
      { on: ankle, at: [0, y0 + 0.056, z(0.18)], w: w * 0.84, d: 0.038, tint },
      { on: ankle, at: [0, y0 + 0.047, z(0.52)], w: w * 0.92, d: 0.03, tint: tint * 1.05 },
      { on: ankle, at: [0, y0 + 0.042, z(0.82)], w: w * 0.78, d: 0.025, tint: tint * 1.1 },
    ],
    { seg: 20, steps: 3, start: 0.016, end: 0.022, across: [1, 0, 0] }
  );
  if (b.cap) {
    t.loft(
      b.cap,
      [
        { on: ankle, at: [0, y0 + 0.049, z(0.5)], w: w * 0.99, d: 0.033 },
        { on: ankle, at: [0, y0 + 0.044, z(0.84)], w: w * 0.84, d: 0.028 },
      ],
      { seg: 20, steps: 3, end: 0.024 }
    );
  }
  const crease = (a: number, s: number): number => -Math.pow(Math.max(0, Math.sin(s * Math.PI * 7)), 3) * 0.004 * (0.5 + 0.5 * Math.cos((a - 0.25) * Math.PI * 2));
  t.loft(
    b.leather,
    [
      { on: ankle, at: [0, y0 + 0.055, b.ahead - l * 0.36], w: w * 0.8, d: 0.056, tint: tint * 0.9 },
      { on: ankle, at: [0, 0.012, -0.002], w: w * 0.86, d: 0.058, also: [knee, 0.45], tint: tint * 0.9 },
      { on: ankle, at: [0, 0.06, 0.008], w: w * 0.9, d: 0.058, also: [knee, 0.85], tint },
      { on: ankle, at: [0, b.shaft * 0.7, 0.02], w: w * 1.02, d: 0.062, also: [knee, 1], tint },
      { on: ankle, at: [0, b.shaft, 0.03], w: w * 1.12, d: 0.068, also: [knee, 1], tint: tint * 1.05 },
      { on: ankle, at: [0, b.shaft + 0.012, 0.03], w: w * 1.06, d: 0.063, also: [knee, 1], tint: tint * 0.6 },
    ],
    { seg: 20, steps: 4, shape: crease }
  );
  // Laces over the tongue
  const lace = new THREE.CapsuleGeometry(0.0034, w * 0.75, 3, 6);
  lace.rotateZ(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const k = i / 4;
    const m = new THREE.Matrix4().makeRotationZ(i % 2 ? 0.16 : -0.16).setPosition(0, y0 + 0.098 + k * 0.062, z(0.18) - k * 0.052);
    t.add(b.sole, lace, ankle, m, 1.6);
  }
}

/** Something painted on: draws on a small canvas and returns a material for a patch of skin just over the surface */
export function painted(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rough = 0.6): THREE.MeshStandardMaterial {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: rough, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

/**
 * A sheet given as a function of two numbers from 0 to 1, with `thick` metres of body behind it if it is a plate.
 * The first runs to the left as seen from the front of it, the second down.
 */
export function sheet(at: (u: number, w: number) => Vec, nu: number, nw: number, thick = 0): THREE.BufferGeometry {
  const make = (inward: number, flip: boolean): { p: number[]; n: number[]; uv: number[]; i: number[] } => {
    const o = { p: [] as number[], n: [] as number[], uv: [] as number[], i: [] as number[] };
    const e = 1e-3;
    for (let b = 0; b <= nw; b++) {
      for (let a = 0; a <= nu; a++) {
        const u = a / nu;
        const w = b / nw;
        const p = new THREE.Vector3(...at(u, w));
        const du = new THREE.Vector3(...at(Math.min(1, u + e), w)).sub(new THREE.Vector3(...at(Math.max(0, u - e), w)));
        const dw = new THREE.Vector3(...at(u, Math.min(1, w + e))).sub(new THREE.Vector3(...at(u, Math.max(0, w - e))));
        const n = dw.cross(du).normalize();
        p.addScaledVector(n, -inward);
        o.p.push(p.x, p.y, p.z);
        o.n.push(n.x * (flip ? -1 : 1), n.y * (flip ? -1 : 1), n.z * (flip ? -1 : 1));
        o.uv.push(u, 1 - w);
      }
    }
    for (let b = 0; b < nw; b++) {
      for (let a = 0; a < nu; a++) {
        const k = b * (nu + 1) + a;
        const q = [k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2];
        o.i.push(...(flip ? [q[0], q[2], q[1], q[3], q[5], q[4]] : q));
      }
    }
    return o;
  };
  const parts = thick > 0 ? [make(0, false), make(thick, true)] : [make(0, false)];
  const g = new THREE.BufferGeometry();
  const all = { p: [] as number[], n: [] as number[], uv: [] as number[], i: [] as number[] };
  for (const o of parts) {
    const base = all.p.length / 3;
    all.p.push(...o.p);
    all.n.push(...o.n);
    all.uv.push(...o.uv);
    all.i.push(...o.i.map((x) => x + base));
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(all.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(all.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(all.uv, 2));
  g.setIndex(all.i);
  return g;
}

/** A patch bent round the y axis, facing +z */
export function curved(width: number, height: number, radius: number): THREE.BufferGeometry {
  const a = width / radius;
  const g = new THREE.CylinderGeometry(radius, radius, height, 16, 1, true, -a / 2, a);
  g.translate(0, 0, -radius);
  return g;
}

export const euler = (x: number, y: number, z: number, at: Vec = [0, 0, 0]): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)).setPosition(...at);
