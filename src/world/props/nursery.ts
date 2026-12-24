import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { HIVE, resinRoots } from './hive';
import type { Samples } from './library';
import { blob, clamp, dice, fbm, hang, inStep, mark, mix, noise, smooth, strand, taper, tone, waist } from './organic';

/** What is in the nursery of the hive: shelves of cradles, small ones asleep, and mobiles made of what was in people's pockets */

const TAU = Math.PI * 2;
const HUSK = M.flesh(0xa8624a, { rough: 0.32 });
const COMMON = M.flesh(0xe0a88a, { rough: 0.28 });
const WAX = M.flesh(0xc98a50, { rough: 0.3 });
const FILM = M.glass(0xffb070, 0.34, { rough: 0.08, glow: 0.35, glowMode: 'lullaby' });
const SOFT = [0x8a4a42, 0x5c6a72, 0x9a7c4c, 0x6a4a66, 0x54685a, 0xb08a78];

/** One of them, curled round its own tail, the size of a cat. */
export const sleeper = prop((m, s: number = 1, seed: number = 1, skin: number = 0) => {
  const PALE = skin ? M.flesh(skin, { rough: 0.24 }) : COMMON;
  const SKIN = skin ? M.flesh(skin, { rough: 0.24 }) : HUSK;
  const from = mark(m);
  const curl: V3[] = [];
  for (let i = 0; i <= 10; i++) {
    const v = i / 10;
    const a = -0.6 + v * 4.6;
    const r = (0.24 - 0.08 * v) * s;
    curl.push([Math.cos(a) * r, 0.11 * s + 0.02 * s * Math.sin(v * 3), Math.sin(a) * r]);
  }
  strand(m, curl, (v) => s * (0.15 * Math.pow(1 - v, 0.7) + 0.012) * (1 + 0.1 * Math.sin(v * 44)), PALE, { sides: s < 0.9 ? 7 : 12, segs: s < 0.9 ? 18 : 34, lump: 0.05, seed });
  const [hx, hy, hz] = curl[0];
  blob(m, [hx * 0.72, hy + 0.05 * s, hz - 0.06 * s], [0.15 * s, 0.125 * s, 0.17 * s], PALE, { sides: s < 0.9 ? 10 : 16, rings: s < 0.9 ? 7 : 11, lump: 0.05, seed });
  tone(m, from, (_x, y) => 0.55 + 0.6 * clamp(y / (0.22 * s)));
  // Eyes shut, two feelers, small hands
  for (const e of [-1, 1]) {
    strand(m, [[hx * 0.72 + e * 0.08 * s, hy + 0.09 * s, hz - 0.2 * s], [hx * 0.72 + e * 0.05 * s, hy + 0.075 * s, hz - 0.225 * s], [hx * 0.72 + e * 0.02 * s, hy + 0.088 * s, hz - 0.225 * s]], 0.006 * s, M.flesh(0x4a2018), { sides: 4, segs: 5 });
    strand(m, [[hx * 0.72 + e * 0.05 * s, hy + 0.15 * s, hz - 0.02 * s], [hx * 0.72 + e * 0.14 * s, hy + 0.22 * s, hz + 0.02 * s], [hx * 0.72 + e * 0.2 * s, hy + 0.14 * s, hz + 0.09 * s]], taper(0.012 * s, 0.004 * s), SKIN, { sides: 5, segs: 8 });
  }
});

