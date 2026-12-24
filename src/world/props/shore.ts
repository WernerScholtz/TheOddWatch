import { M, TINT } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT } from '../stage/prints';
import type { Samples } from './library';
import { blob, clamp, dice, fbm, inStep, mark, mix, noise, sharedPrint, smooth, strand, taper, tone, waist } from './organic';

/**
 * What lies about on the beach of Low Tide: queens who came here nine hundred years ago and stayed, the camp and the
 * cairns of the hunters who met them, three people who once carried something off in a cool box, and Patch's day out.
 */

const TAU = Math.PI * 2;
const BONE = M.stone(0xb9a592, { rough: 0.55, wear: 0.25 });
const OLD = M.stone(0x86766c, { rough: 0.8, wear: 0.4 });
const ROCK = M.stone(0x47434e, { rough: 0.75, wear: 0.2 });
const HIDE = M.leather(0x4e3a4a, { rough: 0.7 });
const SINEW = M.leather(0x9a7a5a, { rough: 0.6 });
const TEAL = 0x6ff0dc;
const AMBER = 0xffa53c;

/** Bones go dark where they stand in the sand, and pale where the wind has been at them */
const weather = (m: Parameters<typeof tone>[0], from: ReturnType<typeof mark>, high: number): void =>
  tone(m, from, (x, y, z) => mix(0.42, 1.05, smooth(-0.2, high * 0.5, y)) * (0.72 + 0.5 * fbm(x * 0.9, y * 0.9, z * 0.9)));

/** The ribs of a queen, `n` pairs down a spine that sinks into the sand; `r` is how wide the first pair stands. One walks through. */
export const queenRibs = prop((m, n: number = 6, r: number = 5, gap: number = 3, seed: number = 1) => {
  const from = mark(m);
  const d = dice(seed * 31 + 3);
  const long = (n - 1) * gap;
  for (let i = 0; i < n; i++) {
    const k = i / Math.max(1, n - 1);
    const size = r * (1 - 0.45 * Math.pow(k, 1.4)) * (1 - 0.12 * Math.pow(1 - k, 6));
    const z = -long / 2 + i * gap;
    for (const side of [-1, 1] as const) {
      const gone = d();
      // Some have come down, and lie where they fell
      if (gone < 0.12) {
        strand(m, [[side * size * 0.8, 0.12, z - 1], [side * size * 1.1, 0.34, z + 0.6], [side * size * 0.9, 0.1, z + 2.4]], waist(0.16, 0.26, 0.08), OLD, { sides: 9, segs: 14, lump: 0.12, seed: i });
        continue;
      }
      const cut = gone < 0.26 ? 0.62 : 1;
      const pts: V3[] = [];
      for (let q = 0; q <= 7; q++) {
        const a = -0.2 + (q / 7) * cut * (Math.PI / 2 + 0.28);
        pts.push([side * Math.cos(a) * size, Math.sin(a) * size * 1.18, z + Math.sin(q * 0.5) * 0.5 + (noise(q, i, seed) - 0.5) * 0.3]);
      }
      strand(m, pts, (v) => (0.17 + 0.17 * Math.sin(Math.PI * clamp(v * 1.1))) * (size / 5 + 0.4) * (v > 0.97 && cut < 1 ? 0.6 : 1), BONE, { sides: 10, segs: 26, flat: 0.62, lump: 0.08, seed: i + (side > 0 ? 40 : 0) });
      m.solid(0.9, 2.4, 0.9, [side * size, 0, z]);
    }
    // Spine
    if (d() > 0.1) {
      const y = size * 1.18;
      blob(m, [0, y, z], [0.62, 0.5, gap * 0.4], BONE, { sides: 12, rings: 8, lump: 0.2, seed: i });
      strand(m, [[0, y + 0.2, z], [0, y + 1.3 * (size / 5), z + 0.5], [0, y + 1.9 * (size / 5), z + 1.1]], taper(0.24, 0.04), BONE, { sides: 7, segs: 8, flat: 0.45 });
    }
  }
  strand(m, Array.from({ length: n }, (_, i): V3 => [0, r * (1 - 0.45 * Math.pow(i / Math.max(1, n - 1), 1.4)) * 1.16, -long / 2 + i * gap]), (v) => 0.3 * (r / 5) * (0.7 + 0.3 * Math.abs(Math.sin(v * n * 6))), BONE, { sides: 9, segs: n * 9, lump: 0.1, seed });
  weather(m, from, r * 1.2);
  // Weed grows where it is damp
  for (let i = 0; i < 7; i++) {
    const s = d() > 0.5 ? 1 : -1;
    const z = (d() - 0.5) * long;
    strand(m, [[s * r * 0.86, r * 0.6, z], [s * r * 0.84, r * 0.4, z + 0.1], [s * r * 0.86, r * 0.6 - 1 - d(), z + 0.2]], taper(0.035, 0.012), M.leaf(0x3c5a4a), { sides: 4, segs: 7 });
  }
});

