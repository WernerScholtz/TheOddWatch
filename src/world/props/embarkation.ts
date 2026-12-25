import type { Spot } from '../stage/stage';
import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, scuff, text } from '../stage/prints';
import { stanchion } from './commandFittings';
import { dice } from './industryKit';
import type { Samples } from './library';
import { blob, strand } from './organic';

/**
 * The day everybody came aboard. Forty thousand people walked through this dock with one case each, and what they
 * walked under, stood on and had to leave behind is still here: the board, the flags, the hours painted on the floor
 * and everything that was too large.
 */

type G = CanvasRenderingContext2D;
type V2 = [number, number];
const TAU = Math.PI * 2;
const STEEL = M.steel(0x7c848a, { wear: 0.5 });
const BLACK = M.paint(0x15181a, { rough: 0.5, wear: 0.35 });
const YELLOW = M.paint(0xb8862a, { wear: 0.6 });
const BRASS = M.polished(0xa8823c, { rough: 0.32, wear: 0.4 });
const WALNUT = M.wood(0x4a2f1c, { rough: 0.38, wear: 0.4 });
const CREAM = '#e6dcc0';

// ================================================================== the board

const COLS = [9, 21, 5, 13] as const;
const CELLS = COLS.reduce((a, b) => a + b, 0) + COLS.length - 1;
const CELL = 21;
const ROW = 44;
const LONG = CELLS * CELL;

/** One line of leaves that turn over, each with its crease across the middle */
function leaves(g: G, y: number, words: readonly string[], color: string, rnd: () => number): void {
  let c = 0;
  COLS.forEach((n, k) => {
    const s = words[k] ?? '';
    for (let i = 0; i < n; i++) {
      const x = (c + i) * CELL;
      g.fillStyle = rnd() < 0.1 ? '#23282b' : '#1b1f22';
      g.fillRect(x + 1.5, y + 3, CELL - 3, ROW - 6);
      // One in forty has stuck half way
      const stuck = rnd() < 0.012 ? (rnd() - 0.5) * 7 : 0;
      if (s[i] && s[i] !== ' ') text(g, s[i], x + CELL / 2, y + ROW * 0.77 + stuck, 35, color, { font: FONT.sign, weight: 700, align: 'center' });
      g.fillStyle = 'rgba(0,0,0,0.8)';
      g.fillRect(x + 1.5, y + ROW / 2 - 0.7, CELL - 3, 1.6);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(x + 1.5, y + 3, CELL - 3, 1.5);
    }
    c += n + 1;
  });
}

/** What the lines say. The ones that turn over have a number, see `flapLine` */
const LINES = {
  gone: ['Year 0', 'The other end', 'all', 'On time'],
  swallow: ['Year 12', 'Swallow', '2', 'Likes it here'],
  curlew: ['Wednesday', 'Curlew', '3', 'Cancelled'],
  puffin0: ['Tuesday', 'Puffin', '1', 'Ready'],
  puffin1: ['Tuesday', 'Puffin', '1', 'Still ready'],
  puffin2: ['Tuesday', 'Puffin', '1', 'Any Tuesday'],
  calm: ['Today', 'Nobody expected', '', 'As usual'],
  alarm: ['Now', 'Several. No tickets.', '3', 'Unannounced'],
} as const;
export type FlapLine = keyof typeof LINES;

const still = print('embark-board', LONG, ROW * 8, (g, w, h, rnd) => {
  g.fillStyle = '#101315';
  g.fillRect(0, 0, w, h);
  text(g, 'Departures', 8, 39, 40, '#f0c060', { font: FONT.sign, weight: 700 });
  text(g, 'Hold', (9 + 1 + 21 + 1) * CELL, 38, 24, '#9a9684', { font: FONT.sign, weight: 400 });
  text(g, 'Remarks', (9 + 1 + 21 + 1 + 5 + 1) * CELL, 38, 24, '#9a9684', { font: FONT.sign, weight: 400 });
  leaves(g, ROW, LINES.gone, CREAM, rnd);
  leaves(g, ROW * 2, [], CREAM, rnd);
  leaves(g, ROW * 3, LINES.swallow, CREAM, rnd);
  leaves(g, ROW * 4, LINES.curlew, '#e08a58', rnd);
  text(g, 'Arrivals', 8, ROW * 5 + 39, 40, '#f0c060', { font: FONT.sign, weight: 700 });
  leaves(g, ROW * 6, [], CREAM, rnd);
  text(g, 'Please do not leave children, luggage or planets unattended', w / 2, ROW * 7 + 30, 24, '#8a8672', { font: FONT.sign, weight: 400, align: 'center' });
});
const turning = printsBy((k: FlapLine) => print(`embark-line-${k}`, LONG, ROW, (g, w, h, rnd) => {
  g.fillStyle = '#101315';
  g.fillRect(0, 0, w, h);
  leaves(g, 0, LINES[k], k === 'alarm' ? '#ff7a4a' : k === 'calm' ? '#a8c8a0' : CREAM, rnd);
}));
const behind = print('embark-behind', 900, 300, (g, w, h, rnd) => {
  g.fillStyle = '#26343c';
  g.fillRect(0, 0, w, h);
  text(g, 'Have your ticket ready', w / 2, 118, 78, CREAM, { font: FONT.sign, weight: 700, align: 'center' });
  text(g, 'If you have no ticket, this is not your ship', w / 2, 186, 42, '#e0b860', { font: FONT.sign, weight: 400, align: 'center' });
  text(g, 'One case each. The ship will bring the rest.', w / 2, 246, 32, '#a8aea4', { font: FONT.sign, weight: 400, align: 'center' });
  scuff(g, w, h, rnd, 0.6);
});

