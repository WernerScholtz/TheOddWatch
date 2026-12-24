import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, text } from '../stage/prints';
import type { Samples } from './library';
import { scrapAnimal } from './scrapAnimals';

/** Eddo's band and the people who came to hear it: instruments left on their chairs, and rows of folding seats. */

const BRASS = M.polished(0xb08a3c, { rough: 0.28, wear: 0.35 });
const IRON = M.paint(0x24282a, { wear: 0.5 });
const TAU = Math.PI * 2;

const sheet = printsBy((n: number) =>
  print(`score-${n}`, 180, 240, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#ddd3b8');
    text(g, ['Slow waltz for a fast ship', 'Mags, stop smiling', 'Number 9, again', 'The long way home'][n % 4], w / 2, 24, 14, '#2a2620', { align: 'center', font: FONT.serif, weight: 700, maxW: w - 16 });
    for (let s = 0; s < 6; s++) {
      g.fillStyle = 'rgba(30,26,20,0.55)';
      for (let l = 0; l < 5; l++) g.fillRect(12, 44 + s * 32 + l * 4, w - 24, 1);
      g.fillStyle = '#1e1a14';
      for (let i = 0; i < 9; i++) {
        const x = 24 + i * 16 + rnd() * 5;
        const y = 44 + s * 32 + Math.floor(rnd() * 8) * 2;
        g.beginPath();
        g.ellipse(x, y, 3, 2.2, -0.3, 0, TAU);
        g.fill();
        g.fillRect(x + 2.4, y - 12, 1, 12);
      }
    }
  }));

/** Music stand with two sheets on it, 1.25 m; the player sits at -Z */
export const musicStand = prop((m, n: number = 0) => {
  for (let i = 0; i < 3; i++) m.tube([[0, 0.24, 0], [Math.sin((i / 3) * TAU) * 0.26, 0.01, Math.cos((i / 3) * TAU) * 0.26]], 0.009, IRON, { sides: 5 });
  m.cyl(0.011, 1, IRON, { at: [0, 0.2, 0], sides: 7 });
  m.box(0.5, 0.34, 0.012, IRON, { at: [0, 1.0, 0], rot: [24, 0, 0], bevel: 0.004 }).box(0.5, 0.02, 0.06, IRON, { at: [0, 0.99, -0.03], bevel: 0 });
  for (const s of [-1, 1]) m.print(sheet(n + (s > 0 ? 1 : 0)), 0.21, 0.28, { at: [s * 0.112, 1.16, -0.024 + 0.05], rot: [-24, 180, s * 2] });
});

/** Tuba standing on its bell, 0.95 m high */
export const tuba = prop((m) => {
  m.lathe([[0.25, 0], [0.245, 0.02], [0.17, 0.1], [0.11, 0.24], [0.085, 0.46], [0.07, 0.66]], BRASS, { sides: 28 });
  const loop: V3[] = [];
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * TAU * 1.25;
    loop.push([0.1 + Math.sin(a) * 0.19, 0.5 + Math.cos(a) * 0.27, 0.05 + i * 0.003]);
  }
  m.tube([[0, 0.6, 0], [0, 0.78, 0.02], ...loop], 0.042, BRASS, { sides: 10, r2: 0.018 });
  for (let i = 0; i < 3; i++) m.cyl(0.026, 0.26, BRASS, { at: [0.04 + i * 0.06, 0.36, 0.12], sides: 10 }).cyl(0.018, 0.02, M.ceramic(0xd8d0b8), { at: [0.04 + i * 0.06, 0.64, 0.12], sides: 10 });
  m.solid(0.5, 0.9, 0.45);
});

/** Trombone, 1.1 m long along Z, lying on whatever is at y = 0 */
export const trombone = prop((m) => {
  m.lathe([[0.012, 0], [0.018, 0.2], [0.05, 0.33], [0.105, 0.39], [0.108, 0.4]], BRASS, { at: [0, 0.11, 0.1], rot: [90, 0, 0], sides: 20 });
  m.tube([[0, 0.11, 0.12], [0, 0.11, -0.44], [0, 0.03, -0.5], [0.09, 0.03, -0.44], [0.09, 0.03, 0.56], [0.17, 0.03, 0.6], [0.17, 0.03, -0.3]], 0.009, BRASS, { sides: 7, corner: 0.04 });
  m.tube([[0.09, 0.03, 0], [0.17, 0.03, 0]], 0.006, BRASS, { sides: 5 });
});

