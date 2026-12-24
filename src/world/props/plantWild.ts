import { M, TINT } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, paper, print, text } from '../stage/prints';
import { type LeafLook, type RGB, type Rnd, add3, blade, clamp01, clipQuad, cross3, dim, dot3, frond, leaf, lerp, limb, lumps, matQuad, mixRGB, oakBark, pick, rgb, seeded, skin, stalk, sub3, touch, unit, vert } from './leafKit';
import { blossom } from './plantTrees';

/** Ferns, big-leaved plants, climbers, ground cover, water plants, stones and mushrooms. Metres, standing on y = 0. */

const TAU = Math.PI * 2;
const polar = (a: number, r: number, y = 0): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];

// ---------------------------------------------------------------- ferns and big leaves

/** Shuttlecock fern, `size` metres across and about half as high */
export const fern = prop((m, size: number = 1, seed: number = 1) => {
  const r = seeded(seed + 101);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + r() * 0.3;
    const el = lerp(1.25, 0.5, i / n);
    frond(m, { color: pick(r, [0x4f7f34, 0x437030, 0x5a8c3a]), tip: 0x84a048, rib: 0x6b7a38, pairs: 14, leaflet: size * 0.17, width: size * 0.052, droop: 1.35, hang: 0.12, bare: 0.08, ribR: 0.006, tris: 1, sway: 0.3, taper: (t) => Math.pow(Math.sin(Math.PI * (0.12 + t * 0.82)), 0.8) }, polar(a, 0.03 * size), [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)], size * (0.52 + r() * 0.14), r, lerp(1.1, 0.72, i / n));
  }
  // Young ones, still rolled up
  for (let i = 0; i < 2; i++) {
    const a = 1 + i * 2.7;
    const h = size * (0.24 + i * 0.06);
    stalk(m, [polar(a, 0.02), polar(a, 0.05, h), polar(a, 0.05 + size * 0.05, h + 0.02), polar(a, 0.05 + size * 0.035, h - size * 0.035)], 0.007, 0x8a9a44, [0, 0.2], 0.004, 2);
  }
});

/** Tree fern: a shaggy dark trunk with a wide umbrella of fronds. 2 to 4 m. */
export const treeFern = prop((m, height: number = 2.8, seed: number = 1) => {
  const r = seeded(seed + 111);
  const h = height * 0.72;
  const lean = polar(r() * TAU, 0.16 * h);
  const top: V3 = [lean[0], h, lean[2]];
  limb(m, [[0, -0.04, 0], [lean[0] * 0.3, h * 0.5, lean[2] * 0.3], top], 0.15, 0.1, { color: 0x4a3a28, end: 0x5e4a30, sides: 9, kind: oakBark, grain: 0.7, smooth: 4, shape: (t, a) => 1 + 0.16 * lumps(a * 2, t * 9, 0, seed) + Math.max(0, 0.12 - t) * 4 });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const y = h * (0.35 + 0.65 * (i / 26));
    blade(m, [lean[0] * Math.pow(y / h, 1.6) + Math.cos(a) * 0.1, y, lean[2] * Math.pow(y / h, 1.6) + Math.sin(a) * 0.1], [Math.cos(a), 0.4, Math.sin(a)], 0.18 + r() * 0.12, 0.028, { c0: rgb(0x4e3c28), c1: rgb(0x6e5a3a), droop: 2.2, rows: 2 });
  }
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + r() * 0.3;
    const el = lerp(1.15, 0, i / n);
    frond(m, { color: pick(r, [0x41702c, 0x386428, 0x4c7d33]), tip: 0x748f40, rib: 0x5f5a34, pairs: 27, leaflet: height * 0.125, width: 0.05, droop: 1.45, hang: 0.25, bare: 0.12, ribR: 0.013, tris: 2, sway: 0.5, taper: (t) => Math.pow(Math.sin(Math.PI * (0.16 + t * 0.8)), 0.75) }, add3(top, polar(a, 0.05)), [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)], height * (0.46 + r() * 0.09), r, lerp(1.1, 0.75, i / n));
  }
  m.solid(0.3, h, 0.3);
});

/** Banana plant, 2 to 4 m: big torn paddles, and a hand of fruit unless told otherwise */
export const banana = prop((m, height: number = 3, seed: number = 1, fruit: boolean = true) => {
  const r = seeded(seed + 121);
  const h = height * 0.58;
  const stem = (at: V3, tall: number, thick: number, leaves: number, size: number): V3 => {
    const top = add3(at, [0.05, tall, 0.04]);
    limb(m, [at, top], thick, thick * 0.62, { color: 0x5a6238, end: 0x748544, sides: 9, kind: 'wood', rough: 0.6, grain: 6, smooth: 6, shape: (t, a) => 1 + 0.1 * Math.max(0, 1 - t * 5) + 0.05 * Math.sin(a * 2 + t * 6) });
    for (let i = 0; i < 4; i++) {
      // Dry sheaths that peel off the stem
      const a = i * 1.9 + seed;
      leaf(m, { color: 0x5e4a30, rim: 0x47351f, rows: 3, fold: 0.6, droop: 0.9 }, { at: add3(at, polar(a, thick * 0.92, tall * (0.12 + i * 0.16))), dir: [Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25], up: polar(a, 1), len: tall * 0.34, width: thick * 1.5 });
    }
    for (let i = 0; i < leaves; i++) {
      const q = i / Math.max(1, leaves - 1);
      const a = i * 2.39996 + seed;
      const el = lerp(1.42, 0.35, q);
      const dir: V3 = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)];
      const len = size * lerp(0.8, 1.05, r());
      const knee = add3(top, dir, size * 0.24);
      stalk(m, [add3(top, [0, -0.1, 0]), knee], 0.024, 0x9db05a, [0, 0.15], 0.014, 1);
      const tears = [r(), r(), r(), r()];
      const ts = [0, 0.06, 0.16];
      tears.slice(0, 3).forEach((t, k) => {
        const at = 0.26 + k * 0.2 + t * 0.08;
        ts.push(at, at + 0.012, at + 0.024, at + 0.1);
      });
      ts.push(0.92, 1);
      ts.sort((x, y) => x - y);
      const body = (t: number): number => Math.pow(Math.sin(Math.PI * Math.pow(clamp01(t * 0.985 + 0.012), 0.72)), 0.55);
      const torn = (side: number) => (t: number): number => {
        const k = [0, 1, 2].find((n) => Math.abs(t - (0.26 + n * 0.2 + tears[n] * 0.08 + 0.012)) < 0.002);
        return body(t) * (k !== undefined && tears[(k + side) % 4] > 0.42 && q > 0.2 ? 0.22 : 1);
      };
      const old = i === leaves - 1;
      leaf(m, { color: old ? 0x66652f : 0x4b7831, rim: old ? 0x5a4024 : 0x86963e, rimDepth: old ? 0.6 : 0.22, ts, outline: torn(0), outline2: torn(1), fold: q < 0.1 ? 0.7 : lerp(0.12, -0.42, q), droop: lerp(0.5, 1.55, q), waxy: true, wave: 0.05, sway: [0.15, 0.8] }, { at: knee, dir, len, width: len * 0.31 * (q < 0.1 ? 0.5 : 1), roll: (r() - 0.5) * 0.5, shade: lerp(1.15, 0.86, q) });
    }
    return top;
  };
  const top = stem([0, -0.03, 0], h, 0.1 + height * 0.014, 9, height * 0.52);
  stem(polar(seed * 2.1, 0.34, -0.03), h * 0.42, 0.06, 4, height * 0.3);
  if (fruit) {
    const a = seed * 1.3 + 0.8;
    const bow = [add3(top, [0, 0.02, 0]), add3(top, polar(a, 0.24, 0.12)), add3(top, polar(a, 0.42, -0.18)), add3(top, polar(a, 0.44, -0.85))];
    limb(m, bow, 0.028, 0.014, { color: 0x7a8c44, sides: 5, smooth: 3 });
    for (let k = 0; k < 4; k++) {
      const y = -0.2 - k * 0.135;
      for (let i = 0; i < 9; i++) {
        const b = (i / 9) * TAU + k * 0.4;
        const c = add3(top, polar(a, 0.43, y));
        const o = lerp(0.15, 0.09, k / 3);
        limb(m, [add3(c, polar(b, 0.02)), add3(c, polar(b, o, 0.02)), add3(c, polar(b, o * 1.15, 0.13 - k * 0.012))], 0.019, 0.01, { color: k === 0 ? 0xc0a038 : 0x9da043, sides: 4, smooth: 1 });
      }
    }
    m.lathe([[0, 0], [0.035, 0.04], [0.05, 0.1], [0.03, 0.17], [0, 0.18]], M.leaf(0x5e2a3c, { rough: 0.4 }), { at: add3(bow[3], [0, -0.16, 0]), sides: 8 });
  }
  m.solid(0.4, h, 0.4);
});

