import { M, TINT } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { print, scuff } from '../stage/prints';
import {
  controlCabinet,
  crateStack,
  fruitCrate,
  gardenTool,
  glasshouseBay,
  growRack,
  hoseReel,
  hydroRack,
  irrigationPipe,
  looseHose,
  nutrientTank,
  orchardLadder,
  packingTable,
  planter,
  potStack,
  pottedPlant,
  produceScales,
  rainBarrel,
  raisedBed,
  sackPile,
  sprinkler,
  stepLadder,
  terracottaPot,
  toolRack,
  trellis,
  waterPump,
  waterTank,
  wateringCan,
  wheelbarrow,
} from './gardenGrowing';
import { GREY_WOOD, IRON, OAK, PINE, TERRACOTTA, TWINE, ZINC, board, plank } from './gardenKit';
import { blade, rgb, seeded as rng } from './leafKit';
import type { Samples } from './library';
import { beanCanes, flowers, growHerb, growVeg, pumpkin, roseHead, sunflower } from './plantCrops';
import { moss } from './plantWild';

export * from './gardenGrowing';

/** Garden life & storytelling pieces: potting shed, 12 allotments, painted beehives, Admiral gnomes, Bashir's plant insults, rowing boat, wedding arch, gramophone, and moss statue. */

const PAINT_SAGE = M.paint(0x5d7a64, { rough: 0.62, wear: 0.65 });
const PAINT_CREAM = M.paint(0xd8d0b8, { rough: 0.56, wear: 0.55 });
const PAINT_BLUE = M.paint(0x365274, { rough: 0.48, wear: 0.45 });
const BRASS = M.steel(TINT.brass, { rough: 0.28, wear: 0.35 });
const STONE = M.stone(0x7e7d74, { rough: 0.88, wear: 0.65 });
const LEAF_C0 = rgb(0x3a642c);
const LEAF_C1 = rgb(0x5c8c42);

// ------------------------------------------------------------------ hero: Bashir's potting shed

/** Hero potting shed (3.1 x 2.6 x 2.3 m) with open Dutch door and wide front window so you can see Bashir's bench, pot stacks, twine, warm bulb, and insult chart inside */
export const pottingShed = prop((m) => {
  const w = 3.1;
  const d = 2.3;
  const wallH = 2.15;
  const r = rng(401);
  // Plank deck base + weathered sage-green timber walls
  m.box(w + 0.14, 0.08, d + 0.14, GREY_WOOD, { at: [0, 0, 0], bevel: 0.008 });
  m.box(w, wallH, 0.08, PAINT_SAGE, { at: [0, 0.08, -d / 2 + 0.04], bevel: 0.006 });
  for (const s of [-1, 1]) m.box(0.08, wallH, d, PAINT_SAGE, { at: [s * (w / 2 - 0.04), 0.08, 0], bevel: 0.006 });
  // Front wall with open doorway on left (x = -1.1..-0.15) and big open window on right (x = 0.2..1.35)
  m.box(0.38, wallH, 0.08, PAINT_SAGE, { at: [-w / 2 + 0.19, 0.08, d / 2 - 0.04], bevel: 0.006 });
  m.box(0.42, wallH, 0.08, PAINT_SAGE, { at: [0.02, 0.08, d / 2 - 0.04], bevel: 0.006 });
  m.box(1.32, 0.96, 0.08, PAINT_SAGE, { at: [0.85, 0.08, d / 2 - 0.04], bevel: 0.006 });
  m.box(w, 0.28, 0.08, PAINT_SAGE, { at: [0, wallH - 0.2, d / 2 - 0.04], bevel: 0.006 });
  // White window sill + muntin crossbars
  m.box(1.24, 0.045, 0.14, PAINT_CREAM, { at: [0.82, 1.04, d / 2 - 0.02], bevel: 0.005 });
  m.box(0.03, 0.92, 0.04, PAINT_CREAM, { at: [0.82, 1.06, d / 2 - 0.04], bevel: 0.003 });
  // Half-open lower door leaf swung outward
  m.box(0.86, 1.92, 0.05, OAK, { at: [-1.18, 0.1, d / 2 + 0.34], rot: [0, -64, 0], bevel: 0.006 });
  // Pitched corrugated-tin & timber roof with overhanging eaves
  for (const s of [-1, 1]) {
    m.box(w + 0.44, 0.055, d * 0.64, ZINC, { at: [0, wallH + 0.34, s * (d * 0.27)], rot: [s * 22, 0, 0], bevel: 0.006 });
  }
  m.box(w + 0.46, 0.08, 0.1, OAK, { at: [0, wallH + 0.56, 0], bevel: 0.008 });
  // Gable end triangles
  m.plate([[-d / 2, 0], [d / 2, 0], [0, 0.54]], 0.08, PAINT_SAGE, { at: [-w / 2 + 0.04, wallH + 0.06, 0], rot: [0, 90, 0], bevel: 0 });
  m.plate([[-d / 2, 0], [d / 2, 0], [0, 0.54]], 0.08, PAINT_SAGE, { at: [w / 2 - 0.04, wallH + 0.06, 0], rot: [0, 90, 0], bevel: 0 });

  // Inside the shed: potting bench along the back, terracotta pot stacks, watering can, seed board & warm glowing bulb
  m.box(w - 0.32, 0.05, 0.68, PINE, { at: [0, 0.86, -d / 2 + 0.46], bevel: 0.006 });
  for (const x of [-1.2, 0, 1.2]) m.box(0.06, 0.82, 0.06, OAK, { at: [x, 0.08, -d / 2 + 0.72], bevel: 0.004 });
  m.add(potStack(5, 0.11, false), { at: [0.88, 0.91, -d / 2 + 0.44] });
  m.add(pottedPlant('fern', 0.14, TERRACOTTA, 2), { at: [0.35, 0.91, -d / 2 + 0.48] });
  m.add(wateringCan(0x4a7664, true), { at: [-0.95, 0.91, -d / 2 + 0.5], rot: [0, 32, 0] });
  // Sign nailed above the doorway
  const sign = board('bashir-shed', 320, 72, '#3a4a38', '#ece4cc', [['BASHIR - KEEP OUT (PATCH OK)', 20]], 'hand', 0.35);
  m.box(1.24, 0.28, 0.024, OAK, { at: [-0.25, wallH + 0.16, d / 2 + 0.02], bevel: 0.004 });
  m.print(sign, 1.18, 0.24, { at: [-0.25, wallH + 0.3, d / 2 + 0.036] });
  // Hanging warm bulb illuminating the interior through the open door & window
  m.cyl(0.006, 0.32, IRON, { at: [0.1, wallH - 0.04, 0], sides: 6 });
  m.ball(0.055, M.glow(0xffd284, 2.2, 'steady'), { at: [0.1, wallH - 0.06, 0], sides: 10 });
  m.light([0.1, wallH - 0.25, 0.2], 0xffcf82, 1.5, 6.2);
  // Couple of loose planks leaning by the side
  plank(m, 0.14, 1.1, 0.03, [w / 2 + 0.08, 0.55, 0.4], r, OAK, [0, 0, 8]);
  m.solid(w + 0.16, wallH + 0.6, d + 0.16);
});

