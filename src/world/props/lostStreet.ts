import { M, type Matter } from '../stage/matter';
import { prop, type Model, type V3 } from '../stage/model';
import { FONT, paper, print, text } from '../stage/prints';
import { washingLine } from './homeClothes';
import { dice, enamelSign, strut } from './industryKit';
import type { Samples } from './library';
import { label } from './patch';
import { birch, hedge, tree } from './plantTrees';
import { grassTuft } from './plantWild';

/**
 * The show street: the house of the brochure, built for real, eight times over and every one of them number one. When
 * the show deck blew out the street went with it, lawns, fences and all. It has not come down yet.
 */

const RENDER = M.stone(0xc2b18c, { rough: 0.94 });
const BRICK = M.stone(0x7c5240, { rough: 0.9 });
const WHITE = M.paint(0xb9b19a, { wear: 0.35 });
const TEAL = M.paint(0x3f5e66, { wear: 0.35 });
const TILES = [0x86402f, 0x964836, 0x763527].map((c) => M.ceramic(c, { rough: 0.7 }));
const IRON = M.cast(0x33363a, { wear: 0.7 });
const LATH = M.wood(0x7a6040, { wear: 0.8 });
const WOOL = M.cloth(0xa8904a);
const DARK = M.gloss(0x18222c);
const LIT = M.glow(0xffc478, 1.5);

/** Window with shutters, facing +Z, its sill at y = 0 */
const windowUnit = prop((m, w: number, h: number, lit: boolean, box: boolean) => {
  m.box(w, h, 0.02, lit ? LIT : DARK, { at: [0, 0, 0.01], bevel: 0 });
  for (const s of [-1, 1]) {
    m.box(0.08, h + 0.16, 0.12, WHITE, { at: [s * (w / 2 + 0.04), -0.08, 0.05], bevel: 0.01 });
    m.box(w * 0.46, h + 0.1, 0.05, TEAL, { at: [s * (w * 0.76 + 0.09), -0.05, 0.04], bevel: 0.012 });
    for (let i = 0; i < 6; i++) m.box(w * 0.36, 0.05, 0.03, TEAL, { at: [s * (w * 0.76 + 0.09), 0.08 + (i * (h - 0.1)) / 6, 0.07], rot: [24, 0, 0], bevel: 0 });
    m.box(w * 0.2, h, 0.03, M.cloth(0xb8a888, { glow: lit ? 0.12 : 0 }), { at: [s * w * 0.38, 0, 0.035], bevel: 0.01 });
  }
  m.box(w + 0.3, 0.07, 0.24, WHITE, { at: [0, -0.1, 0.08], bevel: 0.012 }).box(w + 0.16, 0.09, 0.14, WHITE, { at: [0, h, 0.06], bevel: 0.01 });
  m.box(0.04, h, 0.04, WHITE, { at: [0, 0, 0.05], bevel: 0 }).box(w, 0.04, 0.04, WHITE, { at: [0, h * 0.55, 0.05], bevel: 0 });
  if (!box) return;
  m.box(w, 0.18, 0.22, M.wood(0x5a3c24), { at: [0, -0.22, 0.22], bevel: 0.012 });
  for (let i = 0; i < 9; i++) m.ball(0.07, M.leaf(0x46602c), { at: [(i / 8 - 0.5) * w * 0.9, 0, 0.22 + (i % 2) * 0.05], sides: 6 }).ball(0.035, M.plastic([0xb04a3a, 0xc89a4a, 0xb87a8a][i % 3]), { at: [(i / 8 - 0.5) * w * 0.9, 0.08, 0.26], sides: 6 });
});

