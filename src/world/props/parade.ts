import type { Spot } from '../stage/stage';
import { type Matter, M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, scuff, text } from '../stage/prints';
import { dice } from './industryKit';
import type { AirBody } from '../balloons';
import type { Samples } from './library';

/**
 * The parade of the last Saturday: balloons as large as a tram, sewn from bed sheets in the back room of the tailor's,
 * six people to a rope. They were tied to the roofs when everybody went to bed, and somebody has kept them pumped up.
 *
 * Each one is built round the point where it is tied, `up` metres below its middle, so that it can swing on its rope.
 */

type V2 = [number, number];
const TAU = Math.PI * 2;
const ROPE = M.cloth(0xb09a70);
const WOOD = M.wood(0x7a5630, { wear: 0.5 });
const THREAD = M.cloth(0xe8dcc0);
const INK = M.gloss(0x14161a, { rough: 0.16 });
const WHITE = M.gloss(0xe8e4d8, { rough: 0.3 });

/** Sheets under pressure. A little of the light of the street comes through them */
const skin = (color: number, glow = 0.12): Matter => M.plastic(color, { rough: 0.44, wear: 0.12, glow });

const pow = (x: number, e: number): number => Math.sign(x) * Math.pow(Math.abs(x), e);

interface Puff {
  /** Strips of cloth it is sewn from */
  g?: number;
  /** How deep the seams pull in, as a share of the radius */
  d?: number;
  /** 1 is an egg, 0.5 a cushion */
  sq?: number;
  /** Where the strips meet */
  axis?: 'x' | 'y' | 'z';
  rot?: V3;
  fine?: number;
}

/** A blown up shape of `g` strips: it bulges between the seams */
function puff(m: Model, mat: Matter, at: V3, [rx, ry, rz]: V3, o: Puff = {}): void {
  const { g = 10, d = 0.075, sq = 1, axis = 'x', fine = 16 } = o;
  m.surface(g * 5, fine, (u, v) => {
    const th = u * TAU;
    const ph = v * Math.PI;
    const s = pow(Math.sin(ph), sq);
    const k = 1 - d * (1 - Math.pow(Math.abs(Math.sin((g * th) / 2)), 0.55)) * Math.sqrt(Math.max(0, Math.sin(ph)));
    const [a, b, c] = [pow(Math.cos(ph), sq), s * pow(Math.cos(th), sq) * k, s * pow(Math.sin(th), sq) * k];
    return axis === 'y' ? [b * rx, a * ry, c * rz] : axis === 'x' ? [a * rx, c * ry, b * rz] : [c * rx, b * ry, a * rz];
  }, mat, { at, rot: o.rot, closeU: true });
}

/** A blown up sausage through points, thinner where the seams are */
function sausage(m: Model, mat: Matter, pts: V3[], r: number, r2 = r): void {
  m.tube(pts, r, mat, { sides: 14, segments: pts.length * 6, r2 });
  puff(m, mat, pts[0], [r, r, r], { g: 8, fine: 8 });
  puff(m, mat, pts[pts.length - 1], [r2, r2, r2], { g: 8, fine: 8 });
}

/** A patch sewn on by somebody with three fingers: a square of another cloth and big stitches. Faces +Z before `rot` */
function mend(m: Model, at: V3, rot: V3, color: number, s = 0.8): void {
  const p = m.random() * 0.2;
  m.plate([[-s / 2, -s / 2 + p * 0.3], [s / 2, -s / 2], [s / 2 - p * 0.4, s / 2], [-s / 2 + p * 0.3, s / 2 - p * 0.2]], 0.05, M.cloth(color), { at, rot, bevel: 0.02 });
}

/** The ropes: from where it is held to the knot at the origin, and the loose ones with a grip that nobody holds any more */
function ropes(m: Model, held: readonly V3[], loose: readonly V3[], low: number): void {
  for (const p of held) m.tube([p, [p[0] * 0.5, p[1] * 0.48, p[2] * 0.5], [0, 0.1, 0]], 0.028, ROPE, { sides: 5, segments: 10 });
  m.tube([[0, 0.5, 0], [0, 0, 0]], 0.07, ROPE, { sides: 7, segments: 2 });
  for (const [i, p] of loose.entries()) {
    const end = low + (i % 3) * 0.5;
    m.tube([p, [p[0] + 0.1, (p[1] + end) / 2, p[2] + 0.12], [p[0] + (i % 2 ? 0.2 : -0.16), end, p[2]]], 0.02, ROPE, { sides: 4, segments: 8 });
    m.cyl(0.035, 0.44, WOOD, { at: [p[0] + (i % 2 ? 0.2 : -0.16) - 0.22, end - 0.02, p[2]], rot: [0, 0, -90], sides: 8 });
  }
}

