import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, scuff, text } from '../stage/prints';
import { IRON, OAK, PINE, ZINC } from './gardenKit';
import { add3, leaf, limb, pick, rgb, seeded, stalk } from './leafKit';
import type { Samples } from './library';
import { growVeg, pumpkin } from './plantCrops';
import { blossom } from './plantTrees';

/** The working farm on the Hydroponics deck: hanging gutters, a tractor, and one pumpkin that nobody said when to stop watering. */

const TAU = Math.PI * 2;
const HEART = { color: 0x55803a, rim: 0x9aa858, rimDepth: 0.25, rows: 4, fold: 0.2, droop: 0.8, wave: 0.08, ts: [0, 0.05, 0.3, 0.65, 1], outline: (t: number) => (t === 0 ? 0.5 : t < 0.1 ? 0.86 : t < 0.4 ? 1 : t < 0.8 ? 0.62 : 0) };

/** Creeping pumpkin vine over a line of points (own coordinates, the ground at each), leaves as big as umbrellas at `size` 1 */
export const vine = prop((m, line: V3[], size: number = 1, seed: number = 1) => {
  const r = seeded(seed + 1201);
  const k = size;
  const pts = line.map((p, i): V3 => add3(p, [Math.sin(i * 1.3 + seed) * 0.12 * k, (0.05 + 0.05 * Math.abs(Math.sin(i * 1.9 + seed))) * k, Math.cos(i * 1.7 + seed) * 0.12 * k]));
  limb(m, pts, 0.075 * k, 0.02 * k, { color: 0x7f9648, end: 0x93a858, sides: 7, smooth: 2 });
  pts.forEach((q, i) => {
    if (i === 0) return;
    const p = pts[i - 1];
    const a = Math.atan2(q[2] - p[2], q[0] - p[0]);
    const late = 1 - (0.35 * i) / pts.length;
    for (const side of [-1, 1]) {
      if (r() < 0.28) continue;
      const b = a + side * (1.1 + r() * 0.7);
      const h = (0.2 + r() * 0.26) * k * late;
      const from = add3(q, [(p[0] - q[0]) * r() * 0.8, 0, (p[2] - q[2]) * r() * 0.8]);
      const head = add3(from, [Math.cos(b) * 0.2 * k, h, Math.sin(b) * 0.2 * k]);
      stalk(m, [from, head], 0.016 * k, 0x8aa050, [0, 0.12], 0.011 * k, 1);
      const l = (0.5 + r() * 0.34) * k * late;
      leaf(m, HEART, { at: head, dir: [Math.cos(b), 0.12, Math.sin(b)], len: l, width: l * 1.12, color: rgb(pick(r, [0x4f7a38, 0x5d883e, 0x466c34, 0x7f8c44])), shade: 0.75 + (h / k) * 0.9, sway: [0.12, 0.22] });
    }
    if (i % 4 === 2) blossom(m, add3(q, [0.1, 0.26 * k, 0.05]), [0.2, 1, 0.2], 0.15 * k, rgb(0xd09a30), rgb(0xa86a1a), r, 5, [0.05, 0.1]);
    if (i % 5 === 4) for (let t = 0; t < 1; t++) {
      const c: V3[] = Array.from({ length: 9 }, (_, j) => add3(q, [Math.cos(j * 1.5) * 0.05 * k + j * 0.012 * k, 0.05 + j * 0.045 * k, Math.sin(j * 1.5) * 0.05 * k]));
      stalk(m, c, 0.006 * k, 0x93a858, [0, 0.12], 0.003, 1);
    }
  });
});

const scaleFace = print('farm-scale', 384, 384, (g, w, h, rnd) => {
  g.fillStyle = '#6f3322';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#d9d2ba';
  g.beginPath();
  g.arc(w / 2, h / 2, 190, 0, 7);
  g.fill();
  g.save();
  g.translate(w / 2, h / 2);
  for (let i = 0; i <= 40; i++) {
    g.save();
    g.rotate(((i / 40) * 270 - 135) * (Math.PI / 180));
    g.fillStyle = '#23282b';
    g.fillRect(-2, -176, i % 5 ? 3 : 6, i % 5 ? 14 : 26);
    g.restore();
  }
  g.restore();
  for (let i = 0; i <= 8; i++) {
    const a = ((i / 8) * 270 - 135 - 90) * (Math.PI / 180);
    text(g, String(i * 125), w / 2 + Math.cos(a) * 124, h / 2 + Math.sin(a) * 124 + 12, 32, '#23282b', { align: 'center', font: FONT.sign });
  }
  text(g, 'kg', w / 2, h / 2 + 74, 40, '#23282b', { align: 'center', font: FONT.sign });
  text(g, 'and then some', w / 2, h / 2 + 132, 34, '#8a4a22', { align: 'center', font: FONT.hand });
  scuff(g, w, h, rnd, 0.25);
});

