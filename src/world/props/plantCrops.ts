import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, paper, print, scuff, text } from '../stage/prints';
import { type LeafLook, type RGB, type Rnd, add3, blade, clamp01, crown, dim, leaf, lerp, limb, lumps, matQuad, mixRGB, pick, rgb, seeded, stalk, swaying, touch, unit } from './leafKit';
import { blossom } from './plantTrees';

/** Flowers, vegetables, herbs, seedlings, compost and hay. Metres, standing on y = 0. Rows run along X. */

const TAU = Math.PI * 2;
const polar = (a: number, r: number, y = 0): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];

const PLAIN: LeafLook = { color: 0x55803a, rim: 0x86984a, rimDepth: 0.25, rows: 1, plump: true, fold: 0.2, droop: 0.6 };
const HEART: LeafLook = { color: 0x55803a, rim: 0x86984a, rimDepth: 0.25, rows: 3, fold: 0.18, droop: 0.9, ts: [0, 0.05, 0.3, 0.65, 1], outline: (t) => (t === 0 ? 0.5 : t < 0.1 ? 0.86 : t < 0.4 ? 1 : t < 0.8 ? 0.62 : 0) };

// ---------------------------------------------------------------- flowers, one at a time

type Grow = (m: Model, at: V3, r: Rnd, color?: number) => void;

const growTulip: Grow = (m, at, r, color = 0xb8442e) => {
  const h = 0.3 + r() * 0.12;
  const a = r() * TAU;
  const top = add3(at, polar(a, 0.05 * r(), h));
  stalk(m, [at, add3(at, polar(a, 0.01, h * 0.5)), top], 0.0055, 0x7a9a4a, [0, 0.35], 0.004, 1);
  for (let i = 0; i < 3; i++) {
    const b = a + i * 2.2 + r();
    leaf(m, { color: 0x5e8a50, rim: 0x86a068, rows: 3, fold: 0.5, droop: 0.55 + r() * 0.5, outline: (t) => Math.pow(Math.sin(Math.PI * Math.pow(Math.max(t, 0.04), 0.7)), 0.8) }, { at, dir: [Math.cos(b) * 0.42, 1, Math.sin(b) * 0.42], up: polar(b + Math.PI, 1), len: h * (0.75 + r() * 0.25), width: 0.055, shade: 0.85 + r() * 0.3, sway: [0, 0.25] });
  }
  // Six petals that close to a cup
  for (let i = 0; i < 6; i++) {
    const b = (i / 6) * TAU + a;
    const inner = i % 2;
    leaf(m, { color, rim: 0xd0a050, rimDepth: 0.16, rows: 3, fold: 0.42, droop: -0.75, outline: (t) => Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.16 + t * 0.8)), 0.6) }, { at: add3(top, polar(b, 0.006, 0)), dir: [Math.cos(b) * 0.8, 1, Math.sin(b) * 0.8], up: polar(b + Math.PI, 1, 0.8), len: 0.072, width: 0.052, shade: inner ? 0.86 : 1.05, sway: [0.35, 0.38] });
  }
};

const growPoppy: Grow = (m, at, r, color = 0xb23a24) => {
  const h = 0.35 + r() * 0.2;
  const top = add3(at, [(r() - 0.5) * 0.1, h, (r() - 0.5) * 0.1]);
  stalk(m, [at, add3(at, [0.01, h * 0.6, 0]), top], 0.0035, 0x7a8f4c, [0, 0.5], 0.0025, 1);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    leaf(m, PLAIN, { at: add3(at, [0, 0.02 + i * 0.03, 0]), dir: [Math.cos(a), 0.8, Math.sin(a)], len: 0.12, width: 0.035, color: rgb(0x6a8a50), sway: [0, 0.15] });
  }
  for (let i = 0; i < 4; i++) {
    const a = i * (TAU / 4) + r();
    leaf(m, { color, rows: 2, fold: 0.35, droop: -0.3, wave: 0.2, outline: (t) => (t === 0 ? 0.25 : t < 1 ? 1 : 0.5) }, { at: top, dir: [Math.cos(a), 0.55, Math.sin(a)], len: 0.05, width: 0.075, shade: 0.9 + r() * 0.2, sway: [0.5, 0.55] });
  }
  swaying(m, 0.5, () => m.ball(0.011, M.leaf(0x2a2620), { at: add3(top, [0, 0.012, 0]), sides: 6 }));
};

const growDaisy: Grow = (m, at, r, color = 0xd6d4cc) => {
  const h = 0.2 + r() * 0.16;
  const top = add3(at, [(r() - 0.5) * 0.1, h, (r() - 0.5) * 0.1]);
  stalk(m, [at, top], 0.003, 0x7a9a48, [0, 0.4], 0.002, 1);
  leaf(m, PLAIN, { at, dir: [r() - 0.5, 0.5, r() - 0.5], len: 0.1, width: 0.035 });
  blossom(m, top, unit([(r() - 0.5) * 0.7, 1, (r() - 0.5) * 0.7 + 0.2]), 0.036, rgb(color), rgb(0xc8942a), r, 9, [0.4, 0.42]);
};

const growMarigold: Grow = (m, at, r, color = 0xc87a22) => {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    leaf(m, PLAIN, { at: add3(at, [0, 0.02 + i * 0.01, 0]), dir: [Math.cos(a), 0.9, Math.sin(a)], len: 0.11, width: 0.045, color: rgb(pick(r, [0x4f7a34, 0x5e8a3c])), sway: [0, 0.1] });
  }
  for (let k = 0; k < 3; k++) {
    const top = add3(at, polar(k * 2.1 + r(), 0.05, 0.14 + r() * 0.07));
    for (let ring = 0; ring < 2; ring++) blossom(m, add3(top, [0, ring * 0.008, 0]), [0, 1, 0], 0.032 - ring * 0.011, dim(rgb(color), ring ? 1.15 : 0.9), rgb(0xa85a1c), r, 8 - ring * 2, [0.1, 0.1]);
  }
};

const growLavender: Grow = (m, at, r, color = 0x7a68a8) => {
  const g = rgb(0x7f8f68);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    const tilt = 0.1 + 0.38 * Math.sqrt(i / 15);
    const h = 0.34 + r() * 0.12;
    const top = add3(at, [Math.cos(a) * tilt * h, h, Math.sin(a) * tilt * h]);
    stalk(m, [at, top], 0.0022, 0x8f9c70, [0, 0.4], 0.0018, 1);
    // The flower spike: four rough rings
    limb(m, [add3(top, [0, -0.025, 0]), add3(top, [Math.cos(a) * 0.02, 0.055, Math.sin(a) * 0.02])], 0.011, 0.004, { color: r() < 0.4 ? 0x8f7cc0 : color, sides: 4, sway: [0.38, 0.46], smooth: 3, shape: (t) => 0.8 + 0.4 * Math.cos(t * 19) });
    if (i < 12) blade(m, at, [Math.cos(a + 1) * 0.6, 1, Math.sin(a + 1) * 0.6], 0.16 + r() * 0.08, 0.009, { c0: dim(g, 0.6), c1: g, droop: 0.4, rows: 1, sway: [0, 0.1] });
  }
};

const growRose: Grow = (m, at, r, color = 0xb0475a) => {
  roseHead(m, at, unit([(r() - 0.5) * 0.6, 1, (r() - 0.5) * 0.6]), 0.045 + r() * 0.015, color, r, [0.1, 0.12]);
};

