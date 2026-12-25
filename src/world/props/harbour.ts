import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, print, printsBy, text } from '../stage/prints';
import { dice, ring } from './industryKit';
import type { Samples } from './library';
import { blob, noise, strand } from './organic';

/**
 * Harbour. That is what it said on the front of tram number seven, and when the Guest let its people out on this beach
 * they decided that this was it. Three houses of driftwood and bone, a pier, lamps along the causeway, and a slip on
 * which they built a boat. They have been gone for a long time. Far out, on the other side, a light turns.
 */

const TAU = Math.PI * 2;
const BONE = M.stone(0xb9a592, { rough: 0.55, wear: 0.25 });
const DRIFT = [M.wood(0x7a6e64, { rough: 0.8, wear: 0.7 }), M.wood(0x685c54, { rough: 0.8, wear: 0.7 }), M.wood(0x8a7c6c, { rough: 0.8, wear: 0.7 })];
const IRON = M.cast(0x2e3032, { wear: 0.6 });
const ROPE = M.cloth(0x9a8868);
const TEAL = 0x6ff0dc;
const ROCK = M.stone(0x47434e, { rough: 0.75, wear: 0.2 });
const TRAM = M.paint(0x2f5a4e, { wear: 0.7 });
const CREAM = M.paint(0xb9ad8c, { wear: 0.65 });

// ------------------------------------------------------------------ houses

const doorNo = printsBy((n: number) => print(`harbour-door-${n}`, 90, 90, (g, w, h) => {
  g.fillStyle = '#c8bc98';
  g.beginPath();
  g.arc(w / 2, h / 2, 42, 0, TAU);
  g.fill();
  text(g, String(n), w / 2, 66, 58, '#26352f', { font: FONT.serif, weight: 700, align: 'center' });
}));
const DOORS = [0x2f5a4e, 0x8a3a30, 0x3a5470];

