import { roundRect } from '../stage/model';
import { M, TINT } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { type PrintRef, FONT, print, text } from '../stage/prints';
import type { Spot } from '../stage/stage';
import { block, moulding, slab, stub, wire } from './kit2';

/**
 * Things that hang from a ceiling, one by one. All of them hang from y = 0 downwards; `drop` is how far below the
 * ceiling the light sits. Put them with `{ abs: <ceiling height>, over: true, solid: false }`.
 */

/** lit: burning. faulty: a dying tube. dead: the bulb went in year 140. */
export type LampState = 'lit' | 'faulty' | 'dead';

const glowOf = (state: LampState, color: number, power: number) =>
  state === 'dead' ? M.gloss(0x8d897c, { rough: 0.35, wear: 0.5 }) : M.glow(color, power * (state === 'faulty' ? 0.8 : 1), state === 'faulty' ? 'faulty' : 'steady');

/** Light for a lamp `y` below the ceiling. A faulty lamp still gives half. */
function shine(m: Model, at: V3, state: LampState, color: number, strength: number, reach: number): void {
  if (state === 'dead') return;
  m.light(at, color, strength * (state === 'faulty' ? 0.45 : 1), reach, [0, -1, 0]);
}

const ROSE = M.paint(0x3a3f42, { wear: 0.5 });
const FLEX = M.rubber(0x17191b);
const IRON = M.cast(0x2b2f32, { wear: 0.7 });
const CHAIN = M.steel(0x575c5e, { wear: 0.7 });
const BRASS = M.polished(0x9c7434, { rough: 0.3, wear: 0.4 });

/** Chain from a distance: a rope of four sides, because links cannot be told apart at eight metres */
const chain = (m: Model, at: V3, len: number, r = 0.013): void => {
  m.cyl(r, len, CHAIN, { at: [at[0], at[1] - len, at[2]], sides: 4, bevel: 0, open: true });
};

const rose = (m: Model, r = 0.11): void => {
  m.lathe([[0, -0.07], [r * 0.4, -0.065], [r, -0.025], [r, 0]], ROSE, { sides: 14 });
};

/** Enamelled dish on a flex, as over every kitchen table and every street corner */
export const dishLamp = prop((m, drop: number, color: number = 0x2f4d43, state: LampState = 'lit', glow: number = 0xffc88c, r: number = 0.42) => {
  rose(m);
  m.tube([[0, -0.05, 0], [0, -drop + 0.4, 0]], 0.011, FLEX, { sides: 4 });
  const y = -drop;
  const k = r / 0.42;
  m.lathe([[0.42 * k, 0], [0.43 * k, 0.02], [0.33 * k, 0.09 * k], [0.17 * k, 0.17 * k], [0.09 * k, 0.21 * k], [0.075, 0.24 * k + 0.02], [0.075, 0.24 * k + 0.12], [0.03, 0.24 * k + 0.17], [0, 0.24 * k + 0.175]], M.paint(color, { wear: 0.45, rough: 0.28 }), { at: [0, y, 0], sides: 26 });
  m.lathe([[0.075, 0.19 * k], [0.16 * k, 0.155 * k], [0.32 * k, 0.078 * k], [0.415 * k, 0.005], [0.42 * k, 0]], M.paint(0xd0cab8, { rough: 0.3, wear: 0.25 }), { at: [0, y, 0], sides: 26 });
  m.lathe([[0, -0.05], [0.07, -0.035], [0.1, 0.02], [0.075, 0.1], [0.045, 0.13]], glowOf(state, glow, 3.2), { at: [0, y + 0.02, 0], sides: 12, crease: 60 });
  shine(m, [0, y - 0.25, 0], state, glow, 4.6, 16);
});

