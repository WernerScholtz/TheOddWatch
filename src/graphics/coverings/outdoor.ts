import { type Recipe, type Rgb, T, cells, chips, clamp, clouds, dice, fract, look, mix, pick, set, shade, step, strokes, tile, tone, toward } from './kit';

/** Ground for streets, yards, gardens and furnaces: stone, tar, earth and fire. */

const LAP: Rgb = [0.4, 0.4, 0.38];
const BLACK: Rgb = [0.05, 0.03, 0.03];

/** Granite setts in rows, crowns polished by wheels, sand in the joints. Colours: stone, warm stone, joint */
const cobbles: Recipe = {
  size: 3.2,
  relief: 0.034,
  colors: [0x6b6c6b, 0x6a6058, 0x37322a],
  shuffle: { kind: 'grid', w: 0.16, h: 3.2 / 26, shift: 0.5, step: [1, 2] },
  worn: { color: 0x7d7b76, amount: 0.4, rough: 0.42 },
  grain: 1.2,
  cavity: 0.7,
  wet: true,
  make([a, b, j]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const r = dice(20 * 26, 6, 101);
    return (x, y, o) => {
      // Stones wander a little off their row, but stay in their own bed
      tile(x, y, 0.16, 3.2 / 26, 20, 26, 0.5);
      const f = pick(fine, x / 0.4, y / 0.4);
      const m = pick(mid, x / 0.4, y / 0.4);
      const id = T.id * 6;
      const cu = 0.08 + (r[id] - 0.5) * 0.02;
      const cv = 0.0615 + (r[id + 1] - 0.5) * 0.012;
      const hu = 0.06 + r[id + 2] * 0.013;
      const hv = 0.047 + r[id + 3] * 0.009;
      const p = Math.abs(T.u - cu) / hu + (m - 0.5) * 0.12;
      const q = Math.abs(T.v - cv) / hv + (f - 0.5) * 0.08;
      const p2 = p * p;
      const q2 = q * q;
      // Between a box and an oval, as a split and rounded stone is
      const e = p2 * p2 + q2 * q2;
      const stone = 1 - step(0.86, 1.2, e + (m - 0.5) * 0.3);
      const dome = clamp(1 - e * 0.8);
      const t = r[id + 4];
      const w = pick(big, x / 1.6, y / 1.6);
      set(o, j, 0.7 + w * 0.5 + (f - 0.5) * 0.5);
      if (stone > 0) {
        const c = t > 0.7 ? b : a;
        const k = 0.74 + r[id + 5] * 0.42 + (f - 0.5) * 0.3 + (m - 0.5) * 0.24;
        o.r = mix(o.r, c[0] * k, stone);
        o.g = mix(o.g, c[1] * k, stone);
        o.b = mix(o.b, c[2] * k, stone);
        tone(o, 0.62, 0.61, 0.58, dome * dome * 0.12 * stone);
      }
      o.h = 0.1 + (f - 0.5) * 0.08 + stone * (0.34 + dome * 0.4 + (t - 0.5) * 0.14 + (T.u - cu) * (r[id + 1] - 0.5) * 2.4);
      o.rough = mix(0.96, 0.62 - dome * 0.12 + (f - 0.5) * 0.2, stone);
    };
  },
};

