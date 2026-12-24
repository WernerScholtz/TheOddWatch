import { M, TINT, type Matter } from '../stage/matter';
import { Model, type V3, prop, roundRect } from '../stage/model';
import { bud, HIVE, resinRoots } from './hive';
import type { Samples } from './library';
import { blob, clamp, dice, fbm, hang, inStep, mark, mix, noise, smooth, strand, taper, waist } from './organic';
import { paperRocket } from './patch';

/**
 * The cradles. The hive is not feeding, it is building nests for something it thinks is about to be sung to sleep:
 * round, soft in the middle, woven from resin and from everything soft it could find. Careful, almost tender, always
 * empty, always under a lullaby loudspeaker. Turn them so that +Z faces the speaker. Their buds rock in lullaby time.
 */

/** Wool, cotton and corduroy of sixty-four people, washed often */
const STUFF = [0x5e382e, 0x6b5a34, 0x4e5546, 0x8a826e, 0x363e49, 0x50404a, 0x344a4c, 0x72604c, 0x43352b, 0x948c78] as const;
/** Seen through the weave: old, dry resin */
const CORE = M.flesh(0x120e0c, { rough: 0.75 });
/** Inge's wool. It turns up in every nest. */
const BLUE_WOOL = 0x2b4568;
const cloth = (c: number): Matter => M.cloth(c, { wear: 0.25 });

// ------------------------------------------------------------------ soft things

/** Cushion about `w` x `d`, lying flat, with a piped seam and a button that pulls it in */
export const cushion = prop((m, w: number, d: number, color: number, seed: number = 1) => {
  const t = Math.min(w, d) * 0.2;
  const at = (u: number, v: number, up: number): V3 => {
    const x = u * 2 - 1;
    const z = 1 - v * 2;
    // Corners stay out, sides are pulled in
    const pull = 1 - 0.09 * (1 - Math.abs(x * z));
    const puff = Math.pow((1 - Math.pow(Math.abs(x), 2.6)) * (1 - Math.pow(Math.abs(z), 2.6)), 0.42);
    const dent = 1 - 0.55 * Math.exp(-(x * x + z * z) * 22);
    const fold = 1 + 0.16 * (noise(x * 3 + seed, z * 3, up) - 0.5);
    return [(x * w * pull) / 2, t * (1 + up * puff * dent * fold), (z * d * pull) / 2];
  };
  m.surface(9, 9, (u, v) => at(u, v, 1), cloth(color), { size: [w, d] });
  m.surface(8, 8, (u, v) => at(1 - u, v, -1), cloth(color), { size: [w, d] });
  const rim: V3[] = [];
  for (let i = 0; i <= 24; i++) {
    const s = (i / 24) * 4;
    const f = s % 1;
    const [u, v] = s < 1 ? [f, 0] : s < 2 ? [1, f] : s < 3 ? [1 - f, 1] : [0, 1 - f];
    rim.push(at(i === 24 ? 0 : u, i === 24 ? 0 : v, 0));
  }
  strand(m, rim, 0.006, cloth(0x3a342c), { sides: 4, segs: 32 });
  m.cyl(0.014, 0.008, cloth(0x4a4238), { at: [0, t * 1.42, 0], sides: 8 });
});

/** Teddy bear, sitting, 0.3 m tall. One of its eyes is a button. */
export const teddyBear = prop((m, color: number = 0x5e4128, seed: number = 1) => {
  const fur = cloth(color);
  const pale = cloth(0x86704f);
  blob(m, [0, 0.085, 0], [0.072, 0.088, 0.06], fur, { sides: 10, rings: 7 });
  blob(m, [0, 0.082, 0.02], [0.05, 0.062, 0.046], pale, { sides: 9, rings: 6 });
  blob(m, [0.004 * seed, 0.212, 0.008], [0.063, 0.058, 0.056], fur, { sides: 10, rings: 7 });
  blob(m, [0.004 * seed, 0.197, 0.052], [0.03, 0.024, 0.024], pale, { sides: 8, rings: 5 });
  blob(m, [0.004 * seed, 0.207, 0.074], [0.009, 0.007, 0.006], M.plastic(0x15110e), { sides: 7, rings: 5 });
  for (const s of [-1, 1]) {
    blob(m, [s * 0.05, 0.262, 0], [0.024, 0.024, 0.012], fur, { sides: 10, rings: 7 });
    blob(m, [s * 0.05, 0.262, 0.008], [0.014, 0.014, 0.007], pale, { sides: 8, rings: 5 });
    // Arms hang, legs stick out with their soles up
    strand(m, [[s * 0.062, 0.145, 0], [s * 0.098, 0.1, 0.03], [s * 0.092, 0.052, 0.062]], (v) => 0.021 + 0.007 * v - (v > 0.9 ? 0.012 : 0), fur, { sides: 6, segs: 5 });
    strand(m, [[s * 0.04, 0.034, 0.02], [s * 0.062, 0.03, 0.08], [s * 0.07, 0.034, 0.128]], (v) => 0.028 + 0.006 * v - (v > 0.92 ? 0.006 : 0), fur, { sides: 7, segs: 5 });
    blob(m, [s * 0.071, 0.034, 0.129], [0.026, 0.026, 0.008], pale, { sides: 9, rings: 5 });
  }
  blob(m, [-0.022, 0.226, 0.057], 0.0075, M.gloss(0x15110e), { sides: 7, rings: 5 });
  m.cyl(0.0115, 0.005, M.gloss(0x6e2c24), { at: [0.027, 0.227, 0.055], rot: [74, 18, 0], sides: 9 });
  for (const e of [-1, 1]) m.cyl(0.0018, 0.0065, M.gloss(0x15110e), { at: [0.027 + e * 0.003, 0.227, 0.0555], rot: [74, 18, 0], sides: 5 });
  // A scarf, of course, and a mended tummy
  strand(m, Array.from({ length: 9 }, (_, i) => [Math.cos(i * 0.785) * 0.05, 0.163, Math.sin(i * 0.785) * 0.046] as V3), 0.012, M.cloth(BLUE_WOOL), { sides: 5, segs: 12 });
  strand(m, [[0.035, 0.163, 0.042], [0.042, 0.13, 0.065], [0.04, 0.09, 0.07]], 0.014, M.cloth(BLUE_WOOL), { sides: 6, segs: 8, flat: 0.35, face: [0, 0, 1] });
  for (let i = 0; i < 4; i++) m.box(0.013, 0.003, 0.003, cloth(0x2a2420), { at: [-0.018 + i * 0.001, 0.062 + i * 0.013, 0.066 - Math.abs(i - 1.5) * 0.002], rot: [0, 0, 12 - i * 9], bevel: 0 });
});

