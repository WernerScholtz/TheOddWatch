import { M, TINT } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { print, printsBy, text } from '../stage/prints';
import { AXIS, bolts, boltRing, brass, chain, gear, handWheel, helix, ring, strut, sweep } from './industryKit';
import { FACE, blend, dice, drawn, hoop, knob, lacquer, pick, scroll } from './streetKit';
import type { Samples } from './library';

/**
 * Lantern hill, the works: what moves, shuts, carries and holds the town together. The great doors, the wagon of the
 * heart, the causeway that falls, the wheel of the sluices, and the paper lanterns that hang on all of it.
 */

type V2 = [number, number];
const RAD = Math.PI / 180;

const RED = 0x5e1c16;
const CREAM = 0xb9a880;
const TEAL = 0x1d4646;
const STONE = M.stone(0x837a68, { rough: 0.8 });
const STONE_DARK = M.stone(0x5c564a, { rough: 0.85 });
const STONE_PALE = M.stone(0xa09680, { rough: 0.75 });
const IRON = M.cast(0x24282b, { wear: 0.55 });
const OLD_BRASS = brass(0.5);
const BRIGHT = M.polished(0xb08a3c, { rough: 0.28, wear: 0.4 });
const TIMBER = M.wood(0x4a3220, { wear: 0.6 });
const TIMBER_DARK = M.wood(0x2c1d13, { wear: 0.5 });

/** Papers of the lanterns: most of them the yellow of old paper, some that somebody liked better */
export const PAPERS = [0xff8420, 0xff7a1c, 0xff9434, 0xff6a18, 0xff8420, 0xf24a18, 0xffa24e, 0xff7a1c, 0xffb066, 0xe03c1c] as const;

// ================================================================== lanterns

/** One paper lantern, hanging from `at`. `shape`: 0 round, 1 tall, 2 a drum, 3 a box, 4 a flat one. Dark until it is lit. */
export function lantern(m: Model, at: V3, r: number, color: number, shape = 0, opts: { drop?: number; tassel?: boolean; power?: number } = {}): void {
  const drop = opts.drop ?? 0.12;
  const tall = [1, 1.7, 1.15, 1.25, 0.68][shape];
  const glow = M.glow(color, opts.power ?? 0.95, 'lantern');
  const [x, y0, z] = at;
  const y = y0 - drop - r * tall;
  const cap = M.wood(0x2a1c12);
  if (shape === 3) {
    m.box(r * 1.5, r * 2.3, r * 1.5, glow, { at: [x, y, z], mid: true, bevel: r * 0.06 });
    for (const s of [-1, 1]) {
      m.box(r * 1.76, r * 0.14, r * 1.76, cap, { at: [x, y + s * r * 1.2, z], mid: true, bevel: r * 0.03 });
      for (const t of [-1, 1]) m.box(r * 0.1, r * 2.36, r * 0.1, cap, { at: [x + s * r * 0.78, y, z + t * r * 0.78], mid: true, bevel: 0 });
    }
    m.box(r * 1.58, r * 0.05, r * 1.58, cap, { at: [x, y + r * 0.35, z], mid: true, bevel: 0 });
  } else {
    const ribs = shape === 4 ? 5 : 8;
    const mouth = shape === 2 ? 0.72 : 0.36;
    const profile: V2[] = [[r * mouth, -r * tall]];
    for (let k = 1; k < ribs * 2; k++) {
      const u = (k / (ribs * 2)) * 2 - 1;
      const belly = shape === 2 ? 0.72 + 0.28 * (1 - u ** 4) : Math.sqrt(Math.max(0.05, 1 - u * u));
      profile.push([Math.max(r * mouth, belly * r) * (k % 2 ? 1.02 : 0.96), u * r * tall]);
    }
    profile.push([r * mouth, r * tall]);
    m.lathe(profile, glow, { at: [x, y, z], sides: r > 0.3 ? 20 : 14, crease: 24 });
    for (const s of [-1, 1]) m.cyl(r * mouth * 1.06, r * 0.13, cap, { at: [x, y + s * r * tall - r * 0.065, z], sides: 14 });
  }
  if (drop > 0) m.tube([[x, y0, z], [x, y + r * tall, z]], Math.max(0.004, r * 0.02), IRON, { sides: 4 });
  if (opts.tassel ?? r > 0.16) {
    const y1 = y - r * tall * (shape === 3 ? 0.98 : 1);
    m.tube([[x, y1, z], [x, y1 - r * 0.5, z]], r * 0.02, M.cloth(0x8a2f22), { sides: 4 }).lathe([[r * 0.09, 0], [r * 0.05, r * 0.42], [r * 0.09, r * 0.5], [0, r * 0.56]], M.cloth(0x8a2f22), { at: [x, y1 - r * 0.95, z], sides: 8 });
  }
}

/** Light for the grid from a lantern of radius `r` hanging at `at` */
const shine = (m: Model, at: V3, r: number, k = 1): Model => m.lantern([at[0], at[1] - r * 1.4, at[2]], (1.3 + r * 3.8) * k, 5 + r * 14);

/** Wooden post with a bent arm and a lantern of its own, 3.3 m */
export const lanternPole = prop((m, h: number = 3.3, seed: number = 1, two: boolean = false) => {
  const rnd = dice(seed);
  const paint = lacquer(pick([RED, RED, 0x23302e, TEAL], rnd()), 0.6);
  m.lathe([[0.2, 0], [0.2, 0.1], [0.15, 0.16], [0.15, 0.34], [0.11, 0.4]], STONE_DARK, { sides: 8, crease: 20 });
  m.cyl(0.075, h - 0.3, paint, { at: [0, 0.3, 0], sides: 10, r2: 0.055 }).cyl(0.09, 0.07, OLD_BRASS, { at: [0, h - 0.16, 0], sides: 10 });
  knob(m, 0.06, BRIGHT, [0, h + 0.06, 0], 10);
  for (const s of two ? [-1, 1] : [1]) {
    m.tube([[0, h - 0.55, 0], [0, h - 0.3, s * 0.16], [0, h - 0.12, s * 0.42], [0, h - 0.16, s * 0.62]], 0.022, IRON, { sides: 6 });
    scroll(m, 0.09, 0.008, IRON, { at: [0, h - 0.34, s * 0.28], rot: [0, 90, 0], turns: 1.2, flip: s < 0 });
    const r = 0.24 + rnd() * 0.07;
    lantern(m, [0, h - 0.17, s * 0.6], r, pick(PAPERS, rnd()), Math.floor(rnd() * 3));
    shine(m, [0, h - 0.17, s * 0.6], r);
  }
  m.solid(0.34, h * 0.8, 0.34);
});

