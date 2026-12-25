import type { Spot } from '../stage/stage';
import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { dice } from './industryKit';
import type { Samples } from './library';
import { crewMug } from './people';

/**
 * The last winter party: a fir with everything on it that anybody could spare, and Oona's skating clock, on which the
 * whole First Watch goes round it in tin. One of the pegs has nobody on it, only a pair of clean shoes.
 */

type V2 = [number, number];
const TAU = Math.PI * 2;
const BRASS = M.polished(0xb08a40, { rough: 0.3, wear: 0.3 });
const SNOW = M.stone(0xb4c4d4, { rough: 0.95, wear: 0 });
const TIN = M.steel(0x8a949a, { rough: 0.4, wear: 0.4 });

/** One tier of boughs: drooping tips, deep notches between them, and snow where it can lie */
function tier(m: Model, y: number, r: number, drop: number, n: number, turn: number, seed: number): void {
  const green = M.leaf([0x2c5238, 0x27492f, 0x335c3c][seed % 3]);
  const edge = (a: number): number => { const k = Math.abs(((((a / TAU) * n + turn) % 1) + 1) % 1 - 0.5) * 2; return 0.62 + 0.38 * Math.pow(k, 0.7) + 0.05 * Math.sin(a * 7 + seed); };
  m.surface(n * 6, 4, (u, v) => {
    const a = u * TAU;
    const q = (0.06 + 0.94 * v) * (1 - v + v * edge(a));
    // Boughs hang, and their tips turn up again
    return [Math.cos(a) * r * q, y - drop * (Math.pow(v, 1.25) - 0.16 * Math.pow(v, 6)) + 0.07 * Math.sin(a * n * 2) * v, Math.sin(a) * r * q];
  }, green, { leaf: true, closeU: true, sway: (_u, v) => v * 0.05 });
  m.surface(n * 5, 3, (u, v) => {
    const a = u * TAU;
    const q = (0.08 + 0.72 * v) * (1 - v + v * edge(a)) * (0.9 + 0.12 * Math.sin(a * 5 + seed * 2));
    return [Math.cos(a) * r * q, y + 0.07 - 0.05 * v - drop * Math.pow(Math.min(1, q * 1.06), 1.25), Math.sin(a) * r * q];
  }, SNOW, { leaf: true, closeU: true });
}

/** The fir, `h` metres. Hung with bulbs, tin balls, everybody's mug and one bowling pin */
export const winterFir = prop((m, h: number = 8.2) => {
  const r = dice(12);
  m.cyl(0.26, h * 0.96, M.wood(0x4a3424, { wear: 0.5 }), { r2: 0.05, sides: 12 });
  const n = 10;
  const at = (i: number): [number, number, number] => { const t = i / (n - 1); return [h * (0.36 + 0.6 * t), 3.05 * Math.pow(1 - t, 0.85) + 0.34, 1.35 - 0.75 * t]; };
  for (let i = 0; i < n; i++) { const [y, q, d] = at(i); tier(m, y, q, d, Math.max(6, 13 - i), i * 0.37, i); }
  const hue = [0xffc060, 0xffb050, 0xe86a50, 0xffc870, 0x78b0f0, 0xffb858];
  const ball = [0xa83a34, 0xb8923a, 0x35608a, 0xb0b8bc, 0x3f7a58];
  for (let i = 0; i < n; i++) {
    const [y, q, d] = at(i);
    const k = Math.round(6 + q * 5);
    for (let j = 0; j < k; j++) {
      const a = (j / k) * TAU + i * 1.3 + r() * 0.2;
      const s = 0.74 + r() * 0.16;
      const p: V3 = [Math.cos(a) * q * s, y - d * Math.pow(s, 1.25) + 0.05, Math.sin(a) * q * s];
      m.ball(0.055, M.glow(hue[(i + j) % 6], 2.6), { at: p, sides: 7 });
      if (j % 2 === i % 2) {
        const b: V3 = [p[0] * 1.02, p[1] - 0.24, p[2] * 1.02];
        if ((i * 3 + j) % 7 === 2 && i < 6) m.add(crewMug((['Mags', 'Lou', 'Tomas', 'Oona', 'Inge', 'Eddo'] as const)[(i + j) % 6]), { at: [b[0], b[1] - 0.06, b[2]], rot: [18, j * 70, 0], scale: 1.7 });
        else m.ball(0.13 + r() * 0.04, M.gloss(ball[(i * 2 + j) % 5], { rough: 0.12 }), { at: b, sides: 14 });
        m.tube([[p[0], p[1], p[2]], [b[0], b[1] + 0.12, b[2]]], 0.006, BRASS, { sides: 3, segments: 1 });
      }
    }
    if (i % 3 === 1) m.light([q * 1.3, y - d * 0.6, 0], 0xffb868, 0.9, 5).light([-q * 0.8, y - d * 0.6, q], 0xffa858, 0.9, 5).light([-q * 0.8, y - d * 0.6, -q], 0xffc078, 0.9, 5);
  }
  // The star is Ilse's, cut from the lid of a tea chest
  const star = Array.from({ length: 10 }, (_, i): V2 => [Math.sin((i / 10) * TAU) * (i % 2 ? 0.24 : 0.58), Math.cos((i / 10) * TAU) * (i % 2 ? 0.24 : 0.58)]);
  for (const turn of [0, 90]) m.plate(star, 0.05, M.glow(0xffd070, 2.2), { at: [0, h + 0.36, 0], rot: [0, turn, 0], bevel: 0.015 });
  m.light([0, h + 0.5, 0], 0xffd890, 1.6, 6);
  // Snow round the foot
  m.surface(30, 4, (u, v) => { const a = u * TAU; const q = 0.2 + v * (1.5 + 0.24 * Math.sin(a * 3) + 0.12 * Math.sin(a * 7)); return [Math.cos(a) * q, 0.34 * (1 - v) * (1 - v), Math.sin(a) * q]; }, SNOW, { closeU: true, leaf: true });
});

