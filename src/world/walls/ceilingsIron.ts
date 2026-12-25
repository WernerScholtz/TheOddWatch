import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { type PrintRef, FONT, print, stripes, text } from '../stage/prints';
import type { Stage } from '../stage/stage';
import { type LampState, beamPlate, cableBridge, hatchLamp, highBay, railHoist, speakerCluster, tubeLamp } from './ceilingsLamps';
import { type CeilingOptions, type Crossing, type Level, type Line, Overlay, type Underside, evenly, hash, heading, levels, pointAt } from './ceilingsPlan';
import { type V2, front } from './kit2';

/**
 * Ceilings that work for a living: girders with lamps, hoists and looms over docks and foundries, and ducts, pipes
 * and cable trays over low corridors and under tunnel roofs.
 */

// ------------------------------------------------------------------ girders

export interface TrussOptions extends CeilingOptions {
  /** Metres between two girders. Default 7 */
  gap?: number;
  /** Paint of the girders, and of the corrugated roof over them */
  paint?: number;
  roof?: number;
  /** Colour of the hall lamps. Default sodium */
  glow?: number;
  /** Share of roof sheets that let some light in. Default 0.05 */
  rooflights?: number;
  /** Hoists on rails, about one for so many girders. 0 for none. Default 4 */
  hoists?: number;
  /** Words on the plates under the girders; dealt out in turn */
  signs?: string[];
  /** Soot and rust instead of paint */
  foundry?: boolean;
}

const plateOf = new Map<string, PrintRef>();
function sign(words: string): PrintRef {
  let p = plateOf.get(words);
  if (!p) {
    p = print(`ceil-plate-${words}`, 320, 112, (g, w, h) => {
      g.fillStyle = '#c8bfa4';
      g.fillRect(0, 0, w, h);
      stripes(g, 0, h - 16, w, 16);
      text(g, words, w / 2, 66, 52, '#23282b', { font: FONT.sign, weight: 700, align: 'center', maxW: w - 24 });
    });
    plateOf.set(words, p);
  }
  return p;
}

/** Somebody let go of it in year 38. Nobody has a ladder long enough. */
const lostBalloon = prop((m, color: number) => {
  m.lathe([[0, -0.42], [0.03, -0.4], [0.1, -0.32], [0.19, -0.16], [0.2, -0.05], [0.12, 0.05], [0, 0.08]], M.gloss(color, { rough: 0.3, wear: 0.2 }), { at: [0, -0.08, 0], sides: 14 });
  m.tube([[0, -0.5, 0], [0.05, -0.9, 0.02], [-0.04, -1.3, 0.05], [0.03, -1.8, 0]], 0.004, M.cloth(0xb8b09a), { sides: 3 });
});

/** Plate that a girder rests on. Back at z = 0, its middle at y = 0. */
const shoe = prop((m, color: number, h: number) => {
  const mat = M.cast(color, { wear: 0.8 });
  m.box(0.7, h + 0.5, 0.05, mat, { at: [0, -h - 0.35, 0.02], bevel: 0 });
  m.plate([[0, 0], [0.5, 0], [0, -0.7]], 0.05, mat, { at: [-0.025, -h - 0.3, 0.04], rot: [0, -90, 0], bevel: 0 });
  for (const x of [-0.26, 0.26]) for (const y of [0.02, -h * 0.5, -h - 0.22]) m.cyl(0.035, 0.035, M.steel(0x6a7072, { wear: 0.8 }), { at: [x, y - 0.05, 0.05], rot: [90, 0, 0], sides: 4, bevel: 0 });
});