/** House of driftwood under two bows of bone, 5.4 x 4.2 m, door to +Z. `lamp`: somebody left a light on. */
export const harbourHouse = prop((m, no: number = 1, lamp: boolean = false) => {
  const r = dice(no * 19 + 4);
  const [W, D, H] = [5, 3.8, 2.3];
  const wood = (i: number) => DRIFT[(i * 7 + no) % 3];
  const glow = M.glow(0xffc070, lamp ? 1.5 : 0.001);
  const pane = lamp ? glow : M.glass(0x8aa0a8, 0.5, { rough: 0.1 });
  // Planks lying on each other, none of them quite the same length; the front leaves room for a door and a round window
  const n = 9;
  for (let i = 0; i < n; i++) {
    const [y, h] = [(i / n) * H, H / n - 0.012];
    const j = (): number => (r() - 0.5) * 0.16;
    m.box(W + 0.1 + j(), h, 0.09, wood(i), { at: [j(), y, -D / 2], bevel: 0.015 });
    for (const s of [-1, 1]) m.box(0.09, h, D + j(), wood(i + s + 3), { at: [(s * W) / 2, y, 0], bevel: 0.015 });
    const doorSide = i < 8;
    if (doorSide) m.box(1.9 + j(), h, 0.09, wood(i + 1), { at: [-1.6, y, D / 2], bevel: 0.015 }).box(1.05 + j() * 0.4, h, 0.09, wood(i + 2), { at: [0.98 + 0.3, y, D / 2 - 0.02], bevel: 0.015 });
    else m.box(W, h, 0.09, wood(i), { at: [0, y, D / 2], bevel: 0.015 });
    if (i < 2 || i > 6) m.box(0.8, h, 0.09, wood(i), { at: [2.14, y, D / 2], bevel: 0.015 });
  }
  // The round window is off the tram's end, the square one off its side
  ring(m, 0.44, 0.06, CREAM, { at: [-1.62, 1.35, D / 2 + 0.06], rot: [90, 0, 0], sides: 28 });
  m.cyl(0.42, 0.03, pane, { at: [-1.62, 1.35, D / 2 + 0.04], rot: [90, 0, 0], sides: 26 }).box(0.86, 0.05, 0.05, CREAM, { at: [-1.62, 1.325, D / 2 + 0.08], bevel: 0.01 }).box(0.05, 0.86, 0.05, CREAM, { at: [-1.62, 0.92, D / 2 + 0.08], bevel: 0.01 });
  m.box(0.7, 1.24, 0.03, pane, { at: [2.14, 0.54, D / 2 - 0.01], bevel: 0 }).box(0.84, 0.07, 0.12, CREAM, { at: [2.14, 0.5, D / 2 + 0.02], bevel: 0.015 }).box(0.84, 0.07, 0.12, CREAM, { at: [2.14, 1.76, D / 2 + 0.02], bevel: 0.015 });
  // Door, with the number their seat had
  m.box(0.98, 2, 0.07, M.paint(DOORS[no % 3], { wear: 0.75 }), { at: [0.18, 0.02, D / 2 + 0.02], bevel: 0.02 }).print(doorNo(no), 0.24, 0.24, { at: [0.18, 1.62, D / 2 + 0.062] }).ball(0.04, M.polished(0xb08a3e), { at: [0.54, 1.02, D / 2 + 0.09], sides: 10 }).box(1.3, 0.12, 0.7, ROCK, { at: [0.18, -0.02, D / 2 + 0.42], bevel: 0.04 });
  // Gables of boards, and a roof of weed over a sagging ridge
  const ridge = (x: number): number => 3.95 - 0.22 * Math.cos((x / W) * Math.PI);
  for (const s of [-1, 1]) m.plate([[-D / 2, 0], [D / 2, 0], [0.12, 1.55], [-0.12, 1.55]], 0.08, DRIFT[(no + 1) % 3], { at: [s * (W / 2 - (s > 0 ? 0 : 0.08)), H - 0.02, 0], rot: [0, -90, 0], bevel: 0.01 });
  const thatch = M.leaf([0x4a4a38, 0x54483a, 0x3e4a42][no % 3], { rough: 0.95 });
  for (const s of [-1, 1]) for (const lay of [0, 1]) m.surface(30, 9, (u, v) => {
    const x = (u - 0.5) * (W + 0.9 - lay * 0.1) * s;
    const rag = 0.2 * noise(x * 3.1 + lay * 9 + no, s * 4) + 0.1 * Math.sin(x * 17);
    const k = v * (lay ? 0.56 : 1);
    const [y0, y1] = [ridge(x) + lay * 0.08, H - 0.28 + lay * 0.06];
    return [x, y0 + (y1 - y0) * k + 0.14 * Math.sin(k * Math.PI) + 0.07 * noise(x * 2, k * 6 + lay), s * (D / 2 + 0.46) * k + (v > 0.98 ? s * rag : 0)];
  }, thatch, { leaf: true });
  // The bows it hangs from
  for (const x of [-W / 2 - 0.28, W / 2 + 0.28]) for (const s of [-1, 1]) strand(m, [[x, -0.3, s * (D / 2 + 0.75)], [x, 1.7, s * (D / 2 + 0.6)], [x, 3.4, s * 0.95], [x + (r() - 0.5) * 0.3, 4.7, -s * 0.45]], (v) => 0.15 - 0.1 * v, BONE, { sides: 9, segs: 18 });
  m.cyl(0.13, 1.5, IRON, { at: [-1.5, 3.1, -0.7], sides: 14 }).lathe([[0.26, 0], [0.05, 0.16], [0, 0.17]], IRON, { at: [-1.5, 4.66, -0.7], sides: 14 });
  // What stands in front of it
  if (no === 1) m.box(1.5, 0.07, 0.36, DRIFT[2], { at: [-1.6, 0.42, D / 2 + 0.6], bevel: 0.02 }).box(0.1, 0.42, 0.3, DRIFT[0], { at: [-2.2, 0, D / 2 + 0.6], bevel: 0.02 }).box(0.1, 0.42, 0.3, DRIFT[0], { at: [-1, 0, D / 2 + 0.6], bevel: 0.02 });
  else for (let i = 0; i < 4; i++) m.cyl(0.13 + 0.03 * (i % 2), 0.3, i % 2 ? M.ceramic(0x8a4a34) : CREAM, { at: [-2.2 + i * 0.42, 0, D / 2 + 0.4], r2: 0.17, sides: 12 }), blob(m, [-2.2 + i * 0.42, 0.42, D / 2 + 0.4], [0.17, 0.2, 0.17], M.leaf(0x3a5a48), { lump: 0.3, seed: i + no });
  if (lamp) m.light([-1.6, 1.5, D / 2 + 0.9], 0xffc070, 3.4, 9).light([2, 1.3, D / 2 + 0.8], 0xffc070, 2.4, 7);
  m.solid(5.6, 3.4, 4.2);
});