interface Skater {
  /** Metres, 1.3 for a grown-up */
  h: number;
  coat: number;
  skirt?: boolean;
  hat?: 'cap' | 'wool' | 'top' | 'bun' | 'cook';
  hatColor?: number;
  /** Degrees each arm is lifted from hanging */
  arms: [number, number];
  /** Which leg is off the ice, and how far */
  kick?: number;
  lean?: number;
}

/** Somebody in tin, from the side of the head to the key in the back. Skates along +X */
function skater(m: Model, o: Skater): void {
  const s = o.h / 1.3;
  const coat = M.paint(o.coat, { rough: 0.36, wear: 0.4 });
  const trousers = M.paint(0x2a3036, { rough: 0.4, wear: 0.4 });
  const skin = M.paint(0xcaa888, { rough: 0.36, wear: 0.3 });
  const lean = o.lean ?? 8;
  const part = (x: number, y: number, z: number): V3 => { const a = (-lean * Math.PI) / 180; return [(x * Math.cos(a) - y * Math.sin(a)) * s, (x * Math.sin(a) + y * Math.cos(a)) * s, z * s]; };
  const kick = o.kick ?? 24;
  for (const side of [-1, 1]) {
    const back = side > 0 ? kick : 0;
    const a = (back * Math.PI) / 180;
    const foot = part(-Math.sin(a) * 0.56, 0.6 - Math.cos(a) * 0.53, side * 0.075);
    m.tube([part(0, 0.62, side * 0.07), foot], 0.048 * s, trousers, { sides: 7, segments: 1 });
    m.box(0.2 * s, 0.07 * s, 0.075 * s, M.gloss(0x3a2a20), { at: [foot[0] + 0.03 * s, foot[1] - 0.05 * s, foot[2]], rot: [0, 0, -back * 0.8 - 2], bevel: 0.02 });
    m.box(0.26 * s, 0.03 * s, 0.012 * s, BRASS, { at: [foot[0] + 0.03 * s, foot[1] - 0.08 * s, foot[2]], rot: [0, 0, -back * 0.8 - 2], bevel: 0.003 });
    // Arms
    const b = ((o.arms[side > 0 ? 1 : 0] - 0) * Math.PI) / 180;
    const hand = part(0.1 + Math.sin(b) * 0.1, 0.98 - Math.cos(b) * 0.36, side * (0.13 + Math.sin(b) * 0.36));
    m.tube([part(0, 0.98, side * 0.12), hand], 0.04 * s, coat, { sides: 7, segments: 1 }).ball(0.046 * s, M.paint(0x8a4a34), { at: hand, sides: 7 });
  }
  const wide = o.skirt ? 0.27 : 0.17;
  m.lathe([[wide * s, 0], [wide * 0.96 * s, 0.03 * s], [0.13 * s, 0.24 * s], [0.155 * s, 0.42 * s], [0.12 * s, 0.52 * s], [0.05 * s, 0.56 * s], [0, 0.565 * s]], coat, { at: part(0, o.skirt ? 0.5 : 0.54, 0), rot: [0, 0, -lean], sides: 16 });
  m.ball(0.115 * s, skin, { at: part(0.02, 1.2, 0), sides: 12 });
  const top = part(0.01, 1.24, 0);
  const hc = M.paint(o.hatColor ?? 0x4a3020, { rough: 0.4, wear: 0.4 });
  if (o.hat === 'cap') m.lathe([[0.12, 0], [0.125, 0.05], [0.08, 0.1], [0, 0.11]].map(([a, b]): V2 => [a * s, b * s]), hc, { at: top, rot: [0, 0, -lean], sides: 14 }).box(0.13 * s, 0.015 * s, 0.17 * s, hc, { at: part(0.13, 1.25, 0), rot: [0, 0, -lean - 8], bevel: 0.004 });
  else if (o.hat === 'top') m.cyl(0.17 * s, 0.015 * s, hc, { at: top, sides: 18 }).cyl(0.1 * s, 0.18 * s, hc, { at: top, r2: 0.11 * s, sides: 16 });
  else if (o.hat === 'cook') m.cyl(0.095 * s, 0.12 * s, M.paint(0xd8d4c8), { at: top, sides: 14 }).ball(0.13 * s, M.paint(0xd8d4c8), { at: part(0, 1.4, 0), sides: 12, scale: [1, 0.6, 1] });
  else if (o.hat === 'wool') m.lathe([[0.125, 0], [0.13, 0.03], [0.115, 0.05], [0.09, 0.11], [0, 0.15]].map(([a, b]): V2 => [a * s, b * s]), hc, { at: top, rot: [0, 0, -lean], sides: 14 }).ball(0.045 * s, M.paint(0xd8d4c8), { at: part(0, 1.41, 0), sides: 8 });
  else m.ball(0.122 * s, hc, { at: part(-0.02, 1.225, 0), sides: 12 }).ball(0.06 * s, hc, { at: part(-0.12, 1.28, 0), sides: 9 });
  // The key in the back
  m.cyl(0.016 * s, 0.09 * s, BRASS, { at: part(-0.15, 0.82, 0), rot: [0, 0, 90 - lean], sides: 7 });
  for (const q of [-1, 1]) m.tube(Array.from({ length: 7 }, (_, i): V3 => { const a = (i / 7) * TAU; return part(-0.25 , 0.82 + q * 0.05 + Math.sin(a) * 0.042, Math.cos(a) * 0.03); }), 0.01 * s, BRASS, { sides: 4, segments: 12, closed: true });
}

