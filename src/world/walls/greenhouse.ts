import * as THREE from 'three';
import type { Samples } from '../props/library';
import { M, type Matter } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import type { Stage, WallBay } from '../stage/stage';
import type { Steps } from '../steps';
import {
  type Bay, type Joint, type LampState, PROFILE, type Rect, archHole, around, bars, bulb, bush, cableRun, cover, cutThrough, dealer, fielded, fill, front, isClear, joints, lampState, leaves, lying, minus, moulding, nowAndThen, pane,
  rectHole, rowOf, scar, slab, snap, spread, streaks, studs, survey, valve, wallPipe, wreck,
} from './kit';
import { greenBoard, greenCondensation, greenDial, greenDuskView, greenHiveArt, greenSign } from './greenhousePrints';

/**
 * Greenhouse: Victorian riveted cast-iron conservatory and hydroponic farm walls for Three Domes and Hydroponics.
 * Riveted green iron columns with arches, dusk-lit arched glasshouse windows, condensation streaks, cedar trellis,
 * brick or stone footings with ledges of terracotta pots, copper water pipes and brass taps, brass misters,
 * horticultural grow lamps, and trailing ivy everywhere.
 */

export interface GreenhousePaint {
  iron: number;
  foot: number;
  stone: number;
  wood: number;
  pipe: number;
  pot: number;
  brick: boolean;
}

export const GREENHOUSE_PALETTES: GreenhousePaint[] = [
  { iron: 0x264438, foot: 0x6c3e30, stone: 0x8c8370, wood: 0x5c422c, pipe: 0x9c623a, pot: 0x8e4a30, brick: true },
  { iron: 0x325046, foot: 0x6b685a, stone: 0x948c78, wood: 0x6a5038, pipe: 0x527a6c, pot: 0x86442c, brick: false },
  { iron: 0x203830, foot: 0x5b362b, stone: 0x76746a, wood: 0x4c6248, pipe: 0x888d88, pot: 0x7c462e, brick: true },
];

const D = 0.26;
const FOOT = 0.94;
const GROUND = 4.5;
const UPPER = 4.86;
const STOREY = 3.65;
const DUSK = 0xffbd72;
const GROW_GLOW = 0xe8a6d8;

const BRICK = joints('green-brick', 10, 16, { px: [512, 320], width: 3.2, tone: 0.12, mortar: 'rgba(32,26,22,0.8)' });
const ASHLAR = joints('green-stone', 5, 8, { px: [512, 320], width: 3.6, tone: 0.1, mortar: 'rgba(34,36,30,0.78)' });

const ironOf = (p: GreenhousePaint): Matter => M.paint(p.iron, { metal: 0.38, rough: 0.44, wear: 0.48 });
const footOf = (p: GreenhousePaint): Matter => M.stone(p.foot, { rough: 0.84, wear: 0.65 });
const sillOf = (p: GreenhousePaint): Matter => M.stone(p.stone, { rough: 0.78, wear: 0.55 });
const woodOf = (p: GreenhousePaint): Matter => M.wood(p.wood, { rough: 0.62, wear: 0.58 });
const pipeOf = (p: GreenhousePaint): Matter => M.polished(p.pipe, { rough: 0.38, wear: 0.4 });
const potOf = (p: GreenhousePaint): Matter => M.stone(p.pot, { rough: 0.72, wear: 0.5 });
const brass = M.polished(0xb48a40, { rough: 0.3, wear: 0.35 });
const glassPane = M.glass(0x6e8c82, 0.16);

interface Gap {
  x: number;
  y: number;
  w: number;
  h: number;
  arch?: number;
}

// ================================================================== lush ivy, terracotta pots, brick footings

/** Simple, lush 3-tone trailing ivy creeping along a wall path (zero external plant imports needed) */
function ivyDrape(m: Model, x0: number, y0: number, x1: number, y1: number, z: number, count: number, seed: number, flower?: number): void {
  const pts: V3[] = [];
  const leafSpots: Array<{ at: V3; to: V3; size: number }> = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = x0 + (x1 - x0) * t + Math.sin(t * 9 + seed) * 0.1;
    const y = y0 + (y1 - y0) * t + Math.cos(t * 7 + seed * 1.7) * 0.08;
    const zz = z + 0.014 + Math.abs(Math.sin(t * 5 + seed)) * 0.028;
    pts.push([x, y, zz]);
    for (let k = 0; k < 7; k++) {
      const side = (k % 2 ? 1 : -1) * (0.04 + m.random() * 0.16);
      leafSpots.push({
        at: [x + side, y + (m.random() - 0.5) * 0.2, zz + 0.012 + m.random() * 0.05],
        to: [side * 2.4 + (m.random() - 0.5) * 0.6, -0.45 - m.random() * 0.55, 0.52 + m.random() * 0.35],
        size: 0.085 + m.random() * 0.085,
      });
    }
  }
  m.tube(pts, 0.009, M.wood(0x3a2e1e), { sides: 4, segments: Math.max(4, count) });
  leaves(m, leafSpots.filter((_, i) => i % 3 === 0), M.leaf(0x1f3d1c), 0.14);
  leaves(m, leafSpots.filter((_, i) => i % 3 === 1), M.leaf(0x325826), 0.14);
  leaves(m, leafSpots.filter((_, i) => i % 3 === 2), M.leaf(0x4a7032), 0.14);
  if (flower !== undefined) {
    leaves(m, leafSpots.filter((_, i) => i % 8 === 2).map((q) => ({ ...q, size: q.size * 0.56 })), M.leaf(flower), 0.14);
  }
}

/** Terracotta pot with rim and leafy plant perched on a sill or shelf */
function pottedPlant(m: Model, x: number, y: number, z: number, scale: number, p: GreenhousePaint, seed: number, flower?: number): void {
  const r0 = 0.065 * scale;
  const r1 = 0.095 * scale;
  const ph = 0.18 * scale;
  m.lathe([[0, 0], [r0, 0], [r1 * 0.92, ph * 0.82], [r1, ph * 0.84], [r1, ph], [r1 * 0.88, ph], [r1 * 0.84, ph * 0.85], [0, ph * 0.85]], potOf(p), { at: [x, y, z], sides: 10 });
  bush(m, 0.28 * scale, 0.34 * scale, 0.22 * scale, [x, y + ph * 0.82, z], Math.round(14 * scale + (seed % 5)), [0x385e2a, 0x466d32, 0x2c4e24][seed % 3], flower);
}

/** Brick or stone footing up to FOOT height with weathered sandstone sill ledge, plus iron framework above */
function conservatoryFace(m: Model, w: number, h: number, p: GreenhousePaint, gaps: Gap[], opts: { footing?: boolean; fullBrick?: boolean; rivets?: boolean } = {}): void {
  const cut = gaps.map((g): Rect => ({ x0: g.x - g.w / 2 - 0.03, x1: g.x + g.w / 2 + 0.03, y0: g.y, y1: g.y + g.h + 0.03 }));
  const holes = gaps.map((g) => (g.arch ? archHole(g.x, g.y, g.w, g.h, g.arch) : rectHole(g.x, g.y, g.w, g.h)));
  const field = opts.fullBrick ? footOf(p) : ironOf(p);
  front(m, w, h, D, holes, field);
  if (opts.fullBrick) {
    cover(m, p.brick ? BRICK : ASHLAR, [2.2, 1.3], minus({ x0: -w / 2, x1: w / 2, y0: 0, y1: h }, cut), D);
    slab(m, w, 0.2, 0.045, sillOf(p), [0, 0, D], { bevel: 0.01 });
  }
  const fy = opts.footing === false ? 0 : Math.min(FOOT, h * 0.45);
  if (fy > 0.25 && !opts.fullBrick) {
    for (const r of minus({ x0: -w / 2, x1: w / 2, y0: 0, y1: fy }, cut)) {
      const rw = r.x1 - r.x0;
      const x = (r.x0 + r.x1) / 2;
      slab(m, rw, r.y1 - r.y0, 0.055, footOf(p), [x, r.y0, D], { bevel: 0.01 });
      cover(m, p.brick ? BRICK : ASHLAR, [2.2, 1.3], [r], D + 0.055);
      if (r.y1 > fy - 0.02) moulding(m, rw, PROFILE.sill(0.095, 0.14), sillOf(p), [x, fy - 0.02, D], { caps: true });
    }
  }
  // Riveted cast-iron upper transoms & rivet lines on all full-height conservatory bays
  if (opts.rivets !== false && h > 3.2) {
    slab(m, w, 0.22, 0.045, ironOf(p), [0, h - 0.22, D], { bevel: 0.008 });
    studs(m, rowOf([-w / 2 + 0.18, h - 0.11, D + 0.047], [w / 2 - 0.18, h - 0.11, D + 0.047], Math.max(4, Math.round(w / 0.34))), 0.015, ironOf(p), 5);
  }
}

