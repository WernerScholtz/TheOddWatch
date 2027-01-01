import { M, TINT } from '../stage/matter';
import { type V3, Model, arc, roundRect } from '../stage/model';
import { FONT, blot, lines, paper, tape, text } from '../stage/prints';
import type { Samples } from './library';
import { board, carcass, chrome, clamp, craft, css, dice, drape, hang, knob, leafOf, mix, once, panelDoor, pick, pillow, pull, shade, sways, timber, wrapLabel } from './homeKit';

/**
 * Kitchens, everything in their cupboards, and tables laid for dinner. Worktops are 0.92 m high, tables 0.75.
 * Small things stand on y = 0; put them on a table with `{ y: 0.75 }`.
 */

const steel = M.steel(0x9ba0a0, { wear: 0.25 });
const iron = M.cast(0x232527, { rough: 0.55, wear: 0.2 });
const brass = M.polished(TINT.brass, { rough: 0.35, wear: 0.4 });
const TOP = 0x6b5236;

// ------------------------------------------------------------------ units

/**
 * One kitchen unit, 0.6 m deep and 0.92 high with its worktop. `kind`: doors, drawers, open shelves, or a sink with
 * a tap. Stand them side by side, or take `kitchenette`.
 */
export const kitchenUnit = craft((m, w: number, kind: 'doors' | 'drawers' | 'shelves' | 'sink', color: number, top: number = TOP, seed: number = 1) => {
  const c = timber(color, { wear: 0.4 });
  const d = 0.58;
  carcass(m, w, 0.78, d - 0.02, c, { at: [0, 0.1, -0.01], shelves: kind === 'shelves' ? [0.38] : [] });
  m.box(w, 0.1, d - 0.08, M.paint(TINT.charcoal), { at: [0, 0, -0.04], bevel: 0 });
  if (kind === 'sink') {
    // Worktop cut round the bowl
    const bw = Math.min(0.5, w - 0.12);
    m.plate(roundRect(w, 0.62, 0.012, 1), 0.04, M.wood(top, { wear: 0.6 }), { at: [0, 0.88, 0], rot: [-90, 0, 0], bevel: 0.006, holes: [roundRect(bw, 0.38, 0.05, 3)] });
    m.add(sinkBowl(bw, 0.38), { at: [0, 0.915, 0] });
    m.add(tap(), { at: [0, 0.92, -0.235] });
  } else m.plate(roundRect(w, 0.62, 0.012, 1), 0.04, M.wood(top, { wear: 0.6 }), { at: [0, 0.88, 0], rot: [-90, 0, 0], bevel: 0.006 });
  const z = d / 2 - 0.018;
  if (kind === 'doors' || kind === 'sink') {
    const n = w > 0.65 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const dw = w / n - 0.006;
      m.add(panelDoor(dw, 0.76, c, { frame: 0.055 }), { at: [-w / 2 + (i * w) / n + 0.003, 0.11, z] });
      pull(m, [-w / 2 + (i * w) / n + (i === 0 && n === 2 ? dw - 0.03 : 0.035), 0.78, z + 0.022], 0.09, brass, true, 0.004);
    }
  }
  if (kind === 'drawers') {
    for (const [y, h] of [[0.11, 0.28], [0.396, 0.24], [0.642, 0.225]]) {
      board(m, w - 0.008, h, 0.022, c, { at: [0, y, z + 0.011], bevel: 0.006 });
      pull(m, [0, y + h * 0.66, z + 0.022], Math.min(0.16, w * 0.4), brass);
    }
  }
  if (kind === 'shelves') {
    const r = dice(seed);
    m.add(plateStack(7, 0xb9b4a4), { at: [-w * 0.2, 0.505, 0.05] });
    m.add(pot(0.1, 0.12, 0x8a3a2c), { at: [w * 0.2, 0.505, 0.02], rot: [0, 40, 0] });
    m.add(pot(0.12, 0.17, 0x9ba0a0), { at: [-w * 0.18, 0.125, 0.0], rot: [0, -20, 0] });
    for (let i = 0; i < 3; i++) m.add(jar(pick(r, JAR_FILL)), { at: [w * 0.12 + i * 0.09, 0.125, 0.09 - i * 0.02] });
    hang(m, w - 0.03, 0.72, M.cloth(0x8a5a4a), { at: [0, 0.87, z + 0.012], pleats: w * 13, depth: 0.012, seed, gather: 0.3 });
  }
  m.solid(w, 0.92, 0.6);
});

const sinkBowl = craft((m, w: number, d: number) => {
  const e = M.gloss(0xb6b3a8, { rough: 0.25, wear: 0.3 });
  const rim = roundRect(w + 0.03, d + 0.03, 0.06, 3);
  m.tube(rim.map(([x, z]): V3 => [x, 0.004, z]), 0.012, e, { closed: true, segments: 36, sides: 6 });
  const ring = roundRect(1, 1, 0.16, 3);
  m.surface(ring.length, 4, (u, v) => {
    const [x, z] = ring[Math.round(u * ring.length) % ring.length];
    // Walls go down, then the floor runs to the drain
    const k = v < 0.7 ? 1 - v * 0.16 : mix(0.88, 0.06, (v - 0.7) / 0.3);
    return [x * w * k, v < 0.7 ? -(v / 0.7) * 0.16 : -0.16 - (v - 0.7) * 0.03, z * d * k];
  }, e, { closeU: true, leaf: true });
  m.cyl(0.028, 0.004, steel, { at: [0, -0.171, 0] }).cyl(0.018, 0.005, M.rubber(0x141414), { at: [0, -0.1705, 0] });
});

/** Mixer tap with two cross handles, 0.26 m high, spout to +Z */
export const tap = craft((m) => {
  const c = chrome();
  m.box(0.2, 0.03, 0.045, c, { bevel: 0.012 });
  m.tube([[0, 0.02, 0], [0, 0.24, 0], [0, 0.26, 0.09], [0, 0.18, 0.15]], 0.011, c, { corner: 0.07 });
  m.cyl(0.014, 0.02, c, { at: [0, 0.165, 0.156] });
  for (const s of [-1, 1]) {
    m.cyl(0.014, 0.05, c, { at: [s * 0.075, 0.02, 0] });
    for (const a of [20, 110]) m.box(0.062, 0.01, 0.011, c, { at: [s * 0.075, 0.07, 0], rot: [0, a, 0], bevel: 0.004 });
    m.cyl(0.008, 0.006, M.gloss(s < 0 ? 0x8c3a28 : 0x3f5a78), { at: [s * 0.075, 0.08, 0] });
  }
});