const COATS = [0x8a3a34, 0x3f5a6a, 0x54703c, 0x8a6a2c, 0x5a3f6a, 0x35606a, 0x7a4a2c, 0x44586a, 0x9a5a44, 0x3a5a44];
const HATS = ['wool', 'bun', 'cap', undefined, 'wool', 'top', 'bun'] as const;

/** `m` gets a peg at angle `a` on a ring of `r` metres, and whoever `who` draws on it. `way` is 1 or -1 */
function peg(m: Model, a: number, r: number, way: number, who: Model | null): void {
  const at: V3 = [Math.cos(a) * r, 0, Math.sin(a) * r];
  m.cyl(0.035, 0.07, BRASS, { at, sides: 8 });
  if (who) m.add(who, { scale: 1.32, at: [at[0], 0.06, at[2]], rot: [0, (-a * 180) / Math.PI - way * 90, 0] });
}

const plain = prop((m, k: number) => skater(m, {
  h: 1.22 + ((k * 5) % 7) * 0.03, coat: COATS[(k * 3) % 10], skirt: k % 3 === 1, hat: HATS[(k * 2) % 7], hatColor: COATS[(k * 7 + 4) % 10], arms: [[60, 60], [82, 40], [30, 86], [74, 74]][k % 4] as [number, number], kick: [24, 44, 12, 34][k % 4], lean: 6 + (k % 3) * 4,
}));
const child = prop((m, k: number) => skater(m, { h: 0.82 + (k % 4) * 0.06, coat: COATS[(k * 7 + 2) % 10], skirt: k % 2 === 0, hat: 'wool', hatColor: COATS[(k * 3 + 1) % 10], arms: k % 3 ? [88, 88] : [150, 60], kick: 18 + (k % 3) * 14, lean: 10 }));