/** Skull of a queen as big as a van, half sunk, crest and all; it looks along +z */
export const queenSkull = prop((m, s: number = 1, seed: number = 1) => {
  const from = mark(m);
  // Dome, drawn out behind
  blob(m, [0, 1.35 * s, -1.2 * s], [1.75 * s, 1.5 * s, 3.1 * s], BONE, {
    sides: 32,
    rings: 22,
    lump: 0.09,
    seed,
    warp: ([x, y, z]) => {
      const k = clamp(z / (3.1 * s) * 0.5 + 0.5);
      const brow = Math.exp(-Math.pow((z - 1.6 * s) / (0.5 * s), 2)) * (y > 0 ? 0.3 : 0) * s;
      return [x * (0.62 + 0.4 * Math.sin(k * 2.6)), y * (0.7 + 0.3 * k) + brow, z];
    },
  });
  for (const e of [-1, 1] as const) {
    // Four holes on a side, where the eyes were
    for (const [x, y, z, r] of [[1.12, 1.55, 1.1, 0.44], [1.32, 1.95, 0.2, 0.3], [0.62, 1.2, 1.72, 0.26], [1.45, 1.35, 0.3, 0.22]]) blob(m, [e * (x - 0.13) * s, y * s, (z - 0.06) * s], [r * 0.5 * s, r * 0.86 * s, r * 0.8 * s], M.soil(0x0c090d), { sides: 14, rings: 9 });
    // Horns of the crest
    for (let i = 0; i < 3; i++) {
      const a = 0.5 + i * 0.42;
      strand(m, [[e * 0.8 * s, 2.3 * s, (-0.6 - i * 0.7) * s], [e * (1.5 + a * 0.6) * s, (3.4 + i * 0.3) * s, (-1.9 - i * 0.9) * s], [e * (1.3 + a) * s, (5 - i * 0.5) * s, (-3.8 - i) * s]], taper(0.34 * s, 0.05 * s, 1.2), BONE, { sides: 10, segs: 18, flat: 0.7, lump: 0.08, seed: i });
    }
    // Mandible
    strand(m, [[e * 1.3 * s, 0.7 * s, 0.6 * s], [e * 1.7 * s, 0.35 * s, 2 * s], [e * 0.9 * s, 0.25 * s, 3.2 * s], [e * 0.2 * s, 0.3 * s, 3.6 * s]], taper(0.3 * s, 0.07 * s), BONE, { sides: 9, segs: 18, flat: 0.7 });
    for (let i = 0; i < 6; i++) strand(m, [[e * (1.55 - i * 0.2) * s, 0.45 * s, (1.6 + i * 0.3) * s], [e * (1.4 - i * 0.2) * s, (0.95 - i * 0.05) * s, (1.7 + i * 0.3) * s]], taper(0.09 * s, 0.015 * s), BONE, { sides: 6, segs: 4 });
  }
  for (let i = 0; i < 7; i++) strand(m, [[(i - 3) * 0.24 * s, 1.0 * s, 1.75 * s], [(i - 3) * 0.26 * s, 0.35 * s, 2.0 * s]], taper(0.1 * s, 0.015 * s), BONE, { sides: 6, segs: 5 });
  weather(m, from, 3 * s);
  m.solid(3 * s, 2.6 * s, 6 * s, [0, 0, -0.8 * s]);
});

