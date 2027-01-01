import { M, TINT } from '../stage/matter';
import { Model, type V3 } from '../stage/model';
import { FONT, paper, scuff, text } from '../stage/prints';
import { hungGarment, wellingtons } from './homeClothes';
import {
  board,
  carcass,
  chrome,
  craft,
  dice,
  drape,
  leafOf,
  once,
  panelDoor,
  pick,
  pillow,
  pull,
  shade,
  sways,
  wrapLabel,
} from './homeKit';
import type { Samples } from './library';
import {
  CREW_TWELVE,
  type CrewName,
  DOOR_NOTES,
  PIM_DRAWING_TITLES,
  chessLetterPrint,
  doorNotePrint,
  farewellBannerPrint,
  heightMarksPrint,
  louMenuPrint,
  mugPrint,
  personalPaperPrint,
  pimDrawingPrint,
} from './peoplePrints';

/**
 * The twelve people of the First Watch: their signature objects in multiple states, Pim's drawings and height
 * marks, Alban Crane's spotless grey things, mugs with names, door notes, farewell party bunting, musical
 * instruments and parlour games.
 */

const BRASS = M.polished(TINT.brass, { rough: 0.25, metal: 0.85, wear: 0.4 });
const COPPER = M.polished(TINT.copper, { rough: 0.3, metal: 0.85, wear: 0.45 });
const BLUE_WOOL = M.cloth(0x3a648a, { rough: 0.96, wear: 0.3 });

// ------------------------------------------------------------------ 1. Ruth Strand (Captain)

/** Ruth's red vacuum thermos: upright with cup-lid on, or open with cup beside it */
export const redThermos = craft((m, open: boolean = false) => {
  const red = M.paint(0x9a2a22, { rough: 0.3, wear: 0.45 });
  const steel = chrome();
  m.lathe([[0.044, 0], [0.046, 0.21], [0.036, 0.24], [0.028, 0.255]], red, { sides: 16 });
  m.cyl(0.0465, 0.012, steel, { at: [0, 0.02, 0], sides: 16 });
  m.cyl(0.0465, 0.012, steel, { at: [0, 0.19, 0], sides: 16 });
  if (!open) {
    m.lathe([[0.044, 0.24], [0.042, 0.305], [0.038, 0.312]], steel, { sides: 16 });
  } else {
    m.cyl(0.024, 0.025, M.plastic(0x282624), { at: [0, 0.25, 0], sides: 12 });
    // Cup-lid standing beside it with dark coffee inside
    m.lathe([[0.038, 0], [0.044, 0.068], [0.04, 0.068], [0.035, 0.01]], steel, { at: [0.1, 0, 0.03], sides: 14 });
    m.cyl(0.037, 0.004, M.gloss(0x2c1b10), { at: [0.1, 0.048, 0.03], sides: 12 });
  }
});

/** Ruth's chess board left mid-game, with wooden pieces and a postal chess letter beside it */
export const chessBoard = craft((m, seed: number = 1, letter: boolean = true) => {
  const r = dice(seed);
  const w = 0.42;
  const dark = M.wood(0x3a2416);
  const light = M.wood(0xc2ad84);
  m.box(w + 0.05, 0.028, w + 0.05, M.wood(0x4f321d), { at: [0, 0, 0], bevel: 0.006 });
  const boardRef = once('chess_squares', 256, 256, (g, pw) => {
    const sq = pw / 8;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        g.fillStyle = (x + y) % 2 === 0 ? '#c8b48b' : '#432b1a';
        g.fillRect(x * sq, y * sq, sq + 0.5, sq + 0.5);
      }
    }
  });
  m.print(boardRef, w, w, { at: [0, 0.029, 0], rot: [-90, 0, 0] });
  const piece = (x: number, z: number, tall: number, mat: ReturnType<typeof M.wood>) => {
    m.lathe([[0.016, 0], [0.014, 0.008], [0.008, tall * 0.55], [0.013, tall * 0.78], [0.009, tall]], mat, { at: [x, 0.029, z], sides: 8 });
  };
  // Mid-game arrangement (about 16 pieces still standing, a few captured beside the board)
  const sq = w / 8;
  for (let i = 0; i < 16; i++) {
    const gx = Math.floor(r() * 8);
    const gz = Math.floor(r() * 8);
    const tall = i < 2 ? 0.072 : i < 6 ? 0.055 : 0.04;
    piece((gx - 3.5) * sq, (gz - 3.5) * sq, tall, i % 2 === 0 ? light : dark);
  }
  for (let i = 0; i < 4; i++) piece(w / 2 + 0.055, -0.14 + i * 0.07, 0.042, i % 2 ? dark : light);
  if (letter) leafOf(m, chessLetterPrint(), 0.16, { at: [-w / 2 - 0.12, 0.003, 0.06], rot: [-90, 14, 0] });
});

// ------------------------------------------------------------------ 2. Tomas Vel (Quartermaster)

/** Tomas's mustard cloth cap */
export const mustardCap = craft((m) => {
  const mustard = M.cloth(0xb88628, { rough: 0.9, wear: 0.5 });
  m.lathe([[0.095, 0], [0.105, 0.03], [0.098, 0.08], [0.055, 0.11], [0.006, 0.115]], mustard, { sides: 16 });
  m.box(0.14, 0.014, 0.085, M.cloth(0x9a6f1e), { at: [0, 0.002, 0.09], rot: [8, 0, 0], bevel: 0.006 });
  m.ball(0.01, M.cloth(0x885e18), { at: [0, 0.118, 0], sides: 6 });
});

/** Tomas's mechanical embossing label printer with tape roll and freshly punched tag */
export const labelPrinter = craft((m) => {
  const olive = M.paint(0x4b5842, { rough: 0.42, wear: 0.55 });
  m.box(0.18, 0.09, 0.24, olive, { at: [0, 0, 0], bevel: 0.012 });
  m.cyl(0.055, 0.025, M.plastic(0x282b2e), { at: [0, 0.09, -0.02], sides: 18 });
  m.cyl(0.02, 0.03, chrome(), { at: [0, 0.095, -0.02], sides: 10 });
  m.box(0.14, 0.03, 0.05, M.plastic(0xb8462e), { at: [0, 0.05, 0.11], rot: [-14, 0, 0], bevel: 0.005 });
  // Emerging typed strip ("DECK 09?")
  m.box(0.022, 0.003, 0.11, M.plastic(0xc89a28), { at: [0.05, 0.04, 0.15], rot: [6, 12, 0], bevel: 0 });
});

/** Wooden card index drawer box full of Tomas's numbered inventory cards */
export const cardIndex = craft((m, open: boolean = true) => {
  const oak = M.wood(0x74502b);
  carcass(m, 0.22, 0.16, 0.34, oak, { at: [0, 0, 0], t: 0.016 });
  const drawer = new Model();
  drawer.box(0.185, 0.125, 0.3, oak, { at: [0, 0, 0], bevel: 0.004 });
  drawer.box(0.06, 0.036, 0.008, BRASS, { at: [0, 0.05, 0.152], bevel: 0.002 });
  pull(drawer, [0, 0.045, 0.152], 0.05, BRASS, false, 0.004);
  if (open) {
    for (let i = 0; i < 16; i++) {
      drawer.box(0.165, 0.105, 0.003, M.paper(i % 4 === 0 ? 0xd4be78 : 0xd9d2be), { at: [0, 0.02, -0.11 + i * 0.015], rot: [-12, 0, 0], bevel: 0 });
    }
  }
  m.add(drawer, { at: [0, 0.016, open ? 0.14 : 0.01] });
});

