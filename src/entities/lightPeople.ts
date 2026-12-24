import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * People as an old camera remembers them: a few thousand points of light on a body that is hardly there. A figure is
 * one set of rigid parts on thirteen joints; the poses in `POSES` are angles and nothing else, and a figure always
 * glides from the one it has to the one it is asked for. Three draws each: the depth of the body, so that nobody sees
 * the far arm through the chest, its rim, and the points.
 */

// ---------------------------------------------------------------- what somebody looks like

export interface Build {
  /** Metres from the floor to the crown */
  tall: number;
  /** 1 is ordinary */
  wide?: number;
  hair?: 'short' | 'bun' | 'long' | 'curls' | 'mop' | 'none';
  hat?: 'cap' | 'captain' | 'chef' | 'kerchief' | 'straw';
  skirt?: boolean;
  /** Down to the knee, for people who are important or cold */
  coat?: boolean;
  scarf?: boolean;
  gloves?: boolean;
  boots?: boolean;
  veil?: boolean;
  /** M-08, when his paint was new */
  robot?: boolean;
  /** The one colour everybody knew them by: hat, scarf, gloves or boots */
  tint: number;
  held?: Held;
  /** Not somebody but something */
  thing?: 'ball' | 'pins' | 'ladder';
}
export type Held = 'cup' | 'thermos' | 'trumpet' | 'broom' | 'board' | 'rocket' | 'star' | 'paper' | 'case' | 'flowers' | 'gnome' | 'ladle' | 'mould' | 'bass' | 'pencil';

const enum Bone {
  Hips,
  Chest,
  Head,
  ArmL,
  ForeL,
  ArmR,
  ForeR,
  ThighL,
  ShinL,
  ThighR,
  ShinR,
  Hand,
  Floor,
}
const BONES = 13;

interface Frame {
  thigh: number;
  shin: number;
  hipX: number;
  waist: number;
  shoulderX: number;
  shoulderY: number;
  upper: number;
  fore: number;
  neck: number;
}
const frameOf = (b: Build): Frame => {
  const k = b.tall / 1.74;
  const w = b.wide ?? 1;
  if (b.robot) return { thigh: 0.17, shin: 0.2, hipX: 0.15, waist: 0.12, shoulderX: 0.3, shoulderY: 0.3, upper: 0.2, fore: 0.2, neck: 0.5 };
  // Children are mostly head
  const child = b.tall < 1.35 ? 0.9 : 1;
  return { thigh: 0.43 * k * child, shin: 0.45 * k * child, hipX: 0.095 * k * w, waist: 0.1 * k, shoulderX: 0.185 * k * w, shoulderY: 0.36 * k, upper: 0.28 * k, fore: 0.25 * k, neck: 0.46 * k };
};