/** Stuffed rabbit with long ears, loved flat; sits, 0.36 m to the tips */
export const plushRabbit = prop((m, color: number = 0x7d7566) => {
  const fur = cloth(color);
  const pink = cloth(0xa87a70);
  blob(m, [0, 0.075, 0], [0.056, 0.078, 0.05], fur, { sides: 10, rings: 7 });
  blob(m, [0.01, 0.182, 0.006], [0.044, 0.046, 0.044], fur, { sides: 10, rings: 7 });
  for (const s of [-1, 1]) {
    // One ear up, one ear down
    const up = s < 0;
    const ear: V3[] = up ? [[-0.02, 0.215, 0], [-0.036, 0.285, -0.008], [-0.03, 0.36, 0.004]] : [[0.035, 0.212, 0], [0.076, 0.24, 0.01], [0.092, 0.18, 0.026]];
    strand(m, ear, (v) => 0.02 * (0.7 + 0.6 * Math.sin(v * 2.9)) + 0.001, fur, { sides: 8, segs: 9, flat: 0.32, face: [0, 0, 1] });
    strand(m, ear.map(([x, y, z]) => [x, y, z + 0.007] as V3), (v) => 0.011 * (0.7 + 0.6 * Math.sin(v * 2.9)) + 0.001, pink, { sides: 6, segs: 8, flat: 0.2, face: [0, 0, 1] });
    strand(m, [[s * 0.046, 0.12, 0.004], [s * 0.074, 0.07, 0.022], [s * 0.066, 0.026, 0.05]], 0.016, fur, { sides: 6, segs: 5 });
    strand(m, [[s * 0.03, 0.024, 0.02], [s * 0.044, 0.02, 0.09], [s * 0.05, 0.026, 0.14]], (v) => 0.019 + 0.006 * v - (v > 0.9 ? 0.01 : 0), fur, { sides: 7, segs: 5 });
    blob(m, [0.01 + s * 0.017, 0.192, 0.046], 0.0055, M.gloss(0x15110e), { sides: 7, rings: 5 });
  }
  blob(m, [0.01, 0.176, 0.05], [0.007, 0.005, 0.005], pink, { sides: 7, rings: 5 });
  blob(m, [0, 0.05, -0.05], 0.02, cloth(0xb8b0a2), { lump: 0.25, sides: 9, rings: 6 });
});

/** Stuffed squid, sewn on board long before anybody knew. 0.24 m tall. */
export const plushSquid = prop((m, color: number = 0x483a5a) => {
  const c = cloth(color);
  blob(m, [0, 0.15, 0], [0.062, 0.088, 0.058], c, { sides: 11, rings: 8, warp: (p) => [p[0] * (1 - clamp(p[1] * 4) * 0.4), p[1], p[2] * (1 - clamp(p[1] * 4) * 0.4)] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    strand(m, [[Math.cos(a) * 0.036, 0.085, Math.sin(a) * 0.034], [Math.cos(a) * 0.07, 0.03, Math.sin(a) * 0.066], [Math.cos(a) * 0.11, 0.013, Math.sin(a) * 0.1], [Math.cos(a + 0.3) * 0.15, 0.018, Math.sin(a + 0.3) * 0.135]], (v) => 0.015 - 0.006 * v, i % 2 ? c : cloth(0x5f5172), { sides: 6, segs: 7 });
  }
  for (const s of [-1, 1]) {
    m.cyl(0.017, 0.005, cloth(0xb8b0a2), { at: [s * 0.028, 0.142, 0.054], rot: [82, s * 24, 0], sides: 12 });
    m.cyl(0.008, 0.008, M.gloss(0x15110e), { at: [s * 0.028, 0.142, 0.055], rot: [82, s * 24, 0], sides: 8 });
  }
  strand(m, [[-0.014, 0.112, 0.058], [0, 0.106, 0.06], [0.014, 0.112, 0.058]], 0.002, cloth(0x2a2028), { sides: 4, segs: 6 });
});

// ------------------------------------------------------------------ weaving

interface Shape {
  /** Outer radius */
  R: number;
  /** Height of the rim */
  H: number;
  seed: number;
  /** How far round it is woven, in radians from the back; 2 pi = all the way */
  round: number;
  /** Raises the back of the rim, 0..1: a hood to shelter under */
  hood: number;
}

/** Radius of the middle of the woven ring at an angle, a little out of round */
const ringAt = (s: Shape, a: number): number => s.R * (0.74 + 0.05 * Math.cos(a * 2 + s.seed) + 0.05 * (noise(Math.cos(a) * 1.4 + s.seed, Math.sin(a) * 1.4) - 0.5));
/** Height of the rim at an angle; +Z is the front, where it is lowest */
const rimAt = (s: Shape, a: number): number => s.H * (0.92 + 0.2 * (noise(Math.cos(a) * 1.8, Math.sin(a) * 1.8, s.seed) - 0.5)) * (1 - 0.16 * Math.sin(a)) * (1 + s.hood * 1.25 * Math.pow(clamp(-Math.sin(a) * 0.62 + 0.38), 1.6));
/** How much of the ring stands at an angle (0..1), for one still being built */
const built = (s: Shape, a: number): number => {
  if (s.round >= 6.28) return 1;
  const off = Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2)));
  return smooth(s.round / 2 + 0.25, s.round / 2 - 0.35, off);
};

/** Point on the skin of the ring: `a` round the nest, `q` round its thickness (0 = outside, pi/2 = top, pi = inside) */
function onRing(s: Shape, a: number, q: number, out = 0): V3 {
  const wide = s.R * 0.245 + out;
  const h = rimAt(s, a) * mix(0.16, 1, built(s, a));
  const r = ringAt(s, a) + Math.cos(q) * wide * (Math.cos(q) > 0 ? 1.12 : 0.92);
  return [Math.cos(a) * r, h * 0.46 + Math.sin(q) * (h * 0.54 + out), Math.sin(a) * r];
}

/** Lies over and under the others round the ring, from angle `a0`, `len` radians on */
function lay(s: Shape, a0: number, len: number, q0: number, turn: number, out: number, n = 9, wander = 0.35): V3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const p = onRing(s, a0 + len * t, q0 + turn * t + (noise(t * 4 + a0 * 3, q0, s.seed) - 0.5) * 2 * wander, out + (noise(t * 5, a0 * 2, s.seed + 3) - 0.5) * s.R * 0.035);
    p[1] = Math.max(0.012, p[1]);
    return p;
  });
}

