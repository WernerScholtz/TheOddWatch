import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { print, printsBy, text } from '../stage/prints';
import { AXIS, boltRing, brass, enamelSign, helix, ring, strut } from './industryKit';
import { PAPERS, lantern } from './hillWorks';
import { willow } from './plantTrees';
import { FACE, blend, dice, hoop, knob, lacquer, pick, scroll } from './streetKit';
import type { Samples } from './library';

/**
 * Lantern hill, the people of it: where everybody was given a lantern, what is left of the carp, the boats on the lake,
 * and the great hall round all of it. The night before the launch forty thousand people walked up here.
 */

const IRON = M.cast(0x24282b, { wear: 0.55 });
const GREEN = M.paint(0x23403e, { rough: 0.45, metal: 0.2, wear: 0.5 });
const BRIGHT = M.polished(0xb08a3c, { rough: 0.28, wear: 0.4 });
const TIMBER = M.wood(0x4a3220, { wear: 0.6 });
const PALE = M.wood(0x8a6a44, { wear: 0.6 });
const PAPER = M.paper(0xc8b68c, { rough: 0.8 });

// ================================================================== the lanterns nobody has hung up yet

/** A lantern as it comes out of the box: folded flat, two rings and a hand of paper in between */
const flat = (m: Model, at: V3, r: number, color: number, tip = 0): void => {
  m.lathe([[r * 0.4, 0], [r, 0.012], [r * 1.02, 0.03], [r, 0.05], [r * 0.4, 0.062]], M.paper(blend(color, 0xc8a070, 0.45), { rough: 0.75 }), { at, sides: 18, crease: 30, rot: [tip, 0, 0] });
  m.cyl(r * 0.42, 0.075, TIMBER, { at: [at[0], at[1] - 0.006, at[2]], sides: 12, rot: [tip, 0, 0] });
};

const oneEach = print('hill-one-each', 560, 260, (g, w, h) => {
  g.fillStyle = '#5e1c16';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d9b45a';
  g.lineWidth = 6;
  g.strokeRect(12, 12, w - 24, h - 24);
  text(g, 'Lanterns. One each.', w / 2, 88, 58, '#ecd9a4', { font: FACE.didot, align: 'center', maxW: w - 60 });
  text(g, 'Please write clearly.', w / 2, 146, 38, '#ecd9a4', { font: FACE.serif, align: 'center', maxW: w - 60 });
  text(g, 'The robot is going to read it out.', w / 2, 202, 34, '#e8a070', { font: FACE.serif, align: 'center', maxW: w - 60 });
});

/** Where everybody was given one: a long table, piles of folded lanterns, a pot of pencils and a sign. 4 m wide, front +Z */
export const lanternTable = prop((m, seed: number = 1) => {
  const rnd = dice(seed);
  for (const x of [-1.8, 0, 1.8]) {
    strut(m, [x, 0, -0.34], [x, 0.8, 0.34], 0.07, PALE);
    strut(m, [x, 0, 0.34], [x, 0.8, -0.34], 0.07, PALE);
  }
  m.box(4, 0.05, 0.9, PALE, { at: [0, 0.8, 0], bevel: 0.012 }).box(3.9, 0.44, 0.02, M.cloth(0x5e1c16), { at: [0, 0.38, 0.42], bevel: 0 });
  for (let i = 0; i < 7; i++) {
    const x = -1.75 + i * 0.5;
    const n = 2 + Math.floor(rnd() * 7);
    for (let k = 0; k < n; k++) flat(m, [x + (rnd() - 0.5) * 0.04, 0.85 + k * 0.064, -0.12 + (rnd() - 0.5) * 0.05], 0.21, pick(PAPERS, rnd()));
  }
  // Pencils, all of them on strings, and labels for the names
  m.lathe([[0.06, 0], [0.07, 0.02], [0.065, 0.14], [0.055, 0.14], [0.055, 0.02], [0, 0.02]], M.ceramic(0x7a8a8c), { at: [1.72, 0.85, 0.24], sides: 14 });
  for (let i = 0; i < 6; i++) m.tube([[1.72, 0.88, 0.24], [1.72 + Math.cos(i) * 0.07, 1.09, 0.24 + Math.sin(i) * 0.07]], 0.006, M.wood([0xb08a30, 0x8a2f22, 0x2c5a5a][i % 3]), { sides: 5 });
  for (let i = 0; i < 9; i++) m.box(0.1, 0.004, 0.06, PAPER, { at: [0.6 + rnd() * 0.95, 0.852 + i * 0.001, 0.2 + rnd() * 0.16], rot: [0, rnd() * 180, 0], bevel: 0 });
  // Two that were put together to show how it is done
  lantern(m, [-1.4, 1.62, 0.26], 0.2, PAPERS[3], 0, { drop: 0, tassel: false });
  for (const x of [-1.96, 1.96]) m.box(0.07, 3.2, 0.07, TIMBER, { at: [x, 0, -0.4], bevel: 0.01 });
  m.box(3.1, 1.44 * 0.62, 0.05, TIMBER, { at: [0, 1.78, -0.4], bevel: 0.015 }).print(oneEach, 1.86, 0.864, { at: [0, 2.23, -0.37] });
  m.box(4.1, 0.08, 0.09, TIMBER, { at: [0, 3.18, -0.4], bevel: 0.01 });
  for (let i = 0; i < 5; i++) lantern(m, [-1.6 + i * 0.8, 3.18, -0.4], 0.13 + 0.03 * (i % 2), PAPERS[(i * 3) % 10], i % 3, { drop: 0.08, tassel: false });
  m.lantern([0, 2.4, 0.5], 3, 9).solid(4, 0.95, 0.9).solid(4, 2.6, 0.12, [0, 0, -0.4]);
});