/** A closed eye with lashes, or an open one that looks a little past you */
function eye(m: Model, at: V3, yaw: number, r: number, open: boolean): void {
  const a = (yaw * Math.PI) / 180;
  const p = (x: number, y: number, z = 0): V3 => [at[0] + Math.cos(a) * x + Math.sin(a) * z, at[1] + y, at[2] - Math.sin(a) * x + Math.cos(a) * z];
  if (open) {
    puff(m, WHITE, at, [r, r * 1.15, r * 0.4], { g: 6, d: 0.02, axis: 'z', rot: [0, yaw, 0], fine: 10 });
    puff(m, INK, p(r * 0.16, -r * 0.1, r * 0.3), [r * 0.55, r * 0.6, r * 0.24], { g: 6, d: 0, axis: 'z', rot: [0, yaw, 0], fine: 8 });
    puff(m, WHITE, p(r * 0.34, r * 0.2, r * 0.5), [r * 0.16, r * 0.16, r * 0.1], { g: 5, d: 0, axis: 'z', rot: [0, yaw, 0], fine: 6 });
  } else {
    m.tube([p(-r, 0.1 * r), p(-r * 0.5, -r * 0.34, 0.06), p(r * 0.5, -r * 0.34, 0.06), p(r, 0.1 * r)], r * 0.1, INK, { sides: 6, segments: 12 });
    for (const x of [-0.6, 0, 0.6]) m.tube([p(x * r, -r * 0.32, 0.05), p(x * r * 1.25, -r * 0.66, 0.12)], r * 0.06, INK, { sides: 5, segments: 2 });
  }
}

/** Number one: a duck, 11 m, bow tie. Looks along +X */
export const bigDuck = prop((m, up: number = 6) => {
  const y = skin(0xe2b02c, 0.16);
  const deep = skin(0xc88a1c, 0.12);
  puff(m, y, [-0.4, up, 0], [4.5, 2.6, 2.9], { g: 16, sq: 0.92, fine: 22 });
  puff(m, y, [-4.3, up + 1.5, 0], [1.5, 0.9, 1.1], { g: 8, rot: [0, 0, 128] });
  puff(m, y, [3, up + 3.9, 0], [2.1, 2.05, 2.05], { g: 12, axis: 'y', fine: 18 });
  for (const s of [-1, 1]) {
    puff(m, deep, [-0.9, up + 0.5, s * 2.7], [2.6, 1.5, 0.7], { g: 8, rot: [s * 14, s * 6, -10] });
    puff(m, deep, [-2.7, up + 0.9, s * 2.8], [1.3, 0.7, 0.4], { g: 6, rot: [s * 14, s * 10, -26], fine: 10 });
    eye(m, [3.85, up + 4.6, s * 1.52], s > 0 ? 24 : 156, 0.44, true);
  }
  // Beak, a little open
  puff(m, skin(0xd8622a, 0.14), [5.15, up + 3.75, 0], [1.4, 0.34, 1.05], { g: 8, rot: [0, 0, 8] });
  puff(m, skin(0xb84a22, 0.12), [4.95, up + 3.3, 0], [1.1, 0.26, 0.8], { g: 8, rot: [0, 0, -10] });
  // Bow tie: Mrs Dell insisted
  const tie = skin(0x9a2c34, 0.14);
  for (const s of [-1, 1]) puff(m, tie, [4, up + 1.75, s * 0.85], [0.42, 0.55, 0.85], { g: 8, axis: 'z', rot: [s * 8, 0, 0] });
  puff(m, tie, [4.15, up + 1.75, 0], [0.4, 0.34, 0.32], { g: 6, fine: 8 });
  mend(m, [-1.6, up + 2.55, 0.9], [-68, -8, 0], 0x4a6a8a, 1.1);
  mend(m, [1.3, up + 1.1, 2.55], [-24, 14, 8], 0x8a4a5a, 0.9);
  mend(m, [0.4, up + 1.25, -2.5], [-26, 176, -6], 0x5a7a5a, 1);
  ropes(m, [[-2.6, up - 2.1, 1], [-2.6, up - 2.1, -1], [2.2, up - 2.1, 0.9], [2.2, up - 2.1, -0.9]], [[-3.6, up - 1.3, 1.8], [3.4, up - 1, -1.6], [3.3, up - 1.1, 1.7], [-3.4, up - 1.3, -1.9]], up - 5.4);
});