/** Tomas's inventory clipboard with deck count sheet */
export const clipboard = craft((m) => {
  m.box(0.24, 0.008, 0.33, M.wood(0x7a542e), { at: [0, 0, 0], bevel: 0.003 });
  m.box(0.09, 0.018, 0.032, chrome(), { at: [0, 0.008, -0.14], bevel: 0.004 });
  leafOf(m, personalPaperPrint('clipboard'), 0.21, { at: [0, 0.011, 0.01], rot: [-90, 0, 0] });
});

// ------------------------------------------------------------------ 3. Oona Marchetti (Chief Engineer)

/** Pair of Oona's heavy orange welding gauntlets and copper bracelet */
export const orangeGauntlets = craft((m, bracelet: boolean = true) => {
  const glove = M.leather(0xb8521c, { rough: 0.72, wear: 0.7 });
  for (const [s, x, z, yaw] of [[-1, -0.09, 0, 14], [1, 0.09, 0.04, -22]] as const) {
    const g = new Model();
    // Long flared cuff + palm + thumb + fingers
    g.box(0.11, 0.036, 0.18, glove, { at: [0, 0, -0.06], bevel: 0.012 });
    g.box(0.095, 0.032, 0.1, glove, { at: [0, 0.002, 0.06], bevel: 0.01 });
    for (let f = 0; f < 4; f++) g.box(0.018, 0.022, 0.075, glove, { at: [-0.034 + f * 0.022, 0.003, 0.135], bevel: 0.006 });
    g.box(0.022, 0.022, 0.06, glove, { at: [s * 0.058, 0.004, 0.08], rot: [0, s * 35, 0], bevel: 0.006 });
    m.add(g, { at: [x, 0, z], rot: [0, yaw, 0] });
  }
  if (bracelet) {
    const ring: V3[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ring.push([0.23 + Math.cos(a) * 0.036, 0.01, -0.02 + Math.sin(a) * 0.036]);
    }
    m.tube(ring, 0.006, COPPER, { closed: true, sides: 8 });
  }
});

// ------------------------------------------------------------------ 4. Bashir Noor (Gardener)

/** Bashir's green gumboots and Admiral the garden gnome */
export const bashirBoots = craft((m) => {
  m.add(wellingtons(0x3a623c, true));
});

/** Admiral the garden gnome in naval blue coat, gold epaulettes and pointed red cap */
export const admiralGnome = craft((m, pose: 'salute' | 'fishing' | 'standing' = 'standing') => {
  const coat = M.ceramic(0x284060, { rough: 0.35, wear: 0.45 });
  const cap = M.ceramic(0xa23228, { rough: 0.38 });
  const skin = M.ceramic(0xcfa082, { rough: 0.45 });
  const beard = M.ceramic(0xcfc9ba, { rough: 0.5 });
  // Base plinth & boots
  m.cyl(0.095, 0.025, M.stone(0x646e5a), { at: [0, 0, 0], sides: 14 });
  for (const s of [-1, 1]) m.box(0.048, 0.05, 0.08, M.ceramic(0x22201e), { at: [s * 0.04, 0.022, 0.015], bevel: 0.01 });
  // Round naval coat belly & gold buttons
  m.lathe([[0.078, 0.06], [0.095, 0.14], [0.088, 0.24], [0.062, 0.29]], coat, { sides: 14 });
  for (const y of [0.14, 0.19, 0.24]) m.ball(0.009, BRASS, { at: [0, y, 0.088], sides: 6 });
  for (const s of [-1, 1]) m.box(0.035, 0.016, 0.025, BRASS, { at: [s * 0.072, 0.265, 0], bevel: 0.004 });
  // Arms
  m.tube([[-0.075, 0.25, 0], [-0.105, 0.19, 0.02], [-0.08, 0.14, 0.06]], 0.024, coat, { sides: 8 });
  if (pose === 'salute') {
    m.tube([[0.075, 0.25, 0], [0.115, 0.3, 0.03], [0.07, 0.35, 0.055]], 0.022, coat, { sides: 8 });
  } else {
    m.tube([[0.075, 0.25, 0], [0.105, 0.19, 0.03], [0.08, 0.14, 0.07]], 0.024, coat, { sides: 8 });
  }
  // Head, big nose, fluffy beard and pointed red cap
  m.ball(0.058, skin, { at: [0, 0.33, 0.005], sides: 12 });
  m.ball(0.018, M.ceramic(0xc68872), { at: [0, 0.33, 0.064], sides: 8 });
  m.lathe([[0.005, 0.17], [0.048, 0.23], [0.06, 0.3], [0.035, 0.31]], beard, { at: [0, 0, 0.03], sides: 12 });
  m.lathe([[0.062, 0.35], [0.055, 0.42], [0.026, 0.5], [0.005, 0.55]], cap, { at: [0, 0, -0.008], rot: [-12, 0, 6], sides: 14 });
  if (pose === 'fishing') {
    m.tube([[0.08, 0.14, 0.08], [0.24, 0.32, 0.38]], 0.005, M.wood(0x6e4e2a), { sides: 6 });
    m.tube([[0.24, 0.32, 0.38], [0.24, 0.05, 0.38]], 0.002, M.cloth(0xcbc4b2), { sides: 4 });
  }
});

// ------------------------------------------------------------------ 5. Inge Halloran (Doctor)

/** Inge's blue wool ball, knitting needles and scarf in progress */
export const blueKnitting = craft((m, kind: 'ball' | 'progress' | 'scarf' = 'progress') => {
  if (kind === 'ball') {
    m.ball(0.058, BLUE_WOOL, { at: [0, 0.054, 0], sides: 12 });
    m.tube([[0.05, 0.03, 0.02], [0.14, 0.006, 0.09], [0.24, 0.006, 0.05]], 0.005, BLUE_WOOL, { sides: 6 });
    return;
  }
  if (kind === 'scarf') {
    // Draped scarf (for hanging on a hook, lamp or machine)
    drape(m, BLUE_WOOL, { w: 0.18, d: 0.12, top: 0.015, drop: [0, 0, 0.48, 0.62], round: 0.02, ripple: 0.022, cell: 0.04, seed: 5 });
    return;
  }
  // Scarf in progress with two long bamboo knitting needles and wool ball
  pillow(m, 0.26, 0.036, 0.42, BLUE_WOOL, { at: [0, 0, 0], square: 5, wrinkle: 0.015, cells: 8 });
  const needle = M.wood(0xa88a56);
  m.tube([[-0.18, 0.02, 0.14], [0.16, 0.07, 0.18]], 0.004, needle, { sides: 6 });
  m.tube([[-0.15, 0.07, 0.19], [0.18, 0.02, 0.13]], 0.004, needle, { sides: 6 });
  m.ball(0.055, BLUE_WOOL, { at: [0.21, 0.052, -0.06], sides: 12 });
  m.tube([[0.17, 0.04, -0.04], [0.12, 0.02, 0.08], [0.06, 0.03, 0.15]], 0.005, BLUE_WOOL, { sides: 6 });
});

/** Parametric blue wool thread running along the deck (follow Inge's scarf!) */
export function woolTrail(points: V3[]): Model {
  const m = new Model();
  m.tube(points, 0.007, BLUE_WOOL, { sides: 5, segments: Math.max(12, points.length * 6) });
  return m;
}

