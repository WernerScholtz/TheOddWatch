import type { Samples } from '../props/library';
import { M } from '../stage/matter';
import { type Model, type V3, arc, prop, roundRect } from '../stage/model';
import { FONT, type PrintRef, lines, paper, print, scuff, stripes, tape, text } from '../stage/prints';
import type { Stage, WallBay } from '../stage/stage';
import {
  CLAWS, OIL_RUNS, RUST_RUNS, SCRAPES, SPLASH, Skin, type V2, around, bar, block, bolts, chain, channel, column, front, gauge, handwheel, moulding, rim, rivets, round, shadeBelow, slab, slabInto, steps, stub, upright, waves, wire,
} from './kit2';
import { type Piece, type WallStyle, compose } from './kit2walk';
import { tornWall } from './torn';

/**
 * Freight: the walls of the docks. Rolled steel frames, corrugated and riveted plate under layers of old paint,
 * roller doors taller than a man, bumper rails that forklifts have been leaning on for two hundred years.
 */

export interface FreightLook {
  /** Main paint of the plating */
  paint: number;
  /** The coat below it, and patches */
  old: number;
  /** Above 4.5 m, where nobody bothered with colours: the same all along the dock keeps the whole wall calm */
  upper: number;
  /** Frames and ribs */
  frame: number;
  /** Bumpers, edges, numbers */
  accent: number;
}

/** Colour sets that follow each other along the dock */
export const FREIGHT_LOOKS: FreightLook[] = [
  { paint: 0x46565e, old: 0x6d4032, upper: 0x454d4e, frame: 0x2b343a, accent: 0xa9781f },
  { paint: 0x6a6656, old: 0x43565a, upper: 0x454d4e, frame: 0x2b3236, accent: 0xa9781f },
  { paint: 0x3a4f4c, old: 0x77705c, upper: 0x454d4e, frame: 0x2b343a, accent: 0xa9781f },
  { paint: 0x57392f, old: 0x54616a, upper: 0x454d4e, frame: 0x2b3236, accent: 0xa9781f },
];

const IRON = 0x24292d;
const dark = M.paint(0x0c0e10, { rough: 0.9, wear: 0 });
const steel = M.steel(0x777d7e, { wear: 0.6 });
const bright = M.steel(0x9a9d9c);
const iron = M.cast(IRON, { wear: 0.5 });
const rubber = M.rubber(0x17181a);
const paintOf = (c: number, wear = 0.6) => M.paint(c, { wear });

const WORDS = '#d6cfba';

const small = new Map<string, PrintRef>();
/** Small stencilled plate; made once per wording */
function label(words: string[], w = 224, h = 96, ink = WORDS, back?: string): PrintRef {
  const key = `w2-label-${words.join('|')}-${back ?? ''}`;
  let p = small.get(key);
  if (!p) {
    p = print(key, w, h, (g, pw, ph, rnd) => {
      if (back) {
        g.fillStyle = back;
        g.fillRect(0, 0, pw, ph);
      }
      const n = words.length;
      const size = Math.min(ph / (n + 0.5), 46);
      words.forEach((t, i) => text(g, t, 10, ph / 2 + (i - n / 2 + 0.78) * size * 1.12, i === 0 ? size : size * 0.78, ink, { weight: 700, maxW: pw - 20, track: 1 }));
      scuff(g, pw, ph, rnd, 0.35);
    });
    small.set(key, p);
  }
  return p;
}

const numbers = new Map<string, PrintRef>();
/** One big stencil figure or letter with the bridges of a real stencil */
export function bigStencil(ch: string, ink = WORDS): PrintRef {
  const key = `w2-big-${ch}-${ink}`;
  let p = numbers.get(key);
  if (!p) {
    p = print(key, 136, 200, (g, w, h, rnd) => {
      g.fillStyle = ink;
      g.textAlign = 'center';
      g.font = `700 236px ${FONT.sign}`;
      const wide = g.measureText(ch).width;
      g.save();
      g.translate(w / 2, h - 16);
      g.scale(Math.min(1, (w - 10) / wide), 1);
      g.fillText(ch, 0, 0);
      g.restore();
      if ('0689BDOPQRA'.includes(ch)) g.clearRect(w / 2 - 4, 0, 8, h);
      scuff(g, w, h, rnd, 1.1);
    });
    numbers.set(key, p);
  }
  return p;
}

const HAZARD = print('w2-hazard', 256, 40, (g, w, h, rnd) => {
  stripes(g, 0, 0, w, h, '#a07618', '#191816', 26);
  scuff(g, w, h, rnd, 1);
});

/** Flat plating behind everything, with a little dirt at its foot */
function base(m: Model, w: number, h: number, color: number, d = 0.04): void {
  slab(m, w, h, d, paintOf(color, 0.45), { bevel: 0.008 });
}

function runs(m: Model, w: number, h: number, z: number, v: number): void {
  const p = [RUST_RUNS[0], OIL_RUNS, RUST_RUNS[1]][v % 3];
  m.print(p, w * 0.7, Math.min(h * 0.75, 2.2), { at: [(m.random() - 0.5) * w * 0.25, h - Math.min(h * 0.75, 2.2) / 2 - 0.05, z] });
}

// ------------------------------------------------------------------ main panels

/** Corrugated sheet in a channel frame, sometimes with a welded patch */
export const corrugated = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  upright(m, waves(w, 0.23, 0.075), h, paintOf(k.paint, 0.55), { crease: 20, bevel: 0.01 });
  const c = paintOf(k.frame);
  moulding(m, [[0, 0], [0.13, 0], [0.13, 0.05], [0.1, 0.09], [0, 0.09]], w, c);
  moulding(m, [[0, h - 0.1], [0.12, h - 0.1], [0.12, h], [0, h]], w, c);
  if (h > 2) moulding(m, bar(0.12, h * 0.52, h * 0.52 + 0.07), w, c);
  if (v === 1 && h > 2) {
    const [pw, ph] = [0.95, 0.8];
    slab(m, pw, ph, 0.03, paintOf(k.old, 0.8), { at: [-w * 0.18, h * 0.16, 0.095], rot: [0, 0, 2.5] });
    rivets(m, around(-w * 0.18, h * 0.16, 0.124, pw, ph, 0.22, 0.06), steel);
  }
  runs(m, w, h, 0.1, v);
  if (h > 2 && v !== 1) m.print(label([['Load to line', 'Hands clear', 'No parking'][v % 3], ['Dock 9', 'M. Rourke', 'Not even you, Eddo'][v % 3]]), 0.95, 0.4, { at: [w * 0.2, h * 0.74, 0.1] });
});

/** Riveted plates that overlap like scales */
export const riveted = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const cols = v === 1 ? [-0.5, 0.12, 0.5] : [-0.5, -0.1, 0.5];
  const rows = h > 2.4 ? [0, v === 2 ? 0.36 : 0.55, 1] : [0, 1];
  const heads: V3[] = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < 2; c++) {
      const [x0, x1] = [cols[c] * w, cols[c + 1] * w];
      const [y0, y1] = [rows[r] * h, rows[r + 1] * h];
      const up = (r + c) % 2 === 1;
      const d = up ? 0.045 : 0.022;
      const pw = x1 - x0 + (up ? 0.05 : -0.01);
      slab(m, pw, y1 - y0 - 0.008, d, paintOf(r === 1 && c === v % 2 ? k.old : k.paint, up ? 0.7 : 0.5), { at: [(x0 + x1) / 2, y0 + 0.004, 0.04], bevel: 0.006 });
      if (up) heads.push(...around((x0 + x1) / 2, y0, 0.04 + d, pw, y1 - y0, 0.24, 0.045));
    }
  }
  rivets(m, heads, paintOf(k.paint, 0.9));
  runs(m, w, h, 0.09, v + 1);
});

/** Steel frame with crossed ties over dark sheet */
export const braced = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  upright(m, waves(w, 0.34, 0.04), h, paintOf(v === 1 ? k.old : 0x2b3135, 0.4), { crease: 20 });
  const f = paintOf(k.frame);
  const b = 0.11;
  const len = Math.hypot(w - 0.3, h - 0.3);
  const a = (Math.atan2(h - 0.3, w - 0.3) * 180) / Math.PI;
  for (const s of [-1, 1]) {
    const at: V3 = [0, h / 2, s > 0 ? 0.09 : 0.14];
    moulding(m, [[0, -b / 2], [0.07, -b / 2], [0.07, -b / 2 + 0.03], [0.03, -b / 2 + 0.03], [0.03, b / 2], [0, b / 2]], len, f, { at, rot: [0, 0, s * a], bevel: 0.006 });
  }
  slab(m, 0.44, 0.44, 0.03, f, { at: [0, h / 2 - 0.22, 0.205], rot: [0, 0, 0] });
  bolts(m, [[-0.14, h / 2 - 0.14, 0.235], [0.14, h / 2 - 0.14, 0.235], [-0.14, h / 2 + 0.14, 0.235], [0.14, h / 2 + 0.14, 0.235]], steel);
  for (const sx of [-1, 1]) {
    for (const sy of [0, 1]) {
      const y = sy ? h : 0;
      const q: V2[] = [[0, 0], [0.42, 0], [0.42, 0.1], [0.1, 0.42], [0, 0.42]];
      m.plate(q.map(([x, yy]) => [-sx * (x - w / 2), sy ? y - yy : yy] as V2), 0.025, f, { at: [0, 0, 0.19], bevel: 0 });
    }
  }
  runs(m, w, h, 0.075, v);
});

/** Ventilator: a round mouth with a guard and still blades behind it, louvres beside it */
export const ventilator = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const r = Math.min(w * 0.36, h * 0.38);
  const y = h * 0.54;
  const box = r * 2 + 0.34;
  const f = paintOf(k.frame);
  m.lathe([[0, 0], [r, 0], [r, 0.02]], dark, { at: [0, y, 0.045], rot: [90, 0, 0], sides: 16 });
  m.plate([[-box / 2, -box / 2], [box / 2, -box / 2], [box / 2, box / 2], [-box / 2, box / 2]], 0.26, f, { at: [0, y, 0.04], holes: [arc(0, 0, r, 0, 345, 23)], bevel: 0.015 });
  bolts(m, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * (box / 2 - 0.09), y + b * (box / 2 - 0.09), 0.3]), steel);
  if (v !== 9) m.add(fanBlades(r * 0.92, v % 3), { at: [0, y, 0.14] });
  for (const t of [0.4, 0.72, 1]) wire(m, Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6) * r * t, Math.sin((i * Math.PI) / 6) * r * t, 0] as V3), 0.011, steel, { at: [0, y, 0.31], closed: true });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4 + 0.39;
    wire(m, [[-Math.cos(a) * r * 1.04, -Math.sin(a) * r * 1.04, 0], [Math.cos(a) * r * 1.04, Math.sin(a) * r * 1.04, 0]], 0.012, steel, { at: [0, y, 0.315] });
  }
  m.print(OIL_RUNS, box * 0.8, Math.min(1.1, y - box / 2), { at: [0, y - box / 2 - Math.min(1.1, y - box / 2) / 2, 0.044] });
  m.print(HAZARD, box, 0.1, { at: [0, y + box / 2 - 0.075, 0.303] });
});

/** Blades of the ventilator, turning about Z; an actor for the ones that still run */
export const fanBlades = prop((m, r: number, lean: number) => {
  const blade = M.steel(0x5d6264, { wear: 0.9 });
  for (let i = 0; i < 5; i++) {
    const a = i * 72 + lean * 21;
    m.surface(2, 3, (u, q) => {
      const rr = r * (0.2 + q * 0.78);
      const t = (u - 0.5) * (0.5 + q * 0.32);
      return [Math.sin(t) * rr, Math.cos(t) * rr, (u - 0.5) * 0.13 * (1.3 - q * 0.5)];
    }, blade, { rot: [0, 0, a], leaf: true });
  }
  m.lathe([[r * 0.24, -0.05], [r * 0.24, 0.05], [r * 0.12, 0.1], [0, 0.11]], paintOf(0x7a2f22, 0.8), { rot: [90, 0, 0], sides: 9 });
});