/** Opal globes on a brass stem: the officers' deck, the cinema foyer, the better end of the street */
export const globeLamp = prop((m, drop: number, globes: number = 3, state: LampState = 'lit', glow: number = 0xffd9a8) => {
  rose(m, 0.15);
  m.cyl(0.018, drop - 0.3, BRASS, { at: [0, -drop + 0.3, 0], sides: 8, bevel: 0 });
  m.lathe([[0, -0.1], [0.03, -0.09], [0.055, -0.03], [0.03, 0.03], [0.06, 0.06], [0.02, 0.12]], BRASS, { at: [0, -drop + 0.26, 0], sides: 12 });
  const n = Math.max(1, globes);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const reach = n === 1 ? 0 : 0.42;
    const [x, z] = [Math.cos(a) * reach, Math.sin(a) * reach];
    const y = -drop + (n === 1 ? -0.05 : 0.02);
    if (n > 1) m.tube([[0, -drop + 0.26, 0], [x * 0.5, -drop + 0.2, z * 0.5], [x * 0.95, -drop + 0.32, z * 0.95], [x, y + 0.2, z]], 0.012, BRASS, { sides: 6, segments: 9 });
    m.lathe([[0.05, 0], [0.065, 0.02], [0.065, 0.05], [0.02, 0.08]], BRASS, { at: [x, y + 0.13, z], sides: 12 });
    m.ball(0.15, i === 1 && state === 'faulty' ? glowOf('faulty', glow, 1.7) : glowOf(state === 'dead' ? 'dead' : 'lit', glow, 1.7), { at: [x, y, z], sides: 16 });
  }
  shine(m, [0, -drop - 0.35, 0], state, glow, 4.2, 16);
});

/** Four-sided street lantern on a chain */
export const lanternLamp = prop((m, drop: number, state: LampState = 'lit', color: number = 0x232a2b, glow: number = 0xffb870) => {
  rose(m, 0.13);
  chain(m, [0, -0.05, 0], drop - 0.62);
  const y = -drop;
  const frame = M.cast(color, { wear: 0.6 });
  m.lathe([[0, 0.6], [0.022, 0.58], [0.035, 0.53], [0.015, 0.49], [0.05, 0.46], [0.09, 0.42], [0.27, 0.27], [0.285, 0.24], [0.25, 0.235]].reverse() as [number, number][], frame, { at: [0, y, 0], sides: 4, crease: 20, rot: [0, 45, 0] });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.tube([[a * 0.17, y + 0.25, b * 0.17], [a * 0.115, y - 0.17, b * 0.115]], 0.011, frame, { sides: 4 });
  m.lathe([[0, -0.29], [0.018, -0.27], [0.03, -0.235], [0.06, -0.215], [0.175, -0.19], [0.175, -0.165], [0, -0.165]], frame, { at: [0, y, 0], sides: 4, crease: 20, rot: [0, 45, 0] });
  const pane = state === 'dead' ? M.glass(0xb0a68c, 0.5) : M.glass(0xffdca8, 0.35, { glow: 0.25, glowMode: state === 'faulty' ? 'faulty' : 'steady' });
  m.lathe([[0.155, -0.165], [0.235, 0.24]], pane, { at: [0, y, 0], sides: 4, crease: 20, rot: [0, 45, 0] });
  m.lathe([[0, -0.1], [0.035, -0.08], [0.05, 0], [0.03, 0.09], [0, 0.12]], glowOf(state, glow, 3.4), { at: [0, y, 0], sides: 10 });
  shine(m, [0, y - 0.4, 0], state, glow, 3.8, 14);
});