// ------------------------------------------------------------------ 6. Lou Bertrand (Cook)

/** Lou's framed chalkboard menu with opinions (wall-mounted or A-frame) */
export const louMenuBoard = craft((m, variant: number = 0, stand: boolean = false) => {
  const wood = M.wood(0x5c3c22);
  const w = 0.68;
  const h = 0.86;
  const boardModel = new Model();
  for (const s of [-1, 1]) boardModel.box(0.045, h, 0.032, wood, { at: [s * (w / 2 - 0.022), 0, 0], bevel: 0.005 });
  for (const y of [0, h - 0.045]) boardModel.box(w - 0.09, 0.045, 0.032, wood, { at: [0, y, 0], bevel: 0.005 });
  boardModel.box(w - 0.08, h - 0.08, 0.012, M.cast(0x202523), { at: [0, 0.04, -0.004], bevel: 0 });
  boardModel.print(louMenuPrint(variant), w - 0.09, h - 0.09, { at: [0, h / 2, 0.016] });
  if (!stand) {
    m.add(boardModel, { at: [0, 0, 0.018] });
    return;
  }
  // Wooden A-frame street stand
  m.add(boardModel, { at: [0, 0.14, 0.18], rot: [-12, 0, 0] });
  m.add(boardModel, { at: [0, 0.14, -0.18], rot: [-12, 180, 0] });
  for (const s of [-1, 1]) {
    board(m, 0.04, 0.18, 0.03, wood, { at: [s * (w / 2 - 0.02), 0, 0.21], rot: [-12, 0, 0] });
    board(m, 0.04, 0.18, 0.03, wood, { at: [s * (w / 2 - 0.02), 0, -0.21], rot: [12, 0, 0] });
  }
  m.solid(w, h + 0.15, 0.45);
});

// ------------------------------------------------------------------ 7. Mags Rourke (Dock Boss)

/** Mags's bowling trophy cup, bowling ball and two-tone bowling shoes */
export const bowlingGear = craft((m, kind: 'trophy' | 'ball' | 'shoes' | 'set' = 'set') => {
  const trophy = () => {
    const t = new Model();
    t.box(0.11, 0.06, 0.11, M.wood(0x3a2414), { at: [0, 0, 0], bevel: 0.006 });
    t.box(0.08, 0.03, 0.006, BRASS, { at: [0, 0.016, 0.056], bevel: 0.001 });
    t.lathe([[0.032, 0.06], [0.014, 0.11], [0.018, 0.14], [0.06, 0.22], [0.065, 0.27], [0.054, 0.27]], BRASS, { sides: 16 });
    for (const s of [-1, 1]) t.tube([[s * 0.05, 0.25, 0], [s * 0.085, 0.23, 0], [s * 0.075, 0.17, 0], [s * 0.036, 0.16, 0]], 0.006, BRASS, { sides: 6 });
    return t;
  };
  const ball = () => {
    const b = new Model();
    b.ball(0.108, M.gloss(0x283656, { rough: 0.12 }), { at: [0, 0.108, 0], sides: 16 });
    for (const [x, z] of [[-0.018, 0.015], [0.018, 0.015], [0, -0.025]]) b.cyl(0.01, 0.01, M.cast(0x121416), { at: [x, 0.21, z], sides: 8 });
    return b;
  };
  const shoePair = () => {
    const p = new Model();
    for (const [s, yaw] of [[-1, 8], [1, -12]] as const) {
      const sh = new Model();
      sh.box(0.095, 0.02, 0.26, M.rubber(0xc4b898), { at: [0, 0, 0], bevel: 0.006 });
      sh.box(0.09, 0.065, 0.15, M.leather(0x9a342a), { at: [0, 0.018, -0.04], bevel: 0.014 });
      sh.box(0.088, 0.052, 0.12, M.leather(0x305270), { at: [0, 0.018, 0.065], bevel: 0.014 });
      p.add(sh, { at: [s * 0.075, 0, s * 0.02], rot: [0, yaw, 0] });
    }
    return p;
  };
  if (kind === 'trophy') m.add(trophy());
  else if (kind === 'ball') m.add(ball());
  else if (kind === 'shoes') m.add(shoePair());
  else {
    m.add(trophy(), { at: [-0.22, 0, -0.04], rot: [0, 14, 0] });
    m.add(ball(), { at: [0.02, 0, 0.02] });
    m.add(shoePair(), { at: [0.24, 0, 0.04], rot: [0, -18, 0] });
  }
});

// ------------------------------------------------------------------ 8. Eddo Winters (Tram Driver, Bandleader)

/** Eddo's dented brass trumpet, white driving gloves and tram driver cap */
export const eddoTrumpet = craft((m, withGloves: boolean = true) => {
  // Curved brass trumpet body, 3 valves, flared bell
  m.tube([[0, 0.05, -0.24], [0, 0.05, 0.12]], 0.008, BRASS, { sides: 8 });
  m.tube([[0, 0.05, 0.12], [0, 0.08, 0.16], [0, 0.11, 0.12], [0, 0.11, -0.14], [0, 0.08, -0.18], [0, 0.05, -0.14]], 0.008, BRASS, { sides: 8, corner: 0.025 });
  m.lathe([[0.008, 0], [0.013, 0.07], [0.028, 0.12], [0.062, 0.155], [0.064, 0.16]], BRASS, { at: [0, 0.05, 0.1], rot: [90, 0, 0], sides: 16 });
  for (let i = 0; i < 3; i++) {
    m.cyl(0.0085, 0.095, BRASS, { at: [0, 0.03, -0.06 + i * 0.028], sides: 8 });
    m.cyl(0.01, 0.008, M.ceramic(0xd8d4c8), { at: [0, 0.128, -0.06 + i * 0.028], sides: 8 });
  }
  m.lathe([[0.006, 0], [0.014, 0.035]], chrome(), { at: [0, 0.05, -0.25], rot: [-90, 0, 0], sides: 10 });
  if (withGloves) {
    // Pair of neat white tram gloves beside it
    const white = M.cloth(0xd2cfc2, { rough: 0.85, wear: 0.35 });
    for (const s of [-1, 1]) {
      m.box(0.082, 0.018, 0.17, white, { at: [0.18 + s * 0.03, 0, s * 0.04], rot: [0, s * 14, 0], bevel: 0.006 });
    }
    // Peaked green/navy tram driver cap
    m.cyl(0.102, 0.065, M.cloth(0x2c483d), { at: [-0.22, 0.015, 0.04], sides: 16, bevel: 0.014 });
    m.cyl(0.096, 0.022, M.leather(0x1f2224), { at: [-0.22, 0, 0.04], sides: 16 });
    m.box(0.14, 0.01, 0.075, M.gloss(0x1d2022), { at: [-0.22, 0.002, 0.125], rot: [10, 0, 0], bevel: 0.004 });
    m.cyl(0.016, 0.008, BRASS, { at: [-0.22, 0.046, 0.136], rot: [90, 0, 0], sides: 10 });
  }
});

// ------------------------------------------------------------------ 9. Ilse Brandt (Navigator)