/** One side of the roof: courses of tiles from the eaves to the ridge, each shorter than the one below. Eaves at z = 0, y = 0. */
function slope(m: Model, foot: number, top: number, run: number, rise: number, yaw: number, at: V3, fine: boolean, r: () => number): void {
  const side = prop((s) => {
    const rows = 11;
    const len = Math.hypot(run, rise) / rows;
    const tilt = (Math.atan2(rise, run) * 180) / Math.PI;
    s.surface(1, 1, (u, v) => [(u - 0.5) * (foot + (top - foot) * v), rise * v - 0.03, -run * v], LATH);
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows;
      const w = foot + (top - foot) * t;
      const n = fine ? Math.max(1, Math.round(w / 0.36)) : 1;
      for (let k = 0; k < n; k++) {
        if (fine && r() < 0.025) continue;
        s.box(w / n - (fine ? 0.012 : 0), 0.045, len * 1.12, TILES[fine ? Math.floor(r() * 3) : i % 3], { at: [((k + 0.5) / n - 0.5) * w, rise * t + 0.02, -run * t], rot: [tilt + 3, 0, fine ? (r() - 0.5) * 2 : 0], bevel: fine ? 0 : 0.012 });
      }
    }
  });
  m.add(side(), { at, rot: [0, yaw, 0] });
}

const W = 7.6;
const D = 6.2;
/**
 * The promised house, whole: cream walls, red roof, a door in the middle. 7.6 x 6.2 m, 9 m to the top of the chimney,
 * front at +Z. `lamps` counts the lit windows, from the front door upwards; `fine` lays the roof tile by tile.
 */