/** Street asphalt: one square in four was dug up and patched, one has cracked. Colours: tar, stone, patch */
const asphalt: Recipe = {
  size: 6,
  relief: 0.018,
  colors: [0x34353a, 0x77756f, 0x26272b],
  shuffle: { kind: 'grid', w: 3, h: 3, turn: true },
  worn: { color: 0x55544f, amount: 0.38, rough: 0.72 },
  grain: 1.6,
  wet: true,
  make([a, b, c], px) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const grit = chips(px, 6, 46000, 0.005, 0.014, 111);
    const crack = cells(113, 5, 0.95);
    return (x, y, o, i) => {
      const w = pick(big, x / 3, y / 3);
      const m = pick(mid, x / 1.5, y / 1.5);
      const f = pick(fine, x / 0.75, y / 0.75);
      const id = grit.id[i];
      const cu = x - Math.floor(x / 3) * 3;
      const cv = y - Math.floor(y / 3) * 3;
      const which = (x < 3 ? 0 : 1) + (y < 3 ? 0 : 2);
      set(o, a, 0.84 + (w - 0.5) * 0.16 + (m - 0.5) * 0.16 + (f - 0.5) * 0.2);
      let h = 0.5 + (f - 0.5) * 0.24 + (m - 0.5) * 0.12;
      let rough = 0.86 + (f - 0.5) * 0.14;
      if (id) {
        const up = grit.h[i];
        toward(o, id > 236 ? [0.5, 0.44, 0.38] : b, 0.12 + (id / 255) * (id / 255) * 0.6);
        h += Math.min(0.2, up * 0.5);
        rough -= 0.12;
      }
      if (which === 1) {
        // The patch: newer, darker, finer, sealed with a band of tar
        const wob = (m - 0.5) * 0.05;
        const d = Math.min(cu - 0.42, 2.5 - cu, cv - 0.7, 2.1 - cv) + wob;
        const inside = step(-0.006, 0.006, d);
        if (inside > 0) {
          const k = id ? 0.35 : 0;
          o.r = mix(o.r, mix(c[0], b[0], k * 0.4) * (0.9 + f * 0.24), inside);
          o.g = mix(o.g, mix(c[1], b[1], k * 0.4) * (0.9 + f * 0.24), inside);
          o.b = mix(o.b, mix(c[2], b[2], k * 0.4) * (0.9 + f * 0.24), inside);
          h += 0.12 * inside;
        }
        const seal = 1 - step(0.03, 0.045, Math.abs(d));
        tone(o, 0.06, 0.06, 0.07, seal * 0.85);
        h += seal * 0.1;
        rough = mix(rough, 0.38, seal);
      } else if (which === 2) {
        const e = look(crack.edge, x / 6 + (f - 0.5) * 0.008, y / 6 + (m - 0.5) * 0.02);
        const away = Math.min(cu, 3 - cu, cv, 3 - cv);
        const gap = (1 - step(0.004, 0.014, e)) * step(0, 0.3, away) * step(0.25, 0.5, w);
        tone(o, 0.05, 0.05, 0.05, gap * 0.9);
        h -= gap * 0.5;
      }
      o.h = h;
      o.rough = rough;
    };
  },
};

/** Cast paving slabs 80 by 60 cm, one or two cracked, all a little out of level. Colours: slab, joint */
const paving: Recipe = {
  size: 4.8,
  relief: 0.016,
  colors: [0x8d887c, 0x37322a],
  shuffle: { kind: 'grid', w: 0.8, h: 0.6, shift: 0.5, step: [1, 2] },
  worn: { color: 0x9a9588, amount: 0.4, rough: 0.6 },
  grain: 1.3,
  wet: true,
  make([a, j], px) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const grit = chips(px, 4.8, 16000, 0.003, 0.008, 121);
    const crack = cells(123, 7, 0.95);
    const r = dice(48, 6, 127);
    return (x, y, o, i) => {
      tile(x, y, 0.8, 0.6, 6, 8, 0.5);
      const id = T.id * 6;
      const { u, v } = T;
      const w = pick(big, x / 2.4, y / 2.4);
      const m = pick(mid, x / 1.2, y / 1.2);
      const f = pick(fine, x / 0.6, y / 0.6);
      const d = T.d + (f - 0.5) * 0.004;
      set(o, a, 0.8 + r[id] * 0.24 + (m - 0.5) * 0.18 + (f - 0.5) * 0.14);
      o.b *= 0.94 + r[id + 1] * 0.12;
      if (grit.id[i]) shade(o, 0.8 + (grit.id[i] / 255) * 0.42);
      // Rain and boots leave the middle clean and the edges dark
      tone(o, 0.27, 0.25, 0.2, (1 - step(0.006, 0.07, d)) * 0.35 * (0.4 + w));
      const e = r[id + 2] > 0.86 ? look(crack.edge, x / 4.8 + (f - 0.5) * 0.006, y / 4.8) : 1;
      const gap = 1 - step(0.003, 0.012, e);
      tone(o, 0.12, 0.11, 0.09, gap * 0.85);
      const joint = 1 - step(0.004, 0.009, d);
      tone(o, j[0] * (0.7 + w * 0.6), j[1] * (0.7 + w * 0.65), j[2] * (0.7 + w * 0.5), joint);
      const tip = (u - 0.4) * (r[id + 3] - 0.5) * 0.36 + (v - 0.3) * (r[id + 4] - 0.5) * 0.4;
      o.h = 0.12 + (0.55 + tip + (r[id + 5] - 0.5) * 0.12) * step(0.003, 0.016, d) + (f - 0.5) * 0.1 - gap * 0.4;
      o.rough = mix(0.76 + (f - 0.5) * 0.16 + (m - 0.5) * 0.1, 0.96, joint);
    };
  },
};