/** Girders from wall to wall, square across every hall, under a corrugated roof */
export function trussCeiling(stage: Stage, opts: TrussOptions = {}): Underside {
  const [level] = levels(stage, opts.where, 'hall');
  const over = new Overlay(stage, level.y);
  const high = level.y;
  const density = opts.density ?? 1;
  const paint = opts.paint ?? (opts.foundry ? 0x2c2a28 : 0x4a5a5c);
  const iron = M.paint(paint, { wear: opts.foundry ? 0.95 : 0.75, rough: 0.6 });
  const dark = M.cast(0x24282a, { wear: 0.7 });
  const glow = opts.glow ?? (opts.foundry ? 0xffa868 : 0xffb468);

  roofSheets(over, level, opts);

  for (const k of level.skylights) {
    const n = 28;
    const p = (i: number, y: number): V3 => [k.x + Math.cos((i / n) * 6.2832) * (k.r + 0.1), y, k.z + Math.sin((i / n) * 6.2832) * (k.r + 0.1)];
    for (let i = 0; i < n; i++) {
      over.bar(iron, p(i, -1.7), p(i + 1, -1.7), 0.32, 0.12);
      over.bar(iron, p(i, -0.3), p(i + 1, -0.3), 0.32, 0.28);
      over.strut(iron, p(i, i % 2 ? -1.62 : -0.3), p(i + 1, i % 2 ? -0.3 : -1.62), 0.1);
      over.strut(iron, p(i, -1.62), p(i, -0.3), 0.12);
    }
  }
  const spans = level.crossings(opts.gap ?? 7);
  const middle: Array<{ x: number; z: number; y: number; c: Crossing }> = [];
  spans.forEach((c, n) => {
    const [dx, dz] = [(c.x1 - c.x0) / c.length, (c.z1 - c.z0) / c.length];
    const h = Math.max(0.8, Math.min(1.9, c.length * 0.07));
    const top = -0.2;
    const low = top - h;
    const p = (t: number, y: number): V3 => [c.x0 + dx * t, y, c.z0 + dz * t];
    const [a, b] = [-0.3, c.length + 0.3];
    // Chords in pieces, so that they fall into their own blocks
    const parts = Math.max(1, Math.round(c.length / 12));
    for (let i = 0; i < parts; i++) {
      const [t0, t1] = [a + ((b - a) * i) / parts, a + ((b - a) * (i + 1)) / parts];
      over.bar(iron, p(t0, low - 0.09), p(t1, low - 0.09), 0.3, 0.05);
      over.bar(iron, p(t0, low - 0.04), p(t1, low - 0.04), 0.07, 0.2);
      over.bar(iron, p(t0, top - 0.09), p(t1, top - 0.09), 0.26, 0.09);
    }
    const bays = Math.max(4, Math.round(c.length / (h * 1.35) / 2) * 2);
    for (let i = 0; i < bays; i++) {
      const [t0, t1] = [(c.length * i) / bays, (c.length * (i + 1)) / bays];
      const up = i < bays / 2;
      over.strut(iron, p(t0, up ? top - 0.1 : low), p(t1, up ? low : top - 0.1), 0.1, 0.1);
      if (i > 0) over.strut(iron, p(t0, low), p(t0, top - 0.08), 0.08);
      // Gussets where bars meet
      const g = 0.2;
      for (const s of [-1, 1]) over.quad(dark, [p(t1 - g, low), p(t1 + g, low), p(t1 + g * 0.5, low + g * 1.5), p(t1 - g * 0.5, low + g * 1.5)].map((q): V3 => [q[0] - dz * s * 0.062, q[1], q[2] + dx * s * 0.062]) as [V3, V3, V3, V3], [-dz * s, 0, dx * s]);
    }
    for (const [x, z, s] of [[c.x0, c.z0, 1], [c.x1, c.z1, -1]]) {
      // Beside a skylight the girder ends on the ring round it
      if (level.skylights.every((k) => Math.hypot(x - k.x, z - k.z) > k.r + 0.6)) over.hang(shoe(paint, Math.round(h * 5) / 5), x, z, (Math.atan2(dx * s, dz * s) * 180) / Math.PI, top);
    }
    middle.push({ x: (c.x0 + c.x1) / 2, z: (c.z0 + c.z1) / 2, y: low, c });

    if (opts.lamps !== false) {
      // One lamp in narrow halls, two or three in wide ones, never two girders alike
      const lamps = c.length < 13 ? (n % 2 === 0 ? [0.5] : []) : c.length < 26 ? (n % 2 ? [0.28] : [0.72]) : n % 2 ? [0.2, 0.62] : [0.4, 0.82];
      for (const t of lamps) {
        const q = p(c.length * t, low);
        if (stage.terrain.kindAt(q[0], q[2]) === 'pit') continue;
        const drop = Math.round(Math.max(1.2, Math.min(high + low - 9.6, 6)) * 5) / 5;
        if (!level.clear(q[0], q[2], 0.6, drop - low)) continue;
        if (stage.keepSeen.some((k) => k.high && Math.hypot(q[0] - k.x, q[2] - k.z) < k.r)) continue;
        const v = hash(q[0], q[2]);
        const state: LampState = v > 0.92 ? 'dead' : v > 0.84 ? 'faulty' : 'lit';
        over.hang(highBay(drop, state, opts.foundry ? 0x3a3632 : 0x5b605c, glow), q[0], q[2], v * 90, low - 0.09);
        if (state === 'lit') over.uplight(q[0], q[2], glow, 1.5, 11);
      }
    }
    if (n % 3 === 1 && density > 0.4) {
      const words = opts.signs ?? SIGNS;
      const t = c.length * (0.35 + hash(n, 2) * 0.3);
      const q = p(t, low);
      over.hang(beamPlate(sign(words[Math.floor(n / 3) % words.length]), 1.8), q[0], q[2], heading(c.x0, c.z0, c.x1, c.z1), low - 0.09);
    }
    if (n % 5 === 3) {
      const q = p(c.length * 0.12 + 0.8, low);
      over.hang(speakerCluster(1, 0x77796c, 3), q[0], q[2], hash(n, 5) * 360, low - 0.09);
    }
  });

  // From girder to girder: looms, rails with hoists, and long braces
  const every = opts.hoists ?? 4;
  const done = new Set<string>();
  middle.forEach((a, i) => {
    const near = middle.map((b, j) => ({ b, j, l: Math.hypot(a.x - b.x, a.z - b.z) })).filter((o) => o.j !== i && o.l < (opts.gap ?? 7) * 1.8).sort((p, q) => p.l - q.l).slice(0, 2);
    for (const { b, j, l } of near) {
      const key = `${Math.min(i, j)}|${Math.max(i, j)}`;
      if (done.has(key)) continue;
      done.add(key);
      // Both ends at the same share of their girder, or the line would run askew
      const same = Math.hypot(a.c.x0 - b.c.x0, a.c.z0 - b.c.z0) + Math.hypot(a.c.x1 - b.c.x1, a.c.z1 - b.c.z1) <= Math.hypot(a.c.x0 - b.c.x1, a.c.z0 - b.c.z1) + Math.hypot(a.c.x1 - b.c.x0, a.c.z1 - b.c.z0);
      const on = (o: Crossing, t: number): [number, number] => [o.x0 + (o.x1 - o.x0) * t, o.z0 + (o.z1 - o.z0) * t];
      const pair = (t: number): [[number, number], [number, number]] => [on(a.c, t), on(b.c, same ? t : 1 - t)];
      for (const t of [0.14, 0.5, 0.86]) {
        const [p, q] = pair(t);
        if (level.reach(p[0], p[1], (q[0] - p[0]) / l, (q[1] - p[1]) / l, l) < l * 0.9) continue;
        over.strut(iron, [p[0], -0.24, p[1]], [q[0], -0.24, q[1]], 0.12);
      }
      const v = hash(i, j, 7);
      const y = Math.min(a.y, b.y);
      if (every > 0 && (i + j) % every === 0 && !opts.where) {
        const [p, q] = pair(0.36);
        if (level.reach(p[0], p[1], (q[0] - p[0]) / l, (q[1] - p[1]) / l, l) >= l * 0.95) {
          const len = Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) * 2) / 2;
          const drop = Math.round(Math.min(4.4, high + y - 8.6) * 5) / 5;
          if (drop > 1.8) over.hang(railHoist(len + 0.6, drop, opts.foundry ? 0x8a5a2c : 0xc98a24, Math.round(v * 6 - 3) / 10), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, heading(...p, ...q), y - 0.1);
        }
      }
      for (let k = 0; k < Math.round(1 + density); k++) {
        const [p, q] = pair(0.2 + 0.6 * hash(i, j, 11 + k));
        cableBridge(over.spot, [p[0], high + a.y - 0.02, p[1]], [q[0], high + b.y - 0.02, q[1]], { n: 3 + Math.floor(v * 4), sag: 0.35 + hash(i, k, 13) * 0.7 });
      }
    }
  });
  const kept = middle[Math.floor(hash(middle.length, 3) * middle.length)];
  if (kept && density > 0.4) over.hang(lostBalloon(0x9a3a2c), kept.x + 1.1, kept.z + 0.8, 0, -0.1);

  over.done();
  return () => level.y - 0.3;
}

