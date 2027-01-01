import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, text } from '../stage/prints';
import { bolts, boltRing, chain, dice, enamelSign, gear, handWheel, hazard, stencil, strut } from './industryKit';
import type { Samples } from './library';

/** Where the ship melts, pours and turns: a ladle the size of a house, furnaces, moulds, Oona's bench, turbines. */

const IRON = M.cast(0x2c2a29, { wear: 0.8 });
const BLACK = M.cast(0x1c1b1b, { wear: 0.5 });
const OXIDE = M.paint(0x6a3424, { wear: 0.8 });
const YELLOW = M.paint(0xb07c22, { wear: 0.8 });
const STEEL = M.steel(0x7c8285, { rough: 0.42, wear: 0.7 });
const BRASS = M.polished(0xa8823c, { rough: 0.32, wear: 0.5 });
const FIREBRICK = M.stone(0x8a5638, { rough: 0.95 });
const HOT = M.glow(0xff7a24, 2.2, 'pulse');
const EMBER = M.glow(0xd8451a, 1.1, 'pulse');
const TAU = Math.PI * 2;

/**
 * Steel ladle, `r` metres across half its mouth, hanging from trunnions at y = 0 and tipped by itself: turn the whole thing
 * about Z. Lip to +X, in a notch of the rim. Empty: what is in it is drawn by `MoltenPour`.
 */
export const ladle = prop((m, r: number = 3.4) => {
  const h = r * 1.9;
  const top = r * 0.62;
  const notch = top - 0.3;
  const gap = 19;
  const round = { sides: 50, arc: 360 - gap * 2, rot: [0, 90 + gap, 0] as V3 };
  m.lathe([[0, -h + top], [r * 0.6, -h + top], [r * 0.78, -h + top + r * 0.12], [r * 0.86, -h + top + r * 0.5], [r * 0.985, notch], [r * 0.812, notch]], IRON, { sides: 56 });
  m.lathe([[r * 0.985, notch], [r, top], [r * 1.05, top + 0.02], [r * 1.05, top + 0.26], [r * 0.86, top + 0.26]], IRON, round);
  // Lining of firebrick
  m.lathe([[r * 0.86, top + 0.255], [r * 0.8, notch]], FIREBRICK, round);
  m.lathe([[r * 0.82, notch + 0.008], [r * 0.8, notch + 0.004], [r * 0.72, -h + top + r * 0.6], [0, -h + top + r * 0.5]], FIREBRICK, { sides: 48 });
  // Lip: a tongue with a cheek on either side, lined like the rest
  const side = Math.sin((gap * Math.PI) / 180) * r * 0.93;
  const tip = r * 0.2;
  const [x0, x1] = [r * 0.8, r * 1.27];
  m.plate([[-side, 0], [side, 0], [tip, x1 - x0], [-tip, x1 - x0]], 0.24, IRON, { at: [x0, notch - 0.13, 0], rot: [-90, 0, -90], bevel: 0.04 });
  const turn = (Math.atan2(side - tip, x1 - x0) * 180) / Math.PI;
  for (const s of [-1, 1]) {
    m.box(Math.hypot(x1 - x0, side - tip) + 0.06, 0.62, 0.16, IRON, { at: [(x0 + x1) / 2, notch - 0.05, s * ((side + tip) / 2 + 0.07)], rot: [0, s * turn, 0], bevel: 0.05 });
    m.box(Math.hypot(x1 - x0, side - tip) - 0.1, 0.5, 0.06, FIREBRICK, { at: [(x0 + x1) / 2, notch - 0.02, s * ((side + tip) / 2 - 0.02)], rot: [0, s * turn, 0], bevel: 0.02 });
  }
  // Hoops, rivets, trunnions and the wheel that nobody could turn alone
  for (const [y, k] of [[top - r * 0.36, 1], [-h + top + r * 0.78, 0.93], [-0.1, 0.985]] as const) {
    m.lathe([[r * k - 0.05, y - 0.16], [r * k + 0.1, y - 0.16], [r * k + 0.12, y + 0.16], [r * k - 0.02, y + 0.16]], OXIDE, { sides: 56 });
    for (let i = 0; i < 36; i++) m.ball(0.045, STEEL, { at: [Math.cos((i / 36) * TAU) * (r * k + 0.12), y, Math.sin((i / 36) * TAU) * (r * k + 0.12)], sides: 6 });
  }
  for (const s of [-1, 1]) {
    m.cyl(r * 0.24, r * 0.12, IRON, { at: [0, 0, s * r * 1.0], rot: [s * 90, 0, 0], sides: 28, bevel: 0.03 });
    m.cyl(r * 0.12, r * 0.4, STEEL, { at: [0, 0, s * r * 1.08], rot: [s * 90, 0, 0], sides: 24 });
  }
  m.print(stencil([['Ladle 3', 120], ['40 tonnes. Stand back.', 40], ['Further.', 40]], 560, 280, '#d8a63c', { align: 'center', worn: 0.7 }), r * 1.1, r * 0.55, { at: [0, -r * 0.42, r * 0.955], rot: [8, 0, 0] });
});

/** Yoke that carries the ladle: hangs from ropes at y = `up`, arms down to the trunnions at y = 0 */
export const ladleYoke = prop((m, r: number = 3.4, up: number = 8) => {
  const w = r * 1.22;
  const y = r * 1.3;
  for (const s of [-1, 1]) {
    strut(m, [0, -0.1, s * w], [0, y, s * w], 0.34, YELLOW, 0.2);
    m.lathe([[r * 0.13, -0.1], [r * 0.24, -0.1], [r * 0.24, 0.1], [r * 0.13, 0.1]], YELLOW, { at: [0, 0, s * w], rot: [90, 0, 0], sides: 28 });
    for (const x of [-0.5, 0.5]) m.tube([[x * 0.5, y + 0.3, s * r * 0.5], [x, up, s * r * 0.3]], 0.05, STEEL, { sides: 6 });
  }
  m.box(0.66, 0.6, w * 2 + 0.5, YELLOW, { at: [0, y - 0.2, 0], bevel: 0.05 });
  hazard(m, 0.4, w * 1.6, { at: [0.336, y + 0.1, 0], rot: [0, 90, 90] });
  m.box(2.2, 0.9, r * 1.4, BLACK, { at: [0, up, 0], bevel: 0.06 });
});