/** Poured concrete in bays of 2.4 m: trowel arcs, sawn joints, a crack, plugged holes of the forms. Colours: concrete, joint */
const concrete: Recipe = {
  size: 4.8,
  relief: 0.014,
  colors: [0x84827b, 0x34322e],
  shuffle: { kind: 'grid', w: 2.4, h: 2.4, turn: true },
  worn: { color: 0x74716a, amount: 0.45, rough: 0.42 },
  grain: 1.1,
  wet: true,
  make([a, j]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const crack = cells(133, 5, 0.95);
    const r = dice(4, 4, 137);
    return (x, y, o) => {
      tile(x, y, 2.4, 2.4, 2, 2);
      const id = T.id * 4;
      const { u, v, d } = T;
      const w = look(big, x / 4.8, y / 4.8);
      const m = pick(mid, x / 1.6, y / 1.6);
      const f = pick(fine, x / 0.6, y / 0.6);
      set(o, a, 0.86 + r[id] * 0.12 + (w - 0.5) * 0.2 + (m - 0.5) * 0.14 + (f - 0.5) * 0.1);
      // Sweeps of the trowel, from where somebody knelt
      const cx = u - (r[id + 1] < 0.5 ? -0.3 : 2.7);
      const cy = v - (0.6 + r[id + 2] * 1.2);
      const ring = Math.sqrt(cx * cx + cy * cy);
      const arc = Math.abs(fract(ring / 0.34 + (m - 0.5) * 0.25) - 0.5) * 2;
      const lap = arc > 0.9 && w > 0.35 ? step(0.9, 1, arc) * step(0.35, 0.8, w) : 0;
      if (lap > 0) toward(o, LAP, lap * 0.3);
      // Air holes
      const pore = pick(fine, x / 0.9 + 0.3, y / 0.9) > 0.975 && m > 0.5 ? 1 : 0;
      if (pore) shade(o, 0.6);
      let gap = 0;
      if (T.id === 1 || T.id === 2) {
        const e = look(crack.edge, x / 4.8 + (f - 0.5) * 0.006 + (m - 0.5) * 0.012, y / 4.8 + (m - 0.5) * 0.012);
        if (e < 0.06) {
          gap = (1 - step(0.002, 0.011, e)) * step(0.0, 0.1, d) * step(0.35, 0.6, look(big, x / 4.8 + 0.5, y / 4.8));
          tone(o, 0.13, 0.12, 0.11, gap * 0.9);
          tone(o, 0.33, 0.31, 0.27, (1 - step(0.01, 0.06, e)) * 0.25 * step(0.4, 0.6, w));
        }
      }
      const hu = Math.min(u, 2.4 - u) - 0.4;
      const hv = Math.min(v, 2.4 - v) - 0.4;
      const plug = Math.sqrt(hu * hu + hv * hv);
      let hole = 0;
      if (plug < 0.033) {
        hole = 1 - step(0.024, 0.028, plug);
        tone(o, 0.46, 0.45, 0.42, hole * 0.7);
        tone(o, 0.16, 0.15, 0.14, (step(0.022, 0.027, plug) - step(0.027, 0.033, plug)) * 0.8);
      }
      const joint = d < 0.006 ? 1 - step(0.003, 0.006, d) : 0;
      if (joint > 0) toward(o, j, joint * 0.95);
      o.h = 0.62 + (w - 0.5) * 0.2 + (m - 0.5) * 0.08 + (f - 0.5) * 0.06 + lap * 0.05 - gap * 0.4 - joint * 0.5 - pore * 0.12 - hole * 0.08;
      o.rough = 0.68 + (m - 0.5) * 0.18 + (f - 0.5) * 0.14 - lap * 0.14 + joint * 0.2;
    };
  },
};