const stencilled = print('hill-crate', 240, 120, (g, w) => {
  text(g, 'Lanterns 200', w / 2, 52, 40, '#2a1c10', { font: FACE.type, align: 'center', maxW: w - 20 });
  text(g, 'keep dry', w / 2, 92, 26, '#2a1c10', { font: FACE.type, align: 'center', maxW: w - 20 });
});

/** A crate of them. `open`: what is in it can be seen. */
export const lanternCrate = prop((m, open: boolean = true, seed: number = 1) => {
  const rnd = dice(seed);
  const [w, h, d] = [1.1, 0.66, 0.8];
  for (const y of [0.02, 0.24, 0.46]) {
    for (const s of [-1, 1]) m.box(w, 0.18, 0.025, PALE, { at: [0, y, s * (d / 2)], bevel: 0.005 }).box(0.025, 0.18, d, PALE, { at: [s * (w / 2), y, 0], bevel: 0.005 });
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.06, h, 0.06, TIMBER, { at: [x * (w / 2 - 0.04), 0, z * (d / 2 - 0.04)], bevel: 0.008 });
  m.print(stencilled, 0.7, 0.35, { at: [0, 0.33, d / 2 + 0.014] });
  if (open) {
    m.box(w - 0.06, 0.02, d - 0.06, M.wood(0x2a1c12), { at: [0, 0.36, 0], bevel: 0 });
    for (let i = 0; i < 10; i++) flat(m, [-0.4 + (i % 5) * 0.2, 0.42 + rnd() * 0.05, i < 5 ? -0.18 : 0.18], 0.16, pick(PAPERS, rnd()), 72 + rnd() * 20);
    m.box(w, 0.03, d, PALE, { at: [w * 0.72, 0.28, 0.1], rot: [0, 8, -66], bevel: 0.006 });
  } else m.box(w + 0.03, 0.03, d + 0.03, PALE, { at: [0, h, 0], bevel: 0.006 });
  m.solid(w, h, d);
});

/** A willow with a lantern on every branch that would hold one, and names on all of them. About 7 m high */
export const lanternTree = prop((m, h: number = 7, seed: number = 1) => {
  const rnd = dice(seed * 7);
  m.add(willow(h, seed));
  m.lathe([[1.9, 0], [2, 0.06], [2, 0.42], [1.86, 0.5], [1.66, 0.5], [1.62, 0.3], [0, 0.34]], M.stone(0x837a68, { rough: 0.8 }), { sides: 22 });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = 0.8 + rnd() * h * 0.36;
    const y = h * (0.74 - 0.05 * r) - rnd() * h * 0.24;
    lantern(m, [Math.cos(a) * r, y, Math.sin(a) * r], 0.13 + rnd() * 0.12, pick(PAPERS, rnd()), i % 5, { drop: 0.2 + rnd() * 0.5, tassel: false });
  }
  for (let i = 0; i < 5; i++) m.lantern([Math.cos(i * 1.26) * h * 0.24, h * 0.42, Math.sin(i * 1.26) * h * 0.24], 3.2, 10);
  m.solid(3.6, 0.5, 3.6).solid(0.9, 4, 0.9);
});

const rounds = print('hill-rounds', 520, 420, (g, w, h) => {
  g.fillStyle = '#23302c';
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.93;
  const line = (s: string, y: number, size = 34, color = '#e6e0cc'): unknown => text(g, s, 30, y, size, color, { font: FACE.hand, align: 'left', maxW: w - 60 });
  line('Lanterns', 52, 46);
  line('Round one: 40,000. 109 years.', 108);
  line('Round two: 33,011', 154);
  line('Tonight: 33,012, "Ada Lindqvist"', 200, 34, '#f0c070');
  line('Read loudly. She was at the back.', 246, 28);
  line('Matches left: 6,988', 306);
  line('Needed: 6,988', 346);
  line('Do NOT sneeze.', 392, 34, '#e89070');
  g.globalAlpha = 1;
});

/** Where Patch keeps the count of his lanterns: a slate, a heap of burnt matches, and a small box with the rest of them. Back at z = 0 */
export const lampCorner = prop((m) => {
  const rnd = dice(11);
  m.box(1.5, 1.24, 0.05, TIMBER, { at: [0, 1.05, 0.03], bevel: 0.015 }).print(rounds, 1.38, 1.115, { at: [0, 1.67, 0.062] });
  m.lathe([[1.1, 0], [0.9, 0.12], [0.6, 0.36], [0.3, 0.56], [0, 0.64]], M.wood(0x1c1612, { rough: 1 }), { at: [-1.7, 0, 0.85], sides: 18 });
  for (let i = 0; i < 260; i++) {
    const a = rnd() * 7;
    const r = Math.sqrt(rnd()) * 1.12;
    const y = 0.66 * Math.max(0, 1 - r) ** 0.9 + 0.02;
    const [x, z] = [-1.7 + Math.cos(a) * r, 0.85 + Math.sin(a) * r];
    const b = rnd() * 7;
    m.tube([[x, y, z], [x + Math.cos(b) * 0.11, y + 0.02 + rnd() * 0.03, z + Math.sin(b) * 0.11]], 0.0055, i % 5 ? M.wood(0x9a7a50) : M.wood(0x2a211a), { sides: 4 });
  }
  m.box(0.5, 0.42, 0.4, M.paint(0x7a2f28, { wear: 0.5 }), { at: [0.9, 0, 0.3], bevel: 0.02 }).box(0.24, 0.05, 0.14, M.paper(0xb08a50), { at: [0.86, 0.42, 0.3], rot: [0, 20, 0], bevel: 0.004 });
  lantern(m, [0.96, 0.98, 0.34], 0.17, PAPERS[1], 0, { drop: 0, tassel: false });
  m.light([0.96, 0.9, 0.7], 0xffb060, 1.5, 6).solid(0.5, 0.42, 0.4, [0.9, 0, 0.3]).solid(1.6, 0.4, 1.6, [-1.7, 0, 0.85]);
});

