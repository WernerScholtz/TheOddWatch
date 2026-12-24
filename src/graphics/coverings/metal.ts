import { type Recipe, type Rgb, T, clamp, clouds, dice, fibres, fract, len, look, mix, pick, set, shade, step, strokes, tile, tone, toward } from './kit';

/** Decks of the working ship: plate, tread, grating, cast iron. */

const STEEL: Rgb = [0.5, 0.5, 0.51];
const RUST: Rgb = [0.34, 0.2, 0.12];
const SOOT: Rgb = [0.07, 0.065, 0.06];
const WELD: Rgb = [0.33, 0.32, 0.33];
const BLUED: Rgb = [0.27, 0.25, 0.3];
const BRIGHT: Rgb = [0.72, 0.73, 0.71];

/** Ship's deck plate with raised lozenges, welded every 1.6 m, paint gone from the tops. Colours: steel, paint left in the corners */
const tread: Recipe = {
  size: 3.2,
  relief: 0.017,
  colors: [0x7d8182, 0x4d5650],
  shuffle: { kind: 'grid', w: 1.6, h: 1.6, turn: true },
  worn: { color: 0xa3a5a2, amount: 0.45, rough: 0.34 },
  grain: 0.8,
  wet: true,
  make([a, b]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const r = dice(4, 3, 201);
    return (x, y, o) => {
      tile(x, y, 1.6, 1.6, 2, 2);
      const { d } = T;
      const id = T.id * 3;
      const Q = 0.08;
      const gx = Math.floor(T.u / Q);
      const gy = Math.floor(T.v / Q);
      const lx = T.u - (gx + 0.5) * Q;
      const ly = T.v - (gy + 0.5) * Q;
      const flip = ((gx + gy) & 1) === 0 ? 1 : -1;
      const p = (lx + ly * flip) * 0.7071;
      const q = (ly - lx * flip) * 0.7071;
      const s2 = (p * p) / 0.00125 + (q * q) / 0.000092;
      const bar = s2 < 1.1 && d > 0.035 ? (1 - step(0.62, 1.05, Math.sqrt(s2))) * step(0.035, 0.05, d) : 0;
      const w = look(big, x / 3.2, y / 3.2);
      const m = pick(mid, x / 1.6, y / 1.6);
      const f = pick(fine, x / 0.4, y / 0.4);
      set(o, a, 0.84 + r[id] * 0.16 + (f - 0.5) * 0.16 + (m - 0.5) * 0.1);
      const paint = step(0.42, 0.56, m * 0.6 + w * 0.3 + (f - 0.5) * 0.16 + (d < 0.3 ? (1 - step(0.05, 0.3, d)) * 0.16 : 0)) * (1 - bar);
      toward(o, b, paint * 0.8);
      const rust = pick(mid, x / 3.2 + 0.3, y / 3.2) + (f - 0.5) * 0.12;
      if (rust > 0.8) toward(o, RUST, step(0.8, 0.97, rust) * (1 - bar) * 0.5);
      if (bar > 0) toward(o, BRIGHT, bar * 0.4);
      // Weld between two plates: a row of little scales, blued beside it
      let seam = 0;
      let scale = 0;
      if (d < 0.045) {
        seam = 1 - step(0.006, 0.013, d);
        const along = Math.min(T.u, 1.6 - T.u) < Math.min(T.v, 1.6 - T.v) ? T.v : T.u;
        scale = seam > 0 ? 0.5 + 0.5 * Math.sin(along * 420 + d * 120) : 0;
        toward(o, WELD, seam * 0.6);
        toward(o, BLUED, (step(0.01, 0.014, d) - step(0.014, 0.045, d)) * 0.3);
      }
      o.metal = clamp(0.9 - paint * 0.85 - (1 - bar) * 0.1);
      o.h = 0.42 + bar * 0.42 + seam * (0.12 + scale * 0.14) + (f - 0.5) * 0.05 + paint * 0.04;
      o.rough = mix(0.5 + (f - 0.5) * 0.18 + (m - 0.5) * 0.12, 0.34, bar) + paint * 0.12;
    };
  },
};

