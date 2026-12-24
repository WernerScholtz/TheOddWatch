import { M, TINT } from '../stage/matter';
import { Model, type V3 } from '../stage/model';
import { FONT, lines, paper, scuff, tape, text } from '../stage/prints';
import {
  carcass,
  chrome,
  craft,
  css,
  dice,
  hang,
  knob,
  once,
  panelDoor,
  pick,
  pillow,
  pull,
  shade,
  timber,
} from './homeKit';
import type { Samples } from './library';

/**
 * Bathrooms, laundry machines, cabin doors, lit upper windows, house plants, frames, clocks, radios,
 * record players, televisions and toy boxes.
 */

const BRASS = M.polished(TINT.brass, { rough: 0.28, metal: 0.82, wear: 0.45 });
const PORCELAIN = M.ceramic(0xc8c6bc, { rough: 0.14, wear: 0.25 });
const MIRROR = M.polished(0x98acb2, { rough: 0.08, metal: 0.88, wear: 0.2 });

// ------------------------------------------------------------------ bathroom & laundry

/** Wall-mounted or pedestal wash basin with curved bowl, swan tap, soap and U-bend trap */
export const washBasin = craft((m, color: number = 0xc8c6bc, pedestal: boolean = true) => {
  const ceramic = M.ceramic(color, { rough: 0.15, wear: 0.25 });
  const steel = chrome();
  const h = 0.84;
  // Back splash ledge
  m.box(0.56, 0.14, 0.12, ceramic, { at: [0, h - 0.1, -0.17], bevel: 0.015 });
  // Curved basin rim and underside
  m.box(0.56, 0.04, 0.36, ceramic, { at: [0, h - 0.03, 0.02], bevel: 0.014 });
  m.lathe(
    [
      [0.03, 0],
      [0.09, 0.015],
      [0.19, 0.06],
      [0.24, 0.13],
      [0.25, 0.16],
      [0.21, 0.16],
      [0.18, 0.08],
      [0.08, 0.03],
      [0.024, 0.022],
    ],
    ceramic,
    { at: [0, h - 0.17, 0.03], sides: 18 }
  );
  // Drain plug and overflow ring
  m.cyl(0.024, 0.006, steel, { at: [0, h - 0.148, 0.03], sides: 12 });
  m.cyl(0.01, 0.008, M.cast(0x252a2e), { at: [0, h - 0.055, -0.105], rot: [90, 0, 0], sides: 10 });
  // Swan neck mixer tap and cold/hot valves
  m.cyl(0.016, 0.04, steel, { at: [0, h + 0.01, -0.15], sides: 12 });
  m.tube([[0, h + 0.04, -0.15], [0, h + 0.16, -0.15], [0, h + 0.18, -0.07], [0, h + 0.13, -0.02]], 0.009, steel, { sides: 8, corner: 0.04 });
  for (const [s, cap] of [[-1, 0x3b6796], [1, 0x9b362b]] as const) {
    m.cyl(0.015, 0.036, steel, { at: [s * 0.09, h + 0.01, -0.15], sides: 10 });
    m.box(0.045, 0.01, 0.014, steel, { at: [s * 0.09, h + 0.046, -0.15], bevel: 0.003 });
    m.cyl(0.007, 0.006, M.gloss(cap), { at: [s * 0.09, h + 0.053, -0.15], sides: 8 });
  }
  // Soap dish and worn bar of soap
  m.box(0.11, 0.012, 0.075, M.ceramic(0xb5b8aa), { at: [0.19, h + 0.01, -0.15], bevel: 0.004 });
  m.box(0.078, 0.024, 0.048, M.plastic(0xb99c8c, { rough: 0.65 }), { at: [0.19, h + 0.02, -0.15], rot: [0, 12, 0], bevel: 0.009 });
  if (pedestal) {
    m.lathe(
      [
        [0.125, 0],
        [0.115, 0.05],
        [0.088, 0.12],
        [0.082, 0.52],
        [0.1, 0.65],
        [0.11, 0.69],
      ],
      ceramic,
      { at: [0, 0, -0.04], sides: 16 }
    );
  } else {
    // Exposed chrome U-bend trap and wall feed pipes
    m.tube([[0, h - 0.16, 0.03], [0, h - 0.3, 0.03], [0, h - 0.35, -0.02], [0, h - 0.28, -0.07], [0, h - 0.28, -0.23]], 0.018, steel, { sides: 8, corner: 0.04 });
    for (const s of [-1, 1]) m.tube([[s * 0.09, h - 0.04, -0.15], [s * 0.09, h - 0.22, -0.15], [s * 0.09, h - 0.22, -0.23]], 0.008, M.steel(0x9a754c), { sides: 6, corner: 0.03 });
  }
  m.solid(0.56, h, 0.44, [0, 0, -0.01]);
});

/** Wall-mounted bathroom mirror cabinet; `open` swings the mirrored door ajar to reveal toiletries */
export const mirrorCabinet = craft((m, w: number = 0.56, color: number = 0xc5c3b6, open: boolean = false) => {
  const h = 0.64;
  const d = 0.15;
  const body = M.paint(color, { rough: 0.38, wear: 0.35 });
  carcass(m, w, h, d, body, { at: [0, 0, d / 2], t: 0.018, shelves: [0.22, 0.43] });
  if (open) {
    // Bottles, toothpaste tube, small jar inside
    m.cyl(0.022, 0.11, M.plastic(0x3a646e), { at: [-w * 0.24, 0.24, 0.07], sides: 10 });
    m.cyl(0.018, 0.08, M.plastic(0xa85038), { at: [-w * 0.1, 0.24, 0.07], sides: 10 });
    m.box(0.09, 0.022, 0.028, M.plastic(0xc8c8c0), { at: [w * 0.12, 0.24, 0.07], rot: [0, -18, 0], bevel: 0.006 });
    m.cyl(0.028, 0.09, M.glass(0x8bb0b0, 0.35), { at: [-w * 0.18, 0.45, 0.07], sides: 10 });
    m.box(0.11, 0.07, 0.06, M.paper(0x96a89c), { at: [w * 0.14, 0.45, 0.07], bevel: 0.003 });
  }
  const door = new Model();
  door.box(w, h, 0.02, body, { at: [w / 2, 0, 0.01], bevel: 0.005 });
  door.box(w - 0.05, h - 0.05, 0.008, MIRROR, { at: [w / 2, 0.025, 0.02], bevel: 0.002 });
  pull(door, [w - 0.04, h * 0.5, 0.02], 0.09, chrome(), true, 0.004);
  m.add(door, { at: [-w / 2, 0, d], rot: [0, open ? -52 : 0, 0] });
});