/** Wall of upright pipes with flanges, a valve, clamps and a gauge */
export const pipeBank = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const tones = [0x6f7577, 0x7a4a2c, 0x596468, k.accent, 0x4d5a4c];
  const rs = [0.13, 0.075, 0.1, 0.055, 0.15, 0.06];
  let x = -w * 0.4;
  const list: Array<[number, number]> = [];
  for (let i = 0; x < w * 0.38; i++) {
    const r = rs[(i + v * 2) % rs.length];
    x += r;
    const z = 0.08 + r;
    list.push([x, z]);
    const mat = paintOf(tones[(i + v) % tones.length], 0.7);
    upright(m, front(z, x, r, r > 0.09 ? 6 : 4), h, mat, { crease: 60 });
    const jy = h * (0.22 + ((i * 0.37 + v * 0.21) % 0.6));
    stub(m, r * 1.55, 0.09, mat, { at: [x, jy, z], sides: 9, bevel: 0 });
    if (i % 3 === 1) {
      const vy = h * (i % 2 ? 0.42 : 0.6);
      stub(m, r * 1.7, 0.22, iron, { at: [x, vy - 0.11, z], sides: 10, bevel: 0.03 });
      stub(m, 0.02, 0.12, steel, { at: [x, vy, z + r], rot: [90, 0, 0], sides: 6 });
      m.add(handwheel(0.13, 0x8a5a1c), { at: [x, vy, z + r + 0.06] });
    }
    x += r + 0.07;
  }
  for (const y of [h * 0.12, h * 0.87]) {
    slab(m, w * 0.92, 0.07, 0.035, iron, { at: [-0.02, y, 0.04] });
    for (const [px, z] of list) moulding(m, front(z, 0, z - 0.074, 4).map(([o, q]): V2 => [o, q]), 0.05, steel, { at: [px, y + 0.035, 0], rot: [0, 0, 90], crease: 80 });
  }
  if (x < w * 0.44) m.add(gauge(0.1, 0.3 + v * 0.2), { at: [w * 0.43, h * 0.55, 0.05] });
  m.print(label([['Bilge out', 'Fresh water', 'Hydraulic 3'][v % 3]], 224, 56), 0.7, 0.175, { at: [w * 0.05, h * 0.95, 0.043] });
});

/** Switch cabinets with vents, levers, lamps and the cables that feed them */
export const switchgear = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const doors = v === 1 ? [0.42, 0.42, 0.42] : [0.62, 0.36, 0.36];
  const top = Math.min(h - 0.5, 2.35);
  let x = -0.68;
  const box = M.paint(v === 2 ? 0x59675f : 0x70766f, { wear: 0.5 });
  slab(m, 1.5, top + 0.06, 0.24, box, { at: [0, 0.02, 0.04], bevel: 0.02 });
  doors.forEach((d, i) => {
    slab(m, d - 0.03, top - 0.12, 0.03, box, { at: [x + d / 2, 0.1, 0.28], bevel: 0.012 });
    const sk = new Skin();
    for (let q = 0; q < 5; q++) slabInto(sk, x + d / 2, 0.24 + q * 0.055, 0.31, d * 0.6, 0.03, 0.014, 0.006);
    sk.into(m, dark);
    block(m, 0.03, 0.16, 0.035, bright, { at: [x + d - 0.075, top * 0.5, 0.31], bevel: 0.008 });
    if (i !== 1 || v === 1) {
      block(m, 0.13, 0.2, 0.04, iron, { at: [x + d / 2 - 0.04, top * 0.66, 0.31] });
      wire(m, [[x + d / 2 - 0.04, top * 0.66 + 0.1, 0.35], [x + d / 2 - 0.04, top * 0.66 + (i ? 0.2 : 0.02), 0.44]], 0.014, M.paint(0x8a2a1e, { wear: 0.7 }));
    }
    stub(m, 0.018, 0.02, M.glow(i === 1 ? 0xff9a3c : 0xc8e2ff, 1.6, i === 1 ? 'pulse' : 'battery'), { at: [x + d * 0.3, top * 0.86, 0.31], rot: [90, 0, 0], sides: 6 });
    x += d + 0.02;
  });
  m.print(label([['Crane supply', 'Door motors', 'Lights, bay 2'][v % 3], ['440 volts of no', 'Ask first', 'The switch is upside down'][v % 3]], 256, 84, '#191816', '#b98a2a'), 0.62, 0.2, { at: [-0.1, top + 0.24, 0.043] });
  for (const [px, r] of [[-0.55, 0.045], [-0.4, 0.03], [0.1, 0.045], [0.5, 0.03]] as V2[]) upright(m, front(0.12, px, r, 4), h - top - 0.05, rubber, { at: [0, top + 0.05, 0], crease: 60 });
  if (w > 2.6) {
    block(m, 0.4, 0.5, 0.14, box, { at: [w / 2 - 0.42, h * 0.45, 0.11], bevel: 0.015 });
    wire(m, [[w / 2 - 0.42, h * 0.45, 0.11], [w / 2 - 0.42, 0.35, 0.1], [0.72, 0.35, 0.1]], 0.022, rubber, { corner: 0.12 });
  }
  shadeBelow(m, 0, 0.03, 0.045, 1.5, 0.02);
  m.print(SPLASH, w, 0.6, { at: [0, 0.3, 0.043] });
});

/** Hose on a reel, on a painted board, with its nozzle hung up and a drip below */
export const hoseReel = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const y = h * 0.5;
  slab(m, 1.55, Math.min(h - 0.5, 2.1), 0.03, M.paint(0x6e2a20, { wear: 0.75 }), { at: [0, y - Math.min(h - 0.5, 2.1) / 2, 0.04] });
  const c = M.paint(0x5a2018, { wear: 0.8 });
  for (const z of [0.12, 0.36]) {
    m.lathe([[0.2, 0], [0.5, 0], [0.52, 0.015], [0.5, 0.03], [0.2, 0.03]], c, { at: [-0.1, y, z], rot: [90, 0, 0], sides: 16 });
    for (let i = 0; i < 4; i++) block(m, 0.05, 0.62, 0.018, c, { at: [-0.1, y, z + 0.012], rot: [0, 0, i * 45], mid: true, bevel: 0 });
  }
  stub(m, 0.1, 0.4, steel, { at: [-0.1, y, 0.05], rot: [90, 0, 0] });
  const hose = M.cloth(v === 1 ? 0x8a8064 : 0x3a3a36);
  for (let i = 0; i < 4; i++) {
    const r = 0.27 + (i % 2) * 0.06 + (i > 1 ? 0.05 : 0);
    wire(m, Array.from({ length: 10 }, (_, q) => [-0.1 + Math.cos((q * Math.PI) / 5) * r, y + Math.sin((q * Math.PI) / 5) * r, 0.18 + i * 0.048] as V3), 0.036, hose, { closed: true });
  }
  wire(m, [[0.27, y + 0.05, 0.24], [0.34, y - 0.5, 0.24], [0.46, y - 0.9, 0.2], [0.58, y - 0.5, 0.15], [0.58, y + 0.32, 0.12]], 0.034, hose);
  m.lathe([[0.03, 0], [0.045, 0.04], [0.03, 0.1], [0.022, 0.26], [0.03, 0.28]], M.polished(0x9a7434, { wear: 0.7 }), { at: [0.58, y + 0.3, 0.12], sides: 8 });
  block(m, 0.08, 0.05, 0.12, iron, { at: [0.58, y + 0.24, 0.07] });
  m.print(label([['Sea water', 'Foam', 'Hose 4'][v % 3], ['There is no sea', 'Not for baths', 'Patch: also 1 to 3'][v % 3]], 224, 90), 0.66, 0.265, { at: [w * 0.36, y + 0.7, 0.043] });
  m.print(RUST_RUNS[0], 0.8, 0.9, { at: [-0.1, y - 1, 0.074] });
});

/** Winch in an alcove: drum with cable, gearbox, hook on a chain, and a grille over half of it */
export const winchNiche = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  const f = paintOf(k.frame);
  const [ow, oh] = [Math.min(w - 0.7, 2.1), Math.min(h - 0.9, 1.75)];
  const y0 = h * 0.5 - oh / 2;
  // Thick surround with the opening left in it
  const side = (w - ow) / 2;
  for (const s of [-1, 1]) slab(m, side, h, 0.4, paintOf(k.paint), { at: [s * (ow / 2 + side / 2), 0, 0], bevel: 0.02 });
  slab(m, ow, y0, 0.4, paintOf(k.paint), { at: [0, 0, 0], bevel: 0.02 });
  slab(m, ow, h - y0 - oh, 0.4, paintOf(k.paint), { at: [0, y0 + oh, 0], bevel: 0.02 });
  rim(m, ow + 0.24, oh + 0.24, 0.13, 0.05, f, { at: [0, y0 - 0.12, 0.39] });
  bolts(m, around(0, y0 - 0.12, 0.44, ow + 0.24, oh + 0.24, 0.5, 0.06), steel, 0.024);
  slab(m, ow, oh, 0.02, M.paint(0x15181a, { wear: 0.2 }), { at: [0, y0, 0.01], bevel: 0 });
  const cy = y0 + oh * 0.56;
  // Drum with turns of cable
  m.lathe([[0.3, 0], [0.3, 0.04], [0.17, 0.05], ...steps(0.07, 0.83, 0.055).flatMap((q): V2[] => [[0.185, q], [0.2, q + 0.027]]), [0.17, 0.9], [0.3, 0.91], [0.3, 0.95]], M.steel(0x4b4f50, { wear: 0.9 }), { at: [-0.62, cy, 0.24], rot: [0, 0, -90], sides: 12, crease: 50 });
  block(m, 0.34, 0.62, 0.34, M.paint(k.accent, { wear: 0.85 }), { at: [0.55, cy, 0.2], mid: true, bevel: 0.04 });
  stub(m, 0.13, 0.36, M.paint(0x4a5a52, { wear: 0.7 }), { at: [0.72, cy + 0.12, 0.22], rot: [0, 0, -90], sides: 14 });
  slab(m, ow - 0.2, 0.08, 0.3, iron, { at: [0, cy - 0.42, 0.02] });
  if (v !== 1) {
    wire(m, [[-0.1, cy - 0.18, 0.36], [-0.1, y0 + 0.22, 0.36]], 0.014, M.steel(0x3a3d3e));
    block(m, 0.12, 0.14, 0.08, M.paint(k.accent, { wear: 0.9 }), { at: [-0.1, y0 + 0.16, 0.36] });
    wire(m, [[-0.1, y0 + 0.16, 0.36], [-0.1, y0 + 0.08, 0.36], [-0.04, y0 + 0.01, 0.36], [0.03, y0 + 0.05, 0.36], [0.02, y0 + 0.1, 0.36]], 0.018, iron);
  } else {
    // Grille pushed half shut
    const sk = new Skin();
    for (const x of steps(0.02, ow / 2 - 0.02, 0.12)) slabInto(sk, x, y0, 0.36, 0.022, oh, 0.02, 0.004);
    for (const y of steps(y0 + 0.06, y0 + oh - 0.06, 0.55)) slabInto(sk, ow / 4, y - 0.02, 0.375, ow / 2, 0.04, 0.018, 0.004);
    sk.into(m, steel);
  }
  m.print(HAZARD, ow + 0.1, 0.16, { at: [0, y0 - 0.3, 0.403] });
  m.print(OIL_RUNS, ow * 0.6, Math.min(0.9, y0), { at: [0.2, y0 - Math.min(0.9, y0) / 2 - 0.1, 0.402] });
  m.print(label([`Winch ${v + 4}`, ['Slow', 'Slower', 'Named Doris'][v % 3]], 224, 84), 0.62, 0.23, { at: [-w * 0.24, h - 0.26, 0.403] });
});