/** Riveted green cast-iron arch surround over an arched conservatory opening */
function ironArch(m: Model, g: Gap, p: GreenhousePaint, z = D): void {
  const ir = ironOf(p);
  const rise = g.arch!;
  const band = 0.11;
  const inner = archHole(g.x, g.y, g.w, g.h, rise, 10).slice(2);
  const outer = archHole(g.x, g.y, g.w + band * 2, g.h + band, rise + band * 0.9, 10).slice(2);
  m.plate([...outer, ...inner.reverse()], 0.042, ir, { at: [0, 0, z], bevel: 0.008 });
  // Rivets spaced round the arch + cast-iron spandrel rings in the upper corners
  const pts: V3[] = [];
  for (let i = 1; i < inner.length - 1; i += 2) {
    pts.push([(inner[i][0] + outer[i][0]) / 2, (inner[i][1] + outer[i][1]) / 2, z + 0.044]);
  }
  studs(m, pts, 0.014, ir, 5);
  if (g.w > 1.3) {
    for (const s of [-1, 1]) {
      const rx = g.x + s * (g.w * 0.44);
      const ry = g.y + g.h - 0.16;
      m.lathe([[0.09, 0], [0.13, 0], [0.13, 0.03], [0.09, 0.03]], ir, { at: [rx, ry, z], rot: [90, 0, 0], sides: 12 });
    }
  }
}

/** Dusk-lit conservatory glass pane with green iron muntins and condensation streaks */
function conservatoryGlass(m: Model, g: Gap, p: GreenhousePaint, viewIdx: number, cols: number, rows: number, lightPower = 1.0): void {
  const ir = ironOf(p);
  m.print(greenDuskView[viewIdx % greenDuskView.length], g.w, g.h, { at: [g.x, g.y + g.h / 2, 0.016], glow: 0.84, glowMode: 'steady' });
  // Slender cast-iron glazing bars
  for (let i = 1; i < cols; i++) {
    const mx = g.x - g.w / 2 + (i * g.w) / cols;
    const archDrop = g.arch ? g.arch * Math.pow((mx - g.x) / (g.w / 2), 2) * 0.8 : 0;
    slab(m, 0.026, g.h - archDrop - 0.04, 0.032, ir, [mx, g.y + 0.02, 0.14], { bevel: 0.004 });
  }
  for (let i = 1; i < rows; i++) {
    const my = g.y + (i * (g.h - (g.arch ?? 0) * 0.55)) / rows;
    slab(m, g.w - 0.04, 0.026, 0.032, ir, [g.x, my, 0.14], { bevel: 0.004 });
  }
  pane(m, g.w, g.h - (g.arch ?? 0) * 0.4, glassPane, [g.x, g.y, 0.17]);
  m.print(greenCondensation, g.w * 0.96, (g.h - (g.arch ?? 0) * 0.35) * 0.96, { at: [g.x, g.y + (g.h - (g.arch ?? 0) * 0.35) * 0.5, 0.176] });
  if (lightPower > 0) m.light([g.x, g.y + g.h * 0.52, D + 0.65], DUSK, 1.05 * lightPower, 6.2);
}

/** Suspended enamelled horticultural grow lamp hood, projecting 0.32 m */
export const growLamp = prop((m, state: LampState, p: GreenhousePaint, pink: boolean = false) => {
  const ir = ironOf(p);
  slab(m, 0.14, 0.16, 0.03, ir, [0, 0, 0], { bevel: 0.006 });
  m.tube([[0, 0.08, 0.02], [0, 0.2, 0.16], [0, 0.18, 0.32], [0, 0.08, 0.32]], 0.012, ir, { corner: 0.03, sides: 6 });
  // Wide enamelled trough reflector shade
  m.box(0.76, 0.09, 0.24, ir, { at: [0, 0.02, 0.32], bevel: 0.018 });
  m.box(0.68, 0.024, 0.16, bulb(pink ? GROW_GLOW : 0xffd690, 2.8, state), { at: [0, 0.0, 0.32], bevel: 0.006 });
  if (state !== 'dark') m.light([0, -0.18, 0.42], pink ? 0xeaa4dc : DUSK, state === 'faulty' ? 0.95 : 1.9, 6.8, [0, -0.85, 0.35]);
});

// ================================================================== 14 main band modules

type GreenMod = (w: number, h: number, p: GreenhousePaint, v: number) => Model;

/** 1. Big arched conservatory window with warm dusk light behind, condensation streaks, pots & ivy */
export const greenArchWindow: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(2.2, w - 0.64);
  const gh = Math.min(2.96, h - FOOT - 0.42);
  const g: Gap = { x: 0, y: FOOT + 0.08, w: gw, h: gh, arch: gw * 0.44 };
  conservatoryFace(m, w, h, p, [g]);
  ironArch(m, g, p);
  conservatoryGlass(m, g, p, v, 3, 4, 1.1);
  // Terracotta pots sitting on the sandstone footing sill + trailing ivy on one side
  for (const [ox, sc] of [[-gw * 0.34, 0.95], [gw * 0.32, 0.82]]) {
    pottedPlant(m, ox, FOOT + 0.075, D + 0.09, sc, p, v + Math.round(ox * 10), v % 3 === 0 ? 0xc85842 : undefined);
  }
  const s = v % 2 ? 1 : -1;
  ivyDrape(m, s * (gw / 2 + 0.06), FOOT + 0.15, s * (gw * 0.15), FOOT + gh + 0.06, D + 0.04, 7, v + 1);
});

/** 2. Twin narrow arched glasshouse windows with riveted mullion and Bashir's enemy-named plant labels */
export const greenTwinArch: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(0.96, w * 0.31);
  const gh = Math.min(2.75, h - FOOT - 0.5);
  const gs: Gap[] = [-1, 1].map((s) => ({ x: s * w * 0.24, y: FOOT + 0.08, w: gw, h: gh, arch: gw / 2 }));
  conservatoryFace(m, w, h, p, gs);
  gs.forEach((g, i) => {
    ironArch(m, g, p);
    conservatoryGlass(m, g, p, v + i, 2, 3, i === 0 ? 0.9 : 0);
  });
  m.print(greenSign[1 + (v % 2)], 0.38, 0.22, { at: [0, FOOT + 0.95, D + 0.008] });
  pottedPlant(m, 0, FOOT + 0.075, D + 0.09, 0.85, p, v + 3, 0xd4a438);
});

/** 3. Cedar Lattice Trellis & Climbing Ivy Wall over brick/stone footing */
export const greenTrellis: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  conservatoryFace(m, w, h, p, [], { fullBrick: v % 2 === 1 });
  const lath = woodOf(p);
  const tw = Math.min(2.5, w - 0.48);
  const y0 = FOOT + 0.12;
  const y1 = Math.min(h - 0.34, 4.0);
  bars(m, spread(-tw / 2, tw / 2, Math.max(5, Math.round(tw / 0.32))), y0, y1, D + 0.045, 0.028, lath);
  for (let y = y0 + 0.28; y < y1; y += 0.32) slab(m, tw + 0.04, 0.028, 0.024, lath, [0, y, D + 0.05], { bevel: 0.004 });
  // Dense climbing ivy & blossoms
  ivyDrape(m, -tw * 0.35, y0, -tw * 0.12, y1 - 0.1, D + 0.07, 8, v + 2, 0xc86078);
  ivyDrape(m, tw * 0.32, y0, tw * 0.06, y1 - 0.25, D + 0.07, 8, v + 7);
  ivyDrape(m, -tw * 0.08, y0, tw * 0.24, y0 + (y1 - y0) * 0.65, D + 0.07, 6, v + 11, 0xd8b246);
  // Brick planter trough at the foot
  slab(m, tw + 0.12, 0.38, 0.26, footOf(p), [0, 0, D + 0.055], { bevel: 0.015 });
  m.box(tw, 0.05, 0.22, M.soil(0x281c12), { at: [0, 0.35, D + 0.18], bevel: 0 });
});