/** Those one knows without reading anything */
const known = prop((m, who: 'ruth' | 'tomas' | 'oona' | 'bashir' | 'inge' | 'lou' | 'mags' | 'eddo' | 'ilse' | 'dray' | 'pim') => {
  const hold = (x: number, y: number, z: number): V3 => [x, y, z];
  switch (who) {
    case 'ruth': skater(m, { h: 1.32, coat: 0x27384e, hat: 'bun', hatColor: 0x8a8a88, arms: [30, 62], kick: 14, lean: 4 }); m.cyl(0.045, 0.17, M.gloss(0xb03228), { at: hold(0.2, 0.78, 0.46), sides: 12 }); break;
    case 'tomas': skater(m, { h: 1.24, coat: 0x5a5a50, hat: 'cap', hatColor: 0xc8982c, arms: [64, 64], kick: 8, lean: 2 }); m.box(0.02, 0.26, 0.2, M.paper(0xd8d0b8), { at: hold(0.24, 0.72, -0.42), rot: [0, 0, -14], bevel: 0.003 }); break;
    case 'oona': skater(m, { h: 1.28, coat: 0x4a4a48, hat: 'bun', hatColor: 0x3a2420, arms: [84, 84], kick: 48, lean: 14 }); for (const s of [-1, 1]) m.ball(0.085, M.paint(0xd8641e, { wear: 0.4 }), { at: hold(0.36, 0.7, s * 0.5), sides: 9 }); break;
    case 'bashir': skater(m, { h: 1.34, coat: 0x6a5a3a, hat: 'wool', hatColor: 0x54703c, arms: [40, 70], kick: 30 }); for (const s of [-1, 1]) m.cyl(0.075, 0.28, M.rubber(0x3f7a3a), { at: hold(s > 0 ? -0.18 : 0.06, 0.08, s * 0.08), rot: [0, 0, s > 0 ? -24 : -6], sides: 10 }); break;
    case 'lou': skater(m, { h: 1.2, coat: 0xd0ccc0, skirt: true, hat: 'cook', arms: [20, 118], kick: 16, lean: 3 }); m.cyl(0.2, 0.015, TIN, { at: hold(0.18, 1.13, 0.46), sides: 20 }); for (let i = 0; i < 4; i++) m.cyl(0.035, 0.07, M.gloss(0xb0a890), { at: hold(0.18 + Math.cos(i * 1.6) * 0.1, 1.145, 0.46 + Math.sin(i * 1.6) * 0.1), sides: 9 }); break;
    // These two dance: she leads
    case 'mags': skater(m, { h: 1.4, coat: 0xb8862a, hat: 'wool', hatColor: 0x3a3a3a, arms: [88, 70], kick: 6, lean: 2 }); m.add(plainEddo(), { at: [0.52, 0, 0], rot: [0, 180, 0] }); break;
    case 'eddo': break;
    case 'inge': {
      skater(m, { h: 1.26, coat: 0xc8ccc4, skirt: true, hat: 'bun', hatColor: 0xa89a7a, arms: [50, 50], kick: 20, lean: 6 });
      break;
    }
    case 'ilse': skater(m, { h: 1.3, coat: 0x2c3a5a, skirt: true, hat: 'bun', hatColor: 0xc8b070, arms: [156, 90], kick: 74, lean: 24 }); m.ball(0.06, M.glow(0xffe0a0, 1.6), { at: hold(0.62, 1.2, -0.24), sides: 6 }); break;
    case 'dray': skater(m, { h: 1.42, coat: 0x2a4a44, hat: undefined, hatColor: 0x2a2420, arms: [84, 24], kick: 4, lean: -4 }); m.ball(0.12, M.gloss(0x1a1c22, { rough: 0.1 }), { at: hold(0.04, 0.64, -0.52), sides: 14 }); break;
    case 'pim': skater(m, { h: 0.8, coat: 0xb03a30, hat: 'wool', hatColor: 0x35608a, arms: [150, 150], kick: 50, lean: 16 }); m.lathe([[0.03, 0], [0.045, 0.04], [0.045, 0.16], [0, 0.26]], M.paper(0xd8c8a0), { at: hold(0.3, 0.92, 0.26), rot: [0, 0, -30], sides: 10 }); break;
  }
});
const plainEddo = prop((m) => { skater(m, { h: 1.26, coat: 0x6a2c2c, hat: 'top', hatColor: 0x1c1c20, arms: [80, 80], kick: 22, lean: 2 }); for (const s of [-1, 1]) m.ball(0.06, M.paint(0xe8e4d8), { at: [0.14, 0.7, s * 0.46], sides: 8 }); m.lathe([[0.012, 0], [0.012, 0.2], [0.03, 0.27], [0.07, 0.32]], BRASS, { at: [-0.16, 0.72, 0.1], rot: [30, 0, 20], sides: 10 }); });

