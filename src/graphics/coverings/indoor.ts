import { type Recipe, type Rgb, T, cells, chips, clamp, clouds, dice, fibres, len, look, mix, pick, set, shade, speckle, step, strokes, tile, tone, toward } from './kit';

/** Floors people laid to feel at home: kitchens, cabins, clinics, theatres, the officers' deck. */

/** Two-tone marbled linoleum tiles of half a metre, heel marks, a corner lifting here and there. Colours: tile, other tile */
const lino: Recipe = {
  size: 4,
  relief: 0.012,
  colors: [0xa39985, 0x68736b],
  shuffle: { kind: 'grid', w: 0.5, h: 0.5, step: [2, 2] },
  worn: { color: 0x9a917e, amount: 0.62, rough: 0.52 },
  make([a, b], px) {
    const swirl = clouds(3, 6, 4);
    const big = clouds(1, 4);
    const grain = clouds(9, 40, 3);
    const marks = strokes(px, 4, 60, 0.2, 0.006, 41, 1.4);
    const r = dice(64, 4, 7);
    const high: Rgb = [0.8, 0.77, 0.68];
    const highB: Rgb = [0.62, 0.66, 0.6];
    const low: Rgb = [0.46, 0.41, 0.33];
    const lowB: Rgb = [0.2, 0.25, 0.23];
    return (x, y, o, i) => {
      tile(x, y, 0.5, 0.5, 8, 8);
      const id = T.id * 4;
      const { u, v, d } = T;
      const light = ((T.col + T.row) & 1) === 0;
      // Marbling runs one way in a tile, and across in the next, as they were always laid
      const s = light ? u : v;
      const t = light ? v : u;
      const warp = pick(big, x / 1, y / 1) * 0.2;
      const vein = look(swirl, s / 0.9 + warp + r[id] * 7, t / 0.3 + r[id + 1] * 5);
      const fine = pick(grain, x / 0.5, y / 0.5);
      set(o, light ? a : b, 0.93 + r[id + 2] * 0.13 + (fine - 0.5) * 0.06);
      const pale = Math.abs(vein - 0.5) * 2;
      if (pale > 0.72) toward(o, light ? high : highB, step(0.72, 1, pale) * 0.42);
      else if (pale < 0.22) toward(o, light ? low : lowB, step(0.78, 1, 1 - pale) * 0.34);
      const mark = marks[i];
      if (mark > 0) tone(o, 0.13, 0.12, 0.11, mark * 0.5);
      const joint = d < 0.0045 ? 1 - step(0.0012, 0.0045, d) : 0;
      const rim = d < 0.03 ? 1 - step(0.004, 0.03, d) : 0;
      if (rim > 0) tone(o, 0.15, 0.13, 0.11, joint * 0.85 + rim * 0.16);
      const lift = r[id + 3] > 0.9 ? Math.max(0, u + v - 0.62) * 0.9 : 0;
      o.h = 0.72 + lift - joint * 0.55 + (fine - 0.5) * 0.03 + (r[id + 2] - 0.5) * 0.04;
      o.rough = 0.33 + (fine - 0.5) * 0.08 + joint * 0.45 + mark * 0.2 + rim * 0.1;
    };
  },
};

/** Big glossy tiles in two colours, soft veins, chipped corners. Colours: tile, other tile, joint */
const checker: Recipe = {
  size: 3.6,
  relief: 0.009,
  colors: [0xcfc9b8, 0x24272a, 0x5a544a],
  shuffle: { kind: 'grid', w: 0.45, h: 0.45, step: [2, 2] },
  worn: { color: 0x8a857a, amount: 0.3, rough: 0.42 },
  make([a, b, j]) {
    const warp = clouds(1, 4);
    const vein = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const r = dice(64, 5, 17);
    const streak: Rgb = [0.55, 0.53, 0.5];
    const streakB: Rgb = [0.44, 0.44, 0.43];
    const bared: Rgb = [0.62, 0.58, 0.5];
    const baredB: Rgb = [0.36, 0.34, 0.31];
    return (x, y, o) => {
      tile(x, y, 0.45, 0.45, 8, 8);
      const id = T.id * 5;
      const { u, v, d } = T;
      const light = ((T.col + T.row) & 1) === 0;
      const w = look(warp, x / 1.8 + r[id], y / 1.8);
      const n = look(vein, (u + v * 0.6) / 0.9 + r[id + 1] * 9 + w * 0.12, (v - u * 0.5) / 0.9 + r[id + 2] * 9);
      const g = pick(fine, x / 0.6, y / 0.6);
      set(o, light ? a : b, 0.95 + r[id + 3] * 0.09 + (w - 0.5) * 0.06);
      const line = 1 - Math.abs(n - 0.5) * 2;
      if (line > 0.6) toward(o, light ? streak : streakB, (line > 0.92 ? step(0.92, 1, line) * 0.4 : 0) + step(0.6, 1, line) * 0.07);
      // Corners knocked off by two centuries of dropped pans
      const corner = (u < 0.225 ? u : 0.45 - u) + (v < 0.225 ? v : 0.45 - v);
      const chip = corner < 0.05 && r[id + 4] > 0.55 ? 1 - step(0.022, 0.03, corner + (g - 0.5) * 0.02 + (1 - r[id + 4]) * 0.03) : 0;
      if (chip > 0) toward(o, light ? bared : baredB, chip * 0.8);
      const joint = d < 0.0045 ? 1 - step(0.002, 0.0045, d) : 0;
      if (joint > 0) toward(o, j, joint);
      o.h = (d < 0.009 ? 0.8 * step(0.002, 0.009, d) : 0.8) + (r[id + 3] - 0.5) * 0.05 - chip * 0.35 + 0.1;
      o.rough = mix(0.13 + (w - 0.5) * 0.05 + (g - 0.5) * 0.05, 0.85, Math.max(joint, chip * 0.8));
    };
  },
};