/** Trodden earth with gravel in it and the odd root. Colours: earth, dry earth, stone */
const soil: Recipe = {
  size: 3.2,
  relief: 0.05,
  colors: [0x43321f, 0x6a5337, 0x827a6c],
  shuffle: { kind: 'ragged', w: 0.8, h: 0.8 },
  worn: { color: 0x71593c, amount: 0.55, rough: 0.9 },
  grain: 1.8,
  cavity: 0.7,
  wet: true,
  make([a, b, c], px) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const small = chips(px, 3.2, 5200, 0.005, 0.013, 141, 0.5);
    const large = chips(px, 3.2, 420, 0.014, 0.034, 143, 0.55);
    const twigs = strokes(px, 3.2, 40, 0.16, 0.005, 149, 0.8);
    return (x, y, o, i) => {
      const w = look(big, x / 3.2, y / 3.2);
      const m = pick(mid, x / 1.6, y / 1.6);
      const f = pick(fine, x / 0.4, y / 0.4);
      const g = pick(fine, x / 0.16 + 0.4, y / 0.16);
      set(o, a, 0.72 + f * 0.36 + (g - 0.5) * 0.3 + (m - 0.5) * 0.2);
      toward(o, b, step(0.4, 0.9, w * 0.4 + m * 0.6) * 0.6);
      let h = 0.24 + (m - 0.5) * 0.14 + (f - 0.5) * 0.16 + (g - 0.5) * 0.1;
      let rough = 0.97;
      const l = large.id[i];
      const s = l ? 0 : small.id[i];
      if (l || s) {
        const id = l || s;
        const up = (l ? large.h[i] : small.h[i]) * (l ? 1 : 0.6);
        const k = 0.6 + (((id * 53) % 97) / 97) * 0.6 + (f - 0.5) * 0.24;
        const warm = ((id * 31) % 71) / 71;
        o.r = c[0] * k;
        o.g = c[1] * k * (1 - warm * 0.08);
        o.b = c[2] * k * (1 - warm * 0.22);
        h += Math.min(0.4, Math.sqrt(up) * 0.42);
        rough = 0.72;
      }
      const t = twigs[i];
      if (t > 0.1) {
        tone(o, 0.2, 0.14, 0.09, Math.min(1, t * 1.6));
        h += t * 0.12;
      }
      o.h = h;
      o.rough = rough;
    };
  },
};

/** Old flagstones with moss grown thick between them. Colours: stone, moss, young moss */
const moss: Recipe = {
  size: 4,
  relief: 0.045,
  colors: [0x77756a, 0x363f22, 0x5d6535],
  shuffle: { kind: 'grid', w: 1, h: 0.4, shift: 0.5, step: [1, 2] },
  worn: { color: 0x858275, amount: 0.3, rough: 0.7 },
  grain: 1.6,
  cavity: 0.6,
  wet: true,
  make([a, b, c]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const tuft = cells(153, 40);
    const r = dice(80, 7, 157);
    const cut = dice(40, 3, 159);
    return (x, y, o) => {
      tile(x, y, 1, 0.4, 4, 10, 0.5);
      // One or two stones to a bed, split wherever the mason felt like it, the joint a little askew
      const bed = T.id * 3;
      const whole = cut[bed] > 0.82;
      const at = whole ? 1 : 0.32 + cut[bed + 1] * 0.36 + (T.v - 0.2) * (cut[bed + 2] - 0.5) * 0.5;
      const right = T.u > at;
      const id = (T.id * 2 + (right ? 1 : 0)) * 7;
      const w = pick(big, x / 2, y / 2);
      const m = pick(mid, x / 0.8, y / 0.8);
      const f = pick(fine, x / 0.4, y / 0.4);
      const u0 = right ? at : 0;
      const u1 = right ? 1 : at;
      const su = Math.min(T.u - u0, u1 - T.u);
      const sv = Math.min(T.v - (r[id] - 0.5) * 0.03, 0.4 - T.v - (r[id + 1] - 0.5) * 0.03);
      // Rounded corners, knocked edges
      const round = 0.05 + r[id + 2] * 0.05;
      const ku = Math.max(0, round - su + 0.018);
      const kv = Math.max(0, round - sv + 0.018);
      const d = (ku > 0 || kv > 0 ? round - Math.sqrt(ku * ku + kv * kv) : Math.min(su, sv) - 0.018) + (m - 0.5) * 0.034 + (f - 0.5) * 0.008;
      const stone = step(-0.004, 0.014, d);
      // Moss creeps over the rims, and on some stones right across
      const reach = 0.006 + w * 0.05 + (r[id + 3] > 0.8 ? step(0.35, 0.8, m) * 0.24 : 0);
      const green = 1 - step(reach * 0.5, reach + 0.012, d + (f - 0.5) * 0.034);
      const cushion = clamp(pick(tuft.edge, x / 1, y / 1) * 2.4);
      set(o, a, 0.72 + r[id + 4] * 0.32 + (f - 0.5) * 0.22 + (m - 0.5) * 0.22);
      o.b *= 0.92 + r[id + 5] * 0.16;
      tone(o, 0.6, 0.6, 0.52, step(0.86, 1, pick(mid, x / 1 + 0.4, y / 1)) * 0.35);
      if (green > 0) {
        const k = 0.5 + cushion * 0.46 + f * 0.4;
        const y1 = step(0.45, 1, f * 0.4 + cushion * 0.35 + w * 0.3) * 0.8;
        o.r = mix(o.r, mix(b[0], c[0], y1) * k, green);
        o.g = mix(o.g, mix(b[1], c[1], y1) * k, green);
        o.b = mix(o.b, mix(b[2], c[2], y1) * k, green);
      }
      o.h = 0.1 + stone * (0.4 + (r[id + 6] - 0.5) * 0.12 + (T.u - (u0 + u1) / 2) * (r[id + 1] - 0.5) * 0.4) + (f - 0.5) * 0.06 + green * (0.1 + cushion * 0.24 + (f - 0.5) * 0.14);
      o.rough = mix(0.8 + (f - 0.5) * 0.16, 0.98, green);
    };
  },
};

