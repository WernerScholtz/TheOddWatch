import { M, TINT, type Matter } from '../stage/matter';
import { type V3, Model } from '../stage/model';
import type { Samples } from './library';
import { board, carcass, clamp, craft, crumple, dice, drape, hang, knob, mix, pick, pull, ringOf, shade, sways, sweep, timber } from './homeKit';

/**
 * Clothes, and what they hang on: garments on hangers and pegs, wardrobes, washing lines, coat hooks, boots.
 * Hanging things have their hook or peg at y = 0 and hang down from there, chest to +Z.
 */

const steel = M.steel(0x868c8e, { wear: 0.4 });
const rubber = M.rubber(0x1a1b1c);

/** Folded cloth lying flat: blankets, towels, shirts. `n` layers. */
export const foldedCloth = craft((m, w: number, d: number, n: number, color: number, stripe: number = -1) => {
  // Each piece is folded twice: two round folds in front, loose edges at the back
  const t = 0.021;
  for (let i = 0; i < n * 2; i++) {
    const c = M.cloth(shade(color, i % 2 ? 0.93 : 1));
    const k = Math.floor(i / 2);
    const x = (Math.sin(k * 7.3) * 0.5) * 0.014;
    const z = Math.cos(k * 5.1) * 0.006;
    sweep(m, [[x - w / 2 + (i % 2) * 0.004, t * (i + 0.5), z], [x + w / 2 - (i % 2) * 0.004, t * (i + 0.5), z]], () => ringOf(d, t * 1.04, t * 0.5, 2), c, { steps: 1 });
    if (stripe >= 0) for (const q of [-0.3, -0.36]) m.box(0.02, t * 0.8, 0.003, M.cloth(stripe), { at: [x + w * q, t * i + t * 0.1, z + d / 2 - 0.001], bevel: 0 });
  }
});

export type Garment = 'shirt' | 'jumper' | 'vest' | 'coat' | 'raincoat' | 'dress' | 'suit' | 'overalls' | 'pyjamas' | 'labcoat' | 'child';

interface Cut {
  /** Length from the shoulder, half width at chest and hem, half depth */
  len: number;
  chest: number;
  hem: number;
  thick: number;
  /** Sleeve length, 0 = none; radius at the cuff */
  sleeve: number;
  cuff: number;
  /** Trouser legs below the body */
  legs: number;
}
const CUTS: Record<Garment, Cut> = {
  shirt: { len: 0.74, chest: 0.25, hem: 0.26, thick: 0.06, sleeve: 0.56, cuff: 0.045, legs: 0 },
  jumper: { len: 0.64, chest: 0.26, hem: 0.23, thick: 0.08, sleeve: 0.55, cuff: 0.045, legs: 0 },
  vest: { len: 0.66, chest: 0.21, hem: 0.22, thick: 0.04, sleeve: 0, cuff: 0, legs: 0 },
  coat: { len: 1.05, chest: 0.27, hem: 0.31, thick: 0.1, sleeve: 0.6, cuff: 0.06, legs: 0 },
  raincoat: { len: 1.0, chest: 0.28, hem: 0.36, thick: 0.1, sleeve: 0.58, cuff: 0.07, legs: 0 },
  dress: { len: 1.05, chest: 0.2, hem: 0.34, thick: 0.07, sleeve: 0.2, cuff: 0.07, legs: 0 },
  suit: { len: 0.76, chest: 0.26, hem: 0.26, thick: 0.08, sleeve: 0.6, cuff: 0.055, legs: 0 },
  overalls: { len: 0.72, chest: 0.26, hem: 0.25, thick: 0.08, sleeve: 0.56, cuff: 0.05, legs: 0.72 },
  pyjamas: { len: 0.7, chest: 0.26, hem: 0.27, thick: 0.05, sleeve: 0.5, cuff: 0.06, legs: 0 },
  labcoat: { len: 1.02, chest: 0.26, hem: 0.31, thick: 0.07, sleeve: 0.58, cuff: 0.055, legs: 0 },
  child: { len: 0.42, chest: 0.17, hem: 0.18, thick: 0.045, sleeve: 0.32, cuff: 0.035, legs: 0 },
};

