import * as THREE from 'three';
import { freeHand } from './acts';
import type { LegSpec, PatchGround } from '../patchGait';
import type { PlayerVisualRig } from '../player';
import { glowMaterial } from '../weaponKit';
import { cloth } from './fabrics';
import { Gunner, type GunnerPlan } from './gunner';
import { band, curved, euler, glove, painted, sheet, strap, workBoot } from './parts';
import { assembleRig } from './rig';
import { Tailor } from './tailor';
import { Walker } from './walker';

/**
 * Oona Marchetti, chief engineer of the First Watch. A wiry old woman in the thermal suit she was frozen in, with her
 * orange gauntlets, a gas bottle on her back and the welding mask Pim once painted a face on.
 */

const LEG: LegSpec = {
  hipX: 0.096, hipY: 0.9,
  kneeX: 0.012, kneeY: -0.42, kneeZ: 0.066,
  ankleY: -0.39, ankleZ: -0.082,
  soleY: -0.09, soleZ: 0.05, soleHalfW: 0.05, soleHalfL: 0.138,
  extend: 0.05, stride: 0.74, lift: 1.25, cadence: 0.86,
};

const PLAN: GunnerPlan = {
  spine: [0, 0.1, 0],
  chest: [0, 0.16, 0],
  neck: [0, 0.255, 0.004],
  shoulder: [0.172, 0.182, -0.004],
  upper: 0.27,
  fore: 0.245,
  fist: [-0.036, -0.1, 0],
  gun: [-0.115, 0.02, 0.27],
  scale: 0.86,
  stance: 0.5,
};

