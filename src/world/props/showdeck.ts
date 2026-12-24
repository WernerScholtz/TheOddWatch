import { M } from '../stage/matter';
import { prop } from '../stage/model';
import { FONT, paper, print, text } from '../stage/prints';
import { dice, enamelSign, strut } from './industryKit';
import type { Samples } from './library';

/**
 * The show deck: model rooms of the new world, where people could walk through the house they would live in at the
 * other end. Rubber chicken, books without pages, doors with nothing behind them. Then the deck blew out.
 */

/** Second stripe of a wallpaper */
const stripe = (color: number): number => {
  const f = (v: number): number => Math.round((v & 255) * 0.86);
  return (f(color >> 16) << 16) | (f(color >> 8) << 8) | f(color);
};

const IRON = M.cast(0x33363a, { wear: 0.7 });
const LATH = M.wood(0x7a6040, { wear: 0.8 });
const PLASTER = M.stone(0x9a917e, { rough: 0.95 });
const WOOL = M.cloth(0xa8904a);

/** Where a deck was torn off, `len` metres along X, the drop at +Z, deck height at y = 0: beams, boards, pipes, cables */
export const tornEdge = prop((m, len: number = 3, seed: number = 1) => {
  const r = dice(seed * 13 + 5);
  const n = Math.max(3, Math.round(len / 0.34));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * len;
    const out = 0.12 + r() * r() * 1.1;
    m.box(len / n - 0.02, 0.07, out + 0.1, r() < 0.5 ? LATH : IRON, { at: [x, -0.09, out / 2 - 0.05], rot: [r() * 10 - 2, (r() - 0.5) * 8, (r() - 0.5) * 6], bevel: 0.008 });
  }
  const beams = Math.max(1, Math.round(len / 1.3));
  for (let i = 0; i < beams; i++) {
    const x = ((i + 0.5) / beams - 0.5) * len + (r() - 0.5) * 0.3;
    const out = 0.5 + r() * 1.9;
    const drop = r() < 0.4 ? -r() * 0.9 : -r() * 0.14;
    const y = -0.34;
    for (const [dy, w, h] of [[0.12, 0.2, 0.03], [0, 0.03, 0.24], [-0.12, 0.2, 0.03]] as const) strut(m, [x, y + dy, -0.1], [x + (r() - 0.5) * 0.02, y + dy + drop * 0.35, out * 0.6], w, IRON, h);
    strut(m, [x, y + drop * 0.35, out * 0.58], [x + (r() - 0.5) * 0.3, y + drop, out], 0.12, IRON, 0.2);
  }
  for (let i = 0; i < 2; i++) {
    const x = (r() - 0.5) * len * 0.8;
    const out = 0.3 + r() * 1.1;
    m.tube([[x, -0.62, -0.2], [x, -0.62, out], [x + 0.1, -0.7 - r() * 0.8, out + 0.24]], 0.05 + r() * 0.05, [M.paint(0x8a4a2c, { wear: 0.7 }), M.paint(0x3a6068, { wear: 0.7 }), M.steel(0x8a9094)][i % 3], { corner: 0.12, sides: 9 });
  }
  for (let i = 0; i < 4; i++) {
    const x = (r() - 0.5) * len;
    const l = 0.8 + r() * 3.4;
    m.tube([[x, -0.5, -0.1], [x + 0.05, -0.56, 0.34], [x + (r() - 0.5) * 0.4, -0.6 - l * 0.6, 0.5 + r() * 0.3], [x + (r() - 0.5) * 0.7, -0.6 - l, 0.4 + r() * 0.4]], 0.016 + r() * 0.012, M.rubber([0x1c1e22, 0x3a2420, 0x24384a][i % 3]), { corner: 0.3, sides: 5 });
  }
  for (let i = 0; i < 3; i++) m.ball(0.12 + r() * 0.1, WOOL, { at: [(r() - 0.5) * len, -0.42, 0.05 + r() * 0.1], sides: 7, scale: [1.4, 0.7, 1] });
});