/** Unglazed kitchen tiles, hard fired, pale joints gone grey. Colours: tile, joint */
const quarry: Recipe = {
  size: 3.2,
  relief: 0.011,
  colors: [0x81452f, 0x6a6257],
  shuffle: { kind: 'grid', w: 0.2, h: 0.2 },
  worn: { color: 0x8f6250, amount: 0.4, rough: 0.4 },
  grain: 1.1,
  wet: true,
  make([a, j]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const r = dice(256, 4, 23);
    return (x, y, o) => {
      tile(x, y, 0.2, 0.2, 16, 16);
      const id = T.id * 4;
      const { u, v, d } = T;
      const m = pick(mid, x / 0.8, y / 0.8);
      const f = pick(fine, x / 0.4, y / 0.4);
      set(o, a, 0.8 + r[id] * 0.36 + (m - 0.5) * 0.16 + (f - 0.5) * 0.12);
      // Every kiln load has a few that sat too close to the fire
      if (r[id + 1] > 0.8) tone(o, 0.2, 0.12, 0.1, (0.3 + 0.35 * m) * step(0.12, 0.02, d));
      if (r[id + 1] < 0.14) tone(o, 0.66, 0.42, 0.27, 0.4);
      tone(o, 0.3, 0.2, 0.16, (1 - step(0.005, 0.028, d)) * 0.35);
      const edge = d + (f - 0.5) * 0.003;
      const joint = 1 - step(0.004, 0.0065, edge);
      const grout = pick(big, x / 1.6, y / 1.6);
      tone(o, j[0] * (0.6 + grout * 0.6), j[1] * (0.6 + grout * 0.6), j[2] * (0.6 + grout * 0.58), joint);
      const dome = Math.min(1, d / 0.03);
      o.h = (0.62 + 0.2 * dome * (2 - dome) + (r[id + 2] - 0.5) * 0.1 + (u - 0.1) * (r[id + 3] - 0.5) * 0.7 + (v - 0.1) * (r[id] - 0.5) * 0.5) * step(0.003, 0.0095, edge) + (f - 0.5) * 0.05 + 0.08;
      o.rough = mix(0.46 + (m - 0.5) * 0.2 + (f - 0.5) * 0.14, 0.93, joint);
    };
  },
};