/** Open steel grating, bars three fingers apart; the deck shader shows what lies below. Colours: bar, frame */
const grating: Recipe = {
  size: 2.4,
  relief: 0.03,
  colors: [0x8a8e8f, 0x6b7072],
  shuffle: { kind: 'grid', w: 1.2, h: 0.8 },
  worn: { color: 0xa9aba8, amount: 0.4, rough: 0.36 },
  grain: 0.4,
  cavity: 0.2,
  deep: 0.55,
  make([a, b]) {
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    return (x, y, o) => {
      tile(x, y, 1.2, 0.8, 2, 3);
      const { u, v, d } = T;
      const m = pick(mid, x / 1.2, y / 1.2);
      const f = pick(fine, x / 0.6, y / 0.6);
      const P = 1.2 / 34;
      const gu = Math.abs(u / P - Math.floor(u / P) - 0.5) * P;
      const bar = 1 - step(0.0034, 0.0062, gu);
      const R = 0.8 / 8;
      const gv = v / R - Math.floor(v / R) - 0.5;
      // Cross rods are square and twisted, so they catch the light in beads
      const twist = 0.0035 + 0.0015 * Math.sin(u * 300);
      const rod = 1 - step(twist, twist + 0.003, Math.abs(gv) * R);
      const frame = 1 - step(0.016, 0.02, d);
      const gap = 1 - step(0.002, 0.005, d);
      const metal = Math.max(bar, rod * 0.8, frame);
      set(o, frame > 0.5 ? b : a, 0.8 + (f - 0.5) * 0.2 + (m - 0.5) * 0.2);
      tone(o, 0.37, 0.21, 0.11, step(0.66, 0.92, m + (f - 0.5) * 0.3) * 0.6);
      // Clips that hold the panel down
      const cu = Math.min(u, 1.2 - u) - 0.09;
      const cv = Math.min(v, 0.8 - v) - 0.06;
      const clip = 1 - step(0.026, 0.03, Math.max(Math.abs(cu), Math.abs(cv)));
      const bolt = 1 - step(0.01, 0.013, len(cu, cv));
      if (clip > 0) set(o, b, 0.95 + bolt * 0.35);
      const solid = Math.max(metal, clip) * (1 - gap);
      shade(o, solid);
      if (solid < 0.5) tone(o, 0.02, 0.022, 0.025, 1 - solid * 2);
      o.metal = 0.85 * solid;
      o.h = solid * (0.82 + clip * 0.1 + bolt * 0.08 - (rod > bar && frame < 0.5 ? 0.08 : 0));
      o.rough = mix(0.95, 0.42 + (f - 0.5) * 0.2 + step(0.7, 0.92, m) * 0.3, solid);
    };
  },
};