/** Open rose, 5 + 4 petals round a tight heart; about 40 triangles */
export function roseHead(m: Model, at: V3, n: V3, size: number, color: number, r: Rnd, sway: [number, number] = [0, 0]): void {
  const t = unit(Math.abs(n[1]) > 0.8 ? [n[1], -n[0], 0] : [n[2], 0, -n[0]]);
  const b: V3 = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  const c = rgb(color);
  for (let k = 0; k < 3; k++) {
    const count = 6 - k;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + k * 0.7 + r() * 0.2;
      const out = add3([t[0] * Math.cos(a), t[1] * Math.cos(a), t[2] * Math.cos(a)], b, Math.sin(a));
      leaf(m, { color, rows: 1, plump: true, blunt: true, fold: 0.35, droop: k === 0 ? 0.5 : -0.5 }, { at: add3(at, out, size * 0.05), dir: add3(out, n, 0.45 + k * 1.05), up: n, len: size * (0.98 - k * 0.12), width: size * (1.25 - k * 0.2), color: dim(c, 1.12 - k * 0.2 + r() * 0.1), sway });
    }
  }
}

const FLOWERS = { tulip: growTulip, poppy: growPoppy, daisy: growDaisy, marigold: growMarigold, lavender: growLavender, rose: growRose } as const;
export type FlowerKind = keyof typeof FLOWERS;

/** A few flowers growing together without a bed, `spread` metres across. `kind`: tulip, poppy, daisy, marigold, lavender. */
export const flowers = prop((m, kind: FlowerKind = 'tulip', count: number = 7, spread: number = 0.5, color: number | undefined = undefined, seed: number = 1) => {
  const r = seeded(seed + 401);
  for (let i = 0; i < count; i++) FLOWERS[kind](m, polar(i * 2.4 + r() * 0.6, (spread / 2) * Math.sqrt((i + 0.3 * r()) / count), -0.01), r, color);
});

/** Earth of a bed: level crumbs with a hollow rim. Along X and Z, top at about y = 0.04 */
export function bedSoil(m: Model, w: number, d: number, color = 0x3a2b1d, at: V3 = [0, 0, 0], seed = 1): void {
  const nu = Math.max(4, Math.round(w / 0.16));
  const nv = Math.max(3, Math.round(d / 0.16));
  m.surface(nu, nv, (u, v) => {
    const x = (u - 0.5) * w;
    const z = (0.5 - v) * d;
    const rim = Math.min(1, Math.min(u, 1 - u) * nu * 0.9, Math.min(v, 1 - v) * nv * 0.9);
    return [x, 0.045 * Math.min(1, rim + 0.05) + 0.016 * lumps(x * 6, 1, z * 6, seed) * Math.min(1, rim * 3) - (rim <= 0 ? 0.03 : 0), z];
  }, M.soil(color), { at, size: [w * 1.6, d * 1.6] });
}

/**
 * Planted bed on the ground, `w` along X by `d`: earth and flowers in loose rows. `kind`: tulip, poppy, daisy,
 * marigold, lavender, or mixed. Put it in a `raisedBed` or a ring of stones.
 */
export const flowerBed = prop((m, w: number = 2, d: number = 0.8, kind: FlowerKind | 'mixed' = 'tulip', colors: number[] = [0xb8442e, 0xc8942e, 0xc87a86], seed: number = 1) => {
  const r = seeded(seed + 411);
  bedSoil(m, w, d, undefined, undefined, seed);
  const gap = kind === 'lavender' ? 0.3 : kind === 'marigold' ? 0.2 : 0.145;
  const nx = Math.max(1, Math.floor((w - 0.12) / gap));
  const nz = Math.max(1, Math.floor((d - 0.12) / gap));
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      if (r() < 0.12) continue;
      const at: V3 = [((i + 0.5) / nx - 0.5) * (w - 0.1) + (r() - 0.5) * gap * 0.6, 0.035, ((j + 0.5) / nz - 0.5) * (d - 0.1) + (r() - 0.5) * gap * 0.6];
      const k = kind === 'mixed' ? pick(r, ['tulip', 'poppy', 'daisy', 'marigold'] as const) : kind;
      FLOWERS[k](m, at, r, kind === 'mixed' || kind === 'lavender' ? undefined : colors[Math.floor(clamp01((i + 0.5) / nx + (r() - 0.5) * 0.12) * colors.length * 0.999)]);
    }
  }
});

/** Sunflower, 1 to 2.6 m, its face turned to +Z and up a little. `tired` ones look at their feet. */
export const sunflower = prop((m, height: number = 1.8, seed: number = 1, tired: boolean = false) => {
  const r = seeded(seed + 421);
  const h = height;
  const bow = tired ? 0.16 : 0.07;
  const top: V3 = [(r() - 0.5) * 0.08, h, bow];
  const line = stalk(m, [[0, -0.02, 0], [0.01, h * 0.55, 0], [top[0] * 0.8, h * 0.95, bow * 0.1], add3(top, [0, 0, -0.03])], 0.016, 0x7f9648, [0, 0.55], 0.01, 3);
  for (let i = 0; i < Math.round(4 + h * 3); i++) {
    const p = line[Math.min(line.length - 4, 1 + Math.floor((i / (4 + h * 3)) * 6))];
    const a = i * 2.4 + 0.8;
    const L = lerp(0.28, 0.16, p[1] / h);
    leaf(m, HEART, { at: add3(p, polar(a, 0.05, 0.02)), dir: [Math.cos(a), 0.35, Math.sin(a)], len: L, width: L * 0.86, color: rgb(pick(r, [0x55803a, 0x4b7534, 0x638c40])), shade: lerp(0.75, 1.1, p[1] / h), sway: [0.3 * (p[1] / h), 0.3 * (p[1] / h) + 0.2] });
  }
  const tilt = tired ? -0.75 : 0.28;
  const n = unit([top[0], tilt, 1]);
  const t = unit([n[2], 0, -n[0]]);
  const b: V3 = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  const R = 0.075 + h * 0.018;
  const face = add3(top, n, 0.02);
  for (let k = 0; k < 2; k++) {
    const count = 15;
    for (let i = 0; i < count; i++) {
      const a = ((i + k * 0.5) / count) * TAU;
      const d = add3([t[0] * Math.cos(a), t[1] * Math.cos(a), t[2] * Math.cos(a)], b, Math.sin(a));
      leaf(m, { color: 0xc8921e, rim: 0xb87418, rimDepth: 0.2, rows: 1, plump: true, fold: 0.2, droop: tired ? 0.9 : 0.35 }, { at: add3(face, d, R * 0.86), dir: add3(d, n, 0.2 - k * 0.15), up: n, len: R * (0.95 + r() * 0.3), width: R * 0.36, shade: 1.05 - k * 0.2, sway: [0.55, 0.6] });
    }
  }
  const pitch = (Math.atan2(n[2], n[1]) * 180) / Math.PI;
  swaying(m, 0.55, () => {
    m.lathe([[R * 0.2, -0.045], [R * 0.95, -0.02], [R, 0]], M.leaf(0x6c8a44), { at: top, rot: [pitch, 0, 0], sides: 12 });
    m.lathe([[R, 0], [R * 0.96, 0.022], [R * 0.7, 0.03], [R * 0.4, 0.018], [0, 0.012]], M.soil(0x4a2f18, { rough: 0.9 }), { at: top, rot: [pitch, 0, 0], sides: 16, crease: 80 });
  });
});

