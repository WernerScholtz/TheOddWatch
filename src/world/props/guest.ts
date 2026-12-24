import { M, TINT } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT } from '../stage/prints';
import type { Samples } from './library';
import { blob, clamp, dice, drip, fbm, inStep, mark, mix, noise, pool, sharedPrint, smooth, strand, taper, tone, waist } from './organic';

/**
 * What one finds inside a living ship: its own teeth, gills, vessels and heart, and nine hundred years of things it
 * has swallowed without meaning to. It is friendly and not well; the hive is what is wrong with it.
 */

export const GUEST = {
  meat: M.flesh(0x8c3e46, { rough: 0.24 }),
  dark: M.flesh(0x4a2030, { rough: 0.22 }),
  pale: M.flesh(0xb8746c, { rough: 0.24 }),
  bone: M.stone(0x9c7a66, { rough: 0.5, wear: 0.2 }),
  enamel: M.ceramic(0xa89a78, { rough: 0.24, wear: 0.12 }),
  film: M.flesh(0xb05a66, { rough: 0.12, opacity: 0.46 }),
  slime: M.glass(0x8a6a62, 0.5, { rough: 0.03, wear: 0 }),
  vein: 0x4cd4e8,
} as const;

const TAU = Math.PI * 2;

/** One tooth, `h` high: a molar when it is wide, a fang when it is not */
export const tooth = prop((m, h: number = 1.8, w: number = 0.7, seed: number = 1) => {
  const fang = w / h < 0.34;
  const d = dice(seed * 13 + 1);
  m.surface(
    18,
    12,
    (u, v) => {
      const a = -u * TAU;
      const flute = 1 + 0.07 * Math.cos(a * (fang ? 7 : 4) + seed);
      const r = w * flute * (fang ? Math.pow(1 - v, 0.72) + 0.02 : v < 0.86 ? 0.82 + 0.2 * Math.sin(v * 2.8) : Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.86) / 0.14, 2))) * 0.98);
      const cusp = fang ? 0 : 0.13 * h * smooth(0.6, 1, v) * Math.cos(a * 2 + seed) * (r / w);
      return [Math.cos(a) * r + (fang ? 0.26 * h * v * v : 0), v * h + cusp - 0.1, Math.sin(a) * r * 0.86];
    },
    GUEST.enamel,
    { closeU: true, size: [w * 5, h] }
  );
  const from = mark(m);
  // Gum
  m.surface(20, 5, (u, v) => {
    const a = -u * TAU;
    const r = mix(w * 1.75, w * 0.98, v) * (1 + 0.12 * noise(Math.cos(a) * 2 + seed, Math.sin(a) * 2));
    return [Math.cos(a) * r, 0.34 * h * Math.sin(v * Math.PI * 0.5) * (0.6 + 0.4 * noise(a * 2, seed)) - 0.06, Math.sin(a) * r * 0.9];
  }, GUEST.pale, { closeU: true });
  tone(m, from, (_x, y) => 0.5 + clamp(y / (0.34 * h)) * 0.6);
  if (d() > 0.5) blob(m, [w * 0.7, h * 0.34, w * 0.5], [w * 0.22, w * 0.1, w * 0.12], M.paint(0x4a4428, { rough: 0.5 }), { sides: 8, rings: 5, lump: 0.4, seed });
  if (h > 0.9) m.solid(w * 1.8, h, w * 1.6);
});

/** The thing that hangs at the back of a throat, `len` long; hangs from y = 0 */
export const uvula = prop((m, len: number = 5) => {
  strand(m, [[0, 0.8, 0], [0.05, -len * 0.4, 0], [0, -len * 0.8, 0.06], [0, -len, 0.05]], (v) => 0.34 + 0.75 * Math.pow(1 - v, 5) + 0.46 * Math.exp(-Math.pow((v - 0.86) / 0.13, 2)), GUEST.pale, { sides: 14, segs: 22, lump: 0.1, seed: 3 });
  for (let i = 0; i < 3; i++) strand(m, [0.1, 0.35, 0.6, 0.84].map((v, k): V3 => [Math.cos(i * 2.1 + v * 2) * (0.4 + 0.1 * k), -v * len, Math.sin(i * 2.1 + v * 2) * (0.4 + 0.1 * k)]), taper(0.05, 0.015), M.glow(GUEST.vein, 0.8, 'pulse'), { sides: 4, segs: 12 });
  drip(m, [0, -len - 0.3, 0.05], 1.5, 0.09, GUEST.slime, 7);
});