// ------------------------------------------------------------------ 12 crew allotments & Bashir's plant insults

const ALLOTMENTS: Array<[string, string, number, number]> = [
  ['PLOT 1 - BASHIR', 'PRIZE MARROWS', 0x5c7a48, 0xc87424],
  ['PLOT 2 - PIM', 'GIANT SUNFLOWERS', 0xd8a828, 0xd8b028],
  ['PLOT 3 - OONA', 'STEEL TRELLIS BEANS', 0x626c72, 0x467442],
  ['PLOT 4 - INGE', 'CHAMOMILE & MINT', 0x5c7c88, 0x82b47c],
  ['PLOT 5 - LOU', 'GARLIC (NO THIEVING)', 0x8c4432, 0xd8ceb4],
  ['PLOT 6 - EDDO', 'RADISHES (LOUD)', 0x7c4a64, 0xb83842],
  ['PLOT 7 - MAGS', 'POTATOES (HEAVY)', 0x7a603c, 0x8a6c44],
  ['PLOT 8 - TOMAS', 'STRAIGHT ROWS ONLY', 0x4a5e6e, 0x4e7c44],
  ['PLOT 9 - ILSE', 'NIGHT JASMINE', 0x3e4c6c, 0xd8dce8],
  ['PLOT 10 - RUTH', 'LEMON TREES (TRYING)', 0x526e58, 0xd8c436],
  ['PLOT 11 - DRAY', 'MOSTLY WEEDS', 0x6c6858, 0x566c3e],
  ['PLOT 12 - PATCH', 'ONE PLASTIC FERN', 0xc89620, 0x327c44],
];

/** Crew allotment plot kit (2.4 x 1.7 m): low picket/post fence with gate opening, soil bed, real botanical crops, and owner's painted wooden sign (`owner` 0..11) */
export const allotmentPlot = prop((m, owner: number = 0) => {
  const [title, sub, fenceCol] = ALLOTMENTS[owner % ALLOTMENTS.length];
  const k = owner % ALLOTMENTS.length;
  const r = rng(owner * 37 + 11);
  const w = 2.3;
  const d = 1.65;
  const fenceMat = owner % 3 === 0 ? OAK : M.paint(fenceCol, { rough: 0.72, wear: 0.75 });
  // Dark turned earth bed inside
  m.box(w - 0.16, 0.14, d - 0.16, M.soil(0x463628), { at: [0, 0, 0], bevel: 0.02 });
  // Low timber fence posts & rails around 3.5 sides (leaving front entrance gap)
  const posts: Array<[number, number]> = [[-w / 2, -d / 2], [0, -d / 2], [w / 2, -d / 2], [-w / 2, 0], [w / 2, 0], [-w / 2, d / 2], [-0.36, d / 2], [0.36, d / 2], [w / 2, d / 2]];
  for (const [px, pz] of posts) m.box(0.065, 0.56 + (r() - 0.5) * 0.05, 0.065, fenceMat, { at: [px, 0, pz], bevel: 0.005 });
  m.box(w, 0.05, 0.026, fenceMat, { at: [0, 0.42, -d / 2], bevel: 0.003 });
  m.box(w, 0.05, 0.026, fenceMat, { at: [0, 0.2, -d / 2], bevel: 0.003 });
  for (const s of [-1, 1]) {
    m.box(0.026, 0.05, d, fenceMat, { at: [s * (w / 2), 0.42, 0], bevel: 0.003 });
    m.box(0.026, 0.05, d, fenceMat, { at: [s * (w / 2), 0.2, 0], bevel: 0.003 });
    m.box(0.76, 0.05, 0.026, fenceMat, { at: [s * (w / 2 - 0.38), 0.42, d / 2], bevel: 0.003 });
  }
  // Real botanical crops tailored to each crew member's plot!
  if (k === 0) {
    // Bashir's prize marrows / pumpkins
    for (const [x, z, sz] of [[-0.56, -0.25, 0.34], [0.12, 0.14, 0.42], [0.64, -0.22, 0.32]] as const) {
      m.add(pumpkin(sz, 0xc47222, Math.round(x * 10)), { at: [x, 0.13, z] });
    }
    growVeg(m, [-0.52, 0.13, 0.3], 'cabbage', r, 0.85);
  } else if (k === 1) {
    // Pim's giant sunflowers
    for (let i = 0; i < 4; i++) m.add(sunflower(1.4 + (i % 2) * 0.35, i + 3), { at: [-0.66 + i * 0.44, 0.13, -0.24 + (i % 2) * 0.36], rot: [0, i * 48, 0] });
  } else if (k === 2) {
    // Oona's bean canes
    m.add(beanCanes(1.6, 4), { at: [0, 0.13, -0.1] });
  } else if (k === 11) {
    // Patch's plot: literally ONE lonely potted fern set carefully right in the middle of the bare earth!
    m.add(pottedPlant('fern', 0.16, TERRACOTTA, 9), { at: [0, 0.14, 0] });
  } else if (k === 3 || k === 8) {
    // Herbs & fragrant flowers
    for (let i = 0; i < 6; i++) growHerb(m, [-0.72 + (i % 3) * 0.72, 0.13, i < 3 ? -0.32 : 0.24], k === 3 ? 'mint' : 'basil', r, 1.1);
    m.add(flowers('lavender', 7, 0.45, 0x846cb8, k + 2), { at: [0, 0.13, 0] });
  } else {
    // Vegetable rows (cabbage, leek, carrot, beetroot, potato, onion)
    const vegs = ['onion', 'beetroot', 'potato', 'leek', 'carrot', 'cabbage', 'lettuce'] as const;
    const veg = vegs[k % vegs.length];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 4; i++) {
        growVeg(m, [-0.72 + i * 0.48, 0.13, -0.3 + row * 0.56], veg, r, 0.85);
      }
    }
  }
  // Owner's painted sign nailed onto a front corner post
  const sign = board(`allot-${owner % 12}`, 256, 112, '#d8ceb0', '#24221e', [[title, 22], [sub, 16]], 'hand', 0.3);
  m.box(0.04, 0.92, 0.04, OAK, { at: [0.46, 0, d / 2 + 0.02], bevel: 0.004 });
  m.box(0.68, 0.3, 0.024, OAK, { at: [0.46, 0.72, d / 2 + 0.04], rot: [0, 0, (owner % 2 ? 2 : -2)], bevel: 0.004 });
  m.print(sign, 0.64, 0.27, { at: [0.46, 0.87, d / 2 + 0.056], rot: [0, 0, (owner % 2 ? 2 : -2)] });
  m.solid(w, 0.6, d);
});

