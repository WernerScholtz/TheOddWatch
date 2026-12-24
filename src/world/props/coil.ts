import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT, print, text } from '../stage/prints';
import { farPod } from './cryo';
import type { Samples } from './library';

/** Things of the sleeping decks that are bigger than a ward: the frost door, the pod rail, and one very long scarf. */

const WOOL = 0x3f6f9e;

/** Garter stitch, with a dropped one here and there */
const knit = print('coil-knit', 256, 64, (g, w, h, rnd) => {
  g.fillStyle = '#33608c';
  g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 32; x++) {
      if (rnd() < 0.012) continue;
      g.strokeStyle = ['#5b8dbd', '#4a7dae', '#6a9ac6'][Math.floor(rnd() * 3)];
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x * 8 + 4, y * 8 + (y % 2 ? 6 : 2), 3.4, y % 2 ? Math.PI : 0, y % 2 ? 0 : Math.PI);
      g.stroke();
    }
  }
});

/** One length of a scarf on the deck, X along it from 0 to `len`, 0.3 m wide. `ripple` 0 lies flat, more has been kicked. */
export const scarf = prop((m, len: number, ripple: number) => {
  const n = ripple ? 6 : 1;
  for (let i = 0; i < n; i++) {
    const [x0, x1] = [(i / n) * len, ((i + 1) / n) * len];
    const y = (x: number): number => (ripple ? 0.02 + ripple * Math.sin((x / len) * Math.PI) * (0.5 + 0.5 * Math.cos((x / len) * Math.PI * 5)) : 0.02);
    const dy = y(x1) - y(x0);
    const l = Math.hypot(x1 - x0, dy) + 0.02;
    const pose = { at: [(x0 + x1) / 2, (y(x0) + y(x1)) / 2, 0] as V3, rot: [0, 0, (Math.atan2(dy, x1 - x0) * 180) / Math.PI] as V3 };
    m.box(l, 0.022, 0.3, M.cloth(WOOL), { at: [pose.at[0], pose.at[1] - 0.012, 0], rot: pose.rot, bevel: 0.006 });
    m.print(knit, l, 0.296, { at: [pose.at[0], pose.at[1] + 0.012, 0], rot: [-90, 0, pose.rot[2]] });
  }
});

/** Where a scarf ends: the tassels, X from 0 */
export const tassels = prop((m) => {
  for (let i = 0; i < 9; i++) m.tube([[0, 0.02, (i - 4) * 0.033], [0.1, 0.03, (i - 4) * 0.036], [0.19 + (i % 3) * 0.02, 0.008, (i - 4) * 0.044]], 0.009, M.cloth(i % 2 ? WOOL : 0x5b8dbd), { sides: 5, segments: 5 });
});

/** Overhead rail for moving berths, one piece of `len` metres along X, hanging at y = 0 from rods up to `up` */
export const podRail = prop((m, len: number, up: number) => {
  const steel = M.paint(0x5a666c, { wear: 0.7 });
  m.box(len + 0.04, 0.05, 0.26, steel, { at: [len / 2, 0.26, 0], bevel: 0.008 });
  m.box(len + 0.04, 0.24, 0.045, steel, { at: [len / 2, 0.03, 0], bevel: 0 });
  m.box(len + 0.04, 0.04, 0.2, M.steel(0x8a9294, { wear: 0.8 }), { at: [len / 2, 0, 0], bevel: 0.006 });
  if (up) {
    for (const z of [-0.5, 0.5]) m.tube([[0.1, 0.3, z * 0.2], [0.1, up, z]], 0.022, M.steel(0x7d8689), { sides: 5 });
    m.box(0.12, 0.09, 0.42, M.cast(0x33393f), { at: [0.1, 0.27, 0], bevel: 0.015 });
  }
});

/** Two berths back to back on their way along the rail; hangs from y = 0, 2.9 m tall */
export const podOnRail = prop((m, who: number, shell: number) => {
  const iron = M.paint(0x3a454c, { wear: 0.6 });
  for (const x of [-0.24, 0.24]) {
    for (const z of [-0.1, 0.1]) m.cyl(0.055, 0.04, M.steel(0x8a9294), { at: [x, 0.03, z - 0.02 * Math.sign(z)], rot: [90, 0, 0], sides: 12, bevel: 0.006 });
    m.box(0.06, 0.34, 0.05, iron, { at: [x, -0.3, 0], bevel: 0.01 });
  }
  m.box(0.98, 0.12, 0.34, iron, { at: [0, -0.4, 0], bevel: 0.02 });
  for (const x of [-0.5, 0.5]) m.box(0.06, 2.3, 0.2, iron, { at: [x, -2.62, 0], bevel: 0.012 });
  m.box(1.06, 0.1, 0.36, iron, { at: [0, -2.72, 0], bevel: 0.02 });
  for (const s of [0, 180]) m.add(farPod((who + s / 90) % 6, shell, 'warm'), { at: [0, -2.6, 0], rot: [0, s, 0] });
  m.cyl(0.05, 0.04, M.glow(0xffa838, 1.6, 'pulse'), { at: [0.36, -0.28, 0.08], sides: 9 });
  for (const z of [-1, 1]) m.light([0, -1.2, z], 0xffb871, 0.9, 4.5);
});