/** Rack of straps, chains, hooks and ratchets for lashing cargo down */
export const lashingRack = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const y = Math.min(h - 0.35, 2.3);
  for (const q of [y, y - 0.95]) {
    moulding(m, bar(0.05, q, q + 0.12, 0), w * 0.9, paintOf(k.frame), { at: [0, 0, 0.04] });
    shadeBelow(m, 0, q, 0.043, w * 0.9, 0.25);
  }
  const hook = (x: number, q: number): void => {
    wire(m, [[x, q + 0.08, 0.08], [x, q + 0.06, 0.17], [x, q + 0.02, 0.2], [x, q + 0.05, 0.24], [x, q + 0.1, 0.24]], 0.013, bright);
  };
  const webbing = [0x9a6a1e, 0x4a5662, 0x6a3024];
  let x = -w * 0.4;
  for (let i = 0; x < w * 0.42; i++) {
    const kind = (i * 2 + v) % 5;
    hook(x, y);
    if (kind === 0) chain(m, [x, y + 0.02, 0.2], 0.85, M.steel(0x4d5052, { wear: 0.9 }), 0.1);
    else if (kind === 3) {
      chain(m, [x - 0.05, y + 0.02, 0.2], 0.5, M.steel(0x4d5052), 0.085);
      wire(m, [[x - 0.05, y - 0.48, 0.2], [x - 0.05, y - 0.56, 0.2], [x + 0.02, y - 0.62, 0.2], [x + 0.07, y - 0.56, 0.2]], 0.016, iron);
    } else {
      // Strap folded over the hook, its two ends unequal
      const c = M.cloth(webbing[(i + v) % 3], { wear: 0.6 });
      const l = 0.62 + ((i * 0.31 + v * 0.17) % 0.35);
      for (const s of [-1, 1]) m.surface(1, 5, (u, t) => [x + s * 0.03 + (u - 0.5) * 0.055, y + 0.04 - t * (l + s * 0.09), 0.2 + s * 0.025 * Math.sin(t * 3.1) + t * 0.01], c, { leaf: true });
      if (kind === 1) block(m, 0.075, 0.13, 0.07, steel, { at: [x - 0.03, y - l * 0.72, 0.2], bevel: 0.012 });
    }
    x += 0.24 + ((i * 0.13) % 0.1);
  }
  // Rolls of webbing on the lower bar
  for (let i = 0; i < 5; i++) {
    const rx = -w * 0.34 + i * w * 0.16;
    if ((i + v) % 4 === 3) continue;
    m.lathe([[0.03, 0], [0.1 + (i % 2) * 0.03, 0], [0.1 + (i % 2) * 0.03, 0.055], [0.03, 0.055]], M.cloth(webbing[(i + v + 1) % 3]), { at: [rx, y - 1.05, 0.1], rot: [90, 0, 0], sides: 10 });
    hook(rx, y - 0.95);
  }
  m.print(label(['Count them back in', ['There were 41', '40', 'Fine. 39'][v % 3]], 256, 84), 0.72, 0.236, { at: [0, y + 0.24, 0.043] });
  if (h > 3) m.print(SPLASH, w, 0.7, { at: [0, 0.35, 0.043] });
});

const BOARDS: PrintRef[] = [
  print('w2-board-0', 420, 280, (g, w, h, rnd) => {
    g.fillStyle = '#20302b';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(210,214,200,0.35)';
    g.lineWidth = 2;
    for (let i = 1; i < 6; i++) g.strokeRect(14, 50 + (i - 1) * 42, w - 28, 42);
    text(g, 'Arrivals', 18, 38, 30, '#ddd8c4', { font: FONT.hand, weight: 700 });
    const rows = [['Water, 40 t', 'here'], ['Flour, 12 t', 'here'], ['Piano', 'do not ask'], ['Mail from Earth', 'late'], ['Mail from Earth', 'still late']];
    rows.forEach(([a, b], i) => {
      text(g, a, 26, 80 + i * 42, 23, '#d2d0be', { font: FONT.hand, weight: 400, maxW: 220 });
      text(g, b, 268, 80 + i * 42, 23, i > 2 ? '#c9a05a' : '#b9c4ae', { font: FONT.hand, weight: 400, maxW: 140 });
    });
    scuff(g, w, h, rnd, 0.05);
  }),
  print('w2-board-1', 420, 280, (g, w, h, rnd) => {
    g.fillStyle = '#7a5f40';
    g.fillRect(0, 0, w, h);
    const sheet = (x: number, y: number, sw: number, sh: number, tilt: number, title: string, body: string, color = '#d6cdb2'): void => {
      g.save();
      g.translate(x, y);
      g.rotate((tilt * Math.PI) / 180);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(4, 5, sw, sh);
      paper(g, sw, sh, rnd, color, 0.4);
      text(g, title, 10, 28, 20, '#26211a', { font: FONT.type, weight: 700, maxW: sw - 20 });
      lines(g, body, 10, 52, sw - 18, 16, '#3a3226', { font: FONT.hand });
      tape(g, sw / 2, 2, 46, 16, tilt * -2);
      g.restore();
    };
    sheet(18, 20, 170, 120, -3, 'LOST', 'One forklift. Yellow. Answers to Duchess. M.');
    sheet(214, 14, 180, 104, 2, 'FOUND', 'One forklift. In the canteen. Again. T. Vel', '#c9d0c4');
    sheet(40, 160, 164, 100, 2, 'BOWLING', 'Friday, bay 3. Bring your own bottles.');
    sheet(228, 138, 166, 124, -2, 'RULE 9', 'Nobody sleeps in the containers.\nRule 9 is under review. M.', '#d9c69a');
  }),
  print('w2-board-2', 420, 280, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#c8c2ae', 0.6);
    text(g, 'Dock 9: days without a dent', 18, 40, 26, '#26211a', { maxW: w - 36 });
    g.fillStyle = '#1d1c1a';
    g.fillRect(120, 66, 180, 120);
    text(g, '0', 210, 172, 126, '#d9b24a', { align: 'center', weight: 700 });
    text(g, 'Record: 11. Mags was on holiday.', 210, 226, 21, '#4a3a26', { font: FONT.hand, align: 'center', weight: 400, maxW: w - 40 });
    text(g, '77 380 NOW. THANK YOU. PATCH', 210, 260, 19, '#3a4a5a', { font: FONT.marker, align: 'center', weight: 400, maxW: w - 40 });
    scuff(g, w, h, rnd, 0.08);
  }),
];

/** Dock office board under its own lamp: arrivals, lost and found, days without a dent. The shelf below holds the chalk. */
export const noticeBoard = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, v === 1 ? k.old : k.paint);
  const [bw, bh] = [1.92, 1.28];
  const y = Math.max(0.1, h * 0.44 - bh / 2);
  rim(m, bw + 0.12, bh + 0.12, 0.07, 0.06, M.wood(0x4a3422), { at: [0, y - 0.06, 0.04] });
  m.print(BOARDS[v % 3], bw, bh, { at: [0, y + bh / 2, 0.052] });
  block(m, bw * 0.8, 0.03, 0.1, M.wood(0x4a3422), { at: [0, y - 0.1, 0.1], bevel: 0.006 });
  for (const [x, c] of [[-0.4, 0xc8c4b4], [-0.32, 0xb8a05a], [0.25, 0xc8c4b4]] as V2[]) stub(m, 0.008, 0.07, M.paper(c), { at: [x, y - 0.062, 0.12], rot: [0, 40, 90], sides: 5 });
  // Gooseneck picture lamp
  const ly = y + bh + 0.24;
  wire(m, [[0, ly + 0.1, 0.04], [0, ly + 0.22, 0.14], [0, ly + 0.2, 0.32], [0, ly + 0.1, 0.38]], 0.013, iron);
  m.lathe([[0.02, 0.1], [0.05, 0.09], [0.1, 0]], M.paint(0x31443c, { wear: 0.5 }), { at: [-0.35, ly + 0.02, 0.38], rot: [0, 0, -90], sides: 8 });
  block(m, 0.7, 0.05, 0.1, M.paint(0x31443c, { wear: 0.5 }), { at: [0, ly + 0.06, 0.38], bevel: 0.02 });
  block(m, 0.62, 0.02, 0.06, M.glow(0xffc98a, 2.4), { at: [0, ly + 0.045, 0.38], bevel: 0 });
  m.light([0, ly - 0.05, 0.6], 0xffbe7a, 1.3, 4.5, [0, -0.8, -0.5]);
  m.print(SPLASH, w, 0.5, { at: [0, 0.25, 0.043] });
});

const SHELF_VIEW = print('w2-office', 256, 160, (g, w, h, rnd) => {
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, '#f0c078');
  s.addColorStop(0.7, '#b87a3a');
  s.addColorStop(1, '#4a2c16');
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#4a2e18';
  g.fillRect(0, h * 0.62, w, 5);
  for (let x = 8; x < w - 20; ) {
    const bw = 5 + rnd() * 14;
    const bh = 16 + rnd() * 36;
    g.fillStyle = ['#5a3420', '#3a2a1c', '#6a4a28', '#2c2620'][Math.floor(rnd() * 4)];
    if (rnd() > 0.2) g.fillRect(x, h * 0.62 - bh, bw, bh);
    x += bw + 2 + rnd() * 9;
  }
  // Somebody's cap on a hook, and a lamp
  g.fillStyle = '#2c1e12';
  g.beginPath();
  g.ellipse(w * 0.78, h * 0.2, 20, 11, 0, Math.PI, 0);
  g.fill();
  g.fillRect(w * 0.78 - 26, h * 0.2 - 2, 40, 4);
  g.fillRect(0, h * 0.86, w, h * 0.14);
});

/** Window of a dock office with a slatted blind; a light has been left on inside in two out of three */
export const officeWindow = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const [bw, bh] = [Math.min(w - 0.8, 2.1), 1.15];
  const y = h * 0.42;
  const lit = v !== 2;
  if (lit) m.print(SHELF_VIEW, bw, bh, { at: [0, y + bh / 2, 0.046], glow: 0.8, glowMode: v === 1 ? 'faulty' : 'steady' });
  else slab(m, bw, bh, 0.005, dark, { at: [0, y, 0.041], bevel: 0 });
  const sk = new Skin();
  const down = v === 0 ? 0.45 : v === 1 ? 0.8 : 0.96;
  for (const q of steps(y + bh - 0.05, y + bh * (1 - down), 0.062)) slabInto(sk, 0, q - 0.014, 0.062, bw - 0.04, 0.026 + (q < y + bh * (1 - down) + 0.1 ? 0.01 : 0), 0.012, 0.004);
  sk.into(m, M.paint(0x9a927c, { wear: 0.4 }));
  rim(m, bw + 0.26, bh + 0.26, 0.14, 0.16, paintOf(k.frame), { at: [0, y - 0.13, 0.04], bevel: 0.02 });
  for (const x of [-bw / 6, bw / 6]) slab(m, 0.05, bh, 0.05, paintOf(k.frame), { at: [x, y, 0.09] });
  block(m, bw, bh, 0.012, M.glass(0x9ab0a8, 0.16), { at: [0, y, 0.115], bevel: 0 });
  moulding(m, [[0, 0], [0.3, 0], [0.3, 0.05], [0.04, 0.1], [0, 0.1]], bw + 0.44, paintOf(k.frame), { at: [0, y - 0.22, 0.04], ends: true });
  shadeBelow(m, 0, y - 0.22, 0.043, bw + 0.4, 0.4);
  m.print(label([['Dock office', 'Tally clerk', 'Customs'][v % 3], ['Knock, then wait', 'Closed for 212 years', 'Nothing to declare'][v % 3]], 256, 84), 0.86, 0.28, { at: [-bw * 0.2, y + bh + 0.36, 0.043] });
  m.print(RUST_RUNS[1], bw * 0.8, Math.min(1.1, y - 0.25), { at: [0.1, y - 0.24 - Math.min(1.1, y - 0.25) / 2, 0.042] });
  if (lit) m.light([0, y + bh * 0.4, 0.55], 0xffb060, 1.1, 4.5, [0, -0.2, 1]);
});