/** Prize rosette with ribbons, 0.5 m across, flat against what is behind it (z = 0) */
export const rosette = prop((m, words: string = '1st', color: number = 0x3f5f86, w: number = 0.5) => {
  const cloth = M.cloth(color);
  const pale = M.cloth(0xd2c8a8);
  for (const [r, z, mat, n] of [[0.5, 0.012, cloth, 22], [0.4, 0.03, pale, 18], [0.3, 0.05, cloth, 16]] as const) {
    for (let i = 0; i < n; i++) m.box((TAU * r * w) / n + 0.006, r * w, 0.008, mat, { at: [-Math.sin((i / n) * TAU) * 0.001, 0, z + (i % 2) * 0.006], rot: [i % 2 ? 9 : -4, 0, (i / n) * 360], bevel: 0 });
  }
  m.cyl(0.21 * w, 0.02, M.paper(0xdcd4bc), { at: [0, 0, 0.055], rot: [90, 0, 0], sides: 20 });
  m.print(rosetteWords(words), 0.36 * w, 0.36 * w, { at: [0, 0, 0.078] });
  for (const s of [-1, 1]) m.box(0.16 * w, 0.95 * w, 0.006, s > 0 ? cloth : pale, { at: [s * 0.13 * w, -1.25 * w, 0.01], rot: [0, 0, s * 9], bevel: 0 });
});
const rosetteWords = printsBy((words: string) =>
  print(`rosette-${words}`, 96, 96, (g, w) => text(g, words, w / 2, 64, words.length > 4 ? 26 : 46, '#23282b', { align: 'center', font: FONT.sign, weight: 700, maxW: 92 })));

/**
 * The pumpkin. 5.4 m across on a freight scale that gave up at one tonne, with a painter's scaffold against it so
 * that somebody can reach the top with a watering can. Stands on its own terrain.
 */
export const giantPumpkin = prop((m) => {
  const deck = M.paint(0x4a5a5c, { wear: 0.9 });
  m.cyl(2.35, 0.16, deck, { at: [0, 0, 0], sides: 36, bevel: 0.03 });
  m.cyl(2.2, 0.06, M.steel(0x7f8584, { wear: 0.8 }), { at: [0, 0.16, 0], sides: 36 });
  for (let i = 0; i < 12; i++) m.box(0.34, 0.3, 0.24, M.wood(0x7a5a38, { wear: 0.8 }), { at: [Math.cos((i / 12) * TAU) * 2, 0.2, Math.sin((i / 12) * TAU) * 2], rot: [0, -(i / 12) * 360 + 90, 0], bevel: 0.02 });
  m.add(pumpkin(5.4, 0xb8681e, 5), { at: [0, 0.16, 0] });
  // The dial on its post, needle against the stop
  m.box(0.2, 2.5, 0.16, deck, { at: [2.1, 0, 2.2], rot: [0, 43, 0], bevel: 0.03 }).box(0.6, 0.1, 0.5, deck, { at: [2.1, 0, 2.2], rot: [0, 43, 0] });
  m.cyl(0.62, 0.16, M.paint(0x8a3f2a, { wear: 0.6 }), { at: [2.1 - 0.06, 2.95, 2.2 - 0.06], rot: [90, 43, 0], sides: 36, bevel: 0.03 });
  const n: V3 = [Math.sin(0.75), 0, Math.cos(0.75)];
  m.print(scaleFace, 0.87, 0.87, { at: [2.1 + n[0] * 0.11, 2.95, 2.2 + n[2] * 0.11], rot: [0, 43, 0], glow: 0.12 });
  m.box(0.035, 0.46, 0.012, M.paint(0x8a2f22), { at: [2.1 + n[0] * 0.125 + 0.1, 2.68, 2.2 + n[2] * 0.125 - 0.1], rot: [0, 43, -137], bevel: 0 });
  m.cyl(0.05, 0.03, M.steel(0xb08a3e), { at: [2.1 + n[0] * 0.115, 2.95, 2.2 + n[2] * 0.115], rot: [90, 43, 0], sides: 14 });
  // Scaffold: two frames of tube, three boards, a rail, and a ladder that has been repaired in every place it can be
  const tube = M.steel(0x8f9594, { wear: 0.8 });
  const [x0, x1, z0, z1] = [-4.1, -2.75, -1.3, 1.3];
  for (const x of [x0, x1]) for (const z of [z0, z1]) m.cyl(0.028, x === x0 ? 5 : 4, tube, { at: [x, 0, z], sides: 8 }).cyl(0.09, 0.03, IRON, { at: [x, 0, z], sides: 10 });
  for (const y of [0.5, 2.2, 3.9, 4.45, 4.95]) m.tube([[x0, y, z0], [x0, y, z1]], 0.022, tube, { sides: 6 });
  for (const y of [0.5, 2.2, 3.9]) for (const z of [z0, z1]) m.tube([[x0, y, z], [x1, y, z]], 0.022, tube, { sides: 6 });
  m.tube([[x0, 0.5, z0], [x0, 3.9, z1]], 0.016, tube, { sides: 5 }).tube([[x0, 0.5, z1], [x0, 3.9, z0]], 0.016, tube, { sides: 5 });
  for (let i = 0; i < 6; i++) m.box(0.25, 0.045, 3, i % 3 ? PINE : OAK, { at: [x0 + 0.16 + i * 0.29, 3.92 + (i % 2) * 0.006, (i % 2) * 0.06], bevel: 0.006 });
  // Plank from the boards to the crown
  m.box(1.5, 0.05, 0.3, PINE, { at: [-2, 3.98, 0.3], rot: [0, 4, -4] });
  for (const z of [0.45, 0.85]) m.tube([[-4.9, 0, z], [-4.15, 4.6, z]], 0.026, OAK, { sides: 6 });
  for (let i = 1; i < 14; i++) m.box(0.05, 0.03, 0.42, i % 5 === 2 ? M.steel(0x9aa09f) : OAK, { at: [-4.9 + 0.75 * (i / 14.6), i * 0.315, 0.65], bevel: 0.006 });
  m.light([1.9, 3, 3], 0xffc888, 2.2, 7).light([-3.4, 4.8, 0], 0xffc888, 1.4, 6);
  m.solid(4.4, 4.2, 4.4).solid(2, 4, 3, [-3.6, 0, 0]);
});