/** Hull plates riveted over each other, the paint of several refits worn through. Colours: paint, older paint, steel */
const plate: Recipe = {
  size: 3.2,
  relief: 0.02,
  colors: [0x55625f, 0x7a4a34, 0x7f8384],
  shuffle: { kind: 'grid', w: 1.6, h: 0.8, shift: 0.5, step: [1, 2] },
  worn: { color: 0x8d9091, amount: 0.6, rough: 0.38 },
  grain: 0.9,
  wet: true,
  make([a, b, c], px) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const marks = strokes(px, 3.2, 90, 0.35, 0.004, 211, 0.3);
    const r = dice(8, 4, 213);
    return (x, y, o, i) => {
      tile(x, y, 1.6, 0.8, 2, 4, 0.5);
      const id = T.id * 4;
      const { u, v } = T;
      const w = look(big, x / 3.2, y / 3.2);
      const m = pick(mid, x / 1.6, y / 1.6);
      const f = pick(fine, x / 0.4, y / 0.4);
      // Two of the four edges lie on top of the neighbour
      const lap = step(0.0015, 0.006, Math.min(u, v));
      const ru = Math.min(u, 1.6 - u);
      const rv = Math.min(v, 0.8 - v);
      const near = 0.035;
      let rq = 9;
      if (Math.abs(rv - near) < 0.02) rq = len(rv - near, (fract(u / 0.08) - 0.5) * 0.08);
      if (Math.abs(ru - near) < 0.02) rq = Math.min(rq, len(ru - near, (fract(v / 0.08) - 0.5) * 0.08));
      const head = rq < 0.014 ? Math.sqrt(1 - (rq / 0.014) * (rq / 0.014)) : 0;
      const wear = m * 0.5 + (f - 0.5) * 0.34 + w * 0.26 + head * 0.34 + marks[i] * 0.55 + (ru < 0.012 || rv < 0.012 ? (1 - step(0.004, 0.012, Math.min(ru, rv))) * 0.2 : 0);
      set(o, a, 0.88 + r[id] * 0.2 + (f - 0.5) * 0.1);
      const under = step(0.58, 0.62, wear);
      toward(o, b, under);
      const bare = step(0.68, 0.73, wear);
      toward(o, c, bare);
      tone(o, 0.33, 0.19, 0.11, step(0.6, 0.72, wear) * (1 - bare) * 0.35 + (rq < 0.03 && rq > 0.013 ? 0.3 : 0));
      const dent = step(0.75, 1, look(big, x / 3.2 + r[id + 1], y / 3.2)) * 0.16;
      o.metal = bare * 0.9;
      o.h = 0.4 + (r[id + 2] - 0.5) * 0.06 + head * 0.34 - (1 - lap) * 0.32 - dent - under * 0.02 - bare * 0.02 + (f - 0.5) * 0.03 + ((u - v) * 0.02);
      o.rough = mix(0.56 + (f - 0.5) * 0.14 + (m - 0.5) * 0.12, 0.4 + (f - 0.5) * 0.2, bare) + (1 - lap) * 0.2;
    };
  },
};

/** Foundry floor of cast-iron plates, square studs, a number cast into each. Colour: iron */
const iron: Recipe = {
  size: 3.2,
  relief: 0.024,
  colors: [0x47474a],
  shuffle: { kind: 'grid', w: 0.8, h: 0.8, turn: true },
  worn: { color: 0x77777a, amount: 0.5, rough: 0.36 },
  grain: 1.3,
  wet: true,
  make([a]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const r = dice(16, 4, 221);
    return (x, y, o) => {
      tile(x, y, 0.8, 0.8, 4, 4);
      const id = T.id * 4;
      const { u, v, d } = T;
      const w = look(big, x / 3.2, y / 3.2);
      const m = pick(mid, x / 0.8, y / 0.8);
      const f = pick(fine, x / 0.4, y / 0.4);
      const cx = u - 0.4;
      const cy = v - 0.4;
      const cr = Math.sqrt(cx * cx + cy * cy);
      // Studs everywhere but on the rim and round the boss in the middle
      const P = 0.05;
      const su = Math.abs(fract(u / P) - 0.5) * P;
      const sv = Math.abs(fract(v / P) - 0.5) * P;
      const most = su > sv ? su : sv;
      const stud = most < 0.0185 && d > 0.045 && cr > 0.125 ? (1 - step(0.0135, 0.0185, most)) * step(0.045, 0.052, d) * step(0.125, 0.132, cr) : 0;
      const rim = d < 0.044 ? 1 - step(0.038, 0.044, d) : 0;
      const boss = cr < 0.118 ? step(0.118, 0.112, cr) : 0;
      const ringLine = cr < 0.101 && cr > 0.087 ? 1 - step(0.004, 0.007, Math.abs(cr - 0.094)) : 0;
      // The foundry's mark: a five-spoked star, plainer from plate to plate
      const spoke = cr < 0.08 && cr > 0.012 ? 1 - step(0.004, 0.008, Math.abs(Math.sin((Math.atan2(cy, cx) + r[id] * 6) * 2.5)) * cr * 0.42) : 0;
      const bu = Math.min(u, 0.8 - u) - 0.075;
      const bv = Math.min(v, 0.8 - v) - 0.075;
      const bolt = Math.sqrt(bu * bu + bv * bv);
      const up = Math.max(stud, rim, ringLine * 0.8, spoke * 0.9);
      set(o, a, 0.78 + r[id + 1] * 0.26 + (f - 0.5) * 0.3 + (m - 0.5) * 0.12);
      const shine = up > 0 ? up * step(0.25, 0.75, m) : 0;
      if (shine > 0) toward(o, STEEL, shine * 0.34);
      const rust = pick(mid, x / 1.6 + 0.4, y / 1.6);
      if (rust > 0.66) toward(o, RUST, step(0.66, 0.95, rust) * (1 - up) * 0.6);
      toward(o, SOOT, (1 - up) * (0.25 + w * 0.2));
      let hole = 0;
      let head = 0;
      if (bolt < 0.021) {
        hole = 1 - step(0.018, 0.021, bolt);
        head = 1 - step(0.012, 0.015, bolt);
        if (hole > 0) set(o, a, 0.5 + head * 0.7);
      }
      const joint = d < 0.0065 ? 1 - step(0.003, 0.0065, d) : 0;
      if (joint > 0) toward(o, SOOT, joint * 0.95);
      o.metal = clamp(0.35 + up * 0.5 - joint * 0.4);
      o.h = 0.36 + up * 0.36 + boss * 0.04 - joint * 0.34 - hole * 0.16 + head * 0.12 + (f - 0.5) * 0.09 + (r[id + 2] - 0.5) * 0.08 + cx * (r[id + 3] - 0.5) * 0.2;
      o.rough = mix(0.72 + (f - 0.5) * 0.16, 0.46, shine) + joint * 0.2;
    };
  },
};