/** Gas bottles behind a chain, two of them long empty */
export const bottleRack = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  slab(m, w * 0.9, 0.12, 0.38, iron, { at: [0, 0, 0.02], bevel: 0.02 });
  const tones = [0x4a5f56, 0x6d6a5c, 0x7a3a24, 0x3e4b58];
  const n = Math.floor((w * 0.84) / 0.31);
  for (let i = 0; i < n; i++) {
    if ((i * 3 + v) % 7 === 4) continue;
    const x = (i - (n - 1) / 2) * 0.31;
    const tall = 1.32 + ((i + v) % 3) * 0.1;
    m.lathe([[0.12, 0], [0.13, 0.03], [0.13, tall], [0.11, tall + 0.09], [0.045, tall + 0.15], [0.045, tall + 0.2], [0.03, tall + 0.2], [0.03, tall + 0.27], [0, tall + 0.27]], paintOf(tones[(i + v) % 4], 0.8), { at: [x, 0.12, 0.22], sides: 10, crease: 40 });
    block(m, 0.03, 0.05, 0.09, bright, { at: [x, 0.12 + tall + 0.21, 0.25], bevel: 0.006 });
  }
  for (const y of [0.62, 1.2]) {
    moulding(m, bar(0.04, y, y + 0.07), w * 0.9, iron, { at: [0, 0, 0.04] });
    for (const s of [-1, 1]) block(m, 0.04, 0.08, 0.38, iron, { at: [s * w * 0.44, y, 0.22], bevel: 0.008 });
    wire(m, Array.from({ length: 7 }, (_, i) => [(-0.44 + (i / 6) * 0.88) * w, y + 0.04 - Math.sin((i / 6) * Math.PI) * 0.07, 0.37] as V3), 0.012, steel);
  }
  m.print(label([['Oxygen', 'Nitrogen', 'Fizz'][v % 3], ['No smoking, Lou', 'Smells of nothing', 'For the bar only'][v % 3]], 224, 84, '#191816', '#b8b09a'), 0.6, 0.225, { at: [-w * 0.18, Math.min(h - 0.2, 2.35), 0.043] });
  runs(m, w, h, 0.043, v);
});

/** Big louvred field in two frames */
export const louvres = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, 0x15191b);
  const n = v === 1 ? 3 : 2;
  const cell = (w - 0.12) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.06 + (i + 0.5) * cell;
    rim(m, cell - 0.04, h - 0.12, 0.08, 0.2, paintOf(k.paint), { at: [x, 0.06, 0.03] });
    const gap = 0.2;
    const rows = Math.floor((h - 0.34) / gap);
    const section: V2[] = [[0.02, 0.01], [0.135, -0.1], [0.14, -0.085], [0.02, 0.03]];
    for (let r = 0; r < rows; r++) {
      const y = 0.26 + r * ((h - 0.4) / rows);
      // One of them hangs by one end
      const off = v === 2 && i === 1 && r === 4;
      moulding(m, section, cell - 0.2, paintOf(off ? k.old : k.paint, 0.5), { at: [x, y - (off ? 0.06 : 0), 0.06], rot: [0, 0, off ? 5 : 0], bevel: 0 });
    }
  }
  runs(m, w, h, 0.236, v);
});

/** Cable ladders with bundles that peel off into junction boxes */
export const cableWall = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const tones = [0x16181a, 0x2c211c, 0x44201a, 0x1c2c38, 0x4a3c1a];
  for (const [x, wide] of [[-w * 0.24, 0.42], [w * 0.2, 0.3]] as V2[]) {
    for (const s of [-1, 1]) slab(m, 0.035, h, 0.1, steel, { at: [x + (s * wide) / 2, 0, 0.05], bevel: 0.005 });
    const sk = new Skin();
    for (const y of steps(0.15, h - 0.15, 0.36)) slabInto(sk, x, y, 0.06, wide, 0.03, 0.025, 0);
    sk.into(m, steel);
    const n = Math.floor(wide / 0.075);
    for (let i = 0; i < n; i++) {
      const cx = x - wide / 2 + 0.05 + i * 0.072;
      const c = M.rubber(tones[(i + v) % 5]);
      const leave = (i + v) % 4 === 1 ? h * (0.36 + 0.22 * ((i + v) % 2)) : 0;
      const r = 0.02 + ((i * 7 + v) % 3) * 0.006;
      if (leave) wire(m, [[cx, h, 0.11], [cx, leave + 0.25, 0.12], [cx + 0.1, leave, 0.16], [w * -0.02, leave - 0.1, 0.1]], r, c, { corner: 0.12 });
      else upright(m, front(0.115, cx, r, 3), h, c, { crease: 80 });
    }
  }
  const box = M.paint(0x6c726c, { wear: 0.5 });
  for (const [x, y, bw, bh] of [[-0.02 * w, h * 0.33, 0.34, 0.42], [w * 0.38, h * 0.56, 0.26, 0.34], [-w * 0.42, h * 0.7, 0.2, 0.26]]) {
    slab(m, bw, bh, 0.13, box, { at: [x, y, 0.04], bevel: 0.015 });
    slab(m, bw - 0.05, bh - 0.05, 0.012, box, { at: [x, y + 0.025, 0.17], bevel: 0.006 });
    bolts(m, [[x - bw / 2 + 0.05, y + 0.05, 0.182], [x + bw / 2 - 0.05, y + bh - 0.05, 0.182]], steel, 0.012, 0.01);
  }
  wire(m, [[w * 0.38, h * 0.56, 0.09], [w * 0.38, 0.3, 0.08], [w * 0.38, 0, 0.08]], 0.024, steel, { corner: 0.05 });
  m.print(label(['Two of these', 'do nothing. T. Vel'], 224, 84), 0.55, 0.206, { at: [-0.02 * w, h * 0.33 + 0.55, 0.043] });
});

/** Fire point: two extinguishers, a sand bucket, an axe behind wire and a bell */
export const firePoint = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const board = M.paint(0x742c20, { wear: 0.7 });
  const top = Math.min(h - 0.3, 2.45);
  slab(m, 1.9, top - 0.15, 0.035, board, { at: [0, 0.15, 0.04] });
  m.print(HAZARD, 1.9, 0.12, { at: [0, top - 0.09, 0.078] });
  for (const [x, c] of [[-0.66, 0x8a2c1e], [-0.36, 0x8a2c1e]] as V2[]) {
    if (v === 1 && x > -0.5) continue;
    m.lathe([[0.085, 0], [0.095, 0.02], [0.095, 0.46], [0.07, 0.54], [0.025, 0.57], [0.025, 0.62], [0, 0.62]], M.gloss(c, { wear: 0.6, rough: 0.35 }), { at: [x, 0.55, 0.19], sides: 10 });
    block(m, 0.03, 0.03, 0.15, iron, { at: [x, 1.16, 0.22] });
    wire(m, [[x, 1.14, 0.24], [x + 0.1, 1.05, 0.27], [x + 0.11, 0.7, 0.26]], 0.011, rubber);
    block(m, 0.16, 0.05, 0.14, iron, { at: [x, 0.5, 0.14] });
    m.print(label(['Foam', 'Year 3'], 128, 72, '#26211a', '#c9c2ae'), 0.12, 0.07, { at: [x, 0.84, 0.286] });
  }
  // Bucket, filled with sand and one cigarette from year 2
  m.lathe([[0.11, 0], [0.15, 0.27], [0.158, 0.28], [0.148, 0.285], [0.14, 0.24], [0, 0.24]], M.paint(0x8a2c1e, { wear: 0.9 }), { at: [0.08, 0.62, 0.23], sides: 12 });
  stub(m, 0.139, 0.012, M.soil(0x9a8a62), { at: [0.08, 0.85, 0.23], sides: 14 });
  wire(m, [[-0.07, 0.88, 0.23], [0.08, 1.06, 0.2], [0.23, 0.88, 0.23]], 0.007, steel);
  block(m, 0.06, 0.05, 0.16, iron, { at: [0.08, 1.05, 0.13] });
  rim(m, 0.62, 1.1, 0.05, 0.13, M.paint(0x5a2018, { wear: 0.6 }), { at: [0.58, 0.6, 0.075] });
  slab(m, 0.52, 1, 0.01, dark, { at: [0.58, 0.65, 0.076], bevel: 0 });
  wire(m, [[0.5, 0.72, 0.13], [0.62, 1.42, 0.13]], 0.018, M.wood(0x8a5a30));
  m.plate([[-0.03, -0.05], [0.16, -0.09], [0.18, 0.02], [0.14, 0.1], [-0.03, 0.06], [-0.13, 0.02], [-0.13, -0.01]], 0.03, M.paint(0x8a2c1e, { wear: 0.9 }), { at: [0.61, 1.4, 0.115], rot: [0, 0, -9] });
  block(m, 0.52, 1, 0.01, M.glass(0xa8bcb8, 0.14), { at: [0.58, 0.65, 0.17], bevel: 0 });
  // Bell
  m.lathe([[0.14, 0], [0.135, 0.03], [0.09, 0.07], [0, 0.085]], M.polished(0x9a7434, { wear: 0.6 }), { at: [-0.5, top - 0.5, 0.1], rot: [90, 0, 0], sides: 12 });
  m.print(label([['Fire point 6', 'In case of fire', 'Fire'][v % 3], ['Patch dusts the axe', 'please be brief', 'The other kind of lamp'][v % 3]], 256, 90), 0.76, 0.267, { at: [0.36, top - 0.42, 0.078] });
});

/** Tank strapped to the wall with a sight glass, ladder rung and drain */
export const wallTank = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const r = 0.17;
  const th = Math.min(h - 0.5, 2.3);
  const wide = Math.min(w - 0.8, 2);
  const y0 = (h - th) * 0.45;
  // Flat tank with round flanks: capsule section
  const half: V2[] = [];
  for (let i = 0; i <= 5; i++) half.push([r * Math.sin((i / 5) * (Math.PI / 2)) * 1.05 + 0.18, -wide / 2 - r + r * (1 - Math.cos((i / 5) * (Math.PI / 2)))]);
  const sec: V2[] = [[0.05, -wide / 2 - r], ...half, ...half.map(([o, x]): V2 => [o, -x]).reverse(), [0.05, wide / 2 + r]];
  upright(m, sec, th, paintOf(v === 1 ? 0x6b6d66 : k.old, 0.7), { at: [0, y0, 0], ends: true, crease: 40 });
  for (const y of [y0 + th * 0.18, y0 + th * 0.8]) {
    upright(m, sec.map(([o, x]): V2 => [o + 0.015, x * 1.008]), 0.08, iron, { at: [0, y, 0], ends: true, crease: 40, cuts: 1 });
  }
  const gx = wide * 0.32;
  stub(m, 0.022, th * 0.5, M.glass(0xb8c8a8, 0.4), { at: [gx, y0 + th * 0.26, 0.46], sides: 8 });
  stub(m, 0.018, th * 0.2, M.gloss(0x4a5a28), { at: [gx, y0 + th * 0.26, 0.46], sides: 6 });
  for (const q of [0.26, 0.76]) block(m, 0.05, 0.05, 0.12, bright, { at: [gx, y0 + th * q - 0.025, 0.42], bevel: 0.01 });
  m.add(gauge(0.09, 0.15), { at: [-wide * 0.3, y0 + th * 0.62, 0.4] });
  wire(m, [[-wide * 0.1, y0, 0.24], [-wide * 0.1, y0 - 0.2, 0.24], [-wide * 0.1, Math.min(y0 - 0.2, 0.05) - 0.1, 0.24]], 0.04, steel, { corner: 0.03 });
  m.add(handwheel(0.09, 0x8a5a1c), { at: [-wide * 0.1, y0 + 0.02, 0.42] });
  m.print(label([['Grey water', 'Coolant', 'Reserve tea'][v % 3], ['3 000 l', 'Do not taste', '1 200 l'][v % 3]], 224, 84), 0.8, 0.3, { at: [0, y0 + th * 0.5, 0.362] });
  m.print(RUST_RUNS[0], wide * 0.7, 1, { at: [0, y0 + th * 0.8 - 0.55, 0.36] });
});

// ------------------------------------------------------------------ doors: they stand on the deck

