import type { Spot } from '../stage/stage';
import { type Matter, M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, paper, print, printsBy, text } from '../stage/prints';
import { dice } from './industryKit';
import type { Samples } from './library';

/**
 * What forty thousand people dream. The deck was built with a lamp in every ward that draws it in the cold air, so that
 * the night nurse could see from the door that nobody was having a bad time. The lamps have never been switched off.
 * Everything here is a line of light, a few centimetres thick, and hangs in the air without a shadow.
 */

type V2 = [number, number];
const TAU = Math.PI * 2;
const BRASS = M.polished(0xa8823c, { rough: 0.32, wear: 0.4 });
const ENAMEL = M.paint(0xb4beb8, { wear: 0.4 });
const DARK = M.paint(0x22303a, { wear: 0.35 });

/** Colours of sleep. Weak on purpose: they are seen against the dark, and the bloom does the rest */
const LIGHT = {
  blue: M.glow(0x58a8ff, 1.2), ice: M.glow(0xa4dcff, 1.05), amber: M.glow(0xffa83c, 1.35), rose: M.glow(0xff7490, 1.15), green: M.glow(0x6ee09a, 1), violet: M.glow(0xa282ff, 1.25), white: M.glow(0xf4e6c4, 0.95),
} as const;
const R = 0.034;

/** A soft line through points in the plane, `z` in front of it */
const draw = (m: Model, mat: Matter, pts: readonly V2[], z = 0, r = R, closed = false): void => void m.tube(pts.map(([x, y]): V3 => [x, y, z]), r, mat, { sides: 5, segments: Math.max(6, pts.length * 4), closed });
/** The same with corners */
const straight = (m: Model, mat: Matter, pts: readonly V2[], z = 0, r = R): void => { for (let i = 1; i < pts.length; i++) m.tube([[...pts[i - 1], z], [...pts[i], z]], r, mat, { sides: 5, segments: 1 }); for (const p of pts) m.ball(r * 1.1, mat, { at: [p[0], p[1], z], sides: 5 }); };
const round = (m: Model, mat: Matter, x: number, y: number, rad: number, z = 0, r = R, squash = 1): void => draw(m, mat, Array.from({ length: 12 }, (_, i): V2 => [x + Math.cos((i / 12) * TAU) * rad, y + Math.sin((i / 12) * TAU) * rad * squash]), z, r, true);

/** Up and away: a balloon with a basket, 6 m high */
export const dreamBalloon = prop((m) => {
  const mats = [LIGHT.rose, LIGHT.amber, LIGHT.white, LIGHT.blue];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    m.tube(Array.from({ length: 9 }, (_, i): V3 => { const t = i / 8; const q = 1.9 * Math.pow(Math.sin(Math.pow(t, 0.72) * Math.PI), 0.72) + 0.24 * (1 - t); return [Math.cos(a) * q, 1.7 + t * 4.3, Math.sin(a) * q]; }), 0.028, mats[k % 4], { sides: 4, segments: 26 });
    if (k % 3 === 0) m.tube([[Math.cos(a) * 0.3, 0.72, Math.sin(a) * 0.3], [Math.cos(a) * 0.24, 1.7, Math.sin(a) * 0.24]], 0.014, LIGHT.white, { sides: 4, segments: 1 });
  }
  for (const [y, q, mat] of [[1.7, 0.24, 1], [2.9, 1.5, 0], [4.2, 1.92, 2], [0.7, 0.4, 1], [0.25, 0.3, 1]] as const) m.tube(Array.from({ length: 14 }, (_, i): V3 => [Math.cos((i / 14) * TAU) * q, y, Math.sin((i / 14) * TAU) * q]), 0.024, mats[mat], { sides: 4, segments: 34, closed: true });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; m.tube([[Math.cos(a) * 0.3, 0.25, Math.sin(a) * 0.3], [Math.cos(a) * 0.4, 0.7, Math.sin(a) * 0.4]], 0.018, LIGHT.amber, { sides: 4, segments: 1 }); }
});