const MONSTERA_TS = [0, 0.03, 0.1, 0.2, 0.27, 0.3, 0.33, 0.42, 0.46, 0.49, 0.52, 0.6, 0.64, 0.67, 0.7, 0.78, 0.86, 0.94, 1];
const MONSTERA_NOTCH = new Set([0.3, 0.49, 0.67]);
const MONSTERA: LeafLook = {
  color: 0x3c6e34, rim: 0x5c8a3e, rimDepth: 0.25, waxy: true, fold: 0.16, droop: 0.85, wave: 0.03, ts: MONSTERA_TS, sway: [0.15, 0.35],
  outline: (t) => (MONSTERA_NOTCH.has(t) ? 0.34 : 1) * Math.pow(Math.sin(Math.PI * Math.pow(0.12 + t * 0.88, 0.62)), 0.7),
};

/** Swiss cheese plant, `height` 0.8 to 2.2 m, with cut leaves as big as a tray and roots that hang in the air */
export const monstera = prop((m, height: number = 1.4, seed: number = 1) => {
  const r = seeded(seed + 131);
  const n = Math.round(8 + height * 4);
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1);
    const a = i * 2.39996 + r() * 0.4;
    const y = height * lerp(0.18, 0.72, q);
    const reach = height * lerp(0.36, 0.18, q) * (0.85 + r() * 0.3);
    const foot = polar(a, 0.03, y * 0.35);
    const head = add3(polar(a, reach), [0, y + height * 0.14, 0]);
    stalk(m, [foot, add3(polar(a, reach * 0.45), [0, y * 0.9 + 0.05, 0]), head], 0.012, 0x6f8c40, [0, 0.15], 0.008, 2);
    const L = lerp(0.3, 0.42, r()) * Math.min(1.25, 0.6 + height * 0.35);
    leaf(m, MONSTERA, { at: head, dir: [Math.cos(a), 0.1 - r() * 0.35, Math.sin(a)], len: L, width: L * 0.92, roll: (r() - 0.5) * 0.6, shade: lerp(0.78, 1.14, q), color: q > 0.85 ? rgb(0x6a9a44) : rgb(pick(r, [0x3c6e34, 0x34642f, 0x447a38])) });
  }
  limb(m, [[0, -0.02, 0], [0.03, height * 0.3, 0.02], [-0.02, height * 0.62, 0]], 0.03, 0.016, { color: 0x5c6a3a, sides: 6, smooth: 3 });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.8 + 0.5;
    limb(m, [polar(a, 0.02, height * (0.2 + i * 0.08)), polar(a, 0.12, height * 0.14), polar(a + 0.3, 0.2, 0)], 0.007, 0.004, { color: 0x6b5a40, sides: 3, smooth: 2 });
  }
});

type HouseplantKind = 'snake' | 'rubber' | 'spider' | 'aloe' | 'plastic';

const plasticTag = print('plastic-plant-tag', 160, 96, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#d6cfb8', 0.4);
  text(g, 'PLASTIC.', w / 2, 40, 28, '#2b2a28', { font: FONT.marker, weight: 400, align: 'center' });
  text(g, 'STILL THIRSTY.', w / 2, 74, 22, '#2b2a28', { font: FONT.marker, weight: 400, align: 'center', maxW: w - 12 });
});

/**
 * Indoor plant without its pot, about 0.5 to 1.3 m high. `kind`: snake (stiff striped swords), rubber (big dark
 * ovals), spider (arching, with babies on strings), aloe, plastic (moulded, tagged by Patch, who waters it).
 */
export const houseplant = prop((m, kind: HouseplantKind = 'snake', seed: number = 1) => {
  const r = seeded(seed + 141);
  if (kind === 'snake') {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const h = 0.45 + r() * 0.38;
      leaf(m, { color: 0x4c6e3c, rim: 0xb0a850, rimDepth: 0.75, rows: 4, fold: 0.42, droop: -0.12, waxy: true, wave: 0.05, outline: (t) => (0.62 + 0.38 * Math.sin(Math.PI * t * 0.9)) * (t > 0.82 ? 1 - (t - 0.82) / 0.18 : 1) }, { at: polar(a, 0.02 + i * 0.007), dir: [Math.cos(a) * 0.17, 1, Math.sin(a) * 0.17], up: polar(a + 0.5, 1), len: h, width: 0.075, shade: 0.8 + r() * 0.35 });
    }
  } else if (kind === 'rubber') {
    const top = limb(m, [[0, -0.02, 0], [0.03, 0.5, 0.02], [-0.02, 1.15, 0.03]], 0.018, 0.01, { color: 0x6b5a3e, sides: 5, smooth: 8 });
    for (let i = 2; i < 17; i++) {
      const p = top[Math.min(16, i)];
      const a = i * 2.4 + seed;
      const L = lerp(0.36, 0.22, i / 17);
      leaf(m, { color: i > 14 ? 0x7a6a3e : 0x2c4a26, rim: 0x3f5a2e, rows: 4, fold: 0.18, droop: 0.8, waxy: true, sway: [0, 0.2], outline: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.6) }, { at: p, dir: [Math.cos(a), i > 14 ? 1.6 : 0.35, Math.sin(a)], len: L, width: L * 0.58, shade: 0.8 + i * 0.026 });
    }
  } else if (kind === 'spider') {
    const c0 = rgb(0x6d9440);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      blade(m, polar(a, 0.015), [Math.cos(a) * 0.55, 0.6 + r() * 0.7, Math.sin(a) * 0.55], 0.32 + r() * 0.16, 0.026, { c0: i % 2 ? c0 : rgb(0xc2c294), c1: dim(c0, 1.1), droop: 1.5, rows: 4, sway: [0, 0.3] });
    }
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + 0.6;
      const end = polar(a, 0.34, -0.12 - k * 0.09);
      stalk(m, [polar(a, 0.02, 0.05), polar(a, 0.22, 0.22), end], 0.004, 0xb4ac6a, [0, 0.4], 0.003, 3);
      for (let i = 0; i < 7; i++) blade(m, end, [Math.cos(i * 0.9), 0.3, Math.sin(i * 0.9)], 0.1, 0.014, { c0: rgb(0xa8b070), c1: c0, droop: 1.4, rows: 2, sway: [0.4, 0.5] });
    }
  } else if (kind === 'aloe') {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const q = i / 16;
      leaf(m, { color: 0x6c8c68, rim: 0x9aa06a, rimDepth: 0.4, rows: 3, fold: 0.7, droop: lerp(-0.5, 0.3, q), waxy: true, outline: (t) => 1 - t * 0.92 }, { at: polar(a, 0.02 + q * 0.03), dir: [Math.cos(a) * lerp(0.2, 1, q), 1, Math.sin(a) * lerp(0.2, 1, q)], len: 0.3 + r() * 0.12, width: 0.065, shade: lerp(1.05, 0.8, q) });
    }
  } else {
    // Every leaf from the same mould
    const green = M.gloss(0x2f7a3a, { rough: 0.22 });
    m.tube([[0, 0, 0], [0, 0.55, 0]], 0.012, M.gloss(0x3a6a30));
    for (let i = 0; i < 12; i++) {
      const y = 0.16 + Math.floor(i / 3) * 0.12;
      m.surface(4, 4, (u, v) => {
        const w = 0.075 * Math.pow(Math.sin(Math.PI * Math.min(0.97, v * 0.95 + 0.04)), 0.7);
        return [(u - 0.5) * 2 * w, 0.05 * Math.sin(v * 2.6) + Math.abs(u - 0.5) * 0.03, v * 0.26];
      }, green, { at: [0, y, 0], rot: [-18, i * 120 + Math.floor(i / 3) * 60, 0], leaf: true });
    }
    m.box(0.1, 0.02, 0.1, green, { at: [0, 0, 0] });
    m.tube([[0.06, 0.29, 0.1], [0.11, 0.23, 0.13]], 0.002, M.cloth(0xb8a888), { sides: 3 });
    m.print(plasticTag, 0.13, 0.078, { at: [0.12, 0.19, 0.135], rot: [-4, 10, -7] });
  }
});

