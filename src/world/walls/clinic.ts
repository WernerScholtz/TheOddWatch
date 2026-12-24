import * as THREE from 'three';
import type { Samples } from '../props/library';
import { M, type Matter } from '../stage/matter';
import { type Model, type V3, prop, roundRect } from '../stage/model';
import type { Stage, WallBay } from '../stage/stage';
import {
  type Bay, type Joint, type LampState, PROFILE, type Rect, around, bars, bulb, cableRun, cover, cutThrough, dealer, fielded, fill, front, isClear, joints, lampState, louvre, minus, moulding, nowAndThen, pane,
  rectHole, scar, slab, snap, spread, studs, survey, tiles, valve, wallPipe, wreck,
} from './kit';
import {
  clinicFrostCrack, clinicHazardStrip, clinicMonitor, clinicNotice, clinicOfficeView, clinicPimNotes, clinicPodTag, clinicPodView, clinicWardSign, clinicXray,
} from './clinicPrints';

/**
 * Clinic: chilled hospital and cryo-vault architecture for Cryo Med-Bay and The Coil.
 * White and pale green ceramic tile with real joints, rounded stainless corners, bump rails,
 * glazed medical cabinets, rows of sleeper pod windows, frosted pipe chases, colour-coded ward bands,
 * scrub basins, sliding doors with portholes, radiology light boxes, and HEPA air outlets.
 */

export interface ClinicPaint {
  upperTile: number;
  lowerTile: number;
  band: number;
  trim: number;
  steel: number;
  frost: number;
}

export const CLINIC_PALETTES: ClinicPaint[] = [
  { upperTile: 0xbec4c0, lowerTile: 0x849e93, band: 0x2f6672, trim: 0x6d7c80, steel: 0x9aa4a6, frost: 0xc2d8e2 },
  { upperTile: 0xbcc3c6, lowerTile: 0x7c95a0, band: 0x2a5a74, trim: 0x64747c, steel: 0x9fa8aa, frost: 0xc6dce6 },
  { upperTile: 0xc2c0b6, lowerTile: 0x7b9b8b, band: 0x386e60, trim: 0x6f7c78, steel: 0x9ca4a4, frost: 0xc0d6de },
];

const D = 0.26;
const DADO = 1.24;
const GROUND = 4.35;
const UPPER = 4.72;
const STOREY = 3.45;
const COOL_LIGHT = 0xc8eef8;
const POD_BLUE = 0x78cce4;

/** Real tile joint grids (drawn as crisp mortar decals over ceramic slabs) */
const TILE_UPPER = joints('clinic-up', 8, 8, { px: [512, 512], shift: 0, width: 3.2, tone: 0.06, chips: 0.04, mortar: 'rgba(56,66,64,0.72)' });
const TILE_LOWER = joints('clinic-lo', 6, 12, { px: [480, 480], shift: 0.5, width: 3.2, tone: 0.08, chips: 0.06, mortar: 'rgba(42,54,50,0.75)' });

const upperMat = (p: ClinicPaint): Matter => M.ceramic(p.upperTile, { rough: 0.22, wear: 0.22 });
const lowerMat = (p: ClinicPaint): Matter => M.ceramic(p.lowerTile, { rough: 0.24, wear: 0.28 });
const steelOf = (p: ClinicPaint): Matter => M.steel(p.steel, { rough: 0.28, wear: 0.22 });
const trimOf = (p: ClinicPaint): Matter => M.paint(p.trim, { metal: 0.25, rough: 0.42, wear: 0.35 });
const bandMat = (p: ClinicPaint): Matter => M.paint(p.band, { metal: 0.05, rough: 0.38, wear: 0.3 });
const frostMat = (p: ClinicPaint): Matter => M.ceramic(p.frost, { rough: 0.42, wear: 0.1 });
const rubberDark = M.rubber(0x283034, { wear: 0.5 });
const clinicGlass = M.glass(0x88bac4, 0.18);

interface Gap {
  x: number;
  y: number;
  w: number;
  h: number;
  round?: number;
}

// ================================================================== tiled clinic shell

/** Tiled hospital wall with upper white tile, lower pale-green subway tile, cove skirting, stainless bump rail & colour stripe */
function clinicFace(m: Model, w: number, h: number, p: ClinicPaint, gaps: Gap[], opts: { dado?: boolean; rail?: boolean; stripe?: boolean; crack?: boolean } = {}): void {
  const cut = gaps.map((g): Rect => ({ x0: g.x - g.w / 2 - 0.04, x1: g.x + g.w / 2 + 0.04, y0: g.y - 0.04, y1: g.y + g.h + 0.04 }));
  const holes = gaps.map((g) => (g.round ? roundRect(g.w, g.h, g.round, 2).map(([rx, ry]): [number, number] => [g.x + rx, g.y + g.h / 2 + ry]) : rectHole(g.x, g.y, g.w, g.h)));
  front(m, w, h, D, holes, upperMat(p));

  const dadoY = opts.dado === false ? 0 : Math.min(DADO, h * 0.5);
  // Tile joint grid on upper white tiles
  cover(m, TILE_UPPER, [1.6, 1.6], minus({ x0: -w / 2, x1: w / 2, y0: dadoY, y1: h }, cut), D);

  // Lower pale-green glazed tile dado + rounded cove skirting + stainless bump rail
  if (dadoY > 0.2) {
    for (const r of minus({ x0: -w / 2, x1: w / 2, y0: 0, y1: dadoY }, cut)) {
      const rw = r.x1 - r.x0;
      const x = (r.x0 + r.x1) / 2;
      slab(m, rw, r.y1 - r.y0, 0.016, lowerMat(p), [x, r.y0, D], { bevel: 0.004 });
      cover(m, TILE_LOWER, [1.6, 1.6], [r], D + 0.016);
      if (r.y0 < 0.05) {
        moulding(m, rw, PROFILE.skirting(0.16, 0.045), rubberDark, [x, 0, D + 0.016]);
      }
      if (r.y1 > dadoY - 0.02) {
        slab(m, rw, 0.045, 0.028, steelOf(p), [x, dadoY - 0.02, D + 0.012], { bevel: 0.006 });
      }
      if (opts.rail !== false && r.y0 < 0.88 && r.y1 > 1.0 && rw > 0.45) {
        // Brushed stainless hospital trolley bump rail with rubber core
        moulding(m, rw - 0.06, PROFILE.bump(0.095, 0.055), steelOf(p), [x, 0.88, D + 0.022], { caps: true });
        slab(m, rw - 0.08, 0.026, 0.02, rubberDark, [x, 0.914, D + 0.064], { bevel: 0.004 });
      }
    }
  }

  // Painted ward colour stripe across upper tile (around 1.48..1.66 m)
  if (opts.stripe !== false && h > 2.2) {
    for (const r of minus({ x0: -w / 2, x1: w / 2, y0: dadoY + 0.16, y1: dadoY + 0.34 }, cut)) {
      slab(m, r.x1 - r.x0, r.y1 - r.y0, 0.006, bandMat(p), [(r.x0 + r.x1) / 2, r.y0, D + 0.001], { bevel: 0 });
    }
  }

  // Occasional subtle frost rime & hairline crack decal ("tidy, cold, a little cracked")
  if (opts.crack && h > 2.8) {
    m.print(clinicFrostCrack, 0.85, 1.25, { at: [w * 0.24, Math.min(2.6, h - 0.9), D + 0.005] });
  }
}