/** Shower stall with tiled tray, riser pipe, head, mixer taps and pleated shower curtain */
export const showerStall = craft((m, tileColor: number = 0x9aa89e, curtainColor: number = 0xb8a888, open: number = 0.35) => {
  const w = 0.96;
  const d = 0.96;
  const h = 2.15;
  const tray = PORCELAIN;
  const tile = M.ceramic(tileColor, { rough: 0.25, wear: 0.35 });
  const rail = chrome();
  // Base tray and drain
  m.box(w, 0.11, d, tray, { at: [0, 0, 0], bevel: 0.015 });
  m.box(w - 0.12, 0.012, d - 0.12, M.ceramic(shade(0xc8c6bc, 0.92)), { at: [0, 0.105, 0], bevel: 0 });
  m.cyl(0.045, 0.008, rail, { at: [0, 0.114, 0], sides: 12 });
  // Back and left tiled walls
  m.box(w, h, 0.05, tile, { at: [0, 0.08, -d / 2 + 0.025], bevel: 0.006 });
  m.box(0.05, h, d, tile, { at: [-w / 2 + 0.025, 0.08, 0], bevel: 0.006 });
  // Corner upright and curtain rail
  m.cyl(0.016, h, rail, { at: [w / 2 - 0.03, 0.08, -d / 2 + 0.03], sides: 10 });
  m.cyl(0.016, h, rail, { at: [w / 2 - 0.03, 0.08, d / 2 - 0.03], sides: 10 });
  m.tube(
    [
      [-w / 2 + 0.05, h - 0.12, d / 2 - 0.03],
      [w / 2 - 0.03, h - 0.12, d / 2 - 0.03],
      [w / 2 - 0.03, h - 0.12, -d / 2 + 0.03],
    ],
    0.013,
    rail,
    { sides: 8, corner: 0.08 }
  );
  // Mixer valve, riser bar and shower rose on back wall
  m.box(0.18, 0.06, 0.05, rail, { at: [0, 1.12, -d / 2 + 0.07], bevel: 0.008 });
  for (const s of [-1, 1]) m.cyl(0.02, 0.035, rail, { at: [s * 0.06, 1.15, -d / 2 + 0.11], rot: [90, 0, 0], sides: 10 });
  m.cyl(0.01, 0.9, rail, { at: [0, 1.16, -d / 2 + 0.08], sides: 8 });
  m.tube([[0, 1.18, -d / 2 + 0.09], [0.06, 1.45, -d / 2 + 0.12], [0.02, 1.88, -d / 2 + 0.14], [0, 1.98, -d / 2 + 0.16]], 0.008, M.steel(0x9ea4a8), { sides: 6 });
  m.lathe([[0.012, 0], [0.016, 0.04], [0.052, 0.08], [0.056, 0.09]], rail, { at: [0, 1.98, -d / 2 + 0.21], rot: [125, 0, 0], sides: 14 });
  // Pleated shower curtain across the front
  const cw = (w - 0.1) * (1 - open * 0.55);
  hang(m, cw, 1.85, M.cloth(curtainColor, { rough: 0.72, wear: 0.4 }), {
    at: [-w / 2 + 0.05 + cw / 2, h - 0.14, d / 2 - 0.03],
    pleats: Math.max(4, Math.round(cw * 9)),
    depth: 0.035,
    seed: 11,
  });
  m.solid(w, h, d);
});

/** Toilet cubicle with partition walls, brass indicator latch, and visible porcelain pan when ajar */
export const toiletCubicle = craft((m, color: number = 0x7b887e, ajar: boolean = false, occupied: boolean = false) => {
  const w = 1.05;
  const d = 1.38;
  const h = 2.08;
  const wall = M.paint(color, { rough: 0.44, wear: 0.26 });
  const trim = M.steel(0x888f92);
  // Side partitions raised slightly on stainless feet (classic ship washroom)
  for (const s of [-1, 1]) {
    m.box(0.04, h - 0.16, d, wall, { at: [s * (w / 2 - 0.02), 0.16, 0], bevel: 0.005 });
    for (const z of [-d / 2 + 0.12, d / 2 - 0.12]) m.cyl(0.016, 0.18, trim, { at: [s * (w / 2 - 0.02), 0, z], sides: 8 });
  }
  // Front pilasters and head rail
  for (const s of [-1, 1]) m.box(0.12, h, 0.045, wall, { at: [s * (w / 2 - 0.06), 0, d / 2 - 0.02], bevel: 0.005 });
  m.box(w, 0.04, 0.05, trim, { at: [0, h - 0.04, d / 2 - 0.02], bevel: 0.004 });
  // Porcelain pan, cistern and roll holder inside
  m.box(0.4, 0.42, 0.18, PORCELAIN, { at: [0, 0.74, -d / 2 + 0.14], bevel: 0.018 });
  m.cyl(0.02, 0.35, chrome(), { at: [0, 0.4, -d / 2 + 0.15], sides: 8 });
  m.lathe([[0.12, 0], [0.11, 0.15], [0.17, 0.34], [0.19, 0.4], [0.16, 0.41]], PORCELAIN, { at: [0, 0, -d / 2 + 0.42], sides: 16 });
  m.box(0.35, 0.032, 0.42, M.wood(0x6b4728), { at: [0, 0.405, -d / 2 + 0.44], bevel: 0.012 });
  m.cyl(0.055, 0.11, M.paper(0xcfc9ba), { at: [w / 2 - 0.12, 0.72, -0.05], rot: [0, 0, 90], sides: 14 });
  // Door with brass lock & occupied/vacant badge
  const dw = w - 0.25;
  const door = panelDoor(dw, h - 0.24, wall, { t: 0.032, frame: 0.08, rails: [0.82] });
  door.cyl(0.024, 0.016, BRASS, { at: [dw - 0.08, 0.92, 0.036], rot: [90, 0, 0], sides: 12 });
  door.cyl(0.012, 0.018, M.gloss(occupied ? 0x9b3024 : 0x3b7650), { at: [dw - 0.08, 0.92, 0.04], rot: [90, 0, 0], sides: 10 });
  knob(door, [dw - 0.08, 0.82, 0.032], BRASS, 0.018);
  m.add(door, { at: [-dw / 2, 0.16, d / 2 - 0.04], rot: [0, ajar ? -44 : 0, 0] });
  m.solid(w, h, d);
});

/** Bath towel hanging on a wall rail, or neatly folded in a stack */
export const bathTowel = craft((m, color: number = 0x5c7580, stripe: number = 0xc5bca8, folded: boolean = false) => {
  const mat = M.cloth(color, { rough: 0.96, wear: 0.4 });
  const band = M.cloth(stripe, { rough: 0.96, wear: 0.35 });
  if (folded) {
    for (let i = 0; i < 3; i++) {
      const y = i * 0.058;
      pillow(m, 0.42, 0.06, 0.28, i === 1 ? band : mat, { at: [0, y, 0], rot: [0, (i - 1) * 4, 0], square: 6, cells: 7 });
    }
    return;
  }
  const rail = chrome();
  m.cyl(0.01, 0.56, rail, { at: [0.28, 0, 0.06], rot: [0, 0, 90], sides: 10 });
  for (const s of [-1, 1]) {
    m.cyl(0.02, 0.014, rail, { at: [s * 0.26, 0, 0.008], rot: [90, 0, 0], sides: 10 });
    m.cyl(0.008, 0.06, rail, { at: [s * 0.26, 0, 0.03], rot: [90, 0, 0], sides: 8 });
  }
  hang(m, 0.36, 0.52, mat, { at: [0, -0.005, 0.072], pleats: 4, depth: 0.02, seed: 3 });
  m.box(0.36, 0.055, 0.028, band, { at: [0, -0.44, 0.072], bevel: 0.004 });
});

/** Ceramic mug holding toothbrushes and a squeezed tube of paste */
export const toothbrushMug = craft((m, color: number = 0x738e86, count: number = 3) => {
  const r = dice(count + color);
  m.lathe([[0.034, 0], [0.038, 0.095], [0.033, 0.095], [0.03, 0.01]], M.ceramic(color), { sides: 14 });
  const tones = [0x9e3b2e, 0x3b6f8a, 0xc29534, 0x4f7d58];
  for (let i = 0; i < count; i++) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + 0.4;
    const bx = Math.cos(a) * 0.015;
    const bz = Math.sin(a) * 0.015;
    const brush = new Model();
    brush.box(0.01, 0.165, 0.007, M.gloss(tones[i % tones.length]), { at: [0, 0, 0], bevel: 0.002 });
    brush.box(0.01, 0.026, 0.014, M.cloth(0xcfcbb8), { at: [0, 0.135, 0.008], bevel: 0.002 });
    m.add(brush, { at: [bx, 0.012, bz], rot: [(r() - 0.5) * 20, (a * 180) / Math.PI, 12 + r() * 8] });
  }
  // Tube of toothpaste leaning beside it
  m.box(0.03, 0.12, 0.018, M.plastic(0xc8c5b6), { at: [0.06, 0.012, 0.01], rot: [82, 24, 0], bevel: 0.005 });
});