/** Column cactus, 0.3 to 2 m, ribbed and spined, with a flower. With `hat`, somebody knitted for it. */
export const cactus = prop((m, height: number = 0.6, hat: boolean = false, seed: number = 1) => {
  const r = seeded(seed + 151);
  const R = 0.05 + height * 0.075;
  const ribs = 9;
  const column = (base: V3, h: number, rad: number): void => {
    const line: V3[] = [base, add3(base, [0, h * 0.5, 0]), add3(base, [0, h, 0])];
    limb(m, line, rad, rad, { color: 0x4f7446, end: 0x64885a, sides: ribs * 3, kind: 'plastic', rough: 0.55, smooth: 8, shape: (t, a) => (0.86 + 0.16 * Math.cos(a * ribs)) * Math.sqrt(clamp01(1 - Math.pow(Math.max(0, (t - 0.78) / 0.22), 2))) * (0.82 + 0.18 * Math.min(1, t * 5)) });
    for (let i = 0; i < ribs; i++) {
      const a = (i / ribs) * TAU;
      for (let k = 0; k < Math.round(h * 16); k++) {
        const y = (k + 0.5) / Math.round(h * 16);
        if (y > 0.92) continue;
        const p = add3(base, [0, y * h, 0]);
        for (const e of [-0.5, 0.5]) blade(m, add3(p, [Math.cos(a) * rad, 0, Math.sin(a) * rad]), [Math.cos(a + e), 0.4 * e, Math.sin(a + e)], 0.03, 0.003, { c0: rgb(0xb8a878), c1: rgb(0x8a6a40), droop: 0, rows: 1 });
      }
    }
  };
  column([0, -0.02, 0], height, R);
  if (height > 0.8) {
    limb(m, [[R * 0.7, height * 0.4, 0], [R * 2.4, height * 0.42, 0], [R * 2.6, height * 0.55, 0]], R * 0.5, R * 0.52, { color: 0x4f7446, sides: 9, kind: 'plastic', rough: 0.55, smooth: 3 });
    column([R * 2.6, height * 0.52, 0], height * 0.3, R * 0.55);
  }
  const top: V3 = [0, height - 0.02, 0];
  if (hat) {
    const wool = M.cloth(0x3c5f8a);
    m.lathe([[R * 0.98, -0.07], [R * 1.08, -0.05], [R * 1.08, -0.005], [R * 0.98, 0.01], [R * 0.9, 0.05], [R * 0.45, 0.115], [0, 0.13]], wool, { at: [0, height - 0.03, 0], rot: [4, 0, 7], sides: 14 });
    m.ball(R * 0.36, M.cloth(0xc9c2ae), { at: [-0.015, height + 0.115, 0.005], sides: 8 });
  } else blossom(m, add3(top, [0, 0.015, 0]), [0, 1, 0], R * 0.75, rgb(0xb85a7a), rgb(0xd0a640), r, 9, [0, 0]);
});

// ---------------------------------------------------------------- climbers

const IVY: LeafLook = { color: 0x3f6434, rim: 0x5e7e3c, rimDepth: 0.3, rows: 1, lobed: true, fold: 0.16, droop: 0.5, waxy: true };
const IVY_GREENS = [0x3f6434, 0x4a7238, 0x37592f, 0x587f40];

/** A leaf of ivy that hangs flat against whatever it climbs */
const ivyLeaf = (m: Model, at: V3, out: V3, size: number, r: Rnd, shade: number, sway: [number, number] = [0.05, 0.25]): void => {
  const side = unit([out[2], 0, -out[0]]);
  const dir = add3(add3([0, -0.8, 0], side, (r() - 0.5) * 1.5), out, 0.18 + r() * 0.35);
  const old = r();
  leaf(m, IVY, { at, dir, up: out, roll: (r() - 0.5) * 0.7, len: size * 1.15, width: size * 1.15, shade: shade * (0.82 + r() * 0.36), color: rgb(old > 0.985 ? 0x857036 : old > 0.965 ? 0x64452f : pick(r, IVY_GREENS)), sway });
};

/**
 * Ivy on a wall, `w` wide and `h` high, back at z = 0. Dense at the foot, thin at the edges. Set `hang` to let it
 * come down from the top instead.
 */
export const ivy = prop((m, w: number = 2.4, h: number = 3, seed: number = 1, hang: boolean = false) => {
  const r = seeded(seed + 161 + w * 3);
  /** How thickly it grows at a point: 1 = solid green */
  const thick = (x: number, y: number): number => {
    const q = hang ? 1 - y / h : y / h;
    const edge = 1 - Math.pow(Math.abs(x) / (w / 2), 3);
    return clamp01(1.25 - q * 1.2) * edge + 0.42 * lumps(x * 1.9, y * 1.5, 0, seed) - 0.1;
  };
  const cell = 0.24;
  const nx = Math.ceil(w / cell);
  const ny = Math.ceil(h / cell);
  const P = (i: number, j: number): V3 => {
    const x = (i / nx - 0.5) * w;
    const y = (j / ny) * h;
    return [x + 0.05 * lumps(i * 1.3, j * 1.1, 2, seed), y, 0.012 + 0.07 * clamp01(thick(x, y)) * (0.7 + 0.5 * lumps(x * 3, y * 3, 1, seed))];
  };
  const c = rgb(0x44683a);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const x = ((i + 0.5) / nx - 0.5) * w;
      const y = ((j + 0.5) / ny) * h;
      if (thick(x, y) < 0.2) continue;
      const whole = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)] as [V3, V3, V3, V3];
      for (const q of clipQuad(whole, whole.map((p) => thick(p[0], p[1]) - 0.5) as [number, number, number, number])) {
      const k = q.map((p) => dim(c, 0.5 + 0.35 * clamp01(thick(p[0], p[1])))) as [RGB, RGB, RGB, RGB];
      matQuad(m, q, [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]], k, r, 0, undefined, 1);
      }
    }
  }
  // Stems that wander, leaves thickest near them
  const stems = Math.round(w * 2.4);
  for (let s = 0; s < stems; s++) {
    let x = ((s + 0.2 + r() * 0.6) / stems - 0.5) * w * 0.9;
    let y = hang ? h : 0;
    let turn = (r() - 0.5) * 0.8;
    const line: V3[] = [[x, y, 0.02]];
    const reach = h * (0.55 + r() * 0.5);
    for (let k = 0; k * 0.3 < reach; k++) {
      turn = turn * 0.7 + (r() - 0.5) * 0.9 - x * 0.12;
      x += turn * 0.3;
      y += hang ? -0.28 : 0.28;
      if (y > h || y < 0.05 || Math.abs(x) > w / 2) break;
      line.push([x, y, 0.014 + r() * 0.02]);
    }
    if (line.length < 3) continue;
    limb(m, line, 0.013, 0.004, { color: 0x5a4a36, end: 0x6d6a3e, sides: 4, smooth: 1 });
    line.forEach((p, k) => {
      for (let i = 0; i < 4; i++) {
        const q = add3(p, [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3, 0.03 + r() * 0.04]);
        if (q[1] < 0.03) continue;
        ivyLeaf(m, q, [0, 0.2, 1], lerp(0.13, 0.07, k / line.length) * (0.8 + r() * 0.4), r, lerp(0.75, 1.08, clamp01(q[1] / h)));
      }
    });
  }
  const n = Math.round(w * h * 95);
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * w;
    const y = 0.05 + r() * (h - 0.05);
    const t = thick(x, y);
    if (t < 0.2 + r() * 0.42) continue;
    ivyLeaf(m, [x, y, 0.05 + 0.09 * clamp01(t) + r() * 0.03], [0, 0.2, 1], 0.09 + r() * 0.06, r, lerp(0.7, 1.05, clamp01(y / h)) * (0.8 + 0.25 * r()));
  }
});