/** Number two: a tin cat, 12 m, asleep. So that the real one would see it from wherever it is. Looks along +X */
export const bigCat = prop((m, up: number = 7) => {
  const tin = skin(0x71828c, 0.05);
  const dark = skin(0x34424c, 0.03);
  const rose = skin(0xc87a7a, 0.14);
  puff(m, tin, [-0.4, up, 0], [4.8, 2.4, 2.8], { g: 16, sq: 0.84, fine: 22 });
  puff(m, tin, [-2.6, up + 0.1, 0], [2.6, 2.6, 3.05], { g: 14, sq: 0.95, axis: 'y', fine: 18 });
  puff(m, tin, [4.3, up + 1.4, 0], [1.9, 1.8, 2.25], { g: 12, axis: 'y', sq: 0.94, fine: 18 });
  puff(m, WHITE, [5.8, up + 0.9, 0], [0.75, 0.62, 1], { g: 8 });
  puff(m, rose, [6.5, up + 1.24, 0], [0.24, 0.2, 0.3], { g: 6, fine: 8 });
  for (const s of [-1, 1]) {
    // Ears, one of them folded
    m.surface(20, 8, (u, v) => { const a = u * TAU; const q = Math.pow(1 - v, 0.7); return [Math.cos(a) * 0.34 * q, v * 1.5, Math.sin(a) * 0.85 * q]; }, tin, { at: [3.9, up + 2.75, s * 1.3], rot: [s * 16, 0, s > 0 ? -34 : 6], closeU: true });
    m.surface(4, 6, (u, v) => [0.33 * Math.pow(1 - v, 0.7) + 0.02, v * 1.15, (u - 0.5) * 0.9 * (1 - v)], rose, { at: [3.95, up + 2.85, s * 1.3], rot: [s * 16, 0, s > 0 ? -34 : 6], leaf: true });
    eye(m, [5.75, up + 1.85, s * 1.22], s > 0 ? 58 : 122, 0.5, false);
    puff(m, tin, [3.5, up - 1.9, s * 1.3], [1.6, 0.65, 0.8], { g: 8 });
    for (let k = 0; k < 3; k++) m.tube([[6, up + 0.95 - k * 0.12, s * 0.8], [6.3, up + 1.1 - k * 0.26, s * 2], [6, up + 1 - k * 0.42, s * 3.1]], 0.03, INK, { sides: 5, segments: 10 });
  }
  // Stripes, and the row of rivets Oona's has
  for (const [x, q, h] of [[-4.2, 2.75, 2.35], [-3, 3.1, 2.68], [-1.8, 3.02, 2.62], [-0.4, 2.62, 2.4], [0.9, 2.56, 2.36]] as const) m.tube(Array.from({ length: 11 }, (_, i): V3 => { const a = -0.95 + (i / 10) * 1.9; return [x, up + Math.cos(a) * h, Math.sin(a) * q]; }), 0.2, dark, { sides: 8, segments: 24 });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) puff(m, dark, [-3.6 + i * 0.95, up - 0.2, s * (2.78 - Math.abs(i - 2) * 0.02)], [0.14, 0.14, 0.12], { g: 5, d: 0, fine: 6 });
  sausage(m, tin, [[-5, up - 0.9, 0.6], [-5.9, up - 1.1, 1.6], [-5.4, up - 1.3, 3], [-3.6, up - 1.4, 3.6], [-1.6, up - 1.4, 3.5]], 0.6, 0.42);
  mend(m, [-0.4, up + 1.9, 1.95], [-46, 0, 4], 0xa8843a, 1.1);
  mend(m, [-2.4, up + 1.5, -2.5], [-34, 180, 10], 0x7a3a34, 1);
  ropes(m, [[-3, up - 2.3, 1.2], [-3, up - 2.3, -1.2], [2.4, up - 2.1, 1.1], [2.4, up - 2.1, -1.1]], [[-4.2, up - 1.8, -1.6], [4.3, up - 0.5, 1.5], [4.4, up - 0.5, -1.5], [0.2, up - 2.3, -1.9]], up - 5.2);
});

