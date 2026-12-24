import type * as THREE from 'three';
import { M, type Matter } from '../stage/matter';
import { Model, type V3, prop } from '../stage/model';
import { FONT, print, printsBy } from '../stage/prints';
import type { Stage } from '../stage/stage';
import { type Bay, survey } from './kit';

/**
 * The land at the other end, as the company would like it to look: hills sawn out of plywood, four deep, all the way
 * round the show deck, with the painted sunset behind them. Row upon row of the same small house. A model railway
 * still goes round it, two hundred years on, and there is one stretch that nobody got paid to finish.
 *
 * Everything is drawn from the distance along the wall, so the hills run on from bay to bay and the ends meet.
 */

type V2 = [number, number];

export interface PanoramaOptions {
  /** Tiles near the wall where the sun goes down, where the big letters stand and where the painter stopped */
  sun?: V2;
  sign?: V2;
  mill?: V2;
  /** From tile to tile, against the way the wall is counted or along it */
  bare?: [V2, V2];
  /** Finished after all: every window lit, the letters straight, and five people nobody painted before on the last hill */
  done?: V2;
}

interface Land {
  /** Metres out from the wall */
  z: number;
  /** Height of the crest, and how far it goes up and down */
  y: number;
  rise: number;
  /** Lengths of the waves it is made of, in metres */
  waves: V3;
  color: number;
  fields: number[];
}

const PLY = 0.045;
/** Mountains, far hills, hills, and the edge of the village, from the back to the front */
const LANDS: Land[] = [
  { z: 0.15, y: 17.3, rise: 1.9, waves: [58, 31, 12], color: 0xb98a80, fields: [] },
  { z: 0.23, y: 13.7, rise: 1.7, waves: [47, 23, 13], color: 0x8b7a86, fields: [0x957f80, 0x7f7686, 0x9b8a7c] },
  { z: 0.32, y: 10.3, rise: 1.4, waves: [38, 21, 11], color: 0x66805c, fields: [0x82914f, 0x567252, 0xa8954c, 0x73895e] },
  { z: 0.41, y: 6.9, rise: 0.8, waves: [27, 15, 8], color: 0x3e5e3c, fields: [0x4c6e3e, 0x345236, 0x6c7a3c] },
];
const RAIL = { y: 4.15, z: 0.74 };
const RAW = [0xc2a57c, 0xb6966a, 0xa98a5e, 0x9c7d52];
const EDGE = M.wood(0xb89468, { rough: 0.9 });
const PENCIL = M.paper(0x3a3632);
/** Hangs over the lower course of the wall */
const FOOT = 3.2;

const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const painted = (color: number): Matter => M.paper(color, { rough: 0.95 });

/** Height of a crest at a distance along a wall that closes on itself after `length` metres */
function crest(land: Land, k: number, length: number): (s: number) => number {
  const parts = land.waves.map((w, i) => ({ n: Math.max(1, Math.round(length / w)), at: hash(k, i) * Math.PI * 2, a: [0.58, 0.29, 0.13][i] }));
  return (s) => land.y + land.rise * parts.reduce((h, p) => h + p.a * Math.sin((s / length) * Math.PI * 2 * p.n + p.at), 0);
}

/** Upright sheet between two lines over x, and the sawn edge on top of it */
function sheet(m: Model, x0: number, x1: number, top: (x: number) => number, foot: (x: number) => number, z: number, mat: Matter, edge = true): void {
  const n = Math.max(1, Math.round((x1 - x0) / 0.64));
  const x = (u: number): number => x0 + (x1 - x0) * u;
  m.surface(n, 1, (u, v) => [x(u), foot(x(u)) + (Math.max(foot(x(u)), top(x(u))) - foot(x(u))) * v, z + PLY], mat);
  if (edge) m.surface(n, 1, (u, v) => [x(u), top(x(u)), z + PLY * (1 - v)], EDGE);
}