/** Ivy wound along a handrail, along X at z = 0, rail at height `rail`; it hangs over both sides */
export const ivyRail = prop((m, length: number = 2, rail: number = 1.05, seed: number = 1) => {
  const r = seeded(seed + 171 + length);
  const line: V3[] = [];
  for (let i = 0; i <= length * 7; i++) {
    const t = i / (length * 7);
    line.push([(t - 0.5) * length, rail + Math.sin(i * 1.1) * 0.045, Math.cos(i * 1.1) * 0.05]);
  }
  limb(m, line, 0.012, 0.007, { color: 0x5a4a36, sides: 4, smooth: 1 });
  for (let i = 0; i < length * 46; i++) {
    const x = (r() - 0.5) * length;
    const a = r() * TAU;
    const o: V3 = [0, Math.max(-0.3, Math.sin(a)), Math.cos(a)];
    if (0.5 + 0.5 * lumps(x * 2.2, 0, 0, seed) < r() * 0.8) continue;
    ivyLeaf(m, [x, rail + o[1] * 0.06, o[2] * 0.07], unit([0, o[1] + 0.3, o[2] || 0.1]), 0.075 + r() * 0.05, r, 0.95);
  }
  for (let i = 0; i < length * 3.4; i++) {
    const x = (r() - 0.5) * length;
    const z = r() < 0.6 ? 0.06 : -0.06;
    const L = (0.2 + r() * r() * 0.75) * rail;
    const end: V3 = [x + (r() - 0.5) * 0.2, rail - L, z * 1.6];
    stalk(m, [[x, rail, z], [x, rail - L * 0.5, z * 1.7], end], 0.004, 0x6d6a3e, [0, 0.35], 0.003, 1);
    const k = Math.round(L / 0.055);
    for (let j = 1; j <= k; j++) {
      const t = j / k;
      ivyLeaf(m, [lerp(x, end[0], t) + (r() - 0.5) * 0.05, rail - L * t, z * lerp(1, 1.65, t)], [(r() - 0.5) * 0.8, 0.2, Math.sign(z)], lerp(0.1, 0.055, t), r, lerp(1, 0.86, t), [0.35 * t, 0.35 * t + 0.2]);
    }
  }
});

/**
 * Vines that hang from a ceiling, gantry or shelf: hung at y = 0, `width` along X, longest strand `drop`.
 * With `flower` they bloom.
 */
export const hangingVines = prop((m, width: number = 2, drop: number = 2, flower: number | null = null, seed: number = 1) => {
  const r = seeded(seed + 181 + width);
  const n = Math.max(2, Math.round(width * 8));
  const strand = (at: V3, L: number): void => {
    const drift: V3 = [(r() - 0.5) * 0.14, 0, (r() - 0.5) * 0.16];
    const P = (t: number): V3 => add3(add3(at, drift, t), [Math.sin(t * 5 + at[0] * 3) * 0.025, -L * t, 0]);
    stalk(m, [P(0), P(0.35), P(0.7), P(1)], 0.0055, 0x5e6a36, [0, 1], 0.003, 1);
    const k = Math.max(3, Math.round(L / 0.055));
    for (let j = 0; j < k; j++) {
      const t = (j + r() * 0.6) / k;
      const a = j * 2.4 + at[0] * 9;
      const o: V3 = [Math.cos(a), 0.25, Math.sin(a)];
      ivyLeaf(m, add3(P(t), polar(a, 0.015)), o, lerp(0.12, 0.06, t) * (0.8 + r() * 0.4), r, lerp(0.72, 1.1, t), [t * t, t * t + 0.16]);
      if (flower !== null && r() < 0.13) blossom(m, add3(P(t), polar(a, 0.04)), unit(o), 0.03, rgb(flower), rgb(0xd0a640), r, 5, [t * t, t * t + 0.05]);
    }
  };
  for (let i = 0; i < n; i++) {
    const x = ((i + r()) / n - 0.5) * width;
    const L = drop * (0.18 + 0.82 * Math.pow(r(), 1.5)) * (0.65 + 0.45 * lumps(x * 1.7, 0, 0, seed) * 0.8);
    strand([x, 0, (r() - 0.5) * 0.22], Math.max(0.22, L));
  }
  // Loops from one point to the next
  for (let i = 0; i < width * 0.9; i++) {
    const x0 = (r() - 0.5) * width * 0.9;
    const x1 = Math.min(width / 2, x0 + 0.6 + r() * 0.8);
    const sag = 0.2 + r() * drop * 0.24;
    const z = (r() - 0.5) * 0.2;
    limb(m, [[x0, 0, z], [lerp(x0, x1, 0.25), -sag * 0.75, z], [(x0 + x1) / 2, -sag, z], [lerp(x0, x1, 0.75), -sag * 0.75, z], [x1, 0, z]], 0.011, 0.009, { color: 0x5a4a36, sides: 4, smooth: 2, sway: [0, 0] });
    for (let j = 1; j < 10; j++) {
      const t = j / 10;
      ivyLeaf(m, [lerp(x0, x1, t), -sag * 4 * t * (1 - t) * 0.98, z], [r() - 0.5, 0.2, r() - 0.5], 0.07 + r() * 0.04, r, 0.85);
    }
  }
  // The mess they grow from
  for (let i = 0; i < width * 22; i++) ivyLeaf(m, [(r() - 0.5) * width, -0.02 - r() * 0.1, (r() - 0.5) * 0.3], unit([(r() - 0.5) * 0.8, -0.1, r() - 0.5]), 0.08 + r() * 0.06, r, 0.75);
});

/** Wall panel burst open by creepers: torn steel, a dark hole, roots as thick as an arm. Back at z = 0, stands on the deck. */
export const creeperBurst = prop((m, w: number = 2, h: number = 2.6, color: number = TINT.panel, seed: number = 1) => {
  const r = seeded(seed + 191);
  const cy = h * 0.42;
  const R = Math.min(w, h) * 0.2;
  // Black inside, lifted off the wall behind it
  m.cyl(R * 1.45, 0.012, M.soil(0x141512), { at: [0, cy, 0], rot: [90, 0, 0], sides: 18, bevel: 0 });
  const n = 9;
  const steel = M.paint(color, { wear: 0.9 });
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU + r() * 0.2;
    const a1 = a0 + (TAU / n) * (0.78 + r() * 0.2);
    const open = 0.5 + r() * 0.85;
    const inner = R * (0.18 + r() * 0.35);
    const outer = R * 1.5;
    m.surface(3, 4, (u, v) => {
      // From the sound plate at the rim, curling out into the room towards a torn point
      const a = lerp(a0, a1, 0.5 + (u - 0.5) * (1 - v * 0.82));
      const q = lerp(outer, inner, v);
      const bend = Math.pow(v, 1.4) * open;
      const rad = lerp(q, outer * 0.92, clamp01(bend * 0.75));
      return [Math.cos(a) * rad, cy + Math.sin(a) * rad, 0.018 + bend * R * 0.95 + (u - 0.5) * (u - 0.5) * 0.1 * v];
    }, steel, { leaf: true });
  }
  // Roots push out and take hold of the wall
  const reach = Math.min(w, h * 0.9) / 2;
  const arms = 9;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * TAU + (r() - 0.5) * 0.4 + 0.3;
    const L = reach * (0.8 + r() * 0.55);
    const bow = (r() - 0.5) * 0.9;
    const at = (t: number): V3 => {
      const q = a + bow * t * t;
      const d = lerp(R * 0.3, L * 1.05, t);
      return [clampTo(Math.cos(q) * d, w / 2), Math.max(0.02, cy + Math.sin(q) * d * (h / 2 / reach) * 0.95), 0.05 + Math.sin(Math.min(1, t * 2.4) * Math.PI) * 0.2 + 0.02 * Math.sin(t * 17 + i)];
    };
    const pts = [0, 0.14, 0.3, 0.5, 0.72, 1].map(at);
    const thick = i % 3 === 0 ? 0.05 : 0.026;
    limb(m, pts, thick, 0.007, { color: 0x5e4e38, end: 0x6c6a40, sides: 6, kind: i % 3 === 0 ? oakBark : undefined, grain: 0.6, smooth: 2 });
    for (let k = 0; k < 20; k++) {
      const t = 0.18 + (k / 20) * 0.84;
      const p = add3(at(t), [(r() - 0.5) * 0.24, (r() - 0.5) * 0.24, 0.02 + r() * 0.05]);
      if (p[1] < 0.03) continue;
      ivyLeaf(m, p, [(r() - 0.5) * 0.5, 0.25, 1], lerp(0.16, 0.08, t) * (0.8 + r() * 0.5), r, 0.75 + r() * 0.3, [0.05, 0.3]);
    }
    if (i % 2 === 0) blossom(m, add3(at(0.55 + r() * 0.3), [0, 0, 0.09]), [0, 0.2, 1], 0.055, rgb(0xb8a0cc), rgb(0xd0a640), r);
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU;
    const d = R * (0.2 + r() * 0.9);
    ivyLeaf(m, [Math.cos(a) * d, cy + Math.sin(a) * d, 0.1 + r() * 0.24], unit([Math.cos(a), Math.sin(a) + 0.2, 0.9]), 0.12 + r() * 0.1, r, 0.6 + r() * 0.4, [0.1, 0.5]);
  }
  // Soil that came with them
  for (let i = 0; i < 12; i++) m.ball(0.02 + r() * 0.045, M.soil(0x33271b), { at: [(r() - 0.5) * w * 0.6, 0.01, 0.06 + r() * 0.4], scale: [1.3, 0.55, 1], sides: 6 });
});