/** Rose bush, `size` metres high, full of flowers; good along walls, benches and arches */
export const roseBush = prop((m, size: number = 1, color: number = 0xb0475a, seed: number = 1) => {
  const r = seeded(seed + 431);
  const s = size / 2;
  const clumps = [{ at: [0, s * 1.05, 0] as V3, r: [s * 0.8, s * 0.85, s * 0.72] as V3 }, { at: [-s * 0.5, s * 0.8, s * 0.1] as V3, r: [s * 0.55, s * 0.6, s * 0.5] as V3 }, { at: [s * 0.52, s * 0.86, -s * 0.05] as V3, r: [s * 0.5, s * 0.64, s * 0.5] as V3 }];
  for (let i = 0; i < 6; i++) limb(m, [polar(i, 0.04), polar(i, s * 0.35, s * 0.7)], 0.014, 0.008, { color: 0x5e6a3a, sides: 4, smooth: 1 });
  crown(m, clumps, { colors: [0x3f6a34, 0x4c7a3a, 0x385e30], odd: 0x7a3a2c, oddShare: 0.05, coreColor: 0x3f6432, core: 0.78, coreCells: [8, 5], leaf: PLAIN, size: 0.075, wide: 0.62, density: 210, light: [0.6, 1.06], sway: 0.15, wild: 0.3, stick: 0.7, hang: 0.2, matScale: 0.6, spray: 3 }, r);
  const n = Math.round(9 + size * 15);
  for (let i = 0; i < n; i++) {
    const c = clumps[i % 3];
    const y = 1 - 1.35 * ((i + 0.5) / n);
    const q = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.4;
    const o: V3 = [q * Math.cos(a), y, q * Math.sin(a)];
    roseHead(m, add3(c.at, [o[0] * c.r[0] * 1.02, o[1] * c.r[1] * 1.02, o[2] * c.r[2] * 1.02]), unit(add3(o, [0, 0.3, 0])), 0.055 + r() * 0.02, color, r, [0.18, 0.2]);
  }
  if (size >= 1) m.solid(size * 0.8, size * 0.9, size * 0.7);
});

// ---------------------------------------------------------------- vegetables

const fruit = (m: Model, at: V3, rad: number, color: number, sway = 0, squash = 0.88): void => {
  const put = (): unknown => m.lathe([[0, -rad * squash], [rad * 0.72, -rad * 0.68 * squash], [rad, 0], [rad * 0.74, rad * 0.7 * squash], [0, rad * 0.8 * squash]], M.leaf(color, { rough: 0.24 }), { at, sides: 7, crease: 85 });
  if (sway > 0) swaying(m, sway, put);
  else put();
};

const tomatoPlant = (m: Model, x: number, h: number, r: Rnd): void => {
  const P = (t: number): V3 => [x + Math.sin(t * 9 + x * 5) * 0.035, t * h, Math.cos(t * 9 + x * 5) * 0.035];
  stalk(m, [0, 0.25, 0.5, 0.75, 1].map(P), 0.011, 0x7a9648, [0, 0.12], 0.005, 2);
  const n = 19;
  for (let i = 0; i < n; i++) {
    const t = 0.12 + 0.88 * (i / n);
    const p = P(t);
    const a = i * 2.4 + x * 3;
    const L = lerp(0.34, 0.2, t) * (0.85 + r() * 0.3);
    const d: V3 = [Math.cos(a), 0.25, Math.sin(a) * 0.85];
    const end = add3(add3(p, d, L), [0, -L * 0.35, 0]);
    const c = rgb(i < 2 ? 0xa89a48 : pick(r, [0x4f7a38, 0x5d8a40, 0x446c32]));
    stalk(m, [p, add3(p, d, L * 0.6), end], 0.004, 0x7a9648, [0.08, 0.3], 0.002, 1);
    for (let k = 0; k < 5; k++) {
      const q = 0.42 + (k >> 1) * 0.24;
      const s = k === 4 ? 0 : k % 2 ? 1 : -1;
      const at = k === 4 ? end : add3(add3(p, d, L * q), [0, -L * 0.35 * q * q, 0]);
      leaf(m, PLAIN, { at, dir: [d[0] * 0.6 - d[2] * s, -0.35, d[2] * 0.6 + d[0] * s], len: L * (k === 4 ? 0.52 : 0.42), width: L * 0.24, color: c, shade: lerp(0.72, 1.08, t), sway: [0.2, 0.35] });
    }
  }
  for (let k = 0; k < 4; k++) {
    const t = 0.2 + k * 0.19;
    const s = k % 2 ? 1 : -1;
    const p = add3(P(t), [0.05 * (r() - 0.5), -0.02, s * 0.09]);
    stalk(m, [P(t), add3(p, [0, 0.03, 0]), add3(p, [0, -0.12, s * 0.02])], 0.004, 0x7a9648, [0, 0.1], 0.003, 1);
    const ripe = [0xa8301e, 0xb8401e, 0xc0702a, 0x8f9a40][k];
    for (let i = 0; i < 5; i++) fruit(m, add3(p, [(i % 2 ? 0.032 : -0.03) + r() * 0.01, -0.025 - i * 0.024, s * 0.025 * (i % 3)]), 0.03 + r() * 0.008, i === 4 ? 0xb8903a : ripe, 0.08);
  }
};

/** Tomatoes on strings between two posts, along X, 1.9 m high, `length` metres; ripe at the bottom */
export const tomatoRow = prop((m, length: number = 3, seed: number = 1) => {
  const r = seeded(seed + 441);
  const H = 1.95;
  const L = length;
  const post = M.steel(0x8b9090, { wear: 0.6 });
  for (const s of [-1, 1]) {
    m.tube([[(s * L) / 2, 0, 0], [(s * L) / 2, H, 0]], 0.018, post);
    m.tube([[(s * L) / 2, H - 0.02, 0], [s * (L / 2 + 0.32), 0.02, 0]], 0.006, post);
    m.box(0.12, 0.012, 0.12, post, { at: [(s * L) / 2, 0, 0] });
  }
  m.tube([[-L / 2 - 0.02, H, 0], [L / 2 + 0.02, H, 0]], 0.011, post);
  const n = Math.max(2, Math.round(L / 0.46));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * L;
    const h = 1.45 + r() * 0.35;
    m.tube([[x, H, 0], [x, 0.03, 0]], 0.0022, M.cloth(0xb8ad8c), { sides: 3 });
    tomatoPlant(m, x, h, r);
  }
  m.solid(L, 1.5, 0.3);
});

/** Row of maize, 2.1 m high, along X; cobs with silk, tassels on top */
export const cornRow = prop((m, length: number = 3, height: number = 2.1, seed: number = 1) => {
  const r = seeded(seed + 451);
  const n = Math.max(2, Math.round(length / 0.27));
  for (let i = 0; i < n; i++) {
    const h = height * (0.86 + r() * 0.2);
    const x = ((i + 0.5) / n - 0.5) * length + (r() - 0.5) * 0.06;
    const z = (r() - 0.5) * 0.08;
    const top: V3 = [x + (r() - 0.5) * 0.14, h * 0.88, z + (r() - 0.5) * 0.14];
    const line = limb(m, [[x, -0.02, z], [x, h * 0.45, z], top], 0.016, 0.007, { color: 0x8a9a4c, end: 0xa0a85c, sides: 5, sway: [0, 0.45], smooth: 4 });
    const spin = r() * TAU;
    for (let k = 0; k < 10; k++) {
      const q = 0.08 + k * 0.09;
      const p = line[Math.min(7, Math.floor(q * 8))];
      const a = spin + (k % 2) * Math.PI + k * 0.22;
      const c = rgb(k < 2 ? 0xa8985a : pick(r, [0x587f34, 0x668c3c, 0x4e7330]));
      blade(m, p, [Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55], lerp(0.78, 0.46, q) * (0.85 + r() * 0.3), 0.08, { c0: dim(c, lerp(0.7, 1.1, q)), c1: mixRGB(c, rgb(0xb0a860), 0.35), droop: 1.75, rows: 5, sway: [0.45 * q * q, 0.45 * q * q + 0.3] });
    }
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + spin;
      blade(m, top, [Math.cos(a) * 0.42, 1, Math.sin(a) * 0.42], 0.24, 0.014, { c0: rgb(0xb09a58), c1: rgb(0xc0a868), droop: 0.6, rows: 2, sway: [0.45, 0.6] });
    }
    if (r() < 0.8) {
      const a = spin + 0.4;
      const p = line[3];
      const d = unit([Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]);
      limb(m, [add3(p, d, 0.02), add3(p, d, 0.12), add3(p, d, 0.23)], 0.028, 0.012, { color: 0x86a04a, end: 0xa8b060, sides: 6, smooth: 2, sway: [0.08, 0.12], shape: (t) => 0.7 + 0.6 * Math.sin(Math.PI * Math.min(1, t + 0.15)) });
      for (let k = 0; k < 3; k++) leaf(m, { color: 0x86a04a, rim: 0xb0b068, rows: 2, fold: 0.5, droop: 0.3 }, { at: add3(p, polar(a + k * 2, 0.012)), dir: add3(d, polar(a + k * 2, 0.22)), len: 0.26, width: 0.07, up: polar(a + k * 2, 1), sway: [0.08, 0.14] });
      for (let k = 0; k < 4; k++) blade(m, add3(p, d, 0.22), [d[0] + (r() - 0.5), 0.4, d[2] + (r() - 0.5)], 0.09, 0.008, { c0: rgb(0x9a6a3a), c1: rgb(0x6a3c20), droop: 2, rows: 2, sway: [0.12, 0.2] });
    }
  }
});