/** Runner that brings the metal from the furnaces, `len` metres from the mouth at [0, 0, 0] back to -X, a little uphill, on rods from `up` metres above */
export const runner = prop((m, len: number = 12, up: number = 8, full: boolean = true) => {
  const rise = len * 0.035;
  const tilt = (Math.atan2(-rise, len) * 180) / Math.PI;
  const mid = (y: number, z: number): V3 => [-len / 2, rise / 2 + y, z];
  m.box(len, 0.16, 1.36, IRON, { at: mid(-0.48, 0), rot: [0, 0, tilt], bevel: 0.03 });
  for (const s of [-1, 1]) {
    m.box(len, 0.66, 0.14, IRON, { at: mid(-0.14, s * 0.66), rot: [0, 0, tilt], bevel: 0.03 });
    m.box(len - 0.06, 0.5, 0.14, FIREBRICK, { at: mid(-0.1, s * 0.54), rot: [0, 0, tilt], bevel: 0.03 });
    m.box(len, 0.1, 0.24, OXIDE, { at: mid(0.2, s * 0.68), rot: [0, 0, tilt], bevel: 0.02 });
  }
  m.box(len - 0.06, 0.08, 1, full ? HOT : BLACK, { at: mid(-0.3, 0), rot: [0, 0, tilt], bevel: 0 });
  for (let x = 1.4; x < len; x += 2.6) {
    const y = (x / len) * rise;
    m.box(0.14, 0.2, 1.7, BLACK, { at: [-x, y - 0.66, 0], bevel: 0.02 });
    for (const s of [-1, 1]) {
      m.tube([[-x, y - 0.66, s * 0.8], [-x, up, s * 0.8]], 0.035, STEEL, { sides: 6 });
      m.ball(0.07, STEEL, { at: [-x, y - 0.78, s * 0.8], sides: 8 });
    }
  }
  // The pipe it comes down in, lagged and hooped
  m.cyl(0.62, up - rise + 0.9, IRON, { at: [-len - 0.3, rise - 0.9, 0], sides: 30 });
  for (let y = rise - 0.7; y < up; y += 1.5) m.cyl(0.68, 0.16, OXIDE, { at: [-len - 0.3, y, 0], sides: 30, bevel: 0.03 });
  if (full) m.light([-len * 0.5, 1, 0], 0xff8a3a, 2.4, 9);
});