/** Ribbed high-bay reflector in a cage: docks and foundries */
export const highBay = prop((m, drop: number, state: LampState = 'lit', color: number = 0x5b605c, glow: number = 0xffb468) => {
  const y = -drop;
  block(m, 0.26, 0.05, 0.2, IRON, { at: [0, -0.05, 0] });
  for (const s of [-1, 1]) chain(m, [s * 0.09, -0.04, 0], drop - 0.8);
  m.tube([[0.06, -0.04, 0.06], [0.16, -drop * 0.5, 0.08], [0.05, y + 0.72, 0.04]], 0.012, FLEX, { sides: 4 });
  block(m, 0.3, 0.05, 0.1, IRON, { at: [0, y + 0.74, 0] });
  m.cyl(0.13, 0.32, M.paint(color, { wear: 0.6 }), { at: [0, y + 0.42, 0], sides: 14, bevel: 0.02 });
  // Cooling fins round the ballast
  for (let i = 0; i < 8; i++) m.box(0.07, 0.24, 0.012, M.paint(color, { wear: 0.7 }), { at: [Math.cos((i / 8) * 6.283) * 0.15, y + 0.46, Math.sin((i / 8) * 6.283) * 0.15], rot: [0, -i * 45, 0], bevel: 0 });
  m.lathe([[0.45, 0], [0.465, 0.015], [0.46, 0.04], [0.36, 0.2], [0.24, 0.35], [0.13, 0.43]], M.steel(0x8a9092, { wear: 0.6, rough: 0.42 }), { at: [0, y, 0], sides: 16 });
  m.lathe([[0.13, 0.4], [0.23, 0.33], [0.35, 0.18], [0.45, 0.002]], M.steel(0xb4b8b6, { rough: 0.25, wear: 0.2 }), { at: [0, y, 0], sides: 16 });
  m.lathe([[0, 0.02], [0.24, 0.035], [0.3, 0.12], [0.2, 0.2]], glowOf(state, glow, 3), { at: [0, y, 0], sides: 16, crease: 50 });
  const rod = M.steel(0x4f5557, { wear: 0.7 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    m.tube([[c * 0.45, y + 0.01, s * 0.45], [c * 0.3, y - 0.09, s * 0.3], [-c * 0.3, y - 0.09, -s * 0.3], [-c * 0.45, y + 0.01, -s * 0.45]], 0.008, rod, { sides: 3, corner: 0.08 });
  }
  shine(m, [0, y - 0.3, 0], state, glow, 5.4, 19);
});

/** Fluorescent fitting on two chains, one tube of two always a little tired */
export const tubeLamp = prop((m, len: number = 1.6, drop: number = 0.8, state: LampState = 'lit', glow: number = 0xe6ecd8, housing: number = 0xa7a899) => {
  const y = -drop;
  for (const s of [-1, 1]) {
    if (drop > 0.35) chain(m, [s * len * 0.36, 0, 0], drop - 0.13, 0.008);
    else m.box(0.05, drop, 0.05, ROSE, { at: [s * len * 0.36, -drop + 0.1, 0], bevel: 0 });
  }
  m.tube([[len * 0.3, 0, 0.02], [len * 0.22, -drop * 0.55, 0.05], [len * 0.16, y + 0.12, 0]], 0.009, FLEX, { sides: 3 });
  moulding(m, [[-0.17, 0.0], [-0.16, 0.015], [-0.06, 0.05], [0.06, 0.05], [0.16, 0.015], [0.17, 0], [0.175, 0.012], [0.07, 0.12], [-0.07, 0.12], [-0.175, 0.012]].map(([a, b]) => [a, b] as [number, number]), len, M.paint(housing, { wear: 0.5, rough: 0.4 }), { at: [0, y, 0], closed: true, ends: true, bevel: 0.004 });
  for (const s of [-1, 1]) {
    const mine: LampState = state === 'lit' && s > 0 && len < 1.5 ? 'faulty' : state;
    m.cyl(0.019, len - 0.12, glowOf(mine, glow, 3.4), { at: [len / 2 - 0.06, y + 0.005, s * 0.075], rot: [0, 0, 90], sides: 7, bevel: 0 });
    for (const e of [-1, 1]) m.box(0.035, 0.07, 0.05, M.plastic(0xb9b5a6), { at: [e * (len / 2 - 0.045), y - 0.02, s * 0.075], bevel: 0 });
  }
  shine(m, [0, y - 0.25, 0], state, glow, 4.4, 15);
});

/** Ring of small shaded lamps on three rods: the chart rooms and the captain's table */
export const ringLamp = prop((m, drop: number, r: number = 1.1, state: LampState = 'lit', glow: number = 0xffca86, shade: number = 0x223044) => {
  rose(m, 0.2);
  const y = -drop;
  const n = Math.max(6, Math.round(r * 7));
  m.lathe([[0, 0.02], [0.05, 0], [0.08, 0.07], [0.04, 0.14], [0.02, 0.2]], BRASS, { at: [0, -0.5, 0], sides: 14 });
  m.cyl(0.02, 0.4, BRASS, { at: [0, -0.4, 0], sides: 8, bevel: 0 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    m.tube([[Math.cos(a) * 0.05, -0.44, Math.sin(a) * 0.05], [Math.cos(a) * r, y + 0.05, Math.sin(a) * r]], 0.01, BRASS, { sides: 5 });
  }
  const ring = (rr: number, h: number, t: number): V3[] => Array.from({ length: 28 }, (_, i) => [Math.cos((i / 28) * 6.2832) * rr, h, Math.sin((i / 28) * 6.2832) * rr] as V3).map((p) => [p[0], p[1] + t, p[2]]);
  m.tube(ring(r, y + 0.04, 0), 0.026, BRASS, { sides: 6, segments: 28, closed: true });
  m.tube(ring(r * 0.62, y - 0.1, 0), 0.016, BRASS, { sides: 5, segments: 24, closed: true });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    m.tube([[Math.cos(a) * r, y + 0.04, Math.sin(a) * r], [Math.cos(a) * r * 0.62, y - 0.1, Math.sin(a) * r * 0.62]], 0.009, BRASS, { sides: 4 });
  }
  const cup = M.paint(shade, { rough: 0.35, wear: 0.3 });
  const inside = M.paint(0xc9b27c, { rough: 0.3, wear: 0.1 });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const at: V3 = [Math.cos(a) * r, y - 0.13, Math.sin(a) * r];
    m.lathe([[0.1, 0], [0.105, 0.01], [0.045, 0.12], [0.02, 0.15], [0.012, 0.19]], cup, { at, sides: 9 });
    m.lathe([[0.03, 0.11], [0.098, 0.002]], inside, { at, sides: 9 });
    m.ball(0.042, glowOf(state === 'faulty' && i % 3 === 0 ? 'faulty' : state === 'dead' ? 'dead' : 'lit', glow, 3), { at: [at[0], at[1] + 0.02, at[2]], sides: 6 });
  }
  shine(m, [0, y - 0.45, 0], state, glow, 5.4, 19);
});