const WINDOW = M.glow(0xffc478, 1.5);
const DARK_WINDOW = M.paper(0x4a4a50);
/** The house of the brochure, seen from the street. They are all this one. */
const house = prop((m, size: number, lit: number, bare: boolean) => {
  const wall = painted(bare ? RAW[1] : 0xd9c9a8);
  const roof = painted(bare ? RAW[3] : 0xa24c38);
  const s = size;
  m.box(1.5 * s, 1 * s, 0.03, wall, { at: [0, -0.3, 0], bevel: 0 });
  m.plate([[-0.86 * s, 1 * s - 0.3], [0.86 * s, 1 * s - 0.3], [0.62 * s, 1.62 * s - 0.3], [-0.62 * s, 1.62 * s - 0.3]], 0.05, roof, { at: [0, 0, 0], bevel: 0 });
  m.box(0.2 * s, 0.4 * s, 0.03, wall, { at: [0.36 * s, 1.5 * s - 0.3, 0], bevel: 0 });
  if (bare) return;
  [-0.42, 0, 0.42].forEach((x, i) => m.box(0.24 * s, (i === 1 ? 0.56 : 0.34) * s, 0.012, i === 1 ? painted(0x3f5e66) : (lit >> i) & 1 ? WINDOW : DARK_WINDOW, { at: [x * s, (i === 1 ? 0 : 0.36) * s - 0.3 + 0.02, 0.02], bevel: 0 }));
});

/** A poplar or a round tree, sawn in one go */
const flatTree = prop((m, h: number, round: boolean, color: number) => {
  const w = round ? h * 0.38 : h * 0.15;
  const y0 = round ? h * 0.62 : h * 0.55;
  const r = round ? h * 0.38 : h * 0.45;
  const outline: V2[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    outline.push([Math.cos(a) * w * (round ? 1 : 1 - 0.35 * Math.sin(a)), y0 + Math.sin(a) * r]);
  }
  m.plate(outline, 0.03, painted(color), { bevel: 0 }).box(0.09, h * 0.4, 0.02, painted(0x4a3626), { at: [0, -0.3, 0], bevel: 0 });
});

/** A cloud on two strings */
const cloud = prop((m, w: number, seed: number, up: number) => {
  const outline: V2[] = [[w / 2, 0]];
  const bumps = 4 + (seed % 2);
  for (let i = 0; i < bumps; i++) {
    const [c, r] = [w * (0.5 - (i + 0.5) / bumps), (w / bumps) * (0.62 + 0.3 * hash(seed, i)) * (i === 0 || i === bumps - 1 ? 0.8 : 1.25)];
    for (let k = 1; k <= 5; k++) outline.push([c + Math.cos((k / 6) * Math.PI) * (w / bumps) * 0.56, r * Math.sin((k / 6) * Math.PI) + 0.12]);
  }
  outline.push([-w / 2, 0]);
  m.plate(outline, 0.04, painted([0xe6c3b0, 0xd9aeb0, 0xcdb0bd][seed % 3]), { bevel: 0 });
  for (const x of [-w * 0.28, w * 0.28]) m.box(0.018, up, 0.018, M.paper(0x6c6258), { at: [x, 0.3, 0], bevel: 0 });
});

const pane = (w: number, at: V3): [number, number, number, Matter, { at: V3; bevel: number }] => [w, 0.24, 0.02, M.glow(0xffd08a, 1.9), { at, bevel: 0 }];
/** Engine (0) or coach, 2.2 m long; it runs towards -X with its middle on the origin */
const railcar = prop((m, coach: number) => {
  const body = M.paint(coach ? [0x8a3a2c, 0xc8a24a][coach % 2] : 0x2c4a44, { wear: 0.5 });
  const iron = M.steel(0x33363a, { wear: 0.6 });
  m.box(2.1, 0.12, 0.4, iron, { at: [0, 0.18, 0] });
  for (const x of [-0.7, -0.35, 0.35, 0.7]) m.cyl(0.17, 0.44, iron, { at: [x, 0.17, 0.22], rot: [-90, 0, 0], sides: 10, bevel: 0 });
  if (coach) {
    m.box(2, 0.66, 0.44, body, { at: [0, 0.3, 0], bevel: 0.03 }).box(2.1, 0.08, 0.5, M.paint(0xd8cdb0), { at: [0, 0.96, 0], bevel: 0.03 });
    for (const z of [-0.23, 0.23]) for (const x of [-0.72, -0.24, 0.24, 0.72]) m.box(...pane(0.32, [x, 0.56, z]));
  } else {
    m.cyl(0.24, 1.2, body, { at: [0.3, 0.56, 0], rot: [0, 0, 90], sides: 14 }).cyl(0.08, 0.34, iron, { at: [-0.66, 0.74, 0], r2: 0.12, sides: 10 }).ball(0.12, M.polished(0xb88a3e), { at: [-0.22, 0.82, 0], sides: 10 });
    m.box(0.7, 0.86, 0.48, body, { at: [0.6, 0.3, 0], bevel: 0.03 }).box(0.84, 0.07, 0.56, M.paint(0xd8cdb0), { at: [0.6, 1.16, 0], bevel: 0.02 });
    for (const z of [-0.25, 0.25]) m.box(...pane(0.36, [0.6, 0.7, z]));
    m.ball(0.08, M.glow(0xffe2ae, 4), { at: [-0.93, 0.62, 0], sides: 8 });
  }
});