/** Eddo's trumpet, 0.5 m, dented, bell along +X, valves up */
export const trumpet = prop((m) => {
  const brass = M.polished(0xb08a3e, { rough: 0.25, wear: 0.5 });
  m.tube([[-0.24, 0, 0], [0.2, 0, 0]], 0.0075, brass, { sides: 8 }).lathe([[0.009, 0], [0.012, 0.08], [0.022, 0.13], [0.062, 0.17], [0.058, 0.172], [0.018, 0.132], [0, 0.12]], brass, { at: [0.12, 0, 0], rot: [0, 0, -90], sides: 20 });
  m.tube([[0.14, 0, 0], [0.17, -0.035, 0], [0.14, -0.07, 0], [-0.1, -0.07, 0], [-0.13, -0.035, 0], [-0.1, 0, 0]], 0.0065, brass, { sides: 7, corner: 0.03 });
  for (let i = 0; i < 3; i++) m.cyl(0.012, 0.13, brass, { at: [-0.02 + i * 0.03, -0.09, 0], sides: 10 }).cyl(0.009, 0.012, M.ceramic(0xc8c4b0), { at: [-0.02 + i * 0.03, 0.05 - (i === 1 ? 0.012 : 0), 0], sides: 10 });
  m.lathe([[0.004, 0], [0.006, 0.02], [0.013, 0.032], [0.008, 0.034]], brass, { at: [-0.235, 0, 0], rot: [0, 0, 90], sides: 12 });
});

type Guest = { name: string; coat: number; legs?: number; hat: 'cap' | 'straw' | 'chef' | 'hard' | 'peaked' | 'none' | 'wool'; hatColor: number; size?: number; more?: (m: Model) => void };
const GUESTS: Guest[] = [
  { name: 'RUTH', coat: 0x22304a, hat: 'peaked', hatColor: 0x1c2638, more: (m) => void m.cyl(0.055, 0.24, M.paint(0x8f2f26, { wear: 0.5 }), { at: [0.68, 1.02, 0.02], sides: 14 }).cyl(0.045, 0.06, M.steel(0xb0b4b0), { at: [0.68, 1.26, 0.02], sides: 12 }) },
  { name: 'TOMAS', coat: 0x5a5f58, hat: 'cap', hatColor: 0xb48a2c, more: (m) => void m.box(0.24, 0.32, 0.02, OAK, { at: [0.6, 1.02, 0.12], rot: [-20, 0, 6] }).box(0.2, 0.26, 0.004, M.paper(0xd8d0b8), { at: [0.6, 1.04, 0.135], rot: [-20, 0, 6], bevel: 0 }) },
  { name: 'OONA', coat: 0x3f4f5a, hat: 'none', hatColor: 0, more: (m) => { for (const s of [-1, 1]) m.cyl(0.08, 0.24, M.leather(0xb8591e), { at: [s * 0.52, 1.32, 0], rot: [0, 0, -s * 90], sides: 10, r2: 0.1 }); m.tube([[-0.15, 1.68, 0.1], [0, 1.72, 0.17], [0.15, 1.68, 0.1]], 0.02, M.leather(0x3a2a20)).cyl(0.05, 0.03, M.glass(0x6fa0a8, 0.6), { at: [-0.06, 1.71, 0.14], rot: [90, 0, 0], sides: 12 }).cyl(0.05, 0.03, M.glass(0x6fa0a8, 0.6), { at: [0.06, 1.71, 0.14], rot: [90, 0, 0], sides: 12 }); } },
  { name: 'BASHIR', coat: 0x6a7a4a, legs: 0x4a6b3c, hat: 'straw', hatColor: 0xb89a5a },
  { name: 'INGE', coat: 0xb9b8ac, hat: 'wool', hatColor: 0x3f6f9e, more: (m) => void m.lathe([[0.15, 1.44], [0.2, 1.47], [0.2, 1.54], [0.14, 1.56]], M.cloth(0x3f6f9e), { sides: 14 }).box(0.13, 0.95, 0.05, M.cloth(0x3f6f9e), { at: [0.1, 0.56, 0.16], bevel: 0.015 }) },
  { name: 'LOU', coat: 0xc4bfae, hat: 'chef', hatColor: 0xcfcabb, more: (m) => void m.tube([[0.68, 1.28, 0], [0.72, 1.02, 0.03]], 0.012, M.wood(0x9a7a4a)).ball(0.05, M.wood(0x9a7a4a), { at: [0.725, 0.98, 0.03], sides: 8 }) },
  { name: 'MAGS', coat: 0xb8661e, hat: 'hard', hatColor: 0xb8902a, more: (m) => { for (const y of [0.98, 1.2]) m.box(0.5, 0.05, 0.28, M.cloth(0xc8c49a), { at: [0, y, 0], bevel: 0.01 }); } },
  { name: 'EDDO', coat: 0x5a2a30, hat: 'peaked', hatColor: 0x3a2024, more: (m) => { for (const s of [-1, 1]) m.ball(0.06, M.cloth(0xd0ccbe), { at: [s * 0.68, 1.31, 0], sides: 8 }); m.add(trumpet(), { at: [0.66, 1.22, 0.06], rot: [0, -60, 0] }); } },
  { name: 'ILSE', coat: 0x4a4a6a, hat: 'none', hatColor: 0, more: (m) => { for (let i = 0; i < 9; i++) m.box(0.07, 0.07, 0.01, M.paper([0xd8c27a, 0xb8c4d0, 0xd0a8a0][i % 3]), { at: [-0.6 + i * 0.15, 1.12 - Math.sin((i / 8) * Math.PI) * 0.12, 0.16], rot: [0, 0, 45 + i * 9], bevel: 0 }); } },
  { name: 'DRAY', coat: 0x2c3236, hat: 'cap', hatColor: 0x23282b, more: (m) => void m.box(0.24, 0.05, 0.03, M.gloss(0x14181a), { at: [0, 1.63, 0.14], bevel: 0.01 }) },
  { name: 'PIM', coat: 0xb8942a, hat: 'none', hatColor: 0, size: 0.66, more: (m) => void m.lathe([[0, 0.34], [0.035, 0.22], [0.045, 0.05], [0.045, 0]], M.paper(0xd8d2be), { at: [0.42, 1.3, 0.02], sides: 8 }).ball(0.02, M.paint(0xa84a2a), { at: [0.42, 1.64, 0.02], sides: 6 }) },
  { name: 'MR CRANE', coat: 0x7a7c7c, hat: 'none', hatColor: 0, more: (m) => void m.box(0.07, 0.4, 0.015, M.cloth(0x4a4e52), { at: [0, 1, 0.135], bevel: 0.004 }).box(0.14, 0.34, 0.012, M.cloth(0xcac8c0), { at: [0, 1.12, 0.128], bevel: 0 }) },
];
const nameCard = printsBy((name: string) =>
  print(`guest-${name}`, 160, 72, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#d6ccb0');
    text(g, name, w / 2, 50, 44, '#2a2a30', { align: 'center', font: FONT.hand, maxW: w - 16 });
  }));