/** Knitted scarf along points, with stripes of purl and a fringe at each end */
function scarf(m: Model, pts: V3[], w: number, color: number, face: V3): void {
  strand(m, pts, w, M.cloth(color, { wear: 0.15 }), { sides: 6, segs: Math.min(36, pts.length * 4), flat: 0.2, face });
  for (const [e, f] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) {
    const dir = [0, 1, 2].map((k) => e[k] - f[k]);
    const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const side = [dir[1] * face[2] - dir[2] * face[1], dir[2] * face[0] - dir[0] * face[2], dir[0] * face[1] - dir[1] * face[0]];
    const sl = Math.hypot(side[0], side[1], side[2]) || 1;
    for (let i = 0; i < 6; i++) {
      const o = ((i / 5) * 2 - 1) * w * 0.85;
      const p = [0, 1, 2].map((k) => e[k] + (side[k] / sl) * o) as V3;
      strand(m, [p, [p[0] + (dir[0] / l) * w * 0.7, Math.max(0.006, p[1] + (dir[1] / l) * w * 0.4 - 0.02), p[2] + (dir[2] / l) * w * 0.7]], taper(0.006, 0.002), M.cloth(color), { sides: 3, segs: 2 });
    }
  }
}

/** The ring, its lining and what was tucked into it. `soft` = share of cloth in the weave. */
function weave(m: Model, s: Shape, opts: { soft?: number; density?: number; buds?: number; quilt?: boolean; scarves?: number } = {}): void {
  const d = dice(s.seed * 7 + 3);
  const { R } = s;
  const scale = clamp(R / 0.8, 0.62, 1.35);
  const density = opts.density ?? 1;
  const soft = opts.soft ?? 0.5;
  const whole = s.round >= 6.28;
  const start = whole ? 0 : -Math.PI / 2 - s.round / 2;

  // Body of the ring: dark, so that no light shines through the weave
  let from = mark(m);
  m.surface(whole ? 36 : 22, 7, (u, v) => {
    const a = start + (1 - u) * s.round;
    const p = onRing(s, a, -0.35 + v * (Math.PI + 0.7), -R * 0.045);
    return [p[0], Math.max(-0.01, p[1]), p[2]];
  }, CORE, { closeU: whole, size: [R * 8, R] });
  if (!whole) {
    // Where the rest of it will go has been drawn on the deck, neatly
    for (const k of [0.62, 1.02]) strand(m, Array.from({ length: 13 }, (_, i) => { const a = start + s.round + (i / 12) * (6.283 - s.round); return [Math.cos(a) * R * k, 0.006, Math.sin(a) * R * k] as V3; }), 0.007, HIVE.resin, { sides: 5, segs: 30, lump: 0.35 });
  }

  // The hollow: quilted squares, sewn together with resin thread
  const lip = (a: number) => ringAt(s, a) - R * 0.1;
  const bowl = (r: number, a: number): number => {
    const k = r / lip(a);
    const rise = rimAt(s, a) * mix(0.1, 0.86, built(s, a));
    return 0.035 * scale + rise * Math.pow(k, 2.7) + 0.02 * scale * (fbm(Math.cos(a) * r * 5, Math.sin(a) * r * 5, s.seed) - 0.5) * 2;
  };
  if (opts.quilt !== false) {
    const rings = [0, 0.3, 0.62, 1];
    const counts = [6, 11, 15];
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < counts[k]; i++) {
        const a0 = ((i + k * 0.4) / counts[k]) * Math.PI * 2;
        const a1 = ((i + 1 + k * 0.4) / counts[k]) * Math.PI * 2;
        if (built(s, (a0 + a1) / 2) < 0.4 && k === 2) continue;
        const c = d() > 0.86 ? BLUE_WOOL : d.pick(STUFF);
        m.surface(3, 4, (u, v) => {
          const a = mix(a0, a1, u);
          const r = mix(rings[k], rings[k + 1], v) * lip(a) + 0.0001;
          const puff = Math.pow(Math.sin(u * Math.PI) * Math.sin(clamp(v + (k === 0 ? 0.2 : 0)) * Math.PI), 0.6) * 0.022 * scale;
          return [Math.cos(a) * r, bowl(r, a) + puff, Math.sin(a) * r];
        }, cloth(c), { size: [R * 0.4, R * 0.3] });
        // Seams
        if (k > 0) {
          const seam = Array.from({ length: 5 }, (_, j) => { const r = mix(rings[k], rings[k + 1], j / 4) * lip(a0); return [Math.cos(a0) * r, bowl(r, a0) + 0.006, Math.sin(a0) * r] as V3; });
          strand(m, seam, 0.0055 * scale, HIVE.warm, { sides: 3, segs: 5, seed: i });
          for (let q = 1; q < 4; q++) {
            const p = seam[q];
            const tx = -Math.sin(a0) * 0.018 * scale;
            const tz = Math.cos(a0) * 0.018 * scale;
            strand(m, [[p[0] - tx, p[1] + 0.004, p[2] - tz], [p[0], p[1] + 0.011, p[2]], [p[0] + tx, p[1] + 0.004, p[2] + tz]], 0.0035 * scale, HIVE.resin, { sides: 3, segs: 2 });
          }
        }
      }
      const c = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; const r = rings[k + 1] * lip(a) * 0.995; return [Math.cos(a) * r, bowl(r, a) + 0.005, Math.sin(a) * r] as V3; });
      if (k < 2) strand(m, c, 0.0055 * scale, HIVE.warm, { sides: 4, segs: 28, lump: 0.4, seed: k });
    }
  }

  // The weave: rolled blankets, sleeves and curtains first, then resin over and between them
  const total = Math.round((36 + R * 26) * density * (whole ? 1 : s.round / 6.28));
  for (let i = 0; i < total; i++) {
    const isSoft = (i * 0.618) % 1 < soft;
    // Evenly over the ring, so that no side stays bare
    const a = start + ((i * 0.7549 + s.seed * 0.31) % 1) * s.round - 0.5 * (whole ? 1 : 0);
    const q = -0.25 + ((i * 0.5698 + s.seed * 0.17) % 1) * (Math.PI + 0.35);
    let len = d.between(0.7, 2.1);
    if (!whole) len = Math.min(len, start + s.round + 0.35 - a);
    if (len < 0.35) continue;
    const pts = lay(s, a, len, q, (d() - 0.5) * 2.4, isSoft ? 0.012 * scale : 0.026 * scale);
    if (isSoft) {
      const r = d.between(0.026, 0.05) * scale;
      const c = d.pick(STUFF);
      strand(m, pts, (v) => r * (0.55 + 0.45 * Math.sin(clamp(v, 0.06, 0.94) * Math.PI)) + r * 0.25, cloth(c), { sides: 7, segs: Math.round(6 + len * 5), ply: 3, turns: d.between(1.2, 2.6) / scale, lump: 0.12, seed: i });
    } else {
      const r = d.between(0.009, 0.026) * scale;
      strand(m, pts, waist(r * 0.5, r, r * 0.4, 1.6), i % 3 ? HIVE.resin : HIVE.warm, { sides: 5, segs: Math.round(6 + len * 5), lump: 0.4, seed: i });
    }
  }
  // Hoops tie the ring together, close and even, like a basket
  const hoops = Math.round((13 + R * 9) * density);
  for (let i = 0; i < hoops; i++) {
    const a = start + ((i + d() * 0.5) / hoops) * s.round;
    if (built(s, a) < 0.5) continue;
    const lean = (d() - 0.5) * 0.5;
    const r = d.between(0.008, 0.016) * scale;
    strand(m, Array.from({ length: 9 }, (_, k) => { const p = onRing(s, a + lean * (k / 8 - 0.5), -0.3 + (k / 8) * (Math.PI + 0.5), 0.04 * scale); return [p[0], Math.max(0.01, p[1]), p[2]] as V3; }), waist(r * 1.5, r, r * 1.2, 3), i % 4 ? HIVE.resin : HIVE.warm, { sides: 4, segs: 10, lump: 0.35, seed: i });
  }

  // Blue wool goes over the rim and hangs out
  for (let i = 0; i < (opts.scarves ?? 1); i++) {
    const a = (whole ? 0.9 : -1) + i * 2.4 + d() * 0.5;
    const pts = [onRing(s, a - 0.75, 2.6, 0.03), onRing(s, a - 0.45, 2.1, 0.045 * scale), onRing(s, a - 0.15, 1.35, 0.05 * scale), onRing(s, a, 0.6, 0.055 * scale), onRing(s, a + 0.08, 0.0, 0.05 * scale)];
    const last = pts[4];
    pts.push([last[0] * 1.06, Math.max(0.02, last[1] - 0.18 * scale), last[2] * 1.06]);
    if (pts[5][1] < 0.05) pts.push([last[0] * 1.2, 0.014, last[2] * 1.2]);
    scarf(m, pts, 0.055 * scale, BLUE_WOOL, [Math.cos(a), 0.5, Math.sin(a)]);
  }

  // Lamps for whoever is meant to sleep here
  const buds = opts.buds ?? Math.round(7 + R * 5);
  for (let i = 0; i < buds; i++) {
    const a = whole ? (i / buds) * Math.PI * 2 + 0.2 : start + ((i + 0.5) / buds) * s.round;
    if (built(s, a) < 0.6) continue;
    from = mark(m);
    const base = onRing(s, a, 1.35 + (d() - 0.5) * 0.5, 0.02 * scale);
    bud(m, base, [-Math.cos(a) * 0.55, 1, -Math.sin(a) * 0.55], d.between(0.07, 0.13) * scale, d.between(0.015, 0.021) * scale, HIVE.amber, 1.5, 'lullaby', i + s.seed);
    inStep(m, from, i / buds);
  }
  m.light([0, s.H + 0.25, 0], HIVE.amber, 0.35 + R * 0.25, 1.6 + R * 1.5);
}

