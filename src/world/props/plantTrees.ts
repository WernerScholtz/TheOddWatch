import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, paper, print, text } from '../stage/prints';
import {
  type Clump,
  type CrownLook,
  type LeafLook,
  type RGB,
  type Rnd,
  add3,
  birchBark,
  blade,
  clamp01,
  crown,
  dim,
  frond,
  leaf,
  lerp,
  limb,
  lumps,
  matQuad,
  mixRGB,
  oakBark,
  pick,
  rgb,
  seeded,
  stalk,
  sub3,
  unit,
} from './leafKit';

/** Trees, palms, bamboo, hedges and topiary. Metres, standing on y = 0. The number behind `seed` only picks a variant. */

const TAU = Math.PI * 2;
const polar = (a: number, r: number, y = 0): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];

// ---------------------------------------------------------------- palms

/** Palm with a ringed, leaning trunk. `height` 2 to 8 m to the crown; fronds add about 2 m all round. */
export const palm = prop((m, height: number = 5, seed: number = 1) => {
  const r = seeded(seed);
  const lean = polar(r() * TAU, height * (0.05 + r() * 0.09));
  const thick = 0.1 + height * 0.011;
  const top: V3 = [lean[0], height, lean[2]];
  const rings = Math.round(height * 3.2);
  limb(m, [[0, -0.05, 0], [lean[0] * 0.12, height * 0.3, lean[2] * 0.12], [lean[0] * 0.5, height * 0.68, lean[2] * 0.5], top], thick * 1.15, thick * 0.72, {
    color: 0x6f6352, end: 0x847a5e, sides: 9, kind: 'wood', rough: 0.95, grain: 0.4,
    smooth: Math.ceil((rings * 2) / 3),
    shape: (t, a) => {
      const saw = (t * rings) % 1;
      return 1 + 0.13 * (saw < 0.5 ? 0 : 1) * (0.75 + 0.25 * Math.sin(a * 3 + Math.floor(t * rings) * 2.4)) + Math.max(0, 0.09 - t) * 7 + Math.max(0, t - 0.93) * 4;
    },
  });
  // Old leaf bases and brown fibre round the heart
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    leaf(m, { color: 0x6b5232, rim: 0x3f2e1c, rows: 2, droop: 0.5, fold: 0.5 }, { at: add3(top, polar(a, thick * 0.5, -0.22 + i * 0.02)), dir: [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], len: 0.42, width: 0.24, up: polar(a, 1) });
  }
  const size = Math.min(2.7, 1.15 + height * 0.27);
  const n = 17;
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1);
    // From the upright young ones in the middle to old ones that hang
    const el = lerp(1.35, -0.35, Math.pow(q, 0.9));
    const a = i * 2.39996 + r() * 0.4;
    const old = i >= n - 2;
    frond(
      m,
      {
        color: old ? 0x6a5a38 : pick(r, [0x3d6a2c, 0x4a7a30, 0x44722f]), tip: old ? 0x54432a : 0x8f9a45, rib: old ? 0x5e5034 : 0x7f9044,
        pairs: 21, leaflet: size * 0.31, width: size * 0.034, droop: lerp(1.1, 1.75, q), hang: old ? 0.85 : 0.42, bare: 0.17, ribR: 0.02, sway: 0.7,
        taper: (t) => Math.pow(Math.sin(Math.PI * (0.2 + t * 0.74)), 0.8),
      },
      add3(top, polar(a, thick * 0.4, 0.02)),
      [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)],
      size * (0.86 + r() * 0.24) * (q < 0.15 ? 0.75 : 1),
      r,
      lerp(1.12, 0.8, q)
    );
  }
  if (height > 3.6) for (let i = 0; i < 4; i++) m.ball(0.1, M.leaf(i === 0 ? 0x6b4a2a : 0x6f7d34, { rough: 0.5 }), { at: add3(top, polar(i * 1.7 + seed, thick + 0.08, -0.16 - (i % 2) * 0.09)), scale: [1, 1.2, 1], sides: 7 });
  m.solid(thick * 2.6, height, thick * 2.6);
});

/** Bushy little palm with many thin stems, for corners and big pots. About 1.6 to 2.2 m high. */
export const parlourPalm = prop((m, height: number = 1.8, seed: number = 1) => {
  const r = seeded(seed + 40);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + r();
    const h = height * (0.3 + r() * 0.35);
    const foot = polar(a, 0.05 + r() * 0.1);
    const head = add3(polar(a, 0.12 + r() * 0.1), [0, h, 0]);
    stalk(m, [foot, head], 0.013, 0x7d8a44);
    for (let k = 0; k < 2; k++) {
      const b = a + (k - 0.5) * 1.5;
      frond(m, { color: pick(r, [0x4b7d34, 0x40702f]), tip: 0x7f9a42, rib: 0x8f9c4e, pairs: 11, leaflet: height * 0.16, width: 0.034, droop: 1.3, hang: 0.3, bare: 0.2, ribR: 0.007, sway: 0.4 }, head, [Math.cos(b) * 0.55, 1, Math.sin(b) * 0.55], height * (0.46 + r() * 0.16), r, 0.8 + r() * 0.35);
    }
  }
});

// ---------------------------------------------------------------- broad trees

const OAK_LEAF: LeafLook = { color: 0x4f7a34, rim: 0x7d8f3e, rimDepth: 0.3, rows: 1, fold: 0.22, droop: 0.4 };

type Season = 'green' | 'gold' | 'copper' | 'blossom';
const SEASON: Record<Season, { colors: number[]; odd: number; oddShare: number; core: number }> = {
  green: { colors: [0x4c7a32, 0x5d8a38, 0x416c30, 0x6d9440], odd: 0xa89a3e, oddShare: 0.035, core: 0x4a7030 },
  gold: { colors: [0x94742c, 0xa38636, 0x85602a, 0x7f7a36], odd: 0x7a4226, oddShare: 0.1, core: 0x7a6430 },
  copper: { colors: [0x6e3026, 0x84402c, 0x5a2a28, 0x7a4a30], odd: 0x9a6a34, oddShare: 0.05, core: 0x5a2c24 },
  blossom: { colors: [0xe0b4c0, 0xe8ccd2, 0xd29cb0, 0xecdcdc], odd: 0x7f9a4a, oddShare: 0.05, core: 0xd8a8b6 },
};

