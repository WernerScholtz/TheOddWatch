import { FONT, paper, print, printsBy, tape, text } from '../stage/prints';
import { M, TINT } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import type { Samples } from './library';
import { INK, drawPatch, penBlock } from './patch';

/** What stands where one of the big repairs is waiting (`src/game/mending.ts`), and what is left there when it is done. */

type G = CanvasRenderingContext2D;

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const orderPrint = printsBy((name: string) =>
  print(`work-order-${slug(name)}`, 260, 360, (g: G, w, h, rnd) => {
    paper(g, w, h, rnd, '#cfc7a8', 0.35);
    g.fillStyle = '#c0811c';
    g.fillRect(0, 0, w, 46);
    text(g, 'Work order', w / 2, 24, 30, '#241c10', { font: FONT.sign, weight: 700, align: 'center' });
    penBlock(g, name, 18, 56, w - 36, 74, 40, INK, rnd, 'center');
    g.fillStyle = 'rgba(50,60,70,0.4)';
    for (let y = 150; y < h - 90; y += 19) g.fillRect(20, y, (w - 40) * (y > h - 130 ? 0.5 : 0.8 + rnd() * 0.2), 5);
    drawPatch(g, w - 62, h - 48, 46, { smile: true });
    tape(g, w / 2, 3, 70, 16, -3);
  })
);

const donePrint = printsBy((name: string) =>
  print(`mended-${slug(name)}`, 360, 200, (g: G, w, h, rnd) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#8f7434');
    grad.addColorStop(0.5, '#c0a35a');
    grad.addColorStop(1, '#85692c');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,28,8,0.7)';
    g.lineWidth = 4;
    g.strokeRect(10, 10, w - 20, h - 20);
    text(g, name, w / 2, 66, 40, '#2c2008', { font: FONT.serif, align: 'center', maxW: w - 50 });
    // Engraved by somebody with very steady hands and no idea of spacing
    penBlock(g, 'MENDED IN YEAR 212. IT TOOK A WHILE. PATCH', 26, 96, w - 52, 82, 30, '#2c2008', rnd, 'center');
  })
);