/** Cooker, 0.6 x 0.92 x 0.6 m: four rings, knobs, an oven door with a window. `on` lights the oven. */
export const cooker = craft((m, color: number, on: boolean = false) => {
  const c = M.gloss(color, { rough: 0.28, wear: 0.4 });
  const w = 0.6;
  m.box(w, 0.82, 0.56, c, { at: [0, 0.07, -0.01], bevel: 0.02 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.cyl(0.02, 0.07, steel, { at: [x * 0.25, 0, z * 0.22] });
  m.box(w + 0.01, 0.03, 0.59, c, { at: [0, 0.89, 0], bevel: 0.01 });
  m.box(w, 0.16, 0.025, c, { at: [0, 0.91, -0.28], bevel: 0.01 });
  for (const [x, z, r] of [[-0.15, 0.12, 0.09], [0.15, 0.12, 0.075], [-0.15, -0.13, 0.075], [0.15, -0.13, 0.09]]) {
    m.lathe([[0, 0], [r, 0], [r + 0.006, 0.006], [r, 0.012], [r * 0.3, 0.012], [r * 0.22, 0.007], [0, 0.007]], iron, { at: [x, 0.918, z], sides: 20 });
    for (const k of [0.55, 0.78]) m.lathe([[r * k - 0.003, 0.012], [r * k, 0.0145], [r * k + 0.003, 0.012]], M.cast(0x3a3c3e), { at: [x, 0.918, z], sides: 20 });
  }
  for (let i = 0; i < 5; i++) {
    const x = -0.21 + i * 0.105;
    m.cyl(0.021, 0.022, M.plastic(0x1f2022), { at: [x, 0.83, 0.268], rot: [90, 0, 0], bevel: 0.005 });
    m.box(0.005, 0.032, 0.012, M.plastic(0xb8b2a0), { at: [x, 0.814, 0.29], rot: [0, 0, i * 23 - 30], bevel: 0 });
  }
  // Door
  m.plate(roundRect(0.54, 0.46, 0.03), 0.03, c, { at: [0, 0.53, 0.268], bevel: 0.01, holes: [roundRect(0.36, 0.22, 0.03)] });
  m.box(0.4, 0.26, 0.006, on ? M.glow(0xff9a3c, 1.5) : M.gloss(0x0f0f10, { rough: 0.08 }), { at: [0, 0.4, 0.272], bevel: 0 });
  if (on) m.light([0, 0.5, 0.45], 0xff9a3c, 0.7, 2.5);
  for (let i = 0; i < 3; i++) m.tube([[-0.18, 0.44 + i * 0.05, 0.279], [0.18, 0.44 + i * 0.05, 0.279]], 0.0025, steel, { sides: 4 });
  m.tube([[-0.21, 0.71, 0.295], [-0.21, 0.71, 0.335], [0.21, 0.71, 0.335], [0.21, 0.71, 0.295]], 0.009, steel, { corner: 0.02 });
  m.box(0.54, 0.14, 0.02, c, { at: [0, 0.1, 0.27], bevel: 0.008 });
  pull(m, [0, 0.18, 0.28], 0.2, steel);
  m.solid(w, 0.92, 0.6);
});

/** Hood for over the cooker, 0.6 wide, bottom at y = 0, back at z = 0; pipe goes up `pipe` metres. Gives light. */
export const extractorHood = craft((m, color: number, pipe: number = 0.6, lit: boolean = true) => {
  const c = M.paint(color, { wear: 0.4 });
  const a = 0.3;
  const p = 0.09;
  // Four sloping sides under a straight skirt
  const rows: Array<[number, number, number]> = [[0, a, 0.24], [0.07, a, 0.24], [0.28, p, p], [0.28 + pipe, p, p]];
  for (let i = 0; i < 3; i++) {
    const [y0, x0, z0] = rows[i];
    const [y1, x1, z1] = rows[i + 1];
    const q = (s: number, t: number, y: number, x: number, z: number): V3 => [s * x, y, 0.24 + t * z];
    for (const [sa, ta, sb, tb] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) {
      m.surface(1, 1, (u, v) => {
        const y = v ? y1 : y0;
        const x = v ? x1 : x0;
        const z = v ? z1 : z0;
        const pa = q(sa, ta, y, x, z);
        const pb = q(sb, tb, y, x, z);
        return [mix(pa[0], pb[0], u), y, mix(pa[2], pb[2], u)];
      }, c, { leaf: true, size: [0.6, 0.3] });
    }
  }
  m.box(a * 2 + 0.02, 0.022, 0.5, steel, { at: [0, -0.004, 0.245], bevel: 0.006 });
  m.box(a * 1.7, 0.004, 0.4, M.steel(0x5a5e5e), { at: [0, -0.008, 0.245], bevel: 0 });
  if (lit) {
    m.box(0.16, 0.006, 0.07, M.glow(0xffdba6, 2.6), { at: [0, -0.013, 0.38], bevel: 0 });
    m.light([0, -0.15, 0.36], 0xffd39a, 1.3, 3.5, [0, -1, 0]);
  }
  for (let i = 0; i < 3; i++) m.cyl(0.008, 0.006, M.plastic(0x1c1d1f), { at: [0.17 + i * 0.03, 0.035, 0.48], rot: [90, 0, 0], bevel: 0 });
});

// ------------------------------------------------------------------ fridge

const FRIDGE_NOTES: Array<[string, string, string]> = [
  ['Milk (powder)\nEggs (powder)\nButter (powder)\nPowder', '#cfc39f', FONT.hand],
  ['Whose is the cheese? It has started to hum.', '#c7b56a', FONT.marker],
  ['Not mine. L.', '#b7bfb2', FONT.hand],
];
const fridgeNote = (i: number) =>
  once(`fridge-note-${i}`, 96, 96, (g, w, h, rnd) => {
    const [t, c, f] = FRIDGE_NOTES[i];
    paper(g, w, h, rnd, c, 0.4);
    lines(g, t, 7, 22, w - 12, 15, '#2a2a38', { font: f, leading: 1.25 });
  });

/** Round-shouldered fridge, 0.66 x 1.6 x 0.66 m. `notes` covers it with lists, magnets and a drawing; `open` lights the inside. */
export const fridge = craft((m, color: number, notes: boolean = true, open: boolean = false) => {
  const c = M.gloss(color, { rough: 0.24, wear: 0.4 });
  const w = 0.64;
  const h = 1.52;
  const shape = roundRect(w, h, 0.09, 5);
  for (const x of [-1, 1]) m.box(0.05, 0.08, 0.5, M.paint(TINT.charcoal), { at: [x * 0.25, 0, -0.04] });
  if (!open) m.plate(shape, 0.52, c, { at: [0, 0.08 + h / 2, -0.33], bevel: 0.03 });
  else {
    m.plate(shape, 0.52, c, { at: [0, 0.08 + h / 2, -0.33], bevel: 0.02, holes: [roundRect(w - 0.12, h - 0.2, 0.05, 3)] });
    m.box(w - 0.06, h - 0.08, 0.05, c, { at: [0, 0.12, -0.31] });
    m.box(w - 0.1, h - 0.16, 0.014, M.gloss(0xb9bdb8, { glow: 0.35 }), { at: [0, 0.16, -0.267], bevel: 0 });
    for (const y of [0.5, 0.85, 1.18]) m.box(w - 0.13, 0.012, 0.42, M.glass(0xb9d0d0, 0.4), { at: [0, y, -0.06], bevel: 0.003 });
    m.box(0.1, 0.03, 0.05, M.glow(0xfff0d0, 2.6), { at: [0, 1.46, -0.1] });
    m.light([0, 1.2, 0.3], 0xf4ecd8, 1.1, 3.2, [0, -0.2, 1]);
    // What is left after two hundred years: jars, tins, and one thing with a warning
    const put: Array<[Model, number, number, number]> = [[jar(0x5a2a1c), -0.18, 0.86, 0], [jar(0x8a7a2c), -0.08, 0.86, 0.04], [chilliJar(), 0.12, 0.86, 0.02], [tin('peas'), -0.15, 0.51, 0], [tin('peaches'), -0.05, 0.51, 0.05], [bottle('milk'), 0.17, 0.51, 0], [foodTub(0x4f7470), 0.02, 1.19, 0.02], [bottle('beer'), 0.2, 1.19, -0.03]];
    for (const [q, x, y, z] of put) m.add(q, { at: [x, y, z] });
    m.box(w - 0.16, 0.18, 0.34, M.glass(0x9ab0a8, 0.4), { at: [0, 0.2, -0.06], bevel: 0.01 });
  }
  const door = new Model();
  door.plate(roundRect(w, h, 0.09, 5), 0.075, c, { at: [w / 2, 0.08 + h / 2, 0], bevel: 0.03 });
  door.plate(roundRect(w - 0.03, h - 0.03, 0.08, 5), 0.012, M.rubber(0x8d8a80), { at: [w / 2, 0.08 + h / 2, -0.012], bevel: 0.002 });
  door.tube([[w - 0.06, 0.95, 0.07], [w - 0.06, 0.97, 0.115], [w - 0.06, 1.25, 0.115], [w - 0.06, 1.27, 0.07]], 0.013, M.polished(0xb2b4b0, { rough: 0.2 }), { corner: 0.03 });
  door.box(0.17, 0.028, 0.008, M.polished(0xb2b4b0, { rough: 0.2 }), { at: [0.16, 1.42, 0.073], bevel: 0.003 });
  if (notes) {
    const z = 0.0765;
    const mags = [0x8c3a28, 0x3f5a78, 0xb0842c, 0x4f6a44];
    const pin = (x: number, y: number, k: number) => door.cyl(0.013, 0.008, M.gloss(mags[k % 4]), { at: [x, y, z + 0.002], rot: [90, 0, 0], bevel: 0.003, sides: 10 });
    [[0.17, 1.2, -4, 0], [0.32, 1.02, 5, 1], [0.35, 0.9, -7, 2]].forEach(([x, y, roll, i]) => {
      leafOf(door, fridgeNote(i), i === 2 ? 0.1 : 0.13, { at: [x, y, z + i * 0.0012], rot: [0, 0, roll] });
      pin(x, y + 0.055, i);
    });
    leafOf(door, kidFridge(), 0.2, { at: [0.17, 0.93, z], rot: [0, 0, 3] });
    pin(0.09, 0.99, 3);
    pin(0.25, 1.0, 1);
    // Letter magnets, as far up as Pim could reach
    'pim was here'.split('').forEach((ch, i) => {
      if (ch === ' ') return;
      door.print(magnetLetter(ch), 0.032, 0.04, { at: [0.1 + (i % 7) * 0.036 + (i > 6 ? 0.02 : 0), 0.74 - Math.floor(i / 7) * 0.05 + Math.sin(i * 4) * 0.004, z + 0.001], rot: [0, 0, Math.sin(i * 7) * 14] });
    });
  }
  if (open) m.add(door, { at: [-w / 2, 0, 0.21], rot: [0, -104, 0] });
  else m.add(door, { at: [-w / 2, 0, 0.205] });
  m.solid(w, 1.6, 0.62, [0, 0, -0.04]);
});

const magnetLetter = (ch: string) =>
  once(`magnet-${ch}`, 24, 30, (g, w) => {
    const c = ['#b0432f', '#3c62a0', '#c29a2a', '#4a7a48'][ch.charCodeAt(0) % 4];
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.strokeStyle = c;
    g.font = '900 26px Arial, sans-serif';
    g.textAlign = 'center';
    g.strokeText(ch.toUpperCase(), w / 2, 25);
    g.fillStyle = '#ffffff30';
    g.fillText(ch.toUpperCase(), w / 2, 25);
  });
const kidFridge = () =>
  once('fridge-drawing', 150, 110, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#d6cfb8', 0.3);
    g.lineCap = 'round';
    const wob = (pts: number[][], c: string, lw: number) => {
      g.strokeStyle = c;
      g.lineWidth = lw;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x + rnd() * 2, y + rnd() * 2) : g.moveTo(x, y)));
      g.stroke();
    };
    for (let i = 0; i < 14; i++) wob([[52, 30 + i * 3.4], [96, 31 + i * 3.4]], '#c79a22', 3);
    wob([[52, 28], [97, 29], [98, 76], [51, 77], [52, 28]], '#5a4310', 2.4);
    wob([[64, 42], [64, 46]], '#222', 4);
    wob([[84, 42], [84, 46]], '#222', 4);
    wob([[62, 58], [70, 64], [80, 64], [87, 57]], '#222', 2.4);
    wob([[74, 28], [74, 16]], '#5a4310', 2.4);
    wob([[52, 50], [28, 40]], '#5a4310', 3);
    wob([[98, 50], [122, 36]], '#5a4310', 3);
    wob([[122, 12], [122, 84]], '#7a4a22', 3);
    for (let i = 0; i < 5; i++) wob([[122, 82], [113 + i * 5, 98]], '#3c62a0', 2.4);
    wob([[60, 78], [60, 92], [52, 92]], '#5a4310', 3);
    wob([[88, 78], [88, 92], [96, 92]], '#5a4310', 3);
    text(g, 'MOP', 8, 100, 20, '#a03a2a', { font: FONT.marker, weight: 400, tilt: -4 });
  });

// ------------------------------------------------------------------ pans and pots

/** Enamelled pot with a lid and two ears; `r` and `h` in metres */
export const pot = craft((m, r: number, h: number, color: number, lid: boolean = true) => {
  const c = color === 0x9ba0a0 ? M.steel(color, { rough: 0.28 }) : M.gloss(color, { wear: 0.4 });
  m.lathe([[0, 0], [r - 0.01, 0], [r, 0.012], [r, h], [r + 0.006, h + 0.004], [r - 0.004, h + 0.004], [r - 0.005, 0.02], [0, 0.014]], c, { sides: 22 });
  for (const s of [-1, 1]) m.tube([[s * (r - 0.004), h * 0.8, -0.03], [s * (r + 0.032), h * 0.8, -0.022], [s * (r + 0.032), h * 0.8, 0.022], [s * (r - 0.004), h * 0.8, 0.03]], 0.0055, c, { corner: 0.015 });
  if (!lid) return;
  m.lathe([[r + 0.003, h + 0.002], [r + 0.004, h + 0.01], [r * 0.7, h + 0.024], [0, h + 0.034]], c, { sides: 22 });
  m.lathe([[0.008, 0], [0.007, 0.012], [0.018, 0.018], [0.018, 0.026], [0, 0.03]], M.plastic(0x1f2022), { at: [0, h + 0.032, 0] });
});

