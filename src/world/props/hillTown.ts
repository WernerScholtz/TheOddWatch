import { type Matter, M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { AXIS, boltRing, brass, helix, ring, strut } from './industryKit';
import { PAPERS, lantern } from './hillWorks';
import { blend, dice, knob, lacquer, pick } from './streetKit';
import type { Samples } from './library';

/** Lantern hill, the town: roofs, the houses on the far shore, the old aqueducts, and the lantern one can see from everywhere. */

type V2 = [number, number];
const RAD = Math.PI / 180;

const STONE = M.stone(0x837a68, { rough: 0.8 });
const STONE_DARK = M.stone(0x5c564a, { rough: 0.85 });
const STONE_PALE = M.stone(0xa09680, { rough: 0.75 });
const IRON = M.cast(0x24282b, { wear: 0.55 });
const BRASS = brass(0.5);
const BRIGHT = M.polished(0xb08a3c, { rough: 0.28, wear: 0.4 });
const TIMBER = M.wood(0x3a2618, { wear: 0.6 });
/** Glazed tiles: most roofs of the hill are green, some were done again in what was left */
export const TILES = [0x23403e, 0x23403e, 0x2c4a3a, 0x4a2a22, 0x2a3a4c, 0x23403e] as const;

/**
 * Half a tiled roof as one skin: from the ridge at the origin down to the eave, `run` metres along Z and `down` metres
 * lower, `w` wide. It hangs in a curve and turns up at the eave.
 */
function slope(m: Model, w0: number, w1: number, run: number, down: number, tile: Matter, at: V3, back: boolean): void {
  const cols = Math.max(4, Math.round(Math.max(w0, w1) / 0.34));
  const s = back ? -1 : 1;
  m.surface(
    cols * 4,
    7,
    (u, q) => {
      const v = Math.min(1, Math.max(0, q));
      const x = (u - 0.5) * (w0 + (w1 - w0) * v) * s;
      const bump = Math.abs(Math.sin(u * cols * Math.PI)) ** 0.6 * 0.075;
      const course = ((v * 7) % 1) * 0.02;
      const k = v < 0.86 ? 0 : (v - 0.86) / 0.14;
      return [at[0] + x, at[1] - down * (1 - (1 - v) ** 1.5) + bump - course + k * k * 0.16, at[2] + s * v * run];
    },
    tile,
    { size: [Math.max(w0, w1), run] }
  );
}

/**
 * Roof over one bay of a row of houses, `w` wide along X and `d` deep, its eaves at y = 0. `front` and `back` are the widths
 * at the two eaves, since rows on the hill are curved. `kind`: 0 plain, 1 a dormer with somebody's light, 2 a chimney,
 * 3 a lantern on a mast.
 */
export const houseRoof = prop((m, front: number, back: number, d: number, seed: number = 1, kind: number = 0, tile: number = 0) => {
  const rnd = dice(seed);
  const w = (front + back) / 2;
  const h = 1.15 + d * 0.13;
  const mat = M.ceramic(blend(TILES[tile % TILES.length], 0x0c1412, rnd() * 0.25), { rough: 0.34, wear: 0.5 });
  const over = 0.62;
  slope(m, w, front, d / 2 + over, h + 0.18, mat, [0, h, 0], false);
  slope(m, w, back, d / 2 + over, h + 0.18, mat, [0, h, 0], true);
  // Undersides, so that nobody looks through it from the street below
  for (const s of [-1, 1]) {
    const e = s > 0 ? front : back;
    m.surface(1, 2, (u, v) => [(0.5 - u) * (w + (e - w) * v) * s, h - 0.12 - (h + 0.16) * (1 - Math.max(0, 1 - v) ** 1.5), s * v * (d / 2 + over - 0.04)], TIMBER);
    m.box(e, 0.15, 0.07, lacquer(0x5e1c16, 0.6), { at: [0, -0.2, s * (d / 2 + over - 0.02)], bevel: 0.02 });
    for (let i = 0; i < 4; i++) m.box(0.09, 0.12, 0.62, TIMBER, { at: [((i + 0.5) / 4 - 0.5) * e, -0.2, s * (d / 2 + over * 0.45)], rot: [s * 6, 0, 0], bevel: 0.012 });
  }
  m.box(w + 0.04, 0.2, 0.26, mat, { at: [0, h + 0.02, 0], bevel: 0.05 }).cyl(0.13, w + 0.04, mat, { at: [-w / 2 - 0.02, h + 0.24, 0], rot: AXIS.x, sides: 9 });
  if (kind === 1) {
    const z = d * 0.27;
    m.box(1.02, 1.02, d * 0.36, M.wood(0x6a4a30, { wear: 0.6 }), { at: [0, h - 1.1, z], bevel: 0.03 });
    m.box(0.56, 0.6, 0.04, M.glow(pick(PAPERS, rnd()), 0.9, 'lantern'), { at: [0, h - 0.86, z + d * 0.18], bevel: 0 });
    for (const x of [-0.29, 0, 0.29]) m.box(0.045, 0.66, 0.06, TIMBER, { at: [x, h - 0.89, z + d * 0.18 + 0.01], bevel: 0 });
    for (const y of [-0.89, -0.59, -0.27]) m.box(0.64, 0.05, 0.07, TIMBER, { at: [0, h + y, z + d * 0.18 + 0.01], bevel: 0 });
    for (const s of [-1, 1]) m.box(0.86, 0.07, d * 0.42, mat, { at: [s * 0.32, h + 0.02, z + 0.06], rot: [0, 0, s * -34], bevel: 0.02 });
  } else if (kind === 2) {
    const x = (rnd() - 0.5) * w * 0.4;
    m.box(0.62, 1.7, 0.5, M.stone(0x5a3a30, { rough: 0.85 }), { at: [x, h - 0.75, -d * 0.16], bevel: 0.02 }).box(0.76, 0.12, 0.64, STONE_DARK, { at: [x, h + 0.9, -d * 0.16], bevel: 0.03 });
    for (const s of [-1, 1]) m.lathe([[0.1, 0], [0.12, 0.04], [0.085, 0.32], [0.1, 0.36], [0.07, 0.36]], M.stone(0x7a4430), { at: [x + s * 0.16, h + 1.02, -d * 0.16], sides: 10 });
  } else if (kind === 3) {
    m.tube([[0, h, 0], [0, h + 2.4, 0]], 0.04, IRON, { sides: 6 }).tube([[0, h + 2.1, 0], [0, h + 2.3, 0.5]], 0.02, IRON, { sides: 5 });
    lantern(m, [0, h + 2.3, 0.48], 0.3, pick(PAPERS, rnd()), 0, { drop: 0.1 });
    m.lantern([0, h + 1.7, 0.5], 2.2, 8);
  }
});

/** A house on the far shore, seen from the hill: `w` by `d`, `floors` high, a light behind every window that is not asleep */
export const farHouse = prop((m, w: number = 5, floors: number = 2, seed: number = 1) => {
  const rnd = dice(seed);
  const d = 4.4;
  const h = floors * 2.9 + 0.5;
  const wall = pick([0x4a4034, 0x3a2a26, 0x34403e, 0x54483a, 0x2f3a44, 0x4c3a2c], rnd());
  m.box(w, h, d, M.stone(wall, { rough: 0.9 }), { bevel: 0.05 });
  const n = Math.max(2, Math.round(w / 1.5));
  for (let f = 0; f < floors; f++) {
    m.box(w + 0.12, 0.13, d + 0.12, TIMBER, { at: [0, f * 2.9 + 0.36, 0], bevel: 0.02 });
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * (w - 0.4);
      const y = f * 2.9 + 1.25;
      const lit = rnd() < 0.72;
      m.box(0.82, 1.3, 0.06, TIMBER, { at: [x, y - 0.06, d / 2 + 0.01], bevel: 0 });
      m.box(0.62, 1.12, 0.05, lit ? M.glow(pick(PAPERS, rnd()), 0.62 + rnd() * 0.4, 'lantern') : M.gloss(0x141c22, { rough: 0.2 }), { at: [x, y, d / 2 + 0.035], bevel: 0 });
      m.box(0.05, 1.12, 0.06, TIMBER, { at: [x, y, d / 2 + 0.05], bevel: 0 }).box(0.62, 0.05, 0.06, TIMBER, { at: [x, y + 0.6, d / 2 + 0.05], bevel: 0 });
    }
  }
  if (rnd() < 0.5) {
    const y = 2.9 * Math.min(1, floors - 1) + 0.42;
    m.box(w * 0.6, 0.1, 0.9, TIMBER, { at: [0, y, d / 2 + 0.42], bevel: 0.02 }).box(w * 0.6, 0.07, 0.07, lacquer(0x5e1c16), { at: [0, y + 0.92, d / 2 + 0.84], bevel: 0 });
    for (let i = 0; i <= 5; i++) m.box(0.05, 0.9, 0.05, lacquer(0x5e1c16), { at: [(i / 5 - 0.5) * w * 0.58, y + 0.05, d / 2 + 0.84], bevel: 0 });
  }
  const k = Math.floor(rnd() * 5);
  m.add(houseRoof(w + 0.7, w + 0.7, d, seed + 3, k === 0 ? 3 : k < 3 ? 2 : 0, Math.floor(rnd() * 6)), { at: [0, h + 0.18, 0] });
  // A lantern by the door
  const x = (rnd() - 0.5) * w * 0.7;
  m.tube([[x, 2.5, d / 2], [x, 2.62, d / 2 + 0.5]], 0.02, IRON, { sides: 4 });
  lantern(m, [x, 2.6, d / 2 + 0.5], 0.26, pick(PAPERS, rnd()), 0, { drop: 0.1, tassel: false });
  m.lantern([x, 2.2, d / 2 + 0.9], 2.6 + floors * 0.5, 10);
});