/** Everything a job needs, on a trestle: toolbox, rope, tins, a lamp, and the order on a board that can be read from afar. 1.7 x 0.8 m */
export const workOrder = prop((m, name: string) => {
  const wood = M.wood(0x8a6a3a, { wear: 0.7 });
  const steel = M.steel(0x8b9092, { wear: 0.6 });
  for (const s of [-1, 1]) {
    for (const z of [-0.3, 0.3]) m.tube([[s * 0.55, 0.72, z * 0.25], [s * 0.62, 0, z]], 0.026, wood, { sides: 6 });
    m.box(0.05, 0.05, 0.4, wood, { at: [s * 0.59, 0.28, 0] }).box(0.09, 0.07, 0.5, wood, { at: [s * 0.55, 0.69, 0], bevel: 0.01 });
  }
  for (const z of [-0.21, 0, 0.21]) m.box(1.7, 0.035, 0.195, M.wood(z ? 0x7a5c34 : 0x84653a, { wear: 0.8 }), { at: [0, 0.76, z], bevel: 0.006 });
  // Toolbox, open, and what was in it
  const box = M.paint(TINT.hazard, { wear: 0.75 });
  m.box(0.46, 0.17, 0.21, box, { at: [-0.5, 0.795, 0.02], bevel: 0.015 }).box(0.46, 0.025, 0.1, box, { at: [-0.5, 0.99, -0.12], rot: [-60, 0, 0] }).box(0.42, 0.02, 0.17, M.paint(0x1c1e20), { at: [-0.5, 0.95, 0.02] });
  m.tube([[-0.66, 0.97, 0.02], [-0.66, 1.08, 0.02], [-0.34, 1.08, 0.02], [-0.34, 0.97, 0.02]], 0.011, steel);
  for (const [x, r] of [[-0.6, 12], [-0.52, -8], [-0.44, 20]] as const) m.tube([[x, 0.96, 0.02], [x + Math.sin(r / 57) * 0.16, 1.1, 0.05]], 0.01, r > 0 ? M.wood(0xa8803c) : steel);
  // Rope, two tins with a brush across, a brew that went cold
  for (let i = 0; i < 4; i++) m.lathe([[0.1, 0], [0.125, 0.016], [0.1, 0.032]], M.cloth(0xa8925e), { at: [-0.02, 0.795 + i * 0.027, 0.08], sides: 20 });
  for (const [x, z, c] of [[0.27, -0.12, 0x9a3a2a], [0.47, -0.08, 0x3c5c74]] as const) {
    m.cyl(0.075, 0.15, steel, { at: [x, 0.795, z], sides: 20 }).cyl(0.066, 0.006, M.gloss(c), { at: [x, 0.945, z], sides: 18 });
    m.box(0.012, 0.06, 0.155, M.gloss(c), { at: [x, 0.89, z], bevel: 0 });
  }
  m.tube([[0.2, 0.965, -0.14], [0.5, 0.965, -0.06]], 0.009, M.wood(0xb08a4a)).box(0.07, 0.014, 0.05, M.cloth(0x3a2a1c), { at: [0.2, 0.957, -0.14], rot: [0, 15, 0] });
  // The board: on a post of its own, so that it can be seen from the other end of the hall
  m.tube([[0.72, 0, -0.26], [0.72, 1.98, -0.26]], 0.024, wood, { sides: 6 }).box(0.3, 0.05, 0.3, wood, { at: [0.72, 0, -0.26], bevel: 0.01 });
  m.box(0.52, 0.72, 0.024, M.wood(0x6a4c2a), { at: [0.72, 1.18, -0.225], bevel: 0.008 }).print(orderPrint(name), 0.45, 0.62, { at: [0.72, 1.53, -0.209], glow: 0.12 });
  m.box(0.16, 0.035, 0.03, steel, { at: [0.72, 1.85, -0.205], bevel: 0.006 });
  // A work lamp over it, always on
  m.tube([[0.72, 1.96, -0.26], [0.72, 2.08, -0.2], [0.72, 2.09, 0.02]], 0.012, steel).lathe([[0.026, -0.006], [0.086, -0.09], [0.09, -0.09], [0.03, 0]], M.paint(0x2c4038), { at: [0.72, 2.1, 0.03], sides: 18 });
  m.ball(0.034, M.glow(0xffc878, 3), { at: [0.72, 2.03, 0.03], sides: 10 }).light([0.72, 1.98, 0.12], 0xffc070, 1.8, 4.5);
  m.solid(1.7, 0.95, 0.75).solid(0.5, 2, 0.2, [0.72, 0, -0.26]);
});

/** The same spot afterwards: the trestle has gone, a lectern with a brass plate and a jar of flowers stand there */
export const mendedPlate = prop((m, name: string) => {
  const wood = M.wood(0x5a3a22, { wear: 0.3, rough: 0.4 });
  m.box(0.62, 0.06, 0.42, wood, { at: [0, 0, 0], bevel: 0.015 }).box(0.14, 0.9, 0.14, wood, { at: [0, 0.06, 0], bevel: 0.02 });
  m.box(0.72, 0.045, 0.44, wood, { at: [0, 0.97, 0.03], rot: [28, 0, 0], bevel: 0.012 });
  m.print(donePrint(name), 0.62, 0.344, { at: [0, 1.017, 0.055], rot: [-62, 0, 0] });
  m.lathe([[0, 0], [0.045, 0], [0.05, 0.02], [0.05, 0.09], [0.036, 0.11], [0.038, 0.125]], M.glass(0xa8c4b8, 0.35), { at: [0.24, 1.09, -0.17], sides: 14 });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    const top: V3 = [0.24 + Math.sin(a) * 0.07, 1.34 + (i % 3) * 0.03, -0.17 + Math.cos(a) * 0.05];
    m.tube([[0.24, 1.1, -0.17], top], 0.003, M.leaf(0x4a6a34), { sides: 4 }).ball(0.022, M.cloth([0xd8b04a, 0xc87a5a, 0xd8d0b8][i % 3]), { at: top, sides: 7 });
  }
  m.light([0, 1.7, 0.4], 0xffd090, 0.9, 3);
  m.solid(0.7, 1.1, 0.5);
});