/** One recessed rounded cryo-pod window with stainless bezel, frost glass, sleeper view and status LED */
function podWindow(m: Model, x: number, y: number, pw: number, ph: number, p: ClinicPaint, viewIdx: number, tagIdx: number, opts: { offline?: boolean; crookedTag?: boolean } = {}): void {
  const st = steelOf(p);
  const dark = opts.offline ?? false;
  m.print(clinicPodView[dark ? 3 : viewIdx % 3], pw - 0.02, ph - 0.02, { at: [x, y + ph / 2, 0.032], glow: dark ? 0 : 0.9, glowMode: 'steady' });
  pane(m, pw, ph, clinicGlass, [x, y, D - 0.03]);
  // Rounded stainless bezel frame around the pod porthole
  m.plate(roundRect(pw + 0.09, ph + 0.09, 0.11, 2), 0.04, st, { at: [x, y + ph / 2, D - 0.015], holes: [roundRect(pw - 0.01, ph - 0.01, 0.075, 2)], bevel: 0.009 });
  // Status LED + small riveted sleeper name plate underneath
  const led = dark ? M.gloss(0x283236) : M.glow(viewIdx % 5 === 4 ? 0xe0a438 : 0x6ee4f8, 2.2, 'steady');
  m.cyl(0.016, 0.018, led, { at: [x + pw * 0.38, y - 0.085, D + 0.008], rot: [90, 0, 0], sides: 6 });
  slab(m, 0.34, 0.095, 0.012, st, [x - 0.04, y - 0.135, D], { bevel: 0.003, rot: opts.crookedTag ? [0, 0, -11] : undefined });
  m.print(clinicPodTag[tagIdx % clinicPodTag.length], 0.32, 0.085, { at: [x - 0.04, y - 0.088, D + 0.014], rot: opts.crookedTag ? [0, 0, -11] : undefined });
}

/** Faceted rime-ice sleeve hugging a vertical cryo pipe, plus sharp hanging icicles */
function pipeFrost(m: Model, x: number, y0: number, y1: number, z: number, r: number, p: ClinicPaint, count: number): void {
  const ice = frostMat(p);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.45) / count;
    const fy = y0 + (y1 - y0) * t;
    const len = 0.2 + m.random() * 0.24;
    const rr = r + 0.016 + m.random() * 0.016;
    m.lathe([[r, 0], [rr * 0.9, len * 0.2], [rr, len * 0.55], [rr * 0.82, len * 0.82], [r, len]], ice, { at: [x, fy - len / 2, z], sides: 6, crease: 10 });
  }
}

/** Cluster of sharp tapered icicles hanging down from a cold sill, duct or pipe */
function icicles(m: Model, x0: number, x1: number, y: number, z: number, n: number): void {
  const ice = M.glass(0x9ed0e2, 0.58, { rough: 0.14 });
  for (const x of spread(x0, x1, n)) {
    const len = 0.09 + m.random() * 0.15;
    const rad = 0.01 + m.random() * 0.012;
    m.lathe([[0, 0], [rad * 0.4, len * 0.45], [rad, len], [0, len]], ice, { at: [x + (m.random() - 0.5) * 0.03, y - len, z], sides: 5, crease: 12 });
  }
}

// ================================================================== 14 main band modules

type ClinicMod = (w: number, h: number, p: ClinicPaint, v: number) => Model;

/** 1. Sleeper Cryo-Pod Wall Bank: 2 rows of 3 glowing frosted pod windows with name plates (variant 5 has Crane's dead pod) */
export const clinicPodBank: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const cols = w > 2.7 ? 3 : 2;
  const pw = Math.min(0.68, (w - 0.6) / cols - 0.18);
  const ph = 0.52;
  const rows = h > 3.6 ? [DADO + 0.42, DADO + 1.44] : [DADO + 0.42];
  const xs = spread(-w * 0.32, w * 0.32, cols);
  const gaps: Gap[] = [];
  for (const ry of rows) for (const px of xs) gaps.push({ x: px, y: ry, w: pw, h: ph, round: 0.075 });
  clinicFace(m, w, h, p, gaps, { stripe: false, crack: v % 4 === 3 });
  gaps.forEach((g, idx) => {
    const crane = v % 6 === 5 && idx === 1;
    podWindow(m, g.x, g.y, g.w, g.h, p, v + idx, crane ? 4 : (v * 2 + idx) % 6, { offline: crane, crookedTag: crane });
  });
  m.light([0, DADO + 1.1, D + 0.55], POD_BLUE, 1.15, 5.2);
});

/** 2. Pim's Cryo Pod Bay: sleeper bank where one pod has crayon drawings taped around the bezel */
export const clinicPimPod: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const pw = Math.min(0.68, (w - 0.8) / 2 - 0.16);
  const ph = 0.54;
  const gaps: Gap[] = [
    { x: -w * 0.22, y: DADO + 0.44, w: pw, h: ph, round: 0.075 },
    { x: w * 0.22, y: DADO + 0.44, w: pw, h: ph, round: 0.075 },
    { x: -w * 0.22, y: DADO + 1.46, w: pw, h: ph, round: 0.075 },
    { x: w * 0.22, y: DADO + 1.46, w: pw, h: ph, round: 0.075 },
  ];
  clinicFace(m, w, h, p, gaps, { stripe: false });
  gaps.forEach((g, idx) => podWindow(m, g.x, g.y, g.w, g.h, p, v + idx, idx === 0 ? 3 : idx, {}));
  // Pim's crayon drawings taped neatly beside her lower-left pod + Inge's blue wool ribbon on the bump rail
  m.print(clinicPimNotes, 0.62, 0.46, { at: [0, DADO + 0.72, D + 0.012] });
  m.tube([[-w * 0.34, 0.92, D + 0.085], [-w * 0.22, 0.88, D + 0.092], [-w * 0.2, 0.62, D + 0.07]], 0.008, M.cloth(0x2e5888), { sides: 5 });
  m.light([-w * 0.22, DADO + 0.8, D + 0.5], 0xaee4f6, 1.0, 4.8);
});

/** 3. Glazed Stainless Medical Cabinet with labelled vials, amber bottles and sterile gauze inside */
export const clinicCabinet: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const gw = Math.min(1.68, w - 0.82);
  const gh = 1.56;
  const gy = DADO + 0.36;
  const g: Gap = { x: 0, y: gy, w: gw, h: gh };
  clinicFace(m, w, h, p, [g], { stripe: true, crack: v % 3 === 2 });
  const st = steelOf(p);
  pane(m, gw, gh, M.ceramic(0xb4c2c0, { rough: 0.3 }), [0, gy, 0.016]);
  // Three glass/steel shelves stocked with medicine bottles & sterile packs
  const bottleColors = [0x8c5222, 0x2d6878, 0xb8c8c4, 0x3a705e, 0x8e3428];
  for (let row = 0; row < 3; row++) {
    const sy = gy + 0.08 + row * 0.48;
    m.box(gw - 0.04, 0.022, D - 0.06, st, { at: [0, sy, D / 2 - 0.02], bevel: 0.004 });
    const count = 6 + (row % 2);
    for (let k = 0; k < count; k++) {
      const bx = -gw * 0.4 + (k / (count - 1)) * gw * 0.8;
      if (row === 2 && k % 2 === 0) {
        m.box(0.14, 0.09, 0.12, M.cloth(0xd0d4ce), { at: [bx, sy + 0.022, 0.12], bevel: 0.015 });
      } else {
        const r = 0.028 + ((k * 7 + row * 3) % 3) * 0.009;
        const bh = 0.12 + ((k * 5 + v) % 4) * 0.032;
        m.lathe([[0, 0], [r, 0], [r, bh * 0.72], [r * 0.55, bh * 0.84], [r * 0.55, bh], [0, bh]], M.gloss(bottleColors[(k + row + v) % bottleColors.length], { rough: 0.18 }), { at: [bx, sy + 0.022, 0.13], sides: 8 });
      }
    }
  }
  // Glazed sliding stainless doors + recessed handle + overhead surgical strip light
  for (const x of [-gw / 2 + 0.03, 0, gw / 2 - 0.03]) slab(m, 0.042, gh, 0.032, st, [x, gy, D - 0.03], { bevel: 0.006 });
  for (const y of [gy, gy + gh - 0.042]) slab(m, gw, 0.042, 0.032, st, [0, y, D - 0.03], { bevel: 0.006 });
  for (const s of [-0.07, 0.07]) slab(m, 0.016, 0.18, 0.022, st, [s, gy + gh * 0.45, D], { bevel: 0.004 });
  pane(m, gw, gh, clinicGlass, [0, gy, D - 0.018]);
  slab(m, gw - 0.12, 0.02, 0.028, M.glow(0xe0f8fc, 2.2), [0, gy + gh - 0.04, D - 0.06], { bevel: 0 });
  m.light([0, gy + gh * 0.55, D + 0.42], COOL_LIGHT, 1.0, 4.8);
});

