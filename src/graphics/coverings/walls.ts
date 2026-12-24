import { type Recipe, T, cells, clamp, clouds, dice, fibres, fract, len, look, mix, pick, set, shade, step, tile, tone, toward } from './kit';

/** Coverings for walls: `y` runs up the wall, so stains and rust run towards smaller `y`. */

/** Trowelled plaster, a hairline crack, places somebody filled and painted over. Colours: paint, filler */
const plaster: Recipe = {
  size: 4.2,
  relief: 0.014,
  colors: [0xa79c86, 0xb8b1a1],
  grain: 1,
  make([a, b]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const crack = cells(303, 4, 0.95);
    return (x, y, o) => {
      const w = look(big, x / 4.2, y / 4.2);
      const m = pick(mid, x / 2.1, y / 1.4);
      const m2 = pick(mid, x / 1.4 + 0.4, y / 2.1 + 0.2);
      const f = pick(fine, x / 0.7, y / 0.7);
      set(o, a, 0.94 + (w - 0.5) * 0.12 + (m - 0.5) * 0.08 + (f - 0.5) * 0.04);
      const patch = step(0.88, 0.9, look(mid, x / 4.2 + 0.1, y / 4.2 + 0.6));
      toward(o, b, patch * 0.6);
      const e = look(crack.edge, x / 4.2 + (m - 0.5) * 0.03 + (f - 0.5) * 0.004, y / 4.2 + (m2 - 0.5) * 0.03);
      const gap = (1 - step(0.0015, 0.007, e)) * step(0.5, 0.62, w);
      tone(o, 0.24, 0.21, 0.17, gap * 0.7);
      // Hand height gets greasy, the ceiling gets smoke: broad and faint
      tone(o, 0.42, 0.36, 0.28, step(0.7, 1, pick(fine, x / 4.2, y / 1.05)) * 0.1);
      o.h = 0.5 + (m - 0.5) * 0.3 + (m2 - 0.5) * 0.26 + (f - 0.5) * 0.08 + patch * 0.08 - gap * 0.3;
      o.rough = 0.82 + (f - 0.5) * 0.1 - patch * 0.1;
    };
  },
};

/** Painted timber panelling: stiles, rails and raised fields, two rows of panels in 2.1 m. Colours: paint, wood under it */
const panelling: Recipe = {
  size: 4.2,
  relief: 0.05,
  colors: [0x5e6f68, 0x6f5238],
  grain: 0.7,
  make([a, b]) {
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const grain = fibres(3, 64, 3);
    const r = dice(24, 3, 311);
    return (x, y, o) => {
      const v = y - Math.floor(y / 2.1) * 2.1;
      const low = v < 0.86;
      const u = x - Math.floor(x / 0.7) * 0.7;
      const id = ((Math.floor(x / 0.7) % 6) * 4 + Math.floor(y / 2.1) * 2 + (low ? 0 : 1)) * 3;
      const y0 = low ? 0.16 : 0.96;
      const y1 = low ? 0.8 : 2.02;
      const e = Math.min(u - 0.07, 0.63 - u, v - y0, y1 - v);
      const m = pick(mid, x / 1.05, y / 1.05);
      const f = pick(fine, x / 0.42, y / 0.42);
      const g = pick(grain, x / 0.7, y / 2.1);
      // Moulding: down into the groove, up a quarter round, then the bevelled field
      let h = 0.6;
      if (e > 0) {
        if (e < 0.012) h = 0.6 - (e / 0.012) * 0.34;
        else if (e < 0.03) h = 0.26 + Math.sin(((e - 0.012) / 0.018) * 1.57) * 0.16;
        else if (e < 0.09) h = 0.3 + ((e - 0.03) / 0.06) * 0.24;
        else h = 0.54;
      }
      const rail = Math.abs(v - 0.88);
      if (rail < 0.05) h = 0.66 + Math.sqrt(1 - (rail / 0.05) * (rail / 0.05)) * 0.3;
      const joint = e <= 0 && Math.abs(u) < 0.0025 ? 1 : 0;
      set(o, a, 0.93 + r[id] * 0.08 + (m - 0.5) * 0.08 + (g - 0.5) * 0.06);
      const edge = Math.max(rail < 0.05 ? 0.35 : 0, 1 - step(0, 0.008, Math.abs(e)));
      const bare = step(0.84, 0.88, f * 0.55 + m * 0.4 + edge * 0.2);
      tone(o, b[0] * (0.8 + g * 0.4), b[1] * (0.8 + g * 0.4), b[2] * (0.8 + g * 0.4), bare);
      tone(o, 0.13, 0.12, 0.1, joint * 0.6);
      if (e > 0 && e < 0.02) shade(o, 0.84);
      o.h = h - bare * 0.015 - joint * 0.2 + (g - 0.5) * 0.02;
      o.rough = mix(0.42 + (m - 0.5) * 0.1, 0.75, bare);
    };
  },
};