/** 4. Tiered Potting Ledges & Terracotta Collection with Bashir's handwritten plant sign */
export const greenPotLedge: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  conservatoryFace(m, w, h, p, [], { fullBrick: true });
  const ir = ironOf(p);
  const wd = woodOf(p);
  const sw = Math.min(2.4, w - 0.56);
  // Two cedar staging shelves on green iron scroll brackets
  for (const [row, sy] of [FOOT + 0.24, FOOT + 1.18].entries()) {
    slab(m, sw, 0.045, 0.26, wd, [0, sy, D], { bevel: 0.008 });
    for (const bx of [-sw * 0.38, 0, sw * 0.38]) {
      m.plate([[0, 0], [0.24, 0], [0.04, -0.22], [0, -0.22]], 0.032, ir, { at: [bx + 0.016, sy, D], rot: [0, -90, 0] });
    }
    const n = row === 0 ? 5 : 4;
    spread(-sw * 0.4, sw * 0.4, n).forEach((px, k) => {
      const sc = 0.72 + ((k * 7 + row * 3 + v) % 4) * 0.14;
      pottedPlant(m, px, sy + 0.045, D + 0.13, sc, p, k + row * 5 + v, (k + row) % 3 === 0 ? [0xc44838, 0xd4a438, 0xc2708a][(k + v) % 3] : undefined);
    });
  }
  // Copper mist line above top shelf + Bashir's label
  wallPipe(m, [[-sw / 2, FOOT + 2.25], [sw / 2, FOOT + 2.25]], 0.018, pipeOf(p), 0.12, { clip: ir, z: D });
  m.print(greenSign[v % 2 ? 1 : 5], 0.44, 0.26, { at: [0, FOOT + 2.58, D + 0.008] });
});

/** 5. Copper Irrigation Manifold, Brass Bib-Taps, Stone Trough & Coiled Garden Hose */
export const greenWaterTap: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  conservatoryFace(m, w, h, p, [], { fullBrick: true });
  const ir = ironOf(p);
  const cu = pipeOf(p);
  // Horizontal copper header + upper distribution loop + two risers + brass valve wheel + hygrometer
  wallPipe(m, [[-w / 2, 1.35], [w / 2, 1.35]], 0.032, cu, 0.065, { clip: ir, z: D, every: 1.3 });
  wallPipe(m, [[-w / 2, h - 0.68], [w / 2, h - 0.68]], 0.026, cu, 0.065, { clip: ir, z: D, every: 1.3 });
  wallPipe(m, [[-w * 0.26, 0.9], [-w * 0.26, h - 0.68]], 0.026, cu, 0.065, { clip: ir, z: D, every: 1.3 });
  valve(m, 0.1, M.paint(0x8c3022, { wear: 0.5 }), [-w * 0.26, 1.85, D + 0.07]);
  m.lathe([[0, 0], [0.11, 0], [0.115, 0.02], [0.1, 0.05], [0, 0.05]], brass, { at: [w * 0.18, 2.55, D], rot: [90, 0, 0], sides: 14 });
  m.print(greenDial, 0.19, 0.19, { at: [w * 0.18, 2.55, D + 0.054] });
  ivyDrape(m, -w * 0.42, h - 0.35, w * 0.35, h - 1.45, D + 0.04, 7, v + 8);
  // Twin brass bib-taps over a mossy stone catch trough
  const tx = -w * 0.14;
  slab(m, 1.05, 0.34, 0.34, sillOf(p), [tx, 0.32, D], { bevel: 0.02 });
  slab(m, 0.88, 0.04, 0.22, M.gloss(0x28403c, { rough: 0.08 }), [tx, 0.63, D + 0.06], { bevel: 0 });
  for (const s of [-0.24, 0.24]) {
    m.tube([[tx + s, 1.35, D + 0.065], [tx + s, 1.04, D + 0.065], [tx + s, 1.04, D + 0.19], [tx + s, 0.96, D + 0.2]], 0.014, brass, { corner: 0.025, sides: 6 });
    m.box(0.06, 0.016, 0.016, brass, { at: [tx + s, 1.09, D + 0.14], bevel: 0.003 });
  }
  // Coiled green garden hose hung on a cast-iron wall saddle on the right
  const hx = w * 0.28;
  slab(m, 0.24, 0.18, 0.12, ir, [hx, 1.56, D], { bevel: 0.02 });
  for (let loop = 0; loop < 3; loop++) {
    const r = 0.21 + loop * 0.026;
    const pts: V3[] = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      return [hx + Math.cos(a) * r, 1.38 + Math.sin(a) * (r * 1.15), D + 0.07 + loop * 0.022];
    });
    m.tube(pts, 0.014, M.rubber(0x2d5434, { wear: 0.6 }), { closed: true, sides: 5, segments: 14 });
  }
  m.print(streaks, 0.9, 1.3, { at: [tx, 1.0, D + 0.006] });
  void v;
});

/** 6. Hydroponic Vertical Grow Rack with 3 lush leafy tiers & glowing horticultural grow-lamp bars */
export const greenGrowRack: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(2.2, w - 0.64);
  const gh = Math.min(2.6, h - FOOT - 0.55);
  const gy = FOOT + 0.12;
  conservatoryFace(m, w, h, p, [{ x: 0, y: gy, w: gw, h: gh }]);
  const ir = ironOf(p);
  const st = M.steel(0x889290, { wear: 0.4 });
  pane(m, gw, gh, M.paint(0x1f3028, { wear: 0.4 }), [0, gy, 0.018]);
  const pink = v % 2 === 0;
  const lampCol = pink ? GROW_GLOW : 0xffdf9a;
  for (let row = 0; row < 3; row++) {
    const ry = gy + 0.12 + row * 0.78;
    // Stainless hydroponic trough
    m.box(gw - 0.08, 0.11, 0.24, st, { at: [0, ry, 0.15], bevel: 0.01 });
    // Lush hydroponic greens & small red tomatoes
    bush(m, gw - 0.2, 0.26, 0.22, [0, ry + 0.1, 0.16], 28, [0x3b662c, 0x4b7432, 0x2f5824][row], row === 1 ? 0xc23824 : undefined);
    // Overhead horticultural LED grow bar under the shelf above
    const ly = ry + 0.62;
    slab(m, gw - 0.18, 0.04, 0.09, ir, [0, ly, 0.08], { bevel: 0.006 });
    slab(m, gw - 0.24, 0.022, 0.055, M.glow(lampCol, 2.2), [0, ly - 0.012, 0.1], { bevel: 0 });
  }
  // Vertical copper nutrient feed tube
  wallPipe(m, [[gw / 2 - 0.08, gy], [gw / 2 - 0.08, gy + gh]], 0.016, pipeOf(p), 0.2, { clip: ir });
  m.light([0, gy + gh * 0.5, D + 0.55], pink ? 0xeaa2dc : DUSK, 1.35, 5.5);
});

/** 7. Humidifier & Brass Mister Spray Arch with copper arc manifold, nozzles, ferns & hygrometer */
export const greenMisterBay: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(2.0, w - 0.72);
  const gh = Math.min(2.85, h - FOOT - 0.45);
  const g: Gap = { x: 0, y: FOOT + 0.08, w: gw, h: gh, arch: gw * 0.45 };
  conservatoryFace(m, w, h, p, [g]);
  ironArch(m, g, p);
  conservatoryGlass(m, g, p, v + 1, 2, 3, 0.9);
  const cu = pipeOf(p);
  // Curved copper misting arch mounted proud of the glass with 7 brass spray nozzles
  const archPts: V3[] = Array.from({ length: 13 }, (_, i) => {
    const a = -Math.PI * 0.46 + (i / 12) * Math.PI * 0.92;
    return [Math.sin(a) * (gw * 0.44), g.y + gh - g.arch! + Math.cos(a) * (g.arch! * 0.88), D + 0.08];
  });
  m.tube(archPts, 0.016, cu, { sides: 6, segments: 14 });
  for (let i = 1; i < archPts.length - 1; i += 2) {
    const [nx, ny, nz] = archPts[i];
    m.cyl(0.014, 0.045, brass, { at: [nx, ny - 0.03, nz], sides: 6 });
  }
  // Lush fern bed spilling along the damp sill + brass hygrometer dial
  bush(m, gw - 0.2, 0.36, 0.26, [0, FOOT + 0.075, D + 0.11], 36, 0x2e5826);
  if (w > 2.6) {
    const dx = gw / 2 + 0.22;
    m.lathe([[0, 0], [0.11, 0], [0.115, 0.02], [0.1, 0.05], [0, 0.05]], brass, { at: [dx, FOOT + 1.2, D], rot: [90, 0, 0], sides: 16 });
    m.print(greenDial, 0.19, 0.19, { at: [dx, FOOT + 1.2, D + 0.054] });
    m.print(greenSign[3], 0.36, 0.21, { at: [dx, FOOT + 0.82, D + 0.008] });
  }
});