const SIGNS = ['Mind the hook', 'Bay 4', 'Look up', 'Bay 5', 'No swinging', 'Bay 6', 'Tomas, down'];

/** Corrugated sheets in a grid, some rusted, some letting light in, one or two gone */
function roofSheets(over: Overlay, level: Level, opts: TrussOptions): void {
  const size = 3.2;
  const base = opts.roof ?? (opts.foundry ? 0x322c28 : 0x59605e);
  const tones = [1, 0.86, 0.94].map((k) => M.paint(scale(base, k), { wear: opts.foundry ? 0.95 : 0.7, rough: 0.6 }));
  const rust = M.cast(0x5a3a26, { wear: 1 });
  const pane = M.glow(opts.foundry ? 0xc47840 : 0xb8b494, 0.7);
  const hole = M.paint(0x0c0e0f, { rough: 0.95, wear: 0.1 });
  const share = opts.rooflights ?? 0.05;
  const down: V3 = [0, -1, 0];
  for (const c of level.cells(size)) {
    const h = size / 2;
    const v = hash(c.i, c.j, 2);
    const near = Math.max(0, 1 - c.hive / 12) * 0.5;
    if (v < near) {
      over.quad(hole, [[c.x - h, -0.01, c.z - h], [c.x + h, -0.01, c.z - h], [c.x + h, -0.01, c.z + h], [c.x - h, -0.01, c.z + h]], down);
      continue;
    }
    const mat = v > 1 - share ? pane : v > 0.9 - share ? rust : tones[Math.floor(v * 30) % 3];
    // Trapezoid waves: flat, down, flat, up
    const waves = 5;
    const p = size / waves;
    const [y0, y1] = [-0.02, -0.1];
    for (let k = 0; k < waves; k++) {
      const x = c.x - h + k * p;
      const s = (x0: number, x1: number, a: number, b: number, n: V3): void => over.quad(mat, [[x0, a, c.z - h], [x1, b, c.z - h], [x1, b, c.z + h], [x0, a, c.z + h]], n);
      s(x, x + p * 0.36, y0, y0, down);
      s(x + p * 0.36, x + p * 0.5, y0, y1, [-0.75, -0.66, 0]);
      s(x + p * 0.5, x + p * 0.86, y1, y1, down);
      s(x + p * 0.86, x + p, y1, y0, [0.75, -0.66, 0]);
    }
    if (mat === pane && c.whole) over.light(c.x, -0.6, c.z, 0xc8c4a4, 1.4, 12);
    if (c.j % 2 === 0) over.bar(tones[1], [c.x - h, -0.2, c.z - h], [c.x + h, -0.2, c.z - h], 0.1, 0.18);
  }
}

