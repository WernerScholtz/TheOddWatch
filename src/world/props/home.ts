import { M, TINT, type Matter } from '../stage/matter';
import { type V3, Model, arc, roundRect } from '../stage/model';
import { clothesSamples, foldedCloth } from './homeClothes';
import { kitchenSamples } from './homeKitchen';
import { roomSamples } from './homeRooms';
import { board, bookRow, carcass, clamp, craft, crumple, dice, drape, hang, knob, mix, once, pick, pillow, pull, ringOf, shade, sweep, timber, turnedLeg } from './homeKit';
import type { Samples } from './library';

export * from './homeClothes';
export * from './homeKitchen';
export * from './homeRooms';

/**
 * Homes: beds, chairs, cupboards, lamps, rugs and curtains. Metres, front to +Z, standing on y = 0.
 * Kitchens are in `homeKitchen.ts`, bathrooms, doors, windows, plants, clocks and media in `homeRooms.ts`,
 * clothes on hangers in `homeClothes.ts`.
 */

const LINEN = 0xb9b4a6;
const OAK = 0x7a5a36;
const steel = M.steel(0x868c8e, { wear: 0.4 });

// ------------------------------------------------------------------ sleeping

export type BedState = 'made' | 'slept in' | 'bare';

/** Mattress, sheet, pillow and blanket for a bed `w` x `l` with its head at -Z; mattress underside at y = 0 */
export const bedding = craft((m, w: number, l: number, blanket: number, state: BedState, seed: number = 1, spill: boolean = true) => {
  const r = dice(seed);
  const ticking = M.cloth(state === 'bare' ? 0xa79f8a : LINEN);
  const h = 0.16;
  pillow(m, w, h, l, ticking, { square: 16, cells: 11, piping: M.cloth(state === 'bare' ? 0x5a6a7c : 0xa9a395) });
  if (state === 'bare') {
    for (let i = 0; i < 9; i++) m.box(0.006, 0.002, l - 0.1, M.cloth(0x4f6076), { at: [-w / 2 + ((i + 0.6) * w) / 9.2, h + 0.001, 0], bevel: 0 });
    // Bedding folded on the end of the mattress, the way you leave a bed for somebody else
    m.add(foldedCloth(0.42, 0.34, 4, blanket), { at: [0.02, h, -l / 2 + 0.26], rot: [0, 4, 0] });
    pillow(m, 0.5, 0.11, 0.32, M.cloth(LINEN), { at: [0.02, h + 0.17, -l / 2 + 0.26], rot: [0, -5, 0], wrinkle: 0.008, seed });
    return;
  }
  const wool = M.cloth(blanket);
  if (state === 'made') {
    drape(m, wool, { w: w + 0.016, d: l * 0.72, top: h + 0.012, drop: [0.17, 0.17, 0, 0.15], round: 0.035, ripple: 0.008, cell: 0.07, seed, lift: crumple(r, w, l * 0.7, 3, 0.006) }, { at: [0, 0, l * 0.14 + 0.01] });
    // Sheet folded back over the blanket, sharp as a letter
    drape(m, M.cloth(LINEN), { w: w + 0.036, d: 0.2, top: h + 0.026, drop: [0.15, 0.15, 0, 0], round: 0.04, ripple: 0.004, cell: 0.05, seed }, { at: [0, 0, -l * 0.22 + 0.1] });
    // Spare blanket across the foot
    drape(m, M.cloth(shade(blanket, 0.62)), { w: w + 0.04, d: 0.34, top: h + 0.027, drop: [0.16, 0.16, 0, 0], round: 0.04, ripple: 0.006, cell: 0.06, seed: seed + 1 }, { at: [0, 0, l * 0.32] });
    pillow(m, w * 0.68, 0.13, 0.4, M.cloth(0xc4bfb0), { at: [0, h, -l / 2 + 0.25], wrinkle: 0.006, seed, square: 2.8 });
    return;
  }
  // Slept in: thrown back towards one side, half on the floor
  const side = r() > 0.5 ? 1 : -1;
  const folds = crumple(r, w * 1.3, l * 0.7, 17, 0.06);
  const lip = (x: number) => 0.05 * Math.sin(x * 7 + seed) + side * x * 0.28;
  drape(m, M.cloth(0xc4bfb0), { w: w - 0.03, d: l * 0.8, top: h + 0.012, drop: [0.05, 0.05, 0, 0], round: 0.05, ripple: 0.01, cell: 0.075, seed, lift: ((f) => (x: number, z: number) => f(x, z) * clamp(-z * 5 - 0.4))(crumple(r, w, l, 12, 0.02)) }, { at: [0, 0, l * 0.06] });
  const d = l * 0.52;
  drape(
    m,
    wool,
    {
      w: w + 0.02, d, top: h + 0.02, drop: !spill ? [0.1, 0.1, 0, 0.05] : side > 0 ? [0.1, 0.34, 0, 0.16] : [0.34, 0.1, 0, 0.16], round: 0.035, ripple: 0.05, cell: 0.05, seed,
      // The thrown-back edge lies in a thick roll
      lift: (x, z) => folds(x, z) + 0.075 * Math.exp(-Math.pow((z + d / 2 - 0.07 - lip(x)) / 0.075, 2)) + 0.004,
    },
    { at: [side * 0.02, 0, l / 2 - d / 2 + 0.012], rot: [0, side * 2, 0] }
  );
  pillow(m, w * 0.66, 0.13, 0.4, M.cloth(0xc4bfb0), { at: [-side * 0.05, h, -l / 2 + 0.25], rot: [0, side * 9, 0], wrinkle: 0.016, dent: 0.05, seed, square: 2.8 });
});

/** Single bed on turned posts with a panelled headboard. 0.98 x 2.08 m, head at -Z. */
export const woodenBed = craft((m, wood: number, blanket: number, state: BedState, seed: number = 1) => {
  const c = timber(wood, { wear: 0.4 });
  const w = 0.98;
  const l = 2.08;
  for (const [z, h] of [[-l / 2 + 0.03, 0.98], [l / 2 - 0.03, 0.66]]) {
    for (const s of [-1, 1]) {
      board(m, 0.055, h, 0.055, c, { at: [s * (w / 2 - 0.03), 0, z], bevel: 0.008 });
      m.ball(0.032, c, { at: [s * (w / 2 - 0.03), h + 0.022, z] });
    }
    // Bowed top rail over three boards
    const top = arc(0, 0, 1, 118, 62, 10).map(([x, y]): [number, number] => [(x / 0.47) * (w / 2 - 0.05), h - 0.16 + (y - 0.88) * 0.9]);
    m.plate([[-w / 2 + 0.05, h - 0.3], [w / 2 - 0.05, h - 0.3], ...top.reverse()], 0.026, c, { at: [0, 0, z - 0.013], bevel: 0.007 });
    for (let i = 0; i < 5; i++) board(m, 0.075, h - 0.6, 0.014, c, { at: [-w / 2 + 0.16 + i * 0.165, 0.33, z] });
    board(m, w - 0.09, 0.09, 0.024, c, { at: [0, 0.27, z] });
  }
  for (const s of [-1, 1]) board(m, 0.026, 0.13, l - 0.1, c, { at: [s * (w / 2 - 0.02), 0.24, 0] });
  for (let i = 0; i < 9; i++) board(m, w - 0.08, 0.016, 0.07, M.wood(shade(wood, 1.15)), { at: [0, 0.335, -l / 2 + 0.17 + i * 0.217] });
  m.add(bedding(0.9, l - 0.13, blanket, state, seed), { at: [0, 0.35, 0] });
  m.solid(w, 0.56, l);
});

/** Crew bed of bent steel tube with a name strip on the foot. 0.95 x 2.05 m, head at -Z. */
export const crewBed = craft((m, paint: number, blanket: number, state: BedState, seed: number = 1) => {
  const c = M.paint(paint, { wear: 0.55 });
  const w = 0.93;
  const l = 2.03;
  for (const [z, h] of [[-l / 2, 0.86], [l / 2, 0.62]]) {
    m.tube([[-w / 2, 0.02, z], [-w / 2, h, z], [w / 2, h, z], [w / 2, 0.02, z]], 0.017, c, { corner: 0.12 });
    m.tube([[-w / 2, h - 0.17, z], [w / 2, h - 0.17, z]], 0.011, c);
    for (let i = 1; i < 6; i++) m.tube([[-w / 2 + (i * w) / 6, h - 0.17, z], [-w / 2 + (i * w) / 6, h - 0.005, z]], 0.007, c);
    for (const s of [-1, 1]) m.cyl(0.022, 0.03, M.rubber(0x1a1b1c), { at: [(s * w) / 2, 0, z] });
  }
  for (const s of [-1, 1]) {
    m.box(0.022, 0.05, l - 0.02, c, { at: [s * (w / 2 - 0.004), 0.3, 0], bevel: 0.004 });
    for (const z of [-1, 1]) m.box(0.034, 0.085, 0.05, steel, { at: [(s * w) / 2, 0.285, z * (l / 2 - 0.015)], bevel: 0.005 });
  }
  // Wire mesh under the mattress
  for (let i = 0; i < 13; i++) m.tube([[-w / 2, 0.335, -l / 2 + 0.12 + i * 0.15], [w / 2, 0.335, -l / 2 + 0.12 + i * 0.15]], 0.003, steel, { sides: 4 });
  m.add(bedding(0.9, l - 0.07, blanket, state, seed), { at: [0, 0.34, 0] });
  m.solid(w, 0.55, l);
});

/** Two beds above each other with a ladder and a rail. 2.08 m long side to the front, 1.72 m high. */
export const bunkBed = craft((m, paint: number, upper: number, lower: number, upperState: BedState = 'made', lowerState: BedState = 'slept in', seed: number = 1) => {
  const c = M.paint(paint, { wear: 0.6 });
  const l = 2.08;
  const d = 0.92;
  for (const x of [-1, 1]) {
    m.tube([[(x * l) / 2, 0.02, -d / 2], [(x * l) / 2, 1.72, -d / 2], [(x * l) / 2, 1.72, d / 2], [(x * l) / 2, 0.02, d / 2]], 0.021, c, { corner: 0.1 });
    for (const y of [0.55, 1.45]) m.tube([[(x * l) / 2, y, -d / 2], [(x * l) / 2, y, d / 2]], 0.012, c);
    for (const z of [-1, 1]) m.cyl(0.028, 0.035, M.rubber(0x1a1b1c), { at: [(x * l) / 2, 0, (z * d) / 2] });
  }
  for (const y of [0.3, 1.2]) {
    for (const z of [-1, 1]) m.box(l, 0.06, 0.026, c, { at: [0, y, z * (d / 2 - 0.004)], bevel: 0.005 });
    for (let i = 0; i < 9; i++) m.box(0.05, 0.012, d - 0.03, M.steel(0x6a7072), { at: [-l / 2 + 0.16 + i * 0.22, y + 0.044, 0], bevel: 0 });
  }
  m.add(bedding(d - 0.03, l - 0.08, lower, lowerState, seed), { at: [0, 0.355, 0], rot: [0, 90, 0] });
  m.add(bedding(d - 0.03, l - 0.08, upper, upperState, seed + 1), { at: [0, 1.255, 0], rot: [0, 90, 0] });
  // Guard rail at the head end, ladder at the other
  m.tube([[-l / 2, 1.58, d / 2], [0.2, 1.58, d / 2], [0.2, 1.24, d / 2]], 0.013, c, { corner: 0.08 });
  m.tube([[-0.42, 1.58, d / 2], [-0.42, 1.24, d / 2]], 0.01, c);
  const lx = 0.72;
  for (const s of [-1, 1]) m.tube([[lx + s * 0.17, 0.02, d / 2 + 0.2], [lx + s * 0.17, 1.27, d / 2 + 0.05], [lx + s * 0.17, 1.33, d / 2 - 0.02]], 0.014, steel, { corner: 0.03 });
  for (let i = 0; i < 5; i++) m.box(0.34, 0.016, 0.045, M.rubber(0x26282a), { at: [lx, 0.2 + i * 0.235, d / 2 + 0.178 - i * 0.028], bevel: 0.005 });
  // Reading lamp clamped to the lower berth
  m.cyl(0.012, 0.05, steel, { at: [-l / 2, 0.98, d / 2 - 0.12], rot: [0, 0, -90] });
  m.tube([[-l / 2 + 0.05, 0.98, d / 2 - 0.12], [-l / 2 + 0.12, 1.06, d / 2 - 0.16], [-l / 2 + 0.17, 1.02, d / 2 - 0.2]], 0.006, steel);
  m.lathe([[0.05, 0], [0.022, 0.06], [0.0005, 0.065]], M.paint(paint), { at: [-l / 2 + 0.2, 0.97, d / 2 - 0.22], rot: [0, 0, 30] });
  m.solid(l, 0.58, d).solid(l, 0.32, d, [0, 1.2, 0]);
  for (const x of [-1, 1]) m.solid(0.06, 1.7, d, [(x * l) / 2, 0, 0]);
});

