import { M, TINT } from '../stage/matter';
import { type Model, type V3, arc, prop, roundRect } from '../stage/model';
import { FONT, blot, lines, print, scuff, stripes, text } from '../stage/prints';
import { type Rnd, add3, leaf, lerp, lumps, pick, rgb, seeded } from './leafKit';
import { type FlowerKind, type VegKind, bedSoil, flowerBed, flowers, growHerb, growVeg, vegetable } from './plantCrops';
import { apple, parlourPalm } from './plantTrees';
import { cactus, fern, houseplant, monstera } from './plantWild';
import { GREY_WOOD, IRON, OAK, PINE, TERRACOTTA, TWINE, ZINC, board, bolt, plank } from './gardenKit';

/** Everything a gardener works with: beds, pots, water, tools, crates, glass and the lamps of the farm. Metres, front to +Z. */

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- beds and pots

const FLOWER_KINDS = ['tulip', 'poppy', 'daisy', 'marigold', 'lavender', 'rose', 'mixed'];

/** Puts a crop into a bed: flowers all over, vegetables in rows along X */
function plantUp(m: Model, crop: string, w: number, d: number, y: number, seed: number): void {
  if (crop === 'none') return void bedSoil(m, w, d, undefined, [0, y, 0], seed);
  if (FLOWER_KINDS.includes(crop)) return void m.add(flowerBed(w, d, crop as FlowerKind | 'mixed', undefined, seed), { at: [0, y, 0] });
  bedSoil(m, w, d, undefined, [0, y, 0], seed);
  const r = seeded(seed + 700);
  const gap = { cabbage: 0.4, 'red cabbage': 0.4, lettuce: 0.28, leek: 0.15, carrot: 0.14, beetroot: 0.2, chard: 0.24, potato: 0.34, onion: 0.15, strawberry: 0.32 }[crop as VegKind] ?? 0.3;
  const nz = Math.max(1, Math.round(d / Math.max(0.26, gap)));
  const nx = Math.max(1, Math.round((w - 0.1) / gap));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (r() > 0.08) growVeg(m, [((i + 0.5) / nx - 0.5) * (w - 0.08) + (r() - 0.5) * 0.03, y + 0.035, ((j + 0.5) / nz - 0.5) * (d - 0.06)], crop as VegKind, r, 0.85 + r() * 0.25);
}

/**
 * Raised bed of old boards, `w` along X by `d`, `h` high, full of earth. `crop`: none, tulip, poppy, daisy, marigold,
 * lavender, mixed, or a vegetable (cabbage, lettuce, leek, carrot, beetroot, chard, potato, onion, strawberry).
 */
export const raisedBed = prop((m, w: number = 2, d: number = 0.9, h: number = 0.4, crop: string = 'none', seed: number = 1) => {
  const r = seeded(seed + 601);
  const rows = Math.max(1, Math.round(h / 0.17));
  const bh = h / rows;
  for (let i = 0; i < rows; i++) {
    const y = bh * (i + 0.5);
    for (const s of [-1, 1]) {
      plank(m, w, bh - 0.012, 0.04, [0, y, s * (d / 2 - 0.02)], r, OAK, [0, 0, 0], 0.4);
      plank(m, d - 0.08, bh - 0.012, 0.04, [s * (w / 2 - 0.022), y, 0], r, OAK, [0, 90, 0], 0.4);
      for (const x of [-1, 1]) bolt(m, [x * (w / 2 - 0.05), y, s * (d / 2 + 0.001)], 0.012, s > 0 ? [90, 0, 0] : [-90, 0, 0]);
    }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.07, h + 0.05, 0.07, OAK, { at: [x * (w / 2 - 0.075), 0, z * (d / 2 - 0.075)], bevel: 0.01 });
  if (w > 1.6) for (const s of [-1, 1]) m.box(0.06, h + 0.02, 0.035, OAK, { at: [0.02, 0, s * (d / 2 + 0.016)], bevel: 0.008 });
  plantUp(m, crop, w - 0.08, d - 0.08, h - 0.08, seed);
  if (h >= 0.4) m.solid(w, h, d);
});

/** Pressed steel planter for halls and corridors, `w` by `d` by `h`, with rim, feet and earth. `crop` as in `raisedBed`. */
export const planter = prop((m, w: number = 1.2, d: number = 0.5, h: number = 0.5, color: number = TINT.sage, crop: string = 'none', seed: number = 1) => {
  const p = M.paint(color, { wear: 0.6 });
  const t = 0.03;
  for (const s of [-1, 1]) {
    m.box(w - 0.02, h - 0.1, t, p, { at: [0, 0.06, s * (d / 2 - t)], rot: [s * 2, 0, 0], bevel: 0.01 });
    m.box(t, h - 0.1, d - 0.02, p, { at: [s * (w / 2 - t), 0.06, 0], rot: [0, 0, -s * 2], bevel: 0.01 });
    m.box(w + 0.04, 0.055, 0.075, p, { at: [0, h - 0.055, s * (d / 2 - 0.02)], bevel: 0.014 });
    m.box(0.075, 0.055, d - 0.11, p, { at: [s * (w / 2 - 0.02), h - 0.055, 0], bevel: 0.014 });
    m.box(0.09, 0.06, d - 0.1, M.cast(TINT.iron), { at: [s * (w / 2 - 0.16), 0, 0], bevel: 0.012 });
  }
  m.box(w - 0.08, 0.02, d - 0.08, p, { at: [0, 0.06, 0] });
  const n = Math.max(1, Math.round(w / 0.45));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) m.box(0.3 * (w / n / 0.45), h * 0.4, 0.012, p, { at: [((i + 0.5) / n - 0.5) * (w - 0.08), h * 0.26, s * (d / 2 - 0.009)], rot: [s * 2, 0, 0], bevel: 0.005 });
  // Drip marks under the overflow, and a brass tag
  m.box(0.075, 0.035, 0.004, M.steel(0x9a8248), { at: [w / 2 - 0.12, h - 0.13, d / 2 - 0.004] });
  plantUp(m, crop, w - 0.1, d - 0.1, h - 0.09, seed);
  m.solid(w, h, d);
});

const potProfile = (r: number, h: number): Array<[number, number]> => [[0, 0.004], [r * 0.6, 0], [r * 0.64, 0.012], [r * 0.9, h * 0.76], [r * 0.905, h * 0.78], [r, h * 0.785], [r * 1.03, h * 0.985], [r * 1.0, h], [r * 0.93, h], [r * 0.86, h * 0.86]];

/** Bare clay pot with earth, `rad` 0.06 to 0.3 m, a little limescale on the rim */
export const terracottaPot = prop((m, rad: number = 0.14, soil: boolean = true, color: number = TERRACOTTA) => {
  const h = rad * 1.75;
  m.lathe(potProfile(rad, h), M.stone(color, { rough: 0.88, wear: 0.55 }), { sides: rad > 0.1 ? 18 : 12 });
  if (soil) m.cyl(rad * 0.88, 0.012, M.soil(0x33261a), { at: [0, h * 0.86, 0], sides: 14, bevel: 0 });
  else m.lathe([[rad * 0.55, 0.012], [rad * 0.86, h * 0.86]].reverse() as Array<[number, number]>, M.stone(0x7a432a), { sides: 14 });
  if (rad >= 0.2) m.solid(rad * 1.7, h, rad * 1.7);
});

/** Saucer or a pot on one, with what grows in it. `kind`: monstera, snake, rubber, spider, aloe, plastic, palm, fern, cactus, tulip, daisy, basil. */
export const pottedPlant = prop((m, kind: string = 'monstera', rad: number = 0.16, color: number = TERRACOTTA, seed: number = 1) => {
  const h = rad * 1.75;
  m.lathe([[0, 0], [rad * 0.9, 0], [rad * 1.02, 0.028], [rad * 0.98, 0.03], [rad * 0.86, 0.01], [0, 0.01]], M.stone(color, { rough: 0.85 }), { sides: 16 });
  m.add(terracottaPot(rad, true, color), { at: [0, 0.01, 0] });
  const at: V3 = [0, h * 0.86 + 0.02, 0];
  const k = rad / 0.16;
  if (kind === 'monstera') m.add(monstera(1.1 * k, seed), { at });
  else if (kind === 'palm') m.add(parlourPalm(1.4 * k, seed), { at });
  else if (kind === 'fern') m.add(fern(0.75 * k, seed), { at });
  else if (kind === 'cactus') m.add(cactus(0.42 * k, false, seed), { at });
  else if (kind === 'tulip' || kind === 'daisy') m.add(flowers(kind, 7, rad * 1.3, undefined, seed), { at });
  else if (kind === 'basil') growHerb(m, at, 'basil', seeded(seed + 611), 1.3 * k);
  else m.add(houseplant(kind as 'snake', seed), { at, scale: k });
});

/** Pot that somebody (or something) knocked over: sherds, spilled earth and the plant still trying */
export const brokenPot = prop((m, rad: number = 0.16, seed: number = 1) => {
  const r = seeded(seed + 621);
  const h = rad * 1.75;
  const clay = M.stone(TERRACOTTA, { rough: 0.88 });
  // The bottom half lies on its side
  m.lathe(potProfile(rad, h).slice(0, 8), clay, { at: [-0.02, rad * 0.86, -0.02], rot: [0, 25, 82], arc: 235, sides: 14 });
  m.lathe([[rad * 0.6, 0.014], [rad * 0.88, h * 0.76]].reverse() as Array<[number, number]>, M.stone(0x7a432a), { at: [-0.02, rad * 0.86, -0.02], rot: [0, 25, 82], arc: 235, sides: 14 });
  for (let i = 0; i < 6; i++) {
    const a = r() * TAU;
    const d = rad * (1 + r() * 1.3);
    const w = 28 + r() * 40;
    const y0 = h * (0.45 + r() * 0.3);
    m.lathe([[rad * 0.84, y0], [rad * 0.93, h * 0.785], [rad * 1.02, h * 0.985], [rad * 0.92, h], [rad * 0.8, y0]], clay, { at: [Math.cos(a) * d - 0.1, 0.012 - rad * 0.55, Math.sin(a) * d], rot: [70 + r() * 30, r() * 360, 0], arc: w, sides: 4, scale: 0.9 });
  }
  const s: V3 = [-rad * 1.7, 0, rad * 0.35];
  m.surface(12, 4, (u, v) => {
    const a = u * TAU;
    const q = v * rad * (1.5 + 0.35 * Math.sin(a * 3 + seed));
    return [s[0] + Math.cos(a) * q * 1.25, v === 1 ? -0.004 : (1 - v * v) * rad * 0.55 + 0.012 * lumps(a * 2, v * 6, 0, seed), s[2] + Math.sin(a) * q];
  }, M.soil(0x382a1c), { closeU: true, size: [0.8, 0.4] });
  growVeg(m, add3(s, [0.02, rad * 0.4, 0]), 'strawberry', r, 0.8);
});

/** Empty pots, nested: a leaning tower of `count`, or lying in a row with `lying` */
export const potStack = prop((m, count: number = 6, rad: number = 0.12, lying: boolean = false) => {
  const pot = terracottaPot(rad, false);
  for (let i = 0; i < count; i++) {
    if (lying) m.add(pot, { at: [(i - count / 2) * rad * 0.62, rad * 0.93, 0], rot: [0, i * 13, -84] });
    else m.add(pot, { at: [Math.sin(i * 1.3) * 0.006 * i, i * rad * 0.5, Math.cos(i * 1.7) * 0.005 * i], rot: [Math.sin(i * 2) * 2.4, i * 40, Math.cos(i * 3) * 2.4] });
  }
});

// ---------------------------------------------------------------- water