const scale = (hex: number, k: number): number => [16, 8, 0].reduce((n, s) => n | (Math.min(255, Math.round(((hex >> s) & 255) * k)) << s), 0);

// ------------------------------------------------------------------ ducts and pipes

export interface DuctOptions extends CeilingOptions {
  /** Under the hall's ceiling, under tunnel roofs, or both. Default both */
  level?: 'hall' | 'roofs' | 'all';
  /** Paint of the ribs and plates between them */
  paint?: number;
  duct?: number;
  /** Colours of the pipes that run along the walls */
  pipes?: number[];
  /** Colour of the lamps */
  glow?: number;
  /** Tubes on chains instead of caged lamps */
  tubes?: boolean;
}

const CAUTION = print('ceil-hatch', 160, 96, (g, w, h) => {
  g.fillStyle = '#b8ae8c';
  g.fillRect(0, 0, w, h);
  text(g, 'Crawlway 7', w / 2, 40, 24, '#2a2c2a', { font: FONT.sign, weight: 700, align: 'center' });
  text(g, 'Knock first', w / 2, 72, 19, '#7a2a20', { font: FONT.marker, align: 'center' });
});

/** Inspection hatch, now and then left open by somebody who meant to come back */
const hatch = prop((m, paint: number, open: boolean) => {
  const frame = M.paint(paint, { wear: 0.7 });
  const s = 0.86;
  for (const [x, z, a, b] of [[0, -s / 2, s + 0.1, 0.1], [0, s / 2, s + 0.1, 0.1], [-s / 2, 0, 0.1, s], [s / 2, 0, 0.1, s]]) m.box(a, 0.06, b, frame, { at: [x, -0.06, z], bevel: 0 });
  if (open) m.box(s - 0.1, 0.02, s - 0.1, M.paint(0x0b0d0e, { rough: 1 }), { at: [0, -0.02, 0], bevel: 0 });
  const lid = (at: V3, tip: number): void => {
    m.box(s - 0.12, 0.03, s - 0.12, frame, { at, rot: [tip, 0, 0], bevel: 0.008 });
  };
  if (open) {
    lid([0, -0.42, -s / 2 + 0.1], 82);
    m.tube([[0.2, -0.05, 0.1], [0.24, -0.5, 0.12], [0.18, -0.9, 0.1]], 0.012, M.rubber(0x17191a), { sides: 4 });
  } else {
    lid([0, -0.07, 0], 0);
    m.print(CAUTION, 0.4, 0.24, { at: [0, -0.076, 0.1], rot: [90, 0, 0] });
    m.box(0.05, 0.05, 0.16, M.steel(0x6a7072), { at: [0, -0.12, -0.26], bevel: 0 });
  }
});