const shelf = prop((m, w: number) => {
  const rail = M.polished(0x8a8c88);
  m.box(w, 0.09, 0.5, M.wood(0x5a432e), { at: [0, -0.1, 0], bevel: 0.01 });
  for (const z of [-0.13, 0.13]) m.box(w, 0.035, 0.03, rail, { at: [0, 0, z], bevel: 0 });
  for (const x of [-w / 4, w / 4]) m.box(0.09, 0.09, 0.5, M.wood(0x6e5238), { at: [x, -0.3, -0.12], rot: [-38, 0, 0], bevel: 0 });
});

/** Where the line goes into the hill */
const portal = prop((m) => {
  const stone = painted(0x8a8274);
  const ring = (r: number, from = 0): V2[] => Array.from({ length: 11 }, (_, i): V2 => [Math.cos((i / 10) * Math.PI) * r, 0.95 + Math.sin((i / 10) * Math.PI) * r + from]);
  m.plate([[1.25, -0.5], ...ring(1.25), [-1.25, -0.5]], 0.09, stone, { bevel: 0.01 });
  m.plate([[0.74, -0.06], ...ring(0.74), [-0.74, -0.06]], 0.02, M.paper(0x0c0b0d), { at: [0, 0, 0.085], bevel: 0 });
  m.box(0.34, 0.5, 0.06, painted(0xa39a88), { at: [0, 1.62, 0.07], bevel: 0.01 });
});