/** A bag of wax with a window of skin, something soft in it, somebody in that. Opens to +z; sits on y = 0. */
const cell = (m: Parameters<typeof blob>[0], at: V3, r: number, seed: number, who: boolean): void => {
  const d = dice(seed * 7 + 3);
  const from = mark(m);
  // Lip and bowl
  m.surface(17, 10, (u, v) => {
    const a = -u * TAU;
    const p = clamp(v < 0.42 ? v / 0.42 : 1 - (v - 0.42) / 0.58);
    const ring = v < 0.42 ? mix(1.24, 1.1, p) : 1.02 * Math.sqrt(p);
    const z = v < 0.42 ? mix(-0.5, 0.34, Math.sin((p * Math.PI) / 2)) : mix(-0.42, 0.34, Math.pow(p, 0.7));
    const wob = 1 + 0.07 * (noise(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4, v * 2) - 0.5);
    return [at[0] + Math.cos(a) * r * ring * wob, at[1] + Math.sin(a) * r * 0.86 * ring * wob, at[2] + z * r];
  }, WAX, { closeU: true });
  tone(m, from, (x, y, z) => 0.45 + 0.75 * smooth(at[2] - 0.4 * r, at[2] + 0.36 * r, z) * (0.7 + 0.5 * fbm(x * 3, y * 3, seed)));
  // Lining
  m.surface(8, 5, (u, v) => {
    const x = (u - 0.5) * 1.7 * r;
    const z = (0.5 - v) * 0.8 * r;
    return [at[0] + x, at[1] - r * 0.62 * Math.sqrt(Math.max(0, 1 - Math.pow(x / (0.95 * r), 2))) + 0.1 * r * fbm(x * 4, z * 4, seed), at[2] + z];
  }, M.cloth(d.pick(SOFT)), { leaf: true, size: [1.6 * r, 0.8 * r] });
  if (who) m.add(sleeper(r * 1.35, seed), { at: [at[0], at[1] - r * 0.55, at[2]], rot: [0, d() * 360, 0] });
  // Most are closed for the night with a skin one can see light through
  if (d() < 0.62) blob(m, [at[0], at[1], at[2] + r * 0.1], [r * 0.98, r * 0.84, r * 0.42], FILM, { sides: 14, rings: 6 });
};

/** A stretch of wall full of cradles, one over the other. `w` wide, `h` high, back at z = 0. */
export const cradleWall = prop((m, w: number = 4, h: number = 4.4, seed: number = 1) => {
  const d = dice(seed * 11 + 5);
  const from = mark(m);
  m.surface(18, 16, (u, v) => {
    const [x, y] = [(u - 0.5) * w * 1.06, v * h * 1.08];
    const edge = Math.min(1, Math.min(u, 1 - u, 1.02 - v) * 5);
    return [x, y, 0.36 * Math.sqrt(Math.max(0, edge)) * (0.7 + 0.6 * fbm(x * 0.9, y * 0.9, seed)) + 0.02];
  }, HUSK);
  tone(m, from, (x, y, z) => 0.5 + z * 1.2 + 0.2 * fbm(x * 2, y * 2, seed));
  const r = 0.56;
  let n = 0;
  for (let row = 0; row * r * 2.1 + r * 1.4 < h; row++) {
    const count = Math.floor(w / (r * 2.45));
    for (let i = 0; i < count; i++) {
      if (d() < 0.14) continue;
      const x = (i - (count - 1) / 2) * r * 2.45 + (row % 2 ? r * 0.6 : -r * 0.6) * (count > 1 ? 1 : 0) + (d() - 0.5) * 0.16;
      cell(m, [x, r * 1.15 + row * r * 2.1 + (d() - 0.5) * 0.14, 0.52], r * d.between(0.86, 1.06), seed * 13 + n++, d() < 0.62);
    }
  }
  const lit = mark(m);
  for (let i = 0; i < 3; i++) blob(m, [(d() - 0.5) * w * 0.9, d.between(0.6, h), 0.72], [0.07, 0.1, 0.06], M.glow(HIVE.amber, 1.4, 'lullaby'), { sides: 8, rings: 6 });
  inStep(m, lit, seed * 0.21);
  m.light([0, h * 0.55, 1.7], 0xffb068, 2.2, 7);
  m.solid(w * 0.94, h, 0.9, [0, 0, 0.45]);
});