/** Stones laid on each other by somebody with time, a mask on top. One for each hunter who did not go home. */
export const cairn = prop((m, h: number = 1.3, seed: number = 1, mask: boolean = true) => {
  const d = dice(seed * 17 + 2);
  let y = 0;
  for (let i = 0; y < h; i++) {
    const r = mix(0.48, 0.16, y / h) * d.between(0.86, 1.14);
    const t = r * d.between(0.36, 0.52);
    blob(m, [(d() - 0.5) * 0.07, y + t * 0.8, (d() - 0.5) * 0.07], [r, t, r * d.between(0.8, 1)], ROCK, { sides: 11, rings: 7, lump: 0.28, seed: seed * 9 + i });
    y += t * 1.55;
  }
  if (mask) {
    const from = mark(m);
    // Long and narrow, two horns, four slits
    m.surface(14, 12, (u, v) => {
      const a = (u - 0.5) * 2.5;
      const w = 0.15 * Math.sin(Math.PI * Math.pow(v * 0.94 + 0.03, 0.75)) + 0.012;
      return [Math.sin(a) * w, v * 0.56, Math.cos(a) * w * 0.75 + 0.05 * Math.sin(v * 3)];
    }, BONE, { at: [0, y - 0.1, 0.1], rot: [-12, 0, 0], leaf: true });
    for (const e of [-1, 1]) {
      strand(m, [[e * 0.07, y + 0.36, 0.1], [e * 0.22, y + 0.6, 0.02], [e * 0.16, y + 0.86, -0.14]], taper(0.032, 0.006), BONE, { sides: 6, segs: 9 });
      for (const q of [0, 1]) m.box(0.06 - q * 0.012, 0.014, 0.012, M.glow(AMBER, 0.55, 'pulse'), { at: [e * (0.055 + q * 0.012), y + 0.22 + q * 0.08, 0.235 - q * 0.012], rot: [0, 0, e * -18], bevel: 0 });
    }
    tone(m, from, (x, yy) => 0.75 + 0.35 * noise(x * 9, yy * 6, seed));
  }
  m.solid(0.8, h, 0.8);
});

/** A tent of the hunters: four ribs, hide over them, and room for one who sleeps sitting up. Opens to +z. */
export const hideTent = prop((m, seed: number = 1) => {
  const top: V3 = [0, 2.7, -0.2];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.52;
    strand(m, [[Math.cos(a) * 1.75, -0.1, Math.sin(a) * 1.75], [Math.cos(a) * 1.2, 1.6, Math.sin(a) * 1.2 - 0.05], top, [Math.cos(a + Math.PI) * 0.4, 3.5, Math.sin(a + Math.PI) * 0.4 - 0.2]], waist(0.05, 0.075, 0.025), BONE, { sides: 7, segs: 14 });
  }
  const from = mark(m);
  m.surface(34, 14, (u, v) => {
    const open = 0.36;
    const a = Math.PI / 2 + open + u * (TAU - open * 2);
    const r = mix(1.86, 0.1, Math.pow(v, 0.82)) * (1 - 0.05 * Math.abs(Math.sin(a * 3 - 1.56)) * (1 - v));
    return [Math.cos(a) * r, v * 2.7 + 0.02, Math.sin(a) * r - 0.2 * v];
  }, HIDE, { leaf: true, size: [10, 3] });
  tone(m, from, (x, y, z) => 0.6 + 0.8 * fbm(x * 1.4 + seed, y * 1.2, z * 1.4) - (Math.abs((y * 2.2) % 1) < 0.08 ? 0.25 : 0));
  for (let i = 0; i < 5; i++) strand(m, [[Math.cos(i * 1.1 + 2.2) * 1.5, 1.3 + (i % 2) * 0.4, Math.sin(i * 1.1 + 2.2) * 1.5], [Math.cos(i * 1.1 + 2.7) * 1.45, 1.1 + (i % 2) * 0.4, Math.sin(i * 1.1 + 2.7) * 1.45]], 0.014, SINEW, { sides: 4, segs: 6 });
  drapeMat(m, 1.5, 1.1);
  m.light([0, 1, 0.2], 0xffb070, 1.6, 5);
  m.solid(2.9, 2.4, 2.4, [0, 0, -0.5]);
});

const drapeMat = (m: Parameters<typeof tone>[0], w: number, d: number): void =>
  void m.surface(12, 10, (u, v) => [(u - 0.5) * w, 0.05 + 0.05 * fbm(u * 5, v * 5, 3), (0.5 - v) * d], M.cloth(0x6e4a58), { leaf: true, size: [w, d] });