/** White hexagon mosaic with a flower in a second colour every forty centimetres. Colours: tile, flower, heart, joint */
const HEX_W = 2.88 / 42;
const HEX_H = 0.06;
const hex: Recipe = {
  size: 2.88,
  relief: 0.006,
  colors: [0xc6c5bb, 0x2f4a55, 0xa9742c, 0x6b675e],
  shuffle: { kind: 'hex', w: HEX_W, h: HEX_H, step: [6, 8] },
  worn: { color: 0xa9a598, amount: 0.35, rough: 0.5 },
  make([a, b, c, j]) {
    const big = clouds(1, 4);
    const fine = clouds(9, 40, 3);
    const craze = cells(61, 24);
    const r = dice(42 * 48, 3, 31);
    return (x, y, o) => {
      // Nearest of the hexagon centres in the row above and the row below
      const row = Math.floor(y / HEX_H);
      let best = 9;
      let hc = 0;
      let hr = 0;
      let dx = 0;
      let dy = 0;
      for (let k = 0; k < 2; k++) {
        const q = row + k;
        const off = (q & 1) * 0.5;
        const col = Math.round(x / HEX_W - off);
        const ex = x - (col + off) * HEX_W;
        const ey = y - q * HEX_H;
        const d = ex * ex + ey * ey;
        if (d < best) {
          best = d;
          hc = col;
          hr = q;
          dx = ex;
          dy = ey;
        }
      }
      dx = Math.abs(dx);
      dy = Math.abs(dy);
      const d = HEX_W / 2 - Math.max(dx, dx * 0.5 + dy * 0.866);
      hc = ((hc % 42) + 42) % 42;
      hr = ((hr % 48) + 48) % 48;
      const id = (hr * 42 + hc) * 3;
      // Flowers stand in a diamond pattern: the heart, and the six round it
      const up = hr % 8 < 4 ? 0 : 1;
      const fr = (hr % 4) - (hr % 4 > 1 ? 4 : 0);
      const fc = ((hc - (up !== (fr < 0 ? 1 : 0) ? 3 : 0) + 6) % 6);
      const heart = hr % 4 === 0 && fc === 0;
      const petal = (hr % 4 === 0 && (fc === 1 || fc === 5)) || (fr === 1 && (fc === 0 || fc === 5)) || (fr === -1 && (fc === 0 || fc === 5));
      const g = pick(fine, x / 0.36, y / 0.36);
      const w = pick(big, x / 1.44, y / 1.44);
      set(o, heart ? c : petal ? b : a, 0.9 + r[id] * 0.12 + (w - 0.5) * 0.06);
      if (r[id + 1] > 0.95) tone(o, 0.56, 0.5, 0.4, 0.45);
      const crack = r[id + 2] > 0.9 ? 1 - step(0, 0.05, pick(craze.edge, x / 1.44, y / 1.44)) : 0;
      tone(o, 0.25, 0.22, 0.18, crack * 0.7);
      tone(o, 0.45, 0.42, 0.36, (1 - step(0.002, 0.01, d)) * 0.3);
      const joint = 1 - step(0.0012, 0.0034, d);
      tone(o, j[0] * (0.55 + w * 0.7), j[1] * (0.55 + w * 0.7), j[2] * (0.55 + w * 0.66), joint);
      o.h = 0.1 + 0.72 * step(0.001, 0.007, d) + (r[id] - 0.5) * 0.14 - crack * 0.15;
      o.rough = mix(0.24 + (g - 0.5) * 0.1 + r[id] * 0.08, 0.92, joint);
    };
  },
};

/** Clinic vinyl from the roll, two metres wide, welded seams, rubber marks of bed wheels. Colours: sheet, fleck, dark fleck */
const vinyl: Recipe = {
  size: 4,
  relief: 0.006,
  colors: [0x9fada6, 0xc3cbc2, 0x5d6f6c],
  shuffle: { kind: 'strip', w: 2, h: 1 },
  worn: { color: 0x939c95, amount: 0.5, rough: 0.46 },
  make([a, b, c], px) {
    const big = clouds(1, 4);
    const fine = clouds(9, 40, 3);
    const flecks = chips(px, 4, 7000, 0.005, 0.017, 71);
    const marks = strokes(px, 4, 26, 1.1, 0.007, 73, 0.35);
    return (x, y, o, i) => {
      const w = look(big, x / 4, y / 4);
      const f = pick(fine, x / 0.5, y / 0.5);
      set(o, a, 0.97 + (w - 0.5) * 0.08 + (f - 0.5) * 0.06);
      const id = flecks.id[i];
      if (id) toward(o, id > 90 ? b : c, id > 90 ? 0.38 : 0.45);
      tone(o, 0.14, 0.15, 0.16, marks[i] * 0.42);
      const u = x - Math.floor(x / 2) * 2;
      const s = Math.min(u, 2 - u);
      const weld = 1 - step(0.0025, 0.0045, s);
      tone(o, b[0] * 0.8, b[1] * 0.8, b[2] * 0.8, weld * 0.7);
      tone(o, 0.2, 0.2, 0.18, (step(0.003, 0.005, s) - step(0.005, 0.016, s)) * 0.5);
      // The sheet follows the screed below it: long shallow waves
      o.h = 0.55 + (w - 0.5) * 0.5 + weld * 0.12 - (step(0.003, 0.005, s) - step(0.005, 0.012, s)) * 0.2 + (f - 0.5) * 0.03;
      o.rough = 0.27 + (f - 0.5) * 0.08 + marks[i] * 0.25 + (w - 0.5) * 0.06;
    };
  },
};

