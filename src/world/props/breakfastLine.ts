import type { Spot } from '../stage/stage';
import { M } from '../stage/matter';
import { Model, type V3, prop } from '../stage/model';
import { FONT, print, printsBy, scuff, text } from '../stage/prints';
import { foldedCloth } from './homeClothes';
import { dice } from './industryKit';
import type { Samples } from './library';
import { blueKnitting, crewMug, eddoTrumpet } from './people';
import { scrapAnimal } from './scrapAnimals';

/**
 * The Aegis Breakfast Railway. Lou had a bad knee and sixty-four people who like their tea hot, so Oona built a line
 * out of curtain rails and hung it from the sky on everybody's spare bootlaces, past all the upstairs windows. Pim was
 * the station master. It has not missed a morning since, though the tea has not been drunk for a while.
 *
 * Wagons stand on the rails at y = 0 and run along +X. The line itself is laid by `trackPiece` along a `RailPath`.
 */

type V2 = [number, number];
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
/** Half the distance between the rails, before the trains are made `SIZE` times as large */
const GAUGE = 0.2;
/** What the trains are scaled by. Everything the line itself is made of is drawn in real metres */
export const SIZE = 1.32;
const RAIL = GAUGE * SIZE;

const BRASS = M.polished(0xb08a40, { rough: 0.3, wear: 0.3 });
const COPPER = M.polished(0xd07a48, { rough: 0.34, wear: 0.35 });
const STEEL = M.steel(0x8a949a, { rough: 0.35, wear: 0.4 });
/** Jar lids, matt enough to be seen in the evening */
const LID = M.paint(0x8f8878, { rough: 0.45, wear: 0.3 });
const DARK = M.paint(0x24282c, { rough: 0.4, wear: 0.5 });
const CORK = M.wood(0xa88458, { wear: 0.3 });
const WOOD = M.wood(0x8a6236, { wear: 0.5 });
const CREAM = M.paint(0xcfc3a0, { rough: 0.36, wear: 0.35 });
const RED = M.paint(0xa23428, { rough: 0.32, wear: 0.4 });
const LAMP = M.glow(0xffc874, 2.6);

// ================================================================== the way it goes

/** A closed line on the floor plan in metres, rounded off, that can be asked for the place at so many metres */
export class RailPath {
  readonly length: number;
  private readonly pts: V2[];
  private readonly step: number;

  /** `soft`: metres over which corners are rounded */
  constructor(corners: V2[], soft = 2.2) {
    const cut = 0.4;
    let line: V2[] = [];
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length];
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / cut));
      for (let k = 0; k < n; k++) line.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    });
    // Every pass is a short average; a few of them are as good as a bell curve
    const w = Math.max(1, Math.round(soft / cut));
    for (let pass = 0; pass < 3; pass++) {
      line = line.map((_, i) => {
        let [x, z] = [0, 0];
        for (let k = -w; k <= w; k++) { const p = line[(i + k + line.length) % line.length]; x += p[0]; z += p[1]; }
        return [x / (2 * w + 1), z / (2 * w + 1)];
      });
    }
    // Again, with equal steps
    let total = 0;
    const far = line.map((p, i) => { const q = line[(i + 1) % line.length]; const d = Math.hypot(q[0] - p[0], q[1] - p[1]); total += d; return total - d; });
    this.length = total;
    const n = Math.round(total / 0.25);
    this.step = total / n;
    this.pts = [];
    let j = 0;
    for (let i = 0; i < n; i++) {
      const s = i * this.step;
      while (j < line.length - 1 && far[j + 1] <= s) j++;
      const q = line[(j + 1) % line.length];
      const k = (s - far[j]) / (Math.hypot(q[0] - line[j][0], q[1] - line[j][1]) || 1);
      this.pts.push([line[j][0] + (q[0] - line[j][0]) * k, line[j][1] + (q[1] - line[j][1]) * k]);
    }
  }

  at(s: number): V2 {
    const n = this.pts.length;
    const u = ((((s / this.length) % 1) + 1) % 1) * n;
    const i = Math.floor(u) % n;
    const [a, b] = [this.pts[i], this.pts[(i + 1) % n]];
    return [a[0] + (b[0] - a[0]) * (u - i), a[1] + (b[1] - a[1]) * (u - i)];
  }

  /** The way it runs there, one metre long */
  way(s: number): V2 {
    const [a, b] = [this.at(s - 0.3), this.at(s + 0.3)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  }

  /** `off` metres to the right of the line, seen the way it runs */
  beside(s: number, off: number): V2 {
    const [p, d] = [this.at(s), this.way(s)];
    return [p[0] - d[1] * off, p[1] + d[0] * off];
  }

  /** Metres along the line to the place nearest to a point */
  near(x: number, z: number): number {
    let [best, k] = [Infinity, 0];
    this.pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < best) [best, k] = [d, i]; });
    return k * this.step;
  }
}

const LACES = [0xb0a890, 0x6a2c28, 0x3f5a6a, 0x54703c, 0xb8862a, 0x5a4632, 0x8a949a, 0x7a4a6a];
const RULERS = [0xb08a4c, 0x9a7440, 0xc0a05c, 0x8a6236];

/**
 * The line from `from` to `to` metres, drawn round `[ox, oz]`, with `up` metres of bootlace above it. Curtain rails on
 * school rulers, two slats underneath, a yoke every 2.4 m and a bulb under every third.
 */
export function trackPiece(path: RailPath, from: number, to: number, [ox, oz]: V2, up: number): Model {
  const m = new Model();
  const r = dice(Math.round(from) + 3);
  const n = Math.max(2, Math.round((to - from) / 0.8));
  const along = (off: number, y: number): V3[] => Array.from({ length: n + 1 }, (_, i): V3 => { const [x, z] = path.beside(from + ((to - from) * i) / n, off); return [x - ox, y, z - oz]; });
  for (const s of [-1, 1]) {
    m.tube(along(s * RAIL, -0.014), 0.019, BRASS, { sides: 5, segments: n * 2 });
    m.tube(along(s * 0.22, -0.1), 0.045, WOOD, { sides: 4, segments: n * 2 });
  }
  const yaw = (s: number): number => { const [dx, dz] = path.way(s); return Math.atan2(-dz, dx) / RAD; };
  for (let s = Math.ceil(from / 0.48) * 0.48; s < to; s += 0.48) {
    const [x, z] = path.at(s);
    m.box(0.06, 0.024, 0.76 + r() * 0.05, M.wood(RULERS[Math.floor(r() * 4)], { wear: 0.3 }), { at: [x - ox, -0.056, z - oz], rot: [0, yaw(s) + r() * 4 - 2, 0], bevel: 0 });
  }
  for (let k = Math.ceil(from / 2.4); k * 2.4 < to; k++) {
    const s = k * 2.4;
    const [x, z] = path.at(s);
    m.box(0.07, 0.06, 1.14, WOOD, { at: [x - ox, -0.2, z - oz], rot: [0, yaw(s), 0], bevel: 0.012 });
    for (const side of [-1, 1]) {
      const [lx, lz] = path.beside(s, side * 0.53);
      const lean = (r() - 0.5) * 0.1;
      const lace = M.cloth(LACES[Math.floor(r() * LACES.length)]);
      m.tube([[lx - ox, -0.2, lz - oz], [lx - ox + lean, up, lz - oz]], 0.011, lace, { sides: 4, segments: 1 });
      // The knot, and what was left of the lace
      m.ball(0.032, lace, { at: [lx - ox, -0.12, lz - oz], sides: 6 }).tube([[lx - ox, -0.12, lz - oz], [lx - ox + 0.06, -0.24, lz - oz + 0.03], [lx - ox + 0.05, -0.36, lz - oz]], 0.008, lace, { sides: 3, segments: 3 });
    }
    if (k % 3 === 0) m.cyl(0.05, 0.05, DARK, { at: [x - ox, -0.25, z - oz], sides: 8 }).ball(0.062, LAMP, { at: [x - ox, -0.31, z - oz], sides: 9 }).light([x - ox, -0.5, z - oz], 0xffbe74, 0.5, 4.5);
  }
  return m;
}

