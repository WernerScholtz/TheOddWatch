import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, text } from '../stage/prints';
import type { Samples } from './library';

/** The hall where forty thousand people came aboard in a week: a board of split flaps, a stone from home, the main lock. */

const IRON = M.paint(0x2a3136, { wear: 0.6 });
const BRASS = M.polished(0xa8823c, { rough: 0.35, wear: 0.5 });
const TAU = Math.PI * 2;

const ROWS = [
  ['Bound for', 'The other end', 'all gates'],
  ['Departed', 'On time', '212 years ago'],
  ['Arriving', 'On time', 'in 128 years'],
  ['Asleep', '40,000', 'Awake  1'],
];
const flaps = print('flap-board', 1120, 420, (g, w, h, rnd) => {
  g.fillStyle = '#0d1110';
  g.fillRect(0, 0, w, h);
  ROWS.forEach((row, i) => {
    const y = 14 + i * 100;
    for (let k = 0; k < 37; k++) {
      g.fillStyle = rnd() < 0.06 ? '#262a24' : '#191d1a';
      g.fillRect(12 + k * 29.7, y, 27, 88);
    }
    const o = { font: FONT.type, weight: 700 };
    text(g, row[0], 24, y + 63, 50, '#8a948a', { ...o, maxW: 250 });
    text(g, row[1], 300, y + 66, 62, '#f2e8cc', { ...o, maxW: 430 });
    text(g, row[2], w - 24, y + 66, 60, i === 3 ? '#ffb84a' : '#d8cdaa', { ...o, align: 'right', maxW: 370 });
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(0, y + 43, w, 3);
  });
});

/** Four boards of split flaps back to back, 13 m wide and 5 high, hung over a hall. Bottom edge at y = 0, cables go up to `up`. */
export const flapBoard = prop((m, up: number = 12) => {
  const W = 13;
  const H = 4.9;
  const half = W / 2;
  for (let i = 0; i < 4; i++) {
    const a = i * 90;
    const c = Math.cos((a * Math.PI) / 180);
    const s = Math.sin((a * Math.PI) / 180);
    const at = (x: number, y: number, z: number): V3 => [x * c + z * s, y, -x * s + z * c];
    const put = (w: number, h: number, d: number, x: number, y: number, z: number, mat = IRON): void => void m.box(w, h, d, mat, { at: at(x, y, z), rot: [0, a, 0], bevel: 0.04 });
    put(W, H, 0.4, 0, 0, half - 0.2);
    put(W + 0.5, 0.34, 0.75, 0, H - 0.06, half - 0.1, M.paint(0xb8b09a, { wear: 0.6 }));
    put(W + 0.4, 0.22, 0.7, 0, -0.12, half - 0.1, M.paint(0xb05a28, { wear: 0.6 }));
    m.print(flaps, 12.4, 4.5, { at: at(0, H / 2 + 0.03, half + 0.012), rot: [0, a, 0], glow: 0.95 });
    // Little lamps along the top that light the board
    for (const x of [-4.6, 0, 4.6]) {
      m.tube([at(x, H + 0.1, half), at(x, H + 0.42, half + 0.4), at(x, H + 0.3, half + 0.85)], 0.03, BRASS, { corner: 0.2 });
      m.lathe([[0, 0.09], [0.04, 0.09], [0.18, 0], [0.2, 0], [0.05, 0.12], [0, 0.12]], BRASS, { at: at(x, H + 0.12, half + 0.86), sides: 14 });
      m.ball(0.07, M.glow(0xffd9a0, 2.4), { at: at(x, H + 0.13, half + 0.86), sides: 8 });
    }
    m.light(at(0, H / 2, half + 2.4), 0xffd9a0, 2.2, 11);
    m.tube([at(half - 0.6, H, half - 0.6), at(half * 0.4, up, half * 0.4)], 0.045, M.steel(0x4a4e50), { sides: 6 });
  }
  // Underside and roof caps so looking up from underneath the hanging board is solid
  m.box(W - 0.4, 0.16, W - 0.4, IRON, { at: [0, 0, 0] });
  m.box(W - 0.4, 0.16, W - 0.4, IRON, { at: [0, H - 0.16, 0] });
  // One clock below it all, for two sides
  m.cyl(0.05, 1.1, BRASS, { at: [0, -1.1, 0] });
});