/** A ship's bell, `r` metres at the mouth, hanging from y = 0. The bronze is new and nobody has touched it yet */
export const arrivalBell = prop((m, r: number = 1.5) => {
  const bronze = M.polished(0xa8792e, { rough: 0.24, wear: 0.05 });
  const iron = M.cast(0x2a2c2c);
  const k = r / 1.5;
  const at: V3 = [0, -2.9 * k, 0];
  m.lathe(
    ([[1.42, 0], [1.5, 0], [1.5, 0.08], [1.36, 0.26], [1.12, 0.62], [0.96, 1.05], [0.88, 1.5], [0.8, 1.86], [0.62, 2.1], [0.3, 2.22], [0, 2.24]] as Array<[number, number]>).map(([x, y]): [number, number] => [x * k, y * k]),
    bronze,
    { at, sides: 56 }
  );
  m.lathe(([[0, 2.05], [0.7, 1.8], [0.84, 1.3], [1, 0.7], [1.24, 0.3], [1.42, 0]] as Array<[number, number]>).map(([x, y]): [number, number] => [x * k, y * k]), M.cast(0x5a4220), { at, sides: 40 });
  for (const [y, w] of [[0.44, 1.27], [0.52, 1.215], [1.62, 0.875], [1.7, 0.86]] as const) m.lathe([[w * k, 0], [(w + 0.03) * k, 0.02], [w * k, 0.04]], bronze, { at: [0, at[1] + y * k, 0], sides: 56 });
  // Crown and shackle
  m.tube([[-0.24 * k, at[1] + 2.18 * k, 0], [-0.2 * k, at[1] + 2.62 * k, 0], [0.2 * k, at[1] + 2.62 * k, 0], [0.24 * k, at[1] + 2.18 * k, 0]], 0.07 * k, bronze, { corner: 0.1 }).tube([[0, 0, 0], [0, at[1] + 2.6 * k, 0]], 0.05 * k, iron);
  const words = print('bell-words', 720, 90, (g: G, w, h) => text(g, 'For the day we get there', w / 2, h / 2, 66, '#3a2408', { font: FONT.serif, align: 'center', maxW: w - 20 }));
  for (const yaw of [0, 180]) m.print(words, 1.7 * k, 0.21 * k, { at: [Math.sin((yaw * Math.PI) / 180) * 0.945 * k, at[1] + 1.22 * k, Math.cos((yaw * Math.PI) / 180) * 0.945 * k], rot: [-6, yaw, 0], bend: 1.06 });
});

/** What strikes it, from the same pin */
export const arrivalClapper = prop((m, r: number = 1.5) => {
  const iron = M.cast(0x2a2c2c);
  const k = r / 1.5;
  m.tube([[0, -0.9 * k, 0], [0, -2.7 * k, 0]], 0.05 * k, iron).ball(0.2 * k, iron, { at: [0, -2.72 * k, 0], sides: 20 }).cyl(0.07 * k, 0.16 * k, iron, { at: [0, -3.02 * k, 0], sides: 14 });
});

const flame = (m: Model, x: number, y: number, z: number): void => void m.lathe([[0, 0], [0.011, 0.012], [0.007, 0.035], [0, 0.055]], M.glow(0xffb84c, 4, 'flame'), { at: [x, y, z], sides: 8 });

/** Three candles on a brass stick, lit; 0.42 m */
export const candelabra = prop((m) => {
  const brass = M.polished(0x9a7a34, { rough: 0.3 });
  m.lathe([[0, 0], [0.075, 0], [0.07, 0.014], [0.02, 0.04], [0.014, 0.12], [0.022, 0.15], [0.012, 0.18], [0.012, 0.23]], brass, { sides: 18 });
  m.tube([[-0.13, 0.25, 0], [-0.12, 0.19, 0], [0, 0.17, 0], [0.12, 0.19, 0], [0.13, 0.25, 0]], 0.008, brass, { corner: 0.05 });
  for (const [x, y, l] of [[-0.13, 0.25, 0.1], [0, 0.24, 0.15], [0.13, 0.25, 0.12]] as const) {
    m.lathe([[0, 0], [0.024, 0.004], [0.026, 0.014], [0, 0.014]], brass, { at: [x, y, 0], sides: 12 }).cyl(0.011, l, M.paper(0xd4ccb4), { at: [x, y + 0.012, 0], sides: 10 });
    flame(m, x, y + 0.016 + l, 0);
  }
});