/** A line of lanterns `len` metres long, its ends at y = 0 along X; `near` lanterns per metre */
export const lanternLine = prop((m, len: number = 8, sag: number = 0.8, seed: number = 1, near: number = 0.9, big: number = 1) => {
  const rnd = dice(seed);
  const hang = (u: number): number => -sag * (1 - (2 * u - 1) ** 2);
  m.tube(Array.from({ length: 11 }, (_, i): V3 => [(i / 10 - 0.5) * len, hang(i / 10), 0]), 0.009, M.rubber(0x1a1c1c), { segments: 22, sides: 4 });
  const n = Math.max(2, Math.round(len * near));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.35 + rnd() * 0.3) / n;
    const r = (0.15 + rnd() * 0.12) * big;
    const at: V3 = [(u - 0.5) * len, hang(u), 0];
    lantern(m, at, r, pick(PAPERS, rnd()), Math.floor(rnd() * 5), { drop: 0.05 + rnd() * 0.12 });
    if (i % 2 === 0 || n < 5) shine(m, at, r, 1.15);
  }
});

/** A string that hangs straight down, `n` lanterns under each other, 0.62 m apart */
export const lanternDrop = prop((m, n: number = 4, seed: number = 1, r: number = 0.2) => {
  const rnd = dice(seed);
  const step = r * 2.7;
  m.tube([[0, 0, 0], [0, -step * n, 0]], 0.008, IRON, { sides: 4 });
  for (let i = 0; i < n; i++) lantern(m, [0, -i * step, 0], r * (0.9 + rnd() * 0.2), pick(PAPERS, rnd()), rnd() < 0.7 ? 0 : 4, { drop: 0.1, tassel: i === n - 1 });
  shine(m, [0, -step * n * 0.5, 0], r, 0.9 + n * 0.16);
});

/** What you get for a small deposit: a lantern standing on the ground, for whoever comes late */
export const standingLantern = prop((m, seed: number = 1) => {
  const rnd = dice(seed);
  const r = 0.17 + rnd() * 0.08;
  m.box(r * 2, 0.05, r * 2, TIMBER_DARK, { bevel: 0.01 });
  lantern(m, [0, 0.05 + r * 2.9, 0], r, pick(PAPERS, rnd()), 3, { drop: 0, tassel: false });
  m.lantern([0, 0.5, 0], 1.4, 5);
});

// ================================================================== the great doors

const half = (R: number, r: number, s: number): V2[] => {
  const out: V2[] = [];
  for (let a = 0; a <= 180; a += 9) out.push([-s * Math.sin(a * RAD) * R, Math.cos(a * RAD) * R]);
  if (r > 0) for (let a = 180; a >= 0; a -= 12) out.push([-s * Math.sin(a * RAD) * r, Math.cos(a * RAD) * r]);
  return s > 0 ? out : out.reverse();
};

/**
 * One leaf of a great door, `w` by `h` metres. Its hinge is the origin; it reaches to +X (`side` 0) or -X (1). Timber and
 * iron from the first year, half a brass sun where the two meet, and a row of small windows with lanterns behind them.
 */