/** Folded paper star on a thread: single, vertical string, or cheap cloud of a hundred stars */
export const paperStar = craft((m, kind: 'single' | 'string' | 'cloud' = 'single', seed: number = 1) => {
  const r = dice(seed);
  const starGeo = (cx: number, cy: number, cz: number, rad: number, mat: ReturnType<typeof M.paper>, yaw: number) => {
    const s = new Model();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      s.box(rad * 0.42, rad * 1.1, rad * 0.18, mat, { at: [Math.sin(a) * rad * 0.35, Math.cos(a) * rad * 0.35, 0], rot: [0, 0, -(a * 180) / Math.PI], mid: true, bevel: 0 });
    }
    m.add(s, { at: [cx, cy, cz], rot: [0, yaw, 0] });
  };
  const tones = [0xd8c99a, 0xc8a44c, 0xa8bac4, 0xd4b6a4, 0xc6cbb0];
  if (kind === 'single') {
    sways(m, (y) => Math.max(0, -y) * 0.35, () => {
      m.tube([[0, 0, 0], [0, -0.55, 0]], 0.002, M.cloth(0xbcb5a2), { sides: 4 });
      starGeo(0, -0.58, 0, 0.08, M.paper(0xd8c488), 18);
    });
    return;
  }
  if (kind === 'string') {
    sways(m, (y) => Math.max(0, -y) * 0.18, () => {
      m.tube([[0, 0, 0], [0, -2.1, 0]], 0.002, M.cloth(0xbcb5a2), { sides: 4 });
      for (let i = 0; i < 6; i++) {
        starGeo((r() - 0.5) * 0.04, -0.32 - i * 0.32, (r() - 0.5) * 0.04, 0.055 + r() * 0.035, M.paper(pick(r, tones)), r() * 180);
      }
    });
    return;
  }
  // Cloud of 72 cheap stars hanging over a wide volume (for Bridge Window Well / Atrium!)
  sways(m, (y) => Math.min(0.45, Math.max(0, -y) * 0.08), () => {
    for (let i = 0; i < 72; i++) {
      const ang = r() * Math.PI * 2;
      const dist = Math.sqrt(r()) * 3.8;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const drop = 0.6 + r() * 4.4;
      const sz = 0.075 + r() * 0.065;
      const mat = i % 7 === 0 ? M.glow(0xe8c978, 0.45, 'pulse') : M.paper(pick(r, tones));
      // Two crossed diamonds = 4 triangles per star: super cheap even by the hundred!
      m.box(sz, sz, 0.005, mat, { at: [x, -drop, z], rot: [0, r() * 180, 45], mid: true, bevel: 0 });
      m.box(sz, sz, 0.005, mat, { at: [x, -drop, z], rot: [0, r() * 180 + 90, 45], mid: true, bevel: 0 });
    }
  });
});

// ------------------------------------------------------------------ 10. Dray Kovac (Security)

/** Dray's 1,000-piece jigsaw puzzle laid out on a board, always one piece short */
export const jigsawPuzzle = craft((m, seed: number = 1) => {
  const ref = once(`jigsaw_${seed % 2}`, 320, 220, (g, w, h, rnd) => {
    // Picture of an Alpine lake with one dark empty piece hole right near the middle
    const sky = g.createLinearGradient(0, 0, 0, h * 0.55);
    sky.addColorStop(0, '#4c7596');
    sky.addColorStop(1, '#c8b68c');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#48664e';
    g.fillRect(0, h * 0.55, w, h * 0.45);
    g.fillStyle = '#2d5874';
    g.fillRect(0, h * 0.66, w, h * 0.24);
    // Faint jigsaw grid lines
    g.strokeStyle = 'rgba(25,22,18,0.38)';
    g.lineWidth = 1.2;
    for (let x = 20; x < w; x += 20) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 20; y < h; y += 20) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    // The ONE missing piece (dark board showing through!)
    g.fillStyle = '#4a3826';
    g.fillRect(160, 100, 20, 20);
    g.beginPath();
    g.arc(170, 100, 5, 0, Math.PI * 2);
    g.arc(180, 110, 5, 0, Math.PI * 2);
    g.fill();
    scuff(g, w, h, rnd, 0.08);
  });
  m.box(0.66, 0.01, 0.48, M.wood(0x6b4f32), { at: [0, 0, 0], bevel: 0.003 });
  m.print(ref, 0.58, 0.4, { at: [0, 0.012, 0], rot: [-90, 0, 0] });
  // Box lid standing open beside it
  m.box(0.22, 0.048, 0.16, M.paper(0x46627a), { at: [0.46, 0, -0.06], rot: [0, -18, 0], bevel: 0.004 });
});

/** Dray's security locker of confiscated items he meant to give back (labelled tags inside) */
export const confiscatedLocker = craft((m, open: boolean = true) => {
  const w = 0.72;
  const h = 1.85;
  const d = 0.46;
  const grey = M.paint(0x525b5e, { rough: 0.5, wear: 0.65 });
  carcass(m, w, h, d, grey, { at: [0, 0, 0], t: 0.02, shelves: [0.44, 0.92, 1.38] });
  if (open) {
    // Confiscated things inside: trumpet mute, red chilli jar, toy slingshot, stack of confiscated dice, gumboots
    m.add(eddoTrumpet(false), { at: [-0.08, 1.4, 0], rot: [0, 22, 0], scale: 0.85 });
    m.add(bashirBoots(), { at: [-0.08, 0.02, 0.02], scale: 0.72 });
    m.box(0.24, 0.14, 0.22, M.paper(0x9a8868), { at: [0.12, 0.46, 0.02], bevel: 0.004 });
    m.cyl(0.055, 0.14, M.glass(0x9e3428, 0.45), { at: [-0.16, 0.94, 0.04], sides: 12 });
    m.add(bowlingGear('ball'), { at: [0.1, 0.94, 0.02], scale: 0.85 });
  }
  const tagRef = once('dray_locker_sign', 220, 88, (g, pw, ph, rnd) => {
    g.fillStyle = '#c8c0a8';
    g.fillRect(0, 0, pw, ph);
    text(g, 'CONFISCATED', pw / 2, 36, 24, '#8b2d22', { font: FONT.sign, align: 'center' });
    text(g, '(TO GIVE BACK)', pw / 2, 66, 17, '#2d2a24', { font: FONT.hand, align: 'center' });
    scuff(g, pw, ph, rnd, 0.2);
  });
  const door = panelDoor(w - 0.04, h - 0.04, grey, { t: 0.02, frame: 0.06 });
  door.print(tagRef, 0.26, 0.105, { at: [w / 2 - 0.02, 1.48, 0.024] });
  pull(door, [w - 0.1, 0.96, 0.022], 0.11, chrome(), true, 0.005);
  m.add(door, { at: [-w / 2 + 0.02, 0.02, d / 2], rot: [0, open ? -62 : 0, 0] });
  m.solid(w, h, d);
});

// ------------------------------------------------------------------ 11. Pim (Age 7, Born on Board)

/** Pim's folded paper rocket (for placing high up where Patch could not reach) */
export const paperRocket = craft((m, color: number = 0xdad2bc) => {
  const mat = M.paper(color, { rough: 0.92, wear: 0.2 });
  // Dart wings and central keel crease
  m.surface(
    2,
    2,
    (u, v) => {
      const z = (v - 0.5) * 0.26;
      const spread = (1 - v) * 0.095;
      const x = (u - 0.5) * 2 * spread;
      const y = Math.abs(u - 0.5) * 0.025 + (1 - v) * 0.015;
      return [x, y, z];
    },
    mat,
    { leaf: true }
  );
  m.surface(
    1,
    2,
    (u, v) => [0, u * (1 - v) * 0.032, (v - 0.5) * 0.26],
    M.paper(shade(color, 0.92)),
    { leaf: true }
  );
});