/** Number three: the horse from the film, front half, 7 m. Looks along +X, and what is behind it is a flat round end */
export const bigHorse = prop((m, up: number = 6) => {
  const bay = skin(0x9a5a34, 0.12);
  const mane = skin(0x3a2420, 0.05);
  const cream = skin(0xd8c8a4, 0.12);
  // Half a horse: the barrel ends in a flat disc
  m.surface(70, 14, (u, v) => {
    const th = u * TAU;
    const k = 1 - 0.07 * (1 - Math.pow(Math.abs(Math.sin(7 * th)), 0.55));
    const ph = 0.16 + v * (Math.PI / 2 - 0.16);
    const [a, s] = [Math.sin(Math.PI / 2 - ph) * 2.8, Math.sin(ph)];
    return [a - 1.4, Math.sin(th) * 1.75 * s * k, Math.cos(th) * 1.6 * s * k];
  }, bay, { at: [0, up, 0], closeU: true });
  puff(m, bay, [0.9, up + 0.2, 0], [1.4, 1.8, 1.5], { g: 12 });
  m.lathe([[0, 0], [1.72, 0], [1.66, 0.06], [0, 0.1]], cream, { at: [-1.38, up, 0], rot: [0, 0, 90], sides: 36 });
  m.print(tag(0), 2, 1, { at: [-1.5, up + 0.1, 0], rot: [0, -90, 0] });
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; m.tube([[-1.52, up + Math.sin(a) * 1.5, Math.cos(a) * 1.4], [-1.44, up + Math.sin(a + 0.08) * 1.74, Math.cos(a + 0.08) * 1.6]], 0.03, THREAD, { sides: 4, segments: 1 }); }
  sausage(m, bay, [[1.1, up + 0.9, 0], [2, up + 2.3, 0], [2.7, up + 3.5, 0]], 1.05, 0.8);
  puff(m, bay, [3.5, up + 3.75, 0], [1.6, 0.8, 0.78], { g: 10, rot: [0, 0, -28] });
  puff(m, cream, [4.5, up + 3.2, 0], [0.72, 0.62, 0.66], { g: 8, rot: [0, 0, -28] });
  for (const s of [-1, 1]) {
    eye(m, [3.4, up + 4.15, s * 0.72], s > 0 ? 6 : 174, 0.3, true);
    puff(m, bay, [2.6, up + 4.8, s * 0.42], [0.22, 0.62, 0.3], { g: 6, axis: 'y', rot: [s * 14, 0, 10], fine: 8 });
    puff(m, INK, [5, up + 3.2, s * 0.32], [0.1, 0.12, 0.1], { g: 5, d: 0, fine: 6 });
    // Front legs, galloping
    const f = s > 0 ? 1 : 0.55;
    sausage(m, bay, [[1.3, up - 1, s * 0.8], [2.2 + f * 0.7, up - 1.7 + f * 0.4, s * 0.9], [2 + f * 1.4, up - 3 + f * 0.5, s * 0.9]], 0.56, 0.36);
    puff(m, INK, [2.1 + f * 1.4, up - 3.3 + f * 0.5, s * 0.9], [0.42, 0.34, 0.4], { g: 8 });
  }
  for (let i = 0; i < 8; i++) puff(m, mane, [2.5 - i * 0.22, up + 5 - i * 0.52, (i % 2 ? 1 : -1) * 0.12], [0.62, 0.46, 0.42], { g: 7, rot: [0, 0, 40 + i * 5], fine: 8 });
  // Reins of ribbon
  for (const s of [-1, 1]) m.tube([[4.2, up + 3.3, s * 0.6], [2.6, up + 2.4, s * 1], [0.8, up + 1.9, s * 0.7]], 0.06, skin(0x9a2c34), { sides: 6, segments: 12 });
  mend(m, [0.8, up + 1.3, 1.3], [-46, 0, 0], 0x4a6a8a, 0.8);
  ropes(m, [[-0.9, up - 1.6, 0.6], [-0.9, up - 1.6, -0.6], [1.6, up - 1.3, 0]], [[4.4, up + 2.7, 0.3], [2.6, up + 2.6, -0.8]], up - 4.6);
});