/** Glazed bricks, crackled, some replaced, with a coloured course every 1.2 m. Colours: glaze, course, joint */
const glazed: Recipe = {
  size: 2.4,
  relief: 0.018,
  colors: [0xb9b8a6, 0x2f5b55, 0x59554b],
  grain: 0.3,
  make([a, b, j]) {
    const big = clouds(1, 4);
    const fine = clouds(9, 40, 3);
    const craze = cells(321, 56);
    const r = dice(12 * 24, 4, 323);
    return (x, y, o) => {
      tile(x, y, 0.2, 0.1, 12, 24, 0.5);
      const id = T.id * 4;
      const { u, v, d } = T;
      const course = T.row % 12 === 7 || T.row % 12 === 9;
      const w = pick(big, x / 1.2, y / 1.2);
      const f = pick(fine, x / 0.4, y / 0.4);
      set(o, course ? b : a, 0.86 + r[id] * 0.2 + (w - 0.5) * 0.08);
      o.b *= 0.97 + r[id + 1] * 0.06;
      // Glaze pools darker towards the rim
      toward(o, course ? [0.07, 0.17, 0.16] : [0.5, 0.48, 0.38], (1 - step(0.004, 0.02, d)) * 0.4);
      const line = r[id + 2] > 0.6 ? 1 - step(0.01, 0.06, look(craze.edge, x / 2.4, y / 2.4)) : 0;
      tone(o, 0.4, 0.36, 0.28, line * 0.2);
      const chip = r[id + 3] > 0.93 ? 1 - step(0.02, 0.035, len(u - r[id] * 0.2, v - (r[id + 1] > 0.5 ? 0.09 : 0.01)) + (f - 0.5) * 0.03) : 0;
      tone(o, 0.52, 0.38, 0.28, chip * 0.9);
      const joint = 1 - step(0.0022, 0.005, d);
      tone(o, j[0] * (0.7 + w * 0.5), j[1] * (0.7 + w * 0.5), j[2] * (0.7 + w * 0.5), joint);
      const dome = Math.min(1, d / 0.018);
      o.h = 0.2 + 0.5 * dome * (2 - dome) + (u - 0.1) * (r[id + 1] - 0.5) * 0.7 + (v - 0.05) * (r[id] - 0.5) * 0.8 - chip * 0.3 - joint * 0.12;
      o.rough = mix(0.1 + (f - 0.5) * 0.05 + (w - 0.5) * 0.06, 0.88, Math.max(joint, chip));
    };
  },
};

/** Corrugated steel sheets with screws and rust running from them. Colours: paint, steel */
const corrugated: Recipe = {
  size: 2.4,
  relief: 0.075,
  colors: [0x6c7c80, 0x8b8f90],
  grain: 0.8,
  cavity: 0.35,
  make([a, b]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const run = fibres(23, 200, 2);
    const r = dice(6, 3, 331);
    return (x, y, o) => {
      const sheet = Math.floor(x / 0.8) % 3;
      const u = x - Math.floor(x / 0.8) * 0.8;
      const id = sheet * 3;
      const wave = 0.5 + 0.5 * Math.cos((x / 0.08) * 6.2832);
      const w = look(big, x / 2.4, y / 2.4);
      const m = pick(mid, x / 1.2, y / 1.2);
      const f = pick(fine, x / 0.4, y / 0.4);
      const s = look(run, x / 2.4, y / 4.8);
      set(o, a, 0.86 + r[id] * 0.18 + (m - 0.5) * 0.12 + (wave - 0.5) * 0.08);
      const bare = step(0.8, 0.84, m * 0.55 + (f - 0.5) * 0.3 + wave * 0.32 + w * 0.1);
      toward(o, b, bare);
      // Screws on every third crest, at two heights
      const v = y - Math.floor(y / 1.2) * 1.2;
      const su = (x / 0.24 - Math.floor(x / 0.24 + 0.5)) * 0.24;
      const q = len(su, v - 1.1);
      const screw = 1 - step(0.011, 0.014, q);
      const drip = Math.abs(su) < 0.02 && v < 1.1 ? (1 - Math.abs(su) / 0.02) * step(0.2, 1.1, v) * (0.3 + s * 0.7) : 0;
      tone(o, 0.36, 0.19, 0.1, clamp(drip * 0.6 + step(0.72, 1, s) * 0.3 * w + (1 - step(0.012, 0.026, q)) * 0.6));
      tone(o, 0.55, 0.55, 0.54, screw * 0.7);
      const lap = u < 0.004 ? 1 : 0;
      const level = v < 0.004 ? 1 : 0;
      tone(o, 0.05, 0.05, 0.05, Math.max(lap, level) * 0.8);
      o.metal = clamp(bare * 0.85 + screw * 0.8);
      o.h = 0.1 + wave * 0.66 + screw * 0.12 - Math.max(lap, level) * 0.1 + (v < 0.02 ? 0.03 : 0);
      o.rough = mix(0.5 + (f - 0.5) * 0.14, 0.42, bare) + drip * 0.3;
    };
  },
};

