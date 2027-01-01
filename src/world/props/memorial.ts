import { type Matter, M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, text } from '../stage/prints';
import type { Samples } from './library';

/** The square of the ship and its cathedral: the names, the bell, the lamps, a clockwork sky, and a rocket by some children. */

const BRASS = M.polished(0xb08a3c, { rough: 0.3, wear: 0.35 });
const DARK = M.polished(0x6a4c22, { rough: 0.4, wear: 0.5 });
const STONE = M.stone(0x8a8474, { rough: 0.6 });
const SLATE = M.stone(0x2e3438, { rough: 0.5 });
const WALNUT = M.wood(0x4a2f1c, { rough: 0.4, wear: 0.4 });
const TAU = Math.PI * 2;

const FIRST = 'Ada Amir Ana Ben Bo Cleo Dan Dede Eli Emi Esra Fay Finn Gus Hana Ida Ines Ivo Jae Joao Kai Kofi Lea Lin Luz Mae Mila Nils Noa Noor Omar Pau Quin Rai Rosa Sami Sol Tara Tove Uma Veda Wim Yara Yusuf Zoe'.split(' ');
const LAST = 'Abara Adler Berg Bose Cruz Dahl Diaz Eke Farah Fox Gale Haas Ito Jansen Jha Kaya Khan Kim Lund Mbeki Mori Nagy Novak Okoro Park Quist Rao Reyes Roth Saar Sato Silva Tan Toth Udo Vega Wolf Xu Yilmaz Zhou'.split(' ');
const names = printsBy((k: number) =>
  print(`names-${k}`, 560, 800, (g, w, h, rnd) => {
    g.fillStyle = '#2c3236';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(${rnd() < 0.5 ? '190,200,205' : '10,12,14'},0.035)`;
      g.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 160, 1 + rnd() * 3);
    }
    for (let c = 0; c < 7; c++) {
      for (let r = 0; r < 89; r++) {
        if (r % 15 === 14) continue;
        const n = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`;
        text(g, n, 14 + c * 77, 18 + r * 8.8, 8.4, rnd() < 0.08 ? '#e8cf94' : '#a8a894', { font: FONT.serif, maxW: 72 });
      }
    }
  }));
const pimsName = print('name-pim', 260, 120, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  // A sticker in the shape of a rocket, and an arrow, in crayon, so that everybody will know
  g.fillStyle = '#d8d0b8';
  g.beginPath();
  g.ellipse(58, 60, 46, 34, -0.4, 0, TAU);
  g.fill();
  g.fillStyle = '#b8452c';
  g.beginPath();
  g.moveTo(90, 34);
  g.quadraticCurveTo(56, 34, 34, 74);
  g.lineTo(52, 86);
  g.quadraticCurveTo(90, 70, 90, 34);
  g.fill();
  g.fillStyle = '#4a80a8';
  g.beginPath();
  g.arc(66, 56, 8, 0, TAU);
  g.fill();
  text(g, 'ME', 128, 78, 58, '#d8a63c', { font: FONT.marker });
});

/** Slate with six hundred names, 2.5 m wide and 3.75 high, in a brass frame on a stone foot; back at z = 0. `pim` has his sticker on it. */
export const nameSlab = prop((m, k: number = 0, pim: boolean = false) => {
  m.box(2.7, 0.5, 0.42, STONE, { at: [0, 0, 0.21], bevel: 0.04 }).box(2.5, 3.6, 0.12, SLATE, { at: [0, 0.5, 0.08], bevel: 0.01 });
  m.print(names(k % 4), 2.36, 3.37, { at: [0, 2.3, 0.142] });
  for (const s of [-1, 1]) m.box(0.07, 3.66, 0.17, BRASS, { at: [s * 1.27, 0.5, 0.1], bevel: 0.012 });
  m.box(2.72, 0.16, 0.26, BRASS, { at: [0, 4.12, 0.13], bevel: 0.03 });
  m.tube([[0, 4.3, 0.06], [0, 4.52, 0.2], [0, 4.42, 0.5]], 0.018, BRASS, { corner: 0.1 }).box(1.5, 0.05, 0.1, BRASS, { at: [0, 4.36, 0.52], bevel: 0.012 }).box(1.4, 0.012, 0.06, M.glow(0xffdca4, 2), { at: [0, 4.35, 0.52], bevel: 0 });
  m.light([0, 3.9, 0.9], 0xffdca4, 0.9, 4.5, [0, -1, -0.4]);
  if (pim) m.print(pimsName, 0.34, 0.157, { at: [-0.62, 1.08, 0.147], rot: [0, 0, 6] });
  m.solid(2.7, 4, 0.4, [0, 0, 0.2]);
});