/**
 * Two sleeping berths built into a panel, as in a night train: curtains, a lamp, a net shelf, a step. 2.2 x 2.35 x
 * 1.0 m. `curtains` 0 = open, 1 = drawn; the lower one gets the rest. `lit` for a lamp that is still on.
 */
export const berths = craft((m, paint: number, cloth: number, curtains: number = 0.35, lit: boolean = true, seed: number = 1) => {
  const c = M.paint(paint, { wear: 0.45 });
  const inner = M.paint(0x9a917a, { wear: 0.3 });
  const w = 2.2;
  const h = 2.35;
  const d = 1;
  const ow = 1.88;
  const oh = 0.86;
  const hole = (y: number) => roundRect(ow, oh, 0.14, 4).map(([x, q]): [number, number] => [x, q + y]);
  m.plate(roundRect(w, h, 0.05).map(([x, y]): [number, number] => [x, y + h / 2]), 0.05, c, { at: [0, 0, d / 2 - 0.05], bevel: 0.012, holes: [hole(0.68), hole(1.72)] });
  for (const s of [-1, 1]) m.box(0.04, h, d - 0.05, c, { at: [s * (w / 2 - 0.02), 0, -0.025] });
  m.box(w, 0.04, d - 0.05, c, { at: [0, h - 0.04, -0.025] });
  m.box(w - 0.05, h, 0.03, c, { at: [0, 0, -d / 2 + 0.015] });
  [0.68, 1.72].forEach((y, i) => {
    const bed = y - oh / 2 - 0.12;
    m.sheet(w - 0.08, oh + 0.2, inner, { at: [0, bed, -d / 2 + 0.035] });
    for (const s of [-1, 1]) m.sheet(d - 0.1, oh + 0.2, inner, { at: [s * (w / 2 - 0.045), bed, -0.02], rot: [0, -s * 90, 0] });
    m.sheet(w - 0.08, d - 0.1, inner, { at: [0, bed + oh + 0.17, -d / 2 + 0.05], rot: [90, 0, 0] });
    m.box(w - 0.08, 0.04, d - 0.1, M.wood(OAK), { at: [0, bed - 0.03, -0.02] });
    m.add(bedding(0.78, ow - 0.02, i ? shade(cloth, 0.8) : 0x6b6048, i ? 'made' : 'slept in', seed + i, false), { at: [0, bed, -0.06], rot: [0, 90, 0] });
    // Rounded lip round the opening
    const rim = roundRect(ow + 0.02, oh + 0.02, 0.15, 5);
    m.tube(rim.map(([x, q]): V3 => [x, q + y, d / 2 + 0.002]), 0.016, M.polished(0xa58450, { wear: 0.4, rough: 0.3 }), { closed: true, segments: 60 });
    m.tube([[-ow / 2 + 0.04, y + oh / 2 - 0.05, d / 2 - 0.09], [ow / 2 - 0.04, y + oh / 2 - 0.05, d / 2 - 0.09]], 0.008, steel);
    const open = i ? curtains : clamp(1 - curtains);
    const cw = mix(0.26, ow - 0.1, open);
    hang(m, cw, oh - 0.05, M.cloth(cloth), { at: [ow / 2 - 0.05 - cw / 2, y + oh / 2 - 0.05, d / 2 - 0.09], pleats: 11, depth: mix(0.05, 0.024, open), seed: seed + i * 3, sway: 0.05 });
    // Lamp over the pillow, net shelf along the back
    m.box(0.2, 0.05, 0.05, M.paint(TINT.iron), { at: [-ow / 2 + 0.3, y + 0.22, -d / 2 + 0.06], bevel: 0.01 });
    if (lit && i === 0) {
      m.box(0.17, 0.012, 0.04, M.glow(0xffc27a, 2.6), { at: [-ow / 2 + 0.3, y + 0.208, -d / 2 + 0.065], bevel: 0 });
      m.light([-ow / 2 + 0.35, y + 0.1, -0.1], 0xffc27a, 1, 3.2);
    }
    m.box(0.7, 0.015, 0.14, M.wood(OAK), { at: [0.35, y + 0.13, -d / 2 + 0.11], bevel: 0.003 });
    const r = dice(seed + i);
    bookRow(m, 0.04, 0.3, y + 0.145, -d / 2 + 0.17, 0.24, r);
    m.cyl(0.032, 0.09, M.ceramic(0x7e8f96), { at: [0.55, y + 0.145, -d / 2 + 0.1] });
    m.tube([[0, y + 0.21, -d / 2 + 0.18], [0.7, y + 0.21, -d / 2 + 0.18]], 0.004, steel);
  });
  m.box(0.42, 0.04, 0.12, M.paint(TINT.iron, { wear: 0.8 }), { at: [0.6, 1.08, d / 2 + 0.05], bevel: 0.01 });
  m.box(0.42, 0.04, 0.14, M.paint(TINT.iron, { wear: 0.8 }), { at: [0.6, 0.05, d / 2 + 0.06], bevel: 0.01 });
  m.tube([[0.98, 1.06, d / 2], [0.98, 1.06, d / 2 + 0.05], [0.98, 1.5, d / 2 + 0.05], [0.98, 1.5, d / 2]], 0.011, steel, { corner: 0.03 });
  for (const [y, n] of [[1.215, 'A'], [0.175, 'B']] as Array<[number, string]>) {
    m.box(0.16, 0.07, 0.008, M.polished(0xa58450, { wear: 0.5, rough: 0.3 }), { at: [-0.92, y - 0.035, d / 2], bevel: 0.003 });
    m.print(berthMark(n), 0.12, 0.06, { at: [-0.92, y, d / 2 + 0.0105] });
  }
  m.solid(w, h, d);
});
const berthMark = (n: string) =>
  once(`berth-${n}`, 48, 24, (g, w, h) => {
    g.font = 'bold 20px "Arial Narrow", Arial, sans-serif';
    g.fillStyle = '#2a1d0c';
    g.textAlign = 'center';
    g.fillText(`14 ${n}`, w / 2, h - 5);
  });

/** Blanket dropped in a heap, about 0.8 m across: for nests, floors and the ends of beds */
export const blanketHeap = craft((m, color: number, size: number = 0.8, seed: number = 1) => {
  const r = dice(seed);
  const folds = crumple(r, size, size, 22, size * 0.17);
  const a0 = r() * 6;
  m.surface(28, 28, (u, v) => {
    const x = (u - 0.5) * 2;
    const z = (0.5 - v) * 2;
    const q = Math.max(Math.abs(x), Math.abs(z));
    const l = Math.hypot(x, z) || 1;
    // Square cloth pushed together into a rough round, its surplus standing up in folds that run inwards
    const a = Math.atan2(z, x);
    const rad = q * size * (0.46 + 0.045 * Math.sin(a * 3 + a0) + 0.05 * Math.sin(a * 7 - a0));
    const px = (x / l) * rad;
    const pz = (z / l) * rad;
    const tuck = Math.pow(1 - Math.pow(Math.abs(Math.sin(a * 5.5 + a0 + q * 2.4 + Math.sin(a * 2) * 1.2)), 0.7), 1) * size * 0.11 * Math.sin(Math.min(1, q * 1.25) * Math.PI * 0.85) * clamp(q * 3 - 0.3);
    const dome = size * 0.2 * Math.pow(1 - q * q, 0.6);
    return [px, 0.006 + dome * (0.65 + 0.35 * Math.sin(px * 8 + a0)) + Math.max(tuck, folds(px, pz) * Math.pow(1 - q * q * 0.8, 0.6)), pz];
  }, M.cloth(color), { leaf: true });
});

/** Loose pillow, dented by a head */
export const loosePillow = craft((m, color: number = 0xb9b4a6, seed: number = 1) => {
  pillow(m, 0.62, 0.16, 0.42, M.cloth(color), { wrinkle: 0.018, dent: 0.05, seed, square: 2.6 });
});