/** Puts a small model on the rim or in the ring: `a` round the nest, `q` as in `onRing`, leaning by `tip` degrees */
function tuck(m: Model, s: Shape, thing: Model, a: number, q: number, opts: { tip?: number; roll?: number; turn?: number; sink?: number; scale?: number } = {}): void {
  const p = onRing(s, a, q, -(opts.sink ?? 0.02));
  m.add(thing, { at: p, rot: [opts.tip ?? 0, 90 - (a * 180) / Math.PI + (opts.turn ?? 180), opts.roll ?? 0], scale: opts.scale });
}

/** Coat or shirt laid over the ring at an angle, one sleeve hanging down outside */
function garment(m: Model, s: Shape, a: number, color: number, w: number, seed: number): void {
  const scale = clamp(s.R / 0.8, 0.7, 1.3);
  const half = w / s.R / 2;
  m.surface(10, 11, (u, v) => {
    const b = a + (0.5 - u) * 2 * half * (1 - 0.2 * Math.sin(v * Math.PI));
    const q = mix(-0.15, Math.PI * 0.85, v);
    const f = 0.03 * scale + 0.024 * scale * Math.sin(u * 19 + v * 3 + seed) * (1 - 0.5 * v) + 0.02 * fbm(u * 5, v * 5, seed);
    const p = onRing(s, b, q, f);
    if (v < 0.08) p[1] -= 0.05 * noise(u * 6, seed);
    return [p[0], Math.max(0.012, p[1]), p[2]];
  }, cloth(color), { leaf: true, size: [w, w * 1.2] });
  // Placket with buttons
  for (let i = 0; i < 4; i++) {
    const p = onRing(s, a + 0.02, 0.25 + i * 0.36, 0.062 * scale);
    const q = 0.25 + i * 0.36;
    m.cyl(0.011, 0.005, M.gloss(0x4a3a2a), { at: p, rot: [90 - (q * 180) / Math.PI, 90 - (a * 180) / Math.PI, 0], sides: 10 });
  }
  for (const e of [-1, 1]) {
    const b = a + e * half * 0.95;
    const p = onRing(s, b, 1.0, 0.04 * scale);
    const o = onRing(s, b + e * 0.12, 0.25, 0.075 * scale);
    const l = onRing(s, b + e * 0.2, -0.15, 0.1 * scale);
    const end: V3 = [l[0] * 1.06, Math.max(0.03, l[1] - 0.1 * scale), l[2] * 1.06];
    strand(m, [p, o, l, end], (v) => (0.052 - 0.012 * v) * scale, cloth(color), { sides: 9, segs: 12, flat: 0.5, lump: 0.16, seed: e + seed, face: [Math.cos(b), 0.3, Math.sin(b)] });
    strand(m, [end, [end[0] * 1.03, Math.max(0.028, end[1] - 0.035), end[2] * 1.03]], 0.045 * scale, cloth(0x8a8272), { sides: 9, segs: 2, flat: 0.55, face: [Math.cos(b), 0.3, Math.sin(b)] });
  }
}

/** Curtain with its rings still on, spilling out over the front edge */
function curtainSpill(m: Model, s: Shape, a: number, color: number, w: number): void {
  const half = w / s.R / 2;
  const at = (u: number, v: number): V3 => {
    const b = a + (0.5 - u) * 2 * half * (1 + v * 0.25);
    const pleat = Math.sin(u * Math.PI * 9) * 0.028 * (1 - 0.3 * v);
    const p = onRing(s, b, mix(1.75, -0.25, Math.min(1, v * 1.35)), 0.045 + pleat);
    const run = Math.max(0, v - 0.72) * w * 1.3;
    return [p[0] + Math.cos(b) * run, Math.max(0.014 + pleat * 0.4 + 0.012, p[1]), p[2] + Math.sin(b) * run];
  };
  m.surface(30, 9, at, cloth(color), { leaf: true, size: [w * 1.5, w] });
  for (let i = 0; i < 9; i++) {
    const p = at((i + 0.5) / 9, 0);
    m.lathe([[0.011, -0.002], [0.0135, 0], [0.011, 0.002], [0.0095, 0], [0.011, -0.002]], M.polished(TINT.brass, { rough: 0.3 }), { at: [p[0], p[1] + 0.012, p[2]], rot: [70 + i * 9, i * 50, 0], sides: 12, scale: 1.3 });
  }
}