/** Scarecrow in the clothes of one of the crew, name on a card. `who` 0..11: Ruth, Tomas, Oona, Bashir, Inge, Lou, Mags, Eddo, Ilse, Dray, Pim (small), Crane. */
export const guest = prop((m, who: number = 0) => {
  const g = GUESTS[who % GUESTS.length];
  const k = g.size ?? 1;
  const straw = M.cloth(0xc4a454, { rough: 0.96 });
  const coat = M.cloth(g.coat);
  const low = g.size ? 0.58 : 0;
  // Pole, crossbar, coat with a hem that hangs, straw at every end
  m.cyl(0.032, 1.6 - low, OAK, { at: [0, low, 0], sides: 8 }).cyl(0.024, 1.4 * k, OAK, { at: [0.7 * k, 1.32, 0], rot: [0, 0, 90], sides: 8 });
  m.lathe([[0.2 * k, 0.72], [0.235 * k, 0.74], [0.19 * k, 1], [0.21 * k, 1.28], [0.15 * k, 1.42], [0.06, 1.46]], coat, { sides: 16, crease: 70 });
  m.box(0.02, 0.62, 0.012, M.cloth(0x1c1e20), { at: [0, 0.78, 0.205 * k], bevel: 0 });
  for (let i = 0; i < 4; i++) m.cyl(0.014, 0.012, M.polished(0xa88a48), { at: [0.03, 0.84 + i * 0.14, 0.205 * k], rot: [90, 0, 0], sides: 8 });
  for (const s of [-1, 1]) {
    m.tube([[s * 0.13 * k, 1.36, 0], [s * 0.4 * k, 1.33, 0], [s * 0.6 * k, 1.29, 0.01]], 0.078 * k, coat, { sides: 10, r2: 0.066 * k });
    for (let i = 0; i < 7; i++) m.cyl(0.007, 0.17 * k, straw, { at: [s * 0.58 * k, 1.29 + (i - 3) * 0.014, ((i % 3) - 1) * 0.022], rot: [((i % 3) - 1) * 14, 0, -s * (62 + i * 9)], sides: 4 });
  }
  for (let i = 0; i < 14; i++) m.cyl(0.007, 0.2, straw, { at: [Math.cos(i * 0.45) * 0.15 * k, 0.76, Math.sin(i * 0.45) * 0.15 * k], rot: [Math.sin(i * 0.45) * 22 + 180, 0, Math.cos(i * 0.45) * 22], sides: 4 });
  if (g.legs) for (const s of [-1, 1]) m.box(0.12, 0.34, 0.14, M.rubber(g.legs), { at: [s * 0.13, 0, 0.02], bevel: 0.03 }).box(0.12, 0.1, 0.26, M.rubber(g.legs), { at: [s * 0.13, 0, 0.08], bevel: 0.03 });
  m.ball(0.15, M.cloth(0xb8a47c, { rough: 0.94 }), { at: [0, 1.6, 0], sides: 16 });
  // Button eyes that do not match, a stitched smile
  m.cyl(0.02, 0.012, M.gloss(0x2a2420), { at: [-0.055, 1.64, 0.138], rot: [84, 0, 0], sides: 10 }).cyl(0.024, 0.012, M.gloss(0x4a5a6a), { at: [0.055, 1.635, 0.138], rot: [84, 0, 0], sides: 10 });
  if (who % 12 !== 11) m.tube([[-0.07, 1.565, 0.138], [0, 1.54, 0.148], [0.07, 1.565, 0.138]], 0.005, M.cloth(0x3a2a24), { sides: 4 });
  else m.tube([[-0.06, 1.55, 0.143], [0.06, 1.55, 0.143]], 0.005, M.cloth(0x3a2a24), { sides: 4 });
  const hat = M.cloth(g.hatColor);
  if (g.hat === 'straw') m.lathe([[0.36, 1.7], [0.2, 1.74], [0.16, 1.88], [0.08, 1.92], [0, 1.92]], hat, { sides: 20 });
  if (g.hat === 'chef') m.lathe([[0.14, 1.68], [0.14, 1.82], [0.2, 1.9], [0.19, 2], [0.1, 2.04], [0, 2.03]], hat, { sides: 16 });
  if (g.hat === 'hard') m.lathe([[0.2, 1.7], [0.17, 1.72], [0.16, 1.8], [0.09, 1.87], [0, 1.89]], M.paint(g.hatColor, { wear: 0.6 }), { sides: 18 });
  if (g.hat === 'wool') m.lathe([[0.165, 1.64], [0.165, 1.72], [0.12, 1.8], [0, 1.83]], M.cloth(g.hatColor), { sides: 16 }).ball(0.045, M.cloth(0xc8c4b8), { at: [0, 1.85, 0], sides: 8 });
  if (g.hat === 'cap' || g.hat === 'peaked') {
    m.lathe(g.hat === 'cap' ? [[0.155, 1.68], [0.15, 1.76], [0.08, 1.81], [0, 1.82]] : [[0.15, 1.7], [0.15, 1.75], [0.21, 1.81], [0.19, 1.84], [0, 1.85]], hat, { sides: 18 });
    m.box(0.2, 0.015, 0.12, g.hat === 'cap' ? hat : M.gloss(0x16191c), { at: [0, 1.7, 0.19], rot: [14, 0, 0], bevel: 0.006 });
  }
  g.more?.(m);
  m.print(nameCard(g.name), 0.24, 0.108, { at: [-0.09 * k, 1.16, 0.212 * k], rot: [-4, 0, 3] });
  if (low) m.solid(0.5, 1.7, 0.4);
  else m.solid(0.6, 1.85, 0.4);
});