/** Grow light over a bed: reflector hood on two pulleys, pinkish white */
export const growLamp = prop((m, len: number = 2, drop: number = 1.4, state: LampState = 'lit', glow: number = 0xf2b6c4) => {
  const y = -drop;
  const hood = M.steel(0x9aa09c, { wear: 0.5, rough: 0.4 });
  moulding(m, [[-0.3, 0], [-0.16, 0.13], [0.16, 0.13], [0.3, 0], [0.312, 0.006], [0.17, 0.15], [-0.17, 0.15], [-0.312, 0.006]].map(([a, b]) => [a, b] as [number, number]), len, hood, { at: [0, y, 0], closed: true, bevel: 0 });
  for (const e of [-1, 1]) m.plate([[-0.3, 0], [0.3, 0], [0.17, 0.15], [-0.17, 0.15]], 0.012, hood, { at: [e * (len / 2), y, 0], rot: [0, 90, 0], bevel: 0 });
  for (const s of [-0.13, 0, 0.13]) m.cyl(0.022, len - 0.14, glowOf(s === 0 && state === 'lit' ? 'lit' : state, s === 0 ? 0xffe2c8 : glow, 3), { at: [len / 2 - 0.07, y + 0.055, s], rot: [0, 0, 90], sides: 6, bevel: 0 });
  block(m, 0.34, 0.08, 0.14, M.plastic(0x4a4f4a), { at: [len * 0.16, y + 0.15, 0] });
  for (const s of [-1, 1]) {
    const x = s * len * 0.36;
    m.tube([[x, y + 0.15, -0.14], [x, y + 0.42, 0], [x, y + 0.15, 0.14]], 0.008, CHAIN, { sides: 3, corner: 0.03 });
    m.cyl(0.06, 0.03, IRON, { at: [x, -0.12, -0.015], rot: [90, 0, 0], sides: 12, bevel: 0 });
    block(m, 0.05, 0.1, 0.07, IRON, { at: [x, -0.1, 0] });
    m.tube([[x + 0.03, -0.12, 0.02], [x, y + 0.42, 0]], 0.012, M.cloth(0x9a8f74), { sides: 3 });
  }
  shine(m, [0, y - 0.2, 0], state, glow, 4.2, 14);
});