/** A bridge of broom handles and forks over a crossing, between two places on the line; the train runs through it */
export function trackBridge(path: RailPath, from: number, to: number, [ox, oz]: V2): Model {
  const m = new Model();
  const n = Math.round((to - from) / 0.85);
  const p = (i: number, off: number, y: number): V3 => { const [x, z] = path.beside(from + ((to - from) * i) / n, off); return [x - ox, y, z - oz]; };
  const high = (i: number): number => 0.12 + 1.74 * Math.pow(Math.sin((Math.PI * i) / n), 0.8);
  const all = Array.from({ length: n + 1 }, (_, i) => i);
  for (const s of [-0.56, 0.56]) {
    m.tube(all.map((i) => p(i, s, high(i))), 0.032, RED, { sides: 6, segments: n * 3 });
    m.tube(all.map((i) => p(i, s, -0.14)), 0.034, RED, { sides: 6, segments: n * 3 });
    for (let i = 1; i < n; i++) m.tube([p(i, s, -0.14), p(i, s, high(i))], 0.017, RED, { sides: 5, segments: 1 });
    for (let i = 0; i < n; i++) {
      // Two forks to a field, prongs up
      m.tube(i < n / 2 ? [p(i + 1, s, -0.1), p(i, s, high(i))] : [p(i, s, -0.1), p(i + 1, s, high(i + 1))], 0.012, STEEL, { sides: 4, segments: 1 });
    }
    // Bulbs along the top
    for (let i = 0; i <= n * 2; i++) { const q = i / 2; m.ball(0.045, LAMP, { at: p(q, s, high(q) + 0.06), sides: 7 }); }
  }
  for (let i = 0; i <= n; i++) {
    m.tube([p(i, -0.56, -0.16), p(i, 0.56, -0.16)], 0.02, RED, { sides: 5, segments: 1 });
    if (high(i) > 1.44) m.tube([p(i, -0.56, high(i)), p(i, 0.56, high(i))], 0.02, RED, { sides: 5, segments: 1 });
  }
  for (const i of [1, n * 0.35, n * 0.65, n - 1]) m.light(p(i, 0, high(i) + 0.3), 0xffbe74, 0.8, 5);
  return m;
}

// ================================================================== signs

export const HALTS = [
  ['Lou Central', 'Change here for second breakfast'],
  ['Upper Inge', 'Mind the wool'],
  ['Bashir Halt', 'Request stop. Wave a leaf'],
  ['Ruth Road', 'For the bridge'],
  ['Pim Grand Terminus', 'Trains go round and come back'],
  ['Laundry', 'All socks change'],
  ['Eddo Junction', 'End of the quiet carriage'],
  ['Mr Crane', 'Tea only'],
] as const;
const sign = printsBy((k: number) => print(`halt-${k}`, 420, 130, (g, w, h, rnd) => {
  const grey = k === 7;
  g.fillStyle = grey ? '#8a8f92' : '#e2d6b4'; g.fillRect(0, 0, w, h);
  g.fillStyle = grey ? '#6c7276' : ['#27506a', '#27506a', '#3f5f38', '#27384e', '#a23428', '#4a6a74', '#6a2c2c'][k]; g.fillRect(9, 9, w - 18, h - 18);
  text(g, HALTS[k][0], w / 2, 66, 50, '#f2e8cc', { font: FONT.serif, weight: 700, align: 'center', maxW: w - 50 });
  text(g, HALTS[k][1], w / 2, 102, 24, grey ? '#d8dcdc' : '#e8d8a8', { font: FONT.serif, weight: 400, align: 'center', maxW: w - 50 });
  scuff(g, w, h, rnd, 10);
}));

const table = printsBy((_k: number) => print('breakfast-line', 420, 560, (g, w, h, rnd) => {
  g.fillStyle = '#e6dbba'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#a23428'; g.fillRect(0, 0, w, 96);
  text(g, 'Aegis Breakfast', w / 2, 44, 38, '#f4e8c8', { font: FONT.serif, weight: 700, align: 'center', maxW: w - 40 });
  text(g, 'Railway', w / 2, 82, 38, '#f4e8c8', { font: FONT.serif, weight: 700, align: 'center', maxW: w - 40 });
  const rows = [['7:25', 'The breakfast', 'hot'], ['7:26', 'The post', 'if there is any'], ['7:27', 'The wash', 'damp'], ['7:28', 'The breakfast', 'again']];
  rows.forEach(([at, what, how], i) => {
    const y = 148 + i * 52;
    text(g, at, 28, y, 32, '#a23428', { font: FONT.serif, weight: 700 });
    text(g, what, 112, y, 29, '#2c2620', { font: FONT.serif, weight: 700, maxW: 176 });
    text(g, how, w - 26, y, 23, '#5a4632', { font: FONT.hand, weight: 700, align: 'right', maxW: 118 });
    g.strokeStyle = 'rgba(90,70,50,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(24, y + 15); g.lineTo(w - 24, y + 15); g.stroke();
  });
  // Pim's crayon: an engine, and a robot that waves at it
  g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#2f5f8a'; g.strokeRect(52, 404, 74, 58); g.strokeRect(126, 424, 84, 38); g.strokeRect(184, 390, 16, 32);
  g.strokeStyle = '#3a2c20'; for (const x of [78, 116, 156, 194]) { g.beginPath(); g.arc(x, 476, 13, 0, TAU); g.stroke(); }
  g.strokeStyle = '#8a8a80'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(206 + i * 26, 372 - i * 9, 10 + i * 5, 0, TAU); g.stroke(); }
  g.strokeStyle = '#d09a1c'; g.strokeRect(318, 396, 42, 36); g.strokeRect(322, 436, 34, 38); g.beginPath(); g.moveTo(318, 450); g.lineTo(290, 412); g.moveTo(360, 450); g.lineTo(374, 474); g.stroke();
  text(g, 'Station master: Pim, 7', w / 2, 524, 27, '#2f5f8a', { font: FONT.hand, weight: 700, align: 'center', maxW: w - 40 });
  scuff(g, w, h, rnd, 14);
}));

/** The timetable in a frame, for a wall. Stands on y = 0, 1.1 m high */
export const lineTimetable = prop((m) => {
  m.box(0.86, 1.13, 0.045, M.wood(0x4a3020, { wear: 0.4 }), { at: [0, 0, 0], bevel: 0.012 }).print(table(0), 0.78, 1.04, { at: [0, 0.565, 0.026] });
  m.tube([[0, 1.13, 0.03], [0, 1.24, 0.08], [0, 1.26, 0.22]], 0.012, BRASS, { sides: 6 }).lathe([[0.03, 0.07], [0.05, 0.05], [0.1, 0]], BRASS, { at: [0, 1.19, 0.24], sides: 14 }).ball(0.03, LAMP, { at: [0, 1.2, 0.24], sides: 7 });
  m.light([0, 1.05, 0.4], 0xffcf90, 0.8, 2.6);
});

/**
 * A halt: planks from an upstairs wall to the line, `reach` metres off it, with a name, a bench and a lamp. The wall is
 * at z = 0 and the rails at y = 0.
 */
export const halt = prop((m, k: number, reach: number = 2.5) => {
  const r = dice(k + 40);
  const d = reach - 0.5;
  const grey = k === 7;
  const board = grey ? M.paint(0x7c8286, { wear: 0.1 }) : WOOD;
  const W = 1.5;
  for (let i = 0; i < 6; i++) m.box(W / 6 - 0.012, 0.035, d, grey ? board : M.wood([0x8a6236, 0x7a5630, 0x96703e][Math.floor(r() * 3)], { wear: 0.6 }), { at: [(i - 2.5) * (W / 6), 0.02, d / 2], bevel: 0.004 });
  for (const s of [-1, 1]) {
    m.box(0.07, 0.09, d, board, { at: [s * 0.6, -0.07, d / 2], bevel: 0.01 });
    m.tube([[s * 0.6, -1.25, 0.04], [s * 0.6, -0.05, d * 0.72]], 0.035, grey ? board : STEEL, { sides: 6, segments: 1 });
    // A handrail of knitting needles and string
    for (let i = 0; i < 4; i++) m.cyl(0.013, 0.5, grey ? STEEL : BRASS, { at: [s * (W / 2 - 0.04), 0.05, 0.1 + (i * (d - 0.2)) / 3], sides: 5 });
    m.tube([[s * (W / 2 - 0.04), 0.54, 0.06], [s * (W / 2 - 0.04), 0.5, d / 2], [s * (W / 2 - 0.04), 0.54, d - 0.08]], 0.011, M.cloth(grey ? 0x9aa0a2 : 0x3f6488), { sides: 4, segments: 6 });
  }
  // The name, facing the street, over the edge where one gets in
  for (const s of [-1, 1]) m.cyl(0.02, 1.42, grey ? STEEL : BRASS, { at: [s * 0.66, 0.04, d - 0.14], sides: 7 });
  m.box(1.42, 0.45, 0.035, DARK, { at: [0, 1.06, d - 0.14], bevel: 0.01 }).print(sign(k), 1.36, 0.421, { at: [0, 1.285, d - 0.12] }).print(sign(k), 1.36, 0.421, { at: [0, 1.285, d - 0.16], rot: [0, 180, 0] });
  m.lathe([[0.03, 0.09], [0.05, 0.07], [0.13, 0]], grey ? STEEL : RED, { at: [0, 1.56, d - 0.06], sides: 16 }).ball(0.04, LAMP, { at: [0, 1.56, d - 0.06], sides: 8 }).light([0, 1.36, d + 0.3], 0xffcf90, 0.7, 3.5);
  // A bench for two cups
  m.box(0.6, 0.03, 0.18, board, { at: [-0.36, 0.24, 0.42], bevel: 0.006 });
  for (const s of [-1, 1]) m.box(0.03, 0.2, 0.16, board, { at: [-0.36 + s * 0.24, 0.05, 0.42], bevel: 0.004 });
  if (grey) m.cyl(0.05, 0.1, M.ceramic(0x9aa0a2), { at: [-0.36, 0.27, 0.42], sides: 12 });
  else m.add(crewMug((['Lou', 'Inge', 'Bashir', 'Ruth', 'Pim', 'Mags', 'Eddo'] as const)[k], false), { at: [-0.5 + r() * 0.24, 0.27, 0.42], rot: [0, r() * 300, 0], scale: 1.3 });
});