/** The first bicycle, 4 m long, and somebody holding on to the saddle */
export const dreamBicycle = prop((m) => {
  for (const x of [-1.35, 1.35]) {
    round(m, LIGHT.ice, x, 0.95, 0.92, 0, 0.036);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI; straight(m, LIGHT.blue, [[x - Math.cos(a) * 0.9, 0.95 - Math.sin(a) * 0.9], [x + Math.cos(a) * 0.9, 0.95 + Math.sin(a) * 0.9]], 0, 0.009); }
  }
  straight(m, LIGHT.rose, [[-1.35, 0.95], [-0.62, 2.05], [0.96, 2.1], [-0.1, 0.9], [-0.62, 2.05]]);
  straight(m, LIGHT.rose, [[-0.1, 0.9], [-1.35, 0.95]]);
  straight(m, LIGHT.rose, [[1.35, 0.95], [0.9, 2.42]]);
  draw(m, LIGHT.white, [[0.5, 2.6], [0.86, 2.56], [0.92, 2.42]]);
  draw(m, LIGHT.white, [[-0.98, 2.3], [-0.7, 2.36], [-0.34, 2.3], [-0.6, 2.24]], 0, R, true);
  round(m, LIGHT.amber, -0.1, 0.9, 0.2);
  // The hand is about to let go
  draw(m, LIGHT.amber, [[-3, 3.1], [-2.3, 2.76], [-1.5, 2.5], [-1.1, 2.42]], 0.1);
  for (let i = 0; i < 4; i++) draw(m, LIGHT.amber, [[-1.1, 2.42], [-0.92, 2.46 - i * 0.05], [-0.8 + i * 0.03, 2.3 - i * 0.06]], 0.1, 0.022);
});

/** Always teeth: one of them, with wings */
export const dreamTooth = prop((m) => {
  draw(m, LIGHT.white, [[-0.7, 1.7], [-0.86, 1.2], [-0.62, 0.7], [-0.46, 0], [-0.24, 0.1], [-0.12, 0.72], [0.12, 0.72], [0.24, 0.1], [0.46, 0], [0.62, 0.7], [0.86, 1.2], [0.7, 1.7], [0.36, 1.82], [0, 1.68], [-0.36, 1.82]], 0, 0.045, true);
  for (const s of [-1, 1]) {
    draw(m, LIGHT.ice, [[s * 0.86, 1.3], [s * 1.5, 2.3], [s * 2.5, 2.6], [s * 2.2, 2], [s * 2.4, 1.7], [s * 1.8, 1.5], [s * 1.8, 1.15], [s * 0.84, 1.1]]);
    draw(m, LIGHT.ice, [[s * 1.1, 1.4], [s * 1.7, 2], [s * 2.2, 2.2]], 0, 0.018);
  }
  for (const s of [-1, 1]) m.ball(0.06, LIGHT.blue, { at: [s * 0.24, 1.3, 0.02], sides: 8 });
  draw(m, LIGHT.blue, [[-0.2, 1.04], [0, 0.96], [0.2, 1.04]], 0, 0.02);
});

/** The house one grew up in. One room too many, and a light on in it. 5 m */
export const dreamHouse = prop((m) => {
  for (const z of [-0.9, 0.9]) {
    straight(m, LIGHT.amber, [[-1.6, 0], [-1.6, 2], [0, 3.4], [1.6, 2], [1.6, 0], [-1.6, 0]], z);
    straight(m, LIGHT.amber, [[1.6, 1.8], [2.9, 1.5], [2.9, 0], [1.6, 0]], z);
  }
  for (const [x, y] of [[-1.6, 0], [-1.6, 2], [0, 3.4], [1.6, 2], [1.6, 0], [2.9, 1.5], [2.9, 0]] as const) m.tube([[x, y, -0.9], [x, y, 0.9]], R, LIGHT.amber, { sides: 5, segments: 1 });
  straight(m, LIGHT.white, [[-0.9, 0], [-0.9, 1.2], [-0.3, 1.2], [-0.3, 0]], 0.92);
  for (const [x, y] of [[0.4, 0.7], [-0.35, 1.9]] as const) { straight(m, LIGHT.white, [[x, y], [x, y + 0.7], [x + 0.7, y + 0.7], [x + 0.7, y], [x, y]], 0.92, 0.024); straight(m, LIGHT.white, [[x + 0.35, y], [x + 0.35, y + 0.7]], 0.92, 0.014); }
  m.box(0.5, 0.6, 0.01, M.glow(0xffd48c, 1.6), { at: [2.2, 0.6, 0.9], bevel: 0 });
  straight(m, LIGHT.amber, [[0.8, 2.72], [0.8, 3.5], [1.15, 3.5], [1.15, 2.4]], 0);
  draw(m, LIGHT.blue, [[0.98, 3.6], [1.3, 4], [0.9, 4.4], [1.5, 4.8], [1.2, 5.2], [1.9, 5.5]], 0, 0.026);
  draw(m, LIGHT.green, [[-2.9, 0], [-2.86, 1.4]], 0);
  draw(m, LIGHT.green, [[-2.86, 1.2], [-3.6, 1.6], [-3.5, 2.5], [-2.8, 2.9], [-2.2, 2.4], [-2.2, 1.6]], 0, R, true);
});