/** Builds a garment whose collar sits at `at`; it keeps the folds of `seed` */
function sew(m: Model, kind: Garment, color: number, seed: number, at: V3 = [0, 0, 0], fat = 1, plain = false): void {
  const c = CUTS[kind];
  const r = dice(seed * 3 + kind.length);
  const mat: Matter = kind === 'raincoat' ? M.rubber(color, { rough: 0.3 }) : M.cloth(color);
  const trim = M.cloth(shade(color, 0.68));
  const shoulder = c.chest * 0.92;
  const folds = Array.from({ length: 7 }, () => ({ a: r() * 6.28, w: 0.25 + r() * 0.3, h: 0.012 + r() * 0.02, y: -c.len * (0.3 + r() * 0.8) }));
  // Half width, half depth and height from the hem up to the collar
  const rows: Array<[number, number, number]> = [
    [-c.len, c.hem, c.thick * 1.05],
    [-c.len * 0.72, mix(c.hem, c.chest, 0.4), c.thick * 1.0],
    [-c.len * 0.45, mix(c.hem, c.chest, kind === 'dress' ? 0.98 : 0.8), c.thick * (kind === 'dress' ? 0.8 : 1)],
    [-0.24, c.chest, c.thick * 1.1],
    [-0.13, shoulder, c.thick * 0.85],
    [-0.085, shoulder * 0.72, c.thick * 0.75],
    [-0.04, 0.085, 0.05],
    [-0.012, 0.068, 0.046],
  ];
  const wall = (a: number, v: number, off = 0): V3 => {
    const f = v * (rows.length - 1);
    const i = Math.min(rows.length - 2, Math.floor(f));
    const [y0, w0, d0] = rows[i];
    const [y1, w1, d1] = rows[i + 1];
    const y = mix(y0, y1, f - i);
    let k = 1;
    const free = clamp((-0.12 - y) / 0.3);
    for (const q of folds) {
      let da = Math.abs(a - q.a) % 6.283;
      if (da > Math.PI) da = 6.283 - da;
      k += (q.h / c.thick) * Math.exp(-(da * da) / (q.w * q.w * 0.5)) * free * clamp((q.y - y) * 3 + 0.8);
    }
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    // Flattened oval: cloth hangs flat in front and behind
    const n = Math.pow(Math.pow(Math.abs(sx), 2.6) + Math.pow(Math.abs(cz), 2.6), -1 / 2.6);
    return [at[0] + sx * n * mix(w0, w1, f - i) * mix(1, k, 0.25), at[1] + y, at[2] + (cz * n * mix(d0, d1, f - i) * k + off * Math.sign(cz || 1)) * fat];
  };
  m.surface(plain ? 14 : 24, plain ? rows.length - 1 : rows.length * 2 - 2, (u, v) => wall(u * 6.283, v), mat, { closeU: true, leaf: true, size: [1.1, c.len] });
  const front = (x: number, v: number, off = 0.004): V3 => {
    // A strip on the chest that follows the folds; x in metres from the middle
    const p = wall(Math.asin(clamp(x / Math.max(0.05, c.chest), -0.9, 0.9)), v, off);
    return [at[0] + x, p[1], p[2]];
  };
  const strip = (x0: (v: number) => number, x1: (v: number) => number, v0: number, v1: number, matter: Matter, off = 0.004, n = 8) =>
    m.surface(2, n, (u, v) => front(mix(x0(v), x1(v), u), mix(v0, v1, v), off), matter, { leaf: true, size: [0.1, 0.3] });

  if (c.sleeve > 0) {
    for (const s of [-1, 1]) {
      const droop = 0.02 + r() * 0.05;
      const ahead = (r() - 0.35) * 0.05;
      const pts: Array<[V3, number]> = [
        [[s * (shoulder - 0.045), -0.115, 0], c.thick * 0.8],
        [[s * (shoulder + 0.02), -0.19, 0], c.cuff * 1.75],
        [[s * (shoulder + droop), -0.13 - c.sleeve * 0.42, ahead * 0.5], c.cuff * 1.45],
        [[s * (shoulder + droop * 0.8), -0.13 - c.sleeve * 0.75, ahead], c.cuff * 1.2],
        [[s * (shoulder + droop * 0.6), -0.13 - c.sleeve, ahead * 1.3], c.cuff],
      ];
      const ring = (u: number, v: number, grow = 1): V3 => {
        const f = (1 - v) * (pts.length - 1);
        const i = Math.min(pts.length - 2, Math.floor(f));
        const t = f - i;
        const p = [0, 1, 2].map((q) => mix(pts[i][0][q], pts[i + 1][0][q], t));
        const rad = mix(pts[i][1], pts[i + 1][1], t) * grow * (1 + 0.1 * Math.sin(f * 7 + u * 6.283 + seed));
        const a = u * 6.283;
        return [at[0] + p[0] + Math.sin(a) * rad * 0.8, at[1] + p[1], at[2] + (p[2] + Math.cos(a) * rad * 0.95) * fat];
      };
      m.surface(plain ? 6 : 10, plain ? 4 : 9, (u, v) => ring(u, v), mat, { closeU: true, leaf: true });
      if (!plain && kind !== 'dress' && kind !== 'coat' && kind !== 'raincoat') m.surface(10, 1, (u, v) => ring(u, v * 0.07, 1.07), kind === 'jumper' ? trim : mat, { closeU: true, leaf: true });
    }
  }
  if (c.legs > 0) {
    for (const s of [-1, 1]) {
      const sway = (r() - 0.5) * 0.05;
      m.surface(12, 5, (u, v) => {
        const a = u * 6.283;
        const down = 1 - v;
        const rad = mix(0.125, 0.095, down) * (1 + 0.07 * Math.sin(a * 3 + down * 5 + seed));
        return [at[0] + s * mix(0.12, 0.135, down) + Math.sin(a) * rad, at[1] - c.len + 0.03 - down * c.legs, at[2] + (sway * down + Math.cos(a) * rad * 0.62) * fat];
      }, mat, { closeU: true, leaf: true });
    }
    m.surface(24, 1, (u, v) => { const p = wall(u * 6.283, 0.17 + v * 0.05); return [at[0] + (p[0] - at[0]) * 1.02, p[1], at[2] + (p[2] - at[2]) * 1.07]; }, trim, { closeU: true, leaf: true });
  }
  // Collar, front and pockets
  if (plain) {
    m.surface(10, 1, (u, v) => { const a = u * 6.283; return [at[0] + Math.sin(a) * mix(0.095, 0.066, v), at[1] - 0.045 + v * 0.055, at[2] + Math.cos(a) * mix(0.07, 0.05, v) * fat]; }, kind === 'shirt' || kind === 'dress' ? mat : trim, { closeU: true, leaf: true, size: [0.4, 0.05] });
    return;
  }
  const collar = (h: number, flare: number, matter: Matter, gap = 0) =>
    m.surface(16, 1, (u, v) => {
      const a = mix(gap, 6.283 - gap, u);
      const k = 1.02 + (1 - v) * flare;
      return [at[0] + Math.sin(a) * 0.066 * k, at[1] - 0.012 + v * h - (1 - v) * h * 0.75, at[2] + Math.cos(a) * 0.05 * k * fat];
    }, matter, { leaf: true, size: [0.4, 0.05] });
  const buttons = (x: number, vs: number[], tone: number) => {
    for (const v of vs) {
      const p = front(x, v, 0.007);
      m.cyl(0.0075, 0.004, M.plastic(tone), { at: [p[0], p[1], p[2]], rot: [90, 0, 0], sides: 6, bevel: 0 });
    }
  };
  if (kind === 'shirt' || kind === 'pyjamas' || kind === 'child') {
    collar(0.036, 0.62, mat, 0.2);
    strip(() => -0.012, () => 0.012, 0, 0.93, trim);
    buttons(0, [0.1, 0.28, 0.46, 0.62, 0.78], 0xb8b2a0);
    if (kind !== 'child') strip(() => 0.07, () => 0.16, 0.5, 0.62, trim, 0.005, 2);
  }
  if (kind === 'pyjamas') for (const x of [-0.17, -0.11, -0.055, 0.055, 0.11, 0.17]) strip(() => x - 0.004, () => x + 0.004, 0.02, 0.74, M.cloth(shade(color, 1.5)), 0.003);
  if (kind === 'jumper') {
    collar(0.03, 0.15, trim);
    m.surface(24, 1, (u, v) => wall(u * 6.283, v * 0.09, 0.003), trim, { closeU: true, leaf: true });
  }
  if (kind === 'vest') collar(0.012, 0.35, trim);
  if (kind === 'suit' || kind === 'coat' || kind === 'labcoat' || kind === 'raincoat') {
    collar(0.036, 0.75, kind === 'raincoat' ? mat : trim, 0.5);
    if (kind === 'suit') {
      strip((v) => -0.004 - v * 0.05, (v) => 0.004 + v * 0.05, 0.42, 0.97, M.cloth(0xb9b7b0), 0.005);
      strip((v) => -0.012 - Math.sin(v * 3) * 0.008, (v) => 0.012 + Math.sin(v * 3) * 0.008, 0.45, 0.95, M.cloth(0x3a3c40), 0.01);
    }
    // Lapels
    for (const s of [-1, 1]) if (kind !== 'raincoat') strip((v) => s * (0.006 + v * 0.045), (v) => s * (0.016 + Math.sin(v * 2.7) * 0.085), 0.42, 0.95, trim, 0.012, 7);
    strip(() => 0.004, () => 0.009, 0.01, 0.44, trim, 0.004, 5);
    for (const s of [-1, 1]) strip(() => s * 0.1, () => s * 0.185, 0.27, 0.33, trim, 0.008, 1);
    buttons(-0.018, kind === 'suit' ? [0.3, 0.4] : [0.12, 0.24, 0.36, 0.46], kind === 'raincoat' ? TINT.brass : 0x2a2522);
  }
  if (kind === 'overalls') {
    collar(0.036, 0.6, mat, 0.3);
    strip(() => -0.006, () => 0.006, 0.05, 0.95, steel, 0.005);
    for (const s of [-1, 1]) strip(() => s * 0.06, () => s * 0.17, 0.5, 0.62, trim, 0.006, 2);
    strip(() => 0.07, () => 0.16, 0.65, 0.69, M.cloth(0xb8b09a), 0.008, 1);
  }
  if (kind === 'dress') {
    m.surface(24, 1, (u, v) => { const p = wall(u * 6.283, 0.3 + v * 0.035); return [at[0] + (p[0] - at[0]) * 1.02, p[1], at[2] + (p[2] - at[2]) * 1.05]; }, trim, { closeU: true, leaf: true });
    collar(0.02, 0.8, M.cloth(0xb9b4a6), 0.1);
  }
}