/** Book of the First Watch on a lectern: sixty-four signatures and a ribbon */
const book = print('watch-book', 420, 280, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#ded2b0');
  g.fillStyle = 'rgba(60,44,24,0.3)';
  g.fillRect(w / 2 - 3, 0, 6, h);
  text(g, 'The First Watch', 28, 40, 24, '#2a2620', { font: FONT.serif, weight: 700 });
  const inks = ['#23304a', '#2a2620', '#4a2a22'];
  for (let i = 0; i < 22; i++) text(g, `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`, i < 10 ? 28 : 232, (i < 10 ? 66 : 30) + (i < 10 ? i : i - 10) * 20, 17, inks[i % 3], { font: FONT.hand });
  text(g, 'PATCH', 300, 272, 26, '#8a5a1c', { font: FONT.marker });
});
export const watchBook = prop((m) => {
  m.lathe([[0.3, 0], [0.32, 0.05], [0.12, 0.14], [0.07, 0.5], [0.09, 0.95], [0.16, 1.04]], WALNUT, { sides: 20 });
  m.box(0.78, 0.05, 0.56, WALNUT, { at: [0, 1.06, 0], rot: [24, 0, 0], bevel: 0.012 }).box(0.72, 0.06, 0.48, M.leather(0x5a241e), { at: [0, 1.1, 0], rot: [24, 0, 0], bevel: 0.01 });
  m.print(book, 0.68, 0.45, { at: [0, 1.182, 0.012], rot: [-66, 0, 0] });
  m.box(0.02, 0.3, 0.004, M.cloth(0x8a2a24), { at: [0.03, 0.86, 0.27], bevel: 0 });
  m.solid(0.8, 1.3, 0.6);
});

/** Sixty-four oil lamps on five steps, one for everybody who was awake: sixty-three went out politely, one burns. 3.4 m wide. */
export const watchLamps = prop((m) => {
  const glass = M.glass(0x5a3a22, 0.32);
  let n = 0;
  for (let row = 0; row < 5; row++) {
    m.box(3.5, 0.26 * (row + 1), 0.32, STONE, { at: [0, 0, 0.5 - row * 0.32], bevel: 0.02 });
    for (let i = 0; i < 13; i++) {
      if (++n > 64) break;
      const lit = n === 33;
      const at: V3 = [-1.56 + i * 0.26, 0.26 * (row + 1), 0.5 - row * 0.32];
      m.lathe([[0.045, 0], [0.052, 0.02], [0.04, 0.05], [0.058, 0.1], [0.05, 0.16]], lit ? M.glass(0xffb050, 0.5) : glass, { at, sides: 12 });
      m.cyl(0.03, 0.02, BRASS, { at, sides: 10 });
      if (lit) m.ball(0.026, M.glow(0xffb84a, 4), { at: [at[0], at[1] + 0.09, at[2]], sides: 8 }).light([at[0], at[1] + 0.3, at[2] + 0.1], 0xffb060, 1.6, 4.5);
    }
  }
  m.solid(3.5, 1.3, 1.7);
});