/** How breakfast gets up there: a beam over the counter, a wheel, a rope, and a basket with three trays in it. The rails are at y = 0 */
export const breakfastHoist = prop((m, drop: number = 2.6) => {
  m.box(0.1, 0.12, 1.5, WOOD, { at: [0, 1.5, 0.75], bevel: 0.014 }).tube([[0, 0.5, 0.04], [0, 1.5, 1]], 0.035, WOOD, { sides: 6, segments: 1 });
  m.lathe([[0.03, -0.04], [0.2, -0.04], [0.16, 0], [0.2, 0.04], [0.03, 0.04]], RED, { at: [0, 1.38, 1.3], rot: [0, 0, 90], sides: 26 });
  for (const s of [-1, 1]) m.tube([[0, 1.38, 1.3 + s * 0.17], [0, s > 0 ? -drop + 0.62 : 0.1, 1.3 + s * 0.17]], 0.012, M.cloth(0xb09a70), { sides: 5, segments: 1 });
  m.lathe([[0.26, 0], [0.34, 0.3], [0.36, 0.31], [0.33, 0.29], [0.25, 0.03], [0, 0.03]], M.wood(0x9a7440, { wear: 0.4 }), { at: [0, -drop, 1.47], sides: 22 });
  for (const s of [-1, 1]) m.tube([[s * 0.34, -drop + 0.3, 1.47], [s * 0.2, -drop + 0.55, 1.47], [0, -drop + 0.62, 1.47]], 0.016, M.wood(0x9a7440), { sides: 5 });
  m.add(crewMug('Lou'), { at: [0.1, -drop + 0.12, 1.5], scale: 1.5 }).add(crewMug('Tomas'), { at: [-0.12, -drop + 0.12, 1.4], scale: 1.5, rot: [0, 130, 0] });
  for (let i = 0; i < 4; i++) m.plate(SLICE, 0.03, M.paper(0xb88a48), { at: [-0.04 + i * 0.05, -drop + 0.1, 1.6], rot: [10, 80, 0], bevel: 0.006, scale: 0.8 });
});

// ================================================================== what runs on it

const SLICE: V2[] = [[-0.11, 0], [0.11, 0], [0.115, 0.12], [0.13, 0.17], [0.1, 0.215], [0.04, 0.23], [0, 0.222], [-0.04, 0.23], [-0.1, 0.215], [-0.13, 0.17], [-0.115, 0.12]];
const SOCK: V2[] = [[-0.045, 0], [0.045, 0], [0.045, -0.13], [0.12, -0.17], [0.12, -0.22], [0, -0.225], [-0.045, -0.19]];

/** Wheels from the lids of jam jars, corks for buffers, a cup hook at each end */
function frame(m: Model, len: number, color: number, wheels: number[] = [-0.32, 0.32], r = 0.1): void {
  m.box(len, 0.055, 0.34, M.paint(color, { rough: 0.36, wear: 0.4 }), { at: [0, 0.15, 0], bevel: 0.012 });
  for (const x of wheels) for (const s of [-1, 1]) {
    m.lathe([[r + 0.018, 0], [r + 0.018, 0.012], [r, 0.014], [r, 0.045], [r * 0.7, 0.045], [r * 0.7, 0.03], [0, 0.03]], LID, { at: [x, r - 0.005, s * (GAUGE - 0.026)], rot: [s * 90, 0, 0], sides: 18 });
    m.cyl(0.026, 0.02, BRASS, { at: [x, r - 0.005, s * (GAUGE + 0.004)], rot: [s * 90, 0, 0], sides: 8 });
  }
  for (const s of [-1, 1]) {
    for (const z of [-0.11, 0.11]) m.cyl(0.026, 0.055, CORK, { at: [s * (len / 2), 0.18, z], rot: [0, 0, -s * 90], sides: 8 });
    m.tube([[s * (len / 2), 0.17, 0], [s * (len / 2 + 0.07), 0.17, 0], [s * (len / 2 + 0.1), 0.2, 0]], 0.009, BRASS, { sides: 4 });
  }
}

/** An open wagon: planks and low sides */
function open(m: Model, color: number, side = 0.1, len = 1.06): void {
  frame(m, len, 0x2a2e30);
  const paint = M.paint(color, { rough: 0.36, wear: 0.4 });
  m.box(len, 0.03, 0.5, WOOD, { at: [0, 0.205, 0], bevel: 0.006 });
  if (side <= 0) return;
  for (const s of [-1, 1]) m.box(len, side, 0.022, paint, { at: [0, 0.23, s * 0.24], bevel: 0.005 }).box(0.022, side, 0.5, paint, { at: [s * (len / 2 - 0.011), 0.23, 0], bevel: 0.005 });
}

/** Two buttons of light in the front and a little face of brass round them */
function headlamp(m: Model, x: number, y: number, r = 0.055): void {
  m.lathe([[r * 0.6, 0], [r * 1.25, 0.05], [r * 1.3, 0.07], [r * 1.1, 0.065]], BRASS, { at: [x, y, 0], rot: [0, 0, -90], sides: 16 }).ball(r, M.glow(0xffe2a8, 3.6), { at: [x + 0.045, y, 0], sides: 10, scale: [0.5, 1, 1] });
}

/** Cotton wool on a wire. It is meant to be steam, and it does look windy */
function steam(m: Model, at: V3): void {
  for (let i = 0; i < 5; i++) m.ball(0.045 + i * 0.017, M.cloth(0xd0ccc0), { at: [at[0] - i * 0.1 - i * i * 0.012, at[1] + 0.05 + Math.sqrt(i) * 0.07, at[2] + Math.sin(i * 2.1) * 0.03], sides: 8, scale: [1.2, 0.85, 1] });
}

/** Side rods made from forks, prongs forward */
function rods(m: Model, x0: number, x1: number, y: number): void {
  for (const s of [-1, 1]) {
    m.box(x1 - x0, 0.022, 0.012, STEEL, { at: [(x0 + x1) / 2, y, s * (GAUGE + 0.03)], bevel: 0.004 });
    for (const q of [-0.5, 0.5, 1.5]) m.box(0.12, 0.007, 0.01, STEEL, { at: [x1 + 0.06, y + 0.002 + q * 0.012, s * (GAUGE + 0.03)], bevel: 0 });
  }
}