/** Frying pan or saucepan with a long handle to +Z; `h` 0.045 for a frying pan, 0.1 for a saucepan */
export const pan = craft((m, r: number, h: number, metal: 'iron' | 'copper' | 'steel' = 'iron') => {
  const c = { iron, copper: chrome(TINT.copper, 0.3), steel }[metal];
  m.lathe([[0, 0], [r * 0.84, 0], [r, h], [r - 0.004, h + 0.002], [r * 0.83, 0.006], [0, 0.006]], c, { sides: 24 });
  const z = r * 0.97;
  m.tube([[0, h * 0.75, z - 0.01], [0, h + 0.012, z + 0.05], [0, h + 0.03, z + 0.19]], 0.008, metal === 'copper' ? brass : c, { r2: 0.011 });
  m.lathe([[0.006, -0.002], [0.012, 0], [0.006, 0.002]], c, { at: [0, h + 0.031, z + 0.197], sides: 10 });
});

/** Rail with pans, a colander and ladles on hooks; `w` long, rail at y = 0, wall at z = 0 */
export const panRail = craft((m, w: number, seed: number = 1) => {
  const r = dice(seed);
  m.tube([[-w / 2, 0, 0.05], [w / 2, 0, 0.05]], 0.009, brass);
  for (const s of [-1, 1]) m.tube([[s * (w / 2 - 0.05), 0, 0.05], [s * (w / 2 - 0.05), 0.01, 0.002]], 0.006, brass).cyl(0.02, 0.006, brass, { at: [s * (w / 2 - 0.05), 0.01, 0], rot: [90, 0, 0] });
  let x = -w / 2 + 0.16;
  while (x < w / 2 - 0.1) {
    const k = r();
    m.tube([[x, 0.012, 0.05], [x + 0.004, 0.0, 0.062], [x, -0.03, 0.06], [x, -0.045, 0.068], [x, -0.035, 0.078]], 0.0025, steel, { sides: 4 });
    const size = 0.08 + r() * 0.05;
    if (k < 0.62) {
      // Pan by the hole in its handle, bottom to the wall
      m.add(pan(Math.round(size * 100) / 100, k < 0.3 ? 0.04 : 0.09, pick(r, ['iron', 'copper', 'steel'] as const)), { at: [x, -0.24 - size, 0.02], rot: [-90, 0, (r() - 0.5) * 8], scale: [1, 1, -1] });
      x += size * 2 + 0.05;
    } else {
      m.tube([[x, -0.04, 0.066], [x, -0.24, 0.056]], 0.004, steel);
      m.lathe([[0, 0], [0.028, 0.008], [0.04, 0.03], [0.038, 0.03], [0.026, 0.011], [0, 0.004]], steel, { at: [x, -0.27, 0.05], rot: [30, 0, 0], sides: 12 });
      x += 0.12;
    }
  }
});

/** Kettle for the hob, 0.24 m, with a bird on the spout */
export const kettle = craft((m, color: number) => {
  const c = M.gloss(color, { rough: 0.16, wear: 0.4 });
  m.lathe([[0, 0], [0.09, 0], [0.1, 0.008], [0.103, 0.03], [0.09, 0.09], [0.055, 0.13], [0.046, 0.136], [0.05, 0.14], [0.03, 0.152], [0, 0.156]], c, { sides: 24 });
  m.ball(0.013, M.plastic(0x1c1d1f), { at: [0, 0.166, 0] });
  m.tube([[0, 0.05, 0.085], [0, 0.085, 0.135], [0, 0.135, 0.155]], 0.021, c, { r2: 0.011 });
  m.ball(0.013, M.gloss(0x8c3a28), { at: [0, 0.148, 0.156], scale: [0.8, 0.9, 1.4] }).cyl(0.004, 0.014, M.gloss(TINT.amber), { at: [0, 0.15, 0.17], rot: [90, 0, 0], r2: 0.0005 });
  m.tube([[0, 0.12, 0.062], [0, 0.2, 0.05], [0, 0.225, 0], [0, 0.2, -0.05], [0, 0.12, -0.062]], 0.006, steel);
  m.tube([[0, 0.218, 0.03], [0, 0.225, 0], [0, 0.218, -0.03]], 0.012, M.plastic(0x1c1d1f));
});

/** Two-slot toaster with a cloth cable */
export const toaster = craft((m, color: number = 0xa2a6a4) => {
  const c = chrome(color);
  m.plate(roundRect(0.26, 0.17, 0.05, 5), 0.15, c, { at: [0, 0.1, -0.075], bevel: 0.02 });
  for (const z of [-0.032, 0.032]) m.box(0.17, 0.006, 0.022, M.plastic(0x101112), { at: [0, 0.182, z], bevel: 0 });
  m.box(0.02, 0.012, 0.04, M.plastic(0x1c1d1f), { at: [0.14, 0.11, 0] }).cyl(0.013, 0.012, M.plastic(0x1c1d1f), { at: [0.128, 0.045, 0.03], rot: [0, 0, -90] });
  m.box(0.22, 0.016, 0.12, M.plastic(0x1c1d1f));
  m.tube([[-0.12, 0.03, -0.04], [-0.18, 0.005, -0.06], [-0.2, 0.005, -0.16]], 0.004, M.cloth(0x5a4a34));
});

/** Moka pot for two small coffees */
export const mokaPot = craft((m) => {
  const c = chrome(0xa8acaa, 0.3);
  m.lathe([[0, 0], [0.05, 0], [0.052, 0.006], [0.04, 0.075], [0.042, 0.082], [0.036, 0.086], [0.038, 0.09], [0.055, 0.17], [0.05, 0.174], [0.02, 0.19], [0, 0.192]], c, { sides: 8, crease: 10 });
  m.ball(0.01, M.plastic(0x1c1d1f), { at: [0, 0.2, 0] });
  m.tube([[0.045, 0.16, 0], [0.095, 0.158, 0], [0.085, 0.09, 0]], 0.0075, M.plastic(0x1c1d1f), { corner: 0.02 });
  m.plate([[-0.012, 0], [0.012, 0], [0, 0.022]], 0.03, c, { at: [-0.05, 0.152, 0], rot: [0, -90, 0] });
});

// ------------------------------------------------------------------ plates, glasses, cutlery

/** Plate with a coloured rim; `r` 0.13 dinner, 0.09 side */
export const plate = craft((m, r: number = 0.13, color: number = 0xb9b4a4, rim: number = -1) => {
  m.lathe([[r * 0.55, 0], [r, 0.018], [r * 0.96, 0.021], [r * 0.62, 0.009], [0, 0.007]], M.ceramic(color), { sides: 18 });
  if (rim >= 0) m.lathe([[r * 0.93, 0.0206], [r * 0.87, 0.0188]], M.ceramic(rim), { sides: 18 });
});

/** Stack of `n` plates that nobody squared up */
export const plateStack = craft((m, n: number, color: number = 0xb9b4a4, r: number = 0.12) => {
  for (let i = 0; i < n; i++) {
    const x = Math.sin(i * 2.7) * 0.003;
    m.lathe([[r * 0.72, 0.006], [r, 0.016], [r * 0.95, 0.018], ...(i === n - 1 ? [[r * 0.6, 0.008], [0, 0.006]] as Array<[number, number]> : [])], M.ceramic(i % 4 === 2 ? shade(color, 0.86) : color), { at: [x, i * 0.0085, x], sides: 16 });
  }
});

/** Bowl, 0.15 m across; `food`: a colour fills it */
export const bowl = craft((m, color: number, food: number = -1) => {
  m.lathe([[0, 0], [0.034, 0], [0.036, 0.008], [0.062, 0.026], [0.076, 0.06], [0.072, 0.061], [0.058, 0.03], [0, 0.012]], M.ceramic(color), { sides: 20 });
  if (food >= 0) m.lathe([[0.067, 0.046], [0.03, 0.052], [0, 0.054]], M.soil(food), { sides: 14 });
});

export type GlassKind = 'tumbler' | 'wine' | 'beer' | 'shot';
/** Drinking glass; `fill` a colour for what is left in it */
export const glass = craft((m, kind: GlassKind = 'tumbler', fill: number = -1) => {
  const g = M.glass(0xb4ccd0, 0.3);
  if (kind === 'wine') {
    m.lathe([[0, 0.001], [0.034, 0.001], [0.005, 0.008], [0.004, 0.085], [0.012, 0.094], [0.034, 0.118], [0.036, 0.145], [0.03, 0.185], [0.027, 0.185], [0.033, 0.145], [0.03, 0.12], [0.009, 0.097], [0, 0.096]], g, { sides: 11 });
    if (fill >= 0) m.lathe([[0.01, 0.095], [0.031, 0.118], [0.033, 0.136], [0, 0.136]], M.gloss(fill), { sides: 11 });
    return;
  }
  const [r, h] = { tumbler: [0.036, 0.1], beer: [0.042, 0.15], shot: [0.02, 0.05], wine: [0, 0] }[kind];
  m.lathe([[0, 0.002], [r * 0.82, 0.002], [r, h], [r * 0.94, h], [r * 0.79, 0.012], [0, 0.012]], g, { sides: 11 });
  if (fill >= 0) m.lathe([[r * 0.78, 0.01], [r * 0.87, h * 0.55], [0, h * 0.55]], M.gloss(fill), { sides: 11 });
});

/** Knife, fork or spoon, 0.2 m long, handle towards +Z */
export const cutlery = craft((m, kind: 'knife' | 'fork' | 'spoon') => {
  const c = chrome(0xb0b2ae, 0.25);
  m.plate([[-0.0035, 0], [-0.0085, -0.09], [-0.006, -0.103], [0, -0.108], [0.006, -0.103], [0.0085, -0.09], [0.0035, 0]], 0.0035, c, { rot: [-90, 0, 0], bevel: 0 });
  if (kind === 'knife') m.plate([[-0.004, 0], [0.006, 0], [0.009, 0.05], [0.007, 0.095], [-0.002, 0.106], [-0.005, 0.09]], 0.002, c, { rot: [-90, 0, 0], bevel: 0 });
  else if (kind === 'spoon') m.lathe([[0, 0], [0.017, 0.004], [0.02, 0.008], [0.016, 0.006], [0, 0.002]], c, { at: [0, 0, -0.03], scale: [1, 1, 1.5], sides: 9 }).tube([[0, 0.002, 0], [0, 0.007, -0.006]], 0.004, c);
  else {
    m.plate([[-0.004, 0], [0.004, 0], [0.012, 0.025], [0.012, 0.045], [-0.012, 0.045], [-0.012, 0.025]], 0.002, c, { rot: [-90, 0, 0], bevel: 0 });
    for (let i = 0; i < 4; i++) m.box(0.003, 0.002, 0.045, c, { at: [-0.0105 + i * 0.007, 0.001, -0.064], bevel: 0 });
  }
});