/** Small cupboard beside a bed: one drawer, one shelf with things on it. 0.42 x 0.56 x 0.36 m. */
export const nightstand = craft((m, wood: number, seed: number = 1) => {
  const c = timber(wood, { wear: 0.4 });
  const w = 0.42;
  const d = 0.36;
  carcass(m, w, 0.42, d, c, { at: [0, 0.12, 0], shelves: [0.24] });
  board(m, w + 0.04, 0.022, d + 0.03, c, { at: [0, 0.54, 0.005], bevel: 0.007 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.cyl(0.013, 0.13, c, { at: [x * (w / 2 - 0.04), 0, z * (d / 2 - 0.04)], r2: 0.02 });
  board(m, w - 0.05, 0.14, 0.02, c, { at: [0, 0.385, d / 2 - 0.005], bevel: 0.004 });
  knob(m, [0, 0.455, d / 2 + 0.004], M.polished(TINT.brass, { rough: 0.35 }));
  bookRow(m, -w / 2 + 0.03, w / 2 - 0.12, 0.142, d / 2 - 0.05, 0.22, dice(seed), { full: 0.7 });
  m.solid(w, 0.56, d);
});

// ------------------------------------------------------------------ sitting

const BUTTON = 0.011;

/** Club chair: fat arms, a loose seat cushion, piping. 0.86 x 0.84 x 0.84 m. `worn` puts tape on one arm. */
export const armchair = craft((m, fabric: number, worn: boolean = false, leather: boolean = false) => {
  const c = leather ? M.leather(fabric, { wear: 0.7 }) : M.cloth(fabric);
  const pipe = leather ? M.leather(shade(fabric, 0.6)) : M.cloth(shade(fabric, 0.65));
  seatFrame(m, 0.86, c, pipe, 1);
  pillow(m, 0.52, 0.19, 0.6, c, { at: [0, 0.262, 0.1], square: 9, dent: 0.045, piping: pipe, cells: 9 });
  if (worn) {
    // Patch's repair: neat, crosswise, and not the right colour
    for (const [z, skew, w, tone] of [[0.17, 0.05, 0.055, 0x7d8484], [0.24, -0.09, 0.05, 0x8d9494], [0.2, 0.1, 0.045, 0x747b7b]]) {
      m.surface(8, 1, (u, v) => {
        const a = mix(-0.75, 1.5, u);
        const r = 0.0925 + (tone & 15) * 0.0001;
        return [0.345 + Math.sin(a) * r, 0.545 + Math.cos(a) * r, z + (u - 0.5) * skew + (0.5 - v) * w];
      }, M.plastic(tone, { rough: 0.38 }));
    }
  }
  m.solid(0.86, 0.44, 0.84).solid(0.86, 0.8, 0.26, [0, 0, -0.3]);
});

/** Sofa for `seats` people with loose cushions, as deep as the armchair. 0.86 + 0.58 per extra seat wide. */
export const sofa = craft((m, fabric: number, seats: number = 2, throwColor: number = -1, seed: number = 1) => {
  const c = M.cloth(fabric);
  const pipe = M.cloth(shade(fabric, 0.65));
  const w = 0.34 + 0.58 * seats;
  seatFrame(m, w, c, pipe, seats);
  const r = dice(seed);
  for (let i = 0; i < seats; i++) {
    const x = -w / 2 + 0.17 + 0.58 * (i + 0.5);
    pillow(m, 0.575, 0.19, 0.6, c, { at: [x, 0.262, 0.1], square: 9, dent: 0.02 + r() * 0.035, piping: pipe, cells: 9, seed: i });
  }
  if (throwColor >= 0) {
    // Blanket over one end of the back
    const x = (r() > 0.5 ? 1 : -1) * (w / 2 - 0.42);
    sweepThrow(m, x, 0.5, throwColor, seed);
  }
  m.solid(w, 0.44, 0.84).solid(w, 0.8, 0.26, [0, 0, -0.3]);
});

/** Knitted blanket over the back and seat of a chair */
function sweepThrow(m: Model, x: number, w: number, color: number, seed: number): void {
  const r = dice(seed);
  const folds = crumple(r, w, 1.2, 9, 0.022, Math.PI / 2);
  const path: V2s = [[-0.455, 0.42], [-0.452, 0.7], [-0.43, 0.85], [-0.32, 0.895], [-0.19, 0.86], [-0.125, 0.7], [-0.09, 0.52], [0, 0.487], [0.14, 0.487], [0.32, 0.478]];
  const at = (t: number): [number, number, number, number] => {
    const f = clamp(t) * (path.length - 1);
    const i = Math.min(path.length - 2, Math.floor(f));
    const [z0, y0] = path[i];
    const [z1, y1] = path[i + 1];
    const l = Math.hypot(z1 - z0, y1 - y0);
    return [mix(z0, z1, f - i), mix(y0, y1, f - i), -(y1 - y0) / l, (z1 - z0) / l];
  };
  for (let k = 0; k < 5; k++) {
    const c = M.cloth(k % 2 ? shade(color, 1.35) : color);
    m.surface(12, 5, (u, v) => {
      const t = 1 - (k + v) / 5;
      const [z, y, nz, ny] = at(t);
      const q = 0.012 + folds((u - 0.5) * w, (t - 0.5) * 1.2) + 0.01 * Math.sin(u * 17 + t * 3);
      return [x + (u - 0.5) * w * (1 + 0.05 * Math.sin(t * 5)) + t * 0.05, y + ny * q, z + nz * q];
    }, c, { leaf: true, rot: [0, 0, 0] });
  }
  // Tassels along the front edge
  for (let i = 0; i < 9; i++) m.tube([[x - w / 2 + (i * w) / 8 + 0.05, 0.488, 0.32], [x - w / 2 + (i * w) / 8 + 0.055, 0.476, 0.37]], 0.004, M.cloth(color), { r2: 0.007, sides: 4 });
}
type V2s = Array<[number, number]>;

/** Base, back and rolled arms shared by armchair and sofa */
function seatFrame(m: Model, w: number, c: Matter, pipe: Matter, seats: number): void {
  const wood = M.wood(0x3a2616);
  for (const x of [-1, 1]) for (const z of [-0.34, 0.32]) m.cyl(0.02, 0.1, wood, { at: [x * (w / 2 - 0.09), 0, z], r2: 0.03 });
  m.box(w - 0.06, 0.2, 0.72, c, { at: [0, 0.09, -0.02], bevel: 0.03 });
  for (const s of [-1, 1]) {
    // Arm: a roll on a slab, a round face with a button in front
    const x = s * (w / 2 - 0.085);
    m.box(0.13, 0.44, 0.74, c, { at: [x, 0.09, -0.0], bevel: 0.03 });
    const roll = (): V2s => arc(0, 0, 0.088, 0, 330, 11);
    sweep(m, [[x, 0.545, -0.4], [x, 0.55, 0], [x, 0.54, 0.38]], roll, c, { steps: 5 });
    m.cyl(0.078, 0.012, c, { at: [x, 0.54, 0.378], rot: [90, 0, 0], bevel: 0.01, sides: 16 });
    m.tube(arc(0, 0, 0.084, 0, 340, 14).map(([a, b]): V3 => [x + a, 0.54 + b, 0.382]), 0.006, pipe, { sides: 5, closed: true, segments: 18 });
    m.ball(BUTTON, pipe, { at: [x, 0.54, 0.391], sides: 8 });
  }
  // Back leans and has a soft roll on top
  m.box(w - 0.12, 0.62, 0.16, c, { at: [0, 0.2, -0.33], rot: [-9, 0, 0], bevel: 0.05 });
  const bw = (w - 0.34) / seats;
  for (let i = 0; i < seats; i++) {
    const x = -w / 2 + 0.17 + bw * (i + 0.5);
    pillow(m, bw - 0.004, 0.17, 0.5, c, { at: [x, 0.62, -0.31], rot: [81, 0, 0], square: 7, piping: pipe, cells: 9, wrinkle: 0.008, seed: i + 2 });
  }
}

/** High-backed chair with wings, buttons and wooden feet, for reading in. 0.78 x 1.12 x 0.82 m. */
export const wingChair = craft((m, fabric: number, leather: boolean = false) => {
  const c = leather ? M.leather(fabric, { wear: 0.6 }) : M.cloth(fabric);
  const dark = leather ? M.leather(shade(fabric, 0.6)) : M.cloth(shade(fabric, 0.6));
  const wood = M.wood(0x4a2e1a);
  for (const x of [-1, 1]) {
    m.lathe([[0.012, 0], [0.018, 0.02], [0.012, 0.05], [0.026, 0.16], [0.03, 0.2]], wood, { at: [x * 0.29, 0, 0.3] });
    m.tube([[x * 0.28, 0.2, -0.3], [x * 0.3, 0.01, -0.38]], 0.022, wood, { r2: 0.013 });
  }
  m.box(0.66, 0.17, 0.68, c, { at: [0, 0.17, 0], bevel: 0.03 });
  pillow(m, 0.55, 0.16, 0.6, c, { at: [0, 0.33, 0.04], square: 9, dent: 0.03, piping: dark });
  // Back with a bowed top, buttoned
  const back = [[-0.29, 0], [0.29, 0], [0.33, 0.45], ...arc(0, 0.32, 0.42, 44, 136, 8), [-0.33, 0.45]] as V2s;
  m.plate(back, 0.12, c, { at: [0, 0.32, -0.3], rot: [-13, 0, 0], bevel: 0.04 });
  for (const [x, y] of [[-0.16, 0.36], [0, 0.36], [0.16, 0.36], [-0.08, 0.5], [0.08, 0.5], [-0.16, 0.62], [0, 0.62], [0.16, 0.62]]) m.ball(0.013, dark, { at: [x, 0.347 + y * 0.974, -0.176 - y * 0.225], scale: [1, 1, 0.7], sides: 8 });
  for (const s of [-1, 1]) {
    // Wing flows down into the arm
    const wing: V2s = [[-0.36, 0.3], [0.3, 0.3], [0.31, 0.6], [0.27, 0.64], [0.02, 0.635], [-0.05, 0.69], [-0.07, 0.8], [-0.12, 0.92], [-0.21, 1.0], [-0.33, 1.05], [-0.44, 1.03], [-0.4, 0.8]];
    m.plate(wing.map(([z, y]): [number, number] => [-z, y]), 0.075, c, { at: [s * 0.325 - 0.0375, 0, 0], rot: [0, 90, 0], bevel: 0.028 });
    m.cyl(0.048, 0.03, c, { at: [s * 0.325, 0.592, 0.295], rot: [90, 0, 0], bevel: 0.012 });
    m.ball(BUTTON, dark, { at: [s * 0.325, 0.592, 0.328], sides: 8 });
  }
  m.solid(0.74, 0.6, 0.7).solid(0.72, 1.08, 0.24, [0, 0, -0.3]);
});

/** Rocking chair with turned spindles and a tied-on cushion. 0.62 x 1.1 x 0.95 m. */
export const rockingChair = craft((m, wood: number, cushion: number) => {
  const c = timber(wood, { wear: 0.6 });
  for (const s of [-1, 1]) {
    const x = s * 0.24;
    // Rocker
    sweep(m, arc(0, 1.42, 1.4, 247, 292, 6).map(([z, y]): V3 => [x, y, z]), () => ringOf(0.026, 0.05, 0.01, 1), c, { steps: 10 });
    m.tube([[x, 0.05, 0.22], [x, 0.24, 0.2], [x * 1.12, 0.42, 0.2], [x * 1.16, 0.64, 0.18]], 0.018, c, { corner: 0 });
    m.tube([[x, 0.06, -0.24], [x * 0.98, 0.42, -0.2]], 0.018, c);
    // Back posts lean well back
    m.lathe([[0.017, 0], [0.02, 0.1], [0.014, 0.16], [0.02, 0.22], [0.018, 0.5], [0.013, 0.56], [0.021, 0.62], [0.012, 0.68], [0.0005, 0.72]], c, { at: [x * 0.98, 0.42, -0.2], rot: [-17, 0, 0] });
    sweep(m, [[x * 1.0, 0.63, -0.27], [x * 1.18, 0.655, -0.05], [x * 1.22, 0.65, 0.12], [x * 1.18, 0.63, 0.25]], (t) => ringOf(0.045 + t * 0.018, 0.024, 0.01, 2), c, { steps: 8 });
    m.tube([[x, 0.2, 0.2], [x, 0.22, -0.22]], 0.01, c);
    m.tube([[x * 1.05, 0.43, 0.02], [x * 1.16, 0.65, 0.02]], 0.01, c);
  }
  m.tube([[-0.24, 0.25, 0.2], [0.24, 0.25, 0.2]], 0.011, c);
  m.tube([[-0.24, 0.17, 0.21], [0.24, 0.17, 0.21]], 0.011, c);
  m.plate([[-0.25, -0.24], [0.25, -0.24], [0.28, 0.2], [0.2, 0.25], [-0.2, 0.25], [-0.28, 0.2]], 0.03, c, { at: [0, 0.4, 0], rot: [90, 0, 0], bevel: 0.01 });
  // Spindles and a carved crest
  for (let i = 0; i < 6; i++) {
    const x = -0.165 + i * 0.066;
    m.lathe([[0.007, 0], [0.011, 0.16], [0.007, 0.28], [0.011, 0.4], [0.007, 0.55]], c, { at: [x, 0.42, -0.205], rot: [-17, 0, 0], sides: 6 });
  }
  m.plate([[-0.25, 0], [0.25, 0], [0.28, 0.07], ...arc(0, -0.16, 0.36, 50, 130, 8), [-0.28, 0.07]], 0.022, c, { at: [0, 0.945, -0.375], rot: [-17, 0, 0], bevel: 0.007 });
  pillow(m, 0.44, 0.07, 0.42, M.cloth(cushion), { at: [0, 0.43, 0.01], square: 4, piping: M.cloth(shade(cushion, 0.6)), wrinkle: 0.006 });
  for (const s of [-1, 1]) m.tube([[s * 0.2, 0.46, -0.18], [s * 0.225, 0.45, -0.23], [s * 0.25, 0.4, -0.2], [s * 0.24, 0.33, -0.21]], 0.004, M.cloth(shade(cushion, 0.6)));
  m.solid(0.6, 0.48, 0.6).solid(0.56, 1.05, 0.2, [0, 0, -0.33]);
});

/** Kitchen chair of plain or painted wood. `back` 'spindle' has a hoop, 'ladder' has slats. Seat 0.45 m, 0.9 m high. */
export const woodChair = craft((m, color: number, back: 'spindle' | 'ladder' = 'spindle') => {
  const c = timber(color, { wear: 0.5 });
  for (const x of [-1, 1]) {
    m.tube([[x * 0.13, 0.44, 0.13], [x * 0.2, 0.005, 0.2]], 0.016, c, { r2: 0.011 });
    if (back === 'spindle') m.tube([[x * 0.12, 0.44, -0.13], [x * 0.18, 0.005, -0.21]], 0.016, c, { r2: 0.011 });
    else m.tube([[x * 0.18, 0.005, -0.23], [x * 0.17, 0.44, -0.18], [x * 0.17, 0.9, -0.27]], 0.016, c);
    m.tube([[x * 0.172, 0.18, 0.172], [x * 0.16, 0.19, -0.19]], 0.009, c);
  }
  m.tube([[-0.166, 0.185, -0.01], [0.166, 0.185, -0.01]], 0.009, c);
  m.plate([[-0.19, -0.2], ...arc(-0.14, 0.13, 0.08, 180, 100, 3).reverse().map(([x, y]): [number, number] => [x - 0.0, y]).reverse(), [0, 0.225], ...arc(0.14, 0.13, 0.08, 80, 0, 3), [0.19, -0.2]], 0.034, c, { at: [0, 0.462, 0], rot: [90, 0, 0], bevel: 0.012 });
  if (back === 'spindle') {
    m.tube([[-0.165, 0.45, -0.17], [-0.19, 0.62, -0.215], [-0.165, 0.82, -0.265], [0, 0.905, -0.285], [0.165, 0.82, -0.265], [0.19, 0.62, -0.215], [0.165, 0.45, -0.17]], 0.012, c, { sides: 7, segments: 22 });
    for (let i = -2; i <= 2; i++) m.tube([[i * 0.05, 0.45, -0.18], [i * 0.066, 0.9 - Math.abs(i) * Math.abs(i) * 0.018, -0.283 + Math.abs(i) * 0.004]], 0.0065, c);
  } else {
    for (const [y, h] of [[0.56, 0.05], [0.68, 0.05], [0.8, 0.075]]) {
      const z = -0.19 - (y - 0.44) * 0.19;
      m.surface(6, 2, (u, v) => [(u - 0.5) * 0.35, y + v * h, z + 0.008 - Math.cos((u - 0.5) * 2.6) * 0.022], c, { leaf: true });
    }
  }
  m.solid(0.4, 0.46, 0.4).solid(0.4, 0.88, 0.1, [0, 0, -0.22]);
});

/** Square footstool with a buttoned top */
export const footstool = craft((m, fabric: number) => {
  const c = M.cloth(fabric);
  for (const x of [-1, 1]) for (const z of [-1, 1]) turnedLeg(m, [x * 0.17, 0, z * 0.13], 0.2, 0.02, M.wood(0x4a2e1a));
  m.box(0.44, 0.1, 0.36, c, { at: [0, 0.2, 0], bevel: 0.03 });
  pillow(m, 0.44, 0.13, 0.36, c, { at: [0, 0.27, 0], square: 5, dent: 0.02, piping: M.cloth(shade(fabric, 0.6)) });
  m.ball(0.014, M.cloth(shade(fabric, 0.6)), { at: [0, 0.375, 0], scale: [1, 0.5, 1] });
});

/** Beanbag that remembers the last person */
export const beanbag = craft((m, color: number, seed: number = 1) => {
  const folds = crumple(dice(seed), 1, 1, 18, 0.035);
  m.surface(28, 14, (u, v) => {
    const a = u * Math.PI * 2;
    const t = Math.pow(v, 0.85) * Math.PI;
    // Heavy and flat below, pulled up into a back behind the dent
    const top = (1 - Math.cos(t)) / 2;
    const r = Math.max(0.003, Math.pow(Math.sin(t), top < 0.5 ? 0.42 : 0.95)) * (0.44 + 0.02 * Math.sin(a * 6 + seed));
    const back = clamp(0.5 - Math.cos(a) * r * 1.5 + (top - 0.6) * 0.5);
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r - top * top * 0.16;
    const y = top * mix(0.36, 0.78, back * top) - 0.12 * Math.exp(-(x * x * 9 + (z - 0.12) * (z - 0.12) * 16)) * clamp(top * 2 - 0.9);
    const f = folds(x, z) * (0.4 + top * 0.6);
    return [x * (1 + f), Math.max(0, y + f * top), z * (1 + f)];
  }, M.cloth(color, { rough: 0.8 }), { closeU: true, size: [2.6, 1.3] });
  // Seams and the loop somebody dragged it by
  m.tube([[-0.03, 0.77, -0.2], [-0.02, 0.84, -0.21], [0.02, 0.84, -0.21], [0.03, 0.77, -0.2]], 0.008, M.cloth(shade(color, 0.6)));
});

/** Loose cushion, 0.42 m. `pattern`: plain, stripes or a knitted square. */
export const cushion = craft((m, color: number, pattern: 'plain' | 'stripe' | 'button' = 'plain', seed: number = 1) => {
  pillow(m, 0.42, 0.15, 0.42, M.cloth(color), { wrinkle: pattern === 'stripe' ? 0 : 0.01, seed, cells: pattern === 'stripe' ? 14 : 10, piping: M.cloth(shade(color, pattern === 'plain' ? 0.6 : 1.7)) });
  if (pattern === 'button') m.ball(0.014, M.cloth(shade(color, 1.8)), { at: [0, 0.14, 0], scale: [1, 0.6, 1] });
  if (pattern === 'stripe') {
    for (const x of [-0.1, 0, 0.1]) {
      m.surface(1, 14, (u, v) => {
        const z = (0.5 - v) * 0.36;
        const sx = (x + (u - 0.5) * 0.026) / 0.21;
        const sz = z / 0.21;
        const t = Math.pow(Math.max(0, (1 - Math.pow(Math.abs(sx), 2.4)) * (1 - Math.pow(Math.abs(sz), 2.4))), 0.55);
        return [sx * 0.21 * 0.97, 0.057 + 0.093 * t + 0.005, z];
      }, M.cloth(shade(color, 1.9)));
    }
  }
});

// ------------------------------------------------------------------ tables and storage

/** Low table with a shelf under it. 0.9 x 0.42 x 0.5 m. */
export const coffeeTable = craft((m, wood: number, w: number = 0.9, d: number = 0.5) => {
  const c = timber(wood, { wear: 0.6 });
  m.plate(roundRect(w, d, 0.05), 0.028, c, { at: [0, 0.4, 0], rot: [-90, 0, 0], bevel: 0.008 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.tube([[x * (w / 2 - 0.12), 0.4, z * (d / 2 - 0.09)], [x * (w / 2 - 0.05), 0.004, z * (d / 2 - 0.04)]], 0.02, c, { r2: 0.011 });
  board(m, w - 0.26, 0.014, d - 0.16, c, { at: [0, 0.17, 0] });
  m.box(w * 0.3, 0.012, 0.2, M.paper(0x8a9a94), { at: [-0.12, 0.184, 0.02], rot: [0, 8, 0], bevel: 0 });
  m.box(w * 0.29, 0.01, 0.2, M.paper(0xa8876a), { at: [-0.11, 0.196, 0.015], rot: [0, -5, 0], bevel: 0 });
});

/** Small round table on a turned column, for a lamp or a plant. 0.46 m across. */
export const sideTable = craft((m, wood: number, h: number = 0.6) => {
  const c = timber(wood, { wear: 0.4 });
  m.lathe([[0, h - 0.026], [0.2, h - 0.026], [0.23, h - 0.016], [0.232, h - 0.004], [0.222, h], [0, h]], c, { sides: 28 });
  m.lathe([[0.03, 0.14], [0.036, 0.17], [0.02, 0.21], [0.034, 0.3], [0.03, 0.36], [0.017, 0.42], [0.024, h - 0.06], [0.06, h - 0.026]], c, { sides: 12 });
  for (let i = 0; i < 3; i++) {
    const a = (i * 120 + 30) * (Math.PI / 180);
    sweep(m, [[Math.sin(a) * 0.02, 0.2, Math.cos(a) * 0.02], [Math.sin(a) * 0.1, 0.13, Math.cos(a) * 0.1], [Math.sin(a) * 0.17, 0.03, Math.cos(a) * 0.17], [Math.sin(a) * 0.21, 0.012, Math.cos(a) * 0.21]], (t) => ringOf(0.024, mix(0.045, 0.02, t), 0.008, 1), c, { steps: 7 });
  }
  m.solid(0.4, h, 0.4);
});

/** Dining table with turned legs and an apron; worn top. Height 0.75 m. */
export const diningTable = craft((m, w: number, d: number, wood: number) => {
  const c = timber(wood, { wear: 0.7 });
  const n = Math.max(3, Math.round(d / 0.17));
  for (let i = 0; i < n; i++) board(m, w, 0.032, d / n - 0.003, M.wood(shade(wood, 0.92 + m.random() * 0.16), { wear: 0.7 }), { at: [0, 0.718, -d / 2 + ((i + 0.5) * d) / n], bevel: 0.004 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) turnedLeg(m, [x * (w / 2 - 0.07), 0, z * (d / 2 - 0.07)], 0.718, 0.038, c);
  for (const s of [-1, 1]) {
    board(m, w - 0.18, 0.09, 0.02, c, { at: [0, 0.628, s * (d / 2 - 0.06)] });
    board(m, 0.02, 0.09, d - 0.18, c, { at: [s * (w / 2 - 0.06), 0.628, 0] });
  }
  m.solid(w, 0.75, d);
});

/** Desk with a stack of drawers on one side and one of them left open. `w` about 1.2 m, 0.75 high, 0.6 deep. */
export const desk = craft((m, wood: number, w: number = 1.2, openDrawer: number = 1) => {
  const c = timber(wood, { wear: 0.5 });
  const d = 0.6;
  const metal = M.polished(TINT.brass, { rough: 0.4, wear: 0.5 });
  m.plate(roundRect(w, d, 0.03, 2), 0.03, c, { at: [0, 0.72, 0], rot: [-90, 0, 0], bevel: 0.009 });
  m.plate(roundRect(w * 0.52, d * 0.62, 0.015, 1), 0.004, M.leather(0x33473c, { wear: 0.7 }), { at: [-w * 0.1, 0.749, 0.05], rot: [-90, 0, 0], bevel: 0.001 });
  const dw = 0.36;
  const x = w / 2 - dw / 2 - 0.03;
  carcass(m, dw, 0.64, d - 0.06, c, { at: [x, 0.08, 0] });
  for (const s of [-1, 1]) for (const z of [-1, 1]) board(m, 0.04, 0.08, 0.04, c, { at: [x + s * (dw / 2 - 0.025), 0, z * (d / 2 - 0.06)] });
  [0.1, 0.32, 0.53].forEach((y, i) => {
    const out = i === openDrawer ? 0.17 : 0;
    drawer(m, dw - 0.05, i === 0 ? 0.2 : i === 1 ? 0.19 : 0.165, d - 0.1, c, metal, [x, y, d / 2 - 0.03 + out], out > 0);
    if (out > 0) for (let k = 0; k < 3; k++) m.box(0.2, 0.002, 0.14, M.paper([0xc9bfa4, 0xb9b8ae, 0xc2ad84][k]), { at: [x - 0.02 + k * 0.012, y + 0.15 + k * 0.003, d / 2 + 0.05], rot: [k * 5, k * 14 - 12, 0], bevel: 0 });
  });
  for (const z of [-1, 1]) turnedLeg(m, [-w / 2 + 0.06, 0, z * (d / 2 - 0.06)], 0.72, 0.026, c);
  board(m, w - dw - 0.12, 0.1, 0.018, c, { at: [-dw / 2 - 0.01, 0.62, d / 2 - 0.06] });
  board(m, w - dw - 0.12, 0.3, 0.014, c, { at: [-dw / 2 - 0.01, 0.42, -d / 2 + 0.06] });
  m.solid(dw + 0.04, 0.75, d, [x, 0, 0]).solid(w - dw, 0.1, d, [-dw / 2, 0.65, 0]);
});

/** Drawer with its front at z of `at`; `box` shows the inside when it stands open */
function drawer(m: Model, w: number, h: number, d: number, c: Matter, metal: Matter, at: V3, box: boolean): void {
  board(m, w, h, 0.02, c, { at: [at[0], at[1], at[2]], bevel: 0.005 });
  if (w > 0.6) for (const s of [-1, 1]) knob(m, [at[0] + s * w * 0.3, at[1] + h / 2, at[2] + 0.01], metal, 0.015);
  else pull(m, [at[0], at[1] + h * 0.62, at[2] + 0.01], Math.min(0.12, w * 0.4), metal);
  if (!box) return;
  const raw = M.wood(0xa08558);
  for (const s of [-1, 1]) board(m, 0.012, h - 0.03, d * 0.5, raw, { at: [at[0] + s * (w / 2 - 0.02), at[1] + 0.01, at[2] - d * 0.25] });
  board(m, w - 0.04, 0.01, d * 0.5, raw, { at: [at[0], at[1] + 0.012, at[2] - d * 0.25] });
}

/** Desk flap for a small cabin: folds down from the wall on two chains, a shelf of pigeon holes above. 0.8 x 1.35 x 0.42 m. */
export const wallDesk = craft((m, wood: number, seed: number = 1) => {
  const c = timber(wood, { wear: 0.5 });
  carcass(m, 0.8, 0.42, 0.18, c, { at: [0, 0.8, 0.09], shelves: [0.2], uprights: [-0.13, 0.13] });
  board(m, 0.78, 0.024, 0.4, c, { at: [0, 0.752, 0.24], bevel: 0.007 });
  const chain = M.polished(TINT.brass, { rough: 0.4 });
  for (const s of [-1, 1]) {
    m.tube([[s * 0.36, 1.12, 0.175], [s * 0.36, 0.95, 0.3], [s * 0.36, 0.78, 0.41]], 0.004, chain);
    m.box(0.05, 0.004, 0.05, chain, { at: [s * 0.3, 0.777, 0.18], bevel: 0 });
  }
  const r = dice(seed);
  for (const x of [-0.26, 0, 0.26]) {
    for (const y of [0.825, 1.03]) {
      if (r() > 0.72) continue;
      const n = 2 + Math.floor(r() * 4);
      if (r() > 0.4) for (let i = 0; i < n; i++) m.box(0.19, 0.003, 0.12, M.paper(pick(r, [0xc9bfa4, 0xb4b6b0, 0xbfa87c])), { at: [x + (r() - 0.5) * 0.02, y + i * 0.005, 0.09 + (r() - 0.5) * 0.02], rot: [0, (r() - 0.5) * 10, 0], bevel: 0 });
      else for (let i = 0; i < n; i++) m.cyl(0.012, 0.15, M.paper(0xc2b691), { at: [x - 0.05 + i * 0.027, y + 0.013, 0.02], rot: [90, 0, 0], bevel: 0 });
    }
  }
  m.solid(0.8, 0.1, 0.44, [0, 0.72, 0.22]);
});

/** Chest of four drawers with one left open and something hanging out. 0.92 x 0.9 x 0.46 m. */
export const chestOfDrawers = craft((m, wood: number, openDrawer: number = 2, spill: number = 0x5a6e7c) => {
  const c = timber(wood, { wear: 0.5 });
  const w = 0.92;
  const d = 0.46;
  const metal = M.polished(TINT.brass, { rough: 0.4, wear: 0.5 });
  carcass(m, w, 0.78, d - 0.03, c, { at: [0, 0.09, -0.01] });
  board(m, w + 0.04, 0.03, d + 0.02, c, { at: [0, 0.87, 0.005], bevel: 0.01 });
  board(m, w + 0.01, 0.07, 0.02, c, { at: [0, 0.05, d / 2 - 0.02], bevel: 0.006 });
  for (const s of [-1, 1]) for (const z of [-1, 1]) m.lathe([[0.02, 0], [0.034, 0.03], [0.028, 0.07], [0.036, 0.09]], c, { at: [s * (w / 2 - 0.05), 0, z * (d / 2 - 0.06)] });
  [0.13, 0.34, 0.53, 0.7].forEach((y, i) => {
    const out = i === openDrawer ? 0.16 : 0;
    drawer(m, w - 0.05, [0.2, 0.18, 0.16, 0.15][i], d - 0.06, c, metal, [0, y, d / 2 - 0.02 + out], out > 0);
    if (out > 0 && spill >= 0) {
      const f = crumple(dice(5), 0.6, 0.3, 10, 0.03);
      m.surface(14, 6, (u, v) => [(u - 0.5) * 0.74, y + 0.115 + f((u - 0.5) * 0.6, v * 0.3) + 0.02 * Math.sin(u * 9), d / 2 + 0.12 - v * 0.17], M.cloth(shade(spill, 1.25)), { leaf: true });
      drape(m, M.cloth(spill), { w: 0.2, d: 0.14, top: y + 0.165, drop: [0.02, 0.02, 0, 0.24], round: 0.02, ripple: 0.03, cell: 0.035, seed: 4, lift: f }, { at: [0.14, 0, d / 2 + 0.082], rot: [0, 5, 0] });
    }
  });
  m.solid(w, 0.9, d);
});

export type ShelfFill = 'books' | 'mixed' | 'half' | 'empty' | 'files' | 'treasures';

/** Bookcase `w` x `h`, 0.3 deep. `fill` says what is on it: books, mixed, half, files, treasures or empty. */
export const bookcase = craft((m, w: number, h: number, wood: number, fill: ShelfFill = 'books', seed: number = 1) => {
  const c = timber(wood, { wear: 0.5 });
  const d = 0.29;
  const n = Math.max(2, Math.round((h - 0.12) / 0.34));
  const step = (h - 0.12) / n;
  carcass(m, w, h - 0.08, d, c, { at: [0, 0.08, 0], shelves: Array.from({ length: n - 1 }, (_, i) => (i + 1) * step), back: M.wood(shade(wood, 0.7)) });
  board(m, w, 0.08, 0.02, c, { at: [0, 0, d / 2 - 0.03] });
  board(m, w, 0.08, 0.02, c, { at: [0, 0, -d / 2 + 0.02] });
  board(m, w + 0.04, 0.025, d + 0.03, c, { at: [0, h - 0.025, 0.006], bevel: 0.008 });
  const r = dice(seed);
  for (let i = 0; i < n; i++) shelfLoad(m, -w / 2 + 0.03, w / 2 - 0.03, 0.08 + i * step + (i === 0 ? 0.024 : 0.022), d / 2 - 0.045, step - 0.03, fill, r);
  m.solid(w, h, d);
});

/** Fills one shelf from x0 to x1 */
function shelfLoad(m: Model, x0: number, x1: number, y: number, front: number, room: number, fill: ShelfFill, r: () => number): void {
  if (fill === 'empty') {
    if (r() > 0.6) bookRow(m, x0, x0 + 0.12, y, front, room, r);
    return;
  }
  if (fill === 'files') {
    for (let x = x0; x < x1 - 0.07; x += 0.068) {
      if (r() > 0.9) continue;
      const c = M.paper(pick(r, [0x4a5a6a, 0x4a5a6a, 0x6a5038, 0x5a6048]), { rough: 0.7 });
      const h = Math.min(room - 0.02, 0.3);
      m.box(0.062, h, 0.22, c, { at: [x + 0.034, y, front - 0.12], bevel: 0.004 });
      m.box(0.04, 0.09, 0.002, M.paper(0xc6bda4), { at: [x + 0.034, y + h * 0.55, front - 0.0095], bevel: 0 });
      m.lathe([[0.008, 0], [0.012, 0], [0.012, 0.004], [0.008, 0.004]], steel, { at: [x + 0.034, y + 0.05, front - 0.01], rot: [90, 0, 0], sides: 8 });
    }
    return;
  }
  if (fill === 'books' || (fill === 'half' && r() > 0.35)) {
    bookRow(m, x0, x1, y, front, room, r, { full: fill === 'books' ? 0.8 + r() * 0.2 : 0.3 + r() * 0.4 });
    return;
  }
  let x = x0;
  while (x < x1 - 0.12) {
    const k = r();
    const left = x1 - x;
    if (k < 0.36 && fill !== 'treasures') {
      const w = Math.min(left, 0.18 + r() * 0.3);
      bookRow(m, x, x + w, y, front, room, r);
      x += w + 0.03;
    } else {
      x += trinket(m, x, y, front - 0.1, Math.min(room - 0.02, 0.26), r) + 0.03 + r() * 0.05;
    }
  }
}

/** One small thing for a shelf; returns the width it took */
export function trinket(m: Model, x: number, y: number, z: number, room: number, r: () => number): number {
  const k = Math.floor(r() * 9);
  const tone = pick(r, [0x8a5a34, 0x5f7682, 0x7f8a5a, 0x9a4a34, 0x8c7a9a, 0xb89a5a, 0xa8a290]);
  if (k === 0) {
    // Vase
    const h = Math.min(room, 0.2);
    m.lathe([[0.03, 0], [0.05, h * 0.3], [0.045, h * 0.55], [0.018, h * 0.8], [0.026, h], [0.02, h - 0.004]], M.ceramic(tone), { at: [x + 0.05, y, z] });
    return 0.1;
  }
  if (k === 1) {
    // Box with a lid
    m.box(0.15, 0.07, 0.11, M.wood(0x6a4526), { at: [x + 0.08, y, z], rot: [0, (r() - 0.5) * 20, 0], bevel: 0.006 });
    m.box(0.155, 0.02, 0.115, M.wood(0x7a5230), { at: [x + 0.08, y + 0.072, z], rot: [0, (r() - 0.5) * 20, 0], bevel: 0.005 });
    return 0.17;
  }
  if (k === 2) {
    // Globe of a planet nobody has seen yet
    const s = Math.min(1, room / 0.24);
    m.cyl(0.05 * s, 0.012, M.wood(0x4a2e1a), { at: [x + 0.08, y, z] }).cyl(0.007, 0.05 * s, M.polished(TINT.brass, { rough: 0.4 }), { at: [x + 0.08, y + 0.01, z] });
    m.ball(0.072 * s, M.gloss(tone === 0x5f7682 ? 0x5f7682 : 0x4f6a74), { at: [x + 0.08, y + 0.135 * s, z] });
    m.tube(arc(0, 0, 0.082 * s, -90, 95, 12).map(([a, b]): V3 => [x + 0.08 + a, y + 0.135 * s + b, z]), 0.004, M.polished(TINT.brass, { rough: 0.4 }));
    return 0.18;
  }
  if (k === 3) {
    // Small pot plant, plastic and thriving
    m.lathe([[0.03, 0], [0.042, 0.06], [0.046, 0.066], [0.04, 0.07], [0.036, 0.06], [0, 0.058]], M.ceramic(tone), { at: [x + 0.06, y, z] });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const l = 0.05 + r() * 0.06;
      m.surface(2, 3, (u, v) => {
        const w = (u - 0.5) * 0.02 * Math.sin(Math.min(1, v + 0.2) * Math.PI);
        const q = v * l;
        return [x + 0.06 + Math.sin(a) * q * 0.75 + Math.cos(a) * w, y + 0.06 + Math.sin(v * 1.7) * l * 0.9, z + Math.cos(a) * q * 0.75 - Math.sin(a) * w];
      }, M.leaf(0x47683a));
    }
    return 0.12;
  }
  if (k === 4) {
    // Frame on a stand
    const w = 0.1 + r() * 0.05;
    const h = Math.min(room, 0.16);
    m.box(w, h, 0.014, M.polished(TINT.brass, { rough: 0.4 }), { at: [x + w / 2 + 0.01, y, z - 0.01], rot: [-12, 0, 0], bevel: 0.004 });
    m.box(w - 0.024, h - 0.024, 0.003, M.paper(0x9a9078), { at: [x + w / 2 + 0.01, y + 0.013, z - 0.0035], rot: [-12, 0, 0], bevel: 0 });
    return w + 0.03;
  }
  if (k === 5) {
    // Ship in a bottle, roughly
    m.lathe([[0, 0], [0.042, 0.004], [0.045, 0.02], [0.045, 0.13], [0.014, 0.17], [0.014, 0.2], [0.018, 0.204], [0.018, 0.21], [0, 0.212]], M.glass(0xa8c8c0, 0.35), { at: [x + 0.01, y + 0.055, z], rot: [0, 0, -90] });
    m.box(0.09, 0.016, 0.02, M.wood(0x5a3a20), { at: [x + 0.08, y + 0.03, z] });
    for (const q of [0.05, 0.08, 0.105]) m.box(0.022, 0.035, 0.002, M.cloth(0xc4bca4), { at: [x + q, y + 0.045, z], rot: [0, 18, 0], bevel: 0 });
    m.box(0.12, 0.014, 0.07, M.wood(0x4a2e1a), { at: [x + 0.085, y, z] });
    return 0.22;
  }
  if (k === 6) {
    // Tin
    m.cyl(0.045, 0.11, M.paint(tone, { wear: 0.5 }), { at: [x + 0.05, y, z] }).cyl(0.047, 0.02, M.paint(shade(tone, 0.8), { wear: 0.5 }), { at: [x + 0.05, y + 0.1, z] });
    return 0.1;
  }
  if (k === 7) {
    // Wooden animal of uncertain species
    const c = M.wood(0x8a6238);
    m.box(0.1, 0.045, 0.035, c, { at: [x + 0.07, y + 0.045, z], bevel: 0.012 }).box(0.04, 0.05, 0.03, c, { at: [x + 0.125, y + 0.075, z], bevel: 0.01 });
    for (const [a, b] of [[0.03, -1], [0.03, 1], [0.11, -1], [0.11, 1]]) m.box(0.014, 0.05, 0.01, c, { at: [x + a, y, z + b * 0.012] });
    return 0.15;
  }
  // Two candles
  for (const q of [0.03, 0.085]) m.cyl(0.018, 0.05 + r() * 0.1, M.plastic(0xbfb594, { rough: 0.5 }), { at: [x + q, y, z] });
  return 0.12;
}

/** Shelf on two brackets for the wall, loaded or not. Board top at y = 0, `w` long, 0.22 deep. */
export const wallShelf = craft((m, w: number, wood: number, fill: ShelfFill = 'mixed', seed: number = 1) => {
  board(m, w, 0.026, 0.22, timber(wood, { wear: 0.5 }), { at: [0, -0.026, 0.11], bevel: 0.007 });
  const iron = M.cast(TINT.iron);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.14);
    m.box(0.02, 0.18, 0.006, iron, { at: [x, -0.206, 0.003], bevel: 0 }).box(0.02, 0.006, 0.19, iron, { at: [x, -0.033, 0.095], bevel: 0 });
    m.tube([[x, -0.19, 0.006], [x, -0.15, 0.09], [x, -0.04, 0.17]], 0.006, iron);
  }
  shelfLoad(m, -w / 2 + 0.02, w / 2 - 0.02, 0, 0.19, 0.34, fill, dice(seed));
});

// ------------------------------------------------------------------ lamps

const WARM = 0xffc07a;

/** Fabric shade round the origin: `r0` wide at the bottom, `r1` at the top, `h` high. Glows when lit. */
function lampShade(m: Model, at: V3, r0: number, r1: number, h: number, color: number, lit: boolean, pleats = 0): void {
  const c = M.cloth(color, lit ? { glow: 1.15 } : {});
  if (pleats > 0) {
    m.surface(pleats * 2, 1, (u, v) => {
      const a = u * Math.PI * 2;
      const r = mix(r0, r1, v) * (Math.round(u * pleats * 2) % 2 ? 1.02 : 0.97);
      return [Math.sin(a) * r, v * h, Math.cos(a) * r];
    }, c, { at, closeU: true, leaf: true });
  } else {
    m.lathe([[r0, 0], [r1, h]], c, { at, sides: 24 });
  }
  m.lathe([[r1 - 0.004, h], [r0 - 0.004, 0]], M.cloth(shade(color, 1.2), lit ? { glow: 2.1 } : {}), { at, sides: 24 });
  for (const [r, y] of [[r0, 0], [r1, h]]) m.lathe([[r - 0.006, y - 0.004], [r + 0.004, y - 0.004], [r + 0.004, y + 0.006], [r - 0.006, y + 0.006], [r - 0.006, y - 0.004]], M.cloth(shade(color, 0.6)), { at, sides: 24 });
  if (lit) m.ball(0.026, M.glow(0xffd9a0, 3.4), { at: [at[0], at[1] + h * 0.45, at[2]] });
  else m.ball(0.026, M.glass(0xd8d4c4, 0.6), { at: [at[0], at[1] + h * 0.45, at[2]] });
}

/** Table lamp, 0.46 m. `base`: a turned wooden foot, a round glazed pot or a brass column. */
export const tableLamp = craft((m, fabric: number, base: 'wood' | 'pot' | 'brass' = 'pot', lit: boolean = true, color: number = 0x5f7a78) => {
  if (base === 'pot') m.lathe([[0, 0], [0.055, 0], [0.06, 0.012], [0.05, 0.02], [0.088, 0.07], [0.094, 0.11], [0.075, 0.16], [0.03, 0.195], [0.024, 0.21], [0.03, 0.216], [0, 0.22]], M.ceramic(color), { sides: 22 });
  if (base === 'wood') m.lathe([[0, 0], [0.075, 0], [0.08, 0.014], [0.05, 0.03], [0.022, 0.05], [0.036, 0.09], [0.02, 0.13], [0.03, 0.17], [0.016, 0.21], [0, 0.22]], timber(color), { sides: 18 });
  if (base === 'brass') m.lathe([[0, 0], [0.08, 0], [0.082, 0.008], [0.05, 0.024], [0.014, 0.034], [0.012, 0.11], [0.02, 0.12], [0.012, 0.13], [0.011, 0.21], [0, 0.22]], M.polished(TINT.brass, { rough: 0.3 }), { sides: 18 });
  m.cyl(0.006, 0.05, steel, { at: [0, 0.21, 0] });
  lampShade(m, [0, 0.235, 0], 0.15, 0.095, 0.2, fabric, lit, 20);
  m.tube([[0, 0.018, -0.05], [0.02, 0.006, -0.12], [0.1, 0.005, -0.16], [0.13, 0.005, -0.24]], 0.0035, M.rubber(0x2a231c));
  if (lit) m.light([0, 0.3, 0], WARM, 1.5, 5);
});

/** Floor lamp, 1.55 m, with a fabric shade and a pull chain */
export const floorLamp = craft((m, fabric: number, lit: boolean = true, wood: number = 0x4a2e1a) => {
  const c = timber(wood);
  m.lathe([[0, 0], [0.14, 0], [0.145, 0.02], [0.12, 0.036], [0.05, 0.05], [0.022, 0.08], [0.018, 0.14], [0.028, 0.17], [0.016, 0.21], [0.015, 0.6], [0.026, 0.63], [0.015, 0.67], [0.013, 1.12], [0.022, 1.15], [0.01, 1.19], [0.01, 1.26], [0, 1.26]], c, { sides: 14 });
  lampShade(m, [0, 1.2, 0], 0.235, 0.13, 0.27, fabric, lit, 28);
  m.tube([[0.05, 1.27, 0], [0.055, 1.05, 0]], 0.0018, M.polished(TINT.brass), { sides: 3 }).ball(0.008, M.polished(TINT.brass), { at: [0.055, 1.045, 0], sides: 6 });
  if (lit) m.light([0, 1.3, 0], WARM, 1.9, 6.5);
  m.solid(0.24, 1.45, 0.24);
});

/** Jointed desk lamp with springs, 0.5 m high, looking down to +Z. `lit` lights the desk under it. */
export const deskLamp = craft((m, color: number, lit: boolean = true) => {
  const c = M.paint(color, { wear: 0.4 });
  m.cyl(0.085, 0.022, c, { bevel: 0.008, sides: 20 }).cyl(0.016, 0.04, c, { at: [0, 0.02, 0] });
  const joints: V3[] = [[0, 0.06, 0], [0, 0.31, -0.11], [0, 0.46, 0.13]];
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) m.tube([joints[i], joints[i + 1]].map(([x, y, z]): V3 => [x + s * 0.013, y, z]), 0.0045, steel);
  for (const [x, y, z] of joints) m.cyl(0.014, 0.04, c, { at: [x - 0.02, y, z], rot: [0, 0, -90] });
  // Springs down the lower arm
  m.tube(Array.from({ length: 25 }, (_, i): V3 => [Math.cos(i * 1.9) * 0.007, 0.09 + i * 0.004, -0.012 - i * 0.0018 + Math.sin(i * 1.9) * 0.007]), 0.0015, steel, { sides: 3, segments: 48 });
  const head = { at: [0, 0.45, 0.15] as V3, rot: [152, 0, 0] as V3 };
  m.lathe([[0.02, -0.02], [0.026, 0.005], [0.03, 0.035], [0.078, 0.11], [0.082, 0.115], [0.074, 0.112], [0.026, 0.036], [0, 0.034]], c, { ...head, sides: 20 });
  m.ball(0.027, lit ? M.glow(0xffd6a0, 3.4) : M.glass(0xd8d4c4, 0.6), { at: [0, 0.38, 0.186] });
  m.tube([[0, 0.02, -0.08], [0.03, 0.005, -0.14], [0.02, 0.004, -0.26]], 0.0035, M.rubber(0x1a1b1c));
  if (lit) m.light([0, 0.34, 0.2], 0xffcf94, 1.5, 5, [0, -0.93, 0.36]);
});

/** Lamp on a cable from the ceiling (y = 0), `drop` metres down. A pleated shade or an enamel bowl. */
export const pendantLamp = craft((m, color: number, drop: number, kind: 'fabric' | 'enamel' = 'enamel', lit: boolean = true) => {
  m.cyl(0.05, 0.03, M.paint(0x8d8a80), { at: [0, -0.03, 0] });
  m.tube([[0, -0.02, 0], [0, -drop, 0]], 0.004, M.cloth(0x2a231c), { sides: 5 });
  if (kind === 'enamel') {
    const c = M.gloss(color, { wear: 0.4 });
    m.lathe([[0.165, 0], [0.17, 0.004], [0.13, 0.06], [0.05, 0.1], [0.024, 0.14], [0.024, 0.18], [0, 0.18]], c, { at: [0, -drop - 0.18, 0], sides: 26 });
    m.lathe([[0.022, 0.13], [0.046, 0.094], [0.126, 0.054], [0.165, 0]], M.gloss(0xc9c4b4, lit ? { glow: 0.9 } : {}), { at: [0, -drop - 0.18, 0], sides: 26 });
    m.ball(0.034, lit ? M.glow(0xffdcaa, 3.4) : M.glass(0xd8d4c4, 0.6), { at: [0, -drop - 0.13, 0] });
  } else lampShade(m, [0, -drop - 0.22, 0], 0.2, 0.12, 0.2, color, lit, 24);
  if (lit) m.light([0, -drop - 0.24, 0], WARM, 2.1, 7, kind === 'enamel' ? [0, -1, 0] : undefined);
});

/** Bulbs on a sagging cable, along X, ends at y = 0. Every `gap` metres one bulb; `dead` of them have gone out. */
export const stringLights = craft((m, len: number, sag: number = 0.35, gap: number = 0.45, color: number = 0xffc27a, dead: number = 0.15, seed: number = 1) => {
  const r = dice(seed);
  const y = (x: number) => -sag * (1 - Math.pow((x * 2) / len, 2));
  m.tube(Array.from({ length: 9 }, (_, i): V3 => [((i / 8) - 0.5) * len, y(((i / 8) - 0.5) * len), 0]), 0.005, M.rubber(0x17191a), { sides: 4, segments: Math.max(8, Math.round(len * 2.5)) });
  const n = Math.floor(len / gap);
  for (let i = 0; i < n; i++) {
    const x = (-(n - 1) / 2 + i) * gap;
    const q = y(x);
    const out = r() < dead;
    m.cyl(0.012, 0.035, M.rubber(0x17191a), { at: [x, q - 0.04, 0], sides: 6, bevel: 0 });
    m.lathe([[0.0005, -0.056], [0.018, -0.046], [0.023, -0.028], [0.011, 0]], out ? M.glass(0x9a9484, 0.7) : M.glow(color, 3), { at: [x, q - 0.04, 0], sides: 8 });
    if (!out && i % 3 === 1) m.light([x, q - 0.1, 0], color, 0.8, 3.6);
  }
});

// ------------------------------------------------------------------ rugs

type G = CanvasRenderingContext2D;
export type RugPattern = 'persian' | 'kilim' | 'stripe' | 'check' | 'meadow';
const RUGS: Record<RugPattern, [string, string, string, string]> = {
  persian: ['#5c211d', '#20304a', '#b39a68', '#8a4a30'],
  kilim: ['#8a4a26', '#b8a06a', '#2f4a4a', '#4a2a22'],
  stripe: ['#3a4f5e', '#b0a78e', '#7e8f92', '#8a4a34'],
  check: ['#4f5a40', '#a89c78', '#6c7452', '#39422f'],
  meadow: ['#5a6a48', '#c0ae78', '#a8583a', '#3f5040'],
};

const rugPrint = (pattern: RugPattern, w: number, l: number, round: boolean) =>
  once(`rug-${pattern}-${w}-${l}-${round}`, Math.round(w * 130), Math.round(l * 130), (g, pw, ph, rnd) => {
    const [base, dark, light, hot] = RUGS[pattern];
    if (round) {
      g.beginPath();
      g.ellipse(pw / 2, ph / 2, pw / 2, ph / 2, 0, 0, 7);
      g.clip();
    }
    g.fillStyle = base;
    g.fillRect(0, 0, pw, ph);
    const diamond = (x: number, y: number, a: number, b: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, y - b);
      g.lineTo(x + a, y);
      g.lineTo(x, y + b);
      g.lineTo(x - a, y);
      g.fill();
    };
    if (pattern === 'stripe') {
      for (let y = 0, i = 0; y < ph; i++) {
        const h = [16, 6, 24, 5, 10][i % 5];
        g.fillStyle = [base, light, hot, light, dark][i % 5];
        g.fillRect(0, y, pw, h);
        y += h;
      }
    } else if (pattern === 'check') {
      g.globalAlpha = 0.5;
      for (let y = 0; y < ph; y += 40) for (const [o, c, h] of [[0, dark, 18], [24, light, 5]] as Array<[number, string, number]>) (g.fillStyle = c), g.fillRect(0, y + o, pw, h);
      for (let x = 0; x < pw; x += 40) for (const [o, c, h] of [[0, dark, 18], [24, light, 5]] as Array<[number, string, number]>) (g.fillStyle = c), g.fillRect(x + o, 0, h, ph);
      g.globalAlpha = 1;
    } else if (pattern === 'kilim') {
      const step = 34;
      for (let y = step / 2, k = 0; y < ph + step; y += step, k++) {
        g.fillStyle = k % 3 === 0 ? dark : k % 3 === 1 ? base : hot;
        g.fillRect(0, y - step / 2, pw, step);
        for (let x = k % 2 ? 0 : step / 2; x < pw + step; x += step) {
          diamond(x, y, 15, 15, light);
          diamond(x, y, 9, 9, k % 3 === 0 ? hot : dark);
          diamond(x, y, 3, 3, light);
        }
      }
    } else {
      // Borders, then a field with a medallion
      const rect = (o: number, c: string) => ((g.fillStyle = c), g.fillRect(o, o, pw - o * 2, ph - o * 2));
      const oval = (o: number, c: string) => {
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(pw / 2, ph / 2, pw / 2 - o, ph / 2 - o, 0, 0, 7);
        g.fill();
      };
      const band = round ? oval : rect;
      band(0, dark);
      band(5, light);
      band(8, base);
      band(24, light);
      band(27, dark);
      const n = round ? 34 : 0;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283;
        diamond(pw / 2 + Math.cos(a) * (pw / 2 - 16), ph / 2 + Math.sin(a) * (ph / 2 - 16), 5, 5, i % 2 ? light : hot);
      }
      if (!round) {
        for (let x = 16; x < pw - 8; x += 14) for (const y of [16, ph - 16]) diamond(x, y, 5, 5, (x / 14) % 2 < 1 ? light : hot);
        for (let y = 30; y < ph - 20; y += 14) for (const x of [16, pw - 16]) diamond(x, y, 5, 5, (y / 14) % 2 < 1 ? light : hot);
      }
      g.save();
      g.beginPath();
      if (round) g.ellipse(pw / 2, ph / 2, pw / 2 - 28, ph / 2 - 28, 0, 0, 7);
      else g.rect(28, 28, pw - 56, ph - 56);
      g.clip();
      for (let i = 0; i < (pw * ph) / 420; i++) {
        // Small flowers all over the field, mirrored so that it reads as woven
        const x = rnd() * pw * 0.5;
        const y = rnd() * ph * 0.5;
        g.fillStyle = [light, hot, base, light][i % 4];
        g.globalAlpha = 0.8;
        for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const cx = sx ? pw - x : x;
          const cy = sy ? ph - y : y;
          g.fillRect(cx - 2, cy - 0.8, 4, 1.6);
          g.fillRect(cx - 0.8, cy - 2, 1.6, 4);
        }
      }
      g.globalAlpha = 1;
      const s = Math.min(pw, ph) * 0.34;
      for (const [k, c] of [[1, light], [0.94, base], [0.72, dark], [0.68, hot], [0.44, light], [0.4, base], [0.18, light]] as Array<[number, string]>) diamond(pw / 2, ph / 2, s * k, s * k * Math.min(1.7, ph / pw), c);
      if (!round) for (const [x, y] of [[28, 28], [pw - 28, 28], [28, ph - 28], [pw - 28, ph - 28]]) for (const [k, c] of [[1, light], [0.9, dark], [0.5, hot]] as Array<[number, string]>) diamond(x, y, s * 0.55 * k, s * 0.55 * k, c);
      g.restore();
    }
    // Weave and two centuries of feet
    g.globalAlpha = 0.16;
    for (let y = 0; y < ph; y += 2) {
      g.fillStyle = y % 4 ? '#000' : '#fff';
      g.fillRect(0, y, pw, 1);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 26; i++) {
      const x = pw * (0.2 + rnd() * 0.6);
      const y = ph * rnd();
      const r = 20 + rnd() * 60;
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, 'rgba(160,150,125,0.13)');
      f.addColorStop(1, 'rgba(160,150,125,0)');
      g.fillStyle = f;
      g.fillRect(0, 0, pw, ph);
    }
  });