const INSULTS = [
  'ALBAN CRANE\n(BITTER WEED)',
  'DRAY\n(NEVER MOVES)',
  'EDDO\n(TOO LOUD)',
  'TOMAS\n(PRICKLY)',
  'MAGS\n(STUBBORN ROOT)',
  'COMPANY\n(DO NOT EAT)',
];

/** Wooden stake plant label where Bashir names troublesome plants after people he grumbles about (`index` 0..5) */
export const plantInsultLabel = prop((m, index: number = 0) => {
  const k = index % INSULTS.length;
  const rows = INSULTS[k].split('\n').map((s, i) => [s, i === 0 ? 28 : 20] as [string, number]);
  const face = board(`insult-${k}`, 220, 110, '#dfd4b8', '#2a221c', rows, 'hand', 0.35);
  m.box(0.026, 0.44, 0.016, PINE, { at: [0, 0, 0], bevel: 0.002 });
  m.box(0.28, 0.14, 0.014, PINE, { at: [0, 0.34, 0.01], rot: [-14, 0, 0], bevel: 0.002 });
  m.print(face, 0.26, 0.125, { at: [0, 0.41, 0.02], rot: [-14, 0, 0] });
});

// ------------------------------------------------------------------ scarecrow, beehives, Admiral gnome

/** Garden scarecrow dressed in a faded ship-crew jacket, floppy cap, mop-stick arms, and straw tufts */
export const scarecrow = prop((m) => {
  const straw = M.cloth(0xc4a454, { rough: 0.96 });
  m.cyl(0.032, 1.78, OAK, { at: [0, 0, 0], sides: 8 });
  m.cyl(0.024, 1.48, OAK, { at: [0.74, 1.32, 0], rot: [0, 0, 90], sides: 8 });
  // Faded navy crew jacket draped on cross-beam
  m.box(0.48, 0.66, 0.26, PAINT_BLUE, { at: [0, 0.82, 0], bevel: 0.04 });
  for (const s of [-1, 1]) {
    m.cyl(0.075, 0.42, PAINT_BLUE, { at: [s * 0.22, 1.32, 0], rot: [0, 0, -s * 90], sides: 10 });
    // Tuft of straw bursting from each sleeve cuff
    for (let i = 0; i < 4; i++) m.cyl(0.01, 0.16, straw, { at: [s * 0.64, 1.32 + (i - 1.5) * 0.025, (i % 2 - 0.5) * 0.03], rot: [0, 0, -s * (75 + i * 10)], sides: 5 });
  }
  // Burlap sack head with stitched button eyes + floppy sunhat
  m.ball(0.15, M.cloth(0xb8a47c, { rough: 0.94 }), { at: [0, 1.62, 0], sides: 14 });
  for (const s of [-1, 1]) m.ball(0.018, IRON, { at: [s * 0.055, 1.65, 0.135], sides: 8 });
  m.cyl(0.28, 0.02, M.cloth(0x7c5a38), { at: [0, 1.74, 0], rot: [6, 0, -8], sides: 16 });
  m.cyl(0.14, 0.13, M.cloth(0x7c5a38), { at: [0.01, 1.75, 0], r2: 0.11, rot: [6, 0, -8], sides: 14 });
  m.solid(0.6, 1.88, 0.4);
});

/** Stacked wooden beehives hand-painted in cheerful flowers and stripes by Pim (`variant` 0..2) */
export const beehive = prop((m, variant: number = 0) => {
  const palettes = [
    [0xd4a432, 0x5c8aa8, 0xd8d0b8],
    [0xc46458, 0xd8c468, 0x5c8462],
    [0x6a84a8, 0xd8a85c, 0xc87484],
  ];
  const cols = palettes[variant % palettes.length];
  // Timber stand legs
  for (const sx of [-0.22, 0.22]) for (const sz of [-0.22, 0.22]) m.box(0.048, 0.28, 0.048, OAK, { at: [sx, 0, sz], bevel: 0.004 });
  m.box(0.56, 0.04, 0.62, OAK, { at: [0, 0.28, 0.03], bevel: 0.005 });
  // Three stacked brood boxes painted bright playful colours
  for (let i = 0; i < 3; i++) {
    const y = 0.32 + i * 0.26;
    m.box(0.52, 0.25, 0.52, M.paint(cols[i], { rough: 0.54, wear: 0.45 }), { at: [0, y, 0], bevel: 0.006 });
    m.box(0.18, 0.025, 0.03, OAK, { at: [0, y + 0.18, 0.265], bevel: 0.003 });
  }
  // Landing slot + sloped zinc roof
  m.box(0.24, 0.026, 0.03, M.gloss(0x16181a), { at: [0, 0.325, 0.255], bevel: 0 });
  m.box(0.62, 0.07, 0.64, ZINC, { at: [0, 1.1, 0], rot: [4, 0, 0], bevel: 0.008 });
  m.solid(0.62, 1.18, 0.64);
});

/** Small orbiting cloud of yellow-and-black bees (centred at origin so maps can animate it as an actor!) */
export const beeSwarm = prop((m, count: number = 9) => {
  const r = rng(777);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const rad = 0.2 + r() * 0.28;
    const bx = Math.cos(a) * rad;
    const by = (r() - 0.5) * 0.32;
    const bz = Math.sin(a) * rad;
    m.ball(0.014, M.paint(0xe0b422), { at: [bx, by, bz], sides: 6 });
    m.box(0.034, 0.004, 0.014, M.glass(0xd8e4ec, 0.5), { at: [bx, by + 0.012, bz], rot: [0, (a * 180) / Math.PI, 0], bevel: 0 });
  }
});

/** Painted wooden bird box with round entrance hole and tiny twig perch */
export const birdBox = prop((m, color: number = 0x5c8492) => {
  m.box(0.18, 0.26, 0.18, M.paint(color, { wear: 0.55 }), { at: [0, 0, 0], bevel: 0.005 });
  m.box(0.24, 0.028, 0.24, OAK, { at: [0, 0.26, 0.01], rot: [12, 0, 0], bevel: 0.004 });
  m.cyl(0.028, 0.012, M.gloss(0x141618), { at: [0, 0.17, 0.088], rot: [90, 0, 0], sides: 12 });
  m.cyl(0.007, 0.06, OAK, { at: [0, 0.11, 0.09], rot: [90, 0, 0], sides: 6 });
});

