import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { boltRing, bolts, chain, gear, strut } from './industryKit';
import type { Samples } from './library';

/** What the foundry was casting when the bell went, and the line it hangs on to cool. */

type V2 = [number, number];

const IRON = M.cast(0x2c2a29, { wear: 0.8 });
const RAIL = M.paint(0xb07c22, { wear: 0.9 });
const STEEL = M.steel(0x7c8285, { rough: 0.42, wear: 0.7 });
const BRASS = M.polished(0xe8c070, { rough: 0.34, wear: 0.25 });
const SAND = M.stone(0x5a4632, { rough: 1 });
const HOT = M.glow(0xff7a24, 2.2, 'pulse');
const EMBER = M.glow(0xd8451a, 1.1, 'pulse');
/** Has not got far yet: rusty red, and lit by its own warmth */
const CHERRY = M.cast(0xc05a2c, { wear: 0.15, rough: 0.8 });
const TAU = Math.PI * 2;

const ellipse = (rx: number, ry: number, from = 0, to = 360, n = 40): V2[] =>
  Array.from({ length: n + (to - from < 360 ? 1 : 0) }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) / 360) * TAU;
    return [0.44 + Math.cos(a) * rx, 0.5 + Math.sin(a) * ry];
  });

/** Capitals one unit high, from x = 0: outline, holes and width */
const LETTERS: Record<string, { out: V2[]; holes?: V2[][]; w: number }> = {
  W: { w: 1.12, out: [[0, 1], [0.24, 0], [0.45, 0], [0.56, 0.5], [0.67, 0], [0.88, 0], [1.12, 1], [0.9, 1], [0.77, 0.36], [0.65, 0.88], [0.47, 0.88], [0.35, 0.36], [0.22, 1]] },
  E: { w: 0.68, out: [[0, 0], [0.68, 0], [0.68, 0.2], [0.22, 0.2], [0.22, 0.4], [0.58, 0.4], [0.58, 0.6], [0.22, 0.6], [0.22, 0.8], [0.68, 0.8], [0.68, 1], [0, 1]] },
  L: { w: 0.64, out: [[0, 0], [0.64, 0], [0.64, 0.2], [0.22, 0.2], [0.22, 1], [0, 1]] },
  C: { w: 0.82, out: [...ellipse(0.44, 0.5, 42, 318), ...ellipse(0.23, 0.29, 42, 318).reverse()] },
  O: { w: 0.88, out: ellipse(0.44, 0.5), holes: [ellipse(0.22, 0.29)] },
  M: { w: 0.98, out: [[0, 0], [0.21, 0], [0.21, 0.6], [0.41, 0.14], [0.57, 0.14], [0.77, 0.6], [0.77, 0], [0.98, 0], [0.98, 1], [0.77, 1], [0.49, 0.42], [0.21, 1], [0, 1]] },
  H: { w: 0.78, out: [[0, 0], [0.22, 0], [0.22, 0.4], [0.56, 0.4], [0.56, 0], [0.78, 0], [0.78, 1], [0.56, 1], [0.56, 0.6], [0.22, 0.6], [0.22, 1], [0, 1]] },
};
export const letterWidth = (ch: string, h: number): number => (LETTERS[ch]?.w ?? 0.5) * h;
const sized = (points: V2[], h: number, w: number): V2[] => points.map(([x, y]) => [x * h - w / 2, y * h]);

/** The trolley at y = 0, under the rail, and two chains down to whatever hangs `drop` metres lower */
function trolley(m: Model, drop: number, half: number): void {
  m.box(0.5, 0.2, 0.3, IRON, { at: [0, -0.24, 0], bevel: 0.03 });
  for (const s of [-1, 1]) for (const x of [-0.17, 0.17]) m.cyl(0.1, 0.06, STEEL, { at: [x, 0.02, s * 0.13], rot: [90, 0, 0], sides: 14, bevel: 0.01 });
  m.box(half * 2 + 0.3, 0.14, 0.16, IRON, { at: [0, -0.52, 0], bevel: 0.03 });
  for (const s of [-1, 1]) chain(m, [s * half, -0.52, 0], [s * half, -drop, 0], 0.12);
}