/** One cradle on three legs of resin, to stand along an edge */
export const cradle = prop((m, seed: number = 1) => {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    strand(m, [[Math.cos(a) * 0.52, -0.05, Math.sin(a) * 0.52], [Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3], [Math.cos(a) * 0.36, 0.62, Math.sin(a) * 0.36]], waist(0.05, 0.035, 0.06), HIVE.resin, { sides: 7, segs: 9, lump: 0.25, seed: i });
  }
  const from = mark(m);
  m.surface(26, 12, (u, v) => {
    const a = -u * TAU;
    const p = clamp(v < 0.5 ? v * 2 : 2 - v * 2);
    const hood = 0.24 * Math.max(0, -Math.sin(a)) * p;
    const r = (0.2 + 0.36 * Math.sqrt(p)) * (v < 0.5 ? 1.06 : 0.96);
    return [Math.cos(a) * r * 1.2, 0.4 + 0.42 * Math.pow(p, 1.4) + hood + (v < 0.5 ? 0 : 0.07 * (1 - p)), Math.sin(a) * r];
  }, WAX, { closeU: true });
  tone(m, from, (x, y, z) => 0.5 + 0.55 * smooth(0.35, 0.9, y) * (0.8 + 0.4 * noise(x * 4, z * 4, seed)));
  m.surface(12, 8, (u, v) => {
    const a = u * TAU;
    const r = v * 0.46;
    return [Math.cos(a) * r * 1.16, 0.6 + 0.07 * fbm(Math.cos(a) * r * 6, Math.sin(a) * r * 6, seed), Math.sin(a) * r];
  }, M.cloth(SOFT[seed % SOFT.length]), { leaf: true });
  if (seed % 4 !== 3) m.add(sleeper(0.95, seed), { at: [0, 0.62, 0], rot: [0, seed * 77, 0] });
  m.add(resinRoots(0.7, 5, seed), { at: [0, -0.02, 0.2] });
  m.solid(1.1, 0.85, 0.95);
});