const growPumpkin = (m: Model, at: V3, size: number, color: number, r: Rnd, turn = r() * TAU): void => {
  const R = size / 2;
  const squash = 0.68 + r() * 0.16;
  const ribs = 10;
  const c = rgb(color);
  const fine = size > 2 ? 2 : 1;
  touch(m, () => m.surface(ribs * 4 * fine, 8 * fine, (u, v) => {
    const a = -u * TAU;
    const b = v * Math.PI;
    const rib = 1 - 0.17 * Math.pow(Math.abs(Math.cos((a * ribs) / 2)), 3) * Math.sin(b);
    const dent = 1 - 0.3 * Math.pow(Math.abs(Math.cos(b)), 6);
    return [Math.sin(b) * Math.cos(a) * R * rib, R * squash - Math.cos(b) * R * squash * dent, Math.sin(b) * Math.sin(a) * R * rib];
  }, M.gloss(color, { rough: 0.42 }), { closeU: true, at, rot: [r() * 6, (turn * 180) / Math.PI, r() * 8], size: [size * 3, size * 1.5] }), (v) => {
    const a = Math.atan2(v.p[2] - at[2], v.p[0] - at[0]);
    const y = (v.p[1] - at[1]) / (R * squash * 2);
    v.color = mixRGB(dim(c, 0.82 + 0.25 * y + 0.1 * lumps(a * 3, y * 5, 0, size * 9)), rgb(0x7a8a3c), 0.5 * clamp01(y - 0.82) * 4 * 0.5);
  });
  const s = add3(at, [0, R * squash * 1.72, 0]);
  limb(m, [s, add3(s, [0.01, R * 0.22, 0]), add3(s, [R * 0.22, R * 0.4, R * 0.1])], R * 0.13, R * 0.09, { color: 0x8a8450, end: 0x6a6038, sides: 5, smooth: 1, shape: (t) => 1 + 0.7 * Math.max(0, 0.3 - t) });
};

/** Pumpkin on its own, `size` metres across (0.2 to 1.2 for the one that wins) */
export const pumpkin = prop((m, size: number = 0.4, color: number = 0xb8681e, seed: number = 1) => {
  growPumpkin(m, [0, 0, 0], size, color, seeded(seed + 461));
  if (size >= 0.6) m.solid(size * 0.8, size * 0.7, size * 0.8);
});

/** Pumpkins still on their vines, among leaves as big as plates; a patch `size` metres across */
export const pumpkinPatch = prop((m, size: number = 2.2, seed: number = 1) => {
  const r = seeded(seed + 471);
  const n = Math.round(size * 1.7);
  for (let i = 0; i < n; i++) growPumpkin(m, polar(i * 2.4 + 0.5, (size / 2) * 0.72 * Math.sqrt((i + 0.2) / n), -0.015), 0.22 + r() * 0.26, pick(r, [0xb8681e, 0xc07a26, 0xa85a1c, 0x9a9a50]), r);
  for (let k = 0; k < n + 1; k++) {
    let a = k * 1.9;
    let p: V3 = polar(a, 0.1, 0.02);
    const line: V3[] = [p];
    for (let i = 0; i < size * 3; i++) {
      a += (r() - 0.5) * 1.1;
      p = add3(p, polar(a, 0.2, 0));
      line.push([p[0], 0.02 + r() * 0.05, p[2]]);
    }
    limb(m, line, 0.011, 0.005, { color: 0x7f9648, sides: 4, smooth: 1 });
    line.forEach((q, i) => {
      if (i === 0 || r() < 0.2) return;
      const b = a + (i % 2 ? 1.4 : -1.4) + r();
      const h = 0.14 + r() * 0.16;
      const head = add3(q, polar(b, 0.06, h));
      stalk(m, [q, head], 0.006, 0x8aa050, [0, 0.2], 0.005, 1);
      leaf(m, HEART, { at: head, dir: [Math.cos(b), 0.05, Math.sin(b)], len: 0.24 + r() * 0.1, width: 0.27 + r() * 0.08, color: rgb(pick(r, [0x4f7a38, 0x5d883e, 0x466c34, 0x8a8c44])), shade: 0.7 + h * 1.4, sway: [0.2, 0.35] });
    });
  }
  for (let i = 0; i < size * 2; i++) {
    const at = polar(r() * TAU, size * 0.4 * r(), 0.14);
    blossom(m, at, [0.2, 1, 0.2], 0.075, rgb(0xc8902a), rgb(0xa86a1a), r, 5, [0.1, 0.12]);
  }
});

export type VegKind = 'cabbage' | 'red cabbage' | 'lettuce' | 'leek' | 'carrot' | 'beetroot' | 'chard' | 'potato' | 'onion' | 'strawberry';