/** A letter for the arrival hall, `h` metres high, as it came out of the sand: brass, with the stubs of the runners still on it. Reads from +Z. */
export const castLetter = prop((m, ch: string = 'E', h: number = 2.6, drop: number = 1.5) => {
  const { out, holes, w: k } = LETTERS[ch] ?? LETTERS.E;
  const w = k * h;
  trolley(m, drop + 0.06, w * 0.34);
  m.plate(sized(out, h, w), h * 0.13, BRASS, { at: [0, -drop - h, -h * 0.065], bevel: h * 0.018, holes: holes?.map((o) => sized(o, h, w)) });
  for (const s of [-1, 1]) m.cyl(0.07, 0.16, IRON, { at: [s * w * 0.34, -drop - 0.02, 0], sides: 10 });
  m.light([0, -drop - h * 0.5, 2.6], 0xffe0b0, 7, 8).light([0, -drop - h * 0.5, -2.4], 0xffa850, 4, 9);
});

/** The last one, still in its box of sand. `full`: the metal is in it. Flat enough to walk over; reads from +Z, lying on its back. */
export const letterInSand = prop((m, ch: string = 'E', h: number = 2.6, full: boolean = true) => {
  const { out, holes, w: k } = LETTERS[ch] ?? LETTERS.E;
  const w = k * h;
  const [W, D] = [w + 1.3, h + 1.2];
  m.box(W, 0.06, D, SAND, { bevel: 0.01 });
  for (const s of [-1, 1]) {
    m.box(W + 0.24, 0.13, 0.12, IRON, { at: [0, 0, s * (D / 2 + 0.05)], bevel: 0.03 }).box(0.12, 0.13, D, IRON, { at: [s * (W / 2 + 0.05), 0, 0], bevel: 0.03 });
    for (const z of [-0.3, 0.3]) m.box(0.34, 0.05, 0.12, STEEL, { at: [s * (W / 2 + 0.2), 0.04, z * D], bevel: 0.02 });
  }
  const pose = { at: [0, 0.055, h / 2] as V3, rot: [-90, 0, 0] as V3, holes: holes?.map((o) => sized(o, h, w)) };
  if (full) {
    m.plate(sized(out, h, w), 0.035, EMBER, { ...pose, bevel: 0.006 });
    // The heart of it is hotter than the edge
    m.box(0.2, 0.012, h * 0.8, HOT, { at: [-w / 2 + h * 0.11, 0.088, 0], bevel: 0 });
    m.light([0, 0.9, 0], 0xff8434, 3, 8);
  } else m.plate(sized(out, h, w), 0.012, M.stone(0x2c241c, { rough: 1 }), { ...pose, bevel: 0 });
  m.box(0.16, 0.05, 0.62, full ? EMBER : IRON, { at: [-w / 2 + h * 0.11, 0.05, -h / 2 - 0.3], bevel: 0.01 });
});

/** Rail of the cooling line, `len` metres along X with its underside at y = 0, and the chain that pulls it */
export const coolingRail = prop((m, len: number = 3.3) => {
  m.box(len, 0.05, 0.24, RAIL, { at: [0, 0, 0], bevel: 0.01 }).box(len, 0.24, 0.05, RAIL, { at: [0, 0.05, 0], bevel: 0.01 }).box(len, 0.05, 0.24, RAIL, { at: [0, 0.29, 0], bevel: 0.01 });
  m.box(0.3, 0.42, 0.34, IRON, { at: [0, 0.02, 0], bevel: 0.03 });
  bolts(m, [[-0.09, 0.12, 0.18], [0.09, 0.12, 0.18], [-0.09, 0.32, 0.18], [0.09, 0.32, 0.18]], 0.03);
  chain(m, [-len / 2, -0.12, 0.2], [len / 2, -0.12, 0.2], 0.11, 0x4a4440, 0.02);
});