const slipSign = print('harbour-slip', 420, 250, (g, w, h) => {
  g.fillStyle = '#2f4a44';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c8bc98';
  g.lineWidth = 6;
  g.strokeRect(12, 12, w - 24, h - 24);
  text(g, 'Boat', 34, 84, 62, '#d8cca8', { font: FONT.serif, weight: 700 });
  text(g, 'Left on a Tuesday. If you have', 34, 138, 26, '#d8cca8', { font: FONT.serif, maxW: w - 66 });
  text(g, 'only just missed it: sorry. Wave,', 34, 172, 26, '#d8cca8', { font: FONT.serif, maxW: w - 66 });
  text(g, 'we may still see you.', 34, 206, 26, '#d8cca8', { font: FONT.serif, maxW: w - 66 });
});
/** The slip where they built it, 9 m long, running down along +Z; its cradle is empty */
export const emptySlip = prop((m) => {
  for (const s of [-1, 1]) m.box(0.34, 0.24, 9, DRIFT[1], { at: [s * 1.1, 0, 0], bevel: 0.04 });
  for (let i = 0; i < 9; i++) m.box(3.2 + (i % 3) * 0.2, 0.16, 0.26, DRIFT[i % 3], { at: [(i % 2) * 0.1, -0.06, -4 + i], rot: [0, ((i * 37) % 7) - 3, 0], bevel: 0.03 });
  for (const z of [-2.6, 0, 2.4]) for (const s of [-1, 1]) strand(m, [[s * 0.4, 0.3, z], [s * 1.5, 0.7, z], [s * 2.1, 1.7 + z * 0.06, z]], (v) => 0.12 - 0.05 * v, BONE, { sides: 8, segs: 10 });
  // Shavings, a saw horse, a pot of tar, and a sign for whoever comes too late
  m.box(1.5, 0.08, 0.14, DRIFT[2], { at: [3.3, 0.72, -2.2], rot: [0, 20, 0], bevel: 0.02 });
  for (const s of [-1, 1]) for (const q of [-1, 1]) m.tube([[3.3 + s * 0.56, 0.72, -2.2 - s * 0.2], [3.3 + s * 0.62 + q * 0.06, 0, -2.2 - s * 0.2 + q * 0.3]], 0.035, DRIFT[0], { sides: 6 });
  m.cyl(0.22, 0.34, IRON, { at: [2.7, 0, -0.6], sides: 16, bevel: 0.02 }).cyl(0.19, 0.02, M.rubber(0x0c0c0e), { at: [2.7, 0.33, -0.6], sides: 14 });
  m.box(1.5, 0.92, 0.06, DRIFT[0], { at: [-2.6, 1, -3.6], rot: [-4, 24, 0], bevel: 0.02 }).print(slipSign, 1.4, 0.83, { at: [-2.584, 1.46, -3.548], rot: [-4, 24, 0] });
  for (const s of [-1, 1]) m.box(0.1, 1.9, 0.1, DRIFT[1], { at: [-2.6 + s * 0.62, 0, -3.66 - s * 0.28], bevel: 0.02 });
  m.solid(2.8, 1, 8.6);
});

/** A pier on posts of bone, `len` long, going out along +Z from z = 0; deck at y = 0, rope across the entrance */
export const pier = prop((m, len: number = 14) => {
  const n = Math.round(len / 0.3);
  for (let i = 0; i < n; i++) if (i % 17 !== 11) m.box(2.1 + ((i * 13) % 5) * 0.05, 0.07, 0.26, DRIFT[(i * 5) % 3], { at: [((i * 7) % 3) * 0.03, -0.1, 0.15 + i * 0.3], rot: [0, ((i * 11) % 5) - 2, 0], bevel: 0.015 });
  for (const s of [-1, 1]) {
    m.box(0.16, 0.18, len, DRIFT[1], { at: [s * 0.82, -0.28, len / 2], bevel: 0.03 });
    for (let z = 0.6; z < len; z += 3.1) strand(m, [[s * 1.1, -4, z], [s * 1.06, -1, z], [s * 1.02, 0.9 + ((z * 3) % 2) * 0.2, z]], (v) => 0.17 - 0.07 * v, BONE, { sides: 9, segs: 10 });
  }
  m.tube([[-1.02, 0.8, 0.6], [0, 0.55, 0.62], [1.02, 0.8, 0.6]], 0.03, ROPE, { sides: 7, corner: 0.3 });
  m.add(floatLamp(1.6), { at: [0.9, 0, len - 0.4] });
});

// ------------------------------------------------------------------ lamps