/** A wall of gills: thin leaves side by side that let light through. `w` wide, `h` high, back at z = 0. */
export const gillFan = prop((m, w: number = 4, h: number = 3.4, seed: number = 1) => {
  const n = Math.round(w / 0.42);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) / n) * w;
    const k = Math.sin(((i + 0.5) / n) * Math.PI);
    const hh = h * (0.45 + 0.55 * k);
    const deep = 0.35 + 0.65 * k;
    m.surface(6, 10, (u, v) => {
      const y = v * hh + 0.3;
      const z = u * deep * Math.pow(Math.sin(v * Math.PI * 0.94 + 0.12), 0.6);
      return [x + 0.12 * Math.sin(v * 5 + i * 0.7 + seed) * u, y, z];
    }, GUEST.film, { sway: (u) => u * 0.12, size: [deep, hh] });
    const edge: V3[] = [0.04, 0.25, 0.5, 0.75, 0.96].map((v) => [x + 0.12 * Math.sin(v * 5 + i * 0.7 + seed), v * hh + 0.3, deep * Math.pow(Math.sin(v * Math.PI * 0.94 + 0.12), 0.6)]);
    const from = mark(m);
    strand(m, edge, waist(0.016, 0.026, 0.016, 2), M.glow(GUEST.vein, 0.9, 'chase'), { sides: 4, segs: 9 });
    inStep(m, from, i / n);
  }
  strand(m, [[-w / 2 - 0.2, 0.3, 0.1], [0, 0.12, 0.3], [w / 2 + 0.2, 0.3, 0.1]], 0.2, GUEST.meat, { sides: 8, lump: 0.25, seed });
  strand(m, [[-w / 2 - 0.2, 0.4, 0.05], [-w * 0.3, h * 0.92, 0.1], [0, h * 1.12, 0.1], [w * 0.3, h * 0.92, 0.1], [w / 2 + 0.2, 0.4, 0.05]], 0.22, GUEST.meat, { sides: 8, lump: 0.25, seed: seed + 1 });
  m.light([0, h * 0.5, 1.4], GUEST.vein, 2.6, 8);
});

/** Soft hill with buds on it, to walk round or over: glands, tonsils. `r` across. */
export const gland = prop((m, r: number = 0.8, seed: number = 1, lit: boolean = false) => {
  const from = mark(m);
  blob(m, [0, r * 0.3, 0], [r, r * 0.8, r * 0.94], GUEST.pale, { sides: 20, rings: 12, lump: 0.22, seed });
  tone(m, from, (x, y, z) => 0.42 + clamp(y / r) * 0.6 * (0.7 + 0.6 * fbm(x * 3, y * 3, z * 3 + seed)));
  const d = dice(seed + 5);
  for (let i = 0; i < 9; i++) {
    const a = d() * TAU;
    const f = d.between(0.2, 0.9);
    const p: V3 = [Math.cos(a) * r * f, r * 0.3 + r * 0.78 * Math.sqrt(1 - f * f), Math.sin(a) * r * f * 0.94];
    blob(m, p, r * d.between(0.07, 0.14), lit ? M.glow(GUEST.vein, 1.1, 'pulse') : GUEST.meat, { sides: 7, rings: 5 });
  }
  if (lit) m.light([0, r * 2 + 0.6, 0], GUEST.vein, 1, 5);
  if (r > 0.7) m.solid(r * 1.6, r, r * 1.5);
});