export const promisedHouse = prop((m, seed: number = 1, lamps: number = 6, fine: boolean = true) => {
  const r = dice(seed * 23 + 11);
  const top = 5.3;
  m.box(W + 0.12, 0.4, D + 0.12, BRICK, { bevel: 0.03 }).box(W, top - 0.4, D, RENDER, { at: [0, 0.4, 0], bevel: 0.02 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 12; i++) m.box(0.34 + (i % 2) * 0.16, 0.36, 0.34 + ((i + 1) % 2) * 0.16, BRICK, { at: [x * (W / 2 - 0.13 - (i % 2) * 0.08), 0.4 + i * 0.4, z * (D / 2 - 0.13 - ((i + 1) % 2) * 0.08)], bevel: 0.012 });
  m.box(W + 0.1, 0.12, D + 0.1, WHITE, { at: [0, 2.86, 0], bevel: 0.02 });
  // Windows: front, back, both ends
  let n = 0;
  const win = (x: number, y: number, yaw: number, w: number, h: number, box = false): void => {
    const lit = n++ < lamps;
    const a = (yaw * Math.PI) / 180;
    const out = (yaw % 180 === 0 ? D : W) / 2 + 0.005;
    m.add(windowUnit(w, h, lit, box), { at: [Math.sin(a) * out + Math.cos(a) * x, y, Math.cos(a) * out - Math.sin(a) * x], rot: [0, yaw, 0] });
    if (lit) m.light([Math.sin(a) * (out + 0.8) + Math.cos(a) * x, y + h / 2, Math.cos(a) * (out + 0.8) - Math.sin(a) * x], 0xffc478, 1.6, 6);
  };
  win(-2.35, 1.05, 0, 1.1, 1.25, true);
  win(2.35, 1.05, 0, 1.1, 1.25, true);
  for (const x of [-2.35, 0, 2.35]) win(x, 3.5, 0, 0.95, 1.2);
  for (const yaw of [90, -90]) for (const [x, y] of [[-1.4, 1.05], [1.4, 3.5]] as const) win(x, y, yaw, 0.95, 1.2);
  for (const [x, y] of [[-2, 1.05], [2, 1.05], [-2, 3.5], [2, 3.5]] as const) win(x, y, 180, 0.95, 1.2);
  // Front door: number one, like all the others
  const z = D / 2;
  m.box(1.5, 0.2, 1.1, M.stone(0x9a917e), { at: [0, 0, z + 0.5], bevel: 0.02 }).box(1.3, 0.2, 0.7, M.stone(0x9a917e), { at: [0, 0.2, z + 0.32], bevel: 0.02 });
  m.box(1.02, 2.1, 0.06, TEAL, { at: [0, 0.42, z + 0.03], bevel: 0.012 });
  for (const x of [-0.24, 0.24]) for (const [y, h] of [[0.58, 0.62], [1.36, 0.9]] as const) m.box(0.34, h, 0.03, TEAL, { at: [x, y, z + 0.07], bevel: 0.014 });
  for (const s of [-1, 1]) m.box(0.12, 2.5, 0.18, WHITE, { at: [s * 0.57, 0.4, z + 0.05], bevel: 0.014 }).box(0.07, 0.6, 0.62, WHITE, { at: [s * 0.72, 2.5, z + 0.3], rot: [30, 0, 0], bevel: 0.012 });
  m.box(1.02, 0.34, 0.03, lamps > 0 ? LIT : DARK, { at: [0, 2.54, z + 0.03], bevel: 0 }).box(1.26, 0.1, 0.2, WHITE, { at: [0, 2.88, z + 0.05], bevel: 0.012 });
  for (let i = 0; i < 4; i++) m.box(1.9, 0.05, 0.26, TILES[i % 3], { at: [0, 3.24 - i * 0.075, z + 0.12 + i * 0.23], rot: [18, 0, 0], bevel: 0.01 });
  m.ball(0.045, M.polished(0xa8823c), { at: [0.38, 1.4, z + 0.12], sides: 12 });
  m.print(number('1'), 0.2, 0.2, { at: [0, 2.08, z + 0.092] });
  // Hipped roof with ridges, gutter and chimney
  const [o, rise] = [0.5, 2.5];
  const ridge = W - D * 0.72;
  const run = D / 2 + o;
  const side = (W - ridge) / 2 + o;
  m.box(W + o * 2 - 0.1, 0.14, D + o * 2 - 0.1, WHITE, { at: [0, top - 0.06, 0], bevel: 0.02 });
  for (const s of [0, 180]) slope(m, W + o * 2, ridge, run, rise, s, [0, top + 0.1, s ? -run : run], fine, r);
  for (const s of [90, -90]) slope(m, D + o * 2, 0.02, side, rise, s, [Math.sign(s) * (W / 2 + o), top + 0.1, 0], fine, r);
  const peak = top + 0.16 + rise;
  m.tube([[-ridge / 2, peak, 0], [ridge / 2, peak, 0]], 0.1, TILES[2], { sides: 8 });
  for (const x of [-1, 1]) for (const q of [-1, 1]) m.tube([[x * (W / 2 + o), top + 0.14, q * run], [(x * ridge) / 2, peak, 0]], 0.08, TILES[2], { sides: 7 });
  const pipe = M.paint(0x5a6468, { wear: 0.6 });
  m.tube([[-W / 2 - o, top + 0.03, -run - 0.06], [-W / 2 - o, top + 0.03, run + 0.06], [W / 2 + o, top + 0.03, run + 0.06], [W / 2 + o, top + 0.03, -run - 0.06]], 0.06, pipe, { sides: 7, closed: true, corner: 0.06 });
  m.tube([[W / 2 + o - 0.1, top, run], [W / 2 + 0.1, top - 0.6, D / 2 + 0.08], [W / 2 + 0.1, 0.5, D / 2 + 0.08], [W / 2 + 0.3, 0.2, D / 2 + 0.3]], 0.05, pipe, { corner: 0.1, sides: 7 });
  m.box(0.8, 2.3, 0.6, BRICK, { at: [1.5, top + 1.2, -0.9], bevel: 0.015 }).box(0.96, 0.14, 0.76, RENDER, { at: [1.5, top + 3.5, -0.9], bevel: 0.02 });
  for (const x of [-0.2, 0.2]) m.cyl(0.12, 0.4, TILES[0], { at: [1.5 + x, top + 3.64, -0.9], r2: 0.09, sides: 12 });
});

const number = (words: string): ReturnType<typeof print> =>
  print(`lost-no-${words}`, 96, 96, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#25465a', 0.12);
    g.strokeStyle = '#d8d0b8';
    g.lineWidth = 5;
    g.strokeRect(7, 7, w - 14, h - 14);
    text(g, words, w / 2, 70, 62, '#e6dfc8', { align: 'center', font: FONT.body, weight: 700, maxW: w - 24 });
  });

/** Outline of a lot that was torn out of the deck, `r` metres across the middle, a little longer than wide */
const outline = (r: () => number, size: number): Array<[number, number]> =>
  Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.55;
    const k = size * square * (0.9 + r() * 0.16);
    return [Math.cos(a) * k, Math.sin(a) * k * 1.06 + 0.7];
  });