/** Garden gnome "Admiral" (~0.52 m tall) in 6 poses: 0 saluting, 1 fishing, 2 tiny telescope, 3 napping, 4 waving, 5 stern hands-on-hips */
export const admiralGnome = prop((m, pose: number = 0) => {
  const k = pose % 6;
  const coat = M.ceramic(0x284060, { rough: 0.38 });
  const skin = M.ceramic(0xd8a888, { rough: 0.45 });
  const beard = M.ceramic(0xe2ded4, { rough: 0.55 });
  const gold = BRASS;
  if (k === 3) {
    // Napping flat on his back with hat pulled over his eyes
    m.cyl(0.095, 0.28, coat, { at: [0.14, 0.09, 0], rot: [0, 0, 90], sides: 14, bevel: 0.02 });
    m.ball(0.085, skin, { at: [-0.16, 0.09, 0], sides: 12 });
    m.cyl(0.09, 0.08, coat, { at: [-0.21, 0.13, 0.04], rot: [22, 0, 68], sides: 14 });
    return;
  }
  // Sturdy little boots + round naval coat belly + gold brass buttons & epaulettes
  for (const s of [-1, 1]) m.box(0.068, 0.06, 0.11, M.ceramic(0x222428), { at: [s * 0.05, 0, 0.02], bevel: 0.016 });
  m.lathe([[0.09, 0.05], [0.115, 0.16], [0.095, 0.3], [0.065, 0.34]], coat, { sides: 16 });
  for (let i = 0; i < 3; i++) m.ball(0.012, gold, { at: [0, 0.14 + i * 0.055, 0.105], sides: 6 });
  for (const s of [-1, 1]) m.box(0.055, 0.022, 0.036, gold, { at: [s * 0.095, 0.31, 0], bevel: 0.005 });
  // Head, bushy white triangular beard, rosy nose, tall Admiral peaked cap
  m.ball(0.082, skin, { at: [0, 0.38, 0], sides: 14 });
  m.ball(0.022, M.ceramic(0xc87464), { at: [0, 0.38, 0.082], sides: 8 });
  m.cyl(0.068, 0.15, beard, { at: [0, 0.355, 0.056], r2: 0.014, rot: [180, 0, 0], sides: 10 });
  m.cyl(0.095, 0.022, coat, { at: [0, 0.44, 0.01], sides: 16 });
  m.cyl(0.078, 0.09, coat, { at: [0, 0.455, 0], r2: 0.095, sides: 16 });
  m.box(0.04, 0.028, 0.012, gold, { at: [0, 0.495, 0.084], bevel: 0.002 });
  // Pose-specific arms & props!
  if (k === 0) {
    // Crisp salute
    m.tube([[0.09, 0.3, 0], [0.15, 0.36, 0.04], [0.085, 0.44, 0.07]], 0.024, coat, { sides: 8 });
    m.tube([[-0.09, 0.3, 0], [-0.11, 0.18, 0.01]], 0.024, coat, { sides: 8 });
  } else if (k === 1) {
    // Fishing with a tiny bamboo rod
    for (const s of [-1, 1]) m.tube([[s * 0.09, 0.3, 0], [s * 0.07, 0.25, 0.13]], 0.022, coat, { sides: 8 });
    m.tube([[0.04, 0.24, 0.12], [0.06, 0.46, 0.56]], 0.008, PINE, { sides: 6 });
    m.tube([[0.06, 0.46, 0.56], [0.06, 0.04, 0.58]], 0.002, TWINE, { sides: 4 });
  } else if (k === 2) {
    // Holding a tiny brass spyglass to one eye
    m.tube([[0.09, 0.3, 0], [0.12, 0.36, 0.1]], 0.022, coat, { sides: 8 });
    m.cyl(0.018, 0.18, gold, { at: [0.04, 0.39, 0.07], rot: [82, 0, 0], sides: 10 });
  } else if (k === 4) {
    // Cheerful wave
    m.tube([[0.09, 0.3, 0], [0.16, 0.42, 0.04], [0.19, 0.51, 0.05]], 0.022, coat, { sides: 8 });
    m.tube([[-0.09, 0.3, 0], [-0.12, 0.2, 0.02]], 0.022, coat, { sides: 8 });
  } else {
    // Stern hands on hips
    for (const s of [-1, 1]) m.tube([[s * 0.09, 0.3, 0], [s * 0.15, 0.24, 0], [s * 0.1, 0.19, 0.03]], 0.022, coat, { sides: 8 });
  }
});

// ------------------------------------------------------------------ hero: rowing boat, jetty, bridge, wedding arch, leisure

/** Hero clinker-built wooden rowing boat (3.6 x 1.35 m) with two floral cushions, an open striped sun parasol, and wooden oars */
export const rowingBoat = prop((m) => {
  const hullMat = M.paint(0xd2cab6, { rough: 0.48, wear: 0.6 });
  const gunwale = M.wood(0x6e4426, { rough: 0.4, wear: 0.45 });
  // Curved double-ended boat hull surface
  m.surface(
    22,
    10,
    (u, v) => {
      const t = u * 2 - 1; // -1 stern to +1 bow
      const a = (v - 0.5) * Math.PI; // -pi/2 port to +pi/2 starboard
      const beam = 0.66 * Math.pow(Math.max(0.001, 1 - t * t), 0.58);
      const sheer = 0.46 + t * t * 0.14;
      const x = t * 1.82;
      const y = (1 - Math.cos(a)) * sheer + 0.02;
      const z = Math.sin(a) * beam;
      return [x, y, z];
    },
    hullMat,
    { leaf: true }
  );
  // Bottom floorboards tucked cleanly inside hull + dark mahogany thwart benches
  m.box(1.64, 0.028, 0.44, gunwale, { at: [0, 0.13, 0], bevel: 0.004 });
  for (const x of [-0.72, 0.08, 0.85]) m.box(0.32, 0.034, 1.04 - Math.abs(x) * 0.24, gunwale, { at: [x, 0.34, 0], bevel: 0.006 });
  // Two plush cushions sitting in the stern & middle
  m.box(0.42, 0.1, 0.48, M.cloth(0x9a4242, { rough: 0.9 }), { at: [-0.72, 0.38, -0.06], rot: [0, 12, 0], bevel: 0.035 });
  m.box(0.38, 0.1, 0.44, M.cloth(0x4a7264, { rough: 0.9 }), { at: [0.08, 0.38, 0.14], rot: [0, -18, 0], bevel: 0.035 });
  // Wooden oars stowed along the starboard & port thwarts
  for (const s of [-1, 1]) {
    m.cyl(0.018, 1.75, PINE, { at: [0.8, 0.42, s * 0.36], rot: [0, 0, 90], sides: 8 });
    m.box(0.44, 0.016, 0.11, PINE, { at: [-0.95, 0.42, s * 0.36], bevel: 0.004 });
  }
  // Open striped sun parasol leaning playfully from the stern seat!
  m.tube([[-0.65, 0.42, 0.12], [-0.42, 1.38, 0.24]], 0.014, OAK, { sides: 8 });
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    const mat = M.cloth(i % 2 ? 0xe0d6be : 0xb24038, { rough: 0.85 });
    m.surface(
      2,
      3,
      (u, v) => {
        const a = a0 + u * (a1 - a0);
        const rad = v * 0.62;
        return [-0.42 + Math.cos(a) * rad, 1.38 - v * v * 0.18, 0.24 + Math.sin(a) * rad];
      },
      mat,
      { leaf: true }
    );
  }
  m.solid(3.5, 0.65, 1.32);
});