export function createOona(ground: () => PatchGround | null): PlayerVisualRig {
  const walker = new Walker(ground, LEG, 1.32, 1.35, 0.95);
  const top = new Gunner(walker, PLAN, ['welder', 'shotgun', 'plasma', 'laser', 'cryo', 'singularity']);
  const { pelvis } = walker;
  const { spine, chest, head } = top;
  const t = new Tailor(walker.root);

  const suit = cloth('quilt', 0x6f8286, { sheen: 0.4, relief: 0.9, metal: 0.2 });
  const canvas = cloth('cotton', 0x4b4a45, { sheen: 0.3 });
  const trousers = cloth('cotton', 0x6b5a45, { sheen: 0.25, relief: 1.1 });
  const orange = cloth('leather', 0xd9581c, { relief: 0.9 });
  const brown = cloth('leather', 0x4a3322, { relief: 1 });
  const black = cloth('leather', 0x24211f, { relief: 0.8 });
  const wool = cloth('knit', 0xb23a22, { sheen: 0.5 });
  const hair = cloth('hair', 0xd9d6cf, { relief: 0.9, sheen: 0.3 });
  const lamp = glowMaterial('#ffb14a', 1.6);

  // ---------------------------------------------------------------- legs
  for (const l of [walker.left, walker.right]) {
    const s = l.side;
    const bunched = (q: number, u: number): number => {
      // Cloth bunches behind the knee and hangs over the boot
      const knee = Math.exp(-Math.pow((u - 0.52) / 0.09, 2));
      return knee * Math.sin(u * 150) * 0.004 * (1 - Math.sin(q * Math.PI * 2)) * 0.5;
    };
    t.loft(
      trousers,
      [
        { on: l.hip, at: [-s * 0.012, 0.035, -0.004], w: 0.082, d: 0.104, also: [pelvis, 0.75] },
        { on: l.hip, at: [0, -0.06, 0.006], w: 0.088, d: 0.099, also: [pelvis, 0.2] },
        { on: l.hip, at: [0, -0.19, 0.03], w: 0.077, d: 0.085 },
        { on: l.hip, at: [s * 0.006, -0.33, 0.066], w: 0.062, d: 0.07, also: [l.knee, 0.1] },
        { on: l.knee, at: [0, 0, 0.002], w: 0.057, d: 0.062, also: [l.hip, 0.48] },
        { on: l.knee, at: [0, -0.07, -0.018], w: 0.055, d: 0.062, also: [l.hip, 0.08] },
        { on: l.knee, at: [0, -0.16, -0.04], w: 0.058, d: 0.066 },
        { on: l.knee, at: [0, -0.24, -0.052], w: 0.064, d: 0.072, tint: 0.85 },
        { on: l.knee, at: [0, -0.268, -0.056], w: 0.066, d: 0.074, tint: 0.6 },
      ],
      { seg: 26, steps: 7, shape: bunched, end: 0 }
    );
    // Cargo pocket, baggy with whatever is in it
    t.loft(
      trousers,
      [
        { on: l.hip, at: [s * 0.078, -0.15, 0.02], w: 0.02, d: 0.048, sq: 4, tint: 1.08 },
        { on: l.hip, at: [s * 0.08, -0.185, 0.03], w: 0.022, d: 0.052, sq: 4 },
        { on: l.hip, at: [s * 0.075, -0.27, 0.05], w: 0.024, d: 0.05, sq: 4, tint: 0.9 },
      ],
      { seg: 20, steps: 4, start: 0.004, end: 0.01, shape: (_q, u) => (u > 0.22 && u < 0.32 ? 0.004 : 0) }
    );
    // Knee pad on two straps
    t.loft(
      black,
      [
        { on: l.knee, at: [0, 0.062, 0.042], w: 0.036, d: 0.024, sq: 3, also: [l.hip, 0.35] },
        { on: l.knee, at: [0, 0.03, 0.05], w: 0.05, d: 0.03, sq: 3, also: [l.hip, 0.2] },
        { on: l.knee, at: [0, -0.035, 0.038], w: 0.05, d: 0.03, sq: 3 },
        { on: l.knee, at: [0, -0.08, 0.018], w: 0.036, d: 0.022, sq: 3 },
      ],
      { seg: 18, steps: 3, start: 0.008, end: 0.008, shape: (_q, u) => (Math.sin(u * 30) > 0.86 ? -0.004 : 0) }
    );
    t.add(black, band(0.0605, 0.068, 0.016, 0.004), l.knee, [0, -0.062, -0.018]);
    workBoot(t, l, { leather: brown, sole: black, halfW: 0.05, halfL: 0.138, drop: 0.09, ahead: 0.05, shaft: 0.14 });
  }

  // ---------------------------------------------------------------- body
  t.loft(
    suit,
    [
      { on: pelvis, at: [0, -0.052, -0.004], w: 0.174, d: 0.13, sq: 2.3, tint: 0.85 },
      { on: pelvis, at: [0, 0.03, -0.004], w: 0.163, d: 0.119, sq: 2.3, also: [spine, 0.15] },
      { on: spine, at: [0, 0.0, 0], w: 0.142, d: 0.106, also: [pelvis, 0.45] },
      { on: spine, at: [0, 0.075, 0.002], w: 0.138, d: 0.102, also: [chest, 0.25] },
      { on: chest, at: [0, 0.0, 0.004], w: 0.15, d: 0.112, also: [spine, 0.35] },
      { on: chest, at: [0, 0.09, 0.006], w: 0.164, d: 0.12, sq: 2.3 },
      { on: chest, at: [0, 0.165, 0], w: 0.158, d: 0.108, sq: 2.4 },
      { on: chest, at: [0, 0.215, -0.004], w: 0.112, d: 0.085, sq: 2.2 },
      { on: chest, at: [0, 0.24, -0.002], w: 0.068, d: 0.068 },
    ],
    { seg: 40, steps: 6, start: 0, shape: (a, u) => 0.01 * Math.exp(-Math.pow((u - 0.64) / 0.12, 2)) * Math.max(0, -Math.sin(a * Math.PI * 2)) }
  );
  t.loft(
    trousers,
    [
      { on: pelvis, at: [0, -0.1, -0.004], w: 0.1, d: 0.085, sq: 2.2 },
      { on: pelvis, at: [0, -0.05, -0.006], w: 0.155, d: 0.114, sq: 2.3 },
      { on: pelvis, at: [0, 0.0, -0.004], w: 0.156, d: 0.114, sq: 2.3 },
    ],
    { seg: 32, steps: 4, start: 0.03 }
  );
  // Scarf she was not issued
  t.loft(
    wool,
    [
      { on: chest, at: [0, 0.205, 0], w: 0.108, d: 0.1, tint: 0.8 },
      { on: chest, at: [0, 0.232, 0.002], w: 0.112, d: 0.106 },
      { on: chest, at: [0, 0.262, 0.006], w: 0.092, d: 0.09, also: [head, 0.3], tint: 1.05 },
      { on: chest, at: [0, 0.285, 0.008], w: 0.074, d: 0.074, also: [head, 0.5], tint: 0.7 },
    ],
    { seg: 36, steps: 5, shape: (a, u) => Math.sin(a * Math.PI * 6 + u * 9) * 0.006 + Math.sin(a * Math.PI * 14 - u * 13) * 0.0025 }
  );
  t.loft(
    wool,
    [
      { on: chest, at: [0.05, 0.225, -0.1], w: 0.03, d: 0.013, sq: 3 },
      { on: chest, at: [0.062, 0.15, -0.135], w: 0.036, d: 0.01, sq: 4 },
      { on: chest, at: [0.07, 0.05, -0.14], w: 0.038, d: 0.009, sq: 4, also: [spine, 0.2] },
      { on: chest, at: [0.075, -0.06, -0.135], w: 0.04, d: 0.008, sq: 4, also: [spine, 0.6] },
    ],
    { seg: 14, steps: 4, end: 0 }
  );

  // ---------------------------------------------------------------- arms
  for (const a of [top.left, top.right]) {
    const s = a.side;
    const { shoulder, elbow, wrist } = a;
    t.loft(
      suit,
      [
        { on: shoulder, at: [-s * 0.03, 0.03, 0], w: 0.05, d: 0.066, also: [chest, 0.8] },
        { on: shoulder, at: [0, 0.004, 0], w: 0.06, d: 0.066, also: [chest, 0.4] },
        { on: shoulder, at: [s * 0.004, -0.06, 0], w: 0.054, d: 0.06, also: [chest, 0.06] },
        { on: shoulder, at: [0, -0.15, 0], w: 0.046, d: 0.051 },
        { on: shoulder, at: [0, -0.225, 0], w: 0.043, d: 0.048, also: [elbow, 0.14] },
        { on: elbow, at: [0, 0, -0.002], w: 0.042, d: 0.047, also: [shoulder, 0.5] },
        { on: elbow, at: [0, -0.05, 0], w: 0.043, d: 0.045, also: [shoulder, 0.1] },
        { on: elbow, at: [0, -0.13, 0], w: 0.04, d: 0.042, tint: 0.7 },
      ],
      { seg: 24, steps: 6, start: 0.014, shape: (q, u) => Math.exp(-Math.pow((u - 0.68) / 0.1, 2)) * Math.sin(u * 120) * 0.0035 * (0.5 + 0.5 * Math.sin(q * Math.PI * 2)) }
    );
    // Gauntlet: a stiff cuff that stands off the sleeve, stitched and scorched
    t.loft(
      orange,
      [
        { on: elbow, at: [0, -0.062, 0], w: 0.066, d: 0.071, tint: 0.85 },
        { on: elbow, at: [0, -0.115, 0], w: 0.059, d: 0.064 },
        { on: elbow, at: [0, -0.18, 0], w: 0.049, d: 0.054 },
        { on: elbow, at: [0, -0.222, 0], w: 0.04, d: 0.046, also: [wrist, 0.35], tint: 0.85 },
        { on: wrist, at: [0, -0.012, 0], w: 0.036, d: 0.046, also: [elbow, 0.2] },
      ],
      { seg: 26, steps: 5, start: 0, shape: (q, u) => (u > 0.68 && u < 0.86 ? Math.sin(u * 160) * 0.0022 : 0) - (Math.abs(((q * 4) % 1) - 0.5) < 0.03 ? 0.002 : 0), shade: (q, u) => 1 - 0.55 * Math.max(0, Math.sin(q * 9 + u * 5)) * Math.max(0, 0.45 - Math.abs(u - 0.4)) }
    );
    glove(t, orange, a, [-0.036, -0.1, 0], { r: 0.0142, tint: 1 });
    // Leather patch on the shoulder
    t.loft(
      brown,
      [
        { on: shoulder, at: [-s * 0.022, 0.028, 0], w: 0.057, d: 0.074, also: [chest, 0.62] },
        { on: shoulder, at: [s * 0.004, 0.0, 0], w: 0.066, d: 0.073, also: [chest, 0.32] },
        { on: shoulder, at: [s * 0.007, -0.055, 0], w: 0.061, d: 0.067, also: [chest, 0.05] },
      ],
      { seg: 24, steps: 4, start: 0.012, end: 0 }
    );
  }

  // ---------------------------------------------------------------- harness, belt and tools
  t.add(brown, band(0.164, 0.12, 0.042, 0.007, 44), pelvis, [0, 0.045, -0.004]);
  t.hard(pelvis, (k) => {
    k.block(0.052, 0.046, 0.012, k.mats.brass, { y: 0.045, z: 0.125, cut: 0.01 });
    k.block(0.03, 0.024, 0.014, k.mats.bore, { y: 0.045, z: 0.127, cut: 0.004 });
    // Hammer on the left hip, wrench on the right
    k.turn([[-0.03, 0.017], [0.02, 0.017], [0.03, 0.02], [0.052, 0.02], [0.052, 0]], k.mats.steel, { x: 0.186, y: 0.018, z: -0.01 });
    k.block(0.018, 0.2, 0.026, k.mats.copper, { x: 0.188, y: -0.09, z: -0.006, rx: 0.04, cut: 0.006 });
    k.slab([[-0.018, 0.09], [-0.026, 0.13], [-0.012, 0.15], [-0.008, 0.125], [0.008, 0.125], [0.012, 0.15], [0.026, 0.13], [0.018, 0.09], [0.012, -0.08], [0.018, -0.1], [0, -0.115], [-0.018, -0.1], [-0.012, -0.08]], 0.011, k.mats.bright, { x: -0.184, y: -0.05, z: -0.05, rx: 0.12 });
  });
  // Pouches on the back of the belt, one of them never closed again
  for (const [x, z, ry, w, open] of [[0.105, -0.115, Math.PI - 0.6, 0.075, 0], [-0.105, -0.115, Math.PI + 0.6, 0.075, 1], [0, -0.14, Math.PI, 0.09, 0]] as const) {
    const at = euler(0, ry, 0, [x, 0.012, z]);
    t.loft(canvas, [
      { on: pelvis, at: [x, -0.05, z], w: w / 2, d: 0.022, sq: 4, tint: 0.8 },
      { on: pelvis, at: [x, -0.02, z], w: w / 2 + 0.003, d: 0.026, sq: 4 },
      { on: pelvis, at: [x, 0.03, z], w: w / 2, d: 0.022, sq: 4 },
    ], { seg: 20, steps: 3, start: 0.004, end: open ? undefined : 0.004, across: [Math.cos(ry), 0, -Math.sin(ry)] });
    t.hard(pelvis, (k) => {
      if (!open) k.block(w * 1.04, 0.034, 0.008, k.mats.rubber, { y: 0.012, z: 0.028, cut: 0.005 });
      k.block(0.012, 0.014, 0.012, k.mats.brass, { y: open ? 0.0 : -0.002, z: 0.03 });
      if (open) for (let i = 0; i < 4; i++) k.turn([[0, 0.006], [0.07 + i * 0.008, 0.006], [0.075 + i * 0.008, 0]], [k.mats.yellow, k.mats.steel, k.mats.copper, k.mats.shell][i], { x: -0.022 + i * 0.015, y: 0.0, rx: -Math.PI / 2 + (i - 1.5) * 0.08, seg: 8 });
    }, at);
  }
  for (const s of [-1, 1]) {
    strap(t, brown, [
      { on: pelvis, at: [s * 0.085, 0.05, 0.116], also: [spine, 0.3] },
      { on: spine, at: [s * 0.086, 0.07, 0.106], also: [chest, 0.3] },
      { on: chest, at: [s * 0.088, 0.07, 0.123] },
      { on: chest, at: [s * 0.093, 0.165, 0.103] },
      { on: chest, at: [s * 0.095, 0.216, 0.025] },
      { on: chest, at: [s * 0.093, 0.2, -0.065] },
      { on: chest, at: [s * 0.082, 0.12, -0.112] },
      { on: chest, at: [s * 0.07, 0.0, -0.114], also: [spine, 0.3] },
      { on: spine, at: [s * 0.066, 0.02, -0.108], also: [pelvis, 0.4] },
    ], 0.019, 0.004);
  }
  strap(t, brown, [
    { on: chest, at: [-0.1, 0.09, 0.118] },
    { on: chest, at: [0, 0.088, 0.142] },
    { on: chest, at: [0.1, 0.09, 0.118] },
  ], 0.014, 0.004, [0, 1, 0]);
  t.hard(chest, (k) => {
    k.block(0.034, 0.036, 0.01, k.mats.brass, { y: 0.088, z: 0.146, cut: 0.008 });
    // Lamp and a pencil on the strap
    k.turn([[0, 0.019], [0.028, 0.021], [0.028, 0.016], [0.018, 0.014]], k.mats.steel, { x: 0.09, y: 0.13, z: 0.118 });
    k.add(new THREE.CircleGeometry(0.015, 14), lamp, { x: 0.09, y: 0.13, z: 0.14 });
    k.turn([[0, 0.004], [0.085, 0.004], [0.095, 0]], k.mats.yellow, { x: -0.088, y: 0.1, z: 0.13, rx: Math.PI / 2, seg: 6 });
  });
  const badge = painted(256, 96, (g) => {
    g.fillStyle = '#e8e2d0';
    g.fillRect(6, 6, 244, 84);
    g.fillStyle = '#2b2a28';
    g.font = '700 34px "Arial Narrow", Arial, sans-serif';
    g.fillText('MARCHETTI', 20, 48);
    g.font = '700 18px "Arial Narrow", Arial, sans-serif';
    g.fillText('CHIEF ENGINEER · FIRST WATCH', 20, 74);
  });
  t.add(badge, curved(0.075, 0.028, 0.16), chest, [-0.04, 0.045, 0.129]);

  // ---------------------------------------------------------------- the pack: gas, regulator and three folded friends
  t.hard(chest, (k) => {
    const { steel, frame, bright, brass, shell, yellow, rubber, copper, bore } = k.mats;
    k.prism([[-0.12, -0.13], [0.12, -0.13], [0.14, -0.1], [0.14, 0.13], [0.1, 0.17], [-0.1, 0.17], [-0.14, 0.13], [-0.14, -0.1]], 0.022, frame, { z: -0.135 });
    // Bottles stand upright, the big one worn back to the metal where it is carried
    k.turn([[-0.17, 0], [-0.17, 0.03], [-0.158, 0.05], [0.09, 0.05], [0.128, 0.036], [0.14, 0.018], [0.165, 0.018], [0.165, 0]], shell, { x: -0.072, y: 0.0, z: -0.198, rx: -Math.PI / 2, seg: 24 });
    for (const y of [-0.1, 0.06]) k.ring(0.051, 0.006, steel, { x: -0.072, y, z: -0.198, rx: Math.PI / 2 });
    k.turn([[-0.15, 0], [-0.15, 0.02], [-0.14, 0.034], [0.05, 0.034], [0.08, 0.022], [0.088, 0.012], [0.105, 0.012], [0.105, 0]], yellow, { x: 0.004, y: -0.02, z: -0.186, rx: -Math.PI / 2, seg: 20 });
    k.block(0.036, 0.04, 0.036, brass, { x: -0.072, y: 0.182, z: -0.198, cut: 0.008 });
    k.turn([[0, 0.024], [0.016, 0.024], [0.016, 0.02], [0.01, 0.019]], brass, { x: -0.072, y: 0.19, z: -0.222, ry: Math.PI });
    k.add(new THREE.CircleGeometry(0.0195, 18), k.mats.ceramic, { x: -0.072, y: 0.19, z: -0.2335, ry: Math.PI });
    k.block(0.003, 0.018, 0.002, shell, { x: -0.068, y: 0.193, z: -0.2345, rz: 0.6, cut: 0.001 });
    k.turn([[0, 0.017], [0.01, 0.017], [0.01, 0]], shell, { x: -0.072, y: 0.206, z: -0.198, rx: -Math.PI / 2, seg: 8 });
    k.hose([[-0.09, 0.18, -0.198], [-0.15, 0.17, -0.19], [-0.185, 0.08, -0.14], [-0.18, -0.04, -0.06], [-0.165, -0.1, 0.02]], 0.0085, rubber);
    k.hose([[0.004, 0.09, -0.186], [0.0, 0.14, -0.18], [-0.03, 0.18, -0.19], [-0.055, 0.182, -0.198]], 0.006, copper);
    // Rack: three scraplings folded flat, looking back at whoever follows her
    k.prism([[0.05, -0.14], [0.142, -0.14], [0.142, 0.17], [0.05, 0.17]], 0.012, steel, { z: -0.156 });
    for (let i = 0; i < 3; i++) {
      const y = -0.09 + i * 0.1;
      k.block(0.082, 0.078, 0.062, [yellow, copper, k.mats.ceramic][i], { x: 0.096, y, z: -0.192, cut: 0.018, bevel: 0.006 });
      k.block(0.056, 0.034, 0.012, bore, { x: 0.096, y: y + 0.01, z: -0.224, cut: 0.008 });
      for (const s of [-1, 1]) {
        k.ball(0.0085, lamp, { x: 0.096 + s * 0.014, y: y + 0.01, z: -0.229 });
        k.block(0.01, 0.05, 0.03, frame, { x: 0.096 + s * 0.047, y: y - 0.012, z: -0.19, cut: 0.003 });
        k.turn([[0, 0.006], [0.018, 0.004], [0.02, 0]], bright, { x: 0.096 + s * 0.026, y: y + 0.04, z: -0.19, rx: -Math.PI / 2, seg: 8 });
      }
      k.turn([[0, 0.012], [0.008, 0.012], [0.008, 0]], brass, { x: 0.142, y, z: -0.19, ry: Math.PI / 2, seg: 10 });
    }
    k.slab([[-0.235, 0.0], [-0.16, 0.0], [-0.16, 0.01], [-0.235, 0.01]], 0.1, steel, { x: 0.096, y: -0.142 });
  });

  // ---------------------------------------------------------------- head
  t.loft(canvas, [
    { on: head, at: [0, -0.03, -0.004], w: 0.052, d: 0.056, also: [chest, 0.5] },
    { on: head, at: [0, 0.04, -0.004], w: 0.05, d: 0.056 },
  ], { seg: 18 });
  t.loft(
    hair,
    [
      { on: head, at: [0, 0.112, 0.07], w: 0.056, d: 0.066, tint: 0.95 },
      { on: head, at: [0, 0.118, 0.045], w: 0.07, d: 0.085 },
      { on: head, at: [0, 0.121, 0.0], w: 0.079, d: 0.096 },
      { on: head, at: [0, 0.116, -0.045], w: 0.076, d: 0.092 },
      { on: head, at: [0, 0.112, -0.082], w: 0.057, d: 0.066, tint: 0.92 },
      { on: head, at: [0, 0.118, -0.106], w: 0.028, d: 0.032, tint: 0.72 },
    ],
    { seg: 44, steps: 6, start: 0.012, end: 0.006, shape: (a, u) => Math.abs(Math.sin(a * Math.PI * 11 + u * 2)) * 0.0028 }
  );
  // The knot, wound twice and held with a welding rod
  const knot = Array.from({ length: 15 }, (_, i) => {
    const a = i * 0.72;
    const r = 0.029 - i * 0.0011;
    return { on: head, at: [Math.cos(a) * r, 0.128 + Math.sin(a) * r, -0.12 - i * 0.0018] as [number, number, number], w: 0.017 - Math.abs(i - 7) * 0.0005, tint: 0.9 + (i % 2) * 0.12 };
  });
  t.loft(hair, knot, { seg: 12, steps: 3, start: 0.008, end: 0.012, across: [0, 0, 1] });
  t.hard(head, (k) => k.turn([[-0.075, 0.0028], [0.07, 0.0028], [0.075, 0.005], [0.085, 0.005], [0.087, 0]], k.mats.copper, { x: 0.004, y: 0.13, z: -0.132, ry: Math.PI / 2, rx: 0, rz: 0.5, seg: 8 }));

  // ---------------------------------------------------------------- the mask
  // A stiff shell that stands off her face: broad over the brow, folded to a keel at the chin
  const curve = (stops: Array<[number, number]>, y: number): number => {
    for (let i = 1; i < stops.length; i++) {
      if (y >= stops[i][0]) return THREE.MathUtils.mapLinear(y, stops[i][0], stops[i - 1][0], stops[i][1], stops[i - 1][1]);
    }
    return stops[stops.length - 1][1];
  };
  const pow = (x: number, p: number): number => Math.sign(x) * Math.pow(Math.abs(x), p);
  const shell = (a: number, y: number, out = 0): [number, number, number] => {
    const w = curve([[0.232, 0.05], [0.222, 0.08], [0.2, 0.096], [0.04, 0.097], [0.02, 0.094], [-0.07, 0.062]], y) + out;
    const d = curve([[0.232, 0.05], [0.222, 0.084], [0.2, 0.107], [0.18, 0.112], [0.035, 0.112], [0.018, 0.108], [-0.07, 0.092]], y) + out;
    const chin = THREE.MathUtils.clamp((0.03 - y) / 0.1, 0, 1);
    const keel = 0.013 * chin * Math.max(0, 1 - Math.abs(a) / 0.8);
    return [w * pow(Math.sin(a), 0.86 + chin * 0.3), y, 0.012 + d * pow(Math.cos(a), 0.7 + chin * 0.4) + keel];
  };
  const reach = (y: number): number => curve([[0.232, 1.2], [0.2, 1.62], [0.1, 1.78], [0.03, 1.72], [-0.07, 1.25]], y);
  const high = (w: number): number => 0.232 - 0.302 * w;
  t.hard(head, (k) => {
    k.add(sheet((u, w) => shell((0.5 - u) * -2 * reach(high(w)), high(w)), 44, 40, 0.004), k.mats.ceramic);
    // Rolled rim all the way round
    const edge = Array.from({ length: 73 }, (_, i): [number, number, number] => {
      const q = i / 72;
      if (q < 0.18) return shell(THREE.MathUtils.lerp(-1, 1, q / 0.18) * reach(0.232), 0.232);
      if (q < 0.5) return shell(reach(0.232 - ((q - 0.18) / 0.32) * 0.302), 0.232 - ((q - 0.18) / 0.32) * 0.302);
      if (q < 0.68) return shell(THREE.MathUtils.lerp(1, -1, (q - 0.5) / 0.18) * reach(-0.07), -0.07);
      return shell(-reach(-0.07 + ((q - 0.68) / 0.32) * 0.302), -0.07 + ((q - 0.68) / 0.32) * 0.302);
    });
    k.hose(edge, 0.0042, k.mats.rubber);
    // Worn stripe over the brow and the bolts of the chin plate
    k.add(sheet((u, w) => shell((0.5 - u) * -2.9, 0.205 - w * 0.016, 0.0012), 40, 2), k.mats.yellow);
    for (const a of [-1.25, -0.75, 0.75, 1.25]) k.ball(0.0045, k.mats.bright, { x: shell(a, 0.032)[0], y: 0.032, z: shell(a, 0.032)[2] });
  });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c1a14, roughness: 0.08, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, emissive: 0x1d5b3c, emissiveIntensity: 0.35 });
  t.hard(head, (k) => {
    const { frame, bright, rubber, yellow } = k.mats;
    k.block(0.124, 0.06, 0.02, frame, { y: 0.128, z: 0.122, cut: 0.01, bevel: 0.004 });
    k.block(0.102, 0.04, 0.02, rubber, { y: 0.128, z: 0.125, cut: 0.004 });
    k.add(new THREE.BoxGeometry(0.096, 0.034, 0.004), glass, { y: 0.128, z: 0.1345 });
    for (const [x, y] of [[-0.054, 0.151], [0.054, 0.151], [-0.054, 0.105], [0.054, 0.105]]) k.ball(0.004, bright, { x, y, z: 0.132 });
    for (const s of [-1, 1]) {
      k.turn([[0, 0.026], [0.012, 0.026], [0.018, 0.02], [0.018, 0]], yellow, { x: s * 0.094, y: 0.122, z: 0.004, ry: (s * Math.PI) / 2, seg: 14 });
    }
  });
  t.add(black, band(0.0825, 0.1, 0.022, 0.004), head, euler(-0.12, 0, 0, [0, 0.128, 0]));
  // What Pim painted on it, aged seven
  const smile = painted(512, 512, (g) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#c4361e';
    g.lineWidth = 22;
    g.beginPath();
    g.moveTo(92, 300);
    g.bezierCurveTo(150, 432, 350, 440, 418, 282);
    g.stroke();
    g.beginPath();
    g.moveTo(74, 312);
    g.lineTo(112, 288);
    g.moveTo(396, 272);
    g.lineTo(438, 292);
    g.stroke();
    g.fillStyle = '#e8a0a0';
    g.beginPath();
    g.ellipse(70, 236, 32, 26, 0, 0, 7);
    g.ellipse(444, 226, 32, 26, 0, 0, 7);
    g.fill();
    // A flower and a rocket, because there was room
    g.strokeStyle = '#2f6fae';
    g.lineWidth = 10;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath();
      g.arc(408 + Math.cos(a) * 24, 62 + Math.sin(a) * 24, 13, 0, 7);
      g.stroke();
    }
    g.fillStyle = '#eab52c';
    g.beginPath();
    g.arc(408, 62, 13, 0, 7);
    g.fill();
    g.strokeStyle = '#2b2a28';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(84, 104);
    g.lineTo(84, 52);
    g.lineTo(104, 24);
    g.lineTo(124, 52);
    g.lineTo(124, 104);
    g.closePath();
    g.moveTo(84, 92);
    g.lineTo(64, 116);
    g.moveTo(124, 92);
    g.lineTo(144, 116);
    g.stroke();
    g.font = '700 40px "Comic Sans MS", "Marker Felt", cursive';
    g.fillStyle = '#2b2a28';
    g.fillText('ONA', 200, 74);
  }, 0.45);
  t.add(smile, sheet((u, w) => shell((0.5 - u) * -2.1, 0.2 - w * 0.225, 0.0015), 32, 32), head);

  t.finish();
  return assembleRig(walker, top, {
    lights: [{ mat: lamp, idle: 1.2, combat: 1.9 }],
    crown: [0, 0.24, 0],
    before: freeHand(top, PLAN.upper + PLAN.fore),
  });
}