/** Watering can, 0.45 m long, spout to +X, with a rose. `mended`: Patch has had a go at it with tape. */
export const wateringCan = prop((m, color: number = 0x5f7f86, mended: boolean = false) => {
  const c = M.paint(color, { wear: 0.65 });
  m.lathe([[0, 0], [0.115, 0], [0.12, 0.008], [0.116, 0.02], [0.112, 0.2], [0.118, 0.21], [0.112, 0.222], [0.075, 0.245], [0.07, 0.25]], c, { sides: 18, scale: [1.12, 1, 0.92] });
  m.cyl(0.1, 0.003, M.glass(0x3c5a5a, 0.55), { at: [0, 0.17, 0], bevel: 0, sides: 14 });
  m.tube([[0.1, 0.05, 0], [0.2, 0.12, 0], [0.33, 0.265, 0]], 0.021, c, { r2: 0.013, sides: 8 });
  m.tube([[0.09, 0.19, 0], [0.24, 0.17, 0]], 0.005, c);
  m.lathe([[0.013, 0], [0.018, 0.012], [0.042, 0.045], [0.043, 0.05], [0, 0.058]], M.steel(0xa8894a, { wear: 0.5 }), { at: [0.325, 0.258, 0], rot: [0, 0, -52], sides: 12 });
  m.tube([[-0.11, 0.05, 0], [-0.21, 0.1, 0], [-0.21, 0.22, 0], [-0.1, 0.23, 0]], 0.009, c, { sides: 6 });
  m.tube([[-0.07, 0.24, 0], [-0.03, 0.33, 0], [0.05, 0.33, 0], [0.085, 0.235, 0]], 0.008, c, { sides: 6 });
  if (mended) for (const [y, t] of [[0.09, 6], [0.13, -9]]) m.lathe([[0.1165, 0], [0.1155, 0.03]], M.plastic(0x9a9c98, { rough: 0.5 }), { at: [0, y, 0], rot: [t * 0.3, t * 8, t * 0.3], scale: [1.13, 1, 0.94], arc: 130, sides: 9 });
});

/** Oak rain barrel, 1 m high, on bricks, with a brass tap and an overflowing can's worth of wear */
export const rainBarrel = prop((m, seed: number = 1) => {
  const r = seeded(seed + 631);
  for (const [x, z] of [[-0.18, -0.12], [0.18, -0.12], [-0.18, 0.14], [0.18, 0.14]]) m.box(0.22, 0.075, 0.1, M.stone(0x8a4e36), { at: [x, 0, z], rot: [0, (r() - 0.5) * 14, 0], bevel: 0.008 });
  const n = 18;
  const R = (y: number): number => 0.27 + 0.065 * Math.sin(Math.PI * (0.08 + (y / 0.92) * 0.84));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const w = (TAU / n) * 1.0;
    // Staves, each a hair proud or shy of the next
    const o = (r() - 0.5) * 0.004;
    m.surface(2, 6, (u, v) => {
      const b = a + (u - 0.5) * w;
      const y = v * 0.92;
      const q = R(y) + o - Math.abs(u - 0.5) * 0.008;
      return [Math.sin(b) * q, y, Math.cos(b) * q];
    }, M.wood([0x6e5438, 0x7a5e40, 0x644c34][i % 3], { rough: 0.8 }), { at: [0, 0.075, 0], rot: [0, 0, 0], size: [0.92, 0.1] });
  }
  for (const y of [0.06, 0.25, 0.66, 0.85]) m.lathe([[R(y) + 0.002, y], [R(y) + 0.007, y + 0.002], [R(y + 0.05) + 0.007, y + 0.05], [R(y + 0.05) + 0.002, y + 0.052]], IRON, { at: [0, 0.075, 0], sides: 24 });
  m.lathe([[R(0.92), 0.92], [R(0.92) - 0.03, 0.92], [R(0.9) - 0.03, 0.8]], OAK, { at: [0, 0.075, 0], sides: 18 });
  m.cyl(0.28, 0.03, OAK, { at: [0, 0.075, 0], sides: 18 });
  m.cyl(0.26, 0.004, M.glass(0x2f4c4a, 0.75, { rough: 0.05 }), { at: [0, 0.93, 0], sides: 20, bevel: 0 });
  // Two loose boards for a lid
  plank(m, 0.62, 0.022, 0.16, [0.02, 1.01, -0.14], r, GREY_WOOD, [0, 8, 0]);
  plank(m, 0.6, 0.022, 0.15, [-0.01, 1.01, 0.03], r, GREY_WOOD, [0, -3, 0]);
  const brass = M.polished(0xa8843c, { wear: 0.6, rough: 0.35 });
  m.cyl(0.016, 0.09, brass, { at: [0, 0.24, 0.32], rot: [90, 0, 0] }).cyl(0.013, 0.05, brass, { at: [0, 0.2, 0.4] }).tube([[-0.035, 0.29, 0.385], [0.035, 0.29, 0.385]], 0.006, brass).cyl(0.008, 0.04, brass, { at: [0, 0.25, 0.385] });
  m.solid(0.64, 1, 0.64);
});

/** Hose reel on a stand, 0.8 m high, hose running off to the front. `color` of the hose. */
export const hoseReel = prop((m, color: number = 0x5c7a3a) => {
  const f = M.paint(0x3f5a4a, { wear: 0.7 });
  const hose = M.rubber(color);
  for (const s of [-1, 1]) {
    m.tube([[s * 0.24, 0.01, 0.24], [s * 0.24, 0.47, 0], [s * 0.24, 0.01, -0.24]], 0.014, f, { corner: 0.05 });
    m.lathe([[0.03, -0.01], [0.26, -0.004], [0.27, 0.006], [0.25, 0.01], [0.03, 0.008]], f, { at: [s * 0.18, 0.44, 0], rot: [0, 0, 90], sides: 22 });
    m.tube([[s * 0.24, 0.01, 0.24], [s * 0.24, 0.01, -0.24]], 0.012, f);
  }
  m.tube([[-0.24, 0.12, 0.17], [0.24, 0.12, 0.17]], 0.01, f).tube([[-0.24, 0.12, -0.17], [0.24, 0.12, -0.17]], 0.01, f);
  m.cyl(0.02, 0.56, ZINC, { at: [0.28, 0.44, 0], rot: [0, 0, 90] });
  for (let layer = 0; layer < 2; layer++) {
    const q = 0.14 + layer * 0.032;
    const pts: V3[] = [];
    for (let i = 0; i <= 74; i++) {
      const a = (i / 74) * TAU * (9 - layer * 2);
      pts.push([-0.145 + layer * 0.02 + (i / 74) * (0.29 - layer * 0.04), 0.44 + Math.sin(a) * q, Math.cos(a) * q]);
    }
    m.tube(pts, 0.0155, hose, { segments: 130 - layer * 30, sides: 5 });
  }
  m.tube([[0.1, 0.27, 0.05], [0.12, 0.12, 0.2], [0.05, 0.02, 0.42], [-0.22, 0.017, 0.62], [-0.5, 0.017, 0.5], [-0.62, 0.017, 0.8]], 0.0155, hose, { segments: 26, sides: 6 });
  m.cyl(0.02, 0.06, M.steel(0xa8843c), { at: [-0.62, 0.017, 0.8], rot: [90, -20, 0], r2: 0.012 });
  m.tube([[0.28, 0.44, 0], [0.31, 0.44, 0], [0.31, 0.58, 0.06], [0.39, 0.58, 0.06]], 0.01, f, { corner: 0.02 }).cyl(0.017, 0.08, PINE, { at: [0.34, 0.58, 0.06], rot: [0, 0, -90] });
  m.solid(0.6, 0.7, 0.5);
});

/** Garden hose left lying in loops on the deck, about `size` metres across */
export const looseHose = prop((m, size: number = 1.6, color: number = 0x5c7a3a, seed: number = 1) => {
  const r = seeded(seed + 641);
  const pts: V3[] = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 0.72;
    const q = size * (i < 15 ? 0.2 + 0.05 * Math.sin(i * 2.1) : 0.2 + (i - 14) * 0.035);
    pts.push([Math.cos(a) * q + (r() - 0.5) * 0.05, 0.016 + (i > 9 && i < 14 ? 0.022 : 0), Math.sin(a) * q * 0.8 + (r() - 0.5) * 0.05]);
  }
  m.tube(pts, 0.0155, M.rubber(color), { segments: 110, sides: 5 });
});

/** Lawn sprinkler with a swinging arm on a three-legged stand, 0.35 m; hiss not included */
export const sprinkler = prop((m) => {
  const brass = M.polished(0xa8843c, { wear: 0.7, rough: 0.38 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    m.tube([[0, 0.16, 0], [Math.cos(a) * 0.17, 0.008, Math.sin(a) * 0.17]], 0.006, ZINC);
  }
  m.cyl(0.016, 0.16, ZINC, { at: [0, 0.08, 0] }).cyl(0.024, 0.035, brass, { at: [0, 0.22, 0], sides: 6, bevel: 0.004 });
  m.tube([[0, 0.25, 0], [0.02, 0.29, 0], [0.09, 0.335, 0]], 0.011, brass, { r2: 0.007 });
  m.tube([[-0.05, 0.31, 0.01], [0, 0.3, 0.012], [0.08, 0.31, 0.03]], 0.0055, brass).box(0.03, 0.028, 0.02, brass, { at: [-0.055, 0.295, 0.01] }).box(0.012, 0.035, 0.022, brass, { at: [0.095, 0.3, 0.018], rot: [0, 25, 0] });
  m.tube([[-0.02, 0.1, 0], [-0.12, 0.04, 0.02], [-0.3, 0.017, 0.08]], 0.0135, M.rubber(0x5c7a3a));
});

/** Irrigation pipe along X on small feet, `length` metres, with drippers, a joint and a red-handled valve */
export const irrigationPipe = prop((m, length: number = 2.4, y: number = 0.12) => {
  const pvc = M.plastic(0x8c9496, { wear: 0.5 });
  m.tube([[-length / 2, y, 0], [length / 2, y, 0]], 0.021, pvc, { sides: 9 });
  const n = Math.max(2, Math.round(length / 0.8));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * length;
    m.box(0.03, y, 0.03, GREY_WOOD, { at: [x + 0.2, 0, 0] }).box(0.05, 0.012, 0.06, ZINC, { at: [x + 0.2, y + 0.018, 0] });
    m.cyl(0.027, 0.06, pvc, { at: [x - 0.03, y, 0], rot: [0, 0, -90] });
  }
  for (let x = -length / 2 + 0.15; x < length / 2; x += 0.3) m.cyl(0.007, 0.03, M.rubber(0x1a1c1d), { at: [x, y - 0.035, 0.008] }).ball(0.0055, M.glass(0xa8c4cc, 0.5), { at: [x, y - 0.04, 0.008], sides: 6 });
  const vx = -length / 2 + 0.42;
  m.box(0.075, 0.06, 0.06, M.steel(0xa8843c), { at: [vx, y, 0], mid: true, bevel: 0.012 }).cyl(0.009, 0.05, ZINC, { at: [vx, y + 0.02, 0] }).box(0.12, 0.012, 0.022, M.paint(0x8c3a28), { at: [vx + 0.035, y + 0.066, 0], bevel: 0.004 });
});