/** 4. Scrub Hand Basin Station: porcelain sink, gooseneck faucet, mirror, soap dispenser, real 3D splashback tiles */
export const clinicBasin: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  clinicFace(m, w, h, p, [], { rail: false, stripe: true });
  const st = steelOf(p);
  const porc = M.ceramic(0xc8cecc, { rough: 0.14, wear: 0.15 });
  // Real 3D ceramic splashback tile field behind sink
  tiles(m, 1.15, 0.64, 0.16, 0.16, [upperMat(p), lowerMat(p), M.ceramic(0xb2c2bc, { rough: 0.2 })], [0, 0.92, D + 0.016], { gap: 0.007, gone: 0.04 });
  // Contoured porcelain basin + chrome drain P-trap underneath
  slab(m, 0.72, 0.18, 0.36, porc, [0, 0.78, D + 0.01], { bevel: 0.04 });
  slab(m, 0.56, 0.04, 0.24, M.ceramic(0x8a9a98), [0, 0.93, D + 0.08], { bevel: 0.006 });
  m.tube([[0, 0.78, D + 0.18], [0, 0.56, D + 0.18], [0, 0.48, D + 0.1], [0, 0.48, D]], 0.022, st, { corner: 0.04, sides: 8 });
  // Gooseneck surgical faucet + elbow levers
  m.tube([[0, 0.95, D + 0.06], [0, 1.18, D + 0.07], [0, 1.24, D + 0.16], [0, 1.12, D + 0.22]], 0.013, st, { corner: 0.04, sides: 7 });
  for (const s of [-1, 1]) {
    m.cyl(0.016, 0.06, st, { at: [s * 0.12, 0.95, D + 0.06], sides: 8 });
    m.tube([[s * 0.12, 1.0, D + 0.06], [s * 0.2, 1.01, D + 0.13]], 0.008, st, { sides: 5 });
  }
  // Stainless mirror & overhead vanity light tube + soap dispenser + towel box
  slab(m, 0.78, 0.9, 0.032, st, [0, 1.46, D], { bevel: 0.01 });
  pane(m, 0.7, 0.82, M.polished(0xa6b6b8, { rough: 0.06 }), [0, 1.5, D + 0.034]);
  slab(m, 0.64, 0.055, 0.07, st, [0, 2.42, D], { bevel: 0.012 });
  slab(m, 0.56, 0.03, 0.04, M.glow(0xe0f8fc, 2.4), [0, 2.41, D + 0.045], { bevel: 0 });
  m.light([0, 2.25, D + 0.45], COOL_LIGHT, 0.95, 4.5);
  slab(m, 0.14, 0.24, 0.09, M.plastic(0xc8ceca), [0.58, 1.26, D], { bevel: 0.02 });
  slab(m, 0.3, 0.38, 0.12, st, [-0.66, 1.38, D], { bevel: 0.016 });
  m.print(clinicNotice[0], 0.36, 0.22, { at: [0.66, 1.94, D + 0.008] });
  void v;
});

/** 5. Hospital Sliding Door with rounded stainless porthole, overhead carriage track and sealed indicator */
export const clinicSlidingDoor: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const dw = Math.min(1.52, w - 0.86);
  const dh = 2.38;
  const g: Gap = { x: -0.14, y: 0, w: dw, h: dh, round: 0.08 };
  clinicFace(m, w, h, p, [g], { stripe: true });
  const st = steelOf(p);
  // Heavy rounded brushed-steel door surround & overhead sliding track shroud
  m.plate(roundRect(dw + 0.2, dh + 0.16, 0.12, 3), 0.05, st, { at: [g.x, dh / 2, D - 0.01], holes: [roundRect(dw - 0.02, dh - 0.02, 0.07, 3)], bevel: 0.012 });
  slab(m, Math.min(w - 0.2, dw * 1.45), 0.16, 0.1, st, [0.12, dh + 0.08, D], { bevel: 0.016 });
  // Door leaf recessed cleanly inside frame, with rounded window porthole & stainless pull bar
  const leafColor = M.paint(v % 2 === 0 ? p.lowerTile : 0x9aa4a4, { metal: 0.22, rough: 0.36, wear: 0.32 });
  slab(m, dw - 0.04, dh - 0.04, 0.06, leafColor, [g.x, 0.02, 0.06], { bevel: 0.01 });
  slab(m, dw - 0.08, 0.32, 0.012, st, [g.x, 0.04, 0.12], { bevel: 0.003 });
  // Rounded vertical vision porthole in the door
  const px = g.x + dw * 0.16;
  const py = 1.56;
  m.plate(roundRect(0.4, 0.72, 0.12, 3), 0.032, st, { at: [px, py, 0.11], holes: [roundRect(0.32, 0.64, 0.09, 3)], bevel: 0.008 });
  const lit = v % 3 !== 2;
  m.plate(roundRect(0.32, 0.64, 0.09, 3), 0.01, lit ? M.glow(0xbceaf6, 0.95) : M.gloss(0x101c22), { at: [px, py, 0.118], bevel: 0 });
  // Recessed vertical handle & hazard strip
  m.tube([[g.x - dw * 0.34, 0.88, 0.12], [g.x - dw * 0.34, 0.88, 0.18], [g.x - dw * 0.34, 1.32, 0.18], [g.x - dw * 0.34, 1.32, 0.12]], 0.014, st, { corner: 0.025, sides: 6 });
  m.print(clinicHazardStrip, dw - 0.12, 0.14, { at: [g.x, 0.44, 0.124] });
  // Illuminated status indicator box above the track + wall access button beside the door
  slab(m, 0.42, 0.13, 0.06, trimOf(p), [g.x, dh + 0.3, D], { bevel: 0.01 });
  slab(m, 0.34, 0.075, 0.016, M.glow(v % 3 === 0 ? 0x62dce8 : 0xe4a032, 1.8), [g.x, dh + 0.328, D + 0.056], { bevel: 0 });
  if (w > 2.5) {
    const bx = g.x + dw / 2 + 0.34;
    slab(m, 0.16, 0.24, 0.04, st, [bx, 1.18, D], { bevel: 0.008 });
    slab(m, 0.09, 0.09, 0.02, M.glow(0x70e2f0, 1.4), [bx, 1.28, D + 0.036], { bevel: 0.004 });
    m.print(clinicNotice[3], 0.34, 0.2, { at: [bx, 1.72, D + 0.008] });
  }
  if (lit) m.light([px, py, D + 0.45], COOL_LIGHT, 0.8, 4.5);
});

/** 6. Cryo Pipe Chase with real sculpted frost crusts, pressure gauges and handwheel valve */
export const clinicFrostChase: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const gw = Math.min(1.26, w * 0.44);
  const g: Gap = { x: 0, y: 0.24, w: gw, h: h - 0.48 };
  clinicFace(m, w, h, p, [g], { stripe: true, crack: true });
  const st = steelOf(p);
  pane(m, gw, g.h, M.paint(0x28343a, { wear: 0.6 }), [0, g.y, 0.015]);
  // Stainless side frame + three vertical insulated cryo pipes running top to bottom
  for (const s of [-1, 1]) slab(m, 0.06, g.h + 0.08, 0.04, st, [s * (gw / 2 + 0.03), g.y - 0.04, D], { bevel: 0.008 });
  const px = [-gw * 0.28, 0, gw * 0.28];
  const pMats = [M.paint(0x6c9eb0, { wear: 0.4 }), M.steel(0x889498, { wear: 0.5 }), M.paint(0x9ec4d0, { wear: 0.35 })];
  px.forEach((x, i) => {
    const r = i === 1 ? 0.062 : 0.044;
    wallPipe(m, [[x, g.y], [x, g.y + g.h]], r, pMats[i], 0.1 + (i === 1 ? 0.02 : 0), { clip: st, every: 1.3 });
    pipeFrost(m, x, g.y + 0.4, g.y + g.h - 0.4, 0.1 + (i === 1 ? 0.02 : 0), r, p, i === 1 ? 4 : 3);
  });
  icicles(m, -gw * 0.36, gw * 0.36, g.y + g.h - 0.02, 0.18, 6);
  // Horizontal stainless safety bars across the chase + cryo shutoff wheel + frost warning sign
  for (const ry of [0.9, 1.85, 2.85]) if (ry < h - 0.3) slab(m, gw + 0.06, 0.035, 0.03, st, [0, ry, D - 0.01], { bevel: 0.005 });
  valve(m, 0.11, M.paint(0x2b6e88, { wear: 0.4 }), [0, 1.56, D - 0.02]);
  if (w > 2.5) m.print(clinicNotice[2], 0.36, 0.22, { at: [w * 0.36, 1.82, D + 0.008] });
  void v;
});