/** Wall bathroom queue ticket dispenser and glowing LED number board ("NOW SERVING 14") */
export const bathroomQueue = craft((m, serving: number = 14) => {
  const num = String(serving).padStart(2, '0');
  const boardRef = once(`bath_q_${num}`, 256, 160, (g, w, h, rnd) => {
    g.fillStyle = '#1d2022';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6c6858';
    g.lineWidth = 6;
    g.strokeRect(8, 8, w - 16, h - 16);
    text(g, 'WASHROOM QUEUE', w / 2, 36, 20, '#c8bfa4', { font: FONT.sign, align: 'center' });
    text(g, 'NOW SERVING', w / 2, 60, 15, '#9d9682', { font: FONT.sign, align: 'center' });
    g.fillStyle = '#110d0a';
    g.fillRect(46, 70, w - 92, 68);
    text(g, num, w / 2, 125, 58, '#ffb648', { font: FONT.type, align: 'center' });
    scuff(g, w, h, rnd, 0.15);
  });
  // Display box
  m.box(0.36, 0.24, 0.06, M.paint(0x2d3236), { at: [0, 0.34, 0.03], bevel: 0.008 });
  m.print(boardRef, 0.33, 0.21, { at: [0, 0.46, 0.062], glow: 1.1, glowMode: 'steady' });
  m.light([0, 0.46, 0.18], 0xffa848, 0.55, 2.2);
  // Classic red snail-shell ticket dispenser below
  m.cyl(0.09, 0.06, M.paint(0x8e3326, { wear: 0.5 }), { at: [0, 0.14, 0.05], rot: [0, 0, 90], sides: 16 });
  m.box(0.06, 0.09, 0.06, M.paint(0x8e3326), { at: [0, 0.04, 0.05], bevel: 0.008 });
  m.box(0.042, 0.055, 0.002, M.paper(0xd6cfb8), { at: [0, 0.005, 0.055], rot: [12, 0, 0], bevel: 0 });
  // Small politely typed sign beside it
  const signRef = once('bath_q_rule', 220, 130, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#d5ccb2', 0.4);
    lines(g, 'PLEASE TAKE A TICKET.\n5 MIN MAX.\nHOT WATER AT 07:00\nAND 19:00 ONLY.\n- TOMAS', 14, 24, w - 28, 15, '#2b2824', { font: FONT.type, leading: 1.3 });
    tape(g, w / 2, 8, 56, 14, -2);
  });
  m.print(signRef, 0.22, 0.13, { at: [0.29, 0.14, 0.015] });
});

/** Front-loading ship washing machine or tumble dryer with recessed porthole drum and dials */
export const washingMachine = craft((m, color: number = 0xbbb8aa, kind: 'washer' | 'dryer' = 'washer', open: boolean = false) => {
  const w = 0.62;
  const h = 0.85;
  const d = 0.6;
  const body = M.paint(color, { rough: 0.36, wear: 0.55 });
  const trim = M.paint(shade(color, 0.72), { rough: 0.45 });
  const steel = chrome(0xa8aeb0, 0.28);
  // Main casing, kick plinth and top worktop overhang
  m.box(w, h - 0.05, d, body, { at: [0, 0.04, 0], bevel: 0.01 });
  m.box(w - 0.04, 0.045, d - 0.04, M.cast(0x282c30), { at: [0, 0, 0], bevel: 0.004 });
  m.box(w + 0.01, 0.028, d + 0.02, M.plastic(shade(color, 0.94)), { at: [0, h - 0.02, 0.005], bevel: 0.006 });
  // Control fascia at top
  m.box(w - 0.02, 0.13, 0.02, trim, { at: [0, h - 0.16, d / 2], bevel: 0.004 });
  if (kind === 'washer') {
    // Detergent drawer on left
    m.box(0.17, 0.095, 0.016, body, { at: [-0.18, h - 0.145, d / 2 + 0.012], bevel: 0.004 });
    m.box(0.08, 0.014, 0.016, M.plastic(0x3a3e42), { at: [-0.18, h - 0.08, d / 2 + 0.02], bevel: 0.003 });
  } else {
    // Lint grille on left
    for (let i = 0; i < 4; i++) m.box(0.14, 0.008, 0.012, M.cast(0x222628), { at: [-0.18, h - 0.13 + i * 0.022, d / 2 + 0.012], bevel: 0 });
  }
  // Programme dial, status lamp and buttons
  m.cyl(0.032, 0.024, M.plastic(0x2b2f33), { at: [0.02, h - 0.095, d / 2 + 0.014], rot: [90, 0, 0], sides: 14 });
  m.cyl(0.018, 0.02, M.plastic(0x2b2f33), { at: [0.11, h - 0.095, d / 2 + 0.014], rot: [90, 0, 0], sides: 12 });
  m.cyl(0.008, 0.014, M.glow(0xc98a24, 1.4, 'steady'), { at: [0.18, h - 0.095, d / 2 + 0.014], rot: [90, 0, 0], sides: 8 });
  for (let i = 0; i < 3; i++) m.box(0.02, 0.016, 0.018, M.plastic(0xc8c3b2), { at: [0.22 + i * 0.03, h - 0.103, d / 2 + 0.014], bevel: 0.002 });
  // Dark drum interior and stainless ring
  m.cyl(0.19, 0.08, M.cast(0x222629), { at: [0, 0.39, d / 2 - 0.03], rot: [90, 0, 0], sides: 18 });
  m.cyl(0.16, 0.04, steel, { at: [0, 0.39, d / 2 - 0.05], rot: [90, 0, 0], sides: 16 });
  // Porthole door (closed or swung open)
  const door = new Model();
  door.lathe([[0.15, 0], [0.22, 0], [0.22, 0.04], [0.17, 0.055], [0.15, 0.045]], body, { at: [0.21, 0, 0], rot: [90, 0, 0], sides: 20 });
  door.cyl(0.155, 0.025, M.glass(0x88a2ac, 0.34), { at: [0.21, 0, 0.024], rot: [90, 0, 0], sides: 18 });
  door.box(0.032, 0.08, 0.024, M.plastic(0x3a3e42), { at: [0.4, -0.04, 0.03], bevel: 0.004 });
  m.add(door, { at: [-0.21, 0.39, d / 2 + 0.005], rot: [0, open ? -65 : 0, 0] });
  m.solid(w, h, d);
});

// ------------------------------------------------------------------ cabin doors & upper windows

export interface CabinDoorOptions {
  /** Resident name plate, e.g. "R. STRAND" or "CABIN 07" */
  name?: string;
  number?: string;
  color?: number;
  open?: number;
  mat?: boolean;
  wreath?: boolean;
  sign?: string;
}