// ================================================================== the matter of the carp

const heronDrawn = (g: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string): void => {
  g.strokeStyle = ink;
  g.lineWidth = s * 0.05;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - s * 0.1, y);
  g.lineTo(x - s * 0.06, y - s * 0.4);
  g.moveTo(x + s * 0.06, y);
  g.lineTo(x + s * 0.02, y - s * 0.4);
  g.moveTo(x - s * 0.3, y - s * 0.36);
  g.quadraticCurveTo(x, y - s * 0.72, x + s * 0.14, y - s * 0.5);
  g.quadraticCurveTo(x, y - s * 0.32, x - s * 0.3, y - s * 0.36);
  g.moveTo(x + s * 0.12, y - s * 0.52);
  g.bezierCurveTo(x + s * 0.36, y - s * 0.66, x - s * 0.02, y - s * 0.9, x + s * 0.2, y - s);
  g.lineTo(x + s * 0.52, y - s * 0.93);
  g.stroke();
};
const carpLog = print('hill-carp-log', 460, 560, (g, w, h) => {
  g.fillStyle = '#26302d';
  g.fillRect(0, 0, w, h);
  const say = (s: string, y: number, color = '#e4dec8', size = 30): unknown => text(g, s, 28, y, size, color, { font: FACE.hand, align: 'left', maxW: w - 50 });
  say('Carp', 48, '#f0dca0', 46);
  say('Year 12: 400', 96);
  say('Year 40: 388. Fine.', 134);
  say('Year 90: 214. Odd.', 172);
  say('Year 150: 96. Suspect heron.', 210);
  say('Year 199: 31. Heron.', 248);
  say('Year 212: 11', 286);
  say('11 9', 322);
  g.strokeStyle = '#e4dec8';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(26, 312);
  g.lineTo(58, 312);
  g.stroke();
  say('Solaris says there are no', 366, '#c8d0c4', 26);
  say('herons aboard. Solaris has', 396, '#c8d0c4', 26);
  say('not counted the carp.', 426, '#c8d0c4', 26);
  heronDrawn(g, 330, 536, 110, '#f0b080');
  say('Him.', 516, '#f0b080', 34);
});
const noFeeding = print('hill-no-feeding', 420, 300, (g, w, h) => {
  g.fillStyle = '#d8cda8';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1d4646';
  g.lineWidth = 10;
  g.strokeRect(9, 9, w - 18, h - 18);
  heronDrawn(g, 96, 250, 190, '#1d4646');
  text(g, 'Please do', 280, 92, 40, '#1d4646', { font: FACE.didot, align: 'center' });
  text(g, 'not feed', 280, 142, 40, '#1d4646', { font: FACE.didot, align: 'center' });
  text(g, 'the heron', 280, 192, 40, '#8a2f22', { font: FACE.didot, align: 'center' });
  text(g, 'It is big enough. Patch', 276, 252, 20, '#4a4436', { font: FACE.hand, align: 'center' });
});

/** Enamel sign on a post. It hangs on something else later. */
export const heronSign = prop((m, post: boolean = true) => {
  if (post) m.tube([[0, 0, 0], [0, 2, 0]], 0.04, IRON, { sides: 8 }).lathe([[0.16, 0], [0.14, 0.06], [0.06, 0.12]], IRON, { sides: 12 });
  enamelSign(m, noFeeding, 0.98, 0.7, { at: [0, 1.62, 0.05] });
});

/** The stool from which the carp are counted: slate, bucket, a net that has never caught anything */
export const carpPost = prop((m) => {
  m.box(0.98, 1.18, 0.04, TIMBER, { at: [0, 0.72, -0.05], bevel: 0.012, rot: [-6, 0, 0] }).print(carpLog, 0.88, 1.07, { at: [0, 1.31, -0.05], rot: [-6, 0, 0] });
  for (const x of [-0.42, 0.42]) strut(m, [x, 0, 0.12], [x * 0.9, 1.95, -0.12], 0.05, TIMBER);
  strut(m, [0, 0, -0.62], [0, 1.6, -0.12], 0.05, TIMBER);
  const [x, z] = [1.2, 0.3];
  m.cyl(0.2, 0.05, PALE, { at: [x, 0.44, z], sides: 18 });
  for (let i = 0; i < 3; i++) m.tube([[x + Math.cos(i * 2.1) * 0.22, 0, z + Math.sin(i * 2.1) * 0.22], [x + Math.cos(i * 2.1) * 0.1, 0.44, z + Math.sin(i * 2.1) * 0.1]], 0.02, PALE, { sides: 6 });
  m.lathe([[0.13, 0], [0.18, 0.3], [0.19, 0.31], [0.17, 0.3], [0.125, 0.03], [0, 0.03]], M.steel(0x7f8a8c, { wear: 0.6 }), { at: [x + 0.55, 0, z + 0.1], sides: 18 });
  m.tube([[x + 0.38, 0.3, z + 0.1], [x + 0.55, 0.5, z + 0.1], [x + 0.72, 0.3, z + 0.1]], 0.008, IRON, { sides: 5, segments: 10 });
  m.tube([[-0.9, 0, 0], [-1.1, 2.3, -0.2]], 0.018, PALE, { sides: 7 });
  ring(m, 0.22, 0.012, IRON, { at: [-1.12, 2.5, -0.22], rot: [90, 0, 0], sides: 18 });
  m.lathe([[0.22, 0], [0.17, -0.2], [0.05, -0.4], [0, -0.42]], M.cloth(0x8a9a90), { at: [-1.12, 2.5, -0.22], rot: [70, 0, 0], sides: 12 });
  m.solid(1, 1.9, 0.3).solid(0.4, 0.5, 0.4, [x, 0, z]);
});