/** Cap of a round tower `r` wide: battlements that were never needed, a pointed roof over them, and a light in it */
export const towerCap = prop((m, r: number = 4.8, seed: number = 1) => {
  m.lathe([[r + 0.05, -0.9], [r + 0.3, -0.7], [r + 0.42, -0.3], [r + 0.42, 0], [r - 0.35, 0], [r - 0.35, -0.2]], STONE_PALE, { sides: 40, crease: 30 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 360;
    const [x, z] = [Math.sin(a * RAD) * (r + 0.06), Math.cos(a * RAD) * (r + 0.06)];
    m.box(1.15, 0.85, 0.6, STONE_PALE, { at: [x, 0, z], rot: [0, a, 0], bevel: 0.06 });
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const [x, z] = [Math.sin(a) * (r - 1), Math.cos(a) * (r - 1)];
    m.box(0.24, 2.7, 0.24, lacquer(0x5e1c16, 0.5), { at: [x, 0, z], rot: [0, (a / RAD), 0], bevel: 0.03 });
  }
  const tile = M.ceramic(0x23403e, { rough: 0.32, wear: 0.5 });
  const R = r + 0.55;
  m.surface(72, 12, (u, v) => {
    const a = u * Math.PI * 2;
    const q = Math.min(1, Math.max(0, 1 - v));
    const rr = 0.12 + (R - 0.12) * q ** 0.8 * (1 + 0.06 * Math.max(0, q - 0.86) * 7);
    const bump = Math.abs(Math.sin(u * 36 * Math.PI)) ** 0.6 * 0.07 * q;
    return [Math.sin(a) * rr, 2.62 + (1 - q) ** 1.5 * r * 1.02 + bump + (q > 0.86 ? ((q - 0.86) / 0.14) ** 2 * 0.24 : 0), Math.cos(a) * rr];
  }, tile, { closeU: true });
  m.surface(36, 1, (u, v) => [Math.sin(-u * Math.PI * 2) * (0.1 + (R - 0.15) * (1 - v)), 2.55 + v * r * 0.7, Math.cos(u * Math.PI * 2) * (0.1 + (R - 0.15) * (1 - v))], TIMBER, { closeU: true });
  const top = 2.62 + r * 1.02;
  m.lathe([[0.16, -0.2], [0.24, 0], [0.12, 0.16], [0.28, 0.42], [0.12, 0.7], [0.04, 0.8], [0.02, 1.9], [0, 1.95]], BRIGHT, { at: [0, top, 0], sides: 14 });
  lantern(m, [0, 2.7, 0], 0.95, pick(PAPERS, dice(seed)()), 2, { drop: 0.1, power: 1 });
  m.lantern([0, 1.4, 0], 7, 20);
});

/** What stands on the lake side of the wall round the water, bay by bay */
export const QUAY_KINDS = 6;

/**
 * Wall of the far shore as seen from the hill, `w` wide, from 3 m under y = 0 up to 8 m. `kind`: 0 a boathouse with its
 * doors shut, 1 one that stands open, 2 bricked up, 3 a window somebody lives behind, 4 a drain, 5 a landing with steps.
 */
export const quayWall = prop((m, w: number, kind: number = 0, seed: number = 0) => {
  const rnd = dice(seed * 13 + kind);
  const wet = M.stone(0x2e342a, { rough: 0.55 });
  const brick = M.stone(blend(0x5a4c40, 0x4a4a48, rnd()), { rough: 0.85 });
  const [half, spring] = [Math.min(2, w * 0.31), kind === 3 ? 3.6 : 2.6];
  const top = spring + half;
  m.box(w + 0.12, 11.1, 0.3, brick, { at: [0, -3, -0.12], bevel: 0 });
  m.box(w + 0.16, 1.9, 0.5, wet, { at: [0, -3.4, 0.2], bevel: 0.06 });
  m.box(w + 0.16, 0.22, 0.62, STONE_DARK, { at: [0, -1.5, 0.16], bevel: 0.05 });
  m.box(w + 0.16, 0.3, 0.42, STONE, { at: [0, 6.7, 0.14], bevel: 0.05 });
  m.box(w + 0.16, 0.24, 0.72, STONE_PALE, { at: [0, 7.8, 0.1], bevel: 0.05 });
  for (let i = 0, n = Math.round(w / 0.8); i < n; i++) m.box(0.26, 0.42, 0.3, STONE_DARK, { at: [((i + 0.5) / n - 0.5) * w, 7.4, 0.2], bevel: 0.03 });
  // A buttress where two bays meet
  m.box(0.86, 8.2, 0.5, STONE, { at: [-w / 2, -1.5, 0.2], bevel: 0.07 });
  m.box(1.06, 0.3, 0.68, STONE_PALE, { at: [-w / 2, 6.66, 0.2], bevel: 0.05 });
  // The arch
  const low = kind === 3 ? 1.6 : -1.5;
  const hole: V2[] = [[-half, low], [half, low]];
  for (let i = 0; i <= 12; i++) hole.push([Math.cos((i / 12) * Math.PI) * half, spring + Math.sin((i / 12) * Math.PI) * half]);
  const back = kind === 2 ? M.stone(0x6a4a3a, { rough: 0.9 }) : kind === 3 ? M.glow(0xffa850, 0.42) : M.paint(0x07090c, { rough: 0.95 });
  m.plate(hole, 0.05, back, { at: [0, 0, 0.05], bevel: 0 });
  for (const x of [-half - 0.14, half + 0.14]) for (let y = low, i = 0; y < spring - 0.1; y += 0.62, i++) m.box(i % 2 ? 0.44 : 0.6, 0.58, 0.24, i % 3 ? STONE : STONE_PALE, { at: [x, y, 0.16], bevel: 0.04 });
  const stones = 9;
  for (let i = 0; i < stones; i++) {
    const a = ((i + 0.5) / stones) * Math.PI;
    const key = i === (stones - 1) / 2;
    m.box((Math.PI * (half + 0.2)) / stones - 0.03, key ? 0.72 : 0.5, key ? 0.34 : 0.26, key ? STONE_PALE : i % 2 ? STONE : STONE_DARK, {
      at: [Math.cos(a) * (half + 0.2), spring + Math.sin(a) * (half + 0.2), 0.17], rot: [0, 0, a / RAD - 90], mid: true, bevel: 0.04,
    });
  }
  if (kind === 0 || kind === 1) {
    // Two doors of planks, or one of them and the dark behind it
    const paint = M.wood(pick([0x24443f, 0x6a2a20, 0x4a3a28, 0x24374c], rnd()), { wear: 0.6 });
    for (const s of kind ? [1] : [-1, 1]) {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const x = s * ((i + 0.5) / n) * (half - 0.06);
        const h = spring + Math.sqrt(Math.max(0, half * half - x * x)) - 0.1 + 1.3;
        m.box(half / n - 0.03, h, 0.07, paint, { at: [x, -1.3, 0.14], bevel: 0.01 });
      }
      for (const y of [-0.4, 1.9]) m.box(half - 0.1, 0.16, 0.05, IRON, { at: [s * half * 0.5, y, 0.2], bevel: 0.01 });
    }
    m.tube([[-half - 0.5, 0.2, 0.34], [half + 0.5, 0.2, 0.34]], 0.03, IRON, { sides: 6 });
  } else if (kind === 2) {
    for (let y = -1.2; y < top - 0.4; y += 0.5) m.box(Math.max(0.6, 2 * Math.sqrt(Math.max(0, half * half - Math.max(0, y + 0.25 - spring) ** 2)) - 0.1), 0.045, 0.02, STONE_DARK, { at: [(rnd() - 0.5) * 0.1, y, 0.1], bevel: 0 });
    m.lathe([[0.2, -0.03], [0.26, 0], [0.2, 0.03]], IRON, { at: [0, 0.4, 0.3], rot: AXIS.z, sides: 14 });
  } else if (kind === 3) {
    for (const x of [-half * 0.5, 0, half * 0.5]) m.box(0.07, top - low, 0.06, TIMBER, { at: [x, low, 0.12], bevel: 0.01 });
    for (const y of [low, spring - 0.4, spring + half * 0.45]) m.box(half * 2, 0.08, 0.07, TIMBER, { at: [0, y, 0.12], bevel: 0.01 });
    m.box(half * 2 + 0.7, 0.16, 0.56, STONE_PALE, { at: [0, low - 0.16, 0.3], bevel: 0.04 });
    m.box(half * 1.5, 0.34, 0.34, TIMBER, { at: [0, low, 0.4], bevel: 0.03 });
    for (let i = 0; i < 6; i++) m.ball(0.17 + rnd() * 0.1, M.leaf(pick([0x3c5630, 0x4a6a34, 0x8a3a28], rnd())), { at: [(i / 5 - 0.5) * half * 1.3, low + 0.42, 0.42], sides: 7 });
  } else if (kind === 4) {
    for (let i = 0; i < 7; i++) m.tube([[(i / 6 - 0.5) * half * 1.8, -1.6, 0.2], [(i / 6 - 0.5) * half * 1.8, spring + half * 0.7, 0.2]], 0.045, IRON, { sides: 6 });
    for (const y of [-0.4, spring]) m.box(half * 2, 0.09, 0.08, IRON, { at: [0, y, 0.2], bevel: 0.01 });
  } else {
    for (let i = 0; i < 6; i++) m.box(half * 1.9, 0.24, 1.9 - i * 0.28, i % 2 ? STONE : STONE_DARK, { at: [0, -2.8 + i * 0.24, 0.9 - i * 0.14], bevel: 0.03 });
    for (const s of [-1, 1]) m.tube([[s * half * 0.9, -1.4, 0.4], [s * half * 0.9, -0.3, 0.4], [s * half * 0.9, -1.3, 1.6], [s * half * 0.9, -2.8, 1.7]], 0.035, IRON, { sides: 6 });
  }
  // Green things that came down over the edge
  for (let i = 0, n = Math.floor(rnd() * 4); i < n; i++) {
    const len = 1 + rnd() * 3;
    m.sheet(0.5 + rnd() * 0.9, len, M.leaf(pick([0x2f4a2a, 0x3c5630, 0x284026], rnd())), { at: [(rnd() - 0.5) * w * 0.9, 7.9 - len, 0.5] });
  }
});