/** Water pump on a base plate, 0.8 m long: motor with fins, casing, flanges and a gauge */
export const waterPump = prop((m, color: number = 0x3f5f78) => {
  const c = M.paint(color, { wear: 0.6 });
  m.box(0.86, 0.06, 0.36, IRON, { at: [0, 0, 0], bevel: 0.012 });
  for (const x of [-0.38, 0.38]) for (const z of [-0.14, 0.14]) bolt(m, [x, 0.06, z], 0.016, [0, 0, 0]);
  // Motor with cooling fins
  m.cyl(0.115, 0.36, c, { at: [-0.36, 0.24, 0], rot: [0, 0, -90], sides: 18, bevel: 0.015 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    m.box(0.3, 0.022, 0.008, c, { at: [-0.19, 0.24 + Math.cos(a) * 0.122, Math.sin(a) * 0.122], rot: [(a * 180) / Math.PI, 0, 0], mid: true, bevel: 0.002 });
  }
  m.lathe([[0, 0], [0.1, 0], [0.118, 0.02], [0.118, 0.06]], M.steel(0x4a5054), { at: [-0.4, 0.24, 0], rot: [0, 0, -90], sides: 18 });
  m.box(0.12, 0.09, 0.08, c, { at: [-0.2, 0.33, 0.04], bevel: 0.012 });
  m.box(0.26, 0.07, 0.24, IRON, { at: [-0.19, 0.06, 0], bevel: 0.02 });
  m.cyl(0.022, 0.12, ZINC, { at: [-0.01, 0.24, 0], rot: [0, 0, -90] }).cyl(0.045, 0.04, ZINC, { at: [0.02, 0.24, 0], rot: [0, 0, -90] });
  // Snail-shaped casing
  m.plate(Array.from({ length: 26 }, (_, i) => {
    const a = (i / 25) * TAU;
    const q = 0.125 + (i / 25) * 0.055;
    return [Math.cos(a) * q, Math.sin(a) * q] as [number, number];
  }), 0.13, c, { at: [0.1, 0.26, 0], rot: [0, 90, 0], bevel: 0.025 });
  m.cyl(0.05, 0.12, c, { at: [0.165, 0.38, -0.12] }).cyl(0.085, 0.025, c, { at: [0.165, 0.5, -0.12], sides: 16 });
  m.cyl(0.055, 0.1, c, { at: [0.22, 0.26, 0], rot: [0, 0, -90] }).cyl(0.085, 0.025, c, { at: [0.32, 0.26, 0], rot: [0, 0, -90], sides: 16 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    bolt(m, [0.345, 0.26 + Math.cos(a) * 0.068, Math.sin(a) * 0.068], 0.01, [0, 0, -90]);
    bolt(m, [0.165 + Math.cos(a) * 0.068, 0.525, -0.12 + Math.sin(a) * 0.068], 0.01, [0, 0, 0]);
  }
  m.box(0.16, 0.1, 0.18, IRON, { at: [0.16, 0.06, 0], bevel: 0.02 });
  m.tube([[0.16, 0.42, 0.02], [0.16, 0.5, 0.05], [0.16, 0.54, 0.08]], 0.008, M.polished(0xa8843c));
  m.cyl(0.042, 0.028, M.steel(0xa8843c), { at: [0.16, 0.56, 0.07], rot: [90, 0, 0], sides: 16 }).cyl(0.036, 0.004, M.paper(0xd4d0c0), { at: [0.16, 0.56, 0.097], rot: [90, 0, 0], sides: 16, bevel: 0 }).box(0.003, 0.03, 0.003, M.paint(0x14110d), { at: [0.16, 0.56, 0.102], rot: [0, 0, 50], bevel: 0 });
  m.solid(0.86, 0.55, 0.4);
});

/** Ribbed water tank on legs, `height` 1.6 to 3 m, with a sight glass, a ladder, a valve and a stencil */
export const waterTank = prop((m, height: number = 2.4, rad: number = 0.65, color: number = 0x6d8a8c) => {
  const c = M.paint(color, { wear: 0.7 });
  const leg = 0.42;
  const H = height - leg;
  const prof: Array<[number, number]> = [[0, 0], [rad * 0.6, 0.01], [rad * 0.93, 0.05], [rad, 0.12]];
  const rows = Math.round(H / 0.32);
  for (let i = 0; i < rows; i++) {
    const y = 0.16 + (i / rows) * (H - 0.36);
    prof.push([rad, y], [rad + 0.022, y + 0.03], [rad + 0.022, y + 0.07], [rad, y + 0.1]);
  }
  prof.push([rad, H - 0.2], [rad * 0.94, H - 0.1], [rad * 0.5, H - 0.015], [rad * 0.28, H], [0, H]);
  m.lathe(prof, c, { at: [0, leg, 0], sides: 30, crease: 50 });
  m.cyl(0.22, 0.06, c, { at: [0, height - 0.01, 0], sides: 18 }).tube([[-0.08, height + 0.05, 0], [-0.08, height + 0.09, 0], [0.08, height + 0.09, 0], [0.08, height + 0.05, 0]], 0.01, ZINC, { corner: 0.02 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.785;
    m.box(0.08, leg + 0.14, 0.08, IRON, { at: [Math.cos(a) * rad * 0.84, 0, Math.sin(a) * rad * 0.84], rot: [0, -45, 0], bevel: 0.01 }).box(0.17, 0.02, 0.17, IRON, { at: [Math.cos(a) * rad * 0.84, 0, Math.sin(a) * rad * 0.84], rot: [0, -45, 0] });
  }
  // Sight glass: how much is left
  const z = rad + 0.05;
  m.tube([[0.02, leg + 0.25, z], [0.02, height - 0.35, z]], 0.014, M.glass(0xb8d0d0, 0.35)).tube([[0.02, leg + 0.25, z], [0.02, leg + H * 0.55, z]], 0.009, M.glow(0x5a9ab0, 0.35, 'battery'));
  for (const y of [leg + 0.23, height - 0.33]) m.box(0.05, 0.05, 0.07, M.steel(0xa8843c), { at: [0.02, y - 0.025, rad + 0.03], bevel: 0.01 });
  for (let i = 0; i < 6; i++) m.box(i % 2 ? 0.03 : 0.055, 0.005, 0.003, M.paint(0x1c1f20), { at: [0.075, leg + 0.35 + i * (H - 0.7) * 0.2, rad + 0.026], bevel: 0 });
  // Outlet
  m.tube([[0, leg + 0.03, 0], [0, 0.24, 0], [0, 0.24, rad + 0.08]], 0.035, ZINC, { corner: 0.08 }).cyl(0.055, 0.03, ZINC, { at: [0, 0.24, rad + 0.05], rot: [90, 0, 0] });
  m.lathe([[0.07, -0.008], [0.082, 0], [0.07, 0.008], [0.06, 0]], M.paint(0x8c3a28), { at: [0, 0.38, rad - 0.05], sides: 16, crease: 80 }).cyl(0.008, 0.12, ZINC, { at: [0, 0.27, rad - 0.05] }).box(0.15, 0.008, 0.012, M.paint(0x8c3a28), { at: [0, 0.376, rad - 0.05] });
  if (height > 1.9) {
    for (const s of [-1, 1]) m.tube([[rad + 0.1, 0.02, s * 0.17], [rad + 0.1, height + 0.05, s * 0.17], [rad - 0.18, height + 0.12, s * 0.17], [rad - 0.2, height - 0.12, s * 0.17]], 0.013, ZINC, { corner: 0.12 });
    for (let y = 0.3; y < height; y += 0.29) m.tube([[rad + 0.1, y, -0.17], [rad + 0.1, y, 0.17]], 0.01, ZINC);
  }
  m.print(tankWords, 0.72, 0.36, { at: [-rad * 0.45, leg + H * 0.62, Math.sqrt(1 - 0.45 * 0.45) * (rad + 0.024) + 0.006], rot: [0, -26.7, 0], bend: rad + 0.03 });
  m.solid(rad * 1.8, height, rad * 1.8);
});

const tankWords = print('water-tank-words', 320, 160, (g, w, h, rnd) => {
  text(g, 'Water', 10, 62, 60, '#e2dcc6', { weight: 700, track: 2 });
  text(g, 'Not for tea. (Fine for tea. L.)', 10, 96, 21, '#e2dcc6', { font: FONT.hand, weight: 400, maxW: w - 16 });
  text(g, 'REFILLED 2,811 TIMES. PATCH', 10, 134, 20, '#d8c05a', { font: FONT.marker, weight: 400, maxW: w - 16 });
  scuff(g, w, h, rnd, 0.35);
});

// ---------------------------------------------------------------- sacks, barrow, tools

const SACKS: Array<[string, string, string]> = [
  ['Growmore', 'Smells like success', '#5c6f3a'],
  ['Potting mix', 'Deck 6 blend', '#6a4a30'],
  ['Bone meal', 'Nobody you know', '#5a5f68'],
  ['Seed barley', 'Not for soup', '#94702c'],
];

const sackPrint = (i: number) =>
  print(`sack-${i}`, 256, 320, (g, w, h, rnd) => {
    const [a, b, c] = SACKS[i % SACKS.length];
    g.fillStyle = c;
    g.fillRect(18, 40, w - 36, 92);
    text(g, a, w / 2, 100, 46, '#e4dcc2', { align: 'center', maxW: w - 52 });
    text(g, b, w / 2, 172, 24, '#3a3026', { align: 'center', font: FONT.serif, weight: 400, maxW: w - 40 });
    // A sprig
    g.strokeStyle = c;
    g.fillStyle = c;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w / 2, 280);
    g.quadraticCurveTo(w / 2 - 4, 235, w / 2 + 4, 196);
    g.stroke();
    for (let k = 0; k < 6; k++) {
      g.beginPath();
      g.ellipse(w / 2 + (k % 2 ? 18 : -18), 262 - k * 11, 17, 7, k % 2 ? -0.6 : 0.6, 0, 7);
      g.fill();
    }
    text(g, '25 kg', w / 2, 308, 20, '#3a3026', { align: 'center' });
    scuff(g, w, h, rnd, 0.3);
  });

/** Sack of stuff, 0.62 x 0.42 m, lying flat with its label up. `label` 0..3: growmore, potting mix, bone meal, barley. */
export const sack = prop((m, label: number = 0, color: number = 0xb0a180) => {
  const [W, H, D] = [0.42, 0.17, 0.66];
  const f = (u: number, v: number, s: number): V3 => {
    const x = (u - 0.5) * 2;
    const z = (0.5 - v) * 2;
    const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 3.4)), 0.42) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z), 4.6)), 0.4);
    const pinch = 1 - 0.1 * Math.pow(Math.abs(z), 6);
    return [(x * W * pinch) / 2, H * (0.4 + s * e * (s > 0 ? 0.6 : 0.4)) + 0.012 * lumps(x * 3, z * 3, s, label) * e, (z * D) / 2];
  };
  const cloth = M.cloth(color, { wear: 0.6 });
  m.surface(10, 12, (u, v) => f(u, v, 1), cloth);
  m.surface(10, 6, (u, v) => f(1 - u, v, -1), cloth);
  m.box(W * 0.86, 0.02, 0.03, cloth, { at: [0, H * 0.4 - 0.01, D / 2], bevel: 0.006 });
  m.tube([[-W * 0.42, H * 0.42, D / 2 + 0.006], [0, H * 0.46, D / 2 + 0.01], [W * 0.42, H * 0.42, D / 2 + 0.006]], 0.0035, M.cloth(0x7a3a2a), { sides: 3 });
  m.print(sackPrint(label), 0.32, 0.4, { at: [0, H * 1.0 + 0.012, 0.0], rot: [-90, 0, 0] });
});

/** Pile of sacks, one split and spilling. `count` 3 to 8. */
export const sackPile = prop((m, count: number = 5, seed: number = 1) => {
  const r = seeded(seed + 651);
  for (let i = 0; i < count; i++) {
    const layer = i < Math.ceil(count * 0.6) ? 0 : 1;
    const k = layer ? i - Math.ceil(count * 0.6) : i;
    m.add(sack((i + seed) % 4), { at: [(k - (layer ? count * 0.2 : count * 0.3)) * 0.46 + (layer ? 0.2 : 0), layer * 0.15, (r() - 0.5) * 0.08], rot: [(r() - 0.5) * 4, (r() - 0.5) * 16, (r() - 0.5) * 5] });
  }
  const x = -count * 0.3 * 0.46 - 0.34;
  m.surface(10, 3, (u, v) => {
    const a = u * TAU;
    return [x + Math.cos(a) * v * 0.2 * (1 + 0.2 * Math.sin(a * 3)), v === 1 ? -0.005 : (1 - v * v) * 0.09, 0.22 + Math.sin(a) * v * 0.26];
  }, M.soil(0x3e2f20), { closeU: true, size: [0.6, 0.3] });
  m.solid(Math.ceil(count * 0.6) * 0.46, 0.34, 0.62);
});