/** Roller door with a number as tall as a man, drum housing, hazard jambs, a push-button box and forklift scars */
export const rollerDoor = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  const jamb = 0.26;
  const hood = 0.62;
  const [ow, oh] = [w - jamb * 2, h - hood];
  const f = paintOf(k.frame, 0.7);
  for (const s of [-1, 1]) {
    upright(m, channel(jamb, 0.36), h - hood + 0.02, f, { at: [s * (w / 2 - jamb / 2), 0, 0], bevel: 0.02 });
    m.print(HAZARD, 1.4, jamb * 0.8, { at: [s * (w / 2 - jamb / 2), 0.72, 0.363], rot: [0, 0, 90] });
  }
  const gap = v === 2 ? 0.34 : 0;
  slab(m, ow, 0.5, 0.01, dark, { bevel: 0 });
  // Curtain: interlocking slats
  const pitch = 0.15;
  const rows = Math.round((oh - gap) / pitch);
  const sec: V2[] = [];
  for (let i = 0; i < rows; i++) {
    const y = gap + (i * (oh - gap)) / rows;
    const p = (oh - gap) / rows;
    sec.push([0.1, y], [0.145, y + p * 0.22], [0.145, y + p * 0.84]);
  }
  const curtain = [k.paint, k.old, 0x767467][v % 3];
  moulding(m, sec, ow + 0.02, paintOf(curtain, 0.65), { crease: 18, bevel: 0 });
  moulding(m, bar(0.19, gap, gap + 0.14), ow, iron, { bevel: 0.015 });
  moulding(m, bar(0.17, gap - 0.04, gap), ow, rubber);
  for (const x of [-0.5, 0.5]) wire(m, [[x - 0.09, gap + 0.24, 0.14], [x - 0.09, gap + 0.24, 0.2], [x + 0.09, gap + 0.24, 0.2], [x + 0.09, gap + 0.24, 0.14]], 0.012, bright, { corner: 0.02 });
  // Housing with a rolled front, chain hoist on the right
  const rr = 0.22;
  const front: V2[] = [[0, 0], [0.42, 0]];
  for (let i = 1; i <= 5; i++) front.push([0.42 - rr + Math.cos((i / 5) * (Math.PI / 2)) * rr, hood - rr + Math.sin((i / 5) * (Math.PI / 2)) * rr]);
  front.push([0, hood]);
  moulding(m, front, w, f, { at: [0, h - hood, 0], ends: true, crease: 40, bevel: 0.02 });
  shadeBelow(m, 0, h - hood, 0.15, ow, 0.55);
  rivets(m, steps(-w / 2 + 0.12, w / 2 - 0.12, 0.3).map((x): V3 => [x, h - hood + 0.07, 0.42]), f);
  m.lathe([[0, 0], [0.12, 0], [0.13, 0.02], [0.13, 0.05], [0, 0.05]], iron, { at: [w / 2 - 0.13, h - hood * 0.55, 0.42], rot: [90, 0, 0], sides: 9 });
  chain(m, [w / 2 - 0.2, h - hood * 0.55, 0.44], h - hood * 0.55 - 1.15, M.steel(0x55595a), 0.1);
  chain(m, [w / 2 - 0.06, h - hood * 0.55, 0.44], h - hood * 0.55 - 1.05, M.steel(0x55595a), 0.1);
  const n = `${[3, 7, 4][v % 3]}`;
  const tall = Math.min(oh * 0.62, 2.2);
  m.print(bigStencil(n), tall * 0.68, tall, { at: [-ow * 0.14, gap + (oh - gap) * 0.52, 0.149] });
  m.print(SCRAPES, ow * 0.9, 0.5, { at: [0, gap + 0.62, 0.149] });
  m.print(OIL_RUNS, ow * 0.7, 1.2, { at: [ow * 0.1, h - hood - 0.6, 0.148] });
  slab(m, 0.13, 0.26, 0.07, M.paint(k.accent, { wear: 0.8 }), { at: [-w / 2 + jamb / 2, 1.18, 0.36] });
  for (const [y, c] of [[1.36, 0x2c3a30], [1.28, 0x5a1c14]] as V2[]) stub(m, 0.026, 0.02, M.gloss(c), { at: [-w / 2 + jamb / 2, y, 0.43], rot: [90, 0, 0], sides: 8 });
  m.print(label([['Mind the drop', 'Bay full', 'Sticks'][v % 3], ['There is a drop', 'of other bays', 'Kick low left'][v % 3]], 224, 84), 0.7, 0.262, { at: [ow * 0.27, gap + 1.42, 0.149] });
});

/** Oval hatch for people in a thick frame, with a wheel, a step, a lamp above it and somebody's name */
export const crewHatch = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  const c = paintOf(k.paint);
  base(m, w, h, k.paint);
  const [dw, dh, y0] = [1.02, 2.05, 0.24];
  const f = paintOf(k.frame, 0.7);
  const face = (g: number): V2[] => roundRect(dw + g, dh + g, 0.32 + g / 2, 5).map(([x, y]) => [x, y + y0 + dh / 2]);
  m.plate(face(0.44), 0.2, f, { at: [0, 0, 0.03], holes: [face(0)], bevel: 0.025 });
  m.plate(face(-0.03), 0.06, paintOf([k.old, k.accent, 0x4f625c][v % 3], 0.75), { at: [0, 0, 0.05], bevel: 0.015 });
  m.plate(roundRect(0.62, 0.7, 0.08, 3), 0.02, paintOf([k.old, k.accent, 0x4f625c][v % 3], 0.75), { at: [0, y0 + 0.6, 0.11] });
  m.add(handwheel(0.2, 0x6a6f70, 5), { at: [0, y0 + 1.2, 0.11] });
  for (const y of [0.45, 1.05, 1.65]) block(m, 0.16, 0.13, 0.09, iron, { at: [-dw / 2 - 0.02, y0 + y, 0.2], bevel: 0.02, mid: true });
  m.lathe([[0.1, 0], [0.13, 0.01], [0.13, 0.03], [0.1, 0.04]], M.polished(0x9a7434, { wear: 0.7 }), { at: [0, y0 + 1.68, 0.11], rot: [90, 0, 0], sides: 10 });
  stub(m, 0.1, 0.02, M.glass(0x203038, 0.8), { at: [0, y0 + 1.68, 0.115], rot: [90, 0, 0], sides: 12 });
  // Two steps of tread plate
  block(m, 1.3, 0.12, 0.4, M.steel(0x5d6264, { wear: 0.8 }), { at: [0, 0, 0.24], bevel: 0.012 });
  bolts(m, arc(0, y0 + dh / 2, 0.62, 25, 155, 5).map(([x, y]): V3 => [x, Math.min(y + 0.52, y0 + dh + 0.12), 0.23]), steel, 0.022);
  // Lamp over the door
  if (h > y0 + dh + 0.5) {
    block(m, 0.3, 0.1, 0.12, iron, { at: [0, y0 + dh + 0.34, 0.1], bevel: 0.02 });
    stub(m, 0.055, 0.22, M.glow(0xffc078, v === 1 ? 1.4 : 2.2, v === 1 ? 'faulty' : 'steady'), { at: [-0.11, y0 + dh + 0.31, 0.14], rot: [0, 0, -90], sides: 8 });
    m.light([0, y0 + dh + 0.15, 0.6], 0xffb468, 1.2, 4.5, [0, -1, 0.3]);
  }
  slab(m, 0.62, 0.3, 0.015, c, { at: [w * 0.33, 1.5, 0.04] });
  m.print(label([['Boiler suit store', 'Mags Rourke', 'Not an exit'][v % 3], ['Take your size', 'Knock loudly', 'We checked'][v % 3]], 256, 110), 0.6, 0.26, { at: [w * 0.33, 1.65, 0.058] });
  m.print(SPLASH, w, 0.6, { at: [0, 0.3, 0.043] });
  runs(m, w, h, 0.042, v);
  m.solid(1.3, 0.12, 0.3, [0, 0, 0.3]);
});

/** Caged ladder, `h` metres, standing 0.3 m off whatever is behind it; climbs past the catwalks */
export const cagedLadder = prop((m, h: number, color: number) => {
  const c = M.paint(color, { wear: 0.8 });
  const z0 = 0.46;
  for (const s of [-1, 1]) upright(m, channel(0.05, 0.05), h, c, { at: [s * 0.23, 0, z0], cuts: 1 });
  const sk = new Skin();
  for (const y of steps(0.3, h - 0.1, 0.3)) slabInto(sk, 0, y, z0 + 0.005, 0.44, 0.03, 0.03, 0.008);
  sk.into(m, steel);
  for (const y of steps(0.5, h - 0.3, 1.9)) for (const s of [-1, 1]) block(m, 0.04, 0.05, z0, c, { at: [s * 0.23, y, z0 / 2], bevel: 0.006 });
  // Hoops from two metres up
  const r = 0.36;
  for (const y of steps(2.3, h - 0.15, 0.85)) {
    wire(m, Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6) * Math.PI;
      return [Math.cos(a) * r * (i === 0 || i === 6 ? 0.68 : 1), y, z0 + 0.03 + Math.sin(a) * 0.62] as V3;
    }), 0.016, c);
  }
  for (const a of [35, 90, 145]) {
    const x = Math.cos((a * Math.PI) / 180) * r;
    const z = z0 + 0.03 + Math.sin((a * Math.PI) / 180) * 0.62;
    block(m, 0.045, h - 2.4, 0.012, c, { at: [x, 2.3, z - 0.01], bevel: 0 });
  }
  m.solid(0.6, h, 0.3, [0, 0, z0 - 0.1]);
});

// ------------------------------------------------------------------ foot of the wall

/** Tread plate skirting with a hazard edge */
export const kickPlate = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, v === 1 ? k.old : k.frame, 0.06);
  slab(m, w - 0.06, h - 0.3, 0.03, M.steel(0x4f5557, { wear: 0.8 }), { at: [0, 0.14, 0.06] });
  bolts(m, around(0, 0.14, 0.09, w - 0.06, h - 0.3, 0.7, 0.07), steel, 0.02, 0.014);
  m.print(HAZARD, w * 0.99, 0.13, { at: [0, h - 0.09, 0.064] });
  m.print(SCRAPES, w * 0.9, 0.6, { at: [0, h * 0.5, 0.094] });
  m.print(SPLASH, w, 0.5, { at: [0, 0.25, 0.096] });
});

/** Row of rubber dock bumpers, one of them split */
export const dockRubbers = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.frame, 0.06);
  const n = Math.max(2, Math.round(w / 0.8));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * w;
    const lost = v === 1 && i === 1;
    slab(m, 0.44, h - 0.24, 0.03, iron, { at: [x, 0.12, 0.06] });
    if (!lost) upright(m, [[0.09, -0.16], [0.24, -0.15], [0.3, -0.09], [0.31, 0], [0.3, 0.09], [0.24, 0.15], [0.09, 0.16]], h - 0.36, rubber, { at: [x, 0.18, 0], ends: true, crease: 50, bevel: 0 });
    bolts(m, [[x - 0.19, 0.2, 0.09], [x + 0.19, 0.2, 0.09], [x - 0.19, h - 0.2, 0.09], [x + 0.19, h - 0.2, 0.09]], steel, 0.02, 0.016);
  }
  m.print(SPLASH, w, 0.5, { at: [0, 0.25, 0.065] });
});

/** Low pipes on saddles, one with a tap over a drip tray */
export const lowPipes = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint, 0.05);
  for (const [y, r, c] of [[0.24, 0.1, 0x6f7577], [0.5, 0.06, 0x7a4a2c], [0.7, 0.045, 0x4d5a4c]]) {
    moulding(m, front(0.08 + r, y, r, 5), w, paintOf(c, 0.75), { crease: 60 });
    const fx = (v - 1) * 0.7 + y * 0.6;
    stub(m, r * 1.5, 0.09, paintOf(c, 0.8), { at: [fx, y, 0.08 + r], rot: [0, 0, -90], sides: 10 });
  }
  for (const x of [-w * 0.36, w * 0.3]) slab(m, 0.06, 0.8, 0.07, iron, { at: [x, 0.06, 0.05] });
  if (v !== 2) {
    wire(m, [[0.2, 0.5, 0.2], [0.2, 0.5, 0.3], [0.2, 0.42, 0.32]], 0.022, M.polished(0x9a7434, { wear: 0.8 }));
    m.add(handwheel(0.05, 0x8a5a1c), { at: [0.2, 0.55, 0.22], rot: [-60, 0, 0] });
    m.lathe([[0, 0], [0.16, 0], [0.18, 0.06], [0.17, 0.06], [0.15, 0.012], [0, 0.012]], steel, { at: [0.2, 0, 0.36], sides: 9 });
  }
  m.print(SPLASH, w, 0.5, { at: [0, 0.25, 0.055] });
  moulding(m, bar(0.09, h - 0.12, h), w, paintOf(k.frame));
});

/** Drain and air grille behind bars */
export const footGrille = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, 0x101315, 0.03);
  rim(m, w, h, 0.12, 0.1, paintOf(k.frame), {});
  const sk = new Skin();
  const across = v === 1;
  if (across) for (const y of steps(0.2, h - 0.2, 0.09)) slabInto(sk, 0, y - 0.015, 0.05, w - 0.24, 0.035, 0.03, 0, 'tb');
  else for (const x of steps(-w / 2 + 0.18, w / 2 - 0.18, 0.11)) slabInto(sk, x, 0.12, 0.05, 0.035, h - 0.24, 0.03, 0, 'lr');
  sk.into(m, M.steel(0x5a5f60, { wear: 0.9 }));
  if (v === 2) block(m, 0.5, 0.05, 0.03, paintOf(k.accent, 0.8), { at: [0.3, h * 0.5, 0.09], rot: [0, 0, 8] });
  m.print(SPLASH, w, 0.4, { at: [0, 0.2, 0.103] });
});