/** Sprinkler head on its bit of pipe */
const sprinkler = prop((m) => {
  m.cyl(0.022, 0.2, M.paint(0x8a2e22, { wear: 0.5 }), { at: [0, -0.2, 0], sides: 6, bevel: 0 });
  m.cyl(0.03, 0.05, M.polished(0xa98440), { at: [0, -0.25, 0], sides: 6, bevel: 0 });
  m.cyl(0.05, 0.008, M.polished(0xa98440), { at: [0, -0.32, 0], sides: 10, bevel: 0 });
  for (const x of [-0.024, 0.024]) m.box(0.008, 0.07, 0.01, M.polished(0xa98440), { at: [x, -0.32, 0], bevel: 0 });
});

/** Collar of a duct, `w` wide and `h` deep, hanging from two rods. Along X. */
const collar = prop((m, w: number, h: number, paint: number) => {
  const mat = M.paint(paint, { wear: 0.8 });
  m.box(0.05, 0.05, w + 0.1, mat, { at: [0, -h - 0.04, 0], bevel: 0 });
  for (const s of [-1, 1]) m.box(0.05, h + 0.05, 0.05, mat, { at: [0, -h, s * (w / 2 + 0.025)], bevel: 0 });
});

/** Grille in the underside of a duct */
const outlet = prop((m, w: number) => {
  const mat = M.steel(0x7c8280, { wear: 0.6 });
  m.box(0.9, 0.03, w, mat, { at: [0, -0.02, 0], bevel: 0.008 });
  m.box(0.8, 0.02, w - 0.1, M.paint(0x101213), { at: [0, -0.03, 0], bevel: 0 });
  for (let i = 0; i < 7; i++) m.box(0.8, 0.012, 0.045, mat, { at: [0, -0.045, (i / 6 - 0.5) * (w - 0.16)], rot: [32, 0, 0], bevel: 0 });
});

const REDS = [0x7a3428, 0x5c6468, 0x8a6a34, 0x3f5a52];