/** One vegetable where it grows, drawn into another prop */
export function growVeg(m: Model, at: V3, kind: VegKind, r: Rnd, size = 1): void {
  const spin = r() * TAU;
  if (kind === 'cabbage' || kind === 'red cabbage' || kind === 'lettuce') {
    const c = kind === 'cabbage' ? 0x7f9f72 : kind === 'lettuce' ? 0x8fb04a : 0x43294a;
    const rim = kind === 'cabbage' ? 0xb0bf98 : kind === 'lettuce' ? 0xaec468 : 0x6e5a7c;
    const s = 0.2 * size * (0.85 + r() * 0.3);
    for (let k = 0; k < 3; k++) {
      const n = 6 - k;
      for (let i = 0; i < n; i++) {
        const a = spin + (i / n) * TAU + k * 0.5;
        leaf(m, { color: c, rim, rimDepth: 0.5, rows: 3, fold: 0.25 + k * 0.14, droop: k === 0 ? 0.5 : -0.9 * k, wave: kind === 'lettuce' ? 0.22 : 0.1, outline: (t) => (t === 0 ? 0.3 : t < 0.5 ? 0.85 : t < 0.9 ? 1 : 0.35) }, { at: add3(at, polar(a, 0.012, 0.015 + k * 0.012)), dir: [Math.cos(a), 0.32 + k * 0.75, Math.sin(a)], len: s * (1 - k * 0.14), width: s * (1 - k * 0.12), shade: 0.8 + k * 0.14 + r() * 0.1 });
      }
    }
    if (kind !== 'lettuce') m.ball(s * 0.42, M.leaf(kind === 'cabbage' ? 0x9ab888 : 0x52305a, { rough: 0.45 }), { at: add3(at, [0, s * 0.42, 0]), sides: 9 });
    else for (let i = 0; i < 4; i++) leaf(m, { color: 0xa4c060, rim: 0xb8cc78, rows: 2, fold: 0.6, droop: -0.6, wave: 0.2 }, { at: add3(at, [0, 0.02, 0]), dir: [Math.cos(i * 1.6) * 0.3, 1, Math.sin(i * 1.6) * 0.3], up: polar(i * 1.6 + Math.PI, 1), len: s * 0.75, width: s * 0.55 });
  } else if (kind === 'leek' || kind === 'onion') {
    const n = kind === 'leek' ? 7 : 5;
    const h = (kind === 'leek' ? 0.42 : 0.3) * size;
    limb(m, [add3(at, [0, -0.01, 0]), add3(at, [0, h * 0.35, 0])], kind === 'leek' ? 0.017 : 0.008, 0.014, { color: 0xc6c8a8, end: 0x8aa468, sides: 6, smooth: 1 });
    if (kind === 'onion') m.ball(0.03, M.leaf(0xb0804a, { rough: 0.35 }), { at: add3(at, [0, 0.015, 0]), sides: 8 });
    for (let i = 0; i < n; i++) {
      const a = spin + (i % 2) * Math.PI + (r() - 0.5) * 0.7;
      const c = rgb(kind === 'leek' ? 0x5e8468 : 0x6a9050);
      blade(m, add3(at, [0, h * 0.3, 0]), [Math.cos(a) * (0.18 + i * 0.07), 1, Math.sin(a) * (0.18 + i * 0.07)], h * (0.6 + r() * 0.4), kind === 'leek' ? 0.035 : 0.014, { c0: c, c1: mixRGB(c, rgb(0xa8b070), 0.4), droop: 0.9, rows: 3, sway: [0, 0.2] });
    }
  } else if (kind === 'carrot' || kind === 'potato') {
    const h = (kind === 'carrot' ? 0.24 : 0.36) * size;
    if (kind === 'carrot') m.cyl(0.018, 0.02, M.leaf(0xb8641e, { rough: 0.6 }), { at: add3(at, [0, -0.008, 0]), r2: 0.012, sides: 7 });
    for (let i = 0; i < 9; i++) {
      const a = spin + i * 2.4;
      const d = unit([Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]);
      const L = h * (0.7 + r() * 0.4);
      stalk(m, [at, add3(at, d, L)], 0.0028, 0x7f9a4c, [0, 0.2], 0.002, 1);
      for (let k = 0; k < 5; k++) {
        const p = add3(at, d, L * (0.42 + k * 0.145));
        const s = k === 4 ? 0 : k % 2 ? 1 : -1;
        leaf(m, { ...PLAIN, plump: kind === 'potato' }, { at: p, dir: [d[0] - Math.sin(a) * s, 0.35, d[2] + Math.cos(a) * s], len: kind === 'carrot' ? 0.055 : 0.09, width: kind === 'carrot' ? 0.03 : 0.06, color: rgb(kind === 'carrot' ? 0x5f8f3c : 0x4f7838), shade: 0.8 + k * 0.08, sway: [0.15, 0.25] });
      }
    }
  } else if (kind === 'beetroot' || kind === 'chard') {
    const stem = kind === 'beetroot' ? 0x8a2c48 : pick(r, [0xb83a48, 0xc8a03a, 0xc4b8a0]);
    if (kind === 'beetroot') m.ball(0.036, M.leaf(0x6a2438, { rough: 0.6 }), { at: add3(at, [0, 0.008, 0]), sides: 8 });
    for (let i = 0; i < 7; i++) {
      const a = spin + i * 2.4;
      const h = (kind === 'chard' ? 0.2 : 0.11) * size * (0.8 + r() * 0.4);
      const p = add3(at, [Math.cos(a) * h * 0.4, h, Math.sin(a) * h * 0.4]);
      stalk(m, [at, p], 0.006, stem, [0, 0.12], 0.005, 1);
      leaf(m, { color: 0x44703a, rim: 0x6a8a44, rows: 3, fold: 0.22, droop: 1, wave: 0.18, waxy: true, sway: [0.12, 0.25] }, { at: p, dir: [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], len: 0.2 * size, width: 0.11 * size, shade: 0.85 + r() * 0.3 });
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const a = spin + i * 2.4;
      const h = 0.07 + r() * 0.07;
      const p = add3(at, polar(a, 0.09, h));
      stalk(m, [at, p], 0.003, 0x8a9a4c, [0, 0], 0.002, 1);
      for (let k = -1; k <= 1; k++) leaf(m, PLAIN, { at: p, dir: [Math.cos(a + k * 1.1), 0.15, Math.sin(a + k * 1.1)], len: 0.075, width: 0.055, color: rgb(0x4c7a36), shade: 0.85 + r() * 0.3 });
    }
    for (let i = 0; i < 5; i++) {
      const p = add3(at, polar(spin + i * 1.3, 0.13 + r() * 0.05, 0.022));
      m.lathe([[0, -0.02], [0.012, -0.008], [0.016, 0.006], [0.008, 0.014], [0, 0.015]], M.leaf(i === 0 ? 0xb8b078 : 0xa82a24, { rough: 0.35 }), { at: p, rot: [70, r() * 360, 0], sides: 6, crease: 80 });
    }
    blossom(m, add3(at, polar(spin + 3, 0.08, 0.13)), [0, 1, 0.2], 0.018, rgb(0xd6d4cc), rgb(0xc8a030), r);
  }
}

/** One vegetable where it grows. `kind`: cabbage, red cabbage, lettuce, leek, carrot, beetroot, chard, potato, onion, strawberry. */
export const vegetable = prop((m, kind: VegKind = 'cabbage', seed: number = 1) => growVeg(m, [0, 0, 0], kind, seeded(seed + 481)));

const SPACING: Record<VegKind, number> = { cabbage: 0.42, 'red cabbage': 0.42, lettuce: 0.3, leek: 0.16, carrot: 0.15, beetroot: 0.22, chard: 0.26, potato: 0.36, onion: 0.16, strawberry: 0.34 };

/** Row of vegetables along X on a ridge of earth, `length` metres. Kinds as in `vegetable`. */
export const vegRow = prop((m, kind: VegKind = 'cabbage', length: number = 2, seed: number = 1) => {
  const r = seeded(seed + 491);
  m.surface(Math.round(length / 0.14), 6, (u, v) => {
    const z = (0.5 - v) * 0.44;
    const e = Math.min(1, Math.min(u, 1 - u) * length * 6);
    return [(u - 0.5) * length, 0.075 * e * Math.pow(Math.cos((v - 0.5) * Math.PI), 1.3) + 0.012 * lumps(u * length * 7, 0, z * 8, seed) * e - (v === 0 || v === 1 ? 0.01 : 0), z];
  }, M.soil(0x3a2b1d), { size: [length * 1.6, 0.8] });
  const n = Math.max(1, Math.round(length / SPACING[kind]));
  for (let i = 0; i < n; i++) if (r() > 0.06) growVeg(m, [((i + 0.5) / n - 0.5) * length + (r() - 0.5) * 0.03, 0.06, (r() - 0.5) * 0.04], kind, r, 0.85 + r() * 0.3);
});