/** Hangs from y = 0: a hoop of bone with spoons, keys, a pair of spectacles, a bowling pin and one small boot */
export const mobile = prop((m, len: number = 4, seed: number = 1) => {
  const d = dice(seed * 3 + 8);
  strand(m, [[0, 0.3, 0], [0.03, -len * 0.5, 0], [0, -len + 0.7, 0]], 0.012, HIVE.resin, { sides: 5, segs: 8 });
  const y = -len;
  const hoop: V3[] = [];
  for (let i = 0; i <= 24; i++) hoop.push([Math.cos((i / 24) * TAU) * 0.85, y + 0.04 * Math.sin(i), Math.sin((i / 24) * TAU) * 0.85]);
  strand(m, hoop, 0.032, M.stone(0xc8ac8c), { sides: 7, segs: 48, lump: 0.1, seed });
  for (let i = 0; i < 3; i++) strand(m, hang([0, y + 0.72, 0], [Math.cos((i / 3) * TAU) * 0.85, y, Math.sin((i / 3) * TAU) * 0.85], 0.05), 0.008, HIVE.resin, { sides: 4, segs: 6 });
  const metal = M.polished(0xc8c4b8, { wear: 0.3 });
  const brass = M.polished(0xc89a4c, { wear: 0.3 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + d() * 0.2;
    const [x, z] = [Math.cos(a) * 0.85, Math.sin(a) * 0.85];
    const drop = d.between(0.3, 1);
    m.cyl(0.003, drop, HIVE.mucus, { at: [x, y - drop, z] });
    const at: V3 = [x, y - drop, z];
    const kind = (i + seed) % 5;
    if (kind === 0) {
      blob(m, [at[0], at[1] - 0.17, at[2]], [0.032, 0.05, 0.01], metal, { sides: 10, rings: 7 });
      m.cyl(0.005, 0.12, metal, { at: [at[0], at[1] - 0.12, at[2]] });
    } else if (kind === 1) {
      m.lathe([[0.014, -0.004], [0.026, 0], [0.014, 0.004]], brass, { at: [at[0], at[1] - 0.025, at[2]], rot: [90, 0, 0], sides: 14 });
      m.box(0.008, 0.075, 0.006, brass, { at: [at[0], at[1] - 0.12, at[2]], bevel: 0 });
      m.box(0.028, 0.018, 0.006, brass, { at: [at[0] + 0.012, at[1] - 0.12, at[2]], bevel: 0 });
    } else if (kind === 2) for (const e of [-1, 1]) m.lathe([[0.034, -0.004], [0.04, 0], [0.034, 0.004]], brass, { at: [at[0] + e * 0.045, at[1] - 0.04, at[2]], rot: [90, 0, 0], sides: 16 });
    else if (kind === 3) m.lathe([[0.03, 0], [0.045, 0.06], [0.05, 0.1], [0.022, 0.2], [0.028, 0.26], [0, 0.285]], M.gloss(0xe8e0cc), { at: [at[0], at[1] - 0.285, at[2]], sides: 14 });
    else {
      blob(m, [at[0], at[1] - 0.12, at[2] + 0.03], [0.04, 0.03, 0.075], M.leather(0x8a3a30), { sides: 10, rings: 7 });
      m.cyl(0.034, 0.08, M.leather(0x8a3a30), { at: [at[0], at[1] - 0.11, at[2] - 0.015], sides: 12 });
    }
  }
  const lit = mark(m);
  blob(m, [0, y + 0.5, 0], [0.11, 0.14, 0.11], M.glow(HIVE.amber, 1.7, 'lullaby'), { sides: 12, rings: 9 });
  inStep(m, lit, seed * 0.17);
  m.light([0, y + 0.3, 0], 0xffb868, 3.4, 9);
});

/** Crumb, asleep at last, with the sponge that was packed for him and a parasol against drips. Lies in a cradle. */
export const homeAgain = prop((m) => {
  m.add(sleeper(1.15, 4, 0x2fa898), { at: [0, 0.02, 0], rot: [0, 200, 0] });
  blob(m, [0.12, 0.3, 0.1], [0.035, 0.045, 0.035], M.glow(0x58ffd2, 2.2, 'lullaby'), { sides: 10, rings: 8 });
  m.box(0.2, 0.07, 0.13, M.cloth(0xc89a20), { at: [-0.3, 0.07, 0.12], rot: [0, 25, 8], bevel: 0.02 });
  m.box(0.2, 0.02, 0.13, M.cloth(0x3c8a4c), { at: [-0.31, 0.135, 0.12], rot: [0, 25, 8], bevel: 0.006 });
  m.cyl(0.012, 1.15, M.wood(0xb08a58), { at: [0.5, -0.1, -0.36], rot: [6, 0, 14] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    m.surface(5, 6, (u, v) => {
      const w = a + (u * TAU) / 8;
      const r = v * 0.52;
      return [0.22 + Math.cos(w) * r, 1.06 - 0.2 * v * v - 0.012 * Math.sin(u * Math.PI) * v, -0.24 + Math.sin(w) * r];
    }, M.cloth(i % 2 ? 0xa81410 : 0xcdbb98), { leaf: true });
  }
});

export const samples = (): Samples => ({
  sleeper: { width: 3, build: (s) => void s.put(sleeper(2), 0, 0) },
  wall: { width: 5, build: (s) => void s.put(cradleWall(), 0, 0) },
  home: { width: 3, build: (s) => void s.put(cradle(3), 0, 0).put(homeAgain(), 0, 0, 0, { y: 0.62 }) },
  cradles: { width: 5, build: (s) => void s.put(cradle(1), -1.2, 0).put(cradle(2), 0, 0).put(cradle(3), 1.2, 0) },
  mobile: { width: 3, build: (s) => void s.put(mobile(1.6), 0, 0, 0, { y: 3.4 }) },
});