/** A giraffe, 6 m, on Fridays */
export const dreamGiraffe = prop((m) => {
  const y = LIGHT.amber;
  for (const z of [-0.16, 0.16]) draw(m, y, [[-1.5, 2.9], [-0.6, 3.2], [0.5, 3.3], [0.9, 4.2], [1.2, 5.3], [1.44, 5.7], [2, 5.62], [2.3, 5.36], [2.2, 5.16], [1.8, 5.12], [1.52, 4.6], [1.24, 3.4], [1.1, 2.4], [0.6, 2], [-0.6, 1.94], [-1.4, 2.1]], z, 0.032, true);
  for (const [x, dx, z] of [[-1.24, -0.1, 0.24], [-0.9, 0.12, -0.24], [0.62, -0.06, 0.24], [0.96, 0.16, -0.24]] as const) draw(m, y, [[x, 2.1], [x + dx * 0.4, 1.1], [x + dx, 0]], z, 0.04);
  for (const s of [-1, 1]) { draw(m, y, [[1.5, 5.7], [1.44, 6.06]], s * 0.12, 0.024); m.ball(0.055, LIGHT.rose, { at: [1.44, 6.08, s * 0.12], sides: 7 }); m.ball(0.045, LIGHT.white, { at: [1.86, 5.46, s * 0.18], sides: 7 }); }
  draw(m, y, [[-1.5, 2.8], [-1.8, 2.4], [-1.74, 1.8]], 0, 0.024);
  for (const [x, yy, k] of [[-0.9, 2.5, 0.24], [-0.2, 2.7, 0.28], [0.5, 2.6, 0.24], [0.1, 2.3, 0.18], [-0.5, 2.16, 0.15], [0.94, 3.5, 0.17], [1.16, 4.2, 0.13], [1.3, 4.8, 0.1]] as const) for (const z of [-0.17, 0.17]) round(m, LIGHT.rose, x, yy, k, z, 0.016, 0.8);
  // Somebody aged four has hold of its tail
  round(m, LIGHT.blue, -2.2, 1.24, 0.2);
  draw(m, LIGHT.blue, [[-2.2, 1.04], [-2.24, 0.5]]);
  draw(m, LIGHT.blue, [[-2.5, 0], [-2.24, 0.5], [-1.98, 0.02]]);
  draw(m, LIGHT.blue, [[-2.22, 0.86], [-1.96, 1.2], [-1.75, 1.76]], 0, 0.026);
  draw(m, LIGHT.blue, [[-2.22, 0.86], [-2.56, 0.7]], 0, 0.026);
});