/** Oak blocks in a herringbone, varnish worn through where people turn. Colour: wood */
const PW = 0.1;
const parquet: Recipe = {
  size: 4,
  relief: 0.007,
  colors: [0x80572f],
  shuffle: { kind: 'herring', w: PW, h: 0.5 },
  worn: { color: 0x8a6e4e, amount: 0.42, rough: 0.6 },
  make([a]) {
    const grain = fibres(3, 64, 3);
    const ring = clouds(5, 5, 5);
    const big = clouds(1, 4);
    const r = dice(4096, 4, 37);
    return (x, y, o) => {
      const i = Math.floor(x / PW);
      const j = Math.floor(y / PW);
      const k = (((i - j) % 10) + 10) % 10;
      // k 0..4: a plank lying along X that began k cells back; 5..9: one standing along Y
      const flat = k < 5;
      const a0 = flat ? i - k : i;
      const b0 = flat ? j : j - (9 - k);
      const s = flat ? x - a0 * PW : y - b0 * PW;
      const t = flat ? y - b0 * PW : x - a0 * PW;
      const id = (((((b0 % 40) + 40) % 40) * 40 + (((a0 % 40) + 40) % 40)) * 2 + (flat ? 1 : 0)) % 1024 * 4;
      const hue = r[id];
      const g = look(grain, t / 0.4 + r[id + 1] * 9, s / 1.6 + r[id + 2] * 9);
      const n = look(ring, s / 1.2 + r[id + 2] * 7, t / 0.24 + r[id + 3] * 7);
      const w = look(big, x / 4, y / 4);
      set(o, a, 0.8 + hue * 0.34 + (g - 0.5) * 0.3 + (w - 0.5) * 0.06);
      // Warm and cool planks from different trees
      o.r *= 1.03 - r[id + 3] * 0.07;
      o.b *= 0.9 + r[id + 3] * 0.26;
      tone(o, 0.2, 0.11, 0.05, step(0.9, 1, 1 - Math.abs(n - 0.5) * 2) * 0.32);
      const d = Math.min(s, 0.5 - s, t, PW - t);
      const gap = 1 - step(0.0008, 0.0034, d);
      tone(o, 0.1, 0.06, 0.035, gap * 0.86);
      o.h = 0.72 - gap * 0.6 + (g - 0.5) * 0.08 + (hue - 0.5) * 0.1 + (t - PW / 2) * (r[id + 1] - 0.5) * 1.6;
      o.rough = 0.3 + (g - 0.5) * 0.16 + gap * 0.5 + (w - 0.5) * 0.08;
    };
  },
};

/** Long pine boards, knots, screws in the ends, no two alike. Colour: wood */
const boards: Recipe = {
  size: 3.6,
  relief: 0.012,
  colors: [0x77522f],
  shuffle: { kind: 'strip', w: 0.15, h: 0.3 },
  worn: { color: 0x9b8465, amount: 0.62, rough: 0.66 },
  grain: 0.9,
  make([a]) {
    const grain = fibres(3, 64, 3);
    const soft = fibres(13, 20, 2);
    const fine = clouds(9, 40, 3);
    const r = dice(24 * 2, 6, 11);
    const run = dice(24, 2, 13);
    return (x, y, o) => {
      const w = 0.15;
      const b = Math.floor(x / w) % 24;
      const u = x - Math.floor(x / w) * w;
      const yy = y + Math.floor(run[b * 2] * 6) * 0.3;
      const piece = Math.floor(yy / 1.8);
      const v = yy - piece * 1.8;
      const id = (b * 2 + (piece & 1)) * 6;
      const hue = r[id];
      // Grain bends round one knot per board or so
      const ku = 0.04 + r[id + 1] * 0.07;
      const kv = 0.3 + r[id + 2] * 1.2;
      const kd = len((u - ku) * 1.15, (v - kv) * (0.55 + r[id] * 0.35));
      const knot = r[id + 3] > 0.62 ? 0.006 + (r[id + 3] - 0.62) * 0.05 : 0;
      const push = knot > 0 ? (knot * knot) / (kd * kd + knot * knot * 0.5) : 0;
      const uu = u + (u - ku) * push * 0.35;
      const g = look(grain, uu / 0.5 + r[id + 4] * 9, v / 3.6 + r[id + 5]);
      const s = look(soft, uu / 0.6 + r[id + 5] * 9, v / 7.2 + r[id + 4]);
      const f = pick(fine, x / 0.45, y / 0.45);
      set(o, a, 0.76 + hue * 0.34 + (g - 0.5) * 0.28 + (s - 0.5) * 0.26);
      o.b *= 0.86 + r[id + 5] * 0.3;
      if (knot > 0) tone(o, 0.19, 0.1, 0.05, step(knot * 1.35, knot * 0.6, kd) * 0.7);
      const d = Math.min(u, w - u, v, 1.8 - v);
      const gap = 1 - step(0.0015, 0.005, d);
      tone(o, 0.07, 0.045, 0.03, gap * 0.92);
      const su = Math.min(u, w - u) - 0.03;
      const sv = Math.min(v, 1.8 - v) - 0.045;
      const screw = Math.sqrt(su * su + sv * sv);
      let dent = 0;
      if (screw < 0.009) {
        dent = 1 - step(0.005, 0.009, screw);
        tone(o, 0.24, 0.22, 0.2, dent * 0.9);
      }
      // Boards cup with age: the edges stand up
      const cup = (u / w - 0.5) * (u / w - 0.5);
      o.h = 0.62 - gap * 0.55 + (g - 0.5) * 0.12 + (hue - 0.5) * 0.12 + cup * 0.32 - dent * 0.18 + (f - 0.5) * 0.02;
      o.rough = 0.5 + (g - 0.5) * 0.22 + gap * 0.35;
    };
  },
};