/** Brushed plate of a clean machine room, bolted at the corners. Colour: metal */
const brushed: Recipe = {
  size: 2.4,
  relief: 0.007,
  colors: [0x8f9494],
  shuffle: { kind: 'grid', w: 1.2, h: 0.6, step: [1, 1] },
  worn: { color: 0x9da09e, amount: 0.3, rough: 0.42 },
  grain: 0.5,
  wet: true,
  make([a], px) {
    const brush = fibres(23, 200, 2);
    const mid = clouds(5, 5, 5);
    const marks = strokes(px, 2.4, 120, 0.22, 0.003, 231, 0.4);
    const r = dice(8, 2, 233);
    return (x, y, o, i) => {
      tile(x, y, 1.2, 0.6, 2, 4);
      const id = T.id * 2;
      const { u, v, d } = T;
      const g = look(brush, y / 0.6 + r[id], x / 2.4);
      const m = pick(mid, x / 1.2, y / 1.2);
      set(o, a, 0.88 + r[id] * 0.12 + (g - 0.5) * 0.16 + (m - 0.5) * 0.08);
      tone(o, 0.72, 0.73, 0.72, marks[i] * 0.4);
      const bu = Math.min(u, 1.2 - u) - 0.04;
      const bv = Math.min(v, 0.6 - v) - 0.04;
      const q = Math.sqrt(bu * bu + bv * bv);
      const head = 1 - step(0.011, 0.0135, q);
      tone(o, 0.3, 0.31, 0.31, (step(0.0125, 0.014, q) - step(0.014, 0.019, q)) * 0.8);
      const slot = head * (1 - step(0.0015, 0.003, Math.abs(bu + bv * (r[id + 1] - 0.5))));
      const joint = 1 - step(0.002, 0.005, d);
      tone(o, 0.05, 0.05, 0.055, Math.max(joint * 0.92, slot * 0.7));
      o.metal = 0.85 * (1 - joint);
      o.h = 0.6 + (g - 0.5) * 0.06 - joint * 0.5 + head * 0.18 - slot * 0.2 - marks[i] * 0.08;
      o.rough = 0.36 + (g - 0.5) * 0.16 + (m - 0.5) * 0.14 + joint * 0.4;
    };
  },
};

export const METAL = { tread, grating, plate, iron, brushed };