/** An examination: a clock with too many numbers and a desk that is too small */
export const dreamExam = prop((m) => {
  round(m, LIGHT.violet, 0, 3.4, 1.7, 0, 0.045);
  round(m, LIGHT.violet, 0, 3.4, 1.52, 0, 0.018);
  for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU; straight(m, LIGHT.ice, [[Math.sin(a) * 1.44, 3.4 + Math.cos(a) * 1.44], [Math.sin(a) * (i % 5 ? 1.3 : 1.14), 3.4 + Math.cos(a) * (i % 5 ? 1.3 : 1.14)]], 0, 0.024); }
  for (const [a, l] of [[0.5, 0.9], [2.4, 1.2], [4.4, 0.7]] as const) straight(m, LIGHT.rose, [[0, 3.4], [Math.sin(a) * l, 3.4 + Math.cos(a) * l]], 0.03);
  straight(m, LIGHT.white, [[-0.6, 0], [-0.55, 0.74], [0.55, 0.74], [0.6, 0]], 0.2, 0.026);
  straight(m, LIGHT.white, [[-0.6, 0], [-0.55, 0.74], [0.55, 0.74], [0.6, 0]], -0.2, 0.026);
  for (const x of [-0.55, 0.55]) m.tube([[x, 0.74, -0.2], [x, 0.74, 0.2]], 0.026, LIGHT.white, { sides: 5, segments: 1 });
  // The paper is upside down and in another language
  for (let i = 0; i < 3; i++) straight(m, LIGHT.ice, [[-1.1 + i * 0.9, 1.05 + i * 0.12], [-0.7 + i * 0.9, 1.2 + i * 0.12], [-0.86 + i * 0.9, 1.6 + i * 0.12], [-1.26 + i * 0.9, 1.45 + i * 0.12], [-1.1 + i * 0.9, 1.05 + i * 0.12]], 0.4 - i * 0.3, 0.018);
});

/** Stairs that come back to where they began, 5 m across */
export const dreamStairs = prop((m) => {
  const n = 40;
  const at = (i: number): V3 => { const a = (i / n) * TAU * 1.5; return [Math.cos(a) * (2.4 - i * 0.02), i * 0.12, Math.sin(a) * (2.4 - i * 0.02)]; };
  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i), at(i + 1)];
    const k = 0.62;
    const mat = i % 5 === 0 ? LIGHT.white : LIGHT.blue;
    m.tube([[p[0], p[1], p[2]], [p[0] * k, p[1], p[2] * k]], 0.026, mat, { sides: 4, segments: 1 });
    m.tube([[p[0], p[1], p[2]], [q[0], p[1], q[2]], [q[0], q[1], q[2]]], 0.022, LIGHT.blue, { sides: 4, corner: 0.01 });
    m.tube([[p[0] * k, p[1], p[2] * k], [q[0] * k, p[1], q[2] * k], [q[0] * k, q[1], q[2] * k]], 0.016, LIGHT.violet, { sides: 4, corner: 0.01 });
  }
  // One shoe on the way
  const s = at(22);
  draw(m, LIGHT.amber, [[-0.18, 0], [-0.2, 0.2], [-0.06, 0.2], [0.02, 0.1], [0.24, 0.06], [0.24, 0]].map(([x, y]): V2 => [s[0] * 0.8 + x, s[1] + 0.05 + y]), s[2] * 0.8, 0.018, true);
});