const FRINGE = () =>
  once('rug-fringe', 256, 16, (g: G, w, h, rnd) => {
    g.strokeStyle = '#b3a684';
    g.lineWidth = 1.6;
    for (let x = 1; x < w; x += 3.4) {
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + (rnd() - 0.5) * 3, h * 0.5, x + (rnd() - 0.5) * 5, h * (0.75 + rnd() * 0.25));
      g.stroke();
    }
  });

/** Woven rug with fringes, `w` wide and `l` long (along Z). A runner is just a long one. */
export const rug = craft((m, w: number, l: number, pattern: RugPattern = 'persian') => {
  const tone = { persian: 0x5c211d, kilim: 0x8a4a26, stripe: 0x3a4f5e, check: 0x4f5a40, meadow: 0x5a6a48 }[pattern];
  m.box(w, 0.012, l, M.cloth(tone), { bevel: 0.004 });
  m.print(rugPrint(pattern, w, l, false), w - 0.012, l - 0.012, { at: [0, 0.0145, 0], rot: [-90, 0, 0] });
  for (const s of [-1, 1]) m.print(FRINGE(), w, 0.05, { at: [0, 0.006, s * (l / 2 + 0.024)], rot: [-90, s > 0 ? 0 : 180, 0] });
});

/** Round woven rug, `d` metres across */
export const roundRug = craft((m, d: number, pattern: RugPattern = 'meadow') => {
  m.lathe([[d / 2, 0], [d / 2, 0.008], [d / 2 - 0.006, 0.012], [0, 0.012]], M.cloth({ persian: 0x5c211d, kilim: 0x8a4a26, stripe: 0x3a4f5e, check: 0x4f5a40, meadow: 0x5a6a48 }[pattern]), { sides: 36 });
  m.print(rugPrint(pattern, d, d, true), d - 0.012, d - 0.012, { at: [0, 0.0145, 0], rot: [-90, 0, 0] });
});