/** Hanging gutter of strawberries, `len` metres along X, with its hangers up to y = `up` and a lamp under it. Bottom at y = 0. */
export const gutter = prop((m, len: number = 4, up: number = 3, lamp: 'pink' | 'white' | 'off' = 'pink', seed: number = 1) => {
  const r = seeded(seed + 1301);
  const white = M.plastic(0xc0c4bc, { rough: 0.4, wear: 0.4 });
  m.plate([[-0.11, 0.18], [-0.09, 0.05], [0.09, 0.05], [0.11, 0.18], [0.095, 0.18], [0.078, 0.066], [-0.078, 0.066], [-0.095, 0.18]], len, white, { at: [len / 2, 0, 0], rot: [0, -90, 0], bevel: 0 });
  for (const s of [-1, 1]) m.box(0.02, 0.15, 0.22, white, { at: [(s * len) / 2, 0.045, 0], bevel: 0.004 });
  m.box(len - 0.04, 0.05, 0.16, M.soil(0x35281c), { at: [0, 0.1, 0], bevel: 0.01 });
  for (let x = -len / 2 + 0.3; x < len / 2; x += (len - 0.6) / Math.max(1, Math.round(len / 2.4)) - 0.001) {
    m.tube([[x, 0.17, -0.1], [x, 0.42, 0], [x, up, 0]], 0.005, ZINC, { sides: 3 }).tube([[x, 0.17, 0.1], [x, 0.42, 0]], 0.005, ZINC, { sides: 3 });
  }
  for (let i = 0, n = Math.round(len / 0.36); i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * (len - 0.2);
    growVeg(m, [x, 0.13, (r() - 0.5) * 0.05], 'strawberry', r, 1.1);
    // What hangs over the edge is what one looks at from below
    for (let k = 0; k < 3; k++) {
      const s = (i + k) % 2 ? 1 : -1;
      const [dx, drop] = [(r() - 0.5) * 0.3, 0.1 + r() * 0.24];
      const end: V3 = [x + dx, 0.12 - drop, s * (0.17 + r() * 0.05)];
      stalk(m, [[x + dx * 0.5, 0.17, s * 0.06], [x + dx, 0.17, s * 0.13], end], 0.004, 0x8a9a4c, [0, 0.1], 0.003, 1);
      if (k < 2) m.lathe([[0, -0.034], [0.014, -0.02], [0.024, 0], [0.018, 0.016], [0, 0.02]], M.leaf(r() < 0.3 ? 0xb8a060 : 0xa8322a, { rough: 0.35 }), { at: end, sides: 6, crease: 80 });
      else for (const b of [-1, 0, 1]) leaf(m, { color: 0x4c7a36, rim: 0x86984a, rows: 1, fold: 0.2, droop: 0.6, plump: true }, { at: end, dir: [b, -0.5, s], len: 0.12, width: 0.09, shade: 0.8 + r() * 0.3, sway: [0.1, 0.2] });
    }
  }
  if (lamp !== 'off') {
    const c = lamp === 'pink' ? 0xd896e0 : 0xffe0b4;
    m.box(len - 0.4, 0.03, 0.05, M.glow(c, 2.4), { at: [0, 0.01, 0], bevel: 0.008 });
    m.light([0, -0.4, 0], c, 1.5, 6.5);
  }
});