/** One carp as they are flown on the day of the launch: a wind sock with an opinion. Its mouth at the origin, its tail towards +X */
const carp = (m: Model, at: V3, len: number, color: number, seed: number): void => {
  const pale = M.cloth(0xc8bc9c);
  const skin = M.cloth(color);
  const r = len * 0.12;
  const wave = (u: number): number => Math.sin(u * 5 + seed * 1.7) * len * 0.05 * u;
  const droop = (u: number): number => -len * 0.16 * u * u + Math.sin(u * 4 + seed) * len * 0.03 * u;
  const at1 = (u: number, a: number): V3 => {
    const k = u < 0.12 ? 0.8 + u * 1.7 : u < 0.8 ? 1 - 0.62 * ((u - 0.12) / 0.68) ** 1.4 : 0.38 + (u - 0.8) * 3.4;
    const thin = u > 0.8 ? 1 - (u - 0.8) * 4.4 : 1;
    return [at[0] + u * len, at[1] + droop(u) + Math.sin(a) * r * k, at[2] + wave(u) + Math.cos(a) * r * k * Math.max(0.12, thin)];
  };
  m.surface(18, 30, (u, v) => at1(v, -u * Math.PI * 2), skin, { closeU: true });
  // Belly, scales in rows, eyes
  m.surface(8, 20, (u, v) => { const p = at1(0.02 + v * 0.7, -Math.PI / 2 + (0.5 - u) * 1.5); return [p[0], p[1] - 0.012, p[2]]; }, pale);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const u = 0.26 + j * 0.085;
    const a = (s > 0 ? 0 : Math.PI) + (i - 1.6) * 0.33 * s + (j % 2) * 0.16;
    const p = at1(u, a);
    m.ball(r * 0.17, i % 2 ? pale : M.cloth(blend(color, 0xe0c890, 0.35)), { at: [p[0], p[1], p[2] - s * r * 0.09], sides: 7 });
  }
  for (const s of [-1, 1]) {
    const p = at1(0.1, s > 0 ? 0.35 : Math.PI - 0.35);
    m.cyl(r * 0.3, 0.02, pale, { at: [p[0], p[1], p[2] - (s < 0 ? 0 : 0.01)], rot: s > 0 ? AXIS.z : AXIS['-z'], sides: 14 }).cyl(r * 0.16, 0.034, M.cloth(0x14100c), { at: [p[0], p[1], p[2]], rot: s > 0 ? AXIS.z : AXIS['-z'], sides: 12 });
    const q = at1(0.3, s > 0 ? -0.6 : Math.PI + 0.6);
    m.surface(4, 4, (a, b) => [q[0] + b * r * 1.3 + a * r * 0.7, q[1] - b * r * 0.8, q[2] + s * b * r * 0.7], M.cloth(blend(color, 0x201008, 0.25)));
  }
  hoop(m, r * 0.82, 0.014, BRIGHT, { at, rot: [0, 90, 0], n: 18 });
};

/** Pole with carp on it, one for each of a family: the longest at the top */
export const carpPole = prop((m, h: number = 8, colors: number[] = [0x1c1c22, 0x8a2a1c, 0x24507a], seed: number = 1) => {
  m.lathe([[0.32, 0], [0.32, 0.14], [0.16, 0.3], [0.09, 0.5]], M.stone(0x837a68), { sides: 14 }).tube([[0, 0.3, 0], [0, h, 0]], 0.055, M.paint(0xb9a880, { wear: 0.5 }), { sides: 9, r2: 0.03 });
  // A wheel of gilt arrows at the top turned once
  m.lathe([[0, 0], [0.13, 0.08], [0.15, 0.17], [0.1, 0.27], [0, 0.3]], BRIGHT, { at: [0, h, 0], sides: 14 });
  for (let i = 0; i < 8; i++) m.box(0.03, 0.42, 0.012, BRIGHT, { at: [Math.cos((i * Math.PI) / 4) * 0.12, h - 0.16 + Math.sin((i * Math.PI) / 4) * 0.12, 0], rot: [0, 0, i * 45 - 90], bevel: 0 });
  let y = h - 0.7;
  colors.forEach((c, i) => {
    const len = 3.6 - i * 0.62;
    m.tube([[0, y, 0], [0.34, y, 0]], 0.012, IRON, { sides: 4 });
    carp(m, [0.36, y, 0], len, c, seed + i);
    y -= len * 0.3 + 0.35;
  });
  m.solid(0.5, 3, 0.5);
});

// ================================================================== boats