/** What is left of a room's wall, `w` x up to `h` metres, wallpaper on +Z, standing on y = 0; its top is torn */
export const wallStub = prop((m, w: number = 4, h: number = 3, paperA: number = 0x8a7a4a, paperB: number = 0x9a8a58, hole: 'none' | 'door' | 'window' = 'none', at: number = 0, seed: number = 1) => {
  const r = dice(seed * 7 + 3);
  const n = Math.round(w / 0.24);
  const s = w / n;
  const A = M.paper(paperA);
  const B = M.paper(paperB);
  const [hw, y0, y1] = hole === 'door' ? [0.52, 0, 2.1] : [0.7, 0.9, 2.05];
  let top = h * 0.8;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * s;
    const inHole = hole !== 'none' && Math.abs(x - at) < hw + 0.02;
    // Tall in the middle, ragged at the ends
    const aim = h * (1 - 0.55 * Math.abs((2 * i) / n - 1) ** 2.4);
    top = Math.max(0.5, aim - r() * 0.34);
    if (hole !== 'none' && Math.abs(x - at) < hw + 0.4) top = Math.max(top, y1 + 0.3);
    const lift = inHole ? y1 : 0;
    if (inHole && y0 > 0) m.box(s, y0, 0.05, i % 2 ? A : B, { at: [x, 0, 0.055], bevel: 0 }).box(s, y0, 0.08, PLASTER, { at: [x, 0, -0.01], bevel: 0 });
    m.box(s, top - lift, 0.05, i % 2 ? A : B, { at: [x, lift, 0.055], bevel: 0 }).box(s, top - lift + r() * 0.12, 0.08, PLASTER, { at: [x, lift, -0.01], bevel: 0 });
    if (i % 3 === 0 && !inHole) m.box(0.07, top + r() * 0.5, 0.07, LATH, { at: [x, 0, -0.08], rot: [0, 0, (r() - 0.5) * 3], bevel: 0.006 });
  }
  const white = M.paint(0xb0a890, { wear: 0.4 });
  for (const q of [-1, 1]) {
    const from = hole === 'door' ? (q < 0 ? -w / 2 : at + hw + 0.08) : q < 0 ? -w / 2 : 0;
    const to = hole === 'door' ? (q < 0 ? at - hw - 0.08 : w / 2) : q < 0 ? 0 : w / 2;
    if (to - from > 0.1) m.box(to - from, 0.14, 0.03, white, { at: [(from + to) / 2, 0, 0.09], bevel: 0.008 });
  }
  if (hole !== 'none') {
    for (const q of [-1, 1]) m.box(0.09, y1 - y0 + 0.09, 0.2, white, { at: [at + q * (hw + 0.045), y0, 0.02], bevel: 0.01 });
    m.box(hw * 2 + 0.26, 0.1, 0.22, white, { at: [at, y1, 0.02], bevel: 0.012 });
    if (hole === 'door') {
      // Ajar, away from the room
      m.box(0.98, 2.04, 0.045, M.paint(0x6a3a2c, { wear: 0.4 }), { at: [at - 0.3, 0.02, -0.38], rot: [0, 64, 0], bevel: 0.01 }).ball(0.035, M.polished(0xa8823c), { at: [at - 0.12, 1, -0.76], sides: 10 });
    } else {
      m.box(hw * 2 + 0.2, 0.05, 0.3, white, { at: [at, y0 - 0.04, 0.05], bevel: 0.01 }).box(0.04, y1 - y0, 0.05, white, { at: [at, y0, 0], bevel: 0.006 }).box(hw * 2, 0.04, 0.05, white, { at: [at, (y0 + y1) / 2, 0], bevel: 0.006 });
      for (const q of [-1, 1]) for (let k = 0; k < 4; k++) m.cyl(0.055, y1 - y0 + 0.2, M.cloth(0x8a3a30), { at: [at + q * (hw - 0.02 + k * 0.075), y0 - 0.1, 0.14 + (k % 2) * 0.03], sides: 8 });
      m.cyl(0.014, hw * 2 + 0.9, M.polished(0xa8823c), { at: [at + hw + 0.45, y1 + 0.12, 0.15], rot: [0, 0, 90], sides: 8 });
    }
  }
  m.solid(w, h * 0.7, 0.3);
});