/** The company's idea of a lamp: a flat white disc, nothing to hold on to */
export const discLamp = prop((m, r: number = 0.7, drop: number = 0.5, state: LampState = 'lit', glow: number = 0xe8f0f4) => {
  const y = -drop;
  if (drop > 0.12) {
    m.cyl(0.05, 0.03, M.gloss(0xc6c8c6), { at: [0, -0.03, 0], sides: 14, bevel: 0 });
    for (let i = 0; i < 3; i++) m.tube([[0, -0.02, 0], [Math.cos(i * 2.094) * r * 0.7, y + 0.05, Math.sin(i * 2.094) * r * 0.7]], 0.005, M.steel(0xa8adae), { sides: 3 });
  }
  m.lathe([[r * 0.93, 0], [r, 0.012], [r, 0.045], [r * 0.96, 0.06], [0, 0.065]], M.gloss(0xc9cbc8, { rough: 0.3, wear: 0.1 }), { at: [0, y, 0], sides: 30 });
  m.lathe([[0, -0.004], [r * 0.93, 0]], state === 'dead' ? M.gloss(0x9a9d9c) : M.glow(glow, 2.2, state === 'faulty' ? 'faulty' : 'steady'), { at: [0, y, 0], sides: 30 });
  shine(m, [0, y - 0.2, 0], state, glow, 4.8, 17);
});

/** Oval caged lamp screwed straight to a low roof */
export const hatchLamp = prop((m, state: LampState = 'lit', glow: number = 0xffca92, paint: number = 0x4c5552) => {
  const body = M.paint(paint, { wear: 0.6 });
  m.plate(roundRect(0.62, 0.34, 0.16, 4), 0.09, body, { at: [0, 0, 0], rot: [90, 0, 0], bevel: 0.015 });
  m.plate(roundRect(0.48, 0.22, 0.105, 4), 0.09, glowOf(state, glow, 2.6), { at: [0, -0.08, 0], rot: [90, 0, 0], bevel: 0.04 });
  const rod = M.steel(0x6a7072, { wear: 0.6 });
  for (const x of [-0.16, 0, 0.16]) wire(m, [[x, -0.07, -0.13], [x, -0.19, -0.1], [x, -0.19, 0.1], [x, -0.07, 0.13]], 0.008, rod, { corner: 0.03 });
  wire(m, [[-0.27, -0.07, 0], [-0.23, -0.2, 0], [0.23, -0.2, 0], [0.27, -0.07, 0]], 0.008, rod, { corner: 0.04 });
  wire(m, [[0.31, -0.03, 0], [0.7, -0.03, 0]], 0.018, M.steel(0x6f7476));
  shine(m, [0, -0.45, 0], state, glow, 3.6, 13);
});

// ------------------------------------------------------------------ fan, hoist, loudspeakers, banner, bridge

/** Rod and motor of a ceiling fan; its blades are `fanRotor`, put as an actor at the same place */
export const fanBody = prop((m, drop: number = 1.1, color: number = 0x3a2f24) => {
  rose(m, 0.16);
  m.cyl(0.022, drop - 0.2, BRASS, { at: [0, -drop + 0.2, 0], sides: 8, bevel: 0 });
  m.lathe([[0.07, 0.16], [0.17, 0.14], [0.2, 0.09], [0.2, 0.02], [0.12, 0]].reverse() as [number, number][], M.paint(color, { wear: 0.4, rough: 0.35 }), { at: [0, -drop + 0.04, 0], sides: 20 });
  m.tube([[0.06, -drop - 0.1, 0.05], [0.06, -drop - 0.55, 0.05]], 0.004, BRASS, { sides: 3 });
  m.ball(0.018, M.wood(0x6a4526), { at: [0.06, -drop - 0.56, 0.05], sides: 6 });
});

export const fanRotor = prop((m, r: number = 1.05, wood: number = 0x5a3c22) => {
  m.lathe([[0, -0.1], [0.06, -0.09], [0.12, -0.04], [0.12, 0.02], [0, 0.02]], BRASS, { sides: 18 });
  for (let i = 0; i < 5; i++) {
    const a = i * 72;
    m.plate([[0.05, -0.03], [0.24, -0.05], [0.3, 0.05], [0.05, 0.03]], 0.012, BRASS, { rot: [78, a, 0], bevel: 0 });
    m.plate([[0.22, -0.075], [r * 0.6, -0.1], [r * 0.96, -0.085], [r, -0.02], [r * 0.96, 0.07], [r * 0.6, 0.085], [0.22, 0.06]], 0.014, M.wood(wood, { wear: 0.5 }), { at: [0, 0.004, 0], rot: [80, a, 0], bevel: 0.004 });
  }
});