/** Jar of wooden spoons, a whisk and a spatula */
export const utensilJar = craft((m, color: number) => {
  m.lathe([[0, 0], [0.05, 0], [0.056, 0.01], [0.058, 0.14], [0.052, 0.15], [0.05, 0.02], [0, 0.015]], M.ceramic(color), { sides: 18 });
  const w = M.wood(0x9a7244);
  const at: Array<[number, number, number]> = [[-0.02, 0.01, 12], [0.015, 0.02, -9], [0.02, -0.02, -16], [-0.015, -0.02, 6]];
  at.forEach(([x, z, roll], i) => {
    const s = new Model();
    if (i < 2) s.tube([[0, 0, 0], [0, 0.24, 0]], 0.005, w).ball(0.024, w, { at: [0, 0.265, 0], scale: [1, 1.3, 0.35] });
    else if (i === 2) s.tube([[0, 0, 0], [0, 0.2, 0]], 0.005, w).box(0.05, 0.07, 0.005, w, { at: [0, 0.2, 0] });
    else {
      s.tube([[0, 0, 0], [0, 0.18, 0]], 0.006, steel);
      for (let k = 0; k < 4; k++) s.tube([[0, 0.18, 0], [Math.cos(k * 0.785) * 0.028, 0.23, Math.sin(k * 0.785) * 0.028], [0, 0.29, 0], [-Math.cos(k * 0.785) * 0.028, 0.23, -Math.sin(k * 0.785) * 0.028], [0, 0.18, 0]], 0.0012, steel, { sides: 3 });
    }
    m.add(s, { at: [x, 0.02, z], rot: [0, i * 70, roll] });
  });
});

/** Wire rack of drying dishes, 0.42 m wide */
export const dishRack = craft((m, seed: number = 1) => {
  const c = M.steel(0x8d9292);
  for (const y of [0.03, 0.11]) m.tube(roundRect(y > 0.1 ? 0.44 : 0.4, y > 0.1 ? 0.3 : 0.27, 0.03, 2).map(([x, z]): V3 => [x, y, z]), 0.003, c, { closed: true, sides: 4, segments: 24 });
  for (let i = 0; i < 12; i += 2) for (const s of [-1, 1]) m.tube([[-0.19 + i * 0.035, 0.03, s * 0.01], [-0.19 + i * 0.035, 0.03, s * 0.135], [-0.2 + i * 0.0365, 0.11, s * 0.15]], 0.0022, c, { sides: 3, corner: 0 });
  const r = dice(seed);
  for (let i = 0; i < 5; i++) if (r() < 0.85) m.add(plate(0.115, pick(r, [0xb9b4a4, 0xb9b4a4, 0x8a9aa0])), { at: [-0.17 + i * 0.04, 0.15, 0], rot: [0, 0, 80] });
  m.lathe([[0.034, 0], [0.038, 0.01], [0.04, 0.09], [0.036, 0.09], [0.034, 0.012], [0, 0.012]], M.ceramic(0x8a4a34), { at: [0.1, 0.125, 0.05], rot: [180, 0, 0] });
  m.add(glass('tumbler'), { at: [0.16, 0.13, -0.04], rot: [180, 0, 0] });
  m.box(0.46, 0.012, 0.32, M.plastic(0x6f7f7c), { bevel: 0.005 });
});

// ------------------------------------------------------------------ food that keeps

const TINS: Record<string, [string, string, string]> = {
  peas: ['#4f6a3c', 'Peas', 'mostly'],
  peaches: ['#b87a34', 'Peaches', 'in memory of juice'],
  beans: ['#8a3c2a', 'Beans', 'again'],
  soup: ['#a34a34', 'Soup', 'brown'],
  custard: ['#b89a3c', 'Custard', 'load-bearing'],
  fish: ['#3c5a74', 'Fish', 'probably'],
};
export type TinKind = 'peas' | 'peaches' | 'beans' | 'soup' | 'custard' | 'fish';

const tinLabel = (k: string) =>
  once(`tin-${k}`, 100, 90, (g, w, h, rnd) => {
    const [c, name, small] = TINS[k];
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d3c8a6';
    g.fillRect(0, 7, w, 3);
    g.fillRect(0, h - 10, w, 3);
    g.beginPath();
    g.ellipse(w / 2, h / 2, 46, 27, 0, 0, 7);
    g.fill();
    text(g, name, w / 2, 47, 24, css(shade(parseInt(c.slice(1), 16), 0.6)), { align: 'center', font: FONT.serif, maxW: 82 });
    text(g, small, w / 2, 62, 14, '#3a3020', { align: 'center', font: FONT.serif, weight: 400, maxW: 74 });
    for (let i = 0; i < 12; i++) blot(g, rnd() * w, rnd() * h, 3 + rnd() * 5, '#3a2a14', rnd, { alpha: 0.08 });
  });

/** Tin of food, 0.11 m high, label to +Z: peas, peaches, beans, soup, custard, fish */
export const tin = craft((m, kind: TinKind = 'beans') => {
  const [r, h] = kind === 'fish' ? [0.045, 0.05] : [0.0385, 0.11];
  m.lathe([[0, 0.003], [r - 0.004, 0.003], [r - 0.002, 0], [r, 0.003], [r - 0.001, 0.007], [r - 0.001, h - 0.007], [r, h - 0.003], [r - 0.002, h], [r - 0.004, h - 0.003], [0, h - 0.003]], M.steel(0xa9aba6, { wear: 0.35 }), { sides: 16 });
  m.lathe([[r + 0.0004, 0.01], [r + 0.0004, h - 0.01]], M.paper(parseInt(TINS[kind][0].slice(1), 16)), { sides: 16 });
  wrapLabel(m, tinLabel(kind), r * 2.4, h - 0.022, h / 2, r);
});

/** Pyramid of tins, `n` in the bottom row */
export const tinStack = craft((m, kind: TinKind, n: number = 4) => {
  for (let row = 0; row < n; row++) for (let i = 0; i < n - row; i++) m.add(tin(kind), { at: [(i - (n - row - 1) / 2) * 0.081, row * 0.111, 0], rot: [0, m.random() * 24 - 12, 0] });
});

const NOODLES = [['#a8431f', 'Hot', 'You were warned'], ['#3f6a5a', 'Prawn', 'flavour of prawn'], ['#8a6a24', 'Beef', 'style']];
const noodleLabel = (i: number) =>
  once(`noodles-${i}`, 130, 100, (g, w, h) => {
    const [c, a, b] = NOODLES[i];
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d8b45a';
    g.lineWidth = 4;
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, 66 + k * 4 + Math.sin(x * 0.11 + k * 1.3) * 5);
      g.stroke();
    }
    g.fillStyle = '#d8cda8';
    g.fillRect(0, 12, w, 40);
    text(g, 'Noodles', w / 2, 32, 24, '#26201a', { align: 'center', maxW: 110 });
    text(g, `${a}: ${b.toLowerCase()}`, w / 2, 47, 14, '#7a2a1a', { align: 'center', font: FONT.body, weight: 400, maxW: 120 });
  });

/** Packet of instant noodles, 0.13 m, lying flat. `flavour` 0 to 2. */
export const noodlePack = craft((m, flavour: number = 0) => {
  const c = M.plastic(parseInt(NOODLES[flavour % 3][0].slice(1), 16), { rough: 0.25 });
  pillow(m, 0.14, 0.036, 0.11, c, { square: 3.4, cells: 6, wrinkle: 0.003 });
  m.print(noodleLabel(flavour % 3), 0.088, 0.068, { at: [0, 0.0368, 0], rot: [-90, 0, 0] });
});

/** Box of dry food standing up, 0.2 x 0.3 m: 'rice', 'oats', 'tea', 'powder' */
export const foodBox = craft((m, kind: 'rice' | 'oats' | 'tea' | 'powder' = 'oats') => {
  const [w, h, d, c] = { rice: [0.15, 0.2, 0.07, 0x7a8f94], oats: [0.18, 0.26, 0.07, 0xa07a3c], tea: [0.13, 0.12, 0.08, 0x4a5c40], powder: [0.17, 0.24, 0.08, 0x8a8f8a] }[kind];
  m.box(w, h, d, M.paper(c, { rough: 0.7 }), { bevel: 0.002 });
  m.print(boxLabel(kind), w * 0.98, h * 0.98, { at: [0, h / 2, d / 2 + 0.0012] });
});
const boxLabel = (kind: string) =>
  once(`foodbox-${kind}`, 120, 160, (g, w, h) => {
    const [c, a, b] = ({ rice: ['#7a8f94', 'Rice', 'Every grain counted'], oats: ['#a07a3c', 'Oats', 'Now with some oats'], tea: ['#4a5c40', 'Tea', 'Ration: 2 bags\nMorale: 3 bags'], powder: ['#8a8f8a', 'Powder', 'Tastes of whatever\nyou miss most'] } as Record<string, string[]>)[kind];
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d5caaa';
    g.beginPath();
    g.arc(w / 2, h * 0.36, 40, 0, 7);
    g.fill();
    text(g, a, w / 2, h * 0.36 + 9, 32, '#2a241a', { align: 'center', font: FONT.serif, maxW: 74 });
    lines(g, b, w / 2, h * 0.74, w - 14, 15, '#e0d8bd', { align: 'center', font: FONT.serif });
    g.strokeStyle = '#d5caaa';
    g.lineWidth = 2;
    g.strokeRect(5, 5, w - 10, h - 10);
  });

export const JAR_FILL = [0x5a2a1c, 0x8a7a2c, 0x7a4a1c, 0xa59878, 0x3a2a20, 0x5a6a3a, 0x9a5a2a];
/** Preserving jar with a clip lid, 0.13 m; `fill` a colour (see JAR_FILL), -1 for empty */
export const jar = craft((m, fill: number, h: number = 0.13) => {
  const r = 0.042;
  if (fill >= 0) m.lathe([[0, 0.006], [r - 0.005, 0.006], [r - 0.005, h * 0.68], [0, h * 0.7]], M.soil(fill), { sides: 14 });
  m.lathe([[0, 0], [r - 0.004, 0], [r, 0.006], [r, h * 0.78], [r - 0.008, h * 0.86], [r - 0.008, h * 0.9]], M.glass(0xb0c8c4, 0.24), { sides: 16 });
  m.lathe([[r - 0.012, h * 0.87], [r - 0.003, h * 0.88], [r - 0.003, h * 0.9]], M.rubber(0x8a4a30), { sides: 16 });
  m.lathe([[r - 0.004, h * 0.9], [r - 0.002, h * 0.92], [r - 0.006, h * 0.97], [0, h]], M.glass(0xb0c8c4, 0.4), { sides: 16 });
  m.tube([[r - 0.004, h * 0.93, 0.02], [r + 0.012, h * 0.8, 0.012], [r + 0.012, h * 0.8, -0.012], [r - 0.004, h * 0.93, -0.02]], 0.0018, steel, { sides: 3 });
});