/** Blast furnace, `r` metres round and `h` high: firebrick in iron hoops, wind pipe, tapping hole to +Z with an iron door ajar (hero) */
export const furnace = prop((m, r: number = 2.6, h: number = 7.4, lit: boolean = true) => {
  m.lathe([[r * 1.08, 0], [r * 1.08, 0.5], [r, 0.6], [r * 0.96, h * 0.42], [r * 0.7, h * 0.82], [r * 0.7, h * 0.9]], FIREBRICK, { sides: 48 });
  // Courses of brick: shadow lines
  for (let y = 0.95; y < h * 0.8; y += 0.36) {
    const k = y < h * 0.42 ? 1 - (y / (h * 0.42)) * 0.04 : 0.96 - ((y - h * 0.42) / (h * 0.4)) * 0.26;
    m.lathe([[r * k + 0.004, y], [r * k + 0.012, y + 0.02], [r * k + 0.004, y + 0.04]], M.stone(0x4a2e20), { sides: 48 });
  }
  for (const y of [0.7, h * 0.3, h * 0.42, h * 0.62, h * 0.8]) {
    const k = y < h * 0.42 ? 1 - (y / (h * 0.42)) * 0.04 : 0.96 - ((y - h * 0.42) / (h * 0.4)) * 0.26;
    m.lathe([[r * k - 0.02, y - 0.13], [r * k + 0.08, y - 0.13], [r * k + 0.08, y + 0.13], [r * k - 0.02, y + 0.13]], IRON, { sides: 48 });
  }
  m.lathe([[r * 0.7, h * 0.88], [r * 0.86, h * 0.94], [r * 0.86, h], [r * 0.6, h], [r * 0.55, h * 0.9]], IRON, { sides: 40 });
  // Ring main and four tuyeres
  m.tube(Array.from({ length: 40 }, (_, i): V3 => [Math.cos((i / 40) * TAU) * r * 1.3, h * 0.46, Math.sin((i / 40) * TAU) * r * 1.3]), 0.2, OXIDE, { closed: true, sides: 12 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + TAU / 12;
    m.tube([[Math.sin(a) * r * 1.3, h * 0.46, Math.cos(a) * r * 1.3], [Math.sin(a) * r * 1.34, h * 0.24, Math.cos(a) * r * 1.34], [Math.sin(a) * r * 0.95, h * 0.18, Math.cos(a) * r * 0.95]], 0.1, OXIDE, { corner: 0.25, sides: 9 });
  }
  // Peep holes all the way round: whoever looks at a furnace from behind still sees that it is one
  const holes = Math.max(6, Math.round(r * 2.6));
  for (let i = 0; i < holes; i++) {
    const a = ((i + 0.5) / holes) * 360;
    if (Math.min(a, 360 - a) < 26) continue;
    const turn = (dx: number, y: number, out: number): V3 => {
      const k = (a / 360) * TAU;
      return [Math.sin(k) * out + Math.cos(k) * dx, y, Math.cos(k) * out - Math.sin(k) * dx];
    };
    m.box(0.62, 0.74, 0.24, IRON, { at: turn(0, 1.72, r * 0.965), rot: [0, a, 0], bevel: 0.05 });
    m.box(0.36, 0.46, 0.05, lit || i % 3 === 0 ? HOT : EMBER, { at: turn(0, 1.86, r * 0.965 + 0.12), rot: [0, a, 0], bevel: 0 });
    for (const x of [-0.08, 0.08]) m.box(0.035, 0.5, 0.04, BLACK, { at: turn(x, 1.84, r * 0.965 + 0.16), rot: [0, a, 0], bevel: 0 });
    m.light(turn(0, 1.9, r + 0.9), 0xff8a3a, lit ? 1.7 : 1, 5.5);
  }
  // The shell glows through where the brick has gone
  for (let i = 0; i < Math.round(r * 2); i++) {
    const k = ((i * 137.5) / 360) * TAU;
    const y0 = h * (0.46 + ((i * 7) % 5) * 0.05);
    const at = (t: number, off: number): V3 => {
      const y = y0 + t * h * 0.11;
      const R = r * (0.96 - ((y - h * 0.42) / (h * 0.4)) * 0.26) + 0.012;
      return [Math.sin(k + off) * R, y, Math.cos(k + off) * R];
    };
    m.tube([at(0, 0), at(0.35, 0.05), at(0.6, 0), at(1, 0.08)], 0.035, EMBER, { sides: 4 });
  }
  // Mouth
  const z = r * 1.02;
  m.box(1.5, 1.7, 0.5, IRON, { at: [0, 0.5, z - 0.1], bevel: 0.05 });
  m.box(1.06, 1.16, 0.06, lit ? HOT : BLACK, { at: [0, 0.72, z + 0.135], bevel: 0 });
  for (let i = 0; i < 5; i++) m.box(0.05, 1.2, 0.05, BLACK, { at: [-0.44 + i * 0.22, 0.7, z + 0.18], bevel: 0.008 });
  m.box(0.62, 1.3, 0.09, IRON, { at: [-0.98, 0.66, z + 0.42], rot: [0, 58, 0], bevel: 0.02 });
  m.add(handWheel(0.2, 0x8a3424), { at: [-1.02, 1.3, z + 0.5], rot: [0, 58, 0] });
  bolts(m, [-0.64, 0.64].flatMap((x) => [0.75, 1.3, 1.95].map((y): V3 => [x, y, z + 0.16])), 0.05);
  // Runner in the deck with what came out last
  m.box(0.7, 0.16, 1.5, FIREBRICK, { at: [0, 0, z + 0.9], bevel: 0.03 }).box(0.36, 0.03, 1.5, lit ? EMBER : BLACK, { at: [0, 0.155, z + 0.9], bevel: 0 });
  if (lit) m.light([0, 1.3, z + 1.1], 0xff8434, 4, 9).light([0, h + 0.6, 0], 0xff8a3a, 2.6, 9);
  m.solid(r * 2.1, h, r * 2.1);
});

/** Row of `n` ingot moulds on a low iron car; every so often one is still warm */
export const mouldCar = prop((m, n: number = 4, seed: number = 1) => {
  const rnd = dice(seed);
  const w = n * 0.72 + 0.2;
  m.box(w, 0.16, 0.9, IRON, { at: [0, 0.26, 0], bevel: 0.02 });
  for (const s of [-1, 1]) for (const q of [-1, 1]) m.cyl(0.18, 0.09, STEEL, { at: [s * (w / 2 - 0.35), 0.18, q * 0.36], rot: [90, 0, 0], sides: 18, bevel: 0.012 });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.72;
    m.lathe([[0.2, 0], [0.29, 0], [0.26, 0.92], [0.18, 0.92], [0.2, 0.05]], IRON, { at: [x, 0.42, 0], sides: 4, rot: [0, 45, 0], crease: 20 });
    const state = rnd();
    m.box(0.27, 0.02, 0.27, state < 0.3 ? HOT : state < 0.6 ? EMBER : M.cast(0x55504c), { at: [x, 1.22 - rnd() * 0.05, 0], bevel: 0 });
    m.tube([[x - 0.2, 1.1, 0], [x - 0.3, 1.2, 0], [x - 0.3, 1.34, 0], [x - 0.18, 1.3, 0]], 0.018, IRON, { sides: 5 });
    if (state < 0.3) m.light([x, 1.7, 0.2], 0xff8434, 0.9, 3.5);
  }
  m.solid(w, 1.3, 0.95);
});

/** Casting bed in the deck, `n` pigs a side: sand between iron kerbs, one runner down the middle and the iron still in it. Flat enough to walk over. */
export const pigBed = prop((m, n: number = 9, lit: boolean = false, seed: number = 1) => {
  const rnd = dice(seed);
  const l = n * 0.62 + 0.9;
  const metal = lit ? EMBER : M.cast(0x5c5652, { wear: 0.8 });
  m.box(l, 0.05, 4.6, M.stone(0x4a3a2c), { bevel: 0.01 });
  for (const s of [-1, 1]) m.box(l + 0.2, 0.13, 0.14, IRON, { at: [0, 0, s * 2.36], bevel: 0.03 }).box(0.14, 0.13, 4.86, IRON, { at: [s * (l / 2 + 0.03), 0, 0], bevel: 0.03 });
  m.box(l - 0.3, 0.05, 0.34, metal, { at: [0, 0.045, 0], bevel: 0.02 });
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    if (rnd() < 0.18) continue;
    const gone = rnd() < 0.12;
    m.box(0.26, gone ? 0.02 : 0.08, 1.72, gone ? BLACK : lit && rnd() < 0.5 ? HOT : metal, { at: [(i - (n - 1) / 2) * 0.62 + (rnd() - 0.5) * 0.04, 0.045, s * 1.08], rot: [0, (rnd() - 0.5) * (gone ? 0 : 3), 0], bevel: 0.03 });
  }
  if (lit) m.light([0, 1, 0], 0xff8434, 2.4, 7);
});

/** Narrow track set in the deck, `len` metres along X, for the mould cars */
export const mouldTrack = prop((m, len: number = 3) => {
  for (const s of [-1, 1]) m.box(len, 0.07, 0.07, STEEL, { at: [0, 0.02, s * 0.36], bevel: 0.012 });
  const n = Math.max(1, Math.round(len / 0.7));
  for (let i = 0; i < n; i++) m.box(0.16, 0.035, 1.2, M.wood(0x2c2420, { wear: 0.9 }), { at: [((i + 0.5) / n - 0.5) * len, 0, 0], bevel: 0.01 });
});