export const gateLeaf = prop((m, w: number, h: number, side: number = 0) => {
  const s = side ? -1 : 1;
  const T = 0.3;
  const X = (x: number): number => s * x;
  const planks = Math.max(5, Math.round((w - 0.9) / 0.62));
  const pw = (w - 0.86) / planks;
  const top = (x: number): number => h - 0.9 + (x / w) ** 1.6 * 0.75;
  const paint = lacquer(RED, 0.75);
  for (let i = 0; i < planks; i++) {
    const x = 0.5 + (i + 0.5) * pw;
    m.box(pw - 0.012, top(x) - 0.1, T * (i % 2 ? 0.62 : 0.68), M.wood(blend(RED, 0x2a0e0a, (i * 37 % 10) / 22), { wear: 0.75, rough: 0.5 }), { at: [X(x), 0.08, 0], bevel: 0.02 });
  }
  // Frame: the two stiles, a crown that rises towards the middle, and three rails
  m.box(0.56, h - 0.72, T + 0.14, paint, { at: [X(0.28), 0.04, 0], bevel: 0.05 }).box(0.4, h - 0.12, T + 0.12, paint, { at: [X(w - 0.21), 0.04, 0], bevel: 0.05 });
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const [a, b] = [0.1 + ((w - 0.12) * i) / steps, 0.1 + ((w - 0.12) * (i + 1)) / steps];
    strut(m, [X(a), top(a), 0], [X(b + 0.02), top(b), 0], 0.5, paint, T + 0.2);
  }
  const rails = [0.36, h * 0.36, h * 0.68];
  for (const y of rails) {
    m.box(w - 0.7, 0.34, T + 0.1, paint, { at: [X(w / 2 + 0.05), y - 0.17, 0], bevel: 0.04 });
  }
  for (const z of [-1, 1]) {
    const face = z * (T / 2 + 0.05);
    // Braces that carry the free end back to the hinge
    strut(m, [X(0.62), rails[0] + 0.2, face * 0.72], [X(w - 0.5), rails[1] - 0.2, face * 0.72], 0.26, TIMBER_DARK, 0.1);
    strut(m, [X(0.62), rails[1] + 0.2, face * 0.72], [X(w - 0.5), rails[2] - 0.2, face * 0.72], 0.26, TIMBER_DARK, 0.1);
    // Strap hinges, split and curled at the end
    for (const y of rails) {
      const L = w * 0.62;
      m.plate([[0, -0.13], [L * 0.7, -0.09], [L, -0.03], [L, 0.03], [L * 0.7, 0.09], [0, 0.13]].map(([a, b]): V2 => [X(a), b])[s > 0 ? 'slice' : 'reverse'](), 0.03, IRON, { at: [0, y, face + (z > 0 ? 0.004 : -0.034)], bevel: 0.006 });
      for (const t of [-1, 1]) scroll(m, 0.16, 0.022, IRON, { at: [X(L + 0.02), y + t * 0.16, face + z * 0.016], turns: 1.1, flip: t * s < 0, from: 90 });
      bolts(m, Array.from({ length: 5 }, (_, i): V3 => [X(0.2 + (i * L) / 5.4), y, face + z * 0.03]), 0.05, z > 0 ? 'z' : '-z', OLD_BRASS, 0.035);
    }
    // Half a sun
    const sun = h * 0.52;
    const R = Math.min(1.35, w * 0.24);
    const depth = 0.035;
    const lay = (d: number): V3 => [X(w - 0.012), sun, z > 0 ? face + d : -face * -1 - d - depth];
    m.plate(half(R, 0, s), depth, OLD_BRASS, { at: lay(0.012), bevel: 0.008 });
    m.plate(half(R * 0.86, R * 0.8, s), depth, M.paint(TEAL), { at: lay(0.028), bevel: 0.004 });
    m.plate(half(R * 0.36, 0, s), depth, BRIGHT, { at: lay(0.06), bevel: 0.012 });
    for (let i = 0; i < 8; i++) {
      const a = (11 + i * 22.5) * RAD;
      const [dx, dy] = [-Math.sin(a), Math.cos(a)];
      const [r0, r1, k] = [R * 0.4, R * (i % 2 ? 0.7 : 0.78), 0.075];
      const ray: V2[] = [[s * (dx * r0 - dy * k), dy * r0 + dx * k], [s * dx * r1, dy * r1], [s * (dx * r0 + dy * k), dy * r0 - dx * k]];
      m.plate(s > 0 ? ray.reverse() : ray, depth, BRIGHT, { at: lay(0.03), bevel: 0.006 });
    }
    // Ring to knock with, the size of a car tyre
    if (z < 0) {
      m.lathe([[0.16, 0], [0.13, 0.05], [0.07, 0.12], [0, 0.14]], OLD_BRASS, { at: [X(w - R - 0.55), sun, face], rot: AXIS['-z'], sides: 16 });
      hoop(m, 0.24, 0.032, IRON, { at: [X(w - R - 0.55), sun - 0.2, face - 0.12], rot: [8, 0, 0], n: 22 });
    }
  }
  // Small windows under the crown, somebody always had a light on in there
  const panes = Math.max(3, Math.floor((w - 1.6) / 0.95));
  for (let i = 0; i < panes; i++) {
    const x = 0.95 + ((w - 1.7) * (i + 0.5)) / panes;
    const y = (rails[2] + top(x) - 0.1) / 2 + 0.1;
    m.box(0.46, 0.62, T * 0.8, M.glow(pick(PAPERS, i / panes), 1, 'lantern'), { at: [X(x), y, 0], mid: true, bevel: 0.02 });
    for (const t of [-1, 1]) {
      m.box(0.6, 0.08, T, IRON, { at: [X(x), y + t * 0.34, 0], mid: true, bevel: 0.015 }).box(0.07, 0.72, T, IRON, { at: [X(x) + t * 0.27, y, 0], mid: true, bevel: 0.015 });
    }
    m.box(0.03, 0.62, T * 0.92, IRON, { at: [X(x), y, 0], mid: true, bevel: 0 }).box(0.46, 0.03, T * 0.92, IRON, { at: [X(x), y, 0], mid: true, bevel: 0 });
  }
  // Pintles, and the wheel the free end runs on
  for (const y of [0.5, h * 0.5, h - 1.3]) m.cyl(0.17, 0.5, IRON, { at: [0, y - 0.25, 0], sides: 14 }).cyl(0.2, 0.06, OLD_BRASS, { at: [0, y - 0.03, 0], sides: 14 });
  m.cyl(0.2, 0.14, IRON, { at: [X(w - 0.7) - 0.07, 0.2, 0], rot: AXIS.x, sides: 16 });
});

const gateBoard = printsBy((words: string) =>
  drawn(`hill-gate-${words}`, 640, 96, (g, w, h, rnd) => {
    g.fillStyle = '#16302f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b08a3c';
    g.lineWidth = 4;
    g.strokeRect(9, 9, w - 18, h - 18);
    text(g, words, w / 2, h * 0.69, 56, '#d9c08a', { font: FACE.didot, align: 'center', maxW: w - 70 });
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(10,16,16,${rnd() * 0.5})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 2);
    }
  }));