/**
 * Half a house of two floors, cut open like a doll's house, `w` metres wide and 4.2 deep: open side at +Z, floors at
 * y = 0.1 and 3.1. Four rooms with a stair in the middle, each its own wallpaper. Furnish it with ordinary props. (hero)
 */
export const showHouse = prop((m, w: number = 9, seed: number = 1, brick: number = 0x8a5a44, papers: number[] = [0x8a7a4a, 0x5a7a80, 0x7a4a5a, 0x5a6a4a]) => {
  const r = dice(seed * 19 + 7);
  const d = 4.2;
  const wall = M.stone(brick, { rough: 0.9 });
  const white = M.paint(0xb0a890, { wear: 0.4 });
  const tile = [M.ceramic(0x6a3428, { rough: 0.7 }), M.ceramic(0x7a4030, { rough: 0.7 }), M.ceramic(0x5c2e26, { rough: 0.7 })];
  const boards = M.wood(0x5e4228, { wear: 0.5 });
  m.box(w + 0.3, 0.1, d, PLASTER, { at: [0, 0, -d / 2], bevel: 0.01 });
  for (let k = 0; k < 2; k++) {
    const y = 0.1 + k * 3;
    // Floor boards run to the cut and break off where they like
    const n = Math.round(w / 0.3);
    for (let i = 0; i < n; i++) {
      const out = k ? r() * 0.5 : r() * 0.16;
      m.box(w / n - 0.008, 0.06, d - 0.1 + out, boards, { at: [((i + 0.5) / n - 0.5) * w, y - 0.03, -d / 2 + out / 2], bevel: 0.004 });
    }
    if (k) {
      for (let i = 0; i < 9; i++) m.box(0.09, 0.22, d + r() * 0.5 - 0.1, LATH, { at: [((i + 0.5) / 9 - 0.5) * w, y - 0.27, -d / 2 + 0.1], bevel: 0.006 });
      m.box(w - 0.1, 0.03, d - 0.4, PLASTER, { at: [0, y - 0.3, -d / 2 - 0.15], bevel: 0 });
    }
    // Back wall with a window in each room, party wall, two ends that get shorter towards the cut
    for (const s of [-1, 1]) {
      const col = M.paper(papers[(k * 2 + (s > 0 ? 1 : 0)) % papers.length]);
      const col2 = M.paper(stripe(papers[(k * 2 + (s > 0 ? 1 : 0)) % papers.length]));
      const cx = (s * w) / 4;
      const hw = w / 2 - 0.1;
      const strips = Math.round(hw / 0.22);
      for (let i = 0; i < strips; i++) {
        const x = cx + ((i + 0.5) / strips - 0.5) * hw;
        const inWindow = Math.abs(x - cx) < 0.62;
        if (inWindow) m.box(hw / strips, 0.9, 0.04, i % 2 ? col : col2, { at: [x, y, -d + 0.14], bevel: 0 }).box(hw / strips, 0.75, 0.04, i % 2 ? col : col2, { at: [x, y + 2.05, -d + 0.14], bevel: 0 });
        else m.box(hw / strips, 2.8, 0.04, i % 2 ? col : col2, { at: [x, y, -d + 0.14], bevel: 0 });
      }
      for (const [x0, x1, y0, y1] of [[-hw / 2, -0.62, 0, 2.95], [0.62, hw / 2, 0, 2.95], [-0.62, 0.62, 0, 0.9], [-0.62, 0.62, 2.05, 2.95]] as const) m.box(x1 - x0 + 0.01, y1 - y0, 0.2, wall, { at: [cx + (x0 + x1) / 2, y + y0, -d], bevel: 0 });
      m.box(1.44, 0.06, 0.3, white, { at: [cx, y + 0.86, -d + 0.1], bevel: 0.01 }).box(1.44, 0.09, 0.26, white, { at: [cx, y + 2.04, -d + 0.08], bevel: 0.01 }).box(0.04, 1.15, 0.05, white, { at: [cx, y + 0.9, -d + 0.02], bevel: 0 });
      for (const q of [-1, 1]) m.box(0.08, 1.2, 0.26, white, { at: [cx + q * 0.66, y + 0.88, -d + 0.08], bevel: 0.01 }).box(0.24, 1.36, 0.05, M.cloth([0x8a3a30, 0x3a5a6a][k]), { at: [cx + q * 0.62, y + 0.8, -d + 0.24], bevel: 0.02 });
      m.box(1.24, 1.15, 0.01, M.glow(0xffc890, 0.35), { at: [cx, y + 0.9, -d - 0.02], bevel: 0 });
      m.box(hw, 0.13, 0.03, white, { at: [cx, y, -d + 0.18], bevel: 0.006 });
      // Ends of the house: courses of brick, each a little longer or shorter
      for (let c = 0; c < 10; c++) {
        const l = d - 0.1 - (c + k * 10) * 0.05 - r() * 0.42;
        m.box(0.2, 0.296, l, wall, { at: [s * (w / 2 + 0.02), y + c * 0.3, -d + l / 2], bevel: 0.008 }).box(0.02, 0.296, l - 0.1, col, { at: [s * (w / 2 - 0.09), y + c * 0.3, -d + l / 2], bevel: 0 });
      }
    }
    // Party wall with a doorway
    for (const [z0, z1, y0, y1] of [[-d, -d + 1.3, 0, 2.9], [-d + 2.3, -0.5 - r() * 0.4, 0, 2.9], [-d + 1.3, -d + 2.3, 2.05, 2.9]] as const) m.box(0.14, y1 - y0, z1 - z0, PLASTER, { at: [0, y + y0, (z0 + z1) / 2], bevel: 0.01 });
    m.box(0.2, 0.08, 1.2, white, { at: [0, y + 2.03, -d + 1.8], bevel: 0.008 });
  }
  // Roof: rafters all the way, tiles only at the back
  const top = 6.1;
  for (let i = 0; i <= 10; i++) {
    const x = (i / 10 - 0.5) * w;
    strut(m, [x, top, -d - 0.4], [x, top + 2.1, -d / 2 + 0.2], 0.1, LATH, 0.16);
    if (r() < 0.8) strut(m, [x, top + 2.1, -d / 2 + 0.2], [x, top + 2.1 - (0.5 + r() * 0.5) * 1.5, -d / 2 + 0.2 + (0.5 + r() * 0.5) * 1.6], 0.1, LATH, 0.16);
    m.box(0.09, 0.14, d - r() * 0.6, LATH, { at: [x, top - 0.1, -d / 2 - 0.15], bevel: 0.006 });
  }
  m.box(w + 0.2, 0.16, 0.12, LATH, { at: [0, top + 2.08, -d / 2 + 0.2], bevel: 0.01 });
  const slope = (Math.atan2(2.1, d / 2 + 0.6) * 180) / Math.PI;
  for (let row = 0; row < 9; row++) {
    const t = row / 9;
    const cols = Math.round(w / 0.42);
    for (let i = 0; i < cols; i++) {
      if (r() < 0.07 + t * 0.12) continue;
      m.box(w / cols - 0.012, 0.035, 0.42, tile[Math.floor(r() * 3)], { at: [((i + 0.5) / cols - 0.5) * (w + 0.3), top + 0.14 + t * 2.1, -d - 0.36 + t * (d / 2 + 0.6)], rot: [-slope + 4, 0, (r() - 0.5) * 3], bevel: 0.006 });
    }
  }
  // Chimney
  m.box(0.7, 2.2, 0.5, wall, { at: [w * 0.3, top + 0.8, -d / 2 - 0.5], bevel: 0.01 }).box(0.84, 0.12, 0.64, PLASTER, { at: [w * 0.3, top + 3, -d / 2 - 0.5], bevel: 0.02 });
  for (const x of [-0.16, 0.16]) m.cyl(0.11, 0.3, tile[0], { at: [w * 0.3 + x, top + 3.1, -d / 2 - 0.5], sides: 14 });
  for (const s of [-1, 1]) for (const k of [0, 1]) m.light([(s * w) / 4, 2.1 + k * 3, -1.7], k ? 0xffc890 : 0xffd8a4, 2.8, 5.5);
  m.solid(w + 0.4, 6, d, [0, 0, -d / 2]);
});