/** Trunk with roots that spreads into limbs, one to every clump of leaves */
function treeFrame(m: Model, clumps: Clump[], fork: number, r0: number, color: number, r: Rnd, bend = 0.1, roots = 1): void {
  const lobes = 5 + Math.floor(r() * 2);
  const turn = r() * TAU;
  const head: V3 = [(r() - 0.5) * bend * fork, fork, (r() - 0.5) * bend * fork];
  limb(m, [[0, -0.1, 0], [head[0] * 0.1, fork * 0.12, head[2] * 0.1], [head[0] * -0.2 + 0.02, fork * 0.5, head[2] * 0.3], head], r0 * 1.12, r0 * 0.74, {
    color, sides: 14, kind: oakBark, grain: 2.2, smooth: 4,
    shape: (t, a) => 1 + Math.pow(Math.max(0, 1 - t * 4.2), 2) * (0.75 + 0.85 * Math.pow(0.5 + 0.5 * Math.cos(a * lobes + turn), 2)) + 0.05 * Math.sin(a * 3 + t * 9),
  });
  // Roots that run out over the ground
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU + 0.4 + r() * 0.5;
    const reach = r0 * (1 + (2.1 + r() * 2.2) * roots);
    limb(m, [polar(a, r0 * 0.9, r0 * 0.85), polar(a, r0 * 1.9, r0 * 0.26), polar(a + 0.25, reach, -r0 * 0.16)], r0 * 0.34 * roots, r0 * 0.1 * roots, { color, sides: 6, kind: oakBark, grain: 1.2, smooth: 2 });
  }
  const limbs = Math.min(6, Math.max(4, Math.round(clumps.length / 3)));
  const starts: Array<{ p: V3; a: number; r: number }> = [];
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * TAU + r() * 0.6;
    starts.push({ p: head, a, r: r0 * 0.46 });
  }
  for (const c of clumps) {
    const a = Math.atan2(c.at[2], c.at[0]);
    const near = starts.reduce((b, s) => (Math.cos(s.a - a) > Math.cos(b.a - a) ? s : b));
    const d = sub3(c.at, head);
    const k = Math.min(1, Math.hypot(d[0], d[2]) / (fork * 0.8));
    const knee = add3(add3(head, d, 0.42), [Math.cos(near.a) * 0.1, d[1] * -0.08 + (1 - k) * 0.05, Math.sin(near.a) * 0.1]);
    limb(m, [add3(head, [0, -r0 * 0.7, 0]), knee, add3(c.at, [0, -c.r[1] * 0.2, 0])], near.r * lerp(0.75, 1.1, k), r0 * 0.1, { color, sides: 6, kind: oakBark, grain: 1.4, smooth: 3 });
  }
}

/** Big broad tree with roots and a full crown, 6 to 14 m high. `season` is green, gold, copper or blossom. */
export const tree = prop((m, height: number = 9, season: Season = 'green', seed: number = 1) => {
  const r = seeded(seed + 7);
  const h = height;
  const clumps: Clump[] = [];
  const ring = (n: number, y: number, rad: number, size: number, turn: number): void => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + turn + (r() - 0.5) * 0.45;
      const s = h * size * (0.74 + r() * 0.5);
      clumps.push({ at: polar(a, h * rad * (0.86 + r() * 0.28), h * (y + (r() - 0.5) * 0.07)), r: [s, s * 0.76, s] });
    }
  };
  ring(6, 0.5, 0.29, 0.135, r());
  ring(5, 0.67, 0.21, 0.155, r() + 0.5);
  ring(3, 0.82, 0.1, 0.145, r());
  clumps.push({ at: [0, h * 0.63, 0], r: [h * 0.16, h * 0.16, h * 0.16] });
  treeFrame(m, clumps, h * 0.31, 0.09 + h * 0.027, 0x8a7a66, r);
  const s = SEASON[season];
  const look: CrownLook = {
    colors: s.colors, odd: s.odd, oddShare: s.oddShare, coreColor: s.core, core: 0.8, coreCells: [9, 5],
    leaf: { ...OAK_LEAF, rim: season === 'green' ? 0x8c9a46 : undefined, fold: season === 'blossom' ? 0.4 : 0.22 },
    size: (0.09 + h * 0.019) * (season === 'blossom' ? 0.78 : 1), wide: season === 'blossom' ? 0.85 : 0.6, density: 1750 / (h * h), light: season === 'blossom' ? [0.78, 1.1] : [0.5, 1.1], sway: 0.45, wild: 0.3, hang: 0.35, stick: 0.5, spray: 5, matScale: 1.3 + h * 0.16,
  };
  crown(m, clumps, look, r);
  m.solid(0.3 + h * 0.06, h * 0.5, 0.3 + h * 0.06);
});

/**
 * The oldest thing on board that is alive: one fig with a trunk like a house and a crown like a roof, `height` 14 to
 * 20 m. Its roots stand 4 m out all round. Give it a solid pillar in the floor plan; it brings none of its own.
 */
export const greatFig = prop((m, height: number = 17, seed: number = 1) => {
  const r = seeded(seed + 19);
  const h = height;
  const clumps: Clump[] = [];
  const ring = (n: number, y: number, rad: number, size: number, turn: number): void => {
    for (let i = 0; i < n; i++) {
      const s = h * size * (0.8 + r() * 0.4);
      clumps.push({ at: polar((i / n) * TAU + turn + (r() - 0.5) * 0.4, h * rad * (0.86 + r() * 0.28), h * (y + (r() - 0.5) * 0.06)), r: [s, s * 0.62, s] });
    }
  };
  ring(10, 0.6, 0.5, 0.15, r());
  ring(7, 0.74, 0.34, 0.17, r() + 0.5);
  ring(4, 0.87, 0.15, 0.16, r());
  clumps.push({ at: [0, h * 0.72, 0], r: [h * 0.18, h * 0.14, h * 0.18] });
  treeFrame(m, clumps, h * 0.33, 2.75, 0x857560, r, 0.05, 0.5);
  // Roots that came down through the air to have a look, and stopped well above everybody's heads
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU;
    const d = h * (0.2 + r() * 0.34);
    const y0 = h * (0.5 + r() * 0.06);
    const y1 = 4.6 + r() * 2.6;
    if (y1 > y0 - 0.6) continue;
    limb(m, [polar(a, d, y0), polar(a + 0.02, d + 0.1, (y0 + y1) / 2), polar(a - 0.01, d + 0.04, y1)], 0.035 + r() * 0.03, 0.012, { color: 0x7a6a54, sides: 5, kind: 'wood', smooth: 2 });
  }
  const s = SEASON.green;
  crown(m, clumps, {
    colors: s.colors, odd: s.odd, oddShare: s.oddShare, coreColor: s.core, core: 0.8, coreCells: [9, 5],
    leaf: { ...OAK_LEAF, rim: 0x8c9a46, fold: 0.22 },
    size: 0.42, wide: 0.62, density: 5.2, light: [0.5, 1.12], sway: 0.35, wild: 0.3, hang: 0.4, stick: 0.5, spray: 5, matScale: 4,
  }, r);
});