/** One candle in a jar */
export const jarCandle = prop((m) => {
  m.lathe([[0, 0], [0.035, 0], [0.038, 0.02], [0.036, 0.09]], M.glass(0xc8b890, 0.3), { sides: 14 }).cyl(0.028, 0.045, M.paper(0xcfc6a8), { at: [0, 0.004, 0], sides: 12 });
  flame(m, 0, 0.05, 0);
});

/** Soup for sixty-four: a tureen with its lid beside it, a ladle, and bread */
export const soupTureen = prop((m) => {
  const white = M.ceramic(0xc4c0b0);
  m.lathe([[0, 0], [0.07, 0], [0.06, 0.02], [0.14, 0.06], [0.165, 0.13], [0.16, 0.16], [0.15, 0.16], [0.13, 0.09], [0, 0.05]], white, { sides: 28 }).cyl(0.148, 0.004, M.gloss(0xa85a22), { at: [0, 0.128, 0], sides: 26 });
  for (const s of [-1, 1]) m.tube([[s * 0.155, 0.12, -0.035], [s * 0.2, 0.125, 0], [s * 0.155, 0.12, 0.035]], 0.01, white, { corner: 0.02 });
  m.tube([[0.03, 0.12, 0], [0.12, 0.23, 0.04], [0.2, 0.28, 0.06]], 0.006, M.steel(0x9a9e9c));
  m.lathe([[0.16, 0], [0.13, 0.04], [0.04, 0.06], [0.02, 0.09], [0, 0.09]], white, { at: [0.36, 0, 0.05], sides: 26 });
  m.box(0.3, 0.012, 0.17, M.wood(0x7a5a32), { at: [-0.4, 0, 0.02], bevel: 0.004 });
  for (let i = 0; i < 5; i++) m.box(0.022, 0.085, 0.1, M.cloth(0xa87a42), { at: [-0.5 + i * 0.036, 0.012, 0.02], rot: [0, 0, i > 2 ? -24 : 0], bevel: 0.01 });
});

/** Paper rockets round a hoop, for over a cot; hangs from y = 0 */
export const rocketMobile = prop((m) => {
  const wire = M.steel(0x8b9092);
  m.tube([[0, 0, 0], [0, -0.35, 0]], 0.003, wire, { sides: 4 }).tube(Array.from({ length: 24 }, (_, i): V3 => [Math.cos(i * 0.2618) * 0.42, -0.35, Math.sin(i * 0.2618) * 0.42]), 0.006, M.wood(0xa8864a), { closed: true, sides: 5 });
  for (const a of [0, 90, 180, 270]) m.tube([[0, -0.2, 0], [Math.cos(a / 57.3) * 0.42, -0.35, Math.sin(a / 57.3) * 0.42]], 0.002, wire, { sides: 3 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    const [x, z, y] = [Math.cos(a) * 0.42, Math.sin(a) * 0.42, -0.62 - (i % 3) * 0.13];
    m.tube([[x, -0.35, z], [x, y + 0.2, z]], 0.002, wire, { sides: 3 });
    m.lathe([[0, 0.2], [0.035, 0.1], [0.036, 0], [0, 0]], M.paper([0xd8c04a, 0xb8573a, 0x5a7a9a][i % 3]), { at: [x, y, z], sides: 10 });
    for (let k = 0; k < 3; k++) m.box(0.004, 0.07, 0.06, M.paper(0xc8c0a8), { at: [x + Math.cos(k * 2.094) * 0.045, y - 0.03, z + Math.sin(k * 2.094) * 0.045], rot: [0, -k * 120 + 90, 0], bevel: 0 });
  }
});

/** A paper moon with a candle in it, 0.9 m, on a string; hangs from y = 0 */
export const paperMoon = prop((m, color: number = 0xffb060) => {
  const n = 18;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const a = (-0.62 + (1.24 * i) / n) * Math.PI;
    pts.push([-Math.cos(a) * 0.45, Math.sin(a) * 0.45]);
  }
  for (let i = n - 1; i > 0; i--) {
    const a = (-0.52 + (1.04 * i) / n) * Math.PI;
    pts.push([0.13 - Math.cos(a) * 0.36, Math.sin(a) * 0.4]);
  }
  m.plate(pts.reverse(), 0.12, M.glow(color, 1.5), { at: [0, -1.5, -0.06], bevel: 0.03 });
  m.tube([[0, -1.06, 0], [0, 2.6, 0]], 0.003, M.cloth(0x8a8f98), { sides: 3 });
  m.light([0, -1.6, 0], color, 2.6, 7);
});