/** Hangs a turning ceiling fan. `turns` per second; 0.35 is a lazy one. Each is a draw call: a handful per map. */
export function ceilingFan(s: Spot, x: number, z: number, ceiling: number, opts: { drop?: number; r?: number; turns?: number } = {}): void {
  const drop = opts.drop ?? 1.1;
  s.put(fanBody(drop), x, z, 0, { abs: ceiling, over: true, solid: false });
  const turns = opts.turns ?? 0.35;
  s.actor(fanRotor(opts.r ?? 1.05), x, z, 0, (o, t) => {
    o.rotation.y = t * turns * Math.PI * 2;
    // Never quite balanced
    o.rotation.x = Math.sin(t * turns * 6.283) * 0.012;
    o.updateMatrix();
  }, { abs: ceiling - drop });
}

const LOAD = print('ceil-swl', 256, 96, (g, w, h) => {
  g.fillStyle = '#c9a23a';
  g.fillRect(0, 0, w, h);
  text(g, 'Safe load 2 t', w / 2, 44, 36, '#1c1a16', { font: FONT.sign, weight: 700, align: 'center' });
  text(g, 'and one Tomas', w / 2, 78, 24, '#1c1a16', { font: FONT.marker, align: 'center' });
});

/** Electric hoist on a rail along X, its hook `drop` down. The rail is `len` long. */
export const railHoist = prop((m, len: number = 6, drop: number = 3.2, color: number = TINT.amber, at: number = 0.18) => {
  const rail = M.paint(0x3f4648, { wear: 0.7 });
  moulding(m, [[-0.1, -0.24], [0.1, -0.24], [0.1, -0.215], [0.014, -0.2], [0.014, -0.04], [0.1, -0.025], [0.1, 0], [-0.1, 0], [-0.1, -0.025], [-0.014, -0.04], [-0.014, -0.2], [-0.1, -0.215]], len, rail, { closed: true, ends: true, bevel: 0.004 });
  for (const s of [-1, 1]) m.box(0.03, 0.14, 0.2, M.rubber(0x1c1c1c), { at: [s * (len / 2 - 0.05), -0.22, 0], bevel: 0.01 });
  const x = len * at;
  const body = M.paint(color, { wear: 0.7 });
  // Trolley with its four wheels on the lower flange
  for (const s of [-1, 1]) {
    m.box(0.42, 0.2, 0.02, rail, { at: [x, -0.33, s * 0.135], bevel: 0 });
    for (const e of [-0.13, 0.13]) m.cyl(0.055, 0.04, CHAIN, { at: [x + e, -0.175, s * 0.085], rot: [90, 0, 0], sides: 12, bevel: 0 });
  }
  m.cyl(0.02, 0.32, CHAIN, { at: [x, -0.31, -0.16], rot: [90, 0, 0], sides: 8, bevel: 0 });
  m.cyl(0.16, 0.62, body, { at: [x - 0.31, -0.52, 0], rot: [0, 0, -90], sides: 18, bevel: 0.02 });
  m.box(0.24, 0.3, 0.28, body, { at: [x + 0.4, -0.67, 0], bevel: 0.02 });
  for (let i = 0; i < 4; i++) m.cyl(0.172, 0.02, M.paint(color, { wear: 0.9 }), { at: [x - 0.22 + i * 0.1, -0.52, 0], rot: [0, 0, -90], sides: 18, bevel: 0 });
  m.print(LOAD, 0.36, 0.135, { at: [x - 0.02, -0.52, 0.166] });
  chain(m, [x, -0.66, 0], drop - 0.9, 0.024);
  // Bottom block and hook
  const y = -drop;
  m.box(0.16, 0.2, 0.09, body, { at: [x, y + 0.08, 0], bevel: 0.025 });
  m.tube([[x, y + 0.09, 0], [x, y + 0.02, 0], [x + 0.075, y - 0.04, 0], [x + 0.06, y - 0.14, 0], [x - 0.03, y - 0.16, 0], [x - 0.085, y - 0.09, 0]], 0.022, M.cast(0x3c4042, { wear: 0.8 }), { sides: 6, r2: 0.012, segments: 12 });
  // Pendant control
  m.tube([[x + 0.4, -0.66, 0.06], [x + 0.46, -drop * 0.6, 0.12], [x + 0.44, -drop * 0.86, 0.1]], 0.012, FLEX, { sides: 4 });
  m.box(0.07, 0.24, 0.05, M.plastic(0xb8902c), { at: [x + 0.44, -drop * 0.86 - 0.24, 0.1], bevel: 0.012 });
  for (const [i, c] of [0x2f6a3c, 0x8a2a22, 0x1c1c1c].entries()) m.cyl(0.014, 0.012, M.plastic(c), { at: [x + 0.44, -drop * 0.86 - 0.06 - i * 0.06, 0.125], rot: [90, 0, 0], sides: 8, bevel: 0 });
});