/** Driftbone fire in a ring of stones, embers only */
export const boneFire = prop((m, seed: number = 1) => {
  const d = dice(seed + 70);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    blob(m, [Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62], [0.17, 0.13, 0.15], ROCK, { sides: 9, rings: 6, lump: 0.3, seed: i + seed });
  }
  blob(m, [0, 0.03, 0], [0.5, 0.09, 0.5], M.soil(0x1a1214), { sides: 14, rings: 6, lump: 0.3, seed });
  for (let i = 0; i < 6; i++) {
    const a = d() * TAU;
    strand(m, [[Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55], [Math.cos(a) * -0.1, 0.38, Math.sin(a) * -0.1]], taper(0.045, 0.03), i % 2 ? OLD : BONE, { sides: 6, segs: 5 });
  }
  const from = mark(m);
  for (let i = 0; i < 9; i++) blob(m, [(d() - 0.5) * 0.6, 0.1, (d() - 0.5) * 0.6], d.between(0.04, 0.09), M.glow(0xff6a1e, 1.6, 'flame'), { sides: 7, rings: 5, lump: 0.4, seed: i });
  inStep(m, from, seed * 0.3);
  m.light([0, 0.7, 0], 0xff8a3c, 5, 9);
});

/** Spears leaning on a rack of bone, longer than their owners were tall */
export const spearRack = prop((m, n: number = 5, seed: number = 1) => {
  for (const x of [-0.9, 0.9]) {
    strand(m, [[x - 0.25, 0, 0.2], [x, 1.45, 0]], 0.045, BONE, { sides: 7, segs: 5 });
    strand(m, [[x + 0.25, 0, -0.2], [x - 0.02, 1.5, 0]], 0.045, BONE, { sides: 7, segs: 5 });
  }
  strand(m, [[-1.15, 1.4, 0], [0, 1.36, 0], [1.15, 1.42, 0]], 0.04, BONE, { sides: 7, segs: 9 });
  const d = dice(seed + 7);
  for (let i = 0; i < n; i++) {
    const x = -0.8 + (i / Math.max(1, n - 1)) * 1.6;
    if (d() < 0.15) continue;
    const lean = d.between(-0.12, 0.12);
    strand(m, [[x, 0, 0.75], [x + lean, 1.46, 0.07], [x + lean * 1.9, 2.75, -0.55]], 0.021, M.wood(0x4a3630), { sides: 6, segs: 6 });
    strand(m, [[x + lean * 1.9, 2.72, -0.54], [x + lean * 2.05, 3, -0.68], [x + lean * 2.2, 3.35, -0.85]], waist(0.02, 0.055, 0.004), M.glass(0x5fe0d0, 0.7, { rough: 0.1, glow: 0.4 }), { sides: 5, segs: 6, flat: 0.35 });
    strand(m, [[x + lean * 1.88, 2.62, -0.5], [x + lean * 1.9 + 0.05, 2.3, -0.42]], taper(0.03, 0.005), HIDE, { sides: 4, segs: 4 });
  }
  m.solid(2.2, 1.5, 0.9);
});

/** Weed that stands up in shallow water and has lights at its tips */
export const glowWeed = prop((m, h: number = 1.2, n: number = 7, seed: number = 1) => {
  const d = dice(seed * 5 + 11);
  for (let i = 0; i < n; i++) {
    const a = d() * TAU;
    const r = d() * 0.34;
    const t = h * d.between(0.55, 1.1);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const [bx, bz] = [Math.cos(a) * 0.2 * t, Math.sin(a) * 0.2 * t];
    strand(m, [[x, -0.3, z], [x + bx * 0.3, t * 0.5, z + bz * 0.3], [x + bx * 1.3, t, z + bz * 1.3]], taper(0.03, 0.01), M.leaf(0x2f5a50), { sides: 5, segs: 7 });
    blob(m, [x + bx * 1.3, t + 0.03, z + bz * 1.3], [0.045, 0.07, 0.045], M.glow(TEAL, 1.5, 'pulse'), { sides: 7, rings: 5 });
  }
  m.light([0, h + 0.2, 0], TEAL, 0.8, 5);
});