/** 7. Illuminated Radiology & Cryo-Vitals Light-Box Station with chart shelf */
export const clinicLightBox: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  clinicFace(m, w, h, p, [], { stripe: true });
  const st = steelOf(p);
  const bw = Math.min(1.68, w - 0.72);
  const bh = bw * 0.6;
  const by = DADO + 0.44;
  slab(m, bw + 0.14, bh + 0.14, 0.1, st, [0, by - 0.07, D], { bevel: 0.016 });
  m.print(clinicXray[v % 2], bw, bh, { at: [0, by + bh / 2, D + 0.104], glow: 1.35, glowMode: v % 5 === 4 ? 'faulty' : 'steady' });
  // Stainless film-holder clip bar along top edge + switch toggle underneath
  slab(m, bw + 0.04, 0.04, 0.03, st, [0, by + bh + 0.01, D + 0.09], { bevel: 0.005 });
  slab(m, bw + 0.2, 0.045, 0.16, st, [0, by - 0.14, D], { bevel: 0.01 });
  m.light([0, by + bh / 2, D + 0.52], 0xd8f6fc, 1.45, 5.8);
});

/** 8. HEPA Air Outlet & Cold Return Plenum with differential pressure gauge and frost edge */
export const clinicAirOutlet: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  clinicFace(m, w, h, p, [], { stripe: true, crack: v % 2 === 1 });
  const st = steelOf(p);
  const gw = Math.min(1.5, w - 0.9);
  const gh = 1.05;
  const gy = DADO + 0.72;
  louvre(m, gw, gh, st, [0, gy, D], { slats: 11, frame: 0.06 });
  icicles(m, -gw * 0.4, gw * 0.4, gy + 0.02, D + 0.045, 7);
  // Differential pressure gauge beside the outlet
  if (w > 2.5) {
    const gx = gw / 2 + 0.26;
    m.lathe([[0, 0], [0.09, 0], [0.095, 0.02], [0.085, 0.045], [0, 0.045]], st, { at: [gx, gy + 0.55, D], rot: [90, 0, 0], sides: 14 });
    m.lathe([[0, 0], [0.075, 0]], M.ceramic(0xd4dcd8), { at: [gx, gy + 0.55, D + 0.048], rot: [90, 0, 0], sides: 12 });
    m.box(0.007, 0.06, 0.004, M.paint(0x9a2a1e), { at: [gx, gy + 0.55, D + 0.052], rot: [0, 0, -25 + v * 35], bevel: 0 });
  }
  // Lower stainless service hatch in the dado
  slab(m, 0.7, 0.46, 0.024, st, [0, 0.3, D + 0.02], { bevel: 0.008 });
  studs(m, [[-0.28, 0.36, D + 0.046], [0.28, 0.36, D + 0.046], [-0.28, 0.7, D + 0.046], [0.28, 0.7, D + 0.046]], 0.014, st);
});

/** 9. Wayfinding Colour Band & Ward Directory Wall with cracked-tile patch showing mortar */
export const clinicWardBand: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  clinicFace(m, w, h, p, [], { stripe: false, crack: true });
  const bw = Math.min(2.55, w - 0.3);
  slab(m, bw + 0.08, 0.52, 0.02, steelOf(p), [0, DADO + 0.76, D], { bevel: 0.006 });
  m.print(clinicWardSign[v % clinicWardSign.length], bw, 0.48, { at: [0, DADO + 1.02, D + 0.024] });
  // Small patch of real 3D ceramic tiles over dark cement mortar where two tiles have cracked off
  slab(m, 0.92, 0.64, 0.008, M.stone(0x4a5250, { wear: 0.7 }), [-w * 0.22, DADO + 0.11, D], { bevel: 0.002 });
  tiles(m, 0.9, 0.62, 0.18, 0.16, [upperMat(p), M.ceramic(0xb4beba, { rough: 0.28 })], [-w * 0.22, DADO + 0.12, D + 0.008], { gone: 0.2 });
  m.print(clinicNotice[1], 0.36, 0.22, { at: [w * 0.28, DADO + 0.36, D + 0.008] });
});

/** 10. Medical Gas & Cryo-Gas Wall Manifold with colour-coded valves, flowmeters & coiled hose */
export const clinicOxygenPanel: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const gw = Math.min(1.75, w - 0.76);
  const gh = 1.15;
  const gy = DADO + 0.52;
  clinicFace(m, w, h, p, [{ x: 0, y: gy, w: gw, h: gh }], { stripe: true });
  const st = steelOf(p);
  pane(m, gw, gh, M.steel(0x6e787c, { rough: 0.4 }), [0, gy, 0.02]);
  // Frame around manifold
  for (const s of [-1, 1]) slab(m, 0.055, gh + 0.09, 0.04, st, [s * (gw / 2 + 0.025), gy - 0.045, D], { bevel: 0.008 });
  for (const y of [gy - 0.045, gy + gh]) slab(m, gw + 0.1, 0.045, 0.04, st, [0, y, D], { bevel: 0.008 });
  // 4 gas outlets: O2 teal, N2 ice-blue, Vacuum ochre, and one sealed mystery port
  const gasColors = [0x2e8074, 0x2c6490, 0xa87c24, 0x52585c];
  const xs = spread(-gw * 0.36, gw * 0.36, 4);
  xs.forEach((gx, i) => {
    m.cyl(0.036, 0.12, M.paint(gasColors[i], { wear: 0.3 }), { at: [gx, gy + 0.34, 0.04], rot: [90, 0, 0], sides: 10 });
    m.cyl(0.022, 0.28, M.glass(0xcce6ec, 0.45), { at: [gx, gy + 0.58, 0.1], sides: 10 });
    m.cyl(0.028, 0.04, st, { at: [gx, gy + 0.56, 0.1], sides: 10 });
    m.cyl(0.028, 0.04, st, { at: [gx, gy + 0.84, 0.1], sides: 10 });
    wallPipe(m, [[gx, gy + 0.88], [gx, gy + gh]], 0.016, st, 0.1);
  });
  // Coiled black oxygen hose hanging on a wall hook below-right
  const hx = gw * 0.3;
  m.tube([[hx, DADO + 0.34, D], [hx, DADO + 0.34, D + 0.09], [hx, DADO + 0.39, D + 0.1]], 0.01, st, { corner: 0.02, sides: 5 });
  const coilPts: V3[] = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return [hx + Math.cos(a) * 0.14, DADO + 0.2 + Math.sin(a) * 0.16, D + 0.07 + (i % 2) * 0.012];
  });
  m.tube(coilPts, 0.011, rubberDark, { closed: true, sides: 5, segments: 16 });
  void v;
});