/** 8. Gardener's Potting-Shed / Conservatory Door with warm amber glass, Bashir's sign & green gumboots */
export const greenShedDoor: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const dw = 1.24;
  const g: Gap = { x: -0.14, y: 0, w: dw, h: Math.min(2.96, h - 0.65), arch: dw * 0.42 };
  conservatoryFace(m, w, h, p, [g]);
  ironArch(m, g, p);
  const ir = ironOf(p);
  const wd = woodOf(p);
  const lw = dw - 0.14;
  // Half-glazed timber & green-iron door leaf
  slab(m, lw, 2.24, 0.06, ir, [g.x, 0.005, 0.04], { bevel: 0.008 });
  fielded(m, lw - 0.22, 0.86, wd, [g.x, 0.14, 0.1], { rim: 0.04, rise: 0.018 });
  pane(m, lw - 0.24, 0.96, M.glow(DUSK, 0.85), [g.x, 1.14, 0.104]);
  for (const x of [g.x - lw * 0.16, g.x + lw * 0.16]) slab(m, 0.024, 0.98, 0.025, ir, [x, 1.13, 0.105], { bevel: 0.004 });
  for (const y of [1.44, 1.78]) slab(m, lw - 0.2, 0.024, 0.025, ir, [g.x, y, 0.105], { bevel: 0.004 });
  m.ball(0.03, brass, { at: [g.x + lw * 0.38, 1.04, 0.14], sides: 10 });
  // Arched dusk fanlight above door (radial spokes neatly contained inside the arch)
  const fh = g.h - 2.3;
  if (fh > 0.16) {
    m.plate(archHole(g.x, 2.3, lw, fh, Math.min(g.arch!, fh)), 0.012, M.glow(DUSK, 1.0), { at: [0, 0, 0.04], bevel: 0 });
    for (const deg of [-44, 0, 44]) {
      const a = (deg * Math.PI) / 180;
      const len = fh * (deg === 0 ? 0.96 : 0.78);
      m.tube([[g.x, 2.3, 0.065], [g.x + Math.sin(a) * len, 2.3 + Math.cos(a) * len, 0.065]], 0.011, ir, { sides: 5 });
    }
  }
  // Bashir's shed sign & green rubber gumboots sitting beside the step
  if (w > 2.4) {
    const bx = g.x + dw / 2 + 0.42;
    m.print(greenSign[0], 0.44, 0.26, { at: [bx, 1.56, D + 0.008] });
    for (const k of [-0.08, 0.08]) m.tube([[bx + k, 0.34, D + 0.14], [bx + k, 0.08, D + 0.14], [bx + k, 0.05, D + 0.26]], 0.055, M.rubber(0x2f542c), { corner: 0.045, sides: 8 });
  }
  ivyDrape(m, g.x - dw * 0.56, 2.1, g.x + dw * 0.54, g.h + 0.08, D + 0.045, 7, v + 4);
  m.light([g.x, 2.3, D + 0.55], DUSK, 1.0, 5.2);
});

/** 9. Allotment Tool Board & Brass Watering Can hung on cedar boarding */
export const greenToolBoard: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  conservatoryFace(m, w, h, p, []);
  const wd = woodOf(p);
  const st = M.steel(0x7c8280, { wear: 0.6 });
  const bw = Math.min(2.2, w - 0.65);
  slab(m, bw, 1.65, 0.045, wd, [0, FOOT + 0.28, D], { bevel: 0.01 });
  // Brass watering can hung on the left peg
  const wx = -bw * 0.3;
  const wy = FOOT + 1.05;
  m.cyl(0.11, 0.24, brass, { at: [wx, wy, D + 0.15], sides: 12 });
  m.tube([[wx + 0.09, wy + 0.04, D + 0.15], [wx + 0.3, wy + 0.24, D + 0.15]], 0.016, brass, { sides: 6 });
  m.lathe([[0.016, 0], [0.046, 0.04], [0, 0.044]], brass, { at: [wx + 0.31, wy + 0.25, D + 0.15], rot: [0, 0, -45], sides: 10 });
  m.tube([[wx - 0.1, wy + 0.05, D + 0.15], [wx - 0.17, wy + 0.16, D + 0.15], [wx - 0.04, wy + 0.27, D + 0.15]], 0.01, brass, { corner: 0.03, sides: 5 });
  // Garden fork & spade hanging beside it
  for (const [k, tx] of [0.04, 0.32].entries()) {
    const px = bw * tx;
    m.cyl(0.016, 0.96, M.wood(0x886a46), { at: [px, FOOT + 0.72, D + 0.075], sides: 7 });
    m.cyl(0.014, 0.14, M.wood(0x886a46), lying(0.14, [px, FOOT + 1.68, D + 0.075]));
    if (k === 0) {
      slab(m, 0.18, 0.03, 0.025, st, [px, FOOT + 0.7, D + 0.06], { bevel: 0.004 });
      bars(m, spread(px - 0.075, px + 0.075, 4), FOOT + 0.44, FOOT + 0.71, D + 0.075, 0.012, st);
    } else {
      slab(m, 0.18, 0.24, 0.018, st, [px, FOOT + 0.48, D + 0.068], { bevel: 0.006 });
    }
  }
  // Planting board above/beside & terracotta pots along the sill
  m.print(greenBoard[v % 2], 0.9, 0.68, { at: [-bw * 0.05, FOOT + 2.36, D + 0.008] });
  pottedPlant(m, -bw * 0.34, FOOT + 0.075, D + 0.09, 0.85, p, v + 5);
  pottedPlant(m, bw * 0.32, FOOT + 0.075, D + 0.09, 0.95, p, v + 9, 0xd4a438);
});

/** 10. Brick Espalier Fruit Wall: symmetrical trained fruit tree along tension wires with small red tomatoes/apples */
export const greenEspalier: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  conservatoryFace(m, w, h, p, [], { fullBrick: true });
  const tw = Math.min(2.4, w - 0.56);
  const bark = M.wood(0x4a3420, { rough: 0.8 });
  // Horizontal stainless tension wires + central trained trunk & 4 pairs of lush espalier fruiting tiers
  m.tube([[0, 0.25, D + 0.05], [0, 3.85, D + 0.05]], 0.034, bark, { r2: 0.014, sides: 6 });
  const leafSpots: Array<{ at: V3; to: V3; size: number }> = [];
  const fruitSpots: V3[] = [];
  for (let tier = 0; tier < 4; tier++) {
    const ty = 1.05 + tier * 0.84;
    if (ty > h - 0.5) break;
    m.tube([[-tw / 2, ty, D + 0.045], [tw / 2, ty, D + 0.045]], 0.004, M.steel(0x8a908e), { sides: 4 });
    const span = tw * (0.48 - tier * 0.035);
    m.tube([[-span, ty + 0.05, D + 0.055], [0, ty - 0.04, D + 0.055], [span, ty + 0.05, D + 0.055]], 0.015, bark, { corner: 0.06, sides: 5 });
    for (let x = -span; x <= span; x += 0.15) {
      for (let k = 0; k < 3; k++) {
        leafSpots.push({ at: [x + (m.random() - 0.5) * 0.14, ty + (m.random() - 0.5) * 0.24, D + 0.065 + m.random() * 0.05], to: [(m.random() - 0.5), -0.35, 0.72], size: 0.1 + m.random() * 0.075 });
      }
      if (Math.abs(x) > 0.22 && Math.round(x * 10 + tier + v) % 3 === 0) fruitSpots.push([x, ty - 0.05, D + 0.095]);
    }
  }
  leaves(m, leafSpots.filter((_, i) => i % 3 === 0), M.leaf(0x21421d), 0.12);
  leaves(m, leafSpots.filter((_, i) => i % 3 === 1), M.leaf(0x355c28), 0.12);
  leaves(m, leafSpots.filter((_, i) => i % 3 === 2), M.leaf(0x4b7232), 0.12);
  for (const fp of fruitSpots.slice(0, 14)) m.ball(0.036, M.gloss(v % 2 ? 0xb43222 : 0xc98a2c, { rough: 0.25 }), { at: fp, sides: 5 });
  // Base earth bed
  slab(m, tw, 0.3, 0.24, sillOf(p), [0, 0, D], { bevel: 0.012 });
  m.box(tw - 0.1, 0.05, 0.2, M.soil(0x281c12), { at: [0, 0.28, D + 0.12], bevel: 0 });
});