/** Ingots stacked crosswise, `rows` high */
export const ingots = prop((m, rows: number = 4, color: number = 0x7a7c7c) => {
  const mat = M.cast(color, { wear: 0.9, rough: 0.5 });
  for (let r = 0; r < rows; r++) for (let i = 0; i < 4; i++) {
    const t = (i - 1.5) * 0.27;
    m.box(1.05, 0.15, 0.2, mat, { at: r % 2 ? [t, 0.02 + r * 0.155, 0] : [0, 0.02 + r * 0.155, t], rot: [0, (r % 2 ? 90 : 0) + ((r * 5 + i * 3) % 5) - 2, 0], bevel: 0.035 });
  }
  m.solid(1.1, rows * 0.155, 1.1);
});

/** Anvil on an elm block, with a hammer left on it */
export const anvil = prop((m) => {
  m.cyl(0.3, 0.52, M.wood(0x5a4028, { wear: 0.8 }), { r2: 0.27, sides: 18, bevel: 0.02 }).lathe([[0.305, 0.38], [0.315, 0.38], [0.315, 0.44], [0.3, 0.44]], IRON, { sides: 18 });
  m.box(0.4, 0.07, 0.26, BLACK, { at: [0, 0.52, 0], bevel: 0.015 }).box(0.2, 0.12, 0.15, BLACK, { at: [0, 0.58, 0], bevel: 0.02 }).box(0.46, 0.13, 0.17, STEEL, { at: [0, 0.69, 0], bevel: 0.015 });
  m.lathe([[0.075, 0], [0.06, 0.12], [0.012, 0.28]], STEEL, { at: [0.22, 0.76, 0], rot: [0, 0, -86], sides: 14 });
  m.box(0.07, 0.07, 0.15, IRON, { at: [-0.06, 0.82, 0], bevel: 0.012 }).cyl(0.014, 0.36, M.wood(0x8a6a40), { at: [-0.06, 0.855, 0], rot: [0, 0, 78], sides: 8 });
  m.solid(0.6, 0.85, 0.5);
});

/** Welding screen: three panes of dark red canvas in a tube frame */
export const weldScreen = prop((m, color: number = 0x5a1c16) => {
  const canvas = M.cloth(color, { rough: 0.62 });
  const hem = M.cloth(color, { rough: 0.72, wear: 0.5 });
  for (let i = 0; i < 3; i++) {
    const a = [24, 0, -24][i];
    const x = (i - 1) * 0.86;
    const z = i === 1 ? 0 : 0.17;
    const pose = { at: [x, 0, z] as V3, rot: [0, a, 0] as V3 };
    m.tube([[-0.43, 0.02, 0], [-0.43, 1.85, 0], [0.43, 1.85, 0], [0.43, 0.02, 0]], 0.018, IRON, { ...pose, corner: 0.05, sides: 6 });
    m.tube([[-0.43, 0.21, 0], [0.43, 0.21, 0]], 0.013, IRON, { ...pose, sides: 6 });
    for (const sx of [-0.43, 0.43]) m.cyl(0.024, 0.03, BLACK, { at: [x + Math.cos((a * Math.PI) / 180) * sx, 0, z - Math.sin((a * Math.PI) / 180) * sx], sides: 8 });
    // Real double-sided canvas thickness with stitched hems and hanging rings so it is solid from front and rear
    m.box(0.8, 1.56, 0.016, canvas, { at: [x, 0.24, z], rot: [0, a, 0], bevel: 0.004 });
    for (const hy of [0.24, 1.77]) m.box(0.8, 0.03, 0.022, hem, { at: [x, hy, z], rot: [0, a, 0], bevel: 0.003 });
    for (const gx of [-0.34, -0.12, 0.12, 0.34]) {
      const rad = (a * Math.PI) / 180;
      m.cyl(0.016, 0.028, STEEL, { at: [x + Math.cos(rad) * gx, 1.825, z - Math.sin(rad) * gx], rot: [0, a, 0], sides: 6 });
    }
  }
  m.solid(2.5, 1.8, 0.4);
});

/** Rack of tongs and long ladle spoons against a wall, 1.7 m wide */
export const tongsRack = prop((m, seed: number = 1) => {
  const rnd = dice(seed);
  m.box(1.7, 0.07, 0.12, IRON, { at: [0, 1.72, 0.06], bevel: 0.01 }).box(1.7, 0.1, 0.3, IRON, { at: [0, 0, 0.18], bevel: 0.015 });
  for (let i = 0; i < 7; i++) {
    const x = -0.72 + i * 0.24;
    const lean = (rnd() - 0.5) * 0.05;
    m.tube([[x, 0.1, 0.22], [x + lean, 1.78, 0.14]], 0.016, STEEL, { sides: 6 });
    if (i % 3 === 0) m.lathe([[0, -0.03], [0.085, 0], [0.1, 0.1], [0.092, 0.1], [0.077, 0.008], [0, -0.02]], IRON, { at: [x, 0.16, 0.24], rot: [30, 0, 0], sides: 16 });
    else if (i % 3 === 1) for (const s of [-1, 1]) m.tube([[x, 0.42, 0.21], [x + s * 0.07, 0.24, 0.22], [x + s * 0.012, 0.12, 0.22]], 0.013, STEEL, { sides: 5 });
    else m.box(0.16, 0.12, 0.02, IRON, { at: [x, 0.12, 0.23], bevel: 0.006 });
  }
  m.solid(1.7, 1.8, 0.35);
});