const clampTo = (x: number, a: number): number => Math.max(-a, Math.min(a, x));

// ---------------------------------------------------------------- ground cover

/** One tuft of grass, 28 triangles, for scattering by the hundred. `color` for dry or lush grass. */
export const grassTuft = prop((m, height: number = 0.22, color: number = 0x5f8338, seed: number = 1) => {
  const r = seeded(seed + 201);
  const c = rgb(color);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + r();
    const L = height * (0.6 + r() * 0.65);
    const dry = r() < 0.15;
    blade(m, polar(a, height * 0.09 * r(), -0.005), [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], L, 0.012 + height * 0.03, { c0: dim(c, 0.55), c1: dry ? rgb(0xb0a058) : mixRGB(c, rgb(0x9aad50), 0.35 + r() * 0.3), droop: 0.55 + r() * 0.5, rows: 2, sway: [0, 0.35] });
  }
});

/** Tall meadow grass with seed heads and a few flowers, `width` metres across, up to `height` */
export const meadow = prop((m, width: number = 1.6, height: number = 0.7, seed: number = 1) => {
  const r = seeded(seed + 211);
  const n = Math.round(width * width * 42);
  for (let i = 0; i < n; i++) {
    const p = polar(r() * TAU, (width / 2) * Math.sqrt(r()), -0.01);
    const edge = 1 - Math.hypot(p[0], p[2]) / (width / 2);
    const c = rgb(pick(r, [0x5f8338, 0x6e9040, 0x557a34, 0x94944c]));
    const L = height * (0.4 + 0.5 * r() + 0.2 * edge);
    const a = r() * TAU;
    blade(m, p, [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], L, 0.022, { c0: dim(c, 0.5), c1: mixRGB(c, rgb(0xb0ac60), 0.4), droop: 0.5 + r() * 0.6, rows: 3, sway: [0, 0.6] });
    if (i % 5 === 0) {
      const top = add3(p, [Math.cos(a) * 0.06, L * 1.1, Math.sin(a) * 0.06]);
      stalk(m, [p, top], 0.0025, 0x9a9a58, [0, 0.6], 0.002, 1);
      if (i % 15 === 0) blossom(m, top, unit([Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]), 0.03, rgb(pick(r, [0xc4553a, 0xd0a63a, 0x7f86c0, 0xd8d2c4])), rgb(0x4a3a20), r, 5, [0.6, 0.62]);
      else for (let k = 0; k < 4; k++) blade(m, add3(top, [0, -0.02 * k, 0]), [Math.cos(a + k * 1.7) * 0.4, 1, Math.sin(a + k * 1.7) * 0.4], 0.05, 0.014, { c0: rgb(0xa89858), c1: rgb(0xb8a868), droop: 0.4, rows: 1, sway: [0.6, 0.65] });
    }
  }
});

/** A low swell of earth, moss or turf with an uneven rim; `tint` paints each point */
function patchDisc(m: Model, w: number, d: number, high: number, seed: number, rough: number, tint: (x: number, z: number, y: number) => RGB, rings = 4, spokes = 18): void {
  const g = m.parts.solid;
  const s = skin('soil', rough);
  const rim = (a: number): number => 0.86 + 0.07 * Math.sin(a * 2 + seed) + 0.06 * Math.sin(a * 3 + seed * 2.3) + 0.04 * Math.sin(a * 5 + seed * 0.7);
  const H = (x: number, z: number, v: number): number => (1 - Math.pow(Math.min(1, v), 2.2)) * high * (0.7 + 0.55 * lumps((x * 1.9) / Math.max(0.3, w * 0.4), (z * 1.9) / Math.max(0.3, d * 0.4), 1, seed)) + 0.006;
  const P = (i: number, j: number): V3 => {
    const v = j / rings;
    const a = ((i + (j % 2) * 0.5) / spokes) * TAU;
    const q = v * rim(a);
    const x = (Math.cos(a) * q * w) / 2;
    const z = (Math.sin(a) * q * d) / 2;
    return [x, j === rings ? -0.012 : H(x, z, v), z];
  };
  const at = (p: V3, v: number): number => {
    const e = 0.04 + w * 0.02;
    const n = v >= 1 ? unit([p[0], w * 0.3, p[2]]) : unit([H(p[0] - e, p[2], v) - H(p[0] + e, p[2], v) + (p[0] * high) / w / 4, 2 * e, H(p[0], p[2] - e, v) - H(p[0], p[2] + e, v) + (p[2] * high) / d / 4]);
    return vert(g, p, n, p[0], p[2], tint(p[0], p[2], clamp01(p[1] / high)), s, 0);
  };
  const heart = at(P(0, 0), 0);
  let prev: number[] = [];
  for (let j = 1; j <= rings; j++) {
    const row = Array.from({ length: spokes }, (_, i) => at(P(i, j), j / rings));
    for (let i = 0; i < spokes; i++) {
      const k = (i + 1) % spokes;
      if (j === 1) g.tri(heart, row[k], row[i]);
      else if (j % 2 === 0) {
        g.tri(prev[i], prev[k], row[k]);
        g.tri(prev[i], row[k], row[i]);
      } else {
        g.tri(prev[i], prev[k], row[i]);
        g.tri(prev[k], row[k], row[i]);
      }
    }
    prev = row;
  }
}

/** Cushion of moss, `size` metres across and a hand high at most. Lies on decks, stones and wreckage. */
export const moss = prop((m, size: number = 0.6, color: number = 0x4c6129, seed: number = 1) => {
  const r = seeded(seed + 221);
  const c = rgb(color);
  patchDisc(m, size, size * (0.7 + r() * 0.3), 0.025 + size * 0.06, seed, 0.95, (x, z, y) => mixRGB(dim(c, 0.55 + 0.45 * y + 0.3 * lumps(x * 14, 0, z * 14, seed)), rgb(0x7f8a3a), 0.35 * clamp01(lumps(x * 5, 1, z * 5, seed))), 4, 14);
  for (let i = 0; i < 14 * size * size + 4; i++) {
    const p = polar(r() * TAU, size * 0.42 * Math.sqrt(r()), 0.015 + size * 0.025);
    blade(m, p, [(r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.4], 0.035 + r() * 0.03, 0.004, { c0: rgb(0x7a5a34), c1: rgb(0xa88a48), droop: 0.3, rows: 1, sway: [0, 0.1] });
  }
});

/** Piece of lawn with an uneven edge, `w` by `d` metres: turf, clover, daisies and blades all over. Lay several over each other. */
export const lawn = prop((m, w: number = 3, d: number = 3, seed: number = 1) => {
  const r = seeded(seed + 231);
  const rings = Math.max(4, Math.round((w + d) / 1.2));
  patchDisc(m, w, d, 0.05, seed, 0.95, (x, z) => dim(mixRGB(rgb(0x3f5a26), rgb(0x66722f), 0.5 * clamp01(lumps(x * 1.3, 0, z * 1.3, seed) + 0.2)), 0.85 + 0.25 * lumps(x * 3, 1, z * 3, seed)), rings, 26);
  const n = Math.round(w * d * 60);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    const q = Math.sqrt(r()) * 0.47;
    const p: V3 = [Math.cos(a) * q * w, 0.03, Math.sin(a) * q * d];
    const c = rgb(pick(r, [0x5f8338, 0x6e9040, 0x557a34]));
    const b = r() * TAU;
    for (let k = 0; k < 3; k++) blade(m, add3(p, polar(b + k * 2, 0.012)), [Math.cos(b + k * 2) * 0.55, 1, Math.sin(b + k * 2) * 0.55], 0.045 + r() * 0.06, 0.012, { c0: dim(c, 0.65), c1: mixRGB(c, rgb(0x9fae54), 0.5), droop: 0.7, rows: 1, sway: [0, 0.12] });
    if (r() < 0.045) {
      stalk(m, [p, add3(p, [0, 0.09, 0])], 0.002, 0x7a9a48, [0, 0.12], 0.0015, 1);
      blossom(m, add3(p, [0, 0.09, 0]), [0.1, 1, 0.1], 0.02, rgb(0xd8d6cc), rgb(0xd0a030), r, 6, [0.12, 0.12]);
    }
  }
});