/** Garment on a wire or wooden hanger, hook at y = 0. Coats and overalls 1.1 to 1.5 m long, shirts 0.85 m. */
export const hungGarment = craft((m, kind: Garment, color: number, seed: number = 1, wooden: boolean = false, plain: boolean = false) => {
  const h = wooden ? M.wood(0x7a5230) : steel;
  const w = CUTS[kind].chest * 0.78;
  m.tube([[0.03, -0.015, 0], [0.022, 0.012, 0], [0, 0.016, 0], [-0.02, -0.004, 0], [-0.004, -0.035, 0], [0, -0.08, 0]], 0.0025, steel, { sides: 4 });
  if (wooden) m.tube([[-w, -0.185, 0], [-w * 0.45, -0.145, 0], [0, -0.08, 0], [w * 0.45, -0.145, 0], [w, -0.185, 0]], 0.011, h);
  else m.tube([[-w, -0.19, 0], [0, -0.085, 0], [w, -0.19, 0]], 0.0025, h, { corner: 0.01 });
  sways(m, (y) => clamp(-y * 0.12), () => sew(m, kind, color, seed, [0, -0.055, 0], 1, plain));
});

/** Garment on a coat peg: the same, but bunched up and slimmer. Peg at y = 0. */
export const peggedGarment = craft((m, kind: Garment, color: number, seed: number = 1) => {
  const c = new Model();
  sew(c, kind, color, seed + 4, [0, 0.0, 0]);
  sways(m, (y) => clamp(-y * 0.1), () => m.add(c, { at: [0, 0.01, 0.035], scale: [0.62, 1, 1.25], rot: [0, (dice(seed)() - 0.5) * 26, 0] }));
});

/**
 * `n` garments close together on a rail along X, `w` metres long, rail at y = 0. Give one kind, or leave it out
 * for somebody's whole wardrobe. `room` is how deep the cupboard is.
 */
export const clothesRail = craft((m, w: number, n: number, seed: number = 1, kind: Garment | 'mixed' = 'mixed', color: number = -1, room: number = 0.6) => {
  const r = dice(seed);
  m.tube([[-w / 2, 0, 0], [w / 2, 0, 0]], 0.011, steel);
  const kinds: Garment[] = ['shirt', 'shirt', 'jumper', 'coat', 'dress', 'pyjamas', 'overalls', 'shirt'];
  const tones = [0x5a6e7c, 0x7a4a36, 0x8d846e, 0x4a5a44, 0x3a4658, 0x8a6a34, 0x6a5068, 0x9a9484];
  const even = kind !== 'mixed';
  for (let i = 0; i < n; i++) {
    const k = kind === 'mixed' ? pick(r, kinds) : kind;
    const x = -w / 2 + ((i + 0.5) * w) / n + (even ? 0 : (r() - 0.5) * 0.03);
    const c = k === 'overalls' ? 'coat' : k;
    const wide = (CUTS[c].chest + (CUTS[c].sleeve > 0.3 ? 0.13 : 0.08)) * 2;
    m.add(hungGarment(c, color >= 0 ? color : pick(r, tones), even ? 1 : 1 + Math.floor(r() * 4), even || r() > 0.5, !even), { at: [x, 0.012, 0], rot: [0, even ? 90 : 90 + (r() - 0.5) * 20, 0], scale: [Math.min(1, room / wide), 1, Math.min(1, (w / n) * 6)] });
  }
});

// ------------------------------------------------------------------ wardrobe

/**
 * Wardrobe with a cornice and two doors, 1.15 x 2.05 x 0.6 m. `doors` closed, ajar or open; what hangs inside
 * follows from `seed`, and seed 0 leaves it empty but for hangers.
 */