/** Runner beans on crossed canes, 2.2 m high, along X: red flowers, long beans, string at every knot */
export const beanCanes = prop((m, length: number = 2, seed: number = 1) => {
  const r = seeded(seed + 501);
  const H = 2.2;
  const L = length;
  const cane = M.wood(0xa8925a, { rough: 0.55 });
  m.tube([[-L / 2 - 0.12, H - 0.16, 0], [L / 2 + 0.12, H - 0.15, 0]], 0.012, cane);
  const n = Math.max(2, Math.round(L / 0.3) + 1);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * L;
    for (const s of [-1, 1]) {
      const foot: V3 = [x + (r() - 0.5) * 0.04, -0.03, s * 0.34];
      const top: V3 = [x + (r() - 0.5) * 0.05, H, -s * 0.055];
      m.tube([foot, top], 0.009, cane);
      const at = (t: number): V3 => add3(foot, [(top[0] - foot[0]) * t, (top[1] - foot[1]) * t, (top[2] - foot[2]) * t]);
      const vine = Array.from({ length: 14 }, (_, k) => add3(at((k / 13) * 0.94), polar(k * 1.7, 0.017)));
      stalk(m, vine, 0.005, 0x7f9a4a, [0, 0.05], 0.003, 1);
      for (let k = 0; k < 17; k++) {
        const t = 0.08 + (k / 17) * 0.9;
        const a = k * 2.4 + i;
        const p = add3(at(t), polar(a, 0.05));
        const c = rgb(pick(r, [0x4f7e38, 0x5d8c40, 0x457032, 0x8a9444]));
        for (let q = -1; q <= 1; q++) leaf(m, PLAIN, { at: p, dir: [Math.cos(a + q * 1.2), -0.15, Math.sin(a + q * 1.2)], len: 0.11 + r() * 0.03, width: 0.085, color: c, shade: lerp(0.72, 1.08, t), sway: [0.06, 0.25] });
        if (k % 5 === 2) for (let q = 0; q < 3; q++) blossom(m, add3(p, [r() * 0.05, 0.02 + q * 0.03, s * 0.05]), [0, 0.3, s], 0.017, rgb(0xb83a2a), rgb(0xc86a4a), r, 3, [0.1, 0.12]);
        if (k % 4 === 1) for (let q = 0; q < 2; q++) blade(m, add3(p, [q * 0.03, -0.01, s * 0.04]), [0.12 * (q - 0.5), -1, 0.1 * s], 0.17 + r() * 0.08, 0.016, { c0: rgb(0x6f9444), c1: rgb(0x86a450), droop: -0.1, rows: 2, sway: [0.08, 0.3], n: [0, 0, 1] });
      }
    }
    m.tube([[x - 0.018, H - 0.175, 0.012], [x + 0.018, H - 0.13, 0.012], [x + 0.018, H - 0.175, -0.012], [x - 0.018, H - 0.13, -0.012]], 0.004, M.cloth(0xb8ad8c), { closed: true, sides: 4, segments: 10 });
  }
  m.solid(L, 1.9, 0.5);
});

// ---------------------------------------------------------------- herbs and seedlings

export type HerbKind = 'basil' | 'chives' | 'thyme' | 'parsley' | 'chilli' | 'mint';

const HERB_WORDS: Record<HerbKind, [string, string]> = {
  basil: ['Basil', 'He likes music. L.'],
  chives: ['Chives', 'Take six. Not seven.'],
  thyme: ['Thyme', 'We have plenty.'],
  parsley: ['Parsley', 'Nobody asked for it.'],
  chilli: ['Chilli', 'Sign the book first!'],
  mint: ['Mint', 'Do NOT let it out.'],
};

const herbLabel = (k: HerbKind) =>
  print(`herb-${k}`, 256, 128, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#d6c9a6', 0.7);
    text(g, HERB_WORDS[k][0], w / 2, 58, 46, '#5a2a1c', { font: FONT.serif, weight: 700, align: 'center' });
    text(g, HERB_WORDS[k][1], w / 2, 100, 24, '#3a332a', { font: FONT.hand, weight: 400, align: 'center', maxW: w - 20 });
  });

/** Foliage of one herb, with its roots at `at` */
export function growHerb(m: Model, at: V3, kind: HerbKind, r: Rnd, k = 1): void {
  if (kind === 'chives') {
    for (let i = 0; i < 26; i++) blade(m, add3(at, polar(i * 2.4, 0.035 * k * Math.sqrt(i / 26))), [Math.cos(i * 2.4) * 0.22, 1, Math.sin(i * 2.4) * 0.22], (0.17 + r() * 0.1) * k, 0.006, { c0: rgb(0x4f7c3a), c1: rgb(0x7f9f50), droop: 0.4 + r() * 0.5, rows: 2, sway: [0, 0.2] });
    for (let i = 0; i < 3; i++) {
      const p = add3(at, polar(i * 2, 0.04, 0.24 * k));
      stalk(m, [at, p], 0.002, 0x6f9444, [0, 0.2], 0.002, 1);
      swaying(m, 0.2, () => m.ball(0.013, M.leaf(0x9a78a8, { rough: 0.9 }), { at: p, sides: 6 }));
    }
    return;
  }
  const look = { basil: [0x5a8c38, 0.055, 0.65, 34], thyme: [0x6f8562, 0.014, 0.5, 110], parsley: [0x4c7a34, 0.038, 0.95, 60], chilli: [0x46702f, 0.06, 0.45, 34], mint: [0x5c8a4c, 0.05, 0.62, 40] }[kind];
  const high = { basil: 0.2, thyme: 0.12, parsley: 0.18, chilli: 0.3, mint: 0.22 }[kind] * k;
  for (let i = 0; i < 7; i++) stalk(m, [at, add3(at, polar(i * 2.4, 0.05 * k, high * 0.85))], 0.0035, kind === 'thyme' ? 0x7a6a4a : 0x7a9648, [0, 0.1], 0.002, 1);
  for (let i = 0; i < look[3]; i++) {
    const t = Math.sqrt((i + 0.5) / look[3]);
    const a = i * 2.4;
    const p = add3(at, polar(a, (0.02 + 0.075 * Math.sin(t * 2.6)) * k * (0.7 + r() * 0.5), high * (0.25 + 0.8 * t)));
    leaf(m, { ...PLAIN, waxy: kind === 'basil' || kind === 'chilli', plump: kind !== 'thyme' }, { at: p, dir: [Math.cos(a), 0.4 - (1 - t) * 0.5, Math.sin(a)], len: look[1] * k * (0.8 + r() * 0.5), width: look[1] * look[2] * k, color: dim(rgb(look[0]), 0.7 + 0.45 * t + r() * 0.1), sway: [0.06, 0.18] });
  }
  if (kind === 'chilli') {
    for (let i = 0; i < 7; i++) {
      const p = add3(at, polar(i * 2.4 + 1, 0.085 * k, high * (0.5 + 0.09 * (i % 5))));
      limb(m, [p, add3(p, [0.004, -0.03, 0.004]), add3(p, [0.012, -0.065, 0.008])], 0.0085, 0.002, { color: i % 4 === 0 ? 0xb8902a : 0xa82418, sides: 5, smooth: 1, sway: [0.1, 0.1] });
    }
  }
}

/** Herb in an old food tin with Lou's label. `kind`: basil, chives, thyme, parsley, chilli, mint. */
export const herbTin = prop((m, kind: HerbKind = 'basil', seed: number = 1) => {
  const r = seeded(seed + 511);
  const tin = M.steel(0xa4a6a2, { wear: 0.6 });
  m.lathe([[0, 0], [0.058, 0], [0.06, 0.004], [0.057, 0.01], [0.057, 0.055], [0.0585, 0.06], [0.057, 0.065], [0.057, 0.08], [0.0585, 0.085], [0.057, 0.09], [0.057, 0.142], [0.061, 0.146], [0.055, 0.147], [0.054, 0.12]], tin, { sides: 16 });
  m.cyl(0.054, 0.02, M.soil(0x33261a), { at: [0, 0.11, 0], sides: 12, bevel: 0 });
  m.print(herbLabel(kind), 0.13, 0.065, { at: [0, 0.052, 0.0602], bend: 0.0602 });
  growHerb(m, [0, 0.125, 0], kind, r);
});