/** 11. Nurses' Station / Surgery Observation Pass-Through Window with Inge's blue scarf inside */
export const clinicTriageWindow: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const gw = Math.min(1.92, w - 0.72);
  const gh = 1.18;
  const gy = DADO + 0.26;
  const g: Gap = { x: 0, y: gy, w: gw, h: gh, round: 0.08 };
  clinicFace(m, w, h, p, [g], { stripe: false });
  const st = steelOf(p);
  m.print(clinicOfficeView[v % 2], gw, gh, { at: [0, gy + gh / 2, 0.022], glow: 0.82, glowMode: 'steady' });
  pane(m, gw, gh, clinicGlass, [0, gy, D - 0.03]);
  m.plate(roundRect(gw + 0.14, gh + 0.14, 0.12, 3), 0.045, st, { at: [0, gy + gh / 2, D - 0.015], holes: [roundRect(gw - 0.01, gh - 0.01, 0.08, 3)], bevel: 0.01 });
  // Stainless pass-through counter sill + round intercom speaker disc
  slab(m, gw + 0.26, 0.055, D + 0.16, st, [0, gy - 0.06, 0], { bevel: 0.014 });
  m.lathe([[0, 0], [0.06, 0], [0.065, 0.015], [0.052, 0.025], [0, 0.025]], st, { at: [gw * 0.28, gy + 0.28, D - 0.02], rot: [90, 0, 0], sides: 14 });
  // Red queue ticket dispenser beside the window ("Take a number")
  if (w > 2.6) {
    slab(m, 0.14, 0.22, 0.1, M.paint(0x983024, { wear: 0.4 }), [gw / 2 + 0.22, gy + 0.26, D], { bevel: 0.025 });
    slab(m, 0.05, 0.09, 0.004, M.paper(0xe0dac4), [gw / 2 + 0.22, gy + 0.18, D + 0.09], { bevel: 0 });
  }
  m.light([0, gy + gh * 0.5, D + 0.52], COOL_LIGHT, 1.15, 5.2);
});

/** 12. Sterile Supply & Gown Locker recessed into the wall */
export const clinicLocker: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const gw = Math.min(1.26, w - 1.1);
  const gh = 2.18;
  const gy = 0.18;
  clinicFace(m, w, h, p, [{ x: 0, y: gy, w: gw, h: gh }], { rail: false, stripe: true });
  const st = steelOf(p);
  pane(m, gw, gh, M.paint(0x364446, { wear: 0.4 }), [0, gy, 0.02]);
  // Two vertical stainless doors: upper frosted windows showing folded blue scrubs, lower vents
  for (const s of [-1, 1]) {
    const dx = s * (gw / 4);
    const dw = gw / 2 - 0.02;
    slab(m, dw, gh - 0.04, 0.032, st, [dx, gy + 0.02, D - 0.04], { bevel: 0.008 });
    pane(m, dw - 0.16, 0.78, M.ceramic(0x88b4be, { rough: 0.35 }), [dx, gy + 1.16, D - 0.005]);
    pane(m, dw - 0.16, 0.78, clinicGlass, [dx, gy + 1.16, D + 0.002]);
    for (let i = 0; i < 4; i++) slab(m, dw - 0.2, 0.022, 0.012, rubberDark, [dx, gy + 0.24 + i * 0.075, D - 0.006], { bevel: 0 });
    slab(m, 0.02, 0.16, 0.028, st, [dx - s * (dw * 0.34), gy + 0.94, D - 0.008], { bevel: 0.005 });
  }
  for (const s of [-1, 1]) slab(m, 0.055, gh + 0.08, 0.04, st, [s * (gw / 2 + 0.025), gy - 0.04, D], { bevel: 0.008 });
  slab(m, gw + 0.1, 0.055, 0.04, st, [0, gy + gh, D], { bevel: 0.008 });
  void v;
});

/** 13. Sleep-Cycle Telemetry & Solaris Lullaby Repeater Bay */
export const clinicMonitorBay: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const gw = Math.min(1.88, w - 0.72);
  const gh = 1.48;
  const gy = DADO + 0.36;
  clinicFace(m, w, h, p, [{ x: 0, y: gy, w: gw, h: gh }], { stripe: false });
  const st = steelOf(p);
  pane(m, gw, gh, M.paint(0x202a2e, { metal: 0.3, rough: 0.45 }), [0, gy, 0.02]);
  for (const s of [-1, 1]) slab(m, 0.05, gh + 0.08, 0.04, st, [s * (gw / 2 + 0.025), gy - 0.04, D], { bevel: 0.008 });
  for (const y of [gy - 0.04, gy + gh]) slab(m, gw + 0.1, 0.045, 0.04, st, [0, y, D], { bevel: 0.008 });
  // Twin glowing cyan telemetry displays
  for (const [k, sx] of [-gw * 0.24, gw * 0.24].entries()) {
    slab(m, 0.68, 0.5, 0.055, st, [sx, gy + 0.68, 0.03], { bevel: 0.012 });
    m.print(clinicMonitor[(v + k) % 2], 0.62, 0.43, { at: [sx, gy + 0.93, 0.088], glow: 1.05, glowMode: 'screen' });
  }
  // Control rail & rotary dials below displays
  slab(m, gw - 0.16, 0.28, 0.06, trimOf(p), [0, gy + 0.18, 0.04], { bevel: 0.01 });
  for (const dx of spread(-gw * 0.35, gw * 0.35, 6)) m.cyl(0.024, 0.03, st, { at: [dx, gy + 0.32, 0.1], rot: [90, 0, 0], sides: 10 });
  // Rounded Solaris lullaby loudspeaker grille above the rack
  if (h > 3.5) {
    const sy = gy + gh + 0.42;
    m.lathe([[0, 0], [0.22, 0], [0.23, 0.02], [0.21, 0.055], [0, 0.06]], st, { at: [0, sy, D], rot: [90, 0, 0], sides: 20 });
    m.lathe([[0, 0], [0.17, 0]], M.paint(0x2a3438), { at: [0, sy, D + 0.062], rot: [90, 0, 0], sides: 18 });
    for (const r of [0.06, 0.11, 0.15]) m.lathe([[r, 0], [r + 0.009, 0.008], [r + 0.018, 0]], st, { at: [0, sy, D + 0.064], rot: [90, 0, 0], sides: 16 });
  }
  m.light([0, gy + 0.9, D + 0.48], 0x70d8ec, 0.95, 4.6);
});

/** 14. Clean Tiled Ward Wall with wall-mounted sharps/sanitizer dispenser, bump rail & subtle crack */
export const clinicPlainWall: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  clinicFace(m, w, h, p, [], { stripe: true, crack: v % 2 === 0 });
  const st = steelOf(p);
  if (w > 2.2) {
    // Wall-mounted stainless chart clipboard + sanitizer box
    slab(m, 0.32, 0.42, 0.025, st, [-w * 0.22, DADO + 0.56, D], { bevel: 0.006 });
    slab(m, 0.26, 0.34, 0.008, M.paper(0xd2d6cc), [-w * 0.22, DADO + 0.6, D + 0.025], { bevel: 0 });
    slab(m, 0.16, 0.26, 0.1, M.plastic(0xc4ccca), [w * 0.24, DADO + 0.52, D], { bevel: 0.02 });
    m.print(clinicNotice[v % clinicNotice.length], 0.36, 0.22, { at: [w * 0.24, DADO + 1.04, D + 0.008] });
  }
});

const MAIN_MODULES = [
  { it: clinicPodBank, weight: 2.3 },
  { it: clinicPimPod, weight: 0.22, when: (b: Bay) => b.w > 2.5 },
  { it: clinicCabinet, weight: 1.3, when: (b: Bay) => b.w > 2.4 },
  { it: clinicBasin, weight: 1.0, when: (b: Bay) => b.w > 2.4 },
  { it: clinicSlidingDoor, weight: 1.3, when: (b: Bay) => b.w > 2.4 },
  { it: clinicFrostChase, weight: 1.25 },
  { it: clinicLightBox, weight: 1.15, when: (b: Bay) => b.w > 2.4 },
  { it: clinicAirOutlet, weight: 1.0 },
  { it: clinicWardBand, weight: 1.1 },
  { it: clinicOxygenPanel, weight: 0.95, when: (b: Bay) => b.w > 2.4 },
  { it: clinicTriageWindow, weight: 0.9, when: (b: Bay) => b.w > 2.5 },
  { it: clinicLocker, weight: 0.85, when: (b: Bay) => b.w > 2.3 },
  { it: clinicMonitorBay, weight: 1.1, when: (b: Bay) => b.w > 2.4 },
  { it: clinicPlainWall, weight: 1.2 },
];