/** Shelves of mushroom logs, 2.2 m wide, 2 m high: bags on every board, each one flowering out of its slits */
export const mushroomShelf = prop((m, seed: number = 1, glow: number = 0x6fc4d4) => {
  const r = seeded(seed + 1401);
  const steel = M.steel(0x7f8584, { wear: 0.8 });
  for (const x of [-1.1, 1.1]) for (const z of [-0.24, 0.24]) m.box(0.045, 2.05, 0.045, steel, { at: [x, 0, z], bevel: 0.006 });
  for (let l = 0; l < 3; l++) {
    const y = 0.22 + l * 0.66;
    m.box(2.24, 0.04, 0.54, OAK, { at: [0, y, 0], bevel: 0.008 });
    for (let i = 0; i < 5; i++) {
      const x = -0.86 + i * 0.43 + (r() - 0.5) * 0.05;
      m.lathe([[0.14, 0], [0.165, 0.05], [0.16, 0.32], [0.09, 0.38], [0.04, 0.4], [0.06, 0.46]], M.plastic(0xb8b0a0, { rough: 0.3, wear: 0.5 }), { at: [x, y + 0.04, 0], sides: 12 });
      const n = 4 + Math.floor(r() * 5);
      const lit = (i + l + seed) % 4 === 0;
      for (let k = 0; k < n; k++) {
        const a = 0.4 + r() * 2.4;
        const h = 0.1 + r() * 0.24;
        const s = 0.035 + r() * 0.045;
        const p: V3 = [x + Math.cos(a) * 0.16, y + 0.04 + h, Math.sin(a) * 0.16];
        const q = add3(p, [Math.cos(a) * 0.07, 0.03, Math.sin(a) * 0.07]);
        m.tube([p, q], 0.012, M.leaf(0xc8bca0), { sides: 5 });
        m.lathe([[s * 0.3, 0], [s, 0.008], [s * 0.86, s * 0.4], [0, s * 0.62]], lit ? M.glow(glow, 0.9) : M.leaf([0xb89a78, 0xc8bca4, 0x8a6a50][k % 3], { rough: 0.5 }), { at: q, rot: [Math.sin(a) * 16, 0, -Math.cos(a) * 16], sides: 9 });
      }
      if (lit) m.light([x, y + 0.24, 0.4], glow, 0.4, 2.2);
    }
  }
  m.solid(2.3, 2.05, 0.56);
});

const plateName = print('tractor-name', 320, 96, (g, w, h, rnd) => {
  g.fillStyle = '#2f3a2c';
  g.fillRect(0, 0, w, h);
  text(g, 'Clementine', w / 2, 66, 58, '#d8c890', { align: 'center', font: FONT.hand });
  scuff(g, w, h, rnd, 0.3);
});

