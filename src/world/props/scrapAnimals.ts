import { M, TINT, type Matter } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import type { Samples } from './library';

/**
 * Oona Marchetti's little animals, welded from whatever was left over. Eighteen maps, eighteen animals, one hidden
 * on each. Between 0.15 and 0.4 m high; front towards +Z.
 */
export const ANIMALS = [
  'hedgehog', 'owl', 'snail', 'giraffe', 'duck', 'cat', 'crab', 'whale', 'mouse',
  'turtle', 'heron', 'fox', 'beetle', 'horse', 'octopus', 'penguin', 'dachshund', 'elephant',
] as const;
export type Animal = (typeof ANIMALS)[number];

const STEEL = M.steel(0x7c8285, { rough: 0.42, wear: 0.6 });
const DARK = M.cast(0x34383b, { wear: 0.7 });
const BRASS = M.polished(TINT.brass, { rough: 0.32 });
const COPPER = M.steel(TINT.copper, { rough: 0.38 });
const RUST = M.cast(TINT.rust, { rough: 0.8, metal: 0.3 });

const nut = (m: Model, r: number, at: V3, mat: Matter = STEEL, rot: V3 = [90, 0, 0]): Model => m.cyl(r, r * 0.9, mat, { at, rot, sides: 6, bevel: r * 0.12 });
const eye = (m: Model, at: V3, r = 0.009): Model => m.ball(r, BRASS, { at, sides: 8 }).ball(r * 0.6, M.gloss(0x111111), { at: [at[0], at[1], at[2] + r * 0.62], sides: 6 });
/** Bent rod with a bead of weld at each end */
const rod = (m: Model, pts: V3[], r: number, mat: Matter = DARK): Model => {
  m.tube(pts, r, mat, { sides: 7, corner: 0.02 });
  for (const p of [pts[0], pts[pts.length - 1]]) m.ball(r * 1.5, RUST, { at: p, sides: 6 });
  return m;
};
const spring = (m: Model, from: V3, to: V3, turns: number, r: number, wire: number, mat: Matter = STEEL): Model => {
  const pts: V3[] = [];
  const n = turns * 8;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * Math.PI * 2;
    pts.push([from[0] + (to[0] - from[0]) * t + Math.cos(a) * r, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t + Math.sin(a) * r]);
  }
  return m.tube(pts, wire, mat, { sides: 5, segments: n });
};