/** Tray of seedlings, 0.54 by 0.28 m, in cells, each with two hopeful leaves. `stage` 0 just up .. 1 ready to plant. */
export const seedTray = prop((m, stage: number = 0.4, seed: number = 1) => {
  const r = seeded(seed + 521);
  const p = M.plastic(0x23282a, { wear: 0.7 });
  m.box(0.54, 0.012, 0.28, p, { at: [0, 0, 0] });
  for (const s of [-1, 1]) {
    m.box(0.54, 0.055, 0.01, p, { at: [0, 0, s * 0.137], rot: [s * 6, 0, 0], bevel: 0.002 });
    m.box(0.01, 0.055, 0.28, p, { at: [s * 0.267, 0, 0], rot: [0, 0, -s * 6], bevel: 0.002 });
  }
  m.box(0.52, 0.03, 0.26, M.soil(0x33261a), { at: [0, 0.012, 0], bevel: 0 });
  for (let i = 1; i < 6; i++) m.box(0.006, 0.012, 0.26, p, { at: [-0.26 + i * 0.0867, 0.038, 0], bevel: 0 });
  for (let i = 1; i < 3; i++) m.box(0.52, 0.012, 0.006, p, { at: [0, 0.038, -0.13 + i * 0.0867], bevel: 0 });
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 3; j++) {
      if (r() < 0.08) continue;
      const at: V3 = [-0.2167 + i * 0.0867 + (r() - 0.5) * 0.02, 0.042, -0.0867 + j * 0.0867 + (r() - 0.5) * 0.02];
      const h = lerp(0.02, 0.09, stage) * (0.75 + r() * 0.5);
      const top = add3(at, [(r() - 0.5) * 0.01, h, (r() - 0.5) * 0.01]);
      stalk(m, [at, top], 0.0016, 0x9ab05c, [0, 0.05], 0.0012, 1);
      const a = r() * 3;
      const n = stage > 0.6 ? 6 : stage > 0.3 ? 4 : 2;
      for (let k = 0; k < n; k++) leaf(m, { ...PLAIN, rows: 1, plump: stage > 0.5, rim: undefined }, { at: add3(top, [0, -h * 0.4 * (k >> 1) * 0.5, 0]), dir: [Math.cos(a + k * Math.PI + (k >> 1) * 1.5), 0.35, Math.sin(a + k * Math.PI + (k >> 1) * 1.5)], len: lerp(0.018, 0.045, stage), width: lerp(0.012, 0.028, stage), color: rgb(pick(r, [0x7a9f44, 0x6a943c])) });
    }
  }
  m.box(0.018, 0.09, 0.002, M.plastic(0xc9c6ba), { at: [0.2, 0.035, 0.1], rot: [-8, 0, 5], bevel: 0 });
});

// ---------------------------------------------------------------- compost and hay

const ribbonPrint = print('compost-rosette', 160, 160, (g, w, _h) => {
  g.fillStyle = '#d8c98a';
  g.beginPath();
  g.arc(w / 2, w / 2, w / 2 - 2, 0, 7);
  g.fill();
  g.strokeStyle = '#7a5a1c';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(w / 2, w / 2, w / 2 - 12, 0, 7);
  g.stroke();
  text(g, '1st', w / 2, 82, 54, '#4a2a14', { font: FONT.serif, weight: 700, align: 'center' });
  text(g, 'year 9', w / 2, 114, 24, '#4a2a14', { font: FONT.serif, weight: 400, align: 'center' });
});

const compostSign = print('compost-sign', 448, 224, (g, w, h, rnd) => {
  g.fillStyle = '#4c5a3c';
  g.fillRect(0, 0, w, h);
  text(g, 'Compost', w / 2, 74, 62, '#d9d2b4', { font: FONT.serif, weight: 700, align: 'center' });
  text(g, 'Peel, leaf, core: yes.', w / 2, 118, 28, '#d9d2b4', { font: FONT.hand, weight: 400, align: 'center' });
  text(g, 'Opinions: no. B. Noor', w / 2, 152, 28, '#d9d2b4', { font: FONT.hand, weight: 400, align: 'center' });
  text(g, 'I STIR IT ON THURSDAYS. PATCH', w / 2, 198, 24, '#d8c05a', { font: FONT.marker, weight: 400, align: 'center', maxW: w - 30 });
  scuff(g, w, h, rnd, 0.12);
});

/** The compost heap that won a prize: a slatted bay 1.8 m wide, a steaming mound, a fork, a rosette on the post */
export const compostHeap = prop((m, seed: number = 1) => {
  const r = seeded(seed + 531);
  const wood = M.wood(0x7a6448, { wear: 0.8, rough: 0.85 });
  const W = 1.8;
  const D = 1.3;
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.09, z < 0 ? 1.18 : 1.02, 0.09, wood, { at: [(x * W) / 2, 0, (z * D) / 2], bevel: 0.012 });
  for (let i = 0; i < 6; i++) {
    const y = 0.06 + i * 0.18;
    const off = (r() - 0.5) * 2;
    m.box(W + 0.04, 0.13, 0.028, wood, { at: [0, y, -D / 2 - 0.045], rot: [0, 0, off * 0.6], bevel: 0.006 });
    for (const s of [-1, 1]) if (!(s > 0 && i === 4)) m.box(0.028, 0.13, D + 0.02, wood, { at: [s * (W / 2 + 0.045), y - 0.02, 0], rot: [off, 0, 0], bevel: 0.006 });
    if (i < 3) m.box(W - 0.02, 0.13, 0.028, wood, { at: [0, y, D / 2 - 0.02], rot: [0, 0, -off * 0.4], bevel: 0.006 });
  }
  // One slat has come off and leans on the side
  m.box(0.028, 0.13, D, wood, { at: [W / 2 + 0.18, 0.02, 0.1], rot: [0, 8, -62], bevel: 0.006 });
  const H = (x: number, z: number): number => 0.5 + 0.42 * Math.exp(-(x * x * 2.2 + (z + 0.12) * (z + 0.12) * 3)) - 0.16 * clamp01(z * 1.4) + 0.045 * lumps(x * 5, 0, z * 5, seed);
  touch(m, () => m.surface(14, 10, (u, v) => {
    const x = (u - 0.5) * (W - 0.04);
    const z = (0.5 - v) * (D - 0.02);
    return [x, H(x, z), z];
  }, M.soil(0x3c2c1c), { size: [3, 2] }), (v) => (v.color = mixRGB(v.color, rgb(pick(r, [0x5a4a24, 0x33402a, 0x4a3018])), r() * 0.55)));
  const on = (x: number, z: number, up = 0.01): V3 => [x, H(x, z) + up, z];
  for (let i = 0; i < 95; i++) {
    const p = on((r() - 0.5) * W * 0.92, (r() - 0.5) * D * 0.9);
    const a = r() * TAU;
    leaf(m, { color: 0xffffff, rows: 1, plump: true, fold: 0.3 * (r() - 0.4), droop: -0.6 + r() }, { at: p, dir: [Math.cos(a), 0.25 * r(), Math.sin(a)], len: 0.06 + r() * 0.09, width: 0.04 + r() * 0.03, color: rgb(pick(r, [0x8a6a34, 0x6a7a34, 0x9a8a44, 0x7a4a28, 0x5a7a38, 0xb0a058])), shade: 0.8 + r() * 0.35 });
  }
  // Kitchen: peel in curls, egg shells, a core, half a cabbage
  for (let i = 0; i < 9; i++) {
    const p = on((r() - 0.5) * 1.2, (r() - 0.3) * 0.8, 0.02);
    const c = pick(r, [0xb8742a, 0xa8902e, 0x9a3a24]);
    m.surface(1, 9, (u, v) => {
      const a = v * 7;
      return [Math.cos(a) * 0.03 * (1 - v * 0.3), v * 0.05 + (u - 0.5) * 0.024, Math.sin(a) * 0.03 * (1 - v * 0.3)];
    }, M.leaf(c, { rough: 0.5 }), { at: p, rot: [r() * 90, r() * 360, r() * 60], leaf: true });
  }
  for (let i = 0; i < 6; i++) m.lathe([[0.004, 0], [0.014, 0.004], [0.022, 0.018], [0.0215, 0.03]], M.ceramic(0xcfc2ae, { rough: 0.7 }), { at: on((r() - 0.5) * 1, 0.1 + r() * 0.4, 0.004), rot: [r() * 90, r() * 360, 30], sides: 8 });
  growVeg(m, on(-0.42, 0.25, -0.01), 'cabbage', r, 0.7);
  growPumpkin(m, on(0.5, 0.05, -0.05), 0.26, 0x9a6a30, r);
  // Something has taken root
  for (let i = 0; i < 4; i++) growVeg(m, on(-0.6 + i * 0.12, -0.3 + (i % 2) * 0.12, 0), 'potato', r, 0.6);
  // The fork stands in it as he left it
  const f = on(0.18, -0.05, -0.16);
  const ash = M.wood(0xa88a5c, { wear: 0.7 });
  m.tube([f, add3(f, [-0.16, 1.1, 0.1])], 0.015, ash);
  m.tube([add3(f, [-0.23, 1.1, 0.06]), add3(f, [-0.09, 1.12, 0.14])], 0.017, ash);
  m.box(0.2, 0.03, 0.02, M.steel(0x6f7473), { at: add3(f, [-0.02, 0.17, 0.02]), rot: [5, 28, 8] });
  // Rosette on the front post, sign on the slats
  const at: V3 = [-W / 2, 0.86, D / 2 + 0.05];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    m.box(0.045, 0.02, 0.004, M.cloth(0x8c3a28), { at: add3(at, [Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.004 + (i % 2) * 0.004]), rot: [0, 0, (a * 180) / Math.PI], mid: true, bevel: 0 });
  }
  for (const s of [-1, 1]) m.surface(1, 4, (u, v) => [s * (0.02 + v * 0.035) + (u - 0.5) * 0.034, -v * 0.19, 0.004 + 0.012 * Math.sin(v * 5 + s)], M.cloth(0x8c3a28), { at: add3(at, [0, -0.02, 0]), leaf: true });
  m.cyl(0.046, 0.01, M.cloth(0xc0ae74), { at, rot: [90, 0, 0], sides: 16 });
  m.print(ribbonPrint, 0.09, 0.09, { at: add3(at, [0, 0, 0.012]) });
  m.box(0.6, 0.3, 0.018, M.wood(0x5c6644, { wear: 0.6 }), { at: [0.35, 0.18, D / 2 + 0.004], rot: [0, 0, -2], bevel: 0.004 });
  m.print(compostSign, 0.58, 0.29, { at: [0.355, 0.33, D / 2 + 0.024], rot: [0, 0, -2] });
  m.solid(W + 0.1, 0.95, D + 0.1);
});