/** Small old tractor, 3.2 m long, faded orange, nose along +Z. She has a name. */
export const tractor = prop((m) => {
  const body = M.paint(0xb0602a, { wear: 0.7, rough: 0.5 });
  const dark = M.cast(0x2f3436, { wear: 0.7 });
  const tyre = M.rubber(0x1d1f20);
  const cream = M.paint(0xc8bc98, { wear: 0.6 });
  const wheel = (x: number, z: number, R: number, W: number, lugs: number): void => {
    const s = Math.sign(x);
    m.lathe([[R * 0.6, -W / 2], [R * 0.9, -W / 2], [R * 0.97, -W * 0.36], [R * 0.97, W * 0.36], [R * 0.9, W / 2], [R * 0.6, W / 2]], tyre, { at: [x, R, z], rot: [0, 0, 90], sides: 30 });
    m.lathe([[0, s * W * -0.1], [R * 0.2, s * W * -0.1], [R * 0.24, s * W * 0.06], [R * 0.52, s * W * 0.14], [R * 0.62, s * W * 0.4]], cream, { at: [x, R, z], rot: [0, 0, -90], sides: 24 });
    m.cyl(R * 0.17, W * 0.5, dark, { at: [x + s * W * 0.1 - (s > 0 ? 0 : 0), R, z], rot: [0, 0, -s * 90], sides: 12 });
    for (let i = 0; i < lugs; i++) {
      const a = (i / lugs) * TAU;
      for (const q of [-1, 1]) m.box(W * 0.52, 0.05, 0.05, tyre, { at: [x + q * W * 0.23, R + Math.cos(a + q * 0.08) * R * 0.99, z + Math.sin(a + q * 0.08) * R * 0.99], rot: [(a * 180) / Math.PI, q * 26, 0], bevel: 0.01, mid: true });
    }
  };
  for (const s of [-1, 1]) {
    wheel(s * 0.78, -0.75, 0.72, 0.38, 18);
    wheel(s * 0.62, 1.05, 0.4, 0.2, 14);
    // Mudguards
    m.surface(14, 3, (u, v) => { const a = -0.25 + u * 2.1; return [s * (0.6 + v * 0.44), 0.72 + Math.sin(a) * 0.82, -0.75 - Math.cos(a) * 0.82 * -1]; }, body, { size: [1.6, 0.4] });
  }
  m.box(0.5, 0.34, 2.3, dark, { at: [0, 0.5, 0.2], bevel: 0.04 }).box(1.3, 0.16, 0.18, dark, { at: [0, 0.34, 1.05], bevel: 0.03 }).box(1.4, 0.24, 0.24, dark, { at: [0, 0.6, -0.75], bevel: 0.05 });
  // Bonnet, grille with bars, lamps
  m.plate([[-0.3, 0], [0.3, 0], [0.32, 0.36], [0.22, 0.5], [-0.22, 0.5], [-0.32, 0.36]], 1.35, body, { at: [0, 0.78, 0.08], bevel: 0.03 });
  m.box(0.5, 0.42, 0.03, M.cast(0x1c1f20), { at: [0, 0.8, 1.44], bevel: 0.01 });
  for (let i = 0; i < 7; i++) m.box(0.03, 0.42, 0.03, cream, { at: [-0.21 + i * 0.07, 0.8, 1.46], bevel: 0.006 });
  for (const s of [-1, 1]) {
    m.cyl(0.12, 0.12, cream, { at: [s * 0.42, 1.06, 1.26], rot: [90, 0, 0], sides: 18, bevel: 0.02 }).cyl(0.1, 0.015, M.glow(0xffd9a0, s > 0 ? 1.6 : 0.2), { at: [s * 0.42, 1.06, 1.375], rot: [90, 0, 0], sides: 18 });
    m.tube([[s * 0.42, 1.02, 1.3], [s * 0.28, 0.98, 1.25]], 0.02, dark);
  }
  m.light([0.42, 1.06, 1.9], 0xffd9a0, 1.4, 5);
  m.print(plateName, 0.62, 0.186, { at: [0.325, 1, 0.85], rot: [0, 90, 0] }).print(plateName, 0.62, 0.186, { at: [-0.325, 1, 0.85], rot: [0, -90, 0] });
  // Exhaust, wheel, seat with a cushion somebody sewed, levers
  m.tube([[0.2, 1.25, 0.95], [0.2, 1.95, 0.95], [0.2, 2.03, 0.88]], 0.035, M.steel(0x6a5a50, { wear: 0.9 }));
  m.tube([[0, 1.2, 0.05], [0, 1.52, -0.18]], 0.022, dark).lathe([[0.2, -0.016], [0.216, 0], [0.2, 0.016], [0.184, 0]], M.rubber(0x24282a), { at: [0, 1.53, -0.2], rot: [-36, 0, 0], sides: 24 });
  for (let i = 0; i < 3; i++) m.tube([[0, 1.53, -0.2], [Math.sin(i * 2.1) * 0.19, 1.53 + Math.cos(i * 2.1) * 0.12, -0.2 + Math.cos(i * 2.1) * 0.15]], 0.012, dark, { sides: 5 });
  m.lathe([[0.02, 0], [0.24, 0.02], [0.27, 0.08], [0.25, 0.1], [0, 0.05]], cream, { at: [0, 1.06, -0.72], sides: 20 }).box(0.42, 0.07, 0.4, M.cloth(0x5f7a4a), { at: [0, 1.13, -0.72], bevel: 0.03 }).box(0.46, 0.34, 0.05, cream, { at: [0, 1.16, -0.98], rot: [-10, 0, 0], bevel: 0.03 });
  m.tube([[0, 0.8, -0.6], [0, 1.08, -0.72]], 0.04, dark);
  for (const x of [-0.24, 0.27]) m.tube([[x, 0.8, -0.2], [x * 1.1, 1.24, -0.34]], 0.012, dark).ball(0.03, M.gloss(0x2a2c2c), { at: [x * 1.1, 1.26, -0.35], sides: 8 });
  m.box(0.1, 0.06, 0.5, dark, { at: [0, 0.42, -1.3], bevel: 0.02 });
  m.solid(1.9, 1.5, 3.2);
});

/** Sprinkler boom that travels on ceiling rails: `len` metres of pipe along X with a nozzle every metre. Hangs from y = 0. */
export const sprayBoom = prop((m, len: number = 9, drop: number = 5) => {
  const pipe = M.plastic(0x5f7f8c, { wear: 0.4 });
  const steel = M.steel(0x8f9594, { wear: 0.6 });
  for (const s of [-1, 1]) {
    m.box(0.5, 0.22, 0.34, M.paint(0xb09a3a, { wear: 0.7 }), { at: [s * len * 0.3, -0.22, 0], bevel: 0.03 });
    m.tube([[s * len * 0.3, -0.2, 0], [s * len * 0.3, -drop, 0]], 0.03, steel, { sides: 6 }).tube([[s * len * 0.3, -drop * 0.55, 0], [s * len * 0.46, -drop + 0.1, 0]], 0.014, steel, { sides: 4 }).tube([[s * len * 0.3, -drop * 0.55, 0], [s * len * 0.1, -drop + 0.1, 0]], 0.014, steel, { sides: 4 });
  }
  m.tube([[-len / 2, -drop, 0], [len / 2, -drop, 0]], 0.045, pipe, { sides: 10 }).tube([[-len / 2, -drop + 0.16, 0], [len / 2, -drop + 0.16, 0]], 0.02, steel, { sides: 5 });
  for (let x = -len / 2 + 0.4; x < len / 2; x += 0.9) m.cyl(0.02, 0.1, M.polished(0xb08a3e), { at: [x, -drop - 0.13, 0], sides: 8 }).cyl(0.045, 0.02, M.polished(0xb08a3e), { at: [x, -drop - 0.15, 0], sides: 10 });
  m.tube([[-len * 0.3, -0.3, 0.1], [-len * 0.36, -drop * 0.4, 0.3], [-len * 0.24, -drop * 0.7, 0.1], [-len * 0.2, -drop + 0.05, 0]], 0.024, M.rubber(0x24282a), { sides: 6, segments: 14 });
});