const signs = {
  dip: [['Do not dip', 92], ['We mean the bread as well', 38]],
  hot: [['Hot', 120], ['Including the grey bits', 38]],
  gloves: [['Gloves', 104], ['Both hands. Every time.', 38]],
  water: [['No water', 100], ['No tea past this line', 40]],
  line: [['Casting line 1', 76], ['12 years, no accidents, 1 sausage', 34]],
} as const;
/** Enamel sign of the foundry, 1.1 x 0.55 m, centred on y = 0, back at z = 0 */
export const foundrySign = prop((m, what: keyof typeof signs = 'dip') => {
  enamelSign(m, signRef(what), 1.1, 0.55, {});
});
const signRef = printsBy((what: keyof typeof signs) =>
  print(`foundry-sign-${what}`, 520, 260, (g, w, h) => {
    g.fillStyle = what === 'line' ? '#2a3a40' : '#d2b04a';
    g.fillRect(0, 0, w, h);
    const ink = what === 'line' ? '#e8dcc0' : '#1e1a14';
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.strokeRect(14, 14, w - 28, h - 28);
    const [a, b] = signs[what];
    text(g, a[0], w / 2, 138, a[1], ink, { align: 'center', font: FONT.sign, weight: 700, maxW: w - 60 });
    text(g, b[0], w / 2, 208, b[1], ink, { align: 'center', font: FONT.sign, maxW: w - 60 });
  }));

const shifts = print('shift-board', 760, 520, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#d8ccae');
  text(g, 'Foundry shifts, year 340', w / 2, 44, 34, '#2a2620', { align: 'center', font: FONT.type, weight: 700 });
  const crew = ['Oona', 'Bo', 'Imre', 'Luz', 'Kofi', 'Mags (loan)', 'Patch'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];
  months.forEach((t, i) => text(g, t, 198 + i * 70, 86, 20, '#2a2620', { align: 'center', font: FONT.type }));
  crew.forEach((name, r) => {
    const y = 118 + r * 54;
    text(g, name, 20, y + 22, 22, '#2a2620', { font: FONT.type, maxW: 136 });
    for (let c = 0; c < 8; c++) {
      g.strokeStyle = 'rgba(40,34,24,0.5)';
      g.strokeRect(164 + c * 70, y - 8, 70, 48);
      const k = rnd();
      if (r === 6) text(g, 'ON', 199 + c * 70, y + 24, 24, '#8a5a1c', { align: 'center', font: FONT.marker });
      else if (k < 0.22) text(g, ['Lake', 'Seaside', 'Sleep in', 'Mum'][Math.floor(rnd() * 4)], 199 + c * 70, y + 24, 20, '#2a4a8a', { align: 'center', font: FONT.hand, maxW: 66 });
      else if (k < 0.7) text(g, k < 0.45 ? 'day' : 'night', 199 + c * 70, y + 22, 19, '#4a4438', { align: 'center', font: FONT.type });
    }
  });
  text(g, 'If there is a lake. O.', w - 30, h - 16, 22, '#2a4a8a', { align: 'right', font: FONT.hand });
});
/** Shift board for the year of arrival, 1.7 x 1.16 m, centred on y = 0 */
export const shiftBoard = prop((m) => {
  m.box(1.86, 1.32, 0.05, M.wood(0x4a3422, { wear: 0.6 }), { at: [0, -0.66, 0.025], bevel: 0.012 }).print(shifts, 1.7, 1.163, { at: [0, 0, 0.053] });
});

/** Workbench of an engineer, 2.4 m: vice, lamp, tins of screws, drawings, one drawer that no longer shuts */
export const workBench = prop((m, lit: boolean = true) => {
  const oak = M.wood(0x6a4a2c, { wear: 0.9 });
  m.box(2.4, 0.09, 0.8, oak, { at: [0, 0.82, 0], bevel: 0.015 });
  for (const s of [-1, 1]) m.box(0.12, 0.82, 0.7, IRON, { at: [s * 1.08, 0, 0], bevel: 0.012 });
  m.box(2.1, 0.05, 0.6, oak, { at: [0, 0.2, 0], bevel: 0.01 }).box(0.62, 0.16, 0.6, oak, { at: [0.5, 0.64, 0.12], bevel: 0.01 }).box(0.62, 0.16, 0.03, oak, { at: [0.5, 0.64, 0.45], bevel: 0.008 });
  m.box(0.16, 0.14, 0.2, IRON, { at: [-0.9, 0.91, 0.26], bevel: 0.015 }).box(0.18, 0.1, 0.05, STEEL, { at: [-0.9, 1.03, 0.36], bevel: 0.006 }).box(0.18, 0.1, 0.05, STEEL, { at: [-0.9, 1.03, 0.44], bevel: 0.006 }).cyl(0.012, 0.24, STEEL, { at: [-1.02, 1, 0.52], rot: [0, 0, -90], sides: 6 });
  for (let i = 0; i < 6; i++) m.cyl(0.045, 0.1, M.paint([0x8a3a30, 0x3a5a6a, 0x8a7030][i % 3], { wear: 0.6 }), { at: [0.1 + i * 0.12, 0.91, -0.28 + (i % 2) * 0.05], sides: 14 });
  m.tube([[1, 0.91, -0.28], [1, 1.32, -0.28], [0.7, 1.52, -0.02]], 0.014, IRON, { corner: 0.05 }).lathe([[0.03, 0.09], [0.11, 0], [0.1, 0], [0.02, 0.075]], M.paint(0x2c4a44), { at: [0.68, 1.42, 0], rot: [16, 0, 16], sides: 18 });
  if (lit) m.ball(0.035, M.glow(0xffd090, 3), { at: [0.67, 1.44, 0.01], sides: 8 }).light([0.6, 1.5, 0.3], 0xffc888, 1.5, 4.5);
  m.solid(2.4, 0.95, 0.8);
});