/** The small yellow one, the sixty-fifth, holding the end of a blue scarf. Not from the same workshop */
const small = prop((m) => {
  const y = M.paint(0xd8a424, { rough: 0.4, wear: 0.4 });
  m.box(0.3, 0.3, 0.34, y, { at: [0, 0.2, 0], bevel: 0.06 }).box(0.32, 0.26, 0.4, y, { at: [0.01, 0.53, 0], bevel: 0.08 }).box(0.02, 0.13, 0.3, M.gloss(0x14181c), { at: [0.17, 0.6, 0], bevel: 0.03 });
  for (const s of [-1, 1]) m.cyl(0.036, 0.02, M.glow(0x7ae0ff, 2), { at: [0.18, 0.66, s * 0.075], rot: [0, 0, -90], sides: 12 }).box(0.16, 0.1, 0.1, TIN, { at: [0.02, 0.06, s * 0.1], bevel: 0.02 }).box(0.24, 0.05, 0.014, BRASS, { at: [0.02, 0, s * 0.1], bevel: 0.003 });
  m.tube([[0.04, 0.42, 0.17], [0.24, 0.5, 0.2], [0.34, 0.56, 0.12]], 0.035, TIN, { sides: 7 }).tube([[0.04, 0.42, -0.17], [-0.12, 0.3, -0.26], [-0.2, 0.36, -0.3]], 0.035, TIN, { sides: 7 });
  m.tube([[-0.2, 1.1, -0.3], [-0.22, 0.1, -0.32]], 0.014, M.wood(0x9a6a3a), { sides: 6, segments: 1 });
  for (let i = 0; i < 7; i++) m.tube([[-0.22, 0.14, -0.32], [-0.22 + Math.cos(i) * 0.09, 0.02, -0.32 + Math.sin(i) * 0.09]], 0.014, M.cloth(0xd8d4c8), { sides: 4, segments: 1 });
});

/** A blue scarf on the ice wind between two angles of a ring */
function blueScarf(m: Model, r: number, from: number, to: number, y0: number, y1: number): void {
  m.surface(26, 2, (u, v) => { const a = from + (to - from) * u; const q = r + Math.sin(u * 15) * 0.09; return [Math.cos(a) * q, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 0.18 + Math.sin(u * 19) * 0.05 + (v - 0.5) * 0.14, Math.sin(a) * q]; }, M.cloth(0x3f6f9e), { leaf: true });
}

/**
 * Outer ring, 37 pegs on 5.4 m: grown-ups, against the clock. With the 26 inside that is sixty-three, and as Mags and
 * Eddo share one, everybody is there, all sixty-four, except him. An actor.
 */
