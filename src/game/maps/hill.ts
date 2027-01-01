import { LayoutBuilder, circle, curve, ellipse, grow, intersect, path, poly, subtract, union, type Pt, type SectorLayout } from '../../world/terrainShapes';
import type { SiegePlan, TownGate } from '../siege/types';
import { FACING, group, ownWaves, type MapSpec } from './spec';

/**
 * The hill: three terraces, none of them round and none quite over the other, so that every street has its own width.
 * `V` is the lower town, `U` the upper town, `T` the square on top.
 */
export interface Terrace {
  c: number;
  r: number;
  y: number;
  /** Radius, and how much it swells two and three times on the way round */
  rad: number;
  two: [number, number];
  three: [number, number];
}
export const V: Terrace = { c: 63, r: 38.5, y: 4.8, rad: 19.9, two: [1, 0], three: [0.8, 40] };
export const U: Terrace = { c: 64, r: 37.1, y: 9.6, rad: 12.7, two: [0.7, 60], three: [0.5, -20] };
export const T: Terrace = { c: 64.8, r: 35.9, y: 14.4, rad: 6.9, two: [0.4, -30], three: [0.3, 0] };
/** The gardens, and the terrace over them, lie a few steps lower */
export const STEP = 1.2;
/** How high the lake stands: at rest, and when it has taken the lower town */
export const LAKE = -2.4;
export const FLOOD = 7;
const RAD = Math.PI / 180;

