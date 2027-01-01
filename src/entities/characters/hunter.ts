import * as THREE from 'three';
import { freeHand } from './acts';
import type { LegSpec, PatchGround } from '../patchGait';
import type { PlayerVisualRig } from '../player';
import { glowMaterial } from '../weaponKit';
import { cloth } from './fabrics';
import { Gunner, type GunnerPlan } from './gunner';
import { band, curved, euler, glove, painted, sheet, strap } from './parts';
import { assembleRig, type RigFrame } from './rig';
import { Tailor, type Ring, type Vec } from './tailor';
import { Walker } from './walker';

/**
 * Walks-After. Two metres of somebody who learned to climb before learning to walk: legs with a long hock, a mask of
 * old bone, and a cloak of plates taken from the hive, which still moves as if it remembered being one.
 */

const LEG: LegSpec = {
  hipX: 0.11, hipY: 1.12,
  kneeX: 0.03, kneeY: -0.4, kneeZ: 0.17,
  ankleY: -0.42, ankleZ: -0.27,
  soleY: -0.3, soleZ: 0.15, soleHalfW: 0.055, soleHalfL: 0.1,
  extend: 0.05, stride: 0.48, lift: 1.15, cadence: 1.02,
};

const PLAN: GunnerPlan = {
  spine: [0, 0.12, 0.0],
  chest: [0, 0.22, -0.005],
  neck: [0, 0.3, 0.035],
  shoulder: [0.17, 0.22, -0.01],
  upper: 0.31,
  fore: 0.31,
  fist: [-0.034, -0.11, 0],
  gun: [-0.12, 0.07, 0.36],
  scale: 0.92,
  stance: 0.55,
  breath: 0.6,
};

/** One hanging strip of the cloak: joints down its length, each swinging a little later than the one above */
interface Strip {
  joints: THREE.Group[];
  swing: number[];
  speed: number[];
  side: number[];
  sideSpeed: number[];
  /** How far out from the back it hangs, and which way it leans */
  rest: number;
  fan: number;
}