export const skatersOut = prop((m) => {
  const n = 37;
  const r = 5.4;
  const named: Record<number, Parameters<typeof known>[0]> = { 1: 'ruth', 4: 'tomas', 8: 'mags', 13: 'oona', 17: 'bashir', 21: 'inge', 26: 'lou', 30: 'ilse', 34: 'dray' };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    // Nobody. The shoes are very clean
    if (i === 5) {
      peg(m, a, r, 1, null);
      for (const s of [-1, 1]) m.box(0.2, 0.06, 0.075, M.gloss(0x6a6e72, { rough: 0.12, wear: 0 }), { at: [Math.cos(a) * r + Math.cos(a) * s * 0.07, 0.07, Math.sin(a) * r + Math.sin(a) * s * 0.07], rot: [0, (-a * 180) / Math.PI - 90, 0], bevel: 0.02 });
      m.tube([[Math.cos(a) * r, 0.05, Math.sin(a) * r], [Math.cos(a) * r, 0.34, Math.sin(a) * r], [Math.cos(a + 0.03) * r, 0.42, Math.sin(a + 0.03) * r]], 0.018, BRASS, { sides: 6 });
      continue;
    }
    peg(m, a, r, 1, named[i] ? known(named[i]) : plain(i));
  }
  m.tube(Array.from({ length: 24 }, (_, i): V3 => [Math.cos((i / 24) * TAU) * r, 0.02, Math.sin((i / 24) * TAU) * r]), 0.045, BRASS, { sides: 6, segments: 96, closed: true });
});

/** Inner ring, 26 pegs on 3.9 m: children, and one more that was put there later. The other way round. An actor */
export const skatersIn = prop((m) => {
  const n = 26;
  const r = 3.9;
  for (let i = 0; i < n; i++) peg(m, (i / n) * TAU, r, -1, i === 9 ? known('pim') : i % 4 === 2 ? plain(i + 40) : child(i));
  // Between Pim and the next: the sixty-fifth, on a peg made from a spoon
  const a = (9.55 / n) * TAU;
  peg(m, a, r, -1, small());
  blueScarf(m, r, a - 0.1, (11 / n) * TAU, 0.62, 1);
  m.tube(Array.from({ length: 20 }, (_, i): V3 => [Math.cos((i / 20) * TAU) * r, 0.02, Math.sin((i / 20) * TAU) * r]), 0.045, BRASS, { sides: 6, segments: 80, closed: true });
});

/** The ice they skate on: a round mirror in a brass rim with bulbs, 6.1 m from the middle, 0.5 m high */
export const skatingFloor = prop((m) => {
  m.lathe([[6.05, 0], [6.25, 0.1], [6.25, 0.34], [6.12, 0.42]], M.paint(0x6a2a2c, { wear: 0.4 }), { sides: 72 });
  m.lathe([[6.14, 0.4], [6.2, 0.46], [6.12, 0.52], [6.02, 0.5]], BRASS, { sides: 72 }).lathe([[6.04, 0.48], [0, 0.48]], M.gloss(0x4f7484, { rough: 0.06, wear: 0.1 }), { sides: 72 });
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; m.ball(0.062, M.glow([0xffc060, 0xffb050, 0xffd080][i % 3], 2.8), { at: [Math.cos(a) * 6.29, 0.22, Math.sin(a) * 6.29], sides: 8 }); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; m.light([Math.cos(a) * 6.9, 0.7, Math.sin(a) * 6.9], 0xffc27a, 1.1, 4.5); if (i % 2) m.light([Math.cos(a) * 6.6, 2.2, Math.sin(a) * 6.6], 0xffe0b8, 1.3, 4); }
  // Grooves that go round and round
  for (const q of [5.05, 5.75, 3.5, 4.3]) m.tube(Array.from({ length: 24 }, (_, i): V3 => [Math.cos((i / 24) * TAU) * q, 0.482, Math.sin((i / 24) * TAU) * q]), 0.012, M.gloss(0xd8e8ee), { sides: 4, segments: 90, closed: true });
});