/**
 * One bay of an aqueduct viaduct, `l` metres along Z and `w` across: a slim stone deck on airy segmental arches,
 * walked on at y = 0, with twin side piers reaching `pierL` and `pierR` metres below the deck at its near end.
 */
export const aqueductBay = prop((m, l: number, w: number, pierL: number, pierR: number = pierL, seed: number = 1) => {
  const rnd = dice(seed);
  const minPier = Math.min(pierL, pierR);
  // Shallow graceful segmental arch keeping generous headroom underneath (crown 0.55 m below deck, springer 1.65 m below)
  const deckLow = -0.45;
  const rise = Math.min(1.15, Math.max(0.75, minPier * 0.22));
  const springY = deckLow - rise - 0.12;
  const half = Math.max(1.6, l / 2 - 0.85);
  const arch: V2[] = [[-l / 2, deckLow], [l / 2, deckLow], [l / 2, springY]];
  arch.push([half, springY]);
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    arch.push([Math.cos(a) * half, springY + Math.sin(a) * rise]);
  }
  arch.push([-half, springY], [-l / 2, springY]);
  for (const s of [-1, 1]) {
    // Spandrel face and side cornice
    m.plate(arch, 0.55, STONE_PALE, { at: [s * (w / 2 - 0.28) - 0.275, 0, 0], rot: [0, 90, 0], bevel: 0.04 });
    m.box(0.32, 0.34, l + 0.06, STONE, { at: [s * (w / 2 + 0.04), deckLow - 0.04, 0], bevel: 0.04 });
    // Low stone bridge parapet along both edges of the deck
    m.box(0.42, 0.68, l + 0.04, STONE_PALE, { at: [s * (w / 2 - 0.21), 0, 0], bevel: 0.03 });
    m.box(0.54, 0.14, l + 0.06, STONE, { at: [s * (w / 2 - 0.21), 0.66, 0], bevel: 0.03 });
    // Voussoirs following the segmental arch
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI;
      m.box(0.12, 0.56, 0.54, i % 2 ? STONE : STONE_DARK, {
        at: [s * (w / 2 + 0.04), springY + Math.sin(a) * (rise + 0.2), Math.cos(a) * (half + 0.2)],
        rot: [90 - a / RAD, 0, 0],
        mid: true,
        bevel: 0.03,
      });
    }
  }
  // Underside vault soffit
  m.surface(1, 12, (u, v) => {
    const a = v * Math.PI;
    return [(u - 0.5) * (w - 0.5), springY + Math.sin(a) * rise, Math.cos(a) * half];
  }, STONE_DARK, { leaf: true });
  // Twin side piers at the near end (-l/2), each reaching solidly into the ground beneath it, with a transverse arch between them
  const pierX = w / 2 - 1.0;
  for (const [s, depth] of [[-1, pierL], [1, pierR]] as const) {
    if (depth <= 0.6) continue;
    const h = Math.max(0.8, depth + springY);
    m.box(1.9, h + 0.4, 1.7, STONE_PALE, { at: [s * pierX, -depth, -l / 2], bevel: 0.06 });
    m.box(2.25, 0.34, 2.05, STONE, { at: [s * pierX, springY - 0.18, -l / 2], bevel: 0.05 });
    m.box(2.35, Math.min(2.0, h * 0.35 + 0.5), 2.15, STONE_DARK, { at: [s * pierX, -depth, -l / 2], bevel: 0.1 });
    if (depth > 6) m.box(2.05, Math.min(4.5, h * 0.5), 1.85, M.stone(0x2e342a, { rough: 0.6 }), { at: [s * pierX, -depth, -l / 2], bevel: 0.08 });
  }
  // Transverse tie beam / arch joining the two side piers high up so the middle stays wide open
  if (pierL > 0.6 && pierR > 0.6) {
    m.box(w - 2.2, 0.72, 1.4, STONE, { at: [0, springY - 0.22, -l / 2], bevel: 0.05 });
  }
  // Hanging ivy wisps along the side cornices
  for (let i = 0; i < 2; i++) {
    const s = rnd() < 0.5 ? -1 : 1;
    const z = (rnd() - 0.5) * l * 0.7;
    const len = 0.7 + rnd() * 1.1;
    m.sheet(0.45 + rnd() * 0.5, len, M.leaf(pick([0x2f4a2a, 0x3c5630, 0x284026], rnd())), { at: [s * (w / 2 + 0.18), deckLow - len * 0.5 + 0.15, z], rot: [0, 90, 0] });
  }
  // Solid walkable bridge deck at y = [-0.36, 0] and stone parapets along both edges so players and enemies stay on the deck
  m.solid(w - 0.4, 0.36, l + 0.12, [0, -0.36, 0]);
  for (const s of [-1, 1]) m.solid(0.54, 0.85, l + 0.04, [s * (w / 2 - 0.21), 0, 0]);
});