/** Lawn, kept short by a robot with scissors, thin where people cut the corner. Colours: grass, light grass, earth */
const lawn: Recipe = {
  size: 2.4,
  relief: 0.05,
  colors: [0x35491d, 0x6d8038, 0x4a3823],
  shuffle: { kind: 'ragged', w: 0.6, h: 0.6 },
  worn: { color: 0x5b4a2c, amount: 0.8, rough: 0.96 },
  grain: 1.8,
  cavity: 0.75,
  wet: true,
  make([a, b, c], px) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const size = 2.4;
    const out = new Float32Array(px * px);
    const hue = new Float32Array(px * px);
    const k = px / size;
    // Blade by blade: tips light, feet dark
    for (let n = 0; n < 34000; n++) {
      const r0 = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
      const r1 = Math.abs(Math.sin(n * 78.233) * 12543.1234) % 1;
      const r2 = Math.abs(Math.sin(n * 39.425) * 24634.6345) % 1;
      const r3 = Math.abs(Math.sin(n * 93.989) * 53758.3141) % 1;
      const a0 = r2 * 6.283;
      const len = (0.02 + r3 * 0.03) * k;
      const x0 = r0 * px;
      const y0 = r1 * px;
      const top = 0.45 + r3 * 0.55;
      for (let s = 0; s <= len; s += 0.8) {
        const t = s / len;
        const bend = a0 + t * (r3 - 0.5) * 1.4;
        const x = Math.floor(x0 + Math.cos(bend) * s) & (px - 1);
        const y = Math.floor(y0 + Math.sin(bend) * s) & (px - 1);
        const h = top * (0.3 + t * 0.7);
        for (let e = 0; e < (t < 0.7 ? 2 : 1); e++) {
          const i = y * px + ((x + e) & (px - 1));
          if (h > out[i]) {
            out[i] = h;
            hue[i] = r2 * 0.6 + r3 * 0.4;
          }
        }
      }
    }
    return (x, y, o, i) => {
      const w = look(big, x / 2.4, y / 2.4);
      const m = pick(mid, x / 1.2, y / 1.2);
      const h = out[i];
      if (h > 0.06) {
        set(o, a, 0.4 + h * 0.9);
        toward(o, b, clamp(hue[i] * 0.55 + h * 0.3 + (m - 0.5) * 0.3));
        if (hue[i] > 0.93) tone(o, 0.58, 0.5, 0.27, 0.6);
      } else set(o, c, 0.6 + m * 0.4);
      shade(o, 0.9 + w * 0.2);
      o.h = 0.1 + h * 0.75;
      o.rough = 0.92 - h * 0.14;
    };
  },
};