/** Number four: the moon in a night cap, 6 m. It got away, and is now up where moons belong. The knot is at the end of the rope */
export const bigMoon = prop((m, up: number = 9) => {
  const pale = skin(0xe8d8a0, 0.42);
  m.surface(40, 34, (u, v) => {
    const a = -0.62 * Math.PI + v * 1.24 * Math.PI + Math.PI;
    const th = u * TAU;
    const q = 1.35 * Math.pow(Math.max(0, Math.sin(v * Math.PI)), 0.7) * (1 - 0.06 * (1 - Math.pow(Math.abs(Math.sin(5 * th)), 0.55)));
    const r = 2.3 - Math.cos(th) * q * 0.9;
    return [Math.cos(a) * r + 0.6, up + Math.sin(a) * r, Math.sin(th) * q * 0.9];
  }, pale, { closeU: true });
  // The face is on the inside of the curve, and looks pleased with itself
  for (const s of [-1, 1]) {
    eye(m, [-0.62, up + 0.62, s * 0.62], s > 0 ? 46 : 134, 0.26, false);
    puff(m, skin(0xd88a7a, 0.3), [-0.62, up - 0.12, s * 0.78], [0.2, 0.2, 0.2], { g: 6, fine: 8 });
  }
  puff(m, pale, [-0.2, up + 0.16, 0], [0.5, 0.3, 0.3], { g: 7 });
  m.tube([[-0.72, up - 0.42, 0.5], [-0.42, up - 0.6, 0], [-0.72, up - 0.42, -0.5]], 0.05, INK, { sides: 6, segments: 10 });
  // Night cap
  const cap = skin(0x3a5a8a, 0.14);
  sausage(m, cap, [[-0.4, up + 2.35, 0], [-1.4, up + 3.2, 0], [-2.9, up + 3, 0], [-3.6, up + 1.8, 0]], 0.95, 0.3);
  m.tube(Array.from({ length: 12 }, (_, i): V3 => { const a = (i / 12) * TAU; return [-0.05 + Math.cos(a) * 0.62, up + 1.98 + Math.cos(a) * 0.5, Math.sin(a) * 0.98]; }), 0.26, WHITE, { sides: 9, segments: 36, closed: true });
  puff(m, WHITE, [-3.7, up + 1.3, 0], [0.5, 0.5, 0.5], { g: 9, d: 0.16 });
  m.tube([[-1.2, up - 1.9, 0], [-0.7, up * 0.55, 0.2], [0.1, up * 0.2, -0.1], [0, 0, 0]], 0.03, ROPE, { sides: 5, segments: 20 });
  m.cyl(0.05, 0.6, WOOD, { at: [-0.3, -0.05, 0], rot: [0, 0, -90], sides: 9 });
  m.print(tag(1), 0.7, 0.35, { at: [0, -0.34, 0.012] }).print(tag(1), 0.7, 0.35, { at: [0, -0.34, -0.012], rot: [0, 180, 0] }).box(0.72, 0.37, 0.02, M.paper(0xcfc4a4), { at: [0, -0.525, 0], bevel: 0.004 });
});

/**
 * Number five, from a drawing by Pim: himself, 12 m, waving. One eye is larger, one arm is longer, and there are three
 * fingers on one hand and four on the other. Looks along +Z.
 */