/** Table laid for six, of which three places are still here. The torn end is at +X. */
export const halfTable = prop((m, seed: number = 1) => {
  const r = dice(seed * 11 + 2);
  const oak = M.wood(0x5a3c24, { wear: 0.4 });
  const cloth = M.cloth(0xb4ac98);
  for (let i = 0; i < 6; i++) {
    const l = 1.5 + r() * 0.5;
    m.box(l, 0.045, 0.17, oak, { at: [-0.9 + l / 2, 0.74, (i - 2.5) * 0.172], bevel: 0.005 });
  }
  m.box(1.5, 0.012, 1.16, cloth, { at: [-0.18, 0.787, 0], bevel: 0 });
  for (const s of [-1, 1]) m.box(1.4 + r() * 0.2, 0.26, 0.012, cloth, { at: [-0.2, 0.54, s * 0.58], bevel: 0 });
  for (const s of [-1, 1]) m.cyl(0.045, 0.74, oak, { at: [-0.74, 0, s * 0.42], r2: 0.03, sides: 12 });
  // The far legs went with the other half; a beam end carries it
  m.box(0.1, 0.74, 0.1, IRON, { at: [0.5, 0, 0], bevel: 0.01 });
  const china = M.ceramic(0xc0b8a4);
  for (const [x, z] of [[-0.45, 0.36], [-0.45, -0.36], [0.2, 0.36], [0.2, -0.36]] as const) {
    m.lathe([[0, 0.01], [0.1, 0.01], [0.14, 0.03], [0.145, 0.026], [0.1, 0]], china, { at: [x, 0.8, z], sides: 20 }).lathe([[0, 0], [0.03, 0], [0.006, 0.02], [0.006, 0.09], [0.04, 0.13], [0.034, 0.2], [0.03, 0.2], [0.036, 0.13], [0, 0.1]], M.glass(0xc2d4e0, 0.35), { at: [x + 0.17, 0.8, z * 0.7], sides: 14 });
    for (const q of [-1, 1]) m.box(0.012, 0.005, 0.17, M.steel(0xa0a4a6), { at: [x + q * 0.18, 0.8, z], bevel: 0 });
  }
  // A rubber chicken, glued to its dish
  m.lathe([[0, 0.01], [0.2, 0.015], [0.26, 0.05], [0.24, 0.05], [0, 0.02]], china, { at: [-0.1, 0.8, 0], scale: [1.2, 1, 0.8], sides: 26 });
  const skin = M.gloss(0xa8692c);
  m.ball(0.12, skin, { at: [-0.1, 0.9, 0], sides: 16, scale: [1.3, 0.85, 1] });
  for (const z of [-1, 1]) m.ball(0.05, skin, { at: [0.02, 0.91, z * 0.09], sides: 10, scale: [1.7, 0.9, 0.9] }).cyl(0.014, 0.08, china, { at: [0.09, 0.92, z * 0.1], rot: [0, 0, -80], sides: 8 });
  for (const z of [-0.12, 0.12]) m.cyl(0.011, 0.24, M.paper(0xb8b098), { at: [-0.62, 0.83, z], sides: 8 }).ball(0.012, M.glow(0xffc070, 2, 'flame'), { at: [-0.62, 1.09, z], sides: 6, scale: [1, 1.8, 1] }).cyl(0.04, 0.03, M.polished(0xa8823c), { at: [-0.62, 0.8, z], sides: 12 });
  m.light([-0.5, 1.3, 0], 0xffc070, 1.6, 4.5);
  m.solid(1.6, 0.8, 1.1);
});