/** Steam turbine with its generator, `len` metres along X: ribbed casing, fat pipes, gauges, a brass plate (hero) */
export const turbine = prop((m, len: number = 7, color: number = 0x3f5a58, no: number = 2) => {
  const paint = M.paint(color, { wear: 0.6 });
  const r = 1.25;
  m.box(len, 0.4, 2.7, IRON, { bevel: 0.04 });
  hazard(m, len - 0.2, 0.14, { at: [0, 0.2, 1.355] });
  const L = len * 0.52;
  // Casing that widens towards the exhaust
  m.lathe([[0, 0], [r * 0.62, 0], [r * 0.66, 0.14], [r * 0.7, L * 0.3], [r * 0.86, L * 0.46], [r * 0.9, L * 0.62], [r * 1.08, L * 0.8], [r * 1.08, L * 0.94], [r * 0.7, L], [0, L]], paint, { at: [-len / 2 + 0.4, 1.75, 0], rot: [0, 0, -90], sides: 44 });
  for (const [t, k] of [[0.08, 0.72], [0.3, 0.76], [0.47, 0.93], [0.63, 0.97], [0.8, 1.15], [0.94, 1.15]] as const) {
    const x = -len / 2 + 0.4 + L * t;
    m.lathe([[r * k - 0.1, -0.05], [r * k, -0.05], [r * k, 0.05], [r * k - 0.1, 0.05]], IRON, { at: [x, 1.75, 0], rot: [0, 0, -90], sides: 44 });
    boltRing(m, [x + 0.05, 1.75, 0], r * k - 0.05, 20, 0.03, 'x');
  }
  // Flange along the middle, where the halves are bolted
  m.box(L * 0.92, 0.1, r * 2.12, paint, { at: [-len / 2 + 0.4 + L / 2, 1.7, 0], bevel: 0.02 });
  // Generator
  const gx = len / 2 - (len - L - 1.4) / 2 - 0.4;
  const gl = len - L - 1.5;
  m.cyl(0.16, 1.4, STEEL, { at: [-len / 2 + 0.4 + L, 1.75, 0], rot: [0, 0, -90], sides: 20 });
  gear(m, 0.7, 28, 0.16, BRASS, { at: [-len / 2 + 0.7 + L, 1.75, 0], rot: [0, 90, 0] });
  m.cyl(r * 0.86, gl, OXIDE, { at: [gx - gl / 2, 1.75, 0], rot: [0, 0, -90], sides: 40, bevel: 0.06 });
  for (let i = 0; i < 26; i++) m.box(gl * 0.8, 0.12, 0.03, OXIDE, { at: [gx, 1.75 + Math.sin((i / 26) * TAU) * r * 0.9, Math.cos((i / 26) * TAU) * r * 0.9], rot: [(-i / 26) * 360 + 90, 0, 0], mid: true, bevel: 0 });
  for (const x of [-len / 2 + 1, -0.2, len / 2 - 0.9]) m.box(0.4, 1, 2, IRON, { at: [x, 0.36, 0], bevel: 0.04 });
  // Steam in at the top, out at the bottom
  m.tube([[-len / 2 + 0.95, 2.4, 0], [-len / 2 + 0.95, 3.5, 0], [-len / 2 + 0.95, 3.5, -2]], 0.26, M.paint(0x9a917c, { wear: 0.6 }), { corner: 0.5, sides: 18 });
  m.add(handWheel(0.34, 0x8a2f24), { at: [-len / 2 + 0.95, 3, 0.34] });
  for (let i = 0; i < 4; i++) {
    const x = -len / 2 + 1.7 + i * 0.36;
    m.cyl(0.13, 0.06, BRASS, { at: [x, 2.86 - i * 0.02, 0.7], rot: [70, 0, 0], sides: 20 }).cyl(0.11, 0.064, M.paper(0xd8d0b8), { at: [x, 2.861 - i * 0.02, 0.7], rot: [70, 0, 0], sides: 20 }).tube([[x, 2.8, 0.7], [x, 2.4, 0.5]], 0.018, BRASS, { sides: 5 });
  }
  m.print(stencil([[`Turbine ${no}`, 64], ['Purrs when it is happy', 30]], 420, 140, '#d8ccae', { align: 'center' }), 1.5, 0.5, { at: [gx - 0.2, 0.9, 1.04] });
  m.solid(len, 3, 2.7);
});