/** Row of jars on a shelf edge, `n` long, no two the same */
export const jarRow = craft((m, n: number, seed: number = 1) => {
  const r = dice(seed);
  for (let i = 0; i < n; i++) m.add(jar(r() > 0.12 ? pick(r, JAR_FILL) : -1, 0.11 + Math.floor(r() * 3) * 0.03), { at: [(i - (n - 1) / 2) * 0.098, 0, (r() - 0.5) * 0.02], rot: [0, r() * 90 - 45, 0] });
});

const chilliPrint = () =>
  once('chilli-label', 170, 120, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#cbbd92', 0.6);
    g.fillStyle = '#8f2f1e';
    g.beginPath();
    g.moveTo(118, 14);
    g.bezierCurveTo(158, 26, 152, 66, 112, 78);
    g.bezierCurveTo(134, 56, 130, 34, 114, 26);
    g.fill();
    g.fillStyle = '#4a5c34';
    g.fillRect(110, 9, 9, 13);
    text(g, 'Lou’s chilli', 9, 32, 26, '#7a2416', { font: FONT.marker, weight: 400, maxW: 100 });
    lines(g, 'Sign for it.\nTell someone\nwhere you are.', 9, 54, 104, 16, '#2c2418', { font: FONT.hand });
    text(g, 'Batch 31', 110, 108, 14, '#5a4a30', { font: FONT.hand, weight: 400 });
  });

/** Lou's chilli: a big jar with a skull-red filling, a label, and wax round the lid */
export const chilliJar = craft((m) => {
  m.lathe([[0, 0.006], [0.05, 0.006], [0.05, 0.12], [0, 0.125]], M.soil(0x6a1c10), { sides: 16 });
  m.lathe([[0, 0], [0.052, 0], [0.056, 0.008], [0.056, 0.125], [0.045, 0.142], [0.045, 0.15]], M.glass(0xb8c0a8, 0.24), { sides: 18 });
  m.lathe([[0.049, 0.14], [0.052, 0.143], [0.051, 0.162], [0.046, 0.168], [0, 0.169]], M.steel(0x8f8a78), { sides: 18 });
  m.lathe([[0.053, 0.139], [0.054, 0.15], [0.049, 0.158]], M.gloss(0x7a1e14), { sides: 18 });
  for (const a of [0.4, 1.9, 3.1, 4.6]) m.ball(0.006, M.gloss(0x7a1e14), { at: [Math.sin(a) * 0.053, 0.128, Math.cos(a) * 0.053], scale: [1, 2.4, 0.7], sides: 6 });
  wrapLabel(m, chilliPrint(), 0.1, 0.07, 0.066, 0.056);
});

const chilliList = () =>
  once('chilli-ledger', 190, 250, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#cfc6a8', 0.5);
    text(g, 'Chilli: sign here', 12, 28, 20, '#3a2418', { font: FONT.marker, weight: 400 });
    const rows = [['Mags', '1 spoon', 'fine'], ['Eddo', '1 spoon', 'cannot hear'], ['Dray', '2 spoons', 'on duty!'], ['Oona', '3 spoons', 'more'], ['Tomas', '0.25', 'as weighed'], ['Mags', '1 spoon', 'not fine'], ['Bashir', 'refused', 'knows'], ['Mr Crane', '1 spoon', 'cried a bit']];
    rows.forEach(([a, b, c], i) => {
      const y = 54 + i * 24;
      g.fillStyle = 'rgba(60,70,110,0.35)';
      g.fillRect(8, y + 5, w - 16, 1);
      text(g, a, 12, y, 15, '#27304a', { font: FONT.hand, weight: 400, maxW: 58 });
      text(g, b, 76, y, 15, '#27304a', { font: FONT.hand, weight: 400, maxW: 54 });
      text(g, c, 134, y, 15, i === 5 ? '#8a2a1c' : '#27304a', { font: FONT.hand, weight: 400, maxW: 52 });
    });
    blot(g, 140, 226, 13, '#8a2412', rnd, { alpha: 0.5, drops: 4 });
  });
/** The list you sign before you get any chilli, on a string with a pencil. Hangs, top at y = 0. */
export const chilliLedger = craft((m) => {
  leafOf(m, chilliList(), 0.21, { at: [0, -0.15, 0.004] });
  m.tube([[-0.06, -0.015, 0.006], [0, 0.03, 0.004], [0.06, -0.015, 0.006]], 0.0016, M.cloth(0xa0906a), { sides: 3, corner: 0 });
  m.tube([[0.1, -0.03, 0.006], [0.13, -0.14, 0.01], [0.12, -0.2, 0.012]], 0.0014, M.cloth(0xa0906a), { sides: 3 });
  m.cyl(0.004, 0.1, M.wood(0xa8842c), { at: [0.12, -0.3, 0.012], rot: [0, 0, 6], sides: 6 });
});

const BOTTLES: Record<string, [number, number, number, string]> = {
  wine: [0.037, 0.3, 0x2c4030, 'Red, year 3\nBrave'],
  beer: [0.03, 0.22, 0x5a3618, 'Deck 9 brown\nIt settles'],
  milk: [0.036, 0.2, 0xb4b8b4, 'Milk\n(remembered)'],
  sauce: [0.026, 0.18, 0x6a1c10, 'Sauce\nBrown kind'],
  oil: [0.034, 0.28, 0x8a7a24, 'Oil\nCooking, NOT hinges'],
  spirit: [0.042, 0.24, 0x9ab0b0, 'Engine room gin\nKeep from flame'],
};
export type BottleKind = 'wine' | 'beer' | 'milk' | 'sauce' | 'oil' | 'spirit';
const bottleLabel = (k: string) =>
  once(`bottle-${k}`, 104, 80, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#cfc5a4', 0.5);
    const [a, b] = BOTTLES[k][3].split('\n');
    text(g, a, w / 2, 32, 20, '#4a2a1c', { align: 'center', font: FONT.serif, maxW: 94 });
    text(g, b, w / 2, 56, 16, '#3a3428', { align: 'center', font: FONT.hand, weight: 400, maxW: 96 });
    g.strokeStyle = '#6a4a30';
    g.strokeRect(3, 3, w - 6, h - 6);
  });
/** Bottle with a label: wine, beer, milk, sauce, oil, spirit. `level` 0..1 = how full. */
export const bottle = craft((m, kind: BottleKind = 'beer', level: number = 0.6) => {
  const [r, h, c] = BOTTLES[kind];
  const neck = kind === 'milk' ? r * 0.62 : r * 0.36;
  m.lathe([[0, 0.004], [r * 0.86, 0], [r, 0.008], [r, h * 0.58], [r * 0.9, h * 0.66], [neck, h * 0.78], [neck, h * 0.95], [neck * 1.2, h * 0.96], [neck * 1.2, h], [neck * 0.7, h]], M.glass(c, kind === 'milk' ? 0.4 : 0.55), { sides: 14 });
  if (level > 0) m.lathe([[0, 0.006], [r * 0.9, 0.008], [r * 0.9, h * 0.58 * level], [0, h * 0.58 * level]], M.gloss(kind === 'milk' ? 0xb8b6aa : shade(c, 0.6)), { sides: 12 });
  if (kind !== 'milk') m.cyl(neck * 0.95, 0.018, kind === 'wine' ? M.wood(0x9a7a50) : steel, { at: [0, h - 0.004, 0] });
  wrapLabel(m, bottleLabel(kind), r * 2.2, r * 1.7, h * 0.32, r);
});

/** Plastic tub with a lid */
export const foodTub = craft((m, color: number) => {
  m.box(0.16, 0.07, 0.11, M.glass(0xb8c4c0, 0.45), { bevel: 0.012 }).box(0.14, 0.04, 0.09, M.soil(0x6a4a2a), { at: [0, 0.006, 0] }).box(0.17, 0.014, 0.12, M.plastic(color), { at: [0, 0.066, 0], bevel: 0.005 });
});

/** Bowl of wax fruit. Somebody tried one: there is a bite out of the apple. */
export const fruitBowl = craft((m, color: number = 0x5f7a82) => {
  m.lathe([[0, 0], [0.06, 0], [0.065, 0.01], [0.12, 0.04], [0.16, 0.08], [0.153, 0.081], [0.11, 0.046], [0, 0.018]], M.ceramic(color), { sides: 24 });
  const fruit = (x: number, y: number, z: number, r: number, c: number, sq = 0.92) => {
    m.ball(r, M.gloss(c, { rough: 0.4 }), { at: [x, y, z], scale: [1, sq, 1], sides: 12 });
    m.cyl(0.0018, 0.014, M.wood(0x4a3018), { at: [x, y + r * sq * 0.92, z], rot: [10, 0, 14], bevel: 0, sides: 4 });
  };
  fruit(-0.05, 0.075, 0.03, 0.04, 0x8a2a1c);
  fruit(0.045, 0.075, 0.045, 0.038, 0x6a7a2c);
  fruit(0.0, 0.078, -0.055, 0.041, 0xb0702a);
  fruit(0.005, 0.125, 0.0, 0.037, 0x8a2a1c);
  // The bite
  for (const [x, y] of [[0.018, 0.139], [0.03, 0.128], [0.019, 0.121]]) m.ball(0.0105, M.paper(0x94835a), { at: [x, y, 0.0255], sides: 7 });
  for (let i = 0; i < 3; i++) m.tube([[-0.09 + i * 0.02, 0.09, -0.05 + i * 0.02], [-0.03 + i * 0.02, 0.135 + i * 0.006, -0.055 + i * 0.026], [0.05 + i * 0.012, 0.125, -0.045 + i * 0.028]], 0.014, M.gloss(0xb0922c, { rough: 0.45 }), { r2: 0.009, sides: 6 });
});