/** Weathered timber pond jetty on mossy pilings with a brass mooring cleat (`len` metres long) */
export const jetty = prop((m, len: number = 3.2, w: number = 1.6) => {
  const r = rng(Math.round(len * 100));
  const planks = Math.max(8, Math.round(len / 0.22));
  for (const sx of [-len / 2 + 0.2, 0, len / 2 - 0.2]) {
    for (const sz of [-w / 2 + 0.16, w / 2 - 0.16]) {
      m.cyl(0.075, 0.72, GREY_WOOD, { at: [sx, -0.34, sz], sides: 10 });
    }
  }
  for (let i = 0; i < planks; i++) {
    const x = -len / 2 + ((i + 0.5) * len) / planks;
    plank(m, 0.19, 0.04, w, [x, 0.26, 0], r, GREY_WOOD);
  }
  // Mooring post & coiled rope at the tip
  m.cyl(0.085, 0.76, OAK, { at: [len / 2 - 0.2, 0.2, w / 2 - 0.16], sides: 10 });
  m.cyl(0.11, 0.14, TWINE, { at: [len / 2 - 0.2, 0.42, w / 2 - 0.16], sides: 12 });
});

/** Small arched timber garden footbridge (`len` metres span) */
export const gardenBridge = prop((m, len: number = 3.6, w: number = 1.6) => {
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (t - 0.5) * len;
    const y = Math.sin(t * Math.PI) * 0.42;
    const pitch = Math.cos(t * Math.PI) * 20;
    m.box(len / steps + 0.03, 0.05, w, OAK, { at: [x, y, 0], rot: [0, 0, pitch], bevel: 0.005 });
  }
  for (const s of [-1, 1]) {
    const z = s * (w / 2 - 0.05);
    const rail: V3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = (t - 0.5) * len;
      const y = Math.sin(t * Math.PI) * 0.42;
      rail.push([x, y + 0.88, z]);
      if (i % 2 === 0) m.box(0.06, 0.9, 0.06, OAK, { at: [x, y, z], bevel: 0.004 });
    }
    m.tube(rail, 0.032, OAK, { sides: 8 });
  }
});

/** Path of flat mossy garden stepping stones (`count` stones along X) */
export const steppingStones = prop((m, count: number = 6) => {
  const r = rng(count * 19);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.62;
    const z = (i % 2 ? 0.14 : -0.14) + (r() - 0.5) * 0.08;
    m.cyl(0.22 + r() * 0.06, 0.045, STONE, { at: [x, 0, z], rot: [0, r() * 180, 0], sides: 9, bevel: 0.01 });
  }
});

/** Cast-iron & oak garden bench nestled under a climbing rose arch */
export const roseBench = prop((m) => {
  // Bench
  m.box(1.5, 0.04, 0.46, OAK, { at: [0, 0.44, 0], bevel: 0.008 });
  m.box(1.5, 0.42, 0.036, OAK, { at: [0, 0.48, -0.22], rot: [-10, 0, 0], bevel: 0.008 });
  for (const s of [-1, 1]) {
    m.box(0.05, 0.46, 0.46, IRON, { at: [s * 0.68, 0, 0], bevel: 0.006 });
    m.box(0.05, 0.44, 0.05, IRON, { at: [s * 0.68, 0.44, -0.2], bevel: 0.004 });
  }
  // Iron arch curving overhead draped in real botanical leaves & climbing roses
  const pts: V3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const a = t * Math.PI;
    pts.push([Math.cos(a) * 1.05, i === 0 || i === 14 ? 0 : 1.45 + Math.sin(a) * 0.95, -0.05]);
  }
  m.tube(pts, 0.022, IRON, { sides: 8 });
  const r = rng(808);
  const roseCols = [0xc44858, 0xd88894, 0xe0c878];
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y, z] = pts[i];
    for (let k = 0; k < 5; k++) {
      const ang = r() * Math.PI * 2;
      blade(m, [x, y, z], [Math.cos(ang), 0.35 - r() * 0.7, Math.sin(ang) + 0.4], 0.26 + r() * 0.12, 0.09, { droop: 0.45, c0: LEAF_C0, c1: LEAF_C1, sway: [0, 0.08] });
    }
    if (i % 2 === 0) roseHead(m, [x + (r() - 0.5) * 0.08, y + 0.04, z + 0.1], [0, 0.3, 0.95], 0.09, roseCols[i % roseCols.length], r);
  }
  m.solid(2.2, 2.45, 0.64);
});

/** White-painted timber wedding arch draped in botanical leaf garlands, roses, and flowing cream ribbons */
export const weddingArch = prop((m) => {
  for (const s of [-1, 1]) {
    m.box(0.1, 2.15, 0.42, PAINT_CREAM, { at: [s * 1.15, 0, 0], bevel: 0.008 });
    m.box(0.24, 0.08, 0.52, PAINT_CREAM, { at: [s * 1.15, 0, 0], bevel: 0.008 });
  }
  const arch: V3[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    arch.push([Math.cos(a) * 1.15, 2.15 + Math.sin(a) * 0.72, 0]);
  }
  m.tube(arch, 0.065, PAINT_CREAM, { sides: 10 });
  // Real leafy floral garlands & dangling silk ribbons along the crown
  const r = rng(909);
  const cols = [0xe8dce4, 0xd87c8c, 0xe8c878, 0xd8a0b0];
  for (let i = 1; i < arch.length - 1; i++) {
    const [x, y, z] = arch[i];
    for (let k = 0; k < 6; k++) {
      const ang = r() * Math.PI * 2;
      blade(m, [x, y, z + 0.04], [Math.cos(ang), 0.25 - r() * 0.6, Math.sin(ang) + 0.5], 0.24 + r() * 0.12, 0.085, { droop: 0.4, c0: LEAF_C0, c1: LEAF_C1, sway: [0, 0.06] });
    }
    roseHead(m, [x, y + 0.04, z + 0.11], [0, 0.2, 0.98], 0.1, cols[i % cols.length], r);
  }
  for (const s of [-1, 1]) {
    m.tube([[s * 1.05, 2.15, 0.16], [s * 1.0, 1.72, 0.2], [s * 1.08, 1.32, 0.16]], 0.022, M.cloth(0xebe4d4), { sides: 6 });
  }
  m.solid(2.45, 2.9, 0.56);
});