/** Vessel as thick as a tree that runs up a wall and into the vault; `up` high */
export const vessel = prop((m, up: number = 11, r: number = 0.5, seed: number = 1) => {
  const n = (k: number): number => (noise(k * 0.8, seed, 3) - 0.5) * 1.2;
  const pts: V3[] = [[0.4, -0.2, 0.2], [n(1), up * 0.2, 0.36], [n(2), up * 0.45, 0.4], [n(3), up * 0.7, 0.7], [n(4), up, 1.5]];
  strand(m, pts, (v) => r * (0.8 + 0.9 * Math.pow(1 - v, 7) + 0.1 * Math.sin(v * 40)), GUEST.dark, { sides: 12, segs: 34, lump: 0.1, seed });
  for (let i = 0; i < 2; i++) {
    const from = mark(m);
    strand(m, pts.map(([x, y, z], k): V3 => [x + Math.cos(k * 0.9 + i * 2.6) * r * 0.86, y, z + Math.abs(Math.sin(k * 0.9 + i * 2.6)) * r * 0.86]), 0.045, M.glow(GUEST.vein, 1.6, 'chase'), { sides: 5, segs: 30 });
    inStep(m, from, i * 0.5 + seed * 0.13);
  }
  m.solid(r * 2.4, up, r * 2.2, [0.1, 0, 0.3]);
});

/** The heart of the ship, `r` across, round its middle. `lit`: only what shines, a second model over the first. */
export const guestHeart = prop((m, r: number = 3.4, lit: boolean = false) => {
  const shape = (u: number, v: number, out = 0): V3 => {
    const a = -u * TAU;
    const f = v * Math.PI;
    const [cx, cy, cz] = [Math.cos(a) * Math.sin(f), -Math.cos(f), Math.sin(a) * Math.sin(f)];
    // Pointed below, two shoulders above, a furrow between them
    const wide = 0.74 + 0.42 * smooth(-1, 0.3, cy) - 0.2 * smooth(0.4, 1, cy) + 0.1 * cx * smooth(-0.6, 0.6, cy);
    const furrow = 1 - 0.17 * Math.exp(-Math.pow((cx * 0.9 + cy * 0.25) / 0.16, 2)) * smooth(0, 0.6, cz + 0.4) - 0.24 * Math.exp(-Math.pow(cx / 0.2, 2)) * smooth(0.45, 1, cy);
    const k = (r + out) * wide * furrow * (1 + 0.14 * (fbm(cx * 2, cy * 2, cz * 2 + 4) - 0.5));
    return [cx * k * 1.1 - cy * r * 0.2 + cy * cy * r * 0.1, cy * r * 1.12, cz * k * 0.92];
  };
  if (!lit) {
    const from = mark(m);
    m.surface(44, 30, (u, v) => shape(u, v), M.flesh(0x6e3842, { rough: 0.2 }), { closeU: true, size: [r * 3, r * 1.4] });
    tone(m, from, (x, y, z) => {
      const f = fbm(x * 0.6, y * 0.6, z * 0.6 + 7);
      const strands = 0.75 + 0.5 * Math.abs(Math.sin(Math.atan2(z, x) * 9 + y * 1.4 + f * 5));
      return [(0.3 + f * 0.9) * strands, (0.26 + f * 0.8) * strands, (0.36 + f * 0.7) * strands];
    });
    // Fat and strings
    for (let i = 0; i < 7; i++) {
      const u = i / 7 + 0.03;
      strand(m, [0.9, 0.78, 0.62, 0.45, 0.3].map((v, k) => shape(u + 0.05 * Math.sin(k * 1.3 + i), v, 0.02)), taper(0.2, 0.04), i % 2 ? GUEST.pale : GUEST.dark, { sides: 7, segs: 18, lump: 0.3, seed: i });
    }
    // Great vessels up into the vault
    for (const [x, z, w, h] of [[0.9, 0.1, 0.95, 7], [-1.1, 0.3, 0.8, 6.4], [0, -1, 0.7, 7.4], [1.8, -0.8, 0.45, 6]] as const) strand(m, [[x * 0.6, r * 0.75, z * 0.6], [x, r * 1.4, z], [x * 1.8 + 0.3, r * 1.1 + h * 0.5, z * 1.8], [x * 2.6, r + h, z * 2.8]], (v) => w * (1 - 0.25 * v + 0.05 * Math.sin(v * 46)), GUEST.dark, { sides: 14, segs: 30, lump: 0.08, seed: h });
    return;
  }
  const glow = M.glow(GUEST.vein, 2.6, 'pulse');
  for (let i = 0; i < 9; i++) {
    const u = i / 9;
    strand(m, [0.88, 0.74, 0.58, 0.42, 0.24, 0.12].map((v, k) => shape(u + 0.07 * Math.sin(k * 1.1 + i * 1.7), v, 0.06)), taper(0.12, 0.02), glow, { sides: 6, segs: 22 });
    for (let q = 0; q < 2; q++) strand(m, [0, 1, 2, 3].map((k) => shape(u + 0.02 + (q ? 1 : -1) * 0.025 * k, 0.62 - q * 0.2 - k * 0.05, 0.05)), taper(0.06, 0.01), glow, { sides: 5, segs: 9 });
  }
});