/** The cake: three tiers and sixty-four candles, on a round table with a cloth. 1.5 m across, 1.7 m high */
export const partyCake = prop((m) => {
  const cloth = M.cloth(0xb8b0a0);
  m.cyl(0.05, 0.7, M.cast(0x2a2c2c), {}).cyl(0.32, 0.03, M.cast(0x2a2c2c), { sides: 20 });
  // Cloth down to the ankles, in folds
  m.surface(72, 6, (u, v) => {
    const a = u * Math.PI * 2;
    const r = 0.74 + v * (0.05 + 0.035 * Math.sin(a * 13)) ;
    return [Math.cos(a) * r, 0.76 - v * 0.62, Math.sin(a) * r];
  }, cloth, { closeU: true });
  m.cyl(0.745, 0.02, cloth, { at: [0, 0.75, 0], sides: 48, bevel: 0.006 });
  const tiers: Array<[number, number, number, number]> = [[0.44, 0.78, 0.2, 0xc8b898], [0.31, 0.98, 0.18, 0xc89a94], [0.18, 1.16, 0.16, 0xc8b898]];
  tiers.forEach(([r, y, h, c], k) => {
    m.cyl(r, h, M.gloss(c, { rough: 0.55 }), { at: [0, y, 0], sides: 40, bevel: 0.02 });
    const n = [30, 22, 12][k];
    // Icing: a rope along the foot, and drops down the side
    for (let i = 0; i < n * 2; i++) m.ball(0.016, M.gloss(0xd8d0c0, { rough: 0.5 }), { at: [Math.cos((i / n) * Math.PI) * (r + 0.004), y + 0.014, Math.sin((i / n) * Math.PI) * (r + 0.004)], sides: 6 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const [x, z] = [Math.cos(a) * (r - 0.035), Math.sin(a) * (r - 0.035)];
      m.cyl(0.006, 0.06, M.paper([0xb8573a, 0x5a7a9a, 0xc8a24a, 0x6a8a5a][i % 4]), { at: [x, y + h, z], sides: 6, bevel: 0 });
      flame(m, x, y + h + 0.06, z);
    }
  });
  // On top: a very small robot
  m.box(0.05, 0.05, 0.04, M.paint(TINT.hazard), { at: [0, 1.32, 0], bevel: 0.008 }).box(0.07, 0.045, 0.045, M.paint(TINT.hazard), { at: [0, 1.375, 0], bevel: 0.012 }).box(0.055, 0.028, 0.004, M.paint(0x1c2226), { at: [0, 1.383, 0.023] });
  for (const s of [-1, 1]) m.ball(0.006, M.glow(0x8ff0e4, 3), { at: [s * 0.013, 1.397, 0.026], sides: 6 });
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.2;
    m.cyl(0.095, 0.01, M.ceramic(0xb8b4a8), { at: [Math.cos(a) * 0.6, 0.77, Math.sin(a) * 0.6], sides: 18 });
  }
  m.light([0, 1.9, 0], 0xffb860, 3.4, 7);
  m.solid(1.5, 1.4, 1.5);
});