const BUILD: Record<Animal, (m: Model) => void> = {
  hedgehog(m) {
    m.ball(0.075, DARK, { at: [0, 0.075, 0], sides: 14 });
    m.lathe([[0.045, 0], [0.028, 0.05], [0.008, 0.075]], COPPER, { at: [0, 0.062, 0.055], rot: [84, 0, 0], sides: 10 });
    nut(m, 0.011, [0, 0.066, 0.128], DARK);
    for (const s of [-1, 1]) eye(m, [s * 0.024, 0.09, 0.084]);
    // Old wood screws for spines
    for (let i = 0; i < 54; i++) {
      const a = i * 2.4;
      const t = 0.12 + (i / 54) * 1.25;
      const d: V3 = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
      if (d[2] > 0.62) continue;
      m.tube([[d[0] * 0.066, 0.075 + d[1] * 0.066, d[2] * 0.066], [d[0] * 0.124, 0.075 + d[1] * 0.124, d[2] * 0.124 - 0.012]], 0.0045, i % 5 ? STEEL : BRASS, { sides: 5, r2: 0.0012 });
    }
    for (const [x, z] of [[-0.035, 0.04], [0.035, 0.04], [-0.035, -0.04], [0.035, -0.04]]) nut(m, 0.013, [x, 0.006, z], STEEL, [0, 0, 0]);
  },
  owl(m) {
    m.lathe([[0.05, 0], [0.075, 0.05], [0.07, 0.13], [0.045, 0.18]], COPPER, { sides: 16 });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) m.cyl(0.016, 0.004, r % 2 ? STEEL : BRASS, { at: [(i - 2.5) * 0.02, 0.04 + r * 0.028, 0.068 - Math.abs(i - 2.5) * 0.007], rot: [80, 0, 0], sides: 8, bevel: 0.001 });
    for (const s of [-1, 1]) {
      m.cyl(0.034, 0.012, STEEL, { at: [s * 0.032, 0.175, 0.045], rot: [90, 0, 0], sides: 14 });
      m.cyl(0.022, 0.006, BRASS, { at: [s * 0.032, 0.175, 0.057], rot: [90, 0, 0], sides: 12 });
      m.ball(0.012, M.gloss(0x0e0e10), { at: [s * 0.032, 0.175, 0.063], sides: 8 });
      m.plate([[0, 0], [0.05, 0.01], [0.034, 0.11], [0.008, 0.13]].map(([x, y]) => [s * x, y] as [number, number]), 0.005, DARK, { at: [s * 0.062, 0.03, 0], rot: [0, s * 70, 0] });
      rod(m, [[s * 0.028, 0.2, 0.02], [s * 0.05, 0.238, 0.02]], 0.006);
    }
    m.lathe([[0.012, 0], [0, 0.03]], RUST, { at: [0, 0.17, 0.056], rot: [130, 0, 0], sides: 6 });
    m.box(0.13, 0.014, 0.05, M.wood(0x4a3422), { at: [0, -0.002, 0.02] });
  },
  snail(m) {
    m.tube([[0, 0.014, -0.11], [0, 0.016, 0], [0, 0.026, 0.07], [0, 0.07, 0.1]], 0.02, STEEL, { sides: 10, r2: 0.014 });
    // Clock spring for a shell
    const pts: V3[] = [];
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 6;
      const r = 0.012 + (i / 60) * 0.066;
      pts.push([0, 0.098 + Math.sin(a) * r, -0.02 + Math.cos(a) * r]);
    }
    m.tube(pts, 0.012, BRASS, { sides: 6, segments: 60 });
    for (const s of [-1, 1]) {
      rod(m, [[s * 0.006, 0.076, 0.1], [s * 0.022, 0.118, 0.112]], 0.003, STEEL);
      eye(m, [s * 0.022, 0.122, 0.113], 0.007);
    }
  },
  giraffe(m) {
    m.cyl(0.036, 0.12, RUST, { at: [0, 0.16, -0.06], rot: [90, 0, 0], sides: 12 });
    for (const [x, z] of [[-0.024, 0.046], [0.024, 0.046], [-0.024, -0.046], [0.024, -0.046]]) rod(m, [[x, 0.15, z], [x * 1.4, 0.005, z * 1.2]], 0.006);
    spring(m, [0, 0.18, 0.045], [0, 0.36, 0.085], 9, 0.014, 0.004, BRASS);
    m.lathe([[0.02, 0], [0.022, 0.03], [0.012, 0.07]], RUST, { at: [0, 0.37, 0.075], rot: [105, 0, 0], sides: 8 });
    for (const s of [-1, 1]) {
      rod(m, [[s * 0.009, 0.38, 0.078], [s * 0.012, 0.415, 0.07]], 0.003, STEEL);
      eye(m, [s * 0.018, 0.378, 0.1], 0.006);
    }
    for (let i = 0; i < 9; i++) nut(m, 0.009, [Math.cos(i * 2.2) * 0.034, 0.16 + Math.sin(i * 2.2) * 0.034, -0.04 + (i / 9) * 0.09], BRASS, [0, 0, 0]);
    rod(m, [[0, 0.17, -0.06], [0, 0.11, -0.085]], 0.003);
  },
  duck(m) {
    m.lathe([[0.02, 0], [0.06, 0.03], [0.068, 0.06], [0.04, 0.09]], BRASS, { at: [0, 0.02, 0], sides: 16 });
    m.ball(0.036, BRASS, { at: [0, 0.145, 0.04], sides: 12 });
    m.box(0.036, 0.008, 0.04, COPPER, { at: [0, 0.13, 0.084], bevel: 0.003, rot: [8, 0, 0] });
    for (const s of [-1, 1]) {
      eye(m, [s * 0.022, 0.158, 0.064]);
      m.plate([[0, 0], [0.08, 0.012], [0.05, 0.04], [0.005, 0.036]].map(([x, y]) => [x - 0.04, y] as [number, number]), 0.006, STEEL, { at: [s * 0.068, 0.05, -0.012], rot: [0, 90, 0] });
      nut(m, 0.02, [s * 0.028, 0.008, 0.02], DARK, [0, 0, 0]);
    }
    rod(m, [[0, 0.1, -0.05], [0, 0.135, -0.082]], 0.007);
  },
  cat(m) {
    m.lathe([[0.056, 0], [0.05, 0.07], [0.03, 0.14]], DARK, { sides: 14 });
    m.ball(0.043, DARK, { at: [0, 0.17, 0.012], sides: 12 });
    for (const s of [-1, 1]) {
      m.lathe([[0.016, 0], [0.001, 0.034]], STEEL, { at: [s * 0.024, 0.2, 0.01], sides: 4 });
      eye(m, [s * 0.017, 0.176, 0.05]);
      for (const k of [-1, 0, 1]) m.tube([[s * 0.01, 0.158, 0.052], [s * 0.06, 0.158 + k * 0.012, 0.05]], 0.0012, STEEL, { sides: 4 });
      nut(m, 0.017, [s * 0.026, 0.008, 0.05], STEEL, [0, 0, 0]);
    }
    nut(m, 0.007, [0, 0.162, 0.058], COPPER);
    rod(m, [[0, 0.02, -0.05], [0.07, 0.03, -0.07], [0.1, 0.09, -0.04], [0.085, 0.14, -0.03]], 0.008);
  },
  crab(m) {
    m.lathe([[0.03, 0], [0.085, 0.012], [0.08, 0.03], [0.04, 0.05], [0, 0.055]], RUST, { at: [0, 0.045, 0], sides: 14 });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) rod(m, [[s * 0.07, 0.06, -0.03 + i * 0.028], [s * 0.115, 0.09, -0.04 + i * 0.036], [s * 0.135, 0.004, -0.05 + i * 0.045]], 0.0055);
      rod(m, [[s * 0.06, 0.06, 0.05], [s * 0.1, 0.07, 0.09]], 0.008);
      // Pliers for claws
      m.box(0.014, 0.014, 0.06, STEEL, { at: [s * 0.094, 0.066, 0.118], rot: [0, s * 14, 0] }).box(0.014, 0.014, 0.05, COPPER, { at: [s * 0.116, 0.066, 0.114], rot: [0, -s * 12, 0] });
      rod(m, [[s * 0.018, 0.09, 0.05], [s * 0.022, 0.125, 0.062]], 0.003, STEEL);
      eye(m, [s * 0.022, 0.13, 0.064], 0.008);
    }
  },
  whale(m) {
    m.lathe([[0.004, 0], [0.05, 0.02], [0.074, 0.08], [0.06, 0.16], [0.018, 0.24]], M.steel(0x5c7078, { rough: 0.5 }), { at: [0, 0.074, 0.11], rot: [-90, 0, 0], sides: 16 });
    for (const s of [-1, 1]) {
      m.plate([[0, 0], [0.06, 0.018], [0.052, 0.04], [0, 0.028]].map(([x, y]) => [s * x, y] as [number, number]), 0.005, DARK, { at: [0, 0.075, -0.15], rot: [-80, 0, 0] });
      m.plate([[0, 0], [0.05, -0.02], [0.02, 0.026]].map(([x, y]) => [s * x, y] as [number, number]), 0.005, DARK, { at: [s * 0.06, 0.05, 0.04], rot: [0, 0, -s * 20] });
      eye(m, [s * 0.056, 0.08, 0.076]);
    }
    for (let i = 0; i < 7; i++) m.tube([[(i - 3) * 0.013, 0.03, 0.09], [(i - 3) * 0.013, 0.02, -0.02]], 0.0025, BRASS, { sides: 4 });
    // Copper wire for a spout
    for (let i = 0; i < 5; i++) m.tube([[0, 0.14, 0.03], [Math.cos(i * 1.26) * 0.016, 0.19, 0.03 + Math.sin(i * 1.26) * 0.016], [Math.cos(i * 1.26) * 0.05, 0.18, 0.03 + Math.sin(i * 1.26) * 0.05]], 0.002, COPPER, { sides: 4 });
    m.box(0.09, 0.012, 0.12, M.wood(0x4a3422));
  },
  mouse(m) {
    m.lathe([[0.034, 0], [0.036, 0.03], [0.024, 0.075], [0.004, 0.1]], STEEL, { at: [0, 0.034, -0.045], rot: [90, 0, 0], sides: 12 });
    for (const s of [-1, 1]) {
      m.cyl(0.02, 0.004, BRASS, { at: [s * 0.024, 0.074, 0.01], rot: [80, 0, 0], sides: 12, bevel: 0.001 });
      eye(m, [s * 0.013, 0.05, 0.034], 0.006);
    }
    nut(m, 0.006, [0, 0.035, 0.055], COPPER);
    m.tube([[0, 0.03, -0.045], [0.03, 0.012, -0.09], [-0.01, 0.01, -0.13], [0.03, 0.02, -0.16]], 0.003, DARK, { sides: 5 });
    // The cheese is a wedge of brass bearing
    m.plate([[0, 0], [0.05, 0], [0.05, 0.03]], 0.03, BRASS, { at: [0.05, 0, 0.06], rot: [0, -30, 0] });
  },
  turtle(m) {
    m.lathe([[0.078, 0], [0.08, 0.012], [0.062, 0.045], [0.03, 0.062], [0, 0.066]], M.paint(0x4f6b48, { wear: 0.8 }), { at: [0, 0.024, 0], sides: 12, crease: 20 });
    for (let i = 0; i < 7; i++) nut(m, 0.016, i ? [Math.cos(i * 1.047) * 0.042, 0.068, Math.sin(i * 1.047) * 0.042] : [0, 0.088, 0], BRASS, i ? [Math.sin(i * 1.047) * 38, 0, -Math.cos(i * 1.047) * 38] : [0, 0, 0]);
    for (const [x, z] of [[-0.06, 0.05], [0.06, 0.05], [-0.06, -0.05], [0.06, -0.05]]) nut(m, 0.02, [x, 0.012, z], DARK, [0, 0, 0]);
    rod(m, [[0, 0.03, 0.06], [0, 0.05, 0.1]], 0.012, STEEL);
    m.ball(0.021, STEEL, { at: [0, 0.056, 0.112], sides: 10 });
    for (const s of [-1, 1]) eye(m, [s * 0.012, 0.064, 0.126], 0.006);
  },
  heron(m) {
    for (const s of [-1, 1]) rod(m, [[s * 0.016, 0.004, 0.02], [s * 0.014, 0.1, 0], [s * 0.012, 0.19, 0.012]], 0.004, STEEL);
    m.lathe([[0.006, 0], [0.034, 0.05], [0.03, 0.09], [0.012, 0.13]], M.steel(0x6a7880), { at: [0, 0.205, -0.07], rot: [78, 0, 0], sides: 12 });
    m.tube([[0, 0.23, 0.045], [0, 0.28, 0.075], [0, 0.33, 0.04], [0, 0.375, 0.055]], 0.0085, STEEL, { sides: 7 });
    m.ball(0.017, STEEL, { at: [0, 0.38, 0.062], sides: 9 });
    m.tube([[0, 0.38, 0.07], [0, 0.365, 0.15]], 0.006, BRASS, { sides: 6, r2: 0.001 });
    for (const s of [-1, 1]) eye(m, [s * 0.012, 0.386, 0.07], 0.005);
    m.tube([[0, 0.392, 0.05], [0, 0.388, 0.0]], 0.003, DARK, { sides: 5, r2: 0.001 });
    m.cyl(0.06, 0.008, DARK, { sides: 16 });
  },
  fox(m) {
    const red = M.cast(0x94482a, { metal: 0.35 });
    m.lathe([[0.034, 0], [0.036, 0.06], [0.026, 0.12]], red, { at: [0, 0.1, -0.06], rot: [90, 0, 0], sides: 10 });
    for (const [x, z] of [[-0.022, 0.044], [0.022, 0.044], [-0.022, -0.044], [0.022, -0.044]]) rod(m, [[x, 0.09, z], [x, 0.005, z + 0.004]], 0.006);
    m.lathe([[0.034, 0], [0.024, 0.03], [0.005, 0.07]], red, { at: [0, 0.15, 0.066], rot: [100, 0, 0], sides: 8 });
    nut(m, 0.007, [0, 0.138, 0.14], DARK);
    for (const s of [-1, 1]) {
      m.lathe([[0.013, 0], [0.001, 0.04]], red, { at: [s * 0.02, 0.174, 0.066], rot: [0, 0, -s * 14], sides: 4 });
      eye(m, [s * 0.014, 0.16, 0.098], 0.006);
    }
    m.lathe([[0.008, 0], [0.03, 0.05], [0.026, 0.09], [0.002, 0.14]], COPPER, { at: [0, 0.11, -0.055], rot: [-60, 0, 0], sides: 9 });
  },
  beetle(m) {
    m.lathe([[0.066, 0], [0.066, 0.02], [0.04, 0.044], [0, 0.05]], M.gloss(0x24443e, { metal: 0.8 }), { at: [0, 0.03, -0.01], sides: 16 });
    m.box(0.003, 0.004, 0.1, BRASS, { at: [0, 0.079, -0.02], bevel: 0 });
    m.ball(0.024, DARK, { at: [0, 0.046, 0.064], sides: 10 });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) rod(m, [[s * 0.055, 0.04, -0.04 + i * 0.036], [s * 0.095, 0.06, -0.05 + i * 0.044], [s * 0.11, 0.003, -0.06 + i * 0.052]], 0.004);
      m.tube([[s * 0.01, 0.056, 0.082], [s * 0.034, 0.08, 0.12], [s * 0.012, 0.1, 0.14]], 0.004, STEEL, { sides: 5, r2: 0.001 });
      eye(m, [s * 0.017, 0.054, 0.08], 0.005);
    }
  },
  horse(m) {
    m.cyl(0.036, 0.13, STEEL, { at: [0, 0.16, -0.065], rot: [90, 0, 0], sides: 12 });
    for (const [x, z, k] of [[-0.024, 0.05, 0.03], [0.024, 0.05, -0.01], [-0.024, -0.05, 0.02], [0.024, -0.05, -0.03]]) {
      rod(m, [[x, 0.15, z], [x, 0.08, z + k], [x, 0.012, z + k * 0.6]], 0.007);
      nut(m, 0.012, [x, 0.006, z + k * 0.6], BRASS, [0, 0, 0]);
    }
    m.tube([[0, 0.17, 0.055], [0, 0.25, 0.1]], 0.019, STEEL, { sides: 9, r2: 0.014 });
    m.lathe([[0.019, 0], [0.018, 0.03], [0.011, 0.075]], STEEL, { at: [0, 0.262, 0.085], rot: [118, 0, 0], sides: 9 });
    for (let i = 0; i < 9; i++) m.tube([[0, 0.19 + i * 0.01, 0.052 + i * 0.0055], [0.004 * (i % 3) - 0.004, 0.186 + i * 0.01, 0.022 + i * 0.006]], 0.0035, COPPER, { sides: 4 });
    for (const s of [-1, 1]) eye(m, [s * 0.013, 0.256, 0.11], 0.005);
    for (let i = 0; i < 5; i++) m.tube([[0, 0.175, -0.066], [(i - 2) * 0.006, 0.15, -0.105], [(i - 2) * 0.01, 0.08, -0.112]], 0.003, COPPER, { sides: 4 });
  },
  octopus(m) {
    m.lathe([[0.034, 0], [0.056, 0.04], [0.052, 0.09], [0.026, 0.125], [0, 0.13]], COPPER, { at: [0, 0.05, 0], sides: 16 });
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * (Math.PI / 4);
      const c = Math.cos(a);
      const s = Math.sin(a);
      m.tube([[c * 0.03, 0.06, s * 0.03], [c * 0.07, 0.05, s * 0.07], [c * 0.1, 0.008, s * 0.1], [c * 0.145, 0.01, s * 0.145], [c * 0.15 - s * 0.02, 0.035, s * 0.15 + c * 0.02]], 0.0095, STEEL, { sides: 7, r2: 0.003 });
    }
    for (const s of [-1, 1]) eye(m, [s * 0.022, 0.1, 0.05], 0.012);
    // One arm holds a spanner
    m.box(0.012, 0.1, 0.005, BRASS, { at: [0.12, 0.03, 0.09], rot: [0, 30, 12] });
  },
  penguin(m) {
    m.lathe([[0.045, 0], [0.058, 0.05], [0.048, 0.12], [0.03, 0.15]], DARK, { at: [0, 0.008, 0], sides: 14 });
    m.ball(0.038, DARK, { at: [0, 0.176, 0.004], sides: 12 });
    m.plate([[-0.026, 0], [0.026, 0], [0.032, 0.05], [0.02, 0.1], [-0.02, 0.1], [-0.032, 0.05]], 0.006, M.steel(0xa8acae), { at: [0, 0.03, 0.052], rot: [-4, 0, 0] });
    m.lathe([[0.01, 0], [0, 0.034]], BRASS, { at: [0, 0.17, 0.036], rot: [96, 0, 0], sides: 6 });
    for (const s of [-1, 1]) {
      eye(m, [s * 0.015, 0.188, 0.034], 0.006);
      m.plate([[0, 0], [0.018, -0.02], [0.014, -0.09], [0.002, -0.08]].map(([x, y]) => [s * x, y] as [number, number]), 0.005, STEEL, { at: [s * 0.05, 0.13, 0], rot: [0, 0, s * 14] });
      m.box(0.03, 0.008, 0.045, BRASS, { at: [s * 0.022, 0, 0.03], bevel: 0.002 });
    }
  },
  dachshund(m) {
    spring(m, [0, 0.075, -0.12], [0, 0.075, 0.1], 14, 0.026, 0.0055, RUST);
    m.cyl(0.02, 0.22, DARK, { at: [0, 0.075, -0.12], rot: [90, 0, 0], sides: 9 });
    for (const [x, z] of [[-0.024, 0.09], [0.024, 0.09], [-0.024, -0.11], [0.024, -0.11]]) rod(m, [[x, 0.06, z], [x, 0.006, z]], 0.007);
    m.ball(0.026, RUST, { at: [0, 0.115, 0.125], sides: 10 });
    m.lathe([[0.017, 0], [0.01, 0.055]], RUST, { at: [0, 0.112, 0.138], rot: [98, 0, 0], sides: 8 });
    nut(m, 0.008, [0, 0.105, 0.198], DARK);
    for (const s of [-1, 1]) {
      m.plate([[-0.012, 0], [0.012, 0], [0.014, -0.046], [-0.014, -0.046]], 0.004, COPPER, { at: [s * 0.026, 0.128, 0.122], rot: [0, s * 80, 0] });
      eye(m, [s * 0.012, 0.126, 0.146], 0.0055);
    }
    rod(m, [[0, 0.085, -0.12], [0, 0.13, -0.16]], 0.004);
  },
  elephant(m) {
    const grey = M.steel(0x6c7276, { rough: 0.55 });
    m.ball(0.078, grey, { at: [0, 0.14, -0.03], sides: 14 });
    for (const [x, z] of [[-0.036, 0.02], [0.036, 0.02], [-0.036, -0.07], [0.036, -0.07]]) m.cyl(0.02, 0.1, DARK, { at: [x, 0, z], sides: 9 });
    m.ball(0.048, grey, { at: [0, 0.18, 0.062], sides: 12 });
    m.tube([[0, 0.17, 0.1], [0, 0.11, 0.128], [0, 0.06, 0.125], [0, 0.05, 0.155]], 0.015, STEEL, { sides: 8, r2: 0.008 });
    for (const s of [-1, 1]) {
      m.cyl(0.046, 0.005, COPPER, { at: [s * 0.062, 0.18, 0.046], rot: [76, s * 34, 0], sides: 14, bevel: 0.001 });
      eye(m, [s * 0.024, 0.196, 0.1]);
      m.tube([[s * 0.022, 0.15, 0.1], [s * 0.034, 0.13, 0.145]], 0.006, M.ceramic(0xc4bca4), { sides: 6, r2: 0.001 });
    }
    rod(m, [[0, 0.16, -0.1], [0, 0.1, -0.12]], 0.004);
  },
};

export const scrapAnimal = prop((m, kind: Animal) => BUILD[kind](m));

export const samples = (): Samples => ({
  animals: { width: 5, build: (s) => ANIMALS.forEach((a, i) => s.put(scrapAnimal(a), ((i % 9) - 4) * 0.5, i < 9 ? 0 : 0.5, 20, { scale: 1.4 })) },
});