/** The ship's bell on its oak frame, 3.4 m high; the bell itself is `shipBell`, so that it can swing */
export const bellFrame = prop((m) => {
  const oak = M.wood(0x4a3220, { wear: 0.6 });
  for (const s of [-1, 1]) {
    m.box(0.26, 3.2, 0.26, oak, { at: [s * 1.35, 0.2, 0], bevel: 0.025 }).box(0.36, 0.2, 1.7, oak, { at: [s * 1.35, 0, 0], bevel: 0.03 });
    for (const z of [-1, 1]) m.tube([[s * 1.35, 0.2, z * 0.7], [s * 1.35, 1.6, z * 0.08]], 0.08, oak, { sides: 4 });
  }
  m.box(3.2, 0.3, 0.32, oak, { at: [0, 3.3, 0], bevel: 0.03 });
  m.solid(3.1, 3, 1.2);
});
/** Bell, 1.5 m across the mouth, hanging from y = 0 */
export const shipBell = prop((m) => {
  m.cyl(0.09, 0.2, DARK, { at: [0, -0.2, 0] });
  m.lathe([[0.04, -0.18], [0.3, -0.24], [0.4, -0.42], [0.46, -0.8], [0.56, -1.14], [0.74, -1.36], [0.76, -1.44], [0.7, -1.44], [0.5, -1.12], [0.4, -0.8], [0.34, -0.45], [0, -0.32]].reverse() as [number, number][], M.polished(0xa07c38, { rough: 0.34, wear: 0.3 }), { sides: 44 });
});
/** Its clapper, with the rope to pull it by */
export const shipClapper = prop((m) => {
  m.cyl(0.02, 1.1, DARK, { at: [0, -1.34, 0] }).ball(0.1, DARK, { at: [0, -1.34, 0] });
  m.tube([[0, -1.4, 0], [0.04, -1.9, 0.02], [0, -2.3, 0]], 0.022, M.cloth(0x8a7a54), { sides: 6 });
});