const cap = (m: Parameters<Parameters<typeof prop>[0]>[0], at: V3): void => {
  m.cyl(0.125, 0.06, M.cloth(0x6a2428), { at, r2: 0.14, sides: 18 }).cyl(0.127, 0.02, BRASS, { at, sides: 18 });
  m.box(0.16, 0.012, 0.08, M.gloss(0x1b1c1e), { at: [at[0], at[1], at[2] + 0.14], rot: [12, 0, 0], bevel: 0.004 });
};

/** Folding wooden seat, front to +Z. `on` 0 nothing, 1 a programme, 2 a cushion, 3 a band cap, 4 folded up and leaning */
export const foldingSeat = prop((m, on: number = 0, color: number = 0x6a4a2c) => {
  const wood = M.wood(color, { wear: 0.7 });
  m.solid(0.44, 0.9, 0.44);
  if (on === 4) {
    m.box(0.42, 0.84, 0.06, wood, { rot: [-12, 0, 0], bevel: 0.01 });
    return;
  }
  for (const s of [-1, 1]) {
    m.tube([[s * 0.2, 0, 0.2], [s * 0.2, 0.86, -0.22]], 0.014, wood, { sides: 5 });
    m.tube([[s * 0.18, 0, -0.22], [s * 0.18, 0.46, 0.18]], 0.014, wood, { sides: 5 });
  }
  for (let i = 0; i < 4; i++) m.box(0.4, 0.016, 0.082, wood, { at: [0, 0.44, -0.13 + i * 0.1], bevel: 0 });
  for (const y of [0.64, 0.76]) m.box(0.42, 0.07, 0.016, wood, { at: [0, y, -0.12 - (y - 0.6) * 0.5], rot: [-26, 0, 0], bevel: 0 });
  if (on === 1) m.print(programme, 0.15, 0.21, { at: [0.03, 0.462, 0.02], rot: [-90, 0, 14] });
  if (on === 2) m.box(0.36, 0.06, 0.34, M.cloth([0x8a3a30, 0x3a5a6a, 0x8a7030][color % 3]), { at: [0, 0.456, 0.02], bevel: 0.026 });
  if (on === 3) cap(m, [0, 0.456, 0.02]);
});

const programme = print('programme', 150, 210, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#d9c9a0');
  g.strokeStyle = '#6a2428';
  g.lineWidth = 4;
  g.strokeRect(8, 8, w - 16, h - 16);
  text(g, 'The', w / 2, 46, 22, '#6a2428', { align: 'center', font: FONT.serif });
  text(g, 'Last Dance', w / 2, 82, 27, '#6a2428', { align: 'center', font: FONT.serif, weight: 700, maxW: w - 24 });
  text(g, 'until', w / 2, 112, 18, '#2a2620', { align: 'center', font: FONT.serif });
  text(g, 'the next one', w / 2, 140, 22, '#2a2620', { align: 'center', font: FONT.serif, maxW: w - 24 });
  text(g, 'Bring a cushion', w / 2, 188, 14, '#2a2620', { align: 'center', font: FONT.serif });
});

/** Conductor's box, one step high, with a brass rail, a lamp and a baton */
export const podium = prop((m) => {
  const red = M.paint(0x6a2428, { wear: 0.6 });
  m.box(1.3, 0.24, 1.1, red, { bevel: 0.02 }).box(1.2, 0.02, 1, M.cloth(0x4a4640), { at: [0, 0.24, 0], bevel: 0 });
  for (const s of [-1, 1]) m.tube([[s * 0.58, 0.24, 0.45], [s * 0.58, 1.12, 0.45], [s * 0.58, 1.12, -0.3], [s * 0.58, 0.24, -0.3]], 0.02, BRASS, { corner: 0.08 });
  m.add(musicStand(2), { at: [0, 0.24, 0.3], rot: [0, 0, 0] });
  m.tube([[0.1, 1.35, 0.26], [0.36, 1.33, 0.3]], 0.004, M.wood(0xd8ccb0), { sides: 5 });
  m.solid(1.3, 1, 1.1);
});

const seatCard = printsBy((words: string) =>
  print(`seat-card-${words}`, 220, 90, (g, w, h, rnd) => {
    paper(g, w, h, rnd, words === 'Reserved' ? '#b8bcba' : '#ddd0a8');
    text(g, words, w / 2, 58, 36, '#2a2620', { align: 'center', font: words === 'Reserved' ? FONT.type : FONT.marker, maxW: w - 18 });
  }));
/** Card for the seat of a chair: who sits here */
export const seatFor = prop((m, words: string = 'Reserved') => {
  m.print(seatCard(words), 0.24, 0.098, { at: [0, 0.052, 0], rot: [-28, 0, 0] }).print(seatCard(words), 0.24, 0.098, { at: [0, 0.052, -0.05], rot: [-28, 180, 0] });
});