/** Rings of [y, half width, half depth, forward], joined into a skin and closed at both ends */
function loft(rings: ReadonlyArray<readonly [number, number, number, number?]>, sides = 14, x = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const index: number[] = [];
  for (const [y, rx, rz, z = 0] of rings) for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    pos.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz);
  }
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < sides; i++) {
    const [a, b] = [r * sides + i, r * sides + ((i + 1) % sides)];
    index.push(a, a + sides, b, b, a + sides, b + sides);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // Which way is out depends on whether the rings go up or down
  if (rings[0][0] > rings[rings.length - 1][0]) {
    index.reverse();
    geo.setIndex(index);
    geo.computeVertexNormals();
  }
  return geo;
}
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z);
const rod = (a: [number, number, number], b: [number, number, number], r: number): THREE.BufferGeometry => {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const g = new THREE.CylinderGeometry(r, r, from.distanceTo(to), 8, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
};
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** `accent`: 0 the light everybody is made of, 1 their own colour */
type Part = [bone: Bone, accent: number, geo: THREE.BufferGeometry];

/** What lies in the right hand, in the frame of the hand: -Y is where the fingers point */
function heldParts(what: Held): Part[] {
  const H = Bone.Hand;
  switch (what) {
    case 'cup':
      return [[H, 1, loft([[-0.03, 0.03, 0.03], [0.06, 0.038, 0.038], [0.062, 0.03, 0.03]]).rotateX(Math.PI / 2).translate(0, -0.05, 0.05)]];
    case 'thermos':
      return [[H, 1, loft([[-0.1, 0.04, 0.04], [0.1, 0.04, 0.04], [0.12, 0.028, 0.028], [0.17, 0.028, 0.028]]).rotateX(Math.PI / 2).translate(0, -0.05, 0.05)]];
    case 'trumpet':
      return [[H, 1, loft([[-0.3, 0.012, 0.012], [0.1, 0.014, 0.014], [0.2, 0.03, 0.03], [0.26, 0.07, 0.07]]).rotateX(-PI / 2 - 0.5).translate(0, -0.05, 0)], [H, 1, box(0.03, 0.1, 0.18, 0, -0.08, -0.04).rotateX(0.5)]];
    case 'broom':
      return [[H, 0, rod([0, 0.24, 0.35], [0, -0.55, -0.68], 0.014)], [H, 1, box(0.36, 0.07, 0.12).rotateX(0.65).translate(0, -0.58, -0.71)]];
    case 'board':
      return [[H, 1, box(0.23, 0.012, 0.31, -0.06, -0.08, 0.02).rotateX(0.5)]];
    case 'rocket':
      return [[H, 1, loft([[-0.12, 0.03, 0.03], [0.04, 0.036, 0.036], [0.13, 0.004, 0.004]]).rotateX(Math.PI / 2).translate(0, -0.08, 0.05)]];
    case 'star':
      return [[H, 1, new THREE.OctahedronGeometry(0.07).scale(1, 1, 0.4).translate(0, -0.12, 0)], [H, 0, rod([0, -0.12, 0], [0, -0.5, 0], 0.003)]];
    case 'paper':
      return [[H, 1, box(0.24, 0.3, 0.004, 0, -0.14, 0.03)]];
    case 'case':
      return [[H, 1, box(0.16, 0.34, 0.5, 0, -0.27, 0)], [H, 0, rod([0, -0.08, -0.07], [0, -0.08, 0.07], 0.014)]];
    case 'flowers':
      return [[H, 0, rod([0, -0.05, -0.12], [0, -0.05, 0.1], 0.016)], ...[[-0.05, 0.16], [0.05, 0.17], [0, 0.2], [0.02, 0.13]].map(([x, z], i): Part => [H, 1, ball(0.045, x, -0.05 + (i % 2) * 0.05, z)])];
    case 'gnome':
      return [[H, 0, ball(0.085, 0, -0.1, 0.02, 1, 1.2, 1)], [H, 1, loft([[0, 0.075, 0.075], [0.2, 0.004, 0.004]]).rotateX(Math.PI / 2).translate(0, -0.08, 0.08)]];
    case 'ladle':
      return [[H, 0, rod([0, -0.05, -0.05], [0, -0.05, 0.34], 0.011)], [H, 1, ball(0.055, 0, -0.03, 0.38)]];
    case 'mould':
      return [[H, 1, loft([[0, 0.17, 0.17], [0.05, 0.14, 0.14], [0.2, 0.1, 0.1], [0.26, 0.04, 0.04]]).translate(0.2, -0.12, 0.1)]];
    case 'pencil':
      return [[H, 1, rod([0, -0.05, -0.03], [0, -0.07, 0.1], 0.007)]];
    case 'bass':
      // Stands on the floor in front of whoever leans on it
      return [
        [Bone.Floor, 1, loft([[0.12, 0.05, 0.05], [0.2, 0.26, 0.1], [0.45, 0.3, 0.12], [0.66, 0.19, 0.1], [0.86, 0.23, 0.1], [1.02, 0.12, 0.07], [1.08, 0.03, 0.03], [1.75, 0.022, 0.03], [1.86, 0.03, 0.05]]).rotateX(-0.12).translate(0.2, 0, 0.38)],
      ];
  }
}

function thingParts(what: NonNullable<Build['thing']>): Part[] {
  const F = Bone.Floor;
  if (what === 'ball') return [[F, 1, ball(0.11, 0, 0.11, 0)]];
  if (what === 'pins') {
    const out: Part[] = [];
    for (let row = 0; row < 4; row++) for (let k = 0; k < 4 - row; k++) out.push([F, 0, loft([[0, 0.036, 0.036], [0.19, 0.038, 0.038], [0.26, 0.014, 0.014], [0.34, 0.016, 0.016]], 10).translate((k - (3 - row) / 2) * 0.2, 0, row * 0.42)]);
    return out;
  }
  const rungs = Array.from({ length: 7 }, (_, i): Part => [F, 0, rod([-0.2 + i * 0.012, 0.28 + i * 0.28, 0.42 - i * 0.055], [0.2 - i * 0.012, 0.28 + i * 0.28, 0.42 - i * 0.055], 0.014)]);
  const legs = [-1, 1].flatMap((x): Part[] => [[F, 0, rod([x * 0.24, 0, 0.48], [x * 0.12, 2.25, 0.02], 0.018)], [F, 0, rod([x * 0.24, 0, -0.42], [x * 0.12, 2.25, -0.02], 0.016)]]);
  return [...rungs, ...legs];
}

function bodyParts(b: Build, f: Frame): Part[] {
  const k = b.tall / 1.74;
  const w = b.wide ?? 1;
  const out: Part[] = [];
  const add = (bone: Bone, accent: number, ...geos: THREE.BufferGeometry[]): void => geos.forEach((g) => out.push([bone, accent, g]));
  const sides: Array<[1 | -1, Bone, Bone, Bone, Bone]> = [[1, Bone.ArmL, Bone.ForeL, Bone.ThighL, Bone.ShinL], [-1, Bone.ArmR, Bone.ForeR, Bone.ThighR, Bone.ShinR]];

  if (b.robot) {
    add(Bone.Chest, 0, loft([[-0.16, 0.14, 0.12], [-0.1, 0.23, 0.2], [0.1, 0.28, 0.24], [0.3, 0.25, 0.22], [0.4, 0.16, 0.15], [0.44, 0.08, 0.08]], 20));
    add(Bone.Chest, 1, box(0.24, 0.18, 0.03, 0, 0.12, 0.235));
    add(Bone.Head, 0, loft([[-0.03, 0.08, 0.08], [0.01, 0.24, 0.21], [0.12, 0.31, 0.27], [0.24, 0.29, 0.25], [0.34, 0.19, 0.16], [0.38, 0.03, 0.03]], 22), rod([0, 0.36, 0], [0, 0.52, 0], 0.008));
    add(Bone.Head, 1, ball(0.032, 0, 0.55, 0), ball(0.042, 0.09, 0.15, 0.255), ball(0.042, -0.09, 0.15, 0.255));
    for (const [, arm, fore, thigh, shin] of sides) {
      add(arm, 0, ball(0.085), loft([[0, 0.05, 0.05], [-f.upper, 0.045, 0.045]]));
      add(fore, 0, loft([[0.02, 0.055, 0.055], [-0.1, 0.07, 0.07], [-f.fore, 0.055, 0.055]]), ball(0.06, 0, -f.fore - 0.03, 0));
      add(thigh, 0, loft([[0, 0.055, 0.055], [-f.thigh, 0.05, 0.05]]));
      add(shin, 0, loft([[0.02, 0.055, 0.055], [-0.14, 0.09, 0.1], [-f.shin, 0.1, 0.14, 0.03]]));
    }
    return out;
  }

  const r = (v: number): number => v * k * (0.5 + 0.5 * w);
  // Trunk
  add(Bone.Hips, 0, loft([[-0.1 * k, r(0.1), r(0.09)], [-0.03 * k, r(0.165), r(0.12)], [0.06 * k, r(0.155), r(0.112)], [0.16 * k, r(0.135), r(0.1)]], 18));
  add(Bone.Chest, 0, loft([[-0.04 * k, r(0.132), r(0.1)], [0.1 * k, r(0.15), r(0.112), 0.008], [0.24 * k, r(0.175), r(0.12), 0.012], [0.35 * k, r(0.165), r(0.095)], [0.41 * k, r(0.08), r(0.06)], [0.47 * k, r(0.052), r(0.052)]], 18));
  // Head, with enough of a chin and a nose to have a front
  const s = b.tall < 1.35 ? 1.02 : 1;
  const head = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.scale(s, s, s);
  add(Bone.Head, 0, head(loft([[0, 0.03, 0.03, 0.04], [0.03, 0.055, 0.06, 0.035], [0.08, 0.07, 0.085, 0.018], [0.14, 0.076, 0.096, 0.006], [0.2, 0.066, 0.085], [0.24, 0.035, 0.05, -0.005], [0.25, 0.005, 0.005]], 18)), head(ball(0.014, 0, 0.1, 0.106, 0.8, 1.3, 1)));
  const hair = b.hair ?? 'short';
  if (hair !== 'none') {
    const thick = hair === 'mop' || hair === 'curls' ? 0.024 : 0.012;
    add(Bone.Head, 0, head(loft([[0.08, 0.05, 0.03, -0.07], [0.13, 0.078 + thick, 0.075 + thick, -0.022], [0.2, 0.07 + thick, 0.082 + thick, -0.006], [0.25 + thick * 0.6, 0.036 + thick, 0.045 + thick, -0.006], [0.268 + thick, 0.004, 0.004, -0.006]], 16)));
    if (hair === 'bun') add(Bone.Head, 0, head(ball(0.045, 0, 0.235, -0.085)));
    if (hair === 'long') add(Bone.Head, 0, head(loft([[0.2, 0.07, 0.05, -0.05], [0.08, 0.092, 0.05, -0.066], [-0.06, 0.098, 0.04, -0.078], [-0.2, 0.07, 0.025, -0.1], [-0.24, 0.03, 0.01, -0.1]], 14)));
    if (hair === 'curls') for (let i = 0; i < 11; i++) add(Bone.Head, 0, head(ball(0.034, Math.cos(i * 2.4) * (0.05 + (i % 3) * 0.02), 0.17 + ((i * 5) % 7) * 0.014, -0.02 + Math.sin(i * 2.4) * 0.07)));
    // Slept on, never combed
    if (hair === 'mop') for (let i = 0; i < 26; i++) {
      const [a, up] = [i * 2.4, i / 26];
      add(Bone.Head, 0, head(loft([[0.05, 0.004, 0.004], [0.02, 0.018, 0.014], [-0.03, 0.014, 0.01], [-0.045, 0.004, 0.004]], 6).rotateZ(-0.5 + up * 0.7).rotateY(-a).translate(cos(a) * 0.088 * (1.05 - up * up), 0.15 + up * 0.125, -0.012 + sin(a) * 0.094 * (1.05 - up * up))));
    }
  }
  if (b.hat === 'cap') add(Bone.Head, 1, head(loft([[0.17, 0.088, 0.106, -0.002], [0.24, 0.084, 0.1, -0.004], [0.275, 0.05, 0.06], [0.285, 0.004, 0.004]], 16)), head(loft([[0.176, 0.07, 0.075, 0.09], [0.188, 0.066, 0.07, 0.088]], 14)));
  if (b.hat === 'captain') add(Bone.Head, 1, head(loft([[0.18, 0.09, 0.106], [0.22, 0.092, 0.108], [0.25, 0.125, 0.14], [0.285, 0.115, 0.13], [0.295, 0.01, 0.01]], 18)), head(loft([[0.184, 0.066, 0.06, 0.098], [0.194, 0.062, 0.056, 0.096]], 14)));
  if (b.hat === 'chef') add(Bone.Head, 1, head(loft([[0.17, 0.088, 0.104], [0.26, 0.09, 0.1], [0.29, 0.13, 0.135], [0.37, 0.14, 0.145], [0.42, 0.1, 0.1], [0.43, 0.01, 0.01]], 18)));
  if (b.hat === 'kerchief') add(Bone.Head, 1, head(loft([[0.13, 0.086, 0.098, -0.014], [0.2, 0.084, 0.1, -0.006], [0.25, 0.055, 0.07, -0.006], [0.272, 0.004, 0.004]], 16)), head(ball(0.026, 0, 0.13, -0.12)), head(loft([[0.13, 0.02, 0.008, -0.13], [0.02, 0.03, 0.006, -0.15]], 8)));
  if (b.hat === 'straw') add(Bone.Head, 1, head(loft([[0.19, 0.19, 0.2], [0.2, 0.19, 0.2], [0.205, 0.09, 0.1], [0.28, 0.07, 0.08], [0.29, 0.004, 0.004]], 20)));
  if (b.veil) add(Bone.Head, 1, head(loft([[0.26, 0.06, 0.03, -0.04], [0.1, 0.11, 0.03, -0.1], [-0.2, 0.16, 0.03, -0.16], [-0.46, 0.2, 0.03, -0.22]], 16)));
  if (b.scarf) add(Bone.Chest, 1, loft([[0.38 * k, r(0.075), r(0.07)], [0.41 * k, r(0.098), r(0.092), 0.01], [0.46 * k, r(0.075), r(0.075), 0.01]], 16), loft([[0.42 * k, 0.03, 0.014, 0.1], [0.06 * k, 0.036, 0.01, 0.145]], 8, 0.05));
  if (b.skirt) add(Bone.Hips, b.veil ? 1 : 0, loft([[0.12 * k, r(0.14), r(0.105)], [-0.05 * k, r(0.19), r(0.16)], [-0.4 * k, r(0.27), r(0.25)], [-(b.veil ? 0.8 : 0.5) * k, r(b.veil ? 0.36 : 0.3), r(b.veil ? 0.36 : 0.28)]], 22));
  if (b.coat) add(Bone.Hips, 0, loft([[0.14 * k, r(0.155), r(0.118)], [-0.05 * k, r(0.185), r(0.145)], [-0.42 * k, r(0.22), r(0.19)]], 20));
  for (const [side, arm, fore, thigh, shin] of sides) {
    add(arm, 0, loft([[0.045 * k, r(0.03), r(0.03)], [0.01 * k, r(0.054), r(0.052)], [-0.12 * k, r(0.045), r(0.046)], [-f.upper, r(0.036), r(0.037)], [-f.upper - 0.025, r(0.02), r(0.02)]]));
    add(fore, b.gloves ? 1 : 0, loft([[0.03, r(0.02), r(0.02)], [0, r(0.036), r(0.036)], [-0.1 * k, r(0.036), r(0.034)], [-f.fore, r(b.gloves ? 0.034 : 0.022), r(b.gloves ? 0.038 : 0.026)]]));
    add(fore, b.gloves ? 1 : 0, ball(b.gloves ? 0.05 : 0.036, side * -0.004, -f.fore - 0.045 * k, 0.006, 0.62, 1.25, 1), ball(0.013, side * -0.022, -f.fore - 0.03, 0.03, 1, 1.6, 1));
    add(thigh, 0, loft([[0.05 * k, r(0.05), r(0.05)], [-0.02 * k, r(0.082), r(0.085)], [-0.2 * k, r(0.07), r(0.074)], [-f.thigh, r(0.05), r(0.052)], [-f.thigh - 0.03, r(0.03), r(0.03)]]));
    add(shin, b.boots ? 1 : 0, loft([[0.03, r(0.03), r(0.03)], [0, r(0.048), r(0.05)], [-0.12 * k, r(0.05), r(0.056), -0.01], [-f.shin + 0.08 * k, r(b.boots ? 0.05 : 0.034), r(b.boots ? 0.054 : 0.038)], [-f.shin + 0.02, r(0.036), r(0.05), 0.01]]));
    add(shin, b.boots ? 1 : 0, loft([[0.02, 0.03 * k, 0.05 * k, 0.03 * k], [0.05, 0.042 * k, 0.1 * k, 0.05 * k], [0.075, 0.036 * k, 0.075 * k, 0.03 * k], [0.1, 0.02 * k, 0.03 * k, 0]].map(([y, rx, rz, z]) => [y - f.shin - 0.02, rx, rz, z] as const), 12));
  }
  return out;
}

// ---------------------------------------------------------------- how somebody stands

/** Radians, and metres for `y`. Arms: `up` 0 hangs, 1.57 points ahead, 3.1 at the ceiling; `out` sideways; `in` turns the elbow so that the hands meet */
export interface Pose {
  /** Off the floor, on top of what the legs already do */
  y: number;
  /** Whole body, from the hips */
  bow: number;
  lean: number;
  side: number;
  twist: number;
  nod: number;
  turn: number;
  tilt: number;
  lUp: number;
  lOut: number;
  lBend: number;
  lIn: number;
  rUp: number;
  rOut: number;
  rBend: number;
  rIn: number;
  lHip: number;
  lKnee: number;
  rHip: number;
  rKnee: number;
  apart: number;
}
const REST: Pose = { y: 0, bow: 0, lean: 0, side: 0, twist: 0, nod: 0, turn: 0, tilt: 0, lUp: 0, lOut: 0.1, lBend: 0.22, lIn: 0.1, rUp: 0, rOut: 0.1, rBend: 0.22, rIn: 0.1, lHip: 0, lKnee: 0.04, rHip: 0, rKnee: 0.04, apart: 0.03 };
const KEYS = Object.keys(REST) as Array<keyof Pose>;

const { sin, cos, max, min, PI } = Math;
const SIT = { lHip: 1.5, rHip: 1.5, lKnee: 1.45, rKnee: 1.45, apart: 0.1 };
const smooth = (a: number, b: number, x: number): number => {
  const u = min(1, max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** `t` runs on, `s` counts from when the pose was asked for, `p` is how many steps they have walked */
export const POSES = {
  stand: (t: number) => ({ side: sin(t * 0.5) * 0.02, lean: sin(t * 1.4) * 0.012, twist: sin(t * 0.33) * 0.05 }),
  walk: (_t: number, _s: number, p: number) => {
    const a = sin(p * PI);
    const b = cos(p * PI);
    return { lHip: a * 0.46, rHip: -a * 0.46, lKnee: 0.12 + max(0, b) * 0.85, rKnee: 0.12 + max(0, -b) * 0.85, lUp: -a * 0.42, rUp: a * 0.42, lBend: 0.4, rBend: 0.4, twist: a * 0.09, lean: 0.05, side: b * 0.02 };
  },
  run: (_t: number, _s: number, p: number) => {
    const a = sin(p * PI);
    const b = cos(p * PI);
    return { y: Math.abs(b) * 0.05, lHip: 0.2 + a * 0.85, rHip: 0.2 - a * 0.85, lKnee: 0.35 + max(0, b) * 1.5, rKnee: 0.35 + max(0, -b) * 1.5, lUp: -a * 0.9, rUp: a * 0.9, lBend: 1.4, rBend: 1.4, twist: a * 0.16, lean: 0.24 };
  },
  sit: (t: number) => ({ ...SIT, lUp: 0.55, rUp: 0.55, lBend: 0.85, rBend: 0.85, lIn: 0.3, rIn: 0.3, lean: 0.04 + sin(t * 1.3) * 0.01 }),
  sitDrink: (_t: number, s: number) => ({ ...SIT, ...lift(s % 5), lUp: 0.55, lBend: 0.9, lean: 0.02 }),
  hold: (t: number) => ({ rUp: 0.35, rBend: 1.35, rIn: 0.25, side: sin(t * 0.6) * 0.03, twist: sin(t * 0.4) * 0.07 }),
  drink: (_t: number, s: number) => lift(s % 6),
  toast: (t: number) => ({ rUp: 2.05, rBend: 0.35, rOut: 0.05, nod: -0.22, side: sin(t * 0.7) * 0.02 }),
  wave: (t: number) => ({ rUp: 2.7, rOut: 0.35, rBend: 0.5 + sin(t * 8) * 0.35, nod: -0.06, side: -0.04 }),
  clap: (t: number) => {
    const k = Math.abs(sin(t * 8.5));
    return { lUp: 0.85, rUp: 0.85, lBend: 1.35, rBend: 1.35, lIn: 0.75 - k * 0.35, rIn: 0.75 - k * 0.35, nod: 0.05, side: sin(t * 4.2) * 0.03 };
  },
  cheer: (t: number) => ({ y: max(0, sin(t * 7)) * 0.1, lUp: 2.8, rUp: 2.8, lOut: 0.35, rOut: 0.35, lBend: 0.4, rBend: 0.4, lKnee: 0.3, rKnee: 0.3, lHip: 0.15, rHip: 0.15, nod: -0.2 }),
  talk: (t: number) => ({ rUp: 0.5 + sin(t * 2.3) * 0.22, rBend: 1.25 + sin(t * 3.1) * 0.3, rIn: -0.1 + sin(t * 1.7) * 0.3, lUp: 0.15, lBend: 0.5, nod: sin(t * 2.9) * 0.06, tilt: sin(t * 1.3) * 0.06, twist: sin(t * 1.1) * 0.08 }),
  point: (t: number) => ({ rUp: 1.5, rBend: 0.1, rOut: 0, twist: 0.18, nod: 0.02, side: sin(t) * 0.01 }),
  conduct: (t: number) => ({ rUp: 1.5 + sin(t * 3) * 0.5, rBend: 0.7, lUp: 1.3 + sin(t * 1.5) * 0.35, lBend: 0.8, lOut: 0.35, rOut: 0.3, lean: -0.05, nod: -0.12 }),
  reach: (t: number) => ({ lUp: 2.75, rUp: 2.95, lBend: 0.25, rBend: 0.15 + sin(t * 2.2) * 0.06, lOut: 0.12, rOut: 0.05, nod: -0.55, lean: -0.05 }),
  reachR: (t: number) => ({ rUp: 2.95, rBend: 0.12 + sin(t * 2.2) * 0.06, lUp: 1.2, lBend: 0.9, nod: -0.5, side: 0.08 }),
  hug: (t: number) => ({ lUp: 1.25, rUp: 1.35, lBend: 0.85, rBend: 0.85, lIn: 0.8, rIn: 0.8, lean: 0.16, nod: 0.25, tilt: 0.16, side: sin(t * 1.2) * 0.03 }),
  carry: () => ({ lUp: 0.6, rUp: 0.6, lBend: 1.25, rBend: 1.25, lIn: 0.35, rIn: 0.35, lean: -0.07 }),
  kneel: (t: number) => ({ lHip: 1.45, lKnee: 1.55, rHip: -0.1, rKnee: 1.6, lUp: 0.7, lBend: 0.9, rUp: 0.7, rBend: 0.6, lean: 0.14, nod: 0.1 + sin(t) * 0.02 }),
  crouch: () => ({ lHip: 1.75, rHip: 1.75, lKnee: 2.25, rKnee: 2.25, apart: 0.22, bow: 0.3, lUp: 0.9, rUp: 0.9, lBend: 0.6, rBend: 0.6 }),
  straight: () => ({ lOut: 0.02, rOut: 0.02, lBend: 0.04, rBend: 0.04, lean: -0.05, nod: -0.1, apart: 0, lKnee: 0, rKnee: 0 }),
  bow: () => ({ bow: 0.85, lUp: 0.7, rUp: 0.3, rBend: 1.4, rIn: 0.7, nod: 0.3, lHip: -0.05, rHip: -0.05 }),
  nod: (_t: number, s: number) => ({ nod: 0.3 * max(0, sin(s * 6)) * (s < 1.1 ? 1 : 0) + 0.05 }),
  behind: (t: number) => ({ lUp: -0.45, rUp: -0.45, lBend: 0.75, rBend: 0.75, lIn: 0.9, rIn: 0.9, lean: -0.03, nod: sin(t * 0.4) * 0.03 }),
  write: (t: number) => ({ lUp: 0.7, lBend: 1.35, lIn: 0.5, rUp: 0.75, rBend: 1.3 + sin(t * 9) * 0.05, rIn: 0.55, nod: 0.38 }),
  tape: (t: number) => ({ lUp: 1.6, rUp: 1.65, lBend: 0.65, rBend: 0.65 + sin(t * 3) * 0.05, lIn: 0.12, rIn: 0.12, nod: 0 }),
  touch: () => ({ rUp: 1.5, rBend: 0.35, rIn: 0.1, nod: 0.1 }),
  rail: (t: number) => ({ bow: 0.34, lUp: 1.25, rUp: 1.25, lBend: 0.9, rBend: 0.9, lIn: 0.35, rIn: 0.35, nod: 0.1 + sin(t * 0.5) * 0.05, lHip: -0.3, rHip: -0.3 }),
  trumpet: (t: number) => ({ lUp: 1.28, rUp: 1.22, lBend: 1.5, rBend: 1.42, lIn: 0.55, rIn: 0.45, lean: -0.1 + sin(t * 4.2) * 0.05, nod: -0.05, lKnee: 0.12 + max(0, sin(t * 4.2)) * 0.16, rKnee: 0.12 + max(0, sin(t * 4.2)) * 0.16, side: sin(t * 2.1) * 0.05 }),
  bass: (t: number) => ({ lUp: 1.7, lBend: 1.5, lOut: 0.4, lIn: -0.2, rUp: 0.85, rBend: 0.75 + sin(t * 8.4) * 0.12, rIn: 0.75, tilt: 0.14, nod: 0.12 + sin(t * 4.2) * 0.07, side: sin(t * 2.1) * 0.05 }),
  drum: (t: number) => ({ ...SIT, lUp: 0.75 + sin(t * 8.4) * 0.22, rUp: 0.85 - sin(t * 8.4) * 0.28, lBend: 1.0, rBend: 1.0, lIn: 0.1, rIn: 0.1, nod: sin(t * 4.2) * 0.1, twist: sin(t * 2.1) * 0.06 }),
  jive: (t: number) => {
    const b = t * 4.2;
    return { y: Math.abs(sin(b)) * 0.03, side: sin(b) * 0.09, twist: sin(b) * 0.2, lUp: 0.8 + sin(b) * 0.4, rUp: 0.8 - sin(b) * 0.4, lBend: 1.4, rBend: 1.4, lOut: 0.3, rOut: 0.3, lHip: max(0, sin(b)) * 0.4, rHip: max(0, -sin(b)) * 0.4, lKnee: 0.1 + max(0, sin(b)) * 0.7, rKnee: 0.1 + max(0, -sin(b)) * 0.7, tilt: sin(b) * 0.08 };
  },
  /** With somebody: one hand on them, one hand in theirs */
  waltz: (t: number, _s: number, p: number) => ({ lUp: 1.35, lOut: 0.75, lBend: 0.5, rUp: 1.15, rBend: 0.9, rIn: 0.35, side: sin(t * 2.1) * 0.06, lHip: sin(p * PI) * 0.22, rHip: -sin(p * PI) * 0.22, lKnee: 0.12 + max(0, cos(p * PI)) * 0.3, rKnee: 0.12 + max(0, -cos(p * PI)) * 0.3, tilt: 0.08 }),
  sweep: (t: number) => ({ lUp: 0.95, lBend: 0.9, lIn: 0.45, rUp: 0.62, rBend: 0.7, rIn: 0.35, twist: sin(t * 2.4) * 0.34, lean: 0.2, nod: 0.24 }),
  /** Three steps, down on one knee nearly, and let go */
  bowl: (_t: number, s: number) => {
    const back = smooth(0.1, 0.8, s) - smooth(0.9, 1.25, s);
    const down = smooth(0.7, 1.15, s) * (1 - smooth(2.4, 3, s));
    const up = smooth(1.0, 1.35, s) * (1 - smooth(2.3, 2.9, s));
    return { rUp: -1.15 * back + 1.7 * up + 0.1, rBend: 0.12, lOut: 0.1 + down * 0.9, bow: 0.42 * down, lHip: 1.15 * down, lKnee: 1.25 * down, rHip: -0.75 * down, rKnee: 0.35 * down, nod: -0.25 * down };
  },
  shrug: (_t: number, s: number) => {
    const k = smooth(0, 0.4, s) * (1 - smooth(1.2, 1.8, s));
    return { lUp: 0.3 * k, rUp: 0.3 * k, lBend: 1.4 * k + 0.2, rBend: 1.4 * k + 0.2, lIn: -0.8 * k, rIn: -0.8 * k, tilt: 0.16 * k };
  },
  asleep: () => ({ lUp: 0.5, rUp: 0.5, lBend: 1.75, rBend: 1.75, lIn: 0.8, rIn: 0.8, nod: 0.26, tilt: 0.12, apart: 0 }),
  /** The robot has fewer joints and says most things with his head */
  beep: (t: number) => ({ tilt: sin(t * 5) * 0.16, nod: -0.12, lUp: 0.4 + sin(t * 6) * 0.2, rUp: 0.4 - sin(t * 6) * 0.2, lOut: 0.4, rOut: 0.4 }),
} satisfies Record<string, (t: number, s: number, p: number) => Partial<Pose>>;
export type PoseName = keyof typeof POSES;

/** A cup from the chest to the mouth and back */
function lift(s: number): Partial<Pose> {
  const k = smooth(1.2, 2, s) * (1 - smooth(2.9, 3.6, s));
  return { rUp: 0.35 + 0.75 * k, rBend: 1.35 + 0.95 * k, rIn: 0.25 + 0.15 * k, nod: -0.24 * k };
}

// ---------------------------------------------------------------- light

const SKIN = /* glsl */ `
  attribute float a_bone;
  attribute float a_accent;
  uniform mat4 u_bone[${BONES}];
  uniform float u_time;
  uniform float u_here;
  varying float v_accent;
  varying float v_rim;
  varying float v_up;
`;
const SHELL_VERTEX = /* glsl */ `
  ${SKIN}
  void main() {
    mat4 m = modelMatrix * u_bone[int(a_bone + 0.5)];
    vec4 world = m * vec4(position, 1.0);
    vec3 n = normalize(mat3(m) * normal);
    v_rim = 1.0 - abs(dot(n, normalize(cameraPosition - world.xyz)));
    v_accent = a_accent;
    v_up = world.y;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const SHELL_FRAGMENT = /* glsl */ `
  uniform vec3 u_light;
  uniform vec3 u_tint;
  uniform float u_time;
  uniform float u_here;
  varying float v_accent;
  varying float v_rim;
  varying float v_up;
  void main() {
    vec3 c = mix(u_light, u_tint, v_accent * 0.85);
    // The lines of an old tube, slowly falling
    float line = 0.82 + 0.18 * sin(v_up * 210.0 + u_time * 5.0);
    float k = (0.05 + 0.05 * v_accent + 0.6 * v_rim * v_rim * v_rim) * line * u_here * u_here;
    gl_FragColor = vec4(c * k, 1.0);
  }
`;
const POINT_VERTEX = /* glsl */ `
  ${SKIN}
  attribute vec3 a_luck;
  uniform float u_pixels;
  varying float v_glow;
  void main() {
    mat4 m = modelMatrix * u_bone[int(a_bone + 0.5)];
    vec4 world = m * vec4(position, 1.0);
    vec3 n = normalize(mat3(m) * normal);
    // They come together out of the dust, and go back to it
    float here = smoothstep(a_luck.x * 0.6, a_luck.x * 0.6 + 0.4, u_here);
    float gone = 1.0 - here;
    vec3 stray = vec3(sin(a_luck.y * 91.0), a_luck.z * 1.4, cos(a_luck.y * 57.0));
    world.xyz += stray * gone * gone * 0.9 + n * gone * 0.25;
    // One in twenty never quite manages to stay
    float loose = step(0.95, a_luck.y);
    float rise = fract(u_time * 0.16 + a_luck.z);
    world.xyz += loose * rise * vec3(sin(u_time + a_luck.x * 40.0) * 0.08, 0.55, cos(u_time * 0.8 + a_luck.x * 33.0) * 0.08);
    world.xyz += n * 0.004;
    vec4 view = viewMatrix * world;
    vec3 eye = normalize(cameraPosition - world.xyz);
    v_rim = 1.0 - abs(dot(n, eye));
    v_accent = a_accent;
    v_up = world.y;
    float twinkle = 0.7 + 0.3 * sin(u_time * (2.0 + a_luck.x * 5.0) + a_luck.y * 60.0);
    float size = u_pixels * mix(0.0042, 0.0084, a_luck.z * a_luck.z) / max(0.3, -view.z);
    v_glow = here * twinkle * (0.55 + 0.7 * v_rim + 0.25 * n.y) * mix(1.0, 1.0 - rise, loose) * min(1.0, size / 1.1) * smoothstep(0.35, 1.1, -view.z);
    gl_PointSize = max(1.1, size) * 1.7;
    gl_Position = projectionMatrix * view;
  }
`;
const POINT_FRAGMENT = /* glsl */ `
  uniform vec3 u_light;
  uniform vec3 u_tint;
  varying float v_accent;
  varying float v_glow;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float k = max(0.0, 1.0 - d);
    gl_FragColor = vec4(mix(u_light, u_tint, v_accent) * v_glow * k * 1.35, 1.0);
  }
`;
const POOL_FRAGMENT = /* glsl */ `
  uniform vec3 u_light;
  uniform float u_here;
  varying vec2 v_uv;
  void main() {
    float d = length(v_uv - 0.5) * 2.0;
    float k = max(0.0, 1.0 - d);
    gl_FragColor = vec4(u_light * k * k * k * 0.16 * u_here, 1.0);
  }
`;
const POOL_VERTEX = /* glsl */ `
  varying vec2 v_uv;
  void main() {
    v_uv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** The warm white of a lamp seen through two hundred years */
const LIGHT = new THREE.Color(1.0, 0.78, 0.5);

function dress(parts: Part[]): THREE.BufferGeometry {
  const geos = parts.map(([bone, accent, g]) => {
    const flat = g.index ? g.toNonIndexed() : g;
    const n = flat.attributes.position.count;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', flat.attributes.position);
    out.setAttribute('normal', flat.attributes.normal);
    out.setAttribute('a_bone', new THREE.Float32BufferAttribute(new Float32Array(n).fill(bone), 1));
    out.setAttribute('a_accent', new THREE.Float32BufferAttribute(new Float32Array(n).fill(accent), 1));
    return out;
  });
  return mergeGeometries(geos)!;
}

/** Points spread evenly over the skin */
function dust(skin: THREE.BufferGeometry, perM2: number, rnd: () => number): THREE.BufferGeometry {
  const p = skin.attributes.position;
  const n = skin.attributes.normal;
  const bone = skin.attributes.a_bone;
  const accent = skin.attributes.a_accent;
  const out = { position: [] as number[], normal: [] as number[], a_bone: [] as number[], a_accent: [] as number[], a_luck: [] as number[] };
  const [a, b, c, ab, ac, cross] = Array.from({ length: 6 }, () => new THREE.Vector3());
  let owed = 0;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    owed += cross.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).length() * 0.5 * perM2 * (accent.getX(i) > 0.5 ? 1.6 : 1);
    for (; owed > 1; owed--) {
      let [u, v] = [rnd(), rnd()];
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      out.position.push(a.x + (b.x - a.x) * u + (c.x - a.x) * v, a.y + (b.y - a.y) * u + (c.y - a.y) * v, a.z + (b.z - a.z) * u + (c.z - a.z) * v);
      out.normal.push(n.getX(i), n.getY(i), n.getZ(i));
      out.a_bone.push(bone.getX(i));
      out.a_accent.push(accent.getX(i));
      out.a_luck.push(rnd(), rnd(), rnd());
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(out)) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, name === 'a_bone' || name === 'a_accent' ? 1 : 3));
  return geo;
}