const RAGS = [0x6a3a30, 0x4a5c6a, 0x9a8a5e, 0x55603e, 0x8a5a3a, 0x3a3f48, 0xa39a86, 0x74495a];

/** Oval rug braided from old clothes, `w` x `l`; every ring was somebody's shirt */
export const braidedRug = craft((m, w: number, l: number, seed: number = 1) => {
  const r = dice(seed);
  const n = Math.max(4, Math.round(Math.min(w, l) / 2 / 0.055));
  const side = 34;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.02) / n;
    const b = (i + 1) / n;
    const c = M.cloth(pick(r, RAGS));
    m.surface(side, 3, (u, v) => {
      const t = u * Math.PI * 2;
      const q = mix(b, a, v);
      const long = Math.max(0, l - w) / 2;
      const wob = 1 + 0.008 * Math.sin(t * 5 + seed);
      // Two half circles with straight sides between them
      const c0 = Math.cos(t);
      const k = clamp(Math.abs(c0) * 4) * Math.sign(c0);
      const s0 = Math.sin(t) * (1 + 0.02 * (1 - Math.abs(k)));
      return [s0 * (w / 2) * q * wob, Math.sin(v * Math.PI) * 0.014 + 0.003, (Math.max(0, Math.abs(c0) - 0.05) * Math.sign(c0) * (w / 2) * q + k * long) * wob];
    }, c, { closeU: true });
  }
});