/** Shells, some of them as big as a hat, one of them with somebody at home */
export const shells = prop((m, n: number = 5, seed: number = 1) => {
  const d = dice(seed * 3 + 40);
  for (let i = 0; i < n; i++) {
    const s = d.between(0.07, 0.24);
    const [x, z] = [(d() - 0.5) * 1.6, (d() - 0.5) * 1.2];
    const turn = d() * TAU;
    // A coil that gets wider and rises, laid on its side
    const pts: V3[] = [];
    for (let k = 0; k <= 16; k++) {
      const v = k / 16;
      const a = turn + v * TAU * 2.1;
      pts.push([x + Math.cos(a) * s * v * 0.8, 0.02 + s * 0.5 + (1 - v) * s * 0.7, z + Math.sin(a) * s * v * 0.8]);
    }
    strand(m, pts, (v) => s * (0.06 + 0.42 * v), M.ceramic([0xb89a8a, 0x8a6f86, 0xc8b8a0][i % 3], { rough: 0.3 }), { sides: 9, segs: 30, lump: 0.05, seed: i });
  }
});

/** The great harp: two ribs of the biggest queen there ever was, and eleven strings. `h` high; stands with its strings across x. */
export const greatHarp = prop((m, h: number = 24, lit: boolean = false) => {
  const w = h * 0.3;
  if (!lit) {
    const from = mark(m);
    for (const e of [-1, 1] as const)
      strand(m, [[e * w * 0.8, -1.5, 0], [e * w * 1.28, h * 0.22, 0.6], [e * w * 1.2, h * 0.55, 0.3], [e * w * 0.66, h * 0.86, -0.8], [e * -0.09 * w, h * (e > 0 ? 1.04 : 0.95), -2]], (v) => (0.3 + 0.95 * Math.pow(1 - v, 0.8)) * (h / 24) * (1 + 0.05 * Math.sin(v * 60)), BONE, { sides: 16, segs: 60, flat: 0.72, lump: 0.06, seed: e + 3 });
    for (let i = 0; i < 14; i++) {
      const y = h * 0.895 + Math.sin(i * 1.7) * 0.25 + i * 0.05;
      strand(m, [[-w * 0.34, y - 0.2, -0.7], [0, y + 0.3, -0.5], [w * 0.36, y - 0.1, -0.7], [0, y - 0.2, -1.9], [-w * 0.34, y - 0.2, -0.7]], 0.075, SINEW, { sides: 6, segs: 18 });
    }
    // The sill the strings are made fast to: a jaw
    strand(m, [[-w * 1.15, 1.1, 0.5], [-w * 0.5, 0.55, 0.9], [w * 0.5, 0.55, 0.9], [w * 1.15, 1.1, 0.5]], waist(0.4, 0.62, 0.4), BONE, { sides: 12, segs: 26, flat: 0.8, lump: 0.1, seed: 8 });
    weather(m, from, h * 0.4);
    for (const e of [-1, 1]) {
      for (let i = 0; i < 9; i++) blob(m, [e * w * 0.86 + Math.cos(i * 0.7) * 1.7, 0.2, Math.sin(i * 0.7) * 1.5], [0.8, 0.55, 0.7], ROCK, { sides: 11, rings: 7, lump: 0.3, seed: i + e * 20 });
      m.solid(3, 6, 3, [e * w * 0.95, 0, 0.2]);
    }
    return;
  }
  for (let i = 0; i < 11; i++) {
    const s = (i + 0.5) / 11 - 0.5;
    const from = mark(m);
    strand(m, [[s * w * 1.85, 0.7 + Math.abs(s) * 0.6, 0.85], [s * w * 1.5, h * 0.42, 0.4], [s * w * 0.9, h * (0.87 - Math.abs(s) * 0.36), -0.55]], waist(0.035, 0.075, 0.035), M.glow(TEAL, 1.7, 'chase'), { sides: 6, segs: 26 });
    inStep(m, from, i / 11);
  }
});

// ------------------------------------------------------------------ people