const FALLEN: Record<string, number[]> = {
  autumn: [0x8a5a2a, 0xa87a34, 0x7a4426, 0xb09040, 0x6a4a2c],
  green: [0x6f8a3c, 0x8a8f42, 0xa89a48, 0x7a6a34],
  blossom: [0xd8b0bc, 0xe0ccd0, 0xc99aa8],
};

const fallenLeaf = (m: Model, p: V3, r: Rnd, colors: number[], size: number): void => {
  const a = r() * TAU;
  leaf(m, { color: 0xffffff, rows: 1, plump: true, fold: 0.3 * (r() - 0.3), droop: -0.9 + r() * 0.8 }, { at: p, dir: [Math.cos(a), 0.12 * r(), Math.sin(a)], up: unit([(r() - 0.5) * 0.7, 1, (r() - 0.5) * 0.7]), len: size, width: size * (0.45 + r() * 0.2), color: rgb(pick(r, colors)), shade: 0.75 + r() * 0.4 });
};

/** Loose leaves on the deck, `size` metres across. `kind`: autumn, green or blossom (petals). */
export const fallenLeaves = prop((m, size: number = 2, kind: 'autumn' | 'green' | 'blossom' = 'autumn', seed: number = 1) => {
  const r = seeded(seed + 241);
  const n = Math.round(26 * Math.pow(size, 1.5));
  for (let i = 0; i < n; i++) {
    const p = polar(r() * TAU, (size / 2) * Math.pow(r(), 0.7), 0.006 + r() * 0.012);
    fallenLeaf(m, p, r, FALLEN[kind], kind === 'blossom' ? 0.03 + r() * 0.02 : 0.07 + r() * 0.05);
  }
});

/** Drift of dead leaves blown against a wall or a step: along X, highest at z = 0, about 0.7 m deep */
export const leafDrift = prop((m, length: number = 2, height: number = 0.28, seed: number = 1) => {
  const r = seeded(seed + 251);
  const d = 0.35 + height * 1.4;
  const H = (x: number, z: number): number => {
    const e = clamp01(1 - Math.pow(Math.abs(x) / (length / 2), 3));
    return Math.max(0, height * e * Math.pow(clamp01(1 - z / (d * (0.75 + 0.25 * e))), 1.5) * (0.85 + 0.35 * lumps(x * 2.4, 0, z * 3, seed)));
  };
  const nx = Math.max(4, Math.round(length / 0.24));
  const nz = 4;
  const P = (i: number, j: number): V3 => {
    const x = (i / nx - 0.5) * length;
    const z = (j / nz) * d;
    return [x, H(x, z) - 0.008, z];
  };
  const N = (p: V3): V3 => unit([H(p[0] - 0.1, p[2]) - H(p[0] + 0.1, p[2]), 0.2, H(p[0], p[2] - 0.1) - H(p[0], p[2] + 0.1) + 0.02]);
  const tone = (): RGB => dim(mixRGB(rgb(0x8a5e30), rgb(0xa8843c), r()), 0.95);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const q = [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)] as [V3, V3, V3, V3];
      if (q.every((p) => p[1] < 0.004)) continue;
      matQuad(m, q, q.map(N) as [V3, V3, V3, V3], [tone(), tone(), tone(), tone()], r, 0, undefined, 0.9);
    }
  }
  for (let i = 0; i < length * 62; i++) {
    const x = (r() - 0.5) * length * 1.08;
    const z = Math.pow(r(), 1.3) * d * 1.5;
    fallenLeaf(m, [x, H(x, z) + 0.008 + r() * 0.012, z], r, FALLEN.autumn, 0.07 + r() * 0.055);
  }
});

// ---------------------------------------------------------------- water plants

/** Reeds and bulrushes for the edge of a pond, `width` across, up to `height`. Roots stand 0.3 m under y = 0. */
export const reeds = prop((m, width: number = 1.2, height: number = 1.7, seed: number = 1) => {
  const r = seeded(seed + 261);
  for (let i = 0; i < 34 * width; i++) {
    const p = polar(r() * TAU, (width / 2) * Math.sqrt(r()), -0.3);
    const a = r() * TAU;
    const c = rgb(pick(r, [0x65863c, 0x567a36, 0x7a9446, 0xa09c54]));
    blade(m, p, [Math.cos(a) * 0.13, 1, Math.sin(a) * 0.13], (height + 0.3) * (0.55 + r() * 0.45), 0.03, { c0: dim(c, 0.5), c1: mixRGB(c, rgb(0xb0a860), 0.35), droop: 0.25 + r() * 0.35, rows: 4, sway: [0, 0.8] });
  }
  for (let i = 0; i < 6 * width; i++) {
    const p = polar(i * 2.4, (width / 2) * 0.8 * Math.sqrt(r()), -0.3);
    const h = height * (0.78 + r() * 0.25);
    const top = add3(p, [(r() - 0.5) * 0.16, h + 0.3, (r() - 0.5) * 0.16]);
    stalk(m, [p, top], 0.007, 0x8a9450, [0, 0.7], 0.005, 1);
    limb(m, [add3(top, [0, -0.2, 0]), add3(top, [0, -0.19, 0]), add3(top, [0, -0.02, 0]), top], 0.021, 0.021, { color: 0x5c3a20, sides: 7, sway: [0.68, 0.7], smooth: 1, shape: (t) => (t === 0 || t === 1 ? 0.35 : 1) });
    stalk(m, [top, add3(top, [0, 0.1, 0])], 0.004, 0x9a8a50, [0.7, 0.72], 0.001, 1);
  }
});

/** Lily pads floating on water at y = 0, about `size` metres across. `flower` is a petal colour or null. */
export const waterLily = prop((m, size: number = 1.2, flower: number | null = 0xd8b4c0, seed: number = 1) => {
  const r = seeded(seed + 271);
  const n = Math.round(5 + size * 3);
  for (let i = 0; i < n; i++) {
    const R = (0.1 + r() * 0.1) * Math.min(1.3, 0.7 + size * 0.3);
    const p = polar(i * 2.4 + r() * 0.5, i === 0 ? size * 0.12 : (size / 2 - R) * Math.sqrt((i + 0.4) / n), 0.006 + (i % 3) * 0.004);
    const c = pick(r, [0x4f7a38, 0x5f8a40, 0x44702f, 0x7f8c3e]);
    const cut = r() * 360;
    // A round pad with one slit, its rim turned up a little
    touch(m, () => m.surface(16, 2, (u, v) => {
      const a = -(0.06 + u * 0.88) * TAU;
      const q = v * R * (1 + 0.03 * Math.sin(a * 7));
      return [Math.cos(a) * q, v === 1 ? 0.012 + 0.006 * Math.sin(a * 3 + i) : 0.002, Math.sin(a) * q];
    }, M.leaf(c, { rough: 0.34 }), { at: p, rot: [0, cut, 0], size: [3, 0.5], leaf: true }), (v) => {
      const d = Math.hypot(v.p[0] - p[0], v.p[2] - p[2]) / R;
      v.color = d > 0.9 ? mixRGB(v.color, rgb(0x8a5a3a), 0.35) : d < 0.1 ? mixRGB(v.color, rgb(0xb0b868), 0.4) : v.color;
    });
  }
  if (flower !== null) {
    const at: V3 = [0.02, 0.02, size * 0.05];
    for (let k = 0; k < 3; k++) {
      const c = 8 - k;
      for (let i = 0; i < c; i++) {
        const a = (i / c) * TAU + k * 0.35;
        leaf(m, { color: flower, rim: 0xe0dcd4, rimDepth: 0.4, rows: 2, fold: 0.45, droop: -0.7, outline: (t) => Math.sin(Math.PI * Math.pow(t, 0.7)) }, { at: add3(at, polar(a, 0.012, k * 0.008)), dir: [Math.cos(a), 0.25 + k * 0.75, Math.sin(a)], len: 0.105 - k * 0.014, width: 0.042, shade: 0.92 + k * 0.08 });
      }
    }
    m.ball(0.016, M.leaf(0xd0a030), { at: add3(at, [0, 0.03, 0]), sides: 7 });
  }
});