/** Weeping willow for the edge of a pond: a low dome of long strands that move. 5 to 9 m high. */
export const willow = prop((m, height: number = 7, seed: number = 1) => {
  const r = seeded(seed + 90);
  const h = height;
  const clumps: Clump[] = [];
  for (let i = 0; i < 6; i++) {
    const s = h * (0.13 + r() * 0.03);
    clumps.push({ at: polar((i / 6) * TAU + r() * 0.5, h * (0.23 + r() * 0.05), h * (0.74 + r() * 0.07)), r: [s * 1.15, s * 0.7, s * 1.15] });
  }
  clumps.push({ at: [0, h * 0.87, 0], r: [h * 0.17, h * 0.12, h * 0.17] });
  treeFrame(m, clumps, h * 0.36, 0.08 + h * 0.032, 0x7d7160, r, 0.35);
  crown(m, clumps, { colors: [0x7f9a44, 0x6d8a3c, 0x90a64e], coreColor: 0x7a9444, core: 0.78, coreCells: [8, 5], leaf: { ...OAK_LEAF, outline: undefined }, size: 0.3, wide: 0.26, density: 1500 / (h * h), light: [0.7, 1.08], sway: 0.5, wild: 0.3, hang: 1.4, spray: 4, matScale: 3 }, r);
  // Strands: thin twigs with narrow leaves, hanging nearly to the ground, thicker in some places than in others
  const strands = 120;
  for (let i = 0; i < strands; i++) {
    const c = clumps[i % 6];
    const a = r() * TAU;
    const rim = 0.45 + 0.6 * Math.sqrt(r());
    const top = add3(c.at, [Math.cos(a) * c.r[0] * rim, -c.r[1] * (0.15 + 0.6 * (1 - rim * rim * 0.8)), Math.sin(a) * c.r[2] * rim]);
    const away = unit([top[0], 0, top[2]]);
    const len = top[1] * (0.35 + 0.55 * r());
    const c0 = rgb(pick(r, [0x76923f, 0x66853a, 0x88a04a]));
    const c1 = rgb(0x9fac58);
    const rows = Math.max(4, Math.round(len * 2.6));
    const at = (t: number): V3 => add3(add3(top, away, h * 0.05 * Math.sin(t * 2.2)), [0, -1, 0], len * t);
    const sw = (t: number): number => 0.5 + t * 1.2;
    let side = r() * TAU;
    for (let k = 0; k < rows; k++) {
      const t = k / rows;
      const p = at(t);
      side += 2.2 + r() * 1.2;
      const shade = lerp(0.62, 1.04, t);
      // The twig itself is a run of long hanging leaves; short ones stand off it
      blade(m, p, sub3(at(t + 1.35 / rows), p), (len / rows) * 1.3, 0.05, { c0: dim(c0, shade), c1: dim(c1, shade), droop: 0, rows: 1, sway: [sw(t), sw(t + 1 / rows)], n: away });
      for (const e of [0, 1.9]) blade(m, at(t + (e * 0.25) / rows), [Math.cos(side + e) * 0.38, -0.8, Math.sin(side + e) * 0.38], 0.2 + r() * 0.1, 0.045, { c0: dim(c0, shade), c1, droop: 0.6, rows: 1, sway: [sw(t), sw(t) + 0.1], n: [Math.cos(side + e), 0.5, Math.sin(side + e)] });
    }
  }
  m.solid(0.35 + h * 0.06, h * 0.5, 0.35 + h * 0.06);
});

// ---------------------------------------------------------------- fruit

/** One apple with a stalk, for baskets, tables and the grass under a tree */
export const apple = prop((m, color: number = 0x9c2f22, bitten: boolean = false) => {
  m.lathe([[0, 0.006], [0.014, 0], [0.03, 0.012], [0.038, 0.035], [0.034, 0.056], [0.02, 0.066], [0.006, 0.058], [0, 0.056]], M.gloss(color, { rough: 0.32 }), { sides: 11, crease: 70 });
  m.tube([[0, 0.055, 0], [0.004, 0.082, 0.002]], 0.0022, M.wood(0x4a3420), { sides: 3 });
  if (bitten) m.ball(0.019, M.plastic(0xd8cfa4, { rough: 0.7 }), { at: [0.028, 0.038, 0.012], scale: [0.6, 1, 1], sides: 7 });
});

/** The same from a few metres away: 40 triangles */
const farApple = (m: Model, at: V3, color: number, tip: number): Model =>
  m.lathe([[0, 0.004], [0.032, 0.012], [0.046, 0.044], [0.03, 0.078], [0, 0.07]], M.gloss(color, { rough: 0.34 }), { at, rot: [tip, tip * 3, 0], sides: 6, crease: 80 });

/** Old apple tree, 4 to 5 m, low and crooked, full of apples; some have fallen */
export const appleTree = prop((m, height: number = 4.4, seed: number = 1, fruit: number = 0xa83a26) => {
  const r = seeded(seed + 21);
  const h = height;
  const clumps: Clump[] = [];
  for (let i = 0; i < 8; i++) {
    const s = h * (0.17 + r() * 0.04);
    const up = i % 2;
    clumps.push({ at: polar((i / 8) * TAU + r() * 0.4, h * (up ? 0.2 : 0.33), h * (up ? 0.79 : 0.6) + r() * 0.2), r: [s * 1.1, s * 0.78, s * 1.1] });
  }
  clumps.push({ at: [0, h * 0.72, 0], r: [h * 0.18, h * 0.16, h * 0.18] });
  treeFrame(m, clumps, h * 0.31, 0.15, 0x84786a, r, 0.5);
  crown(m, clumps, { colors: [0x54803a, 0x648c40, 0x477034], odd: 0xa8983c, oddShare: 0.06, coreColor: 0x4c7034, core: 0.79, coreCells: [8, 5], leaf: { ...OAK_LEAF, rim: 0x90994a }, size: 0.15, wide: 0.6, density: 78, light: [0.58, 1.08], sway: 0.4, wild: 0.32, stick: 0.5, hang: 0.3, spray: 5, matScale: 1.7 }, r);
  for (let i = 0; i < 34; i++) {
    const c = clumps[i % clumps.length];
    const a = r() * TAU;
    farApple(m, add3(c.at, [Math.cos(a) * c.r[0] * 0.97, -c.r[1] * (0.15 + r() * 0.75), Math.sin(a) * c.r[2] * 0.97]), pick(r, [fruit, fruit, 0xb0803a]), r() * 40);
  }
  for (let i = 0; i < 13; i++) farApple(m, polar(r() * TAU, h * (0.14 + r() * 0.3), 0), pick(r, [fruit, fruit, 0x7a4a26, 0xb0803a]), r() * 160);
  m.solid(0.42, h * 0.45, 0.42);
});