/** Wheelbarrow, 1.5 m long, wheel to +Z. `load`: none, soil, leaves, pumpkins. */
export const wheelbarrow = prop((m, color: number = 0x4a6b4c, load: 'none' | 'soil' | 'leaves' | 'pumpkins' = 'soil', seed: number = 1) => {
  const r = seeded(seed + 661);
  const c = M.paint(color, { wear: 0.8 });
  const ash = M.wood(0x9a7f56, { wear: 0.7 });
  // Tray: a pressed tub, open on top, seen from both sides
  const tub = (u: number, v: number, k: number): V3 => {
    const a = u * TAU;
    const p = 4.5;
    const n = Math.pow(Math.abs(Math.cos(a)) ** p + Math.abs(Math.sin(a)) ** p, -1 / p);
    const s = lerp(0.62, 1, v) * k;
    const z = Math.sin(a) * n;
    return [Math.cos(a) * n * 0.31 * s, 0.4 + v * 0.26 - (z > 0 ? 0 : 0.02) + (v > 0.9 ? 0.012 : 0), z * 0.46 * s + v * 0.05];
  };
  m.surface(28, 4, (u, v) => tub(1 - u, v, 1), c, { closeU: true });
  m.surface(28, 4, (u, v) => tub(u, v, 0.975), c, { closeU: true });
  m.box(0.4, 0.012, 0.58, c, { at: [0, 0.395, 0] });
  m.tube(Array.from({ length: 28 }, (_, i) => tub(i / 28, 1, 1.01)), 0.011, c, { closed: true, segments: 56 });
  for (const s of [-1, 1]) {
    m.tube([[s * 0.075, 0.2, 0.62], [s * 0.2, 0.36, 0.2], [s * 0.25, 0.42, -0.42], [s * 0.27, 0.58, -0.86]], 0.018, ash, { corner: 0.12, sides: 8 });
    m.cyl(0.022, 0.13, M.rubber(0x1a1c1d), { at: [s * 0.27, 0.55, -0.79], rot: [-70, 0, 0] });
    m.tube([[s * 0.23, 0.4, -0.2], [s * 0.25, 0.02, -0.32], [s * 0.25, 0.02, -0.2]], 0.012, IRON, { corner: 0.04 });
    m.tube([[s * 0.075, 0.2, 0.62], [s * 0.12, 0.44, 0.42]], 0.01, IRON);
  }
  m.tube([[-0.24, 0.14, -0.28], [0.24, 0.14, -0.28]], 0.009, IRON);
  m.lathe([[0.13, -0.035], [0.18, -0.04], [0.2, -0.02], [0.2, 0.02], [0.18, 0.04], [0.13, 0.035]], M.rubber(0x1c1e1f, { wear: 0.8 }), { at: [0, 0.2, 0.62], rot: [0, 0, 90], sides: 20 });
  m.lathe([[0.02, -0.045], [0.05, -0.03], [0.13, -0.02], [0.13, 0.02], [0.05, 0.03], [0.02, 0.045]], c, { at: [0, 0.2, 0.62], rot: [0, 0, 90], sides: 16 }).cyl(0.012, 0.18, ZINC, { at: [0.09, 0.2, 0.62], rot: [0, 0, 90] });
  if (load !== 'none') {
    const mat = load === 'leaves' ? M.soil(0x6a5028) : M.soil(0x3a2b1d);
    m.surface(12, 4, (u, v) => {
      const p = tub(u, 0.86, v * 0.96);
      return [p[0], 0.6 + (load === 'pumpkins' ? 0.01 : 0.15) * (1 - v * v) + 0.02 * lumps(p[0] * 9, 0, p[2] * 9, seed) * (1 - v), p[2]];
    }, mat, { closeU: true, size: [1, 0.6], rot: [0, 0, 0] });
    if (load === 'leaves') for (let i = 0; i < 90; i++) {
      const a = r() * TAU;
      const q = Math.sqrt(r());
      leaf(m, { color: 0xffffff, rows: 1, plump: true, fold: 0.2, droop: -0.5 }, { at: [Math.cos(a) * q * 0.27, 0.62 + 0.15 * (1 - q * q), Math.sin(a) * q * 0.42 + 0.05], dir: [r() - 0.5, 0.3 * r(), r() - 0.5], len: 0.1, width: 0.06, color: rgb(pick(r, [0x8a5a2a, 0xa07a34, 0x7a4426, 0x7f8a3c])), shade: 0.8 + r() * 0.4 });
    }
    if (load === 'pumpkins') for (const [x, z, k] of [[-0.11, 0.2, 0.28], [0.12, 0.05, 0.24], [-0.09, -0.12, 0.25], [0.02, 0.1, 0.22]]) m.add(pumpkinOf(k), { at: [x, k === 0.22 ? 0.76 : 0.6, z], rot: [r() * 14, r() * 360, r() * 14] });
  }
  m.solid(0.6, 0.66, 1);
});

import { pumpkin } from './plantCrops';
const pumpkinOf = (k: number): Model => pumpkin(k, 0xb8681e, Math.round(k * 100));

export type ToolKind = 'spade' | 'fork' | 'rake' | 'hoe' | 'broom' | 'shovel';

/** Long garden tool standing upright on its blade, 1.1 to 1.6 m; lean it with `tip`. `kind`: spade, fork, rake, hoe, broom, shovel. */
export const gardenTool = prop((m, kind: ToolKind = 'spade') => {
  const ash = M.wood(0xa0845a, { wear: 0.75, rough: 0.55 });
  const st = M.steel(0x7c8180, { wear: 0.9 });
  const long = kind === 'rake' || kind === 'hoe' || kind === 'broom';
  const top = long ? 1.55 : 1.02;
  m.tube([[0, 0.24, 0], [0, top * 0.6, 0.004], [0, top, -0.006]], 0.0155, ash, { sides: 8 });
  if (!long) m.tube([[0, top - 0.09, 0], [-0.05, top - 0.02, 0], [-0.055, top + 0.03, 0], [0.055, top + 0.03, 0], [0.05, top - 0.02, 0], [0, top - 0.09, 0]], 0.0095, ash, { corner: 0.03 }).tube([[-0.055, top + 0.03, 0], [0.055, top + 0.03, 0]], 0.014, M.wood(0x6a4a30));
  if (kind === 'spade' || kind === 'shovel') {
    const point = kind === 'shovel' ? 0.09 : 0.012;
    m.surface(6, 6, (u, v) => {
      const x = (u - 0.5) * 2;
      const w = kind === 'shovel' ? 0.115 * Math.pow(Math.sin(Math.PI * (0.13 + v * 0.42)), 0.6) : 0.088;
      return [x * w, 0.28 * v + point * Math.pow(Math.abs(x), 2) * (1 - v) + 0.002, 0.012 * x * x * (kind === 'shovel' ? 2.2 : 0.8) - 0.03 * v * v + (kind === 'shovel' ? 0.03 * (1 - v) : 0)];
    }, st, { leaf: true });
    m.lathe([[0.02, 0], [0.018, 0.16], [0.0165, 0.24]], st, { at: [0, 0.22, -0.022], rot: [4, 0, 0], sides: 9 });
    if (kind === 'spade') for (const s of [-1, 1]) m.box(0.07, 0.008, 0.024, st, { at: [s * 0.052, 0.278, -0.02], bevel: 0.002 });
  } else if (kind === 'fork') {
    for (const x of [-0.075, -0.025, 0.025, 0.075]) m.tube([[x, 0.005, 0.03], [x, 0.14, 0.012], [x, 0.26, 0]], 0.0055, st, { r2: 0.0075 });
    m.tube([[-0.078, 0.26, 0], [0.078, 0.26, 0]], 0.009, st).cyl(0.018, 0.16, st, { at: [0, 0.25, 0] });
  } else if (kind === 'rake') {
    m.box(0.4, 0.022, 0.012, st, { at: [0, 0.07, 0] });
    for (let i = 0; i < 13; i++) m.tube([[-0.19 + i * 0.0317, 0.08, 0], [-0.19 + i * 0.0317, 0.004, 0.012]], 0.0042, st, { sides: 4 });
    m.tube([[-0.12, 0.09, 0], [0, 0.27, 0], [0.12, 0.09, 0]], 0.006, st, { corner: 0.08 });
  } else if (kind === 'hoe') {
    m.tube([[0, 0.25, 0], [0, 0.13, 0.015], [0, 0.09, 0.07]], 0.008, st).box(0.16, 0.09, 0.004, st, { at: [0, 0.01, 0.08], rot: [-18, 0, 0], bevel: 0.001 });
  } else {
    m.box(0.36, 0.045, 0.06, ash, { at: [0, 0.13, 0], bevel: 0.012 });
    const br = M.cloth(0x8a7448);
    for (let i = 0; i < 24; i++) m.box(0.016, 0.135, 0.05, br, { at: [-0.165 + i * 0.01435, 0, 0], rot: [(i % 3) * 3 - 3, 0, (i / 12 - 1) * 7], bevel: 0.002 });
  }
});

const rackPrint = print('tool-rack-shadows', 512, 384, (g, w, h, rnd) => {
  // Tomas painted the outline of every tool, so that a missing one can be seen from the door
  g.fillStyle = '#c9c2ae';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#3b444a';
  const at = [64, 160, 256, 352, 448];
  at.forEach((x, i) => {
    g.fillRect(x - 4, 60, 8, 190);
    g.beginPath();
    if (i === 0) g.rect(x - 24, 240, 48, 74);
    else if (i === 1) for (let k = -2; k < 2; k++) g.rect(x + k * 14, 240, 6, 74);
    else if (i === 2) g.rect(x - 46, 280, 92, 14);
    else if (i === 3) g.rect(x - 26, 268, 52, 30);
    else g.ellipse(x, 280, 28, 40, 0, 0, 7);
    g.fill();
    text(g, `T-${i + 1}`, x, 344, 22, '#23282d', { font: FONT.type, weight: 700, align: 'center' });
  });
  text(g, 'T-4 has been out since year 3. T. Vel', 14, 34, 20, '#8c3a28', { font: FONT.type, weight: 400 });
  scuff(g, w, h, rnd, 0.12);
});

/** Wall rack with garden tools on pegs over their painted outlines; one is missing. 1.8 x 1.4 m, back at z = 0, hangs from the deck up. */
export const toolRack = prop((m) => {
  m.box(1.84, 1.38, 0.025, M.wood(0x9c9078, { wear: 0.6 }), { at: [0, 0.42, 0.0125], bevel: 0.006 });
  m.print(rackPrint, 1.8, 1.35, { at: [0, 1.11, 0.0265] });
  const x = [-0.675, -0.3375, 0, 0.3375, 0.675];
  const kinds: Array<ToolKind | null> = ['spade', 'fork', 'rake', null, 'shovel'];
  x.forEach((px, i) => {
    for (const s of [-1, 1]) m.tube([[px + s * 0.03, 1.62, 0.02], [px + s * 0.03, 1.62, 0.1], [px + s * 0.03, 1.65, 0.11]], 0.007, ZINC, { corner: 0.02 });
    const k = kinds[i];
    if (k) m.add(gardenTool(k), { at: [px, k === 'rake' ? 0.24 : 0.62, 0.075], rot: [-1, 0, (i - 2) * 0.6] });
  });
  // The empty place has a note on the peg instead
  m.box(0.1, 0.07, 0.002, M.paper(0xd6c878), { at: [0.3375, 1.53, 0.1], rot: [-6, 5, 4], bevel: 0 });
});