/** Posts, lintel and a roof of its own over a great door `w` wide and `h` high; its foot in the middle, the front towards -Z */
export const gateFrame = prop((m, w: number, h: number, words: string = '', posts: boolean = true, leftDrop: number = 0.6, rightDrop: number = 0.6) => {
  const px = w / 2 + 0.62;
  const paint = lacquer(RED, 0.65);
  const top = h + 0.25;
  if (posts) for (const s of [-1, 1]) {
    const drop = Math.max(0.4, s < 0 ? leftDrop : rightDrop);
    // Masonry pier extends solidly down into the retaining wall or lower terrace beneath the post
    m.box(1.36, drop + 0.5, 1.56, STONE_DARK, { at: [s * px, -drop, 0], bevel: 0.06 });
    m.box(1.62, Math.min(0.6, drop + 0.3), 1.82, STONE_DARK, { at: [s * px, -drop, 0], bevel: 0.07 });
    for (let cy = -drop + 2.2; cy < -0.35; cy += 2.2) {
      m.box(1.48, 0.22, 1.68, STONE, { at: [s * px, cy, 0], bevel: 0.04 });
    }
    m.box(1.06, 0.36, 1.26, STONE, { at: [s * px, 0.5, 0], bevel: 0.05 });
    m.box(0.8, h - 0.6, 0.9, paint, { at: [s * px, 0.86, 0], bevel: 0.07 });
    for (const y of [1.3, h * 0.55, h - 0.5]) m.box(0.9, 0.16, 1, OLD_BRASS, { at: [s * px, y, 0], bevel: 0.03 });
    m.solid(1.1, h + 0.6, 1.2, [s * px, 0, 0]);
  }
  // Two beams, the upper one longer, with ends that turn up
  const L = w / 2 + 1.7;
  m.box(w + 2.6, 0.62, 0.7, paint, { at: [0, top, 0], bevel: 0.06 });
  for (const s of [-1, 1]) m.box(0.16, 0.7, 0.78, OLD_BRASS, { at: [s * (w / 2 + 1.22), top - 0.04, 0], bevel: 0.02 });
  const y1 = top + 1.35;
  const wave = (u: number): number => y1 + (u * u * u * u) * 0.85;
  m.surface(24, 1, (u, v) => [(u * 2 - 1) * L, wave(u * 2 - 1) + (v - 0.5) * 0.5, -0.36], paint);
  for (const [d, mat, lift, th] of [[0.42, paint, -0.25, 0.5], [0.95, M.ceramic(0x23403e, { rough: 0.32, wear: 0.5 }), 0.25, 0.14]] as const) {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1];
      strut(m, [a * L * (th < 0.2 ? 1.06 : 1), wave(a) + lift + th / 2, 0], [b * L * (th < 0.2 ? 1.06 : 1), wave(b) + lift + th / 2, 0], th, mat, d * 2);
    }
  }
  // Tiles along the edge of the roof
  const tiles = Math.round(L * 2.12 / 0.42);
  for (let i = 0; i <= tiles; i++) {
    const u = (i / tiles) * 2 - 1;
    for (const z of [-1, 1]) m.cyl(0.1, 0.16, M.ceramic(0x2f5450, { rough: 0.3 }), { at: [u * L * 1.055, wave(u) + 0.32, z * 0.88 - 0.08], rot: AXIS.z, sides: 8 });
  }
  for (const x of [-w * 0.3, 0, w * 0.3]) m.box(0.5, y1 - top - 0.62 + 0.4, 0.44, paint, { at: [x, top + 0.6, 0], bevel: 0.04 });
  if (words) {
    for (const z of [-1, 1]) {
      m.box(4.7, 0.86, 0.12, TIMBER_DARK, { at: [0, top + 0.98, z * 0.34], mid: true, bevel: 0.02 });
      m.print(gateBoard(words), 4.5, 0.675, { at: [0, top + 0.98, z * 0.408], rot: [0, z > 0 ? 0 : 180, 0] });
    }
  }
  // Lanterns under the beam
  const n = Math.max(4, Math.round(w / 2.3));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * (w + 0.8);
    const r = i % 2 ? 0.3 : 0.38;
    for (const z of [-0.62]) {
      m.tube([[x, top + 0.3, -0.3], [x, top + 0.36, z]], 0.02, IRON, { sides: 5 });
      lantern(m, [x, top + 0.36, z], r, PAPERS[(i * 3) % PAPERS.length], i % 2 ? 0 : 1, { drop: 0.14 });
      if (i % 2 === 0) shine(m, [x, top + 0.36, z], r, 1.3);
    }
  }
});

// ================================================================== the wagon of the heart

const heartBoard = print('hill-heart-board', 520, 120, (g, w, h) => {
  g.fillStyle = '#5e1c16';
  g.fillRect(0, 0, w, h);
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, '#e8cf8c');
  s.addColorStop(1, '#a87c34');
  g.strokeStyle = '#c9a860';
  g.lineWidth = 3;
  g.strokeRect(8, 8, w - 16, h - 16);
  text(g, 'Mind the heart', w / 2, 80, 66, '#2a0e0a', { font: FACE.script, align: 'center', maxW: w - 50 });
  text(g, 'Mind the heart', w / 2 - 2, 77, 66, '#e2c680', { font: FACE.script, align: 'center', maxW: w - 50 });
});
const paidPlate = print('hill-wagon-plate', 200, 90, (g, w, h) => {
  g.fillStyle = '#b08a3c';
  g.fillRect(0, 0, w, h);
  text(g, 'Used once. Year 0', w / 2, 38, 22, '#241a0c', { font: FACE.serif, align: 'center' });
  text(g, 'Oil me anyway. P.', w / 2, 68, 19, '#241a0c', { font: FACE.marker, align: 'center' });
});