/** A hull about y = 0, the bow towards +X, with a floor or deck at `floor` that reaches the planking all round */
const hull = (m: Model, L: number, W: number, H: number, floor: number, paint: ReturnType<typeof M.paint>, trim: ReturnType<typeof M.paint>, blunt = 0.5): void => {
  const half = (t: number): number => (W / 2) * Math.pow(Math.max(0, 1 - Math.abs(t) ** (t < 0 ? 3.6 : 2.1)), blunt) + 0.02;
  const sheer = (t: number): number => H * (0.82 + 0.22 * t * t);
  const deep = (t: number): number => (H + 0.35) * (1 - 0.24 * t ** 4);
  const skin = (u: number, v: number): V3 => {
    const t = u * 2 - 1;
    const a = (v - 0.5) * Math.PI;
    return [-(t * L) / 2, sheer(t) - Math.cos(a) ** 0.7 * deep(t), Math.sin(a) * half(t)];
  };
  // A surface is seen from one side only: the planking outside and the lining inside are one each
  m.surface(30, 12, (u, v) => skin(u, 1 - v), paint).surface(30, 12, skin, paint);
  m.surface(30, 2, (u, v) => {
    const t = u * 2 - 1;
    const c = Math.min(1, (sheer(t) - floor) / deep(t)) ** (1 / 0.7);
    return [-(t * L) / 2, floor, (v * 2 - 1) * Math.sqrt(1 - c * c) * half(t)];
  }, PALE);
  for (const s of [-1, 1]) m.tube(Array.from({ length: 15 }, (_, i): V3 => { const t = (i / 14) * 2 - 1; return [(t * L) / 2, sheer(t), s * half(t)]; }), 0.05, trim, { sides: 7, segments: 30 });
};

/** Pedal boat in the shape of a swan, for two. It floats: its waterline is y = 0, its breast towards +X */
export const swanBoat = prop((m, tint: number = 0xc8c0ac, seed: number = 1) => {
  const white = M.gloss(tint, { rough: 0.4, wear: 0.5 });
  const red = M.gloss(0x8a3a1c, { rough: 0.4 });
  hull(m, 2.6, 1.5, 0.42, 0.16, white, M.gloss(0x5e1c16), 0.6);
  // Wings along both sides: one full surface with an edge of feathers, raised at the back
  for (const s of [-1, 1]) {
    const wing = (u: number, v: number): V3 => {
      const feather = 0.07 * Math.abs(Math.sin(u * Math.PI * 6)) * v;
      const top = 0.5 + 0.5 * u ** 1.4;
      const k = s > 0 ? u : 1 - u;
      const h = s > 0 ? top : 0.5 + 0.5 * k ** 1.4;
      return [0.86 - k * 1.9 - v * 0.24 * k, 0.3 + (h - 0.3) * v + feather, s * (0.7 + Math.sin(v * 2.5) * 0.14 - 0.12 * k * k)];
    };
    m.surface(26, 10, wing, white).surface(26, 10, (u, v) => wing(1 - u, v), white);
  }
  m.tube([[1, 0.3, 0], [1.42, 0.66, 0], [1.28, 1.24, 0], [1.02, 1.66, 0], [1.2, 2, 0], [1.42, 1.94, 0]], 0.17, white, { sides: 12, segments: 30, r2: 0.12 });
  m.ball(0.2, white, { at: [1.32, 1.96, 0], sides: 14 }).lathe([[0.1, 0], [0.085, 0.12], [0.03, 0.3], [0, 0.31]], red, { at: [1.46, 1.94, 0], rot: [0, 0, -104], sides: 10 });
  for (const s of [-1, 1]) m.ball(0.032, M.gloss(0x0c0c10), { at: [1.4, 2.01, s * 0.155], sides: 8 });
  m.box(0.46, 0.08, 1.02, M.leather(0x5a2c1c), { at: [-0.34, 0.42, 0], bevel: 0.03 }).box(0.08, 0.5, 1.02, M.leather(0x5a2c1c), { at: [-0.6, 0.46, 0], rot: [0, 0, 10], bevel: 0.03 });
  if (seed % 2) lantern(m, [-1.1, 1.3, 0], 0.18, PAPERS[seed % 10], 0);
});

/** The ferry of the lake, 9 m. Waterline y = 0, bow towards +X. */
export const ferry = prop((m) => {
  const paint = M.paint(0x1f4040, { rough: 0.4, wear: 0.5 });
  const cream = M.paint(0xb5a684, { rough: 0.45, wear: 0.5 });
  const red = M.gloss(0x5e1c16, { rough: 0.35 });
  hull(m, 9.4, 3.2, 1, 0.8, paint, red, 0.55);
  m.box(4.4, 0.7, 1.9, cream, { at: [-0.5, 0.8, 0], bevel: 0.03 });
  for (let i = 0; i < 6; i++) {
    const x = -2.55 + i * 0.82;
    m.box(0.09, 1.25, 1.9, cream, { at: [x, 1.5, 0], bevel: 0.015 });
    if (i < 5) for (const s of [-1, 1]) m.box(0.7, 0.92, 0.03, M.glow(0xffb866, 0.85), { at: [x + 0.41, 1.62, s * 0.92], bevel: 0 }).box(0.04, 0.92, 0.05, cream, { at: [x + 0.41, 1.62, s * 0.93], bevel: 0 });
  }
  m.box(5, 0.1, 2.4, red, { at: [-0.5, 2.72, 0], bevel: 0.03 }).box(1.1, 0.95, 1.2, cream, { at: [1, 2.8, 0], bevel: 0.03 });
  for (const s of [-1, 0, 1]) m.box(0.03, 0.5, 0.32, M.glow(0xffc880, 1), { at: [1.56, 3.06, s * 0.38], bevel: 0 });
  m.box(1.4, 0.07, 1.5, red, { at: [1, 3.74, 0], bevel: 0.02 });
  m.cyl(0.26, 1.5, red, { at: [-1.1, 2.8, 0], sides: 18, r2: 0.3 }).cyl(0.31, 0.26, M.paint(0x14181a), { at: [-1.1, 4.1, 0], sides: 18 }).cyl(0.29, 0.1, BRIGHT, { at: [-1.1, 3.6, 0], sides: 18 });
  // Paddle boxes with a name on them, a rail, a line of lanterns from stem to stern
  for (const s of [-1, 1]) {
    m.cyl(0.95, 0.34, cream, { at: [-0.9, 0.62, s * 1.72], rot: s > 0 ? AXIS.z : AXIS['-z'], sides: 26 });
    m.print(ferryName, 1.4, 0.5, { at: [-0.9, 0.98, s * 2.075], rot: [0, s > 0 ? 0 : 180, 0] });
    m.tube(Array.from({ length: 9 }, (_, i): V3 => [-4 + i, 1.62, s * 1.36 * Math.sqrt(Math.max(0, 1 - Math.abs((i - 4) / 4.5) ** 3.4))]), 0.025, BRIGHT, { sides: 5, segments: 24 });
    for (let i = 0; i < 8; i++) { const z = s * 1.36 * Math.sqrt(Math.max(0, 1 - Math.abs((i - 3.5) / 4.5) ** 3.4)); m.tube([[-3.5 + i, 0.76, z], [-3.5 + i, 1.62, z]], 0.015, BRIGHT, { sides: 5 }); }
  }
  m.tube([[3.9, 0.9, 0], [3.9, 4.4, 0]], 0.04, TIMBER, { sides: 7 }).tube([[-4.1, 0.9, 0], [-4.1, 3.6, 0]], 0.04, TIMBER, { sides: 7 });
  for (let i = 0; i < 10; i++) {
    const u = (i + 0.5) / 10;
    lantern(m, [3.9 - 8 * u, 4.4 - 0.8 * u - Math.sin(u * Math.PI) * 0.35 + (u > 0.25 && u < 0.72 ? 0.5 : 0), 0], 0.15, PAPERS[i], i % 3, { drop: 0.06, tassel: false });
  }
  m.light([0, 2.4, 2.4], 0xffb866, 2.4, 9).light([0, 2.4, -2.4], 0xffb866, 2.4, 9);
});
const ferryName = print('hill-ferry', 320, 116, (g, w, h) => {
  g.fillStyle = '#b5a684';
  g.fillRect(0, 0, w, h);
  text(g, 'Second Thoughts', w / 2, 74, 42, '#5e1c16', { font: FACE.didot, align: 'center', maxW: w - 24 });
});