export function createHunter(ground: () => PatchGround | null): PlayerVisualRig {
  const walker = new Walker(ground, LEG, 2, 1.25, 1.0);
  const top = new Gunner(walker, PLAN, ['thornbow', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity']);
  const { pelvis } = walker;
  const { spine, chest, head } = top;

  // The cloak hangs from the shoulders, so its joints have to be there before anything is measured
  const strips: Strip[] = [-2, -1, 0, 1, 2].map((i) => {
    const joints: THREE.Group[] = [];
    let on: THREE.Object3D = chest;
    const outer = Math.abs(i);
    const long = [0.17, 0.165, 0.14][outer];
    for (let n = 0; n < 6; n++) {
      const j = new THREE.Group();
      if (n === 0) j.position.set(i * 0.068, 0.235 - outer * 0.012, -0.115 + outer * 0.02);
      else j.position.set(i * 0.008, -long, -0.012);
      on.add(j);
      joints.push(j);
      on = j;
    }
    return { joints, swing: joints.map(() => 0), speed: joints.map(() => 0), side: joints.map(() => 0), sideSpeed: joints.map(() => 0), rest: 0.05 + outer * 0.02, fan: i * 0.035 };
  });

  const t = new Tailor(walker.root);
  const skin = cloth('hide', 0x5a5570, { coat: 0.25, relief: 1.1 });
  const bone = cloth('bone', 0xdccfb4, { coat: 0.2, relief: 1.1 });
  const plate = cloth('scale', 0x3a2c4a, { coat: 0.75, oil: 0.7, relief: 1 });
  const dark = cloth('scale', 0x2a2433, { coat: 0.6, oil: 0.4 });
  const wrap = cloth('cotton', 0x5d4a3c, { sheen: 0.2, relief: 1.3 });
  const hide = cloth('leather', 0x3c2b28);
  const eyes = glowMaterial('#ffab3d', 2.2);

  // ---------------------------------------------------------------- legs
  for (const l of [walker.left, walker.right]) {
    const s = l.side;
    const muscle = (q: number, u: number): number => 0.006 * Math.sin(u * 9 + 0.6) * Math.cos((q - 0.25) * Math.PI * 4);
    t.loft(
      skin,
      [
        { on: l.hip, at: [-s * 0.016, 0.05, -0.01], w: 0.072, d: 0.11, also: [pelvis, 0.8] },
        { on: l.hip, at: [0, -0.05, 0.008], w: 0.086, d: 0.112, also: [pelvis, 0.2] },
        { on: l.hip, at: [s * 0.006, -0.17, 0.062], w: 0.074, d: 0.096 },
        { on: l.hip, at: [s * 0.018, -0.3, 0.122], w: 0.05, d: 0.064, also: [l.knee, 0.1] },
        { on: l.knee, at: [0, 0, 0.006], w: 0.043, d: 0.05, also: [l.hip, 0.48] },
        { on: l.knee, at: [0, -0.075, -0.052], w: 0.045, d: 0.056, also: [l.hip, 0.06] },
        { on: l.knee, at: [0, -0.18, -0.13], w: 0.04, d: 0.05 },
        { on: l.knee, at: [0, -0.32, -0.212], w: 0.024, d: 0.03 },
        { on: l.ankle, at: [0, 0, -0.012], w: 0.026, d: 0.036, also: [l.knee, 0.5], tint: 0.9 },
        { on: l.ankle, at: [0, -0.08, 0.032], w: 0.024, d: 0.029, also: [l.knee, 0.05] },
        { on: l.ankle, at: [0, -0.19, 0.078], w: 0.024, d: 0.024 },
        { on: l.ankle, at: [0, -0.255, 0.105], w: 0.034, d: 0.026, tint: 0.85 },
      ],
      { seg: 26, steps: 5, end: 0.02, shape: muscle }
    );
    // Two broad toes ahead, one behind, claws of bone
    for (const [x, turn, long] of [[0.024, 0.24, 0.115], [-0.024, -0.2, 0.12], [0, Math.PI, 0.07]] as const) {
      const dx = Math.sin(turn);
      const dz = Math.cos(turn);
      const at = (d: number, y: number): Vec => [x * s + dx * d * s, y, 0.112 + dz * d];
      t.loft(skin, [
        { on: l.ankle, at: at(-0.01, -0.262), w: 0.024, d: 0.021 },
        { on: l.ankle, at: at(long * 0.5, -0.272), w: 0.021, d: 0.02, tint: 0.95 },
        { on: l.ankle, at: at(long, -0.284), w: 0.016, d: 0.014, tint: 0.8 },
      ], { seg: 12, steps: 4, end: 0.008, across: [dz, 0, -dx * s] });
      t.loft(bone, [
        { on: l.ankle, at: at(long - 0.006, -0.274), w: 0.011, d: 0.013, tint: 0.8 },
        { on: l.ankle, at: at(long + 0.03, -0.279), w: 0.007, d: 0.009 },
        { on: l.ankle, at: at(long + 0.055, -0.296), w: 0.0015, d: 0.002 },
      ], { seg: 8, steps: 3, across: [dz, 0, -dx * s] });
    }
    // Wrapped shin, greave of hive plate, spur on the hock
    t.loft(wrap, [
      { on: l.knee, at: [0, -0.2, -0.139], w: 0.041, d: 0.048 },
      { on: l.knee, at: [0, -0.26, -0.176], w: 0.035, d: 0.041 },
      { on: l.knee, at: [0, -0.34, -0.222], w: 0.029, d: 0.035 },
    ], { seg: 20, steps: 7, start: 0, end: 0, shape: (_q, u) => ((u * 7) % 1 < 0.16 ? -0.003 : 0.001) });
    t.loft(plate, [
      { on: l.knee, at: [0, 0.075, 0.045], w: 0.014, d: 0.012, sq: 2.4 },
      { on: l.knee, at: [0, 0.03, 0.05], w: 0.042, d: 0.02, sq: 2.4, also: [l.hip, 0.2] },
      { on: l.knee, at: [0, -0.06, 0.004], w: 0.046, d: 0.026, sq: 2.6 },
      { on: l.knee, at: [0, -0.17, -0.078], w: 0.034, d: 0.022, sq: 2.6 },
      { on: l.knee, at: [0, -0.25, -0.14], w: 0.008, d: 0.01 },
    ], { seg: 18, steps: 5, start: 0.01, end: 0.01, shape: (q) => 0.007 * Math.pow(Math.max(0, -Math.sin(q * Math.PI * 2)), 4) });
    t.loft(bone, [
      { on: l.ankle, at: [0, 0.012, -0.03], w: 0.015, d: 0.015 },
      { on: l.ankle, at: [0, 0.035, -0.07], w: 0.009, d: 0.009 },
      { on: l.ankle, at: [0, 0.07, -0.095], w: 0.0015, d: 0.0015 },
    ], { seg: 8, steps: 4 });
    // Thigh plates, one over the other
    for (let i = 0; i < 3; i++) {
      t.loft(i % 2 ? dark : plate, [
        { on: l.hip, at: [s * (0.058 + i * 0.002), 0.03 - i * 0.085, -0.012 + i * 0.034], w: 0.012, d: 0.05, sq: 2.4, also: [pelvis, 0.55 - i * 0.25] },
        { on: l.hip, at: [s * (0.092 - i * 0.004), -0.02 - i * 0.085, 0.004 + i * 0.036], w: 0.014, d: 0.074 - i * 0.008, sq: 2.6, also: [pelvis, 0.3 - i * 0.14] },
        { on: l.hip, at: [s * (0.098 - i * 0.008), -0.1 - i * 0.08, 0.03 + i * 0.038], w: 0.009, d: 0.05 - i * 0.008, sq: 2.4 },
        { on: l.hip, at: [s * (0.095 - i * 0.008), -0.14 - i * 0.08, 0.042 + i * 0.038], w: 0.004, d: 0.012 },
      ], { seg: 16, steps: 5, start: 0.006 });
    }
  }

  // ---------------------------------------------------------------- trunk: all rib and no belly
  const ribs = (q: number, u: number): number => {
    const flank = Math.pow(Math.abs(Math.cos(q * Math.PI * 2)), 0.6);
    const on = THREE.MathUtils.smoothstep(u, 0.45, 0.6) * (1 - THREE.MathUtils.smoothstep(u, 0.82, 0.9));
    return Math.sin(u * 64) * 0.0042 * flank * on;
  };
  t.loft(
    skin,
    [
      { on: pelvis, at: [0, -0.1, -0.01], w: 0.075, d: 0.085 },
      { on: pelvis, at: [0, -0.03, -0.01], w: 0.128, d: 0.108, sq: 2.2 },
      { on: pelvis, at: [0, 0.045, -0.008], w: 0.112, d: 0.092, sq: 2.2, also: [spine, 0.25] },
      { on: spine, at: [0, 0.03, 0.0], w: 0.083, d: 0.076, also: [pelvis, 0.3] },
      { on: spine, at: [0, 0.12, 0.0], w: 0.086, d: 0.08, also: [chest, 0.25] },
      { on: chest, at: [0, 0.0, 0.002], w: 0.115, d: 0.105, also: [spine, 0.35] },
      { on: chest, at: [0, 0.1, 0.002], w: 0.145, d: 0.128, sq: 2.2 },
      { on: chest, at: [0, 0.19, -0.008], w: 0.145, d: 0.112, sq: 2.3 },
      { on: chest, at: [0, 0.25, -0.01], w: 0.092, d: 0.08 },
      { on: chest, at: [0, 0.29, 0.008], w: 0.05, d: 0.056, also: [head, 0.3] },
      { on: head, at: [0, 0.03, 0.0], w: 0.043, d: 0.05, also: [chest, 0.2] },
      { on: head, at: [0, 0.09, 0.008], w: 0.05, d: 0.062 },
    ],
    { seg: 40, steps: 5, start: 0.03, end: 0.03, shape: ribs }
  );
  // Breastplate: the front of something that once had more legs
  t.loft(
    dark,
    [
      { on: spine, at: [0, 0.16, 0.066], w: 0.03, d: 0.018, also: [chest, 0.4] },
      { on: chest, at: [0, 0.03, 0.088], w: 0.088, d: 0.03, sq: 2.4 },
      { on: chest, at: [0, 0.11, 0.104], w: 0.116, d: 0.036, sq: 2.5 },
      { on: chest, at: [0, 0.18, 0.086], w: 0.108, d: 0.036, sq: 2.6 },
      { on: chest, at: [0, 0.225, 0.054], w: 0.06, d: 0.026, sq: 2.5 },
    ],
    { seg: 34, steps: 6, start: 0.01, end: 0.012, shape: (q, u) => 0.012 * Math.pow(Math.max(0, -Math.sin(q * Math.PI * 2)), 8) + (Math.sin(u * 40) > 0.9 ? -0.004 : 0) }
  );
  // The ridge that shows over the cloak
  for (let i = 0; i < 4; i++) {
    t.loft(bone, [
      { on: chest, at: [0, 0.285 - i * 0.052, -0.05 - i * 0.022], w: 0.011, d: 0.016, tint: 0.85 },
      { on: chest, at: [0, 0.31 - i * 0.052, -0.095 - i * 0.02], w: 0.007, d: 0.01 },
      { on: chest, at: [0, 0.345 - i * 0.052, -0.122 - i * 0.018], w: 0.001, d: 0.001 },
    ], { seg: 8, steps: 4 });
  }

  // ---------------------------------------------------------------- arms
  for (const a of [top.left, top.right]) {
    const s = a.side;
    const { shoulder, elbow, wrist } = a;
    t.loft(
      skin,
      [
        { on: shoulder, at: [-s * 0.03, 0.03, 0], w: 0.044, d: 0.062, also: [chest, 0.85] },
        { on: shoulder, at: [0, 0.0, 0], w: 0.052, d: 0.06, also: [chest, 0.4] },
        { on: shoulder, at: [0, -0.08, 0.002], w: 0.042, d: 0.05, also: [chest, 0.05] },
        { on: shoulder, at: [0, -0.19, 0], w: 0.033, d: 0.038 },
        { on: shoulder, at: [0, -0.27, 0], w: 0.031, d: 0.035, also: [elbow, 0.15] },
        { on: elbow, at: [0, 0.0, -0.002], w: 0.032, d: 0.037, also: [shoulder, 0.5] },
        { on: elbow, at: [0, -0.07, 0.002], w: 0.037, d: 0.042, also: [shoulder, 0.08] },
        { on: elbow, at: [0, -0.18, 0], w: 0.029, d: 0.033 },
        { on: elbow, at: [0, -0.28, 0], w: 0.021, d: 0.028, also: [wrist, 0.3] },
        { on: wrist, at: [0, 0, 0], w: 0.022, d: 0.03, also: [elbow, 0.3] },
      ],
      { seg: 22, steps: 5, start: 0.012 }
    );
    glove(t, skin, a, [-0.034, -0.11, 0], { r: 0.0125, fingers: 3, long: 1.12, tint: 0.95 });
    // Wrapped forearm under a bracer
    t.loft(wrap, [
      { on: elbow, at: [0, -0.11, 0.001], w: 0.038, d: 0.043 },
      { on: elbow, at: [0, -0.19, 0], w: 0.033, d: 0.038 },
      { on: elbow, at: [0, -0.265, 0], w: 0.026, d: 0.032 },
    ], { seg: 20, steps: 7, start: 0, end: 0, shape: (_q, u) => ((u * 8) % 1 < 0.16 ? -0.0028 : 0.001) });
    // Shoulder: three plates like a beetle's back
    for (let i = 0; i < 3; i++) {
      t.loft(i === 1 ? dark : plate, [
        { on: shoulder, at: [-s * (0.052 - i * 0.03), 0.062 - i * 0.012, 0], w: 0.02, d: 0.05, sq: 2.2, also: [chest, 0.7 - i * 0.24] },
        { on: shoulder, at: [s * (-0.006 + i * 0.018), 0.056 - i * 0.028, 0], w: 0.04, d: 0.082 - i * 0.004, sq: 2.3, also: [chest, 0.55 - i * 0.22] },
        { on: shoulder, at: [s * (0.034 + i * 0.01), 0.022 - i * 0.045, 0], w: 0.034, d: 0.076 - i * 0.006, sq: 2.3, also: [chest, 0.4 - i * 0.17] },
        { on: shoulder, at: [s * (0.054 + i * 0.006), -0.024 - i * 0.05, 0], w: 0.014, d: 0.04, also: [chest, 0.3 - i * 0.13] },
      ], { seg: 24, steps: 5, start: 0.012, end: 0.02, across: [0, 0, 1] });
      t.loft(bone, [
        { on: shoulder, at: [s * (0.034 + i * 0.012), 0.036 - i * 0.042, -0.01], w: 0.009, d: 0.009, also: [chest, 0.4 - i * 0.17] },
        { on: shoulder, at: [s * (0.075 + i * 0.012), 0.062 - i * 0.05, -0.02], w: 0.002, d: 0.002, also: [chest, 0.4 - i * 0.17] },
      ], { seg: 8, steps: 3, across: [0, 0, 1] });
    }
    // Spurs along the forearm
    for (let i = 0; i < 3; i++) t.loft(bone, [
      { on: elbow, at: [s * 0.024, -0.05 - i * 0.055, -0.03], w: 0.008, d: 0.008 },
      { on: elbow, at: [s * 0.032, -0.03 - i * 0.055, -0.068], w: 0.001, d: 0.001 },
    ], { seg: 7, steps: 3 });
  }
  // The harpoon sits on the left arm, its line wound on a bobbin of bone
  t.hard(top.left.elbow, (k) => {
    k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 18), hide, { x: 0.058, y: -0.12, rz: Math.PI / 2 });
    for (let i = 0; i < 5; i++) k.ring(0.031, 0.004, wrap, { x: 0.04 + i * 0.009, y: -0.12, ry: Math.PI / 2, seg: 18 });
    for (const x of [0.03, 0.086]) k.add(new THREE.CylinderGeometry(0.042, 0.042, 0.008, 18), bone, { x, y: -0.12, rz: Math.PI / 2 });
  });
  t.loft(bone, [
    { on: top.left.elbow, at: [0.05, -0.17, 0.02], w: 0.007, d: 0.007 },
    { on: top.left.elbow, at: [0.05, -0.27, 0.024], w: 0.009, d: 0.009 },
    { on: top.left.elbow, at: [0.05, -0.34, 0.024], w: 0.016, d: 0.008 },
    { on: top.left.elbow, at: [0.05, -0.4, 0.022], w: 0.001, d: 0.001 },
  ], { seg: 10, steps: 4, start: 0.004 });

  // ---------------------------------------------------------------- belt, trophies and a gift
  t.add(hide, band(0.112, 0.095, 0.04, 0.008, 40), pelvis, [0, 0.04, -0.008]);
  t.add(wrap, band(0.122, 0.103, 0.05, 0.006, 40), pelvis, euler(0.05, 0, 0.09, [0, 0.0, -0.01]));
  for (let i = 0; i < 6; i++) {
    const a = -2.2 + i * 0.36;
    const x = Math.sin(a) * 0.125;
    const z = Math.cos(a) * 0.108 - 0.01;
    t.loft(bone, [
      { on: pelvis, at: [x, 0.016, z], w: 0.007, d: 0.007, tint: 0.8 },
      { on: pelvis, at: [x * 1.06, -0.02, z * 1.06], w: 0.008, d: 0.008 },
      { on: pelvis, at: [x * 1.02, -0.066 - (i % 2) * 0.018, z * 1.02], w: 0.001, d: 0.001 },
    ], { seg: 8, steps: 3, start: 0.003 });
  }
  strap(t, hide, [
    { on: pelvis, at: [0.1, 0.05, 0.05] },
    { on: spine, at: [0.07, 0.1, 0.07], also: [chest, 0.3] },
    { on: chest, at: [0.0, 0.07, 0.148] },
    { on: chest, at: [-0.08, 0.17, 0.12] },
    { on: chest, at: [-0.105, 0.245, 0.03] },
    { on: chest, at: [-0.09, 0.22, -0.08] },
    { on: chest, at: [-0.02, 0.1, -0.125] },
    { on: spine, at: [0.07, 0.1, -0.08], also: [chest, 0.3] },
  ], 0.017, 0.004);
  const badge = painted(384, 240, (g) => {
    g.fillStyle = '#f0ecdd';
    g.beginPath();
    g.roundRect(8, 8, 368, 224, 18);
    g.fill();
    g.fillStyle = '#d8791c';
    g.fillRect(8, 26, 368, 48);
    g.fillStyle = '#f0ecdd';
    g.font = '700 30px "Arial Narrow", Arial, sans-serif';
    g.fillText('USV AEGIS-IX', 28, 61);
    g.fillStyle = '#23211f';
    g.font = '700 74px "Arial Narrow", Arial, sans-serif';
    g.fillText('VISITOR', 28, 148);
    g.font = '400 25px "Arial Narrow", Arial, sans-serif';
    g.fillText('Please return this badge.', 28, 186);
    g.fillText('Host: PATCH', 28, 216);
  });
  // Of its own, and not one with the rest of the body: there is a time before Patch has pinned it on
  const card = new THREE.MeshStandardMaterial({ name: 'badge', color: 0xf0ecdd, roughness: 0.8 });
  badge.name = 'badge';
  t.add(card, curved(0.088, 0.056, 0.13), chest, euler(0, 0.42, 0, [0.062, 0.13, 0.146]));
  t.add(badge, curved(0.086, 0.054, 0.13), chest, euler(0, 0.42, 0, [0.0628, 0.13, 0.1478]));
  t.hard(chest, (k) => {
    k.hose([[0.05, 0.164, 0.152], [0.062, 0.17, 0.15], [0.075, 0.164, 0.143], [0.062, 0.16, 0.15]], 0.0018, k.mats.bright);
  });

  // ---------------------------------------------------------------- mask
  const wide = (y: number): number => {
    const stops: Array<[number, number]> = [[0.235, 0.03], [0.2, 0.062], [0.13, 0.08], [0.05, 0.068], [-0.04, 0.045], [-0.12, 0.018]];
    for (let i = 1; i < stops.length; i++) if (y >= stops[i][0]) return THREE.MathUtils.mapLinear(THREE.MathUtils.smootherstep(y, stops[i][0], stops[i - 1][0]), 0, 1, stops[i][1], stops[i - 1][1]);
    return 0.018;
  };
  const face = (a: number, y: number, out = 0): Vec => {
    const w = wide(y) + out;
    const brow = Math.exp(-Math.pow((y - 0.15) / 0.035, 2)) * 0.016;
    const beak = THREE.MathUtils.smoothstep(0.12 - y, 0, 0.24) * 0.055;
    const socket = Math.exp(-Math.pow((y - 0.112) / 0.018, 2)) * 0.02 * Math.exp(-Math.pow((Math.abs(a) - 0.62) / 0.3, 2)) + Math.exp(-Math.pow((y - 0.062) / 0.013, 2)) * 0.014 * Math.exp(-Math.pow((Math.abs(a) - 0.6) / 0.26, 2));
    const nose = 0.017 * Math.exp(-Math.pow(a / 0.24, 2));
    return [w * Math.sin(a), y, 0.028 + (0.086 + out) * Math.pow(Math.max(0.0001, Math.cos(a * 0.92)), 0.8) + (brow + nose) * Math.cos(a) + beak - socket];
  };
  const maskAt = (u: number, w: number): Vec => face((0.5 - u) * -3.0, 0.235 - w * 0.355);
  t.add(bone, sheet(maskAt, 56, 60, 0.006), head);
  // Four slits, lit from behind
  for (const s of [-1, 1]) {
    for (const [y, a, w, h, tilt] of [[0.112, 0.62, 0.036, 0.0092, 0.3], [0.062, 0.6, 0.024, 0.0066, 0.36]] as const) {
      t.add(eyes, sheet((u, v) => {
        // Counted from the nose on one side and towards it on the other, so both face out
        const px = (u - 0.5) * 2 * s;
        const half = h * Math.sqrt(Math.max(0, 1 - px * px)) * (1 - v * 2);
        return face(s * (a + (px * w) / 0.075), y + half + px * tilt * 0.036, 0.0024);
      }, 14, 6), head);
    }
    // Scratched tallies on the cheek, one for each queen that got away
    for (let i = 0; i < 4; i++) t.add(hide, sheet((u, v) => face(s * (0.735 + i * 0.09) + (u - 0.5) * 0.03, 0.02 - v * 0.04, 0.0012), 1, 4), head);
    // Horns
    const horn: Ring[] = [
      { on: head, at: [s * 0.046, 0.2, 0.06], w: 0.026, d: 0.024, tint: 0.8 },
      { on: head, at: [s * 0.07, 0.262, 0.03], w: 0.023, d: 0.021, tint: 0.9 },
      { on: head, at: [s * 0.098, 0.32, -0.05], w: 0.018, d: 0.017 },
      { on: head, at: [s * 0.118, 0.34, -0.15], w: 0.013, d: 0.012 },
      { on: head, at: [s * 0.112, 0.335, -0.24], w: 0.007, d: 0.007, tint: 0.7 },
      { on: head, at: [s * 0.09, 0.35, -0.3], w: 0.0012, d: 0.0012, tint: 0.5 },
    ];
    t.loft(bone, horn, { seg: 16, steps: 7, shape: (_q, u) => Math.sin(u * 95) * 0.0014 * (1 - u) });
    t.add(hide, band(0.0215, 0.0195, 0.014, 0.003, 16), head, euler(-0.95, 0, -s * 0.35, [s * 0.082, 0.287, 0.004]));
    // Beads on a cord from the horn
    for (let i = 0; i < 3; i++) t.add(i === 1 ? eyes : bone, new THREE.SphereGeometry(0.0075 - i * 0.0008, 10, 8), head, [s * 0.104, 0.272 - i * 0.022, -0.02]);
  }
  // Back of the skull: dark plates under the mask, and a mane of quills
  t.loft(dark, [
    { on: head, at: [0, 0.09, 0.05], w: 0.062, d: 0.09 },
    { on: head, at: [0, 0.125, 0.0], w: 0.076, d: 0.092 },
    { on: head, at: [0, 0.135, -0.05], w: 0.066, d: 0.076 },
    { on: head, at: [0, 0.12, -0.1], w: 0.036, d: 0.042 },
  ], { seg: 30, steps: 5, end: 0.014, shape: (q, u) => 0.004 * Math.sin(u * 22) + 0.006 * Math.pow(Math.abs(Math.sin(q * Math.PI * 2)), 8) });
  for (let i = 0; i < 15; i++) {
    const row = i % 3;
    const a = ((i - 7) / 7) * 1.05;
    const y0 = 0.16 - row * 0.035;
    t.loft(i % 4 === 0 ? bone : hide, [
      { on: head, at: [Math.sin(a) * 0.056, y0, -0.06 - Math.cos(a) * 0.022], w: 0.0065, d: 0.0065 },
      { on: head, at: [Math.sin(a) * 0.082, y0 - 0.02 - row * 0.012, -0.13 - Math.cos(a) * 0.035], w: 0.005, d: 0.005 },
      { on: head, at: [Math.sin(a) * 0.1, y0 - 0.1 - row * 0.03, -0.17 - Math.cos(a) * 0.02], w: 0.0012, d: 0.0012, also: [chest, 0.1] },
    ], { seg: 6, steps: 5 });
  }

  // ---------------------------------------------------------------- cloak
  strips.forEach((strip, i) => {
    const outer = Math.abs(i - 2);
    const back: Ring[] = strip.joints.map((j, n) => ({
      on: j, at: [0, 0, 0] as Vec, w: (0.05 + n * 0.0065) * (n === 5 ? 0.7 : 1), d: 0.006, sq: 3, tint: 0.55,
      ...(n > 0 ? { also: [strip.joints[n - 1], 0.4] as [THREE.Object3D, number] } : {}),
    }));
    t.loft(hide, back, { seg: 12, steps: 4, start: 0.01, end: 0.05 });
    // Plates lie on it like tiles, each row over the next
    strip.joints.forEach((j, n) => {
      if (n === 5) return;
      const w = 0.049 + n * 0.0072 - outer * 0.002;
      const len = 0.19 - outer * 0.018 - (n === 4 ? 0.02 : 0);
      const mat = (i + n) % 3 === 0 ? dark : plate;
      const shift = ((n % 2) - 0.5) * 0.012;
      t.loft(mat, [
        { on: j, at: [shift, 0.034, -0.008], w: w * 0.7, d: 0.006, sq: 2.6 },
        { on: j, at: [shift, -0.03, -0.022], w, d: 0.012, sq: 2.6 },
        { on: j, at: [shift, -len * 0.62, -0.03], w: w * 0.94, d: 0.012, sq: 2.4 },
        { on: j, at: [shift, -len * 0.96, -0.027], w: w * 0.5, d: 0.007 },
        { on: j, at: [shift, -len * 1.1, -0.022], w: 0.006, d: 0.003, tint: 1.2 },
      ], { seg: 16, steps: 5, start: 0.008, shape: (q, u) => 0.007 * Math.pow(Math.max(0, Math.sin(q * Math.PI * 2)), 6) * (1 - u * 0.5) + (Math.sin(u * 26 + i) > 0.93 ? -0.002 : 0) });
    });
  });
  // Clasps that carry it
  for (const s of [-1, 1]) t.add(bone, new THREE.SphereGeometry(0.021, 14, 10).scale(1.2, 1, 0.7), chest, [s * 0.128, 0.238, -0.085]);

  t.finish();

  const cloak = (f: RigFrame): void => {
    const { dt, pose, t: now } = f;
    const n = Math.min(4, Math.ceil(dt / 0.012));
    const h = dt / n;
    // Project ground travel into the twisted chest frame so the cloak trails opposite the real move
    const twist = spine.rotation.y + chest.rotation.y;
    const c = Math.cos(twist);
    const sn = Math.sin(twist);
    const ahead = pose.speed * (pose.dirX * sn + pose.dirZ * c);
    const aside = pose.speed * (pose.dirX * c - pose.dirZ * sn);
    const lift = THREE.MathUtils.clamp(-f.velY * 0.045, -0.25, 0.75);
    for (const s of strips) {
      for (let k = 0; k < n; k++) {
        s.joints.forEach((_, i) => {
          const wave = Math.sin(now * 3.1 + i * 0.9 + s.fan * 30) * (0.012 + Math.min(0.07, pose.speed * 0.005));
          // The first joints carry the wind, the last ones only follow
          const wind = THREE.MathUtils.clamp(ahead * (i === 0 ? 0.03 : 0.01) + (i < 2 ? lift : lift * 0.25), i === 0 ? -0.1 : -0.12, i === 0 ? 0.55 : 0.2);
          const goal = (i === 0 ? s.rest + Math.max(0, pose.pitch) : 0) + wind + wave;
          s.speed[i] += ((goal - s.swing[i]) * (70 - i * 7) - s.speed[i] * (9 - i * 0.6)) * h;
          s.swing[i] += s.speed[i] * h;
          // Hanging strips swing to +X under positive Z rotation, so trail opposite to aside
          const lean = (i === 0 ? s.fan : s.fan * 0.4) + THREE.MathUtils.clamp(-aside * 0.014, -0.3, 0.3);
          s.sideSpeed[i] += ((lean - s.side[i]) * (60 - i * 6) - s.sideSpeed[i] * 8) * h;
          s.side[i] += s.sideSpeed[i] * h;
        });
      }
      s.joints.forEach((j, i) => j.rotation.set(THREE.MathUtils.clamp(s.swing[i], -0.06, 1.2), 0, s.side[i]));
    }
  };

  const arm = freeHand(top, PLAN.upper + PLAN.fore);
  return assembleRig(walker, top, {
    lights: [{ mat: eyes, idle: 1.7, combat: 3 }],
    crown: [0, 0.34, -0.02],
    before: (f) => {
      cloak(f);
      arm(f);
    },
    hook: () => top.left.elbow.localToWorld(new THREE.Vector3(0.05, -0.4, 0.022)),
  });
}