/** Wagon that took the heart of the ship up the hill in the year the ship left, and now has to do it again. Front towards +Z, bed at 1.05 m. */
export const heartWagon = prop((m) => {
  const red = lacquer(RED, 0.5);
  const teal = lacquer(TEAL, 0.5);
  // Frame, bed and the turntable the heart stands on
  for (const s of [-1, 1]) {
    m.box(0.2, 0.32, 5.6, red, { at: [s * 1.42, 0.62, -0.1], bevel: 0.04 });
    m.box(0.024, 0.05, 5.4, OLD_BRASS, { at: [s * 1.53, 0.76, -0.1], bevel: 0 });
  }
  for (let i = 0; i < 9; i++) m.box(3.1, 0.09, 0.585, i % 2 ? TIMBER : M.wood(0x553a24, { wear: 0.6 }), { at: [0, 0.94, -2.56 + i * 0.6], bevel: 0.012 });
  m.lathe([[1.36, 0], [1.42, 0.02], [1.42, 0.05], [1.3, 0.075], [1.2, 0.02]], OLD_BRASS, { at: [0, 1.0, 0], sides: 36 });
  boltRing(m, [0, 1.05, 0], 1.36, 18, 0.03, 'y');
  // Axles, springs and mudguards
  for (const z of [-1.75, 1.75]) {
    m.cyl(0.075, 3.5, IRON, { at: [-1.75, 0.62, z], rot: AXIS.x, sides: 10 });
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) m.surface(8, 1, (u, v) => [s * 1.42 + (v - 0.5) * 0.12, 0.44 + k * 0.035 + (2 * u - 1) ** 2 * 0.16, z + (u - 0.5) * (1.3 - k * 0.24)], M.steel(0x4a4e50, { wear: 0.7 }));
      m.surface(14, 1, (u, v) => {
        const a = (18 + u * 144) * RAD;
        return [s * 1.95 + (v - 0.5) * 0.46, 0.62 + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8];
      }, teal, { leaf: true });
      m.tube(Array.from({ length: 9 }, (_, i): V3 => [s * 2.18, 0.62 + Math.sin((18 + i * 18) * RAD) * 0.8, z + Math.cos((18 + i * 18) * RAD) * 0.8]), 0.02, OLD_BRASS, { sides: 5 });
      strut(m, [s * 1.5, 0.9, z], [s * 1.95, 1.4, z], 0.05, IRON);
    }
  }
  // Brass rail round the bed, with a gap to climb up, and bunting from the parade
  const rail: V3[] = [[-1.42, 0, 2.45], [-1.42, 0, 0.9], [-1.42, 0, -0.9], [-1.42, 0, -1.6]];
  for (const s of [-1, 1]) {
    for (const [, , z] of rail) {
      m.lathe([[0.045, 0], [0.03, 0.06], [0.022, 0.3], [0.034, 0.38], [0.022, 0.46], [0.022, 0.78], [0.04, 0.82], [0, 0.88]], BRIGHT, { at: [s * 1.42, 1.02, z], sides: 9 });
    }
    m.tube([[s * 1.42, 1.8, 2.45], [s * 1.42, 1.8, -1.6]], 0.024, BRIGHT, { sides: 7 });
    let n = 0;
    for (let z = -1.5; z < 2.35; z += 0.235) {
      const y = 1.72 - 0.16 * (1 - Math.abs((((z + 1.6) % 1.35) / 1.35) * 2 - 1) ** 2);
      m.plate([[-0.09, 0], [0, -0.2], [0.09, 0]], 0.006, M.cloth([0xb4462c, 0xc9b78c, 0x2c5a5a, 0xc99a34][n++ % 4]), { at: [s * 1.45, y, z], rot: [0, s * 90, 0], bevel: 0 });
    }
    m.print(heartBoard, 2.1, 0.485, { at: [s * 1.546, 0.8, 0], rot: [0, s * 90, 0], scale: [1, 0.62, 1] });
  }
  // Curved dash with a lamp and a bell
  m.surface(16, 4, (u, v) => {
    const a = (u - 0.5) * 2.2;
    return [Math.sin(a) * 1.68 * (1 - v * 0.05), 0.72 + v * (0.95 + Math.cos(a) * 0.2), 2.32 + Math.cos(a) * 0.52 + v * v * 0.1];
  }, red);
  m.tube(Array.from({ length: 11 }, (_, i): V3 => {
    const a = (i / 10 - 0.5) * 2.2;
    return [Math.sin(a) * 1.6, 1.68 + Math.cos(a) * 0.2, 2.42 + Math.cos(a) * 0.52];
  }), 0.032, OLD_BRASS, { sides: 6 });
  m.print(heartBoard, 1.7, 0.39, { at: [0, 1.32, 2.905], rot: [-6, 0, 0] });
  m.lathe([[0.14, 0], [0.19, 0.06], [0.21, 0.16], [0.2, 0.19]], BRIGHT, { at: [0, 0.92, 2.8], rot: AXIS.z, sides: 20 }).cyl(0.18, 0.02, M.glow(0xffdca0, 2.6, 'battery'), { at: [0, 0.92, 2.96], rot: AXIS.z, sides: 20 });
  m.tube([[0.72, 1.74, 2.78], [0.72, 2.16, 2.78], [0.72, 2.22, 2.96]], 0.02, IRON, { sides: 5, corner: 0.08 });
  m.lathe([[0.15, 0], [0.13, 0.03], [0.09, 0.12], [0.06, 0.18], [0, 0.2]], BRIGHT, { at: [0.72, 2.0, 2.96], sides: 16 });
  handWheelAt(m, [-0.7, 1.95, 2.5], 0.26);
  // Boiler, upright, in copper, with a funnel that somebody polished
  const B: V3 = [0, 0, -2.25];
  m.lathe([[0.56, 0], [0.6, 0.04], [0.6, 0.12], [0.54, 0.16], [0.52, 0.2], [0.52, 1.32], [0.48, 1.46], [0.34, 1.58], [0.2, 1.62]], M.steel(TINT.copper, { rough: 0.3, wear: 0.4 }), { at: [B[0], 1.03, B[2]], sides: 28 });
  for (const y of [1.36, 1.78, 2.22]) m.lathe([[0.525, 0], [0.545, 0.015], [0.545, 0.055], [0.525, 0.07]], BRIGHT, { at: [0, y, B[2]], sides: 28 });
  m.lathe([[0.15, 0], [0.13, 0.1], [0.12, 0.7], [0.13, 0.86], [0.24, 1.08], [0.25, 1.13], [0.2, 1.12], [0.11, 0.86]], IRON, { at: [0, 2.6, B[2]], sides: 18 });
  m.lathe([[0.128, 0], [0.15, 0.02], [0.15, 0.06], [0.128, 0.08]], BRIGHT, { at: [0, 3.2, B[2]], sides: 18 });
  m.box(0.44, 0.36, 0.08, IRON, { at: [0, 1.18, B[2] - 0.53], bevel: 0.02 }).box(0.3, 0.06, 0.02, M.glow(0xff6a20, 2.4, 'flame'), { at: [0, 1.24, B[2] - 0.575], bevel: 0 }).box(0.3, 0.06, 0.02, M.glow(0xff7a28, 2.2, 'flame'), { at: [0, 1.36, B[2] - 0.575], bevel: 0 });
  m.lathe([[0.13, 0], [0.13, 0.05], [0.11, 0.06], [0, 0.06]], BRIGHT, { at: [0.26, 2.02, B[2] - 0.45], rot: [90, 150, 0], sides: 18 });
  helix(m, 0.3, 0.022, 3, 0.4, M.steel(TINT.copper, { wear: 0.5 }), { at: [0.86, 1.15, B[2] + 0.1] });
  sweep(m, [[0.86, 1.55, B[2] + 0.1], [0.8, 1.9, B[2]], [0.45, 2.1, B[2]]], [0.024, 0.024, 0.024], M.steel(TINT.copper, { wear: 0.5 }), { sides: 6 });
  m.tube([[-0.3, 2.5, B[2]], [-0.36, 2.86, B[2]]], 0.025, BRIGHT).lathe([[0.05, 0], [0.05, 0.12], [0.03, 0.15], [0, 0.17]], BRIGHT, { at: [-0.36, 2.84, B[2]], sides: 10 });
  m.box(0.62, 0.5, 0.5, TIMBER_DARK, { at: [-0.98, 1.03, B[2]], bevel: 0.03 });
  for (let i = 0; i < 9; i++) m.ball(0.085, M.stone(0x16181a), { at: [-1.18 + (i % 3) * 0.2, 1.53 + (i % 2) * 0.05, B[2] - 0.16 + Math.floor(i / 3) * 0.16], sides: 6 });
  m.print(paidPlate, 0.32, 0.144, { at: [0, 2.02, B[2] - 0.535], rot: [0, 180, 0] });
  // Drawbar, folded up against the dash since nobody pulls any more, and buffers behind
  for (const s of [-1, 1]) {
    m.cyl(0.07, 0.24, IRON, { at: [s * 0.9, 0.78, -2.92], rot: AXIS['-z'], sides: 10 }).lathe([[0.17, 0], [0.17, 0.03], [0.1, 0.05], [0, 0.055]], IRON, { at: [s * 0.9, 0.78, -3.16], rot: AXIS['-z'], sides: 14 });
    lantern(m, [s * 1.42, 2.62, 2.3], 0.2, PAPERS[1], 0, { drop: 0.1 });
    m.tube([[s * 1.42, 1.85, 2.45], [s * 1.42, 2.6, 2.45], [s * 1.42, 2.64, 2.3]], 0.018, IRON, { sides: 5, corner: 0.06 });
  }
  chain(m, [-0.9, 0.7, -3.0], [0.9, 0.7, -3.0], 0.07, 0x4a4e50, 0.22);
});