/** 11. Ventilating Glasshouse Louvres & Cast-Iron Crank Gear */
export const greenLouvreGlass: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(1.9, w - 0.78);
  const gh = Math.min(2.4, h - FOOT - 0.65);
  const gy = FOOT + 0.16;
  conservatoryFace(m, w, h, p, [{ x: 0, y: gy, w: gw, h: gh }]);
  const ir = ironOf(p);
  m.print(greenDuskView[(v + 2) % greenDuskView.length], gw, gh, { at: [0, gy + gh / 2, 0.02], glow: 0.78, glowMode: 'steady' });
  // Angled glass louvre blades + cast-iron linkage rod & brass crank wheel
  const blades = 9;
  for (let i = 0; i < blades; i++) {
    const by = gy + 0.12 + (i / blades) * (gh - 0.18);
    m.box(gw - 0.08, 0.016, 0.14, glassPane, { at: [0, by, 0.14], rot: [28, 0, 0], bevel: 0 });
    slab(m, gw - 0.08, 0.016, 0.018, ir, [0, by - 0.025, 0.19], { bevel: 0 });
  }
  const rx = gw / 2 + 0.14;
  m.cyl(0.016, gh + 0.3, ir, { at: [rx, FOOT + 0.15, D + 0.06], sides: 7 });
  valve(m, 0.1, brass, [rx, FOOT + 0.36, D + 0.04]);
  ivyDrape(m, -gw / 2 - 0.06, FOOT + 0.2, -gw * 0.2, gy + gh, D + 0.04, 6, v + 6);
  m.light([0, gy + gh * 0.5, D + 0.55], DUSK, 0.9, 5.2);
});

/** 12. Pollinator Beehives & Allotment Notice Alcove (children-painted bee boxes!) */
export const greenBeeNiche: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(1.9, w - 0.72);
  const gh = Math.min(2.15, h - FOOT - 0.75);
  const g: Gap = { x: 0, y: FOOT + 0.08, w: gw, h: gh, arch: gw * 0.35 };
  conservatoryFace(m, w, h, p, [g]);
  ironArch(m, g, p);
  pane(m, gw, gh, woodOf(p), [0, g.y, 0.018]);
  // Two children-painted beehive boxes resting on the stone sill inside the alcove
  for (const [k, bx] of [-gw * 0.24, gw * 0.24].entries()) {
    m.box(0.48, 0.38, 0.26, M.wood(k === 0 ? 0xc0a45a : 0x769498), { at: [bx, g.y, 0.16], bevel: 0.012 });
    m.box(0.54, 0.05, 0.3, M.stone(0x4c4844), { at: [bx, g.y + 0.38, 0.16], bevel: 0.01 });
    m.print(greenHiveArt[k], 0.44, 0.34, { at: [bx, g.y + 0.19, 0.294] });
  }
  // Allotment notice board above the bee boxes
  m.print(greenBoard[(v + 1) % 2], 1.1, 0.82, { at: [0, g.y + 1.08, 0.028] });
  m.print(greenSign[4], 0.42, 0.24, { at: [0, FOOT - 0.42, D + 0.062] });
});

/** 13. Cast-Iron Blind Arch & Mossy Wall Fountain Trickle Basin */
export const greenFountainBay: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(1.5, w - 0.9);
  const gh = Math.min(2.7, h - FOOT - 0.5);
  const g: Gap = { x: 0, y: FOOT + 0.08, w: gw, h: gh, arch: gw / 2 };
  conservatoryFace(m, w, h, p, [g]);
  ironArch(m, g, p);
  pane(m, gw, gh, footOf(p), [0, g.y, 0.018]);
  cover(m, ASHLAR, [2.2, 1.3], [{ x0: -gw / 2, x1: gw / 2, y0: g.y, y1: g.y + gh - g.arch! * 0.3 }], 0.02);
  // Brass leaf rosette spout + curved stone basin catching water + ferns tucked round
  m.lathe([[0, 0], [0.14, 0], [0.15, 0.02], [0.11, 0.045], [0, 0.05]], brass, { at: [0, g.y + 0.95, 0.02], rot: [90, 0, 0], sides: 14 });
  m.tube([[0, g.y + 0.95, 0.05], [0, g.y + 0.95, 0.18], [0, g.y + 0.88, 0.22]], 0.018, brass, { corner: 0.03, sides: 7 });
  m.lathe([[0, 0], [0.22, 0], [0.36, 0.16], [0.38, 0.26], [0.33, 0.26], [0.26, 0.12], [0, 0.1]], sillOf(p), { at: [0, g.y, 0.18], sides: 16 });
  m.lathe([[0, 0], [0.31, 0]], M.gloss(0x284e4a, { rough: 0.06 }), { at: [0, g.y + 0.21, 0.18], sides: 14 });
  bush(m, 0.45, 0.34, 0.24, [-gw * 0.34, g.y, 0.16], 18, 0x2c5424);
  bush(m, 0.45, 0.34, 0.24, [gw * 0.34, g.y, 0.16], 18, 0x3b662c);
  m.print(streaks, 0.7, 1.1, { at: [0, g.y + 0.65, 0.026] });
  void v;
});

/** 14. Half-Wild Overgrown Conservatory Window with hanging wrought-iron fern basket */
export const greenOvergrownWindow: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(2.1, w - 0.66);
  const gh = Math.min(2.9, h - FOOT - 0.45);
  const g: Gap = { x: 0, y: FOOT + 0.08, w: gw, h: gh, arch: gw * 0.44 };
  conservatoryFace(m, w, h, p, [g]);
  ironArch(m, g, p);
  conservatoryGlass(m, g, p, v + 3, 3, 4, 1.0);
  // Thick ivy cascading from top arch down both sides
  ivyDrape(m, -gw * 0.48, FOOT + 0.25, -gw * 0.05, FOOT + gh + 0.05, D + 0.05, 8, v + 3, 0xd8a840);
  ivyDrape(m, gw * 0.48, FOOT + 0.55, gw * 0.1, FOOT + gh + 0.02, D + 0.05, 7, v + 9);
  // Hanging ceramic basket suspended from a wrought-iron hook at the arch crown
  const ir = ironOf(p);
  const by = FOOT + gh - 0.62;
  m.tube([[0, FOOT + gh - 0.04, D + 0.02], [0, FOOT + gh - 0.04, D + 0.26], [0, by + 0.28, D + 0.26]], 0.01, ir, { corner: 0.03, sides: 5 });
  m.lathe([[0, 0], [0.09, 0.02], [0.17, 0.14], [0.18, 0.18], [0.15, 0.18], [0, 0.14]], potOf(p), { at: [0, by, D + 0.26], sides: 12 });
  bush(m, 0.46, 0.34, 0.36, [0, by + 0.12, D + 0.26], 24, 0x3b662c, 0xc85848);
});