/** Steel chest bolted to the deck, for chocks and wedges; stands 0.55 m out */
export const chockChest = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint, 0.05);
  const [cw, ch, cd] = [Math.min(w - 0.7, 1.7), 0.62, 0.52];
  const c = paintOf(v === 1 ? k.old : k.accent, 0.85);
  block(m, cw, ch, cd, c, { at: [0, 0.06, 0.05 + cd / 2], bevel: 0.025 });
  block(m, cw + 0.05, 0.07, cd + 0.04, c, { at: [0, ch + 0.04, 0.06 + cd / 2], bevel: 0.02, rot: [v === 2 ? -4 : 0, 0, 0] });
  for (const x of [-cw * 0.32, cw * 0.32]) {
    block(m, 0.07, 0.15, 0.03, bright, { at: [x, ch - 0.06, 0.07 + cd] });
    block(m, 0.08, 0.06, cd * 0.9, iron, { at: [x, 0, 0.05 + cd / 2] });
  }
  m.print(label([['Chocks', 'Wedges', 'Odds'][v % 3], ['Two short', 'Of the wooden kind', 'and ends'][v % 3]], 224, 84), 0.62, 0.232, { at: [0, 0.36, 0.052 + cd + 0.003] });
  // Three wedges that never went back
  if (v !== 1) for (const [x, r] of [[-0.3, 12], [0.05, -20], [0.3, 40]] as V2[]) m.plate([[0, 0], [0.24, 0], [0.24, 0.12]], 0.1, M.wood(0x7a5a34), { at: [x, ch + 0.11, 0.26], rot: [0, r, 0], bevel: 0.006 });
  m.solid(cw, ch + 0.1, cd, [0, 0, 0.05 + cd / 2]);
  m.print(SPLASH, w, 0.4, { at: [0, 0.2, 0.054] });
});

/** Lashing eyes in cast plates, one with a forgotten chain */
export const lashingEyes = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, v === 2 ? k.old : k.paint, 0.06);
  moulding(m, bar(0.1, h - 0.14, h), w, paintOf(k.frame));
  moulding(m, bar(0.1, 0, 0.16), w, paintOf(k.frame));
  const n = Math.max(2, Math.round(w / 1.1));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * w;
    slab(m, 0.34, 0.34, 0.05, iron, { at: [x, 0.42, 0.06], bevel: 0.02 });
    rivets(m, [[x - 0.12, 0.47, 0.11], [x + 0.12, 0.47, 0.11], [x - 0.12, 0.71, 0.11], [x + 0.12, 0.71, 0.11]], steel, 0.022);
    block(m, 0.07, 0.09, 0.09, iron, { at: [x, 0.57, 0.14], bevel: 0.015 });
    wire(m, Array.from({ length: 9 }, (_, q) => [x + Math.cos(q * 0.698) * 0.09, 0.53 + Math.sin(q * 0.698) * 0.09, 0.17 - Math.sin(q * 0.698) * 0.015] as V3), 0.017, bright, { closed: true, sides: 4 });
    if (v === 1 && i === 0) wire(m, [[x, 0.44, 0.19], [x + 0.16, 0.14, 0.24], [x + 0.4, 0.03, 0.3], [x + 0.75, 0.025, 0.22]], 0.02, M.steel(0x4d5052, { wear: 0.9 }));
  }
  m.print(SCRAPES, w * 0.9, 0.4, { at: [0, 0.8, 0.064] });
  m.print(SPLASH, w, 0.5, { at: [0, 0.25, 0.066] });
});

// ------------------------------------------------------------------ upper band, 4.5 m and above

/** Pair of floodlights on a yoke, over a plate panel; one of them may be dead */
export const floodlights = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  upright(m, waves(w, 0.46, 0.06), h, paintOf(k.paint, 0.5), { crease: 20 });
  const y = Math.min(h * 0.6, 2.2);
  slab(m, 1.9, 0.24, 0.06, iron, { at: [0, y - 0.12, 0.07] });
  bolts(m, [[-0.85, y, 0.13], [0.85, y, 0.13], [0, y, 0.13]], steel);
  for (const s of [-1, 1]) {
    const x = s * 0.55;
    const on = v === 0 || (v === 1 && s < 0);
    block(m, 0.07, 0.07, 0.42, iron, { at: [x, y, 0.32], mid: true });
    const head = { at: [x, y - 0.1, 0.66] as V3, rot: [38, s * 14, 0] as V3 };
    block(m, 0.52, 0.4, 0.2, paintOf(k.frame, 0.7), { ...head, mid: true, bevel: 0.05 });
    // Lens in front of the box, in the box's own frame
    m.plate(roundRect(0.44, 0.32, 0.05, 3), 0.02, on ? M.glow(0xffd9a4, 3.2) : M.gloss(0x5a5c58), { at: [x + Math.sin((s * 14 * Math.PI) / 180) * 0.08, y - 0.165, 0.735], rot: [38, s * 14, 0] });
    if (on) m.light([x, y - 0.4, 1.1], 0xffc98c, 3.4, 13, [s * 0.12, -0.72, 0.68]);
  }
  runs(m, w, h, 0.085, v);
});

/** Jib crane folded back against the wall, hook block hanging */
export const jibCrane = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  upright(m, waves(w - 0.4, 0.46, 0.04, 0.04), h, paintOf(k.paint, 0.5), { crease: 20 });
  const c = M.paint(k.accent, { wear: 0.8 });
  const x0 = -w * 0.4;
  const y = Math.min(h - 0.5, 2.6);
  upright(m, column(0.24, 0.24), y + 0.35, c, { at: [x0, 0.1, 0.06], ends: true });
  // Arm lies along the wall, a little out at its end
  block(m, w * 0.92, 0.26, 0.12, c, { at: [0.12, y - 0.05, 0.42], rot: [0, -6, 0], bevel: 0.015 });
  wire(m, [[x0, y + 0.4, 0.3], [w * 0.36, y + 0.12, 0.5]], 0.025, steel);
  wire(m, [[x0, 0.5, 0.3], [-0.1, y - 0.05, 0.42]], 0.05, c);
  block(m, 0.34, 0.24, 0.26, M.paint(0x3f4c48, { wear: 0.7 }), { at: [w * 0.26, y - 0.3, 0.47], bevel: 0.03 });
  const drop = Math.min(1.1, y - 0.5);
  for (const s of [-0.05, 0.05]) wire(m, [[w * 0.26 + s, y - 0.28, 0.47], [w * 0.26 + s, y - 0.3 - drop, 0.47]], 0.01, M.steel(0x3a3d3e));
  block(m, 0.2, 0.2, 0.12, c, { at: [w * 0.26, y - 0.5 - drop, 0.47], bevel: 0.03 });
  wire(m, [[w * 0.26, y - 0.48 - drop, 0.47], [w * 0.26, y - 0.62 - drop, 0.47], [w * 0.26 + 0.09, y - 0.7 - drop, 0.47], [w * 0.26 + 0.13, y - 0.58 - drop, 0.47]], 0.026, iron);
  m.print(label([`SWL ${v + 1} t`], 160, 56, '#191816'), 0.55, 0.19, { at: [0.12, y + 0.08, 0.484], rot: [0, -6, 0] });
  runs(m, w, h, 0.09, v);
});

/** Air duct mouth: a fat round duct bending out of the wall and down to a grille */
export const ductMouth = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const r = 0.42;
  const y = Math.min(h * 0.62, 2.6);
  const c = M.steel(0x6a7072, { wear: 0.5 });
  wire(m, [[0, h, 0.52], [0, y, 0.52], [0, y - 0.1, 0.55], [0.05, y - 0.7, 0.85]], r, c, { corner: 0.35 });
  for (const q of [h - 0.12, y + 0.35]) stub(m, r + 0.045, 0.07, c, { at: [0, q, 0.52], sides: 16 });
  m.lathe([[r * 0.98, 0], [r + 0.06, 0.02], [r + 0.06, 0.1], [r, 0.12]], c, { at: [0.05, y - 0.74, 0.87], rot: [-27, 0, 0], sides: 12 });
  stub(m, r * 0.96, 0.02, dark, { at: [0.05, y - 0.72, 0.86], rot: [-27, 0, 0], sides: 14 });
  slab(m, 1.3, 0.09, 0.4, iron, { at: [0, y + 0.7, 0.04] });
  runs(m, w, h, 0.043, v + 1);
  if (v === 1) m.print(label(['Air. Mostly.'], 224, 60), 0.7, 0.19, { at: [w * 0.33, y, 0.043] });
});

/** Plain upper plating with one stringer and a bolted seam */
export const upperPlate = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, k.paint);
  const x = [0, -w * 0.2, w * 0.2][v % 3];
  // A repair in whatever paint was open
  if (v === 1 && h > 1.6) {
    slab(m, w * 0.3, h * 0.28, 0.025, paintOf(k.old, 0.8), { at: [w * 0.22, h * 0.62, 0.04] });
    rivets(m, around(w * 0.22, h * 0.62, 0.065, w * 0.3, h * 0.28, 0.3, 0.05), steel, 0.018);
  }
  slab(m, 0.12, h, 0.025, paintOf(k.paint, 0.8), { at: [x, 0, 0.04] });
  rivets(m, steps(0.12, h - 0.12, 0.3).flatMap((y): V3[] => [[x - 0.035, y, 0.065], [x + 0.035, y, 0.065]]), paintOf(k.paint, 0.9), 0.018);
  moulding(m, [[0, 0], [0.12, 0], [0.12, 0.03], [0.04, 0.03], [0.04, 0.1], [0, 0.1]], w, paintOf(k.frame), { at: [0, h * 0.5, 0.04] });
  runs(m, w, h, 0.043, v);
});

/** Upper corrugated field, big waves */
export const upperWaves = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  upright(m, waves(w, 0.46, 0.1), h, paintOf(k.paint, 0.45), { crease: 20 });
  moulding(m, bar(0.16, h - 0.14, h), w, paintOf(k.frame));
  runs(m, w, h, 0.125, v);
});

/** High field: waves or a plate, a tie across, nothing small */
export const highField = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  if (v % 2 === 0) upright(m, waves(w, 0.8, 0.1), h, paintOf(k.paint, 0.4), { crease: 20, cuts: 1 });
  else slab(m, w, h, 0.06, paintOf(k.paint, 0.4));
  moulding(m, bar(0.2, h - 0.2, h), w, paintOf(k.frame, 0.4));
  if (v === 1) moulding(m, bar(0.08, -0.07, 0.07), Math.hypot(w, h) * 0.94, paintOf(k.frame, 0.4), { at: [0, h / 2, 0.06], rot: [0, 0, (Math.atan2(h, w) * 180) / Math.PI] });
  if (v === 2) m.print(RUST_RUNS[0], w * 0.7, h * 0.7, { at: [0, h * 0.6, 0.125] });
});

// ------------------------------------------------------------------ frames, fillers, lamps

/** Plain filler for odd gaps */
export const plainPlate = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  base(m, w, h, v === 9 ? 0x1a1e20 : k.paint);
  if (w > 1 && h > 0.7 && v !== 9) {
    slab(m, w - 0.16, h - 0.16, 0.018, paintOf(k.paint, 0.6), { at: [0, 0.08, 0.04], bevel: 0.008 });
    bolts(m, [[-w / 2 + 0.16, 0.16, 0.058], [w / 2 - 0.16, 0.16, 0.058], [-w / 2 + 0.16, h - 0.16, 0.058], [w / 2 - 0.16, h - 0.16, 0.058]], steel, 0.018, 0.012);
  }
});

/** Plank beside stairs */
const stairPlate = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  slab(m, w - 0.012, h, 0.07, paintOf(v === 1 ? k.old : k.paint, 0.6), { bevel: 0.014 });
  slab(m, w - 0.012, 0.3, 0.05, paintOf(k.frame, 0.8), { at: [0, 0, 0.07] });
  rivets(m, [[0, 0.5, 0.07], [0, h - 0.15, 0.07]], steel);
  slab(m, w, 0.16, 0.05, paintOf(k.accent, 0.8), { at: [0, Math.min(h - 0.2, 1.1), 0.07] });
});