/**
 * A house with everything that was round it: lawn, path, fence, letter box, a tree, and what the deck was made of
 * hanging out underneath. About 18 m across, lawn at y = 0, front at +Z. (hero)
 */
export const lostHome = prop((m, seed: number = 1, lamps: number = 6, fine: boolean = true) => {
  const r = dice(seed * 31 + 7);
  const lot = outline(r, 7.2);
  const flip = (k: number): Array<[number, number]> => lot.map(([x, z]) => [x * k, z * k]);
  m.plate(flip(1), 0.1, M.cloth(0x4c6130, { rough: 0.98 }), { rot: [90, 0, 0], bevel: 0.03 });
  m.plate(flip(0.985), 0.12, LATH, { at: [0, -0.1, 0], rot: [90, 0, 0], bevel: 0.02 });
  m.plate(flip(0.94), 0.34, IRON, { at: [0, -0.22, 0], rot: [90, 0, 0], bevel: 0.03 });
  m.add(promisedHouse(seed, lamps, fine), { at: [0, 0, -1.6] });
  // Path from the door to the gate, laid by somebody with a spirit level
  for (let i = 0; i < 5; i++) m.box(1.2, 0.05, 0.78, M.stone(0x8f8774), { at: [0, 0, 3.1 + i * 0.86], rot: [0, (r() - 0.5) * 3, 0], bevel: 0.015 });
  // Fence along the front half of the lot
  const n = lot.length;
  for (let i = 0; i < n; i++) {
    const [a, b] = [lot[i], lot[(i + 1) % n]].map(([x, z]) => [x * 0.95, z * 0.95]);
    if (Math.max(a[1], b[1]) < 0.4) continue;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const yaw = (-Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const gate = (x: number, z: number): boolean => Math.abs(x) < 0.85 && z > 3;
    const count = Math.round(l / 0.19);
    for (let k = 0; k < count; k++) {
      const [x, z] = at((k + 0.5) / count);
      if (gate(x, z) || r() < 0.07) continue;
      const lean = r() < 0.06 ? (r() - 0.5) * 50 : (r() - 0.5) * 5;
      m.box(0.1, 0.78 + r() * 0.03, 0.025, WHITE, { at: [x, 0.02, z], rot: [0, yaw, lean], bevel: 0.01 }).box(0.07, 0.07, 0.024, WHITE, { at: [x, 0.77, z], rot: [0, yaw, 45], bevel: 0 });
    }
    for (let k = 0; k < 2; k++) for (const [t0, t1] of [[0, 0.5], [0.5, 1]] as const) {
      const [p, q] = [at(t0), at(t1)];
      if (!gate(...p) && !gate(...q)) strut(m, [p[0], 0.22 + k * 0.36, p[1]], [q[0], 0.22 + k * 0.36, q[1]], 0.04, WHITE, 0.07);
    }
  }
  // Gate, letter box with its flag up
  const front = lot.reduce((z, p) => (Math.abs(p[0]) < 2 ? Math.max(z, p[1]) : z), 0) * 0.93;
  for (const s of [-1, 1]) m.box(0.14, 1.1, 0.14, WHITE, { at: [s * 0.86, 0, front], bevel: 0.015 }).ball(0.09, WHITE, { at: [s * 0.86, 1.16, front], sides: 10 });
  for (let i = 0; i < 7; i++) m.box(0.1, 0.72, 0.025, WHITE, { at: [-0.8 + Math.cos(0.9) * i * 0.2, 0.08, front + Math.sin(0.9) * i * 0.2], rot: [0, -52, 0], bevel: 0.01 });
  m.box(0.09, 1.05, 0.09, WHITE, { at: [1.4, 0, front - 0.1], bevel: 0.012 }).box(0.26, 0.2, 0.46, TEAL, { at: [1.4, 1.05, front - 0.05], bevel: 0.02 }).cyl(0.13, 0.46, TEAL, { at: [1.4, 1.24, front - 0.28], rot: [90, 0, 0], sides: 14 }).box(0.02, 0.26, 0.05, M.paint(0xb0402c), { at: [1.55, 1.2, front - 0.1], bevel: 0 }).box(0.02, 0.09, 0.15, M.paint(0xb0402c), { at: [1.55, 1.4, front - 0.05], bevel: 0 });
  // A tree, a hedge, and washing nobody took in
  m.add(seed % 2 ? tree(6.4, 'green', seed + 2) : birch(6, seed), { at: [5.2, 0, 3.6] });
  m.add(hedge(3.4, 1, 0xd9a3a8, 0.1, seed), { at: [-5.8, 0, -1.6], rot: [0, 90, 0] });
  if (seed % 3 !== 2) {
    for (const x of [-5.9, -2.1]) m.cyl(0.05, 2.1, WHITE, { at: [x, 0, 4], sides: 8 }).box(0.5, 0.06, 0.06, WHITE, { at: [x, 2, 4], rot: [0, 90, 0], bevel: 0.01 });
    m.add(washingLine(3.7, seed + 3, 0.9, 0.2), { at: [-4, 2.02, 4] });
  }
  for (let i = 0; i < 26; i++) {
    const [x, z] = lot[Math.floor(r() * n)];
    const k = 0.8 + r() * 0.17;
    m.add(grassTuft(0.2 + r() * 0.14, 0x5a7434, i % 5), { at: [x * k + (r() - 0.5) * 1.4, 0, z * k + (r() - 0.5) * 0.6] });
  }
  // What used to be deck: beams, drains, wool, cables that go nowhere
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r() * 0.16;
    const [x, z] = lot[Math.round((a / (Math.PI * 2)) * n) % n];
    const k = 0.9;
    const out = 1.06 + r() * r() * 0.3;
    strut(m, [x * k, -0.42, z * k], [x * out + (r() - 0.5) * 0.4, -0.42 - r() * 0.7, z * out], 0.16, IRON, 0.24);
    if (i % 2) m.ball(0.3 + r() * 0.34, WOOL, { at: [x * 0.82, -0.68, z * 0.82], sides: 7, scale: [1.5, 0.6, 1] });
    const l = 1 + r() * 4.5;
    m.tube([[x * 0.86, -0.5, z * 0.86], [x * 0.9, -0.6 - l * 0.5, z * 0.88], [x * 0.88 + (r() - 0.5), -0.6 - l, z * 0.88 + (r() - 0.5)]], 0.02 + r() * 0.03, M.rubber([0x1c1e22, 0x3a2420, 0x24384a][i % 3]), { corner: 0.4, sides: 5 });
  }
  for (const [x, z, l, c] of [[-1.6, -2, 3.4, 0x8a4a2c], [1.2, -3, 2.2, 0x3a6068], [2.4, 0.6, 1.6, 0x8a9094]] as const) m.tube([[x, -0.5, z], [x, -0.5 - l, z], [x + 0.7, -0.9 - l, z + 0.2]], 0.16, M.paint(c, { wear: 0.7 }), { corner: 0.3, sides: 11 });
  for (let i = 0; i < 9; i++) m.ball(0.7 + r() * 0.6, i % 3 ? IRON : M.stone(0x6a6254), { at: [(r() - 0.5) * 8, -0.7 - r() * 0.4, (r() - 0.5) * 8], sides: 7, scale: [1.3, 0.5, 1] });
});