const STRIPES = [M.cloth(0x7a2a2a), M.cloth(0xc0b08a)];
/** What stands still of Oona's carousel, 7 m across: the step, the engine box and the ticket nobody ever checked */
export const carouselBase = prop((m) => {
  m.lathe([[3.6, 0], [3.6, 0.1], [3.5, 0.16], [0, 0.16]], M.paint(0x2c3a34, { wear: 0.6 }), { sides: 56 });
  m.lathe([[3.61, 0.03], [3.64, 0.03], [3.64, 0.08], [3.61, 0.08]], BRASS, { sides: 56 });
  m.solid(6.6, 3, 6.6);
});

/** The part that turns: deck, mirrored drum, striped roof, bulbs, and ten of Oona's animals grown large enough to ride (hero) */
export const carousel = prop((m) => {
  const cream = M.paint(0xb8ab88, { wear: 0.4 });
  const red = M.paint(0x7a2a2a, { wear: 0.4 });
  m.lathe([[3.35, 0.2], [3.4, 0.24], [3.4, 0.3], [0, 0.3]], M.wood(0x6a4a2c, { wear: 0.5 }), { sides: 56 });
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const b = ((i + 1) / N) * TAU;
    // Drum in the middle: a mirror and a painted panel in turn
    const mid = (a + b) / 2;
    m.box(0.62, 2.6, 0.06, i % 2 ? M.polished(0xa8b4bc, { rough: 0.08 }) : red, { at: [Math.sin(mid) * 0.95, 0.5, Math.cos(mid) * 0.95], rot: [0, (mid * 180) / Math.PI, 0], bevel: 0.01 });
    m.box(0.05, 3, 0.05, BRASS, { at: [Math.sin(a) * 1, 0.3, Math.cos(a) * 1], rot: [0, (a * 180) / Math.PI, 0], bevel: 0.01 });
    // Roof, scalloped edge
    for (let k = 0; k < 2; k++) {
      const p = a + ((b - a) * k) / 2;
      const q = a + ((b - a) * (k + 1)) / 2;
      m.surface(3, 6, (u, v) => {
        const g = p + (q - p) * u;
        const r = 0.12 + v * 3.55;
        return [Math.sin(g) * r, 4.95 - Math.pow(v, 0.8) * 1.35 - Math.sin(u * Math.PI) * 0.05 * v, Math.cos(g) * r];
      }, STRIPES[k], { leaf: true });
      m.surface(4, 1, (u, v) => {
        const g = p + (q - p) * u;
        return [Math.sin(g) * 3.67, 3.6 - v * (0.22 + Math.sin(u * Math.PI) * 0.18), Math.cos(g) * 3.67];
      }, STRIPES[1 - k], { leaf: true });
      m.ball(0.05, M.glow(0xffd08a, 2.6), { at: [Math.sin(p) * 3.72, 3.66, Math.cos(p) * 3.72], sides: 8 });
    }
    // Riders
    const r = i % 2 ? 2.15 : 2.72;
    const y = 0.62 + [0.1, 0.42, 0.2, 0.5][i % 4];
    const at: V3 = [Math.sin(a) * r, y, Math.cos(a) * r];
    m.cyl(0.022, 3.3, BRASS, { at: [at[0], 0.3, at[2]], sides: 8 });
    m.add(scrapAnimal((['owl', 'duck', 'whale', 'giraffe', 'cat', 'snail', 'elephant', 'fox', 'turtle', 'horse'] as const)[i]), { at, rot: [0, (a * 180) / Math.PI + 90, 0], scale: 4.4 });
  }
  m.lathe([[3.4, 3.62], [3.7, 3.62], [3.7, 3.7], [3.4, 3.7]], cream, { sides: 56 });
  m.lathe([[0, 5.42], [0.1, 5.36], [0.14, 5.24], [0.06, 5.12], [0.16, 4.96], [0, 4.9]].reverse() as [number, number][], BRASS, { sides: 18 });
  m.light([0, 3, 0], 0xffcc88, 3.2, 8);
});

export const samples = (): Samples => ({
  'the brass': { width: 5, build: (s) => void s.put(foldingSeat(3), -1.6, 0).put(tuba(), -0.8, 0.1).put(foldingSeat(0), 0.2, 0).put(trombone(), 0.2, 0.02, 30, { y: 0.46 }).put(musicStand(0), 0.2, 0.9, 0).put(podium(), 1.8, 0) },
  carousel: { width: 8, build: (s) => void s.put(carouselBase(), 0, 0).put(carousel(), 0, 0) },
  seats: { width: 3, build: (s) => [0, 1, 2, 3, 4].forEach((k) => s.put(foldingSeat(k), k * 0.55 - 1.1, 0)) },
});