/** Plain loop-pile carpet, trodden flat in the middle of the way. Colours: wool, second yarn */
const carpet: Recipe = {
  size: 2.4,
  relief: 0.02,
  colors: [0x5a3b34, 0x7a5a48],
  shuffle: { kind: 'ragged', w: 0.6, h: 0.6 },
  worn: { color: 0x5e534a, amount: 0.42, rough: 0.86 },
  grain: 1.4,
  cavity: 0.35,
  make([a, b]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const dots = speckle(3);
    return (x, y, o) => {
      // Loops in staggered rows, each with its own yarn
      const row = Math.floor(y / 0.01);
      const col = Math.floor(x / 0.0125 + (row & 1) * 0.5);
      const u = x / 0.0125 + (row & 1) * 0.5 - col - 0.5;
      const v = y / 0.01 - row - 0.5;
      const yarn = dots[((row % 240) * 192 + (col % 192)) & 262143];
      const loop = clamp(1 - (u * u + v * v) * 2.6);
      const m = pick(mid, x / 0.8, y / 0.8);
      const w = look(big, x / 2.4, y / 2.4);
      set(o, a, (0.62 + loop * 0.5) * (0.84 + yarn * 0.26) * (0.94 + m * 0.12));
      if (yarn > 0.82) toward(o, b, 0.5 * (0.5 + loop * 0.5));
      o.h = 0.25 + loop * 0.5 + (yarn - 0.5) * 0.2 + (w - 0.5) * 0.14;
      o.rough = 0.95;
    };
  },
};

/** Woven hotel carpet: linked eight-sided rings, a small star in every one. Colours: ground, ring, star, thread */
const hotel: Recipe = {
  size: 2.88,
  relief: 0.012,
  colors: [0x4a1c1b, 0xa1732d, 0x1f2b38, 0x8f8468],
  shuffle: { kind: 'ragged', w: 0.96, h: 0.96 },
  worn: { color: 0x675549, amount: 0.45, rough: 0.85 },
  grain: 1.3,
  cavity: 0.3,
  make([a, b, c, e]) {
    const mid = clouds(5, 5, 5);
    const dots = speckle(5);
    const P = 0.48;
    const S = 0.008;
    return (x, y, o) => {
      // Woven stitch by stitch: the pattern is only as fine as the loom
      const sc = Math.floor(x / S);
      const sr = Math.floor(y / S);
      const px = (sc + 0.5) * S;
      const py = (sr + 0.5) * S;
      const wx = px / P - Math.floor(px / P) - 0.5;
      const wy = py / P - Math.floor(py / P) - 0.5;
      const ax = Math.abs(wx);
      const ay = Math.abs(wy);
      const oct = Math.max(ax, ay, (ax + ay) * 0.7072);
      const bx = 0.5 - ax;
      const by = 0.5 - ay;
      const oct2 = Math.max(bx, by, (bx + by) * 0.7072);
      let col = a;
      let k = 1;
      if (oct < 0.43 && oct > 0.365) col = b;
      else if (oct <= 0.365 && oct > 0.335) k = 0.6;
      else if (oct <= 0.335 && oct > 0.31) col = e;
      if (oct2 < 0.2 && oct2 > 0.155) col = b;
      else if (oct2 < 0.13) col = c;
      if (oct2 < 0.06) col = e;
      // Eight-pointed star
      const star = Math.min(Math.max(ax, ay), (ax + ay) * 0.7072);
      if (star < 0.15 && star > 0.115) col = b;
      else if (star <= 0.115) col = c;
      if (star < 0.045) col = b;
      const u = x / S - sc - 0.5;
      const v = y / S - sr - 0.5;
      const yarn = dots[((sr % 360) * 360 + (sc % 360)) & 262143];
      const loop = clamp(1 - u * u * 3 - v * v * 1.6);
      const m = pick(mid, x / 0.96, y / 0.96);
      set(o, col, k * (0.74 + loop * 0.3) * (0.86 + yarn * 0.24) * (0.94 + m * 0.12));
      o.h = 0.35 + loop * 0.35 + (yarn - 0.5) * 0.12 + (col === a ? 0 : 0.08);
      o.rough = 0.93;
    };
  },
};