/** Six metres of family, sawn out of what was left: Patch, Mags in Duchess, Oona, the hunter, Pim, and a squid on a string */
const everybody = prop((m) => {
  const dark = painted(0x2e2a28);
  const disc = (x: number, y: number, r: number, c: number, z = 0): void => void m.cyl(r, 0.03, painted(c), { at: [x, y, z], rot: [90, 0, 0], sides: 18, bevel: 0 });
  const card = (x: number, y: number, w: number, h: number, c: number, z = 0, roll = 0): void => void m.box(w, h, 0.03, painted(c), { at: [x, y, z], rot: [0, 0, roll], bevel: 0.005 });
  // Mags, all of three metres of her
  for (const s of [-1, 1]) {
    card(-2.3 + s * 0.42, -0.3, 0.34, 1.1, 0x5a5e5c);
    card(-2.3 + s * 0.86, 0.95, 0.28, 1.1, 0xc08a2a, 0.01, s * 14);
  }
  card(-2.3, 0.7, 1.3, 1.35, 0xc99a34, 0.02);
  card(-2.3, 1.15, 0.72, 0.72, 0x3a2f28, 0.04);
  disc(-2.3, 1.55, 0.24, 0xc89878, 0.06);
  card(-2.3, 1.72, 0.44, 0.14, 0x8c3a28, 0.08);
  // Oona, with her hat
  m.plate([[-0.36, -0.3], [0.36, -0.3], [0.2, 1.15], [-0.2, 1.15]], 0.03, painted(0x7a3a34), { at: [-0.75, 0, 0], bevel: 0 });
  disc(-0.75, 1.36, 0.2, 0x9a6a4a, 0.02);
  m.plate([[-0.42, 0], [0.42, 0], [0.2, 0.1], [0.16, 0.34], [-0.16, 0.34], [-0.2, 0.1]], 0.03, painted(0x4a3a2c), { at: [-0.75, 1.46, 0.04], bevel: 0 });
  // Patch in the middle, waving
  card(0.35, 0.05, 0.62, 0.7, 0xd9a53a, 0.02);
  card(0.35, 0.8, 0.86, 0.56, 0xd9a53a, 0.03);
  card(0.35, 0.89, 0.68, 0.36, 0x23282c, 0.05);
  for (const s of [-1, 1]) m.cyl(0.075, 0.02, M.glow(0x8ff0e4, 1.6), { at: [0.35 + s * 0.17, 1.09, 0.085], rot: [90, 0, 0], sides: 12, bevel: 0 });
  for (const s of [-1, 1]) card(0.35 + s * 0.17, -0.3, 0.16, 0.4, 0x5a5e5c);
  card(-0.1, 0.4, 0.13, 0.4, 0xb98a2e, 0, -20);
  card(0.88, 0.62, 0.13, 0.62, 0xb98a2e, 0, -34);
  m.box(0.02, 0.26, 0.02, dark, { at: [0.52, 1.34, 0.03], bevel: 0 }).ball(0.05, M.glow(0xffc060, 2.4), { at: [0.52, 1.64, 0.03], sides: 8 });
  // Pim holds the other hand
  m.plate([[-0.2, -0.3], [0.2, -0.3], [0.13, 0.46], [-0.13, 0.46]], 0.03, painted(0x4a6a8a), { at: [1.36, 0, 0], bevel: 0 });
  disc(1.36, 0.6, 0.16, 0xd8a888, 0.02);
  // The hunter, sitting, with its tail round everybody
  m.plate([[-0.5, -0.3], [0.6, -0.3], [0.5, 0.5], [0.16, 1.1], [0.1, 1.7], [-0.12, 1.7], [-0.2, 1.05]], 0.03, painted(0x2f3a48), { at: [2.5, 0, 0], bevel: 0 });
  m.plate([[-0.62, 0.02], [-0.2, -0.16], [0.24, -0.1], [0.34, 0.12], [0.1, 0.26], [-0.3, 0.2]], 0.04, painted(0x2f3a48), { at: [2.5, 1.78, 0.02], bevel: 0 });
  disc(2.36, 1.84, 0.045, 0xe8c050, 0.06);
  m.tube([[3, -0.1, 0], [3.7, 0.05, 0], [3.9, 0.6, 0], [3.6, 0.8, 0]], 0.09, painted(0x2f3a48), { r2: 0.03, sides: 6 });
});

const letter = prop((m, which: string, h: number) => {
  const mat = painted(0x8e2f24);
  const [w, t] = [h * 0.66, h * 0.17];
  const bar = (x: number, y: number, bw: number, bh: number, roll = 0): void => void m.box(bw, bh, 0.06, mat, { at: [x * w, y * h, 0], rot: [0, 0, roll], mid: true, bevel: 0.01 });
  const [l, r] = [-0.5 + t / w / 2, 0.5 - t / w / 2];
  if (which !== 'E') bar(r, 0.5, t, h);
  bar(l, 0.5, t, h);
  if (which === 'H') bar(0, 0.5, w * 0.8, t);
  if (which === 'O') for (const y of [t / h / 2, 1 - t / h / 2]) bar(0, y, w * 0.8, t);
  if (which === 'M') for (const q of [-1, 1]) bar(q * 0.17, 0.66, t * 0.9, h * 0.66, q * -24);
  if (which === 'E') for (const y of [t / h / 2, 0.5, 1 - t / h / 2]) bar(0.06, y, w * 0.86, t);
  for (const q of [-0.3, 0.3]) m.box(0.1, 0.9, 0.05, EDGE, { at: [q * w, -0.8, -0.05], bevel: 0 });
  for (const q of [-0.4, 0, 0.4]) m.ball(0.07, M.glow(0xffd89a, 2.6), { at: [q * w, h + 0.06, 0.03], sides: 6 });
});