/** Ship cabin door in frame with brass handle, letter slot, name plate, optional doormat, wreath and sign */
export const cabinDoor = craft((m, o: CabinDoorOptions = {}) => {
  const w = 0.94;
  const h = 2.16;
  const paint = M.paint(o.color ?? 0x4b636b, { rough: 0.46, wear: 0.5 });
  const frame = M.paint(0x353b40, { rough: 0.5, wear: 0.55 });
  // Heavy surround frame
  for (const s of [-1, 1]) m.box(0.09, h + 0.08, 0.14, frame, { at: [s * (w / 2 + 0.045), 0, 0.05], bevel: 0.01 });
  m.box(w + 0.18, 0.09, 0.15, frame, { at: [0, h, 0.05], bevel: 0.01 });
  m.box(w + 0.06, 0.026, 0.16, M.steel(0x6e757a), { at: [0, 0, 0.05], bevel: 0.004 });
  // Dark interior backing if ajar
  if ((o.open ?? 0) > 2) m.box(w - 0.02, h - 0.02, 0.02, M.paint(0x1b1e21), { at: [0, 0.01, -0.02], bevel: 0 });
  const leaf = panelDoor(w, h - 0.02, paint, { t: 0.044, frame: 0.11, rails: [0.95], raised: true });
  // Brass kickplate, handle, keyhole, letter slot and peephole
  leaf.box(w - 0.04, 0.16, 0.008, BRASS, { at: [w / 2, 0.01, 0.046], bevel: 0.002 });
  leaf.box(0.045, 0.18, 0.01, BRASS, { at: [w - 0.09, 0.92, 0.046], bevel: 0.003 });
  leaf.tube([[w - 0.09, 1.03, 0.05], [w - 0.09, 1.03, 0.095], [w - 0.19, 1.03, 0.095]], 0.01, BRASS, { sides: 8, corner: 0.015 });
  leaf.box(0.24, 0.062, 0.012, BRASS, { at: [w / 2, 0.78, 0.048], bevel: 0.004 });
  leaf.box(0.19, 0.032, 0.006, M.cast(0x24282b), { at: [w / 2, 0.795, 0.054], bevel: 0 });
  leaf.cyl(0.014, 0.012, BRASS, { at: [w / 2, 1.56, 0.048], rot: [90, 0, 0], sides: 10 });
  // Cabin number & name plate
  if (o.name || o.number) {
    const label = `${o.number ?? ''}_${o.name ?? ''}`;
    const ref = once(`door_plate_${label}`, 256, 96, (g, pw, ph, rnd) => {
      g.fillStyle = '#332b20';
      g.fillRect(0, 0, pw, ph);
      g.strokeStyle = '#c89c4a';
      g.lineWidth = 6;
      g.strokeRect(6, 6, pw - 12, ph - 12);
      if (o.number) text(g, o.number, pw / 2, o.name ? 36 : 62, o.name ? 26 : 42, '#e2c278', { font: FONT.sign, align: 'center' });
      if (o.name) text(g, o.name, pw / 2, o.number ? 76 : 60, 28, '#e8dec2', { font: FONT.serif, align: 'center', maxW: pw - 28 });
      scuff(g, pw, ph, rnd, 0.12);
    });
    leaf.box(0.26, 0.1, 0.008, BRASS, { at: [w / 2, 1.66, 0.046], bevel: 0.002 });
    leaf.print(ref, 0.25, 0.092, { at: [w / 2, 1.71, 0.052] });
  }
  // Optional wreath
  if (o.wreath) {
    const ring: V3[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ring.push([w / 2 + Math.cos(a) * 0.16, 1.44 + Math.sin(a) * 0.16, 0.07]);
    }
    leaf.tube(ring, 0.036, M.leaf(0x4b633c, { rough: 0.85 }), { closed: true, sides: 7, segments: 24 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      leaf.ball(0.022, M.cloth(i % 2 ? 0x9b3a2e : 0xc49540), { at: [w / 2 + Math.cos(a) * 0.16, 1.44 + Math.sin(a) * 0.16, 0.095], sides: 6 });
    }
  }
  // Optional hanging door sign
  if (o.sign) {
    const ref = once(`door_sign_${o.sign}`, 220, 110, (g, pw, ph, rnd) => {
      paper(g, pw, ph, rnd, '#d5c9ab', 0.45);
      g.strokeStyle = '#4e4234';
      g.lineWidth = 4;
      g.strokeRect(6, 6, pw - 12, ph - 12);
      lines(g, o.sign!, pw / 2, 48, pw - 24, 22, '#2a241e', { font: FONT.hand, align: 'center', leading: 1.25 });
    });
    leaf.tube([[w / 2 - 0.08, 1.33, 0.055], [w / 2, 1.41, 0.055], [w / 2 + 0.08, 1.33, 0.055]], 0.003, M.cloth(0x786d58), { sides: 4 });
    leaf.box(0.24, 0.12, 0.008, M.wood(0x6e5334), { at: [w / 2, 1.22, 0.052], bevel: 0.002 });
    leaf.print(ref, 0.23, 0.11, { at: [w / 2, 1.28, 0.058] });
  }
  m.add(leaf, { at: [-w / 2, 0.015, 0.04], rot: [0, -(o.open ?? 0), 0] });
  // Optional woven coir doormat
  if (o.mat) {
    const matRef = once('doormat_coir', 256, 144, (g, pw, ph, rnd) => {
      g.fillStyle = '#8b6f47';
      g.fillRect(0, 0, pw, ph);
      g.strokeStyle = '#382a1a';
      g.lineWidth = 10;
      g.strokeRect(14, 14, pw - 28, ph - 28);
      text(g, 'WIPE YOUR BOOTS', pw / 2, ph / 2 + 8, 22, '#2c2116', { font: FONT.sign, align: 'center' });
      scuff(g, pw, ph, rnd, 0.35);
    });
    m.box(0.76, 0.02, 0.44, M.cloth(0x7e6540, { rough: 0.98 }), { at: [0, 0, 0.38], bevel: 0.005 });
    m.print(matRef, 0.72, 0.4, { at: [0, 0.022, 0.38], rot: [-90, 0, 0] });
  }
  if ((o.open ?? 0) < 10) m.solid(w + 0.18, h + 0.08, 0.16, [0, 0, 0.05]);
});

/** Cheap, warm lit upper-storey window with painted interior glow, curtains and flower sill */
export const litWindow = craft((m, w: number = 1.6, h: number = 1.35, frameColor: number = 0xb5ae9a, curtainColor: number = 0x8b4a3a, lit: boolean = true, seed: number = 1) => {
  const r = dice(seed);
  const frame = M.paint(frameColor, { rough: 0.45, wear: 0.55 });
  const ref = once(`upper_win_${lit ? 1 : 0}_${curtainColor.toString(16)}_${seed % 4}`, 256, 220, (g, pw, ph, rnd) => {
    const grad = g.createLinearGradient(0, 0, 0, ph);
    if (lit) {
      grad.addColorStop(0, '#362617');
      grad.addColorStop(0.45, '#8c6233');
      grad.addColorStop(1, '#b57e3e');
    } else {
      grad.addColorStop(0, '#12171c');
      grad.addColorStop(1, '#202830');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, pw, ph);
    // Warm soft room glow + table lamp & shelf silhouette
    if (lit) {
      const lx = pw * (0.4 + (seed % 3) * 0.1);
      const ly = ph * 0.62;
      const halo = g.createRadialGradient(lx, ly, 4, lx, ly, pw * 0.36);
      halo.addColorStop(0, 'rgba(255,232,175,0.85)');
      halo.addColorStop(0.35, 'rgba(225,172,96,0.42)');
      halo.addColorStop(1, 'rgba(120,76,34,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, pw, ph);
      g.fillStyle = 'rgba(38,24,14,0.48)';
      g.fillRect(lx - 18, ly + 14, 36, ph - ly);
      g.fillRect(pw * 0.12, ph * 0.82, pw * 0.76, ph * 0.18);
    }
    // Drawn curtains with vertical pleat shading on left & right
    const open = 0.25 + (seed % 3) * 0.06;
    for (const side of [-1, 1]) {
      g.save();
      g.beginPath();
      if (side < 0) {
        g.moveTo(0, 0);
        g.lineTo(pw * open, 0);
        g.quadraticCurveTo(pw * (open * 0.74), ph * 0.56, pw * (open + 0.07), ph);
        g.lineTo(0, ph);
      } else {
        g.moveTo(pw, 0);
        g.lineTo(pw * (1 - open), 0);
        g.quadraticCurveTo(pw * (1 - open * 0.74), ph * 0.56, pw * (1 - open - 0.07), ph);
        g.lineTo(pw, ph);
      }
      g.closePath();
      g.fillStyle = css(shade(curtainColor, 0.72));
      g.fill();
      g.clip();
      for (let k = 0; k < 5; k++) {
        const px = side < 0 ? k * 16 : pw - k * 16;
        g.fillStyle = k % 2 ? 'rgba(0,0,0,0.22)' : 'rgba(255,235,200,0.12)';
        g.fillRect(px - 6, 0, 8, ph);
      }
      g.restore();
    }
    scuff(g, pw, ph, rnd, 0.08);
  });
  // Frame & sill
  for (const s of [-1, 1]) m.box(0.08, h, 0.1, frame, { at: [s * (w / 2 - 0.04), 0, 0.04], bevel: 0.008 });
  m.box(w, 0.08, 0.1, frame, { at: [0, h - 0.08, 0.04], bevel: 0.008 });
  m.box(w + 0.12, 0.07, 0.16, frame, { at: [0, -0.02, 0.06], bevel: 0.01 });
  // Mullions
  m.box(0.036, h - 0.1, 0.04, frame, { at: [0, 0.05, 0.05], bevel: 0.003 });
  m.box(w - 0.1, 0.036, 0.04, frame, { at: [0, h * 0.56, 0.05], bevel: 0.003 });
  m.print(ref, w - 0.14, h - 0.14, { at: [0, h / 2, 0.035], glow: lit ? 1.15 : 0.04, glowMode: lit && r() > 0.85 ? 'faulty' : 'steady' });
  if (lit) m.light([0, h * 0.5, 0.35], 0xffbe74, 0.9, 4.2, [0, -0.2, 1]);
});

// ------------------------------------------------------------------ house plants, frames, clocks, media & toy box

/** Potted house plant: fern, ficus, rubber plant, or Patch's plastic plant (which he still waters) */
export const housePlant = craft((m, kind: 'fern' | 'ficus' | 'rubber' | 'plastic' = 'fern', potColor: number = 0x9b5336, seed: number = 1) => {
  const r = dice(seed + kind.length * 13);
  const potMat = kind === 'plastic' ? M.gloss(potColor, { rough: 0.28 }) : M.ceramic(potColor, { rough: 0.62, wear: 0.45 });
  // Saucer and tapered terracotta/glazed pot
  m.lathe([[0.1, 0], [0.14, 0.01], [0.15, 0.032], [0.13, 0.032]], potMat, { sides: 14 });
  m.lathe([[0.095, 0.015], [0.135, 0.21], [0.15, 0.22], [0.15, 0.255], [0.125, 0.255], [0.115, 0.22]], potMat, { sides: 16 });
  m.cyl(0.124, 0.02, M.soil(0x3a2c1e), { at: [0, 0.215, 0], sides: 12 });
  const leafMat = kind === 'plastic' ? M.gloss(0x3a8248, { rough: 0.22, wear: 0.05 }) : M.leaf(kind === 'rubber' ? 0x2a4e32 : 0x3e6a3c, { rough: 0.55 });
  if (kind === 'fern' || kind === 'plastic') {
    const n = kind === 'plastic' ? 10 : 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (kind === 'plastic' ? 0 : (r() - 0.5) * 0.35);
      const len = (kind === 'plastic' ? 0.32 : 0.26 + r() * 0.18) * (i % 2 ? 0.8 : 1);
      const rise = 0.2 + (i % 3) * 0.08;
      const bw = kind === 'plastic' ? 0.055 : 0.045;
      m.surface(
        4,
        5,
        (u, v) => {
          const t = v;
          const s = (u - 0.5) * 2;
          const width = bw * Math.sin(t * Math.PI) * (kind === 'fern' ? 0.7 + 0.3 * Math.sin(t * 28) : 1);
          const dist = t * len;
          const y = 0.23 + rise * Math.sin(t * Math.PI * 0.78) - 0.08 * t * t;
          const lx = dist;
          const lz = s * width;
          return [Math.cos(a) * lx - Math.sin(a) * lz, y, Math.sin(a) * lx + Math.cos(a) * lz];
        },
        leafMat,
        { leaf: true, sway: kind === 'plastic' ? undefined : (_u, v) => v * 0.14 }
      );
    }
    if (kind === 'plastic') {
      // Patch's little paper care tag wired to a plastic leaf
      const tag = once('plastic_plant_tag', 160, 96, (g, pw, ph, rnd) => {
        paper(g, pw, ph, rnd, '#ddd5be', 0.3);
        lines(g, 'WATERED\nTUESDAY.\nLOOKING\nVERY WELL.', 10, 22, pw - 20, 16, '#23201c', { font: FONT.type, leading: 1.2 });
      });
      m.box(0.085, 0.052, 0.002, M.paper(0xd8d0b8), { at: [0.16, 0.32, 0.04], rot: [0, 22, -12], bevel: 0 });
      m.print(tag, 0.082, 0.05, { at: [0.16, 0.32, 0.042], rot: [0, 22, -12] });
    }
  } else {
    // Woody stem + broad curved leaves (ficus or rubber plant)
    const h = kind === 'ficus' ? 0.78 : 0.56;
    m.tube([[0, 0.22, 0], [0.02, 0.42, -0.01], [-0.01, h, 0.02]], 0.016, M.wood(0x523b26), { sides: 7 });
    const leaves = kind === 'ficus' ? 18 : 11;
    for (let i = 0; i < leaves; i++) {
      const t = 0.32 + (i / leaves) * 0.68;
      const a = i * 2.39996 + r() * 0.3;
      const y0 = 0.22 + t * (h - 0.22);
      const len = kind === 'rubber' ? 0.21 : 0.13 + r() * 0.06;
      const wid = kind === 'rubber' ? 0.075 : 0.048;
      m.surface(
        3,
        4,
        (u, v) => {
          const s = (u - 0.5) * 2;
          const dist = 0.02 + v * len;
          const w2 = wid * Math.sin(v * Math.PI);
          const arch = 0.04 * Math.sin(v * Math.PI) - v * 0.03 + s * s * 0.012;
          return [Math.cos(a) * dist - Math.sin(a) * s * w2, y0 + arch, Math.sin(a) * dist + Math.cos(a) * s * w2];
        },
        leafMat,
        { leaf: true, sway: (_u, v) => v * 0.1 }
      );
    }
  }
});

/** Framed wall picture; `scene: 'group'` is the First Watch group photo with Alban Crane scratched out */
export const pictureFrame = craft(
  (m, w: number = 0.48, h: number = 0.36, scene: 'landscape' | 'ship' | 'sea' | 'cats' | 'group' = 'landscape', wood: number = 0x5c3e24, scratched: boolean = true) => {
    const frame = M.wood(wood, { rough: 0.48, wear: 0.4 });
    const ref = once(`pic_${scene}_${scratched ? 1 : 0}`, 320, Math.round((320 * h) / w), (g, pw, ph, rnd) => {
      // Matte mount
      g.fillStyle = '#ddd6c2';
      g.fillRect(0, 0, pw, ph);
      const p = 18;
      const iw = pw - p * 2;
      const ih = ph - p * 2;
      g.save();
      g.beginPath();
      g.rect(p, p, iw, ih);
      g.clip();
      g.translate(p, p);
      if (scene === 'landscape') {
        const sky = g.createLinearGradient(0, 0, 0, ih * 0.65);
        sky.addColorStop(0, '#5a7f96');
        sky.addColorStop(1, '#d9b583');
        g.fillStyle = sky;
        g.fillRect(0, 0, iw, ih);
        g.fillStyle = '#5f6f58';
        g.beginPath();
        g.moveTo(0, ih * 0.68);
        g.lineTo(iw * 0.32, ih * 0.42);
        g.lineTo(iw * 0.62, ih * 0.64);
        g.lineTo(iw * 0.85, ih * 0.46);
        g.lineTo(iw, ih * 0.66);
        g.lineTo(iw, ih);
        g.lineTo(0, ih);
        g.fill();
        g.fillStyle = '#3f523a';
        g.fillRect(0, ih * 0.72, iw, ih * 0.28);
      } else if (scene === 'ship') {
        g.fillStyle = '#18212b';
        g.fillRect(0, 0, iw, ih);
        for (let i = 0; i < 40; i++) {
          g.fillStyle = `rgba(255,245,220,${0.3 + rnd() * 0.6})`;
          g.fillRect(rnd() * iw, rnd() * ih, 2, 2);
        }
        g.fillStyle = '#b49c74';
        g.fillRect(iw * 0.16, ih * 0.46, iw * 0.68, ih * 0.1);
        g.fillStyle = '#d9b25f';
        g.beginPath();
        g.ellipse(iw * 0.52, ih * 0.51, iw * 0.08, ih * 0.24, 0, 0, Math.PI * 2);
        g.strokeStyle = '#d9b25f';
        g.lineWidth = 6;
        g.stroke();
        text(g, 'USV AEGIS-IX', iw / 2, ih - 10, 14, '#d9cfba', { font: FONT.sign, align: 'center' });
      } else if (scene === 'sea') {
        g.fillStyle = '#73919c';
        g.fillRect(0, 0, iw, ih * 0.56);
        g.fillStyle = '#2d4f5e';
        g.fillRect(0, ih * 0.56, iw, ih * 0.44);
        g.fillStyle = '#e6c88a';
        g.beginPath();
        g.arc(iw * 0.72, ih * 0.34, 22, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(240,224,186,0.5)';
        g.lineWidth = 3;
        for (let i = 0; i < 5; i++) {
          g.beginPath();
          g.moveTo(iw * 0.58 + i * 4, ih * 0.62 + i * 10);
          g.lineTo(iw * 0.86 - i * 4, ih * 0.62 + i * 10);
          g.stroke();
        }
      } else if (scene === 'cats') {
        g.fillStyle = '#c8ba9c';
        g.fillRect(0, 0, iw, ih);
        for (const [cx, col] of [[iw * 0.35, '#3b332c'], [iw * 0.65, '#a86934']] as const) {
          g.fillStyle = col;
          g.beginPath();
          g.ellipse(cx, ih * 0.66, 28, 38, 0, 0, Math.PI * 2);
          g.arc(cx, ih * 0.38, 22, 0, Math.PI * 2);
          g.fill();
          g.beginPath();
          g.moveTo(cx - 18, ih * 0.24);
          g.lineTo(cx - 10, ih * 0.14);
          g.lineTo(cx - 2, ih * 0.24);
          g.moveTo(cx + 2, ih * 0.24);
          g.lineTo(cx + 10, ih * 0.14);
          g.lineTo(cx + 18, ih * 0.24);
          g.fill();
        }
      } else {
        // First Watch group photograph: warm sepia snapshot, 8 crew smiling, Crane on the far right scratched out
        g.fillStyle = '#c8b899';
        g.fillRect(0, 0, iw, ih);
        g.fillStyle = '#8b7b63';
        g.fillRect(0, ih * 0.52, iw, ih * 0.48);
        const shirts = ['#42525c', '#7a3f32', '#5b6b4a', '#b0863a', '#445e66', '#6b475a', '#4f6270', '#606366'];
        const skins = ['#c89e7c', '#9c6e4e', '#d6b090', '#7e553b', '#d4ae8c', '#b58462', '#cca280', '#c4b8a6'];
        for (let i = 0; i < 8; i++) {
          const x = iw * (0.1 + i * 0.114);
          const tall = i === 4 ? 0.64 : i === 7 ? 0.46 : 0.48 + (i % 2) * 0.04;
          const headY = ih * tall;
          const rad = i === 4 ? 9 : 13;
          g.fillStyle = shirts[i];
          g.fillRect(x - 14, headY + rad, 28, ih - headY);
          g.fillStyle = skins[i];
          g.beginPath();
          g.arc(x, headY, rad, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#2d231c';
          g.beginPath();
          g.arc(x, headY - 3, rad + 1, Math.PI, Math.PI * 2);
          g.fill();
        }
        // Scratch Alban Crane's face out on the far right
        if (scratched) {
          const sx = iw * (0.1 + 7 * 0.114);
          const sy = ih * 0.46;
          g.strokeStyle = '#efe8d6';
          g.lineWidth = 3.2;
          for (let k = 0; k < 14; k++) {
            g.beginPath();
            g.moveTo(sx - 15 + rnd() * 6, sy - 16 + k * 2.6);
            g.lineTo(sx + 15 - rnd() * 6, sy - 14 + (13 - k) * 2.5);
            g.stroke();
          }
        }
        text(g, 'FIRST WATCH, YEAR 12', iw / 2, ih - 8, 13, '#33291e', { font: FONT.serif, align: 'center' });
      }
      g.restore();
      scuff(g, pw, ph, rnd, 0.1);
    });
    const f = 0.032;
    for (const s of [-1, 1]) m.box(f, h, 0.024, frame, { at: [s * (w / 2 - f / 2), -h / 2, 0.012], bevel: 0.005 });
    for (const s of [-1, 1]) m.box(w - f * 2, f, 0.024, frame, { at: [0, s * (h / 2 - f / 2) - f / 2, 0.012], bevel: 0.005 });
    m.box(w - f * 2, h - f * 2, 0.008, M.paper(0xcbc4b2), { at: [0, -h / 2 + f, 0.006], bevel: 0 });
    m.print(ref, w - f * 2, h - f * 2, { at: [0, 0, 0.014] });
  }
);

/** Wall clock in four designs: ship's round, wooden pendulum, enamel kitchen, or brass sunburst */
export const wallClock = craft((m, kind: 'round' | 'pendulum' | 'kitchen' | 'sunburst' = 'round', hour: number = 9, min: number = 42, color: number = 0x5f4228) => {
  const dial = once(`clock_dial_${kind}_${hour}_${min}`, 220, 220, (g, pw, ph) => {
    const cx = pw / 2;
    const cy = ph / 2;
    const r = pw * 0.45;
    g.fillStyle = kind === 'kitchen' ? '#e5dec8' : '#dfd6be';
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#332c24';
    g.lineWidth = 4;
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      g.lineWidth = i % 3 === 0 ? 4 : 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (r * 0.78), cy + Math.sin(a) * (r * 0.78));
      g.lineTo(cx + Math.cos(a) * (r * 0.92), cy + Math.sin(a) * (r * 0.92));
      g.stroke();
      if (i % 3 === 0) text(g, String(i === 0 ? 12 : i), cx + Math.cos(a) * (r * 0.62), cy + Math.sin(a) * (r * 0.62) + 7, 22, '#28231d', { font: FONT.serif, align: 'center' });
    }
    const ha = (((hour % 12) + min / 60) / 12) * Math.PI * 2 - Math.PI / 2;
    const ma = (min / 60) * Math.PI * 2 - Math.PI / 2;
    g.strokeStyle = '#1d1a16';
    g.lineCap = 'round';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(ha) * (r * 0.48), cy + Math.sin(ha) * (r * 0.48));
    g.stroke();
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(ma) * (r * 0.72), cy + Math.sin(ma) * (r * 0.72));
    g.stroke();
    g.fillStyle = '#a23828';
    g.beginPath();
    g.arc(cx, cy, 6, 0, Math.PI * 2);
    g.fill();
  });
  if (kind === 'round') {
    m.cyl(0.18, 0.055, M.paint(color), { at: [0, 0, 0.028], rot: [90, 0, 0], sides: 20, bevel: 0.01 });
    m.print(dial, 0.31, 0.31, { at: [0, 0, 0.057] });
  } else if (kind === 'kitchen') {
    m.box(0.26, 0.26, 0.06, M.paint(color, { rough: 0.3 }), { at: [0, -0.13, 0.03], bevel: 0.024 });
    m.print(dial, 0.21, 0.21, { at: [0, 0, 0.062] });
  } else if (kind === 'pendulum') {
    const wood = M.wood(color);
    m.box(0.28, 0.62, 0.11, wood, { at: [0, -0.44, 0.055], bevel: 0.01 });
    m.box(0.32, 0.045, 0.13, wood, { at: [0, 0.16, 0.06], bevel: 0.008 });
    m.box(0.16, 0.28, 0.014, M.cast(0x1e1a16), { at: [0, -0.38, 0.105], bevel: 0 });
    m.cyl(0.005, 0.22, BRASS, { at: [0, -0.34, 0.11], sides: 6 });
    m.cyl(0.038, 0.012, BRASS, { at: [0, -0.34, 0.112], rot: [90, 0, 0], sides: 14 });
    m.print(dial, 0.22, 0.22, { at: [0, 0.02, 0.112] });
  } else {
    // Brass sunburst
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 360;
      const len = i % 2 ? 0.24 : 0.3;
      m.box(0.014, len, 0.012, BRASS, { at: [0, 0, 0.02], rot: [0, 0, a], mid: true, bevel: 0.003 });
    }
    m.cyl(0.11, 0.045, BRASS, { at: [0, 0, 0.028], rot: [90, 0, 0], sides: 18 });
    m.print(dial, 0.19, 0.19, { at: [0, 0, 0.052] });
  }
});