const floatGlass = M.glass(0x6ac0a8, 0.42, { rough: 0.06 });
/** Lamp on a rib, `h` high: a green glass float with weed in it that has never gone out */
export const floatLamp = prop((m, h: number = 3.2) => {
  strand(m, [[0, -2.4, 0], [0.05, h * 0.5, 0], [-0.1, h, 0], [0.34, h + 0.44, 0], [0.62, h + 0.2, 0]], (v) => 0.12 - 0.075 * v, BONE, { sides: 9, segs: 22 });
  m.tube([[0.62, h + 0.2, 0], [0.62, h - 0.06, 0]], 0.012, ROPE, { sides: 5 });
  m.ball(0.23, floatGlass, { at: [0.62, h - 0.28, 0], sides: 18 });
  for (const a of [0, 60, 120]) ring(m, 0.236, 0.01, ROPE, { at: [0.62, h - 0.28, 0], rot: [90, a, 0], sides: 20 });
  blob(m, [0.62, h - 0.32, 0], [0.11, 0.12, 0.11], M.glow(TEAL, 2.6, 'pulse'), { lump: 0.3, sides: 10, rings: 7 });
  m.light([0.62, h - 0.5, 0], TEAL, 2.4, 8);
});

/** Rope with floats and pennants from (0, h, 0) to (len, h, 0), sagging */
export const floatRope = prop((m, len: number = 8, seed: number = 1) => {
  const y = (t: number): number => -len * 0.09 * 4 * t * (1 - t);
  m.tube(Array.from({ length: 13 }, (_, i): V3 => [(i / 12) * len, y(i / 12), 0]), 0.016, ROPE, { sides: 5 });
  const n = Math.round(len / 0.8);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if ((i + seed) % 3 === 0) m.ball(0.09, M.gloss([0xb8543a, 0xc8b48a, 0x4a7a88][(i + seed) % 3]), { at: [t * len, y(t) - 0.08, 0], sides: 10 });
    else m.plate([[-0.11, 0], [0.11, 0], [0, -0.3]], 0.008, M.cloth([0x9a3c30, 0xb8a884, 0x3a5a6a, 0xb08838][(i + seed) % 4], { wear: 0.6 }), { at: [t * len, y(t) - 0.01, 0], bevel: 0 });
  }
});

/** Net hung up to dry between two ribs, 3.6 m wide, never taken down */
export const dryingNet = prop((m, seed: number = 1) => {
  const r = dice(seed);
  for (const s of [-1, 1]) strand(m, [[s * 1.8, -0.4, 0], [s * 1.9, 1.2, 0.05], [s * 1.75, 2.5, -0.1]], (v) => 0.1 - 0.05 * v, BONE, { sides: 8, segs: 10 });
  const at = (u: number, v: number): V3 => [(u - 0.5) * 3.5, 2.3 - 0.34 * Math.sin(u * Math.PI) - v * (1.7 + 0.3 * Math.sin(u * 7)), 0.16 * Math.sin(u * 9 + v * 4) * v];
  for (let i = 0; i <= 14; i++) m.tube(Array.from({ length: 7 }, (_, k) => at(Math.min(1, Math.max(0, i / 14 + (k % 2) * 0.02)), k / 6)), 0.007, ROPE, { sides: 4 });
  for (let k = 0; k <= 9; k++) m.tube(Array.from({ length: 15 }, (_, i) => at(i / 14, k / 9)), 0.007, ROPE, { sides: 4 });
  for (let i = 0; i < 6; i++) m.ball(0.1, i % 2 ? floatGlass : M.gloss(0xb8543a), { at: at(0.1 + i * 0.16, 0.02 + r() * 0.05), sides: 12 });
  m.solid(3.8, 2.2, 0.3);
});

/** Mended places in a garden of shells: a bed of raked sand 3 m across with stones round it and one big shell in the middle */
export const shellGarden = prop((m, seed: number = 1) => {
  m.surface(40, 14, (u, v) => { const a = u * TAU; const q = 1.5 * (1 - v); return [Math.cos(a) * q, 0.05 + 0.02 * Math.sin(q * 26), -Math.sin(a) * q]; }, M.soil(0xa8957e), { closeU: true });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; blob(m, [Math.cos(a) * 1.56, 0.06, Math.sin(a) * 1.56], [0.16, 0.11, 0.13], i % 4 ? ROCK : BONE, { lump: 0.2, seed: i + seed }); }
  conchAt(m, [0.1, 0.02, 0], 0.7, seed);
});