/** Rag rug of woven strips, `w` x `l` (along Z), one corner kicked over */
export const ragRug = craft((m, w: number, l: number, seed: number = 1) => {
  const r = dice(seed);
  const n = Math.round(l / 0.055);
  let tone = 0;
  let left = 0;
  const bend = (x: number, z: number): V3 => {
    // One corner folded over on top of the rest
    const nx = 0.75;
    const nz = 0.66;
    const e = (x - w / 2) * nx + (z - l / 2) * nz + 0.21;
    if (e <= 0) return [x, 0.007, z];
    const R = 0.016;
    const t = Math.PI * R;
    const run = e < t ? R * Math.sin(e / R) : t - e;
    return [x + nx * (run - e), 0.007 + (e < t ? R * (1 - Math.cos(e / R)) : R * 2 + 0.004), z + nz * (run - e)];
  };
  for (let i = 0; i < n; i++) {
    if (left-- <= 0) {
      tone = pick(r, RAGS);
      left = Math.floor(r() * 4);
    }
    const z0 = l / 2 - (i * l) / n;
    const step = l / n;
    const slip = (r() - 0.5) * 0.02;
    m.surface(14, 2, (u, v) => {
      const p = bend((u - 0.5) * (w + slip * 2), z0 - v * step);
      return [p[0], p[1] + Math.sin(v * Math.PI) * 0.008, p[2]];
    }, M.cloth(shade(tone, 0.9 + r() * 0.2)), { leaf: true });
  }
  m.print(FRINGE(), w, 0.05, { at: [0, 0.005, -l / 2 - 0.022], rot: [-90, 180, 0] });
  m.print(FRINGE(), w - 0.29, 0.05, { at: [-0.145, 0.005, l / 2 + 0.022], rot: [-90, 0, 0] });
});