const plate = print('earth-stone', 420, 150, (g, w, h, rnd) => {
  g.fillStyle = '#8a6c34';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '255,230,160' : '40,26,8'},0.06)`;
    g.fillRect(0, rnd() * h, w, 1 + rnd() * 2);
  }
  text(g, 'A piece of Earth', w / 2, 62, 46, '#2a1e0c', { align: 'center', font: FONT.serif, weight: 700 });
  text(g, 'Please touch', w / 2, 112, 36, '#2a1e0c', { align: 'center', font: FONT.serif });
});

/** Boulder from home on a low plinth, 1.7 m wide: forty thousand hands have polished one shoulder of it (hero). */
export const earthStone = prop((m) => {
  m.lathe([[1.55, 0], [1.55, 0.1], [1.4, 0.16], [1.36, 0.42], [1.3, 0.46], [0, 0.46]], M.stone(0x4a4e50), { sides: 40 });
  m.lathe([[1.38, 0.2], [1.42, 0.2], [1.42, 0.26], [1.38, 0.26]], BRASS, { sides: 40 });
  const bump = (a: number, b: number): number => 1 + Math.sin(a * 3 + 1.2) * 0.07 + Math.sin(a * 5 + b * 4) * 0.045 + Math.sin(b * 7 + a * 2) * 0.05 + Math.sin(a * 11 + b * 9) * 0.014;
  const rock = (grow: number) => (u: number, v: number): V3 => {
    const a = -u * TAU;
    const b = v * Math.PI;
    const r = bump(a, b) * grow;
    return [Math.sin(b) * Math.sin(a) * 0.98 * r, 0.46 + Math.max(0, 0.42 + Math.cos(b) * 0.66 * r), Math.sin(b) * Math.cos(a) * 0.74 * r];
  };
  m.surface(34, 20, rock(1), M.stone(0x6e685c, { rough: 0.95 }), { closeU: true });
  // The shoulder everybody could reach
  m.surface(12, 8, (u, v) => rock(1.006)(-0.16 + u * 0.26, 0.2 + v * 0.22), M.gloss(0x5e584e, { rough: 0.34 }), { leaf: true });
  // A little moss that Bashir swears he did not put there
  m.surface(8, 5, (u, v) => rock(1.008)(0.54 + u * 0.13, 0.3 + v * 0.12), M.cloth(0x3c4628), { leaf: true });
  m.box(0.96, 0.36, 0.03, BRASS, { at: [0, 0.1, 1.42], bevel: 0.008 }).print(plate, 0.9, 0.32, { at: [0, 0.28, 1.437] });
  m.solid(2.9, 1.5, 2.5);
});

const lockName = print('main-lock', 760, 220, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  text(g, 'Main lock', w / 2, 98, 104, '#e8ddc0', { align: 'center', font: FONT.sign, weight: 700 });
  text(g, 'Welcome aboard', w / 2, 178, 62, '#e8ddc0', { align: 'center', font: FONT.sign });
});

/** Leaf of the main lock, `r` metres, torn off its hinges: round, ribbed, dented from outside. Middle at y = 0, front to +Z. */
export const lockLeaf = prop((m, r: number = 3.4) => {
  const skin = M.paint(0xa39c88, { wear: 0.8 });
  const orange = M.paint(0xa8501f, { wear: 0.9 });
  // Something pushed from behind: the plate is domed and creased
  const dent = (x: number, y: number): number => 0.5 * Math.exp(-((x - 0.7) ** 2 + (y - 0.4) ** 2) / 1.7) + 0.3 * Math.exp(-((x + 1.1) ** 2 + (y + 0.9) ** 2) / 0.8) + Math.sin(x * 3.1 + y * 2.3) * 0.02;
  m.surface(44, 14, (u, v) => {
    const a = -u * TAU;
    const d = v * (r - 0.3);
    const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
    return [x, y, 0.16 + dent(x, y)];
  }, skin, { closeU: true, leaf: true });
  m.lathe([[r - 0.42, -0.16], [r, -0.16], [r + 0.04, -0.1], [r + 0.04, 0.2], [r - 0.06, 0.3], [r - 0.36, 0.3], [r - 0.42, 0.2]], orange, { sides: 64, rot: [90, 0, 0] });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    if (i === 4) continue;
    m.box(0.42, 0.5, 0.34, IRON, { at: [Math.cos(a) * (r + 0.02), Math.sin(a) * (r + 0.02), 0.06], rot: [0, 0, (a * 180) / Math.PI], mid: true, bevel: 0.05 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26;
    const p: V3[] = [];
    for (let k = 0; k <= 6; k++) {
      const d = 0.75 + (k / 6) * (r - 1.15);
      p.push([Math.cos(a) * d, Math.sin(a) * d, 0.22 + dent(Math.cos(a) * d, Math.sin(a) * d)]);
    }
    m.tube(p, 0.085, orange, { sides: 7 });
  }
  const mid = 0.2 + dent(0, 0);
  m.lathe([[0, 0.34], [0.3, 0.34], [0.36, 0.2], [0.62, 0.16], [0.68, 0]], IRON, { at: [0, 0, mid], rot: [90, 0, 0], sides: 28 });
  m.tube(Array.from({ length: 24 }, (_, i): V3 => [Math.cos((i / 24) * TAU) * 0.62, Math.sin((i / 24) * TAU) * 0.62, mid + 0.52]), 0.05, BRASS, { closed: true });
  for (let i = 0; i < 3; i++) m.tube([[0, 0, mid + 0.34], [Math.cos((i / 3) * TAU + 0.4) * 0.62, Math.sin((i / 3) * TAU + 0.4) * 0.62, mid + 0.52]], 0.035, BRASS);
  m.print(lockName, 3.4, 0.98, { at: [0.1, -1.72, 0.44] });
  // Hinge with a piece of the frame still in it
  for (const y of [-0.9, 0.9]) m.box(0.9, 0.42, 0.3, IRON, { at: [-r - 0.3, y, 0], rot: [0, 0, y * 14], mid: true, bevel: 0.05 });
  m.solid(r * 1.7, r * 1.6, 1, [0, -r * 0.9, 0]);
});

const deskWords = printsBy((words: string) =>
  print(`check-in-${words}`, 420, 96, (g, w, h) => {
    g.fillStyle = '#22384c';
    g.fillRect(0, 0, w, h);
    text(g, words, w / 2, 64, 48, '#e8ddc0', { align: 'center', font: FONT.sign, weight: 700, maxW: w - 24 });
  }));
const stub = print('boarding-card', 200, 90, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#d8cba4');
  text(g, 'Boarding card', 10, 26, 20, '#2a2620', { font: FONT.type, weight: 700 });
  text(g, 'One way', 10, 56, 26, '#7a2f22', { font: FONT.type, weight: 700 });
  text(g, 'Keep this half', 10, 80, 15, '#2a2620', { font: FONT.type });
});

/** Check-in desk, 1.9 m wide, front to +Z: name board on brass posts, green lamp, stamp and a fan of boarding cards */
export const checkIn = prop((m, words: string = 'Cabins A to F', lit: boolean = true) => {
  const navy = M.paint(0x2c4258, { wear: 0.6 });
  m.box(1.9, 0.98, 0.5, navy, { at: [0, 0.06, 0], bevel: 0.03 }).box(1.8, 0.06, 0.44, IRON, { bevel: 0 });
  for (let i = 0; i < 7; i++) m.box(0.2, 0.74, 0.03, M.paint(0xa39c88, { wear: 0.7 }), { at: [-0.78 + i * 0.26, 0.18, 0.255], bevel: 0.01 });
  m.box(2.04, 0.05, 0.72, M.wood(0x5a3a22, { wear: 0.7 }), { at: [0, 1.04, 0.02], bevel: 0.015 });
  for (const x of [-0.92, 0.92]) m.cyl(0.022, 1.25, BRASS, { at: [x, 1.09, -0.2] });
  m.box(2, 0.44, 0.07, navy, { at: [0, 2.2, -0.2], bevel: 0.015 });
  for (const s of [1, -1]) m.print(deskWords(words), 1.86, 0.42, { at: [0, 2.42, -0.2 + s * 0.037], rot: [0, s > 0 ? 0 : 180, 0], glow: lit ? 0.35 : 0 });
  for (let i = 0; i < 5; i++) m.print(stub, 0.16, 0.072, { at: [-0.5 + i * 0.05, 1.094 + i * 0.001, 0.16], rot: [-90, 0, i * 9 - 18] });
  m.cyl(0.03, 0.05, IRON, { at: [0.2, 1.09, 0.12] }).ball(0.026, M.wood(0x7a3a24), { at: [0.2, 1.17, 0.12] });
  m.cyl(0.07, 0.02, BRASS, { at: [0.62, 1.09, 0] }).cyl(0.012, 0.26, BRASS, { at: [0.62, 1.1, 0] });
  m.box(0.3, 0.07, 0.13, M.glow(0x3f7a4c, lit ? 0.9 : 0), { at: [0.62, 1.35, 0.02], bevel: 0.03 });
  if (lit) m.light([0.4, 1.9, 0.5], 0xffd9a0, 1.1, 4.5);
  m.solid(2, 1.1, 0.7);
});

export const samples = (): Samples => ({
  'flap board': flapBoard(8),
  'earth stone': earthStone(),
  'lock leaf': { width: 8, build: (s) => void s.put(lockLeaf(3.4), 0, 0, 0, { y: 3.3 }) },
  'check in': checkIn(),
});