/** 0 the breakfast (a copper kettle), 1 the post (a tin of peaches), 2 the wash (a floor polisher that reminds one of somebody) */
export const engine = prop((m, k: number) => {
  if (k === 0) {
    frame(m, 1.42, 0x8a2f2a, [-0.48, -0.1, 0.3], 0.135);
    rods(m, -0.48, 0.3, 0.12);
    // The kettle, spout forward
    m.lathe([[0.2, 0], [0.265, 0.03], [0.285, 0.12], [0.26, 0.26], [0.19, 0.37], [0.12, 0.4], [0.12, 0.42], [0, 0.44]], COPPER, { at: [0.24, 0.21, 0], sides: 30 });
    m.ball(0.035, M.gloss(0x1c1a18), { at: [0.24, 0.69, 0], sides: 10 });
    m.tube([[0.46, 0.34, 0], [0.62, 0.44, 0], [0.68, 0.66, 0], [0.74, 0.78, 0]], 0.062, COPPER, { sides: 12, r2: 0.034 });
    m.tube([[0.08, 0.6, 0], [0.08, 0.82, 0], [0.24, 0.92, 0], [0.4, 0.82, 0], [0.4, 0.6, 0]], 0.016, M.wood(0x4a3020), { sides: 6 });
    steam(m, [0.72, 0.84, 0]);
    m.cyl(0.05, 0.02, BRASS, { at: [0.24, 0.45, 0.285], rot: [82, 0, 0], sides: 16 }).cyl(0.04, 0.022, M.paper(0xe8e0c8), { at: [0.24, 0.45, 0.287], rot: [82, 0, 0], sides: 16 });
    headlamp(m, 0.68, 0.32);
    // Cab: a biscuit tin
    m.box(0.46, 0.34, 0.5, RED, { at: [-0.42, 0.2, 0], bevel: 0.03 }).box(0.035, 0.36, 0.5, RED, { at: [-0.63, 0.5, 0], bevel: 0.01 });
    for (const s of [-1, 1]) m.cyl(0.014, 0.36, BRASS, { at: [-0.23, 0.52, s * 0.22], sides: 6 }).box(0.36, 0.02, 0.008, M.glow(0xd8a848, 0.4), { at: [-0.42, 0.38, s * 0.252], bevel: 0 });
    m.surface(6, 8, (u, v) => { const a = (v - 0.5) * 2.1; return [-0.72 + u * 0.58, 0.72 + Math.cos(a) * 0.17, Math.sin(a) * 0.36]; }, CREAM, { leaf: true });
    m.ball(0.04, LAMP, { at: [-0.44, 0.78, 0], sides: 8 });
    // A coal box full of sugar lumps
    const r = dice(4);
    for (let i = 0; i < 16; i++) m.box(0.05, 0.05, 0.05, M.paper(0xe4e0d4), { at: [-0.54 + r() * 0.24, 0.53 + r() * 0.04, (r() - 0.5) * 0.36], rot: [r() * 60, r() * 90, 0], bevel: 0.006 });
    // Out of the way, please: an egg slicer
    for (let i = 0; i < 7; i++) m.tube([[0.72, 0.2, (i - 3) * 0.062], [0.84, 0.03, (i - 3) * 0.05]], 0.006, STEEL, { sides: 4, segments: 1 });
  } else if (k === 1) {
    frame(m, 1.36, 0x27506a, [-0.44, -0.08, 0.3], 0.13);
    rods(m, -0.44, 0.3, 0.115);
    // A tin of peaches with its label still on
    m.lathe([[0.2, 0], [0.215, 0.01], [0.21, 0.03], [0.205, 0.04], [0.205, 0.66], [0.21, 0.67], [0.215, 0.69], [0.2, 0.7], [0.19, 0.685], [0, 0.685]], STEEL, { at: [-0.1, 0.43, 0], rot: [0, 0, -90], sides: 28 });
    m.lathe([[0.209, 0], [0.209, 0.5]], M.paper(0xd8963c), { at: [0, 0.43, 0], rot: [0, 0, -90], sides: 28 }).lathe([[0.2105, 0], [0.2105, 0.1]], M.paper(0x2f5f3a), { at: [0.2, 0.43, 0], rot: [0, 0, -90], sides: 28 });
    for (const s of [-1, 1]) m.ball(0.07, M.paper(0xe8b45a), { at: [0.25, 0.46, s * 0.19], sides: 10, scale: [1, 1, 0.35] });
    // Egg cup, thimble, and a whistle from a kettle that did not need it any more
    m.lathe([[0.055, 0], [0.035, 0.04], [0.03, 0.1], [0.075, 0.2], [0.08, 0.27], [0.066, 0.27], [0, 0.2]], M.ceramic(0x3f6f8a), { at: [0.42, 0.62, 0], sides: 16 });
    m.lathe([[0.05, 0], [0.045, 0.09], [0.02, 0.115], [0, 0.12]], BRASS, { at: [0.12, 0.62, 0], sides: 14 }).cyl(0.018, 0.1, BRASS, { at: [-0.04, 0.62, 0.05], sides: 7 });
    steam(m, [0.41, 0.92, 0]);
    headlamp(m, 0.6, 0.46);
    // Cab: a cigar box and a postage stamp
    m.box(0.42, 0.5, 0.5, M.wood(0x6a4526, { wear: 0.4 }), { at: [-0.42, 0.2, 0], bevel: 0.014 });
    for (const s of [-1, 1]) m.box(0.24, 0.17, 0.01, M.glow(0xffc880, 0.9), { at: [-0.42, 0.48, s * 0.252], bevel: 0.004 }).box(0.1, 0.12, 0.006, M.paper(0xc8b48a), { at: [-0.3, 0.28, s * 0.254], bevel: 0 });
    m.box(0.54, 0.035, 0.6, M.paint(0x27506a, { wear: 0.4 }), { at: [-0.42, 0.7, 0], bevel: 0.014 });
    for (const s of [-1, 1]) m.tube([[0.7, 0.2, 0], [0.8, 0.05, s * 0.2]], 0.014, BRASS, { sides: 5, segments: 1 });
  } else {
    const y = M.paint(0xd8a424, { rough: 0.36, wear: 0.12 });
    frame(m, 1.2, 0x2a2e30, [-0.36, 0, 0.34], 0.12);
    m.box(0.62, 0.34, 0.5, y, { at: [-0.22, 0.21, 0], bevel: 0.09 }).box(0.44, 0.4, 0.54, y, { at: [0.26, 0.3, 0], bevel: 0.12 });
    m.box(0.03, 0.17, 0.42, M.gloss(0x14181c), { at: [0.475, 0.44, 0], bevel: 0.05 });
    for (const s of [-1, 1]) m.cyl(0.048, 0.025, M.glow(0x7ae0ff, 2.6), { at: [0.485, 0.53, s * 0.105], rot: [0, 0, -90], sides: 14 }).tube([[0.2, 0.7, s * 0.14], [0.18, 0.84, s * 0.16]], 0.01, DARK, { sides: 5, segments: 1 }).ball(0.022, M.glow(0xff9a40, 1.6), { at: [0.18, 0.85, s * 0.16], sides: 7 });
    // A brush in front, and a duster at the back that he wags
    m.cyl(0.26, 0.05, WOOD, { at: [0.62, 0.09, 0], sides: 22 }).lathe([[0.24, 0], [0.3, -0.085]], M.cloth(0xc8b070), { at: [0.62, 0.095, 0], sides: 26 });
    m.tube([[-0.5, 0.42, 0], [-0.62, 0.6, 0], [-0.66, 0.78, 0.02]], 0.014, WOOD, { sides: 5 });
    for (let i = 0; i < 14; i++) m.tube([[-0.66, 0.78, 0.02], [-0.7 + Math.cos(i * 0.9) * 0.1, 0.9 + (i % 3) * 0.03, 0.02 + Math.sin(i * 0.9) * 0.1]], 0.013, M.cloth(0x6a8aa0), { sides: 4, segments: 1 });
  }
});

export type Wagon = 'tea' | 'toast' | 'eggs' | 'jam' | 'chilli' | 'crane' | 'van' | 'letters' | 'parcels' | 'wool' | 'cactus' | 'bowling' | 'trumpet' | 'tub' | 'socks' | 'towels' | 'patch';