/** Loaf on a board with a knife in it; ceramic, as it turns out */
export const breadBoard = craft((m) => {
  m.plate(roundRect(0.36, 0.22, 0.03), 0.02, M.wood(0x8a6238, { wear: 0.8 }), { rot: [-90, 0, 0], bevel: 0.005 });
  m.surface(14, 22, (u, v) => {
    const a = u * 6.283;
    const t = (v - 0.5) * 2;
    const k = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 4)), 0.4) + 0.001;
    return [-0.04 - t * 0.11, 0.022 + Math.max(0, 0.045 + Math.cos(a) * 0.05 * k + (Math.cos(a) > 0.5 ? -0.007 * Math.pow(Math.max(0, Math.cos(t * 9.4)), 12) * k : 0)), -Math.sin(a) * 0.055 * k];
  }, M.stone(0x8a5a2c, { rough: 0.7 }), { closeU: true });
  for (let i = 0; i < 2; i++) m.box(0.014, 0.085, 0.1, M.paper(0xb09a68), { at: [0.1 + i * 0.03, 0.02, 0], rot: [0, 0, -66 - i * 8], bevel: 0.004 });
  m.box(0.19, 0.002, 0.028, steel, { at: [-0.03, 0.021, 0.082], rot: [0, 6, 0], bevel: 0.0005 }).box(0.1, 0.014, 0.022, M.wood(0x2c1c12), { at: [0.113, 0.021, 0.067], rot: [0, 6, 0], bevel: 0.004 });
});

/** Rack of spice tins, labelled in type and in alphabetical order. For the wall: bottom at y = 0. */
export const spiceRack = craft((m, w: number = 0.5) => {
  const c = M.wood(0x6a4426);
  const n = Math.floor((w - 0.04) / 0.052);
  for (const y of [0, 0.15]) {
    board(m, w, 0.012, 0.06, c, { at: [0, y, 0.035] });
    board(m, w, 0.02, 0.008, c, { at: [0, y + 0.03, 0.062] });
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.045 + i * 0.052;
      const tone = [0x8a5a2a, 0x7a2a1a, 0x5a5a2a, 0xa07a2a, 0x4a3018][(i * 3 + (y ? 2 : 0)) % 5];
      m.cyl(0.02, 0.07, M.glass(0xb4c4c0, 0.35), { at: [x, y + 0.012, 0.035], bevel: 0, sides: 8 });
      m.cyl(0.0185, 0.042, M.soil(tone), { at: [x, y + 0.013, 0.035], bevel: 0, sides: 8 });
      m.cyl(0.021, 0.018, M.steel(0x9a9d9a), { at: [x, y + 0.08, 0.035], bevel: 0, sides: 8 });
    }
  }
  for (const s of [-1, 1]) board(m, 0.012, 0.27, 0.07, c, { at: [s * (w / 2), 0, 0.035] });
  board(m, w, 0.27, 0.006, c, { at: [0, 0, 0.003] });
});

// ------------------------------------------------------------------ cloths and small things

const TOWEL: Record<string, [string, string]> = { check: ['#b8b2a2', '#8a3a2c'], stripe: ['#b8b2a2', '#3f5a78'], waffle: ['#a8a48e', '#6a7a5a'] };
const towelPrint = (k: string) =>
  once(`teatowel-${k}`, 96, 140, (g, w, h) => {
    const [a, b] = TOWEL[k];
    g.fillStyle = a;
    g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    if (k === 'check') {
      g.globalAlpha = 0.55;
      for (let x = 0; x < w; x += 24) g.fillRect(x, 0, 12, h);
      for (let y = 0; y < h; y += 24) g.fillRect(0, y, w, 12);
    } else if (k === 'stripe') for (const y of [8, 16, 20, h - 26, h - 18, h - 14]) g.fillRect(0, y, w, y % 8 === 0 ? 5 : 2);
    else for (let y = 6; y < h; y += 10) for (let x = 6; x < w; x += 10) g.fillRect(x, y, 6, 6), (g.globalAlpha = 0.5);
    g.globalAlpha = 1;
  });

/** Tea towel over a rail or oven handle, or bunched on a hook (`hook`). Top at y = 0. */
export const teaTowel = craft((m, pattern: 'check' | 'stripe' | 'waffle' = 'check', hook: boolean = false) => {
  const c = M.cloth(parseInt(TOWEL[pattern][0].slice(1), 16));
  sways(m, (y) => clamp(-y * 0.12), () => {
    if (hook) {
      m.surface(16, 8, (u, v) => {
        const d = 1 - v;
        const a = (u - 0.5) * 2;
        const w = 0.02 + Math.pow(d, 0.7) * 0.11;
        return [a * w, -d * 0.44 + Math.abs(a) * 0.05 * d - Math.abs(a) * 0.0, 0.03 + Math.sin(a * 8) * 0.018 * Math.sqrt(d) + 0.01 * d];
      }, c, { leaf: true, size: [0.4, 0.45] });
      for (const s of [-0.5, 0.45]) m.surface(2, 8, (u, v) => { const d = 1 - v; const a = s + (u - 0.5) * 0.14; const w = 0.02 + Math.pow(d, 0.7) * 0.11; return [a * w, -d * 0.44 + Math.abs(a) * 0.05 * d, 0.032 + Math.sin(a * 8) * 0.018 * Math.sqrt(d) + 0.01 * d]; }, M.cloth(parseInt(TOWEL[pattern][1].slice(1), 16)), { leaf: true });
      return;
    }
    drape(m, c, { w: 0.4, d: 0.022, top: 0.004, drop: [0, 0, 0.3, 0.36], round: 0.011, ripple: 0, cell: 0.05 });
    m.print(towelPrint(pattern), 0.396, 0.365, { at: [0, -0.187, 0.024], rot: [-3.4, 0, 0] });
  });
});

/** Quilted oven glove on its loop */
export const ovenGlove = craft((m, color: number) => {
  const c = M.cloth(color);
  const out: Array<[number, number]> = [[-0.07, -0.3], ...arc(0, -0.29, 0.07, 180, 360, 8), [0.07, -0.2], [0.1, -0.215], [0.125, -0.19], [0.115, -0.16], [0.07, -0.115], [0.072, -0.02], [-0.072, -0.02]];
  m.plate(out, 0.03, c, { at: [0, 0, 0.005], bevel: 0.013 });
  m.box(0.15, 0.035, 0.034, M.cloth(0xa9a290), { at: [0, -0.045, 0.02], bevel: 0.01 });
  m.tube([[-0.01, -0.02, 0.02], [0, 0.012, 0.02], [0.012, -0.02, 0.02]], 0.003, M.cloth(0xa9a290), { sides: 4 });
});

/** Pedal bin, 0.6 m */
export const pedalBin = craft((m, color: number) => {
  m.lathe([[0, 0], [0.15, 0], [0.155, 0.03], [0.15, 0.035], [0.15, 0.52], [0.155, 0.53]], M.paint(color, { wear: 0.6 }), { sides: 22 });
  m.lathe([[0.158, 0.53], [0.158, 0.545], [0.12, 0.585], [0, 0.6]], M.steel(0x9a9d9c), { sides: 22 });
  m.box(0.07, 0.014, 0.07, M.rubber(0x1a1b1c), { at: [0, 0.02, 0.18] });
  m.solid(0.3, 0.6, 0.3);
});

// ------------------------------------------------------------------ whole kitchens

/**
 * Whole small kitchen against a wall, 2.4 m wide: sink, cooker, drawers, wall cupboards, hood, tiles, a pan rail
 * and the washing up. `state` tidy = everything put away, used = somebody was cooking. Back at z = -0.3.
 */
export const kitchenette = craft((m, color: number, tiles: number = 0x9aa79c, state: 'tidy' | 'used' = 'used', seed: number = 1) => {
  const z = 0;
  m.add(kitchenUnit(0.8, 'sink', color), { at: [-0.8, 0, z] });
  m.add(cooker(0xb6b1a0, false), { at: [-0.1, 0, z] });
  m.add(kitchenUnit(0.5, 'drawers', color), { at: [0.45, 0, z] });
  m.add(kitchenUnit(0.5, 'shelves', color, TOP, seed), { at: [0.95, 0, z] });
  // Tiles behind, every tenth a little off
  const back = z - 0.292;
  const tw = 0.15;
  const r = dice(seed);
  m.box(2.4, 0.62, 0.012, M.stone(0x6f6c62), { at: [0, 0.92, back - 0.002], bevel: 0 });
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) if (r() > 0.02) m.box(tw - 0.006, tw - 0.006, 0.01, M.ceramic(shade(tiles, r() > 0.9 ? 0.8 : 0.95 + r() * 0.1)), { at: [-1.125 + i * tw, 0.932 + j * tw, back + 0.006], bevel: 0 });
  // Wall cupboards on both sides of the hood
  const c = timber(color, { wear: 0.4 });
  for (const [x, w] of [[-0.82, 0.76], [0.72, 0.96]]) {
    carcass(m, w, 0.62, 0.32, c, { at: [x, 1.56, back + 0.166], shelves: [0.3] });
    const open = x > 0;
    for (let i = 0; i < 2; i++) {
      const dw = w / 2 - 0.004;
      const door = panelDoor(dw, 0.61, c, { frame: 0.055, glass: x > 0 ? M.glass(0xb8c8c4, 0.24) : undefined });
      knob(door, [dw - 0.03, 0.08, 0.022], brass, 0.011);
      const swing = open && i === 1 && state === 'used' ? 96 : 0;
      if (i === 0) m.add(door, { at: [x - w / 2 + 0.002, 1.565, back + 0.325] });
      else m.add(door, { at: [x + w / 2 - 0.002, 1.565, back + 0.325], rot: [0, swing, 0], scale: [-1, 1, 1] });
    }
    if (x > 0) {
      for (const [k, px, py] of [[0, -0.32, 1.585], [1, -0.05, 1.585], [2, 0.25, 1.585]]) m.add(k === 0 ? plateStack(8, 0xa8b0ae) : k === 1 ? plateStack(5, 0xb9b4a4, 0.09) : bowl(0x8a5a3a), { at: [x + px, py, back + 0.17] });
      for (let i = 0; i < 7; i++) m.add(i % 3 === 1 ? glass('wine') : glass('tumbler'), { at: [x - 0.38 + i * 0.12, 1.882, back + 0.17] });
    }
  }
  m.add(extractorHood(0x8d9488, 0.32), { at: [-0.1, 1.62, back] });
  m.add(panRail(0.9, seed + 2), { at: [0.72, 1.5, back + 0.012] });
  m.add(spiceRack(0.42), { at: [-0.82, 1.18, back + 0.012] });
  m.add(utensilJar(0x4f6a72), { at: [0.3, 0.92, -0.17] });
  m.add(kettle(0x8a3a2c), { at: [0.05, 0.93, -0.13], rot: [0, -50, 0] });
  m.add(dishRack(seed), { at: [-1.02 + 0.03, 0.92, 0.08], rot: [0, 90, 0], scale: 0.82 });
  m.add(teaTowel('check'), { at: [-0.1, 0.725, 0.336], scale: [0.75, 0.9, 1] });
  if (state === 'used') {
    m.add(pot(0.1, 0.12, 0x8a3a2c, false), { at: [-0.25, 0.93, 0.12], rot: [0, 25, 0] });
    m.tube([[-0.29, 1.03, 0.15], [-0.18, 1.1, 0.03]], 0.005, M.wood(0x9a7244));
    m.add(breadBoard(), { at: [0.52, 0.92, 0.08], rot: [0, -8, 0], scale: 0.9 });
    m.add(jar(0x8a7a2c), { at: [0.78, 0.92, -0.12] });
    m.add(chilliJar(), { at: [0.93, 0.92, -0.1], rot: [0, -12, 0] });
    m.add(bowl(0x7f8f94, 0x7a4a1c), { at: [1.02, 0.92, 0.1] });
    m.add(foodBox('oats'), { at: [1.1, 0.92, -0.14], rot: [0, -14, 0] });
  } else m.add(fruitBowl(), { at: [0.9, 0.92, 0.02] });
  m.box(0.09, 0.02, 0.06, M.plastic(0xa8842c), { at: [-0.52, 0.92, -0.2] });
});