export const bigPatch = prop((m, up: number = 8) => {
  const y = skin(0xd89a20, 0.09);
  const grey = skin(0x6a7278, 0.08);
  puff(m, y, [0, up, 0], [2.2, 2.3, 1.7], { g: 14, sq: 0.68, axis: 'y', fine: 22 });
  puff(m, y, [0.1, up + 3.9, 0.1], [2.7, 1.75, 1.9], { g: 14, sq: 0.7, axis: 'x', fine: 22 });
  puff(m, INK, [0.1, up + 3.9, 1.5], [2.15, 1.15, 0.52], { g: 10, sq: 0.7, d: 0.01, axis: 'z' });
  for (const [x, q] of [[-0.85, 0.82], [1.02, 0.6]] as const) puff(m, skin(0x8adcf0, 0.8), [x, up + 4, 1.92], [q, q, 0.26], { g: 8, d: 0.02, axis: 'z', fine: 12 });
  m.tube([[-0.7, up + 3.06, 2.05], [-0.1, up + 2.84, 2.12], [0.7, up + 3.02, 2.05], [1.1, up + 3.22, 1.96]], 0.09, skin(0x8adcf0, 0.8), { sides: 7, segments: 14 });
  for (const s of [-1, 1]) {
    puff(m, grey, [s * 2.75, up + 3.9, 0.1], [0.4, 0.8, 0.8], { g: 9 });
    sausage(m, grey, [[s * 0.95, up - 2, 0], [s * 1.05, up - 2.9, 0]], 0.62);
    puff(m, y, [s * 1.1, up - 3.6, 0.4], [0.95, 0.62, 1.4], { g: 10, sq: 0.8, axis: 'z' });
  }
  // The aerial, with a flower where the lamp is
  m.tube([[0.6, up + 5.5, 0], [0.8, up + 6.4, 0], [0.6, up + 7, 0]], 0.1, grey, { sides: 8, segments: 10 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; puff(m, skin(0xd86a5a, 0.18), [0.6 + Math.cos(a) * 0.48, up + 7.2 + Math.sin(a) * 0.48, 0], [0.32, 0.32, 0.2], { g: 6, fine: 8 }); }
  puff(m, skin(0xf0c848, 0.3), [0.6, up + 7.2, 0.08], [0.3, 0.3, 0.26], { g: 7, fine: 8 });
  // The arm that waves is the long one
  sausage(m, grey, [[2, up + 1, 0], [3.6, up + 1.2, 0.2], [4.6, up + 3, 0.3], [4.5, up + 5, 0.3]], 0.5, 0.46);
  puff(m, y, [4.5, up + 5.5, 0.3], [0.85, 0.85, 0.5], { g: 9, axis: 'z' });
  for (let i = 0; i < 4; i++) { const a = -0.75 + i * 0.5; sausage(m, y, [[4.5 + Math.sin(a) * 0.7, up + 5.9 + Math.cos(a) * 0.3, 0.3], [4.5 + Math.sin(a) * 1.5, up + 5.8 + Math.cos(a) * 1.2, 0.35]], 0.23, 0.2); }
  // The other one holds the mop
  sausage(m, grey, [[-2, up + 1, 0], [-3, up + 0.2, 0.6], [-3.3, up - 0.4, 1.1]], 0.5, 0.46);
  puff(m, y, [-3.4, up - 0.6, 1.2], [0.7, 0.7, 0.6], { g: 8 });
  for (let i = 0; i < 3; i++) sausage(m, y, [[-3.9, up - 0.3 - i * 0.34, 1.3], [-3.6, up - 0.3 - i * 0.34, 1.75], [-3.1, up - 0.3 - i * 0.34, 1.7]], 0.19);
  sausage(m, skin(0x9a6a3a), [[-3.5, up + 5.2, 1.2], [-3.5, up - 3, 1.2]], 0.2);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; sausage(m, WHITE, [[-3.5 + Math.cos(a) * 0.15, up - 2.9, 1.2 + Math.sin(a) * 0.15], [-3.5 + Math.cos(a) * 0.7, up - 3.4, 1.2 + Math.sin(a) * 0.7], [-3.5 + Math.cos(a) * 0.95, up - 4.3, 1.2 + Math.sin(a) * 0.95]], 0.17, 0.13); }
  // The sticker
  m.plate(Array.from({ length: 10 }, (_, i): V2 => [Math.sin((i / 10) * TAU) * (i % 2 ? 0.34 : 0.78), Math.cos((i / 10) * TAU) * (i % 2 ? 0.34 : 0.78)]), 0.12, skin(0xf4e08a, 0.3), { at: [-0.8, up + 0.8, 1.56], rot: [-8, -6, 0], bevel: 0.05 });
  mend(m, [0.9, up - 0.6, 1.66], [4, 6, 6], 0x7a3a5a, 0.9);
  mend(m, [1.4, up + 5.35, 0.9], [-52, 12, 0], 0x4a6a8a, 0.8);
  ropes(m, [[-1, up - 2.2, -0.9], [1, up - 2.2, -0.9], [0, up - 2.1, 1.2]], [[-3.9, up - 0.9, 0.9], [4.7, up + 4.6, 0], [2.4, up + 2.8, -0.6], [-2.4, up + 2.8, -0.6]], up - 5.2);
});