/** A wagon and what is on it, 1.06 m long */
export const wagon = prop((m, what: Wagon) => {
  const r = dice(what.length * 7 + what.charCodeAt(0));
  switch (what) {
    case 'tea':
      open(m, 0x35608a);
      m.lathe([[0.2, 0], [0.31, 0.03], [0.315, 0.042], [0.2, 0.02]], M.ceramic(0xd8d0bc), { at: [0, 0.235, 0], sides: 26 });
      m.lathe([[0.15, 0], [0.19, 0.03], [0.2, 0.34], [0.187, 0.345], [0.18, 0.3], [0, 0.3]], M.ceramic(0xb8402f), { at: [0, 0.26, 0], sides: 26 }).lathe([[0.183, 0], [0, 0.002]], M.gloss(0x5a2c12, { rough: 0.08 }), { at: [0, 0.555, 0], sides: 22 });
      m.tube([[-0.19, 0.53, 0], [-0.33, 0.52, 0], [-0.33, 0.36, 0], [-0.18, 0.33, 0]], 0.025, M.ceramic(0xb8402f), { sides: 8 });
      m.tube([[0.1, 0.56, 0.05], [0.24, 0.8, 0.1]], 0.012, STEEL, { sides: 5, segments: 1 });
      break;
    case 'toast':
      open(m, 0xa23428, 0.07);
      for (let i = 0; i < 6; i++) {
        const x = -0.36 + i * 0.144;
        m.plate(SLICE, 0.05, M.paper(i === 4 ? 0x3a2818 : 0xb07a38), { at: [x, 0.27, 0], rot: [0, 90, 0], bevel: 0.012, scale: 1.5 }).plate(SLICE, 0.054, M.paper(i === 4 ? 0x2a1c12 : 0xd8a860), { at: [x, 0.29, 0], rot: [0, 90, 0], bevel: 0.006, scale: 1.32 });
        m.tube([[x + 0.07, 0.24, -0.2], [x + 0.07, 0.52, -0.13], [x + 0.07, 0.6, 0], [x + 0.07, 0.52, 0.13], [x + 0.07, 0.24, 0.2]], 0.011, STEEL, { sides: 5, segments: 10 });
      }
      break;
    case 'eggs':
      open(m, 0x54703c);
      for (let i = 0; i < 3; i++) {
        const x = -0.33 + i * 0.33;
        m.lathe([[0.1, 0], [0.07, 0.02], [0.045, 0.06], [0.11, 0.13], [0.125, 0.19], [0.11, 0.19], [0, 0.12]], M.ceramic([0xc8b070, 0x3f6f8a, 0xb8604a][i]), { at: [x, 0.235, 0], sides: 18 });
        m.lathe([[0, 0], [0.07, 0.02], [0.112, 0.1], [0.1, 0.2], [0.05, 0.27], [0, 0.285]], M.ceramic(0xc89a70, { rough: 0.5 }), { at: [x, 0.35, 0], sides: 18 });
        // Inge does not like it when they get cold
        if (i !== 2) m.lathe([[0.116, 0], [0.12, 0.03], [0.105, 0.05], [0.085, 0.13], [0, 0.18]], M.cloth([0x3f6488, 0xa8583a][i]), { at: [x, 0.5, 0], sides: 16 }).ball(0.035, M.cloth(0xd8d4c8), { at: [x, 0.69, 0], sides: 8 });
      }
      break;
    case 'jam':
      open(m, 0xb8862a, 0.07);
      [[-0.34, 0x8a1c22], [-0.08, 0xb8641c], [0.18, 0x3a1c3e]].forEach(([x, c], i) => {
        m.lathe([[0.1, 0], [0.115, 0.02], [0.115, 0.22], [0.09, 0.26], [0.09, 0.28]], M.gloss(c, { rough: 0.08 }), { at: [x, 0.235, 0], sides: 18 });
        m.lathe([[0.15, 0], [0.125, 0.05], [0.1, 0.075], [0, 0.085]], M.cloth([0xc8b8a0, 0x9ab0b4, 0xb87a6a][i]), { at: [x, 0.47, 0], sides: 14 }).box(0.14, 0.09, 0.004, M.paper(0xe4dcc0), { at: [x, 0.3, 0.117], bevel: 0 });
      });
      m.lathe([[0.17, 0], [0.18, 0.012], [0, 0.014]], M.ceramic(0xd8d0bc), { at: [0.4, 0.235, 0], sides: 18, scale: [0.7, 1, 1] }).box(0.13, 0.09, 0.22, M.plastic(0xd8b850), { at: [0.4, 0.25, 0], bevel: 0.016 });
      break;
    case 'chilli':
      open(m, 0x2a2e30, 0);
      for (let i = 0; i < 8; i++) m.box(0.075, 0.01, 0.51, M.paint(i % 2 ? 0x1c1e20 : 0xd8a424), { at: [-0.46 + i * 0.131, 0.234, 0], rot: [0, 0, 0], bevel: 0 });
      m.lathe([[0.16, 0], [0.2, 0.03], [0.2, 0.3], [0.15, 0.37], [0.15, 0.4]], M.gloss(0x9a1810, { rough: 0.06, glow: 0.25 }), { at: [0, 0.245, 0], sides: 24 }).cyl(0.165, 0.055, STEEL, { at: [0, 0.645, 0], sides: 22 });
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; m.tube([[Math.cos(a) * 0.17, 0.62, Math.sin(a) * 0.17], [Math.cos(a) * 0.52, 0.24, Math.sin(a) * 0.23]], 0.009, STEEL, { sides: 4, segments: 1 }); }
      m.cyl(0.009, 0.6, WOOD, { at: [-0.46, 0.23, 0.18], sides: 5 }).surface(6, 2, (u, v) => [-0.46 - u * 0.26, 0.82 - v * 0.17 + Math.sin(u * 5) * 0.02, 0.18 + Math.sin(u * 6) * 0.03], M.cloth(0xc03020), { leaf: true });
      m.box(0.2, 0.13, 0.004, M.paper(0xe4dcc0), { at: [0, 0.38, 0.203], bevel: 0 });
      break;
    case 'crane':
      // For the man in the last cabin. One cup, no sugar, in the middle of a very clean wagon
      open(m, 0x7c8286, 0.05);
      m.box(1, 0.012, 0.44, M.paint(0x8a9094, { wear: 0 }), { at: [0, 0.232, 0], bevel: 0.002 });
      m.lathe([[0.1, 0], [0.15, 0.015], [0.153, 0.022], [0, 0.012]], M.ceramic(0xb4babc), { at: [0, 0.245, 0], sides: 20 }).lathe([[0.05, 0], [0.085, 0.03], [0.1, 0.13], [0.092, 0.13], [0, 0.1]], M.ceramic(0xb4babc), { at: [0, 0.258, 0], sides: 20 }).lathe([[0.092, 0], [0, 0.001]], M.gloss(0x24100a, { rough: 0.06 }), { at: [0, 0.372, 0], sides: 18 });
      m.tube([[-0.09, 0.37, 0], [-0.15, 0.36, 0], [-0.14, 0.3, 0], [-0.08, 0.29, 0]], 0.012, M.ceramic(0xb4babc), { sides: 6 });
      break;
    case 'van':
    case 'letters': {
      const mail = what === 'letters';
      const paint = M.paint(mail ? 0x27506a : 0xa23428, { rough: 0.34, wear: 0.4 });
      frame(m, 1.06, 0x2a2e30);
      m.box(1.0, 0.44, 0.5, paint, { at: [0, 0.2, 0], bevel: 0.02 });
      for (const s of [-1, 1]) {
        for (const x of mail ? [-0.33, 0.33] : [-0.32, 0, 0.32]) m.box(0.2, 0.17, 0.012, M.glow(0xffc272, 1.5), { at: [x, 0.38, s * 0.248], bevel: 0.004 }).box(0.24, 0.02, 0.018, CREAM, { at: [x, 0.56, s * 0.252], bevel: 0.004 });
        m.box(1.0, 0.024, 0.01, CREAM, { at: [0, 0.32, s * 0.252], bevel: 0.002 });
        if (mail) m.box(0.27, 0.3, 0.014, WOOD, { at: [0, 0.25, s * 0.252], bevel: 0.008 }).box(0.13, 0.025, 0.018, DARK, { at: [0, 0.45, s * 0.256], bevel: 0.004 }).box(0.13, 0.09, 0.006, M.paper(0xe4dcc0), { at: [0.02, 0.43, s * 0.266], rot: [0, 0, 8], bevel: 0 });
      }
      m.surface(8, 8, (u, v) => { const a = (v - 0.5) * 2.2; return [-0.55 + u * 1.1, 0.55 + Math.cos(a) * 0.19, Math.sin(a) * 0.32]; }, mail ? M.paint(0x8a949a, { wear: 0.4 }) : CREAM, { leaf: true });
      if (!mail) {
        // The small light, on the last wagon, where Pim can see it go by
        m.lathe([[0.05, 0], [0.055, 0.02], [0.02, 0.05]], BRASS, { at: [-0.44, 0.74, 0], sides: 12 }).lathe([[0.1, 0], [0.055, 0.11], [0.05, 0.115]], M.glow(0xffc858, 2.2), { at: [-0.44, 0.8, 0], sides: 16 }).ball(0.04, M.glow(0xffe0a0, 3.6), { at: [-0.44, 0.82, 0], sides: 8 });
        m.cyl(0.03, 0.02, M.glow(0xff4030, 2.2), { at: [-0.5, 0.36, 0], rot: [0, 0, 90], sides: 10 });
      }
      break;
    }
    case 'parcels':
      open(m, 0x7a4a2c, 0.12);
      [[-0.32, 0.3, 0.26, 0x9a7a4a, 6], [0.02, 0.24, 0.34, 0xa88a58, -8], [0.33, 0.28, 0.2, 0x8a6a40, 10], [-0.14, 0.22, 0.16, 0xb09464, 30]].forEach(([x, w, h, c, a], i) => {
        const y = i === 3 ? 0.49 : 0.235;
        m.box(w, h, 0.32, M.paper(c), { at: [x, y, 0], rot: [0, a, 0], bevel: 0.012 }).box(w + 0.008, h + 0.006, 0.02, M.cloth(0x8a3a2c), { at: [x, y, 0], rot: [0, a, 0], bevel: 0 }).box(0.02, h + 0.006, 0.33, M.cloth(0x8a3a2c), { at: [x, y, 0], rot: [0, a, 0], bevel: 0 });
      });
      m.box(0.16, 0.1, 0.006, M.paper(0xe4dcc0), { at: [0.04, 0.36, 0.172], rot: [0, -8, 0], bevel: 0 });
      break;
    case 'wool':
      open(m, 0xcfc3a0);
      m.add(blueKnitting('ball'), { at: [0.04, 0.23, 0], scale: 3.4 });
      m.tube([[-0.2, 0.28, 0.12], [-0.42, 0.26, 0.2], [-0.56, 0.12, 0.24], [-0.74, 0.02, 0.2]], 0.012, M.cloth(0x3f6488), { sides: 5 });
      break;
    case 'cactus':
      open(m, 0x54703c, 0.08);
      for (const [x, h, w] of [[-0.3, 0.32, 0.085], [0.05, 0.46, 0.1], [0.36, 0.22, 0.12]]) {
        m.lathe([[0.09, 0], [0.13, 0.14], [0.14, 0.15], [0.12, 0.14], [0, 0.13]], M.ceramic(0x9a5a38, { rough: 0.8 }), { at: [x, 0.235, 0], sides: 16 });
        m.surface(27, 8, (u, v) => { const a = u * TAU; const q = w * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, v - 0.45) / 0.55, 2))) * (1 + 0.14 * Math.cos(a * 9)); return [x + Math.cos(a) * q, 0.36 + v * h, Math.sin(a) * q]; }, M.leaf(0x3f6a3c), { closeU: true, leaf: true });
      }
      m.tube([[0.13, 0.56, 0], [0.25, 0.58, 0], [0.25, 0.72, 0]], 0.04, M.leaf(0x3f6a3c), { sides: 9 }).ball(0.045, M.cloth(0xc8506a), { at: [0.05, 0.84, 0], sides: 8 }).ball(0.04, M.cloth(0xd8a040), { at: [0.36, 0.6, 0], sides: 8 });
      break;
    case 'bowling':
      open(m, 0x2a4a44);
      m.ball(0.19, M.gloss(0x14161c, { rough: 0.06 }), { at: [0.24, 0.42, 0], sides: 24 });
      for (let i = 0; i < 3; i++) m.cyl(0.02, 0.01, DARK, { at: [0.2 + (i % 2) * 0.06, 0.595, -0.03 + i * 0.03], sides: 7 });
      for (const [x, z, a] of [[-0.14, -0.1, 0], [-0.34, 0.08, 4], [-0.12, 0.13, -4]]) m.lathe([[0.04, 0], [0.065, 0.1], [0.06, 0.17], [0.027, 0.27], [0.035, 0.33], [0.025, 0.37], [0, 0.38]], M.gloss(0xd8d2c0), { at: [x, 0.235, z], rot: [a, 0, a], sides: 14 }).lathe([[0.034, 0], [0.032, 0.025]], M.paint(0xb03028), { at: [x, 0.49, z], sides: 14 });
      break;
    case 'trumpet':
      open(m, 0x6a2c2c, 0.12);
      m.box(0.94, 0.07, 0.42, M.cloth(0x5a1c2a), { at: [0, 0.235, 0], bevel: 0.03 }).add(eddoTrumpet(false), { at: [0, 0.31, 0], scale: 1.5, rot: [0, 20, 0] });
      break;
    case 'tub':
      open(m, 0x4a6a74, 0);
      m.surface(28, 5, (u, v) => { const a = u * TAU; const q = 0.72 + 0.28 * v; return [Math.cos(a) * 0.46 * q, 0.24 + v * 0.27, Math.sin(a) * 0.25 * q]; }, M.paint(0x9aa8ac, { rough: 0.45, wear: 0.4 }), { closeU: true, leaf: true });
      m.tube(Array.from({ length: 16 }, (_, i): V3 => [Math.cos((i / 16) * TAU) * 0.46, 0.51, Math.sin((i / 16) * TAU) * 0.25]), 0.013, STEEL, { sides: 5, segments: 32, closed: true });
      for (let i = 0; i < 26; i++) { const a = r() * TAU; const q = Math.sqrt(r()); m.ball(0.05 + r() * 0.05, M.gloss(0xc8dce4, { rough: 0.2 }), { at: [Math.cos(a) * 0.38 * q, 0.5 + (1 - q) * 0.1, Math.sin(a) * 0.19 * q], sides: 8 }); }
      m.ball(0.1, M.rubber(0xe0b020), { at: [0.08, 0.63, 0], sides: 14, scale: [1.25, 0.85, 0.95] }).ball(0.068, M.rubber(0xe0b020), { at: [0.16, 0.76, 0], sides: 12 }).box(0.05, 0.018, 0.05, M.rubber(0xd06a1c), { at: [0.235, 0.74, 0], bevel: 0.006 });
      for (const s of [-1, 1]) m.ball(0.011, DARK, { at: [0.2, 0.78, s * 0.045], sides: 6 });
      break;
    case 'socks':
      open(m, 0x8a949a, 0.06);
      for (const s of [-1, 1]) m.cyl(0.014, 0.62, WOOD, { at: [s * 0.48, 0.23, 0], sides: 6 });
      m.tube([[-0.48, 0.84, 0], [0, 0.79, 0], [0.48, 0.84, 0]], 0.007, M.cloth(0xb0a890), { sides: 4, segments: 8 });
      for (let i = 0; i < 6; i++) m.plate(SOCK, 0.014, M.cloth([0xa8583a, 0x3f6488, 0xc8982c, 0x54703c, 0xc8982c, 0x7a4a6a][i]), { at: [-0.36 + i * 0.144, 0.805, 0], rot: [0, 12 - i * 5, 0], bevel: 0.004, scale: 1.25 });
      break;
    case 'towels':
      open(m, 0x9a5a44, 0.08);
      m.add(foldedCloth(0.42, 0.4, 5, 0xa8b4b0, 0x3f6488), { at: [-0.26, 0.235, 0], scale: 1 }).add(foldedCloth(0.4, 0.4, 7, 0xc0a070, 0xa8583a), { at: [0.25, 0.235, 0], scale: 1 });
      m.box(0.2, 0.08, 0.13, M.plastic(0xb88aa0), { at: [-0.26, 0.5, 0], rot: [0, 24, 0], bevel: 0.03 });
      break;
    case 'patch': {
      // Somebody small in tin, looking back the way he came, holding the end of the train together
      open(m, 0xd8a424, 0.08);
      const y = M.paint(0xd8a424, { rough: 0.4, wear: 0.1 });
      m.cyl(0.13, 0.05, WOOD, { at: [-0.1, 0.235, 0], sides: 14 });
      m.box(0.2, 0.2, 0.24, y, { at: [-0.1, 0.28, 0], bevel: 0.05 }).box(0.22, 0.18, 0.28, y, { at: [-0.11, 0.49, 0], bevel: 0.06 }).box(0.015, 0.09, 0.21, M.gloss(0x14181c), { at: [-0.222, 0.54, 0], bevel: 0.02 });
      for (const s of [-1, 1]) m.cyl(0.026, 0.015, M.glow(0x7ae0ff, 2.4), { at: [-0.224, 0.585, s * 0.055], rot: [0, 0, 90], sides: 10 }).tube([[-0.18, 0.32, s * 0.07], [-0.36, 0.3, s * 0.08]], 0.036, STEEL, { sides: 7, segments: 1 }).box(0.07, 0.12, 0.09, DARK, { at: [-0.4, 0.26, s * 0.08], bevel: 0.02 });
      m.tube([[-0.1, 0.44, 0.13], [-0.2, 0.42, 0.2], [-0.24, 0.48, 0.19]], 0.026, STEEL, { sides: 6 }).tube([[-0.1, 0.44, -0.13], [-0.16, 0.6, -0.22], [-0.2, 0.76, -0.24]], 0.026, STEEL, { sides: 6 });
      m.tube([[-0.24, 0.24, 0.2], [-0.24, 0.86, 0.19]], 0.011, WOOD, { sides: 5, segments: 1 });
      for (let i = 0; i < 9; i++) m.tube([[-0.24, 0.84, 0.19], [-0.24 + Math.cos(i * 0.7) * 0.09, 0.74, 0.19 + Math.sin(i * 0.7) * 0.07]], 0.012, M.cloth(0xd0ccc0), { sides: 4, segments: 1 });
      m.add(scrapAnimal('penguin'), { at: [0.28, 0.235, 0], scale: 1.2, rot: [0, 90, 0] });
      break;
    }
  }
});