const sails = prop((m) => {
  for (let i = 0; i < 4; i++) {
    const a = i * 90 + 20;
    const rad = (a * Math.PI) / 180;
    m.box(0.09, 3, 0.05, EDGE, { at: [-Math.sin(rad) * 1.5, Math.cos(rad) * 1.5, 0], rot: [0, 0, a], mid: true, bevel: 0 });
    m.box(0.62, 2.1, 0.02, painted(0xe2d6ba), { at: [-Math.sin(rad) * 1.85 - Math.cos(rad) * 0.32, Math.cos(rad) * 1.85 - Math.sin(rad) * 0.32, 0], rot: [0, 0, a], mid: true, bevel: 0 });
  }
  m.ball(0.17, M.paint(0x8c3a28), { sides: 10 });
});
const mill = prop((m) => {
  m.plate([[-1.15, -1], [1.15, -1], [0.72, 3.5], [-0.72, 3.5]], 0.06, painted(0xd9c9a8), { bevel: 0 }).plate([[-0.86, 3.5], [0.86, 3.5], [0.5, 4.3], [0, 4.5], [-0.5, 4.3]], 0.08, painted(0x5a4038), { bevel: 0 });
  m.box(0.4, 0.8, 0.02, painted(0x3f5e66), { at: [0, 0.2, 0.06], bevel: 0 }).box(0.34, 0.4, 0.02, WINDOW, { at: [0, 2.1, 0.06], bevel: 0 });
});