function conchAt(m: Model, at: V3, s: number, seed: number): void {
  const shell = M.ceramic([0xb89a8a, 0x9a7f92, 0xc8b8a0, 0x8aa09a][seed % 4], { rough: 0.34 });
  const rose = M.ceramic(0xc88a80, { rough: 0.2 });
  /** Lies on its side: the point of the spire at -X, the long lip to +X. `u` along it, `a` round it. */
  const body = (u: number, a: number, out = 1): V3 => {
    const env = u < 0.62 ? 0.62 * Math.pow(u / 0.62, 1.25) : 0.62 * (1 - 0.8 * Math.pow((u - 0.62) / 0.38, 1.1));
    const w = 5.2 * Math.pow(u, 0.7) - a / TAU;
    const f = w - Math.floor(w);
    const step = u < 0.7 ? 0.8 + 0.24 * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.06)), 0.5) : 1.02;
    const r = s * (0.015 + env * step * out);
    return [at[0] + s * (u - 0.55) * 2.6, at[1] + s * (0.56 + (0.5 - u) * 0.34) + Math.cos(a) * r, at[2] + Math.sin(a) * r];
  };
  m.surface(44, 90, (u, v) => body(v, u * TAU), shell, { closeU: true });
  // The lip: an ear that flares out along the last turn, rose inside
  m.surface(20, 8, (u, v) => {
    const x = 0.5 + 0.46 * u;
    const flare = Math.sin(Math.min(1, u * 1.08) * Math.PI) ** 0.6;
    const p = body(x, 1.75 - v * 0.55 * flare, 1 + v * 0.75 * flare);
    return [p[0], Math.max(at[1] + 0.03 * s, p[1]), p[2] + 0.03 * s];
  }, rose, { leaf: true });
  blob(m, [at[0] + s * 0.42, at[1] + s * 0.36, at[2] + s * 0.36], [s * 0.42, s * 0.2, s * 0.14], M.ceramic(0x5a303a, { rough: 0.3 }), { sides: 16, rings: 10 });
  for (let k = 0; k < 7; k++) {
    const a = -1.5 + k * 0.42;
    const [p, q] = [body(0.6 + k * 0.006, a), body(0.58, a, 1.42)];
    strand(m, [p, q], (v) => s * 0.09 * (1 - v) + 0.004, shell, { sides: 7, segs: 4 });
  }
}
/** Shell as large as a shed, `s` about 1 for 2 m. Somebody has moved out. */
export const conch = prop((m, s: number = 1, seed: number = 1) => {
  conchAt(m, [0, -0.08 * s, 0], s, seed);
  m.solid(1.5 * s, 1.7 * s, 1.5 * s);
});

/** Flowers that are animals, open while the sea is away; 1.4 m across */
export const anemones = prop((m, seed: number = 1) => {
  const r = dice(seed * 11);
  for (let i = 0; i < 5; i++) {
    const [x, z] = [(r() - 0.5) * 1.3, (r() - 0.5) * 1.1];
    const s = 0.09 + r() * 0.12;
    const c = [0x8a3a5a, 0xa85a3a, 0x5a4a8a][Math.floor(r() * 3)];
    m.cyl(s * 0.8, s * 1.1, M.flesh(c, { rough: 0.3 }), { at: [x, 0, z], r2: s, sides: 12 });
    const n = 11;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + r();
      const [cx, cz] = [Math.cos(a), Math.sin(a)];
      const l = s * (1.3 + r() * 0.8);
      const tip: V3 = [x + cx * l, s * (1.6 + r() * 0.7), z + cz * l];
      strand(m, [[x + cx * s * 0.4, s, z + cz * s * 0.4], [x + cx * l * 0.7, s * 1.5, z + cz * l * 0.7], tip], (v) => s * (0.15 - 0.08 * v), M.flesh(c, { rough: 0.3 }), { sides: 5, segs: 5 });
      if (k % 2) m.ball(s * 0.12, M.glow(i % 2 ? TEAL : 0xff9ac0, 1.5, 'pulse'), { at: tip, sides: 6 });
    }
  }
  m.light([0, 0.5, 0], TEAL, 0.5, 4);
});

// ------------------------------------------------------------------ what the hunters painted