/** Where the wind for the furnaces comes back out, high up in a wall: an iron cowl, and fire behind the slats */
export const flueVent = prop((m, w: number = 2.4, h: number = 1.5) => {
  m.box(w + 0.5, 0.3, 0.7, IRON, { at: [0, h + 0.12, 0.3], rot: [14, 0, 0], bevel: 0.05 });
  for (const s of [-1, 1]) m.box(0.24, h + 0.4, 0.5, IRON, { at: [s * (w / 2 + 0.1), -0.14, 0.24], bevel: 0.04 });
  m.box(w + 0.44, 0.22, 0.56, IRON, { at: [0, -0.2, 0.26], bevel: 0.04 });
  m.box(w, h, 0.05, EMBER, { at: [0, 0, 0.05], bevel: 0 });
  const n = Math.round(h / 0.24);
  for (let i = 0; i < n; i++) m.box(w, 0.05, 0.24, IRON, { at: [0, 0.1 + (i / n) * h, 0.22], rot: [-32, 0, 0], bevel: 0.01 });
  bolts(m, [-1, 1].flatMap((s) => [0, 0.5, 1].map((k): V3 => [s * (w / 2 + 0.1), 0.02 + k * h, 0.5])), 0.05);
  m.light([0, h * 0.5, 1.6], 0xff7a30, 5, 11).light([0, h + 2.6, 1.8], 0xff7a30, 2.4, 8);
});

export const CASTINGS = ['gear', 'wheel', 'bell', 'anchor', 'porthole', 'pan', 'hook', 'duck'] as const;
export type Casting = (typeof CASTINGS)[number];

/** The bell among them, 1.44 m at the mouth, hanging from y = 0, which is 0.1 m under what carries it */
export const castBell = prop((m, hot: boolean = false) => {
  m.lathe([[0, 0], [0.2, -0.02], [0.32, -0.14], [0.4, -0.6], [0.52, -0.94], [0.72, -1.1], [0.66, -1.12], [0.44, -0.94], [0.34, -0.6], [0, -0.14]].reverse() as V2[], hot ? CHERRY : BRASS, { sides: 36 });
  if (hot) for (const s of [-1, 1]) m.light([0, -0.9, s * 1.3], 0xff6a28, 5, 5);
});
export const castClapper = prop((m) => {
  m.cyl(0.022, 0.92, IRON, { at: [0, -1.04, 0], sides: 8 }).ball(0.12, IRON, { at: [0, -1.08, 0], sides: 14 });
});
/** How it hangs and swings */
export const CAST_BELL = { drop: 1.12, mouth: 0.72, play: 0.3 };