// ------------------------------------------------------------------ curtains

/**
 * Pair of curtains on a wooden rail with rings, for the wall. The rail is at y = 0; cloth `w` x `h`. `open` 0 =
 * drawn, 1 = pushed to the sides.
 */
export const curtains = craft((m, w: number, h: number, color: number, open: number = 0.6, seed: number = 1) => {
  const wood = M.wood(0x5a3c22);
  m.tube([[-w / 2 - 0.12, 0, 0.09], [w / 2 + 0.12, 0, 0.09]], 0.014, wood);
  for (const s of [-1, 1]) {
    m.ball(0.03, wood, { at: [s * (w / 2 + 0.14), 0, 0.09] });
    m.tube([[s * (w / 2 + 0.05), 0, 0.005], [s * (w / 2 + 0.05), 0, 0.09]], 0.01, wood).cyl(0.026, 0.012, wood, { at: [s * (w / 2 + 0.05), 0, 0], rot: [90, 0, 0] });
    const cw = mix(w / 2, Math.min(0.3, w * 0.2), open);
    const x = s * (w / 2 - cw / 2);
    hang(m, cw, h - 0.02, M.cloth(color), { at: [x, -0.03, 0.09], pleats: Math.max(5, w * 4.5), depth: mix(0.022, 0.05, open), seed: seed + s, sway: 0.07, nv: 8 });
    // Heading tape and hem in a darker shade
    hang(m, cw, 0.05, M.cloth(shade(color, 0.7)), { at: [x, -0.02, 0.092], pleats: Math.max(5, w * 4.5), depth: mix(0.024, 0.052, open), seed: seed + s, nv: 1 });
    const n = Math.max(3, Math.round(w * 3));
    for (let i = 0; i < n; i++) m.lathe([[0.019, -0.003], [0.024, 0], [0.019, 0.003]], M.polished(TINT.brass, { rough: 0.4 }), { at: [x - cw / 2 + ((i + 0.5) * cw) / n, -0.004, 0.09], rot: [0, 0, 90], sides: 9 });
  }
});