/** Wooden stepladder, open, `height` 1.2 to 2.4 m */
export const stepLadder = prop((m, height: number = 1.8, paint: number = 0x9a835c) => {
  const w = M.wood(paint, { wear: 0.8 });
  const spread = height * 0.24;
  const n = Math.round(height / 0.27);
  for (const s of [-1, 1]) {
    m.tube([[s * 0.26, 0, spread], [s * 0.18, height, 0.02]], 0.024, w, { sides: 4 });
    m.tube([[s * 0.27, 0, -spread], [s * 0.17, height - 0.05, -0.03]], 0.018, w, { sides: 4 });
    m.tube([[s * 0.235, height * 0.36, spread * 0.65], [s * 0.24, height * 0.33, 0], [s * 0.24, height * 0.36, -spread * 0.66]], 0.004, TWINE);
  }
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    m.box(lerp(0.52, 0.38, t), 0.022, 0.085, w, { at: [0, t * height - 0.02, lerp(spread, 0.02, t) - 0.01], bevel: 0.005 });
  }
  for (const y of [0.3, 0.72]) m.box(lerp(0.52, 0.36, y), 0.045, 0.016, w, { at: [0, y * height, -spread * (1 - y)], bevel: 0.004 });
  m.solid(0.5, height * 0.9, spread * 1.5);
});

/** Long ladder to lean on trees and walls: stands upright, `height` metres, use `tip` to lean it */
export const orchardLadder = prop((m, height: number = 3) => {
  const w = M.wood(0x927a56, { wear: 0.8 });
  for (const s of [-1, 1]) m.tube([[s * 0.24, 0, 0], [s * 0.16, height, 0]], 0.024, w, { sides: 7, r2: 0.019 });
  const n = Math.round(height / 0.3);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = lerp(0.24, 0.16, t);
    // One rung is a length of pipe: Patch was here
    m.tube([[-x - 0.02, t * height, 0], [x + 0.02, t * height, 0]], 0.014, i === Math.round(n * 0.4) ? M.steel(0x8d9294) : w);
  }
});

// ---------------------------------------------------------------- picking and packing

export type CrateLoad = 'empty' | 'apples' | 'tomatoes' | 'cabbages' | 'carrots' | 'lettuce' | 'pumpkins' | 'lemons' | 'straw';

const crateWords = print('fruit-crate-words', 256, 72, (g, w, h, rnd) => {
  text(g, 'Aegis farm', 10, 34, 32, '#3a2c1a', { font: FONT.serif, weight: 700 });
  text(g, 'grown under glass, under protest', 10, 58, 15, '#3a2c1a', { font: FONT.serif, weight: 400 });
  scuff(g, w, h, rnd, 0.4);
});

/** Slatted fruit crate, 0.56 x 0.38 x 0.24 m. `load`: empty, apples, tomatoes, cabbages, carrots, lettuce, pumpkins, lemons, straw. */
export const fruitCrate = prop((m, load: CrateLoad = 'apples', seed: number = 1) => {
  const r = seeded(seed + 671);
  const [W, D, H] = [0.56, 0.38, 0.24];
  const w = M.wood(0xb09468, { wear: 0.6 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.035, H + 0.02, 0.035, w, { at: [x * (W / 2 - 0.03), 0, z * (D / 2 - 0.03)], bevel: 0.004 });
  for (let i = 0; i < 3; i++) {
    const y = 0.045 + i * 0.08;
    for (const s of [-1, 1]) {
      plank(m, W, 0.064, 0.01, [0, y, s * (D / 2 - 0.006)], r, w, [0, 0, 0], 0.7);
      plank(m, D - 0.02, 0.064, 0.01, [s * (W / 2 - 0.007), y, 0], r, w, [0, 90, 0], 0.7);
    }
  }
  for (let i = 0; i < 5; i++) plank(m, W - 0.03, 0.01, 0.064, [0, 0.012, -0.15 + i * 0.075], r, w, [0, 0, 0], 0.4);
  m.print(crateWords, 0.3, 0.084, { at: [-0.06, 0.125, D / 2 + 0.0015] });
  const spots = (dx: number, dz: number, y: number, put: (p: V3) => void): void => {
    for (let x = -W / 2 + dx * 0.75; x < W / 2 - dx * 0.4; x += dx) for (let z = -D / 2 + dz * 0.75; z < D / 2 - dz * 0.4; z += dz) put([x + (r() - 0.5) * dx * 0.35, y + r() * 0.02, z + (r() - 0.5) * dz * 0.35]);
  };
  if (load !== 'empty') m.box(W - 0.05, 0.12, D - 0.05, M.soil(load === 'straw' ? 0x9a8450 : 0x3a3024), { at: [0, 0.03, 0], bevel: 0.01 });
  if (load === 'apples') for (const y of [0.15, 0.2]) spots(0.082, 0.082, y, (p) => m.add(apple([0x9c2f22, 0xa8402a, 0x8f8f3a][Math.floor(r() * 3)]), { at: p, rot: [r() * 60, r() * 360, r() * 60] }));
  else if (load === 'tomatoes' || load === 'lemons') spots(0.068, 0.068, 0.185, (p) => m.lathe([[0, -0.03], [0.026, -0.018], [0.034, 0.002], [0.024, 0.022], [0, 0.027]], M.gloss(load === 'lemons' ? 0xb8a030 : pick(r, [0xa8301e, 0xb8401e, 0xb05a24]), { rough: 0.25 }), { at: p, sides: 8, crease: 85, rot: load === 'lemons' ? [80, r() * 360, 0] : [r() * 20, 0, 0], scale: load === 'lemons' ? [0.8, 1.15, 0.8] : 1 }));
  else if (load === 'cabbages') for (const [x, z] of [[-0.15, 0.03], [0.02, -0.03], [0.17, 0.04]]) growVeg(m, [x, 0.13, z], 'cabbage', r, 0.72);
  else if (load === 'lettuce') spots(0.17, 0.16, 0.13, (p) => growVeg(m, p, 'lettuce', r, 0.6));
  else if (load === 'pumpkins') for (const [x, z, k] of [[-0.14, 0, 0.27], [0.13, 0.02, 0.25]]) m.add(pumpkinOf(k), { at: [x, 0.11, z], rot: [0, r() * 360, r() * 14] });
  else if (load === 'carrots') for (let i = 0; i < 22; i++) {
    const p: V3 = [-0.22 + r() * 0.3, 0.15 + (i % 3) * 0.022, -0.15 + (i / 22) * 0.3];
    m.lathe([[0, 0], [0.006, 0.03], [0.015, 0.13], [0.017, 0.16], [0.006, 0.17], [0, 0.168]], M.plastic(0xb0621e, { rough: 0.6 }), { at: p, rot: [(r() - 0.5) * 12, 0, -86 + r() * 8], sides: 7, crease: 60 });
    if (i % 2) for (let k = 0; k < 3; k++) leaf(m, { color: 0x5a8a3a, rim: 0x86984a, rows: 1, fold: 0.2, droop: 0.6 }, { at: add3(p, [0.165, 0.012, 0]), dir: [1, 0.3 * r(), (r() - 0.5) * 0.9], len: 0.12, width: 0.05 });
  }
});

/** Stack of crates, `rows` high, a full one on top. `load` as in `fruitCrate`. */
export const crateStack = prop((m, rows: number = 4, load: CrateLoad = 'apples') => {
  for (let i = 0; i < rows; i++) m.add(fruitCrate(i === rows - 1 ? load : 'empty', i + 1), { at: [Math.sin(i * 2.1) * 0.012, i * 0.245, Math.cos(i * 1.7) * 0.012], rot: [0, Math.sin(i * 3.3) * 4, 0] });
  if (rows > 1) m.solid(0.56, rows * 0.245, 0.38);
});

const dialPrint = print('scale-dial', 192, 192, (g, w) => {
  g.fillStyle = '#ded6be';
  g.beginPath();
  g.arc(w / 2, w / 2, w / 2 - 2, 0, 7);
  g.fill();
  for (let i = 0; i <= 40; i++) {
    const a = -2.35 + (i / 40) * 4.7;
    g.strokeStyle = '#2a241a';
    g.lineWidth = i % 5 ? 1.5 : 4;
    g.beginPath();
    g.moveTo(w / 2 + Math.sin(a) * 86, w / 2 - Math.cos(a) * 86);
    g.lineTo(w / 2 + Math.sin(a) * (i % 5 ? 76 : 70), w / 2 - Math.cos(a) * (i % 5 ? 76 : 70));
    g.stroke();
    if (i % 10 === 0) text(g, String(i / 2), w / 2 + Math.sin(a) * 54, w / 2 - Math.cos(a) * 54 + 7, 20, '#2a241a', { align: 'center' });
  }
  text(g, 'kg', w / 2, w * 0.68, 18, '#2a241a', { align: 'center' });
  text(g, 'reads 200 g light, sorry', w / 2, w * 0.79, 14, '#8c3a28', { align: 'center', font: FONT.hand, weight: 400 });
});

/** Shop scales, 0.45 m high, with a round dial and a pan */
export const produceScales = prop((m, color: number = 0x5f7a6a) => {
  const c = M.paint(color, { wear: 0.5 });
  m.box(0.3, 0.05, 0.26, c, { at: [0, 0, 0], bevel: 0.015 });
  m.plate([[-0.11, 0], [0.11, 0], [0.07, 0.16], [-0.07, 0.16]], 0.09, c, { at: [0, 0.05, -0.05], bevel: 0.015 });
  m.lathe([[0, 0], [0.115, 0], [0.122, 0.01], [0.122, 0.05], [0.112, 0.056], [0.108, 0.048]], c, { at: [0, 0.27, 0.005], rot: [90, 0, 0], sides: 26 });
  m.print(dialPrint, 0.21, 0.21, { at: [0, 0.27, 0.055] });
  m.box(0.004, 0.085, 0.003, M.paint(0x8c3a28), { at: [0, 0.27, 0.058], rot: [0, 0, 128], bevel: 0 }).cyl(0.008, 0.01, ZINC, { at: [0, 0.27, 0.053], rot: [90, 0, 0] });
  m.cyl(0.012, 0.05, ZINC, { at: [0, 0.385, 0] });
  m.lathe([[0, 0.012], [0.1, 0.012], [0.17, 0.045], [0.175, 0.05], [0.172, 0.054], [0.1, 0.02], [0, 0.018]], M.steel(0xa6aaa8), { at: [0, 0.42, 0], sides: 22 });
});

/** Packing table, `w` metres long: worn steel top, roll of paper, twine, a half-packed crate, scales and labels */
export const packingTable = prop((m, w: number = 2.2) => {
  const r = seeded(680);
  const d = 0.8;
  const leg = M.paint(0x4f6a5c, { wear: 0.7 });
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) m.box(0.055, 0.86, 0.055, leg, { at: [x * (w / 2 - 0.08), 0, z * (d / 2 - 0.07)], bevel: 0.01 });
    m.box(0.045, 0.045, d - 0.16, leg, { at: [x * (w / 2 - 0.08), 0.22, 0] });
  }
  m.box(w - 0.16, 0.045, 0.045, leg, { at: [0, 0.22, -d / 2 + 0.07] });
  m.box(w, 0.045, d, M.steel(0x9a9f9d, { wear: 0.8, rough: 0.42 }), { at: [0, 0.86, 0], bevel: 0.01 });
  m.box(w, 0.09, 0.02, M.steel(0x9a9f9d, { wear: 0.8 }), { at: [0, 0.9, -d / 2 + 0.01], bevel: 0.005 });
  m.box(w - 0.2, 0.025, d - 0.2, GREY_WOOD, { at: [0, 0.265, 0] });
  m.add(fruitCrate('tomatoes', 3), { at: [-w * 0.1, 0.905, 0], rot: [0, 7, 0] });
  m.add(produceScales(), { at: [w * 0.18, 0.905, -0.1], rot: [0, -10, 0] });
  m.add(fruitCrate('empty', 4), { at: [-w * 0.3, 0.29, 0], rot: [0, 4, 0] }).add(fruitCrate('empty', 5), { at: [-w * 0.3 + 0.02, 0.535, 0], rot: [0, -3, 0] });
  // Roll of brown paper on a bar, one sheet pulled down
  const rx = w / 2 - 0.34;
  for (const s of [-1, 1]) m.box(0.02, 0.2, 0.06, leg, { at: [rx + s * 0.26, 0.905, -0.22] });
  m.cyl(0.07, 0.46, M.paper(0x9a7c54), { at: [rx + 0.23, 1.06, -0.22], rot: [0, 0, 90], sides: 18 }).cyl(0.012, 0.56, ZINC, { at: [rx + 0.28, 1.06, -0.22], rot: [0, 0, 90] });
  m.surface(2, 8, (u, v) => [rx + (u - 0.5) * 0.44, 1.06 - v * 0.14 + (v > 0.9 ? -0.01 : 0), -0.15 + Math.pow(v, 0.8) * 0.36 + 0.02 * Math.sin(v * 5)], M.paper(0x9a7c54), { leaf: true });
  m.lathe([[0.012, 0], [0.04, 0.006], [0.05, 0.04], [0.045, 0.085], [0.012, 0.09]], TWINE, { at: [-w / 2 + 0.24, 0.905, 0.16], sides: 12 }).tube([[-w / 2 + 0.27, 0.95, 0.2], [-w / 2 + 0.36, 0.908, 0.28], [-w / 2 + 0.3, 0.908, 0.36], [-w / 2 + 0.42, 0.88, 0.42], [-w / 2 + 0.42, 0.7, 0.42]], 0.0022, TWINE, { sides: 3 });
  for (let i = 0; i < 4; i++) m.lathe([[0, -0.03], [0.026, -0.018], [0.034, 0.002], [0.024, 0.022], [0, 0.027]], M.gloss(pick(r, [0xa8301e, 0xb8401e]), { rough: 0.25 }), { at: [w * 0.02 + i * 0.09, 0.935, 0.22 + r() * 0.08], sides: 9, crease: 85 });
  m.print(packingNote, 0.21, 0.158, { at: [-w / 2 + 0.3, 0.908, -0.12], rot: [-90, 14, 0] });
  m.solid(w, 0.92, d);
});