const M4 = THREE.Matrix4;
const [tA, tB, tC] = [new M4(), new M4(), new M4()];
const euler = new THREE.Euler();

/** One person made of light */
export class LightFigure {
  readonly group = new THREE.Group();
  /** 0 not there, 1 there. Set by whoever runs the scene */
  here = 0;
  /** Nothing in the hand any more */
  empty = false;
  private readonly frame: Frame;
  private readonly now: Pose = { ...REST };
  private readonly bones = Array.from({ length: BONES }, () => new M4());
  private readonly uniforms;
  private readonly depth: THREE.Mesh;

  constructor(readonly build: Build) {
    this.frame = frameOf(build);
    let seed = Math.round(build.tall * 977 + build.tint) >>> 0;
    const rnd = (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const skin = dress(build.thing ? thingParts(build.thing) : [...bodyParts(build, this.frame), ...(build.held ? heldParts(build.held) : [])]);
    // In the space the picture is made in, a tint keeps its colour only if it is not too dark
    const tint = new THREE.Color(build.tint);
    const loud = max(tint.r, tint.g, tint.b, 0.2);
    tint.multiplyScalar(1 / loud).lerp(LIGHT, 0.12);
    this.uniforms = { u_bone: { value: this.bones }, u_time: { value: 0 }, u_here: { value: 0 }, u_light: { value: LIGHT.clone().lerp(tint, 0.26) }, u_tint: { value: tint }, u_pixels: { value: 900 } };
    const light = { uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false } as const;
    this.depth = new THREE.Mesh(skin, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SHELL_VERTEX, fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', colorWrite: false, transparent: true }));
    const shell = new THREE.Mesh(skin, new THREE.ShaderMaterial({ ...light, vertexShader: SHELL_VERTEX, fragmentShader: SHELL_FRAGMENT }));
    const points = new THREE.Points(dust(skin, 5600, rnd), new THREE.ShaderMaterial({ ...light, vertexShader: POINT_VERTEX, fragmentShader: POINT_FRAGMENT }));
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-PI / 2).translate(0, 0.03, 0), new THREE.ShaderMaterial({ ...light, vertexShader: POOL_VERTEX, fragmentShader: POOL_FRAGMENT, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.depth.renderOrder = 20;
    shell.renderOrder = 21;
    points.renderOrder = 22;
    pool.renderOrder = 19;
    for (const o of [this.depth, shell, points]) o.frustumCulled = false;
    this.group.add(this.depth, shell, points, pool);
    this.group.visible = false;
  }

  /** Metres above the floor where a speaker's words belong */
  get crown(): number {
    return this.build.tall + 0.2;
  }

  /** `look`: where the head turns, sideways and up, on top of the pose */
  update(t: number, dt: number, want: Partial<Pose>, look: [number, number], pixels: number): void {
    this.group.visible = this.here > 0.002;
    const { now, frame: f, bones: b, uniforms: u } = this;
    const k = 1 - Math.exp(-dt * 8);
    for (const key of KEYS) now[key] += ((want[key] ?? REST[key]) - now[key]) * k;
    if (!this.group.visible) return;
    u.u_time.value = t;
    u.u_here.value = this.here;
    u.u_pixels.value = pixels;
    this.depth.visible = this.here > 0.55;

    const joint = (out: THREE.Matrix4, from: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number, order: THREE.EulerOrder = 'XYZ'): THREE.Matrix4 =>
      out.copy(from).multiply(tA.makeRotationFromEuler(euler.set(rx, ry, rz, order)).setPosition(x, y, z));

    // The hips are as high as the longer leg pushes them
    const leg = (hip: number, knee: number): number => max(f.thigh * cos(hip) + f.shin * cos(knee - hip), f.thigh * cos(hip) + 0.06);
    const y = max(leg(now.lHip, now.lKnee), leg(now.rHip, now.rKnee)) + now.y;
    joint(b[Bone.Hips], tB.identity(), 0, y, 0, now.bow, now.twist * 0.25, now.side * 0.5);
    joint(b[Bone.Chest], b[Bone.Hips], 0, f.waist, 0, now.lean, now.twist * 0.75, now.side * 0.5);
    joint(b[Bone.Head], b[Bone.Chest], 0, f.neck, 0, now.nod - look[1], now.turn + look[0], now.tilt, 'YXZ');
    // Legs do not take part in a bow
    joint(tC, tB.identity(), 0, y, 0, 0, now.twist * 0.25, 0);
    joint(b[Bone.ArmL], b[Bone.Chest], f.shoulderX, f.shoulderY, 0, -now.lUp, 0, now.lOut).multiply(tA.makeRotationY(-now.lIn));
    joint(b[Bone.ForeL], b[Bone.ArmL], 0, -f.upper, 0, -now.lBend, 0, 0);
    joint(b[Bone.ArmR], b[Bone.Chest], -f.shoulderX, f.shoulderY, 0, -now.rUp, 0, -now.rOut).multiply(tA.makeRotationY(now.rIn));
    joint(b[Bone.ForeR], b[Bone.ArmR], 0, -f.upper, 0, -now.rBend, 0, 0);
    joint(b[Bone.Hand], b[Bone.ForeR], 0, -f.fore, 0, 0, 0, 0);
    if (this.empty) b[Bone.Hand].multiply(tA.makeScale(0, 0, 0));
    joint(b[Bone.ThighL], tC, f.hipX, 0, 0, -now.lHip, 0, now.apart);
    joint(b[Bone.ShinL], b[Bone.ThighL], 0, -f.thigh, 0, now.lKnee, 0, -now.apart);
    joint(b[Bone.ThighR], tC, -f.hipX, 0, 0, -now.rHip, 0, -now.apart);
    joint(b[Bone.ShinR], b[Bone.ThighR], 0, -f.thigh, 0, now.rKnee, 0, now.apart);
    b[Bone.Floor].identity();
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
  }
}