// ------------------------------------------------------------------ the long table

/** Everybody who stayed awake, for name cards, mugs, lists and doors */
export const THE_SIXTY_FOUR = ['Ruth', 'Tomas', 'Oona', 'Bashir', 'Inge', 'Lou', 'Mags', 'Eddo', 'Ilse', 'Dray', 'Pim', 'Mr Crane', 'Anneke', 'Bo', 'Celeste', 'Dmitri', 'Esra', 'Farid', 'Greta', 'Hugo', 'Ines', 'Jonah', 'Kaya', 'Leif', 'Marta', 'Nils', 'Odile', 'Paolo', 'Quinn', 'Rosa', 'Samir', 'Thea', 'Ulla', 'Viktor', 'Wren', 'Xiu', 'Yusuf', 'Zelda', 'Abel', 'Birgit', 'Cosmo', 'Dilys', 'Emeka', 'Fern', 'Gus', 'Hana', 'Ivo', 'Juno', 'Kofi', 'Lena', 'Milo', 'Nadia', 'Otto', 'Petra', 'Rafael', 'Signe', 'Teo', 'Uma', 'Vera', 'Walt', 'Yara', 'Zoran', 'Astrid', 'Benno'] as const;

const cardPrint = (name: string) =>
  once(`card-${name}`, 72, 34, (g, w, h) => {
    g.fillStyle = '#cdc4a8';
    g.fillRect(0, 0, w, h);
    // Patch letters them himself every year
    text(g, name.toUpperCase(), w / 2, 24, 19, '#2b2a30', { font: FONT.marker, weight: 400, align: 'center', maxW: w - 8, tilt: ((name.length * 7) % 5) - 2 });
  });
/** Folded name card, lettered by Patch, name to +Z */
export const nameCard = craft((m, name: string) => {
  for (const s of [-1, 1]) m.box(0.085, 0.043, 0.0008, M.paper(0xc4bba0), { at: [0, 0, s * 0.0125], rot: [-s * 17, 0, 0], bevel: 0 });
  m.print(cardPrint(name), 0.083, 0.0395, { at: [0, 0.0205, 0.0075], rot: [-17, 0, 0] });
});

/** Napkin folded into a fan, a bishop's hat or a plain triangle (`fold` 0 to 2) */
export const napkin = craft((m, color: number, fold: number = 0) => {
  const c = M.paper(color);
  if (fold === 0) {
    m.surface(12, 3, (u, v) => {
      const a = (u - 0.5) * 2.5;
      const r = 0.016 + v * 0.085;
      return [Math.sin(a) * r, 0.004 + Math.cos(a) * r, (Math.round(u * 12) % 2 ? 1 : -1) * (0.004 + v * 0.009)];
    }, c, { leaf: true });
    m.box(0.04, 0.012, 0.03, c, { bevel: 0.004 });
  } else if (fold === 1) {
    m.surface(16, 4, (u, v) => {
      const a = u * 6.283;
      const peak = 0.055 + 0.05 * Math.pow(Math.abs(Math.cos(a)), 3);
      return [Math.sin(a) * 0.038 * (1 - v * 0.15), v * peak, Math.cos(a) * 0.03 * (1 - v * 0.55)];
    }, c, { closeU: true, leaf: true });
  } else {
    for (let i = 0; i < 3; i++) m.plate([[-0.085 + i * 0.006, -0.04], [0.085 - i * 0.006, -0.04], [0, 0.045 - i * 0.004]], 0.003, i % 2 ? M.paper(shade(color, 0.85)) : c, { at: [0, i * 0.003, 0], rot: [-90, 0, 0], bevel: 0.001 });
  }
});

/** One place at the table: plate, side plate, cutlery, glass, napkin and a name card. Edge of the table at z = +0.24, guest sits at +Z. */
export const placeSetting = craft((m, name: string = '', napkinColor: number = 0x7a3a34, seed: number = 1) => {
  const r = dice(seed);
  const slip = () => (r() - 0.5) * 0.008;
  m.add(plate(0.13, 0xb4afa0, 0x4f6a7c), { at: [slip(), 0, slip()] });
  m.lathe([[0.088, 0.016], [0.085, 0.018], [0.056, 0.007], [0, 0.006]], M.ceramic(0xb4afa0), { at: [slip(), 0.0125, slip()], sides: 16 });
  m.add(napkin(napkinColor, seed % 3), { at: [0, 0.0225, 0.005], rot: [0, slip() * 900, 0] });
  m.add(cutlery('fork'), { at: [-0.165, 0, 0.0], rot: [0, slip() * 400, 0] });
  m.add(cutlery('knife'), { at: [0.165, 0, 0.0], rot: [0, slip() * 400, 0] });
  m.add(cutlery('spoon'), { at: [0.19, 0, 0.005], rot: [0, slip() * 400, 0] });
  m.add(glass('wine'), { at: [0.15, 0, -0.16] });
  m.add(glass('tumbler'), { at: [0.22, 0, -0.12] });
  if (name) m.add(nameCard(name), { at: [-0.02 + slip(), 0, -0.175], rot: [0, slip() * 700, 0] });
});

const TABLE_W = 1.15;
/**
 * Three metres of the long table laid for sixty-four: cloth, eight places with names, candles. Put sections end to
 * end along X with `index` 0 to 7; `end` -1 or 1 closes the cloth at the left or right end, 0 is a middle piece.
 * `state` laid, or 'after' = the party is over. Chairs are separate: `woodChair` every 0.75 m at z = +-0.85.
 */
export const longTable = craft((m, index: number, end: -1 | 0 | 1 = 0, state: 'laid' | 'bare' | 'after' = 'laid') => {
  const l = 3;
  const y = 0.735;
  const wood = M.wood(0x5f4226);
  for (const x of [-0.95, 0.95]) {
    for (const s of [-1, 1]) board(m, 0.07, 0.78, 0.05, wood, { at: [x, 0, s * 0.34], rot: [-s * 22, 0, 0] });
    board(m, 0.06, 0.06, 0.72, wood, { at: [x, 0.66, 0] });
    board(m, 0.05, 0.05, 0.36, wood, { at: [x, 0.3, 0] });
  }
  board(m, l - 0.8, 0.05, 0.05, wood, { at: [0, 0.31, 0] });
  board(m, l, 0.03, TABLE_W - 0.02, wood, { at: [0, y - 0.03, 0] });
  if (state === 'bare') {
    for (const z of [-0.38, -0.19, 0, 0.19, 0.38]) board(m, l, 0.008, 0.18, M.wood(shade(0x6f4e2c, 1 + Math.sin(z * 9) * 0.1), { wear: 0.8 }), { at: [0, y - 0.004, z] });
    m.solid(l, 0.75, TABLE_W);
    return;
  }
  const linen = M.cloth(0xaea998);
  drape(m, linen, { w: l + 0.004, d: TABLE_W, top: y + 0.006, drop: [end < 0 ? 0.24 : 0, end > 0 ? 0.24 : 0, 0.26, 0.26], round: 0.025, ripple: 0.035, cell: 0.085, seed: 7 + end });
  // Runner down the middle, so that the sections read as one table
  m.box(l, 0.003, 0.24, M.cloth(0x6a3a30), { at: [0, y + 0.006, 0], bevel: 0 });
  for (const s of [-1, 1]) m.box(l, 0.0036, 0.012, M.cloth(0xa8884a), { at: [0, y + 0.006, s * 0.108], bevel: 0 });
  const r = dice(index + 1);
  const top = y + 0.0075;
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const x = -l / 2 + 0.375 + Math.floor(i / 2) * 0.75;
    const name = THE_SIXTY_FOUR[(index * 8 + i) % 64];
    if (state === 'laid') m.add(placeSetting(name, 0x7a3a34, i + index), { at: [x, top, side * (TABLE_W / 2 - 0.2)], rot: [0, side > 0 ? 0 : 180, 0] });
    else {
      const q = new Model();
      q.add(plate(0.13, 0xb4afa0, 0x4f6a7c), { at: [(r() - 0.5) * 0.06, 0, 0] });
      for (let k = 0; k < 6; k++) q.ball(0.004 + r() * 0.004, M.soil(0x7a5a30), { at: [(r() - 0.5) * 0.16, 0.012, (r() - 0.5) * 0.14], sides: 5 });
      q.add(cutlery(r() > 0.5 ? 'fork' : 'spoon'), { at: [0.02, 0.02, 0.03], rot: [0, 60 + r() * 50, 0] });
      q.add(glass(r() > 0.5 ? 'wine' : 'tumbler', r() > 0.6 ? 0x4a1016 : -1), { at: [0.15 + r() * 0.06, 0, -0.12 - r() * 0.05] });
      pillow(q, 0.13, 0.05, 0.12, M.cloth(0x7a3a34), { at: [-0.18, 0, 0.02], wrinkle: 0.03, seed: i, cells: 7 });
      q.add(nameCard(name), { at: [-0.05, 0, -0.17], rot: [0, r() * 60 - 30, 0] });
      m.add(q, { at: [x, top, side * (TABLE_W / 2 - 0.2)], rot: [0, side > 0 ? 0 : 180, 0] });
    }
  }
  m.add(candlestick(state === 'laid' ? 0.2 : 0.07, state === 'laid', 3), { at: [0, top + 0.002, 0] });
  m.add(waterJug(), { at: [-0.72, top + 0.002, 0.01], rot: [0, 60, 0] });
  m.add(index % 2 ? saltAndPepper() : paperFlowers(index), { at: [0.74, top + 0.002, 0] });
  m.solid(l, 0.75, TABLE_W);
});