/** Piece of deck that floats by itself, `r` metres across, top at y = 0 */
export const deckChunk = prop((m, r: number = 2, seed: number = 1, top: number = 0x5a4a30) => {
  const rnd = dice(seed * 17 + 1);
  const pts: Array<[number, number]> = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2;
    const k = r * (0.72 + rnd() * 0.36);
    return [Math.cos(a) * k, Math.sin(a) * k];
  });
  m.plate(pts, 0.09, M.wood(top, { wear: 0.6 }), { at: [0, 0, 0], rot: [90, 0, 0], bevel: 0.01 });
  m.plate(pts.map(([x, z]) => [x * 0.93, z * 0.93] as [number, number]), 0.3, IRON, { at: [0, -0.09, 0], rot: [90, 0, 0], bevel: 0.02 });
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2;
    m.tube([[Math.cos(a) * r * 0.6, -0.34, Math.sin(a) * r * 0.6], [Math.cos(a) * r * 1.05, -0.4 - rnd() * 0.4, Math.sin(a) * r * 1.05]], 0.03 + rnd() * 0.05, i % 2 ? IRON : M.rubber(0x24282c), { sides: 6 });
  }
  for (let i = 0; i < 5; i++) m.ball(r * (0.14 + rnd() * 0.12), PLASTER, { at: [(rnd() - 0.5) * r, -0.5 - rnd() * 0.3, (rnd() - 0.5) * r], sides: 6 });
});