export const wardrobe = craft((m, wood: number, doors: 'closed' | 'ajar' | 'open' = 'ajar', seed: number = 1) => {
  const c = timber(wood, { wear: 0.4 });
  const w = 1.15;
  const h = 1.86;
  const d = 0.56;
  carcass(m, w, h, d - 0.03, c, { at: [0, 0.1, -0.015], shelves: [h - 0.3], back: M.wood(shade(wood, 0.6)) });
  board(m, w + 0.02, 0.1, 0.03, c, { at: [0, 0, d / 2 - 0.04] });
  board(m, w, 0.1, 0.03, c, { at: [0, 0, -d / 2 + 0.03] });
  for (const s of [-1, 1]) m.box(0.03, 0.1, d - 0.05, c, { at: [s * (w / 2 - 0.015), 0, 0] });
  board(m, w + 0.03, 0.035, d + 0.02, c, { at: [0, h + 0.095, 0], bevel: 0.01 });
  board(m, w + 0.09, 0.04, d + 0.06, c, { at: [0, h + 0.13, 0.006], bevel: 0.015 });
  if (seed > 0) m.add(clothesRail(w - 0.08, 9, seed, 'mixed', -1, 0.46), { at: [0, h - 0.27, -0.02] });
  else {
    m.tube([[-w / 2 + 0.03, h - 0.27, -0.02], [w / 2 - 0.03, h - 0.27, -0.02]], 0.011, steel);
    for (const x of [-0.3, -0.05, 0.02]) m.add(bareHanger(), { at: [x, h - 0.258, -0.02], rot: [0, 80 + x * 40, 0] });
  }
  if (seed > 0) {
    const r = dice(seed);
    m.add(foldedCloth(0.38, 0.3, 3, pick(r, [0x7a4a3a, 0x5a6a52, 0x4a5c74])), { at: [-0.3, h - 0.178, 0] });
    m.box(0.34, 0.16, 0.26, M.paper(0x8a7450, { rough: 0.8 }), { at: [0.2, h - 0.178, 0], rot: [0, 7, 0], bevel: 0.004 });
    for (const x of [-0.36, -0.12, 0.2]) m.add(shoes(pick(r, [0x3a2418, 0x23262a, 0x5a3a28]), false), { at: [x, 0.125, 0.04], rot: [0, (r() - 0.5) * 16, 0] });
  }
  const angle = { closed: [0, 0], ajar: [0, 38], open: [118, 104] }[doors];
  const brass = M.polished(TINT.brass, { rough: 0.35, wear: 0.4 });
  for (const s of [-1, 1]) {
    // Door with two sunk panels, hinged on the outside
    const dw = w / 2 - 0.004;
    const door = new Model();
    const dh = h - 0.02;
    const f = 0.075;
    for (const x of [f / 2, dw - f / 2]) board(door, f, dh, 0.024, c, { at: [x, 0, 0.012] });
    for (const y of [0, 0.62, dh - f]) board(door, dw - f * 2 + 0.004, f, 0.024, c, { at: [dw / 2, y, 0.0115] });
    for (const [y0, y1] of [[f, 0.62], [0.62 + f, dh - f]]) {
      board(door, dw - f * 2 + 0.01, y1 - y0 + 0.01, 0.01, c, { at: [dw / 2, y0 - 0.005, 0.009], bevel: 0 });
      board(door, dw - f * 2 - 0.06, y1 - y0 - 0.06, 0.012, c, { at: [dw / 2, y0 + 0.03, 0.013], bevel: 0.006 });
    }
    if (s > 0) knob(door, [dw - 0.036, 0.9, 0.024], brass, 0.014);
    else pull(door, [dw - 0.036, 0.9, 0.024], 0.1, brass, true, 0.004);
    if (s > 0) door.box(dw - 0.2, 0.9, 0.004, M.polished(0xb4babc, { rough: 0.05 }), { at: [dw / 2, 0.76, -0.004], bevel: 0.001 });
    const a = angle[s > 0 ? 1 : 0];
    if (s < 0) m.add(door, { at: [-w / 2 + 0.002, 0.11, d / 2 - 0.03], rot: [0, -a, 0] });
    else m.add(door, { at: [w / 2 - 0.002, 0.11, d / 2 - 0.03], rot: [0, a, 0], scale: [-1, 1, 1] });
  }
  m.solid(w, 2.05, d);
});

const bareHanger = craft((m) => {
  m.tube([[0.03, -0.015, 0], [0.022, 0.012, 0], [0, 0.016, 0], [-0.02, -0.004, 0], [-0.004, -0.035, 0], [0, -0.08, 0]], 0.0025, steel, { sides: 4 });
  m.tube([[0, -0.08, 0], [0.21, -0.16, 0], [0.2, -0.175, 0], [-0.2, -0.175, 0], [-0.21, -0.16, 0], [0, -0.08, 0]], 0.0025, steel, { corner: 0.01, sides: 4 });
});

/** Empty wire hanger, hook at y = 0 */
export const hanger = bareHanger;

// ------------------------------------------------------------------ shoes

/** Rounded foot shape: half width at `z`, heel at -0.14, toe at 0.145 */
const last = (z: number): number => {
  const t = clamp((z + 0.14) / 0.285);
  const w = mix(0.034, 0.047, clamp((t - 0.25) / 0.45)) - 0.004 * Math.sin(clamp((t - 0.2) / 0.3) * Math.PI);
  return w * Math.pow(clamp(1 - Math.pow(Math.abs(t * 2 - 1), 7)), 0.42);
};

function footSole(s: Model, h: number, grow: number, side: number, mat: Matter): void {
  const zs = Array.from({ length: 13 }, (_, i) => -0.14 * grow + ((1 - Math.cos((i / 12) * Math.PI)) / 2) * 0.285 * grow);
  const pts = zs.map((z): [number, number] => [last(z / grow) * grow, z]);
  const ring = [...pts, ...pts.slice(1, -1).reverse().map(([a, z]): [number, number] => [-a, z])];
  s.plate(ring.map(([a, z]): [number, number] => [a + side * Math.max(0, z) * 0.05, -z]), h, mat, { rot: [-90, 0, 0], bevel: 0.002 });
}