/** Tabletop bakelite/walnut radio with woven speaker cloth, warm illuminated tuning dial and aerial */
export const vintageRadio = craft((m, wood: number = 0x5c3920, lit: boolean = true) => {
  const casing = timber(wood, { rough: 0.36, wear: 0.45 });
  const dialRef = once(`radio_dial_${lit ? 1 : 0}`, 220, 80, (g, pw, ph) => {
    g.fillStyle = lit ? '#6e491d' : '#1b1d1c';
    g.fillRect(0, 0, pw, ph);
    g.strokeStyle = lit ? '#f6d288' : '#7a7568';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(14, ph * 0.52);
    g.lineTo(pw - 14, ph * 0.52);
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const x = 18 + (i / 11) * (pw - 36);
      g.beginPath();
      g.moveTo(x, ph * 0.4);
      g.lineTo(x, ph * 0.62);
      g.stroke();
    }
    text(g, 'SOLARIS   BAND   EARTH', pw / 2, 26, 13, lit ? '#ffe6a8' : '#857e6e', { font: FONT.sign, align: 'center' });
    g.strokeStyle = '#d4422a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(pw * 0.64, 10);
    g.lineTo(pw * 0.64, ph - 10);
    g.stroke();
  });
  m.box(0.38, 0.23, 0.19, casing, { at: [0, 0.015, 0], bevel: 0.022 });
  for (const x of [-0.14, 0.14]) for (const z of [-0.06, 0.06]) m.cyl(0.016, 0.016, M.rubber(0x202224), { at: [x, 0, z], sides: 8 });
  // Speaker cloth grille on left
  m.box(0.18, 0.15, 0.01, M.cloth(0xa59678, { rough: 0.9 }), { at: [-0.07, 0.055, 0.092], bevel: 0.002 });
  for (let i = 0; i < 4; i++) m.box(0.18, 0.006, 0.012, BRASS, { at: [-0.07, 0.07 + i * 0.036, 0.095], bevel: 0 });
  // Tuning dial & knobs on right
  m.print(dialRef, 0.13, 0.05, { at: [0.095, 0.165, 0.097], glow: lit ? 1.0 : 0, glowMode: 'steady' });
  for (const x of [0.06, 0.13]) {
    m.cyl(0.018, 0.018, M.plastic(0x25221e), { at: [x, 0.085, 0.098], rot: [90, 0, 0], sides: 12 });
    m.cyl(0.01, 0.02, BRASS, { at: [x, 0.085, 0.099], rot: [90, 0, 0], sides: 10 });
  }
  // Telescoping aerial
  m.tube([[0.15, 0.24, -0.05], [0.22, 0.56, -0.07]], 0.0035, chrome(), { sides: 6 });
  if (lit) m.light([0.09, 0.17, 0.18], 0xffbe68, 0.4, 1.8);
});