const packingNote = print('packing-note', 256, 192, (g, w, h, rnd) => {
  g.fillStyle = '#d8d0b4';
  g.fillRect(0, 0, w, h);
  lines(g, 'Lou: 40 tomatoes a day, not 41.\nThe extra one makes me nervous.\nB.', 14, 40, w - 26, 24, '#2a3040', { font: FONT.hand });
  blot(g, 200, 150, 24, '#8a2a1c', rnd, { ring: true, alpha: 0.4 });
});

// ---------------------------------------------------------------- glass

const PANES = 11;

/** Points of a glasshouse section: straight sides, round roof. Runs from the left foot over the top to the right foot. */
function archLine(w: number, h: number): Array<[number, number]> {
  const eaves = Math.max(0.6, h - w * 0.42);
  const pts: Array<[number, number]> = [[-w / 2, 0], [-w / 2, eaves / 2], [-w / 2, eaves]];
  for (let i = 1; i < PANES - 4; i++) {
    const a = Math.PI - (i / (PANES - 4)) * Math.PI;
    pts.push([(Math.cos(a) * w) / 2, eaves + Math.sin(a) * (h - eaves)]);
  }
  pts.push([w / 2, eaves], [w / 2, eaves / 2], [w / 2, 0]);
  return pts;
}

/** Iron rib of a glasshouse, `w` wide and `h` high, with scrolls in the shoulders and cast feet */
export const glasshouseArch = prop((m, w: number = 4, h: number = 3.4, color: number = 0x5f7a6c) => {
  const c = M.paint(color, { wear: 0.85 });
  const line = archLine(w, h);
  const smooth: V3[] = [];
  line.forEach(([x, y], i) => {
    smooth.push([x, y, 0]);
    const q = line[i + 1];
    if (q && i > 1 && i < line.length - 3) {
      const mx = (x + q[0]) / 2;
      const my = (y + q[1]) / 2;
      const e = Math.max(0.6, h - w * 0.42);
      const k = 1 / Math.hypot(mx / (w / 2), (my - e) / (h - e));
      smooth.push([mx * k, e + (my - e) * k, 0]);
    }
  });
  const s = smooth.length;
  smooth.forEach((p, i) => {
    if (i === s - 1) return;
    const q = smooth[i + 1];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const a = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
    m.box(L + 0.012, 0.075, 0.03, c, { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0], rot: [0, 0, a], mid: true, bevel: 0.006 });
    m.box(L + 0.006, 0.014, 0.075, c, { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0], rot: [0, 0, a], mid: true, bevel: 0.003 });
  });
  const eaves = line[2][1];
  for (const e of [-1, 1]) {
    m.box(0.16, 0.09, 0.16, M.cast(0x4a5a52), { at: [(e * w) / 2, 0, 0], bevel: 0.015 });
    m.tube(Array.from({ length: 18 }, (_, i) => {
      const a = (i / 17) * 8.4;
      const q = 0.17 * (1 - i / 21);
      return [e * (w / 2 - 0.21 + Math.cos(a) * q * 1), eaves + 0.02 + Math.sin(a) * q, 0] as V3;
    }), 0.009, c, { segments: 34, sides: 5 });
  }
  if (w > 2.4) m.tube([[-w * 0.31, eaves + (h - eaves) * 0.78, 0], [w * 0.31, eaves + (h - eaves) * 0.78, 0]], 0.011, c);
});

/**
 * One bay of a glasshouse between two ribs, `depth` along Z from z = 0 backwards: glazing bars, glass, algae.
 * `broken` 0..1 is the share of panes that are cracked or gone. Put a `glasshouseArch` at each end.
 */
export const glasshouseBay = prop((m, w: number = 4, h: number = 3.4, depth: number = 1.6, broken: number = 0.2, seed: number = 1) => {
  const r = seeded(seed + 691);
  const c = M.paint(0x5f7a6c, { wear: 0.85 });
  const line = archLine(w, h);
  line.forEach(([x, y], i) => {
    m.box(0.035, 0.035, depth, c, { at: [x, y, -depth / 2], rot: [0, 0, 0], mid: true, bevel: 0.005 });
    const q = line[i + 1];
    if (!q) return;
    const L = Math.hypot(q[0] - x, q[1] - y);
    const a = (Math.atan2(q[1] - y, q[0] - x) * 180) / Math.PI;
    const mid: V3 = [(x + q[0]) / 2, (y + q[1]) / 2, 0];
    m.box(L, 0.022, 0.022, c, { at: add3(mid, [0, 0, -depth / 2]), rot: [0, 0, a], mid: true, bevel: 0.003 });
    for (const k of [0.25, 0.75]) {
      const pw = L - 0.03;
      const pd = depth / 2 - 0.03;
      const at = add3(mid, [0, 0, -depth * k]);
      const glass = M.glass(r() < 0.3 ? 0x9ab890 : 0xa8c4bc, 0.13 + r() * 0.12, { rough: 0.12, wear: 0.8 });
      const roll = r();
      if (roll < broken * 0.45) {
        // Gone, but for the teeth in the putty
        for (const e of [-1, 1]) {
          const t: Array<[number, number]> = [[-pw / 2, (-e * pd) / 2]];
          const n = 6;
          for (let j = 0; j <= n; j++) t.push([-pw / 2 + (j / n) * pw, (-e * pd) / 2 + e * pd * (0.03 + r() * 0.24) * (j % 2 ? 1 : 0.4)]);
          t.push([pw / 2, (-e * pd) / 2]);
          m.plate(e > 0 ? t : t.reverse(), 0.004, M.glass(0xb4ccc4, 0.34), { at, rot: [-90, 0, a], bevel: 0 });
        }
        continue;
      }
      if (roll < broken) {
        // Cracked: two halves that no longer agree
        const x0 = (r() - 0.5) * pw * 0.5;
        const x1 = (r() - 0.5) * pw * 0.5;
        m.plate([[-pw / 2, -pd / 2], [x0, -pd / 2], [x0 * 0.4, 0], [x1, pd / 2], [-pw / 2, pd / 2]], 0.004, glass, { at, rot: [-90, 0, a], bevel: 0 });
        m.plate([[x0 + 0.012, -pd / 2], [pw / 2, -pd / 2], [pw / 2, pd / 2], [x1 + 0.012, pd / 2], [x0 * 0.4 + 0.012, 0]], 0.004, glass, { at, rot: [-88.6, 0, a], bevel: 0 });
        continue;
      }
      m.box(pw, 0.004, pd, glass, { at, rot: [0, 0, a], mid: true, bevel: 0 });
    }
  });
  if (broken > 0) for (let i = 0; i < 14 * broken * 4; i++) m.plate([[0, 0], [0.05 + r() * 0.09, 0.01], [0.03 + r() * 0.04, 0.04 + r() * 0.08]], 0.004, M.glass(0xb4ccc4, 0.4), { at: [(r() - 0.5) * w * 0.8, 0.004, -r() * depth], rot: [-90, r() * 360, 0], bevel: 0 });
  for (const e of [-1, 1]) m.solid(0.08, line[2][1], depth, [(e * w) / 2, 0, -depth / 2]);
});

/** Front of a glasshouse with a double door, one leaf ajar, and a lettered lintel. Same `w` and `h` as its bays. */
export const glasshouseFront = prop((m, w: number = 4, h: number = 3.4) => {
  const c = M.paint(0x5f7a6c, { wear: 0.85 });
  const line = archLine(w, h);
  const top = (x: number): number => {
    const e = line[2][1];
    return e + (h - e) * Math.sqrt(Math.max(0, 1 - (x / (w / 2)) ** 2));
  };
  m.add(glasshouseArch(w, h));
  const dw = 0.75;
  const dh = 2.15;
  for (const x of [-dw, dw]) m.box(0.06, top(x) - 0.02, 0.06, c, { at: [x, 0, 0], bevel: 0.008 });
  m.box(dw * 2, 0.16, 0.07, c, { at: [0, dh, 0], bevel: 0.01 });
  m.print(board('glasshouse', 384, 48, '#5c776a', '#d9d2ba', [['Glasshouse. Mind the doves', 34]], 'serif', 0.3), 1.2, 0.15, { at: [0, dh + 0.08, 0.037] });
  const glass = M.glass(0xa8c4bc, 0.17, { rough: 0.12, wear: 0.8 });
  for (const s of [-1, 1]) {
    const cols = 2;
    for (let i = 0; i < cols; i++) {
      const x0 = dw + ((w / 2 - dw) * i) / cols;
      const x1 = dw + ((w / 2 - dw) * (i + 1)) / cols;
      const mid = (x0 + x1) / 2;
      if (i > 0) m.box(0.028, top(x0), 0.028, c, { at: [s * x0, 0, 0], bevel: 0.004 });
      m.plate([[s * (x0 + 0.02), 0.5], [s * (x1 - 0.03), 0.5], [s * (x1 - 0.03), Math.max(0.6, top(x1 - 0.03) - 0.05)], [s * mid, top(mid) - 0.05], [s * (x0 + 0.02), top(x0) - 0.05]], 0.004, glass, { bevel: 0 });
    }
    m.box(w / 2 - dw - 0.05, 0.48, 0.03, c, { at: [s * (dw + (w / 2 - dw) / 2), 0, 0], bevel: 0.006 }).box(w / 2 - dw, 0.04, 0.05, c, { at: [s * (dw + (w / 2 - dw) / 2), 0.47, 0] });
    m.box(w / 2 - dw, 0.026, 0.026, c, { at: [s * (dw + (w / 2 - dw) / 2), 1.45, 0], bevel: 0.004 });
    m.solid(w / 2 - dw, h * 0.7, 0.1, [s * (dw + (w / 2 - dw) / 2), 0, 0]);
  }
  m.plate([[-dw + 0.04, dh + 0.17], [dw - 0.04, dh + 0.17], [dw - 0.04, top(dw) - 0.05], [0, h - 0.05], [-dw + 0.04, top(dw) - 0.05]], 0.004, glass, { bevel: 0 });
  // Doors
  for (const s of [-1, 1]) {
    const open = s > 0 ? 62 : 6;
    const a = ((s > 0 ? -open : open) * Math.PI) / 180;
    const hinge: V3 = [s * (dw - 0.03), 0.02, 0];
    const at = (x: number, y: number): V3 => [hinge[0] - s * x * Math.cos(a), hinge[1] + y, hinge[2] - s * x * Math.sin(-a) * 1];
    const yaw = s > 0 ? open : -open;
    const L = dw - 0.05;
    for (const x of [0.03, L - 0.02]) m.box(0.05, dh - 0.04, 0.035, c, { at: at(x, 0), rot: [0, -yaw * s * s, 0], bevel: 0.006 });
    for (const y of [0, 0.62, dh - 0.12]) m.box(L, y === 0 ? 0.34 : 0.05, 0.03, c, { at: at(L / 2, y), rot: [0, -yaw, 0], bevel: 0.006 });
    m.box(L - 0.08, dh - 0.45, 0.005, glass, { at: at(L / 2, 0.34), rot: [0, -yaw, 0], bevel: 0 });
    m.ball(0.022, M.polished(0xa8843c, { rough: 0.3 }), { at: at(L - 0.03, 1).map((v, i) => (i === 2 ? v + 0.035 : v)) as V3 });
  }
});