/** A front door by itself, with its frame and the bit of floor it stood on. Front at +Z, `open` in degrees. */
export const strayDoor = prop((m, color: number = 0x8a3a2c, open: number = 0, seed: number = 1) => {
  const r = dice(seed * 9 + 5);
  const leaf: Matter = M.paint(color, { wear: 0.35 });
  m.box(1.7, 0.08, 1.2, M.wood(0x5e4228, { wear: 0.6 }), { at: [0, -0.08, 0.1], rot: [0, (r() - 0.5) * 8, 0], bevel: 0.01 }).box(1.4, 0.16, 0.9, M.stone(0x8f8774), { at: [0, -0.24, 0.1], bevel: 0.03 });
  for (let i = 0; i < 4; i++) m.box(0.09, 0.09, 0.5 + r() * 0.9, LATH, { at: [(i - 1.5) * 0.42, -0.18, -0.3 - r() * 0.3], rot: [r() * 16 - 8, r() * 20 - 10, 0], bevel: 0.006 });
  for (const s of [-1, 1]) m.box(0.12, 2.2, 0.2, WHITE, { at: [s * 0.56, 0, 0], bevel: 0.014 });
  m.box(1.24, 0.14, 0.22, WHITE, { at: [0, 2.2, 0], bevel: 0.014 });
  const door = prop((d) => {
    d.box(0.98, 2.16, 0.05, leaf, { at: [0.49, 0.02, 0], bevel: 0.012 });
    for (const x of [0.27, 0.71]) for (const [y, h] of [[0.18, 0.66], [1.0, 0.94]] as const) for (const z of [-0.03, 0.03]) d.box(0.32, h, 0.02, leaf, { at: [x, y, z], bevel: 0.01 });
    d.ball(0.045, M.polished(0xa8823c), { at: [0.88, 1.02, 0.07], sides: 12 }).ball(0.045, M.polished(0xa8823c), { at: [0.88, 1.02, -0.07], sides: 12 });
    d.print(number('1'), 0.18, 0.18, { at: [0.49, 1.68, 0.044] });
  });
  m.add(door(), { at: [-0.5, 0, 0.04], rot: [0, open, 0] });
  m.box(0.8, 0.02, 0.45, M.cloth(0x4f3a22), { at: [0, 0, 0.42], rot: [0, (r() - 0.5) * 16, 0], bevel: 0 });
});