const duckweedPrint = print('duckweed', 384, 384, (g, w, h, rnd) => {
  for (let i = 0; i < 1500; i++) {
    const a = rnd() * TAU;
    const q = Math.pow(rnd(), 0.6) * w * 0.48 * (0.82 + 0.18 * Math.sin(a * 5 + 1) * Math.sin(a * 3));
    const x = w / 2 + Math.cos(a) * q;
    const y = h / 2 + Math.sin(a) * q;
    const v = rnd();
    g.fillStyle = `rgb(${88 + v * 60},${126 + v * 46},${46 + v * 26})`;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.ellipse(x + Math.cos(k * 2.1 + a) * 3, y + Math.sin(k * 2.1 + a) * 3, 3.6, 2.8, k * 2.1 + a, 0, 7);
      g.fill();
    }
    g.fillStyle = 'rgba(30,50,16,0.35)';
    g.fillRect(x, y, 1.5, 1.5);
  }
});

/** Film of duckweed on water at y = 0, `size` metres across. Overlap a few, turned. */
export const duckweed = prop((m, size: number = 1.6) => {
  m.print(duckweedPrint, size, size, { at: [0, 0.006, 0], rot: [-90, 0, 0] });
});

// ---------------------------------------------------------------- stones and wood

/** Field stone or boulder: `size` metres long, with broken faces. `mossy` 0..1 greens it from the top. */
export const rock = prop((m, size: number = 0.8, mossy: number = 0.4, color: number = 0x65645e, seed: number = 1) => {
  const r = seeded(seed + 281);
  stone(m, [0, 0, 0], [size / 2, size * (0.28 + r() * 0.12), size * (0.34 + r() * 0.12)], color, mossy, r, size > 0.5 ? [18, 10] : [11, 6]);
  if (size >= 0.7) m.solid(size * 0.86, size * 0.5, size * 0.66);
});

/** A stone with broken faces: a lump cut by random planes, sunk a little into the ground */
export function stone(m: Model, at: V3, half: V3, color: number, mossy: number, r: Rnd, cells: [number, number] = [10, 6], turn = r() * TAU): void {
  const count = cells[0] > 8 ? 11 : 8;
  const planes = Array.from({ length: count }, (_, i) => {
    const y = 0.98 - (1.05 * i) / (count - 1);
    const q = Math.sqrt(1 - y * y);
    const a = i * 2.39996 + r() * 0.9;
    return { n: unit([q * Math.cos(a) + (r() - 0.5) * 0.3, y, q * Math.sin(a) + (r() - 0.5) * 0.3]), h: 0.66 + r() * 0.26 };
  });
  const seed = r() * 50;
  const c = rgb(color);
  const g = m.parts.solid;
  const s = skin('stone', 0.88, 0.4);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const P = (i: number, j: number): V3 => {
    const a = (i / cells[0]) * TAU;
    // The lowest row goes straight down into the ground
    const b = lerp(0.46, 1, Math.max(0, j - 1) / (cells[1] - 1)) * Math.PI;
    const d: V3 = [Math.sin(b) * Math.cos(a), -Math.cos(b), Math.sin(b) * Math.sin(a)];
    let q = 1.16;
    for (const p of planes) {
      const k = d[0] * p.n[0] + d[1] * p.n[1] + d[2] * p.n[2];
      if (k > 0.05) q = Math.min(q, p.h / k);
    }
    q *= 1 + 0.03 * lumps(d[0] * 5, d[1] * 5, d[2] * 5, seed);
    const x = d[0] * q * half[0] * (j === 0 ? 1.04 : 1);
    const z = d[2] * q * half[2] * (j === 0 ? 1.04 : 1);
    return [at[0] + x * cos + z * sin, at[1] + (j === 0 ? -0.06 : d[1] * q * half[1] * 1.55 + half[1] * 0.28), at[2] - x * sin + z * cos];
  };
  const heart: V3 = add3(at, [0, half[1] * 0.6, 0]);
  const grid = Array.from({ length: cells[0] + 1 }, (_, i) => Array.from({ length: cells[1] + 1 }, (_, j) => P(i % cells[0], j)));
  const tri = (p: V3, q: V3, o: V3): void => {
    const e = cross3(sub3(q, p), sub3(o, p));
    if (dot3(e, e) < 1e-14) return;
    const f = unit(e);
    // Faces stay flat and their edges only just round
    const id = [p, q, o].map((v) => {
      const n = unit(add3(f, unit(sub3(v, heart)), 0.22));
      const y = (v[1] - at[1]) / (half[1] * 1.6);
      const green = clamp01((f[1] * 0.6 + y * 0.5 - 0.5 + 0.55 * lumps(v[0] * 3.1, v[1] * 3, v[2] * 3.1, seed)) * 2.2) * mossy;
      const tone = mixRGB(dim(c, 0.7 + 0.3 * clamp01(y) + 0.16 * lumps(v[0] * 5, v[1] * 6, v[2] * 5, seed)), rgb(0x55692f), green);
      const [u, w] = Math.abs(f[1]) > 0.6 ? [v[0], v[2]] : Math.abs(f[0]) > Math.abs(f[2]) ? [v[2], v[1]] : [v[0], v[1]];
      return vert(g, v, n, u, w, tone, s, 0);
    });
    g.tri(id[0], id[1], id[2]);
  };
  for (let i = 0; i < cells[0]; i++) {
    for (let j = 0; j < cells[1]; j++) {
      tri(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1]);
      tri(grid[i][j], grid[i + 1][j + 1], grid[i + 1][j]);
    }
  }
}

/** Handful of pebbles and cobbles scattered over `size` metres */
export const pebbles = prop((m, size: number = 1, count: number = 14, seed: number = 1) => {
  const r = seeded(seed + 291);
  for (let i = 0; i < count; i++) {
    const s = 0.025 + r() * r() * 0.075;
    stone(m, polar(r() * TAU, (size / 2) * Math.sqrt(r()), -s * 0.2), [s, s * 0.6, s * 0.8], pick(r, [0x7f7c74, 0x6a6862, 0x8f8878, 0x74706a]), 0.1, r, [6, 4]);
  }
});