/** `n` balloons on strings that are tied to a stone; the lowest hangs 1.9 m over the deck */
export const balloons = prop((m, n: number = 5, seed: number = 1) => {
  const hue = [0xa83b32, 0x3b688a, 0xc89a34, 0x5a8a5a, 0x8a5a8a, 0xc87a4a];
  m.lathe([[0, 0], [0.11, 0], [0.13, 0.05], [0.07, 0.11], [0, 0.12]], M.stone(0x6a6862), { sides: 12 });
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed;
    const r = 0.16 + ((i * 7 + seed) % 4) * 0.11;
    const y = 2.1 + ((i * 5 + seed * 3) % 7) * 0.17;
    const at: V3 = [Math.cos(a) * r, y, Math.sin(a) * r];
    const c = hue[(i + seed) % hue.length];
    m.lathe([[0, -0.21], [0.05, -0.17], [0.125, -0.07], [0.152, 0.03], [0.13, 0.12], [0.075, 0.175], [0, 0.19]], M.plastic(c, { rough: 0.22 }), { at, sides: 18, crease: 80 });
    m.lathe([[0, 0.02], [0.018, 0], [0, 0.005]], M.plastic(c), { at: [at[0], y - 0.225, at[2]], sides: 6 });
    m.tube([[at[0], y - 0.21, at[2]], [at[0] * 0.5, y * 0.55, at[2] * 0.5], [0, 0.11, 0]], 0.0025, M.cloth(0xa8a294), { sides: 3, segments: 8 });
  }
});

/** One string of a big top: bulbs as large as a fist from the origin out along X for `len` metres, `drop` metres down, sagging */
export const tentString = prop((m, len: number, drop: number, sag: number, shift: number = 0) => {
  const at = (u: number): V3 => [u * len, -drop * u - sag * 4 * u * (1 - u), 0];
  m.tube(Array.from({ length: 25 }, (_, i) => at(i / 24)), 0.012, M.rubber(0x1a1c1c), { sides: 4, segments: 48 });
  const n = Math.round(len / 0.95);
  for (let i = 1; i < n; i++) {
    const [x, y] = at(i / n);
    const hue = [0xffc070, 0xffb258, 0xffc880, [0xe87a5a, 0x8ab8e0, 0xe8a0b8, 0x9ad08a][(Math.floor(i / 4) + shift) % 4]][i % 4];
    m.lathe([[0, -0.26], [0.05, -0.24], [0.078, -0.18], [0.06, -0.11], [0.034, -0.07]], M.glow(hue, 3, i % 9 === 4 ? 'chase' : 'steady'), { at: [x, y, 0], sides: 8, crease: 60 }).cyl(0.036, 0.07, M.plastic(0x22262a), { at: [x, y - 0.075, 0], sides: 6, bevel: 0 });
    if (i % 9 === 4) m.light([x, y - 0.4, 0], 0xffc078, 2.2, 9);
  }
});

const invitation = print('party-banner', 1400, 200, (g: G, w, h, rnd) => {
  paper(g, w, h, rnd, '#d8ccb0', 0.25);
  const words = 'Everybody is invited. Bring a cup.';
  text(g, words, w / 2, h / 2, 104, '#8a2f24', { font: FONT.serif, align: 'center', maxW: w - 190 });
  drawPatch(g, w - 58, h / 2 + 4, 74, { smile: true });
  drawPatch(g, 58, h / 2 + 4, 74, { smile: true });
});
/** Banner to be hung over a flight of stairs, readable from both sides; its upper edge is y = 0 */
export const partyBanner = prop((m, w: number = 12) => {
  const h = w / 7;
  m.box(w, h, 0.02, M.cloth(0xc8bca0), { at: [0, -h, 0], bevel: 0 });
  for (const yaw of [0, 180]) m.print(invitation, w * 0.995, h * 0.99, { at: [0, -h / 2, yaw ? -0.014 : 0.014], rot: [0, yaw, 0], glow: 0.14 });
  for (const s of [-1, 1]) m.tube([[s * (w / 2), 0, 0], [s * (w / 2 + 1.6), 0.9, 0]], 0.012, M.cloth(0x7c725e), { sides: 4 });
});

export const samples = (): Samples => ({
  'work order': workOrder("Mags's parlour"),
  'mended plate': mendedPlate("Mags's parlour"),
  bell: arrivalBell(0.8),
  candelabra: candelabra(),
  jar: jarCandle(),
  tureen: soupTureen(),
  mobile: rocketMobile(),
  moon: paperMoon(),
  cake: partyCake(),
  tent: tentString(8, 2, 0.6),
  balloons: balloons(),
  banner: partyBanner(6),
});