/** Row of wooden folding garden chairs for a wedding or concert (`count` chairs) */
export const foldingChairRow = prop((m, count: number = 4) => {
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.52;
    const yaw = ((i * 17) % 7) - 3;
    const ch = new (m.constructor as new () => typeof m)();
    ch.box(0.4, 0.028, 0.38, PAINT_CREAM, { at: [0, 0.44, 0], bevel: 0.005 });
    ch.box(0.4, 0.42, 0.026, PAINT_CREAM, { at: [0, 0.46, -0.18], rot: [-10, 0, 0], bevel: 0.005 });
    for (const s of [-1, 1]) {
      ch.tube([[s * 0.19, 0, 0.18], [s * 0.19, 0.45, -0.14]], 0.015, PAINT_CREAM, { sides: 6 });
      ch.tube([[s * 0.19, 0, -0.18], [s * 0.19, 0.45, 0.14]], 0.015, PAINT_CREAM, { sides: 6 });
    }
    m.add(ch, { at: [x, 0, 0], rot: [0, yaw, 0] });
  }
  m.solid(count * 0.52, 0.88, 0.48);
});

/** Floor print of scattered paper wedding confetti (1.8 m patch) */
export const confettiScatter = prop((m, size: number = 1.8) => {
  const ref = print('garden-confetti', 256, 256, (g, pw, ph, rnd) => {
    g.clearRect(0, 0, pw, ph);
    const cols = ['#e8dce0', '#e698a6', '#f0d47c', '#98c8dc', '#a8d49c'];
    for (let i = 0; i < 120; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * pw * 0.46;
      g.save();
      g.translate(pw / 2 + Math.cos(a) * d, ph / 2 + Math.sin(a) * d);
      g.rotate(rnd() * Math.PI);
      g.fillStyle = cols[i % cols.length];
      g.fillRect(-3.5, -2.5, 7, 5);
      g.restore();
    }
  });
  m.print(ref, size, size, { at: [0, 0.004, 0], rot: [-90, 0, 0] });
});

/** Round wrought-iron garden table set with teapot, teacups, and a two-tier cake stand */
export const gardenTeaTable = prop((m) => {
  m.cyl(0.026, 0.72, PAINT_CREAM, { at: [0, 0, 0], sides: 10 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    m.tube([[0, 0.18, 0], [Math.cos(a) * 0.24, 0.08, Math.sin(a) * 0.24], [Math.cos(a) * 0.34, 0.01, Math.sin(a) * 0.34]], 0.014, PAINT_CREAM, { sides: 6 });
  }
  m.cyl(0.46, 0.026, PAINT_CREAM, { at: [0, 0.72, 0], sides: 22 });
  // Floral ceramic teapot + two cups + cake stand
  m.ball(0.085, M.ceramic(0xd8c89c), { at: [-0.14, 0.82, 0.06], sides: 14 });
  m.tube([[-0.06, 0.82, 0.06], [0.02, 0.88, 0.06]], 0.014, M.ceramic(0xd8c89c), { sides: 8 });
  for (const [x, z] of [[0.18, 0.14], [0.14, -0.18]]) {
    m.cyl(0.055, 0.01, M.ceramic(0xe4dec8), { at: [x, 0.746, z], sides: 12 });
    m.cyl(0.032, 0.055, M.ceramic(0xe4dec8), { at: [x, 0.756, z], sides: 12 });
  }
  m.cyl(0.012, 0.22, BRASS, { at: [-0.04, 0.746, -0.18], sides: 8 });
  m.cyl(0.12, 0.012, M.ceramic(0xe4dec8), { at: [-0.04, 0.84, -0.18], sides: 14 });
  m.cyl(0.085, 0.012, M.ceramic(0xe4dec8), { at: [-0.04, 0.95, -0.18], sides: 14 });
  m.solid(0.94, 0.98, 0.94);
});

/** Vintage wind-up brass-horn gramophone on a walnut box (for the rowing boat or picnic!) */
export const gramophone = prop((m) => {
  m.box(0.32, 0.16, 0.32, M.wood(0x5c3822), { at: [0, 0, 0], bevel: 0.01 });
  m.cyl(0.135, 0.012, M.gloss(0x181a1c), { at: [0, 0.165, 0], sides: 22 });
  m.cyl(0.04, 0.014, M.paper(0xa8382e), { at: [0, 0.166, 0], sides: 14 });
  // Curved tonearm + fluted morning-glory brass horn (bottom-up lathe!)
  m.tube([[0.09, 0.18, -0.09], [0.13, 0.3, -0.13], [0.06, 0.38, -0.04]], 0.016, BRASS, { sides: 10 });
  m.lathe(
    [[0.018, 0], [0.045, 0.12], [0.11, 0.26], [0.22, 0.38], [0.24, 0.41]],
    BRASS,
    { at: [0.06, 0.38, -0.04], rot: [58, 0, 12], sides: 16 }
  );
  // Side winding crank
  m.tube([[0.16, 0.08, 0], [0.24, 0.08, 0], [0.24, 0.03, 0.04]], 0.008, BRASS, { sides: 6 });
});

/** Timber A-frame garden swing with rope seat */
export const gardenSwing = prop((m) => {
  const h = 2.4;
  for (const s of [-1, 1]) {
    const x = s * 1.1;
    m.tube([[x, 0, 0.72], [x, h, 0]], 0.048, OAK, { sides: 8 });
    m.tube([[x, 0, -0.72], [x, h, 0]], 0.048, OAK, { sides: 8 });
  }
  m.cyl(0.052, 2.5, OAK, { at: [1.25, h, 0], rot: [0, 0, 90], sides: 10 });
  for (const s of [-1, 1]) m.tube([[s * 0.32, h, 0], [s * 0.32, 0.56, 0.08]], 0.012, TWINE, { sides: 6 });
  m.box(0.68, 0.04, 0.26, PINE, { at: [0, 0.52, 0.08], rot: [8, 0, 0], bevel: 0.006 });
  m.solid(2.4, h + 0.1, 1.5);
});

/** Striped canvas hammock slung lazily between two timber posts */
export const hammock = prop((m) => {
  for (const s of [-1, 1]) m.cyl(0.062, 1.48, OAK, { at: [s * 1.55, 0, 0], sides: 10 });
  m.surface(
    18,
    8,
    (u, v) => {
      const t = u * 2 - 1;
      const x = t * 1.48;
      const sag = (1 - t * t) * 0.62;
      const spread = (v - 0.5) * 0.88 * Math.pow(Math.max(0.04, 1 - t * t * 0.85), 0.6);
      const cup = Math.pow(Math.abs(v - 0.5) * 2, 2) * 0.14;
      return [x, 1.24 - sag + cup, spread];
    },
    M.cloth(0xc46848, { rough: 0.9 }),
    { leaf: true }
  );
  m.solid(3.2, 1.5, 0.9);
});

/** Carved stone garden bird bath with shallow water basin */
export const birdBath = prop((m) => {
  m.lathe(
    [[0, 0], [0.24, 0], [0.22, 0.08], [0.1, 0.16], [0.08, 0.68], [0.12, 0.74], [0.34, 0.82], [0.36, 0.88], [0.32, 0.89], [0.26, 0.82], [0, 0.8]],
    STONE,
    { sides: 20 }
  );
  m.cyl(0.28, 0.012, M.glass(0x527a84, 0.65, { rough: 0.06 }), { at: [0, 0.84, 0], sides: 18 });
  m.solid(0.74, 0.9, 0.74);
});

/** String of warm paper garden lanterns draped between two poles (`len` metres span) */
export const gardenLanterns = prop((m, len: number = 4.2) => {
  for (const s of [-1, 1]) m.cyl(0.032, 2.55, OAK, { at: [s * (len / 2), 0, 0], sides: 8 });
  const wire: V3[] = [];
  const cols = [0xffcf78, 0xf29472, 0xe8d898, 0x9cd8b8];
  const n = Math.max(4, Math.round(len / 0.75));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (t - 0.5) * len;
    const y = 2.48 - 4 * t * (1 - t) * 0.34;
    wire.push([x, y, 0]);
    if (i > 0 && i < n) {
      m.ball(0.11, M.glow(cols[i % cols.length], 1.5, 'steady'), { at: [x, y - 0.13, 0], sides: 10 });
    }
  }
  m.tube(wire, 0.005, IRON, { sides: 5 });
  m.light([0, 2.0, 0], 0xffd288, 1.1, 6.2);
});