/** Silvered branch washed up by the pond, `length` metres, lying along X */
export const driftwood = prop((m, length: number = 1.6, seed: number = 1) => {
  const r = seeded(seed + 301);
  const L = length;
  const look = { color: 0x9a9284, end: 0x7f776a, sides: 8, kind: 'wood' as const, rough: 0.95, grain: 3, smooth: 3 };
  const line = limb(m, [[-L / 2, 0.05, 0], [-L * 0.2, 0.09, 0.05 * L], [L * 0.12, 0.06, -0.03 * L], [L / 2, 0.13 * L, 0.06 * L]], 0.05 + L * 0.026, 0.02, { ...look, shape: (t, a) => 1 + 0.16 * lumps(a * 1.5, t * 7, 0, seed) + 0.25 * Math.max(0, 0.15 - t) * 5 });
  for (let i = 0; i < 4; i++) {
    const p = line[2 + i * 2];
    const s = i % 2 ? 1 : -1;
    const l = L * (0.16 + r() * 0.2);
    limb(m, [p, add3(p, [l * 0.4, l * 0.35, s * l * 0.4]), add3(p, [l * (0.7 + r() * 0.4), l * (0.4 + r() * 0.6), s * l * 0.7])], 0.026, 0.007, { ...look, sides: 5, smooth: 2 });
  }
  // Torn roots at the thick end
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    limb(m, [[-L / 2 + 0.04, 0.06, 0], [-L / 2 - 0.08, 0.07 + Math.sin(a) * 0.05, Math.cos(a) * 0.08], [-L / 2 - 0.14 - r() * 0.1, Math.max(0.01, 0.08 + Math.sin(a) * 0.15), Math.cos(a) * 0.17]], 0.024, 0.005, { ...look, sides: 5, smooth: 1 });
  }
});

/** Mossy log on the ground, along X, with bracket fungus and a few ferns' worth of rot */
export const log = prop((m, length: number = 1.8, radius: number = 0.18, seed: number = 1) => {
  const r = seeded(seed + 311);
  touch(m, () => limb(m, [[-length / 2, radius * 0.9, 0], [0, radius * 0.86, 0.03], [length / 2, radius * 0.92, 0]], radius, radius * 0.9, { color: 0x7a6c5a, sides: 14, kind: oakBark, grain: 1, smooth: 4, shape: (t, a) => 1 + 0.06 * lumps(a * 2, t * 5, 0, seed) }), (v) => {
    const g = clamp01((v.p[1] / (radius * 1.9) - 0.6 + 0.35 * lumps(v.p[0] * 3, 0, v.p[2] * 5, seed)) * 2.4);
    v.color = mixRGB(v.color, rgb(0x6a7f38), g * 0.85);
  });
  for (const s of [-1, 1]) m.cyl(radius * 0.95, 0.02, M.wood(0xa58a62, { rough: 0.9 }), { at: [(s * length) / 2 - (s > 0 ? 0.02 : 0), radius * 0.9, 0], rot: [0, 0, -90], sides: 14, bevel: 0.004 });
  for (let i = 0; i < 5; i++) shelf(m, [(r() - 0.5) * length * 0.8, radius * (0.75 + r() * 0.5), radius * 0.9], 0.045 + r() * 0.04, 0x97764a, 0);
  m.solid(length, radius * 1.8, radius * 1.8);
});

// ---------------------------------------------------------------- mushrooms

const toadstool = (m: Model, at: V3, h: number, cap: number, color: number, stem: number, glow: number, r: Rnd, spots: boolean): void => {
  const lean: V3 = [(r() - 0.5) * h * 0.35, h, (r() - 0.5) * h * 0.35];
  const top = add3(at, lean);
  limb(m, [at, add3(at, [lean[0] * 0.2, h * 0.5, lean[2] * 0.2]), top], cap * 0.24, cap * 0.15, { color: stem, sides: 6, kind: 'leaf', rough: 0.7, smooth: 2, shape: (t) => 1 + 0.5 * Math.max(0, 0.25 - t) * 4 });
  const tip = [(r() - 0.5) * 22, r() * 360, (r() - 0.5) * 22] as V3;
  const f = 0.55 + r() * 0.35;
  const skin = glow > 0 ? M.glow(color, glow, 'pulse') : M.leaf(color, { rough: 0.4 });
  m.lathe([[cap * 0.92, -cap * 0.08], [cap, 0], [cap * 0.9, cap * f * 0.45], [cap * 0.55, cap * f * 0.85], [cap * 0.2, cap * f], [0, cap * f * 1.02]], skin, { at: top, rot: tip, sides: 11, crease: 80 });
  // Gills
  m.lathe([[cap * 0.14, cap * 0.06], [cap * 0.92, -cap * 0.08]], glow > 0 ? M.glow(color, glow * 0.5, 'pulse') : M.leaf(0xc8b898, { rough: 0.8 }), { at: top, rot: tip, sides: 11, scale: [1, 1, 1] });
  if (spots) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const q = 0.25 + 0.6 * (i / 9);
      m.lathe([[cap * 0.11, 0], [cap * 0.07, cap * 0.05], [0, cap * 0.06]], M.plastic(0xd2cab8, { rough: 0.9 }), { at: add3(top, [Math.cos(a) * cap * q, cap * f * Math.sqrt(1 - q * q * 0.9) * 0.98, Math.sin(a) * cap * q]), rot: [q * 40 * Math.sin(a), 0, -q * 40 * Math.cos(a)], sides: 5 });
    }
  }
};

/** Troop of mushrooms, about 0.4 m across. `kind`: brown, red (with white spots), pale. */
export const mushrooms = prop((m, kind: 'brown' | 'red' | 'pale' = 'brown', count: number = 6, seed: number = 1) => {
  const r = seeded(seed + 321);
  const color = kind === 'brown' ? 0x8a6238 : kind === 'red' ? 0x9c3324 : 0xc4b490;
  for (let i = 0; i < count; i++) {
    const s = kind === 'red' ? 0.055 + r() * 0.04 : 0.03 + r() * 0.035;
    toadstool(m, polar(i * 2.4 + r(), 0.05 + 0.055 * i * (0.6 + r() * 0.4), -0.01), s * (1.3 + r() * 1.1), s, color, 0xc9bda0, 0, r, kind === 'red');
  }
});

/** Glowing mushrooms for dark corners, tall and thin; they breathe slowly and light the floor. `height` up to 1 m. */
export const glowShrooms = prop((m, height: number = 0.35, color: number = 0x4fb4c4, count: number = 8, seed: number = 1) => {
  const r = seeded(seed + 331);
  for (let i = 0; i < count; i++) {
    const h = height * (i === 0 ? 1 : 0.35 + r() * 0.5);
    toadstool(m, polar(i * 2.4 + r(), height * 0.16 * Math.sqrt(i) * 1.6, -0.01), h, h * (0.2 + r() * 0.12), color, 0x8f9aa0, 0.85, r, false);
  }
  m.light([0, height * 0.9 + 0.15, 0], color, 0.7 + height * 0.9, 2.4 + height * 2.5);
});

const shelf = (m: Model, at: V3, size: number, color: number, glow: number): void => {
  const mat = glow > 0 ? M.glow(color, glow, 'pulse') : M.leaf(color, { rough: 0.7 });
  m.lathe([[0, -size * 0.12], [size * 0.8, -size * 0.06], [size, 0.004], [size * 0.7, size * 0.2], [0, size * 0.34]], mat, { at, rot: [6, -90, 0], arc: 180, sides: 9, crease: 80 });
};

/** Shelves of bracket fungus for walls and trunks, back at z = 0, climbing `height` metres. `glow` 0 for plain ones. */
export const bracketFungus = prop((m, height: number = 1.2, color: number = 0xb0804a, glow: number = 0, seed: number = 1) => {
  const r = seeded(seed + 341);
  const n = Math.round(6 + height * 7);
  for (let i = 0; i < n; i++) {
    const y = height * (i / n) * (0.8 + r() * 0.3);
    shelf(m, [Math.sin(i * 1.7) * 0.14 + (r() - 0.5) * 0.12, y, 0], lerp(0.14, 0.05, i / n) * (0.75 + r() * 0.5), color, glow);
  }
  if (glow > 0) m.light([0, height * 0.45, 0.3], color, 0.8, 3);
});

/** Loose earth: a mound `size` metres across, as spilled from a pot or dug up. Dark and wet unless told otherwise. */
export const soilHeap = prop((m, size: number = 0.8, height: number = 0.18, color: number = 0x3a2c1f, seed: number = 1) => {
  const r = seeded(seed + 351);
  const c = rgb(color);
  patchDisc(m, size, size * 0.85, height, seed, 0.97, (x, z, y) => dim(c, 0.8 + 0.25 * y + 0.2 * lumps(x * 9, 0, z * 9, seed)), 5, 16);
  for (let i = 0; i < 9; i++) m.ball(0.012 + r() * 0.03, M.soil(color), { at: polar(r() * TAU, size * (0.34 + r() * 0.26), 0.006), scale: [1.2, 0.7, 1], sides: 5 });
});