/** One of Pim's 12 crayon drawings taped to a wall or lying flat */
export const pimDrawing = craft((m, index: number = 0, flat: boolean = false) => {
  const ref = pimDrawingPrint(index);
  leafOf(m, ref, 0.28, flat ? { at: [0, 0.004, 0], rot: [-90, 0, 0] } : { at: [0, 0, 0.008] });
});

/** Pim's height marks on a wall/door frame beside Patch's unchanging height */
export const heightMarks = craft((m) => {
  m.print(heightMarksPrint(), 0.42, 1.5, { at: [0, 0.92, 0.012] });
});

/** Pim's wooden toy rocket, small child's chair, patchwork blanket and soft toy */
export const pimCorner = craft((m, kind: 'rocket' | 'chair' | 'plush' | 'set' = 'set') => {
  const rocket = () => {
    const t = new Model();
    t.lathe([[0.038, 0.04], [0.056, 0.12], [0.052, 0.24], [0.026, 0.31], [0.004, 0.35]], M.paint(0xb8382c), { sides: 14 });
    t.cyl(0.022, 0.016, M.glass(0x88c0d4, 0.5), { at: [0, 0.2, 0.046], rot: [90, 0, 0], sides: 10 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 360;
      t.box(0.014, 0.11, 0.06, M.paint(0xd4a438), { at: [Math.sin((a * Math.PI) / 180) * 0.05, 0.01, Math.cos((a * Math.PI) / 180) * 0.05], rot: [0, a, 0], bevel: 0.003 });
    }
    return t;
  };
  const smallChair = () => {
    const c = new Model();
    const wood = M.paint(0xc49538, { rough: 0.48, wear: 0.5 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.cyl(0.014, 0.31, wood, { at: [sx * 0.12, 0, sz * 0.12], sides: 8 });
    c.box(0.3, 0.024, 0.3, wood, { at: [0, 0.3, 0], bevel: 0.008 });
    for (const sx of [-1, 1]) c.cyl(0.013, 0.32, wood, { at: [sx * 0.12, 0.31, -0.12], rot: [-6, 0, 0], sides: 8 });
    c.box(0.28, 0.09, 0.02, wood, { at: [0, 0.52, -0.14], rot: [-6, 0, 0], bevel: 0.006 });
    return c;
  };
  const plush = () => {
    const p = new Model();
    const fur = M.cloth(0x9a6d48, { rough: 0.98 });
    p.ball(0.075, fur, { at: [0, 0.075, 0], sides: 10 });
    p.ball(0.058, fur, { at: [0, 0.175, 0.01], sides: 10 });
    for (const s of [-1, 1]) {
      p.ball(0.022, fur, { at: [s * 0.042, 0.225, 0.005], sides: 8 });
      p.ball(0.028, fur, { at: [s * 0.068, 0.09, 0.04], sides: 8 });
      p.ball(0.03, fur, { at: [s * 0.046, 0.03, 0.07], sides: 8 });
    }
    for (const s of [-1, 1]) p.ball(0.008, M.gloss(0x161412), { at: [s * 0.022, 0.185, 0.062], sides: 6 });
    return p;
  };
  if (kind === 'rocket') m.add(rocket());
  else if (kind === 'chair') m.add(smallChair());
  else if (kind === 'plush') m.add(plush());
  else {
    m.add(smallChair());
    m.add(plush(), { at: [0.02, 0.324, 0.02], rot: [0, 18, 0] });
    m.add(rocket(), { at: [0.24, 0, 0.08], rot: [0, -24, 0] });
  }
});

// ------------------------------------------------------------------ 12. Alban Crane (The Company's Man)

/** Alban Crane's spotless grey things: briefcase, polished shoes, unnamed folder, keycard, or row of eleven identical grey suits */
export const craneItems = craft((m, kind: 'briefcase' | 'suits' | 'desk_set' = 'briefcase') => {
  const grey = M.paint(0x6c7074, { rough: 0.3, wear: 0.04 });
  if (kind === 'briefcase') {
    m.box(0.45, 0.32, 0.11, grey, { at: [0, 0, 0], bevel: 0.012 });
    m.box(0.46, 0.014, 0.115, chrome(), { at: [0, 0.16, 0], bevel: 0.002 });
    for (const s of [-1, 1]) m.box(0.036, 0.024, 0.014, chrome(), { at: [s * 0.14, 0.31, 0.056], bevel: 0.002 });
    pull(m, [0, 0.32, 0], 0.11, M.leather(0x282a2c, { wear: 0.02 }), false, 0.008);
    return;
  }
  if (kind === 'suits') {
    // Wardrobe rail of ELEVEN completely identical spotless grey suits (zero wear, zero variation!)
    const w = 1.48;
    m.cyl(0.014, w, chrome(), { at: [w / 2, 1.46, 0], rot: [0, 0, 90], sides: 10 });
    for (let i = 0; i < 11; i++) {
      const x = -w / 2 + 0.1 + i * ((w - 0.2) / 10);
      m.add(hungGarment('suit', 0x62666a, 1, true, true), { at: [x, 1.45, 0], rot: [0, 90, 0] });
    }
    return;
  }
  // Unnamed manila-grey folder, blank numbered keycard and spotless black shoes
  m.box(0.24, 0.012, 0.32, M.paper(0xb4b8b8, { wear: 0.02 }), { at: [0, 0, 0], bevel: 0.002 });
  m.box(0.086, 0.003, 0.054, M.gloss(0xc8ccce, { wear: 0 }), { at: [0.19, 0, 0.06], rot: [0, 8, 0], bevel: 0 });
  m.box(0.086, 0.004, 0.01, M.paint(0x26282a), { at: [0.19, 0.001, 0.045], rot: [0, 8, 0], bevel: 0 });
});

// ------------------------------------------------------------------ Personal Mugs, Door Notes, Coats, Farewell Party

/** Named crew mug for any of the twelve, with their joke printed around the outside */
export const crewMug = craft((m, who: CrewName = 'Ruth', coffee: boolean = true) => {
  const mat = M.ceramic(0xd0cab8, { rough: 0.16, wear: 0.35 });
  m.lathe([[0.038, 0], [0.041, 0.095], [0.036, 0.095], [0.033, 0.01]], mat, { sides: 16 });
  m.tube([[0.039, 0.078, 0], [0.068, 0.072, 0], [0.068, 0.026, 0], [0.039, 0.022, 0]], 0.007, mat, { sides: 8, corner: 0.015 });
  wrapLabel(m, mugPrint(who), 0.16, 0.072, 0.05, 0.041);
  if (coffee) m.cyl(0.035, 0.004, M.gloss(0x2d1d12), { at: [0, 0.072, 0], sides: 12 });
});

/** Wall coat rack with named hooks and crew coats hanging on them */
export const coatHooks = craft((m, width: number = 1.2, seed: number = 1) => {
  const r = dice(seed);
  const wood = M.wood(0x5f4024);
  m.box(width, 0.14, 0.026, wood, { at: [0, 0, 0.013], bevel: 0.005 });
  const n = Math.max(3, Math.round(width / 0.28));
  const clothes: Array<['coat' | 'raincoat' | 'overalls' | 'jumper', number]> = [
    ['coat', 0x3b4d5a],
    ['raincoat', 0xc49428],
    ['overalls', 0x4b626e],
    ['jumper', 0x8b4432],
  ];
  for (let i = 0; i < n; i++) {
    const x = -width / 2 + ((i + 0.5) * width) / n;
    m.tube([[x, 0.06, 0.026], [x, 0.02, 0.055], [x, 0.045, 0.072]], 0.006, BRASS, { sides: 6 });
    if (r() > 0.35) {
      const [kind, col] = clothes[(i + seed) % clothes.length];
      m.add(hungGarment(kind, col, i + seed, false, false), { at: [x, 0.04, 0.065], scale: 0.9 });
    }
  }
});

/** Small handwritten door note (24 variants from the world bible, some with rude answers) */
export const doorNote = craft((m, index: number = 0) => {
  leafOf(m, doorNotePrint(index), 0.18, { at: [0, 0, 0.006], rot: [0, 0, ((index % 5) - 2) * 3] });
});

/** Everyday personal items: tin lunch box, spectacles, pocket watch, diary, postcard or shopping list */
export const personalBit = craft((m, kind: 'lunchbox' | 'glasses' | 'watch' | 'letter' | 'postcard' | 'diary' | 'shopping' = 'lunchbox') => {
  if (kind === 'lunchbox') {
    m.box(0.24, 0.12, 0.15, M.paint(0x3f6b72, { wear: 0.6 }), { at: [0, 0, 0], bevel: 0.012 });
    m.box(0.245, 0.04, 0.155, M.paint(0xc49536, { wear: 0.55 }), { at: [0, 0.11, 0], bevel: 0.012 });
    pull(m, [0, 0.15, 0], 0.09, chrome(), false, 0.005);
    return;
  }
  if (kind === 'glasses') {
    const frame = M.paint(0x38281c);
    for (const s of [-1, 1]) {
      m.cyl(0.022, 0.005, frame, { at: [s * 0.032, 0.018, 0.04], rot: [90, 0, 0], sides: 14 });
      m.cyl(0.018, 0.004, M.glass(0xb8d0d8, 0.35), { at: [s * 0.032, 0.018, 0.04], rot: [90, 0, 0], sides: 12 });
      m.tube([[s * 0.054, 0.02, 0.04], [s * 0.056, 0.02, -0.07], [s * 0.048, 0.006, -0.09]], 0.003, frame, { sides: 5 });
    }
    m.box(0.024, 0.004, 0.004, frame, { at: [0, 0.022, 0.04], bevel: 0 });
    return;
  }
  if (kind === 'watch') {
    m.cyl(0.024, 0.01, BRASS, { at: [0, 0.005, 0], sides: 16 });
    m.cyl(0.02, 0.011, M.paper(0xded6be), { at: [0, 0.0055, 0], sides: 14 });
    m.tube([[0.024, 0.006, 0], [0.08, 0.004, 0.05], [0.14, 0.004, 0.02]], 0.003, BRASS, { sides: 5 });
    return;
  }
  if (kind === 'diary') {
    m.box(0.16, 0.022, 0.22, M.leather(0x5e2824), { at: [0, 0, 0], bevel: 0.004 });
    leafOf(m, personalPaperPrint('diary'), 0.145, { at: [0, 0.023, 0], rot: [-90, 0, 0] });
    return;
  }
  leafOf(m, personalPaperPrint(kind), kind === 'postcard' ? 0.15 : 0.2, { at: [0, 0.003, 0], rot: [-90, 0, 0] });
});

/** Farewell party banner "See you at the other end" spanning a hall or wall (parametric width) */
export const farewellBanner = craft((m, width: number = 4.2) => {
  const h = width * 0.21;
  sways(m, (y) => Math.max(0, -y) * 0.25, () => {
    m.tube([[-width / 2 - 0.3, 0.08, 0], [-width / 2, 0, 0], [width / 2, 0, 0], [width / 2 + 0.3, 0.08, 0]], 0.006, M.cloth(0x7c725e), { sides: 5 });
    m.box(width, h, 0.008, M.cloth(0xdad0b4), { at: [0, -h, 0], bevel: 0 });
    m.print(farewellBannerPrint(), width * 0.99, h * 0.98, { at: [0, -h / 2, 0.006] });
    m.print(farewellBannerPrint(), width * 0.99, h * 0.98, { at: [0, -h / 2, -0.006], rot: [0, 180, 0] });
  });
});

/** Farewell party table cluster: cake stand, paper party hats, and limp ribbon strings where balloons once were */
export const partyRemains = craft((m, seed: number = 1) => {
  const r = dice(seed);
  // Ceramic cake stand with last plate crumbs
  m.lathe([[0.075, 0], [0.032, 0.05], [0.025, 0.11], [0.16, 0.13], [0.165, 0.142], [0.145, 0.142]], M.ceramic(0xd2ccbc), { sides: 18 });
  // Cone paper party hats (one upright, one tipped over, both double-walled inside)
  const hatColors = [0xa83b32, 0x3b688a, 0xc89a34];
  const partyHat: Array<[number, number]> = [[0.004, 0.184], [0.068, 0.002], [0.072, 0], [0.005, 0.19], [0, 0.192]];
  m.lathe(partyHat, M.paper(hatColors[0]), { at: [-0.26, 0, 0.08], sides: 14 });
  m.ball(0.018, M.cloth(0xd8d0b8), { at: [-0.26, 0.195, 0.08], sides: 8 });
  m.lathe(partyHat, M.paper(hatColors[1]), { at: [0.24, 0.07, -0.06], rot: [82, 34, 0], sides: 14 });
  // Sagging balloon strings (the rubber balloons perished two centuries ago, their curled ribbons remain!)
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + r();
    m.tube(
      [
        [0.02, 0.02, 0.02],
        [Math.cos(a) * 0.14, 0.008, Math.sin(a) * 0.14],
        [Math.cos(a + 0.5) * 0.28, 0.006, Math.sin(a + 0.5) * 0.28],
        [Math.cos(a + 1.1) * 0.38, 0.006, Math.sin(a + 1.1) * 0.34],
      ],
      0.003,
      M.cloth(hatColors[i % 3]),
      { sides: 4 }
    );
  }
});

// ------------------------------------------------------------------ Musical Instruments & Games

/** Acoustic guitar on a stand or leaning */
export const guitar = craft((m, wood: number = 0x9b6432) => {
  const top = M.wood(wood, { rough: 0.32, wear: 0.4 });
  const side = M.wood(shade(wood, 0.65), { rough: 0.38 });
  const neck = M.wood(0x3a2416);
  // Figure-eight body (lower & upper bouts)
  m.cyl(0.19, 0.095, side, { at: [0, 0.21, 0], rot: [90, 0, 0], sides: 20, bevel: 0.008 });
  m.cyl(0.145, 0.095, side, { at: [0, 0.44, 0], rot: [90, 0, 0], sides: 18, bevel: 0.008 });
  m.cyl(0.185, 0.01, top, { at: [0, 0.21, 0.048], rot: [90, 0, 0], sides: 20 });
  m.cyl(0.14, 0.01, top, { at: [0, 0.44, 0.048], rot: [90, 0, 0], sides: 18 });
  // Soundhole & bridge
  m.cyl(0.052, 0.012, M.cast(0x161210), { at: [0, 0.39, 0.05], rot: [90, 0, 0], sides: 16 });
  m.box(0.13, 0.028, 0.014, neck, { at: [0, 0.2, 0.055], bevel: 0.003 });
  // Neck, fretboard and headstock with tuning pegs
  m.box(0.052, 0.48, 0.026, neck, { at: [0, 0.54, 0.036], bevel: 0.004 });
  m.box(0.068, 0.14, 0.02, neck, { at: [0, 1.0, 0.032], rot: [-10, 0, 0], bevel: 0.003 });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) m.cyl(0.008, 0.028, chrome(), { at: [s * 0.045, 1.04 + k * 0.032, 0.025], rot: [0, 0, 90], sides: 8 });
});

/** Double bass standing upright on its endpin */
export const doubleBass = craft((m) => {
  const spruce = M.wood(0x884820, { rough: 0.34, wear: 0.5 });
  const ebony = M.wood(0x221a14);
  m.cyl(0.007, 0.24, chrome(), { at: [0, 0, 0], sides: 8 });
  m.cyl(0.32, 0.18, spruce, { at: [0, 0.56, -0.09], rot: [90, 0, 0], sides: 22, bevel: 0.018 });
  m.cyl(0.24, 0.17, spruce, { at: [0, 0.98, -0.085], rot: [90, 0, 0], sides: 20, bevel: 0.016 });
  // Waist fill, f-holes, tailpiece, maple bridge and strings
  m.box(0.28, 0.28, 0.165, spruce, { at: [0, 0.65, 0], bevel: 0.014 });
  for (const s of [-1, 1]) m.box(0.018, 0.18, 0.008, M.cast(0x16100c), { at: [s * 0.11, 0.62, 0.09], rot: [0, 0, -s * 8], bevel: 0 });
  m.box(0.06, 0.24, 0.016, ebony, { at: [0, 0.3, 0.098], bevel: 0.003 });
  m.box(0.11, 0.08, 0.025, M.wood(0xc4a068), { at: [0, 0.62, 0.104], bevel: 0.004 });
  m.box(0.072, 0.88, 0.042, ebony, { at: [0, 0.92, 0.085], bevel: 0.006 });
  for (let i = 0; i < 4; i++) {
    const sx = -0.024 + i * 0.016;
    m.tube([[sx, 0.52, 0.106], [sx, 0.68, 0.12], [sx * 0.7, 1.76, 0.11]], 0.0025, chrome(), { sides: 4 });
  }
  m.cyl(0.042, 0.05, spruce, { at: [0.025, 1.84, 0.06], rot: [0, 0, 90], sides: 12 });
  m.solid(0.66, 1.88, 0.32);
});

/** Compact ship band drum kit: bass drum, snare, floor tom, hi-hat, crash cymbal and stool */
export const drumKit = craft((m, shellColor: number = 0x8b3328) => {
  const shell = M.gloss(shellColor, { rough: 0.24, wear: 0.45 });
  const skin = M.paper(0xd8d0ba, { rough: 0.78 });
  const steel = chrome();
  // Bass drum with front band logo ("EDDO & THE WATCH")
  m.cyl(0.3, 0.44, shell, { at: [0, 0.32, -0.22], rot: [90, 0, 0], sides: 22 });
  m.cyl(0.285, 0.45, skin, { at: [0, 0.32, -0.225], rot: [90, 0, 0], sides: 22 });
  const logo = once('drum_head_eddo', 220, 220, (g, pw, ph, rnd) => {
    g.fillStyle = '#ddd5be';
    g.beginPath();
    g.arc(pw / 2, ph / 2, pw * 0.46, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#8b3328';
    g.lineWidth = 6;
    g.stroke();
    text(g, 'EDDO &', pw / 2, 92, 34, '#24201c', { font: FONT.serif, align: 'center' });
    text(g, 'THE WATCH', pw / 2, 134, 30, '#8b3328', { font: FONT.sign, align: 'center' });
    scuff(g, pw, ph, rnd, 0.16);
  });
  m.print(logo, 0.52, 0.52, { at: [0, 0.32, 0.229] });
  // Snare drum on stand (left) & floor tom (right)
  m.cyl(0.17, 0.13, steel, { at: [-0.46, 0.66, -0.14], sides: 18 });
  m.cyl(0.165, 0.136, skin, { at: [-0.46, 0.66, -0.14], sides: 18 });
  m.cyl(0.012, 0.66, steel, { at: [-0.46, 0, -0.14], sides: 8 });
  m.cyl(0.2, 0.36, shell, { at: [0.46, 0.32, -0.12], sides: 18 });
  m.cyl(0.19, 0.37, skin, { at: [0.46, 0.32, -0.12], sides: 18 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    m.cyl(0.008, 0.42, steel, { at: [0.46 + Math.cos(a) * 0.2, 0, -0.12 + Math.sin(a) * 0.2], sides: 6 });
  }
  // Cymbal stands and gleaming brass cymbals (bottom-up lathe so top faces up!)
  for (const [x, z, h, rad, tilt] of [[-0.64, 0.08, 1.02, 0.2, 0], [0.58, 0.16, 1.24, 0.25, 16]] as const) {
    m.cyl(0.01, h, steel, { at: [x, 0, z], sides: 8 });
    m.lathe([[0.012, -0.004], [rad, -0.002], [rad, 0.003], [0.06, 0.018], [0.032, 0.036], [0.008, 0.038]], BRASS, { at: [x, h, z], rot: [tilt, 0, 0], sides: 22 });
  }
  m.solid(1.5, 1.25, 0.9);
});

/** Accordion resting on a table or stool */
export const accordion = craft((m, color: number = 0x8b3328) => {
  const body = M.gloss(color, { rough: 0.22 });
  const bellows = M.cloth(0x282624);
  m.box(0.11, 0.36, 0.19, body, { at: [-0.15, 0, 0], bevel: 0.016 });
  m.box(0.09, 0.34, 0.18, body, { at: [0.15, 0, 0], bevel: 0.014 });
  for (let i = 0; i < 7; i++) m.box(0.022, 0.31, 0.165, i % 2 ? bellows : M.paper(0xc4b89c), { at: [-0.075 + i * 0.025, 0.02, 0], bevel: 0.003 });
  // White piano keys on the right cheek
  m.box(0.02, 0.28, 0.05, M.ceramic(0xdad4c4), { at: [-0.21, 0.04, 0.06], bevel: 0.003 });
});

/** Upright mahogany piano (hero piece for Commons / Broken Deck edge!) with ivory keys, pedals and music stand */
export const uprightPiano = craft((m, wood: number = 0x3f2314, openLid: boolean = true) => {
  const cab = M.wood(wood, { rough: 0.32, wear: 0.45 });
  const w = 1.46;
  const h = 1.24;
  const d = 0.62;
  // Main cabinet body
  m.box(w, h, 0.38, cab, { at: [0, 0, -0.12], bevel: 0.014 });
  m.box(w + 0.04, 0.04, 0.42, cab, { at: [0, h - 0.02, -0.11], bevel: 0.01 });
  // Keyboard bed and turned front legs
  m.box(w, 0.11, 0.3, cab, { at: [0, 0.68, 0.18], bevel: 0.01 });
  for (const s of [-1, 1]) {
    m.box(0.06, 0.68, 0.06, cab, { at: [s * (w / 2 - 0.08), 0, 0.26], bevel: 0.008 });
    m.box(0.06, 0.14, 0.28, cab, { at: [s * (w / 2 - 0.03), 0.74, 0.18], bevel: 0.008 });
  }
  // White & black piano keys
  if (openLid) {
    m.box(w - 0.14, 0.032, 0.14, M.ceramic(0xdcd6c4), { at: [0, 0.78, 0.21], bevel: 0.002 });
    for (let i = 0; i < 36; i++) {
      if (i % 7 === 2 || i % 7 === 6) continue;
      const x = -(w - 0.2) / 2 + (i / 35) * (w - 0.2);
      m.box(0.013, 0.022, 0.085, M.gloss(0x18181a), { at: [x, 0.804, 0.178], bevel: 0.001 });
    }
    // Raised fallboard & sheet music
    m.box(w - 0.14, 0.14, 0.024, cab, { at: [0, 0.82, 0.11], rot: [-14, 0, 0], bevel: 0.005 });
    const score = once('piano_sheet_music', 256, 176, (g, pw, ph, rnd) => {
      paper(g, pw, ph, rnd, '#e2dac4', 0.35);
      g.strokeStyle = '#302c26';
      g.lineWidth = 1.2;
      for (let st = 0; st < 4; st++) {
        for (let ln = 0; ln < 5; ln++) {
          const y = 34 + st * 34 + ln * 4;
          g.beginPath();
          g.moveTo(16, y);
          g.lineTo(pw / 2 - 8, y);
          g.moveTo(pw / 2 + 8, y);
          g.lineTo(pw - 16, y);
          g.stroke();
        }
      }
      text(g, 'LULLABY NO. 4', pw / 2, 22, 15, '#2b2620', { font: FONT.serif, align: 'center' });
    });
    m.print(score, 0.42, 0.28, { at: [0, 1.02, 0.095], rot: [-14, 0, 0] });
  } else {
    m.box(w - 0.12, 0.04, 0.18, cab, { at: [0, 0.78, 0.2], bevel: 0.008 });
  }
  // Three brass pedals at the foot
  for (const x of [-0.09, 0, 0.09]) m.box(0.032, 0.016, 0.09, BRASS, { at: [x, 0.05, 0.09], bevel: 0.004 });
  // Brass candle sconces on the front panel
  for (const s of [-1, 1]) m.cyl(0.032, 0.02, BRASS, { at: [s * 0.52, 1.02, 0.11], sides: 10 });
  m.solid(w, h, d);
});

/** Parlour games: ludo/snakes board, fanned playing cards, or dominoes */
export const parlourGame = craft((m, kind: 'board' | 'cards' | 'dominoes' = 'board') => {
  if (kind === 'board') {
    const ref = once('ludo_board', 256, 256, (g, pw, ph, rnd) => {
      g.fillStyle = '#ddd4bc';
      g.fillRect(0, 0, pw, ph);
      const corners: Array<[number, number, string]> = [[0, 0, '#9c362c'], [pw * 0.62, 0, '#3d6b48'], [0, ph * 0.62, '#3a5d82'], [pw * 0.62, ph * 0.62, '#c89a34']];
      for (const [x, y, c] of corners) {
        g.fillStyle = c;
        g.fillRect(x + 8, y + 8, pw * 0.35, ph * 0.35);
      }
      g.strokeStyle = '#322b22';
      g.lineWidth = 3;
      g.strokeRect(6, 6, pw - 12, ph - 12);
      scuff(g, pw, ph, rnd, 0.14);
    });
    m.box(0.42, 0.008, 0.42, M.paper(0x3a3228), { at: [0, 0, 0], bevel: 0.002 });
    m.print(ref, 0.4, 0.4, { at: [0, 0.01, 0], rot: [-90, 0, 0] });
    for (const [x, z, c] of [[-0.08, -0.05, 0x9c362c], [0.06, -0.09, 0x3d6b48], [-0.04, 0.08, 0x3a5d82], [0.1, 0.04, 0xc89a34]] as const) {
      m.lathe([[0.012, 0], [0.006, 0.025], [0.01, 0.036]], M.gloss(c), { at: [x, 0.01, z], sides: 8 });
    }
    m.box(0.018, 0.018, 0.018, M.ceramic(0xe2dccb), { at: [0.02, 0.01, 0.01], rot: [0, 28, 0], bevel: 0.003 });
    return;
  }
  if (kind === 'cards') {
    for (let i = 0; i < 7; i++) {
      m.box(0.062, 0.002, 0.088, M.paper(i % 2 ? 0xe0d8c6 : 0x9c362c), { at: [(i - 3) * 0.022, 0.001 + i * 0.0025, (i % 2) * 0.018], rot: [0, (i - 3) * 14, 0], bevel: 0 });
    }
    return;
  }
  for (let i = 0; i < 8; i++) {
    m.box(0.024, 0.009, 0.048, M.ceramic(i % 3 ? 0xded8c4 : 0x26282a), { at: [-0.1 + i * 0.034, 0, (i % 2) * 0.04], rot: [0, i * 24, 0], bevel: 0.002 });
  }
});

export const samples = (): Samples => ({
  'red thermos': redThermos(false),
  'thermos open': redThermos(true),
  'chess board': chessBoard(1, true),
  'mustard cap': mustardCap(),
  'label printer': labelPrinter(),
  'card index': cardIndex(true),
  clipboard: clipboard(),
  'orange gauntlets': orangeGauntlets(true),
  'bashir boots': bashirBoots(),
  'admiral gnome': admiralGnome('salute'),
  'gnome fishing': admiralGnome('fishing'),
  'blue knitting': blueKnitting('progress'),
  'blue wool ball': blueKnitting('ball'),
  'blue scarf': blueKnitting('scarf'),
  'lou menu wall': louMenuBoard(0, false),
  'lou menu stand': louMenuBoard(1, true),
  'bowling gear': bowlingGear('set'),
  'eddo trumpet': eddoTrumpet(true),
  'paper star': paperStar('single'),
  'star string': paperStar('string', 2),
  'jigsaw puzzle': jigsawPuzzle(1),
  'confiscated locker': confiscatedLocker(true),
  'paper rocket': paperRocket(),
  'pim drawing mop': pimDrawing(0),
  'pim drawing family': pimDrawing(1),
  'pim drawing squid': pimDrawing(2),
  'pim drawing table': pimDrawing(3),
  'height marks': heightMarks(),
  'pim corner': pimCorner('set'),
  'crane briefcase': craneItems('briefcase'),
  'crane 11 suits': craneItems('suits'),
  'crane desk set': craneItems('desk_set'),
  'mug ruth': crewMug('Ruth'),
  'mug tomas': crewMug('Tomas'),
  'mug pim': crewMug('Pim'),
  'mug crane': crewMug('Crane'),
  'coat hooks': coatHooks(1.2, 2),
  'door note 1': doorNote(0),
  'door note 2': doorNote(3),
  lunchbox: personalBit('lunchbox'),
  glasses: personalBit('glasses'),
  watch: personalBit('watch'),
  postcard: personalBit('postcard'),
  diary: personalBit('diary'),
  'farewell banner': farewellBanner(3.6),
  'party remains': partyRemains(1),
  guitar: guitar(0x9b6432),
  'double bass': doubleBass(),
  'drum kit': drumKit(0x8b3328),
  accordion: accordion(0x8b3328),
  'upright piano': uprightPiano(0x3f2314, true),
  'parlour board': parlourGame('board'),
  'parlour cards': parlourGame('cards'),
});

export { CREW_TWELVE, type CrewName, DOOR_NOTES, PIM_DRAWING_TITLES, pimDrawingPrint, doorNotePrint, heightMarksPrint, louMenuPrint, farewellBannerPrint, mugPrint };