// ------------------------------------------------------------------ what it has swallowed

const tramSign = (words: string) =>
  sharedPrint(`guest-tram-${words}`, 512, 96, (g, w, h) => {
    g.fillStyle = '#15120e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4c25a';
    g.font = `700 ${h * 0.62}px ${FONT.sign}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(words, w / 2, h * 0.54);
  });

/** A tram car. Its lights are still on. Length along X, stands on y = 0. */
export const tram = prop((m, color: number = 0x2f5a4e, words: string = '7  Harbour') => {
  const paint = M.paint(color, { wear: 0.6 });
  const cream = M.paint(0xb9ad8c, { wear: 0.55 });
  const dark = M.paint(0x1d2023, { wear: 0.5 });
  const [L, W, H] = [9.4, 2.4, 3];
  m.box(L, 0.34, W * 0.92, dark, { at: [0, 0.42, 0], bevel: 0.05 });
  for (const x of [-2.9, -1.7, 1.7, 2.9]) for (const z of [-0.82, 0.82]) m.cyl(0.38, 0.14, dark, { at: [x, 0.36, z - 0.07], rot: [90, 0, 0], sides: 20, bevel: 0.03 });
  // Sides with seven windows, two of them gone
  const pane: Array<[number, number]> = [[-0.46, 1.5], [0.46, 1.5], [0.46, 2.42], [0.34, 2.54], [-0.34, 2.54], [-0.46, 2.42]];
  for (const side of [-1, 1]) {
    const holes = Array.from({ length: 7 }, (_, i) => pane.map(([x, y]): [number, number] => [x + (i - 3) * 1.16, y]));
    m.plate([[-L / 2 + 0.3, 0.72], [L / 2 - 0.3, 0.72], [L / 2 - 0.3, H - 0.25], [-L / 2 + 0.3, H - 0.25]], 0.06, cream, { at: [0, 0, side > 0 ? W / 2 - 0.06 : -W / 2], holes, bevel: 0.012 });
    m.box(L - 0.6, 0.62, 0.05, paint, { at: [0, 0.78, side * (W / 2 + 0.012)], bevel: 0.012 });
    m.box(L - 0.5, 0.06, 0.09, M.steel(TINT.brass, { rough: 0.35 }), { at: [0, 1.4, side * (W / 2 + 0.02)], bevel: 0.015 });
    for (let i = 0; i < 7; i++) if ((i + side) % 5 !== 1) m.box(0.9, 1.02, 0.02, M.glass(0xd8c088, 0.34, { rough: 0.1 }), { at: [(i - 3) * 1.16, 1.5, side * (W / 2 - 0.05)], bevel: 0 });
  }
  // Rounded ends with a lamp each
  for (const e of [-1, 1]) {
    m.surface(14, 1, (u, v) => {
      const a = (u - 0.5) * Math.PI;
      return [e * (L / 2 - 0.34 + Math.cos(a) * 0.5), 0.72 + v * (H - 0.97), (e > 0 ? 1 : -1) * -Math.sin(a) * (W / 2)];
    }, paint, { size: [2.6, 2] });
    m.box(0.04, 0.8, 1.5, M.glass(0xc8c0a0, 0.4, { rough: 0.08 }), { at: [e * (L / 2 + 0.16), 1.6, 0], bevel: 0 });
    m.ball(0.14, M.glow(0xffe2a0, e > 0 ? 3 : 0.6, 'faulty'), { at: [e * (L / 2 + 0.17), 1.12, 0], sides: 14 });
    m.print(tramSign(words), 1.5, 0.28, { at: [e * (L / 2 + 0.2), 2.62, 0], rot: [0, e * 90, 0], glow: 0.9 });
  }
  // Roof, seats, lamps
  m.surface(16, 10, (u, v) => {
    const x = (u - 0.5) * (L + 0.3);
    const z = (0.5 - v) * (W + 0.24);
    const e = Math.pow(Math.abs(z) / (W / 2 + 0.12), 4) * 0.3 + Math.pow(Math.abs(x) / (L / 2 + 0.15), 14) * 0.24;
    return [x, H + 0.1 - e, z];
  }, M.paint(0x6a6a5c, { wear: 0.6 }), { size: [L, W] });
  m.box(L * 0.7, 0.16, 0.7, cream, { at: [0, H - 0.02, 0], bevel: 0.05 });
  m.tube([[0.4, H + 0.1, 0], [1.9, H + 1.1, 0], [3.2, H + 1.3, 0.2]], 0.03, dark, { sides: 6 });
  for (let i = 0; i < 6; i++) m.box(0.46, 0.5, 0.9, M.wood(0x7a4e2a), { at: [(i - 2.5) * 1.3, 0.76, i % 2 ? 0.6 : -0.6], bevel: 0.03 });
  for (const x of [-2.6, 0, 2.6]) m.ball(0.12, M.glow(0xffd890, 2.6), { at: [x, H - 0.32, 0], sides: 12 }).light([x, 1.9, 0], 0xffcf88, 3, 7);
  m.solid(L, H, W);
});

/** Lighthouse, `h` to the gallery. Somebody forgot to tell the lamp. */
export const lighthouse = prop((m, h: number = 9) => {
  const white = M.stone(0xb8b2a2, { wear: 0.5 });
  const red = M.stone(0x8a3128, { wear: 0.5 });
  const iron = M.paint(0x23282b, { wear: 0.6 });
  const R = (y: number): number => mix(1.75, 1.08, Math.pow(y / h, 0.85));
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const [y0, y1] = [(i / bands) * h, ((i + 1) / bands) * h];
    m.lathe([[R(y0), y0], [R((y0 + y1) / 2), (y0 + y1) / 2], [R(y1), y1]], i % 2 ? red : white, { sides: 32 });
  }
  for (const [y, a] of [[2.6, 0.3], [4.8, 1.2], [6.8, 0.1]] as const) {
    const r = R(y);
    m.box(0.42, 0.7, 0.16, iron, { at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, (a * 180) / Math.PI, 0], bevel: 0.03 }).box(0.3, 0.56, 0.05, M.glow(0xffcf88, 1.6), { at: [Math.sin(a) * (r + 0.08), y + 0.07, Math.cos(a) * (r + 0.08)], rot: [0, (a * 180) / Math.PI, 0], bevel: 0 });
  }
  m.box(1, 2, 0.24, M.wood(0x4a3420), { at: [0, 0, R(1) - 0.02], bevel: 0.03 });
  // Gallery, lantern, cap
  m.lathe([[1.1, h - 0.1], [1.62, h + 0.1], [1.66, h + 0.24], [0.9, h + 0.26]], iron, { sides: 28 });
  for (let i = 0; i < 14; i++) m.cyl(0.018, 0.86, iron, { at: [Math.cos((i / 14) * TAU) * 1.58, h + 0.2, Math.sin((i / 14) * TAU) * 1.58], sides: 5 });
  m.lathe([[1.6, h + 1.04], [1.6, h + 1.08], [1.56, h + 1.08], [1.56, h + 1.04]], iron, { sides: 28 });
  m.cyl(0.86, 1.5, M.glass(0xffe8b0, 0.3, { rough: 0.05 }), { at: [0, h + 0.26, 0], sides: 10, open: true });
  for (let i = 0; i < 10; i++) m.cyl(0.03, 1.5, iron, { at: [Math.cos((i / 10) * TAU) * 0.86, h + 0.26, Math.sin((i / 10) * TAU) * 0.86], sides: 5 });
  m.lathe([[0.02, h + 0.5], [0.34, h + 0.62], [0.42, h + 1], [0.34, h + 1.4], [0.02, h + 1.5]], M.glow(0xffe2a0, 4, 'pulse'), { sides: 16 });
  m.lathe([[1.02, h + 1.74], [0.9, h + 1.96], [0.4, h + 2.36], [0.08, h + 2.5], [0.06, h + 3.1], [0, h + 3.12]], red, { sides: 24 });
  m.light([0, h + 1, 0], 0xffd890, 7, 20);
  m.solid(3, h, 3);
});

/** Half of a chapel: the end with the rose window, `w` wide, back at z = 0 */
export const chapelEnd = prop((m, w: number = 6.4) => {
  const stone = M.stone(0x8a8474, { wear: 0.5 });
  const trim = M.stone(0xa8a08c, { wear: 0.4 });
  const h = 5.4;
  const peak = 9;
  const door: Array<[number, number]> = [[-0.9, 0], [0.9, 0], [0.9, 2.1], [0.5, 2.9], [0, 3.3], [-0.5, 2.9], [-0.9, 2.1]];
  const rose = Array.from({ length: 28 }, (_, i): [number, number] => [Math.cos((i / 28) * TAU) * 1.24, 5.7 + Math.sin((i / 28) * TAU) * 1.24]);
  // One shoulder has been digested
  m.plate([[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.62], [w * 0.43, h * 0.78], [w * 0.36, h * 0.8], [w * 0.31, h * 1.05], [w * 0.2, h * 1.12], [0.5, peak - 0.6], [0, peak], [-w / 2, h]], 0.5, stone, { at: [0, 0, 0.3], holes: [door, rose], bevel: 0.04 });
  const glass = [0x3a6ad0, 0xc8402e, 0xe0a030, 0x3a9a6a, 0x8a4ac0];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const p = (r: number, t: number): [number, number] => [Math.cos(a + t) * r, 5.7 + Math.sin(a + t) * r];
    m.plate([p(0.42, -0.2), p(1.18, -0.23), p(1.18, 0.23), p(0.42, 0.2)], 0.03, M.glow(glass[i % 5], 1.3), { at: [0, 0, 0.5], bevel: 0 });
  }
  m.lathe([[0.02, 0], [0.36, 0], [0.4, 0.05], [0.02, 0.06]], M.glow(0xffd27a, 1.8), { at: [0, 5.7, 0.5], rot: [90, 0, 0], sides: 20 });
  m.lathe([[1.24, 0], [1.44, 0.02], [1.46, 0.12], [1.24, 0.14]], trim, { at: [0, 5.7, 0.78], rot: [90, 0, 0], sides: 36 });
  for (const s of [-1, 1]) m.box(0.5, h * (s < 0 ? 1 : 0.62), 0.9, trim, { at: [s * (w / 2 - 0.1), 0, 0.5], bevel: 0.06 });
  m.tube([[-0.98, 0, 0.82], [-0.98, 2.1, 0.82], [-0.55, 2.96, 0.82], [0, 3.42, 0.82], [0.55, 2.96, 0.82], [0.98, 2.1, 0.82], [0.98, 0, 0.82]], 0.11, trim, { sides: 8 });
  m.box(1.7, 2.9, 0.1, M.wood(0x3e2a1a), { at: [0, 0, 0.36], bevel: 0.02 });
  m.light([0, 5.4, 2.4], 0xffb890, 3.6, 10).light([0, 1.6, 2], 0xffc890, 1.6, 6);
  m.solid(w, h, 0.9, [0, 0, 0.5]);
});

/** A probe that is still taking pictures: gold foil, a dish, one panel left */
export const probe = prop((m) => {
  const foil = M.steel(0xb8872e, { rough: 0.3, wear: 0.4 });
  const grey = M.paint(0x8a8f92, { wear: 0.5 });
  m.box(1.1, 0.9, 1, foil, { at: [0, 0.5, 0], bevel: 0.05 });
  const from = mark(m);
  blob(m, [0, 0.98, 0], [0.57, 0.52, 0.52], foil, { sides: 14, rings: 9, lump: 0.35, seed: 5, warp: ([x, y, z]) => [clamp(x, -0.56, 0.56), clamp(y, -0.46, 0.46), clamp(z, -0.51, 0.51)] });
  tone(m, from, (x, y, z) => 0.6 + 0.7 * noise(x * 7, y * 7, z * 7));
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [0, 0.75]] as const) m.tube([[x * 0.6, 0.6, z * 0.6], [x * 1.6, 0.03, z * 1.6]], 0.03, grey, { sides: 7 }).cyl(0.16, 0.04, grey, { at: [x * 1.6, 0, z * 1.6], sides: 12 });
  m.lathe([[0.02, 0.02], [0.4, 0.1], [0.78, 0.34], [0.8, 0.36], [0.76, 0.36], [0.38, 0.15], [0.02, 0.07]], grey, { at: [0.1, 1.5, 0], rot: [-38, 20, 0], sides: 32 });
  m.tube([[0.1, 1.45, 0], [0.24, 2.1, 0.36]], 0.02, grey, { sides: 6 }).ball(0.05, foil, { at: [0.24, 2.1, 0.36] });
  m.box(2.1, 0.03, 0.8, M.glass(0x1a2a5a, 0.95, { rough: 0.12 }), { at: [1.7, 1.02, 0], rot: [0, 0, 9], bevel: 0.006 });
  for (let i = 0; i < 6; i++) m.box(0.02, 0.05, 0.82, grey, { at: [0.76 + i * 0.36, 0.9 + i * 0.057, 0], rot: [0, 0, 9], bevel: 0 });
  m.tube([[-0.5, 1, 0.1], [-1.2, 0.8, 0.2], [-1.5, 0.3, 0.5]], 0.024, grey, { sides: 6 });
  // Camera, on a neck, looking up
  m.tube([[-0.2, 1.4, 0.4], [-0.24, 1.8, 0.5]], 0.04, grey, { sides: 8 }).box(0.3, 0.2, 0.24, M.paint(0xb8b4a8), { at: [-0.24, 1.78, 0.52], bevel: 0.03 }).cyl(0.07, 0.12, M.paint(0x1a1c1e), { at: [-0.24, 1.88, 0.64], rot: [90, 0, 0], sides: 16 });
  m.ball(0.045, M.glow(0xeaf4ff, 5, 'blink'), { at: [-0.12, 2.02, 0.62] }).light([-0.1, 2, 1], 0xdfeeff, 1.2, 4);
  m.print(sharedPrint('guest-probe', 256, 160, (g, w, h) => {
    g.fillStyle = '#d8d2c0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#20282c';
    g.font = `700 26px ${FONT.sign}`;
    g.fillText('HELLO.', 16, 42);
    g.font = `20px ${FONT.sign}`;
    ['We are over there:', 'third one from the star.', 'Please do not lick.'].forEach((t, i) => g.fillText(t, 16, 76 + i * 27));
  }), 0.5, 0.31, { at: [0, 1.02, 0.545] });
  m.solid(1.5, 1.6, 1.4);
});

/** Puddle of stomach acid that glows a little, with bubbles */
export const acidPuddle = prop((m, w: number = 2, d: number = 1.4, seed: number = 1) => {
  pool(m, w, d, M.glass(0x9ab83a, 0.6, { rough: 0.04, glow: 0.35, glowMode: 'pulse' }), { seed, high: 0.03 });
  const r = dice(seed + 2);
  for (let i = 0; i < 6; i++) blob(m, [(r() - 0.5) * w * 0.5, 0.03, (r() - 0.5) * d * 0.5], r.between(0.03, 0.09), M.glass(0xb8d060, 0.4, { rough: 0.03 }), { sides: 8, rings: 5 });
});

export const samples = (): Samples => ({
  teeth: { width: 7, build: (s) => void s.put(tooth(2.2, 0.9, 1), -2, 0).put(tooth(2.4, 0.5, 2), 0, 0).put(tooth(1.2, 0.6, 3), 1.8, 0) },
  gills: { width: 5, build: (s) => void s.put(gillFan(), 0, 0) },
  uvula: { width: 4, build: (s) => void s.put(uvula(), 0, 0, 0, { y: 6.6 }).put(gland(0.9, 2, true), 0, 1) },
  vessel: { width: 4, build: (s) => void s.put(vessel(), 0, 0) },
  heart: { width: 12, build: (s) => void s.put(guestHeart(), 0, 0, 0, { y: 5 }).put(guestHeart(3.4, true), 0, 0, 0, { y: 5 }) },
  tram: { width: 12, build: (s) => void s.put(tram(), 0, 0) },
  lighthouse: { width: 6, build: (s) => void s.put(lighthouse(), 0, 0) },
  chapel: { width: 9, build: (s) => void s.put(chapelEnd(), 0, 0) },
  probe: { width: 6, build: (s) => void s.put(probe(), 0, 0).put(acidPuddle(), 1, 2) },
});