const doorWords = print('coil-frost-door', 1024, 160, (g, w, h) => {
  g.fillStyle = '#1d3a4c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#b8ccd4';
  g.lineWidth = 5;
  g.strokeRect(14, 14, w - 28, h - 28);
  text(g, 'Frost door', 60, 92, 78, '#e4eef0', { font: FONT.sign, weight: '700' });
  text(g, 'Quick way down. Please shut it behind you: they are sleeping.', 430, 74, 26, '#c4d4da', { font: FONT.body, weight: '400', maxW: 540 });
  text(g, 'Mind your fingers', 430, 118, 26, '#8fb0be', { font: FONT.body, weight: '400' });
});
const plea = print('coil-door-plea', 256, 180, (g, w, h) => {
  g.fillStyle = '#c9b458';
  g.fillRect(0, 0, w, h);
  ['WHO KEEPS LEAVING', 'THIS OPEN', '', 'OH', 'PATCH'].forEach((l, i) => text(g, l, 18, 38 + i * 32, 23, '#2a2a22', { font: FONT.marker, weight: '400' }));
});

/** Insulated double door as wide as a street, slid open for good: `w` metres between the walls, 4.7 m clear */
export const frostDoor = prop((m, w: number) => {
  const enamel = M.paint(0xa2aeb0, { wear: 0.6, rough: 0.4 });
  const steel = M.steel(0x7d8689, { wear: 0.6 });
  const dark = M.paint(0x2b363d, { wear: 0.5 });
  const frost = M.stone(0xb9cad2, { rough: 0.95 });
  const H = 4.7;
  // Lintel: a box as deep as a cupboard, with the track, the motor and the lamps
  m.box(w, 1.5, 0.9, enamel, { at: [0, H, 0], bevel: 0.06 });
  m.box(w, 0.16, 1.1, dark, { at: [0, H - 0.02, 0], bevel: 0.03 });
  m.box(w, 0.12, 1.02, steel, { at: [0, H + 1.46, 0], bevel: 0.03 });
  for (const s of [1, -1]) {
    m.print(doorWords, 4.6, 0.72, { at: [0, H + 0.78, s * 0.456], rot: [0, s > 0 ? 0 : 180, 0], glow: 0.35, glowMode: 'steady' });
    for (const x of [-0.36, 0.36]) m.box(1.1, 0.07, 0.05, M.glow(0xcfeaf6, 2.2), { at: [x * w, H + 0.16, s * 0.5], bevel: 0.01 });
    m.light([0, H - 0.4, s * 1.2], 0xcfeaf6, 2, 8).light([-0.36 * w, H - 0.3, s], 0xcfeaf6, 1.1, 5).light([0.36 * w, H - 0.3, s], 0xcfeaf6, 1.1, 5);
  }
  // Two leaves parked against the side walls, a foot of cork and steel thick
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 1);
    m.box(1.9, H - 0.06, 0.34, enamel, { at: [x, 0.03, 0], bevel: 0.05 });
    m.box(0.12, H - 0.1, 0.4, M.rubber(0x24292c), { at: [x - s * 0.95, 0.04, 0], bevel: 0.04 });
    for (const f of [1, -1]) {
      for (const y of [0.35, 1.8, 3.25]) m.box(1.5, 1.2, 0.03, enamel, { at: [x + s * 0.06, y, f * 0.18], bevel: 0.012 });
      m.cyl(0.32, 0.05, M.glass(0x9fc4d4, 0.35), { at: [x, 2.42, f * 0.2], rot: [f * 90, 0, 0], sides: 20, bevel: 0.01 });
      m.lathe([[0.31, 0], [0.4, 0], [0.4, 0.05], [0.33, 0.07], [0.31, 0.05]], steel, { at: [x, 2.42, f * 0.2], rot: [f * 90, 0, 0], sides: 20 });
      m.tube([[x - s * 0.68, 1, f * 0.2], [x - s * 0.68, 1, f * 0.32], [x - s * 0.68, 1.62, f * 0.32], [x - s * 0.68, 1.62, f * 0.2]], 0.026, steel, { sides: 7, corner: 0.05 });
      // Hoar frost creeping in from the edges
      for (let i = 0; i < 7; i++) m.ball(0.1 + (i % 3) * 0.05, frost, { at: [x + s * (0.2 + (i * 0.37) % 0.8), 0.04 + (i % 4) * 0.05, f * 0.19], sides: 7 });
    }
    m.solid(2, H, 0.5, [x, 0, 0]);
  }
  m.print(plea, 0.4, 0.28, { at: [-w / 2 + 1.35, 1.55, 0.216], rot: [0, 0, 5] });
  // What is left of the strip curtain
  for (let i = 0; i < Math.floor(w / 0.32); i++) {
    const x = -w / 2 + 2.1 + i * 0.32;
    if (x > w / 2 - 2.1) break;
    const edge = Math.min(x + w / 2, w / 2 - x);
    const l = edge < 3.4 ? 3.2 - ((i * 37) % 10) * 0.13 : 0.35 + ((i * 53) % 10) * 0.08;
    m.box(0.29, l, 0.006, M.glass(0xa9c6d0, 0.3), { at: [x, H - l, (i % 2) * 0.02], rot: [((i * 31) % 7) - 3, 0, 0], bevel: 0 });
  }
});