/** Birch: white bark, thin hanging twigs and small light leaves. 5 to 10 m. */
export const birch = prop((m, height: number = 7, seed: number = 1) => {
  const r = seeded(seed + 33);
  const h = height;
  const bend = polar(r() * TAU, h * 0.045);
  const r0 = 0.035 + h * 0.0135;
  const spine: V3[] = [[0, -0.05, 0], [bend[0] * 0.5, h * 0.33, bend[2] * 0.5], [bend[0] * 0.3, h * 0.66, bend[2] * 0.3], [bend[0], h * 0.97, bend[2]]];
  const line = limb(m, spine, r0 * 1.1, r0 * 0.16, { color: 0xd6d2c8, end: 0x8a7a68, sides: 9, kind: birchBark, grain: 1.5, smooth: 4, shape: (t, a) => 1 + Math.pow(Math.max(0, 1 - t * 14), 2) * (0.35 + 0.3 * Math.cos(a * 4)) });
  limb(m, [[0, -0.02, 0], [0, 0.34, 0]], r0 * 1.55, r0 * 1.02, { color: 0x3a342e, sides: 9, kind: oakBark, grain: 1 });
  const clumps: Clump[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = i * 2.4 + seed;
    const from = line[Math.min(line.length - 1, Math.round(lerp(4, line.length - 2, t)))];
    const reach = h * lerp(0.15, 0.04, t) * (0.8 + r() * 0.4);
    const c = add3(from, polar(a, reach, h * lerp(0.1, 0.05, t)));
    const s = h * lerp(0.095, 0.06, t);
    clumps.push({ at: add3(c, [0, -s * 0.5, 0]), r: [s, s * 1.5, s] });
    limb(m, [from, add3(from, polar(a, reach * 0.55, h * 0.07)), c], r0 * lerp(0.36, 0.2, t), 0.008, { color: 0x6a5a4c, sides: 4, kind: 'wood', smooth: 2 });
  }
  crown(m, clumps, { colors: [0x6f9040, 0x7f9c46, 0x628438], odd: 0xb8a040, oddShare: 0.1, core: 0.4, coreColor: 0x6b8a3e, coreCells: [6, 4], leaf: OAK_LEAF, size: 0.13, wide: 0.74, density: 3300 / (h * h), light: [0.7, 1.06], sway: 0.75, wild: 0.4, stick: 0.4, hang: 1.2, spray: 6, matScale: 1.4 }, r);
  m.solid(r0 * 2.4, h * 0.6, r0 * 2.4);
});

/** A stand of birches with ferny grass at their feet, about `spread` metres across */
export const birchGrove = prop((m, count: number = 5, spread: number = 4, height: number = 7) => {
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + 0.6;
    const d = i === 0 ? 0 : (spread / 2) * Math.sqrt(i / count) * 1.05;
    m.add(birch(Math.round((height * (0.82 + ((i * 7) % 5) * 0.08)) * 10) / 10, (i % 3) + 1), { at: polar(a, d), rot: [0, i * 80, 0] });
  }
});

/** Clump of bamboo, `width` metres across and `height` high. A row of them makes a screen. */
export const bamboo = prop((m, width: number = 1.4, height: number = 5, seed: number = 1) => {
  const r = seeded(seed + 55);
  const n = Math.round(6 + width * 7);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996;
    const d = (width / 2) * 0.62 * Math.sqrt((i + 0.3) / n);
    const h = height * (0.62 + r() * 0.4);
    const lean = polar(a + (r() - 0.5), h * (0.03 + 0.11 * r()));
    const foot = polar(a, d, -0.03);
    const old = r() < 0.22;
    const c = old ? 0xa08f4c : pick(r, [0x7e9440, 0x6c8a3c, 0x90a04a]);
    const nodes = Math.round(h * 2.1);
    const r0 = 0.02 + r() * 0.014;
    const line = limb(m, [foot, add3(foot, [lean[0] * 0.25, h * 0.55, lean[2] * 0.25]), add3(foot, [lean[0], h, lean[2]])], r0, r0 * 0.35, {
      color: c, end: 0x8fa24a, sides: 6, kind: 'plastic', rough: 0.42, smooth: nodes, sway: [0, 0.6],
      shape: (t) => (Math.round(t * nodes * 2) % 2 === 0 ? 1.2 : 0.96),
    });
    for (let k = Math.round(nodes * 0.55); k < line.length; k += 2) {
      const p = line[k];
      const q = k / (line.length - 1);
      const b0 = r() * TAU;
      const reach = 0.16 + (1 - q) * 0.4;
      const end = add3(p, polar(b0, reach, 0.14));
      stalk(m, [p, end], 0.004, 0x8a9a4a, [q * q * 0.6, q * q * 0.6 + 0.1], 0.002, 1);
      for (let j = 0; j < 6; j++) {
        const b = b0 + (j - 2.5) * 0.55 + r() * 0.3;
        const from = add3(p, sub3(end, p), 0.45 + 0.55 * (j / 5));
        const col = rgb(pick(r, [0x6f9440, 0x5f8638, 0x85a048, 0xb0a452]));
        blade(m, from, [Math.cos(b), -0.1 - r() * 0.4, Math.sin(b)], 0.2 + r() * 0.13, 0.034, { c0: dim(col, 0.8 + q * 0.35), c1: mixRGB(col, rgb(0xb4a85a), 0.45), droop: 0.9, rows: 2, sway: [q * q * 0.6, q * q * 0.6 + 0.25] });
      }
    }
  }
  for (let i = 0; i < 10 * width; i++) {
    const col = rgb(0xa08c54);
    const p = polar(r() * TAU, (width / 2) * Math.sqrt(r()), 0.012);
    blade(m, p, [r() - 0.5, 0.02, r() - 0.5], 0.16, 0.028, { c0: col, c1: dim(col, 0.7), droop: 0, rows: 1, n: [0, 1, 0] });
  }
  if (width >= 0.6) m.solid(width * 0.7, height * 0.7, width * 0.7);
});