// ---------------------------------------------------------------- lamps and racks

/** Lamp colours of the farm */
export const GROW = { pink: 0xd896e0, white: 0xffe0b4 } as const;

const salad = (m: Model, at: V3, r: Rnd, size: number, kind: number): void => {
  const c = [0x86a844, 0x6a9440, 0x6e3a48, 0x9ab85a][kind % 4];
  const n = 8;
  const spin = r() * TAU;
  for (let i = 0; i < n; i++) {
    const a = spin + i * 2.4;
    const q = i / n;
    leaf(m, { color: c, rim: kind % 4 === 2 ? 0x8a5a5a : 0xb0c46a, rimDepth: 0.4, rows: 1, plump: true, blunt: true, fold: 0.3, droop: 0.5 }, { at, dir: [Math.cos(a), lerp(0.35, 2, q), Math.sin(a)], len: size * lerp(1, 0.75, q), width: size * 0.72, shade: lerp(0.78, 1.15, q) * (0.9 + r() * 0.2) });
  }
};

/** Steel rack with trays of seedlings and salad under grow lamps, `w` wide, `layers` shelves of 0.5 m. `lamp`: pink or white. */
export const growRack = prop((m, w: number = 1.4, layers: number = 4, lamp: 'pink' | 'white' = 'pink', seed: number = 1) => {
  const r = seeded(seed + 701);
  const d = 0.55;
  const H = 0.28 + layers * 0.52;
  const st = M.steel(0x959b9b, { wear: 0.5 });
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      m.box(0.035, H, 0.035, st, { at: [x * (w / 2 - 0.018), 0, z * (d / 2 - 0.018)], bevel: 0.004 });
      m.cyl(0.03, 0.02, M.rubber(0x1a1c1d), { at: [x * (w / 2 - 0.018), 0, z * (d / 2 - 0.018)] });
    }
    m.tube([[x * (w / 2 - 0.018), 0.2, -d / 2 + 0.02], [x * (w / 2 - 0.018), H - 0.1, d / 2 - 0.02]], 0.006, st);
  }
  const color = GROW[lamp];
  for (let i = 0; i < layers; i++) {
    const y = 0.22 + i * 0.52;
    for (const z of [-1, 1]) m.box(w - 0.04, 0.035, 0.02, st, { at: [0, y - 0.035, z * (d / 2 - 0.018)], bevel: 0.003 });
    m.box(w - 0.06, 0.012, d - 0.05, M.plastic(0xb8bcb4), { at: [0, y - 0.004, 0] });
    const lip = M.plastic(0xc2c6bc);
    for (const z of [-1, 1]) m.box(w - 0.06, 0.055, 0.01, lip, { at: [0, y, z * (d / 2 - 0.03)], bevel: 0.002 });
    m.box(w - 0.08, 0.03, d - 0.07, M.soil(0x35291c), { at: [0, y + 0.006, 0], bevel: 0 });
    const stage = (i + seed) % 3;
    const gap = [0.14, 0.17, 0.1][stage];
    for (let x = -w / 2 + 0.12; x < w / 2 - 0.08; x += gap) for (let z = -d / 2 + 0.1; z < d / 2 - 0.05; z += gap * 1.05) if (r() > 0.06) salad(m, [x + (r() - 0.5) * 0.02, y + 0.034, z], r, [0.095, 0.13, 0.05][stage] * (0.8 + r() * 0.35), (i + (z > 0 ? 1 : 0) + seed) % 4);
    // Lamp tray above every shelf
    const ly = y + 0.42;
    m.box(w - 0.1, 0.025, d * 0.62, M.paint(0xb8bab4, { wear: 0.4 }), { at: [0, ly + 0.012, 0], bevel: 0.005 });
    for (const z of [-0.09, 0.09]) m.box(w - 0.16, 0.014, 0.034, M.glow(color, 2.1, i === 1 && seed % 2 === 0 ? 'faulty' : 'steady'), { at: [0, ly - 0.002, z], bevel: 0.004 });
    m.light([0, ly - 0.12, 0.05], color, 0.75, 2.6);
    m.tube([[w / 2 - 0.1, ly + 0.03, -0.05], [w / 2 - 0.03, ly + 0.05, -d / 2 + 0.05]], 0.005, M.rubber(0x1a1c1d));
  }
  m.tube([[w / 2 - 0.03, 0.05, -d / 2 + 0.01], [w / 2 - 0.03, H - 0.05, -d / 2 + 0.01]], 0.011, M.rubber(0x1a1c1d));
  m.box(0.1, 0.14, 0.05, M.plastic(0xb0b0a6), { at: [w / 2 - 0.06, 0.72, d / 2 + 0.015], bevel: 0.008 }).box(0.05, 0.03, 0.004, M.glow(0xe0a040, 0.9, 'screen'), { at: [w / 2 - 0.06, 0.81, d / 2 + 0.041], bevel: 0 });
  m.solid(w, H, d);
});

const rackSign = print('hydro-rack-sign', 384, 128, (g, w, h, rnd) => {
  g.fillStyle = '#d2cbb4';
  g.fillRect(0, 0, w, h);
  stripes(g, 0, 0, w, 14);
  text(g, 'Row 6', 14, 74, 54, '#2a3a34');
  text(g, 'Salad, twice a day, whether', 160, 52, 20, '#2a3a34', { font: FONT.hand, weight: 400 });
  text(g, 'anybody eats it or not', 160, 78, 20, '#2a3a34', { font: FONT.hand, weight: 400 });
  text(g, 'SOMEBODY WILL. PATCH', 160, 110, 21, '#8a5a1c', { font: FONT.marker, weight: 400 });
  scuff(g, w, h, rnd, 0.15);
});

/**
 * Hydroponic tower rack, the hero of the farm: 3.4 m wide, 4 m high, 1 m deep. Five decks of white channels with
 * salad under lamps, feed pipes, drains, a sump with a pump, a rolling ladder. `lamp`: pink or white.
 */
export const hydroRack = prop((m, lamp: 'pink' | 'white' = 'pink', seed: number = 1) => {
  const r = seeded(seed + 711);
  const [W, H, D] = [3.4, 4, 0.95];
  const frame = M.paint(0xb9bdb4, { wear: 0.5 });
  const pvc = M.plastic(0xc4c8c2, { rough: 0.38, wear: 0.35 });
  const color = GROW[lamp];
  for (const x of [-W / 2, 0, W / 2]) {
    for (const z of [-1, 1]) {
      m.box(0.09, H, 0.07, frame, { at: [x, 0, z * (D / 2 - 0.035)], bevel: 0.01 });
      m.box(0.2, 0.03, 0.18, IRON, { at: [x, 0, z * (D / 2 - 0.035)], bevel: 0.006 });
      for (let y = 0.5; y < H; y += 0.38) m.box(0.022, 0.05, 0.004, M.paint(0x3a4044), { at: [x, y, z * (D / 2 + 0.001)], bevel: 0 });
    }
    for (const [y0, y1] of [[0.3, 1.5], [1.6, 2.8], [2.9, 3.8]]) m.tube([[x, y0, -D / 2 + 0.05], [x, y1, D / 2 - 0.05]], 0.011, frame);
  }
  m.box(W + 0.1, 0.08, D + 0.04, frame, { at: [0, H - 0.02, 0], bevel: 0.012 });
  const decks = 5;
  for (let i = 0; i < decks; i++) {
    const y = 0.72 + i * 0.66;
    for (const z of [-1, 1]) m.box(W, 0.07, 0.035, frame, { at: [0, y - 0.09, z * (D / 2 - 0.02)], bevel: 0.006 });
    // Three channels per deck, tilted a hair so the water runs
    for (let k = 0; k < 3; k++) {
      const z = (k - 1) * 0.29;
      m.box(W - 0.14, 0.055, 0.12, pvc, { at: [0, y - 0.02, z], rot: [0, 0, 0.35], bevel: 0.012 });
      m.box(0.03, 0.075, 0.135, pvc, { at: [-W / 2 + 0.08, y - 0.03, z], bevel: 0.006 }).box(0.03, 0.075, 0.135, pvc, { at: [W / 2 - 0.08, y - 0.03, z], bevel: 0.006 });
      const n = 13;
      for (let j = 0; j < n; j++) {
        const x = ((j + 0.5) / n - 0.5) * (W - 0.3);
        m.cyl(0.03, 0.012, M.rubber(0x2a2c2c), { at: [x, y + 0.03, z], sides: 8, bevel: 0 });
        if (r() < 0.07) continue;
        salad(m, [x, y + 0.04, z], r, lerp(0.12, 0.19, r()) * (i === 3 ? 0.6 : 1), (i * 2 + k + (j > 8 ? 1 : 0)) % 4);
      }
      // Drain tail into the collector
      m.tube([[W / 2 - 0.07, y - 0.03, z], [W / 2 + 0.05, y - 0.05, z], [W / 2 + 0.07, y - 0.14, 0]], 0.012, pvc, { corner: 0.04 });
      m.tube([[-W / 2 + 0.09, y + 0.06, z], [-W / 2 - 0.02, y + 0.12, z], [-W / 2 - 0.07, y + 0.13, 0]], 0.006, M.rubber(0x16181a));
    }
    if (i < decks) {
      const ly = y + 0.47;
      for (const x of [-W / 4, W / 4]) {
        m.box(W / 2 - 0.12, 0.035, 0.6, M.paint(0xa8aca6, { wear: 0.4 }), { at: [x, ly, 0], bevel: 0.008 });
        for (const z of [-0.2, 0, 0.2]) m.box(W / 2 - 0.2, 0.018, 0.045, M.glow(color, 2.2, i === 2 && x > 0 && z === 0 ? 'faulty' : 'steady'), { at: [x, ly - 0.014, z], bevel: 0.005 });
        m.light([x, ly - 0.14, 0.12], color, 1, 3.4);
      }
    }
  }
  m.light([0, 2.2, D / 2 + 0.7], color, 1.3, 6);
  // Feed riser with a tap for every deck, collector on the other side
  m.tube([[-W / 2 - 0.07, 0.3, 0], [-W / 2 - 0.07, H - 0.3, 0]], 0.028, M.plastic(0x5f7f8c), { sides: 10 });
  m.tube([[W / 2 + 0.07, 0.24, 0], [W / 2 + 0.07, H - 0.72, 0]], 0.04, pvc, { sides: 10 });
  for (let i = 0; i < decks; i++) {
    const y = 0.85 + i * 0.66;
    m.box(0.07, 0.06, 0.07, M.steel(0xa8843c), { at: [-W / 2 - 0.07, y - 0.03, 0], bevel: 0.012 }).box(0.02, 0.012, 0.1, M.paint(0x3f6a86), { at: [-W / 2 - 0.12, y, 0.04], bevel: 0.003 });
  }
  // Sump, pump and filter below
  m.box(1.5, 0.42, 0.72, M.plastic(0x2c3d44, { wear: 0.6 }), { at: [0.75, 0.04, 0], bevel: 0.03 }).box(1.54, 0.04, 0.76, M.plastic(0x33464e), { at: [0.75, 0.44, 0], bevel: 0.012 });
  for (let i = 0; i < 4; i++) m.box(0.03, 0.34, 0.02, M.plastic(0x2c3d44), { at: [0.2 + i * 0.37, 0.08, 0.36], bevel: 0.006 });
  m.tube([[0.35, 0.46, 0.1], [0.35, 0.54, 0.1], [W / 2 + 0.07, 0.54, 0.1], [W / 2 + 0.07, 0.5, 0]], 0.03, pvc, { corner: 0.07 });
  m.add(waterPump(0x3f6a86), { at: [-0.85, 0.02, 0.05], scale: 0.85 });
  m.tube([[-0.71, 0.47, -0.05], [-0.71, 0.58, -0.05], [-W / 2 - 0.07, 0.58, -0.05], [-W / 2 - 0.07, 0.5, 0]], 0.028, M.plastic(0x5f7f8c), { corner: 0.08 });
  m.tube([[-0.52, 0.26, 0.05], [0.02, 0.26, 0.05]], 0.03, M.plastic(0x5f7f8c));
  m.print(rackSign, 0.9, 0.3, { at: [-0.9, H - 0.22 + 0.24, D / 2 + 0.03] });
  m.box(0.94, 0.33, 0.02, frame, { at: [-0.9, H - 0.145, D / 2 + 0.018], bevel: 0.006 });
  // Ladder on a rail
  const lx = 0.95;
  m.tube([[-W / 2, H - 0.55, D / 2 + 0.06], [W / 2, H - 0.55, D / 2 + 0.06]], 0.014, M.steel(0x9aa09f));
  for (const s of [-1, 1]) m.tube([[lx + s * 0.19, 0.06, D / 2 + 0.62], [lx + s * 0.19, H - 0.5, D / 2 + 0.09]], 0.019, M.steel(0x9aa09f)).cyl(0.045, 0.03, M.rubber(0x1a1c1d), { at: [lx + s * 0.19 - 0.015, 0.05, D / 2 + 0.62], rot: [0, 0, -90] });
  for (let i = 1; i < 11; i++) {
    const t = i / 11.4;
    m.box(0.38, 0.02, 0.06, M.steel(0x9aa09f), { at: [lx, 0.06 + t * (H - 0.56), lerp(D / 2 + 0.62, D / 2 + 0.09, t)], bevel: 0.004 });
  }
  m.solid(W + 0.2, H, D);
});

