import * as THREE from 'three';
import { type Matter, M } from '../stage/matter';
import { Model, type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, text } from '../stage/prints';
import type { Samples } from './library';

/** Round the window well on the Bridge deck: a galaxy of folded paper, the table it was folded at, and brass to lean on. */

const BRASS = M.polished(0xa8823c, { rough: 0.3, wear: 0.4 });
const WALNUT = M.wood(0x4a2f1c, { rough: 0.4, wear: 0.5 });
const TAU = Math.PI * 2;
const dice = (seed: number) => {
  let s = (seed * 7919 + 13) >>> 0;
  return (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

/** Folded five-pointed star, 1 m across, puffed out in the middle: ten facets a side */
const FOLDED = (() => {
  const pos: number[] = [];
  const rim = (i: number): V3 => {
    const r = i % 2 ? 0.215 : 0.5;
    const a = (i / 10) * TAU;
    return [Math.sin(a) * r, Math.cos(a) * r, 0];
  };
  for (let i = 0; i < 10; i++) {
    const [a, b] = [rim(i), rim(i + 1)];
    pos.push(...a, 0, 0, -0.13, ...b, ...b, 0, 0, 0.13, ...a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
})();
const INKS: Array<[Matter, number]> = [
  [M.glow(0xe8d8b0, 0.34), 5], [M.glow(0xffc870, 0.6), 3], [M.glow(0xa8c4e4, 0.42), 3], [M.paper(0xd0c6ac), 2], [M.glow(0xe0a898, 0.34), 1],
];
const TOTAL = INKS.reduce((s, [, n]) => s + n, 0);
const star = (k: number, inks: Array<[Matter, number]>): Model => {
  let n = k % TOTAL;
  for (const [mat, share] of inks) if ((n -= share) < 0) return new Model().geo(FOLDED, mat);
  return new Model().geo(FOLDED, inks[0][0]);
};
const STARS = Array.from({ length: TOTAL }, (_, i) => star(i, INKS));
/** The same with a lamp behind them */
const SHINING = (() => {
  const lit: Array<[Matter, number]> = [[M.glow(0xffe2ae, 1.5), 5], [M.glow(0xffc870, 2.1), 3], [M.glow(0xb8d4f4, 1.7), 3], [M.glow(0xf0e0c0, 1), 2], [M.glow(0xf0a898, 1.5), 1]];
  return Array.from({ length: TOTAL }, (_, i) => star(i, lit));
})();
const THREAD = M.cloth(0x6a7078);

/** One folded star, `size` metres across, for a table or a jar */
export const foldedStar = prop((m, size: number = 0.1, k: number = 0) => {
  m.add(STARS[k % TOTAL], { at: [0, size * 0.14, 0], rot: [90, k * 40, 0], scale: size });
});

/**
 * Paper stars on threads in the shape of a spiral galaxy, for an actor that turns about its middle. `r` metres to
 * the end of the arms, `arms` of them, `n` stars in all; the middle lies at y = 0, threads run up to `up`.
 */
export const starGalaxy = prop((m, n: number = 900, r: number = 36, up: number = 16, arms: number = 2, seed: number = 1, lit: boolean = false) => {
  const rnd = dice(seed);
  const gauss = (): number => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  for (let i = 0; i < n; i++) {
    const core = i < n * 0.22;
    const t = core ? Math.pow(rnd(), 1.4) * 0.26 : 0.16 + Math.pow(rnd(), 0.8) * 0.84;
    const d = t * r;
    const arm = Math.floor(rnd() * arms) / arms;
    const a = core ? rnd() * TAU : arm * TAU + Math.log(0.12 + t) * 2.3 + gauss() * (0.52 - t * 0.2);
    const y = core ? gauss() * (3.1 - t * 6) : gauss() * 1.1 + Math.sin(a * 2 + t * 5) * 0.4;
    const p: V3 = [Math.cos(a) * d, y, Math.sin(a) * d];
    const size = (0.13 + Math.pow(rnd(), 3) * 0.3) * (core ? 1.1 : 1);
    m.add((lit ? SHINING : STARS)[Math.floor(rnd() * TOTAL)], { at: p, rot: [gauss() * 18, rnd() * 360, gauss() * 24], scale: size });
    if (i % 4 === 0) m.tube([[p[0], p[1] + size * 0.45, p[2]], [p[0], up, p[2]]], 0.004, THREAD, { sides: 3 });
  }
});

/** The lamp Ilse drew for the middle: a globe of folded paper in three brass rings, 2.6 m; hangs from y = `up` */
export const starLamp = prop((m, up: number = 6) => {
  const ring = (r: number, tilt: number, turn: number): void => {
    const pts: V3[] = Array.from({ length: 40 }, (_, i): V3 => {
      const a = (i / 40) * TAU;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      const [t, q] = [(tilt * Math.PI) / 180, (turn * Math.PI) / 180];
      const [y1, z1] = [z * Math.sin(t), z * Math.cos(t)];
      return [x * Math.cos(q) + z1 * Math.sin(q), y1, z1 * Math.cos(q) - x * Math.sin(q)];
    });
    m.tube(pts, 0.035, BRASS, { closed: true, sides: 7, segments: 40 });
  };
  ring(1.3, 12, 0);
  ring(1.18, 74, 30);
  ring(1.06, 68, 118);
  m.ball(0.62, M.glow(0xffe0a0, 5), { sides: 20 });
  // Paper round it, in panels, so that it is a lamp and not a bulb
  for (let i = 0; i < 26; i++) {
    const y = 1 - (2 * (i + 0.5)) / 26;
    const a = i * 2.39996;
    const q = Math.sqrt(1 - y * y);
    m.add(SHINING[(i * 5) % TOTAL], { at: [Math.cos(a) * q * 0.8, y * 0.8, Math.sin(a) * q * 0.8], rot: [(-Math.asin(y) * 360) / TAU, 90 - (a * 360) / TAU, i * 31], scale: 0.42 });
  }
  m.tube([[0, 1.28, 0], [0, up, 0]], 0.03, BRASS).lathe([[0.02, 0], [0.12, 0.04], [0.05, 0.16], [0.03, 0.3]], BRASS, { at: [0, 1.26, 0], sides: 14 });
  m.light([0, 0, 0], 0xffd890, 3.6, 24);
});

/** Brass hoop, `r` metres, that the threads are tied to: spokes, and wires up to y = `up` */
export const starHoop = prop((m, r: number = 12, up: number = 4) => {
  const n = Math.max(24, Math.round(r * 4));
  m.tube(Array.from({ length: n }, (_, i): V3 => [Math.cos((i / n) * TAU) * r, 0, Math.sin((i / n) * TAU) * r]), 0.05, BRASS, { closed: true, sides: 6, segments: n });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    m.tube([[Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 0.6, up, Math.sin(a) * r * 0.6]], 0.012, BRASS, { sides: 4 });
    m.ball(0.12, BRASS, { at: [Math.cos(a) * r, -0.06, Math.sin(a) * r], sides: 10 });
  }
});

/** Heap of folded stars that got out of hand, `size` metres across */
export const starHeap = prop((m, size: number = 1.2, n: number = 90, seed: number = 1) => {
  const rnd = dice(seed);
  for (let i = 0; i < n; i++) {
    const d = Math.pow(rnd(), 0.7) * size * 0.5;
    const a = rnd() * TAU;
    const h = Math.max(0.02, (1 - (d / size) * 2) * size * 0.26 * rnd());
    m.add(STARS[Math.floor(rnd() * TOTAL)], { at: [Math.cos(a) * d, h, Math.sin(a) * d], rot: [70 + rnd() * 40, rnd() * 360, 0], scale: 0.1 + rnd() * 0.08 });
  }
});

/** Shipping carton full of stars, 0.6 m, flaps open. `words` on the side. */
export const starBox = prop((m, words: string = 'STARS', seed: number = 1) => {
  const card = M.paper(0x9a7a50);
  for (const s of [-1, 1]) {
    m.box(0.62, 0.42, 0.012, card, { at: [0, 0, s * 0.24], bevel: 0 }).box(0.012, 0.42, 0.48, card, { at: [s * 0.31, 0, 0], bevel: 0 });
    m.box(0.62, 0.2, 0.01, card, { at: [0, 0.42, s * 0.25], rot: [s * 52, 0, 0], bevel: 0 });
  }
  m.box(0.6, 0.01, 0.46, card, { bevel: 0 }).print(boxWords(words), 0.4, 0.13, { at: [0, 0.2, 0.248] });
  m.box(0.6, 0.3, 0.46, M.paper(0xb8ac8a), { at: [0, 0.02, 0], bevel: 0 });
  m.add(starHeap(0.52, 34, seed), { at: [0, 0.32, 0] });
  m.solid(0.64, 0.44, 0.5);
});
const boxWords = printsBy((words: string) =>
  print(`star-box-${words}`, 256, 84, (g, w) => text(g, words, w / 2, 58, 44, '#2a2620', { align: 'center', font: FONT.marker, maxW: w - 12 })));

/** Ilse's folding table, 1.6 m: strips of paper in rows, scissors, a jar that is full, a lamp clip, the count so far */
export const starTable = prop((m) => {
  m.box(1.6, 0.04, 0.75, WALNUT, { at: [0, 0.72, 0], bevel: 0.01 });
  for (const x of [-0.72, 0.72]) for (const z of [-0.3, 0.3]) m.cyl(0.025, 0.72, WALNUT, { at: [x, 0, z], r2: 0.034, sides: 8 });
  const inks = [0xd8ccaa, 0xc89a48, 0x8fa8c4, 0xc08a7c, 0x7f9a8a];
  for (let i = 0; i < 22; i++) m.box(0.42, 0.002, 0.022, M.paper(inks[i % 5]), { at: [-0.42, 0.761 + (i % 3) * 0.002, -0.27 + i * 0.024], rot: [0, (i % 5) - 2, 0], bevel: 0 });
  m.lathe([[0.09, 0], [0.105, 0.02], [0.105, 0.24], [0.08, 0.28], [0.085, 0.31]], M.glass(0xa8c4cc, 0.25), { at: [0.3, 0.76, -0.16], sides: 18 });
  const rnd = dice(5);
  for (let i = 0; i < 26; i++) m.add(STARS[i % TOTAL], { at: [0.3 + (rnd() - 0.5) * 0.12, 0.78 + i * 0.0095, -0.16 + (rnd() - 0.5) * 0.12], rot: [rnd() * 180, rnd() * 360, 0], scale: 0.075 });
  for (const s of [-1, 1]) m.box(0.2, 0.004, 0.02, M.steel(0xa8acaa), { at: [0.02, 0.765, 0.16], rot: [0, s * 14, 0], bevel: 0 }).tube([[0.13, 0.768, 0.16 + s * 0.02], [0.17, 0.768, 0.16 + s * 0.045], [0.2, 0.768, 0.16 + s * 0.02], [0.17, 0.768, 0.16 + s * 0.006]], 0.006, M.gloss(0x8a3028), { closed: true, sides: 5 });
  for (let i = 0; i < 9; i++) m.add(foldedStar(0.09, i), { at: [0.5 + (i % 3) * 0.1, 0.76, 0.02 + Math.floor(i / 3) * 0.1] });
  m.print(tallyCard, 0.24, 0.17, { at: [0.6, 0.763, -0.22], rot: [-90, 0, 12] });
  m.solid(1.6, 0.76, 0.75);
});
const tallyCard = print('star-tally', 256, 180, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#d8ceb0');
  text(g, 'Light years so far', 16, 40, 25, '#23304a', { font: FONT.hand });
  text(g, '11', 24, 116, 76, '#23304a', { font: FONT.hand });
  text(g, '11 AND 40,212', 16, 160, 28, '#6a3a1c', { font: FONT.marker, maxW: w - 30 });
});

/** Rail round the well, `len` metres along X, 1.05 m high: turned brass posts, three bars, walnut on top. For looks: put it with `solid: false`. */
export const wellRail = prop((m, len: number = 2.4, broken: number = 0) => {
  const n = Math.max(1, Math.round(len / 1.2));
  for (let i = 0; i < n; i++) m.lathe([[0.055, 0], [0.055, 0.03], [0.022, 0.06], [0.019, 0.46], [0.03, 0.5], [0.019, 0.54], [0.018, 0.94], [0.03, 0.98], [0, 1]], BRASS, { at: [((i + 0.5) / n - 0.5) * len, 0, 0], rot: [broken * ((i * 37) % 29), 0, broken * ((i * 53) % 17)], sides: 8 });
  if (broken) {
    m.tube([[-len / 2, 0.96, 0], [0, 0.9, 0.1], [len * 0.32, 0.5, 0.5]], 0.03, WALNUT, { sides: 7 }).tube([[-len / 2, 0.5, 0], [0.1, 0.44, 0.12], [len * 0.4, 0.05, 0.6]], 0.011, BRASS, { sides: 5 });
    return;
  }
  for (const y of [0.28, 0.52, 0.75]) m.tube([[-len / 2, y, 0], [len / 2, y, 0]], 0.01, BRASS, { sides: 5 });
  m.box(len + 0.02, 0.045, 0.075, WALNUT, { at: [0, 0.98, 0], bevel: 0.014 });
});

export const samples = (): Samples => ({
  'folded star': foldedStar(0.4, 1),
  'star galaxy': starGalaxy(300, 5, 4, 2, 1),
  'star hoop': starHoop(2, 1),
  'star box': starBox(),
  'star heap': starHeap(),
  'star table': starTable(),
  'well rail': wellRail(),
  'well rail, broken': wellRail(2.4, 1),
});