/** Glass water jug */
export const waterJug = craft((m) => {
  m.lathe([[0, 0.004], [0.05, 0], [0.056, 0.01], [0.06, 0.09], [0.042, 0.17], [0.046, 0.21]], M.glass(0xb0c8cc, 0.3), { sides: 18 });
  m.lathe([[0, 0.008], [0.05, 0.009], [0.055, 0.09], [0, 0.092]], M.glass(0x8ab0bc, 0.45), { sides: 16 });
  m.tube([[0.05, 0.18, 0], [0.095, 0.17, 0], [0.09, 0.08, 0], [0.058, 0.06, 0]], 0.006, M.glass(0xb0c8cc, 0.5));
});

/** Salt and pepper in the shape of two small robots */
export const saltAndPepper = craft((m) => {
  for (const s of [-1, 1]) {
    const c = M.ceramic(s < 0 ? 0xb8b4a6 : 0x2a2b2d);
    m.box(0.036, 0.034, 0.03, c, { at: [s * 0.035, 0.006, 0], bevel: 0.008 }).box(0.03, 0.026, 0.028, c, { at: [s * 0.035, 0.043, 0], bevel: 0.008 });
    for (const q of [-1, 1]) m.ball(0.0026, M.gloss(s < 0 ? 0x1c1d1f : 0xb8b4a6), { at: [s * 0.035 + q * 0.007, 0.058, 0.0145], sides: 6 }).cyl(0.007, 0.008, c, { at: [s * 0.035 + q * 0.01, 0, 0], sides: 6 });
  }
});

/** Paper flowers in a jam jar, 0.24 m */
export const paperFlowers = craft((m, seed: number = 1) => {
  const r = dice(seed);
  m.lathe([[0, 0], [0.034, 0], [0.036, 0.008], [0.036, 0.08], [0.031, 0.09], [0.032, 0.1]], M.glass(0xb0c8c4, 0.34), { sides: 14 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + r();
    const q = 0.03 + r() * 0.045;
    const h = 0.15 + r() * 0.07;
    const p: V3 = [Math.sin(a) * q, h, Math.cos(a) * q];
    m.tube([[Math.sin(a) * -0.012, 0.006, Math.cos(a) * -0.012], [Math.sin(a) * 0.018, 0.1, Math.cos(a) * 0.018], p], 0.0018, M.plastic(0x4a5c34), { sides: 4, segments: 5 });
    const c = M.paper(pick(r, [0xa8432c, 0xb8923a, 0x9a6a80, 0x5f7f98, 0xb8b09a]));
    m.surface(10, 2, (u, v) => {
      const b = u * 6.283;
      const k = 0.004 + v * 0.024 * (Math.round(u * 10) % 2 ? 1.1 : 0.72);
      return [p[0] + Math.sin(b) * k, p[1] + v * 0.012, p[2] + Math.cos(b) * k];
    }, c, { closeU: true, leaf: true });
    m.ball(0.006, M.paper(0xb09a3c), { at: [p[0], p[1] + 0.004, p[2]], sides: 6 });
  }
});

/** Candles in a brass stick with `arms` 1 or 3; `h` what is left of the candle. Lit ones flicker. */
export const candlestick = craft((m, h: number = 0.18, lit: boolean = true, arms: number = 1) => {
  const base = arms > 1 ? 0.16 : 0.08;
  m.lathe([[0, 0], [0.055, 0], [0.057, 0.006], [0.03, 0.018], [0.01, 0.028], [0.009, base * 0.6], [0.016, base * 0.7], [0.009, base * 0.8], [0.009, base]], brass, { sides: 16 });
  const at: V3[] = arms > 1 ? [[0, base + 0.012, 0], [-0.1, base, 0], [0.1, base, 0]] : [[0, base, 0]];
  if (arms > 1) for (const s of [-1, 1]) m.tube([[0, base * 0.7, 0], [s * 0.05, base * 0.55, 0], [s * 0.1, base * 0.8, 0], [s * 0.1, base, 0]], 0.0055, brass);
  at.forEach(([x, y, z], i) => {
    const l = h * (1 - i * 0.12);
    m.lathe([[0.006, -0.01], [0.022, 0], [0.023, 0.004], [0.013, 0.006], [0.013, 0.02], [0.011, 0.02]], brass, { at: [x, y, z], sides: 12 });
    m.lathe([[0.0105, 0.005], [0.0105, l], [0.008, l + 0.003], [0.003, l], [0, l]], M.plastic(0xb8ae90, { rough: 0.5 }), { at: [x, y, z], sides: 9 });
    m.tube([[x + 0.0095, y + l, z + 0.003], [x + 0.0115, y + l * 0.7, z + 0.004]], 0.003, M.plastic(0xb8ae90, { rough: 0.5 }), { r2: 0.0045, sides: 5 });
    m.cyl(0.0012, 0.01, M.cloth(0x1a1512), { at: [x, y + l, z], sides: 4, bevel: 0 });
    if (lit) m.lathe([[0.0005, 0], [0.0052, 0.008], [0.0045, 0.018], [0.0005, 0.036]], M.glow(0xffa546, 5, 'flame'), { at: [x, y + l + 0.005, z], sides: 7, crease: 80 });
  });
  if (lit) m.light([0, base + h + 0.06, 0], 0xff9f4a, arms > 1 ? 1.1 : 0.7, arms > 1 ? 3.6 : 2.6);
});

/** Candle in a jam jar, for window sills and stairs */
export const candleJar = craft((m, lit: boolean = true) => {
  m.lathe([[0, 0], [0.034, 0], [0.036, 0.008], [0.036, 0.075], [0.032, 0.085]], M.glass(0xc0b490, 0.3), { sides: 14 });
  m.cyl(0.03, 0.028, M.plastic(0xb8ae90, { rough: 0.5 }), { at: [0, 0.006, 0] });
  if (!lit) return;
  m.lathe([[0.0005, 0], [0.0052, 0.008], [0.0045, 0.018], [0.0005, 0.034]], M.glow(0xffa546, 5, 'flame'), { at: [0, 0.036, 0], sides: 7, crease: 80 });
  m.light([0, 0.07, 0], 0xff9f4a, 0.6, 2.4);
});

const signTape = () =>
  once('patch-table-note', 190, 80, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#cbc2a4', 0.4);
    text(g, 'DINNER AT SEVEN.', w / 2, 32, 21, '#26262e', { font: FONT.marker, weight: 400, align: 'center', tilt: -1.5, maxW: 176 });
    text(g, 'ANY YEAR IS FINE.', w / 2, 60, 21, '#26262e', { font: FONT.marker, weight: 400, align: 'center', tilt: 1, maxW: 176 });
    tape(g, w / 2, 4, 50, 14, 3);
  });
/** Patch's note for the end of the long table: dinner at seven, any year is fine. Folded card, 0.2 m. */
export const dinnerNote = craft((m) => {
  for (const s of [-1, 1]) m.box(0.2, 0.09, 0.001, M.paper(0xc4bba0), { at: [0, 0, s * 0.025], rot: [-s * 16, 0, 0], bevel: 0 });
  m.print(signTape(), 0.197, 0.083, { at: [0, 0.043, 0.0145], rot: [-16, 0, 0] });
});

export const kitchenSamples = (): Samples => ({
  'unit doors': kitchenUnit(0.8, 'doors', 0x5f7268),
  'unit drawers': kitchenUnit(0.5, 'drawers', 0x5f7268),
  'unit shelves': kitchenUnit(0.8, 'shelves', 0x7a5a36),
  'unit sink': kitchenUnit(0.8, 'sink', 0x5f7268),
  cooker: cooker(0xb6b1a0, true),
  'extractor hood': extractorHood(0x8d9488),
  fridge: fridge(0x7f9a92),
  'fridge open': fridge(0x9a4a34, true, true),
  kitchenette: kitchenette(0x5f7268),
  'kitchenette tidy': kitchenette(0x7a5a36, 0x9a8a6a, 'tidy', 4),
  pot: pot(0.11, 0.14, 0x8a3a2c),
  'frying pan': pan(0.13, 0.04, 'iron'),
  saucepan: pan(0.09, 0.09, 'copper'),
  'pan rail': panRail(1.2, 3),
  kettle: kettle(0x8a3a2c),
  toaster: toaster(),
  'moka pot': mokaPot(),
  tap: tap(),
  plate: plate(0.13, 0xb9b4a4, 0x4f6a7c),
  'plate stack': plateStack(9),
  bowl: bowl(0x7f8f94, 0x7a4a1c),
  tumbler: glass('tumbler', 0x7a4a14),
  'wine glass': glass('wine', 0x4a1016),
  fork: cutlery('fork'),
  knife: cutlery('knife'),
  spoon: cutlery('spoon'),
  'utensil jar': utensilJar(0x4f6a72),
  'dish rack': dishRack(),
  'tin peaches': tin('peaches'),
  'tin fish': tin('fish'),
  'tin stack': tinStack('beans', 4),
  noodles: noodlePack(0),
  oats: foodBox('oats'),
  tea: foodBox('tea'),
  powder: foodBox('powder'),
  jar: jar(0x8a7a2c),
  'jar row': jarRow(6, 2),
  'chilli jar': chilliJar(),
  'chilli ledger': chilliLedger(),
  'bottle wine': bottle('wine'),
  'bottle beer': bottle('beer'),
  'bottle milk': bottle('milk'),
  'bottle spirit': bottle('spirit', 0.3),
  'food tub': foodTub(0x4f7470),
  'fruit bowl': fruitBowl(),
  'bread board': breadBoard(),
  'spice rack': spiceRack(),
  'tea towel': teaTowel('check'),
  'tea towel hook': teaTowel('stripe', true),
  'oven glove': ovenGlove(0x7a3a30),
  'pedal bin': pedalBin(0x5f7268),
  'name card': nameCard('Pim'),
  napkin: napkin(0x7a3a34, 0),
  'napkin hat': napkin(0x7a3a34, 1),
  'place setting': placeSetting('Oona'),
  'long table end': longTable(0, -1),
  'long table after': longTable(1, 1, 'after'),
  'water jug': waterJug(),
  'salt and pepper': saltAndPepper(),
  'paper flowers': paperFlowers(2),
  candlestick: candlestick(),
  candelabra: candlestick(0.14, true, 3),
  'candle jar': candleJar(),
  'dinner note': dinnerNote(),
});