// ================================================================== upper band modules (STOREY high)

/** Upper 1: Second tier of glowing frosted cryo-pods (makes tall vaults feel full of sleepers!) */
export const clinicUpperPods: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const cols = w > 2.6 ? 3 : 2;
  const pw = Math.min(0.66, (w - 0.6) / cols - 0.18);
  const ph = 0.52;
  const rows = h > 2.8 ? [0.58, 1.66] : [0.85];
  const xs = spread(-w * 0.32, w * 0.32, cols);
  const gaps: Gap[] = [];
  for (const ry of rows) for (const px of xs) gaps.push({ x: px, y: ry, w: pw, h: ph, round: 0.075 });
  clinicFace(m, w, h, p, gaps, { dado: false, rail: false, stripe: false });
  gaps.forEach((g, idx) => podWindow(m, g.x, g.y, g.w, g.h, p, v + idx + 1, v + idx, {}));
  m.light([0, h * 0.5, D + 0.6], POD_BLUE, 0.95, 5.8);
});

/** Upper 2: Horizontal frosted cryo header manifold with riveted duct, insulated pipes and hanging icicles */
export const clinicUpperFrostDuct: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  clinicFace(m, w, h, p, [], { dado: false, rail: false, stripe: false, crack: true });
  const st = steelOf(p);
  slab(m, w, 0.62, 0.24, trimOf(p), [0, h * 0.56, D], { bevel: 0.02 });
  fielded(m, w - 0.4, 0.44, trimOf(p), [0, h * 0.56 + 0.09, D + 0.24], { rim: 0.04, rise: 0.015 });
  for (const fx of [-w * 0.34, w * 0.34]) {
    slab(m, 0.06, 0.68, 0.27, st, [fx, h * 0.53, D], { bevel: 0.008 });
    studs(m, [[fx, h * 0.62, D + 0.272], [fx, h * 0.82, D + 0.272], [fx, h * 1.02, D + 0.272]], 0.012, st, 5);
  }
  for (const [ry, r, c] of [[h * 0.24, 0.072, 0x72a2b4], [h * 0.42, 0.044, 0x9ab8c4]] as Array<[number, number, number]>) {
    wallPipe(m, [[-w / 2, ry], [w / 2, ry]], r, M.paint(c, { wear: 0.4 }), r + 0.04, { clip: st, z: D, every: 1.4 });
    icicles(m, -w * 0.35, w * 0.35, ry - r, D + r + 0.04, 5);
  }
  void v;
});

/** Upper 3: Wide frosted clerestory surgical glass strip */
export const clinicUpperClerestory: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const gw = Math.min(2.4, w - 0.56);
  const gh = Math.min(1.15, h - 1.1);
  const gy = (h - gh) / 2;
  clinicFace(m, w, h, p, [{ x: 0, y: gy, w: gw, h: gh, round: 0.08 }], { dado: false, rail: false, stripe: false });
  const st = steelOf(p);
  const lit = v % 4 !== 3;
  m.plate(roundRect(gw - 0.02, gh - 0.02, 0.075, 3), 0.01, lit ? M.glow(0xc6eef8, 0.95) : M.gloss(0x16242a), { at: [0, gy + gh / 2, 0.04], bevel: 0 });
  for (const x of [-gw * 0.25, gw * 0.25]) slab(m, 0.036, gh, 0.04, st, [x, gy, D - 0.04], { bevel: 0.006 });
  m.plate(roundRect(gw + 0.12, gh + 0.12, 0.11, 3), 0.04, st, { at: [0, gy + gh / 2, D - 0.015], holes: [roundRect(gw - 0.01, gh - 0.01, 0.075, 3)], bevel: 0.01 });
  if (lit) m.light([0, gy + gh / 2, D + 0.55], COOL_LIGHT, 0.9, 5.6);
});

/** Upper 4: Wide stainless HEPA return plenum */
export const clinicUpperLouvre: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  clinicFace(m, w, h, p, [], { dado: false, rail: false, stripe: false });
  louvre(m, Math.min(2.1, w - 0.6), Math.min(1.25, h - 1.0), steelOf(p), [0, (h - Math.min(1.25, h - 1.0)) / 2, D], { slats: 11, frame: 0.055 });
  void v;
});

/** Upper 5: Bold upper ward colour stripe and conduit chase */
export const clinicUpperSign: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  clinicFace(m, w, h, p, [], { dado: false, rail: false, stripe: false, crack: true });
  const bw = Math.min(2.55, w - 0.3);
  m.print(clinicWardSign[v % clinicWardSign.length], bw, 0.48, { at: [0, h * 0.5, D + 0.006] });
  wallPipe(m, [[-w / 2, h * 0.8], [w / 2, h * 0.8]], 0.035, steelOf(p), 0.055, { clip: trimOf(p), z: D, every: 1.5 });
});

/** Upper 6: Upper recessed stainless cryo-canister niche behind safety bars */
export const clinicUpperCanisters: ClinicMod = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const gw = Math.min(1.85, w - 0.72);
  const gh = Math.min(1.5, h - 0.9);
  const gy = (h - gh) / 2;
  clinicFace(m, w, h, p, [{ x: 0, y: gy, w: gw, h: gh }], { dado: false, rail: false, stripe: false });
  const st = steelOf(p);
  pane(m, gw, gh, M.paint(0x28363c), [0, gy, 0.02]);
  for (const cx of spread(-gw * 0.34, gw * 0.34, 4)) {
    m.cyl(0.11, gh - 0.24, M.paint(0x6c9eb0, { wear: 0.35 }), { at: [cx, gy + 0.08, 0.13], sides: 10 });
    m.cyl(0.04, 0.12, st, { at: [cx, gy + gh - 0.16, 0.13], sides: 8 });
  }
  bars(m, spread(-gw / 2 + 0.12, gw / 2 - 0.12, 7), gy + 0.04, gy + gh - 0.04, D - 0.02, 0.018, st);
  void v;
});

const UPPER_MODULES = [
  { it: clinicUpperPods, weight: 2.2 },
  { it: clinicUpperFrostDuct, weight: 1.3 },
  { it: clinicUpperClerestory, weight: 1.4, when: (b: Bay) => b.w > 2.3 },
  { it: clinicUpperLouvre, weight: 1.0 },
  { it: clinicUpperSign, weight: 1.0 },
  { it: clinicUpperCanisters, weight: 1.1, when: (b: Bay) => b.w > 2.3 },
];

// ================================================================== rounded pilasters, lamps, bands

/** Rounded brushed-stainless pilaster hiding curved wall joints, with rubber bumper collar */
export const clinicPost = prop((m, h: number, p: ClinicPaint) => {
  const st = steelOf(p);
  const d = D + 0.04;
  // Half-round stainless column profile
  m.lathe([[0, 0], [0.14, 0], [0.14, h], [0, h]], st, { at: [0, 0, d - 0.04], sides: 10, arc: 180, rot: [0, -90, 0] });
  slab(m, 0.28, h, d - 0.035, trimOf(p), [0, 0, 0], { bevel: 0.008 });
  // Dark rubber hospital scuff-guard collars at skirting and trolley height
  m.lathe([[0.142, 0], [0.156, 0.01], [0.156, 0.15], [0.142, 0.16]], rubberDark, { at: [0, 0, d - 0.04], sides: 10, arc: 180, rot: [0, -90, 0] });
  if (h > 1.2) m.lathe([[0.142, 0], [0.158, 0.012], [0.158, 0.11], [0.142, 0.12]], rubberDark, { at: [0, 0.87, d - 0.04], sides: 10, arc: 180, rot: [0, -90, 0] });
});

/** Accent Cryo Conduit Pier (every 4 to 6 bays): wide rounded stainless casing with frosted coolant sight-glass */
export const clinicPier = prop((m, h: number, p: ClinicPaint) => {
  const st = steelOf(p);
  const d = D + 0.1;
  slab(m, 0.44, h, d, st, [0, 0, 0], { bevel: 0.035 });
  slab(m, 0.48, 0.18, d + 0.02, rubberDark, [0, 0, 0], { bevel: 0.015 });
  if (h > 2.2) {
    slab(m, 0.08, h - 1.6, 0.02, M.glow(0x88dcf0, 1.4, 'pulse'), [0, 1.28, d - 0.006], { bevel: 0 });
    for (const y of [0.88, DADO + 0.06, h - 0.3]) slab(m, 0.48, 0.045, d + 0.02, trimOf(p), [0, y, 0], { bevel: 0.008 });
  }
});