const boatHire = print('hill-boats', 360, 200, (g, w, h) => {
  g.fillStyle = '#1d4646';
  g.fillRect(0, 0, w, h);
  text(g, 'Boats', w / 2, 74, 62, '#e6d3a0', { font: FACE.didot, align: 'center' });
  text(g, 'half an hour, or as long as it takes', w / 2, 118, 22, '#d9ccb0', { font: FACE.serif, align: 'center', maxW: w - 30 });
  text(g, 'Number 7, please come in. Patch', w / 2, 168, 22, '#e8a070', { font: FACE.hand, align: 'center', maxW: w - 30 });
});
/** The hut of the man with the boats: 2.4 m wide, a shutter that is up, oars against the side */
export const boatHut = prop((m) => {
  const paint = lacquer(0x23403e, 0.6);
  m.box(2.4, 2.3, 1.7, M.wood(0x6a4a30, { wear: 0.7 }), { bevel: 0.03 });
  for (let i = 0; i < 9; i++) m.box(0.03, 2.3, 0.02, TIMBER, { at: [-1.08 + i * 0.27, 0, 0.855], bevel: 0 });
  m.box(1.5, 0.95, 0.06, M.wood(0x1a120c), { at: [-0.2, 1.02, 0.86], bevel: 0 }).box(1.4, 0.85, 0.03, M.glow(0xffb060, 0.4), { at: [-0.2, 1.07, 0.885], bevel: 0 });
  m.box(1.66, 0.06, 0.34, PALE, { at: [-0.2, 0.96, 1], bevel: 0.012 }).box(1.6, 0.04, 0.95, paint, { at: [-0.2, 2.16, 1.26], rot: [18, 0, 0], bevel: 0.01 });
  for (const s of [-1, 1]) m.box(2.9, 0.09, 1.2, paint, { at: [0, 2.5, s * 0.5], rot: [s * 24, 0, 0], bevel: 0.02 });
  m.box(1.3, 0.72, 0.05, TIMBER, { at: [0, 2.72, 0.95], bevel: 0.015 }).print(boatHire, 1.2, 0.667, { at: [0, 3.08, 0.98] });
  for (let i = 0; i < 3; i++) m.tube([[1.4 + i * 0.09, 0, 0.5 - i * 0.24], [1.26, 2.6, 0.4 - i * 0.24]], 0.024, PALE, { sides: 6 }).box(0.03, 0.62, 0.17, i ? PALE : M.paint(0x8a2f22), { at: [1.26, 2.2, 0.4 - i * 0.24], bevel: 0.008 });
  m.light([-0.2, 1.8, 1.7], 0xffb060, 1.8, 6).solid(2.4, 2.6, 1.7);
});

// ================================================================== the great hall round the lake