/** Everything that keeps a ship alive, over the heads of the people who never look up */
export function ductCeiling(stage: Stage, opts: DuctOptions = {}): Underside {
  const paint = opts.paint ?? 0x596260;
  const density = opts.density ?? 1;
  const rib = M.paint(paint, { wear: 0.75, rough: 0.6 });
  const plate = M.paint(scale(paint, 0.8), { wear: 0.6, rough: 0.7 });
  const tin = M.steel(opts.duct ?? 0x858b89, { wear: 0.75, rough: 0.46 });
  const lagged = M.cloth(0x8f8a78, { wear: 0.8 });
  const pipes = (opts.pipes ?? REDS).map((c) => M.paint(c, { wear: 0.8 }));
  const list = levels(stage, opts.where, opts.level ?? 'all');
  for (const level of list) {
    const over = new Overlay(stage, level.y);
    // Plates, then ribs square across the hall
    const down: V3 = [0, -1, 0];
    for (const c of level.cells(2.4)) {
      const h = 1.17;
      const v = hash(c.i, c.j, 21);
      over.quad(v > 0.82 ? tin : plate, [[c.x - h, -0.035, c.z - h], [c.x + h, -0.035, c.z - h], [c.x + h, -0.035, c.z + h], [c.x - h, -0.035, c.z + h]], down);
      if (c.whole && c.d > 1.4 && v < 0.05 * density) over.hang(hatch(paint, v < 0.014), c.x, c.z, Math.floor(v * 900) * 90, -0.03);
      else if (c.whole && (c.i + c.j * 2) % 5 === 0) over.hang(sprinkler(), c.x + 0.6, c.z + 0.6, v * 360, -0.03);
    }
    for (const c of level.crossings(3.4)) {
      over.bar(rib, [c.x0, -0.24, c.z0], [c.x1, -0.24, c.z1], 0.2, 0.05);
      over.bar(rib, [c.x0, -0.2, c.z0], [c.x1, -0.2, c.z1], 0.06, 0.2);
    }
    const wide = level.widest;
    // The main duct swaps sides now and then; pipes stay close to the wall
    runs(level.lines(Math.min(1.5, wide * 0.36)), 9, 24, 0.62 * density, 1).forEach(([line, a, b, v]) => {
      const pts = cut(line, a, b);
      const [w, h] = v > 0.5 ? [1, 0.55] : [0.7, 0.45];
      over.sweep(pts, [[-w / 2, -0.26 - h], [w / 2, -0.26 - h], [w / 2, -0.26], [-w / 2, -0.26]], tin, 0, { bevel: 0.03 });
      for (let s = a; s <= b; s += 2.4) {
        const p = pointAt(line, s);
        const yaw = (Math.atan2(p.nx, p.nz) * 180) / Math.PI;
        over.hang(collar(w, h, paint), p.x, p.z, yaw, -0.26);
        if (hash(s, a, 3) > 0.62) over.hang(outlet(w * 0.7), pointAt(line, s + 1.2).x, pointAt(line, s + 1.2).z, yaw, -0.26 - h);
      }
      // Its ends go up through the roof
      for (const s of [a, b]) {
        const p = pointAt(line, s);
        over.hang(riser(w + 0.12, h + 0.3, paint), p.x, p.z, (Math.atan2(p.nx, p.nz) * 180) / Math.PI, 0);
      }
    });
    if (wide > 2.6) runs(level.lines(Math.min(2.7, wide * 0.66)), 8, 20, 0.5 * density, 5).forEach(([line, a, b]) => {
      over.sweep(cut(line, a, b), front(0, 0, 0.17, 6).map(([o, y]): V2 => [y, -0.42 - o]), lagged, 0, { crease: 60, bevel: 0 });
      for (let s = a + 0.5; s < b; s += 2.1) {
        const p = pointAt(line, s);
        over.hang(clip(0.19), p.x, p.z, (Math.atan2(p.nx, p.nz) * 180) / Math.PI, -0.42);
      }
    });
    // A tray of cables over the middle of wide halls
    if (wide > 3.8) runs(level.lines(3.5), 10, 26, 0.55 * density, 9).forEach(([line, a, b]) => {
      const pts = cut(line, a, b);
      over.sweep(pts, [[-0.24, -0.3], [0.24, -0.3], [0.24, -0.2], [0.225, -0.2], [0.225, -0.28], [-0.225, -0.28], [-0.225, -0.2], [-0.24, -0.2]], rib, 0, { bevel: 0 });
      [0x1a1c1d, 0x4a2018, 0x24343c].forEach((c, i) => over.sweep(pts, [[-0.16 + i * 0.11, -0.27], [-0.07 + i * 0.11, -0.27], [-0.09 + i * 0.11, -0.2], [-0.14 + i * 0.11, -0.2]], M.rubber(c), 0, { bevel: 0.02 }));
    });
    level.lines(0.32).forEach((line, li) => {
      // A bundle of small pipes in the corner, on brackets
      [[0, 0.075, -0.16], [0.17, 0.05, -0.13], [-0.02, 0.05, -0.34]].forEach(([o, r, y], i) => {
        over.sweep(line, front(0, 0, r, 5).map(([a, b]): V2 => [o + b, y - a]), pipes[(li + i) % pipes.length], 0, { crease: 60, bevel: 0, ends: false });
      });
      evenly(line, 3.2).forEach((p, i, all) => {
        if (i === all.length - 1 && line.closed) return;
        over.hang(pipeHook(paint), p.x, p.z, (Math.atan2(p.nx, p.nz) * 180) / Math.PI, 0);
      });
    });
    if (opts.lamps !== false) {
      const low = level.roof || level.y < 11;
      let k = 0;
      for (const p of level.spots(low ? 7.5 : 11, 1.2, 6)) {
        const v = hash(p.x, p.z);
        const state: LampState = v > 0.94 ? 'dead' : v > 0.86 ? 'faulty' : 'lit';
        const drop = Math.round(Math.max(0.75, Math.min(5, level.rise(p.x, p.z) - 8.6)) * 5) / 5;
        if (opts.tubes || !low) over.hang(tubeLamp(1.8, drop, state, opts.glow ?? 0xf0e8cc), p.x, p.z, v * 180, -0.04);
        else over.hang(hatchLamp(state, opts.glow ?? 0xffca92), p.x, p.z, k % 2 ? 90 : 0, -0.05);
        k++;
      }
    }
    over.done();
  }
  return () => list[0].y - 0.3;
}