/** The flywheel that keeps the lights on, `r` metres to the rim, axis along Z and centred on it. Turn it about Z. (hero) */
export const flywheel = prop((m, r: number = 5.2, paint: number = 0x24463e) => {
  const green = M.paint(paint, { wear: 0.45 });
  const cream = M.paint(0xa89c7c, { wear: 0.5 });
  const flat: V3 = [90, 0, 0];
  m.lathe([[r - 0.62, -0.5], [r - 0.1, -0.5], [r, -0.42], [r, 0.42], [r - 0.1, 0.5], [r - 0.62, 0.5], [r - 0.5, 0.3], [r - 0.5, -0.3], [r - 0.62, -0.5]], green, { rot: flat, sides: 96, crease: 25 });
  for (const s of [-1, 1]) m.lathe([[r - 0.4, 0], [r - 0.3, 0], [r - 0.3, 0.02], [r - 0.4, 0.02]], cream, { at: [0, 0, s * 0.505 - 0.01], rot: flat, sides: 96 });
  for (let i = 0; i < 110; i++) m.box(0.15, 0.2, 0.5, STEEL, { at: [Math.sin((i / 110) * TAU) * (r - 0.02), Math.cos((i / 110) * TAU) * (r - 0.02), 0], rot: [0, 0, (-i / 110) * 360], bevel: 0.02 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const rot: V3 = [0, 0, (-a * 180) / Math.PI];
    m.box(0.5, r - 1.1, 0.16, green, { at: [Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0], rot, bevel: 0.05 });
    m.box(0.16, r - 1.2, 0.5, green, { at: [Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0], rot, bevel: 0.05 });
  }
  m.cyl(1, 1.3, green, { at: [0, 0, -0.65], rot: flat, sides: 40, bevel: 0.08 }).cyl(0.62, 1.7, BRASS, { at: [0, 0, -0.85], rot: flat, sides: 32, bevel: 0.05 });
  boltRing(m, [0, 0, 0.66], 0.82, 12, 0.06);
  boltRing(m, [0, 0, -0.66], 0.82, 12, 0.06);
  m.cyl(0.26, 6.4, STEEL, { at: [0, 0, -3.2], rot: flat, sides: 24 });
  // The one good spot, marked in chalk
  for (const q of [45, -45]) m.box(0.07, 0.6, 0.01, M.paper(0xd8d2c0), { at: [0, r - 0.32, 0.505], rot: [0, 0, q], mid: true, bevel: 0 });
});

/** Bearings for the flywheel: two iron trestles that stand `down` metres below the shaft, brass caps, a catwalk with a ladder */
export const flywheelStand = prop((m, r: number = 5.2, down: number = 7) => {
  for (const s of [-1, 1]) {
    const z = s * 1.75;
    for (const x of [-1, 1]) {
      strut(m, [x * 2.2, -down, z], [x * 0.5, -0.5, z], 0.42, IRON, 0.5);
      strut(m, [x * 1.7, -down * 0.66, z], [-x * 1.08, -down * 0.32, z], 0.16, IRON);
    }
    m.box(3.6, 0.24, 0.4, IRON, { at: [0, -down * 0.68, z], bevel: 0.03 }).box(1.7, 0.5, 0.7, IRON, { at: [0, -0.75, z], bevel: 0.06 });
    m.box(1.1, 0.5, 0.6, BRASS, { at: [0, -0.3, z], bevel: 0.1 }).cyl(0.42, 0.62, BRASS, { at: [0, 0, z - 0.31], rot: [90, 0, 0], sides: 28, bevel: 0.05 });
    m.lathe([[0, 0], [0.09, 0], [0.1, 0.16], [0.04, 0.2], [0, 0.2]], M.gloss(0x9a6a20), { at: [0, 0.42, z], sides: 14 });
  }
  m.light([0, r * 0.4, 3.4], 0xffd8a0, 3.4, 10).light([0, -down * 0.6, 2.6], 0xff7a2a, 3.6, 12);
});

/** Iron platform on four legs, `w` x `d`, deck at y = 0, legs `down` metres long, rail on three sides */
export const ironPlatform = prop((m, w: number, d: number, down: number) => {
  m.box(w, 0.18, d, IRON, { at: [0, -0.18, 0], bevel: 0.03 });
  hazard(m, w - 0.1, 0.13, { at: [0, -0.09, d / 2 + 0.004] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    strut(m, [x * (w / 2 - 0.4), -down, z * (d / 2 - 0.3)], [x * (w / 2 - 0.4), -0.16, z * (d / 2 - 0.3)], 0.36, IRON);
    strut(m, [x * (w / 2 - 0.4), -1.8, z * (d / 2 - 0.3)], [x * (w / 2 - 1.9), -0.16, z * (d / 2 - 0.3)], 0.14, IRON);
  }
  for (const y of [0.55, 1.05]) m.tube([[-w / 2 + 0.1, y, d / 2 - 0.1], [w / 2 - 0.1, y, d / 2 - 0.1], [w / 2 - 0.1, y, -d / 2 + 0.1], [-w / 2 + 0.1, y, -d / 2 + 0.1]], 0.028, BRASS, { corner: 0.08, sides: 6 });
  const n = Math.round(w / 1.5);
  for (let i = 0; i <= n; i++) for (const z of [-1, 1]) m.cyl(0.024, 1.05, IRON, { at: [-w / 2 + 0.1 + ((w - 0.2) * i) / n, 0, z * (d / 2 - 0.1)], sides: 6 });
});

/** Bath on lion's feet, full, with a duck. An engineer is thinking. */
export const engineersBath = prop((m) => {
  const white = M.ceramic(0xb8b2a0);
  const oval = (k: number, y: number): V3[] => Array.from({ length: 36 }, (_, i): V3 => [Math.cos((i / 36) * TAU) * 0.86 * k, y, Math.sin((i / 36) * TAU) * 0.42 * k]);
  m.lathe([[0.3, 0.14], [0.6, 0.18], [0.8, 0.34], [0.86, 0.62], [0.92, 0.64], [0.92, 0.67], [0.84, 0.67], [0.77, 0.36], [0.5, 0.24], [0, 0.22]], white, { scale: [1, 1, 0.52], sides: 40 });
  m.lathe([[0, 0.56], [0.815, 0.56], [0.815, 0.565], [0, 0.565]], M.gloss(0x4a7a80), { scale: [1, 1, 0.52], sides: 40 });
  m.tube(oval(1.07, 0.66), 0.03, white, { closed: true, sides: 8 });
  for (const x of [-0.5, 0.5]) for (const z of [-0.2, 0.2]) m.lathe([[0, 0], [0.07, 0.01], [0.05, 0.08], [0.09, 0.2], [0, 0.22]], BRASS, { at: [x, 0, z], sides: 10 });
  m.tube([[0.98, 0, 0], [0.98, 0.92, 0], [0.76, 0.92, 0], [0.76, 0.82, 0]], 0.025, BRASS, { corner: 0.08, sides: 8 });
  // Duck
  const yellow = M.gloss(0xc89a28);
  m.ball(0.075, yellow, { at: [-0.3, 0.6, 0.06], sides: 12, scale: [1.3, 0.8, 1] }).ball(0.048, yellow, { at: [-0.23, 0.68, 0.06], sides: 10 }).box(0.04, 0.014, 0.03, OXIDE, { at: [-0.175, 0.67, 0.06], bevel: 0.004 });
  m.solid(1.9, 0.7, 1);
});

/** Deckchair in striped cloth */
export const deckChair = prop((m, a: number = 0x8a3a30, b: number = 0xb8ae94) => {
  const oak = M.wood(0x7a5a36, { wear: 0.7 });
  for (const s of [-1, 1]) {
    strut(m, [s * 0.3, 0.02, 0.5], [s * 0.3, 1.02, -0.42], 0.04, oak, 0.05);
    strut(m, [s * 0.26, 0.02, -0.44], [s * 0.26, 0.42, 0.44], 0.04, oak, 0.05);
  }
  for (let i = 0; i < 6; i++) m.tube([[-0.225 + i * 0.09, 1.02, -0.42], [-0.225 + i * 0.09, 0.46, -0.08], [-0.225 + i * 0.09, 0.27, 0.16], [-0.225 + i * 0.09, 0.42, 0.42]], 0.045, M.cloth(i % 2 ? a : b), { corner: 0.2, sides: 4, scale: [1, 1, 1] });
  m.solid(0.7, 0.9, 1);
});

/** The canteen that hangs over the metal: a raft of steel plate 6.4 x 4 m on four chains, table laid, rail, sign. Deck at y = 0. */
export const lavaCanteen = prop((m, up: number = 9) => {
  m.box(6.4, 0.2, 4, IRON, { at: [0, -0.2, 0], bevel: 0.03 });
  for (const s of [-1, 1]) for (const q of [-1, 1]) chain(m, [s * 3, 0, q * 1.85], [s * 2.4, up, q * 1.4], 0.4, 0x4a4a48);
  for (const [a, b] of [[[-3.1, 1.9], [3.1, 1.9]], [[3.1, 1.9], [3.1, -1.9]], [[-3.1, 1.9], [-3.1, -0.6]], [[3.1, -1.9], [-1.2, -1.9]]] as const) {
    for (const y of [0.55, 1.05]) m.tube([[a[0], y, a[1]], [b[0], y, b[1]]], 0.028, YELLOW, { sides: 6 });
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6));
    for (let i = 0; i <= n; i++) m.cyl(0.026, 1.05, YELLOW, { at: [a[0] + ((b[0] - a[0]) * i) / n, 0, a[1] + ((b[1] - a[1]) * i) / n], sides: 6 });
  }
  // Long table under a checked cloth, benches, what was left of lunch
  m.box(3.6, 0.05, 1, M.wood(0x6a4a2c), { at: [-0.2, 0.74, 0], bevel: 0.01 });
  for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) m.box(0.402, 0.008, 0.342, M.cloth((i + k) % 2 ? 0x9a3a30 : 0xc8bea0), { at: [-1.81 + i * 0.402, 0.79, -0.34 + k * 0.342], bevel: 0 });
  for (const z of [-0.86, 0.86]) m.box(3.4, 0.05, 0.3, M.wood(0x5a3e26), { at: [-0.2, 0.42, z], bevel: 0.01 });
  for (const x of [-1.7, 1.3]) m.box(0.08, 0.74, 0.8, IRON, { at: [x, 0, 0], bevel: 0.01 }).box(0.06, 0.42, 2, IRON, { at: [x, 0, 0], bevel: 0.01 });
  for (let i = 0; i < 6; i++) m.lathe([[0, 0.01], [0.09, 0.01], [0.13, 0.035], [0.135, 0.03], [0.09, 0]], M.ceramic(0xc8c0a8), { at: [-1.4 + (i % 3) * 1.1, 0.8, i < 3 ? -0.3 : 0.3], sides: 18 }).cyl(0.04, 0.09, M.paint([0x3a5a6a, 0x8a3a30, 0x8a7030][i % 3]), { at: [-1.16 + (i % 3) * 1.1, 0.8, i < 3 ? -0.22 : 0.22], sides: 12 });
  // Toasting forks, 3 m, over the rail
  for (const x of [1.9, 2.3]) m.tube([[x, 0.9, 1.2], [x + 0.1, 1.2, 1.95], [x + 0.2, 0.6, 3.8]], 0.012, STEEL, { sides: 5 }).box(0.12, 0.1, 0.04, M.leather(0x6a4420), { at: [x + 0.2, 0.52, 3.86], bevel: 0.015 });
  m.ball(0.06, M.glow(0xffcf90, 2.6), { at: [0, 2.6, 0], sides: 8 }).tube([[0, 2.64, 0], [0, 4, 0]], 0.008, BLACK).lathe([[0.02, 0.12], [0.19, 0], [0.2, 0], [0.03, 0.14]], M.paint(0x2c4a44), { at: [0, 2.6, 0], sides: 20 });
  m.light([0, 2.3, 0], 0xffc888, 2.4, 6.5);
});