const CHALK = '#d8ccb4';
const RUST = '#b0563a';
/** Little people made of four strokes; `lamp`: this one carries a light */
function folk(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, spear = false, lamp = false): void {
  g.strokeStyle = g.fillStyle = color;
  g.lineWidth = s * 0.13;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x, y - s * 0.9, s * 0.13, 0, TAU);
  g.fill();
  g.beginPath();
  for (const p of [[0, -0.74, 0, -0.34], [0, -0.34, -0.17, 0], [0, -0.34, 0.17, 0], [0, -0.64, -0.24, -0.4], [0, -0.64, 0.26, -0.56]]) { g.moveTo(x + p[0] * s, y + p[1] * s); g.lineTo(x + p[2] * s, y + p[3] * s); }
  if (spear) { g.moveTo(x + s * 0.28, y); g.lineTo(x + s * 0.26, y - s * 1.3); }
  g.stroke();
  if (lamp) { g.fillStyle = '#e8b860'; g.beginPath(); g.arc(x + s * 0.32, y - s * 0.62, s * 0.12, 0, TAU); g.fill(); g.strokeStyle = 'rgba(232,184,96,0.7)'; g.lineWidth = s * 0.05; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beginPath(); g.moveTo(x + s * 0.32 + Math.cos(a) * s * 0.18, y - s * 0.62 + Math.sin(a) * s * 0.18); g.lineTo(x + s * 0.32 + Math.cos(a) * s * 0.28, y - s * 0.62 + Math.sin(a) * s * 0.28); g.stroke(); } }
}
/** Something with a very large mouth */
function guest(g: CanvasRenderingContext2D, x: number, y: number, s: number, open: number): void {
  g.strokeStyle = CHALK;
  g.lineWidth = s * 0.05;
  g.beginPath();
  g.moveTo(x, y - s * open);
  g.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s * 1.7, y - s * 0.9, x + s * 2.2, y - s * 0.2);
  g.bezierCurveTo(x + s * 1.8, y + s * 0.4, x + s * 0.6, y + s * 0.35, x, y + s * open * 0.5);
  g.quadraticCurveTo(x + s * 0.5, y - s * 0.1, x, y - s * open);
  g.stroke();
  g.fillStyle = CHALK;
  for (let i = 0; i < 6; i++) { const t = i / 6; g.beginPath(); g.moveTo(x + s * 0.4 * t, y - s * open * (1 - t * 0.7)); g.lineTo(x + s * 0.4 * t + s * 0.05, y - s * open * (1 - t * 0.7) + s * 0.14); g.lineTo(x + s * 0.4 * t + s * 0.1, y - s * open * (1 - t * 0.7)); g.fill(); }
  g.beginPath();
  g.arc(x + s * 0.72, y - s * 0.44, s * 0.06, 0, TAU);
  g.fill();
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + s * (0.95 + i * 0.22), y - s * 0.6); g.lineTo(x + s * (0.9 + i * 0.22), y + s * 0.1); g.stroke(); }
}
const wave = (g: CanvasRenderingContext2D, y: number, w: number): void => { g.strokeStyle = '#5aa8a0'; g.lineWidth = 6; for (let k = 0; k < 2; k++) { g.beginPath(); for (let x = 20; x < w - 20; x += 8) g.lineTo(x, y + k * 18 + Math.sin(x * 0.07 + k) * 6); g.stroke(); } };
const TALES: Array<(g: CanvasRenderingContext2D, w: number, h: number) => void> = [
  // One: the queens come over the water, and the ones with spears stand in a row
  (g, w, h) => {
    for (let i = 0; i < 3; i++) { const [x, y, s] = [w * (0.3 + i * 0.22), h * (0.3 + (i % 2) * 0.12), 90 - i * 16]; g.fillStyle = RUST; g.beginPath(); g.ellipse(x, y, s * 0.8, s * 0.36, -0.2, 0, TAU); g.fill(); g.strokeStyle = RUST; g.lineWidth = 7; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * s * 0.25, y + s * 0.2); g.lineTo(x + k * s * 0.42, y + s * 0.8); g.stroke(); g.beginPath(); g.moveTo(x + s * 0.5, y - s * 0.2); g.lineTo(x + s * (0.75 + k * 0.1), y - s * 0.8); g.stroke(); } }
    for (let i = 0; i < 7; i++) folk(g, w * (0.12 + i * 0.12), h * 0.92, 84, CHALK, true);
  },
  // Two: the harp, and everybody lying down
  (g, w, h) => {
    g.strokeStyle = CHALK; g.lineWidth = 12;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2 + s * 90, h * 0.9); g.quadraticCurveTo(w / 2 + s * 130, h * 0.3, w / 2, h * 0.12); g.stroke(); }
    g.lineWidth = 3; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(w / 2 + i * 18, h * 0.2 + Math.abs(i) * 14); g.lineTo(w / 2 + i * 18, h * 0.86); g.stroke(); }
    g.strokeStyle = '#5aa8a0'; g.lineWidth = 4; for (let i = 1; i < 5; i++) for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2, h * 0.5, 130 + i * 26, s > 0 ? -0.5 : Math.PI - 0.5, s > 0 ? 0.5 : Math.PI + 0.5); g.stroke(); }
    for (const x of [0.16, 0.84]) { g.fillStyle = RUST; g.beginPath(); g.ellipse(w * x, h * 0.88, 74, 26, 0, 0, TAU); g.fill(); }
  },
  // Three: a beast on the beach with its mouth open, and people coming out with a lamp and an umbrella
  (g, w, h) => {
    guest(g, w * 0.46, h * 0.62, 190, 0.62);
    for (let i = 0; i < 5; i++) folk(g, w * (0.1 + i * 0.085), h * (0.86 - (i % 2) * 0.02), 70 - (i === 2 ? 22 : 0), '#e0d6c0', false, i === 0);
    g.strokeStyle = g.fillStyle = '#e0d6c0'; g.beginPath(); g.arc(w * 0.36, h * 0.6, 30, Math.PI, 0); g.fill(); g.lineWidth = 4; g.beginPath(); g.moveTo(w * 0.36, h * 0.6); g.lineTo(w * 0.36, h * 0.72); g.stroke();
    wave(g, h * 0.92, w);
  },
  // Four: three houses, a boat, both kinds of people waving
  (g, w, h) => {
    g.strokeStyle = CHALK; g.lineWidth = 7;
    for (let i = 0; i < 3; i++) { const x = w * (0.08 + i * 0.13); g.strokeRect(x, h * 0.62, 70, 54); g.beginPath(); g.moveTo(x - 10, h * 0.62); g.lineTo(x + 35, h * 0.48); g.lineTo(x + 80, h * 0.62); g.stroke(); }
    g.beginPath(); g.moveTo(w * 0.6, h * 0.66); g.quadraticCurveTo(w * 0.76, h * 0.86, w * 0.93, h * 0.62); g.closePath(); g.stroke();
    g.fillStyle = CHALK; g.beginPath(); g.moveTo(w * 0.77, h * 0.6); g.lineTo(w * 0.77, h * 0.16); g.lineTo(w * 0.91, h * 0.55); g.fill();
    for (let i = 0; i < 4; i++) folk(g, w * (0.65 + i * 0.06), h * 0.68, 44, '#e0d6c0', false, i === 3);
    for (let i = 0; i < 3; i++) folk(g, w * (0.44 + i * 0.055), h * 0.8, 70, RUST, i === 1);
    wave(g, h * 0.86, w);
  },
];
const tale = printsBy((i: number) => print(`harbour-tale-${i}`, 640, 440, (g, w, h) => TALES[i % 4](g, w, h)));
/** Standing stone with a flat side, 3.6 x 3 m, painted by the hunters; `i` 0 to 3 is the part of the story */
export const paintedStone = prop((m, i: number = 0) => {
  const r = dice(i + 7);
  const pts: Array<[number, number]> = [[-1.95, -0.6], [1.95, -0.6], [2.02, 1.1], [1.78 - r() * 0.3, 2.5 + r() * 0.3], [0.5 + r() * 0.6, 3 + r() * 0.35], [-0.9, 2.8 + r() * 0.3], [-1.9, 2.2 + r() * 0.3]];
  m.plate(pts, 0.7, ROCK, { at: [0, 0, -0.7], bevel: 0.09 }).print(tale(i), 3.4, 2.34, { at: [0, 1.32, 0.012] });
  for (const s of [-1, 1]) blob(m, [s * 1.6, 0, 0.2], [0.44, 0.26, 0.34], ROCK, { lump: 0.25, seed: i + s });
  m.solid(3.9, 2.9, 0.8, [0, 0, -0.35]);
});