/** Smooth rounded stainless outer corner guard cylinder */
export const clinicCorner = prop((m, h: number, r: number, p: ClinicPaint) => {
  const st = steelOf(p);
  m.lathe([[r, 0], [r, h]], st, { sides: 16 });
  for (const [y, ch] of [[0, 0.18], [0.86, 0.14], [h - 0.16, 0.16]]) {
    if (y < h - 0.04) m.lathe([[r, 0], [r + 0.022, 0.012], [r + 0.022, ch - 0.012], [r, ch]], rubberDark, { at: [0, y, 0], sides: 16 });
  }
});

/** Rounded hooded hospital fluorescent wall light bar, projecting 0.18 m; centred at y = 0 */
export const clinicLamp = prop((m, state: LampState, p: ClinicPaint) => {
  const st = steelOf(p);
  slab(m, 0.72, 0.12, 0.05, st, [0, -0.06, 0], { bevel: 0.018 });
  slab(m, 0.64, 0.072, 0.085, bulb(0xd8f4fc, 2.8, state), [0, -0.036, 0.048], { bevel: 0.02 });
  for (const s of [-1, 1]) slab(m, 0.045, 0.095, 0.135, st, [s * 0.34, -0.048, 0], { bevel: 0.01 });
  if (state !== 'dark') m.light([0, -0.08, 0.42], COOL_LIGHT, state === 'faulty' ? 1.0 : 2.1, 7.2);
});

/** Band between ground and upper cryo decks: clean stainless coping and coolant trim */
export const clinicBand = prop((m, w: number, h: number, p: ClinicPaint) => {
  slab(m, w, h, D + 0.02, trimOf(p), [0, 0, 0], { bevel: 0.008 });
  moulding(m, w, PROFILE.bump(h * 0.48, 0.09), steelOf(p), [0, h * 0.26, D + 0.02]);
});

/** Ceiling cove cornice where tiled wall meets the ceiling */
export const clinicCrown = prop((m, w: number, h: number, p: ClinicPaint) => {
  const ch = Math.min(0.52, h);
  slab(m, w, ch, D + 0.03, trimOf(p), [0, 0, 0], { bevel: 0.008 });
  moulding(m, w, PROFILE.sill(ch * 0.55, 0.14), steelOf(p), [0, ch * 0.45, D + 0.03]);
});

/** High band above 9 m: cheap (~100 tris/bay), cool insulated cryo-vault hull plating with frosty header pipe */
export const clinicHigh = prop((m, w: number, h: number, p: ClinicPaint, v: number) => {
  const cold = M.paint(new THREE.Color(p.trim).multiplyScalar(0.58).getHex(), { metal: 0.25, rough: 0.46, wear: 0.3 });
  const dark = M.paint(new THREE.Color(p.trim).multiplyScalar(0.42).getHex(), { metal: 0.3, rough: 0.5, wear: 0.35 });
  const tiers = Math.max(1, Math.round(h / 4.6));
  const th = h / tiers;
  for (let i = 0; i < tiers; i++) {
    const y = i * th;
    fielded(m, w - 0.26, th - 0.22, cold, [0, y + 0.11, 0.02], { rim: 0.12, rise: 0.07 });
    moulding(m, w, PROFILE.strip(0.16, 0.14), dark, [0, y + th - 0.12, 0]);
  }
  if (v % 3 === 1) m.cyl(0.2, h, M.paint(0x527a88, { wear: 0.35 }), { at: [w * 0.2, 0, 0.26], open: true, sides: 8 });
});

/** Plain tiled panel (for areas around openings, ramps, tight bays) */
export const clinicPlain = prop((m, w: number, h: number, p: ClinicPaint, dado: boolean = true) => {
  clinicFace(m, w, h, p, [], { dado, rail: dado, stripe: dado && h > 2.0 });
});

/** Simplified insulated cryo bulkhead over pits/water */
export const clinicOverPit = prop((m, w: number, h: number, p: ClinicPaint) => {
  slab(m, w, h, 0.15, trimOf(p), [0, 0, 0], { bevel: 0.01 });
  if (h > 1.2 && w > 0.9) fielded(m, w - 0.32, h - 0.36, upperMat(p), [0, 0.18, 0.15], { rim: 0.05, rise: 0.016 });
  slab(m, w, 0.05, 0.18, steelOf(p), [0, h - 0.06, 0], { bevel: 0.008 });
});

/** Low parapet under 3 m: pale green tile, stainless bump rail, rounded brushed stainless bullnose coping */
export const clinicParapet = prop((m, w: number, h: number, p: ClinicPaint) => {
  const d = 0.14;
  slab(m, w, h - 0.1, d, lowerMat(p), [0, 0, 0], { bevel: 0.008 });
  cover(m, TILE_LOWER, [1.6, 1.6], [{ x0: -w / 2, x1: w / 2, y0: 0.16, y1: h - 0.1 }], d);
  moulding(m, w, PROFILE.skirting(0.16, 0.04), rubberDark, [0, 0, d]);
  if (h > 1.1) moulding(m, w, PROFILE.bump(0.085, 0.05), steelOf(p), [0, 0.86, d]);
  moulding(m, w, PROFILE.bump(0.12, d + 0.08), steelOf(p), [0, h - 0.12, 0]);
});

/** Brushed stainless handrail following stairs or coil ramps */
export const clinicStairRail = prop((m, w: number, slope: number, p: ClinicPaint) => {
  const y = (x: number): number => 0.94 + slope / 2 + (x / w) * slope;
  const st = steelOf(p);
  m.tube([[-w / 2, y(-w / 2), D + 0.1], [w / 2, y(w / 2), D + 0.1]], 0.024, st);
  for (const x of [-w * 0.32, w * 0.32]) m.tube([[x, y(x) - 0.06, D], [x, y(x) - 0.06, D + 0.1], [x, y(x), D + 0.1]], 0.011, st, { corner: 0.025, sides: 6 });
});

// ================================================================== the style

export interface ClinicOptions {
  /** Which bays to dress; default all */
  where?: (bay: WallBay) => boolean;
  /** Ward colour palettes */
  palettes?: ClinicPaint[];
  /** Min and max bays between fluorescent wall lamps */
  lamps?: [number, number];
}

/** Deals ground floor modules of this style, for other styles that want a few of them */
export const clinicMain = (rnd: () => number): ((b: Bay) => ClinicMod | null) => dealer<ClinicMod>(rnd, MAIN_MODULES, 6);