/** A signal: post and lamp. Its arm is an actor of its own (`signalArm`), 0.86 m up */
export const signalPost = prop((m) => {
  m.cyl(0.025, 1.1, M.paint(0xcfc8b4, { wear: 0.4 }), { sides: 8 }).ball(0.04, RED, { at: [0, 1.13, 0], sides: 9 }).box(0.16, 0.03, 0.16, DARK, { bevel: 0.006 }).ball(0.045, M.glow(0xffa050, 2), { at: [0, 0.76, 0.05], sides: 8 });
});
export const signalArm = prop((m) => {
  m.box(0.42, 0.075, 0.014, RED, { at: [0.19, -0.037, 0], bevel: 0.004 }).box(0.04, 0.077, 0.016, CREAM, { at: [0.33, -0.038, 0], bevel: 0.002 }).cyl(0.02, 0.03, BRASS, { at: [0, 0, -0.015], rot: [90, 0, 0], sides: 8 });
});

// ================================================================== the mountain

const HILL_W = 9.4;
const HILL_D = 4.9;
/** Where the line runs through, off the wall, `x` metres from the middle */
const inside = (x: number, r: number, wall: number): number => wall - Math.sqrt(r * r - x * x);
const bump = (x: number, z: number, cx: number, cz: number, h: number, w: number): number => h * Math.exp(-Math.pow(Math.hypot((x - cx) / w, (z - cz) / (w * 0.92)), 1.35));