/**
 * The great lantern on the square: four legs of iron, a stair round a brass pipe, and nine metres of paper and frame as
 * high as a house. Foot at y = 0, front towards +Z.
 */
export const greatLantern = prop((m, lit: boolean = false) => {
  const red = lacquer(0x5e1c16, 0.5);
  const legs = 6;
  for (const s of [0, 1, 2, 3]) {
    const a = (45 + s * 90) * RAD;
    const [x, z] = [Math.sin(a) * 2.3, Math.cos(a) * 2.3];
    m.box(0.7, 0.3, 0.7, STONE_DARK, { at: [x, 0, z], bevel: 0.05 });
    strut(m, [x, 0.2, z], [x * 0.66, legs, z * 0.66], 0.3, red);
    const b = a + Math.PI / 2;
    const [x1, z1] = [Math.sin(b) * 2.3, Math.cos(b) * 2.3];
    for (const [y, k] of [[1.7, 0.905], [3.8, 0.785]] as const) strut(m, [x * k, y, z * k], [x1 * k, y, z1 * k], 0.13, IRON);
    strut(m, [x * 0.99, 0.4, z * 0.99], [x1 * 0.785, 3.8, z1 * 0.785], 0.07, IRON);
    strut(m, [x1 * 0.99, 0.4, z1 * 0.99], [x * 0.785, 3.8, z * 0.785], 0.07, IRON);
  }
  m.cyl(0.24, legs, BRASS, { sides: 14 });
  helix(m, 0.72, 0.035, 3, legs - 0.4, IRON, { at: [0, 0.2, 0] });
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * 3 * Math.PI * 2;
    m.box(0.66, 0.04, 0.26, IRON, { at: [Math.cos(a) * 0.5, 0.2 + (i / 30) * (legs - 0.4), Math.sin(a) * 0.5], rot: [0, -a / RAD, 0], bevel: 0 });
  }
  // Gallery
  m.lathe([[0.3, 0], [2.3, 0], [2.36, 0.08], [2.3, 0.2], [0.3, 0.2]], TIMBER, { at: [0, legs, 0], sides: 24 });
  ring(m, 2.25, 0.035, BRIGHT, { at: [0, legs + 1.1, 0], sides: 30 });
  for (let i = 0; i < 16; i++) m.tube([[Math.sin((i / 8) * Math.PI) * 2.25, legs + 0.2, Math.cos((i / 8) * Math.PI) * 2.25], [Math.sin((i / 8) * Math.PI) * 2.25, legs + 1.1, Math.cos((i / 8) * Math.PI) * 2.25]], 0.02, IRON, { sides: 5 });
  // The lantern itself: ribs outside, paper inside
  const y0 = legs + 0.5;
  const H = 7.4;
  const at = (u: number): number => 0.95 + Math.sin(Math.min(1, Math.max(0, u)) * Math.PI) ** 0.62 * 1.15;
  const profile: V2[] = [];
  const n = 22;
  for (let i = 0; i <= n; i++) profile.push([at(i / n) * (i % 2 ? 1.012 : 0.975), y0 + (i / n) * H]);
  m.lathe(profile, lit ? M.glow(0xffb45a, 2.1, 'battery') : M.paper(0xb89a68, { glow: 0, rough: 0.8 }), { sides: 28, crease: 24 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    m.tube(Array.from({ length: 11 }, (_, k): V3 => [Math.sin(a) * (at(k / 10) + 0.05), y0 + (k / 10) * H, Math.cos(a) * (at(k / 10) + 0.05)]), 0.03, TIMBER, { sides: 4, segments: 14 });
  }
  for (const u of [0.02, 0.33, 0.67, 0.98]) ring(m, at(u) + 0.07, 0.05, BRASS, { at: [0, y0 + u * H, 0], sides: 30 });
  const cap = y0 + H;
  m.lathe([[1.9, 0], [1.94, 0.06], [1.5, 0.32], [0.9, 0.62], [0.42, 1.06], [0.3, 1.5], [0, 1.52]], M.ceramic(0x23403e, { rough: 0.3, wear: 0.4 }), { at: [0, cap, 0], sides: 28 });
  boltRing(m, [0, cap + 0.02, 0], 1.7, 20, 0.05, 'y');
  m.lathe([[0.18, 0], [0.3, 0.2], [0.18, 0.44], [0.06, 0.56], [0.03, 1.7], [0, 1.72]], BRIGHT, { at: [0, cap + 1.45, 0], sides: 14 });
  knob(m, 0.16, BRIGHT, [0, y0 - 0.14, 0], 12);
});