/** Polished terrazzo in bays of 1.2 m between thin brass strips. Colours: ground, chip, dark chip, warm chip, strip */
const terrazzo: Recipe = {
  size: 2.4,
  relief: 0.004,
  colors: [0xa9a08d, 0xcbc6b8, 0x4c4a47, 0x8c5f45, 0xa8823f],
  shuffle: { kind: 'grid', w: 1.2, h: 1.2, turn: true },
  worn: { color: 0x9b9384, amount: 0.22, rough: 0.36 },
  grain: 0.4,
  make([a, b, c, e, strip], px) {
    const big = clouds(1, 4);
    const fine = clouds(9, 40, 3);
    const small = chips(px, 2.4, 11000, 0.004, 0.009, 81);
    const large = chips(px, 2.4, 1300, 0.01, 0.024, 83);
    return (x, y, o, i) => {
      const w = look(big, x / 2.4, y / 2.4);
      const f = pick(fine, x / 0.4, y / 0.4);
      set(o, a, 0.94 + (w - 0.5) * 0.08 + (f - 0.5) * 0.08);
      const s = small.id[i];
      const l = large.id[i];
      const id = l || s;
      if (id) {
        const t = id / 255;
        toward(o, t < 0.5 ? b : t < 0.78 ? c : e, 0.82);
        shade(o, 0.88 + ((id * 37) % 64) / 270 + (f - 0.5) * 0.14);
      }
      tile(x, y, 1.2, 1.2, 2, 2);
      const line = 1 - step(0.0035, 0.0055, T.d);
      if (line > 0) {
        toward(o, strip, line);
        o.metal = line * 0.9;
      }
      tone(o, 0.2, 0.17, 0.13, (step(0.004, 0.006, T.d) - step(0.006, 0.011, T.d)) * 0.4);
      o.h = 0.7 + line * 0.12 + (id ? 0.03 : 0) + (w - 0.5) * 0.12;
      o.rough = mix(0.14 + (f - 0.5) * 0.05 + (id ? 0 : 0.05), 0.24, line);
    };
  },
};

/** Marble slabs of 1.2 m, joints and corner diamonds inlaid in brass. Colours: marble, vein, corner stone, brass */
const marble: Recipe = {
  size: 2.4,
  relief: 0.004,
  colors: [0xbdb7ab, 0x6d675f, 0x1d2a38, 0xae8440],
  shuffle: { kind: 'grid', w: 1.2, h: 1.2, turn: true },
  worn: { color: 0xa39d90, amount: 0.2, rough: 0.3 },
  grain: 0.3,
  make([a, b, c, brass]) {
    const warp = clouds(1, 4);
    const va = clouds(5, 5, 5);
    const vb = clouds(15, 3, 5);
    const fine = clouds(9, 40, 3);
    return (x, y, o) => {
      tile(x, y, 1.2, 1.2, 2, 2);
      const id = T.id;
      const { u, v, d } = T;
      const wx = look(warp, x / 2.4 + id * 0.37, y / 2.4) - 0.5;
      const wy = pick(warp, x / 2.4 + 0.5, y / 2.4 + id * 0.29) - 0.5;
      // Veins run slantwise and long: the noise is stretched along them, then bent a little
      const across = (u * 0.8 - v * 0.6) / 1.5 + wx * 0.3 + (id & 1) * 0.5;
      const along = (u * 0.6 + v * 0.8) / 6.5 + wy * 0.08 + id * 0.23;
      const m = look(vb, across, along);
      const n = look(va, across * 0.9 + wy * 0.2 + 0.3, along * 1.8 + wx * 0.1);
      const f = pick(fine, x / 0.6, y / 0.6);
      set(o, a, 0.96 + (m - 0.5) * 0.14 + (f - 0.5) * 0.03 + ((id * 7) % 4) * 0.012);
      const vein = 1 - Math.abs(m - 0.5) * 2;
      const thread = 1 - Math.abs(n - 0.5) * 2;
      const fade = step(0.15, 0.7, pick(warp, x / 1.2 + 0.2, y / 1.2));
      const heart = vein > 0.9 ? step(0.9, 1, vein) : 0;
      if (vein > 0.5) toward(o, b, (heart * 0.6 + step(0.5, 1, vein) * 0.16) * (0.35 + fade * 0.65));
      if (thread > 0.94) toward(o, b, step(0.94, 1, thread) * 0.4 * fade);
      const corner = (u < 0.6 ? u : 1.2 - u) + (v < 0.6 ? v : 1.2 - v);
      const diamond = corner < 0.162 ? 1 - step(0.158, 0.162, corner) : 0;
      if (diamond > 0) tone(o, c[0] * (0.85 + n * 0.4), c[1] * (0.85 + n * 0.4), c[2] * (0.85 + n * 0.4), diamond);
      const inlay = d > 0.0095 && Math.abs(corner - 0.17) > 0.0095 ? 0 : Math.max(diamond > 0.5 ? 0 : 1 - step(0.007, 0.0095, d), 1 - step(0.007, 0.0095, Math.abs(corner - 0.17)));
      if (inlay > 0) {
        tone(o, brass[0] * (0.88 + f * 0.24), brass[1] * (0.88 + f * 0.24), brass[2] * (0.88 + f * 0.24), inlay);
        o.metal = inlay * 0.95;
      }
      o.h = 0.7 + inlay * 0.1 + (f - 0.5) * 0.01;
      o.rough = mix(0.11 + heart * 0.06 + (f - 0.5) * 0.03, 0.22 + (f - 0.5) * 0.12, inlay);
    };
  },
};