// ---------------------------------------------------------------- hedges

const LAUREL: LeafLook = { color: 0x3f6b30, rim: 0x6f8638, rimDepth: 0.22, rows: 1, plump: true, fold: 0.2, waxy: true };

interface HedgeShape {
  length: number;
  height: number;
  thick: number;
  /** Half thickness and top height at a point along it, so that it bulges, sags and has holes */
  holes: Array<{ x: number; y: number; r: number }>;
  seed: number;
}

/** Point on the skin of a hedge: `s` runs 0..1 up the front, over the top and down the back */
function hedgePoint(h: HedgeShape, x: number, s: number): { p: V3; n: V3; open: number } {
  const T = h.thick / 2;
  const wob = (y: number, z: number): number => 0.055 * lumps(x * 1.6, y * 1.6, z, h.seed) + 0.03 * lumps(x * 4.1, y * 3.7, z, h.seed + 4);
  const H = h.height * (1 + 0.018 * lumps(x * 0.9, 0, 0, h.seed));
  const up = H - 0.16;
  const total = up * 2 + h.thick - 0.32 + 0.5;
  let q = s * total;
  let p: V3;
  let n: V3;
  const round = 0.25;
  if (q < up) {
    p = [x, q, T];
    n = [0, 0.06, 1];
  } else if (q < up + round) {
    const a = ((q - up) / round) * (Math.PI / 2);
    p = [x, up + Math.sin(a) * 0.16, T - 0.16 + Math.cos(a) * 0.16];
    n = [0, Math.sin(a), Math.cos(a)];
  } else if (q < up + round + h.thick - 0.32) {
    q -= up + round;
    p = [x, H, T - 0.16 - q];
    n = [0, 1, 0];
  } else if (q < up + round * 2 + h.thick - 0.32) {
    q -= up + round + h.thick - 0.32;
    const a = (q / round) * (Math.PI / 2);
    p = [x, up + Math.cos(a) * 0.16, -T + 0.16 - Math.sin(a) * 0.16];
    n = [0, Math.cos(a), -Math.sin(a)];
  } else {
    q -= up + round * 2 + h.thick - 0.32;
    p = [x, Math.max(0, up - q), -T];
    n = [0, 0.06, -1];
  }
  // The foot of a hedge is thinner than its shoulders
  const foot = 1 - 0.16 * Math.pow(clamp01(1 - p[1] / 0.7), 2);
  let open = 1;
  for (const o of h.holes) {
    // Whatever falls inside a hole moves out to its rim
    const d = Math.hypot(p[0] - o.x, p[1] - o.y);
    if (d < o.r) p = [o.x + ((p[0] - o.x) / (d || 1)) * o.r, o.y + ((p[1] - o.y) / (d || 1)) * o.r, p[2]];
  }
  for (const o of h.holes) open = Math.min(open, clamp01((Math.hypot(p[0] - o.x, p[1] - o.y) - o.r) / (o.r * 0.9 + 0.12)));
  const k = Math.sqrt(open);
  p = [p[0], p[1], p[2] * foot * k];
  for (const o of h.holes) {
    // The rim of a hole looks into it
    const d = Math.hypot(p[0] - o.x, p[1] - o.y);
    if (d < o.r * 2 && d > 0) n = unit(add3(n, [(o.x - p[0]) / d, (o.y - p[1]) / d, 0], (1 - k) * 1.6));
  }
  n = unit(n);
  return { p: add3(p, n, wob(p[1], p[2]) * (0.4 + 0.6 * k)), n, open };
}