/** One rib of the hall, `h` high: riveted plate, brass at the head and the foot, a line of small lights */
export const hullRib = prop((m, h: number = 40, seed: number = 1) => {
  const steel = M.paint(0x2a3338, { metal: 0.35, rough: 0.55, wear: 0.4 });
  const dark = M.paint(0x1a2024, { metal: 0.4, rough: 0.5, wear: 0.4 });
  m.plate([[-1.2, 0], [1.2, 0], [0.86, 5], [0.7, h], [-0.7, h], [-0.86, 5]], 0.5, dark, { at: [0, 0, 0], bevel: 0.06 });
  m.plate([[-0.62, 0], [0.62, 0], [0.4, 6], [0.32, h], [-0.32, h], [-0.4, 6]], 0.5, steel, { at: [0, 0, 0.45], bevel: 0.05 });
  for (let y = 3; y < h - 1; y += 4.2) {
    m.box(1.9, 0.26, 1.06, steel, { at: [0, y, 0.5], bevel: 0.04 });
    for (const x of [-0.7, 0.7]) boltRing(m, [x, y + 0.13, 1.04], 0.07, 4, 0.03, 'z');
    if ((Math.round(y) + seed) % 2 === 0) m.box(0.12, 0.7, 0.05, M.glow(0xffc070, 1.1), { at: [0, y + 1.5, 0.98], bevel: 0 });
  }
  m.box(2.7, 1.5, 1.5, BRONZE, { at: [0, 0, 0.6], bevel: 0.1 }).box(2.2, 0.5, 1.4, BRONZE, { at: [0, h - 0.6, 0.6], bevel: 0.08 });
});
const BRONZE = M.steel(0x6a5230, { metal: 0.6, rough: 0.45, wear: 0.5 });

/** Gallery along the wall between two ribs: a floor, a rail, doors with a light over them. `w` wide, it stands `1.6` proud. */
export const hullGallery = prop((m, w: number = 8, seed: number = 1) => {
  const rnd = dice(seed);
  m.box(w, 0.22, 1.7, IRON, { at: [0, -0.22, 0.85], bevel: 0.03 }).tube([[-w / 2, 1.05, 1.62], [w / 2, 1.05, 1.62]], 0.045, BRIGHT, { sides: 7 });
  const n = Math.max(2, Math.round(w / 1.3));
  for (let i = 0; i <= n; i++) m.tube([[-w / 2 + (i * w) / n, 0, 1.62], [-w / 2 + (i * w) / n, 1.05, 1.62]], 0.025, IRON, { sides: 5 });
  m.tube([[-w / 2, 0.55, 1.62], [w / 2, 0.55, 1.62]], 0.014, IRON, { sides: 4 });
  const doors = Math.max(1, Math.round(w / 3.2));
  for (let i = 0; i < doors; i++) {
    const x = ((i + 0.5) / doors - 0.5) * w;
    m.box(1.2, 2.3, 0.12, M.paint(pick([0x5e1c16, 0x23403e, 0x24374c, 0x5a4a30], rnd()), { wear: 0.4 }), { at: [x, 0, 0.06], bevel: 0.03 });
    if (rnd() < 0.6) m.box(0.5, 0.6, 0.03, M.glow(0xffb866, 0.7, 'lantern'), { at: [x, 1.4, 0.13], bevel: 0 });
    m.box(1.4, 0.12, 0.3, BRONZE, { at: [x, 2.42, 0.14], bevel: 0.02 });
  }
  m.lantern([0, 1.8, 1.4], 2.4, 9);
});

const farewell = printsBy<number>((k) => print(`hill-banner-${k}`, 300, 980, (g, w, h, rnd) => {
  const [ground, ink, a, b] = ([['#5e1c16', '#e6c880', 'See you', 'at the other end'], ['#1d4646', '#e6d3a0', 'Good night', 'forty thousand'], ['#7a5a24', '#f0e0b8', 'Mind', 'the robot']] as const)[k % 3];
  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = ink;
  g.lineWidth = 6;
  g.strokeRect(18, 18, w - 36, h - 36);
  // A lantern, a hill, and the name of the thing
  g.fillStyle = ink;
  g.beginPath();
  g.ellipse(w / 2, 250, 78, 104, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = ground;
  for (let i = 0; i < 6; i++) g.fillRect(w / 2 - 80, 170 + i * 30, 160, 5);
  g.fillStyle = ink;
  g.fillRect(w / 2 - 34, 134, 68, 14);
  g.fillRect(w / 2 - 34, 352, 68, 14);
  g.fillRect(w / 2 - 2, 60, 4, 80);
  text(g, a, w / 2, 500, 62, ink, { font: FACE.didot, align: 'center', maxW: w - 60 });
  text(g, b, w / 2, 562, 38, ink, { font: FACE.serif, align: 'center', maxW: w - 60 });
  g.beginPath();
  g.moveTo(40, 860);
  g.quadraticCurveTo(150, 640, 262, 860);
  g.fill();
  for (let i = 0; i < 40; i++) g.fillRect(50 + rnd() * 200, 610 + rnd() * 130, 5, 7);
  text(g, 'Lantern hill', w / 2, 920, 34, ink, { font: FACE.serif, align: 'center' });
}));
/** A long cloth down a wall, `h` high, slack in the middle. Hangs from y = 0. */
export const hullBanner = prop((m, k: number = 0, h: number = 18) => {
  const w = h * 0.306;
  m.tube([[-w / 2 - 0.4, 0, 0.5], [w / 2 + 0.4, 0, 0.5]], 0.08, BRIGHT, { sides: 9 });
  for (const s of [-1, 1]) knob(m, 0.2, BRIGHT, [s * (w / 2 + 0.45), 0, 0.5]);
  m.surface(10, 16, (u, v) => [(u - 0.5) * w * (1 - 0.03 * Math.sin(v * 3)), -v * h, 0.42 + Math.sin(u * 9 + v * 3 + k) * 0.13 * v], M.cloth([0x3a120e, 0x123030, 0x4a3616][k % 3]));
  m.print(farewell(k), w * 0.98, h * 0.98, { at: [0, -h / 2, 0.62] });
});

/** One arch of the hall over the trams, `span` wide and `h` high at the crown, its feet on the deck */
export const shedArch = prop((m, span: number = 40, h: number = 12, seed: number = 1) => {
  const R = span / 2;
  const at = (k: number, d: number): V3 => {
    const a = Math.PI * k;
    return [-Math.cos(a) * (R - d), 0.6 + Math.sin(a) ** 0.72 * (h - 0.6 - d), 0];
  };
  const n = 26;
  m.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n, 0)), 0.16, GREEN, { sides: 8, segments: n * 2 });
  m.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n, 1)), 0.1, GREEN, { sides: 7, segments: n * 2 });
  for (let i = 0; i < n; i++) {
    m.tube([at(i / n, 0), at((i + 0.5) / n, 1)], 0.045, GREEN, { sides: 4 }).tube([at((i + 0.5) / n, 1), at((i + 1) / n, 0)], 0.045, GREEN, { sides: 4 });
  }
  for (const s of [-1, 1]) {
    m.lathe([[0.62, 0], [0.62, 0.2], [0.44, 0.36], [0.32, 0.6], [0.28, 1.6]], IRON, { at: [s * (R - 0.4), 0, 0], sides: 14 });
    scroll(m, 0.7, 0.05, GREEN, { at: [s * (R - 1.6), h * 0.42, 0], turns: 1.4, flip: s > 0 });
  }
  for (const k of [0.24, 0.5, 0.76]) {
    const p = at(k, 1);
    const drop = k === 0.5 ? 3 : 1.7;
    m.tube([p, [p[0], p[1] - drop, 0]], 0.02, IRON, { sides: 4 });
    m.lathe([[0.62, 0], [0.6, 0.05], [0.3, 0.26], [0.1, 0.36], [0, 0.4]], M.gloss(0x23403e), { at: [p[0], p[1] - drop, 0], sides: 22 }).ball(0.16, M.glow(0xffd9a0, 2.6), { at: [p[0], p[1] - drop, 0], sides: 12 });
    m.light([p[0], p[1] - drop - 0.3, 0], 0xffcf90, 5, 17);
  }
  void seed;
});