function handWheelAt(m: Model, at: V3, r: number): void {
  m.tube([[at[0], 1.0, at[2]], [at[0], at[1], at[2]]], 0.035, IRON, { sides: 8 });
  m.add(handWheel(r, 0x1d4646, 5), { at, rot: [-65, 0, 0] });
}

/** Wheel of the wagon, axle along X, centred on its hub: twelve spokes and gold lines, like everything that was at a fair once */
export const wagonWheel = prop((m) => {
  const R = 0.62;
  m.lathe([[R - 0.1, -0.1], [R - 0.02, -0.1], [R, -0.08], [R, 0.08], [R - 0.02, 0.1], [R - 0.1, 0.1]], M.wood(0x6a2018, { rough: 0.4 }), { rot: AXIS.x, sides: 30 });
  m.lathe([[R, -0.09], [R + 0.018, -0.08], [R + 0.018, 0.08], [R, 0.09]], IRON, { rot: AXIS.x, sides: 30 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    m.tube([[0, c * 0.13, s * 0.13], [0, c * 0.3, s * 0.3], [0, c * (R - 0.08), s * (R - 0.08)]], 0.032, M.gloss(i % 2 ? CREAM : 0x8a2f22, { rough: 0.4, wear: 0.6 }), { sides: 6, r2: 0.024 });
  }
  for (const s of [-1, 1]) {
    m.lathe([[0.17, 0], [0.17, 0.1], [0.11, 0.14], [0.09, 0.21], [0, 0.23]], s > 0 ? M.gloss(0x8a2f22, { wear: 0.6 }) : IRON, { rot: AXIS[s > 0 ? 'x' : '-x'], sides: 16 });
    m.lathe([[0.1, 0.13], [0.115, 0.145], [0.1, 0.16]], BRIGHT, { rot: AXIS[s > 0 ? 'x' : '-x'], sides: 16 });
    ring(m, R - 0.055, 0.009, BRIGHT, { at: [s * 0.1, 0, 0], rot: AXIS.x, sides: 30, around: 4 });
  }
});

// ================================================================== the causeway

/**
 * One piece of the causeway: `w` across, `l` along Z, its road at y = 0. Stone on iron, and it does not know yet that it
 * is going to fall. `seed` breaks its ends differently.
 */
export const causewaySpan = prop((m, w: number, l: number, seed: number = 0) => {
  const rnd = dice(seed + 5);
  const jag = (z: number, k: number): number => z + (rnd() - 0.5) * k;
  const cols = 7;
  const cw = w / cols;
  for (let i = 0; i < cols; i++) {
    const [z0, z1] = [jag(-l / 2, 0.5), jag(l / 2, 0.5)];
    const x = -w / 2 + (i + 0.5) * cw;
    m.box(cw - 0.03, 0.42, z1 - z0, pick([STONE, STONE_DARK, M.stone(0x6e6656)], rnd()), { at: [x, -0.42, (z0 + z1) / 2], bevel: 0.03 });
    // Kerb stones across, so that nothing slides back down in the wet
    for (const t of [-0.25, 0.25]) m.box(cw - 0.06, 0.03, 0.34, STONE_DARK, { at: [x, -0.005, t * l + (rnd() - 0.5) * 0.3], bevel: 0.012 });
  }
  // Arch underneath, in two shells
  const rise = 1.5;
  const arch: V2[] = [[-l / 2, -0.4], [l / 2, -0.4], [l / 2, -0.8]];
  for (let i = 12; i >= 0; i--) {
    const u = i / 12;
    arch.push([(u - 0.5) * l * 0.96, -0.86 - (2 * u - 1) ** 2 * rise]);
  }
  arch.push([-l / 2, -0.8]);
  for (const s of [-1, 0, 1]) m.plate(arch.slice().reverse(), 0.8, s ? STONE_PALE : STONE_DARK, { at: [s * (w / 2 - 0.45) - 0.4, 0, 0], rot: [0, 90, 0], bevel: 0.05 });
  for (const s of [-1, 1]) {
    // Parapet with an iron rail
    m.box(0.56, 0.62, l - 0.3 - rnd() * 0.3, STONE_PALE, { at: [s * (w / 2 - 0.3), 0, 0], bevel: 0.05 });
    m.box(0.7, 0.14, l - 0.2 - rnd() * 0.3, STONE, { at: [s * (w / 2 - 0.3), 0.62, 0], bevel: 0.04 });
    for (const t of [-1, 1]) m.tube([[s * (w / 2 - 0.3), 0.7, t * l * 0.3], [s * (w / 2 - 0.3), 1.2, t * l * 0.3]], 0.03, IRON, { sides: 6 });
    m.tube([[s * (w / 2 - 0.3), 1.18, -l * 0.47], [s * (w / 2 - 0.3), 1.18, l * 0.47]], 0.034, IRON, { sides: 6 });
  }
});

/** Stone parapet with an iron rail, `l` metres along X, 1.2 m high, its road side towards +Z */
export const parapet = prop((m, l: number = 3, seed: number = 0, rail: boolean = true) => {
  const rnd = dice(seed + 11);
  let x = -l / 2;
  while (x < l / 2 - 0.05) {
    const s = Math.min(l / 2 - x, 0.7 + rnd() * 0.5);
    m.box(s - 0.012, 0.6, 0.44, pick([STONE_PALE, STONE, STONE_PALE, M.stone(0x948a76)], rnd()), { at: [x + s / 2, -0.02, 0], bevel: 0.03 });
    x += s;
  }
  m.box(l, 0.12, 0.56, STONE, { at: [0, 0.58, 0], bevel: 0.03 });
  if (rail) {
    const n = Math.max(1, Math.round(l / 1.5));
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * (l - 0.12);
      m.tube([[x, 0.68, 0], [x, 1.16, 0]], 0.024, IRON, { sides: 6 });
    }
    m.tube([[-l / 2, 1.16, 0], [l / 2, 1.16, 0]], 0.032, IRON, { sides: 7 }).tube([[-l / 2, 0.93, 0], [l / 2, 0.93, 0]], 0.014, IRON, { sides: 5 });
  }
});