/** Height of the mountain over its board */
function hill(x: number, z: number): number {
  const a = Math.atan2(z - 1.9, x + 0.7);
  const away = Math.min(1, Math.hypot(x + 0.7, z - 1.9) / 1.5);
  const folds = 1 + away * (0.13 * Math.sin(a * 5 + 0.6) + 0.07 * Math.sin(a * 9 + 2) + 0.035 * Math.sin(a * 17));
  const peak = bump(x, z, -0.7, 1.9, 3.75, 1.75) * folds;
  const second = bump(x, z, 2, 1.7, 2.3, 1.45) * (1 + 0.12 * Math.sin(a * 7 + 1));
  // A long ridge over the line, so that there is a tunnel worth the name
  const ridge = 1.72 * Math.exp(-Math.pow(Math.abs(x + 0.1) / 3.1, 6) - Math.pow((z - 3.4) / 1.15, 4)) * (1 + 0.1 * Math.sin(x * 2.3 + 1));
  const foot = bump(x, z, -3.6, 2, 0.8, 1.2);
  const edge = Math.min(1, (HILL_W / 2 - Math.abs(x)) / 0.9) * Math.min(1, (HILL_D - z) / 0.7);
  const crumple = 0.05 * Math.sin(x * 9 + z * 4) * Math.sin(z * 8 - x * 3);
  const rock = Math.max(peak, second * 0.96) * 0.88 + Math.min(peak, second) * 0.25;
  // Rounded where the two meet
  const both = Math.log(Math.exp(rock * 3) + Math.exp(ridge * 3) - 1) / 3;
  return (both + foot + crumple + 0.06) * Math.max(0, edge) - 0.12;
}

/**
 * Mount Breakfast, 1:400 and not to be climbed: newspaper, flour paste and four winters. Hangs on a wall of radius
 * `wall`, and the line runs through it on a circle of radius `r`. Wall at z = 0, rails at y = 0.
 */