/** Soft things in a neat pile, waiting to be used: folded blankets by colour, a cushion, a toy on top */
export const softPile = prop((m, seed: number = 1, high: number = 6) => {
  const d = dice(seed + 2);
  let y = 0;
  for (let i = 0; i < high; i++) {
    const t = d.between(0.035, 0.065);
    const w = 0.5 - i * 0.02;
    const c = i === 2 ? BLUE_WOOL : STUFF[(seed * 3 + i) % STUFF.length];
    // Folded: rounded front, layers seen from the side
    for (let k = 0; k < 2; k++) m.box(w - k * 0.012, t / 2, 0.36, cloth(c), { at: [(d() - 0.5) * 0.02, y + (k * t) / 2, (d() - 0.5) * 0.012], rot: [0, (d() - 0.5) * 7, 0], bevel: t * 0.24 });
    y += t * 0.96;
  }
  m.add(cushion(0.4, 0.38, STUFF[(seed + 4) % STUFF.length], seed), { at: [0.01, y - 0.02, 0], rot: [0, 12, 0] });
});

// ------------------------------------------------------------------ the nests

const full = (R: number, H: number, seed: number, hood = 0): Shape => ({ R, H, seed, round: Math.PI * 2, hood });

/** The nest as it should be, `size` metres across (1.2 to 2.4). Every seed tucks in different things. */
export const cradleNest = prop((m, size: number = 1.7, seed: number = 1) => {
  const s = full(size / 2, 0.16 + size * 0.15, seed);
  const d = dice(seed + 5);
  weave(m, s, { scarves: 1 + (seed % 2) });
  garment(m, s, 2.5 + d() * 0.6, d.pick([0x4a5248, 0x5a3a34, 0x3e4654]), 0.5 * Math.min(1.2, size / 1.7), seed);
  if (seed % 3 !== 0) curtainSpill(m, s, 1.35 + d() * 0.4, d.pick([0x7a3430, 0x586a5e, 0x8c7440]), 0.55 * Math.min(1.2, size / 1.7));
  const cs = clamp(size / 1.7, 0.75, 1.15);
  tuck(m, s, cushion(0.42, 0.4, d.pick(STUFF), seed), -1.9 + d() * 0.4, 2.35, { tip: 52, sink: 0.03, scale: cs });
  tuck(m, s, cushion(0.38, 0.38, d.pick(STUFF), seed + 1), -1.0 + d() * 0.3, 2.3, { tip: 48, sink: 0.03, scale: cs });
  const toys = [teddyBear(), plushRabbit(), plushSquid()];
  tuck(m, s, toys[seed % 3], 0.15 + d() * 0.3, 1.75, { tip: 4, sink: 0.03, turn: 160 });
  if (size > 1.5) tuck(m, s, toys[(seed + 1) % 3], 3.5 + d() * 0.2, 1.7, { tip: 6, sink: 0.03, turn: 200 });
  tuck(m, s, paperRocket(seed), -0.35 + d() * 0.2, 1.4, { tip: -14, roll: 9, sink: 0.05 });
  m.add(resinRoots(size * 0.42, 6, seed), { at: [size * 0.36, -0.02, 0], rot: [0, 90, 0] }).add(resinRoots(size * 0.42, 6, seed + 4), { at: [-size * 0.36, -0.02, 0], rot: [0, -90, 0] });
  if (s.H > 0.4) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; m.solid(size * 0.3, s.H * 0.95, size * 0.2, [Math.cos(a) * size * 0.37, 0, Math.sin(a) * size * 0.37], 90 - i * 45); }
});

/** The great one, `size` across (2.6 to 3.2): a high woven back, whole curtains, a mattress under it. The best they can do. */
export const greatNest = prop((m, size: number = 3, seed: number = 4) => {
  const s = full(size / 2, 0.5, seed, 1);
  const d = dice(seed + 9);
  weave(m, s, { scarves: 3, density: 1.25, soft: 0.46, buds: 17 });
  garment(m, s, 2.75, 0x4a5248, 0.7, seed);
  garment(m, s, 0.25, 0x5e4032, 0.62, seed + 1);
  curtainSpill(m, s, 1.75, 0x742f2c, 0.85);
  curtainSpill(m, s, 1.1, 0x5e6c60, 0.6);
  for (let i = 0; i < 6; i++) tuck(m, s, cushion(0.46, 0.42, STUFF[(i * 3 + 1) % STUFF.length], i), -2.9 + i * 0.47, 2.35 + (i % 2) * 0.15, { tip: 56, sink: 0.05, scale: 1.05, roll: (d() - 0.5) * 12 });
  tuck(m, s, teddyBear(), 0.62, 1.72, { sink: 0.03, turn: 170 });
  tuck(m, s, teddyBear(0x74664f, 2), 0.44, 1.66, { sink: 0.03, turn: 195, scale: 0.72 });
  tuck(m, s, plushRabbit(), 2.35, 1.7, { sink: 0.03, turn: 190 });
  tuck(m, s, plushSquid(), 3.0, 1.75, { sink: 0.02 });
  tuck(m, s, paperRocket(1, 0.32), 0.05, 1.45, { tip: -12, roll: -8, sink: 0.05 });
  // Ribs bent over the hollow from behind, with lamps at their tips: a mobile, or a hand
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.42;
    const p = onRing(s, a, 1.4, 0.02);
    const top = 1.5 + 0.35 * Math.cos((i - 2) * 0.7);
    const tip: V3 = [Math.cos(a) * size * 0.12, top - 0.24, Math.sin(a) * size * 0.12 + 0.14];
    strand(m, [p, [p[0] * 1.02, mix(p[1], top, 0.6), p[2] * 1.02], [p[0] * 0.72, top, p[2] * 0.72], tip], taper(0.05, 0.01, 0.8), i % 2 ? HIVE.warm : HIVE.resin, { sides: 7, segs: 22, lump: 0.35, seed: i });
    const end: V3 = [tip[0], tip[1] - 0.14 - (i % 2) * 0.1, tip[2]];
    strand(m, [tip, end], 0.004, HIVE.mucus, { sides: 4, segs: 3 });
    const from = mark(m);
    blob(m, end, [0.026, 0.034, 0.026], M.glow(HIVE.amber, 1.5, 'lullaby'), { sides: 9, rings: 7 });
    inStep(m, from, i / 5);
    if (i < 4) {
      const b = a + 0.42;
      const q = onRing(s, b, 1.4, 0.02);
      strand(m, hang([p[0] * 0.95, mix(p[1], top, 0.55), p[2] * 0.95], [q[0] * 0.95, mix(q[1], top, 0.55), q[2] * 0.95], 0.1), waist(0.018, 0.007), HIVE.resin, { sides: 5, segs: 9, lump: 0.3, seed: i });
    }
  }
  for (let i = 0; i < 3; i++) m.add(resinRoots(size * 0.4, 7, seed + i), { at: [Math.cos(0.4 + i * 2.1) * size * 0.4, -0.02, Math.sin(0.4 + i * 2.1) * size * 0.4], rot: [0, 90 - ((0.4 + i * 2.1) * 180) / Math.PI, 0] });
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; m.solid(size * 0.3, rimAt(s, a) * 0.95, size * 0.2, [Math.cos(a) * size * 0.37, 0, Math.sin(a) * size * 0.37], 90 - i * 45); }
});