/** Skin of a hedge: matted inside, leaves all over, shoots that nobody has clipped, twigs in the holes, flowers */
function hedgeBody(m: Model, h: HedgeShape, r: Rnd, flower: number | null, ends: [boolean, boolean]): void {
  const nx = Math.max(2, Math.round(h.length / (h.holes.length ? 0.22 : 0.34)));
  const ns = h.holes.length ? 27 : 17;
  const c = rgb(0x44682f);
  const at = (i: number, j: number): ReturnType<typeof hedgePoint> => hedgePoint(h, -h.length / 2 + (i / nx) * h.length, j / ns);
  const light = (y: number): number => lerp(0.5, 1.05, clamp01(y / h.height));
  const grid = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ns + 1 }, (_, j) => at(i, j)));
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ns; j++) {
      const q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
      if (q.every((o) => o.open <= 0.001)) continue;
      const inn = q.map((o) => add3(o.p, o.n, -0.05)) as [V3, V3, V3, V3];
      matQuad(m, inn, q.map((o) => o.n) as [V3, V3, V3, V3], q.map((o) => dim(c, light(o.p[1]) * (0.45 + 0.4 * o.open))) as [RGB, RGB, RGB, RGB], r, 0.05);
    }
  }
  // Closed ends
  for (const e of [0, 1]) {
    if (!ends[e]) continue;
    const i = e * nx;
    const s = e === 0 ? -1 : 1;
    for (let j = 0; j < ns; j++) {
      const k = ns - j;
      if (k <= j + 1) break;
      const q = [grid[i][j], grid[i][j + 1], grid[i][k - 1], grid[i][k]].map((o) => o.p) as [V3, V3, V3, V3];
      const o: [V3, V3, V3, V3] = e === 0 ? [q[3], q[0], q[1], q[2]] : [q[0], q[3], q[2], q[1]];
      matQuad(m, o, o.map(() => [s, 0, 0] as V3) as [V3, V3, V3, V3], o.map((p) => dim(c, light(p[1]) * 0.8)) as [RGB, RGB, RGB, RGB], r, 0.05);
    }
  }
  const greens = [0x3f6b30, 0x4a7834, 0x57833a, 0x365f2c].map(rgb);
  const put = (p: V3, n: V3, size: number, k = 1): void => {
    const a = r() * TAU;
    const tx = unit([n[2] + 0.001, 0, -n[0]]);
    const ty: V3 = [n[1] * tx[2], n[2] * tx[0] - n[0] * tx[2], -n[1] * tx[0]];
    const flat = add3([tx[0] * Math.cos(a), tx[1] * Math.cos(a), tx[2] * Math.cos(a)], ty, Math.sin(a));
    const old = r() < 0.045;
    leaf(m, LAUREL, {
      at: p, dir: add3(add3(flat, n, 0.25 + r() * 0.7), [0, -1, 0], 0.25), up: n, roll: (r() - 0.5) * 1.2, len: size, width: size * (0.5 + r() * 0.14),
      color: old ? rgb(pick(r, [0xa8973c, 0x8a6a30])) : pick(r, greens), shade: light(p[1]) * (0.75 + r() * 0.5) * k, round: add3(p, n, -1), roundness: 0.5, sway: [0.08, 0.3],
    });
  };
  const total = (h.height * 2 + h.thick) * h.length;
  const n = Math.round(total * 54);
  for (let i = 0; i < n; i++) {
    const s = (i + r()) / n;
    const o = hedgePoint(h, (r() - 0.5) * h.length, s);
    if (o.open < 0.08) continue;
    put(add3(o.p, o.n, -0.05 + r() * 0.06), o.n, 0.1 + r() * 0.075, 0.7 + 0.3 * o.open);
  }
  for (const e of [0, 1]) {
    if (!ends[e]) continue;
    const s = e === 0 ? -1 : 1;
    for (let i = 0; i < 54 * h.height * h.thick; i++) {
      const y = 0.05 + r() * (h.height - 0.15);
      put([s * (h.length / 2 + 0.01 + r() * 0.04), y, (r() - 0.5) * (h.thick - 0.1)], [s, 0, 0], 0.1 + r() * 0.075);
    }
  }
  // Two summers of shoots along the top
  for (let i = 0; i < h.length * 5; i++) {
    const o = hedgePoint(h, (r() - 0.5) * h.length * 0.98, 0.36 + r() * 0.28);
    const L = 0.12 + r() * r() * 0.5;
    const tip = add3(o.p, [(r() - 0.5) * 0.24, L, (r() - 0.5) * 0.3]);
    stalk(m, [o.p, tip], 0.004, 0x7a7a3e, [0, 0.4], 0.002, 1);
    const k = 3 + Math.round(L * 10);
    for (let j = 0; j < k; j++) {
      const t = (j + 0.6) / k;
      const a = j * 2.4;
      leaf(m, LAUREL, { at: add3(o.p, sub3(tip, o.p), t), dir: [Math.cos(a), 0.9, Math.sin(a)], len: 0.09 + 0.05 * (1 - t), width: 0.05, color: rgb(pick(r, [0x7a9a42, 0x6b9040])), shade: 1.05, sway: [0.4 * t * t, 0.4 * t * t + 0.15] });
    }
  }
  // Bare twigs where it has worn through
  for (const o of h.holes) {
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU;
      const b = a + 2 + r() * 2;
      const q = o.r * 1.5;
      limb(m, [[o.x + Math.cos(a) * q, o.y + Math.sin(a) * q, (r() - 0.5) * 0.3], [o.x + (r() - 0.5) * o.r * 1.6, o.y + (r() - 0.5) * o.r * 1.6, (r() - 0.5) * 0.24], [o.x + Math.cos(b) * q, o.y + Math.sin(b) * q, (r() - 0.5) * 0.3]], 0.011, 0.006, { color: 0x5a4632, sides: 4, kind: 'wood', smooth: 2 });
    }
  }
  if (flower !== null) {
    const f = Math.round(h.length * 7);
    const petals = rgb(flower);
    for (let i = 0; i < f; i++) {
      // Flowers grow in families, not evenly
      const g = Math.floor(r() * Math.max(1, h.length * 0.9));
      const x = clamp01(((g * 0.618 + h.seed * 0.37) % 1) + (r() - 0.5) * 0.16) - 0.5;
      const o = hedgePoint(h, x * h.length, 0.09 + 0.3 * r() + (g % 2) * 0.5);
      if (o.open < 0.3) continue;
      blossom(m, add3(o.p, o.n, 0.035), o.n, 0.045 + r() * 0.025, petals, rgb(0xd0a640), r);
    }
  }
}

/** Flat little flower of five petals, 10 triangles */
export function blossom(m: Model, at: V3, n: V3, size: number, petals: RGB, heart: RGB, r: Rnd, count = 5, sway: [number, number] = [0.08, 0.12]): void {
  const spin = r() * TAU;
  const t = unit(Math.abs(n[1]) > 0.8 ? [n[1], -n[0], 0] : [n[2], 0, -n[0]]);
  const b: V3 = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  for (let i = 0; i < count; i++) {
    const a = spin + (i / count) * TAU;
    const d = add3(add3([t[0] * Math.cos(a), t[1] * Math.cos(a), t[2] * Math.cos(a)], b, Math.sin(a)), n, 0.35);
    leaf(m, { color: 0xffffff, rows: 1, fold: -0.12, droop: 0.5 }, { at, dir: d, up: n, len: size, width: size * 0.95, color: petals, shade: 0.88 + r() * 0.2, sway });
  }
  for (let i = 0; i < 2; i++) leaf(m, { color: 0xffffff, rows: 1, fold: 0, droop: 0 }, { at: add3(add3(at, n, size * 0.16), t, -size * 0.14), dir: i ? b : t, up: n, len: size * 0.3, width: size * 0.3, color: heart, sway });
}

/**
 * Overgrown maze hedge along X, `length` metres (2 to 12). Butt them together at corners. `flower` is a petal
 * colour or null, `holes` how many worn holes one can see through, `seed` the variant.
 */
export const hedge = prop((m, length: number = 4, height: number = 2.6, flower: number | null = null, holes: number = 0, seed: number = 1, thick: number = 0.9) => {
  const r = seeded(seed + 3 + length);
  const list = Array.from({ length: holes }, (_, i) => ({ x: ((i + 0.5) / holes - 0.5) * length + (r() - 0.5) * Math.min(1, length * 0.2), y: height * (0.36 + r() * 0.26), r: 0.24 + r() * 0.16 }));
  hedgeBody(m, { length, height, thick, holes: list, seed }, r, flower, [true, true]);
  for (let x = -length / 2 + 0.3; x < length / 2; x += 0.7) limb(m, [[x, -0.02, 0], [x + (r() - 0.5) * 0.2, 0.5, (r() - 0.5) * 0.2]], 0.035, 0.025, { color: 0x5a4a38, sides: 5, kind: 'wood', smooth: 1 });
  m.solid(length, height, thick * 0.92);
});