// ------------------------------------------------------------------ far out

/** Back of something that is passing by, `s` 1 for 24 m; spots along its side, facing +X; waterline at y = 0 */
export const seaBack = prop((m, s: number = 1) => {
  const hide = M.flesh(0x2a3440, { rough: 0.22 });
  strand(m, [[13 * s, -2.4 * s, 0], [8 * s, -0.4 * s, 0], [0, 0.5 * s, 0], [-8 * s, -0.7 * s, 0], [-14 * s, -2.6 * s, 0], [-19 * s, -2 * s, 0]], (v) => s * (0.5 + 2.3 * Math.sin(Math.min(1, v * 1.25) * Math.PI) ** 0.7), hide, { sides: 24, segs: 60 });
  for (let i = 0; i < 9; i++) { const x = (7 - i * 1.9) * s; const y = (1.7 + 0.9 * Math.sin((i / 8) * Math.PI)) * s; strand(m, [[x, y, 0], [x - 0.5 * s, y + 0.7 * s, 0], [x - 1.3 * s, y + 0.9 * s, 0]], (v) => s * 0.26 * (1 - v) + 0.01, hide, { sides: 7, segs: 6 }); }
  for (let i = 0; i < 16; i++) for (const q of [-1, 1]) blob(m, [(8.4 - i * 1.15) * s, (1 + 0.6 * Math.sin((i / 15) * Math.PI)) * s, q * (1.1 + 1.35 * Math.sin((i / 15) * Math.PI)) * s], [0.22 * s, 0.13 * s, 0.13 * s], M.glow(TEAL, 2.6, 'pulse'), { sides: 8, rings: 5 });
});