/** What a shot meets, for each of them */
export const AIR = {
  duck: (up: number): AirBody => ({ up, balls: [[-0.6, up, 0, 2.9], [2, up + 0.2, 0, 2.3], [-3.2, up + 0.4, 0, 1.8], [3, up + 3.9, 0, 2.1], [5.1, up + 3.6, 0, 0.9]] }),
  cat: (up: number): AirBody => ({ up, balls: [[-2.6, up, 0, 2.8], [0.6, up, 0, 2.6], [2.6, up - 0.3, 0, 2.1], [4.4, up + 1.4, 0, 2.1]] }),
  horse: (up: number): AirBody => ({ up, balls: [[0.2, up, 0, 1.8], [2, up + 2.3, 0, 1.1], [3.6, up + 3.7, 0, 1.2], [2.2, up - 1.8, 0, 1]] }),
  moon: (up: number): AirBody => ({ up, balls: [[-1.6, up, 0, 1.3], [-0.7, up + 1.8, 0, 1.1], [-0.7, up - 1.8, 0, 1.1], [-2.4, up + 3, 0, 0.8]] }),
  patch: (up: number): AirBody => ({ up, balls: [[0, up, 0, 2.2], [-0.8, up + 3.9, 0.1, 1.9], [1, up + 3.9, 0.1, 1.9], [0, up - 3.4, 0.2, 1.5], [4.5, up + 5.6, 0.3, 1], [-3.5, up - 3.6, 1.2, 1]] }),
} as const;

// ================================================================== on the ground

const TAGS = [['Back half:', 'next year. We promise.'], ['MOON.', 'If found, please hold.']] as const;
const tag = printsBy((k: number) => print(`parade-tag-${k}`, 240, 120, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#e0d4b4', 0.8);
  g.strokeStyle = '#8a3a2c'; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18);
  text(g, TAGS[k][0], w / 2, 52, 34, '#8a3a2c', { font: FONT.serif, weight: 700, align: 'center', maxW: w - 40 });
  text(g, TAGS[k][1], w / 2, 88, 24, '#2c2620', { font: FONT.hand, weight: 700, align: 'center', maxW: w - 34 });
}));

const poster = printsBy((_k: number) => print('parade-poster', 420, 560, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#dccaa0', 0.9);
  g.fillStyle = '#8a2f2a'; g.fillRect(0, 0, w, 112);
  text(g, 'The parade', w / 2, 74, 66, '#f0e2bc', { font: FONT.serif, weight: 700, align: 'center', maxW: w - 40 });
  text(g, 'Saturday, five o\'clock, both streets', w / 2, 144, 23, '#3a2c20', { font: FONT.serif, weight: 700, align: 'center', maxW: w - 40 });
  const rows = [['1', 'A duck', 'six people'], ['2', "Pim's cat", 'eight, it pulls'], ['3', 'Horse, front', 'five'], ['', 'Horse, back', 'next year'], ['4', 'The moon', 'nobody let go please'], ['5', 'The robot', 'ten. It is a surprise']];
  rows.forEach(([n, what, who], i) => {
    const y = 200 + i * 48;
    text(g, n, 34, y, 32, '#8a2f2a', { font: FONT.serif, weight: 700 });
    text(g, what, 72, y, 30, i === 3 ? '#8a7a60' : '#2c2620', { font: FONT.serif, weight: 700, maxW: 160 });
    text(g, who, w - 26, y, 23, i === 3 ? '#8a7a60' : '#5a4632', { font: FONT.hand, weight: 700, align: 'right', maxW: 170 });
    g.strokeStyle = 'rgba(90,70,50,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(26, y + 13); g.lineTo(w - 26, y + 13); g.stroke();
  });
  text(g, 'Then everybody else, in any order.', w / 2, 500, 24, '#3a2c20', { font: FONT.serif, weight: 700, align: 'center', maxW: w - 40 });
  text(g, 'Sheets are returned by Sunday night.', w / 2, 530, 18, '#5a4632', { font: FONT.serif, weight: 400, align: 'center', maxW: w - 40 });
  scuff(g, w, h, rnd, 16);
}));