/** One still being built: half a ring, its lining begun, and the material sorted by size beside it */
export const nestHalfBuilt = prop((m, size: number = 1.7, seed: number = 6) => {
  const s: Shape = { R: size / 2, H: 0.42, seed, round: 3.5, hood: 0 };
  const d = dice(seed + 15);
  weave(m, s, { density: 1.15, buds: 4, scarves: 1 });
  tuck(m, s, cushion(0.4, 0.38, 0x7c4436, seed), -1.7, 2.35, { tip: 50, sink: 0.03 });
  // Loose ends reach out from both sides
  for (const e of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (e * s.round) / 2;
      const p = onRing(s, a - e * 0.25, 0.3 + i * 0.5, 0);
      const l = d.between(0.18, 0.5);
      const t = a + e * (0.3 + l * 0.5);
      const q: V3 = [Math.cos(t) * s.R * d.between(0.62, 0.95), Math.max(0.015, p[1] * d.between(0.15, 1.25)), Math.sin(t) * s.R * d.between(0.62, 0.95)];
      strand(m, [p, [mix(p[0], q[0], 0.5), mix(p[1], q[1], 0.4) + 0.05, mix(p[2], q[2], 0.5)], q], i % 2 ? taper(0.02, 0.003) : taper(0.034, 0.012), i % 2 ? HIVE.resin : cloth(STUFF[i + 1]), { sides: i % 2 ? 6 : 9, segs: 12, lump: 0.3, ply: i % 2 ? 0 : 3, turns: 2.4, seed: i });
    }
  }
  // Waiting in a row, by colour and then by size
  m.add(softPile(1, 5), { at: [-size * 0.62, 0, size * 0.42], rot: [0, 24, 0] });
  m.add(cushion(0.36, 0.36, 0x66705a, 3), { at: [-0.18, 0, size * 0.52], rot: [0, -8, 0] });
  m.add(plushSquid(), { at: [0.16, 0, size * 0.54], rot: [0, 14, 0] });
  m.add(plushRabbit(), { at: [0.42, 0, size * 0.52], rot: [0, -20, 0] });
  m.add(teddyBear(), { at: [0.68, 0, size * 0.47], rot: [0, -28, 0] });
  for (let i = 0; i < 3; i++) strand(m, Array.from({ length: 12 }, (_, k) => { const a = k * 0.95; const r = 0.03 + (i * 0.4 + k * 0.1) * 0.022; return [size * 0.62 + Math.cos(a) * r, 0.02 + i * 0.028, size * 0.16 + Math.sin(a) * r] as V3; }), 0.014, M.cloth(BLUE_WOOL), { sides: 6, segs: 34, lump: 0.1 });
  m.add(resinRoots(size * 0.4, 6, seed), { at: [0, -0.02, -size * 0.36], rot: [0, 180, 0] });
});

const WOOD = M.wood(0x6a4a30, { wear: 0.5 });

/** Their first try, on somebody's desk: too small, not quite round, and they kept the pencils */
export const nestOnDesk = prop((m, seed: number = 2) => {
  // The desk
  m.plate(roundRect(1.4, 0.7, 0.02), 0.035, WOOD, { at: [0, 0.715, 0], rot: [-90, 0, 0], bevel: 0.006 });
  for (const x of [-0.66, 0.66]) for (const z of [-0.3, 0.3]) m.box(0.05, 0.715, 0.05, WOOD, { at: [x, 0, z] });
  m.box(1.28, 0.1, 0.02, WOOD, { at: [0, 0.61, -0.3] });
  m.box(0.42, 0.42, 0.6, WOOD, { at: [0.42, 0.29, 0] });
  for (let i = 0; i < 3; i++) {
    const open = i === 0 ? 0.16 : 0;
    m.box(0.38, 0.125, 0.02, M.wood(0x74543a), { at: [0.42, 0.565 - i * 0.135, 0.3 + open], bevel: 0.005 });
    m.cyl(0.012, 0.02, M.steel(TINT.brass), { at: [0.42, 0.625 - i * 0.135, 0.31 + open], rot: [90, 0, 0] });
    if (open) for (const e of [-1, 1]) m.box(0.01, 0.1, open + 0.02, WOOD, { at: [0.42 + e * 0.18, 0.575, 0.3 + open / 2] });
  }
  const s: Shape = { R: 0.42, H: 0.2, seed: seed + 3, round: Math.PI * 2, hood: 0 };
  const g = new Model();
  weave(g, s, { density: 0.85, soft: 0.42, buds: 5, scarves: 1 });
  g.add(paperRocket(2, 0.24), { at: [0.3, 0.13, -0.16], rot: [12, 30, 24] });
  tuck(g, s, plushRabbit(), 2.7, 1.7, { sink: 0.03, scale: 0.85 });
  // Pencils and a ruler were tried as twigs
  const d = dice(seed);
  for (let i = 0; i < 6; i++) {
    const a = d() * 6.28;
    const p = onRing(s, a, d.between(0.5, 1.8), 0.02);
    const q = onRing(s, a + 0.55, d.between(0.5, 1.8), 0.05);
    g.tube([p, q], 0.0042, M.wood([0xb8862c, 0x8a3a2c, 0x3a5a7a][i % 3], { wear: 0.2 }), { sides: 6 });
  }
  m.add(g, { at: [-0.22, 0.75, 0.02] });
  // What had to make room: papers, a mug on its side, a lamp that was moved over with care
  for (let i = 0; i < 9; i++) m.box(0.21, 0.0015, 0.297, M.paper(0xb8b09a), { at: [-0.5 + d() * 1.1, i < 3 ? 0.752 + i * 0.002 : 0.004 + i * 0.002, i < 3 ? -0.2 : 0.5 + d() * 0.35], rot: [0, d() * 180, 0], bevel: 0 });
  m.cyl(0.07, 0.02, M.paint(0x3c5048), { at: [0.5, 0.75, -0.2] });
  m.tube([[0.5, 0.77, -0.2], [0.53, 0.98, -0.24], [0.42, 1.08, -0.1]], 0.008, M.steel(0x8d9294), { corner: 0.04 });
  m.lathe([[0.012, 0], [0.03, -0.01], [0.075, -0.085], [0.07, -0.083], [0.026, -0.014], [0.012, -0.006]].reverse() as Array<[number, number]>, M.paint(0x3c5048), { at: [0.4, 1.09, -0.08], rot: [-24, 30, 0], sides: 18 });
  for (let i = 0; i < 3; i++) strand(m, [[-0.62 + i * 0.36, 0.77, 0.24], [-0.6 + i * 0.35, 0.74, 0.362], [-0.62 + i * 0.36, 0.66 - i * 0.05, 0.366], [-0.6 + i * 0.37, 0.56 - i * 0.07, 0.36]], taper(0.013, 0.002), HIVE.resin, { sides: 5, segs: 12, lump: 0.35, seed: i });
  m.solid(1.4, 0.75, 0.7);
});