/** Riveted wall plate, double rows of rivets, rust from the seams. Colours: paint, primer, steel */
const rivets: Recipe = {
  size: 4.2,
  relief: 0.026,
  colors: [0x5c6664, 0x7d4a33, 0x7f8384],
  grain: 0.8,
  make([a, b, c]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const run = fibres(23, 200, 2);
    const r = dice(12, 4, 341);
    return (x, y, o) => {
      tile(x, y, 1.4, 1.05, 3, 4, 0.5);
      const id = T.id * 4;
      const { u, v } = T;
      const w = look(big, x / 4.2, y / 4.2);
      const m = pick(mid, x / 1.4, y / 1.4);
      const f = pick(fine, x / 0.42, y / 0.42);
      const s = pick(run, x / 2.1, y / 4.2);
      const ru = Math.min(u, 1.4 - u);
      const rv = Math.min(v, 1.05 - v);
      let rq = 9;
      // Two rows of heads along every seam, the second between the first
      if (rv < 0.125 || ru < 0.125) {
        const up = rv < 0.125;
        const q = up ? rv : ru;
        const at = q < 0.0725 ? 0.04 : 0.105;
        rq = len(q - at, (fract((up ? u : v) / 0.0875 + (at > 0.05 ? 0.5 : 0)) - 0.5) * 0.0875);
      }
      const head = rq < 0.017 ? Math.sqrt(1 - (rq / 0.017) * (rq / 0.017)) : 0;
      const seam = 1 - step(0.002, 0.006, Math.min(u, v));
      const wear = m * 0.46 + (f - 0.5) * 0.3 + w * 0.26 + head * 0.3;
      set(o, a, 0.88 + r[id] * 0.18 + (f - 0.5) * 0.08);
      const under = step(0.62, 0.65, wear);
      if (under > 0) toward(o, b, under);
      const bare = wear > 0.72 ? step(0.72, 0.76, wear) : 0;
      if (bare > 0) toward(o, c, bare);
      const drip = s > 0.55 && v < 0.8 ? step(0.55, 1, s) * step(0.8, 0, v) * (0.35 + w * 0.6) : 0;
      tone(o, 0.35, 0.19, 0.1, clamp(drip * 0.5 + (rq > 0.015 && rq < 0.03 ? 0.35 : 0) + seam * 0.5));
      if (seam > 0) tone(o, 0.05, 0.045, 0.04, seam * 0.7);
      o.metal = bare * 0.85 * (1 - drip);
      o.h = 0.4 + head * 0.36 - seam * 0.32 + (r[id + 1] - 0.5) * 0.08 - under * 0.02 + (pick(big, x / 4.2 + r[id + 2], y / 4.2) - 0.5) * 0.12 + (f - 0.5) * 0.02;
      o.rough = mix(0.54 + (f - 0.5) * 0.12, 0.4, bare) + drip * 0.25;
    };
  },
};