/** Hanging brass & bamboo wind chimes (hangs down from y = 0) */
export const windChimes = prop((m) => {
  m.cyl(0.09, 0.022, OAK, { at: [0, -0.022, 0], sides: 14 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const len = 0.24 + i * 0.045;
    m.cyl(0.009, len, BRASS, { at: [Math.cos(a) * 0.06, -0.08 - len, Math.sin(a) * 0.06], sides: 8 });
  }
});

/** Checkered picnic blanket spread on the grass with a woven wicker basket and two mugs */
export const picnicBlanket = prop((m) => {
  const ref = print('garden-picnic-plaid', 256, 256, (g, pw, ph, rnd) => {
    g.fillStyle = '#d8ccb4';
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = 'rgba(166, 56, 48, 0.65)';
    for (let i = 0; i < pw; i += 32) {
      g.fillRect(i, 0, 14, ph);
      g.fillRect(0, i, pw, 14);
    }
    scuff(g, pw, ph, rnd, 0.16);
  });
  m.print(ref, 1.9, 1.5, { at: [0, 0.008, 0], rot: [-90, 0, 0] });
  // Wicker picnic hamper + two ceramic mugs
  m.box(0.46, 0.26, 0.34, M.wood(0x9c7846, { rough: 0.88 }), { at: [0.34, 0.01, -0.26], rot: [0, -18, 0], bevel: 0.02 });
  m.cyl(0.04, 0.09, M.ceramic(0x3a647c), { at: [-0.26, 0.01, 0.18], sides: 12 });
  m.cyl(0.04, 0.09, M.ceramic(0xc88a34), { at: [-0.08, 0.01, 0.28], sides: 12 });
});

/** Colourful diamond paper kite with wooden cross-spars and ribbon tail caught at an angle */
export const stuckKite = prop((m) => {
  const k = new (m.constructor as new () => typeof m)();
  k.plate([[0, 0.42], [0.28, 0.1], [0, -0.34], [-0.28, 0.1]], 0.008, M.cloth(0xc84638), { at: [0, 0, 0], bevel: 0 });
  k.cyl(0.007, 0.74, PINE, { at: [0, -0.33, 0.012], sides: 6 });
  k.cyl(0.007, 0.54, PINE, { at: [0.27, 0.1, 0.012], rot: [0, 0, 90], sides: 6 });
  m.add(k, { at: [0, 0.4, 0], rot: [18, 12, -26] });
  m.tube([[0, 0.1, 0], [-0.14, -0.24, 0.12], [0.08, -0.58, 0.2], [-0.06, -0.92, 0.14]], 0.005, TWINE, { sides: 5 });
  for (let i = 0; i < 3; i++) m.box(0.08, 0.03, 0.01, M.cloth(i % 2 ? 0xe0b838 : 0x48789e), { at: [i % 2 ? -0.1 : 0.04, -0.2 - i * 0.26, 0.14], rot: [0, 22, 18], bevel: 0 });
});

/** Low rustic dry-stone garden wall (`len` metres long) with flat organic moss patches on the coping stones */
export const stoneWall = prop((m, len: number = 2.6, h: number = 0.82) => {
  const r = rng(Math.round(len * 50));
  const cols = Math.max(4, Math.round(len / 0.46));
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < cols; i++) {
      const bw = len / cols;
      const x = -len / 2 + (i + 0.5) * bw + (row % 2 ? 0.06 : -0.04);
      m.box(bw - 0.03, h / 3 - 0.01, 0.36 + (r() - 0.5) * 0.05, STONE, { at: [x, row * (h / 3), 0], bevel: 0.025 });
    }
  }
  // Mossy coping stones on top using real botanical flat moss mats
  m.box(len + 0.08, 0.08, 0.42, STONE, { at: [0, h, 0], bevel: 0.016 });
  m.add(moss(0.45, 0x4a642c, 3), { at: [-len * 0.26, h + 0.08, 0.02] });
  m.add(moss(0.36, 0x526d30, 7), { at: [len * 0.22, h + 0.08, -0.03] });
  m.solid(len + 0.08, h + 0.1, 0.44);
});