function shoe(m: Model, x: number, color: number, polished: boolean, side: number, turn = 0): void {
  const c = polished ? M.leather(color, { rough: 0.14, wear: 0.1 }) : M.leather(color, { wear: 0.7 });
  const s = new Model();
  footSole(s, 0.012, 1.05, side, M.rubber(0x1c1512));
  s.box(0.062, 0.02, 0.062, rubber, { at: [0, 0, -0.105], bevel: 0.004 });
  // Upper: from the heel over the ankle opening down to a low toe
  const top: Array<[number, number]> = [[-0.142, 0.02], [-0.136, 0.055], [-0.125, 0.077], [-0.07, 0.066], [-0.02, 0.075], [0.02, 0.066], [0.06, 0.05], [0.1, 0.042], [0.128, 0.034], [0.141, 0.018], [0.145, 0.001]];
  s.surface(10, top.length + 3, (u, v) => {
    const f = (1 - v) * (top.length - 1);
    const i = Math.min(top.length - 2, Math.floor(f));
    const z = mix(top[i][0], top[i + 1][0], f - i);
    const h = mix(top[i][1], top[i + 1][1], f - i);
    const a = (u - 0.5) * Math.PI;
    const w = Math.max(0.006, last(z * 0.985));
    const k = z < 0 ? 0.62 : 0.8;
    return [Math.sign(a) * Math.pow(Math.abs(Math.sin(a)), k) * w + side * Math.max(0, z) * 0.05, 0.011 + Math.pow(Math.max(0, Math.cos(a)), 0.7) * h, z];
  }, c, { leaf: true, size: [0.2, 0.3] });
  // Dark inside, a rolled rim, laces over the tongue
  const rim: V3[] = Array.from({ length: 12 }, (_, i): V3 => { const a = (i / 12) * 6.283; return [Math.sin(a) * 0.026, 0.079 + Math.cos(a) * 0.003 - Math.sin(a) * Math.sin(a) * 0.007, -0.068 + Math.cos(a) * 0.05]; });
  s.surface(12, 1, (u, v) => { const p = rim[Math.round(u * 12) % 12]; return [p[0] * (1 - v), p[1] + 0.001, -0.068 + (p[2] + 0.068) * (1 - v)]; }, M.cloth(0x141210), { closeU: true });
  s.tube(rim, 0.004, c, { closed: true, sides: 5, segments: 16 });
  for (let i = 0; i < 3; i++) s.tube([[-0.017, 0.08 - i * 0.008, 0.002 + i * 0.017], [0, 0.087 - i * 0.009, 0.004 + i * 0.017], [0.017, 0.08 - i * 0.008, 0.006 + i * 0.017]], 0.002, M.cloth(shade(color, polished ? 0.5 : 1.8)), { sides: 4, segments: 4 });
  m.add(s, { at: [x, 0, 0], rot: [0, turn, 0] });
}

/** Pair of shoes standing side by side. `polished` = Crane keeps them so. */
export const shoes = craft((m, color: number, polished: boolean = false) => {
  shoe(m, -0.055, color, polished, -1, polished ? 0 : 4);
  shoe(m, 0.055, color, polished, 1, polished ? 0 : -7);
});

function boot(m: Model, x: number, color: number, h: number, wellington: boolean, side: number, turn: number, tip = 0): void {
  const c = wellington ? M.rubber(color, { rough: 0.42, wear: 0.5 }) : M.leather(color, { wear: 0.85 });
  const s = new Model();
  // Rings from the sole over the foot and up the shaft
  const rows: Array<[number, number, number, number]> = [[0.012, 0.044, 0.145, 0], [0.05, 0.048, 0.138, -0.002], [0.085, 0.045, 0.105, -0.025], [0.115, 0.043, 0.07, -0.055], [0.16, 0.043, 0.056, -0.068], [h * 0.7, 0.054, 0.06, -0.066], [h, 0.056, 0.062, -0.064]];
  const lean = wellington ? 0.012 * side : 0;
  const at = (a: number, f: number, grow = 1): V3 => {
    const i = Math.min(rows.length - 2, Math.floor(f));
    const q = [0, 1, 2, 3].map((k) => mix(rows[i][k], rows[i + 1][k], f - i));
    // Rounder than an oval round the toes, round at the shaft
    const n = Math.pow(Math.pow(Math.abs(Math.sin(a)), 2.7) + Math.pow(Math.abs(Math.cos(a)), 2.7), -1 / 2.7);
    const k = mix(n, 1, clamp(f / 4)) * grow;
    return [Math.sin(a) * q[1] * k + lean * (q[0] / h), q[0], q[3] + Math.cos(a) * q[2] * k];
  };
  s.surface(14, 14, (u, v) => at(u * 6.283, v * (rows.length - 1)), c, { closeU: true, leaf: true });
  s.surface(14, 1, (u, v) => at(u * 6.283, rows.length - 1.35 + v * 0.35, 1.06), wellington ? M.rubber(shade(color, 0.7)) : M.leather(shade(color, 0.7)), { closeU: true, leaf: true });
  s.surface(14, 1, (u, v) => { const p = at(u * 6.283, 0.1, 1.05); return [p[0], v * 0.028, p[2]]; }, wellington ? M.rubber(0x8d7f56) : rubber, { closeU: true, leaf: true });
  s.surface(14, 1, (u, v) => { const p = at(-u * 6.283, 0.1, 1.05 * (1 - v * 0.99)); return [p[0], 0.001, p[2]]; }, rubber, { closeU: true });
  if (!wellington) for (let i = 0; i < 6; i++) s.tube([[-0.024, 0.1 + i * 0.026, 0.035 - i * 0.008], [0.024, 0.103 + i * 0.026, 0.034 - i * 0.008]], 0.0028, M.cloth(0x8a7a50), { sides: 4 });
  m.add(s, tip ? { at: [x, 0.05, 0], rot: [0, turn, tip] } : { at: [x, 0, 0], rot: [0, turn, 0] });
}

/** Pair of laced work boots, 0.28 m high; one fell over when `kicked` */
export const workBoots = craft((m, color: number = 0x4a3220, kicked: boolean = false) => {
  boot(m, -0.065, color, 0.27, false, -1, 6);
  boot(m, kicked ? 0.2 : 0.065, color, 0.27, false, 1, kicked ? -38 : -8, kicked ? -84 : 0);
});

/** Pair of rubber boots, 0.36 m high */
export const wellingtons = craft((m, color: number, kicked: boolean = false, scale: number = 1) => {
  const p = new Model();
  boot(p, -0.068, color, 0.36, true, -1, 5);
  boot(p, kicked ? 0.24 : 0.07, color, 0.36, true, 1, kicked ? -50 : -9, kicked ? -82 : 0);
  m.add(p, { scale });
});