const cards = (title: string, line: string): ReturnType<typeof print> =>
  print(`show-${title}`, 420, 240, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#c9d2cf', 0.25);
    g.fillStyle = '#33586a';
    g.fillRect(0, 0, w, 16);
    text(g, title, w / 2, 104, 54, '#22343c', { align: 'center', font: FONT.body, weight: 700, maxW: w - 40 });
    text(g, line, w / 2, 168, 28, '#40545c', { align: 'center', font: FONT.body, maxW: w - 40 });
  });
/** Card on a stand, as in a shop for kitchens: what one is looking at, and what it is not */
export const showCard = prop((m, title: string = 'Kitchen', line: string = 'Yours in year 340') => {
  m.cyl(0.16, 0.03, M.steel(0x8a9094), { sides: 24 }).cyl(0.014, 1.05, M.steel(0x8a9094), { sides: 8 });
  enamelSign(m, cards(title, line), 0.56, 0.32, { at: [0, 1.15, 0.02], rot: [-14, 0, 0] });
});

export const samples = (): Samples => ({
  'torn edge': { width: 5, build: (s) => void s.put(tornEdge(4, 2), 0, 0, 0, { y: 2 }) },
  house: { width: 14, build: (s) => void s.put(showHouse(), 0, 0) },
  'stub door': wallStub(4, 3, 0x8a7a4a, 0x9a8a58, 'door', 0.6, 2),
  'stub window': wallStub(4, 3, 0x4a6a62, 0x557870, 'window', -0.4, 5),
  'half table': halfTable(),
  chunk: { width: 5, build: (s) => void s.put(deckChunk(2, 3), 0, 0, 0, { y: 1.4 }) },
  card: showCard(),
});