/** Rocket the children built from everything they were allowed to have, 4.2 m high: barrels, tins, a colander, paint (hero) */
export const childrensRocket = prop((m) => {
  const red = M.paint(0xa8402a, { wear: 0.5 });
  const cream = M.paint(0xc8bc98, { wear: 0.5 });
  const blue = M.paint(0x3a6a8a, { wear: 0.5 });
  for (const [i, mat] of ([cream, red, cream] as Matter[]).entries()) {
    m.lathe([[0.62, 0], [0.7, 0.04], [0.7, 0.3], [0.73, 0.34], [0.7, 0.38], [0.7, 0.64], [0.73, 0.68], [0.7, 0.72], [0.7, 0.92], [0.64, 0.96]], mat, { at: [(i - 1) * 0.02, 0.55 + i * 0.95, 0], rot: [0, i * 40, 0], sides: 32 });
  }
  m.lathe([[0.66, 0], [0.6, 0.3], [0.42, 0.68], [0.16, 0.98], [0, 1.06]], red, { at: [0, 3.4, 0], sides: 32 });
  m.lathe([[0, 0], [0.05, 0.03], [0.02, 0.2], [0.07, 0.26], [0, 0.34]], BRASS, { at: [0, 4.42, 0], sides: 12 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 360 + 45;
    const r = (a * Math.PI) / 180;
    m.plate([[0, 0.1], [0.7, -0.5], [0.76, -0.1], [0, 1.2]], 0.05, [blue, red][i % 2], { at: [Math.sin(r) * 0.62, 0.5, Math.cos(r) * 0.62], rot: [0, a - 90, 0], bevel: 0.01 });
  }
  // Exhaust: a colander, hung with ribbons
  m.lathe([[0.34, 0.5], [0.46, 0.2], [0.44, 0.2], [0.3, 0.5]], M.steel(0x8a9092), { sides: 24 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    m.surface(1, 5, (u, v) => [Math.sin(a) * (0.3 + v * 0.16) + (u - 0.5) * 0.07, 0.26 - v * 0.24, Math.cos(a) * (0.3 + v * 0.16)], M.cloth([0xc8702a, 0xc8a03a, 0xa8402a][i % 3]), { leaf: true, sway: (_u, v) => v * 0.2 });
  }
  // Window: the lid of a pan, with a drawn pilot behind it
  m.lathe([[0.2, 0], [0.26, 0], [0.26, 0.05], [0.2, 0.05]], BRASS, { at: [0, 2.46, 0.68], rot: [90, 0, 0], sides: 28 }).cyl(0.21, 0.02, M.paper(0x8ab0c0), { at: [0, 2.46, 0.7], rot: [90, 0, 0], sides: 24 });
  m.box(0.13, 0.12, 0.02, M.paper(0xd8a63c), { at: [0, 2.4, 0.715], bevel: 0.02 });
  for (const s of [-1, 1]) m.cyl(0.018, 0.01, M.gloss(0x181a1c), { at: [s * 0.032, 2.47, 0.735], rot: [90, 0, 0], sides: 10 });
  m.print(launchDay, 0.62, 0.3, { at: [0, 1.76, 0.74], bend: 0 });
  m.solid(1.7, 4, 1.7);
});
const launchDay = print('launch-day', 260, 126, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#d8c88c');
  text(g, 'Launch:', w / 2, 40, 32, '#a8402a', { align: 'center', font: FONT.marker });
  text(g, 'after breakfast', w / 2, 80, 28, '#2a4a6a', { align: 'center', font: FONT.marker, maxW: w - 20 });
  text(g, 'Bring helmet', w / 2, 112, 20, '#2a2620', { align: 'center', font: FONT.marker });
});

// ------------------------------------------------------------------ the clockwork sky

/** Lamp and hub in the middle of the orrery, and the fixed hoop round it: `r` metres; chains go up to `up` */
export const orreryHub = prop((m, r: number = 12.4, up: number = 20) => {
  m.ball(1.35, M.glow(0xffd08a, 1.5), { sides: 40 });
  for (let i = 0; i < 8; i++) m.tube([[0, 1.5, 0], [Math.sin((i / 8) * TAU) * 1.5, 0, Math.cos((i / 8) * TAU) * 1.5], [0, -1.5, 0]], 0.035, BRASS, { corner: 1.2 });
  m.cyl(0.14, up - 1.4, BRASS, { at: [0, 1.4, 0] }).lathe([[0, -2.4], [0.1, -2.3], [0.22, -1.9], [0.12, -1.6], [0.3, -1.45], [0, -1.4]], BRASS, { sides: 20 });
  const hoop = (tilt: number, rr: number, t: number): void => void m.tube(Array.from({ length: 72 }, (_, i): V3 => {
    const a = (i / 72) * TAU;
    return [Math.cos(a) * rr, Math.sin(a) * rr * Math.sin(tilt), Math.sin(a) * rr * Math.cos(tilt)];
  }), t, BRASS, { closed: true, sides: 7 });
  hoop(0, r, 0.11);
  hoop(0, r - 0.5, 0.05);
  // Months on the outer hoop
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    m.box(0.05, i % 4 ? 0.06 : 0.16, 0.5, BRASS, { at: [Math.sin(a) * (r - 0.25), -0.03, Math.cos(a) * (r - 0.25)], rot: [0, (a * 180) / Math.PI, 0], bevel: 0 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    m.tube([[Math.sin(a) * r, 0, Math.cos(a) * r], [Math.sin(a) * 1.1, up, Math.cos(a) * 1.1]], 0.028, DARK, { sides: 5 });
  }
  m.light([0, -3.4, 0], 0xffcf90, 7, 26).light([0, 3, 0], 0xffcf90, 5, 24);
});

const WORLDS = {
  home: { r: 0.95, body: M.gloss(0x3a6a8a, { rough: 0.35 }), land: 0x5a7a42, ring: false },
  giant: { r: 1.6, body: M.gloss(0xa87a4a, { rough: 0.45 }), land: 0x8a5a34, ring: true },
  far: { r: 1.15, body: M.gloss(0x5a8a7a, { rough: 0.35 }), land: 0xb0a070, ring: false },
} as const;
/** One arm of the orrery with its world and counterweight, `r` metres from the middle, for an actor that turns */
export const orreryArm = prop((m, r: number = 8, world: keyof typeof WORLDS = 'home') => {
  const w = WORLDS[world];
  m.tube(Array.from({ length: 64 }, (_, i): V3 => [Math.cos((i / 64) * TAU) * r, 0, Math.sin((i / 64) * TAU) * r]), 0.045, BRASS, { closed: true, sides: 6 });
  m.tube([[-r * 0.42, 0, 0], [0, 0, 0], [r, 0, 0]], 0.06, BRASS, { sides: 7 }).ball(0.32, DARK, { at: [-r * 0.42, 0, 0] });
  m.lathe([[1.6, -0.08], [1.75, 0], [1.6, 0.08], [1.55, 0]], BRASS, { sides: 40 });
  m.cyl(0.05, w.r + 0.5, BRASS, { at: [r, 0, 0] });
  const y = w.r + 0.4;
  m.ball(w.r, w.body, { at: [r, y, 0], sides: 36 });
  // Continents beaten from copper and riveted on
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const b = 0.9 + ((i * 37) % 11) * 0.12;
    m.surface(6, 6, (u, v) => {
      const p = a + (u - 0.5) * (0.7 + (i % 3) * 0.3) * (1 - Math.abs(v - 0.5) * 0.9);
      const q = b + (v - 0.5) * 0.6;
      const k = w.r + 0.016;
      return [r + Math.sin(q) * Math.sin(p) * k, y + Math.cos(q) * k, Math.sin(q) * Math.cos(p) * k];
    }, M.steel(w.land, { rough: 0.4 }), { leaf: true });
  }
  if (w.ring) m.lathe([[w.r * 1.35, 0], [w.r * 2, 0], [w.r * 2, 0.03], [w.r * 1.35, 0.03]], M.polished(0xc8a870, { rough: 0.3 }), { at: [r, y, 0], rot: [18, 0, 10], sides: 56 });
  if (world === 'far') {
    // The ship, a finger long, on its wire: two thirds of the way there
    const a = -1.1;
    m.box(0.62, 0.12, 0.16, M.steel(0xa8acb0), { at: [Math.cos(a) * r, 0.36, Math.sin(a) * r], rot: [0, 30, 0], bevel: 0.05, mid: true }).cyl(0.012, 0.34, BRASS, { at: [Math.cos(a) * r, 0, Math.sin(a) * r] });
    m.ball(0.07, M.glow(0xffb040, 4, 'pulse'), { at: [Math.cos(a) * r, 0.5, Math.sin(a) * r], sides: 8 });
  }
});

/** Church bench, `len` metres, facing +Z: dark wood, a brass number, a cushion somebody forgot */
export const pew = prop((m, len: number = 2.6, seed: number = 0) => {
  for (const s of [-1, 1]) m.plate([[-0.32, 0], [0.24, 0], [0.24, 0.46], [-0.12, 0.62], [-0.2, 1.02], [-0.32, 1.02]], 0.06, WALNUT, { at: [s * (len / 2 - 0.03), 0, 0], rot: [0, -90, 0], bevel: 0.012 });
  m.box(len - 0.1, 0.05, 0.44, WALNUT, { at: [0, 0.42, 0.02], bevel: 0.012 }).box(len - 0.1, 0.46, 0.04, WALNUT, { at: [0, 0.5, -0.24], rot: [-9, 0, 0], bevel: 0.01 }).box(len, 0.05, 0.09, WALNUT, { at: [0, 0.98, -0.28], bevel: 0.015 });
  if (seed % 3 === 0) m.box(0.4, 0.07, 0.36, M.cloth([0x7a2a2a, 0x2c4a6a, 0x8a7030][seed % 9 / 3 | 0]), { at: [len * 0.2, 0.47, 0.02], bevel: 0.03 });
  m.solid(len, 0.95, 0.6);
});

export const samples = (): Samples => ({
  'name slab': nameSlab(0, true),
  'watch lamps': watchLamps(),
  'watch book': watchBook(),
  'ship bell': { width: 4, build: (s) => void s.put(bellFrame(), 0, 0).put(shipBell(), 0, 0, 0, { y: 3.3 }).put(shipClapper(), 0, 0, 0, { y: 3.3 }) },
  'childrens rocket': childrensRocket(),
  pew: pew(2.6, 0),
  orrery: { width: 26, build: (s) => void s.put(orreryHub(12.4, 6), 0, -10, 0, { y: 5 }).put(orreryArm(4.4, 'home'), 0, -10, 30, { y: 5 }).put(orreryArm(7.6, 'giant'), 0, -10, 150, { y: 5 }).put(orreryArm(10.6, 'far'), 0, -10, 260, { y: 5 }) },
});