/** Row of `n` pairs of boots along the wall, big and small, toes out, all belonging to different people */
export const bootRow = craft((m, n: number, seed: number = 1) => {
  const r = dice(seed);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.31;
    const k = r();
    const yaw = (r() - 0.5) * 14;
    const z = (r() - 0.5) * 0.05;
    if (k < 0.5) m.add(workBoots(pick(r, [0x4a3220, 0x2c2a28, 0x5a4028]), r() > 0.85), { at: [x, 0, z], rot: [0, yaw, 0] });
    else if (k < 0.75) m.add(wellingtons(pick(r, [0x3f5a3a, 0x2e3a48, 0x8a6a24]), false), { at: [x, 0, z], rot: [0, yaw, 0] });
    else if (k < 0.9) m.add(shoes(pick(r, [0x3a2418, 0x5a3020])), { at: [x, 0, z], rot: [0, yaw, 0] });
    else m.add(wellingtons(0x9a4a30, false, 0.62), { at: [x, 0, z + 0.03], rot: [0, yaw, 0] });
  }
});

/** Pair of slippers left where the bed begins */
export const slippers = craft((m, color: number) => {
  for (const s of [-1, 1]) {
    const p = new Model();
    p.plate([[-0.036, -0.12], [0.036, -0.12], [0.044, 0.06], [0.026, 0.125], [-0.026, 0.125], [-0.044, 0.06]], 0.014, M.cloth(shade(color, 0.6)), { at: [0, 0.014, 0], rot: [90, 0, 0], bevel: 0.004 });
    p.surface(8, 4, (u, v) => {
      const a = (u - 0.5) * Math.PI;
      const z = 0.115 - v * 0.13;
      const w = 0.044 * Math.sqrt(Math.max(0.05, 1 - Math.pow(Math.max(0, z - 0.02) / 0.115, 3)));
      return [Math.sin(a) * w, 0.012 + Math.cos(a) * mix(0.012, 0.052, Math.sqrt(v)), z];
    }, M.cloth(color), { leaf: true });
    p.ball(0.014, M.cloth(shade(color, 1.8)), { at: [0, 0.058, 0.02], sides: 7 });
    m.add(p, { at: [s * 0.055 + (s > 0 ? 0.03 : 0), 0, s > 0 ? 0.05 : 0], rot: [0, s > 0 ? -24 : 4, 0] });
  }
});

// ------------------------------------------------------------------ washing

const peg = (m: Model, x: number, y: number, z = 0): void => {
  for (const s of [-1, 1]) m.box(0.011, 0.07, 0.007, M.wood(0xa08a5c), { at: [x, y - 0.045, z + s * 0.0055], rot: [s * 5, 0, 0], bevel: 0 });
};

/** Sheet, towel or pillowcase folded over the line. `w` x `h`, line at y = 0. */
export const linenOnLine = craft((m, w: number, h: number, color: number, seed: number = 1) => {
  sways(m, (y) => clamp(-y * 0.42), () => {
    hang(m, w, h, M.cloth(color), { at: [0, 0.004, 0.008], pleats: Math.max(2, w * 2.2), depth: 0.05, seed, nv: 5, hem: (u) => Math.sin(u * 5 + seed) * 0.03 });
    hang(m, w * 0.99, h * 0.82, M.cloth(shade(color, 0.93)), { at: [0.01, 0.004, -0.012], pleats: Math.max(2, w * 2.2), depth: 0.04, seed: seed + 3, nv: 4 });
    hang(m, w, 0.05, M.cloth(shade(color, 0.86)), { at: [0, -h + 0.052, 0.013], pleats: Math.max(2, w * 2.2), depth: 0.05, seed, nv: 1 });
  });
  for (const s of [-1, 1]) peg(m, s * (w / 2 - 0.05), 0.012);
  if (w > 0.9) peg(m, 0.03, 0.012);
});

/** Shirt, overalls or whatever pegged to the line by its shoulders; line at y = 0 */
export const garmentOnLine = craft((m, kind: Garment, color: number, seed: number = 1) => {
  sways(m, (y) => clamp(-y * 0.3), () => sew(m, kind, color, seed, [0, 0.085, 0], 0.62));
  for (const s of [-1, 1]) peg(m, s * CUTS[kind].chest * 0.72, 0.012);
});

/** One long sock on a peg */
export const sockOnLine = craft((m, color: number, stripe: number = -1, seed: number = 1) => {
  const turn = seed % 2 ? 1 : -1;
  sways(m, (y) => clamp(-y * 0.8), () => {
    const path: Array<[number, number, number]> = [[0, 0, 0.034], [0.002, -0.12, 0.032], [0, -0.22, 0.03], [turn * 0.02, -0.28, 0.034], [turn * 0.08, -0.31, 0.03], [turn * 0.14, -0.33, 0.012]];
    const bands = stripe >= 0 ? 7 : 1;
    for (let b = 0; b < bands; b++) {
      m.surface(8, stripe >= 0 ? 2 : 10, (u, v) => {
        const f = ((b + 1 - v) / bands) * (path.length - 1);
        const i = Math.min(path.length - 2, Math.floor(f));
        const q = [0, 1, 2].map((k) => mix(path[i][k], path[i + 1][k], f - i));
        const a = u * 6.283;
        // Section turns with the foot
        const bend = clamp((f - 2.2) / 2);
        return [q[0] + Math.sin(a) * q[2] * (1 - bend * 0.5), q[1] + Math.sin(a) * q[2] * bend * 0.9 * turn, Math.cos(a) * q[2] * 0.35];
      }, M.cloth(b % 2 && stripe >= 0 ? stripe : color), { closeU: true, leaf: true });
    }
  });
  peg(m, 0, 0.014);
});

/**
 * Washing line along X with its ends at y = 0, `len` metres long, for spanning a corridor (6 to 12 m). It sags in
 * the middle, and shirts, sheets, socks and overalls sway on it. `fill` 0..1 = how full it is.
 */