/** How far the edge of a terrace is from its middle; angles in degrees, 0 = east, 90 = south */
export const reach = (t: Terrace, deg: number): number => t.rad + t.two[0] * Math.cos((2 * deg + t.two[1]) * RAD) + t.three[0] * Math.cos((3 * deg + t.three[1]) * RAD);
/** A point `off` tiles outside the edge of a terrace */
export const rim = (t: Terrace, deg: number, off = 0): Pt => [t.c + Math.cos(deg * RAD) * (reach(t, deg) + off), t.r + Math.sin(deg * RAD) * (reach(t, deg) + off)];
/** The way along the edge of a terrace */
export const along = (t: Terrace, off: number, a0: number, a1: number): Pt[] => {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 5));
  return Array.from({ length: n + 1 }, (_, i) => rim(t, a0 + ((a1 - a0) * i) / n, off));
};
const outline = (t: Terrace) => poly(along(t, 0, 0, 355));
const row = (t: Terrace, off: number, width: number, a0: number, a1: number) => path(along(t, off, a0, a1), width, true);
const flight = (t: Terrace, deg: number, out: number, into: number): Pt[] => [rim(t, deg, out), rim(t, deg, -into)];
const mid = ([a, b]: Pt[], k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** A point `by` tiles straight on from the end of a line */
const beyond = (line: Pt[], by: number): Pt => {
  const [a, b] = line.slice(-2);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [b[0] + ((b[0] - a[0]) / l) * by, b[1] + ((b[1] - a[1]) / l) * by];
};
const onward = (line: Pt[], by: number): Pt[] => [...line, beyond(line, by)];

/** Where the heart stands in every act, and the way of its wagon in between */
export const HEART: Pt[] = [[25.4, 42], rim(V, 150, -4.2), rim(U, 206, -3.1), [T.c, T.r]];
const CAUSEWAY = curve([[26.4, 42], [31.4, 42.9], [36.8, 42]]);
const TO_TOWN: Pt[] = [HEART[0], ...CAUSEWAY.slice(3), rim(V, 172, 0.4), rim(V, 171.4, -4.1), rim(V, 163, -5), HEART[1]];
const TO_TERRACE: Pt[] = [HEART[1], rim(V, 145, -2.3), rim(V, 138, -1.7), rim(V, 131.5, -2.6), rim(U, 131, 1.6), rim(U, 131, -2.2), rim(U, 142, -3.1), ...along(U, -3.1, 152, 200), HEART[2]];
const TO_SQUARE: Pt[] = [HEART[2], ...along(U, -3.1, 200, 122), rim(U, 110, -2.4), rim(T, 98, 5.6), rim(T, 98, -0.8), HEART[3]];
/**
 * The old aqueducts, from their towers on the far shore to the upper town. The town is round and they come in at an angle,
 * so both run on until the last corner of them is under the paving: a gap on one side otherwise.
 */
export const DUCT_WIDTH = 4;
export const NORTH_AQUEDUCT = onward(curve([[86.4, 11.2], [82.4, 15.4], [77, 20.4], rim(U, 300)]), 1.3);
export const SOUTH_AQUEDUCT = onward(curve([[96.6, 65.6], [89, 62.6], [79.4, 57], rim(U, 58)]), 0.8);
/** The towers they start from */
export const DUCT_HEADS: Pt[] = [NORTH_AQUEDUCT[0], SOUTH_AQUEDUCT[0]];
export const DUCT_HEAD_RADIUS = 3.7;
/**
 * The terrace is lower where the south one arrives. Its landing runs on to the stairs of the square, so that whoever comes
 * over the bridge can go on westwards on the level (the only way there is, and a Matriarch needs all of it), and the steps
 * down to the terrace are as wide as the bridge.
 */
const SOUTH_LANDING: Pt[] = [SOUTH_AQUEDUCT[SOUTH_AQUEDUCT.length - 1], beyond(SOUTH_AQUEDUCT, 1.2)];
const SOUTH_STEPS: Pt[] = [SOUTH_LANDING[1], beyond(SOUTH_AQUEDUCT, 2.6)];
/** Houses built into the hill, along the edge of a terrace: `off` and `width` in tiles, `over` metres above its street */
export interface HouseRow {
  t: Terrace;
  from: number;
  to: number;
  over: number;
  off: number;
  width: number;
}
const houses = (t: Terrace, from: number, to: number, over: number, off = 0.7, width = 1.4): HouseRow => ({ t, from, to, over, off, width });
export const HOUSES: HouseRow[] = [
  houses(U, 70, 86, 1.05),
  houses(U, 86, 99, 3.4),
  houses(U, 99, 117, 1.05),
  houses(U, 146, 160, 3.9),
  houses(U, 160, 177, 1.05),
  houses(U, 192, 214, 1.05),
  houses(U, 214, 230, 3.6),
  houses(U, 320, 338, 4.2),
  houses(U, 344, 364, 1.05),
  houses(T, 24, 44, 1.05, 0.6, 1.2),
  houses(T, 52, 72, 1.05, 0.6, 1.2),
  houses(T, 126, 152, 1.05, 0.6, 1.2),
  houses(T, 166, 200, 4.6, 0.3, 1.8),
  houses(T, 200, 234, 3.7, 0.3, 1.8),
  houses(T, 316, 338, 4.2, 0.3, 1.8),
  houses(T, -18, 16, 4.6, 0.3, 1.8),
];
/** Blocks in the streets of the lower town, with an alley behind them and the promenade in front */
export const BLOCKS: HouseRow[] = [houses(V, 97, 117, 5.8, -3.6, 2.2), houses(V, 192, 212, 4.6, -3.7, 2.2)];
/** Towers of the gate at the head of the causeway */
export const TOWERS: Pt[] = [rim(V, 181.6, -0.4), rim(V, 162.4, -0.4)];
/** The big lantern on the roofs of the square, and the height of its foot */
export const LANTERN: Pt = rim(T, 183, 0.3);
export const LANTERN_FOOT = T.y + 4.6;
/** Where the thing in the lake looks over the roofs */
const HERON: Pt = rim(U, 142, 5);
/** Open water, where one sees it from the hill */
const DEEP: Pt[] = [rim(V, 20, 11), rim(V, 62, 9), rim(V, 105, 10), rim(V, 140, 11), rim(V, 205, 9), rim(V, 228, 8), rim(V, 335, 11)];
/** Where the causeway breaks, and the width of the falling stone spans */
export const BREAK: Pt[] = [[29.4, 42.8], [35.6, 42.3]];
export const CAUSEWAY_SPAN_WIDTH = 17.2;

/**
 * Grand Atrium: a town on a hill under glass, in a lake. Built once, but the ground is not the same in every act:
 * 1 the far shore, 2 the lower town with the causeway gone, 3 the upper town with the lower one under water, and the
 * aqueducts open, 4 the square on top. 0 is how it is built: the first act without the part of the causeway that breaks,
 * which is a thing of its own.
 */
function layout(act: 0 | 1 | 2 | 3 | 4): SectorLayout {
  const L = new LayoutBuilder();
  const drowned = act >= 3;
  const lake = drowned ? FLOOD : LAKE;
  // The town on the far shore, and the lake
  L.solid(ellipse(54, 42, 53, 41), 8);
  L.pit('water', lake, ellipse(61, 42, 34.6, 30.6), ellipse(44, 57, 17, 15), ellipse(82, 53, 14.6, 17), ellipse(93.8, 31.2, 4.8, 5.4));
  // Up to the promenade on the far shore, with a headland at either end
  L.pit('water', lake, ellipse(38, 42, 14, 26), path(curve([[24.4, 18], [29.6, 29], [30.6, 42], [29.6, 55], [24.4, 66]]), 9));
  L.solid(circle(36, 71.4, 4.6), 7.4);
  L.solid(circle(90.6, 57.4, 4), 9);

  // The shore: a promenade along the water, the hall of the terminus, and the two tunnels its trams came out of
  const promenade = path(curve([[15, 8.4], [21, 17], [25.2, 29], [26.2, 42], [25.2, 55], [21, 67], [15, 75.6]]), 6.4);
  const hall = ellipse(13.4, 42, 9, 11.4);
  if (act <= 1) {
    L.floor('plaza', 0, promenade, circle(13, 8.6, 5), circle(13, 75.4, 5));
    L.floor('smelter', 0, hall, path(curve([[11, 9], [7.4, 18], [7.8, 27], [10.6, 34]]), 4.8), path(curve([[11, 75], [6.6, 66], [7, 56], [10.6, 50]]), 4.8));
    L.floor('plaza', 0, path([[20, 36.4], [25, 36.4]], 3.4), path([[20, 42], [26, 42]], 5.2), path([[20, 48], [25, 48]], 3.4));
  } else L.pit('water', lake, promenade, hall, circle(13, 8.6, 5), circle(13, 75.4, 5));
  L.floor('bridge', 0, path(CAUSEWAY, 5.4));
  if (act !== 1) L.pit('water', lake, path(BREAK, 7, true));
  if (drowned) L.pit('water', lake, path(CAUSEWAY, 7));

  // South: the quay of names and its bridge
  const quay = ellipse(72, 77, 8.6, 4.4);
  const southBridge = path(curve([[71, 75.2], [69.4, 69], [66.6, 63.2]]), 4.8);
  // East: the garden shore and two footbridges round a pond of lilies
  const shore = ellipse(99.4, 33, 5.6, 8.2);
  const eye = [path(curve([[96.4, 28.8], [93, 26.8], [89.8, 29.6]]), 3), path(curve([[96.4, 36.2], [93, 36.8], [89.8, 33]]), 3), circle(89.4, 31.2, 2.7)];
  // North: the goods yard at the foot of the hill, no water between
  const yard = [path(curve([[47, 11.8], [55, 8.6], [65, 8.6], [73, 11.4], [82, 16.5]]), 6.4), circle(46, 12.6, 4.6), row(V, 4.2, 8.6, 258, 314)];
  if (drowned) L.pit('water', lake, quay, southBridge, shore, ...eye, ...yard);
  else {
    L.floor('cryo', 0, quay);
    L.floor('bridge', 0, southBridge, ...eye);
    L.floor('hive', 0, shore);
    L.floor('smelter', 0, ...yard);
  }

  // Lower town, with the gardens a few steps further down
  if (drowned) L.pit('water', lake, outline(V), row(V, 1.9, 3.82, 262, 303));
  else {
    L.floor('plaza', V.y, outline(V));
    L.floor('hive', V.y - STEP, row(V, -4, 8.02, -36, 58));
    L.stairs('sanctum', V.y - STEP, V.y, along(V, -4, 57, 63), 8);
    L.stairs('sanctum', V.y - STEP, V.y, along(V, -4, -35, -41), 8);
    L.stairs('sanctum', 0, V.y, flight(V, 82, 5.6, 0.8), 5.2);
    L.stairs('sanctum', 0, V.y - STEP, flight(V, -15.6, 4.6, 0.6), 4.6);
    L.ramp('bridge', 0, V.y, along(V, 1.9, 300, 273), 3.8);
    L.floor('bridge', V.y, row(V, 1.9, 3.82, 264, 273));
  }
  // The wagon needs a slope, not steps
  L.ramp('bridge', 0, V.y, [CAUSEWAY[CAUSEWAY.length - 1], rim(V, 172, -0.4)], 5.4);
  if (drowned) L.pit('water', lake, path([CAUSEWAY[CAUSEWAY.length - 1], rim(V, 172, 0.1)], 6));

  // The aqueducts pass over streets and water until there is nothing left below them
  const heads = DUCT_HEADS.map((p) => circle(...p, DUCT_HEAD_RADIUS));
  const ducts = [NORTH_AQUEDUCT, SOUTH_AQUEDUCT].map((line) => path(line, DUCT_WIDTH, true));
  // Where they arrive the hill is a hand's breadth wider, or the lower paving would peep out under the landing
  const brink = grow(outline(U), 0.03);
  if (drowned) L.floor('bridge', U.y, ...ducts);
  else for (const d of ducts) L.roof(subtract(d, union(brink, ...heads)), U.y - 0.45, U.y, 'bridge');
  L.floor('bridge', U.y, ...heads);

  // Upper town; its terrace over the gardens is lower too
  L.floor('sanctum', U.y, outline(U));
  L.floor('plaza', U.y - STEP, row(U, -3, 6.02, 14, 68));
  L.floor('sanctum', U.y, path(SOUTH_LANDING, DUCT_WIDTH, true));
  L.stairs('sanctum', U.y, U.y - STEP, SOUTH_STEPS, DUCT_WIDTH);
  L.stairs('sanctum', U.y - STEP, U.y, along(U, -3, 15, 8), 6);
  const market = flight(U, 131, 4.2, 0.8);
  const garden = flight(U, 33, 4.4, 0.9);
  const north = along(U, 1.5, 274, 248);
  if (drowned) {
    // Only the upper half of every flight is still above the water
    L.stairs('bridge', V.y + 2.4, U.y, [mid(market, 0.5), market[1]], 5.6);
    L.stairs('bridge', V.y + 2.4, U.y - STEP, [mid(garden, 0.75), garden[1]], 4.6);
    L.stairs('bridge', V.y + 2.4, U.y, along(U, 1.5, 261, 248), 3);
  } else {
    L.stairs('bridge', V.y, U.y, market, 5.6);
    L.stairs('bridge', V.y - STEP, U.y - STEP, garden, 4.6);
    L.stairs('bridge', V.y, U.y, north, 3);
  }
  L.floor('bridge', U.y, row(U, 1.5, 3.02, 239, 248));

  // The square on top
  L.floor('sanctum', T.y, outline(T));
  L.stairs('sanctum', U.y, T.y, flight(T, 98, 4.9, 0.5), 5.8);
  L.stairs('bridge', U.y, T.y, along(T, 1.4, 256, 294), 2.8);
  L.floor('sanctum', T.y, row(T, 1.4, 2.82, 294, 305));

  // The low ones end in a parapet of the street above, the others are a storey higher
  for (const h of HOUSES) L.solid(row(h.t, h.off, h.width, h.from, h.to), h.t.y + h.over);
  // Blocks of houses in the streets of the lower town, with an alley behind them and the promenade in front
  for (const h of BLOCKS) L.solid(row(h.t, h.off, h.width, h.from, h.to), h.t.y + h.over);
  if (!drowned) {
    L.solid(row(V, -2.6, 1.1, 40, 50), V.y - 0.1);
    L.solid(row(V, -2.6, 1.1, 2, 18), V.y - 0.1);
  }
  // Towers of the gate at the head of the causeway
  for (const p of TOWERS) L.solid(circle(...p, 1.5), V.y + 9);

  if (act <= 1) {
    L.roof(path(curve([[9.4, 13], [7.4, 18], [7.8, 27], [9, 30.6]]), 5.6), 5.4, 7.9);
    L.roof(path(curve([[9, 70.6], [6.6, 66], [7, 56], [8.6, 53]]), 5.6), 5.4, 7.9);
  }

  // Where the aqueducts arrive. This comes last, so that no floor paints a ledge across them
  L.floor('bridge', U.y, intersect(ducts[0], subtract(brink, grow(outline(U), -0.4))), intersect(ducts[1], brink));
  return L.build();
}

/** The great doors. A leaf reaches from its post to the middle, and swings up the hill. */
export const GATES: TownGate[] = [
  { id: 'lake', at: rim(V, 172, -0.5), inward: 2, w: 11.6, h: 7.6 },
  { id: 'market', at: rim(U, 131, -1), inward: 311, w: 17.4, h: 6.6 },
  { id: 'garden', at: rim(U, 33, -1), inward: 213, w: 14.4, h: 6 },
  { id: 'north', at: rim(U, 247, 1.5), inward: 150, w: 9.4, h: 6 },
  { id: 'grand', at: rim(T, 98, -0.6), inward: 278, w: 18, h: 6.4 },
  { id: 'back', at: rim(T, 295, 1.4), inward: 22, w: 9, h: 5.6 },
];

const siege: SiegePlan = {
  arrival: [
    { from: [98, 56, 31], to: [89, 60, 24], look: [60, 38, 9], dur: 5, line: 'Forty thousand paper lanterns. One for everybody on board.' },
    { from: [...rim(V, 102, -0.9), 2.2], to: [...rim(V, 121, -1), 2.7], look: [...rim(V, 146, -2.6), 4.2], dur: 4.2, line: 'They hung them up themselves, the night before the launch.' },
    { from: [...rim(T, 74, -1.4), 1.5], to: [...rim(T, 60, -2.2), 2.6], look: [T.c - 2.4, T.r - 0.6, 3.8], dur: 4, line: 'The heart of the ship belongs up here.' },
    { from: [31.6, 45, 2.4], to: [29, 44.8, 2.8], look: [25.4, 42, 2.4], dur: 6.4, line: 'Tonight it is down in the tram station.' },
  ],
  heron: { head: HERON, deep: DEEP, lantern: LANTERN, light: LANTERN_FOOT + 10.2 },
  built: layout(0),
  gates: GATES,
  acts: [
    {
      title: 'The far shore',
      from: 1,
      layout: layout(1),
      heart: HEART[0],
      start: [23.6, 44.4],
      startYaw: FACING.east,
      lanes: [
        { name: 'north tunnel', points: curve([[11, 9], [7.4, 18], [7.8, 27], [11.4, 34], [15, 40], [21, 42]]), width: 4.8 },
        { name: 'south tunnel', points: curve([[11, 75], [6.6, 66], [7, 56], [11.4, 50], [15, 44], [21, 42]]), width: 4.8 },
      ],
      open: ['lake'],
      road: TO_TOWN,
      lit: [0, -99],
      lake: LAKE,
    },
    {
      title: 'The lower town',
      from: 3,
      layout: layout(2),
      heart: HEART[1],
      start: rim(V, 160, -3.2),
      startYaw: FACING.east,
      lanes: [
        { name: 'north way round', points: along(V, -2, 262, 172), width: 4 },
        { name: 'alley', points: along(V, -5.9, 86, 128), width: 3 },
        { name: 'garden way', points: along(V, -4, -14, 60), width: 5 },
        { name: 'round by the north', points: along(V, -3, -20, -96), width: 4 },
      ],
      open: ['market'],
      road: TO_TERRACE,
      lit: [23, 9.2],
      work: { at: rim(U, 113.5, -1.7), label: 'Open the sluices', step: 'Open the sluices at the head of the steps' },
      lake: LAKE,
    },
    {
      title: 'The upper town',
      from: 5,
      layout: layout(3),
      heart: HEART[2],
      start: rim(U, 190, -3),
      startYaw: FACING.east,
      lanes: [
        { name: 'under the walls', points: along(U, -1.4, 292, 214), width: 3.4 },
        { name: 'terrace', points: along(U, -3, 48, 190), width: 4 },
        { name: 'round by the north', points: along(U, -3, 60, -92), width: 4 },
      ],
      open: ['grand'],
      road: TO_SQUARE,
      lit: [23, 14.1],
      work: { at: [T.c, T.r + 1.5], label: 'Set the heart in its place', step: 'Set the heart in its place' },
      lake: FLOOD,
    },
    {
      title: 'The square on top',
      from: 7,
      layout: layout(4),
      heart: HEART[3],
      start: rim(T, 92, -3.2),
      startYaw: FACING.south,
      lanes: [
        { name: 'terrace', points: along(U, -3, 52, 98), width: 4 },
        { name: 'round by the south', points: along(U, -3, 292, 104), width: 4 },
      ],
      open: ['grand', 'back'],
      lit: [24, 99],
      work: { at: rim(T, 183, -2.2), label: 'Light the big lantern', step: 'Light the big lantern' },
      lake: FLOOD,
    },
  ],
};

export const hill: MapSpec = {
  id: 'hill',
  sector: 'atrium',
  name: 'Lantern hill',
  blurb: 'A hillside town inside a lake, fought across four acts. The shore cannot be held forever. Escort the core up the hill.',
  cols: 108,
  rows: 84,
  ceilingHeight: 50,
  openGates: [1],
  lanes: siege.acts[0].lanes,
  siege,
  waves: ownWaves('atrium', [
    { title: 'Last stop', entries: [group('drone', 52), group('stalker', 10), group('juggernaut', 4)] },
    { title: 'What lives in the lake', entries: [group('drone', 30, [1, 2]), group('stalker', 12, [2]), group('juggernaut', 6, [1, 2]), group('spitter', 8, [1, 2])] },
    { title: 'The gate is shut', entries: [group('stalker', 8, [4]), group('juggernaut', 5, [3]), group('squid', 14, [3]), group('spitter', 9, [3]), group('drone', 20, [3, 4]), group('stalker', 10, [3, 4])] },
    { title: 'High tide', entries: [group('drone', 40, [3, 4]), group('stalker', 16, [5]), group('juggernaut', 8, [4, 5]), group('squid', 14, [3, 5])] },
    { title: 'Over the aqueducts', entries: [group('stalker', 18, [6]), group('juggernaut', 8, [6, 7]), group('squid', 16, [7]), group('spitter', 14, [6, 7])] },
    { title: 'Nowhere is dry', entries: [group('drone', 50, [6, 7]), group('juggernaut', 10, [6, 7]), group('squid', 16, [6, 7]), group('stalker', 20, [6, 7])] },
    { title: 'Every lantern', entries: [group('drone', 40, [6, 7, 8]), group('juggernaut', 10, [6, 7]), group('spitter', 14, [6, 7]), group('stalker', 20, [8])] },
    { title: 'Three mothers', lasts: 100, entries: [group('matriarch', 1, [6]), group('drone', 30, [6, 7, 8]), group('matriarch', 1, [7]), group('juggernaut', 8, [6, 7]), group('matriarch', 1, [8]), group('stalker', 20, [6, 7])] },
  ]),
  plan: {
    layout: siege.acts[0].layout,
    spawnTiles: [
      [10.2, 6.6], [11, 5.8],
      [10.2, 77.4], [11, 78.2],
      [103, 32.6], [103, 33.6],
      [43.4, 12.4], [43.4, 13.4],
      [74.6, 79.4], [75.6, 79.2],
      [87.6, 9.8], [88.3, 10.6],
      [98.2, 66.8], [98.8, 65.9],
      rim(T, -6, 2.0), rim(T, 0, 2.0),
    ],
    coreTiles: [siege.acts[0].heart],
    playerSpawnTile: siege.acts[0].start,
    playerStartYaw: siege.acts[0].startYaw,
    skylights: [],
    windows: [
      { side: 'north', start: 26, end: 50, edge: 9, depth: 9, bottomY: 8, topY: 42, hero: true },
      { side: 'north', start: 58, end: 82, edge: 9, depth: 9, bottomY: 8, topY: 42, hero: true },
      { side: 'south', start: 26, end: 50, edge: 75, depth: 9, bottomY: 8, topY: 42, hero: true },
      { side: 'south', start: 58, end: 82, edge: 75, depth: 9, bottomY: 8, topY: 42, hero: true },
      { side: 'west', start: 28, end: 56, edge: 3, depth: 6, bottomY: 8, topY: 42, hero: true },
      { side: 'east', start: 24, end: 58, edge: 104, depth: 6, bottomY: 8, topY: 42, hero: true },
    ],
    props: {
      at_repair: { at: [28.4, 38.8], target: [26, 42] },
      at_cryo: { at: rim(V, 250, -1), target: rim(V, 262, -2.6) },
      at_drop: { at: rim(U, 288, -1), target: rim(U, 300, -1.4) },
      at_decoy: { at: rim(V, 70, -1.2), target: rim(V, 80, -3) },
    },
    decor: [],
  },
};