/** Concrete cast against boards, tie holes, water stains from above. Colours: concrete, stain */
const boardMarked: Recipe = {
  size: 4.2,
  relief: 0.026,
  colors: [0x7f7d76, 0x3f3b33],
  grain: 1.2,
  make([a, b]) {
    const big = clouds(1, 4);
    const mid = clouds(5, 5, 5);
    const fine = clouds(9, 40, 3);
    const grain = fibres(3, 64, 3);
    const run = fibres(23, 200, 2);
    const r = dice(24, 4, 351);
    return (x, y, o) => {
      const row = Math.floor(y / 0.175) % 24;
      const v = y - Math.floor(y / 0.175) * 0.175;
      const id = row * 4;
      const w = look(big, x / 4.2, y / 4.2);
      const m = pick(mid, x / 1.4, y / 1.4);
      const f = pick(fine, x / 0.7, y / 0.7);
      const g = look(grain, v / 0.7 + r[id], x / 4.2 + r[id + 1]);
      const s = look(run, x / 4.2, y / 8.4);
      set(o, a, 0.88 + r[id + 2] * 0.16 + (m - 0.5) * 0.14 + (g - 0.5) * 0.07 + (f - 0.5) * 0.06);
      const lip = 1 - step(0.002, 0.006, Math.min(v, 0.175 - v));
      // Tie holes on a grid, and what has run out of them
      const tu = x - Math.floor(x / 1.4) * 1.4 - 0.7;
      const tv = y - Math.floor(y / 1.05) * 1.05 - 0.7;
      const q = len(tu, tv);
      const hole = 1 - step(0.018, 0.024, q);
      const leak = Math.abs(tu) < 0.03 && tv < 0 ? (1 - Math.abs(tu) / 0.03) * step(-0.7, 0, tv) * s : 0;
      const stain = clamp(step(0.55, 1, s * 0.6 + m * 0.4) * step(0.4, 0.9, w) * 0.6 + leak * 0.6);
      toward(o, b, stain * 0.5);
      tone(o, 0.72, 0.71, 0.67, step(0.9, 1, s) * step(0.5, 0.8, m) * 0.3);
      tone(o, 0.07, 0.065, 0.06, hole * 0.9);
      const pore = f > 0.97 && m > 0.4 ? 1 : 0;
      if (pore) shade(o, 0.65);
      o.h = 0.5 + (r[id + 3] - 0.5) * 0.18 + (g - 0.5) * 0.12 + lip * 0.2 - hole * 0.45 - pore * 0.12 + (f - 0.5) * 0.05;
      o.rough = 0.86 - stain * 0.2 + (f - 0.5) * 0.1;
    };
  },
};

/** Striped wallpaper with a little sprig on every other stripe, sun-faded. Colours: ground, stripe, sprig */
const stripes: Recipe = {
  size: 2.1,
  relief: 0.003,
  colors: [0xb1a486, 0x8c6a55, 0x5a6a50],
  grain: 0.5,
  make([a, b, c]) {
    const big = clouds(1, 4);
    const fine = clouds(9, 40, 3);
    const mid = clouds(5, 5, 5);
    return (x, y, o) => {
      const P = 0.105;
      const u = x / P - Math.floor(x / P);
      const w = look(big, x / 2.1, y / 2.1);
      const f = pick(fine, x / 0.3, y / 0.3);
      const m = pick(mid, x / 1.05, y / 1.05);
      set(o, a, 0.97 + (w - 0.5) * 0.06 + (f - 0.5) * 0.05);
      const band = step(0.5, 0.515, u) * (1 - step(0.985, 1, u));
      toward(o, b, band * 0.8);
      const pin = Math.min(Math.abs(u - 0.46), Math.abs(u - 0.04)) * P;
      toward(o, b, (1 - step(0.0012, 0.0024, pin)) * 0.7);
      // Sprig: a stem and five leaves, staggered
      const col = Math.floor(x / P);
      const R = 0.21;
      const vv = y / R + (col & 1) * 0.5;
      const sv = (vv - Math.floor(vv) - 0.5) * R;
      const su = (u - 0.25) * P;
      let leaf = 0;
      if (Math.abs(sv) < 0.032 && Math.abs(su) < 0.02) {
        leaf = 1 - step(0.0008, 0.0018, Math.abs(su - Math.sin(sv * 60) * 0.0022));
        for (let k = -1; k <= 1; k++) {
          const side = k === 0 ? 1 : -1;
          const lx = su - side * 0.0075;
          const ly = sv - k * 0.016;
          const p = (lx + ly * side * 0.8) * 0.78;
          const q = (ly - lx * side * 0.8) * 0.78;
          leaf = Math.max(leaf, 1 - step(0.85, 1.1, len(p / 0.0075, q / 0.0036)));
        }
        leaf = Math.max(leaf, 1 - step(0.004, 0.0052, len(su, sv - 0.03)));
      }
      toward(o, c, leaf * 0.8);
      const seam = Math.abs(fract(x / 0.525) - 0.5) * 0.525;
      const edge = 1 - step(0.0008, 0.002, 0.2625 - seam);
      tone(o, 0.3, 0.26, 0.2, edge * 0.4);
      // Damp and years
      tone(o, 0.56, 0.47, 0.32, step(0.72, 1, m) * 0.24);
      o.h = 0.5 + leaf * 0.2 + band * 0.1 + edge * 0.4 + (m - 0.5) * 0.3 + (f - 0.5) * 0.1;
      o.rough = 0.84 - band * 0.18 + (f - 0.5) * 0.06;
    };
  },
};