/** Paint by numbers */
const colour = printsBy((n: number) =>
  print(`panorama-${n}`, 96, 64, (g, w, h) => {
    g.strokeStyle = g.fillStyle = '#35312c';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w * 0.42, h * 0.42, -0.1, 0, Math.PI * 2);
    g.stroke();
    g.font = `600 ${h * 0.5}px ${FONT.sign}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), w / 2, h / 2 + 2);
  })
);

/** Seat on two ropes for whoever paints the sky, with everything still on it */
const painterSeat = prop((m, up: number) => {
  const steel = M.steel(0x6a6e70, { wear: 0.6 });
  m.box(3, 0.07, 0.7, M.wood(0x8a6a44), { bevel: 0.01 });
  for (const x of [-1.5, 1.5]) m.box(0.05, 1, 0.05, steel, { at: [x, 0, 0.33], bevel: 0 }).box(0.05, 1, 0.05, steel, { at: [x, 0, -0.33], bevel: 0 }).box(0.022, up, 0.022, M.cloth(0xa8987a), { at: [x, 1, 0], bevel: 0 });
  for (const y of [0.5, 0.96]) m.box(3, 0.04, 0.04, steel, { at: [0, y, 0.33], bevel: 0 });
  [0x66805c, 0xb98a80, 0x3e5e3c, 0xa24c38, 0xd9c9a8].forEach((c, i) => {
    m.cyl(0.12, 0.24, M.steel(0xa4a8a8, { wear: 0.5 }), { at: [-1.1 + i * 0.44, 0.07, i % 2 ? 0.1 : -0.12], sides: 12 }).cyl(0.105, 0.01, M.gloss(c), { at: [-1.1 + i * 0.44, 0.305, i % 2 ? 0.1 : -0.12], sides: 12, bevel: 0 });
  });
  m.box(0.05, 0.4, 0.03, M.wood(0xc2a57c), { at: [1.2, 0.1, 0.1], rot: [12, 0, 24], bevel: 0 }).box(0.12, 0.13, 0.04, M.cloth(0x3e5e3c), { at: [1.05, 0.48, 0.16], rot: [12, 0, 24], bevel: 0 });
});

/** Free pieces of a bay for a sheet that reaches from the foot up to its crest: round doorways of the drones */
function pieces(b: Bay, base: number, x0: number, x1: number, foot: number): Array<{ x0: number; x1: number; y0: number; y1: number }> {
  let out = [{ x0, x1, y0: foot, y1: 99 }];
  for (const h of b.holes) {
    const hole = { x0: h.x0 - 0.35, x1: h.x1 + 0.35, y0: base + h.y0 - 0.25, y1: base + h.y1 + 0.35 };
    out = out.flatMap((p) => {
      if (hole.x0 >= p.x1 || hole.x1 <= p.x0) return [p];
      const [lo, hi] = [Math.max(p.x0, hole.x0), Math.min(p.x1, hole.x1)];
      return [{ ...p, x1: lo }, { ...p, x0: hi }, { x0: lo, x1: hi, y0: p.y0, y1: hole.y0 }, { x0: lo, x1: hi, y0: hole.y1, y1: p.y1 }].filter((q) => q.x1 - q.x0 > 0.06 && q.y1 - q.y0 > 0.1);
    });
  }
  return out;
}

export function panorama(stage: Stage, opts: PanoramaOptions = {}): void {
  const { map } = stage;
  const world = ([c, r]: V2): V2 => [(c - map.cols / 2) * map.tileSize, (r - map.rows / 2) * map.tileSize];
  // The one long wall round the show deck. Pillars and parapets stay as they are.
  const line = survey(stage).sort((a, b) => b.bays.length - a.bays.length)[0];
  if (!line) return;
  const { bays } = line;
  const run = bays[0].run;
  const L = run.length;
  const ridge = LANDS.map((l, k) => crest(l, k, L));
  const nearest = (at: V2): Bay => {
    const [x, z] = world(at);
    return bays.reduce((best, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(best.x - x, best.z - z) ? b : best));
  };
  const [from, to] = opts.bare ? opts.bare.map((t) => nearest(t).s).sort((a, b) => a - b) : [-1, -1];
  /** Whether nobody ever painted layer `k` here. The painter worked from the back to the front. */
  const isBare = (s: number, k: number): boolean => s > from + (3 - k) * 2.6 && s < to - (3 - k) * 2.6;
  const top = Math.min(...bays.map((b) => b.topY));

  for (const b of bays) {
    const base = Math.max(0, b.baseY);
    const pit = b.baseY < 0 && !b.footed;
    const foot = base + FOOT;
    if (b.harm === 2) continue;
    const put = (m: Model, x: number, y: number, z: number, roll = 0): void => void b.spot.put(m, x, z, 0, { abs: y, roll, solid: false });
    LANDS.forEach((land, k) => {
      if (b.harm === 1 && hash(b.index, k + 7) < 0.4) return;
      const m = new Model();
      const along = (x: number): number => b.s - x;
      // Where two walls meet, a sheet that stands out from them is longer or shorter than the wall behind it
      const end = (bend: number): number => b.w / 2 - Math.max(-0.5, Math.min(0.5, land.z * Math.tan((bend * Math.PI) / 360))) + 0.012;
      const [x0, x1] = [-end(b.left.bend), end(b.right.bend)];
      const bare = isBare(b.s, k);
      const skin = painted(bare ? RAW[k] : land.color);
      const high = (x: number): number => ridge[k](along(x));
      const parts = pieces(b, b.baseY, x0, x1, k === 0 ? 11.5 : k === 1 ? Math.max(foot, 8) : foot);
      for (const p of parts) {
        if (Math.max(high(p.x0), high(p.x1)) < p.y0 + 0.2) continue;
        sheet(m, p.x0, p.x1, (x) => Math.min(p.y1, high(x)), () => p.y0, land.z, skin);
        // Fields that follow the hill, each a few metres long
        land.fields.length && !bare && [0, 1].forEach((j) => {
          const cell = Math.round(L / (8.5 + k + j * 2));
          const id = Math.floor((along((p.x0 + p.x1) / 2) / L) * cell + j * 0.4);
          if (hash(id, k * 5 + j) < 0.3 || p.y0 > foot + 0.1) return;
          const under = 0.55 + j * 1.35;
          const deep = 0.75 + 0.35 * hash(id, j + 3);
          sheet(m, p.x0, p.x1, (x) => Math.max(p.y0, Math.min(p.y1, high(x) - under)), (x) => Math.max(p.y0, Math.min(p.y1, high(x) - under - deep)), land.z + 0.008 + j * 0.003, painted(land.fields[Math.floor(hash(id, j + 11) * land.fields.length)]), false);
        });
        // What the pencil left: the line of the hill, and what colour it was going to be
        if (bare) for (const d of [0.22, 1.5]) sheet(m, p.x0, p.x1, (x) => Math.max(p.y0, high(x) - d), (x) => Math.max(p.y0, high(x) - d - 0.045), land.z + 0.008, PENCIL, false);
      }
      if (m.parts.solid.verts > 0) put(m, 0, 0, 0);
      const open = (x: number): boolean => parts.some((p) => x > p.x0 && x < p.x1 && p.y1 > 90) && high(x) > foot + 0.4;
      if (bare) {
        if (b.index % 2 === k % 2 && open(0)) put(new Model().print(colour([12, 8, 34, 21][k]), 0.84, 0.56), 0.4, high(0.4) - 0.95, land.z + PLY + 0.02);
      }
      // Houses in rows of six along the crest, half behind it; trees between the rows
      if (k === 0) return;
      const size = [0, 0.62, 1.05, 1.3][k];
      const step = [0, 1.5, 2.3, 3.1][k];
      const count = Math.round(L / step);
      const real = L / count;
      for (let i = Math.ceil((b.s - b.w / 2) / real); i * real < b.s + b.w / 2; i++) {
        const x = b.s - i * real;
        if (!open(x)) continue;
        const row = Math.floor(i / 9);
        const y = high(x);
        const lean = (Math.atan2(high(x + 0.5) - high(x - 0.5), 1) * 180) / Math.PI;
        if (i % 9 < 6 && hash(row, k + 20) > (k === 3 ? 0.62 : 0.3)) put(house(size, opts.done ? 5 : 1 + Math.floor(hash(i, k) * 5), bare), x, y, land.z - 0.034);
        else if (!bare && hash(i, k + 30) > 0.25) {
          const round = hash(row, k + 40) > 0.5;
          put(flatTree(Math.round((round ? 1.5 : 2.3) * size * (0.8 + 0.5 * hash(i, 5)) * 5) / 5, round, [0, 0x7a7078, 0x4a6648, 0x2a4630][k]), x, y - 0.05, land.z - 0.032, lean * 0.2);
        }
      }
    });
    // Footlights, as in a theatre
    if (b.index % 3 === 1) b.spot.light(0, foot + 0.4 - b.baseY, 1.5, 0xffc48c, 2.6, 11, [0, 0.55, -0.8]).light(0, 12.5 - b.baseY, 2, 0xffb088, 1.7, 10, [0, 0.25, -1]);
    if (pit) {
      const w = Math.round(b.w * 50) / 50 + 0.02;
      put(shelf(w), 0, RAIL.y, RAIL.z);
    }
    // Clouds hang in the hall, on string
    if (b.index % 11 === 4 && pit && !isBare(b.s, 0)) {
      const y = 15.2 + 2.6 * hash(b.index, 2);
      const up = Math.round((top - 4.6 - y) * 2) / 2;
      b.spot.put(cloud(Math.round(4 + 2.6 * hash(b.index, 3)), b.index % 6, up), 0, 2.2 + 1.8 * hash(b.index, 4), 0, { abs: y, solid: false, over: true });
    }
  }

  // Tunnels, wherever the hills come down to a deck
  const covered = bays.map((b) => b.baseY >= 0 || b.footed || b.harm > 0);
  const hidden: V2[] = [];
  bays.forEach((b, i) => {
    if (covered[i]) hidden.push([b.s - b.w / 2, b.s + b.w / 2]);
    if (covered[i]) return;
    // Bays go from right to left as seen from the hall
    if (covered[(i + 1) % bays.length]) b.spot.put(portal(), -b.w / 2 + 1.3, RAIL.z + 0.28, 0, { abs: RAIL.y, solid: false });
    if (covered[(i + bays.length - 1) % bays.length]) b.spot.put(portal(), b.w / 2 - 1.3, RAIL.z + 0.28, 0, { abs: RAIL.y, solid: false });
  });
  railway(stage, bays, hidden);

  if (opts.sun) {
    const b = nearest(opts.sun);
    const y = ridge[0](b.s) - 0.4;
    [[9.6, 0.12, 0xd88a68, 0.55], [8, 0.127, 0xf0a060, 0.8], [6.3, 0.134, 0xffc070, 1.5]].forEach(([r, z, color, power]) => b.spot.put(new Model().cyl(r, 0.008, M.glow(color, power), { rot: [90, 0, 0], sides: 48, bevel: 0 }), 0, z, 0, { abs: y, solid: false }));
    b.spot.light(0, y + 1 - b.baseY, 9, 0xffa050, 4.5, 34);
  }
  if (opts.sign) {
    const b = nearest(opts.sign);
    // The last letter has let go on one side
    const loose = !opts.done;
    [...'HOME'].forEach((c, i) => {
      const x = (i - 1.5) * 3.7;
      b.spot.put(letter(c, 4.2), x, LANDS[1].z - 0.05, 0, { abs: ridge[1](b.s - x) + 0.5 - (i === 3 && loose ? 0.5 : 0), roll: i === 3 && loose ? -13 : 0, solid: false });
    });
    b.spot.light(0, ridge[1](b.s) + 2 - b.baseY, 3.4, 0xffdca0, loose ? 6 : 5, 15);
  }
  if (opts.mill) {
    const b = nearest(opts.mill);
    const y = ridge[2](b.s);
    b.spot.put(mill(), 0, LANDS[2].z - 0.07, 0, { abs: y, solid: false });
    b.spot.actor(sails(), 0, LANDS[2].z + 0.12, 0, (o, t) => (o.rotation.z = t * 0.32), { abs: y + 3.7, solid: false, over: true });
    b.spot.light(0, y + 3 - b.baseY, 2.6, 0xffd8a0, 3, 9);
  }
  if (opts.done) {
    const b = nearest(opts.done);
    b.spot.put(everybody(), 0, LANDS[3].z + 0.03, 0, { abs: Math.min(...[-5, 0, 5].map((x) => ridge[3](b.s - x))) - 0.1, scale: 1.75, solid: false });
    b.spot.light(0, ridge[3](b.s) + 3 - b.baseY, 5, 0xffe0b0, 3.6, 13);
  }
  if (from >= 0) {
    const b = bays.reduce((best, q) => (Math.abs(q.s - (from + to) / 2) < Math.abs(best.s - (from + to) / 2) ? q : best));
    const y = 9.2;
    b.spot.put(painterSeat(Math.round((top - 5 - y) * 2) / 2), 0.6, 1.25, 0, { abs: y, solid: false, over: true, roll: -3 }).light(0.6, y + 2.6 - b.baseY, 1.8, 0xffe0b0, 4, 11);
  }
}

/** Engine and two coaches, always going the same way round. They wait for nobody and arrive nowhere. */
function railway(stage: Stage, bays: Bay[], hidden: V2[]): void {
  const L = bays[0].run.length;
  const at = (s0: number): { x: number; z: number; nx: number; nz: number } => {
    const s = ((s0 % L) + L) % L;
    const b = bays.find((q) => s <= q.s + q.w / 2) ?? bays[bays.length - 1];
    const [x, out] = [b.s - s, b.front + RAIL.z];
    return { x: b.x + b.nx * out + b.nz * x, z: b.z + b.nz * out - b.nx * x, nx: b.nx, nz: b.nz };
  };
  const inside = (s: number): boolean => hidden.some(([a, b]) => s > a - 1.5 && s < b + 1.5);
  const place = (o: THREE.Object3D, s0: number): void => {
    const s = ((s0 % L) + L) % L;
    o.visible = !inside(s);
    if (!o.visible) return;
    // On a corner a car leans over from one wall to the next instead of jumping
    const [a, b] = [at(s - 0.8), at(s + 0.8)];
    o.position.set((a.x + b.x) / 2, 0.02, (a.z + b.z) / 2);
    o.rotation.y = Math.atan2(a.nx + b.nx, a.nz + b.nz);
  };
  [0, 1, 2].forEach((car) => {
    stage.spotAt(0, 0).actor(railcar(car), 0, 0, 0, (o, t) => place(o, 40 + t * 2.4 - car * 2.36), { abs: RAIL.y, solid: false, over: true });
  });
}