const MAIN_MODULES = [
  { it: greenArchWindow, weight: 2.2 },
  { it: greenTwinArch, weight: 1.5, when: (b: Bay) => b.w > 2.4 },
  { it: greenTrellis, weight: 1.4 },
  { it: greenPotLedge, weight: 1.2, when: (b: Bay) => b.w > 2.3 },
  { it: greenWaterTap, weight: 1.0, when: (b: Bay) => b.w > 2.4 },
  { it: greenGrowRack, weight: 1.3, when: (b: Bay) => b.w > 2.4 },
  { it: greenMisterBay, weight: 1.1, when: (b: Bay) => b.w > 2.4 },
  { it: greenShedDoor, weight: 1.1, when: (b: Bay) => b.w > 2.3 },
  { it: greenToolBoard, weight: 0.9, when: (b: Bay) => b.w > 2.4 },
  { it: greenEspalier, weight: 1.0, when: (b: Bay) => b.w > 2.3 },
  { it: greenLouvreGlass, weight: 1.1, when: (b: Bay) => b.w > 2.4 },
  { it: greenBeeNiche, weight: 0.8, when: (b: Bay) => b.w > 2.4 },
  { it: greenFountainBay, weight: 0.85, when: (b: Bay) => b.w > 2.3 },
  { it: greenOvergrownWindow, weight: 1.4, when: (b: Bay) => b.w > 2.4 },
];

// ================================================================== upper band modules (STOREY high)

/** Upper 1: Wide sweeping arched conservatory clerestory window with warm dusk light behind */
export const greenUpperArch: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(2.35, w - 0.56);
  const gh = Math.min(2.65, h - 0.65);
  const g: Gap = { x: 0, y: 0.32, w: gw, h: gh, arch: gw * 0.42 };
  conservatoryFace(m, w, h, p, [g], { footing: false });
  ironArch(m, g, p);
  conservatoryGlass(m, g, p, v, 3, 3, 0.9);
});

/** Upper 2: Upper cedar trellis with cascading ivy draping over the iron cornice */
export const greenUpperTrellis: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  conservatoryFace(m, w, h, p, [], { footing: false });
  const lath = woodOf(p);
  const tw = Math.min(2.4, w - 0.52);
  bars(m, spread(-tw / 2, tw / 2, 7), 0.25, h - 0.3, D + 0.045, 0.026, lath);
  for (let y = 0.55; y < h - 0.3; y += 0.42) slab(m, tw, 0.026, 0.022, lath, [0, y, D + 0.05], { bevel: 0.004 });
  ivyDrape(m, -tw * 0.34, 0.1, -tw * 0.05, h - 0.4, D + 0.07, 7, v + 5);
  ivyDrape(m, tw * 0.3, 0.15, tw * 0.12, h - 0.55, D + 0.07, 6, v + 12, 0xc85848);
});

/** Upper 3: Overhead copper irrigation & brass mister header with hanging grow lamp */
export const greenUpperMisters: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(2.2, w - 0.6);
  const gh = Math.min(1.65, h - 1.2);
  const g: Gap = { x: 0, y: 0.45, w: gw, h: gh };
  conservatoryFace(m, w, h, p, [g], { footing: false });
  conservatoryGlass(m, g, p, v + 1, 4, 2, 0.7);
  wallPipe(m, [[-w / 2, h - 0.65], [w / 2, h - 0.65]], 0.036, pipeOf(p), 0.12, { clip: ironOf(p), z: D, every: 1.4 });
  for (const nx of spread(-w * 0.36, w * 0.36, 5)) m.cyl(0.015, 0.05, brass, { at: [nx, h - 0.72, D + 0.12], sides: 6 });
});

/** Upper 4: Roof-vent glass louvres with dusk glow */
export const greenUpperLouvre: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(2.2, w - 0.6);
  const gh = Math.min(1.9, h - 0.95);
  const gy = (h - gh) / 2;
  conservatoryFace(m, w, h, p, [{ x: 0, y: gy, w: gw, h: gh }], { footing: false });
  m.print(greenDuskView[(v + 2) % greenDuskView.length], gw, gh, { at: [0, gy + gh / 2, 0.02], glow: 0.74, glowMode: 'steady' });
  for (let i = 0; i < 6; i++) {
    const by = gy + 0.16 + (i / 6) * (gh - 0.24);
    m.box(gw - 0.08, 0.016, 0.14, glassPane, { at: [0, by, 0.14], rot: [28, 0, 0], bevel: 0 });
    slab(m, gw - 0.08, 0.016, 0.018, ironOf(p), [0, by - 0.025, 0.19], { bevel: 0 });
  }
});

/** Upper 5: Multi-pane Victorian conservatory grid window */
export const greenUpperGrid: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(2.35, w - 0.56);
  const gh = Math.min(2.4, h - 0.75);
  const g: Gap = { x: 0, y: 0.36, w: gw, h: gh };
  conservatoryFace(m, w, h, p, [g], { footing: false });
  conservatoryGlass(m, g, p, v + 3, 4, 3, 0.75);
});

/** Upper 6: Arched window flanked by two hanging wrought-iron fern baskets */
export const greenUpperBaskets: GreenMod = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const gw = Math.min(1.6, w - 0.85);
  const gh = Math.min(2.4, h - 0.75);
  const g: Gap = { x: 0, y: 0.36, w: gw, h: gh, arch: gw / 2 };
  conservatoryFace(m, w, h, p, [g], { footing: false });
  ironArch(m, g, p);
  conservatoryGlass(m, g, p, v, 2, 3, 0.8);
  for (const s of [-1, 1]) {
    const bx = s * (gw / 2 + 0.22);
    m.tube([[bx, h - 0.45, D], [bx, h - 0.45, D + 0.28], [bx, h - 1.15, D + 0.28]], 0.011, ironOf(p), { corner: 0.03, sides: 5 });
    m.lathe([[0, 0], [0.09, 0.02], [0.16, 0.14], [0.17, 0.17], [0, 0.13]], potOf(p), { at: [bx, h - 1.32, D + 0.28], sides: 10 });
    bush(m, 0.42, 0.32, 0.32, [bx, h - 1.2, D + 0.28], 18, 0x3b662c, s > 0 ? 0xd4a438 : undefined);
  }
});

const UPPER_MODULES = [
  { it: greenUpperArch, weight: 2.2 },
  { it: greenUpperTrellis, weight: 1.4 },
  { it: greenUpperMisters, weight: 1.2, when: (b: Bay) => b.w > 2.3 },
  { it: greenUpperLouvre, weight: 1.1 },
  { it: greenUpperGrid, weight: 1.5 },
  { it: greenUpperBaskets, weight: 1.0, when: (b: Bay) => b.w > 2.5 },
];

// ================================================================== riveted iron columns, arches, bands

/** Riveted green cast-iron column with bolted plinth, flange rivets and curved iron capital spandrels */
export const greenColumn = prop((m, h: number, p: GreenhousePaint) => {
  const ir = ironOf(p);
  const d = D + 0.08;
  // Bolted stone & cast-iron footing pedestal
  slab(m, 0.4, 0.38, d + 0.04, sillOf(p), [0, 0, 0], { bevel: 0.016 });
  slab(m, 0.34, 0.14, d + 0.02, ir, [0, 0.38, 0], { bevel: 0.012 });
  // Riveted H-flange green iron shaft
  const sh = Math.max(0.3, h - 0.8);
  slab(m, 0.14, sh, d - 0.01, ir, [0, 0.52, 0], { bevel: 0.008 });
  slab(m, 0.28, sh, 0.036, ir, [0, 0.52, d - 0.036], { bevel: 0.008 });
  // Crisp twin rows of cast-iron rivets up the front flange
  const nRiv = Math.max(3, Math.round(sh / 0.42));
  for (const rx of [-0.085, 0.085]) studs(m, rowOf([rx, 0.72, d + 0.002], [rx, 0.52 + sh - 0.16, d + 0.002], nRiv), 0.015, ir, 5);
  // Moulded capital collar + twin curved cast-iron spandrel gusset brackets
  const capY = h - 0.3;
  slab(m, 0.38, 0.08, d + 0.04, ir, [0, capY, 0], { bevel: 0.01 });
  moulding(m, 0.42, PROFILE.cornice(0.22, 0.1), ir, [0, capY + 0.08, d - 0.01], { caps: true });
  for (const s of [-1, 1]) {
    m.plate([[0, 0], [s * 0.38, 0], [s * 0.38, -0.06], [s * 0.12, -0.24], [0, -0.44]], 0.035, ir, { at: [s * 0.12, capY + 0.04, d - 0.045], bevel: 0.006 });
  }
});