/** Damask wallpaper: big leaves and thistles, satin on matt. Colours: ground, pattern, eye */
const damask: Recipe = {
  size: 2.1,
  relief: 0.004,
  colors: [0x3f4f4d, 0x6c7d74, 0xa58a50],
  grain: 0.5,
  make([a, b, c]) {
    const big = clouds(1, 4);
    const fine = clouds(9, 40, 3);
    const mid = clouds(5, 5, 5);
    const W = 0.35;
    const H = 0.525;
    /** One drop of the pattern: how much of the figure is at this point; mirrored left and right */
    const figure = (ax: number, yy: number): number => {
      let k = 0;
      // Ogee frame
      const bend = 0.5 * (0.5 + 0.5 * Math.cos(yy * 6.2832)) * W * 0.92 + 0.01;
      k = Math.max(k, 1 - step(0.004, 0.0065, Math.abs(ax - bend) - 0.0035 * (1 + Math.sin(yy * 37))));
      // Thistle head in the widest part, a palm leaf above it and a drop below
      const ty = (yy - 0.02) * H;
      const head = len(ax / 0.055, (ty - 0.0) / 0.07);
      if (head < 1 && Math.sin(Math.atan2(ty, ax) * 9) * 0.5 + 0.5 > head * 0.85 - 0.15) k = 1;
      for (let i = 1; i <= 4; i++) {
        const ly = ty - 0.05 - i * 0.022;
        const lx = ax - 0.012 - (4 - i) * 0.006;
        const p = lx * 0.76 + ly * 0.65;
        const q = ly * 0.76 - lx * 0.65;
        if (len((p - 0.016) / 0.024, q / 0.0068) < 1) k = 1;
      }
      const dy = ty + 0.1;
      if (len(ax / 0.018, dy / 0.034) < 1) k = Math.max(k, len(ax / 0.009, dy / 0.02) < 1 ? 0.2 : 1);
      return k;
    };
    // The figure is the same everywhere, so it is worked out once per two millimetres
    const NX = 88;
    const NY = 264;
    const table = new Float32Array(NX * NY);
    for (let i = 0; i < table.length; i++) table[i] = figure((((i % NX) + 0.5) / NX) * (W / 2), (Math.floor(i / NX) + 0.5) / NY - 0.5);
    const drawn = (ax: number, yy: number): number => table[Math.min(NY - 1, Math.floor((yy + 0.5) * NY)) * NX + Math.min(NX - 1, Math.floor((ax / (W / 2)) * NX))];
    return (x, y, o) => {
      const col = Math.floor(x / W);
      const ux = (x / W - col - 0.5) * W;
      const v0 = y / H;
      const f1 = drawn(Math.abs(ux), v0 - Math.floor(v0) - 0.5);
      // The same figure again, half a drop further and half a width over
      const x2 = x + W / 2;
      const u2 = (x2 / W - Math.floor(x2 / W) - 0.5) * W;
      const v2 = v0 + 0.5;
      const f2 = drawn(Math.abs(u2), v2 - Math.floor(v2) - 0.5);
      const fig = Math.max(f1, f2);
      const w = look(big, x / 2.1, y / 2.1);
      const f = pick(fine, x / 0.3, y / 0.3);
      const m = pick(mid, x / 1.05, y / 1.05);
      set(o, a, 0.96 + (w - 0.5) * 0.08 + (f - 0.5) * 0.05);
      toward(o, b, fig * 0.75);
      const e1 = len(ux, (v0 - Math.floor(v0) - 0.52) * H);
      const e2 = len(u2, (v2 - Math.floor(v2) - 0.52) * H);
      const eye = 1 - step(0.011, 0.014, Math.min(e1, e2));
      toward(o, c, eye * 0.8);
      const seam = Math.abs(fract(x / 0.525) - 0.5) * 0.525;
      const edge = 1 - step(0.0008, 0.002, 0.2625 - seam);
      tone(o, 0.12, 0.12, 0.11, edge * 0.35);
      tone(o, 0.36, 0.33, 0.25, step(0.76, 1, m) * 0.25);
      o.h = 0.45 + fig * 0.25 + eye * 0.1 + edge * 0.4 + (m - 0.5) * 0.24 + (f - 0.5) * 0.08;
      o.rough = 0.86 - fig * 0.42;
    };
  },
};

export const WALLS = { plaster, panelling, glazed, corrugated, rivets, boardMarked, stripes, damask };