/** Size of the lettered part of the board, and where the two lines go that turn over: middle, metres above its foot */
export const BOARD = { w: 15, h: (15 * ROW * 8) / LONG, line: (15 * ROW) / LONG, puffin: 0, arrivals: 0 };
BOARD.puffin = BOARD.h - BOARD.line * 2.5;
BOARD.arrivals = BOARD.h - BOARD.line * 6.5;

/** The board of split leaves, 15.6 m wide, foot at y = 0, front to +Z, hung on rods `up` metres long */
export const departures = prop((m, up: number = 5) => {
  const { w, h } = BOARD;
  m.box(w + 0.7, h + 0.6, 0.6, BLACK, { at: [0, -0.3, -0.06], bevel: 0.06 });
  for (const y of [-0.34, h + 0.2]) m.box(w + 0.9, 0.16, 0.8, STEEL, { at: [0, y, -0.02], bevel: 0.04 });
  for (const s of [-1, 1]) m.box(0.16, h + 0.7, 0.8, STEEL, { at: [s * (w / 2 + 0.37), -0.34, -0.02], bevel: 0.04 });
  m.print(still, w, h, { at: [0, h / 2, 0.262], glow: 0.42 });
  // A hood of tin with a tube in it, so that it can be read at night
  m.box(w + 0.6, 0.05, 0.9, BLACK, { at: [0, h + 0.5, 0.5], rot: [14, 0, 0], bevel: 0.01 }).box(w - 1, 0.05, 0.1, M.glow(0xffe6b8, 1.8), { at: [0, h + 0.36, 0.74], bevel: 0 });
  m.print(behind, 14.4, 4.8, { at: [0, h / 2, -0.375], rot: [0, 180, 0] });
  for (const x of [-w / 2 + 0.8, -w / 6, w / 6, w / 2 - 0.8]) {
    m.cyl(0.05, up, STEEL, { at: [x, h + 0.3, -0.1], sides: 8 }).box(0.4, 0.2, 0.34, STEEL, { at: [x, h + 0.28, -0.1], bevel: 0.03 });
  }
  for (const s of [-1, 1]) m.tube([[s * (w / 2 - 0.8), h + 0.4, -0.1], [s * (w / 6), h + up * 0.9, -0.1]], 0.02, STEEL, { sides: 5, segments: 1 });
  // Two clocks that agree
  for (const x of [-3, 0, 3]) m.light([x * 1.7, h - 0.3, 1.8], 0xffdca8, 1.8, 7, [0, -0.5, -1]);
  m.light([0, h / 2, -2.4], 0xffcf98, 2.2, 8, [0, 0, 1]);
});

/** One line that turns over, its middle at the origin, so that it can be folded flat */
export const flapLine = prop((m, k: FlapLine = 'calm') => {
  m.print(turning(k), BOARD.w, BOARD.line, { glow: k === 'alarm' ? 0.9 : 0.42 });
});

// ================================================================== flags

/** The flags ships talk with, painted on a sheet of 60 x 48 */
const FLAG: Record<string, (g: G) => void> = (() => {
  const [R, B, Y, W, K] = ['#a8322a', '#28487e', '#d0a234', '#ded8c6', '#1d1f22'];
  const box = (g: G, c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const poly = (g: G, c: string, p: V2[]): void => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.fill(); };
  const rows = (...c: string[]) => (g: G): void => c.forEach((k, i) => box(g, k, 0, (i * 48) / c.length, 60, 48 / c.length + 0.5));
  const cols = (...c: string[]) => (g: G): void => c.forEach((k, i) => box(g, k, (i * 60) / c.length, 0, 60 / c.length + 0.5, 48));
  const tail = (f: (g: G) => void) => (g: G): void => { g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(60, 0); g.lineTo(45, 24); g.lineTo(60, 48); g.lineTo(0, 48); g.clip(); f(g); g.restore(); };
  const cross = (a: string, b: string) => (g: G): void => { box(g, a, 0, 0, 60, 48); box(g, b, 0, 18, 60, 12); box(g, b, 24, 0, 12, 48); };
  const saltire = (a: string, b: string) => (g: G): void => { box(g, a, 0, 0, 60, 48); g.strokeStyle = b; g.lineWidth = 11; g.beginPath(); g.moveTo(-4, -3); g.lineTo(64, 51); g.moveTo(64, -3); g.lineTo(-4, 51); g.stroke(); };
  return {
    A: tail(cols(W, B)), B: tail(rows(R)), C: rows(B, W, R, W, B), D: rows(Y, B, B, Y), E: rows(B, R),
    F: (g) => { box(g, W, 0, 0, 60, 48); poly(g, R, [[30, 0], [60, 24], [30, 48], [0, 24]]); },
    G: cols(Y, B, Y, B, Y, B), H: cols(W, R),
    I: (g) => { box(g, Y, 0, 0, 60, 48); g.fillStyle = K; g.beginPath(); g.arc(30, 24, 12, 0, TAU); g.fill(); },
    J: rows(B, W, B), K: cols(Y, B),
    L: (g) => { box(g, Y, 0, 0, 60, 48); box(g, K, 30, 0, 30, 24); box(g, K, 0, 24, 30, 24); },
    M: saltire(B, W),
    N: (g) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(g, (i + j) % 2 ? W : B, i * 15, j * 12, 15.5, 12.5); },
    O: (g) => { box(g, R, 0, 0, 60, 48); poly(g, Y, [[0, 0], [60, 48], [0, 48]]); },
    P: (g) => { box(g, B, 0, 0, 60, 48); box(g, W, 18, 14, 24, 20); },
    Q: rows(Y), R: cross(R, Y),
    S: (g) => { box(g, W, 0, 0, 60, 48); box(g, B, 18, 14, 24, 20); },
    T: cols(R, W, B),
    U: (g) => { box(g, R, 0, 0, 60, 48); box(g, W, 30, 0, 30, 24); box(g, W, 0, 24, 30, 24); },
    V: saltire(W, R),
    W: (g) => { box(g, B, 0, 0, 60, 48); box(g, W, 12, 10, 36, 28); box(g, R, 22, 17, 16, 14); },
    X: cross(W, B),
    Y: (g) => { box(g, Y, 0, 0, 60, 48); for (let i = -1; i < 5; i++) poly(g, R, [[i * 24, 48], [i * 24 + 12, 48], [i * 24 + 60, 0], [i * 24 + 48, 0]]); },
    Z: (g) => { poly(g, Y, [[0, 0], [60, 0], [30, 24]]); poly(g, B, [[60, 0], [60, 48], [30, 24]]); poly(g, R, [[60, 48], [0, 48], [30, 24]]); poly(g, K, [[0, 48], [0, 0], [30, 24]]); },
  };
})();
const flagPrint = printsBy((c: string) => print(`embark-flag-${c}`, 60, 48, (g, w, h, rnd) => {
  FLAG[c](g);
  // Two hundred years of lamplight, and the seams
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(120,104,72,0.16)';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(40,34,24,${0.04 + rnd() * 0.08})`; g.fillRect(rnd() * w, 0, 3 + rnd() * 8, h); }
  g.globalCompositeOperation = 'source-over';
}));