const stationSign = printsBy<string>((s) => print(`hill-station-${s}`, 720, 130, (g, w, h) => {
  g.fillStyle = '#1d4646';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d9c08a';
  g.lineWidth = 5;
  g.strokeRect(8, 8, w - 16, h - 16);
  text(g, s, w / 2, 90, 74, '#ecdcae', { font: FACE.didot, align: 'center', maxW: w - 50 });
}));
/** The name of the stop, on two posts, 5 m wide */
export const stationName = prop((m, name: string = 'Lakeside') => {
  for (const s of [-1, 1]) m.tube([[s * 2.3, 0, 0], [s * 2.3, 3.1, 0]], 0.06, IRON, { sides: 9 }), knob(m, 0.12, BRIGHT, [s * 2.3, 3.16, 0]);
  m.box(4.9, 0.98, 0.09, TIMBER, { at: [0, 1.98, 0], bevel: 0.02 });
  for (const f of [0, 180]) m.print(stationSign(name), 4.7, 0.848, { at: [0, 2.47, f ? -0.052 : 0.052], rot: [0, f, 0] });
  m.solid(4.9, 3, 0.2);
});

/** Where the wagon of the heart has stood and been worked on: two chocks, a jack, an oil can, the ring its wheels have drawn */
export const wagonStand = prop((m) => {
  for (const s of [-1, 1]) m.plate([[0, 0], [0.5, 0], [0, 0.26]], 0.24, TIMBER, { at: [s * 1.95 - 0.12, 0, 2.6], rot: [0, 90, 0], bevel: 0.01 });
  m.lathe([[0.2, 0], [0.22, 0.05], [0.1, 0.12], [0.085, 0.4], [0.05, 0.42], [0.05, 0.56], [0.1, 0.6]], M.paint(0x8a2f22, { wear: 0.6 }), { at: [2.9, 0, 1.4], sides: 14 });
  helix(m, 0.06, 0.012, 5, 0.18, brass(0.4), { at: [2.9, 0.4, 1.4] });
  m.lathe([[0.11, 0], [0.11, 0.16], [0.03, 0.24], [0.02, 0.46], [0, 0.46]], BRIGHT, { at: [3.3, 0, 1.1], sides: 14 });
});

export const samples = (): Samples => ({
  'lantern table': { width: 6, build: (s) => void s.put(lanternTable(1), 0, 0) },
  'lantern crates': { width: 4, build: (s) => void s.put(lanternCrate(true, 1), -0.8, 0).put(lanternCrate(false, 2), 1, 0) },
  'lantern tree': { width: 9, build: (s) => void s.put(lanternTree(7, 1), 0, 0) },
  'lamp corner': { width: 6, build: (s) => void s.put(lampCorner(), 0, -0.6) },
  'carp post': { width: 5, build: (s) => void s.put(carpPost(), -0.4, 0).put(heronSign(), 2, 0) },
  'carp pole': { width: 7, build: (s) => void s.put(carpPole(8), -1.4, 0) },
  'swan boat': { width: 5, build: (s) => void s.put(swanBoat(), 0, 0, 30, { y: 0.5 }) },
  ferry: { width: 12, build: (s) => void s.put(ferry(), 0, 0, 20, { y: 0.6 }) },
  'boat hut': { width: 5, build: (s) => void s.put(boatHut(), 0, 0) },
  'hull rib': { width: 4, build: (s) => void s.put(hullRib(12), 0, 0) },
  'hull gallery': { width: 10, build: (s) => void s.put(hullGallery(8, 1), 0, -0.8, 0, { y: 1 }) },
  banner: { width: 6, build: (s) => void s.put(hullBanner(0, 12), 0, 0, 0, { y: 12.2 }) },
  'shed arch': { width: 18, build: (s) => void s.put(shedArch(16, 8), 0, 0) },
  'station name': { width: 7, build: (s) => void s.put(stationName(), 0, 0) },
});