/** Low clipped hedge for edging beds and paths, along X, 0.45 m high unless told otherwise */
export const boxHedge = prop((m, length: number = 2, height: number = 0.45, seed: number = 1) => {
  const r = seeded(seed + 11 + length);
  crown(m, [{ at: [0, height / 2, 0], r: [length / 2, height / 2, Math.min(0.2, height * 0.42)], square: 7 }], {
    colors: [0x4a7634, 0x5a863c, 0x3f6a30], odd: 0x9a9440, oddShare: 0.03, coreColor: 0x48702f, core: 0.94, coreCells: [Math.min(28, 10 + Math.round(length * 5)), 5],
    leaf: LAUREL, size: 0.065, wide: 0.6, density: 190, matScale: 0.7, light: [0.55, 1.08], sway: 0.05, wild: 0.035, stick: 0.7, hang: 0,
  }, r);
  if (height >= 0.5) m.solid(length, height, 0.36);
});

/** Arch cut through a hedge, 1.7 m wide inside; put a straight `hedge` on each side. Roses if `flower` is given. */
export const hedgeArch = prop((m, flower: number | null = 0xd9a3a8, seed: number = 1) => {
  const r = seeded(seed + 71);
  const clumps: Clump[] = [];
  for (const s of [-1, 1]) clumps.push({ at: [s * 1.22, 1.05, 0], r: [0.38, 1.4, 0.46], square: 6 });
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI;
    clumps.push({ at: [Math.cos(a) * 1.2, 2.25 + Math.sin(a) * 0.82, 0], r: [0.44, 0.42, 0.48], square: 3 });
  }
  crown(m, clumps, { colors: [0x3f6b30, 0x4a7834, 0x57833a], odd: 0xa8973c, oddShare: 0.04, coreColor: 0x44682f, core: 0.92, coreCells: [10, 6], leaf: LAUREL, size: 0.14, wide: 0.56, density: 70, light: [0.62, 1.05], sway: 0.15, wild: 0.08, stick: 0.6, hang: 0.2 }, r);
  if (flower !== null) {
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI;
      const z = r() < 0.5 ? 1 : -1;
      blossom(m, [Math.cos(a) * (1.2 + (r() - 0.5) * 0.7), 2.2 + Math.sin(a) * (0.85 + (r() - 0.5) * 0.6), z * 0.5], [0, 0.2, z], 0.06 + r() * 0.03, rgb(flower), rgb(0xd0a640), r);
    }
  }
  for (const s of [-1, 1]) m.solid(0.74, 2.6, 0.86, [s * 1.22, 0, 0]);
});

// ---------------------------------------------------------------- topiary

const BOXWOOD: Omit<CrownLook, 'density'> = {
  colors: [0x42702f, 0x4f7e36, 0x396329, 0x5e8a3c], odd: 0x98923c, oddShare: 0.03, coreColor: 0x426a2d, core: 0.94, coreCells: [12, 7],
  leaf: LAUREL, size: 0.062, wide: 0.6, light: [0.72, 1.08], matScale: 0.7, sway: 0.04, wild: 0.03, stick: 0.75, hang: 0,
};

const topiaryLabel = (key: string, s: string) =>
  print(`topiary-${key}`, 256, 96, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#c9b98e', 0.8);
    text(g, s, w / 2, 58, 34, '#2b2419', { font: FONT.marker, weight: 400, align: 'center', maxW: w - 24, tilt: -2 });
  });

const topiarySign = (m: Model, key: string, s: string, x: number, z: number): void => {
  m.box(0.03, 0.34, 0.015, M.wood(0x7a6244, { wear: 0.7 }), { at: [x, 0, z], rot: [-6, 12, 2] });
  m.box(0.32, 0.12, 0.014, M.wood(0x8a7252, { wear: 0.7 }), { at: [x, 0.32, z + 0.004], rot: [-6, 12, -3] });
  m.print(topiaryLabel(key, s), 0.3, 0.112, { at: [x + 0.004, 0.38, z + 0.018], rot: [-6, 12, -3] });
};

/**
 * Bush that Patch clipped, about 2 m high. `shape`: mop, robot (himself), swan (he says), ball, spiral.
 * The first three carry his label.
 */