/** Weld seam on a patch of plate, 2.6 x 1.8 m, centred on y = 0: neater than anything human hands leave */
export const perfectWeld = prop((m) => {
  m.plate([[-1.3, -0.9], [1.3, -0.9], [1.3, 0.9], [-1.3, 0.9]], 0.03, M.paint(0x585c5e, { wear: 0.05 }), { bevel: 0.004 });
  const pts: V3[] = [];
  const N = 220;
  for (let i = 0; i < N; i++) {
    const s = (i / N) * 8.8;
    pts.push(s < 2.6 ? [-1.3 + s, -0.9, 0.03] : s < 4.4 ? [1.3, -0.9 + s - 2.6, 0.03] : s < 7 ? [1.3 - (s - 4.4), 0.9, 0.03] : [-1.3, 0.9 - (s - 7), 0.03]);
  }
  for (const p of pts) m.ball(0.026, M.polished(0xa0a4a8, { rough: 0.25 }), { at: p, sides: 6 });
});

export const samples = (): Samples => ({
  ladle: { width: 14, build: (s) => void s.put(ladleYoke(2.4, 5), 0, 0, 0, { y: 6 }).put(ladle(2.4), 0, 0, 0, { y: 6, roll: -38 }).put(runner(6, 4), 0.5, 0, 0, { y: 9.6 }) },
  furnace: furnace(),
  turbine: turbine(),
  canteen: lavaCanteen(4),
  'mould car': mouldCar(),
  ingots: ingots(),
  anvil: anvil(),
  flywheel: { width: 14, build: (s) => void s.put(flywheel(), 0, 0, 0, { y: 6 }).put(flywheelStand(), 0, 0, 0, { y: 6 }) },
  bath: { width: 4, build: (s) => void s.put(engineersBath(), -0.6, 0).put(deckChair(), 1.3, 0, -20) },
  'weld screen': weldScreen(),
  'tongs rack': tongsRack(),
  bench: workBench(),
  signs: { width: 4, build: (s) => void s.put(foundrySign('dip'), -1.2, 0, 0, { y: 1.4 }).put(foundrySign('line'), 0.2, 0, 0, { y: 1.4 }).put(shiftBoard(), 2, 0, 0, { y: 1.4 }) },
  weld: { width: 3, build: (s) => void s.put(perfectWeld(), 0, 0, 0, { y: 1.2 }) },
});