/** Four horns on a post, for halls where nobody listens */
export const speakerCluster = prop((m, drop: number = 1.2, color: number = 0x77796c, horns: number = 4) => {
  block(m, 0.24, 0.04, 0.24, IRON, { at: [0, -0.04, 0] });
  stub(m, 0.035, drop - 0.1, M.steel(0x5d6365, { wear: 0.6 }), { at: [0, -drop + 0.06, 0] });
  m.cyl(0.13, 0.14, IRON, { at: [0, -drop, 0], sides: 12, bevel: 0.015 });
  const horn = M.paint(color, { wear: 0.6, rough: 0.5 });
  for (let i = 0; i < horns; i++) {
    const a = (i / horns) * 360 + 20;
    const c = Math.cos((a * Math.PI) / 180);
    const s = Math.sin((a * Math.PI) / 180);
    const at: V3 = [s * 0.2, -drop + 0.05, c * 0.2];
    m.lathe([[0.05, 0], [0.06, 0.1], [0.1, 0.2], [0.17, 0.3], [0.26, 0.37], [0.27, 0.385]], horn, { at, rot: [104, a, 0], sides: 16 });
    m.lathe([[0.265, 0.383], [0.16, 0.29], [0.08, 0.17], [0, 0.12]], M.paint(0x2a2b28, { wear: 0.3 }), { at, rot: [104, a, 0], sides: 16 });
    m.cyl(0.075, 0.13, M.paint(0x34383a), { at, rot: [-76, a, 0], sides: 10, bevel: 0.01 });
  }
  m.tube([[0.02, -0.05, 0.08], [0.1, -drop * 0.45, 0.12], [0.05, -drop + 0.12, 0.08]], 0.013, FLEX, { sides: 4 });
});

/** Woven emblem: twelve stars round a sleeping ship */
const EMBLEM: PrintRef = print('ceil-emblem', 256, 256, (g, w) => {
  g.translate(w / 2, w / 2);
  g.strokeStyle = '#cdb88a';
  g.fillStyle = '#cdb88a';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(0, 0, 108, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    g.save();
    g.rotate((i / 12) * Math.PI * 2);
    g.translate(0, -82);
    g.beginPath();
    for (let k = 0; k < 8; k++) g.lineTo(Math.cos((k / 8) * 6.283) * (k % 2 ? 4 : 11), Math.sin((k / 8) * 6.283) * (k % 2 ? 4 : 11));
    g.fill();
    g.restore();
  }
  g.beginPath();
  g.moveTo(-62, 8);
  g.quadraticCurveTo(-20, -30, 40, -12);
  g.quadraticCurveTo(70, -4, 72, 8);
  g.quadraticCurveTo(40, 26, -30, 24);
  g.closePath();
  g.fill();
  g.fillRect(-58, 34, 116, 6);
});