export const topiary = prop((m, shape: 'mop' | 'robot' | 'swan' | 'ball' | 'spiral' = 'robot') => {
  const r = seeded(shape.length * 13 + 2);
  const clumps: Clump[] = [];
  const ball = (x: number, y: number, z: number, rx: number, ry = rx, rz = rx, more: Partial<Clump> = {}): void => void clumps.push({ at: [x, y, z], r: [rx, ry, rz], ...more });
  let density = 175;
  let solid: [number, number, number] = [0.8, 1.6, 0.8];
  if (shape === 'mop') {
    // Head down in the flower bed, handle up, strands spread as if just wrung
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU;
      ball(Math.cos(a) * 0.4, 0.26, Math.sin(a) * 0.4, 0.12, 0.31, 0.13, { yaw: 90 - (a * 180) / Math.PI, tip: -27 - (i % 3) * 5 });
    }
    ball(0, 0.36, 0, 0.36, 0.34, 0.36);
    ball(0, 0.69, 0, 0.3, 0.09, 0.3, { square: 4 });
    ball(0, 1.42, 0, 0.1, 0.72, 0.1, { square: 3 });
    ball(0, 2.16, 0, 0.13, 0.13, 0.13);
    topiarySign(m, 'mop', 'MOP. LIFE SIZE', 0.75, 0.5);
    solid = [1, 2.2, 1];
  } else if (shape === 'robot') {
    ball(0, 0.86, 0, 0.42, 0.4, 0.38, { square: 3 });
    ball(0, 1.5, 0.02, 0.36, 0.27, 0.33, { square: 4 });
    ball(0, 1.24, 0, 0.17, 0.1, 0.17);
    for (const s of [-1, 1]) {
      ball(s * 0.23, 0.32, 0, 0.13, 0.34, 0.14);
      ball(s * 0.24, 0.1, 0.09, 0.17, 0.12, 0.25, { square: 4 });
      ball(s * 0.52, 0.93, 0.06, 0.115, 0.32, 0.13, { tip: -14 });
      ball(s * 0.53, 0.63, 0.17, 0.13, 0.12, 0.13);
      ball(s * 0.38, 1.52, 0, 0.07, 0.13, 0.13, { square: 3 });
      // Two jar lids for eyes
      m.cyl(0.075, 0.03, M.steel(0xb9bcb8, { wear: 0.5 }), { at: [s * 0.14, 1.53, 0.335], rot: [90, 0, 0], sides: 16 });
      m.cyl(0.05, 0.034, M.gloss(0x1c2326), { at: [s * 0.14, 1.53, 0.337], rot: [90, 0, 0], sides: 14 });
    }
    m.tube([[0.12, 1.72, 0], [0.13, 1.98, -0.02]], 0.008, M.steel(0x8d9294)).ball(0.035, M.gloss(0xc98a24), { at: [0.13, 2, -0.02], sides: 9 });
    // His sticker, or the best he could do
    m.print(sticker, 0.15, 0.15, { at: [0.13, 1.0, 0.405], rot: [-6, 12, 8] });
    topiarySign(m, 'robot', 'SOMEBODY I KNOW', -0.8, 0.5);
    solid = [1, 1.75, 0.8];
  } else if (shape === 'swan') {
    ball(-0.1, 0.62, 0, 0.7, 0.36, 0.4);
    ball(-0.1, 0.2, 0, 0.52, 0.24, 0.36, { square: 4 });
    for (const s of [-1, 1]) {
      ball(-0.24, 0.84, s * 0.33, 0.52, 0.27, 0.11, { square: 3 });
      ball(-0.7, 1.06, s * 0.33, 0.24, 0.12, 0.08);
      ball(-0.9, 1.2, s * 0.33, 0.14, 0.07, 0.06);
    }
    ball(-0.82, 0.84, 0, 0.26, 0.13, 0.17);
    // The neck went well for the first half
    const neck: V3[] = [[0.46, 0.78, 0], [0.64, 0.98, 0], [0.71, 1.2, 0.01], [0.66, 1.42, 0.03], [0.55, 1.62, 0.05], [0.49, 1.82, 0.07], [0.56, 1.99, 0.08]];
    neck.forEach((p, i) => ball(...p, 0.18 - i * 0.012, 0.17, 0.17 - i * 0.012));
    ball(0.7, 2.05, 0.08, 0.2, 0.13, 0.14);
    m.lathe([[0.055, 0], [0.045, 0.07], [0.012, 0.17], [0, 0.175]], M.paint(0xb8691e, { wear: 0.8 }), { at: [0.86, 2.02, 0.08], rot: [0, 0, -98], sides: 9 });
    m.ball(0.022, M.gloss(0x181a1a), { at: [0.76, 2.09, 0.215], sides: 8 });
    topiarySign(m, 'swan', 'SWAN. PROBABLY', 0.55, 0.62);
    solid = [1.7, 1.3, 0.9];
  } else if (shape === 'ball') {
    limb(m, [[0, 0, 0], [0.03, 0.5, 0.01], [0, 1.1, 0]], 0.045, 0.035, { color: 0x6a5a48, sides: 7, kind: 'wood', rough: 0.95, smooth: 2 });
    ball(0, 1.45, 0, 0.44);
    ball(0, 0.16, 0, 0.3, 0.17, 0.3);
    solid = [0.6, 1.8, 0.6];
  } else {
    limb(m, [[0, 0, 0], [0, 2, 0]], 0.04, 0.02, { color: 0x6a5a48, sides: 6, kind: 'wood', rough: 0.95 });
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      const a = t * TAU * 2.6;
      const R = lerp(0.34, 0.07, t);
      ball(Math.cos(a) * R, 0.2 + t * 1.75, Math.sin(a) * R, lerp(0.22, 0.09, t), lerp(0.15, 0.09, t), lerp(0.22, 0.09, t));
    }
    density = 150;
    solid = [0.8, 2, 0.8];
  }
  crown(m, clumps, { ...BOXWOOD, density, coreCells: clumps.length > 14 ? [9, 5] : [12, 7] }, r);
  m.solid(...solid);
});

const sticker = print('garden-sticker', 128, 128, (g, w) => {
  g.fillStyle = '#d9a92c';
  g.beginPath();
  g.arc(w / 2, w / 2, w / 2 - 3, 0, 7);
  g.fill();
  g.strokeStyle = '#2b2015';
  g.fillStyle = '#2b2015';
  g.lineWidth = 7;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(w / 2 + s * 20, w * 0.4, 7, 0, 7);
    g.fill();
  }
  g.beginPath();
  g.arc(w / 2, w * 0.5, 30, 0.3, Math.PI - 0.3);
  g.stroke();
});

/** Tree stump with rings, a seat of sorts */
export const stump = prop((m, radius: number = 0.3, height: number = 0.42, seed: number = 1) => {
  const r = seeded(seed + 61);
  limb(m, [[0, -0.04, 0], [0, height, 0]], radius * 1.05, radius * 0.94, { color: 0x8a7a66, sides: 16, kind: oakBark, grain: 0.8, smooth: 4, shape: (t, a) => 1 + Math.pow(1 - t, 3) * (0.2 + 0.24 * Math.cos(a * 5 + seed)) + 0.03 * Math.sin(a * 7) });
  m.cyl(radius * 0.97, 0.02, M.wood(0xb09368, { wear: 0.7, rough: 0.85 }), { at: [0, height - 0.012, 0], sides: 16, bevel: 0.004 });
  m.print(rings, radius * 1.7, radius * 1.7, { at: [0, height + 0.01, 0], rot: [-90, r() * 360, 0] });
});

const rings = print('stump-rings', 192, 192, (g, w, _h, rnd) => {
  for (let i = 0; i < 17; i++) {
    g.strokeStyle = `rgba(74,48,24,${0.25 + rnd() * 0.35})`;
    g.lineWidth = 1 + rnd() * 2.2;
    g.beginPath();
    const q = (i / 17) * w * 0.47;
    for (let a = 0; a <= 40; a++) {
      const t = (a / 40) * TAU;
      const d = q * (1 + 0.05 * Math.sin(t * 3 + 1) + 0.03 * Math.sin(t * 5));
      g.lineTo(w / 2 + 6 + Math.cos(t) * d, w / 2 - 4 + Math.sin(t) * d);
    }
    g.stroke();
  }
  g.strokeStyle = 'rgba(40,26,14,0.7)';
  g.lineWidth = 2;
  for (const a of [0.4, 2.1, 3.9]) {
    g.beginPath();
    g.moveTo(w / 2 + 6, w / 2 - 4);
    g.lineTo(w / 2 + Math.cos(a) * w * 0.4, w / 2 + Math.sin(a) * w * 0.4);
    g.stroke();
  }
});