export const samples = (): Samples => ({
  roofs: { width: 14, build: (s) => void [0, 1, 2, 3].forEach((k) => s.put(houseRoof(3.4, 3, 4.5, k + 1, k, k), -5.1 + k * 3.3, 0, 0, { y: 2.4 })) },
  'far house': farHouse(5, 2, 2),
  'far house, tall': farHouse(6, 3, 5),
  'tower cap': { width: 13, build: (s) => void s.put(towerCap(4.8), 0, 0, 0, { y: 1.4 }) },
  aqueduct: { width: 12, build: (s) => void s.put(aqueductBay(8, 5, 9, 9, 1), 0, 0, 60, { y: 9 }).put(aqueductBay(8, 5, 9, 9, 2), 8 * Math.sin(60 * RAD), 8 * Math.cos(60 * RAD), 60, { y: 9 }) },
  'quay walls': { width: 40, build: (s) => void [0, 1, 2, 3, 4, 5].forEach((k) => s.put(quayWall(6.4, k, 1), (k - 2.5) * 6.4, 0, 0, { y: 3 })) },
  'great lantern': { width: 10, build: (s) => void s.put(greatLantern(false), 0, 0) },
  'great lantern, lit': { width: 10, build: (s) => void s.put(greatLantern(true), 0, 0) },
});