/** Patch's sign at the best place to wave from: a post, a board, and a glove on a spring that waves too */
export const waveSign = prop((m) => {
  const wood = M.wood(0x6a4e30, { wear: 0.7 });
  m.box(0.07, 1.5, 0.07, wood, { rot: [0, 0, 2], bevel: 0.01 }).box(0.74, 0.3, 0.03, wood, { at: [0, 1.02, 0.05], rot: [0, 0, -3], bevel: 0.012 });
  m.add(label('WAVE HERE', 0.62, 2), { at: [0, 1.17, 0.07], rot: [0, 0, -3] });
  const spring: V3[] = Array.from({ length: 25 }, (_, i) => [-0.05 + Math.cos(i * 0.9) * 0.03, 1.5 + i * 0.008, Math.sin(i * 0.9) * 0.03]);
  m.tube(spring, 0.006, M.steel(0x9aa0a4), { sides: 5, segments: 60 });
  const glove = M.rubber(0xb8932c);
  m.box(0.13, 0.15, 0.05, glove, { at: [-0.05, 1.7, 0], rot: [0, 0, 14], bevel: 0.02 }).cyl(0.07, 0.07, glove, { at: [-0.04, 1.66, 0], sides: 12 });
  for (let i = 0; i < 4; i++) m.tube([[-0.13 + i * 0.037, 1.84 + i * 0.008, 0], [-0.19 + i * 0.05, 1.98 + (i === 1 || i === 2 ? 0.03 : 0), 0]], 0.019, glove, { sides: 8 });
  m.tube([[0.01, 1.77, 0], [0.1, 1.86, 0.01]], 0.02, glove, { sides: 8 });
});

const TOWN = 2.3;
/** Land of the model town: hills at the back, a river through the middle */
const river = (x: number): number => Math.sin(x * 1.5 + 0.6) * 0.42 + 0.35;
const relief = (x: number, z: number): number => {
  const d = Math.hypot(x, z) / TOWN;
  const hills = 0.3 * Math.max(0, Math.sin(x * 1.9 + 1.1) * Math.cos(z * 1.3 - 0.4)) + 0.42 * Math.max(0, -z / TOWN) ** 1.4 * (0.7 + 0.3 * Math.sin(x * 2.6));
  const bank = Math.min(1, Math.abs(z - river(x)) / 0.34);
  return 0.86 + hills * bank * Math.min(1, (1.02 - d) * 5) + 0.03 * bank;
};
/** Where something came past and took a mouthful */
const bitten = (x: number, z: number, more = 0): boolean => Math.hypot(x - 1.75, z - 1.05) < 0.86 + more + 0.07 * Math.sin(Math.atan2(z - 1.05, x - 1.75) * 9);