/** A line of signal flags along X, `len` metres from end to end at y = 0. It says something, read from +Z. */
export const signalLine = prop((m, words: string = 'WELCOME', len: number = 40, sag: number = 2.2, size: number = 1.7) => {
  const r = dice(words.length * 7 + words.charCodeAt(0));
  const at = (x: number): number => -sag * (1 - Math.pow((2 * x) / len, 2));
  m.tube(Array.from({ length: 13 }, (_, i): V3 => { const x = (i / 12 - 0.5) * len; return [x, at(x), 0]; }), 0.022, M.cloth(0x9a8868), { sides: 5, segments: 24 });
  const step = size * 1.24;
  const letters = [...words.toUpperCase()];
  const from = (-(letters.length - 1) * step) / 2;
  letters.forEach((c, i) => {
    if (!FLAG[c]) return;
    const x = from + i * step;
    const h = size * 0.8;
    const slope = (Math.atan2(at(x + 0.2) - at(x - 0.2), 0.4) * 180) / Math.PI;
    const lean = (r() - 0.5) * 26;
    // One toggle in fifteen has let go
    const loose = r() < 0.06 ? 38 : 0;
    const flag = new (m.constructor as new () => Model)();
    flag.print(flagPrint(c), size, h, { at: [size / 2, -h / 2 - 0.05, 0.004] }).print(flagPrint(c), size, h, { at: [size / 2, -h / 2 - 0.05, -0.004], rot: [0, 180, 0], scale: [-1, 1, 1] });
    flag.tube([[0, 0, 0], [0, -h - 0.05, 0]], 0.012, M.cloth(0xb8ac8c), { sides: 4, segments: 1 });
    m.add(flag, { at: [x - size / 2, at(x) - (loose ? 0.2 : 0), 0], rot: [lean, 0, slope - loose] });
  });
});

const table = print('embark-flag-table', 500, 640, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#d8ceb0', 0.8);
  text(g, 'What the flags say', w / 2, 58, 42, '#26343c', { font: FONT.serif, weight: 700, align: 'center' });
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((c, i) => {
    const [x, y] = [36 + (i % 4) * 112, 84 + Math.floor(i / 4) * 76];
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, 60, 48);
    g.clip();
    FLAG[c](g);
    g.strokeStyle = 'rgba(30,26,20,0.5)';
    g.lineWidth = 1;
    if (c !== 'A' && c !== 'B') g.strokeRect(0, 0, 60, 48);
    g.restore();
    text(g, c, x + 70, y + 36, 32, '#26343c', { font: FONT.serif, weight: 700 });
  });
  text(g, 'The boss reads them.', 262, 580, 24, '#8a2e26', { font: FONT.hand, weight: 700 });
  text(g, 'Nobody else does.', 262, 610, 24, '#8a2e26', { font: FONT.hand, weight: 700 });
});
/** Table of the flags with their letters, 1.5 x 1.92 m, for a wall */
export const flagTable = prop((m) => {
  m.box(1.62, 2.04, 0.04, WALNUT, { at: [0, 0, 0.02], bevel: 0.012 }).print(table, 1.5, 1.92, { at: [0, 1.02, 0.044] });
});