/** Record player turntable with vinyl LP, tonearm and optional open dust cover */
export const recordPlayer = craft((m, wood: number = 0x5c3c22, lidOpen: boolean = true) => {
  const plinth = M.wood(wood, { rough: 0.44, wear: 0.4 });
  const steel = chrome();
  m.box(0.46, 0.09, 0.37, plinth, { at: [0, 0.012, 0], bevel: 0.008 });
  for (const x of [-0.19, 0.19]) for (const z of [-0.14, 0.14]) m.cyl(0.018, 0.014, M.rubber(0x1c1e20), { at: [x, 0, z], sides: 8 });
  // Brushed top plate
  m.box(0.42, 0.012, 0.33, M.steel(0x888d90), { at: [0, 0.096, 0], bevel: 0.002 });
  // Platter and 12-inch vinyl LP with amber centre label
  m.cyl(0.155, 0.014, steel, { at: [-0.04, 0.106, 0], sides: 24 });
  m.cyl(0.15, 0.004, M.gloss(0x16181b, { rough: 0.18 }), { at: [-0.04, 0.12, 0], sides: 24 });
  m.cyl(0.05, 0.005, M.paper(0xc48b3b), { at: [-0.04, 0.121, 0], sides: 16 });
  m.cyl(0.004, 0.018, steel, { at: [-0.04, 0.12, 0], sides: 8 });
  // S-shaped tonearm and counterweight
  m.cyl(0.022, 0.036, steel, { at: [0.16, 0.104, -0.1], sides: 12 });
  m.tube([[0.16, 0.135, -0.14], [0.16, 0.135, -0.04], [0.13, 0.132, 0.04], [0.06, 0.126, 0.08]], 0.004, steel, { sides: 6 });
  m.box(0.018, 0.012, 0.034, M.plastic(0x26282a), { at: [0.06, 0.122, 0.085], rot: [0, 32, 0], bevel: 0.002 });
  // Speed dial & pitch knobs
  m.cyl(0.012, 0.016, steel, { at: [0.16, 0.106, 0.1], sides: 10 });
  m.cyl(0.01, 0.014, steel, { at: [0.12, 0.106, 0.11], sides: 10 });
  // Hinged perspex dust cover
  const lid = new Model();
  lid.box(0.45, 0.06, 0.36, M.glass(0x9ab0b8, 0.24), { at: [0, 0, 0.18], bevel: 0.005 });
  m.add(lid, { at: [0, 0.1, -0.18], rot: [lidOpen ? -58 : 0, 0, 0] });
});