/** Lined drawers of a dresser: the smallest one, in the bottom drawer, pulled out as far as it goes */
export const nestInDrawer = prop((m, color: number = 0x55705f, seed: number = 3) => {
  const c = M.paint(color, { wear: 0.55 });
  const W = 0.96;
  const D = 0.48;
  m.box(W, 0.06, D - 0.02, c, { at: [0, 0, -0.01] });
  for (const s of [-1, 1]) m.box(0.025, 0.86, D, c, { at: [s * (W / 2 - 0.0125), 0.02, 0] });
  m.box(W - 0.04, 0.86, 0.015, c, { at: [0, 0.02, -D / 2 + 0.01] });
  m.box(W + 0.05, 0.03, D + 0.04, M.wood(0x6a4a30, { wear: 0.5 }), { at: [0, 0.88, 0], bevel: 0.01 });
  m.box(W - 0.05, 0.82, 0.01, M.wood(0x1a1410), { at: [0, 0.05, 0.05], bevel: 0 });
  for (let i = 0; i < 3; i++) {
    const h = 0.255;
    const y = 0.075 + i * 0.268;
    const out = i === 0 ? 0.4 : i === 1 ? 0.03 : 0;
    m.box(W - 0.06, h, 0.022, c, { at: [0, y, D / 2 + out], bevel: 0.007 });
    for (const x of [-0.24, 0.24]) {
      m.cyl(0.02, 0.012, M.steel(TINT.brass), { at: [x, y + h * 0.55, D / 2 + out + 0.01], rot: [90, 0, 0] });
      m.cyl(0.011, 0.026, M.steel(TINT.brass), { at: [x, y + h * 0.55, D / 2 + out + 0.012], rot: [90, 0, 0] });
    }
    if (out > 0.1) {
      for (const s of [-1, 1]) m.box(0.014, h - 0.06, out + 0.03, WOOD, { at: [s * (W / 2 - 0.05), y + 0.02, D / 2 + out / 2 - 0.01], bevel: 0.003 });
      m.box(W - 0.1, 0.01, out + 0.03, WOOD, { at: [0, y + 0.02, D / 2 + out / 2 - 0.01], bevel: 0 });
    }
  }
  const s = full(0.225, 0.2, seed);
  const g = new Model();
  weave(g, s, { density: 0.62, soft: 0.6, buds: 5, scarves: 1 });
  m.add(g, { at: [0, 0.13, D / 2 + 0.2], scale: [1.82, 1.25, 0.84] });
  m.add(teddyBear(0x74664f, 2), { at: [-0.3, 0.27, D / 2 + 0.14], rot: [-10, 30, 0], scale: 0.7 });
  // Socks and sleeves pulled out of the drawer above
  for (let i = 0; i < 3; i++) strand(m, [[-0.2 + i * 0.2, 0.6, D / 2 + 0.0], [-0.2 + i * 0.2, 0.612, D / 2 + 0.05], [-0.19 + i * 0.2, 0.5, D / 2 + 0.075], [-0.2 + i * 0.21, 0.4 + i * 0.04, D / 2 + 0.08]], 0.03, cloth(STUFF[i * 2 + 1]), { sides: 8, segs: 10, flat: 0.45, lump: 0.2, seed: i, face: [0, 0, 1] });
  for (const x of [-0.35, 0.1, 0.36]) strand(m, [[x, 0.9, 0.24], [x + 0.03, 0.72, 0.262], [x - 0.02, 0.4, 0.29], [x + 0.02, 0.3, D / 2 + 0.3]], waist(0.02, 0.008, 0.016), HIVE.resin, { sides: 5, segs: 16, lump: 0.35, seed: x * 9 });
  // On top, a photograph turned to face the wall
  m.box(0.14, 0.18, 0.015, WOOD, { at: [0.26, 0.91, -0.06], rot: [-12, 172, 0] });
  m.solid(W, 0.9, D);
});