/** Studded rubber tiles, as in every lift lobby. Colour: rubber */
const studs: Recipe = {
  size: 2.4,
  relief: 0.011,
  colors: [0x2f3335],
  shuffle: { kind: 'grid', w: 0.6, h: 0.6, turn: true },
  worn: { color: 0x55585a, amount: 0.35, rough: 0.6 },
  grain: 0.7,
  wet: true,
  make([a]) {
    const big = clouds(1, 4);
    const fine = clouds(9, 40, 3);
    const r = dice(16, 2, 47);
    return (x, y, o) => {
      tile(x, y, 0.6, 0.6, 4, 4);
      const id = T.id * 2;
      const d = T.d;
      const P = 0.05;
      const u = T.u / P - Math.floor(T.u / P) - 0.5;
      const v = T.v / P - Math.floor(T.v / P) - 0.5;
      const q = Math.sqrt(u * u + v * v) * P;
      const stud = 1 - step(0.0135, 0.0175, q);
      const w = pick(big, x / 1.2, y / 1.2);
      const f = pick(fine, x / 0.4, y / 0.4);
      set(o, a, 0.9 + r[id] * 0.16 + (f - 0.5) * 0.12);
      tone(o, 0.42, 0.42, 0.41, stud * (0.1 + w * 0.12));
      // Grit nobody can reach between the studs
      tone(o, 0.33, 0.29, 0.23, (1 - stud) * step(0.4, 1, w) * 0.22);
      const joint = 1 - step(0.0015, 0.004, d);
      tone(o, 0.05, 0.05, 0.05, joint * 0.85);
      o.h = 0.32 + stud * 0.5 - joint * 0.25 + (r[id + 1] - 0.5) * 0.04;
      o.rough = 0.62 - stud * 0.14 + (f - 0.5) * 0.12 + joint * 0.2;
    };
  },
};

/** Poured resin floor of a workshop: glossy, thick, a little uneven, flakes thrown in. Colours: resin, flake */
const epoxy: Recipe = {
  size: 4,
  relief: 0.006,
  colors: [0x66716c, 0x9aa09a],
  shuffle: { kind: 'ragged', w: 1, h: 1 },
  worn: { color: 0x747670, amount: 0.5, rough: 0.5 },
  grain: 0.45,
  wet: true,
  make([a, b], px) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const flakes = chips(px, 4, 4200, 0.006, 0.014, 91);
    const marks = strokes(px, 4, 46, 0.5, 0.005, 93, 0.5);
    return (x, y, o, i) => {
      const w = look(big, x / 4, y / 4);
      const m = pick(mid, x / 1, y / 1);
      const f = pick(fine, x / 0.5, y / 0.5);
      set(o, a, 0.95 + (w - 0.5) * 0.08 + (m - 0.5) * 0.08 + (f - 0.5) * 0.04);
      const id = flakes.id[i];
      if (id) toward(o, id > 80 ? b : [0.16, 0.18, 0.18], 0.55);
      tone(o, 0.78, 0.79, 0.76, marks[i] * 0.22);
      o.h = 0.5 + (w - 0.5) * 0.4 + (m - 0.5) * 0.24 + (f - 0.5) * 0.05 - marks[i] * 0.12;
      o.rough = 0.15 + (m - 0.5) * 0.08 + (f - 0.5) * 0.06 + marks[i] * 0.35;
    };
  },
};

/** Rink ice: milky, glossy, scored by blades in long curves, with trapped air further down. Colours: ice, deep ice */
const ice: Recipe = {
  size: 6,
  relief: 0.005,
  colors: [0x9db4be, 0x5f8494],
  shuffle: { kind: 'ragged', w: 1.5, h: 1.5 },
  worn: { color: 0xa9b6ba, amount: 0.35, rough: 0.55 },
  grain: 0.2,
  wet: true,
  make([a, b], px) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const air = chips(px, 6, 900, 0.008, 0.03, 71);
    const long = strokes(px, 6, 260, 2.4, 0.006, 73, 1.4);
    const short = strokes(px, 6, 420, 0.7, 0.005, 79, 2.6);
    return (x, y, o, i) => {
      const w = look(big, x / 6, y / 6);
      const m = pick(mid, x / 1.5, y / 1.5);
      const f = pick(fine, x / 0.6, y / 0.6);
      set(o, a, 0.94 + (f - 0.5) * 0.05);
      toward(o, b, step(0.42, 0.78, w * 0.6 + m * 0.4) * 0.75);
      if (air.id[i]) tone(o, 0.8, 0.87, 0.9, 0.35);
      const cut = Math.max(long[i], short[i] * 0.7);
      tone(o, 0.84, 0.9, 0.92, cut * 0.6);
      o.h = 0.6 + (w - 0.5) * 0.2 + (m - 0.5) * 0.08 - cut * 0.3;
      o.rough = 0.1 + (m - 0.5) * 0.06 + (f - 0.5) * 0.04 + cut * 0.45;
    };
  },
};