const riser = prop((m, w: number, h: number, paint: number) => {
  m.box(w, h, w, M.steel(0x6f7573, { wear: 0.8 }), { at: [0, -h, 0], bevel: 0.03 });
  m.box(w + 0.1, 0.05, w + 0.1, M.paint(paint, { wear: 0.8 }), { at: [0, -0.08, 0], bevel: 0 });
});

const clip = prop((m, r: number) => {
  m.tube([[0, 0.4, r + 0.02], [0, 0, r + 0.02], [0, -r - 0.02, 0], [0, 0, -r - 0.02], [0, 0.4, -r - 0.02]], 0.014, M.steel(0x5a6062, { wear: 0.8 }), { sides: 4, corner: 0.08, segments: 10 });
});

const pipeHook = prop((m, paint: number) => {
  m.box(0.06, 0.5, 0.05, M.paint(paint, { wear: 0.8 }), { at: [0, -0.5, -0.27], bevel: 0 });
  m.box(0.06, 0.04, 0.56, M.paint(paint, { wear: 0.8 }), { at: [0, -0.26, 0], bevel: 0 });
  m.box(0.06, 0.04, 0.32, M.paint(paint, { wear: 0.8 }), { at: [0, -0.46, -0.12], bevel: 0 });
});

/** Cuts lines into stretches of `least` to `most` metres and keeps a `share` of them: [line, from, to, a random number] */
function runs(lines: Line[], least: number, most: number, share: number, seed: number): Array<[Line, number, number, number]> {
  const out: Array<[Line, number, number, number]> = [];
  lines.forEach((line, li) => {
    let s = 0.6;
    for (let k = 0; s < line.length - least * 0.6; k++) {
      const v = hash(li + seed, k, 31);
      const l = Math.min(line.length - 0.6 - s, least + v * (most - least));
      if (hash(li, k + seed, 37) < share) out.push([line, s, s + l, hash(k, li, seed)]);
      s += l + 2.2;
    }
  });
  return out;
}

/** The stretch of a line between two lengths */
function cut(line: Line, a: number, b: number): Line['pts'] {
  return [pointAt(line, a), ...line.pts.filter((p) => p.s > a + 0.1 && p.s < b - 0.1), pointAt(line, b)];
}