/** Chilled tiled hospital and cryo-vault wall style for Cryo Med-Bay and The Coil */
export function clinicWalls(stage: Stage, opts: ClinicOptions = {}): void {
  const rnd = stage.rnd;
  const palettes = opts.palettes ?? CLINIC_PALETTES;
  const main = dealer(rnd, MAIN_MODULES, 6);
  const upper = dealer(rnd, UPPER_MODULES, 4);
  const lampNow = nowAndThen(rnd, ...(opts.lamps ?? [2, 4]));
  const accentNow = nowAndThen(rnd, 4, 6);

  for (const line of survey(stage, { where: opts.where })) {
    const pals: ClinicPaint[] = [];
    let left = 0;
    let cur = palettes[Math.floor(rnd() * palettes.length)];
    for (const b of line.bays) {
      if (left-- <= 0 || b.right.kind === 'outer') {
        left = 5 + Math.floor(rnd() * 5);
        cur = palettes[Math.floor(rnd() * palettes.length)];
      }
      pals.push(cur);
    }

    line.bays.forEach((b, i) => {
      const p = pals[i];
      const v = Math.floor(rnd() * 12);
      if (b.h < 3) {
        for (const r of around(b, 0, b.h)) fill(b, (w, q) => clinicParapet(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
        return;
      }
      if (b.harm === 2) {
        wreck(b, rnd, Math.min(b.h, 8.2), { skin: upperMat(p), trim: steelOf(p), depth: D });
        if (b.h > 8.2) above(b, 8.2, p, v);
        return;
      }
      const two = b.h >= UPPER + 2.0;
      const g = two ? GROUND : Math.min(GROUND, b.h - 0.36);
      const plain = Math.abs(b.slope) > 0.3 || !b.footed;

      if (!b.footed) {
        for (const r of around(b, 0, g)) fill(b, (w, q) => clinicOverPit(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
      } else if (isClear(b, 0, g) && !plain && b.w > 1.9 && g > 2.5) {
        const make = main(b);
        if (make) fill(b, (w, q) => make(w, q, p, v), 0, g);
        else fill(b, (w, q) => clinicPlain(w, q, p, true), 0, g);
      } else {
        for (const r of around(b, 0, g)) fill(b, (w, q) => clinicPlain(w, q, p, r.y0 < 0.1), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
        if (plain && b.footed && isClear(b, 0, g)) b.spot.put(clinicStairRail(snap(b.w), snap(Math.abs(b.slope), 0.1) * Math.sign(-b.slope), p), 0, 0, 0, { solid: false });
      }
      if (b.harm === 1) scar(b, rnd, g, D, upperMat(p));

      // Wall lamp along upper tiled frieze of ground floor (uneven rhythm, some dark or faulty)
      if (b.footed && b.harm < 2 && isClear(b, g - 0.65, g) && lampNow()) {
        b.spot.put(clinicLamp(lampState(rnd, b.harm ? 0.45 : 0.15, 0.14), p), 0, D + 0.005, 0, { y: g - 0.32, solid: false });
      }

      if (!two) {
        const ch = b.h - g;
        if (ch > 0.12) for (const r of around(b, g, b.h)) fill(b, (w, q) => clinicCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });
        return;
      }
      for (const r of around(b, g, UPPER)) fill(b, (w, q) => clinicBand(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });

      const y1 = Math.min(UPPER + STOREY, b.h - 0.46);
      if (isClear(b, UPPER, y1) && b.w > 1.9 && y1 - UPPER > 1.9) {
        const make = upper(b);
        if (make) fill(b, (w, q) => make(w, q, p, v + 2), UPPER, y1);
      } else {
        for (const r of around(b, UPPER, y1)) fill(b, (w, q) => clinicPlain(w, q, p, false), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
      }
      if (b.harm < 2 && isClear(b, y1 - 0.6, y1) && lampNow()) {
        b.spot.put(clinicLamp(lampState(rnd, 0.25, 0.12), p), 0, D + 0.005, 0, { y: y1 - 0.28, solid: false });
      }

      const ch = Math.min(0.5, b.h - y1);
      if (ch > 0.12) for (const r of around(b, y1, y1 + ch)) fill(b, (w, q) => clinicCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });
      above(b, y1 + ch, p, v);
    });

    line.joints.forEach((j) => joint(j, pals, line.bays));
  }

  function above(b: Bay, y: number, p: ClinicPaint, v: number): void {
    if (b.h - y < 0.6) return;
    const crownTop = b.h - 0.45;
    if (crownTop - y > 1.0) {
      for (const r of around(b, y, crownTop, 0.5)) fill(b, (w, q) => clinicHigh(w, q, p, v), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 1 });
      if (crownTop - y > 2.0 && isClear(b, y + 0.2, y + 0.9) && v % 3 === 0) {
        fill(b, (w) => cableRun(w, 1 + (v % 5)), y + 0.2, y + 0.7, { step: 0.5 });
      }
      for (const r of around(b, crownTop, b.h, 0.3)) fill(b, (w, q) => clinicCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.1 });
    } else {
      for (const r of around(b, y, b.h, 0.3)) fill(b, (w, q) => clinicCrown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.1 });
    }
  }

  function joint(j: Joint, pals: ClinicPaint[], bays: Bay[]): void {
    if (j.harm === 2 || j.h < 0.8) return;
    const at = Math.max(0, bays.indexOf((j.bays[0] ?? j.bays[1])!));
    const p = pals[at];
    if (j.h < 3) {
      j.spot.put(clinicParapetPost(snap(j.h, 0.1), p), 0, 0, 0, { solid: false });
      return;
    }
    const two = j.h >= UPPER + 2.0;
    const gH = snap(two ? GROUND : Math.min(GROUND, j.h - 0.36), 0.1);
    const inner = j.kind === 'inner';
    const low = !cutThrough(j, 0, gH);
    const high = two && !cutThrough(j, UPPER, UPPER + STOREY);
    const zOff = inner ? 0.08 : 0;
    const accent = !inner && j.kind === 'flat' && accentNow();
    if (j.kind === 'outer') {
      const k = Math.max(0.16, (D + 0.06) / Math.max(0.5, Math.cos((Math.abs(j.bend) * Math.PI) / 360)));
      j.spot.put(clinicCorner(snap(two ? Math.min(UPPER + STOREY, j.h - 0.46) : gH, 0.1), snap(Math.min(0.52, k), 0.05), p), 0, 0, 0, { solid: false });
    } else if (accent) {
      if (low) j.spot.put(clinicPier(gH, p), 0, zOff, 0, { solid: false });
      if (high) j.spot.put(clinicPier(snap(Math.min(STOREY, j.h - UPPER - 0.46), 0.1), p), 0, zOff, 0, { y: UPPER, solid: false });
    } else {
      if (low) j.spot.put(clinicPost(gH, p), 0, zOff, 0, { solid: false });
      if (high) j.spot.put(clinicPost(snap(Math.min(STOREY, j.h - UPPER - 0.46), 0.1), p), 0, zOff, 0, { y: UPPER, solid: false });
    }
  }
}

const clinicParapetPost = prop((m, h: number, p: ClinicPaint) => {
  m.lathe([[0, 0], [0.12, 0], [0.12, h], [0, h]], steelOf(p), { at: [0, 0, 0.1], sides: 10, arc: 180, rot: [0, -90, 0] });
});

// ================================================================== samples

export const samples = (): Samples => {
  const [a, b, c] = CLINIC_PALETTES;
  const G = GROUND;
  return {
    'pod bank': clinicPodBank(3.2, G, a, 0),
    'pod crane': clinicPodBank(3.2, G, b, 5),
    'pim pod': clinicPimPod(3.2, G, a, 0),
    cabinet: clinicCabinet(3.2, G, c, 0),
    basin: clinicBasin(3.2, G, a, 0),
    'sliding door': clinicSlidingDoor(3.2, G, b, 0),
    'frost chase': clinicFrostChase(3.2, G, a, 0),
    'light box': clinicLightBox(3.2, G, c, 1),
    'air outlet': clinicAirOutlet(3.2, G, a, 0),
    'ward band': clinicWardBand(3.2, G, b, 1),
    'oxygen panel': clinicOxygenPanel(3.2, G, c, 0),
    'triage window': clinicTriageWindow(3.2, G, a, 0),
    locker: clinicLocker(3.2, G, b, 0),
    monitor: clinicMonitorBay(3.2, G, a, 0),
    'plain wall': clinicPlainWall(3.2, G, c, 0),
    'upper pods': clinicUpperPods(3.2, STOREY, a, 0),
    'upper frost': clinicUpperFrostDuct(3.2, STOREY, b, 0),
    'upper glass': clinicUpperClerestory(3.2, STOREY, c, 0),
    'upper louvre': clinicUpperLouvre(3.2, STOREY, a, 0),
    'upper sign': clinicUpperSign(3.2, STOREY, b, 2),
    'upper canisters': clinicUpperCanisters(3.2, STOREY, a, 0),
    post: clinicPost(G, a),
    pier: clinicPier(G, b),
    'corner guard': clinicCorner(G, 0.32, a),
    lamp: { width: 0.8, build: (s) => s.put(clinicLamp('steady', a), 0, 0, 0, { y: 1.5 }) },
    parapet: clinicParapet(3.2, 1.5, a),
  };
};