/** Long cloth banner on a pole. `ends`: 0 straight, 1 swallow tail, 2 a point. */
export const clothBanner = prop((m, w: number = 1.4, h: number = 4, color: number = TINT.navy, trim: number = 0xa98a4c, ends: number = 1, seed: number = 0) => {
  for (let i = 0; i < seed; i++) m.random();
  const [p, q] = [m.random() * 6, m.random() * 6];
  for (const s of [-1, 1]) m.tube([[s * w * 0.4, 0, 0], [s * w * 0.4, -0.25, 0]], 0.006, FLEX, { sides: 3 });
  m.cyl(0.024, w + 0.24, BRASS, { at: [-(w + 0.24) / 2, -0.27, 0], rot: [0, 0, -90], sides: 8, bevel: 0 });
  for (const s of [-1, 1]) m.ball(0.045, BRASS, { at: [s * (w / 2 + 0.13), -0.27, 0], sides: 8 });
  const fold = (u: number, v: number): number => (Math.sin(u * 11 + p + v * 1.4) * 0.045 + Math.sin(u * 23 + q) * 0.016) * (0.25 + v * 0.95);
  const foot = (u: number): number => (ends === 1 ? Math.abs(u - 0.5) * 2 * 0.12 : ends === 2 ? (1 - Math.abs(u - 0.5) * 2) * 0.12 : 0.06) * h;
  const face = (u: number, v: number): V3 => [(u - 0.5) * w * (1 - v * 0.03), -0.27 - v * (h - 0.12 * h + foot(u)), fold(u, v)];
  const cloth = M.cloth(color, { wear: 0.5 });
  m.surface(10, 9, face, cloth, { leaf: true, sway: (_u, v) => v * v * 0.55 });
  const edge = M.cloth(trim, { wear: 0.4 });
  for (const s of [0, 1]) for (const o of [-0.022, 0.022]) m.surface(1, 9, (u, v) => { const x = s ? 0.86 + u * 0.09 : 0.05 + u * 0.09; const f = face(x, v * 0.985); return [f[0], f[1], f[2] + o]; }, edge, { leaf: true, sway: (_u, v) => v * v * 0.55 });
  m.print(EMBLEM, w * 0.62, w * 0.62, { at: [0, -0.27 - h * 0.36, 0.09] });
  m.print(EMBLEM, w * 0.62, w * 0.62, { at: [0, -0.27 - h * 0.36, -0.09], rot: [0, 180, 0] });
});

/**
 * Bundle of cables between two points of a spot, with ties and a couple that sag further than the rest. For long
 * spans high up; `sag` in metres.
 */
export function cableBridge(s: Spot, a: V3, b: V3, opts: { n?: number; sag?: number; tint?: number[]; floor?: number } = {}): void {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const len = Math.hypot(dx, dz);
  s.put(cableSpan(+len.toFixed(1), +(b[1] - a[1]).toFixed(2), opts.n ?? 5, opts.sag ?? len * 0.06, ...(opts.tint ?? [])), (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, (Math.atan2(-dz, dx) * 180) / Math.PI, { y: a[1], over: true, solid: false });
}

const JACKETS = [0x17191a, 0x3c1d17, 0x1b2a34, 0x4e4220, 0x26302a];
const cableSpan = prop((m, len: number, rise: number, n: number, sag: number, ...tint: number[]) => {
  const colors = tint.length ? tint : JACKETS;
  const at = (t: number, k: number): number => rise * t - Math.sin(Math.PI * t) * sag * k;
  const steps = Math.max(5, Math.round(len / 1.9));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    const r = 0.014 + m.random() * 0.016;
    const loose = i >= n - 1 && n > 2 ? 1.35 : 1 + m.random() * 0.03;
    const off = n > 1 ? 0.045 : 0;
    m.tube(Array.from({ length: steps + 1 }, (_, k): V3 => [(k / steps - 0.5) * len, at(k / steps, loose) + Math.sin(a) * off, Math.cos(a) * off]), r, M.rubber(colors[i % colors.length]), { sides: 3, segments: steps });
  }
  if (n > 2) for (let t = 0.12; t < 0.95; t += 2.2 / len) m.cyl(0.072, 0.05, M.rubber(0x2a2c2c), { at: [(t - 0.5) * len, at(t, 1), 0], rot: [0, 0, 90], sides: 5, bevel: 0, open: true });
  for (const t of [0, 1]) {
    const x = (t - 0.5) * len;
    m.box(0.16, 0.22, 0.2, IRON, { at: [x, at(t, 1) - 0.09, 0], bevel: 0 });
  }
});

/** Small painted plate that hangs under a beam on two hooks: bay numbers, warnings, jokes */
export const beamPlate = prop((m, ref: PrintRef, w: number = 1.2, color: number = 0xb8b2a0) => {
  const h = (w * ref.h) / ref.w;
  for (const s of [-1, 1]) wire(m, [[s * w * 0.4, 0, 0], [s * w * 0.4, -0.14, 0]], 0.008, CHAIN);
  for (const turn of [0, 180]) {
    slab(m, w, h, 0.012, M.paint(color, { wear: 0.6 }), { at: [0, -0.14 - h, 0], rot: [0, turn, 0] });
    m.print(ref, w * 0.96, h * 0.92, { at: [0, -0.14 - h / 2, turn ? -0.015 : 0.015], rot: [0, turn, 0] });
  }
});