/** The whale, 11 m from nose to tail along +X. It is friendly. */
export const dreamWhale = prop((m) => {
  const L = 11;
  const body = (t: number): V2 => {
    // Middle line and half height at t = 0 (tail) .. 1 (nose)
    const mid = 0.5 * Math.sin((1 - t) * 2.4) + (t < 0.25 ? (0.25 - t) * 2.2 : 0);
    return [mid, 0.12 + 1.5 * Math.pow(Math.sin(Math.min(1, t * 0.9 + 0.06) * Math.PI), 0.8) * (0.35 + 0.65 * t)];
  };
  const X = (t: number): number => (t - 0.5) * L;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    m.tube(Array.from({ length: 14 }, (_, i): V3 => { const t = i / 13; const [c, h] = body(t); return [X(t), c + Math.cos(a) * h, Math.sin(a) * h * 0.9]; }), 0.03, Math.cos(a) < -0.2 ? LIGHT.ice : LIGHT.blue, { sides: 4, segments: 40 });
  }
  for (let i = 1; i < 11; i++) {
    const t = i / 11;
    const [c, h] = body(t);
    m.tube(Array.from({ length: 12 }, (_, j): V3 => [X(t), c + Math.cos((j / 12) * TAU) * h, Math.sin((j / 12) * TAU) * h * 0.9]), 0.014, LIGHT.blue, { sides: 4, segments: 26, closed: true });
  }
  const [c0] = body(0);
  for (const s of [-1, 1]) {
    m.tube([[X(0), c0, 0], [X(0) - 0.7, c0 + 0.35, s * 0.9], [X(0) - 1.3, c0 + 0.6, s * 1.9], [X(0) - 1.1, c0 + 0.35, s * 1], [X(0) - 0.7, c0 + 0.24, 0]], 0.034, LIGHT.ice, { sides: 5, segments: 22 });
    m.tube([[X(0.7), -0.6, s * 1.2], [X(0.62), -1.2, s * 2.3], [X(0.5), -1.5, s * 2.9], [X(0.54), -1.1, s * 2], [X(0.58), -0.7, s * 1.24]], 0.03, LIGHT.ice, { sides: 5, segments: 22 });
    m.ball(0.1, LIGHT.amber, { at: [X(0.86), -0.05, s * 1.22], sides: 9 });
    draw(m, LIGHT.white, [[X(0.97), -0.4], [X(0.9), -0.5], [X(0.8), -0.42], [X(0.74), -0.16]], s * 1.16, 0.024);
  }
  // It blows, and what comes out is stars
  const r = dice(9);
  for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; draw(m, LIGHT.ice, [[X(0.78), 1.5], [X(0.78) + Math.sin(a) * 0.5, 2.4], [X(0.78) + Math.sin(a) * 1.3, 2.7 + Math.cos(a) * 0.4], [X(0.78) + Math.sin(a) * 1.8, 2.3]], (i - 2) * 0.12, 0.018); }
  for (let i = 0; i < 16; i++) m.ball(0.035 + r() * 0.03, i % 3 ? LIGHT.white : LIGHT.amber, { at: [X(0.78) + (r() - 0.5) * 3.6, 2.4 + r() * 1.2, (r() - 0.5) * 1.6], sides: 5 });
});

/** A shoal that goes round and round, `r` metres across the middle, `n` fish */
export const dreamShoal = prop((m, r0: number = 9, n: number = 46) => {
  const r = dice(n);
  const tones = [LIGHT.ice, LIGHT.blue, LIGHT.ice, LIGHT.amber, LIGHT.blue, LIGHT.rose];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.1;
    const q = r0 + (r() - 0.5) * 3.4;
    const s = 0.5 + r() * 0.6;
    const [x, y, z] = [Math.cos(a) * q, Math.sin(a * 3) * 0.7 + (r() - 0.5) * 1.8, Math.sin(a) * q];
    // Nose first, along the ring
    const [dx, dz] = [-Math.sin(a), Math.cos(a)];
    const p = (u: number, v: number): V3 => [x + dx * u * s, y + v * s, z + dz * u * s];
    m.tube([p(-0.6, 0.28), p(-0.34, 0), p(0.1, 0.26), p(0.6, 0.02), p(0.1, -0.24), p(-0.34, 0), p(-0.6, -0.28), p(-0.5, 0)], 0.02, tones[i % 6], { sides: 4, segments: 20, closed: true });
  }
});