/** Post at the joints of a parapet, with a stone ball on it, or a lantern as big as a barrel */
export const parapetPost = prop((m, lit: boolean = false, seed: number = 1) => {
  m.box(0.66, 1.16, 0.66, STONE_PALE, { bevel: 0.05 }).box(0.8, 0.14, 0.8, STONE, { at: [0, 1.16, 0], bevel: 0.04 });
  if (!lit) m.lathe([[0.16, 0], [0.12, 0.05], [0.12, 0.09], [0.24, 0.24], [0.27, 0.36], [0.22, 0.5], [0.1, 0.6], [0, 0.61]], STONE_PALE, { at: [0, 1.3, 0], sides: 14 });
  else {
    m.box(0.62, 0.1, 0.62, TIMBER_DARK, { at: [0, 1.3, 0], bevel: 0.02 });
    lantern(m, [0, 2.36, 0], 0.32, pick(PAPERS, dice(seed)()), 2, { drop: 0.1, tassel: false });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.tube([[x * 0.27, 1.38, z * 0.27], [x * 0.27, 2.34, z * 0.27]], 0.022, TIMBER_DARK, { sides: 4 });
    m.lathe([[0.5, 0], [0.46, 0.05], [0.24, 0.17], [0.07, 0.3], [0.05, 0.4], [0, 0.42]], M.ceramic(0x23403e, { rough: 0.32 }), { at: [0, 2.32, 0], sides: 4, crease: 10, rot: [0, 45, 0] });
    m.lantern([0, 1.9, 0], 2.6, 10);
  }
});

// ================================================================== the sluices