/** Short curtain on a wire that covers the lower half of a small window or a shelf. Wire at y = 0. */
export const cafeCurtain = craft((m, w: number, h: number, color: number, seed: number = 1) => {
  m.tube([[-w / 2 - 0.02, 0, 0.025], [w / 2 + 0.02, 0, 0.025]], 0.003, steel, { sides: 4 });
  for (const s of [-1, 1]) m.ball(0.008, steel, { at: [s * (w / 2 + 0.02), 0, 0.02], sides: 6 });
  hang(m, w, h, M.cloth(color), { at: [0, 0.004, 0.025], pleats: w * 11, depth: 0.022, seed, sway: 0.05, nv: 3 });
});

/** Slatted blind, `w` x `h`, hanging from y = 0; one slat is bent where somebody keeps looking out */
export const blinds = craft((m, w: number, h: number, color: number = 0xa79f8a, tilt: number = 35) => {
  m.box(w, 0.035, 0.04, M.paint(color), { at: [0, -0.035, 0.02] });
  const n = Math.floor((h - 0.06) / 0.034);
  const bent = Math.round(n * 0.42);
  const c = M.paint(color, { wear: 0.2, rough: 0.45 });
  for (let i = 0; i < n; i++) {
    const y = -0.055 - i * 0.034;
    if (Math.abs(i - bent) <= 1) {
      const dip = i === bent ? 0.02 : (i - bent) * -0.006;
      m.surface(10, 1, (u, v) => [(u - 0.5) * (w - 0.02), y - dip * Math.exp(-Math.pow((u - 0.62) * 9, 2)) + (v - 0.5) * 0.014, 0.02 + (0.5 - v) * 0.024], c, { leaf: true });
    } else m.box(w - 0.02, 0.0012, 0.028, c, { at: [0, y, 0.02], rot: [tilt, 0, 0], bevel: 0 });
  }
  m.box(w - 0.01, 0.016, 0.028, c, { at: [0, -h, 0.02] });
  for (const x of [-w * 0.32, w * 0.32]) m.tube([[x, -0.02, 0.036], [x, -h, 0.036]], 0.0014, M.cloth(0x8a8472), { sides: 3 });
  m.tube([[w / 2 - 0.05, -0.03, 0.045], [w / 2 - 0.052, -h * 0.7, 0.045]], 0.0016, M.cloth(0x8a8472), { sides: 3 }).lathe([[0.004, 0], [0.008, 0.004], [0.005, 0.03]], M.plastic(0x8a8472), { at: [w / 2 - 0.052, -h * 0.7 - 0.028, 0.045] });
});

/** Folding screen of three cloth panels to dress behind, 1.5 m wide opened out */
export const foldingScreen = craft((m, wood: number, cloth: number) => {
  const c = timber(wood);
  let x = -0.68;
  let z = 0;
  [26, -24, 28].forEach((a, i) => {
    const s = new Model();
    for (const q of [0.02, 0.48]) board(s, 0.03, 1.66, 0.024, c, { at: [q, 0, 0] });
    for (const y of [0.1, 0.9, 1.58]) board(s, 0.44, 0.035, 0.02, c, { at: [0.25, y, 0] });
    s.surface(12, 6, (u, v) => [0.035 + u * 0.43, 0.13 + v * 1.46, 0.006 * Math.sin(u * 38)], M.cloth(cloth), { leaf: true });
    m.add(s, { at: [x, 0, z], rot: [0, a, 0] });
    x += Math.cos((a * Math.PI) / 180) * 0.5;
    z -= Math.sin((a * Math.PI) / 180) * 0.5;
    void i;
  });
  m.solid(1.4, 1.66, 0.25, [0.02, 0, -0.08]);
});

export const samples = (): Samples => ({
  'wooden bed made': woodenBed(OAK, 0x5a6e86, 'made', 2),
  'wooden bed slept in': woodenBed(0x5a3c22, 0x7a3a30, 'slept in', 3),
  'crew bed': crewBed(0x8a8e84, 0x5d6b52, 'slept in', 5),
  'crew bed bare': crewBed(0x54646e, 0x6a6e70, 'bare', 5),
  'bunk bed': bunkBed(0x5f6f62, 0x7a5a30, 0x4a5a78),
  berths: berths(0x4f6a66, 0x8a4a34),
  'blanket heap': blanketHeap(0x7a6a8a),
  pillow: loosePillow(),
  nightstand: nightstand(OAK),
  armchair: armchair(0x5a6b52, true),
  'armchair leather': armchair(0x3a2015, false, true),
  sofa: sofa(0x6a4a3a, 3, 0x3f5e78),
  'wing chair': wingChair(0x3f5650),
  'rocking chair': rockingChair(0x6a4426, 0x8a4a3a),
  'spindle chair': woodChair(0x7a5230, 'spindle'),
  'ladder chair': woodChair(0x4f6a72, 'ladder'),
  footstool: footstool(0x7a4a3a),
  beanbag: beanbag(0x8a6a2e),
  cushion: cushion(0x8a5a3a, 'button'),
  'cushion stripe': cushion(0x3f5a6e, 'stripe', 2),
  'coffee table': coffeeTable(0x5a3c22),
  'side table': sideTable(0x5a3420),
  'dining table': diningTable(1.5, 0.85, 0x7a5a36),
  desk: desk(0x5f4024),
  'wall desk': wallDesk(OAK, 3),
  'chest of drawers': chestOfDrawers(0x6a4628),
  'bookcase books': bookcase(0.9, 1.9, 0x4f3420, 'books', 4),
  'bookcase mixed': bookcase(0.9, 1.9, 0x7a5a36, 'mixed', 7),
  'bookcase treasures': bookcase(0.7, 1.1, 0x5a6a62, 'treasures', 3),
  'bookcase files': bookcase(0.9, 1.5, 0x6a6048, 'files', 2),
  'wall shelf': wallShelf(1, 0x6a4628, 'mixed', 5),
  'table lamp pot': tableLamp(0xb08a5a, 'pot'),
  'table lamp brass': tableLamp(0x6a7a5a, 'brass'),
  'table lamp off': tableLamp(0xa89878, 'wood', false, 0x5a3420),
  'floor lamp': floorLamp(0xb8864e),
  'desk lamp': deskLamp(0x35594f),
  'pendant enamel': pendantLamp(0x3c5a52, 0.6),
  'pendant fabric': pendantLamp(0xb08050, 0.5, 'fabric'),
  'string lights': stringLights(5),
  rug: rug(1.4, 2.1, 'persian'),
  runner: rug(0.75, 2.6, 'kilim'),
  'striped rug': rug(1.0, 1.5, 'stripe'),
  'round rug': roundRug(1.6, 'meadow'),
  'braided rug': braidedRug(1.1, 1.6, 3),
  'rag rug': ragRug(0.7, 1.3, 2),
  curtains: curtains(1.5, 1.5, 0x7a3f34, 0.7),
  'curtains drawn': curtains(1.5, 1.3, 0x4a5f6a, 0.05, 2),
  'cafe curtain': cafeCurtain(0.8, 0.45, 0xa39a78),
  blinds: blinds(0.9, 0.9),
  'folding screen': foldingScreen(0x5a3c22, 0x9a7a5a),
  ...clothesSamples(),
  ...kitchenSamples(),
  ...roomSamples(),
});