export const mountBreakfast = prop((m, r: number = 15.5, wall: number = 19.2) => {
  const rnd = dice(31);
  const line = (x: number): number => inside(x, r, wall);
  const base = -0.16;
  // The line cuts through the foot of it: where there is less than a train's height above, the slope makes way
  const open = 0.52;
  const tall = 1.42;
  const over = (x: number): number => hill(x, line(x));
  let [left, right] = [-1, 1];
  while (over(left) > tall + 0.18 && left > -HILL_W / 2) left -= 0.05;
  while (over(right) > tall + 0.18 && right < HILL_W / 2) right += 0.05;
  const ground = (x: number, z: number): number => {
    const h = hill(x, z);
    const off = Math.abs(z - line(x));
    if ((x < left || x > right) && off < open + 0.25) return Math.min(h, off < open ? 0.04 : 0.04 + (off - open) * 6);
    return h;
  };
  const coat = (lo: number, hi: number, lift: number) => (u: number, v: number): V3 => {
    const x = (u - 0.5) * HILL_W;
    const z = v * HILL_D;
    const h = ground(x, z);
    const ragged = h + 0.16 * Math.sin(x * 5.2 + z * 3) + 0.09 * Math.sin(z * 11 - x * 7);
    const shown = Math.min(1, Math.max(-1, Math.min(ragged - lo, hi - ragged) * 9));
    // Nothing hangs out below the board
    return [x, base + Math.max(-0.07, h + lift * shown - (shown < 0 ? 0.05 : 0)), z];
  };
  const [nu, nv] = [104, 58];
  // `u` runs along X and `v` away from the wall, so the sheet has to be turned over to face up
  const lay = (f: (u: number, v: number) => V3, mat: ReturnType<typeof M.paper>): void => void m.surface(nv, nu, (u, v) => f(v, u), mat, { leaf: true });
  lay(coat(-9, 99, 0), M.stone(0x6a6258, { rough: 0.92, wear: 0.2 }));
  lay(coat(-9, 0.92, 0.035), M.cloth(0x4f6a34));
  lay(coat(2.25, 99, 0.045), M.stone(0xc4d0da, { rough: 0.9, wear: 0 }));

  // Two mouths of the tunnel: bricks of sugar, or something as hard
  for (const [x, s] of [[left, -1], [right, 1]] as const) {
    const dz = (line(x + 0.1) - line(x - 0.1)) / 0.2;
    const yaw = Math.atan2(-dz, 1) / RAD + (s < 0 ? -90 : 90);
    const arch: V2[] = [[-0.76, 0], [0.76, 0], [0.76, 1.42], [0.5, 1.7], [0, 1.8], [-0.5, 1.7], [-0.76, 1.42]];
    const hole: V2[] = [[-0.47, 0.001], [0.47, 0.001], ...Array.from({ length: 11 }, (_, i): V2 => [Math.cos((i / 10) * Math.PI) * 0.47, 1.06 + Math.sin((i / 10) * Math.PI) * 0.42])];
    m.plate(arch, 0.2, M.stone(0x8a8172, { rough: 0.85 }), { at: [x, base, line(x)], rot: [0, yaw, 0], bevel: 0.02, holes: [hole] });
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; const c = Math.cos(yaw * RAD); const q = Math.sin(yaw * RAD); const px = Math.cos(a) * 0.55; m.box(0.15, 0.15, 0.1, M.stone(0xb0a690), { at: [x + px * c + s * 0.1, base + 1.06 + Math.sin(a) * 0.52 - 0.075, line(x) - px * q], rot: [0, yaw, 0], bevel: 0.014 }); }
    m.light([x + s * 0.7, 0.9, line(x)], 0xffbe74, 0.7, 3);
  }
  // Dark inside
  m.surface(10, 14, (u, v) => { const x = left + (right - left) * v; const a = u * Math.PI; return [x, base + 0.05 + Math.sin(a) * 1.44, line(x) + Math.cos(a) * 0.5]; }, M.paint(0x0c0c0e), { leaf: true });

  const place = (x: number, z: number): V3 => [x, base + ground(x, z), z];
  // The village: matchboxes with the light on
  const roofs = [0x8a3a2c, 0x5a3a34, 0x7a4a2c, 0x3f4f5e];
  const house = (x: number, z: number, yaw: number, s: number, k: number): void => {
    const at = place(x, z);
    const p = (dx: number, dy: number, dz: number): V3 => { const a = yaw * RAD; return [at[0] + (dx * Math.cos(a) + dz * Math.sin(a)) * s, at[1] + dy * s, at[2] + (-dx * Math.sin(a) + dz * Math.cos(a)) * s]; };
    m.box(0.34 * s, 0.3 * s, 0.26 * s, M.paper([0xd0c4a4, 0xb8a888, 0xc8b494][k % 3]), { at: p(0, -0.08, 0), rot: [0, yaw, 0], bevel: 0.004 });
    m.plate([[-0.18, 0], [0.18, 0], [0, 0.17]], 0.42, M.paint(roofs[k % 4], { wear: 0.3 }), { at: p(0, 0.21, 0), rot: [0, yaw + 90, 0], bevel: 0.006, scale: s });
    for (const [dx, dz, t] of [[-0.08, 0.133, 0], [0.08, 0.133, 0], [0.173, 0, 90], [-0.173, 0, 90]] as const) m.box(0.06 * s, 0.075 * s, 0.008, M.glow(0xffc268, 2.4), { at: p(dx, 0.07, dz), rot: [0, yaw + t, 0], bevel: 0 });
    if (k % 2) m.box(0.05 * s, 0.13 * s, 0.05 * s, M.stone(0x6a5a50), { at: p(0.1, 0.26, 0.04), rot: [0, yaw, 0], bevel: 0.004 });
  };
  const village: Array<[number, number, number, number]> = [[1.5, 4.42, 10, 1], [2.15, 4.36, -12, 1.1], [2.8, 4.5, 8, 0.95], [3.45, 4.35, -20, 1.05], [0.75, 4.5, -6, 0.95], [0.1, 4.38, 16, 1], [-0.7, 4.52, -8, 1.05], [-1.7, 4.45, 12, 0.9]];
  village.forEach(([x, z, a, s], i) => house(x, z, a, s, i));
  // Chapel
  const c = place(-3.6, 4.35);
  m.box(0.26, 0.34, 0.44, M.paper(0xd8ceb0), { at: [c[0], c[1] - 0.06, c[2]], bevel: 0.004 }).plate([[-0.17, 0], [0.17, 0], [0, 0.2]], 0.48, M.paint(0x3f4f5e, { wear: 0.3 }), { at: [c[0], c[1] + 0.27, c[2]], bevel: 0.006 });
  m.box(0.16, 0.62, 0.16, M.paper(0xd8ceb0), { at: [c[0], c[1] - 0.06, c[2] + 0.24], bevel: 0.004 }).cyl(0.13, 0.42, M.paint(0x3f4f5e, { wear: 0.3 }), { at: [c[0], c[1] + 0.55, c[2] + 0.24], r2: 0.004, sides: 4, rot: [0, 45, 0] }).box(0.06, 0.09, 0.01, M.glow(0xffc268, 2.4), { at: [c[0], c[1] + 0.36, c[2] + 0.325], bevel: 0 });
  // The hut near the top, where they do the soup
  house(-1.75, 2.75, 30, 0.8, 1);
  m.cyl(0.006, 0.36, WOOD, { at: [-0.7, base + hill(-0.7, 1.9) - 0.05, 1.9], sides: 4 }).box(0.17, 0.1, 0.006, M.cloth(0xd8a424), { at: [-0.61, base + hill(-0.7, 1.9) + 0.2, 1.9], bevel: 0 });
  // Firs from bottle brushes, and four cows. One is a bit too large
  for (let i = 0; i < 120; i++) {
    const x = (rnd() - 0.5) * (HILL_W - 0.9);
    const z = 1 + rnd() * (HILL_D - 1.5);
    const h = ground(x, z);
    if (h < 0.12 || h > 2.1 || Math.abs(z - line(x)) < 0.75 && (x < left + 0.2 || x > right - 0.2) || village.some((v) => Math.hypot(v[0] - x, v[1] - z) < 0.34) || Math.hypot(x + 3.6, z - 4.5) < 0.42) continue;
    const s = 0.24 + rnd() * 0.2;
    const at = place(x, z);
    for (let j = 0; j < 3; j++) m.cyl(s * (0.42 - j * 0.1), s * 0.5, M.cloth([0x27492f, 0x2f5438, 0x223f2a][i % 3]), { at: [at[0], at[1] + s * (0.08 + j * 0.3), at[2]], r2: s * 0.04, sides: 7 });
  }
  for (const [x, z, a, s] of [[-2.6, 4.5, 30, 1], [-2.9, 4.2, 200, 1], [-2.3, 4.25, 100, 1], [3.95, 4.4, 160, 1.7]]) {
    const at = place(x, z);
    m.box(0.13 * s, 0.065 * s, 0.06 * s, M.paint(0xc8bca4), { at: [at[0], at[1] + 0.045 * s, at[2]], rot: [0, a, 0], bevel: 0.012 }).box(0.05 * s, 0.067 * s, 0.062 * s, M.paint(0x4a2c20), { at: [at[0], at[1] + 0.045 * s, at[2]], rot: [0, a, 0], bevel: 0.008 });
    m.box(0.05 * s, 0.05 * s, 0.045 * s, M.paint(0x4a2c20), { at: [at[0] + Math.cos(a * RAD) * 0.085 * s, at[1] + 0.08 * s, at[2] - Math.sin(a * RAD) * 0.085 * s], rot: [0, a, 0], bevel: 0.01 });
    for (const [dx, dz] of [[-0.045, -0.02], [-0.045, 0.02], [0.045, -0.02], [0.045, 0.02]]) m.box(0.014 * s, 0.06 * s, 0.014 * s, M.paint(0xc8bca4), { at: [at[0] + (dx * Math.cos(a * RAD) + dz * Math.sin(a * RAD)) * s, at[1] - 0.005, at[2] + (-dx * Math.sin(a * RAD) + dz * Math.cos(a * RAD)) * s], bevel: 0 });
  }
  // The cable car: two masts and a wire (the gondola is `gondola`)
  m.tube([CABLE[0], CABLE[1]], 0.007, STEEL, { sides: 4, segments: 1 });
  for (const p of CABLE) m.tube([[p[0], p[1] - 0.6, p[2] - 0.02], p], 0.016, STEEL, { sides: 5, segments: 1 }).box(0.03, 0.03, 0.2, STEEL, { at: p, bevel: 0.004 });
  // The board it stands on, and what holds it. From below one can read the news
  m.box(HILL_W + 0.1, 0.09, HILL_D + 0.05, WOOD, { at: [0, base - 0.12, HILL_D / 2], bevel: 0.015 }).box(HILL_W + 0.16, 0.2, 0.05, M.paint(0x35502f, { wear: 0.5 }), { at: [0, base - 0.14, HILL_D + 0.04], bevel: 0.012 });
  for (const s of [-1, 1]) m.box(0.05, 0.2, HILL_D, M.paint(0x35502f, { wear: 0.5 }), { at: [s * (HILL_W / 2 + 0.06), base - 0.14, HILL_D / 2], bevel: 0.012 });
  for (const x of [-3.6, -1.2, 1.2, 3.6]) m.box(0.12, 0.14, HILL_D - 0.1, WOOD, { at: [x, base - 0.26, HILL_D / 2], bevel: 0.014 }).tube([[x, base - 1.9, 0.35], [x, base - 0.2, HILL_D * 0.6]], 0.055, WOOD, { sides: 6, segments: 1 });
  m.print(name(0), 2.6, 0.5, { at: [0, base - 0.32, HILL_D + 0.08] }).box(2.7, 0.56, 0.035, DARK, { at: [0, base - 0.6, HILL_D + 0.055], bevel: 0.01 });
  for (const x of [-3, 0, 3]) m.light([x, 1.5, HILL_D + 0.9], 0xffd8a8, 0.8, 5);
  m.light([-0.7, 4.2, 3], 0xc8dcff, 0.7, 5);
});
const CABLE: [V3, V3] = [[1.15, 0.75, 4.62], [-1.55, 2.62, 2.98]];
/** Where the cabin of the cable car hangs, 0 in the village and 1 at the hut */
export const cableAt = (u: number): V3 => { const e = 0.07 + 0.86 * u; return [CABLE[0][0] + (CABLE[1][0] - CABLE[0][0]) * e, CABLE[0][1] + (CABLE[1][1] - CABLE[0][1]) * e, CABLE[0][2] + (CABLE[1][2] - CABLE[0][2]) * e]; };
export const gondola = prop((m) => {
  m.tube([[0, 0, 0], [0, -0.1, 0.03], [0, -0.17, 0]], 0.008, STEEL, { sides: 4 }).box(0.2, 0.15, 0.14, RED, { at: [0, -0.32, 0], bevel: 0.02 }).box(0.205, 0.06, 0.145, M.glow(0xffc268, 2), { at: [0, -0.26, 0], bevel: 0.004 }).box(0.22, 0.02, 0.16, CREAM, { at: [0, -0.18, 0], bevel: 0.006 });
});
const name = printsBy((_k: number) => print('mount-breakfast', 520, 100, (g, w, h, rnd) => {
  g.fillStyle = '#35502f'; g.fillRect(0, 0, w, h);
  text(g, 'Mount Breakfast', w / 2, 48, 44, '#f0e4c0', { font: FONT.serif, weight: 700, align: 'center', maxW: w - 30 });
  text(g, '1,600 m if you squint. Please do not post the cows', w / 2, 82, 22, '#d8c890', { font: FONT.hand, weight: 700, align: 'center', maxW: w - 30 });
  scuff(g, w, h, rnd, 10);
}));

export const TRAINS: Wagon[][] = [
  ['tea', 'toast', 'eggs', 'jam', 'chilli', 'crane', 'van'],
  ['letters', 'parcels', 'wool', 'cactus', 'bowling', 'trumpet'],
  ['tub', 'socks', 'towels', 'patch'],
];

export const samples = (): Samples => ({
  ...Object.fromEntries(TRAINS.map((t, k) => [['breakfast', 'post', 'wash'][k], { width: 11, build: (s: Spot) => { s.put(engine(k), 4.4, 0, 0, { y: 0.4 }); t.forEach((w, i) => s.put(wagon(w), 3.1 - i * 1.26, 0, 0, { y: 0.4 })); } }])),
  mountain: { width: 11, build: (s: Spot) => void s.put(mountBreakfast(), 0, -2.5, 0, { y: 1.9 }).put(gondola(), cableAt(0.5)[0], cableAt(0.5)[2] - 2.5, 0, { y: 1.9 + cableAt(0.5)[1] }) },
  halts: { width: 15, build: (s: Spot) => { for (let k = 0; k < 8; k++) s.put(halt(k, 2.5), -6.3 + k * 1.8, -1, 0, { y: 1.4 }); } },
  line: {
    width: 14,
    build: (s: Spot) => {
      const path = new RailPath([[-6, -3], [6, -3], [6, 3], [-6, 3]], 1.4);
      s.put(trackPiece(path, 0, path.length, [0, 0], 2.4), 0, 0, 0, { y: 1.2 }).put(trackBridge(path, 1.5, 10.5, [0, 0]), 0, 0, 0, { y: 1.2 });
      s.put(lineTimetable(), 0, 0, 0, { y: 0.9 }).put(breakfastHoist(), 2.4, -1, 0, { y: 2.8 }).put(signalPost(), -2, 0, 0, { y: 1 }).put(signalArm(), -2, 0.03, 0, { y: 1.86 });
    },
  },
});