/** A snowman somebody took seriously, 1.5 m: 0 Tomas, 1 Lou, 2 the captain and her move, 3 a robot */
export const snowman = prop((m, k: number = 0) => {
  if (k === 3) {
    m.box(0.62, 0.6, 0.54, SNOW, { at: [0, 0.18, 0], bevel: 0.14 }).box(0.72, 0.5, 0.6, SNOW, { at: [0, 0.82, 0], bevel: 0.17 });
    for (const s of [-1, 1]) m.box(0.26, 0.2, 0.4, SNOW, { at: [s * 0.2, 0, 0.06], bevel: 0.08 }).cyl(0.075, 0.03, M.gloss(0x4aa0b8), { at: [s * 0.15, 1.1, 0.29], rot: [90, 0, 0], sides: 14 }).tube([[s * 0.3, 0.62, 0], [s * 0.48, 0.5, 0.1], [s * 0.5, 0.74, 0.2]], 0.03, M.wood(0x4a3424), { sides: 6 });
    m.tube([[-0.12, 0.96, 0.31], [0, 0.93, 0.32], [0.12, 0.96, 0.31]], 0.012, M.rubber(0x1c1e20), { sides: 5 }).tube([[-0.5, 1.4, 0.2], [-0.5, 0.04, 0.24]], 0.016, M.wood(0x9a6a3a), { sides: 6, segments: 1 });
    for (let i = 0; i < 8; i++) m.tube([[-0.5, 0.14, 0.24], [-0.5 + Math.cos(i * 0.8) * 0.13, 0.01, 0.24 + Math.sin(i * 0.8) * 0.13]], 0.016, M.cloth(0xc8c4b8), { sides: 4, segments: 1 });
    m.plate(Array.from({ length: 10 }, (_, i): V2 => [Math.sin((i / 10) * TAU) * (i % 2 ? 0.04 : 0.09), Math.cos((i / 10) * TAU) * (i % 2 ? 0.04 : 0.09)]), 0.012, M.paper(0xe8c850), { at: [-0.12, 0.62, 0.275], bevel: 0 });
  } else {
    m.ball(0.42, SNOW, { at: [0, 0.34, 0], sides: 20, scale: [1.04, 0.86, 1] }).ball(0.31, SNOW, { at: [0.01, 0.84, 0], sides: 18 }).ball(0.22, SNOW, { at: [0, 1.24, 0.01], sides: 16 });
    for (const s of [-1, 1]) m.ball(0.024, M.rubber(0x181a1c), { at: [s * 0.08, 1.29, 0.2], sides: 7 }).tube([[s * 0.26, 0.92, 0], [s * 0.52, 1.02, 0.12], [s * 0.66, 1.2, 0.14]], 0.018, M.wood(0x4a3424), { sides: 5 });
    m.lathe([[0.03, 0], [0.02, 0.09], [0, 0.17]], M.plastic(0xc8682a), { at: [0, 1.23, 0.2], rot: [84, 0, 0], sides: 9 });
    for (let i = 0; i < 3; i++) m.ball(0.022, M.rubber(0x181a1c), { at: [0, 0.72 + i * 0.12, 0.3 - Math.abs(i - 1) * 0.02], sides: 7 });
    if (k === 0) m.lathe([[0.215, 0], [0.225, 0.07], [0.14, 0.16], [0, 0.17]], M.cloth(0xc8982c), { at: [0, 1.32, -0.01], sides: 18 }).box(0.22, 0.016, 0.16, M.cloth(0xb08424), { at: [0, 1.33, 0.24], rot: [8, 0, 0], bevel: 0.004 }).box(0.2, 0.28, 0.014, M.paper(0xd8d0b8), { at: [0.6, 1.04, 0.2], rot: [-10, -14, 0], bevel: 0.002 });
    if (k === 1) m.cyl(0.17, 0.2, M.cloth(0xd8d4c8), { at: [0, 1.38, 0], sides: 16 }).ball(0.22, M.cloth(0xd8d4c8), { at: [0, 1.62, 0], sides: 14, scale: [1, 0.55, 1] }).tube([[0.66, 1.2, 0.14], [0.68, 0.86, 0.22]], 0.012, TIN, { sides: 5, segments: 1 }).ball(0.06, TIN, { at: [0.685, 0.82, 0.23], sides: 10, scale: [1, 0.6, 1] });
    if (k === 2) m.ball(0.2, M.cloth(0x27384e), { at: [0, 1.36, -0.03], sides: 14, scale: [1.05, 0.6, 1.05] }).cyl(0.05, 0.2, M.gloss(0xb03228), { at: [-0.62, 1.1, 0.16], sides: 12 }).lathe([[0.045, 0], [0.03, 0.03], [0.018, 0.1], [0.035, 0.13], [0, 0.17]], M.wood(0x2a1c14), { at: [0.66, 1.2, 0.14], sides: 12 });
  }
  m.surface(22, 3, (u, v) => { const a = u * TAU; const q = 0.24 + v * (0.5 + 0.09 * Math.sin(a * 3 + k)); return [Math.cos(a) * q, 0.13 * (1 - v) * (1 - v), Math.sin(a) * q]; }, SNOW, { closeU: true, leaf: true });
  m.solid(0.84, 1.4, 0.84);
});