/** The order of the parade on a stand of two boards, 1.9 m high */
export const paradePoster = prop((m) => {
  for (const s of [-1, 1]) m.box(0.07, 1.9, 0.07, WOOD, { at: [s * 0.56, 0, 0], bevel: 0.01 }).box(0.09, 0.07, 0.7, WOOD, { at: [s * 0.56, 0, 0], bevel: 0.01 });
  m.box(1.1, 1.42, 0.05, M.paint(0x3a2c24, { wear: 0.5 }), { at: [0, 0.44, 0], bevel: 0.012 }).print(poster(0), 1, 1.333, { at: [0, 1.15, 0.03] });
  m.light([0, 1.7, 1], 0xffd8a8, 0.7, 2.6).solid(1.2, 1.9, 0.4);
});

/** What keeps a balloon where it is: a cleat on a sack of ballast. Stands on a roof or an island */
export const paradeKnot = prop((m) => {
  const r = dice(5);
  for (let i = 0; i < 7; i++) { const a = (i / 6) * TAU; const c = i === 6 ? [0, 0.3, 0] : [Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46]; m.ball(0.36, M.cloth([0x8a7a5a, 0x7a6a50, 0x94866a][i % 3]), { at: [c[0], c[1] + 0.2, c[2]], scale: [1, 0.62, 0.8], rot: [0, r() * 180, 0], sides: 12 }); }
  for (let i = 0; i < 3; i++) m.tube(Array.from({ length: 10 }, (_, k): V3 => [Math.cos((k / 10) * TAU) * (0.24 + i * 0.03), 0.5 + i * 0.05, Math.sin((k / 10) * TAU) * (0.24 + i * 0.03)]), 0.03, ROPE, { sides: 5, segments: 24, closed: true });
});

/** The pump: bellows of a bed, a hair dryer from the barber's and a great deal of tape */
export const paradePump = prop((m) => {
  m.box(1, 0.1, 0.66, WOOD, { bevel: 0.015 }).box(0.92, 0.08, 0.6, WOOD, { at: [-0.02, 0.46, 0], rot: [0, 0, 9], bevel: 0.015 });
  for (let i = 0; i < 5; i++) m.box(0.8 - (i % 2) * 0.07, 0.075, 0.54 - (i % 2) * 0.07, M.leather(0x4a2a20), { at: [-0.02, 0.1 + i * 0.076, 0], rot: [0, 0, i * 1.7], bevel: 0.03 });
  const red = M.gloss(0xa83a32);
  m.lathe([[0.05, 0], [0.12, 0.05], [0.13, 0.17], [0.09, 0.24], [0.06, 0.42], [0.055, 0.44], [0.04, 0.42]], red, { at: [0.62, 0.3, 0.1], rot: [0, 0, -78], sides: 18 }).cyl(0.035, 0.24, red, { at: [0.76, 0.08, 0.1], sides: 10 });
  m.tube([[1.06, 0.38, 0.1], [1.4, 0.36, 0.1], [1.62, 0.12, 0.3], [1.4, 0.06, 0.62], [0.9, 0.06, 0.66], [0.5, 0.06, 0.5]], 0.05, M.rubber(0x2a2c2c), { sides: 8, segments: 30 });
  m.cyl(0.075, 0.14, M.cloth(0xb8b4a8), { at: [1, 0.39, 0.1], rot: [0, 0, -86], sides: 10 });
  m.solid(1.3, 0.6, 0.8, [0.2, 0, 0.1]);
});

export const samples = (): Samples => ({
  duck: { width: 6, build: (s: Spot) => void s.put(bigDuck(6), 0, 0, 0, { y: 0.3, scale: 0.42 }) },
  cat: { width: 7, build: (s: Spot) => void s.put(bigCat(6), 0, 0, 0, { y: 0.3, scale: 0.42 }) },
  horse: { width: 6, build: (s: Spot) => void s.put(bigHorse(6), 0, 0, 0, { y: 0.3, scale: 0.42 }) },
  moon: { width: 6, build: (s: Spot) => void s.put(bigMoon(6), 0, 0, 60, { y: 0.7, scale: 0.5 }) },
  patch: { width: 7, build: (s: Spot) => void s.put(bigPatch(5.4), 0, 0, 0, { y: 0.2, scale: 0.4 }) },
  ground: { width: 8, build: (s: Spot) => void s.put(paradePoster(), -2, 0).put(paradeKnot(), 0, 0).put(paradePump(), 1.8, 0) },
});