/** Paper streamers that were thrown on the day and caught on a beam: `n` of them, up to `len` long, hanging from y = 0 */
export const streamers = prop((m, n: number = 14, len: number = 5, seed: number = 1) => {
  const r = dice(seed * 13 + 5);
  const tones = [0xa8483a, 0xc89a3c, 0x4a7a9a, 0xc8bc9c, 0x5a8a64, 0xb87a8a].map((c) => M.paper(c));
  for (let i = 0; i < n; i++) {
    const [x, z] = [(r() - 0.5) * 3, (r() - 0.5) * 0.9];
    const l = len * (0.35 + r() * 0.65);
    const [curl, wide, turn] = [0.06 + r() * 0.12, 0.035 + r() * 0.02, r() * TAU];
    const drift = (r() - 0.5) * 0.8;
    m.surface(Math.ceil(l * 7), 1, (u, v) => {
      const a = turn + u * l * 3.4;
      const tight = 0.4 + 1.2 * u * u;
      return [x + drift * u + Math.cos(a) * curl * tight, -u * l + (v - 0.5) * wide * 2, z + Math.sin(a) * curl * tight];
    }, tones[i % 6], { leaf: true, sway: (u) => u * 0.7 });
  }
});

// ================================================================== the queue

const HOURS = [
  ['Nine hours from here', 'Nine hours to go. Sit down.'],
  ['Six hours from here', 'Three hours done. Well done.'],
  ['Three hours from here', 'You can see it from here.'],
  ['Nearly', 'Nearly there.'],
  ['Not nearly. Sorry.', 'We counted again.'],
  ['Have your ticket ready', 'Have your ticket ready'],
] as const;
/** Painted on the deck for people who stood in line, to be read from both ends. 330 x 190 */
export const queuePlate = printsBy((k: number) => print(`embark-queue-${k}`, 340, 196, (g, w, h, rnd) => {
  const c = '#e2cf98';
  g.strokeStyle = c;
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect(8, 8, w - 16, h - 16, 26);
  g.stroke();
  // Two pairs of shoes: stand here
  const sole = (x: number, y: number, a: number): void => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(0, -9, 8, 13, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(0, 13, 6.4, 7.4, 0, 0, TAU);
    g.fill();
    g.restore();
  };
  for (const x of [w / 2 - 62, w / 2, w / 2 + 62]) { sole(x - 11, h / 2, -0.1); sole(x + 11, h / 2, 0.1); }
  text(g, HOURS[k][1], w / 2, 64, 38, c, { font: FONT.sign, weight: 700, align: 'center', maxW: w - 40 });
  g.save();
  g.translate(w, h);
  g.rotate(Math.PI);
  text(g, HOURS[k][0], w / 2, 64, 38, c, { font: FONT.sign, weight: 700, align: 'center', maxW: w - 40 });
  g.restore();
  // Eighty thousand feet
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(0,0,0,${0.12 + rnd() * 0.5})`;
    g.beginPath();
    g.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 9, 1 + rnd() * 4, rnd() * 3, 0, TAU);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}));

/** Place for a box, painted on the deck: corners, a number, and what may not stand there. 420 x 190 for 6.4 m */
export const boxPlace = printsBy((k: number) => print(`embark-place-${k}`, 420, 190, (g, w, h, rnd) => {
  g.strokeStyle = g.fillStyle = '#c0963a';
  g.lineWidth = 9;
  for (const [x, y, sx, sy] of [[8, 8, 1, 1], [w - 8, 8, -1, 1], [8, h - 8, 1, -1], [w - 8, h - 8, -1, -1]] as const) {
    g.beginPath();
    g.moveTo(x + 70 * sx, y);
    g.lineTo(x, y);
    g.lineTo(x, y + 48 * sy);
    g.stroke();
  }
  text(g, ['B 04', 'B 11', 'C 02', 'C 17', 'A 09'][k % 5], w / 2, 112, 74, '#c0963a', { font: FONT.sign, weight: 700, align: 'center' });
  text(g, ['Boxes only', 'No dancing', 'Boxes only', 'Mags was here first', 'Not for dogs'][k % 5], w / 2, 152, 24, '#c0963a', { font: FONT.sign, weight: 400, align: 'center' });
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,0,0,${0.1 + rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 26, 1 + rnd() * 5); }
  g.globalCompositeOperation = 'source-over';
}));

/** Confetti and curls of streamer on the deck, denser in the middle. It has been coming down from the trusses ever since. */
export const confetti = printsBy((k: number) => print(`embark-confetti-${k}`, 420, 420, (g, w, h, rnd) => {
  const tones = ['#b04a3a', '#c8a040', '#4a7aa0', '#d8ceb0', '#5a9068', '#b87a90'];
  for (let i = 0; i < 620; i++) {
    const [a, r] = [rnd() * TAU, Math.pow(rnd(), 0.8) * w * 0.49];
    g.fillStyle = tones[Math.floor(rnd() * 6)];
    g.globalAlpha = 0.65 + rnd() * 0.35;
    g.beginPath();
    g.ellipse(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 2.6, 1.4 + rnd() * 1.3, rnd() * 3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 0.95;
  for (let i = 0; i < 6 + k; i++) {
    const [a, r] = [rnd() * TAU, rnd() * w * 0.34];
    let [x, y, t] = [w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, rnd() * TAU];
    const bend = (rnd() - 0.5) * 0.3;
    g.strokeStyle = tones[i % 6];
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 34; j++) { t += bend + Math.sin(j * 0.5 + i) * 0.4; x += Math.cos(t) * 5; y += Math.sin(t) * 5; g.lineTo(x, y); }
    g.stroke();
  }
}));

const DESKS = [['1', 'Families'], ['2', 'Everybody else'], ['3', 'Questions']] as const;
const deskSign = printsBy((k: number) => print(`embark-desk-${k}`, 260, 84, (g, w, h) => {
  g.fillStyle = '#1d2a32';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#d8a83c';
  g.fillRect(0, 0, 70, h);
  text(g, DESKS[k][0], 35, 64, 62, '#1d2a32', { font: FONT.sign, weight: 700, align: 'center' });
  text(g, DESKS[k][1], 84, 56, 36, CREAM, { font: FONT.sign, weight: 700, maxW: 166 });
}));
const frameSign = print('embark-frame', 200, 120, (g, w, h) => {
  g.fillStyle = '#d8a83c';
  g.fillRect(0, 0, w, h);
  text(g, 'One case each.', w / 2, 36, 25, '#1d2226', { font: FONT.sign, weight: 700, align: 'center' });
  text(g, 'It must fit in here.', w / 2, 66, 23, '#1d2226', { font: FONT.sign, weight: 700, align: 'center' });
  text(g, 'You need not.', w / 2, 98, 23, '#1d2226', { font: FONT.sign, weight: 400, align: 'center' });
});

/** Where one handed in the ticket: counter with a scale beside it and a lit sign over it, 3 m wide, clerk's side at the back */
export const checkIn = prop((m, k: number = 0) => {
  const body = M.paint(0x3a4c56, { wear: 0.55 });
  m.box(1.7, 1.02, 0.62, body, { at: [-0.6, 0, 0], bevel: 0.03 }).box(1.82, 0.05, 0.76, M.wood(0x7a5636, { wear: 0.5 }), { at: [-0.6, 1.02, 0], bevel: 0.015 });
  m.box(1.5, 0.1, 0.02, YELLOW, { at: [-0.6, 0.84, 0.315], bevel: 0 });
  // Scale, with the needle where the last case left it
  m.box(1, 0.24, 0.86, STEEL, { at: [0.95, 0, 0.04], bevel: 0.03 }).box(0.92, 0.03, 0.78, M.rubber(0x24282a), { at: [0.95, 0.24, 0.04], bevel: 0.008 });
  m.box(0.08, 1.2, 0.08, STEEL, { at: [1.36, 0.2, -0.3], bevel: 0.01 }).cyl(0.2, 0.08, M.paint(0xd0c8b0, { wear: 0.3 }), { at: [1.36, 1.5, -0.3], rot: [90, 0, 0], sides: 26 }).box(0.012, 0.15, 0.01, M.paint(0x8a2e26), { at: [1.36, 1.5, -0.212], rot: [0, 0, -30 - k * 40], bevel: 0 });
  // Things on the counter: bell, stamp, lamp, tickets on a spike
  m.lathe([[0.06, 0], [0.058, 0.02], [0.04, 0.045], [0.008, 0.055], [0.008, 0.07], [0, 0.074]], BRASS, { at: [-0.2, 1.07, 0.16], sides: 16 });
  m.box(0.1, 0.03, 0.06, WALNUT, { at: [-0.74, 1.07, 0.12], rot: [0, 24, 0], bevel: 0.006 }).cyl(0.016, 0.07, WALNUT, { at: [-0.74, 1.1, 0.12], sides: 10 });
  m.cyl(0.05, 0.015, STEEL, { at: [-1, 1.07, 0.1], sides: 12 }).cyl(0.004, 0.2, STEEL, { at: [-1, 1.08, 0.1], sides: 5 });
  for (let i = 0; i < 7; i++) m.box(0.12, 0.003, 0.07, M.paper([0xd8ceb0, 0xb8c4b0, 0xc8a890][i % 3]), { at: [-1, 1.09 + i * 0.012, 0.1], rot: [0, i * 53, 0], bevel: 0 });
  // Posts and the sign between them
  for (const x of [-1.42, 1.42]) m.cyl(0.035, 2.5, STEEL, { at: [x, 0, -0.34], sides: 10 });
  m.box(2.9, 0.62, 0.12, BLACK, { at: [0, 2.2, -0.34], bevel: 0.02 }).print(deskSign(k), 1.8, 0.58, { at: [0, 2.51, -0.272], glow: k === 1 ? 0.001 : 0.7 });
  if (k !== 1) m.light([0, 2.3, 0.7], 0xffdca8, 1.4, 5, [0, -0.6, -0.5]);
  m.solid(3, 1.3, 1, [0, 0, 0]);
});

/** Frame of steel tube that a case had to fit in, on a post, with somebody's case stuck in it */
export const caseFrame = prop((m) => {
  m.box(0.7, 0.05, 0.6, STEEL, { bevel: 0.015 }).cyl(0.035, 1.3, STEEL, { at: [0, 0, -0.24], sides: 10 });
  const [w, h, d] = [0.62, 0.46, 0.3];
  const at = (x: number, y: number, z: number): V3 => [x * w * 0.5, 0.3 + y * h, z * d];
  for (const z of [-0.5, 0.5]) m.tube([at(-1, 1, z), at(-1, 0, z), at(1, 0, z), at(1, 1, z)], 0.017, YELLOW, { sides: 6, corner: 0.03 });
  for (const x of [-1, 1]) for (const y of [0, 1]) m.tube([at(x, y, -0.5), at(x, y, 0.5)], 0.017, YELLOW, { sides: 6, segments: 1 });
  m.box(0.6, 0.5, 0.2, M.leather(0x6a3a26, { wear: 0.6 }), { at: [0.01, 0.46, 0], rot: [0, 0, 11], bevel: 0.04 }).box(0.14, 0.03, 0.03, BRASS, { at: [-0.05, 0.97, 0], rot: [0, 0, 11], bevel: 0.008 });
  m.print(frameSign, 0.62, 0.37, { at: [0, 1.36, -0.2] }).box(0.66, 0.41, 0.02, STEEL, { at: [0, 1.155, -0.215], bevel: 0.004 });
});

// ================================================================== too large

/** Grand piano with the lid down, keys to +Z, 1.5 x 2.1 m */
export const grandPiano = prop((m) => {
  const black = M.gloss(0x14110f, { rough: 0.14, wear: 0.3 });
  const plan: V2[] = [[-0.75, 0], [0.75, 0], [0.75, 0.6], [0.66, 1], [0.4, 1.3], [0.24, 1.7], [0.02, 2], [-0.3, 2.1], [-0.62, 2.02], [-0.75, 1.8]];
  // Laid flat: the outline runs back from the keys
  m.plate(plan, 0.3, black, { at: [0, 0.62, 1.05], rot: [-90, 0, 0], bevel: 0.03 });
  m.plate(plan.map(([x, y]): V2 => [x * 1.03, y * 1.02 - 0.02]), 0.03, black, { at: [0, 0.95, 1.05], rot: [-90, 0, 0], bevel: 0.01 });
  m.box(1.46, 0.05, 0.26, black, { at: [0, 0.62, 1.16], bevel: 0.015 }).box(1.24, 0.03, 0.15, M.gloss(0xd8d0bc, { rough: 0.3 }), { at: [0, 0.67, 1.14], bevel: 0.004 });
  for (let i = 0; i < 25; i++) if (![2, 6].includes(i % 7)) m.box(0.022, 0.02, 0.09, black, { at: [-0.59 + i * 0.049, 0.7, 1.11], bevel: 0.003 });
  m.box(1.4, 0.2, 0.03, black, { at: [0, 0.72, 1.03], bevel: 0.01 });
  for (const [x, z] of [[-0.6, 0.85], [0.6, 0.85], [-0.3, -0.75]] as const) m.lathe([[0.05, 0], [0.04, 0.06], [0.055, 0.2], [0.075, 0.5], [0.09, 0.62]], black, { at: [x, 0, z], sides: 14 }).cyl(0.04, 0.03, BRASS, { at: [x, 0, z], sides: 10 });
  m.tube([[-0.05, 0.62, 0.7], [-0.05, 0.12, 0.76]], 0.02, black, { sides: 6 }).box(0.24, 0.03, 0.1, BRASS, { at: [-0.05, 0.1, 0.82], bevel: 0.008 });
});

/** Clock in a long case, 2.3 m, stopped at the time it was wheeled in */
export const longClock = prop((m) => {
  const wood = M.wood(0x5a341c, { rough: 0.34, wear: 0.35 });
  m.box(0.56, 0.42, 0.34, wood, { bevel: 0.02 }).box(0.42, 1.12, 0.26, wood, { at: [0, 0.42, 0], bevel: 0.015 }).box(0.54, 0.5, 0.32, wood, { at: [0, 1.54, 0], bevel: 0.02 });
  m.box(0.28, 0.84, 0.01, M.glass(0x6a7a7c, 0.4, { rough: 0.05 }), { at: [0, 0.56, 0.134], bevel: 0 }).cyl(0.075, 0.02, BRASS, { at: [0.03, 0.74, 0.12], rot: [90, 0, 0], sides: 18 }).box(0.012, 0.6, 0.008, BRASS, { at: [0.015, 0.74, 0.122], rot: [0, 0, -2], bevel: 0 });
  m.plate([[-0.3, 0], [0.3, 0], [0.24, 0.1], [0.1, 0.13], [0, 0.26], [-0.1, 0.13], [-0.24, 0.1]], 0.3, wood, { at: [0, 2.04, 0], bevel: 0.015 });
  m.cyl(0.19, 0.012, M.paper(0xd8ceb0), { at: [0, 1.79, 0.165], rot: [90, 0, 0], sides: 30 });
  for (let i = 0; i < 12; i++) m.box(0.008, 0.032, 0.004, M.paint(0x201a14), { at: [Math.sin((i / 12) * TAU) * 0.16, 1.79 + Math.cos((i / 12) * TAU) * 0.16, 0.18], rot: [0, 0, -i * 30], bevel: 0, mid: true });
  m.box(0.012, 0.1, 0.004, M.paint(0x201a14), { at: [0.032, 1.79 + 0.036, 0.184], rot: [0, 0, -40], bevel: 0, mid: true }).box(0.008, 0.14, 0.004, M.paint(0x201a14), { at: [0, 1.79 - 0.07, 0.186], bevel: 0, mid: true });
});

/** Giraffe of plush, 4.4 m to its horns, that somebody aged four was going to take along. Looks along +X. */
export const plushGiraffe = prop((m) => {
  const fur = M.cloth(0xb08a4a);
  const spot = M.cloth(0x7a4a26);
  const pale = M.cloth(0xd8c498);
  for (const [x, z] of [[-0.62, -0.3], [-0.62, 0.3], [0.52, -0.3], [0.52, 0.3]] as const) { strand(m, [[x, 1.7, z * 0.8], [x + 0.02, 1, z], [x, 0.1, z * 1.05]], (v) => 0.17 - 0.05 * v, fur, { sides: 12 }); m.cyl(0.14, 0.12, spot, { at: [x, 0, z * 1.05], sides: 14, bevel: 0.03 }); }
  blob(m, [-0.04, 1.86, 0], [0.96, 0.46, 0.46], fur, { sides: 20, rings: 12, rot: [0, 0, 8] });
  strand(m, [[0.56, 2, 0], [0.86, 2.7, 0], [1.06, 3.4, 0.02], [1.2, 3.94, 0.04]], (v) => 0.3 - 0.15 * v, fur, { sides: 14 });
  blob(m, [1.34, 4.04, 0.05], [0.3, 0.17, 0.17], fur, { sides: 14, rings: 9, rot: [0, 0, -14] });
  blob(m, [1.62, 3.95, 0.05], [0.15, 0.12, 0.13], pale, { sides: 12, rings: 8 });
  for (const s of [-1, 1]) {
    strand(m, [[1.2, 4.16, 0.05 + s * 0.07], [1.16, 4.4, 0.05 + s * 0.09]], 0.028, fur, { sides: 7 });
    blob(m, [1.16, 4.42, 0.05 + s * 0.09], 0.05, spot, { sides: 8, rings: 6 });
    blob(m, [1.12, 4.12, 0.05 + s * 0.24], [0.05, 0.06, 0.14], fur, { sides: 8, rings: 6, rot: [s * 20, 0, 0] });
    blob(m, [1.42, 4.1, 0.05 + s * 0.145], 0.036, M.gloss(0x14100e), { sides: 8, rings: 6 });
  }
  strand(m, [[-0.92, 2, 0], [-1.14, 1.8, 0], [-1.16, 1.3, 0.04]], 0.03, fur, { sides: 6 });
  blob(m, [-1.16, 1.24, 0.04], [0.06, 0.12, 0.06], spot, { sides: 8, rings: 6 });
  // Patches lie on the cloth like coins
  const r = dice(44);
  for (let i = 0; i < 42; i++) {
    const s = i % 2 ? 1 : -1;
    const a = 0.25 + r() * 1.5;
    const x = -0.8 + r() * 1.5;
    const k = Math.sqrt(Math.max(0, 1 - (x / 0.98) ** 2));
    blob(m, [x, 1.86 + x * 0.14 + Math.cos(a) * 0.44 * k, s * Math.sin(a) * 0.44 * k], [0.12 + r() * 0.06, 0.1 + r() * 0.05, 0.035], spot, { sides: 7, rings: 5, rot: [s * -(a * 57 - 90) * -1, 0, r() * 90] });
  }
  for (let i = 0; i < 18; i++) { const v = 0.08 + (i / 18) * 0.84; const s = i % 2 ? 1 : -1; blob(m, [0.56 + 0.64 * v, 2 + 1.94 * v, s * (0.27 - 0.14 * v)], [0.1 - v * 0.03, 0.1 - v * 0.03, 0.03], spot, { sides: 7, rings: 5 }); }
  // A ribbon, and the ticket that says where it was going
  strand(m, Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * TAU; return [0.93 + Math.cos(a) * 0.25, 2.86 - Math.cos(a) * 0.08, Math.sin(a) * 0.25]; }), 0.035, M.cloth(0x3a6a9a), { sides: 6 });
  m.box(0.02, 0.24, 0.36, M.paper(0xd8ceb0), { at: [1.18, 2.5, 0.06], rot: [0, 0, 6], bevel: 0 });
});

/** Canoe of canvas and ribs, 4.6 m, keel at y = 0, along X */
export const canoe = prop((m, color: number = 0x3f5a44) => {
  const half = (x: number): number => 0.42 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) * 2, 2.4)), 0.7) + 0.012;
  const top = (x: number): number => 0.36 + Math.pow(Math.abs(x) * 2, 4) * 0.22;
  const skin = (k: number, mat: ReturnType<typeof M.paint>): void => { for (const s of [-1, 1]) m.surface(24, 5, (u, v) => { const x = s * k > 0 ? u - 0.5 : 0.5 - u; return [x * 4.6, top(x) * Math.pow(v, 1.5) + (k < 0 ? 0.015 : 0), s * half(x) * Math.sqrt(v) * (k < 0 ? 0.96 : 1)]; }, mat); };
  skin(1, M.paint(color, { rough: 0.5, wear: 0.4 }));
  skin(-1, M.wood(0x9a7a4c, { wear: 0.3 }));
  for (const s of [-1, 1]) m.tube(Array.from({ length: 13 }, (_, i): V3 => { const x = i / 12 - 0.5; return [x * 4.6, top(x), s * half(x)]; }), 0.018, WALNUT, { sides: 5, segments: 26 });
  for (const x of [-1.2, 0, 1.2]) m.box(0.12, 0.03, 0.8 * (x ? 0.86 : 1), WALNUT, { at: [x, 0.33, 0], bevel: 0.006 });
});

/** Bed with four posts and a roof, stood on its head end because it would not go in otherwise. 1.7 wide, 2.2 high */
export const fourPoster = prop((m) => {
  const wood = M.wood(0x6a3e22, { rough: 0.36, wear: 0.35 });
  for (const x of [-0.8, 0.8]) for (const y of [0.08, 2.05]) m.lathe([[0.05, 0], [0.04, 0.3], [0.055, 0.36], [0.035, 0.5], [0.05, 1.2], [0.03, 1.8], [0.05, 1.86], [0, 1.94]], wood, { at: [x, y, -0.6], rot: [90, 0, 0], sides: 12 });
  m.box(1.66, 2.1, 0.1, wood, { at: [0, 0, -0.32], bevel: 0.02 }).box(1.5, 1.96, 0.22, M.cloth(0xc8bca0), { at: [0, 0.08, -0.16], bevel: 0.08 });
  m.box(1.72, 0.08, 1.9, wood, { at: [0, 0, 0.3], bevel: 0.02 });
  for (const s of [-1, 1]) m.surface(10, 6, (u, v) => [s * 0.8 + Math.sin(u * 18) * 0.03, 2.05 - v * (1.2 + 0.4 * Math.sin(u * 3)), -0.5 + u * 1.7], M.cloth(0x7a2e2c), { leaf: true });
});

const heapSign = print('embark-large', 380, 180, (g, w, h, rnd) => {
  g.fillStyle = '#d6cba8';
  g.fillRect(0, 0, w, h);
  text(g, 'Too large', w / 2, 70, 64, '#26303a', { font: FONT.serif, weight: 700, align: 'center' });
  text(g, 'Will be sent on.', w / 2, 112, 34, '#26303a', { font: FONT.serif, weight: 400, align: 'center' });
  text(g, 'NOT YET.', w / 2 + 6, 160, 36, '#8a2e26', { font: FONT.marker, weight: 700, align: 'center', tilt: -3 });
  scuff(g, w, h, rnd, 0.4);
});
/** Sign on an easel, 1.5 m */
export const tooLargeSign = prop((m) => {
  for (const s of [-1, 1]) m.tube([[s * 0.34, 0, 0.12], [s * 0.12, 1.75, -0.06]], 0.022, WALNUT, { sides: 6, segments: 1 });
  m.tube([[0, 0, -0.5], [0, 1.6, -0.08]], 0.02, WALNUT, { sides: 6, segments: 1 }).box(1.1, 0.04, 0.09, WALNUT, { at: [0, 0.78, 0.07], bevel: 0.01 });
  m.box(1.16, 0.58, 0.03, WALNUT, { at: [0, 0.82, 0.06], rot: [-6, 0, 0], bevel: 0.008 }).print(heapSign, 1.1, 0.52, { at: [0, 1.11, 0.05], rot: [-6, 0, 0] });
});

/** Posts with a red rope between them along `pts`; nobody is stopped by it, only asked */
export const askingRope = prop((m, pts: V2[] = [[-4, 0], [-2, 1], [0, 1.2], [2, 1], [4, 0]]) => {
  const red = M.cloth(0x7a2420);
  pts.forEach(([x, z], i) => {
    m.add(stanchion(0.96), { at: [x, 0, z] });
    if (!i) return;
    const [a, b] = pts[i - 1];
    m.tube([[a, 0.86, b], [(a * 3 + x) / 4, 0.66, (b * 3 + z) / 4], [(a + x) / 2, 0.58, (b + z) / 2], [(a + x * 3) / 4, 0.66, (b + z * 3) / 4], [x, 0.86, z]], 0.024, red, { sides: 7, segments: 14 });
  });
});

/** Nothing to see: keeps Patch out of a heap, `w` x `d` */
export const heapBlock = prop((m, w: number = 9, d: number = 3.4) => {
  m.solid(w, 3, d, [0, 0, d / 2]);
});

export const samples = (): Samples => ({
  board: { width: 18, build: (s: Spot) => void s.put(departures(4), 0, 0, 0, { y: 1.2 }).put(flapLine('puffin1'), 0, 0.27, 0, { y: 1.2 + BOARD.puffin }).put(flapLine('alarm'), 0, 0.27, 0, { y: 1.2 + BOARD.arrivals }) },
  'back of the board': { width: 18, build: (s: Spot) => void s.put(departures(4), 0, 0, 180, { y: 1.2 }) },
  flags: { width: 32, build: (s: Spot) => void s.put(signalLine('MIND THE STEP', 30, 2), 0, 0, 0, { y: 6.4 }) },
  'flag table': { width: 3, build: (s: Spot) => void s.put(flagTable(), 0, 0, 0, { y: 0.4 }) },
  streamers: { width: 5, build: (s: Spot) => void s.put(streamers(16, 5, 1), 0, 0, 0, { y: 5.6 }) },
  queue: { width: 11, build: (s: Spot) => void s.lay(queuePlate(1), -2.8, 0, 4.4).lay(boxPlace(1), 3, 0, 6).lay(confetti(1), 0, 3, 5) },
  'check in': { width: 11, build: (s: Spot) => void s.put(checkIn(0), -3.6, 0).put(checkIn(1), 0, 0).put(checkIn(2), 3.6, 0).put(caseFrame(), -1.8, 1.2) },
  piano: { width: 3, build: (s: Spot) => void s.put(grandPiano(), 0, 0) },
  clock: { width: 2, build: (s: Spot) => void s.put(longClock(), 0, 0) },
  giraffe: { width: 4, build: (s: Spot) => void s.put(plushGiraffe(), 0, 0) },
  canoe: { width: 5.4, build: (s: Spot) => void s.put(canoe(), 0, 0) },
  'four poster': { width: 3, build: (s: Spot) => void s.put(fourPoster(), 0, 0) },
  rope: { width: 9.4, build: (s: Spot) => void s.put(askingRope(), 0, 0).put(tooLargeSign(), 0, 2) },
});