/** Wrought-iron garden gate flanked by stone piers (one leaf standing slightly ajar) */
export const gardenGate = prop((m) => {
  for (const s of [-1, 1]) {
    m.box(0.42, 1.52, 0.42, STONE, { at: [s * 0.92, 0, 0], bevel: 0.02 });
    m.ball(0.16, STONE, { at: [s * 0.92, 1.62, 0], sides: 10 });
  }
  const leaf = (openDeg: number, side: number) => {
    const g = new (m.constructor as new () => typeof m)();
    g.box(0.68, 0.04, 0.04, IRON, { at: [side * 0.34, 0.16, 0], bevel: 0.004 });
    g.box(0.68, 0.04, 0.04, IRON, { at: [side * 0.34, 1.24, 0], bevel: 0.004 });
    for (let i = 0; i < 6; i++) g.cyl(0.01, 1.24, IRON, { at: [side * (0.06 + i * 0.12), 0.12, 0], sides: 6 });
    m.add(g, { at: [-side * 0.7, 0, 0], rot: [0, openDeg, 0] });
  };
  leaf(0, 1);
  leaf(-32, -1);
  m.solid(0.46, 1.75, 0.46, [-0.92, 0, 0]);
  m.solid(0.46, 1.75, 0.46, [0.92, 0, 0]);
});

/** Weathered mossy stone garden statue on a plinth (abstract robed figure draped with real flat moss mats) */
export const mossStatue = prop((m) => {
  m.box(0.76, 0.18, 0.76, STONE, { at: [0, 0, 0], bevel: 0.02 });
  m.box(0.56, 0.72, 0.56, STONE, { at: [0, 0.18, 0], bevel: 0.02 });
  m.box(0.66, 0.1, 0.66, STONE, { at: [0, 0.9, 0], bevel: 0.02 });
  // Robed weathered column figure + draped hood + flat moss patches on plinth & base
  m.lathe([[0.22, 1.0], [0.24, 1.35], [0.18, 1.85], [0.21, 2.02], [0.12, 2.16]], STONE, { sides: 14 });
  m.ball(0.14, STONE, { at: [0, 2.26, 0.01], sides: 12 });
  m.add(moss(0.36, 0x4b652b, 5), { at: [0.16, 1.0, 0.14] });
  m.add(moss(0.28, 0x456026, 9), { at: [-0.18, 0.18, 0.18] });
  m.solid(0.8, 2.42, 0.8);
});

/** Timber garden water wheel on stone cheek walls (wheel centred at y = 1.05) */
export const waterWheel = prop((m) => {
  for (const s of [-1, 1]) m.box(0.8, 1.15, 0.24, STONE, { at: [0, 0, s * 0.44], bevel: 0.02 });
  m.cyl(0.055, 1.1, IRON, { at: [0, 1.05, -0.55], rot: [90, 0, 0], sides: 12 });
  const r = 0.92;
  for (const s of [-1, 1]) {
    const rim: V3[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      rim.push([Math.cos(a) * r, 1.05 + Math.sin(a) * r, s * 0.24]);
    }
    m.tube(rim, 0.045, OAK, { closed: true, sides: 8 });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    m.box(0.18, 0.036, 0.5, OAK, { at: [Math.cos(a) * r, 1.05 + Math.sin(a) * r, 0], rot: [0, 0, (a * 180) / Math.PI], mid: true, bevel: 0.004 });
    if (i % 2 === 0) m.tube([[0, 1.05, 0], [Math.cos(a) * r, 1.05 + Math.sin(a) * r, 0]], 0.028, OAK, { sides: 6 });
  }
  m.solid(1.9, 2.0, 1.15);
});

export const samples = (): Samples => ({
  'potting shed': pottingShed(),
  'allotment (Bashir)': allotmentPlot(0),
  'allotment (Pim)': allotmentPlot(1),
  'allotment (Patch)': allotmentPlot(11),
  'plant insult': plantInsultLabel(0),
  scarecrow: scarecrow(),
  'beehive 0': beehive(0),
  'beehive 1': beehive(1),
  'bee swarm': beeSwarm(9),
  'bird box': birdBox(),
  'Admiral salute': admiralGnome(0),
  'Admiral fishing': admiralGnome(1),
  'Admiral spyglass': admiralGnome(2),
  'Admiral nap': admiralGnome(3),
  'rowing boat': rowingBoat(),
  jetty: jetty(3.0, 1.5),
  'garden bridge': gardenBridge(3.4, 1.5),
  'stepping stones': steppingStones(6),
  'rose bench': roseBench(),
  'wedding arch': weddingArch(),
  'folding chairs': foldingChairRow(4),
  confetti: confettiScatter(1.6),
  'tea table': gardenTeaTable(),
  gramophone: gramophone(),
  'garden swing': gardenSwing(),
  hammock: hammock(),
  'bird bath': birdBath(),
  'garden lanterns': gardenLanterns(3.8),
  'wind chimes': windChimes(),
  'picnic blanket': picnicBlanket(),
  'stuck kite': stuckKite(),
  'stone wall': stoneWall(2.4),
  'garden gate': gardenGate(),
  'moss statue': mossStatue(),
  'water wheel': waterWheel(),
  'raised bed': raisedBed(2.0, 0.9, 0.4, 'tomatoes'),
  planter: planter(1.2, 0.5, 0.5, TINT.sage, 'herbs'),
  'terracotta pot': terracottaPot(),
  'potted plant': pottedPlant('monstera'),
  'watering can': wateringCan(),
  'rain barrel': rainBarrel(),
  'hose reel': hoseReel(),
  'loose hose': looseHose(),
  sprinkler: sprinkler(),
  'irrigation pipe': irrigationPipe(),
  'water pump': waterPump(),
  'water tank': waterTank(),
  'sack pile': sackPile(),
  wheelbarrow: wheelbarrow(0x4a6b4c, 'pumpkins'),
  'garden tool': gardenTool('spade'),
  'tool rack': toolRack(),
  'step ladder': stepLadder(),
  'orchard ladder': orchardLadder(),
  'fruit crate': fruitCrate('apples'),
  'crate stack': crateStack(3, 'tomatoes'),
  'produce scales': produceScales(),
  'packing table': packingTable(),
  'glasshouse bay': glasshouseBay(),
  'grow rack': growRack(),
  'hydro rack': hydroRack(),
  'nutrient tank': nutrientTank(),
  'control cabinet': controlCabinet(),
  trellis: trellis(),
});