/** Upright boiler plate for pillars and tight bends */
const pillarPlate = prop((m, w: number, h: number, v: number, k: FreightLook) => {
  slab(m, w - 0.01, h, 0.07, paintOf(v === 1 ? k.old : k.paint, 0.6), { bevel: 0.016 });
  const pts: V3[] = steps(0.2, h - 0.2, 0.32).flatMap((y): V3[] => [[-w / 2 + 0.07, y, 0.07], [w / 2 - 0.07, y, 0.07]]);
  rivets(m, pts, paintOf(k.paint, 0.9), 0.02);
  slab(m, w, 0.34, 0.09, paintOf(k.frame, 0.8), { at: [0, 0, 0.05] });
  if (h > 1.6) {
    slab(m, w, 0.3, 0.03, paintOf(k.accent, 0.85), { at: [0, 0.75, 0.07] });
    m.print(SCRAPES, w, 0.34, { at: [0, 0.9, 0.103] });
  }
  if (h > 3) for (const y of steps(2.4, h - 0.3, 2.6)) slab(m, w, 0.14, 0.05, paintOf(k.frame, 0.7), { at: [0, y, 0.07] });
  if (h > 4 && v === 2) m.print(RUST_RUNS[0], w * 0.8, 1.6, { at: [0, 3.4, 0.073] });
});

/** Frame on a joint: rolled column with foot plate, stiffeners and a splice; `role` 1 heavy, 0 light, 2 corner, +10 without a foot */
export const dockFrame = prop((m, h: number, role: number, v: number, k: FreightLook) => {
  const kind = role % 10;
  const foot = role < 10;
  const f = paintOf(k.frame, 0.65);
  if (kind === 0) {
    upright(m, channel(0.17, 0.15), h, f, { bevel: 0.016 });
    if (foot && h > 1) slab(m, 0.23, 0.18, 0.18, f);
    for (const y of steps(1.2, h, 3.3).slice(0, -1)) bolts(m, [[0, y, 0.15]], steel);
    return;
  }
  const [w, d] = kind === 2 ? [0.62, 0.42] : [0.46, 0.42];
  if (kind === 2) upright(m, [[0, -w / 2], [d * 0.6, -w / 2], [d, -w * 0.28], [d, w * 0.28], [d * 0.6, w / 2], [0, w / 2]], h, f, { bevel: 0.02 });
  else upright(m, column(w, d).slice(2, -2), h, f, { bevel: 0.01 });
  if (foot && h > 1.4) {
    // Foot: base plate, gussets, painted edge that everything runs into
    slab(m, w + 0.2, 0.05, d + 0.1, iron);
    for (const s of [-1, 1]) m.plate([[0, 0], [s * 0.1, 0], [s * 0.1, 0.05], [0, 0.4]], 0.03, f, { at: [(s * w) / 2, 0.05, d - 0.06], bevel: 0 });
    slab(m, w + 0.02, 1.15, 0.014, M.paint(k.accent, { wear: 0.95 }), { at: [0, 0.06, d] });
    m.print(HAZARD, 1.1, w * 0.92, { at: [0, 0.64, d + 0.017], rot: [0, 0, 90] });
    m.print(SCRAPES, w, 0.6, { at: [0, 0.6, d + 0.02] });
  }
  if (kind === 1) {
    // Web stiffeners and splice plates
    for (const y of steps(1.4, Math.min(h, 9), 1.45).slice(0, -1)) slab(m, w - 0.03, 0.03, d - 0.05, f, { at: [0, y, 0.01], bevel: 0, sides: 'b' });
    for (const y of [4.4]) {
      if (y > h - 1) continue;
      slab(m, w - 0.04, 0.6, 0.02, f, { at: [0, y - 0.3, d], bevel: 0.006 });
      rivets(m, [-0.2, 0, 0.2].flatMap((q): V3[] => [[-0.13, y + q, d + 0.02], [0.13, y + q, d + 0.02]]), steel, 0.024);
    }
    if (h > 6) m.plate([[0, 0], [0.02, 0], [0.62, 0.8], [0.62, 0.9], [0, 0.9]], 0.05, f, { at: [0.025, h - 0.9, d - 0.03], rot: [0, -90, 0], bevel: 0 });
    if (v === 1 && h > 3 && foot) m.print(label([['C 14', 'C 15', 'C 16'][v]], 128, 72, WORDS), 0.32, 0.18, { at: [0, 2, d + 0.003] });
  }
  if (h > 3) m.print(RUST_RUNS[v % 2], w * 0.9, 1.5, { at: [0, Math.min(h - 0.9, 3.4), d + 0.004] });
});

/** Coping on walls that end in the open */
const copingRail = prop((m, w: number, k: FreightLook) => {
  moulding(m, [[-0.3, -0.34], [0.2, -0.34], [0.2, -0.12], [0.34, -0.12], [0.34, 0.06], [-0.3, 0.06]], w, paintOf(k.frame, 0.8), { bevel: 0.02 });
  moulding(m, bar(0.355, -0.08, 0.02, 0.33), w, paintOf(k.accent, 0.95));
});

/** Dock lamp: a deep enamel shade on a swan neck. `state` on, faulty or dead. */
export const dockLamp = prop((m, state: 'on' | 'faulty' | 'dead', v: number) => {
  const on = state !== 'dead';
  const colour = v === 2 ? 0xd8e4ff : 0xffb45e;
  slab(m, 0.2, 0.34, 0.03, iron, { at: [0, -0.17, 0] });
  bolts(m, [[0, -0.12, 0.03], [0, 0.12, 0.03]], steel, 0.016, 0.012);
  wire(m, [[0, -0.04, 0.02], [0, 0.18, 0.12], [0, 0.34, 0.34], [0, 0.28, 0.58], [0, 0.12, 0.64]], 0.024, iron);
  const tilt: V3 = [state === 'dead' && v === 1 ? 24 : 0, 0, state === 'dead' && v === 1 ? 14 : 0];
  m.lathe([[0.315, 0], [0.27, 0.1], [0.14, 0.2], [0.07, 0.24], [0.07, 0.33], [0, 0.36]], M.gloss(0x2c4038, { wear: 0.7, rough: 0.32 }), { at: [0, -0.2, 0.64], rot: tilt, sides: 12, crease: 40 });
  m.lathe([[0.07, 0.2], [0.2, 0.14], [0.308, 0.004]], M.gloss(0xb0aa98, { wear: 0.3 }), { at: [0, -0.2, 0.64], rot: tilt, sides: 12 });
  m.lathe([[0, -0.03], [0.07, 0.01], [0.06, 0.1], [0, 0.14]], on ? M.glow(colour, state === 'on' ? 4 : 2.6, state === 'on' ? 'steady' : 'faulty') : M.glass(0x8a8a80, 0.6), { at: [0, -0.18, 0.64], rot: tilt, sides: 8 });
  if (on) m.light([0, -0.34, 0.75], colour, state === 'on' ? 3.4 : 1.6, 10.5, [0, -1, 0.08]);
});

// ------------------------------------------------------------------ the whole wall

const STYLE: WallStyle<FreightLook> = {
  look: () => FREIGHT_LOOKS[0],
  plain: plainPlate,
  foot: [
    { id: 'kick', make: kickPlate, h: [1, 1.4], quiet: true, weight: 2 },
    { id: 'eyes', make: lashingEyes, h: [1, 1.4], quiet: true, weight: 1.4 },
    { id: 'rubber', make: dockRubbers, h: [1, 1.4] },
    { id: 'pipes', make: lowPipes, h: [1, 1.4] },
    { id: 'grille', make: footGrille, h: [1, 1.4], quiet: true },
    { id: 'chest', make: chockChest, h: [1, 1.4], w: 2.6, weight: 0.5, deep: true },
  ],
  main: [
    { id: 'corrugated', make: corrugated, h: [1, 4.6], quiet: true, weight: 1.6 },
    { id: 'riveted', make: riveted, h: [1, 4.6], quiet: true, weight: 1.6 },
    { id: 'braced', make: braced, h: [1.8, 4.6], quiet: true },
    { id: 'louvres', make: louvres, h: [1.4, 4.2], quiet: true, weight: 0.8 },
    { id: 'roller', make: rollerDoor, h: [2.8, 3.4], tall: true, w: 2.7, weight: 2.2 },
    { id: 'hatch', make: crewHatch, h: [2.2, 3.4], tall: true, weight: 1.1 },
    { id: 'fan', make: ventilator, h: [2.2, 3.6] },
    { id: 'pipes', make: pipeBank, h: [2, 4.4] },
    { id: 'switch', make: switchgear, h: [2.6, 3.6] },
    { id: 'hose', make: hoseReel, h: [2.2, 3.6] },
    { id: 'winch', make: winchNiche, h: [2.6, 3.6] },
    { id: 'lashing', make: lashingRack, h: [2.2, 3.4] },
    { id: 'board', make: noticeBoard, h: [2.2, 3.4], weight: 0.8 },
    { id: 'office', make: officeWindow, h: [2.6, 3.6] },
    { id: 'bottles', make: bottleRack, h: [2.4, 3.4], weight: 0.7 },
    { id: 'cables', make: cableWall, h: [2.2, 4.2] },
    { id: 'fire', make: firePoint, h: [2.4, 3.4], weight: 0.7 },
    { id: 'tank', make: wallTank, h: [2.4, 3.6], weight: 0.8 },
  ],
  upper: [
    { id: 'plate', make: upperPlate, h: [0.8, 6.2], quiet: true, weight: 1.5 },
    { id: 'waves', make: upperWaves, h: [0.8, 6.2], quiet: true, weight: 1.3 },
    { id: 'braced', make: braced, h: [2, 5], quiet: true },
    { id: 'louvres', make: louvres, h: [1.4, 4.6], weight: 0.8 },
    { id: 'flood', make: floodlights, h: [2.4, 5.4], weight: 1.3 },
    { id: 'jib', make: jibCrane, h: [2.6, 5], w: 2.6 },
    { id: 'duct', make: ductMouth, h: [2.6, 5.4] },
  ],
  high: [
    { id: 'a', make: highField, h: [0.4, 9], quiet: true, variants: 4 },
    { id: 'b', make: highField, h: [0.4, 9], variants: 4 },
  ],
  tunnel: [
    { id: 'riveted', make: riveted, h: [0.6, 6], quiet: true },
    { id: 'corrugated', make: corrugated, h: [0.6, 6], quiet: true },
    { id: 'cables', make: cableWall, h: [2.2, 4.2] },
    { id: 'pipes', make: pipeBank, h: [2, 4.4] },
    { id: 'switch', make: switchgear, h: [2.6, 3.6] },
    { id: 'hose', make: hoseReel, h: [2.2, 3.6] },
    { id: 'hatch', make: crewHatch, h: [1.6, 3.4], tall: true },
    { id: 'lashing', make: lashingRack, h: [2.2, 3.4] },
  ],
  torn: (w, h, v, k) => tornWall(w, h, v, k.paint, k.frame, 0x7a7048),
  stair: stairPlate,
  stave: pillarPlate,
  rib: dockFrame,
  ribWidth: 0.5,
  ribAt: (j) => (j.i % 2 === 0 ? 1 : 0),
  coping: copingRail,
  head: 0.5,
  lamp: { make: dockLamp, y: 4.1, z: 0.42, tunnelY: 3.1 },
};

/** W-beam crash rail as on a road, for the foot of the wall */
const CRASH: V2[] = [[0.24, -0.16], [0.3, -0.13], [0.3, -0.07], [0.24, -0.02], [0.24, 0.02], [0.3, 0.07], [0.3, 0.13], [0.24, 0.16]];

const crashPost = prop((m) => {
  slab(m, 0.15, 0.84, 0.25, iron, { bevel: 0.014 });
  bolts(m, [[0, 0.66, 0.285]], steel, 0.022);
});