/** Where the snow comes from: a blower on three legs with a bucket on it, tied up with a scarf. There is a lever, and nothing it is joined to */
export const snowBlower = prop((m) => {
  const red = M.paint(0x8a2f2a, { wear: 0.5 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; m.tube([[Math.cos(a) * 0.12, 0.9, Math.sin(a) * 0.12], [Math.cos(a) * 0.62, 0.03, Math.sin(a) * 0.62]], 0.03, TIN, { sides: 7, segments: 1 }).ball(0.05, M.rubber(0x1c1e20), { at: [Math.cos(a) * 0.62, 0.04, Math.sin(a) * 0.62], sides: 8 }); }
  m.lathe([[0.3, 0], [0.36, 0.04], [0.36, 0.5], [0.42, 0.62], [0.44, 0.64], [0.4, 0.62], [0.34, 0.5], [0.3, 0.1], [0, 0.1]], red, { at: [0, 0.96, -0.1], rot: [42, 0, 0], sides: 28 });
  for (let i = 0; i < 6; i++) m.box(0.26, 0.02, 0.09, TIN, { at: [0, 1.22, 0.16], rot: [42, i * 60, 24], bevel: 0.004 });
  m.lathe([[0.16, 0], [0.22, 0.28], [0.235, 0.29], [0.21, 0.28], [0, 0.2]], M.steel(0x7c868c), { at: [0, 1.36, -0.34], sides: 20 }).ball(0.2, SNOW, { at: [0, 1.62, -0.34], sides: 14, scale: [1, 0.5, 1] });
  m.tube([[0.36, 1.06, -0.1], [0.52, 1.1, -0.1], [0.56, 1.36, -0.1]], 0.016, TIN, { sides: 6 }).ball(0.045, M.gloss(0x1a1c20), { at: [0.56, 1.4, -0.1], sides: 10 });
  m.tube([[-0.3, 1, -0.2], [-0.6, 0.6, -0.4], [-0.7, 0.05, -0.6], [-1.1, 0.03, -0.9]], 0.026, M.rubber(0x1c1e20), { sides: 6 });
  m.solid(1, 1.5, 1);
});

export const samples = (): Samples => ({
  clock: { width: 13, build: (s: Spot) => void s.put(skatingFloor(), 0, 0).put(skatersOut(), 0, 0, 0, { y: 0.48 }).put(skatersIn(), 0, 0, 0, { y: 0.48 }).put(winterFir(8.2), 0, 0, 0, { y: 0.48 }) },
  people: { width: 11, build: (s: Spot) => { (['ruth', 'tomas', 'mags', 'oona', 'bashir', 'inge', 'lou', 'ilse', 'dray', 'pim'] as const).forEach((w, i) => s.put(known(w), -4.6 + i * 1, 0, -60)); s.put(small(), 5.2, 0, -60); } },
  snowmen: { width: 9, build: (s: Spot) => { for (let i = 0; i < 4; i++) s.put(snowman(i), -3.6 + i * 1.8, 0); s.put(snowBlower(), 3.6, 0); } },
  fir: { width: 8, build: (s: Spot) => void s.put(winterFir(8.2), 0, 0, 0, { scale: 0.5 }) },
});