const sluiceSign = print('hill-sluice-sign', 420, 220, (g, w, h, rnd) => {
  g.fillStyle = '#1d4646';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d9c08a';
  g.lineWidth = 4;
  g.strokeRect(8, 8, w - 16, h - 16);
  text(g, 'Sluices of the lake', w / 2, 66, 40, '#e6d3a0', { font: FACE.didot, align: 'center', maxW: w - 40 });
  text(g, 'One turn: the ducks notice.', w / 2, 108, 23, '#d9ccb0', { font: FACE.serif, align: 'center', maxW: w - 40 });
  text(g, 'Ten turns: the mayor notices.', w / 2, 138, 23, '#d9ccb0', { font: FACE.serif, align: 'center', maxW: w - 40 });
  text(g, 'All of them: do not.', w / 2, 178, 25, '#e8a070', { font: FACE.serif, align: 'center', maxW: w - 40 });
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(70,40,20,${rnd() * 0.4})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1 + rnd() * 3);
  }
});
const levelDial = print('hill-level-dial', 160, 160, (g, w) => {
  g.fillStyle = '#d8ceb0';
  g.beginPath();
  g.arc(w / 2, w / 2, w / 2 - 2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#2a2620';
  for (let i = 0; i <= 10; i++) {
    const a = (150 + i * 24) * RAD;
    g.lineWidth = i % 5 ? 2 : 4;
    g.beginPath();
    g.moveTo(w / 2 + Math.cos(a) * 66, w / 2 + Math.sin(a) * 66);
    g.lineTo(w / 2 + Math.cos(a) * 54, w / 2 + Math.sin(a) * 54);
    g.stroke();
  }
  g.strokeStyle = '#a83a24';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(w / 2, w / 2, 62, 318 * RAD, 390 * RAD);
  g.stroke();
  text(g, 'Lake', w / 2, 112, 22, '#2a2620', { font: FACE.serif, align: 'center' });
});

/** The wheel of the sluices on its stand, 1.7 m high, with gears, a dial and a warning. The front is +Z. */
export const sluiceWheel = prop((m) => {
  m.box(1.9, 0.24, 1.3, STONE_DARK, { bevel: 0.05 });
  for (const s of [-1, 1]) m.plate([[-0.5, 0], [0.5, 0], [0.24, 1.36], [-0.24, 1.36]], 0.09, M.cast(0x23403e, { wear: 0.6 }), { at: [s * 0.42 - 0.045, 0.24, -0.1], rot: [0, 90, 0], bevel: 0.02 });
  m.cyl(0.07, 1.6, IRON, { at: [0, 1.4, -0.7], rot: AXIS.z, sides: 12 });
  gear(m, 0.52, 22, 0.1, OLD_BRASS, { at: [0, 1.4, -0.16], hole: 0.08 });
  gear(m, 0.22, 10, 0.12, IRON, { at: [0.72, 1.22, -0.17], hole: 0.05 });
  m.cyl(0.05, 0.7, IRON, { at: [0.72, 1.22, -0.5], rot: AXIS.z, sides: 10 });
  m.add(handWheel(0.82, 0x8a2f22, 6), { at: [0, 1.4, 0.62] });
  m.tube([[0.42, 2.08, 0.62], [0.42, 2.08, 0.9]], 0.04, TIMBER, { sides: 8 });
  // Worm shaft down into the hill
  m.cyl(0.09, 1.3, M.steel(0x5d6264, { wear: 0.6 }), { at: [0.72, 0, -0.42], sides: 10 });
  helix(m, 0.11, 0.022, 8, 0.7, OLD_BRASS, { at: [0.72, 0.3, -0.42] });
  // Dial and sign on a post at the side
  m.tube([[-1.06, 0, 0], [-1.06, 2.5, 0]], 0.05, IRON, { sides: 8 });
  m.lathe([[0.3, 0], [0.32, 0.03], [0.32, 0.1], [0.28, 0.12]], BRIGHT, { at: [-1.06, 2.42, 0.02], rot: AXIS.z, sides: 22 });
  m.print(levelDial, 0.56, 0.56, { at: [-1.06, 2.42, 0.13] });
  m.box(0.02, 0.24, 0.01, M.paint(0x8a2f22), { at: [-1.1, 2.4, 0.145], rot: [0, 0, 38], bevel: 0 });
  m.box(1.02, 0.56, 0.05, TIMBER_DARK, { at: [-1.06, 1.42, 0.06], bevel: 0.01 }).print(sluiceSign, 0.96, 0.503, { at: [-1.06, 1.7, 0.09] });
  m.tube([[-1.06, 2.7, 0], [-1.06, 3.05, 0.05], [-1.06, 3.1, 0.4]], 0.02, IRON, { sides: 5, corner: 0.12 });
  lantern(m, [-1.06, 3.1, 0.4], 0.24, PAPERS[2], 0);
  m.lantern([-1.06, 2.6, 0.5], 2.6, 8);
  m.solid(1.9, 1.9, 1.3).solid(0.3, 2.6, 0.3, [-1.06, 0, 0]);
});

export const samples = (): Samples => ({
  wagon: { width: 7, build: (s) => {
    s.put(heartWagon(), 0, 0, 30);
    for (let i = 0; i < 4; i++) {
      const [x, z] = [(i % 2 ? 1 : -1) * 1.95, (i < 2 ? 1 : -1) * 1.75];
      const [c, n] = [Math.cos(30 * RAD), Math.sin(30 * RAD)];
      s.put(wagonWheel(), x * c + z * n, -x * n + z * c, 30, { y: 0.62 });
    }
  } },
  gate: { width: 20, build: (s) => void s.put(gateFrame(13, 7, 'The lower town'), 0, 0, 180).put(gateLeaf(6.5, 7, 0), -6.5, 0).put(gateLeaf(6.5, 7, 1), 6.5, 0, -34) },
  span: { width: 18, build: (s) => void s.put(causewaySpan(16, 5, 2), 0, 0, 16, { y: 2.4 }) },
  'lantern pole': lanternPole(3.3, 1, true),
  'lantern line': { width: 9, build: (s) => void s.put(lanternLine(8, 0.8, 3), 0, 0, 0, { y: 3.6 }) },
  'lantern drop': { width: 2, build: (s) => void s.put(lanternDrop(4, 2), 0, 0, 0, { y: 3.4 }) },
  'standing lantern': standingLantern(2),
  parapet: { width: 5, build: (s) => void s.put(parapet(3, 1), 0, 0).put(parapetPost(true), -1.8, 0).put(parapetPost(false), 1.8, 0) },
  sluices: sluiceWheel(),
});