/** The company's own floor: pale slabs, joints a hair wide, a small dot in each. It never gets dirty. Colours: slab, joint */
const composite: Recipe = {
  size: 4.8,
  relief: 0.004,
  colors: [0xb3b3ac, 0x3c3c40],
  shuffle: { kind: 'grid', w: 2.4, h: 1.2, shift: 0.5, step: [1, 2] },
  worn: { color: 0xaaa9a2, amount: 0.15, rough: 0.4 },
  grain: 0.35,
  make([a, j]) {
    const big = clouds(1, 4);
    const fine = clouds(9, 40, 3);
    const r = dice(8, 2, 53);
    return (x, y, o) => {
      tile(x, y, 2.4, 1.2, 2, 4, 0.5);
      const id = T.id * 2;
      const { u, v, d } = T;
      const f = pick(fine, x / 0.3, y / 0.3);
      const w = look(big, x / 4.8, y / 4.8);
      set(o, a, 0.975 + r[id] * 0.045 + (f - 0.5) * 0.035 + (w - 0.5) * 0.03);
      const joint = 1 - step(0.0018, 0.0052, d);
      toward(o, j, joint * 0.9);
      // A groove as thin as a pencil line, and where it ends
      const g = Math.abs(v - 0.9);
      const line = u > 0.3 && u < 2.1 ? 1 - step(0.0016, 0.005, g) : 0;
      const dot = 1 - step(0.007, 0.011, len(u - 0.3, v - 0.9));
      toward(o, j, Math.max(line * 0.35, dot * 0.7));
      o.h = 0.7 - joint * 0.6 - line * 0.2 - dot * 0.3 + (r[id + 1] - 0.5) * 0.03;
      o.rough = 0.3 + (f - 0.5) * 0.08 + joint * 0.4;
    };
  },
};

/** Patterned cement tiles of a hallway, four to a flower, faded unevenly. Colours: ground, petal, line, corner */
const encaustic: Recipe = {
  size: 3.2,
  relief: 0.006,
  colors: [0xa89f8a, 0x4d6468, 0x322d2a, 0x8c5138],
  shuffle: { kind: 'grid', w: 0.4, h: 0.4 },
  worn: { color: 0x9b9180, amount: 0.5, rough: 0.55 },
  make([a, b, c, e]) {
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const r = dice(256, 3, 59);
    return (x, y, o) => {
      tile(x, y, 0.2, 0.2, 16, 16);
      const id = T.id * 3;
      const d = T.d;
      // Every tile is a quarter of the pattern, turned so that four of them close a ring
      const u = (T.col & 1 ? 0.2 - T.u : T.u) / 0.2;
      const v = (T.row & 1 ? 0.2 - T.v : T.v) / 0.2;
      const f = pick(fine, x / 0.4, y / 0.4);
      const m = pick(mid, x / 0.8, y / 0.8);
      const q = Math.sqrt(u * u + v * v);
      const p = Math.sqrt((1 - u) * (1 - u) + (1 - v) * (1 - v));
      let col = a;
      const diag = Math.abs(u - v);
      if (q > 0.62 && q < 0.86) col = b;
      if ((q > 0.58 && q < 0.62) || (q > 0.86 && q < 0.9)) col = c;
      // Petals from the middle of the ring
      if (q < 0.5 && diag < 0.24 * Math.sin(Math.min(1, q / 0.5) * 3.14)) col = e;
      if (q < 0.1) col = c;
      if (p < 0.34) col = e;
      if (p < 0.2) col = a;
      if (p < 0.12) col = c;
      if (p > 0.34 && p < 0.38) col = c;
      set(o, col, 0.9 + r[id] * 0.16 + (m - 0.5) * 0.14 + (f - 0.5) * 0.12);
      tone(o, 0.62, 0.59, 0.52, r[id + 1] * r[id + 1] * 0.25);
      const joint = 1 - step(0.0008, 0.003, d);
      tone(o, 0.24, 0.21, 0.18, joint * 0.8);
      o.h = 0.7 - joint * 0.4 + (r[id + 2] - 0.5) * 0.1 + (f - 0.5) * 0.04;
      o.rough = 0.42 + (m - 0.5) * 0.16 + (f - 0.5) * 0.1 + joint * 0.3;
    };
  },
};

export const INDOOR = { lino, checker, quarry, hex, vinyl, parquet, boards, carpet, hotel, terrazzo, marble, studs, epoxy, ice, composite, encaustic };