/** Deck polished through by the same two feet on the same half metre, for two hundred years: lay it 0.62 m wide, 1.24 m long */
export const wornTrack = print('coil-worn', 192, 384, (g, w, h, rnd) => {
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = w / 2 + (rnd() + rnd() + rnd() - 1.5) * w * 0.27;
    g.fillStyle = `rgba(${rnd() < 0.5 ? '206,214,212' : '70,82,86'},${0.05 + rnd() * 0.1})`;
    g.beginPath();
    g.ellipse(x, rnd() * h, 5 + rnd() * 12, 16 + rnd() * 30, 0, 0, 7);
    g.fill();
  }
  // Tread of his boots, always in the same places
  for (const [x, y] of [[0.36, 0.2], [0.64, 0.45], [0.36, 0.7], [0.64, 0.95]] as const) for (let k = 0; k < 5; k++) {
    g.fillStyle = 'rgba(40,48,52,0.4)';
    g.fillRect(w * x - 15, h * y - 28 + k * 11, 30, 5);
  }
});

/** Loose plate of ice for the lake, about `r` metres across; its top at y = 0.06 */
export const iceFloe = prop((m, r: number, seed: number) => {
  const n = 7 + (seed % 4);
  const out = Array.from({ length: n }, (_, i): [number, number] => {
    const a = (i / n) * Math.PI * 2;
    const q = r * (0.72 + 0.28 * Math.sin(seed * 3.1 + i * 2.3));
    return [Math.cos(a) * q, Math.sin(a) * q * 0.8];
  });
  m.plate(out, 0.16, M.gloss(0x9dbccb, { rough: 0.2 }), { at: [0, -0.1, 0], rot: [-90, 0, 0], bevel: 0.03 });
  m.plate(out.map(([x, y]): [number, number] => [x * 0.8, y * 0.8]), 0.02, M.stone(0xc6d5dc, { rough: 0.95 }), { at: [0, 0.062, 0], rot: [-90, 0, 0], bevel: 0.008 });
});

/** The mop that was left standing in its bucket on the lowest deck: frozen solid at an angle, since the year 188 */
export const frozenMop = prop((m) => {
  const steel = M.steel(0x8a9294, { wear: 0.5 });
  m.lathe([[0.15, 0], [0.19, 0.3], [0.2, 0.31], [0.18, 0.31], [0.17, 0.26]], M.paint(0xb08a2a, { wear: 0.6 }), { sides: 18 });
  m.lathe([[0, 0.29], [0.1, 0.3], [0.176, 0.272]], M.gloss(0xb8d2de, { rough: 0.12 }), { sides: 18 });
  m.tube([[0.03, 0.2, 0], [0.34, 1.52, 0.05]], 0.014, M.wood(0x7a5a34), { sides: 7 });
  m.ball(0.075, M.stone(0xc4d4dc, { rough: 0.9 }), { at: [0.05, 0.31, 0], sides: 9 });
  m.tube([[-0.19, 0.3, 0], [-0.1, 0.44, 0], [0.1, 0.44, 0], [0.19, 0.3, 0]], 0.006, steel, { sides: 5 });
  for (const [x, z, r] of [[0.24, 0.1, 0.2], [-0.12, 0.24, 0.16], [0.02, -0.26, 0.22]] as const) m.lathe([[0, 0.035], [r * 0.7, 0.028], [r, 0]], M.gloss(0xa6c2d0, { rough: 0.14 }), { at: [x, 0, z], sides: 14 });
});

export const samples = (): Samples => ({
  'coil scarf': scarf(1, 0),
  'coil scarf kicked': scarf(1, 0.12),
  'coil tassels': tassels(),
  'coil rail': podRail(3, 1.5),
  'coil pods on rail': podOnRail(2, 0x5d7480),
  'coil frost door': frostDoor(9),
  'coil ice floe': iceFloe(1.2, 3),
  'coil frozen mop': frozenMop(),
});