/** The other harbour: a tower on a rock with windows round its foot, seen from very far away; the lamp itself is `farFlash` */
export const farLight = prop((m) => {
  blob(m, [0, -1, 0], [11, 3.4, 8], ROCK, { lump: 0.24, seed: 3, sides: 24, rings: 14 });
  m.cyl(1.7, 12, CREAM, { at: [0, 1.4, 0], r2: 1.15, sides: 20 }).cyl(1.6, 2.4, TRAM, { at: [0, 6, 0], r2: 1.5, sides: 20 }).cyl(1.7, 0.3, IRON, { at: [0, 13.4, 0], sides: 20 }).lathe([[1.5, 0], [0.9, 1], [0, 1.5]], TRAM, { at: [0, 15.6, 0], sides: 18 });
  const lit = M.glow(0xffb45a, 4);
  for (const [x, z, w] of [[-5, 1.4, 3], [4.6, 1.8, 3.4], [7.6, 0, 2.4], [-7.4, -0.6, 2.4], [1.8, 3.6, 2.6]] as const) {
    m.box(w, 1.7, 2.2, DRIFT[0], { at: [x, 1.2, z], bevel: 0.04 }).plate([[-1.3, 0], [1.3, 0], [0, 1.2]], w + 0.3, DRIFT[1], { at: [x - w / 2 - 0.15, 2.9, z], rot: [0, 90, 0], bevel: 0.02 });
    m.box(0.8, 0.8, 0.05, lit, { at: [x - 0.5, 1.8, z + 1.12], bevel: 0 });
  }
});
/** The lamp of the other harbour. It shows every six seconds. */
export const farFlash = prop((m) => void m.ball(2.6, M.glow(0xffc878, 60), { at: [0, 14.8, 0], sides: 16 }));

export const samples = (): Samples => ({
  'house, lamp on': { width: 9, build: (s) => void s.put(harbourHouse(1, true), 0, 0) },
  house: { width: 9, build: (s) => void s.put(harbourHouse(2), 0, 0) },
  slip: { width: 11, build: (s) => void s.put(emptySlip(), 0, 0) },
  pier: { width: 12, build: (s) => void s.put(pier(10), 0, -4, 0, { y: 1.6 }) },
  'float lamps': { width: 10, build: (s) => void s.put(floatLamp(), -4, 0).put(floatLamp(), 3.6, 0).put(floatRope(7.6), -4, 0, 0, { y: 3 }) },
  net: { width: 6, build: (s) => void s.put(dryingNet(), 0, 0) },
  'shell garden': { width: 5, build: (s) => void s.put(shellGarden(), 0, 0) },
  conch: { width: 6, build: (s) => void s.put(conch(1.2, 2), -1.4, 0).put(conch(0.7, 3), 1.4, 0.4) },
  anemones: { width: 3, build: (s) => void s.put(anemones(1), -0.5, 0).put(anemones(2), 0.8, 0.2) },
  'painted stones, one and two': { width: 10, build: (s) => void s.put(paintedStone(0), -2.4, 0).put(paintedStone(1), 2.4, 0) },
  'painted stones, three and four': { width: 10, build: (s) => void s.put(paintedStone(2), -2.4, 0).put(paintedStone(3), 2.4, 0) },
  'sea back': { width: 30, build: (s) => void s.put(seaBack(0.8), 2, 0, 0, { y: 1.4 }) },
  'far light': { width: 30, build: (s) => void s.put(farLight(), 0, 0).put(farFlash(), 0, 0) },
});