/** Pole of the surveyors, with a flag that has been white, orange and is now neither */
export const surveyFlag = prop((m, n: number = 4) => {
  m.cyl(0.022, 2.4, M.paint(0xd8d2c4, { wear: 0.6 }), { at: [0, 0, 0] });
  for (let i = 0; i < 4; i++) m.cyl(0.024, 0.18, M.paint(0xa8432a, { wear: 0.7 }), { at: [0, 0.35 + i * 0.5, 0] });
  m.surface(12, 8, (u, v) => [u * 0.72 * (1 - 0.18 * noise(v * 6, 2)), 1.95 + v * 0.4 - u * u * 0.12, Math.sin(u * 7) * 0.07 * u], M.cloth(0xb0643e), { leaf: true, sway: (u) => u * 0.14, size: [0.72, 0.4] });
  m.print(sharedPrint(`shore-peg-${n}`, 128, 96, (g, w, h) => {
    g.fillStyle = '#cfc6b2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a2c26';
    g.font = `700 30px ${FONT.sign}`;
    g.textAlign = 'center';
    g.fillText('Survey', w / 2, 38);
    g.fillText(`peg ${n}`, w / 2, 74);
  }), 0.2, 0.15, { at: [0, 1.35, 0.03] });
});

/** The cool box that somebody padded very carefully from the inside. Empty. */
export const eggBox = prop((m) => {
  const shell = M.plastic(0xa8a89a, { wear: 0.5 });
  m.box(0.9, 0.06, 0.62, shell, { at: [0, 0, 0] });
  for (const [w, d, x, z] of [[0.9, 0.06, 0, 0.28], [0.9, 0.06, 0, -0.28], [0.06, 0.5, 0.42, 0], [0.06, 0.5, -0.42, 0]]) m.box(w, 0.5, d, shell, { at: [x, 0.06, z] });
  m.box(0.92, 0.08, 0.64, M.plastic(0x8a3a28, { wear: 0.5 }), { at: [-0.1, 0.42, -0.62], rot: [68, 6, 0] });
  // Three jumpers and a hollow the size of an egg
  m.surface(20, 14, (u, v) => {
    const [x, z] = [(u - 0.5) * 0.78, (0.5 - v) * 0.5];
    const r = Math.hypot(x * 0.8, z);
    return [x, 0.46 - 0.24 * Math.exp(-Math.pow(r / 0.17, 4)) + 0.05 * fbm(x * 9, z * 9, 2), z];
  }, M.cloth(0x7a5a6e), { size: [0.8, 0.5] });
  m.print(sharedPrint('shore-eggbox', 256, 128, (g, w, h) => {
    g.fillStyle = '#e2dac6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7c2418';
    g.font = `700 46px ${FONT.sign}`;
    g.textAlign = 'center';
    g.fillText('This way up', w / 2, 52);
    g.font = `400 34px ${FONT.hand}`;
    g.fillStyle = '#28323c';
    g.fillText('keep warm. sing to it', w / 2, 100);
  }), 0.5, 0.25, { at: [0, 0.32, 0.315] });
  m.solid(0.95, 0.55, 0.7);
});