/** Catwalk deck, toe board and two rails, 1 m wide */
const catwalkParts = (k: FreightLook) => [
  { section: [[0, -0.05], [1.02, -0.05], [1.02, 0.11], [0.99, 0.11], [0.99, 0], [0, 0]] as V2[], mat: M.steel(0x565b5c, { wear: 0.7 }) },
  { section: round(1, 0.55, 0.018, 3), mat: M.paint(k.accent, { wear: 0.8 }), closed: true, crease: 130 },
  { section: round(1, 1.05, 0.024, 4), mat: M.paint(k.accent, { wear: 0.8 }), closed: true, crease: 130 },
];

/** Bracket and rail post under and over a catwalk */
export const catwalkPost = prop((m, k: FreightLook) => {
  m.plate([[0, 0], [1, 0], [1, -0.1], [0.12, -0.85], [0, -0.85]], 0.05, paintOf(k.frame, 0.7), { at: [0.025, -0.05, 0], rot: [0, -90, 0], holes: [[[0.12, -0.12], [0.72, -0.12], [0.12, -0.62]]] });
  block(m, 0.04, 1.05, 0.04, M.paint(k.accent, { wear: 0.8 }), { at: [0, 0, 1], bevel: 0.005 });
});

export interface FreightOptions {
  /** Which bays; default all */
  where?: (bay: WallBay) => boolean;
  /** Share of bays with machinery, doors and racks rather than plain plate, 0..1. Default 0.62. */
  density?: number;
  /** Colour sets, changing along the dock every few bays; default `FREIGHT_LOOKS` */
  looks?: FreightLook[];
  /** Words painted across several bays 5.4 m up, one after the other along the longest walls. [] for none. */
  words?: string[];
  /** Bays between lamps on average; default 3.6 */
  lampGap?: number;
  /** Catwalks along long tall walls; default true */
  catwalks?: boolean;
}

/** Dresses the walls of a map as a dock */
export function freightWalls(stage: Stage, opts: FreightOptions = {}): void {
  const looks = opts.looks ?? FREIGHT_LOOKS;
  const zone = (p: Piece): number => Math.floor((p.n + 3) / 13) + stage.runs.indexOf(p.walk.run);
  const look = (p: Piece): FreightLook => looks[zone(p) % looks.length];
  const walks = compose(stage, { ...STYLE, look, lookUp: (p) => ({ ...look(p), paint: look(p).upper, old: look(p).paint }) }, { where: opts.where, density: opts.density ?? 0.62, lampGap: opts.lampGap ?? 3.6 });

  const words = [...(opts.words ?? ['AEGIS FREIGHT', 'BAY 2', 'STAND CLEAR', 'DOCK 9'])];
  let fans = 0;
  let ladders = 0;
  for (const walk of [...walks].sort((a, b) => b.run.length - a.run.length)) {
    const k = look(walk.pieces[0]);
    const calm = (p: Piece): boolean => p.harm < 0.55 && !p.tight;
    // Plinth, crash rail, girts and the crane rail under the roof
    walk.rail(0, [{ section: [[0, -0.05], [0.13, -0.05], [0.13, 0.13], [0.09, 0.17], [0, 0.17]], mat: M.paint(0x202529, { wear: 0.8 }) }], { where: (p) => p.kind !== 'slope' });
    walk.rail(1.2, [{ section: bar(0.17, -0.05, 0.07), mat: M.paint(k.frame, { wear: 0.8 }) }], { where: (p) => p.kind === 'full' && calm(p) && p.h > 4 });
    walk.rail(4.5, [{ section: [[0, -0.1], [0.3, -0.1], [0.3, -0.06], [0.05, -0.06], [0.05, 0.06], [0.3, 0.06], [0.3, 0.1], [0, 0.1]], mat: M.paint(k.frame, { wear: 0.6 }), bevel: 0.006 }], { where: (p) => p.h > 6 && calm(p), trap: true });
    walk.rail(9, [{ section: bar(0.34, -0.12, 0.12), mat: M.paint(k.frame, { wear: 0.4 }) }], { where: (p) => p.h > 11 });
    const top = Math.min(...walk.pieces.filter((p) => p.kind === 'full').map((p) => p.h));
    if (Number.isFinite(top) && top > 5) {
      walk.rail(top - 0.5, [{ section: [[0, 0], [0.26, 0], [0.26, 0.16], [0.4, 0.3], [0.4, 0.5], [0, 0.5]], mat: M.paint(k.frame, { wear: 0.4 }) }], { where: (p) => p.kind === 'full' && !p.open });
    }

    // Crash rail as on a road, wherever nobody needs to get through
    walk.rail(0.66, [{ section: CRASH, mat: M.paint(k.accent, { wear: 0.95 }), crease: 75, bevel: 0 }], {
      where: (p) => (p.kind === 'full' || p.kind === 'tunnel') && !p.door && p.harm < 0.3 && Math.floor((p.n + 2) / 6) % 3 !== 0,
      min: 4,
      each: (st) => {
        for (let s = st[0].s + 0.6; s < st[st.length - 1].s; s += 1.62) walk.at(s, 0.3).put(crashPost(), 0, 0, 0, { solid: false });
      },
    });

    // Cables and pipes in the upper band
    const tones = [0x16181a, 0x2c211c, 0x1c2c38, 0x44201a];
    walk.rail(4.86, [
      { section: [[0.06, 0], [0.4, 0], [0.4, 0.09], [0.385, 0.09], [0.385, 0.015], [0.06, 0.015]], mat: M.steel(0x6a7072), bevel: 0 },
      ...tones.map((c, i) => ({ section: [[0.075 + i * 0.075, 0.03], [0.09 + i * 0.075, 0.075 + (i % 2) * 0.014], [0.125 + i * 0.075, 0.075 + (i % 2) * 0.014], [0.14 + i * 0.075, 0.03]].reverse() as V2[], mat: M.rubber(c), crease: 100, ends: false })),
    ], { where: (p) => p.h > 6.6 && calm(p) });
    if (walk.run.length > 14) {
      const r = 0.17;
      walk.rail(8.35, [
        { section: front(0.2 + r, 0, r, 6), mat: M.paint(0x6a6f6c, { wear: 0.6 }), crease: 60, ends: false },
        { section: front(0.17, -0.34, 0.075, 4), mat: M.paint(0x74452a, { wear: 0.7 }), crease: 70, ends: false },
      ], { where: (p) => p.h > 9.4 && p.harm < 0.8 });
    }

    // A catwalk along one part of every long tall wall
    if (opts.catwalks !== false && walk.run.length > 30) {
      const start = Math.floor(stage.rnd() * 4) + 2;
      walk.rail(6.1, catwalkParts(k), {
        where: (p) => p.kind === 'full' && p.h > 9.4 && p.harm < 0.05 && Math.floor((p.bay.index + 20 - start) / 8) % 2 === 0,
        min: 9,
        each: (st) => {
          for (let s = st[0].s + 0.2; s <= st[st.length - 1].s; s += 2.1) {
            walk.at(s, 0.4).put(catwalkPost(k), 0, 0, 0, { y: 6.1, solid: false });
          }
          if (ladders++ < 7) walk.at(st[0].s - 0.5, 0.8).put(cagedLadder(7.4, k.accent), 0, 0);
        },
      });
    }

    // Lettering as tall as a man, a letter at a time so that it follows the curve
    const line = walk.pieces.filter((p) => p.kind === 'full' && p.h > 8.2 && calm(p));
    const word = words[0];
    if (word && line.length > word.length * 0.62 + 2) {
      const pitch = 1.62;
      const from = line[Math.floor(line.length * 0.5)].s + (word.length * pitch) / 2;
      const ok = [...word].every((_, i) => {
        const p = line.find((q) => Math.abs(q.s - (from - i * pitch)) <= q.w / 2 + 0.05);
        return p && walk.free(p).some((q) => q.y0 < 5.2 && q.y1 > 8 && q.w > p.w - 0.2);
      });
      if (ok) {
        words.shift();
        [...word].forEach((ch, i) => {
          if (ch === ' ') return;
          walk.at(from - i * pitch, 1.2).stick(bigStencil(ch), 0, 6.55, 1.42, { z: 0.2 });
        });
      }
    }

    // A few ventilators still turn
    for (const p of walk.pieces) {
      if (fans >= 3 || p.kind !== 'full' || p.h < 9.4 || p.harm > 0 || (p.n * 7) % 23 !== 5) continue;
      if (!walk.free(p).some((q) => q.y0 < 9.4 && q.y1 > 12.2 && q.w > 3)) continue;
      fans++;
      p.spot.put(bigFan(k), 0, 0.12, 0, { y: 10.6 });
      const speed = 0.5 + stage.rnd() * 0.5;
      p.spot.actor(fanBlades(0.98, 0), 0, 0.36, 0, (o, t) => o.rotation.set(0, 0, -t * speed), { y: 10.6 });
    }
  }
}

/** Housing for a turning fan 2 m across, high on the wall; centre at y = 0 */
export const bigFan = prop((m, k: FreightLook) => {
  const r = 1.04;
  const box = 2.6;
  stub(m, r, 0.01, M.glow(0x3a4a58, 0.35), { at: [0, 0, 0.02], rot: [90, 0, 0], sides: 24 });
  m.plate([[-box / 2, -box / 2], [box / 2, -box / 2], [box / 2, box / 2], [-box / 2, box / 2]], 0.5, paintOf(k.frame), { holes: [arc(0, 0, r, 0, 345, 23)], bevel: 0.03 });
  for (const t of [0.5, 1]) wire(m, Array.from({ length: 14 }, (_, i) => [Math.cos((i * Math.PI) / 7) * r * t, Math.sin((i * Math.PI) / 7) * r * t, 0.51] as V3), 0.016, steel, { closed: true });
  for (let i = 0; i < 3; i++) block(m, 0.035, r * 2.1, 0.02, steel, { at: [0, 0, 0.51], rot: [0, 0, i * 60], mid: true, bevel: 0 });
  m.light([0, 0, 1.2], 0x7a98b8, 0.7, 6, [0, -0.3, 1]);
});

/** Single modules for the workbench */
export const samples = (): Samples => {
  const [a, b, c] = FREIGHT_LOOKS;
  return {
    'roller door': rollerDoor(3.2, 4.5, 0, a),
    'crew hatch': crewHatch(3.2, 4.5, 1, b),
    corrugated: corrugated(3.2, 3.3, 1, a),
    riveted: riveted(3.2, 3.3, 0, b),
    braced: braced(3.2, 3.3, 0, c),
    ventilator: ventilator(3.2, 3.3, 0, a),
    'pipe bank': pipeBank(3.2, 3.3, 0, b),
    switchgear: switchgear(3.2, 3.3, 0, c),
    'hose reel': hoseReel(3.2, 3.3, 0, a),
    'winch niche': winchNiche(3.2, 3.3, 0, b),
    'lashing rack': lashingRack(3.2, 3.3, 0, c),
    'notice board': noticeBoard(3.2, 3.3, 1, a),
    'office window': officeWindow(3.2, 3.3, 0, b),
    'bottle rack': bottleRack(3.2, 3.3, 0, a),
    louvres: louvres(3.2, 3.3, 2, c),
    'cable wall': cableWall(3.2, 3.3, 0, b),
    'fire point': firePoint(3.2, 3.3, 0, a),
    'wall tank': wallTank(3.2, 3.3, 2, c),
    'caged ladder': cagedLadder(6, a.accent),
    'kick plate': kickPlate(3.2, 1.2, 0, a),
    'dock rubbers': dockRubbers(3.2, 1.2, 0, b),
    'low pipes': lowPipes(3.2, 1.2, 0, c),
    grille: footGrille(3.2, 1.2, 0, a),
    'chock chest': chockChest(3.2, 1.2, 0, b),
    'lashing eyes': lashingEyes(3.2, 1.2, 1, c),
    floodlights: floodlights(3.2, 3.6, 1, a),
    'jib crane': jibCrane(3.2, 3.6, 0, b),
    'duct mouth': ductMouth(3.2, 3.6, 0, c),
    'torn wall': tornWall(3.2, 3.3, 0, a.paint, a.frame, 0x7a7048),
    'dock lamp': dockLamp('on', 0),
    'dead lamp': dockLamp('dead', 1),
    'dock frame': dockFrame(6, 1, 1, a),
  };
};

/** The bench hall, all in freight */
export const walls = (stage: Stage): void => freightWalls(stage);

/** Claw marks for doors near a breach */
export const clawMarks = (v: number): PrintRef => CLAWS[v % CLAWS.length];