const strawPrint = print('straw', 256, 256, (g, w, h, rnd) => {
  g.fillStyle = '#6a5228';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const a = (rnd() - 0.5) * 0.9 + (rnd() < 0.14 ? 1.4 : 0);
    const l = 14 + rnd() * 46;
    const v = 0.62 + rnd() * 0.5;
    g.strokeStyle = `rgb(${178 * v},${154 * v},${100 * v})`;
    g.lineWidth = 1.2 + rnd() * 1.8;
    g.beginPath();
    g.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
});

const strawBlades = (m: Model, r: Rnd, n: number, at: () => { p: V3; n: V3 }): void => {
  for (let i = 0; i < n; i++) {
    const o = at();
    const d = unit([o.n[0] + (r() - 0.5) * 2.2, o.n[1] + (r() - 0.5) * 1.8, o.n[2] + (r() - 0.5) * 2.2]);
    const c = dim(rgb(0xa08a56), 0.7 + r() * 0.5);
    blade(m, o.p, d, 0.07 + r() * 0.1, 0.005, { c0: c, c1: c, droop: 0.4, rows: 1 });
  }
};

/** Square hay bale, 0.9 x 0.42 x 0.46 m, tied with two strings, shedding. Good to stack, and to sit on. */
export const hayBale = prop((m, seed: number = 1) => {
  const r = seeded(seed + 541);
  const [W, H, D] = [0.9, 0.42, 0.46];
  const nx = 8;
  /** Outline of the bale, corners only just rounded */
  const edge: Array<[number, number]> = [];
  for (const [cx, cy] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
    const a: [number, number] = [cx * 0.5, cy * 0.4];
    const b: [number, number] = [cx * 0.41, cy * 0.5];
    const mid: [number, number] = cx === cy ? [0, cy * 0.51] : [cx * 0.51, 0];
    edge.push(...(cx === cy ? [a, b] : [b, a]), mid);
  }
  const ns = edge.length;
  const at = (i: number, j: number): V3 => {
    const x = (i / nx - 0.5) * W;
    const [ez, ey] = edge[((j % ns) + ns) % ns];
    // Pulled in where the string goes round
    const tie = Math.min(1, Math.abs(Math.abs(x) - 0.22) / 0.07);
    const s = (0.93 + 0.07 * tie) * (1 + 0.025 * lumps(i, j * 1.3, 0, seed)) * (i === 0 || i === nx ? 0.95 : 1);
    return [x, Math.max(0, H / 2 + ey * H * s), ez * D * s];
  };
  const tone = (p: V3): RGB => dim([1, 1, 1], 0.72 + 0.35 * (p[1] / H));
  const mid = (p: V3): V3 => unit([0, (p[1] - H / 2) / H, p[2] / D]);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ns; j++) {
      const q = [at(i, j + 1), at(i, j), at(i + 1, j), at(i + 1, j + 1)] as [V3, V3, V3, V3];
      const o: [V3, V3, V3, V3] = [q[1], q[2], q[3], q[0]];
      matQuad(m, o, o.map(mid) as [V3, V3, V3, V3], o.map(tone) as [RGB, RGB, RGB, RGB], r, 0, strawPrint, 0.7);
    }
  }
  for (const s of [0, 1]) {
    const i = s * nx;
    for (let j = 0; j < ns / 2; j++) {
      const a = at(i, j);
      const b = at(i, j + 1);
      const c = at(i, (j + 1 + ns / 2) % ns);
      const d = at(i, (j + ns / 2) % ns);
      const o: V3 = [0, H / 2, 0];
      const e: V3 = [a[0], o[1], 0];
      for (const [p, q] of [[a, b], [d, c]] as Array<[V3, V3]>) {
        const t: [V3, V3, V3, V3] = s ? [e, p, q, q] : [e, q, p, p];
        matQuad(m, t, t.map(() => [s ? 1 : -1, 0, 0] as V3) as [V3, V3, V3, V3], t.map(tone) as [RGB, RGB, RGB, RGB], r, 0, strawPrint, 0.7);
      }
    }
  }
  for (const x of [-0.22, 0.22]) m.tube(edge.map(([z, y]) => [x, H / 2 + y * H * 0.945, z * D * 0.945] as V3), 0.005, M.cloth(0x5f4a30), { closed: true, sides: 4, segments: 28 });
  strawBlades(m, r, 90, () => {
    const p = at(Math.floor(r() * (nx + 1)), Math.floor(r() * ns));
    return { p: [p[0] + (r() - 0.5) * 0.08, p[1], p[2]], n: mid(p) };
  });
  for (let i = 0; i < 26; i++) {
    const c = dim(rgb(0xa08a56), 0.7 + r() * 0.4);
    blade(m, [(r() - 0.5) * 1.3, 0.008, (r() - 0.5) * 0.9], [r() - 0.5, 0.02, r() - 0.5], 0.12, 0.006, { c0: c, c1: c, droop: 0, rows: 1, n: [0, 1, 0] });
  }
  m.solid(W, H, D);
});

/** Loose straw on the deck, `size` metres across; for bedding, crates and scarecrow leaks */
export const strawLitter = prop((m, size: number = 1.4, seed: number = 1) => {
  const r = seeded(seed + 551);
  for (let i = 0; i < 70 * size; i++) {
    const c = dim(rgb(0xa08a56), 0.6 + r() * 0.5);
    const p = polar(r() * TAU, (size / 2) * Math.pow(r(), 0.7), 0.006 + r() * 0.02);
    blade(m, p, [r() - 0.5, 0.06 * (r() - 0.3), r() - 0.5], 0.09 + r() * 0.12, 0.006, { c0: c, c1: c, droop: 0, rows: 1, n: [0, 1, 0] });
  }
});