/** Everybody was out in the rain, and nobody got wet. 5 m */
export const dreamUmbrellas = prop((m) => {
  const r = dice(31);
  for (const [i, [x, y, z, s, tilt]] of ([[0, 2.6, 0, 1, 0], [-1.7, 1.4, 0.7, 0.8, 12], [1.6, 1.7, -0.6, 0.76, -10], [0.7, 0.5, 1, 0.6, -20], [-0.9, 3.9, -0.7, 0.6, 16]] as const).entries()) {
    const mat = [LIGHT.rose, LIGHT.green, LIGHT.amber, LIGHT.violet, LIGHT.ice][i];
    const c = Math.cos((tilt * Math.PI) / 180);
    const q = Math.sin((tilt * Math.PI) / 180);
    const p = (u: number, v: number, w: number): V3 => [x + (u * c - v * q) * s, y + (u * q + v * c) * s, z + w * s];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; m.tube([p(0, 0.62, 0), p(Math.cos(a) * 0.6, 0.5, Math.sin(a) * 0.6), p(Math.cos(a), 0.12, Math.sin(a))], 0.022, mat, { sides: 4, segments: 8 }); const b = ((k + 1) / 8) * TAU; m.tube([p(Math.cos(a), 0.12, Math.sin(a)), p(Math.cos((a + b) / 2) * 0.88, 0.2, Math.sin((a + b) / 2) * 0.88), p(Math.cos(b), 0.12, Math.sin(b))], 0.022, mat, { sides: 4, segments: 6 }); }
    m.tube([p(0, 0.7, 0), p(0, -0.6, 0), p(0.06, -0.72, 0), p(0.16, -0.7, 0), p(0.18, -0.58, 0)], 0.024, LIGHT.white, { sides: 5, segments: 14 });
  }
  for (let i = 0; i < 40; i++) { const [x, y, z] = [(r() - 0.5) * 5.4, r() * 5, (r() - 0.5) * 3]; m.tube([[x, y, z], [x + 0.03, y + 0.26, z]], 0.01, LIGHT.blue, { sides: 3, segments: 1 }); }
});

/** Somebody small and square with a mop, 4.4 m high. He does not know who it is. */
export const dreamMop = prop((m) => {
  const y = LIGHT.amber;
  for (const z of [-0.36, 0.36]) {
    draw(m, y, [[-0.86, 2.9], [-0.7, 3.5], [0, 3.76], [0.7, 3.5], [0.86, 2.9], [0.6, 2.6], [-0.6, 2.6]], z, 0.036, true);
    draw(m, y, [[-0.66, 2.4], [0.66, 2.4], [0.78, 1.7], [0.56, 1.06], [-0.56, 1.06], [-0.78, 1.7]], z, 0.036, true);
  }
  for (const x of [-0.3, 0.3]) round(m, LIGHT.ice, x, 3.08, 0.2, 0.44, 0.034);
  draw(m, LIGHT.white, [[-0.26, 2.78], [0, 2.7], [0.26, 2.78]], 0.42, 0.022);
  for (const s of [-1, 1]) { draw(m, y, [[s * 0.36, 1.06], [s * 0.4, 0.56], [s * 0.38, 0.12]]); straight(m, LIGHT.white, [[s * 0.38 - 0.26, 0], [s * 0.38 - 0.22, 0.16], [s * 0.38 + 0.24, 0.16], [s * 0.38 + 0.3, 0], [s * 0.38 - 0.26, 0]], 0.1, 0.028); }
  draw(m, y, [[-0.72, 2.2], [-1.2, 1.8], [-1.34, 1.9]]);
  draw(m, y, [[0.72, 2.2], [1.1, 1.7], [1.34, 1.5]]);
  straight(m, LIGHT.white, [[-1.36, 3.3], [-1.32, 0.5]], 0.1, 0.03);
  for (let i = 0; i < 9; i++) draw(m, LIGHT.ice, [[-1.32, 0.5], [-1.62 + i * 0.075, 0.3], [-1.76 + i * 0.11, 0]], 0.1 + ((i % 3) - 1) * 0.12, 0.022);
  // The sticker, which is real
  m.plate(Array.from({ length: 10 }, (_, i): V2 => [Math.sin((i / 10) * TAU) * (i % 2 ? 0.09 : 0.21), Math.cos((i / 10) * TAU) * (i % 2 ? 0.09 : 0.21)]), 0.02, M.glow(0xffe08a, 1.8), { at: [-0.32, 2, 0.42], bevel: 0 });
  for (let i = 0; i < 7; i++) m.ball(0.05, LIGHT.white, { at: [Math.cos(i * 0.9) * (1.7 + (i % 3) * 0.2), 1.2 + (i * 0.53) % 3, Math.sin(i * 2) * 0.5], sides: 6 });
});

// ================================================================== what draws them