/** What Patch thinks one needs on a beach: a deckchair he does not sit in, a towel, a castle that looks like the ark */
export const dayOut = prop((m) => {
  const wood = M.wood(0x9a7248);
  for (const x of [-0.32, 0.32]) {
    m.box(0.04, 0.045, 1.25, wood, { at: [x, 0.34, 0], rot: [-34, 0, 0], mid: true });
    m.box(0.04, 0.045, 1.0, wood, { at: [x * 0.9, 0.3, 0.05], rot: [38, 0, 0], mid: true });
  }
  for (const [y, z] of [[0.68, -0.5], [0.06, 0.48], [0.62, 0.42]]) m.box(0.68, 0.035, 0.035, wood, { at: [0, y, z], mid: true });
  const stripes = sharedPrint('shore-deckchair', 128, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#e8dcc0' : '#c8503a';
      g.fillRect((i * w) / 8, 0, w / 8 + 1, h);
    }
  });
  m.surface(8, 14, (u, v) => [(u - 0.5) * 0.58, 0.66 - 0.62 * v + 0.0 - 0.17 * Math.sin(v * Math.PI), -0.48 + v * 0.94], M.cloth(0xc8503a), { leaf: true, size: [0.58, 1.2] });
  m.print(stripes, 0.56, 0.62, { at: [0, 0.4, -0.14], rot: [-52, 0, 0] });
  // Castle: hull, four rings, three small flags
  const sand = M.soil(0x5e5662);
  const [cx, cz] = [1.5, 0.5];
  m.surface(20, 10, (u, v) => {
    const a = -u * TAU;
    const r = 0.17 * Math.sin(Math.PI * Math.pow(v, 0.7)) + 0.02;
    return [cx - 0.7 + v * 1.4, 0.16 + Math.sin(a) * r, cz + Math.cos(a) * r];
  }, sand, { closeU: true });
  for (let i = 0; i < 4; i++) m.lathe([[0.26, -0.03], [0.29, 0], [0.26, 0.03], [0.21, 0]], sand, { at: [cx - 0.36 + i * 0.22, 0.16, cz], rot: [0, 0, 90], sides: 20 });
  for (let i = 0; i < 3; i++) {
    m.cyl(0.005, 0.24, wood, { at: [cx - 0.4 + i * 0.36, 0.36, cz] });
    m.box(0.09, 0.055, 0.004, M.paper(['#e8a33a', '#5fc0b0', '#c8503a'][i]), { at: [cx - 0.355 + i * 0.36, 0.57, cz], mid: true, bevel: 0 });
  }
  // A small bucket, and a print of a very small foot beside it
  m.lathe([[0.075, 0], [0.105, 0.17], [0.11, 0.175], [0.1, 0.17], [0.07, 0.012], [0, 0.01]], M.plastic(0xe0a030), { at: [1.1, 0, 1.15], sides: 18 });
  for (let i = 0; i < 8; i++) for (const e of [-1, 1]) blob(m, [1.9 + i * 0.13, 0.006, 1.2 + e * 0.05 + Math.sin(i) * 0.03], [0.022, 0.006, 0.015], M.soil(0x2a2630), { sides: 6, rings: 4 });
  m.solid(0.8, 0.7, 1.1);
});

/** Parachute of the landing pod, down over the rocks and still tugging a little */
export const chute = prop((m, r: number = 4.6, seed: number = 1) => {
  const lie = (x: number, z: number): number => 0.06 + 0.9 * Math.pow(fbm(x * 0.32 + seed, z * 0.32), 1.6) * smooth(r, r * 0.4, Math.hypot(x, z)) + 0.12 * noise(x * 1.6, z * 1.6, seed);
  for (let i = 0; i < 12; i++) {
    const [a0, a1] = [(i / 12) * TAU, ((i + 1) / 12) * TAU];
    m.surface(5, 12, (u, v) => {
      const a = mix(a1, a0, u);
      const q = 0.25 + v * (r - 0.25) * (0.9 + 0.12 * Math.sin(u * Math.PI));
      const [x, z] = [Math.cos(a) * q, Math.sin(a) * q * 0.8];
      return [x, lie(x, z), z];
    }, M.cloth(i % 2 ? 0xe6dcc6 : 0xd06a2c), { leaf: true, sway: (_u, v) => 0.05 * v, size: [2, r] });
    strand(m, [[Math.cos(a0) * r * 0.9, 0.1, Math.sin(a0) * r * 0.72], [r + 1.4, 0.14, Math.sin(a0) * 1.4], [r + 3.4, 0.7, 0]], 0.01, M.cloth(TINT.bone), { sides: 3, segs: 9 });
  }
});

export const samples = (): Samples => ({
  ribs: { width: 14, build: (s) => void s.put(queenRibs(), 0, 0) },
  skull: { width: 8, build: (s) => void s.put(queenSkull(), 0, 0) },
  camp: { width: 9, build: (s) => void s.put(hideTent(), -2, 0).put(boneFire(), 0.6, 1.4).put(spearRack(), 2.6, 0) },
  cairns: { width: 5, build: (s) => void s.put(cairn(1.3, 1), -1.4, 0).put(cairn(0.8, 2, false), 0, 0).put(cairn(1.6, 3), 1.4, 0) },
  weed: { width: 5, build: (s) => void s.put(glowWeed(), -1, 0).put(shells(), 1, 0) },
  harp: { width: 20, build: (s) => void s.put(greatHarp(), 0, 0).put(greatHarp(24, true), 0, 0) },
  people: { width: 8, build: (s) => void s.put(surveyFlag(), -3, 0).put(eggBox(), -1.6, 0).put(dayOut(), 0.8, 0) },
  chute: { width: 12, build: (s) => void s.put(chute(), 0, 0) },
});