/** Something cast here, on its way round to cool, hanging `drop` metres under the rail. `hot`: it has not got far yet. */
export const castingOnLine = prop((m, what: Casting = 'gear', hot: boolean = false, drop: number = 1.3) => {
  const mat = hot ? CHERRY : what === 'porthole' ? BRASS : IRON;
  trolley(m, drop, 0.2);
  const y = -drop;
  switch (what) {
    case 'gear':
      gear(m, 0.95, 18, 0.24, mat, { at: [0, y - 0.9, -0.12], hole: 0.24 });
      m.lathe([[0.24, 0], [0.4, 0], [0.38, 0.4], [0.24, 0.4]], mat, { at: [0, y - 0.9, -0.2], rot: [90, 0, 0], sides: 24 });
      break;
    case 'wheel':
      m.lathe([[0.12, 0], [0.26, 0], [0.26, 0.1], [0.34, 0.06], [0.7, 0.05], [0.74, 0], [0.92, 0], [0.86, 0.2], [0.7, 0.2], [0.66, 0.1], [0.34, 0.1], [0.26, 0.26], [0.12, 0.26]], mat, { at: [0, y - 0.84, -0.13], rot: [90, 0, 0], sides: 40 });
      break;
    case 'bell':
      // `castBell`, so that it can swing
      return;
    case 'anchor':
      strut(m, [0, y - 0.05, 0], [0, y - 1.75, 0], 0.2, mat, 0.16);
      m.box(1.1, 0.14, 0.14, mat, { at: [0, y - 0.5, 0], bevel: 0.04 });
      m.tube([[-0.95, y - 1.15, 0], [-0.78, y - 1.6, 0], [0, y - 1.95, 0], [0.78, y - 1.6, 0], [0.95, y - 1.15, 0]], 0.12, mat, { sides: 12 });
      for (const s of [-1, 1]) m.plate([[0, 0.36], [0.24, -0.12], [-0.24, -0.12]], 0.08, mat, { at: [s * 0.95, y - 1.16, -0.04], rot: [0, 0, s * -14], bevel: 0.02 });
      break;
    case 'porthole':
      m.lathe([[0.62, 0], [0.9, 0], [0.9, 0.12], [0.8, 0.16], [0.62, 0.16]], mat, { at: [0, y - 0.86, -0.08], rot: [90, 0, 0], sides: 40 });
      boltRing(m, [0, y - 0.86, 0.08], 0.82, 10, 0.05);
      break;
    case 'pan':
      // Lou asked for a bigger one
      m.lathe([[0, 0], [0.86, 0], [1.02, 0.24], [0.97, 0.24], [0.82, 0.05], [0, 0.05]], mat, { at: [0, y - 2.1, -0.06], rot: [90, 0, 0], sides: 44 });
      strut(m, [0, y - 1.12, 0.12], [0, y - 0.05, 0.12], 0.2, mat, 0.08);
      break;
    case 'hook':
      m.tube([[0, y - 0.05, 0], [0, y - 0.62, 0], [0.42, y - 0.96, 0], [0.4, y - 1.5, 0], [-0.06, y - 1.72, 0], [-0.48, y - 1.42, 0], [-0.46, y - 1.1, 0]], 0.15, mat, { sides: 14, r2: 0.07 });
      break;
    case 'duck':
      // For the weather vane. There is no weather
      m.plate([[-0.95, 0.42], [-0.72, 0.1], [-0.2, 0], [0.34, 0.02], [0.62, 0.22], [0.66, 0.5], [0.6, 0.66], [0.72, 0.72], [0.98, 0.7], [0.96, 0.82], [0.78, 0.9], [0.62, 1.06], [0.38, 1.08], [0.2, 0.94], [0.2, 0.74], [0.3, 0.6], [0.06, 0.52], [-0.4, 0.56]], 0.1, mat, { at: [0, y - 1.12, -0.05], bevel: 0.03 });
      break;
  }
  if (hot) for (const s of [-1, 1]) m.light([0, y - 1, s * 1.3], 0xff6a28, 5, 5);
});

export const samples = (): Samples => ({
  'letters W E L': { width: 9, build: (s) => void s.put(castLetter('W'), -3, 0, 0, { y: 4.4 }).put(castLetter('E'), 0, 0, 0, { y: 4.4 }).put(castLetter('L'), 2.6, 0, 0, { y: 4.4 }) },
  'letters C O M H': { width: 12, build: (s) => void s.put(castLetter('C'), -4.5, 0, 0, { y: 4.4 }).put(castLetter('O'), -1.6, 0, 0, { y: 4.4 }).put(castLetter('M'), 1.6, 0, 0, { y: 4.4 }).put(castLetter('H'), 4.6, 0, 0, { y: 4.4 }) },
  'letter in sand': letterInSand(),
  'castings one': { width: 11, build: (s) => void CASTINGS.slice(0, 4).forEach((c, i) => {
    s.put(castingOnLine(c, i === 1), (i - 1.5) * 2.6, 0, 0, { y: 3.6 });
    if (c === 'bell') s.put(castBell(), (i - 1.5) * 2.6, 0, 0, { y: 2.2 }).put(castClapper(), (i - 1.5) * 2.6, 0, 0, { y: 2.2 });
  }) },
  'castings two': { width: 11, build: (s) => void CASTINGS.slice(4).forEach((c, i) => s.put(castingOnLine(c, i === 2), (i - 1.5) * 2.6, 0, 0, { y: 3.6 })) },
  'flue vent': { width: 5, build: (s) => void s.put(flueVent(), 0, 0, 0, { y: 1 }) },
  rail: { width: 5, build: (s) => void s.put(coolingRail(4), 0, 0, 0, { y: 2 }) },
});