/** Accent riveted conservatory pier (every 4 to 6 bays) with vertical copper water riser & ivy */
export const greenPier = prop((m, h: number, p: GreenhousePaint) => {
  const ir = ironOf(p);
  const d = D + 0.13;
  slab(m, 0.52, 0.44, d + 0.04, sillOf(p), [0, 0, 0], { bevel: 0.02 });
  slab(m, 0.42, h - 0.74, d, ir, [0, 0.44, 0], { bevel: 0.014 });
  for (const rx of [-0.14, 0.14]) studs(m, rowOf([rx, 0.65, d + 0.002], [rx, h - 0.4, d + 0.002], Math.max(4, Math.round(h / 0.42))), 0.017, ir, 5);
  moulding(m, 0.54, PROFILE.cornice(0.3, 0.12), ir, [0, h - 0.3, d - 0.01], { caps: true });
  wallPipe(m, [[0.2, 0.44], [0.2, h - 0.25]], 0.026, pipeOf(p), d + 0.04, { clip: ir, every: 1.5 });
  ivyDrape(m, -0.18, 0.45, 0.12, Math.min(h - 0.6, 3.2), d + 0.02, 7, 13);
});

/** Turned fluted green cast-iron corner column for outside corners */
export const greenCorner = prop((m, h: number, r: number, p: GreenhousePaint) => {
  const ir = ironOf(p);
  m.lathe([[r + 0.1, 0], [r + 0.1, 0.4], [r + 0.04, 0.52], [r, 0.6], [r, h - 0.38], [r + 0.05, h - 0.28], [r + 0.12, h - 0.1], [r + 0.12, h]], ir, { sides: 16, crease: 30 });
  m.lathe([[r + 0.105, 0.02], [r + 0.115, 0.06], [r + 0.115, 0.36], [r + 0.105, 0.4]], sillOf(p), { sides: 16 });
  for (const y of [FOOT, h - 0.38]) if (y > 0.5 && y < h - 0.08) m.lathe([[r, 0], [r + 0.03, 0.01], [r + 0.03, 0.045], [r, 0.055]], brass, { at: [0, y, 0], sides: 16 });
});

/** Riveted iron spandrel beam & copper gutter between ground and upper tiers */
export const greenBeam = prop((m, w: number, h: number, p: GreenhousePaint) => {
  const ir = ironOf(p);
  slab(m, w, h, D + 0.02, ir, [0, 0, 0], { bevel: 0.008 });
  moulding(m, w, PROFILE.sill(h * 0.5, 0.16), ir, [0, h * 0.5, D + 0.02]);
  studs(m, rowOf([-w / 2 + 0.18, h * 0.28, D + 0.024], [w / 2 - 0.18, h * 0.28, D + 0.024], Math.max(4, Math.round(w / 0.32))), 0.014, ir, 5);
  wallPipe(m, [[-w / 2, h * 0.65], [w / 2, h * 0.65]], 0.022, pipeOf(p), D + 0.16);
});

/** Ceiling iron gutter cornice */
export const greenCrown = prop((m, w: number, h: number, p: GreenhousePaint) => {
  const ch = Math.min(0.55, h);
  const ir = ironOf(p);
  slab(m, w, ch, D + 0.03, ir, [0, 0, 0], { bevel: 0.008 });
  moulding(m, w, PROFILE.cornice(ch * 0.72, Math.min(0.36, ch * 0.72)), ir, [0, ch * 0.28, D + 0.03]);
});

/** High band above 9 m: cheap (~100 tris/bay), towering curved-rib iron conservatory glasshouse wall */
export const greenHigh = prop((m, w: number, h: number, p: GreenhousePaint, v: number) => {
  const ir = M.paint(new THREE.Color(p.iron).multiplyScalar(0.8).getHex(), { metal: 0.35, rough: 0.48, wear: 0.4 });
  const misty = M.paint(0x283e3c, { metal: 0.1, rough: 0.35, wear: 0.2 });
  const tiers = Math.max(1, Math.round(h / 4.8));
  const th = h / tiers;
  for (let i = 0; i < tiers; i++) {
    const y = i * th;
    fielded(m, w - 0.28, th - 0.26, misty, [0, y + 0.13, 0.02], { rim: 0.12, rise: 0.05 });
    moulding(m, w, PROFILE.strip(0.18, 0.16), ir, [0, y + th - 0.14, 0]);
  }
  if (v % 2 === 0) slab(m, 0.24, h, 0.24, ir, [-w / 2 + 0.12, 0, 0], { bevel: 0.018 });
});

/** Plain brick/iron wall (for around openings, slopes, narrow gaps) */
export const greenPlain = prop((m, w: number, h: number, p: GreenhousePaint, footing: boolean = true) => {
  conservatoryFace(m, w, h, p, [], { footing, fullBrick: footing && h < 3.6 });
  if (h > 2.0 && w > 1.0) ivyDrape(m, -w * 0.25, footing ? FOOT : 0.2, w * 0.2, h - 0.3, D + 0.03, 5, Math.round(w * 7));
});

/** Simplified iron-and-brick bulkhead over ponds/water */
export const greenOverPit = prop((m, w: number, h: number, p: GreenhousePaint) => {
  slab(m, w, h, 0.16, footOf(p), [0, 0, 0], { bevel: 0.01 });
  cover(m, ASHLAR, [2.2, 1.3], [{ x0: -w / 2, x1: w / 2, y0: 0, y1: h }], 0.16);
  slab(m, w, 0.12, 0.22, sillOf(p), [0, h - 0.12, 0], { bevel: 0.012 });
});

/** Low garden parapet under 3 m (critical for Three Domes hedge maze!): brick/stone wall, coping, pots & trailing ivy */
export const greenParapet = prop((m, w: number, h: number, p: GreenhousePaint, v: number = 0) => {
  const d = 0.15;
  slab(m, w, h - 0.12, d, footOf(p), [0, 0, 0], { bevel: 0.01 });
  cover(m, p.brick ? BRICK : ASHLAR, [2.2, 1.3], [{ x0: -w / 2, x1: w / 2, y0: 0, y1: h - 0.12 }], d);
  moulding(m, w, PROFILE.sill(0.14, d + 0.12), sillOf(p), [0, h - 0.14, 0]);
  if (w > 1.6) {
    ivyDrape(m, -w * 0.35, h - 0.1, w * 0.2, Math.max(0.2, h - 0.9), d + 0.03, 6, v + 3);
    if (v % 2 === 0) pottedPlant(m, w * 0.26, h - 0.02, d * 0.5, 0.85, p, v + 1, 0xc85842);
  }
});

/** Green iron & copper handrail following stairs beside planted hills */
export const greenStairRail = prop((m, w: number, slope: number, p: GreenhousePaint) => {
  const y = (x: number): number => 0.94 + slope / 2 + (x / w) * slope;
  m.tube([[-w / 2, y(-w / 2), D + 0.1], [w / 2, y(w / 2), D + 0.1]], 0.024, pipeOf(p));
  for (const x of [-w * 0.32, w * 0.32]) m.tube([[x, y(x) - 0.06, D], [x, y(x) - 0.06, D + 0.1], [x, y(x), D + 0.1]], 0.011, ironOf(p), { corner: 0.025, sides: 5 });
});

// ================================================================== the style

export interface GreenhouseOptions {
  /** Which bays to dress; default all */
  where?: (bay: WallBay) => boolean;
  /** Conservatory iron & brick palettes */
  palettes?: GreenhousePaint[];
  /** Min and max bays between suspended grow lamps */
  lamps?: [number, number];
}