/** Stack of vinyl LP sleeves with colourful printed spines */
export const vinylStack = craft((m, count: number = 12, seed: number = 1) => {
  const r = dice(seed);
  const colours = [0x8b3a2e, 0x3b5c73, 0xc29238, 0x4f6b4b, 0x6b4560, 0xc2b596, 0x2b3036, 0x9b5a34];
  let x = -(count * 0.008) / 2;
  for (let i = 0; i < count; i++) {
    const lean = i === count - 1 ? 14 : (r() - 0.5) * 4;
    m.box(0.007, 0.315, 0.315, M.paper(pick(r, colours)), { at: [x, 0, (r() - 0.5) * 0.015], rot: [0, 0, lean], bevel: 0 });
    x += 0.0085;
  }
});

/** Retro CRT television set on splayed legs with rabbit-ear aerials and glowing test card when `on` */
export const televisionSet = craft((m, wood: number = 0x5c3c24, on: boolean = true) => {
  const cab = M.wood(wood, { rough: 0.45, wear: 0.45 });
  const screenRef = once(`tv_screen_${on ? 1 : 0}`, 256, 192, (g, pw, ph, rnd) => {
    if (!on) {
      g.fillStyle = '#242b2e';
      g.fillRect(0, 0, pw, ph);
      return;
    }
    const bars = ['#c6c2b4', '#c9b442', '#4c9ba2', '#528e54', '#8f4d7a', '#a84236', '#3c5488'];
    bars.forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect((i * pw) / bars.length, 0, pw / bars.length + 1, ph * 0.72);
    });
    g.fillStyle = '#24282b';
    g.fillRect(0, ph * 0.72, pw, ph * 0.28);
    g.strokeStyle = '#e8e2d0';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(pw / 2, ph * 0.42, 42, 0, Math.PI * 2);
    g.stroke();
    text(g, 'AEGIS CH 1  STANDBY', pw / 2, ph - 18, 15, '#d9d2be', { font: FONT.type, align: 'center' });
    scuff(g, pw, ph, rnd, 0.12);
  });
  // Splayed wooden legs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      m.cyl(0.016, 0.26, cab, { at: [sx * 0.26, 0, sz * 0.14], rot: [sz * 8, 0, -sx * 10], sides: 8 });
      m.cyl(0.015, 0.03, BRASS, { at: [sx * 0.28, 0, sz * 0.155], sides: 8 });
    }
  }
  // Cabinet body & rear cathode bulge
  m.box(0.68, 0.48, 0.34, cab, { at: [0, 0.24, 0], bevel: 0.018 });
  m.box(0.36, 0.32, 0.14, M.plastic(0x2d3033), { at: [-0.04, 0.32, -0.22], bevel: 0.02 });
  // Screen bezel & screen
  m.box(0.46, 0.36, 0.03, M.plastic(0xb4ae9e), { at: [-0.07, 0.3, 0.165], bevel: 0.016 });
  m.print(screenRef, 0.41, 0.31, { at: [-0.07, 0.48, 0.184], glow: on ? 0.95 : 0, glowMode: 'screen' });
  // Right control strip: rotary VHF/UHF knobs and speaker slats
  m.box(0.12, 0.36, 0.02, M.plastic(0x282b2e), { at: [0.24, 0.3, 0.165], bevel: 0.004 });
  for (const y of [0.58, 0.5]) m.cyl(0.022, 0.024, chrome(), { at: [0.24, y, 0.175], rot: [90, 0, 0], sides: 12 });
  for (let i = 0; i < 6; i++) m.box(0.09, 0.008, 0.01, BRASS, { at: [0.24, 0.33 + i * 0.022, 0.176], bevel: 0 });
  // Rabbit-ear aerials
  m.cyl(0.028, 0.02, M.plastic(0x222528), { at: [0, 0.72, 0.02], sides: 10 });
  for (const s of [-1, 1]) m.tube([[0, 0.735, 0.02], [s * 0.28, 1.06, -0.02]], 0.004, chrome(), { sides: 6 });
  if (on) m.light([-0.07, 0.48, 0.32], 0x9ec6cc, 0.65, 2.8, [0, 0, 1]);
  m.solid(0.68, 0.74, 0.42);
});