/** Furnace floor of firebrick, scorched, glazed where it ran hot. Colours: brick, burnt brick, joint */
const firebrick: Recipe = {
  size: 3.68,
  relief: 0.02,
  colors: [0x87694c, 0x4a3428, 0x2a221d],
  shuffle: { kind: 'grid', w: 0.23, h: 0.115, shift: 0.5, step: [1, 2] },
  worn: { color: 0x7a6249, amount: 0.4, rough: 0.72 },
  grain: 1.3,
  cavity: 0.65,
  make([a, b, j]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const r = dice(16 * 32, 5, 163);
    return (x, y, o) => {
      tile(x, y, 0.23, 0.115, 16, 32, 0.5);
      const id = T.id * 5;
      const w = look(big, x / 3.68, y / 3.68);
      const m = pick(mid, x / 0.92, y / 0.92);
      const f = pick(fine, x / 0.46, y / 0.46);
      const d = T.d + (f - 0.5) * 0.007 + (m - 0.5) * 0.003;
      set(o, a, 0.76 + r[id] * 0.4 + (f - 0.5) * 0.26 + (m - 0.5) * 0.14);
      const burnt = clamp(step(0.62, 0.95, r[id + 1]) * 0.8 + step(0.7, 0.95, m) * 0.4 - 0.05);
      toward(o, b, burnt * 0.85);
      if (r[id + 2] > 0.9) tone(o, 0.66, 0.55, 0.42, 0.5);
      // Melted slag ran into a few of the hollows and set like glass
      const melt = pick(mid, x / 3.68 + 0.3, y / 3.68) + (f - 0.5) * 0.05;
      const glaze = melt > 0.9 ? step(0.9, 0.95, melt) : 0;
      tone(o, 0.09, 0.075, 0.07, glaze * 0.8);
      const chip = r[id + 3] > 0.7 ? step(0.66, 0.78, pick(mid, x / 0.46, y / 0.46)) * (1 - step(0.01, 0.045, T.d)) : 0;
      tone(o, 0.6, 0.48, 0.35, chip * 0.6);
      const joint = 1 - step(0.0035, 0.008, d);
      tone(o, j[0] * (0.7 + w * 0.6), j[1] * (0.7 + w * 0.6), j[2] * (0.7 + w * 0.6), joint * (1 - glaze * 0.6));
      o.h = 0.14 + step(0.003, 0.012, d) * (0.56 + (r[id + 4] - 0.5) * 0.22) - chip * 0.24 + (f - 0.5) * 0.14 + glaze * 0.14;
      o.rough = mix(mix(0.88 + (f - 0.5) * 0.12, 0.95, joint), 0.2, glaze * 0.85);
    };
  },
};

/** Cooled slag: black plates that floated, cracked and froze, glassy here and there, dull red in the cracks. Colours: crust, crack, glass */
const slag: Recipe = {
  size: 4,
  relief: 0.09,
  colors: [0x2b2827, 0x5a2612, 0x15161a],
  shuffle: { kind: 'ragged', w: 1, h: 1 },
  worn: { color: 0x45403c, amount: 0.4, rough: 0.7 },
  grain: 1.8,
  cavity: 0.55,
  make([a, b, c]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const plates = cells(173, 8, 0.95);
    const bits = cells(175, 22, 0.95);
    return (x, y, o) => {
      const w = look(big, x / 4, y / 4);
      const m = pick(mid, x / 2, y / 2);
      const m2 = pick(mid, x / 2 + 0.5, y / 2 + 0.3);
      const f = pick(fine, x / 0.5, y / 0.5);
      const ux = x / 4 + (m - 0.5) * 0.05;
      const uy = y / 4 + (m2 - 0.5) * 0.05;
      const e = look(plates.edge, ux, uy);
      const e2 = pick(bits.edge, ux, uy);
      const id = pick(plates.id, ux, uy);
      const crack = 1 - step(0.012, 0.05 + m * 0.05, e);
      const split = e2 < 0.08 && m2 > 0.45 ? (1 - step(0.02, 0.08, e2)) * step(0.45, 0.7, m2) : 0;
      set(o, a, 0.7 + id * 0.36 + (f - 0.5) * 0.5 + (m - 0.5) * 0.2);
      if (f > 0.6) tone(o, 0.36, 0.31, 0.28, step(0.6, 1, f) * 0.22);
      // Folds, where the skin wrinkled while it still ran
      const fold = Math.abs(fract(e * 7 + m * 1.6) - 0.5) * 2;
      const glass = step(0.62, 0.86, pick(mid, x / 4 + 0.2, y / 4 + 0.7)) * (1 - crack);
      if (glass > 0) toward(o, c, glass * 0.8);
      if (crack > 0) toward(o, b, crack * (0.25 + w * 0.45));
      if (e < 0.026) toward(o, BLACK, (1 - step(0.004, 0.026, e)) * 0.85);
      o.h = 0.2 + Math.min(1, e * 2.2) * 0.34 + (id - 0.5) * 0.18 + fold * 0.09 * step(0.06, 0.2, e) + (f - 0.5) * 0.13 + (w - 0.5) * 0.1 - split * 0.14 - crack * 0.1;
      o.rough = mix(0.86 + (f - 0.5) * 0.16, 0.24 + f * 0.2, glass);
    };
  },
};

export const OUTDOOR = { cobbles, asphalt, paving, concrete, soil, moss, lawn, firebrick, slag };