const DREAMS = [
  ['Ward 1', 'Up. Nobody minds.'],
  ['Ward 3', 'Teeth. Always teeth.'],
  ['Ward 5', 'The first bicycle.'],
  ['Ward 6', 'Home, with one room too many.'],
  ['Ward 8', 'Berth 22,107: a giraffe. Fridays.'],
  ['Ward 9', 'An examination. Nobody has studied.'],
  ['Ward 11', 'Stairs.'],
  ['The lake', 'A whale. It is friendly.'],
  ['Ward 13', 'Rain, but the nice kind.'],
  ['Ward 17', 'Somebody with a mop.'],
] as const;
const plate = printsBy((k: number) => print(`dream-${k}`, 300, 110, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#d4d8cc', 0.5);
  text(g, `${DREAMS[k][0]} is dreaming of`, 14, 32, 22, '#3a5a6a', { font: FONT.type, weight: 700, maxW: w - 28 });
  text(g, DREAMS[k][1], 14, 74, 30, '#1e2c34', { font: FONT.serif, weight: 700, maxW: w - 28 });
  text(g, 'No action needed.', 14, 98, 15, '#5a6a70', { font: FONT.type, weight: 400 });
}));

/** The lamp that draws what ward `k` dreams: a lens in a brass ring on an enamel drum, 1.2 m, with a card in a frame */
export const dreamLamp = prop((m, k: number = 0) => {
  m.cyl(0.4, 0.1, DARK, { sides: 28, bevel: 0.03 }).lathe([[0.34, 0], [0.34, 0.5], [0.26, 0.62], [0.26, 0.7], [0.36, 0.8], [0.38, 0.92], [0.33, 0.95], [0.29, 0.9], [0, 0.86]], ENAMEL, { at: [0, 0.1, 0], sides: 30 });
  m.lathe([[0.3, 0], [0.24, 0.05], [0.12, 0.09], [0, 0.1]], M.glow(0xbfe4ff, 1.5), { at: [0, 0.98, 0], sides: 28 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; m.box(0.05, 0.22, 0.03, BRASS, { at: [Math.cos(a) * 0.37, 0.88, Math.sin(a) * 0.37], rot: [0, (-a * 180) / Math.PI + 90, 0], bevel: 0.01 }); }
  for (let i = 0; i < 4; i++) m.cyl(0.024, 0.03, i === 1 ? M.glow(0xffb84a, 1.6) : BRASS, { at: [-0.16 + i * 0.1, 0.34, 0.335], rot: [90, 0, 0], sides: 10 });
  // The card, and its little lamp
  m.tube([[0.3, 0.2, 0.2], [0.44, 0.3, 0.3], [0.46, 1.2, 0.3]], 0.016, BRASS, { sides: 6 }).box(0.84, 0.34, 0.025, DARK, { at: [0.46, 1.16, 0.3], rot: [-14, 0, 0], bevel: 0.008 }).print(plate(k), 0.8, 0.293, { at: [0.46, 1.327, 0.275], rot: [-14, 0, 0] });
  m.light([0, 1.7, 0], 0xa8d8ff, 1.8, 6).light([0.46, 1.6, 0.7], 0xffdcac, 0.7, 2.4);
  m.solid(0.84, 1.1, 0.84);
});

/** All that can be hung in the air, in the order of the cards; the shoal has none */
export const DREAM_OF = [dreamBalloon, dreamTooth, dreamBicycle, dreamHouse, dreamGiraffe, dreamExam, dreamStairs, dreamWhale, dreamUmbrellas, dreamMop] as const;

export const samples = (): Samples => ({
  ...Object.fromEntries(['balloon', 'tooth', 'bicycle', 'house', 'giraffe', 'exam', 'stairs', 'whale', 'umbrellas', 'mop'].map((name, k) => [name, { width: k === 7 ? 14 : 7, build: (s: Spot) => void s.put(DREAM_OF[k](), 0, 0, 0, { y: k === 7 ? 3 : 0.6 }).put(dreamLamp(k), 1.4, 2.6) }])),
  shoal: { width: 14, build: (s: Spot) => void s.put(dreamShoal(5, 30), 0, 0, 0, { y: 3 }) },
});