/** Painted wooden toy box with Pim's sticker lettering and wooden blocks / plush peeking out when open */
export const toyBox = craft((m, color: number = 0x5c7588, open: boolean = true, seed: number = 1) => {
  const r = dice(seed);
  const paint = M.paint(color, { rough: 0.45, wear: 0.55 });
  const trim = M.wood(0x8c683e);
  const w = 0.84;
  const h = 0.46;
  const d = 0.46;
  // Open chest carcass
  carcass(m, w, h - 0.04, d, paint, { at: [0, 0.04, 0], t: 0.026 });
  m.box(w, h - 0.04, 0.026, paint, { at: [0, 0.04, d / 2 - 0.013], bevel: 0.006 });
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [-d / 2 + 0.08, d / 2 - 0.08]) m.ball(0.026, trim, { at: [x, 0.024, z], sides: 8 });
  // Stickers on the front spelling PIM + a tiny yellow robot sticker
  const frontRef = once('toybox_pim', 256, 96, (g, pw, ph, rnd) => {
    text(g, 'P  I  M', pw / 2, 62, 46, '#e2b846', { font: FONT.marker, align: 'center' });
    g.fillStyle = '#d44c34';
    g.beginPath();
    g.arc(38, 48, 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5da46a';
    g.fillRect(pw - 52, 34, 24, 24);
    scuff(g, pw, ph, rnd, 0.15);
  });
  m.print(frontRef, 0.52, 0.19, { at: [0, 0.25, d / 2 + 0.004] });
  if (open) {
    // Colourful wooden blocks, toy wheel and plush head peeking above the rim
    const blocks = [0xb84030, 0x3b6f94, 0xc89a30, 0x4d7e52];
    for (let i = 0; i < 6; i++) {
      m.box(0.075, 0.075, 0.075, M.paint(blocks[i % 4]), { at: [-0.26 + i * 0.095 + (r() - 0.5) * 0.03, 0.34 + (i % 2) * 0.06, (r() - 0.5) * 0.16], rot: [r() * 30, r() * 80, r() * 20], bevel: 0.008 });
    }
    // Toy ball and rocket fin sticking out
    m.ball(0.085, M.gloss(0x9e3b2e), { at: [0.22, 0.42, 0.04], sides: 10 });
    m.cyl(0.045, 0.22, M.paint(0xc49538), { at: [-0.12, 0.36, -0.02], rot: [18, 0, -24], sides: 10 });
  }
  // Hinged lid
  const lid = new Model();
  lid.box(w + 0.03, 0.034, d + 0.03, trim, { at: [0, 0, d / 2], bevel: 0.008 });
  m.add(lid, { at: [0, h, -d / 2], rot: [open ? -72 : 0, 0, 0] });
  m.solid(w, h + 0.04, d);
});

export const roomSamples = (): Samples => ({
  'wash basin': washBasin(0xc8c6bc, true),
  'wall basin': washBasin(0xbdc8c0, false),
  'mirror cabinet': mirrorCabinet(0.56, 0xc5c3b6, true),
  'shower stall': showerStall(0x9aa89e, 0xb8a888, 0.35),
  'toilet cubicle': toiletCubicle(0x7b887e, true, false),
  'bath towel': bathTowel(0x5c7580, 0xc5bca8, false),
  'towels folded': bathTowel(0x8a5242, 0xc8c0aa, true),
  'toothbrush mug': toothbrushMug(0x738e86, 3),
  'bathroom queue': bathroomQueue(14),
  'washing machine': washingMachine(0xbbb8aa, 'washer', true),
  'tumble dryer': washingMachine(0xa8b2ae, 'dryer', false),
  'cabin door': cabinDoor({ name: 'R. STRAND', number: '01', color: 0x3b5362, mat: true, sign: 'NEXT MOVE: Nf6' }),
  'cabin door ajar': cabinDoor({ name: 'PIM', number: '04', color: 0x8a5a3a, open: 28, wreath: true }),
  'lit window': litWindow(1.6, 1.35, 0xb5ae9a, 0x8b4a3a, true, 1),
  'house plant fern': housePlant('fern', 0x9b5336, 1),
  'house plant ficus': housePlant('ficus', 0x5c756c, 2),
  'plastic plant': housePlant('plastic', 0xb08a42, 3),
  'group photo': pictureFrame(0.56, 0.4, 'group', 0x5c3e24, true),
  'picture ship': pictureFrame(0.5, 0.36, 'ship', 0x3a2c20),
  'clock pendulum': wallClock('pendulum', 10, 12, 0x5c3c22),
  'clock sunburst': wallClock('sunburst', 3, 25),
  'vintage radio': vintageRadio(0x5c3920, true),
  'record player': recordPlayer(0x5c3c22, true),
  'vinyl stack': vinylStack(12, 2),
  'television set': televisionSet(0x5c3c24, true),
  'toy box': toyBox(0x5c7588, true, 1),
});