/** Tally of a very long job, 2.4 x 1.5 m: chalk on a school board, wall side at z = 0, centre at y = 0 */
export const waterTally = prop((m, last: boolean = true) => {
  m.box(2.5, 1.6, 0.05, OAK, { at: [0, 0, 0.025], mid: true, bevel: 0.015 });
  m.print(tally(last), 2.34, 1.44, { at: [0, 0, 0.054] });
  m.box(2.4, 0.04, 0.09, OAK, { at: [0, -0.82, 0.07], bevel: 0.008 });
  for (let i = 0; i < 5; i++) m.cyl(0.012, 0.06 + i * 0.012, M.stone(0xd0ccc0), { at: [-0.8 + i * 0.13, -0.77, 0.08], rot: [90, i * 30, 0], sides: 6 });
});
const tally = printsBy((last: boolean) => print(`water-tally-${last}`, 640, 394, (g, w0, h0, rnd) => {
  g.save();
  g.scale(w0 / 896, h0 / 552);
  const [w, h] = [896, 552];
  g.fillStyle = '#26332c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(214,214,200,0.55)';
  g.lineWidth = 2;
  for (let row = 0; row < 11; row++) for (let i = 0; i < 27; i++) {
    const [x, y] = [30 + i * 31, 118 + row * 27];
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(x + k * 5 + rnd() * 1.5, y + rnd() * 2);
      g.lineTo(x + k * 5 + rnd() * 2, y + 18);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(x - 3, y + 14);
    g.lineTo(x + 19, y + 4);
    g.stroke();
  }
  text(g, 'WATERED THE PUMPKIN', 28, 74, 62, '#dcd8c4', { font: FONT.hand });
  text(g, last ? 'BOARD 88 OF 88. OUT OF BOARDS. STILL WATERING.' : 'FULL. NEXT BOARD. IT IS BIGGER THAN YESTERDAY.', 28, h - 30, 38, '#d8c078', { font: FONT.hand, maxW: w - 56 });
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(210,214,200,${0.01 + rnd() * 0.03})`;
    g.fillRect(rnd() * w, rnd() * h, 60 + rnd() * 200, 10 + rnd() * 26);
  }
  g.restore();
  scuff(g, w0, h0, rnd, 0.2);
}));

/** Weigh-in board on two posts, 2.2 m high */
export const weighInBoard = prop((m) => {
  for (const x of [-0.62, 0.62]) m.box(0.09, 2.3, 0.07, OAK, { at: [x, 0, 0], bevel: 0.01 });
  m.box(1.5, 1.05, 0.05, OAK, { at: [0, 1.15, 0.05], bevel: 0.012 }).print(weighIn, 1.4, 0.95, { at: [0, 1.675, 0.077] });
  m.box(1.7, 0.06, 0.3, M.paint(0x2f4a3a, { wear: 0.6 }), { at: [0, 2.3, 0.06], rot: [12, 0, 0], bevel: 0.01 });
  m.solid(1.5, 2.3, 0.3);
});
const weighIn = print('weigh-in', 560, 380, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#d9d0b4');
  text(g, 'Harvest weigh-in', w / 2, 62, 54, '#6a3f1c', { align: 'center', font: FONT.serif });
  const rows: Array<[string, string]> = [['Lou', '14 kg'], ['Tomas', '14.02 kg, he says'], ['Mags', 'disqualified (sandbag)'], ['Pim', '1 radish. Very good radish'], ['Bashir', 'to be weighed when I wake up']];
  rows.forEach(([a, b], i) => {
    text(g, a, 34, 122 + i * 46, 34, '#2a2a30', { font: FONT.hand });
    text(g, b, 160, 122 + i * 46, 34, '#2a2a30', { font: FONT.hand, maxW: w - 190 });
  });
  text(g, 'MORE THAN 1000. PATCH', 160, 352, 34, '#23507a', { font: FONT.hand, maxW: w - 190 });
});

export const samples = (): Samples => ({
  trumpet: trumpet(),
  'giant pumpkin': giantPumpkin(),
  vine: vine(Array.from({ length: 12 }, (_, i): V3 => [i * 0.6 - 3.3, 0, Math.sin(i * 0.7) * 0.7])),
  'guest ruth': guest(0),
  'guest oona': guest(2),
  'guest bashir': guest(3),
  'guest inge': guest(4),
  'guest mags': guest(6),
  'guest eddo': guest(7),
  'guest pim': guest(10),
  'guest crane': guest(11),
  gutter: gutter(4, 1.6),
  'mushroom shelf': mushroomShelf(),
  tractor: tractor(),
  'spray boom': sprayBoom(6, 3),
  'water tally': waterTally(),
  'weigh-in board': weighInBoard(),
  rosette: rosette(),
});