export const washingLine = craft((m, len: number, seed: number = 1, fill: number = 0.85, sag: number = 0.28) => {
  const r = dice(seed);
  const y = (x: number) => -sag * (1 - Math.pow((x * 2) / len, 2));
  m.tube(Array.from({ length: 9 }, (_, i): V3 => [(i / 8 - 0.5) * len, y((i / 8 - 0.5) * len), 0]), 0.0045, M.cloth(0xa39a80), { sides: 4, segments: Math.max(8, Math.round(len * 2)) });
  for (const s of [-1, 1]) m.lathe([[0.012, 0], [0.022, 0.006], [0.012, 0.012]], steel, { at: [(s * len) / 2, 0, 0], rot: [90, 0, 0], sides: 10 });
  const soft = [0xb3ae9f, 0x7f8f98, 0xa8876a, 0x8a9a7c, 0x9a7a80, 0xb09a5e];
  const strong = [0x4a6078, 0x8a4a34, 0x50663f, 0xa8772a, 0x6a4a6a, 0x34606a];
  let x = -len / 2 + 0.45;
  while (x < len / 2 - 0.5) {
    if (r() > fill) {
      x += 0.3 + r() * 0.5;
      continue;
    }
    const k = r();
    const left = len / 2 - 0.35 - x;
    if (k < 0.24 && left > 1.3) {
      const w = 0.9 + r() * 0.5;
      m.add(linenOnLine(Math.round(w * 10) / 10, 1.05, pick(r, soft), 1 + Math.floor(r() * 3)), { at: [x + w / 2, y(x + w / 2) + 0.02, 0] });
      x += w + 0.12;
    } else if (k < 0.62) {
      const kind = pick(r, ['shirt', 'shirt', 'jumper', 'pyjamas', 'vest', 'child', 'dress'] as Garment[]);
      const half = CUTS[kind].chest + (CUTS[kind].sleeve > 0 ? 0.09 : 0.02);
      m.add(garmentOnLine(kind, pick(r, r() > 0.45 ? strong : soft), 1 + Math.floor(r() * 3)), { at: [x + half, y(x + half), 0] });
      x += half * 2 + 0.05;
    } else if (k < 0.74) {
      m.add(garmentOnLine('overalls', pick(r, [0x3f566a, 0x8a5a2a, 0x5a6248]), 1 + Math.floor(r() * 2)), { at: [x + 0.36, y(x + 0.36), 0] });
      x += 0.78;
    } else if (k < 0.88) {
      const w = 0.45;
      m.add(linenOnLine(w, 0.6, pick(r, strong), 2), { at: [x + w / 2, y(x + w / 2) + 0.01, 0] });
      x += w + 0.08;
    } else {
      const c = pick(r, strong);
      const n = 2 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) m.add(sockOnLine(c, i % 2 ? 0xb3ae9f : -1, i), { at: [x + 0.06 + i * 0.13, y(x + 0.06 + i * 0.13), 0] });
      x += n * 0.13 + 0.12;
    }
  }
});

/** Clothes horse of wooden rods, folded out like an A, with washing on it. 0.9 x 1.05 x 0.6 m. */
export const clothesHorse = craft((m, color: number, seed: number = 1) => {
  const c = M.wood(0x8a6a3e);
  for (const x of [-0.44, 0.44]) for (const s of [-1, 1]) board(m, 0.024, 1.1, 0.03, c, { at: [x + s * 0.013, 0.0, s * 0.28], rot: [-s * 15, 0, 0] });
  const rods: Array<[number, number]> = [];
  for (const y of [0.3, 0.62, 1.02]) for (const s of [-1, 1]) rods.push([y, s * (0.28 - y * 0.268)]);
  for (const [y, z] of rods) m.tube([[-0.45, y, z], [0.45, y, z]], 0.009, c);
  const r = dice(seed);
  drape(m, M.cloth(color), { w: 0.5, d: 0.03, top: 1.036, drop: [0, 0, 0.32, 0.36], round: 0.012, ripple: 0.02, cell: 0.05, seed }, { at: [-0.13, 0, 0] });
  drape(m, M.cloth(0xb0aa9a), { w: 0.34, d: 0.02, top: 0.634, drop: [0, 0, 0.18, 0.24], round: 0.01, ripple: 0.018, cell: 0.05, seed: seed + 2 }, { at: [0.2, 0, 0.114] });
  for (let i = 0; i < 3; i++) drape(m, M.cloth(pick(r, [0x7a4a3a, 0x4a6078, 0x8a7a44])), { w: 0.09, d: 0.02, top: 0.634, drop: [0, 0, 0.16, 0.18], round: 0.01, ripple: 0.008, cell: 0.03, seed: i }, { at: [-0.32 + i * 0.13, 0, 0.114] });
});

/** Oval laundry basket of wicker or plastic, heaped. 0.62 x 0.42 m. */
export const laundryBasket = craft((m, basket: number, cloth: number, wicker: boolean = true, seed: number = 1) => {
  const c = wicker ? M.cloth(basket, { rough: 0.7 }) : M.plastic(basket);
  const n = wicker ? 9 : 5;
  const ring = (t: number): [number, number] => [mix(0.24, 0.31, t), mix(0.15, 0.21, t)];
  for (let i = 0; i < n; i++) {
    const [a, b] = ring(i / (n - 1));
    const y = 0.012 + (i / (n - 1)) * 0.27;
    m.tube(Array.from({ length: 20 }, (_, k): V3 => [Math.sin((k / 20) * 6.283) * a, y + (wicker ? Math.sin(k * 3.14159 + i * 3.14) * 0.004 : 0), Math.cos((k / 20) * 6.283) * b]), wicker ? 0.014 : 0.011, c, { closed: true, sides: 5, segments: 24 });
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 6.283;
    const [a0, b0] = ring(0);
    const [a1, b1] = ring(1);
    m.tube([[Math.sin(a) * a0, 0.01, Math.cos(a) * b0], [Math.sin(a) * a1, 0.285, Math.cos(a) * b1]], wicker ? 0.009 : 0.013, c, { sides: 4 });
  }
  m.surface(20, 1, (u, v) => { const [a, b] = ring(0.02); return [Math.sin(u * 6.283) * a * (1 - v * 0.98), 0.012, Math.cos(u * 6.283) * b * (1 - v * 0.98)]; }, c, { closeU: true });
  for (const s of [-1, 1]) m.tube([[s * 0.3, 0.27, -0.07], [s * 0.345, 0.33, -0.04], [s * 0.345, 0.33, 0.04], [s * 0.3, 0.27, 0.07]], 0.011, c);
  // Heap: three cloths pushed into each other
  const r = dice(seed);
  [[-0.08, 0.02, cloth], [0.11, -0.03, 0xa9a392], [0.03, 0.05, shade(cloth, 0.6)]].forEach(([x, z, tone], i) => {
    const f = crumple(r, 0.5, 0.4, 12, 0.07);
    m.surface(16, 10, (u, v) => {
      const a = u * 6.283;
      const q = Math.max(0.01, v);
      const px = Math.sin(a) * (1 - q) * 0.21;
      const pz = Math.cos(a) * (1 - q) * 0.15;
      return [x + px, 0.2 + i * 0.012 + Math.sin(q * 1.57) * 0.14 + f(px, pz) * q, z + pz];
    }, M.cloth(tone), { closeU: true, leaf: true });
  });
  // A sleeve hangs over the rim
  drape(m, M.cloth(cloth), { w: 0.1, d: 0.1, top: 0.31, drop: [0, 0, 0, 0.17], round: 0.02, ripple: 0.012, cell: 0.03, seed }, { at: [0.12, 0, 0.14], rot: [0, 14, 0] });
});