/** Victorian riveted cast-iron conservatory wall style for Hydroponics and Three Domes */
export function* greenhouseWalls(stage: Stage, opts: GreenhouseOptions = {}): Steps {
  const rnd = stage.rnd;
  const palettes = opts.palettes ?? GREENHOUSE_PALETTES;
  const main = dealer(rnd, MAIN_MODULES, 6);
  const upper = dealer(rnd, UPPER_MODULES, 4);
  const lampNow = nowAndThen(rnd, ...(opts.lamps ?? [2, 4]));
  const accentNow = nowAndThen(rnd, 4, 6);

  for (const line of survey(stage, { where: opts.where })) {
    const pals: GreenhousePaint[] = [];
    let left = 0;
    let cur = palettes[Math.floor(rnd() * palettes.length)];
    for (const b of line.bays) {
      if (left-- <= 0 || b.right.kind === 'outer') {
        left = 5 + Math.floor(rnd() * 5);
        cur = palettes[Math.floor(rnd() * palettes.length)];
      }
      pals.push(cur);
    }

    const raise = (b: Bay, i: number): void => {
      const p = pals[i];
      const v = Math.floor(rnd() * 12);
      if (b.h < 3) {
        for (const r of around(b, 0, b.h)) fill(b, (w, q) => greenParapet(w, q, p, v), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
        return;
      }
      if (b.harm === 2) {
        wreck(b, rnd, Math.min(b.h, 8.4), { skin: ironOf(p), trim: sillOf(p), depth: D });
        if (b.h > 8.4) above(b, 8.4, p, v);
        return;
      }
      const two = b.h >= UPPER + 2.2;
      const g = two ? GROUND : Math.min(GROUND, b.h - 0.42);
      const plain = Math.abs(b.slope) > 0.3 || !b.footed;

      if (!b.footed) {
        for (const r of around(b, 0, g)) fill(b, (w, q) => greenOverPit(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
      } else if (isClear(b, 0, g) && !plain && b.w > 1.9 && g > 2.6) {
        const make = main(b);
        if (make) fill(b, (w, q) => make(w, q, p, v), 0, g);
        else fill(b, (w, q) => greenPlain(w, q, p, true), 0, g);
      } else {
        for (const r of around(b, 0, g)) fill(b, (w, q) => greenPlain(w, q, p, r.y0 < 0.1), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
        if (plain && b.footed && isClear(b, 0, g)) b.spot.put(greenStairRail(snap(b.w), snap(Math.abs(b.slope), 0.1) * Math.sign(-b.slope), p), 0, 0, 0, { solid: false });
      }
      if (b.harm === 1) scar(b, rnd, g, D, ironOf(p));

      // Suspended horticultural grow lamp along upper beam (uneven rhythm, warm sodium & occasional soft pink LED)
      if (b.footed && b.harm < 2 && isClear(b, g - 0.7, g) && lampNow()) {
        b.spot.put(growLamp(lampState(rnd, b.harm ? 0.45 : 0.14, 0.12), p, v % 3 === 0), 0, D + 0.02, 0, { y: g - 0.38, solid: false });
      }

      if (!two) {
        const ch = b.h - g;
        if (ch > 0.14) for (const r of around(b, g, b.h)) fill(b, (w, q) => greenCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });
        return;
      }
      for (const r of around(b, g, UPPER)) fill(b, (w, q) => greenBeam(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });

      const y1 = Math.min(UPPER + STOREY, b.h - 0.5);
      if (isClear(b, UPPER, y1) && b.w > 1.9 && y1 - UPPER > 2.0) {
        const make = upper(b);
        if (make) fill(b, (w, q) => make(w, q, p, v + 3), UPPER, y1);
      } else {
        for (const r of around(b, UPPER, y1)) fill(b, (w, q) => greenPlain(w, q, p, false), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
      }
      if (b.harm < 2 && isClear(b, y1 - 0.7, y1) && lampNow()) {
        b.spot.put(growLamp(lampState(rnd, 0.28), p, v % 4 === 0), 0, D + 0.02, 0, { y: y1 - 0.34, solid: false });
      }

      const ch = Math.min(0.55, b.h - y1);
      if (ch > 0.14) for (const r of around(b, y1, y1 + ch)) fill(b, (w, q) => greenCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });
      above(b, y1 + ch, p, v);
    };
    for (const [i, b] of line.bays.entries()) yield raise(b, i);

    line.joints.forEach((j) => joint(j, pals, line.bays));
  }

  function above(b: Bay, y: number, p: GreenhousePaint, v: number): void {
    if (b.h - y < 0.65) return;
    const crownTop = b.h - 0.5;
    if (crownTop - y > 1.1) {
      for (const r of around(b, y, crownTop, 0.5)) fill(b, (w, q) => greenHigh(w, q, p, v), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 1 });
      if (crownTop - y > 2.2 && isClear(b, y + 0.2, y + 0.9) && v % 3 === 0) {
        fill(b, (w) => cableRun(w, 1 + (v % 5)), y + 0.2, y + 0.7, { step: 0.5 });
      }
      for (const r of around(b, crownTop, b.h, 0.3)) fill(b, (w, q) => greenCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.1 });
    } else {
      for (const r of around(b, y, b.h, 0.3)) fill(b, (w, q) => greenCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.1 });
    }
  }

  function joint(j: Joint, pals: GreenhousePaint[], bays: Bay[]): void {
    if (j.harm === 2 || j.h < 0.8) return;
    const at = Math.max(0, bays.indexOf((j.bays[0] ?? j.bays[1])!));
    const p = pals[at];
    if (j.h < 3) {
      j.spot.put(greenParapetPost(snap(j.h, 0.1), p), 0, 0, 0, { solid: false });
      return;
    }
    const two = j.h >= UPPER + 2.2;
    const gH = snap(two ? GROUND : Math.min(GROUND, j.h - 0.42), 0.1);
    const inner = j.kind === 'inner';
    const low = !cutThrough(j, 0, gH);
    const high = two && !cutThrough(j, UPPER, UPPER + STOREY);
    const zOff = inner ? 0.1 : 0;
    const accent = !inner && j.kind === 'flat' && accentNow();
    if (j.kind === 'outer') {
      const k = Math.max(0.18, (D + 0.08) / Math.max(0.5, Math.cos((Math.abs(j.bend) * Math.PI) / 360)));
      j.spot.put(greenCorner(snap(two ? Math.min(UPPER + STOREY, j.h - 0.5) : gH, 0.1), snap(Math.min(0.54, k), 0.05), p), 0, 0, 0, { solid: false });
    } else if (accent) {
      if (low) j.spot.put(greenPier(gH, p), 0, zOff, 0, { solid: false });
      if (high) j.spot.put(greenPier(snap(Math.min(STOREY, j.h - UPPER - 0.5), 0.1), p), 0, zOff, 0, { y: UPPER, solid: false });
    } else {
      if (low) j.spot.put(greenColumn(gH, p), 0, zOff, 0, { solid: false });
      if (high) j.spot.put(greenColumn(snap(Math.min(STOREY, j.h - UPPER - 0.5), 0.1), p), 0, zOff, 0, { y: UPPER, solid: false });
    }
  }
}

const greenParapetPost = prop((m, h: number, p: GreenhousePaint) => {
  slab(m, 0.28, h, 0.22, sillOf(p), [0, 0, 0], { bevel: 0.015 });
  slab(m, 0.32, 0.06, 0.26, sillOf(p), [0, h - 0.06, 0], { bevel: 0.01 });
});

// ================================================================== samples

export const samples = (): Samples => {
  const [a, b, c] = GREENHOUSE_PALETTES;
  const G = GROUND;
  return {
    'arch window': greenArchWindow(3.2, G, a, 0),
    'twin arch': greenTwinArch(3.2, G, b, 1),
    trellis: greenTrellis(3.2, G, a, 0),
    'pot ledge': greenPotLedge(3.2, G, b, 0),
    'water tap': greenWaterTap(3.2, G, a, 0),
    'grow rack': greenGrowRack(3.2, G, c, 0),
    'mister bay': greenMisterBay(3.2, G, a, 1),
    'shed door': greenShedDoor(3.2, G, b, 0),
    'tool board': greenToolBoard(3.2, G, a, 0),
    espalier: greenEspalier(3.2, G, c, 0),
    'louvre glass': greenLouvreGlass(3.2, G, b, 0),
    'bee niche': greenBeeNiche(3.2, G, a, 0),
    fountain: greenFountainBay(3.2, G, b, 0),
    overgrown: greenOvergrownWindow(3.2, G, a, 2),
    'upper arch': greenUpperArch(3.2, STOREY, a, 0),
    'upper trellis': greenUpperTrellis(3.2, STOREY, b, 0),
    'upper misters': greenUpperMisters(3.2, STOREY, c, 0),
    'upper louvre': greenUpperLouvre(3.2, STOREY, a, 0),
    'upper grid': greenUpperGrid(3.2, STOREY, b, 0),
    'upper baskets': greenUpperBaskets(3.2, STOREY, a, 0),
    column: greenColumn(G, a),
    pier: greenPier(G, b),
    'corner column': greenCorner(G, 0.34, a),
    'grow lamp': { width: 0.9, build: (s) => s.put(growLamp('steady', a, true), 0, 0, 0, { y: 1.5 }) },
    parapet: greenParapet(3.2, 1.6, a, 0),
  };
};