/** In a pram, with the hood up. They did not have to change anything. */
export const nestInPram = prop((m, color: number = 0x34465c, seed: number = 5) => {
  const chrome = M.steel(0xa4a9ab, { rough: 0.25 });
  // Big wheels, the front pair smaller, with spokes
  for (const [z, r] of [[-0.3, 0.17], [0.3, 0.145]]) {
    for (const x of [-0.25, 0.25]) {
      m.lathe([[r - 0.016, -0.012], [r, -0.009], [r, 0.009], [r - 0.016, 0.012], [r - 0.022, 0.006], [r - 0.022, -0.006], [r - 0.016, -0.012]], M.rubber(0x1a1b1c), { at: [x, r, z], rot: [0, 0, 90], sides: 26 });
      m.cyl(0.022, 0.034, chrome, { at: [x + 0.017, r, z], rot: [0, 0, 90], sides: 10 });
      for (let i = 0; i < 8; i++) m.tube([[x, r, z], [x, r + Math.cos(i * 0.785) * (r - 0.02), z + Math.sin(i * 0.785) * (r - 0.02)]], 0.0022, chrome, { sides: 4 });
    }
    m.tube([[-0.25, r, z], [0.25, r, z]], 0.007, chrome);
  }
  // Springs and frame
  for (const x of [-0.2, 0.2]) {
    m.tube([[x, 0.17, -0.3], [x, 0.3, -0.36], [x, 0.38, -0.24], [x, 0.37, 0.24], [x, 0.29, 0.36], [x, 0.145, 0.3]], 0.008, chrome);
    m.tube([[x, 0.37, -0.2], [x, 0.6, -0.5], [x, 0.93, -0.62]], 0.009, chrome);
  }
  m.tube([[-0.2, 0.93, -0.62], [0.2, 0.93, -0.62]], 0.017, M.leather(0x2a1c14));
  // Boat-shaped body
  const paint = M.paint(color, { wear: 0.35, rough: 0.35 });
  const hull = (a: number, y: number): [number, number] => {
    const k = 0.72 + 0.28 * Math.pow(y, 0.55);
    return [Math.cos(a) * 0.215 * k, Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.7) * 0.43 * k];
  };
  m.surface(32, 6, (u, v) => { const [x, z] = hull(-u * Math.PI * 2, v); return [x, 0.38 + v * 0.27, z]; }, paint, { closeU: true });
  m.surface(32, 6, (u, v) => { const [x, z] = hull(u * Math.PI * 2, v); return [x * 0.95, 0.39 + v * 0.26, z * 0.97]; }, M.cloth(0x9a917c), { closeU: true });
  m.plate(Array.from({ length: 20 }, (_, i) => hull((i / 20) * Math.PI * 2, 0)), 0.012, paint, { at: [0, 0.38, 0], rot: [-90, 0, 0] });
  strand(m, Array.from({ length: 33 }, (_, i) => { const [x, z] = hull((i / 32) * Math.PI * 2, 1); return [x, 0.655, z] as V3; }), 0.009, chrome, { sides: 6, segs: 48 });
  // Folding hood at the handle end, on its hoops
  const hood = M.cloth(color, { rough: 0.8 });
  const arch = (t: number, a: number): V3 => {
    const tilt = mix(-0.15, 1.5, t);
    const y = Math.sin(a) * 0.36;
    return [Math.cos(a) * 0.222, 0.65 + y * Math.cos(tilt - 0.75) + 0.02, -0.12 - Math.sin(tilt) * 0.28 * Math.pow(Math.sin(a), 0.5)];
  };
  m.surface(18, 9, (u, v) => { const p = arch(v, Math.PI * (1 - u)); const fold = 1 - 0.05 * Math.sin((v * 3 % 1) * Math.PI); return [p[0] * fold, 0.65 + (p[1] - 0.65) * fold, p[2]]; }, hood, { leaf: true });
  for (let i = 0; i <= 3; i++) m.tube(Array.from({ length: 11 }, (_, k) => arch(i / 3, (Math.PI * k) / 10)), 0.0055, chrome, { sides: 5, segments: 16 });
  const s = full(0.24, 0.17, seed);
  const g = new Model();
  weave(g, s, { density: 0.6, soft: 0.62, buds: 5, scarves: 1 });
  m.add(g, { at: [0, 0.53, 0.06], scale: [0.88, 1, 1.42] });
  m.add(plushRabbit(0x857b6b), { at: [0.03, 0.62, 0.33], rot: [-8, 168, 0], scale: 0.8 });
  // Roots down the wheels: it is not going anywhere
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.5;
    const [x, z] = hull(a, 1);
    strand(m, [[x * 0.9, 0.66, z * 0.92], [x * 1.05, 0.6, z * 1.03], [x * 1.08, 0.33, z * 1.02], [x * 1.25, 0.02, z * 1.08], [x * 1.9, 0.008, z * 1.3]], taper(0.022, 0.004, 0.7), i % 3 ? HIVE.resin : HIVE.warm, { sides: 5, segs: 18, lump: 0.38, seed: i });
  }
  m.solid(0.5, 0.7, 0.9);
});

/** In an open suitcase: whoever packed it had packed warm things */
export const nestInSuitcase = prop((m, color: number = 0x7a5a34, seed: number = 7) => {
  const skin = M.leather(color, { wear: 0.6 });
  const W = 0.78;
  const D = 0.5;
  const H = 0.17;
  m.box(W, 0.014, D, skin, { at: [0, 0, 0] });
  for (const s of [-1, 1]) {
    m.box(0.014, H, D, skin, { at: [s * (W / 2 - 0.007), 0, 0], bevel: 0.004 });
    m.box(W, H, 0.014, skin, { at: [0, 0, s * (D / 2 - 0.007)], bevel: 0.004 });
    for (const e of [-1, 1]) m.box(0.07, 0.07, 0.07, M.leather(0x3a2416), { at: [e * (W / 2 - 0.03), 0, s * (D / 2 - 0.03)], bevel: 0.016 });
  }
  // Lid leaning back on its hinges, lined with striped paper
  const lid = new Model();
  lid.box(W, H * 0.6, D, skin, { bevel: 0.02 });
  lid.box(W - 0.04, 0.004, D - 0.04, M.cloth(0x8a7f68), { at: [0, H * 0.6, 0], bevel: 0 });
  for (let i = -5; i <= 5; i++) lid.box(0.012, 0.002, D - 0.05, M.cloth(0x6a3a34), { at: [i * 0.064, H * 0.6 + 0.004, 0], bevel: 0 });
  lid.box(W - 0.06, 0.012, 0.03, M.leather(0x3a2416), { at: [0, H * 0.6 + 0.003, 0.02] });
  m.add(lid, { at: [0, H + D / 2 - 0.03, -D / 2 - 0.09], rot: [82, 0, 0] });
  m.tube([[-0.07, 0.1, D / 2], [-0.06, 0.09, D / 2 + 0.04], [0.06, 0.09, D / 2 + 0.04], [0.07, 0.1, D / 2]], 0.01, M.leather(0x3a2416), { corner: 0.02 });
  for (const x of [-0.24, 0.24]) m.box(0.05, 0.035, 0.014, M.steel(TINT.brass), { at: [x, H - 0.05, D / 2] });
  const s = full(0.235, 0.21, seed);
  const g = new Model();
  weave(g, s, { density: 0.65, soft: 0.62, buds: 5, scarves: 1 });
  g.add(paperRocket(4, 0.2), { at: [-0.13, 0.15, -0.12], rot: [16, 0, 20] });
  m.add(g, { at: [0, 0.05, 0.01], scale: [1.42, 1, 0.94] });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    strand(m, [[Math.cos(a) * W * 0.44, H, Math.sin(a) * D * 0.42], [Math.cos(a) * W * 0.56, H * 0.9, Math.sin(a) * D * 0.56], [Math.cos(a) * W * 0.7, 0.01, Math.sin(a) * D * 0.8]], taper(0.018, 0.004), HIVE.resin, { sides: 5, segs: 11, lump: 0.35, seed: i });
  }
});

export const samples = (): Samples => ({
  'nest 1.7 m': cradleNest(1.7, 1),
  'nest 1.3 m': cradleNest(1.3, 2),
  'nest 2.2 m': cradleNest(2.2, 3),
  'great nest': greatNest(3, 4),
  'half built nest': nestHalfBuilt(1.7, 6),
  'nest on a desk': nestOnDesk(2),
  'nest in a drawer': nestInDrawer(),
  'nest in a pram': nestInPram(),
  'nest in a suitcase': nestInSuitcase(),
  'soft pile': softPile(1, 6),
  cushion: cushion(0.42, 0.42, 0x7c4436, 1),
  'teddy bear': teddyBear(),
  'plush rabbit': plushRabbit(),
  'plush squid': plushSquid(),
});