const TANKS: Array<[string, string]> = [['Grow', 'It works. Stand back.'], ['Bloom', 'Not lemonade. B.'], ['Calm', 'For the tomatoes. Not for you, Dray.']];

const nutrientLabel = (i: number) =>
  print(`nutrient-${i}`, 256, 192, (g, w, h, rnd) => {
    g.fillStyle = '#d6d0ba';
    g.fillRect(0, 0, w, h);
    g.fillStyle = ['#5a7a3a', '#a85a6a', '#5a6a94'][i % 3];
    g.fillRect(0, 0, w, 92);
    text(g, TANKS[i % 3][0], w / 2, 68, 60, '#ece6d2', { align: 'center' });
    lines(g, TANKS[i % 3][1], 16, 130, w - 30, 25, '#2a2a30', { font: FONT.hand });
    scuff(g, w, h, rnd, 0.2);
  });

/** Cone-bottomed nutrient tank on legs, 1.5 m high, half see-through. `kind` 0 grow (green), 1 bloom (rose), 2 calm (blue). */
export const nutrientTank = prop((m, kind: number = 0) => {
  const c = [0x7f9a4a, 0xb0707c, 0x6f80a8][kind % 3];
  const R = 0.36;
  m.lathe([[0.03, 0.34], [R, 0.62], [R, 0.64], [R + 0.008, 0.9], [R + 0.008, 0.92], [R, 1.18], [R, 1.36], [R * 0.9, 1.44], [0.13, 1.47]], M.glass(0xc8ccba, 0.5, { rough: 0.35 }), { sides: 26 });
  m.lathe([[0, 0.35], [0.035, 0.35], [R - 0.02, 0.63], [R - 0.02, 1.02], [0, 1.02]], M.gloss(c, { rough: 0.2, glow: 0.12 }), { sides: 22 });
  m.cyl(0.13, 0.06, M.plastic(0x23282a), { at: [0, 1.46, 0], sides: 18 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    m.tube([[Math.cos(a) * (R + 0.02), 0.95, Math.sin(a) * (R + 0.02)], [Math.cos(a) * (R + 0.04), 0.01, Math.sin(a) * (R + 0.04)]], 0.02, ZINC).cyl(0.045, 0.012, ZINC, { at: [Math.cos(a) * (R + 0.04), 0, Math.sin(a) * (R + 0.04)] });
  }
  m.lathe([[R + 0.012, 0.6], [R + 0.03, 0.605], [R + 0.03, 0.635], [R + 0.012, 0.64]], ZINC, { sides: 26 });
  m.tube([[0, 0.36, 0], [0, 0.2, 0], [0, 0.17, 0.12], [0.02, 0.17, 0.42]], 0.018, M.rubber(0x1c2022), { sides: 7 });
  m.box(0.13, 0.17, 0.1, M.paint(0x3f5f78), { at: [0.02, 0.09, 0.46], bevel: 0.015 }).cyl(0.035, 0.05, M.plastic(0x23282a), { at: [0.02, 0.19, 0.5], rot: [90, 0, 0] });
  m.print(nutrientLabel(kind), 0.4, 0.3, { at: [0, 0.93, R + 0.014], bend: R + 0.014 });
  m.solid(0.72, 1.45, 0.72);
});

const cabinetScreen = print('garden-screen', 256, 192, (g, w, h) => {
  g.fillStyle = '#0c1a12';
  g.fillRect(0, 0, w, h);
  text(g, 'Dome climate', 12, 28, 20, '#a8d8a0');
  const rows: Array<[string, string]> = [['Pond', '19.2'], ['Hill', '21.0'], ['Maze', '17.8'], ['Mood', 'good']];
  rows.forEach(([a, b], i) => {
    text(g, a, 12, 62 + i * 30, 20, '#7fb88a', { weight: 400 });
    text(g, b, w - 12, 62 + i * 30, 20, '#cfe8b8', { align: 'right' });
  });
  g.strokeStyle = '#4f8a5c';
  g.lineWidth = 2;
  g.beginPath();
  for (let x = 0; x < w; x += 4) g.lineTo(x, 172 + Math.sin(x * 0.05) * 7 + Math.sin(x * 0.17) * 3);
  g.stroke();
});

const cabinetNotes = print('garden-cabinet-notes', 256, 320, (g, _w, _h, rnd) => {
  const note = (x: number, y: number, ww: number, hh: number, c: string, s: string, size: number, tilt: number): void => {
    g.save();
    g.translate(x, y);
    g.rotate((tilt * Math.PI) / 180);
    g.fillStyle = c;
    g.fillRect(0, 0, ww, hh);
    lines(g, s, 8, size * 1.3, ww - 14, size, '#2a2a34', { font: FONT.hand, leading: 1.15 });
    g.restore();
  };
  note(10, 12, 150, 108, '#d8c878', 'The maze sulks below 18. So do I. B.', 23, -4);
  note(92, 128, 152, 96, '#d2ccb8', 'Who set the rain for the wedding?', 23, 3);
  note(16, 226, 170, 82, '#c8d0bc', 'It was dry for an hour. That is a gift.', 20, -2);
  void rnd;
});

/** Climate cabinet, 0.8 x 1.8 m: screen, dials, switches, conduits and notes from several people */
export const controlCabinet = prop((m, color: number = 0x7f8f82) => {
  const c = M.paint(color, { wear: 0.55 });
  m.box(0.8, 0.1, 0.4, IRON, { at: [0, 0, 0], bevel: 0.01 }).box(0.8, 1.7, 0.42, c, { at: [0, 0.1, 0], bevel: 0.018 });
  m.box(0.74, 0.62, 0.02, c, { at: [0, 0.18, 0.21], bevel: 0.008 }).box(0.74, 0.86, 0.02, c, { at: [0, 0.86, 0.21], bevel: 0.008 });
  for (const y of [0.3, 0.62, 1, 1.55]) m.cyl(0.012, 0.09, ZINC, { at: [-0.385, y, 0.225] });
  m.box(0.4, 0.3, 0.03, M.plastic(0x1c2022), { at: [-0.12, 1.3, 0.22], bevel: 0.012 });
  m.print(cabinetScreen, 0.35, 0.2625, { at: [-0.12, 1.45, 0.253], glow: 0.9 });
  m.light([-0.12, 1.45, 0.5], 0x9ac890, 0.5, 2.2);
  for (let i = 0; i < 3; i++) {
    const x = -0.27 + i * 0.15;
    m.cyl(0.052, 0.02, M.steel(0x3a4044), { at: [x, 1.15, 0.225], rot: [90, 0, 0], sides: 16 }).cyl(0.046, 0.004, M.paper(0xd4d0c0), { at: [x, 1.15, 0.244], rot: [90, 0, 0], sides: 16, bevel: 0 });
    m.box(0.004, 0.04, 0.003, M.paint(0x8c3a28), { at: [x, 1.15, 0.25], rot: [0, 0, 40 - i * 55], bevel: 0 });
  }
  for (let i = 0; i < 6; i++) {
    const x = -0.3 + (i % 3) * 0.075;
    const y = 1.03 - Math.floor(i / 3) * 0.075;
    m.cyl(0.014, 0.014, i === 4 ? M.glow(0xe0a040, 1.6, 'blink') : M.glow(0xd8c890, 0.8), { at: [x, y, 0.232], rot: [90, 0, 0], sides: 9 });
  }
  for (let i = 0; i < 3; i++) m.box(0.03, 0.07, 0.02, M.plastic(0x1c2022), { at: [-0.04 + i * 0.055, 0.94, 0.232], rot: [i === 1 ? 14 : -14, 0, 0], bevel: 0.004 });
  m.print(cabinetNotes, 0.27, 0.3375, { at: [0.225, 1.3, 0.233] });
  m.box(0.02, 0.16, 0.035, ZINC, { at: [0.33, 0.98, 0.235], bevel: 0.006 });
  for (let i = 0; i < 6; i++) m.box(0.5, 0.012, 0.012, M.paint(0x2a3034), { at: [0, 0.3 + i * 0.05, 0.232], rot: [30, 0, 0], bevel: 0 });
  for (let i = 0; i < 4; i++) m.tube([[-0.24 + i * 0.15, 1.8, -0.06], [-0.24 + i * 0.15, 1.95 + i * 0.03, -0.1], [-0.26 + i * 0.17, 2.5, -0.16]], 0.022, i % 2 ? ZINC : M.rubber(0x1c1f20));
  // The mug that has kept a ring on top since year 12
  m.add(muggy, { at: [0.26, 1.8, 0.08], rot: [0, -40, 0] });
  m.solid(0.8, 1.8, 0.45);
});

import { mug } from './basics';
const muggy = mug(0x6f8268);

/** Trellis of thin laths, `w` by `h`, for ivy, beans and walls; back at z = 0 */
export const trellis = prop((m, w: number = 1.6, h: number = 2) => {
  const n = Math.round(w / 0.2);
  const k = Math.round(h / 0.2);
  for (let i = 0; i <= n; i++) m.box(0.022, h, 0.012, GREY_WOOD, { at: [(i / n - 0.5) * w, 0, 0.012], bevel: 0.002 });
  for (let j = 0; j <= k; j++) m.box(w + 0.04, 0.022, 0.012, GREY_WOOD, { at: [0, (j / k) * (h - 0.1) + 0.04, 0.025], bevel: 0.002 });
});

export { arc, roundRect, vegetable };