const plaque = (): ReturnType<typeof print> =>
  print('lost-town-plaque', 560, 150, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#b08c48', 0.2);
    text(g, 'Your town at the other end', w / 2, 62, 40, '#2c2110', { align: 'center', font: FONT.body, weight: 700, maxW: w - 40 });
    text(g, 'Scale 1:400. Weather, station and neighbours may differ.', w / 2, 112, 24, '#3a2c14', { align: 'center', font: FONT.body, maxW: w - 40 });
  });

/** The whole town under the lamps of the sales room: a round table of 4.6 m with some four hundred houses on it, all the same. (hero) */
export const modelTown = prop((m) => {
  const r = dice(77);
  const wood = M.wood(0x4a2e1c, { wear: 0.3 });
  const brass = M.polished(0xa8823c);
  m.lathe([[0, 0], [TOWN - 0.5, 0], [TOWN - 0.5, 0.12], [TOWN - 0.62, 0.16], [TOWN - 0.62, 0.6], [TOWN - 0.1, 0.72], [TOWN, 0.78], [TOWN, 0.88], [TOWN - 0.05, 0.9], [TOWN - 0.05, 0.84], [0, 0.84]], wood, { sides: 56 });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    m.box(0.09, 0.46, 0.05, wood, { at: [Math.sin(a) * (TOWN - 0.6), 0.15, Math.cos(a) * (TOWN - 0.6)], rot: [0, (a * 180) / Math.PI, 0], bevel: 0.01 }).cyl(0.014, 0.24, brass, { at: [Math.sin(a) * (TOWN + 0.02), 0.86, Math.cos(a) * (TOWN + 0.02)], sides: 8 });
  }
  m.tube(Array.from({ length: 28 }, (_, i): V3 => [Math.sin((i / 28) * 6.283) * (TOWN + 0.02), 1.1, Math.cos((i / 28) * 6.283) * (TOWN + 0.02)]), 0.018, brass, { closed: true, sides: 7, segments: 56 });
  // The land in bands of colour, like fields
  const greens = [0x5b7236, 0x6c7f3c, 0x4f6a34, 0x7c8444];
  const cells = 30;
  const q = (i: number): number => (i / cells - 0.5) * TOWN * 1.96;
  for (let i = 0; i < cells; i++) for (let k = 0; k < cells; k++) {
    const [x0, x1, z0, z1] = [q(i), q(i + 1), q(k), q(k + 1)];
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    if (Math.hypot(x, z) > TOWN - 0.13 || bitten(x, z)) continue;
    const wet = Math.abs(z - river(x)) < 0.13;
    const field = Math.abs(Math.floor(x * 1.7 + Math.sin(z * 2)) * 3 + Math.floor(z * 1.9 + Math.sin(x * 1.4))) % 4;
    m.surface(1, 1, (u, v) => { const [a, b] = [x0 + (x1 - x0) * u, z1 + (z0 - z1) * v]; return [a, wet ? 0.862 : relief(a, b), b]; }, wet ? M.gloss(0x3a6a84) : M.cloth(greens[field]));
  }
  // Rows along the slopes, every house the same house
  const wall = M.paper(0xc9b994);
  const spare = M.glow(0xffd08a, 2.6);
  const house = (x: number, z: number, yaw: number, lit: boolean): void => {
    const y = relief(x, z) - 0.006;
    m.box(0.062, 0.042, 0.046, lit ? spare : wall, { at: [x, y, z], rot: [0, yaw, 0], bevel: 0 });
    m.cyl(0.05, 0.03, TILES[1], { at: [x, y + 0.042, z], rot: [0, yaw + 45, 0], r2: 0.012, sides: 4, bevel: 0 });
  };
  let n = 0;
  for (let row = 0; row < 19; row++) {
    const z0 = -1.95 + row * 0.215;
    for (let i = 0; i < 34; i++) {
      if (i % 7 === 6) continue;
      const x = -2.1 + i * 0.125;
      const z = z0 + Math.sin(x * 1.3 + row * 0.2) * 0.1;
      if (Math.hypot(x, z) > TOWN - 0.26 || bitten(x, z, 0.05) || Math.abs(z - river(x)) < 0.22 || Math.hypot(x + 0.5, z + 0.3) < 0.34) continue;
      house(x, z, Math.cos(x * 1.3 + row * 0.2) * -8, n++ === 217);
    }
  }
  // Square with a clock tower, a mill on the hill, bridges, trees by the river
  m.cyl(0.26, 0.012, M.stone(0xa89c80), { at: [-0.5, relief(-0.5, -0.3) - 0.004, -0.3], sides: 24 }).box(0.09, 0.34, 0.09, RENDER, { at: [-0.5, 0.88, -0.3], bevel: 0.004 }).cyl(0.075, 0.12, TILES[0], { at: [-0.5, 1.22, -0.3], r2: 0.005, sides: 4 });
  m.cyl(0.05, 0.2, RENDER, { at: [0.75, relief(0.75, -1.5), -1.5], r2: 0.035, sides: 12 });
  for (let k = 0; k < 4; k++) m.box(0.022, 0.2, 0.004, WHITE, { at: [0.75 - Math.sin(k * 1.571 + 0.4) * 0.1, relief(0.75, -1.5) + 0.1 + Math.cos(k * 1.571 + 0.4) * 0.1 , -1.44], rot: [0, 0, k * 90 + 23], mid: true, bevel: 0 });
  for (const x of [-1.2, -0.2]) m.box(0.1, 0.02, 0.36, M.stone(0x9a8f78), { at: [x, 0.885, river(x)], bevel: 0.006 });
  for (let i = 0; i < 90; i++) {
    const x = (r() - 0.5) * 4;
    const z = river(x) + (r() < 0.5 ? -1 : 1) * (0.17 + r() * 0.05);
    if (Math.hypot(x, z) > TOWN - 0.2 || bitten(x, z, 0.03)) continue;
    m.ball(0.026 + r() * 0.012, M.leaf([0x3d5a2a, 0x55702f, 0x8a7a34][i % 3]), { at: [x, 0.9, z], sides: 6, scale: [1, 1.3, 1] });
  }
  // The mouthful: torn plaster, and what it left in return
  for (let i = 0; i < 26; i++) {
    const a = 2.1 + (i / 26) * 3.4;
    m.ball(0.07 + r() * 0.05, M.stone(0xb0a48c, { rough: 0.98 }), { at: [1.75 + Math.cos(a) * 0.9, 0.83 + r() * 0.03, 1.05 + Math.sin(a) * 0.9], sides: 6, scale: [1.2, 0.7, 1] });
  }
  for (const [x, z, s] of [[1.5, 0.98, 1], [1.72, 1.16, 0.75], [1.42, 1.28, 0.6]] as const) m.ball(0.11 * s, M.flesh(0x8a5a3a), { at: [x, 0.93, z], sides: 14, scale: [1, 1.35, 1] }).ball(0.05 * s, M.glow(0xffa050, 0.9, 'pulse'), { at: [x, 0.98, z + 0.06 * s], sides: 8 });
  enamelSign(m, plaque(), 0.9, 0.24, { at: [0, 0.98, TOWN + 0.05], rot: [-12, 0, 0], rim: 0xa8823c });
  m.light([0, 2.6, 0.4], 0xffdca8, 3, 6).light([1.5, 1.3, 1.3], 0xffa050, 0.6, 2);
  m.solid(TOWN * 1.9, 1, TOWN * 1.3).solid(TOWN * 1.3, 1, TOWN * 1.9);
});

export const samples = (): Samples => ({
  'promised house': { width: 14, build: (s) => void s.put(promisedHouse(), 0, 0) },
  'house and lot': { width: 24, build: (s) => void s.put(lostHome(), 0, 0, 0, { y: 6 }) },
  'plain lot': { width: 24, build: (s) => void s.put(lostHome(2, 0, false), 0, 0, 0, { y: 6 }) },
  'stray door': { width: 4, build: (s) => void s.put(strayDoor(0x8a3a2c, 50), 0, 0, 0, { y: 0.4 }) },
  'wave sign': waveSign(),
  'model town': { width: 7, build: (s) => void s.put(modelTown(), 0, 0) },
});