/** Ironing board, 1.3 m long, standing across, with a shirt half done. `iron` adds the iron. */
export const ironingBoard = craft((m, cover: number, shirt: number = 0x7f8f98, iron: boolean = true) => {
  const y = 0.86;
  const out: Array<[number, number]> = [[0.62, -0.17], [0.62, 0.17], [-0.2, 0.17], [-0.45, 0.13], [-0.6, 0.06], [-0.64, 0], [-0.6, -0.06], [-0.45, -0.13], [-0.2, -0.17]];
  m.plate(out, 0.012, steel, { at: [0, y - 0.012, 0], rot: [-90, 0, 0], bevel: 0.002 });
  m.plate(out.map(([a, b]): [number, number] => [a * 1.012, b * 1.04]), 0.026, M.cloth(cover), { at: [0, y, 0], rot: [-90, 0, 0], bevel: 0.012 });
  for (const z of [-0.12, 0.12]) {
    m.tube([[-0.42, y - 0.012, z * 0.4], [0.4, 0.02, z]], 0.011, steel);
    m.tube([[0.42, y - 0.012, z], [-0.36, 0.02, z * 1.3]], 0.011, steel);
  }
  m.tube([[0.4, 0.015, -0.2], [0.4, 0.015, 0.2]], 0.013, rubber);
  m.tube([[-0.36, 0.015, -0.24], [-0.36, 0.015, 0.24]], 0.013, rubber);
  if (shirt >= 0) drape(m, M.cloth(shirt), { w: 0.5, d: 0.33, top: y + 0.032, drop: [0, 0, 0.3, 0.34], round: 0.03, ripple: 0.03, cell: 0.05, seed: 3, lift: crumple(dice(4), 0.5, 0.33, 5, 0.012) }, { at: [0.0, 0, 0] });
  if (iron) m.add(flatIron(0x8a4a34), { at: [0.45, y + 0.026, 0], rot: [0, 90, 0] });
  m.solid(1.2, 0.88, 0.36);
});

/** Electric iron standing on its heel, 0.24 m high, with a cloth cable */
export const flatIron = craft((m, color: number) => {
  const sole: Array<[number, number]> = [[-0.055, 0], [0.055, 0], [0.058, 0.08], [0.03, 0.17], [0, 0.225], [-0.03, 0.17], [-0.058, 0.08]];
  m.plate(sole, 0.012, M.polished(0xa9adad, { rough: 0.2 }), { at: [0, 0.004, 0.045], rot: [-6, 0, 0], bevel: 0.003 });
  m.plate(sole.map(([a, b]): [number, number] => [a * 0.92, b * 0.94 + 0.004]), 0.05, M.gloss(color), { at: [0, 0.004, -0.004], rot: [-6, 0, 0], bevel: 0.018 });
  m.tube([[0, 0.045, 0.0], [0, 0.045, -0.055], [0, 0.17, -0.07], [0, 0.18, -0.02]], 0.013, M.plastic(0x1f2022), { corner: 0.03 });
  m.cyl(0.02, 0.012, M.plastic(0x1f2022), { at: [0, 0.105, -0.012], rot: [-96, 0, 0] });
  m.tube([[0, 0.05, -0.06], [0.03, 0.01, -0.1], [0.14, 0.006, -0.12], [0.2, 0.006, -0.02]], 0.004, M.cloth(0x6a5a40));
});

export const clothesSamples = (): Samples => ({
  shirt: hungGarment('shirt', 0x7f8f98),
  jumper: hungGarment('jumper', 0x8a4a34, 2, true),
  coat: hungGarment('coat', 0x4a4238, 1, true),
  raincoat: hungGarment('raincoat', 0xa8842a, 3),
  dress: hungGarment('dress', 0x5a7068, 2),
  suit: hungGarment('suit', 0x5c6064, 1, true),
  'lab coat': hungGarment('labcoat', 0xb4b4ac, 1),
  overalls: hungGarment('overalls', 0x3f566a, 2),
  'pegged coat': peggedGarment('coat', 0x3a4a5a, 2),
  'wardrobe open': wardrobe(0x6a4426, 'open', 3),
  'wardrobe ajar': wardrobe(0x4f6058, 'ajar', 5),
  'wardrobe empty': wardrobe(0x7a5a36, 'open', 0),
  shoes: shoes(0x5a3020),
  'shoes polished': shoes(0x1a1a1c, true),
  'work boots': workBoots(0x4a3220, true),
  wellingtons: wellingtons(0x3f5a3a, true),
  'boot row': bootRow(6, 3),
  slippers: slippers(0x7a4a5a),
  'washing line': washingLine(8, 2),
  'washing line 12': washingLine(12, 7, 0.7),
  'clothes horse': clothesHorse(0x7a4a3a),
  'laundry basket': laundryBasket(0x9a7a48, 0x5a6e86),
  'laundry basket plastic': laundryBasket(0x4f7470, 0x8a4a3a, false, 3),
  'ironing board': ironingBoard(0x8a9a94),
  'folded blankets': foldedCloth(0.45, 0.35, 4, 0x6a7a62, 0xb0a88e),
});
