import * as THREE from 'three';
import { M, type Matter, TINT } from '../stage/matter';
import { Model, type V3, arc, prop, roundRect } from '../stage/model';
import { FONT, print, printsBy, scuff, text } from '../stage/prints';
import type { Samples } from './library';
import { type V2, WARD, brass, castor, cellPrint, crescent, frosted, hang, linen } from './medicalParts';
import { plushRabbit } from './sleeper';

/** What stands round the pods: cold plumbing and frost, signs, the queue, visitors, and what waits for people when they wake. */

const ICE = 0x8a9fab;
const ice = (over: Partial<Matter> = {}): Matter => M.stone(ICE, { rough: 0.55, wear: 0, ...over });

// ------------------------------------------------------------------ frost and ice

/** Frost on the deck, round, 384 px: lay it 1 to 3 m wide. Two patterns. */
export const floorFrost = printsBy((n: 0 | 1) =>
  print(`frost-floor-${n}`, 384, 384, (g, w, h, rnd) => {
    for (let i = 0; i < 60; i++) {
      const a = rnd() * 6.283;
      const d = Math.sqrt(rnd()) * w * 0.32;
      const [x, y] = [w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d];
      const r = 26 + rnd() * 48;
      const s = g.createRadialGradient(x, y, 0, x, y, r);
      s.addColorStop(0, `rgba(196,216,228,${0.03 + rnd() * 0.07})`);
      s.addColorStop(1, 'rgba(206,224,233,0)');
      g.fillStyle = s;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    needles(g, rnd, 150 + n * 40, () => {
      const a = rnd() * 6.283;
      const d = w * (0.1 + rnd() * 0.24);
      return [w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, a + (rnd() - 0.5) * 1.6, 14 + rnd() * 40];
    });
  })
);

/** Frost that grows from one corner of a pane, 256 px, bottom left */
export const glassFrost = print('frost-corner', 256, 256, (g, w, h, rnd) => {
  const s = g.createRadialGradient(0, h, 0, 0, h, w * 0.9);
  s.addColorStop(0, 'rgba(214,230,238,0.75)');
  s.addColorStop(0.5, 'rgba(214,230,238,0.22)');
  s.addColorStop(1, 'rgba(214,230,238,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
  needles(g, rnd, 90, () => {
    const a = -rnd() * 1.571;
    const d = rnd() * w * 0.55;
    return [Math.cos(a) * d, h + Math.sin(a) * d, a + (rnd() - 0.5) * 0.9, 20 + rnd() * 44];
  });
});

/** Frost that has run down a wall from a cold pipe, 512 x 192, hang it by its top edge */
export const wallFrost = print('frost-wall', 512, 192, (g, w, h, rnd) => {
  for (let i = 0; i < 120; i++) {
    const x = 24 + rnd() * (w - 48);
    const r = 14 + rnd() * 26;
    const y = r + rnd() * rnd() * h * 0.45;
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, 'rgba(210,227,235,0.3)');
    s.addColorStop(1, 'rgba(210,227,235,0)');
    g.fillStyle = s;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  needles(g, rnd, 110, () => [20 + rnd() * (w - 40), rnd() * 40, 1.571 + (rnd() - 0.5) * 0.9, 24 + rnd() * rnd() * 100]);
});

/** Ice needles with side shoots; `next` gives start, direction and length */
function needles(g: CanvasRenderingContext2D, rnd: () => number, n: number, next: () => [number, number, number, number]): void {
  g.strokeStyle = '#dfecf2';
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const [x, y, a, len] = next();
    const go = (px: number, py: number, dir: number, l: number, wide: number, alpha: number): void => {
      g.globalAlpha = alpha;
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + Math.cos(dir) * l, py + Math.sin(dir) * l);
      g.stroke();
    };
    go(x, y, a, len, 1.5, 0.45);
    for (let t = 0.2; t < 0.9; t += 5 / len) for (const s of [-1, 1]) if (rnd() < 0.7) go(x + Math.cos(a) * len * t, y + Math.sin(a) * len * t, a + s * (0.8 + rnd() * 0.4), len * (1 - t) * (0.2 + rnd() * 0.25), 1, 0.35);
  }
  g.globalAlpha = 1;
}

/** Row of icicles along X hanging from y = 0, `w` wide, the longest `len`; for beams, pipes and lintels */
export const icicles = prop((m, w: number, len: number, seed: number) => {
  let s = seed * 5417 + 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  const n = Math.round(w / 0.055);
  const glass = M.glass(0xa9c4d0, 0.62, { rough: 0.12, wear: 0 });
  m.surface(Math.round(w / 0.08), 4, (u, v) => {
    const a = v * Math.PI;
    const k = 0.016 + 0.012 * Math.sin(u * w * 31 + seed) * Math.sin(u * w * 13);
    return [(u - 0.5) * w, -Math.sin(a) * k * 1.5, 0.03 * Math.cos(a) * (1 + k * 10)];
  }, glass);
  for (let i = 0; i < n; i++) {
    const x = ((i + r()) / n - 0.5) * w;
    const swell = 0.45 + 0.55 * Math.sin(x * 4.1 + seed * 2);
    const l = len * (0.12 + Math.pow(r(), 2.4) * 0.88 * (0.4 + 0.6 * Math.abs(swell)));
    const k = 0.006 + l * 0.035;
    m.lathe([[0.0005, -l], [k * 0.35, -l * 0.7], [k * 0.75, -l * 0.35], [k * 1.3, -0.01], [k * 1.6, 0]], glass, { at: [x, 0.004, (r() - 0.5) * 0.03], sides: 6 });
  }
});

/** Frozen drift against the foot of a wall, `w` wide, `h` high, back at z = 0 */
export const iceDrift = prop((m, w: number, h: number, seed: number) => {
  m.surface(Math.round(w * 9), 9, (u, v) => {
    const env = Math.pow(Math.sin(u * Math.PI), 0.7) * (0.65 + 0.35 * Math.sin(u * 9 + seed) * Math.sin(u * 4.3 + seed * 2));
    const t = 1 - v;
    const y = h * env * Math.pow(1 - t, 1.7) + 0.012 * Math.sin(u * w * 19 + t * 11 + seed) * (1 - t) * env;
    return [(u - 0.5) * w, Math.max(0, y) - 0.004, t * (0.25 + h * 1.1) * env + 0.01 * Math.sin(u * w * 14)];
  }, ice({ rough: 0.7 }));
  const n = Math.round(w * 2.4);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const l = h * (0.3 + 0.5 * m.random()) * Math.sin(u * Math.PI);
    m.cyl(0.03 + l * 0.08, l, M.glass(0xa9c4d0, 0.6, { rough: 0.15, wear: 0 }), { at: [(u - 0.5) * w * 0.8, 0.01, 0.08 + m.random() * 0.12], r2: 0.004, sides: 6, rot: [m.random() * 30 - 5, 0, m.random() * 30 - 15], bevel: 0 });
  }
});

// ------------------------------------------------------------------ cold plumbing

/** Frosted pipe along X on wall clips, axis 0.2 m from the wall at y = 0. `r` its radius, icicles below if `cold` */
export const coldPipe = prop((m, len: number, r: number, cold: boolean) => {
  m.tube([[-len / 2, 0, 0.2], [len / 2, 0, 0.2]], r, cold ? ice({ rough: 0.85 }) : M.paint(0x6c7d85, { wear: 0.6 }), { sides: 14 });
  const n = Math.max(1, Math.round(len / 1.4));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * len;
    m.lathe([[r * 1.02, -0.045], [r * 1.14, -0.04], [r * 1.14, 0.04], [r * 1.02, 0.045]], M.steel(0x788286), { at: [x, 0, 0.2], rot: [0, 0, 90], sides: 14, crease: 60 });
    m.box(0.05, 0.05, 0.2 - r * 0.6, M.paint(TINT.iron), { at: [x, -0.025, (0.2 - r * 0.6) / 2] }).box(0.09, 0.16, 0.015, M.paint(TINT.iron), { at: [x, -0.08, 0.008] });
  }
  for (const s of [-1, 1]) flange(m, [(s * len) / 2 - s * 0.018, 0, 0.2], r, [0, 0, 90]);
  if (cold) m.add(icicles(len * 0.72, 0.22 + r * 2, Math.round(len * 7 + r * 100)), { at: [len * 0.05, -r + 0.008, 0.2] });
});

/** Bolted flange round a pipe */
function flange(m: Model, at: V3, r: number, rot: V3): void {
  const f = new Model();
  f.cyl(r * 1.55, 0.032, M.steel(0x7f898d), { at: [0, -0.016, 0], sides: 16, bevel: 0.005 });
  for (let i = 0; i < 6; i++) f.cyl(0.011, 0.05, M.cast(0x4a5054), { at: [Math.cos(i * 1.047) * r * 1.3, -0.025, Math.sin(i * 1.047) * r * 1.3], sides: 6, bevel: 0.002 });
  m.add(f, { at, rot });
}

/** Corner for `coldPipe`: from the right (+X) up (`up` true) or down, axis 0.2 m from the wall */
export const coldElbow = prop((m, r: number, up: boolean) => {
  const s = up ? 1 : -1;
  m.tube([[0.3, 0, 0.2], [0, 0, 0.2], [0, s * 0.3, 0.2]], r, ice({ rough: 0.85 }), { corner: 0.24, sides: 14 });
  flange(m, [0.29, 0, 0.2], r, [0, 0, 90]);
  flange(m, [0, s * 0.29, 0.2], r, [0, 0, 0]);
});

/** Upright frosted pipe, `h` metres, axis 0.2 m from the wall, standing on y = 0 */
export const coldRiser = prop((m, h: number, r: number) => {
  m.tube([[0, 0, 0.2], [0, h, 0.2]], r, ice({ rough: 0.85 }), { sides: 14 });
  flange(m, [0, 0.02, 0.2], r, [0, 0, 0]);
  flange(m, [0, h - 0.02, 0.2], r, [0, 0, 0]);
  for (let y = 0.7; y < h - 0.3; y += 1.5) m.box(r * 2.5, 0.05, 0.2, M.paint(TINT.iron), { at: [0, y, 0.1] });
});

/** Valve with a hand wheel and a dial for `coldPipe`, 0.5 m long, axis 0.2 m from the wall */
export const coldValve = prop((m, r: number) => {
  const body = M.cast(0x55646c, { wear: 0.6 });
  m.lathe([[r, -0.25], [r, -0.16], [r * 1.5, -0.09], [r * 1.6, 0], [r * 1.5, 0.09], [r, 0.16], [r, 0.25]], body, { at: [0, 0, 0.2], rot: [0, 0, 90], sides: 16 });
  for (const s of [-1, 1]) flange(m, [s * 0.24, 0, 0.2], r, [0, 0, 90]);
  m.cyl(r * 0.75, r * 1.9, body, { at: [0, 0, 0.2], rot: [90, 0, 0], sides: 12 }).cyl(0.014, 0.16, M.steel(0x8d9395), { at: [0, 0, 0.2 + r * 1.8], rot: [90, 0, 0] });
  const z = 0.2 + r * 1.8 + 0.15;
  m.add(handWheel(0.14, 0x7a3b28), { at: [0, 0, z] });
  m.cyl(0.012, r + 0.1, M.steel(0x8d9395), { at: [0.13, r * 0.9, 0.2] });
  m.lathe([[0.05, 0], [0.052, 0.025], [0.046, 0.032], [0.042, 0.024], [0, 0.024]], brass(), { at: [0.13, r + 0.14, 0.19], rot: [90, 0, 0], sides: 14 });
  m.add(icicles(0.36, 0.16, 5), { at: [0, -r * 1.3, 0.2] });
});

/** Hand wheel facing +Z, `r` its radius */
export const handWheel = prop((m, r: number, color: number) => {
  const c = M.paint(color, { wear: 0.8 });
  m.tube(Array.from({ length: 16 }, (_, i): V3 => [Math.cos(i * 0.3927) * r, Math.sin(i * 0.3927) * r, 0]), r * 0.1, c, { closed: true, segments: 24, sides: 6 });
  for (let i = 0; i < 4; i++) m.tube([[0, 0, 0], [Math.cos(i * 1.5708 + 0.4) * r, Math.sin(i * 1.5708 + 0.4) * r, 0]], r * 0.07, c);
  m.cyl(r * 0.2, r * 0.24, c, { at: [0, 0, -r * 0.12], rot: [90, 0, 0], sides: 10 });
});

const nitro = print('nitro-tank', 384, 320, (g, w, h, rnd) => {
  g.fillStyle = '#d2d4cc';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2d5166';
  g.fillRect(0, 0, w, 92);
  text(g, 'Liquid nitrogen', w / 2, 62, 50, '#dfe6e6', { align: 'center', maxW: w - 30 });
  text(g, '196 degrees below', w / 2, 142, 38, '#23333c', { align: 'center' });
  text(g, 'Do not lick. Not even once.', w / 2, 184, 30, '#23333c', { align: 'center', weight: 400 });
  text(g, 'It was once. T. V.', w / 2, 236, 32, '#2a4a86', { align: 'center', font: FONT.hand, tilt: -3 });
  text(g, 'Tank 3 of 12', w / 2, 296, 28, '#5a6a70', { align: 'center', weight: 400 });
  scuff(g, w, h, rnd, 0.25);
});

/** Standing nitrogen tank on three legs, `h` metres tall (2.5 to 6), 1.3 m across: frosted foot, valves, ladder */
export const nitrogenTank = prop((m, h: number) => {
  const r = 0.6;
  const white = M.paint(0x9a9f9c, { wear: 0.4, rough: 0.34 });
  const y0 = 0.42;
  m.lathe([[0, y0], [0.2, y0 + 0.02], [0.42, y0 + 0.09], [0.55, y0 + 0.2], [r, y0 + 0.36], [r, h - 0.36], [0.55, h - 0.2], [0.42, h - 0.09], [0.2, h - 0.02], [0, h]], white, { sides: 32 });
  // Frost has climbed up from the valves
  m.lathe([[0.2, y0 + 0.012], [0.426, y0 + 0.082], [0.558, y0 + 0.194], [r + 0.008, y0 + 0.36], [r + 0.008, y0 + 0.62], [r + 0.001, y0 + 0.72]], ice({ rough: 0.8 }), { sides: 32 });
  for (const y of [y0 + 0.95, h - 0.55]) m.lathe([[r, 0], [r + 0.02, 0.008], [r + 0.02, 0.062], [r, 0.07]], M.steel(0x8a9294), { at: [0, y, 0], sides: 32, crease: 60 });
  for (let i = 0; i < 3; i++) {
    const a = 60 + i * 120;
    const [c, s] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
    m.box(0.12, y0 + 0.5, 0.05, M.paint(0x4a565c, { wear: 0.6 }), { at: [c * 0.57, 0.02, s * 0.57], rot: [0, a, 0], bevel: 0.01 });
    m.cyl(0.12, 0.025, M.paint(0x4a565c, { wear: 0.8 }), { at: [c * 0.57, 0, s * 0.57], sides: 14 });
  }
  // Valve tree in front
  const st = M.steel(0x8d9597);
  m.tube([[0, y0 + 0.03, 0.1], [0, 0.26, 0.1], [0, 0.26, 0.62], [0, 0.75, 0.68]], 0.03, ice(), { corner: 0.08 });
  m.tube([[-0.34, 0.75, 0.68], [0.34, 0.75, 0.68]], 0.028, st);
  for (const x of [-0.24, 0.02, 0.26]) {
    m.cyl(0.036, 0.09, st, { at: [x, 0.74, 0.68], sides: 10 }).cyl(0.01, 0.07, st, { at: [x, 0.82, 0.68] });
    m.add(handWheel(0.055, x === 0.02 ? 0x7a3b28 : 0x37596a), { at: [x, 0.89, 0.68], rot: [-90, 0, 0] });
  }
  hang(m, [0.34, 0.75, 0.68], [0.62, 0.02, 0.86], 0.05, 0.022, M.rubber(0x24282a));
  m.add(icicles(0.62, 0.16, Math.round(h * 10)), { at: [0, 0.73, 0.68] });
  m.lathe([[0.085, 0], [0.09, 0.03], [0.08, 0.045], [0.074, 0.03], [0, 0.03]], brass(), { at: [0.0, 1.3, r - 0.01], rot: [90, 0, 0], sides: 20 });
  m.print(gauge, 0.146, 0.146, { at: [0, 1.3, r + 0.021] });
  m.print(nitro, 0.66, 0.55, { at: [0, Math.min(2.05, h - 0.75), r + 0.004], bend: r + 0.004 });
  if (h > 3) {
    const lx = -r - 0.12;
    for (const s of [-1, 1]) m.tube([[lx, 0.6, s * 0.2], [lx, h + 0.15, s * 0.2], [lx + 0.35, h + 0.35, s * 0.2]], 0.016, M.paint(0x9a7428, { wear: 0.8 }), { corner: 0.1 });
    for (let y = 0.75; y < h; y += 0.29) m.tube([[lx, y, -0.2], [lx, y, 0.2]], 0.012, M.paint(0x9a7428, { wear: 0.8 }));
  }
  m.cyl(0.07, 0.1, st, { at: [0, h - 0.01, 0] }).tube([[0, h + 0.06, 0], [0, h + 0.24, 0], [0.22, h + 0.24, 0]], 0.022, st, { corner: 0.06 });
  m.solid(1.2, h, 1.2);
});

const gauge = print('nitro-gauge', 128, 128, (g, w) => {
  g.fillStyle = '#cdc9b8';
  g.beginPath();
  g.arc(w / 2, w / 2, w / 2 - 1, 0, 7);
  g.fill();
  g.lineWidth = 9;
  for (const [a, b, c] of [[2.3, 3.6, '#7f9fb0'], [3.6, 5.8, '#6f8f68'], [5.8, 7.1, '#a0442e']] as Array<[number, number, string]>) {
    g.strokeStyle = c;
    g.beginPath();
    g.arc(w / 2, w / 2, 48, a, b);
    g.stroke();
  }
  g.strokeStyle = '#201c16';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(w / 2, w / 2);
  g.lineTo(w / 2 - 18, w / 2 - 36);
  g.stroke();
  text(g, 'cold', w / 2, 104, 21, '#201c16', { align: 'center' });
});

/** Nitrogen dewar on wheels, 1.1 m tall, with a hose and a frosted nozzle */
export const nitrogenDolly = prop((m) => {
  const st = M.steel(WARD.chrome, { rough: 0.32, metal: 0.75 });
  for (let i = 0; i < 5; i++) m.add(castor(0.04), { at: [Math.sin(i * 1.257) * 0.26, 0, Math.cos(i * 1.257) * 0.26], rot: [0, i * 72 + 30, 0] });
  m.lathe([[0.24, 0], [0.31, 0], [0.31, 0.045], [0.24, 0.045]], M.steel(WARD.frame), { at: [0, 0.095, 0], sides: 26, crease: 20 });
  m.lathe([[0, 0], [0.22, 0], [0.27, 0.04], [0.28, 0.12], [0.28, 0.56], [0.25, 0.66], [0.17, 0.74], [0.09, 0.77], [0.09, 0.84], [0.12, 0.85], [0.12, 0.88], [0, 0.885]], st, { at: [0, 0.13, 0], sides: 28 });
  m.lathe([[0.281, 0], [0.284, 0.02], [0.284, 0.11], [0.281, 0.13]], M.paint(0x3a6074, { wear: 0.5 }), { at: [0, 0.38, 0], sides: 28 });
  m.lathe([[0.095, 0], [0.105, 0.02], [0.1, 0.07], [0.12, 0.085]], ice(), { at: [0, 0.89, 0], sides: 14 });
  m.tube(Array.from({ length: 14 }, (_, i): V3 => [Math.cos(i * 0.4488) * 0.21, 0.98, Math.sin(i * 0.4488) * 0.21]), 0.013, M.steel(WARD.frame), { closed: true });
  for (let i = 0; i < 3; i++) m.tube([[Math.cos(i * 2.09 + 0.5) * 0.21, 0.98, Math.sin(i * 2.09 + 0.5) * 0.21], [Math.cos(i * 2.09 + 0.5) * 0.2, 0.8, Math.sin(i * 2.09 + 0.5) * 0.2]], 0.01, M.steel(WARD.frame));
  m.tube([[0, 1.0, 0], [0, 1.09, 0], [0.12, 1.09, 0.02]], 0.014, ice(), { corner: 0.03 }).add(handWheel(0.04, 0x7a3b28), { at: [0, 1.12, 0], rot: [-90, 0, 0] });
  m.tube([[0.12, 1.09, 0.02], [0.3, 1.0, 0.1], [0.36, 0.7, 0.16], [0.33, 0.4, 0.22], [0.24, 0.32, 0.29], [0.1, 0.52, 0.31], [0.04, 0.75, 0.25]], 0.014, M.rubber(0x2a2f32), { segments: 24 });
  m.tube([[0.04, 0.75, 0.25], [0.02, 0.9, 0.23]], 0.018, ice());
  m.solid(0.56, 1.02, 0.56);
});

/** Aluminium dewar like a milk churn, 0.62 m tall; `open` leaves the lid off and lets the cold spill out */
export const dewarFlask = prop((m, open: boolean) => {
  const al = M.steel(0x969b9c, { rough: 0.42, metal: 0.7 });
  m.lathe([[0, 0], [0.16, 0], [0.18, 0.02], [0.18, 0.05], [0.172, 0.06], [0.172, 0.36], [0.15, 0.43], [0.09, 0.485], [0.055, 0.5], [0.055, 0.56], [0.066, 0.566], [0.066, 0.582], [0.045, 0.582], [0.043, 0.5]], al, { sides: 24 });
  for (const s of [-1, 1]) m.tube([[s * 0.09, 0.47, 0], [s * 0.15, 0.55, 0], [s * 0.2, 0.52, 0], [s * 0.168, 0.4, 0]], 0.011, al, { corner: 0.04 });
  m.lathe([[0.1725, 0], [0.1745, 0.008], [0.1745, 0.052], [0.1725, 0.06]], M.paint(0x8a6a2c), { at: [0, 0.22, 0], sides: 24 });
  if (open) {
    m.lathe([[0.043, 0], [0.066, 0.006], [0.07, 0.018], [0.05, 0.022]], ice(), { at: [0, 0.572, 0], sides: 14 });
    m.lathe([[0, 0], [0.04, 0], [0.04, 0.12], [0.062, 0.125], [0.062, 0.15], [0.02, 0.158], [0, 0.158]], M.plastic(0x3a6074), { at: [0.27, 0.06, 0.1], rot: [90, 20, 0], sides: 14 });
    frosted(m, () => m.lathe([[0.2, -0.2], [0.13, -0.12], [0.075, -0.03], [0.05, 0.03], [0.03, 0.05]], M.glass(0xc8dbe4, 0.2, { rough: 0.9, wear: 0 }), { at: [0, 0.58, 0], sides: 16 }), (_x, y) => Math.max(0, 0.24 * Math.min(1, (y - 0.38) / 0.2)));
  } else {
    m.lathe([[0.07, 0], [0.07, 0.022], [0.03, 0.03], [0.026, 0.05], [0.03, 0.062], [0, 0.066]], M.plastic(0x3a6074), { at: [0, 0.58, 0], sides: 16 });
  }
});

/** Grating in the deck that breathes cold, `w` x `d` metres, 3 cm high, lit from below with frost round it */
export const coldVent = prop((m, w: number, d: number) => {
  const f = M.steel(0x747f84, { wear: 0.6 });
  for (const s of [-1, 1]) {
    m.box(w + 0.1, 0.03, 0.05, f, { at: [0, 0, s * (d / 2 + 0.025)], bevel: 0.008 });
    m.box(0.05, 0.03, d, f, { at: [s * (w / 2 + 0.025), 0, 0], bevel: 0.008 });
  }
  m.box(w, 0.004, d, M.glow(0x5f9fc0, 0.55, 'pulse'), { bevel: 0 });
  const n = Math.round(w / 0.055);
  for (let i = 0; i <= n; i++) m.box(0.014, 0.022, d, f, { at: [(i / n - 0.5) * w, 0.005, 0], rot: [0, 0, 18], bevel: 0.002 });
  for (const z of [-0.25, 0.25]) m.box(w, 0.012, 0.02, f, { at: [0, 0.016, z * d], bevel: 0.002 });
  m.print(floorFrost(0), w * 1.9, d * 2.2, { at: [0, 0.006, 0], rot: [-90, 0, 0] });
  m.light([0, 0.35, 0], 0x7cc4e6, 0.7, 3);
});

// ------------------------------------------------------------------ signs

const FROSTED = '#d5dbd8';
const NAVY = '#20333f';

/** Lit hanging sign over an aisle, both sides: big number, who sleeps there. Hangs from y = 0 on 0.6 m rods, 1.5 m wide. */
export const aisleSign = prop((m, aisle: number, line: string) => {
  const face = print(`aisle-${aisle}-${line}`, 448, 180, (g, w, h) => {
    g.fillStyle = FROSTED;
    g.fillRect(0, 0, w, h);
    g.fillStyle = NAVY;
    g.fillRect(0, 0, 150, h);
    text(g, String(aisle), 75, 134, 130, '#e2e6e2', { align: 'center', maxW: 132 });
    text(g, 'Aisle', 172, 52, 34, '#54707c', { weight: 400 });
    text(g, line, 172, 100, 42, NAVY, { maxW: w - 190 });
    text(g, 'Please whisper', 172, 148, 30, '#54707c', { weight: 400 });
  });
  for (const x of [-0.6, 0.6]) m.tube([[x, 0, 0], [x, -0.62, 0]], 0.012, M.steel(0x7f888b));
  m.box(1.56, 0.66, 0.12, M.paint(0x46555d, { wear: 0.4 }), { at: [0, -1.26, 0], bevel: 0.025 });
  for (const s of [0, 180]) m.print(face, 1.46, 0.587, { at: [0, -0.93, s ? -0.062 : 0.062], rot: [0, s, 0], glow: 0.75, glowMode: 'steady' });
  m.add(icicles(1.2, 0.16, aisle + 3), { at: [0.06, -1.258, 0] });
  m.light([0, -1.5, 0], 0xcfe4ea, 0.7, 3.5);
});

/** Aisle number painted on the deck, 320 px, lay it 1.6 to 3 m wide */
export const aislePaint = printsBy((n: number) =>
  print(`aisle-paint-${n}`, 320, 320, (g, w, h, rnd) => {
    g.strokeStyle = '#b9c4c6';
    g.lineWidth = 14;
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 12, 0, 7);
    g.stroke();
    text(g, String(n), w / 2, h * 0.7, 190, '#b9c4c6', { align: 'center', maxW: w - 80 });
    scuff(g, w, h, rnd, 0.9);
  })
);

const quiet = print('quiet-please', 384, 288, (g, w, h) => {
  g.fillStyle = '#1b2c3a';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e2b45c';
  g.beginPath();
  g.arc(76, 84, 46, 0, 7);
  g.fill();
  g.fillStyle = '#1b2c3a';
  g.beginPath();
  g.arc(98, 72, 40, 0, 7);
  g.fill();
  text(g, 'Quiet', 142, 82, 74, '#e6e2d2', { maxW: 220 });
  text(g, 'please', 142, 140, 62, '#e6e2d2', { maxW: 220 });
  text(g, '40 000 people asleep.', w / 2, 202, 34, '#b9c6cc', { align: 'center', weight: 400, maxW: w - 30 });
  text(g, 'One pretending.', w / 2, 248, 34, '#b9c6cc', { align: 'center', weight: 400, maxW: w - 30 });
});

/** Lit "Quiet please" box sticking out from a wall, readable from both sides; back at z = 0, 0.8 m deep, centre at y = 0 */
export const quietSign = prop((m) => {
  const f = M.paint(0x46555d, { wear: 0.5 });
  m.box(0.1, 0.34, 0.03, f, { at: [0, -0.17, 0], bevel: 0.008 });
  for (const y of [-0.12, 0.12]) m.tube([[0, y, 0.02], [0, y, 0.2]], 0.014, f);
  m.box(0.11, 0.6, 0.78, f, { at: [0, -0.3, 0.16], bevel: 0.03, rot: [0, 0, 0] });
  for (const s of [-1, 1]) m.print(quiet, 0.7, 0.525, { at: [s * 0.057, 0, 0.16], rot: [0, s * 90, 0], glow: 0.95, glowMode: 'steady' });
  m.light([0, 0, 0.9], 0xffd9a0, 0.8, 3.5);
});

/** Little standing sign on a round foot, 1.1 m tall, with one word: "Ssh." */
export const sshStand = prop((m) => {
  m.lathe([[0, 0], [0.17, 0], [0.18, 0.012], [0.16, 0.03], [0.03, 0.05], [0.016, 0.07]], M.cast(0x4a5458), { sides: 22 });
  m.cyl(0.013, 0.82, brass(), { at: [0, 0.05, 0] });
  m.plate(arc(0, 0, 0.165, 0, 360, 30).slice(1), 0.018, M.paint(0x23384a, { wear: 0.4 }), { at: [0, 0.98, -0.009] });
  const face = print('ssh', 192, 192, (g, w) => {
    g.fillStyle = '#d2cdb9';
    g.beginPath();
    g.arc(w / 2, w / 2, 88, 0, 7);
    g.fill();
    text(g, 'Ssh.', w / 2, 118, 74, '#23384a', { align: 'center', font: FONT.serif });
  });
  m.print(face, 0.31, 0.31, { at: [0, 0.98, 0.011] }).print(face, 0.31, 0.31, { at: [0, 0.98, -0.011], rot: [0, 180, 0] });
});

// ------------------------------------------------------------------ the queue

const ticketFace = print('ticket-machine', 256, 320, (g, w, h) => {
  g.fillStyle = '#c9c4b0';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#8a3a2a';
  g.fillRect(0, 0, w, 78);
  text(g, 'Take a number', w / 2, 52, 38, '#e6dfca', { align: 'center', maxW: w - 20 });
  text(g, 'We will wake you', w / 2, 126, 30, '#2a2822', { align: 'center', weight: 400, maxW: w - 20 });
  text(g, 'when it is your turn.', w / 2, 160, 30, '#2a2822', { align: 'center', weight: 400, maxW: w - 20 });
  text(g, 'Average waiting time', w / 2, 226, 26, '#2a2822', { align: 'center', weight: 400, maxW: w - 20 });
  text(g, '340 years', w / 2, 280, 52, '#8a3a2a', { align: 'center', maxW: w - 20 });
});
const ticket = print('ticket', 128, 208, (g, w, h) => {
  g.fillStyle = '#d4cdb6';
  g.fillRect(0, 0, w, h);
  text(g, 'Your number', w / 2, 40, 19, '#2a2822', { align: 'center', weight: 400 });
  text(g, '40 001', w / 2, 98, 38, '#2a2822', { align: 'center' });
  text(g, 'Do not lose', w / 2, 150, 19, '#2a2822', { align: 'center', weight: 400 });
  text(g, 'this ticket.', w / 2, 174, 19, '#2a2822', { align: 'center', weight: 400 });
});

/** Queue ticket machine on a post, 1.35 m tall, one ticket sticking out: number 40 001 */
export const ticketMachine = prop((m) => {
  m.lathe([[0, 0], [0.19, 0], [0.2, 0.014], [0.18, 0.035], [0.05, 0.055], [0.035, 0.08], [0.035, 0.86]], M.paint(0x46555d, { wear: 0.6 }), { sides: 24 });
  const red = M.paint(0x7a3226, { wear: 0.55, rough: 0.36 });
  m.plate(roundRect(0.36, 0.5, 0.1, 6), 0.2, red, { at: [0, 1.1, -0.1], bevel: 0.035 });
  m.print(ticketFace, 0.24, 0.3, { at: [0, 1.15, 0.103] });
  // Slot, tongue and one ticket
  m.box(0.15, 0.03, 0.035, M.steel(WARD.chrome), { at: [0, 0.925, 0.1], bevel: 0.006 });
  m.box(0.1, 0.005, 0.03, M.plastic(0x101214), { at: [0, 0.936, 0.108], bevel: 0 });
  m.surface(3, 5, (u, v) => [(u - 0.5) * 0.08, 0.937 - v * v * 0.09, 0.118 + Math.sin(v * 1.5) * 0.05], M.paper(0xaaa48f), { leaf: true });
  m.print(ticket, 0.078, 0.1, { at: [0, 0.893, 0.162], rot: [-24, 0, 0] });
  m.box(0.16, 0.05, 0.12, red, { at: [0, 1.35, 0], bevel: 0.02 }).ball(0.022, M.glow(0xffa23c, 1.4, 'pulse'), { at: [0, 1.405, 0], sides: 10 });
  m.solid(0.36, 1.36, 0.3);
});

/** Hanging queue display, 1.7 m wide: "Now waking 0". Hangs from y = 0, both sides lit. */
export const queueDisplay = prop((m) => {
  const face = print('queue-display', 512, 192, (g, w, h) => {
    g.fillStyle = '#100d09';
    g.fillRect(0, 0, w, h);
    text(g, 'Now waking', 24, 56, 40, '#d89a3c', { weight: 400 });
    // Dots of dead lamps behind the digits
    g.fillStyle = 'rgba(120,80,30,0.25)';
    for (let x = 268; x < w - 14; x += 9) for (let y = 16; y < 128; y += 9) g.fillRect(x, y, 4, 4);
    text(g, '00 000', w - 20, 112, 104, '#ffae48', { align: 'right', font: FONT.type, maxW: 236 });
    text(g, 'number', 24, 104, 40, '#d89a3c', { weight: 400 });
    text(g, 'Thank you for your patience.', 24, 164, 33, '#a8772f', { weight: 400, maxW: w - 48 });
  });
  for (const x of [-0.62, 0.62]) m.tube([[x, 0, 0], [x, -0.5, 0]], 0.014, M.steel(0x7f888b));
  m.box(1.7, 0.7, 0.18, M.paint(0x3a4448, { wear: 0.6 }), { at: [0, -1.18, 0], bevel: 0.03 });
  for (const s of [0, 180]) m.print(face, 1.58, 0.593, { at: [0, -0.83, s ? -0.092 : 0.092], rot: [0, s, 0], glow: 1.2 });
  m.light([0, -0.85, 0.8], 0xffae48, 0.8, 4).light([0, -0.85, -0.8], 0xffae48, 0.8, 4);
});

// ------------------------------------------------------------------ visitors

/** Upholstered visitor chair with wooden arms on a bent steel frame. `left` adds what somebody left on it: 0 nothing, 1 a crossword, 2 knitting, 3 a plush rabbit */
export const visitorChair = prop((m, color: number, left: number) => {
  const pad = linen(color, { wear: 0.7 });
  const st = M.steel(WARD.frame, { rough: 0.3 });
  m.plate(roundRect(0.52, 0.5, 0.07), 0.085, pad, { at: [0, 0.385, 0.02], rot: [-86, 0, 0], bevel: 0.034 });
  m.plate(roundRect(0.5, 0.48, 0.09), 0.075, pad, { at: [0, 0.7, -0.285], rot: [-14, 0, 0], bevel: 0.032 });
  for (const s of [-1, 1]) {
    m.tube([[s * 0.29, 0.02, -0.26], [s * 0.29, 0.02, 0.26], [s * 0.29, 0.615, 0.24], [s * 0.29, 0.615, -0.24]], 0.013, st, { corner: 0.07 });
    m.tube([[s * 0.29, 0.615, -0.2], [s * 0.255, 0.72, -0.3], [s * 0.2, 0.86, -0.33]], 0.012, st);
    m.box(0.055, 0.024, 0.42, M.wood(0x6a4a2e, { wear: 0.8 }), { at: [s * 0.29, 0.624, 0.01], bevel: 0.01 });
  }
  m.tube([[-0.29, 0.02, -0.26], [0.29, 0.02, -0.26]], 0.013, st).tube([[-0.29, 0.38, 0.16], [0.29, 0.38, 0.16]], 0.012, st).tube([[-0.29, 0.38, -0.14], [0.29, 0.38, -0.14]], 0.012, st);
  if (left === 1) {
    m.box(0.2, 0.012, 0.27, M.paper(0xa8a28e), { at: [0.05, 0.474, 0.03], rot: [4, 22, 0], bevel: 0 });
    m.print(crossword, 0.19, 0.255, { at: [0.05, 0.4885, 0.03], rot: [-86, 22, 0] });
    m.cyl(0.004, 0.14, M.wood(0xa07c2c), { at: [0.02, 0.494, 0.1], rot: [90, 60, 0], sides: 6 });
  } else if (left === 2) m.add(knitting(0x3a5a86), { at: [0, 0.47, 0.02] });
  else if (left === 3) m.add(plushRabbit(0x8a7a68), { at: [0.06, 0.465, -0.1], rot: [0, 14, 0] });
});

const crossword = print('crossword', 192, 256, (g, w, h, rnd) => {
  g.fillStyle = '#cfc8b2';
  g.fillRect(0, 0, w, h);
  text(g, 'Crossword no. 4 418', w / 2, 26, 18, '#2a2822', { align: 'center' });
  const n = 9;
  const s = 18;
  const words = ['PATIENCE', 'WAITING'];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = 15 + i * s;
    const y = 38 + j * s;
    const row = j === 2 ? 0 : j === 6 ? 1 : -1;
    g.fillStyle = row < 0 && rnd() < 0.42 ? '#26241f' : '#dcd6c2';
    g.fillRect(x, y, s - 1.5, s - 1.5);
    if (row >= 0 && words[row][i]) text(g, words[row][i], x + 8, y + 15, 16, '#2a4a86', { align: 'center', font: FONT.hand });
  }
  text(g, '4 down: "Soon" (5)', 15, 224, 16, '#2a2822', { weight: 400 });
  text(g, '7 across: see 4 down', 15, 244, 16, '#2a2822', { weight: 400 });
});

/** Half a scarf on two needles with its ball of wool, 0.3 m; Inge's when it is blue */
export const knitting = prop((m, color: number) => {
  const wool = M.cloth(color, { wear: 0.3 });
  m.surface(7, 16, (u, v) => [(u - 0.5) * 0.17 + 0.012 * Math.sin(v * 7), 0.035 + 0.018 * Math.sin(v * 11) * (1 - v) + (v > 0.7 ? -(v - 0.7) * 0.1 : 0), -0.09 + v * 0.3 + 0.01 * Math.sin(u * 5)], wool, { leaf: true });
  m.surface(7, 6, (u, v) => [(u - 0.5) * 0.17, 0.012 + 0.012 * Math.sin(v * 4), -0.06 + v * 0.12], wool, { leaf: true });
  for (const s of [-1, 1]) {
    m.tube([[-0.13 * s, 0.05, -0.1 + s * 0.012], [0.15 * s, 0.06, -0.075 - s * 0.03]], 0.0035, M.wood(0x9a7a4a), { sides: 6 });
    m.ball(0.008, M.wood(0x7a3a2a), { at: [0.15 * s, 0.06, -0.075 - s * 0.03], sides: 6 });
  }
  m.add(woolBall(color, 0.05), { at: [0.13, 0, 0.12] });
  m.tube([[0.08, 0.05, -0.09], [0.12, 0.03, 0.0], [0.17, 0.02, 0.05], [0.14, 0.05, 0.12]], 0.0025, wool, { sides: 4 });
});

/** Ball of wool of radius `r`, resting on y = 0 */
export const woolBall = prop((m, color: number, r: number) => {
  const wool = M.cloth(color, { wear: 0.3 });
  m.ball(r * 0.94, wool, { at: [0, r, 0], sides: 14 });
  for (let i = 0; i < 9; i++) {
    const e = new THREE.Euler(i * 1.3, i * 2.1, i * 0.7);
    m.tube(Array.from({ length: 12 }, (_, k): V3 => {
      const a = (k / 12) * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * r * 0.98, r * 0.18 * ((i % 3) - 1), Math.sin(a) * r * 0.98).applyEuler(e);
      return [p.x, p.y + r, p.z];
    }), r * 0.075, wool, { closed: true, segments: 14, sides: 4 });
  }
});

// ------------------------------------------------------------------ the memory wall

/** Forty small pictures and notes, 8 x 5: what people wanted to see first when they wake up */
export const wishes = print('wishes', 1024, 640, (g, _w, _h, rnd) => {
  const s = 128;
  const notes = [
    'The sea.', 'My sister. She is in B 212.', 'A dog. Any dog.', 'Rain on a roof', 'Coffee, then you', 'Grass. Barefoot.', 'Not the dentist', 'Horizon!', 'Him.', 'A real egg',
    'Somewhere to hang my hat', 'Your silly face', 'Snow, but from inside', 'A door that is ours', 'Bees', 'Two moons, please', 'Mum', 'A very long bath', 'The first tree', 'Whoever kept the lights on',
  ];
  const papers = ['#d4ccb4', '#c9b98a', '#b9c4b6', '#cbb3a2', '#b7c1c9', '#d2c79a'];
  const inks = ['#26344f', '#2a2822', '#6e2a22', '#2a4a3a'];
  const pics: Array<(k: number) => void> = [
    () => { sky('#8fb0bd', '#d8cfb0'); g.fillStyle = '#2f6272'; g.fillRect(0, 50, 100, 60); g.fillStyle = '#c8b484'; g.fillRect(0, 74, 100, 40); disc(74, 26, 9, '#e8d090'); },
    () => { sky('#a8b8b0', '#7f9068'); disc(50, 62, 22, '#8a5a34'); disc(33, 48, 9, '#6a4024'); disc(67, 48, 9, '#6a4024'); disc(43, 58, 3, '#111'); disc(57, 58, 3, '#111'); disc(50, 68, 5, '#111'); },
    () => { sky('#b8c4c0', '#8a9a6a'); g.fillStyle = '#5a4028'; g.fillRect(46, 50, 9, 42); disc(50, 38, 26, '#4a6a3a'); disc(34, 48, 15, '#56763f'); disc(66, 46, 17, '#3f5d34'); },
    () => { sky('#9ab0b8', '#889a62'); g.fillStyle = '#c4b490'; g.fillRect(26, 44, 48, 34); tri(20, 46, 50, 20, 80, 46, '#8a3f2c'); g.fillStyle = '#4a3524'; g.fillRect(44, 56, 12, 22); g.fillStyle = '#e8cc7a'; g.fillRect(60, 52, 9, 9); },
    () => { sky('#141c30', '#26344f'); disc(50, 46, 22, '#cfcab8'); disc(58, 40, 5, '#aaa593'); disc(42, 54, 7, '#b2ad9b'); },
    () => { sky('#a8bcc6', '#5f7a4a'); tri(4, 78, 36, 22, 70, 78, '#6a7480'); tri(36, 78, 68, 34, 100, 78, '#55606c'); tri(28, 36, 36, 22, 45, 37, '#d8dcdc'); },
    () => { sky('#8aa8b8', '#2f5a6e'); tri(48, 60, 48, 18, 80, 58, '#d8d0bc'); tri(44, 58, 44, 26, 22, 57, '#c8bca0'); g.fillStyle = '#7a3a28'; g.beginPath(); g.moveTo(20, 62); g.lineTo(82, 62); g.lineTo(70, 76); g.lineTo(32, 76); g.fill(); },
    (k) => people(['#b08a70', '#6a452f'], ['#2a1c14', '#141010'], k),
    (k) => people(['#7a543c', '#a88670', '#8f6a50'], ['#1a1410', '#8a6a3c', '#1a1410'], k),
    () => { sky('#c8b89a', '#a88a5a'); g.fillStyle = '#3f5a6a'; g.beginPath(); g.ellipse(48, 58, 24, 20, 0, 0, 7); g.fill(); g.strokeStyle = '#3f5a6a'; g.lineWidth = 6; g.beginPath(); g.moveTo(68, 58); g.lineTo(88, 42); g.stroke(); g.fillRect(44, 30, 8, 8); },
    () => { sky('#7f8f86', '#4a5a40'); for (const [x, y, c] of [[30, 40, '#b8504a'], [52, 30, '#c99a3a'], [70, 46, '#9a5a7a'], [44, 54, '#c8c0b0']] as Array<[number, number, string]>) { g.strokeStyle = '#33502c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(50, 92); g.stroke(); for (let i = 0; i < 5; i++) disc(x + Math.cos(i * 1.26) * 6, y + Math.sin(i * 1.26) * 6, 5, c); disc(x, y, 4, '#4a3a1a'); } },
    () => { sky('#b8a88a', '#7a6a4a'); disc(50, 64, 20, '#2a2624'); tri(34, 52, 38, 30, 48, 47, '#2a2624'); tri(66, 52, 62, 30, 52, 47, '#2a2624'); disc(43, 60, 3, '#c8b040'); disc(57, 60, 3, '#c8b040'); },
  ];
  const sky = (a: string, b: string): void => {
    const s2 = g.createLinearGradient(0, 0, 0, 92);
    s2.addColorStop(0, a);
    s2.addColorStop(1, b);
    g.fillStyle = s2;
    g.fillRect(0, 0, 100, 92);
  };
  const disc = (x: number, y: number, r: number, c: string): void => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  const tri = (a: number, b: number, c: number, d: number, e: number, f: number, col: string): void => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(a, b);
    g.lineTo(c, d);
    g.lineTo(e, f);
    g.fill();
  };
  const people = (skins: string[], hairs: string[], k: number): void => {
    sky(['#a8b4b0', '#b8a888', '#8a9aa8'][k % 3], '#6a6a58');
    const n = skins.length;
    skins.forEach((c, i) => {
      const x = 50 + (i - (n - 1) / 2) * 27;
      const y = 44 + (i % 2) * 7;
      disc(x, y - 3, 14, hairs[(i + k) % n]);
      disc(x, y + 1, 11.5, c);
      g.fillStyle = ['#5a6a7a', '#7a4a3a', '#6a6a4a', '#8a7a4a'][(i + k) % 4];
      g.beginPath();
      g.ellipse(x, y + 38, 19, 25, 0, 0, 7);
      g.fill();
      g.strokeStyle = '#2a1810';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(x, y + 2, 5.5, 0.5, 2.64);
      g.stroke();
      disc(x - 4, y - 1, 1.3, '#1a1210');
      disc(x + 4, y - 1, 1.3, '#1a1210');
    });
  };
  let note = 0;
  for (let i = 0; i < 40; i++) {
    g.save();
    g.translate((i % 8) * s, Math.floor(i / 8) * s);
    if (i % 2) {
      g.fillStyle = papers[i % papers.length];
      g.fillRect(1, 1, s - 2, s - 2);
      const words = notes[note++].split(' ');
      const rows: string[] = [];
      for (const word of words) {
        if (rows.length && (rows[rows.length - 1] + ' ' + word).length <= 10) rows[rows.length - 1] += ' ' + word;
        else rows.push(word);
      }
      const size = Math.min(33, 104 / rows.length);
      rows.forEach((t, k) => text(g, t, s / 2, s / 2 + (k - (rows.length - 1) / 2) * size + size * 0.32, size * 0.92, inks[i % 4], { font: i % 3 ? FONT.hand : FONT.marker, align: 'center', weight: 600, maxW: s - 14, tilt: (rnd() - 0.5) * 6 }));
    } else {
      g.fillStyle = '#d3cebf';
      g.fillRect(1, 1, s - 2, s - 2);
      g.translate(14, 9);
      g.beginPath();
      g.rect(0, 0, 100, 92);
      g.clip();
      pics[(i / 2) % pics.length](i);
      g.fillStyle = 'rgba(150,100,40,0.16)';
      g.fillRect(0, 0, 100, 92);
    }
    g.restore();
  }
});

/**
 * Memory wall: `w` x `h` metres of small photos and notes about what people want to see first when they wake,
 * with a shelf of keepsakes and lamps below. Back at z = 0. Costs about 2 triangles a picture.
 */
export const memoryWall = prop((m, w: number, h: number, seed: number) => {
  const wood = M.wood(0x5a4434, { wear: 0.5 });
  const y0 = 0.72;
  m.box(w, h - y0, 0.03, M.cloth(0x4b5a62, { wear: 0.5 }), { at: [0, y0, 0.004], bevel: 0.004 });
  for (const s of [-1, 1]) m.box(0.07, h - y0 + 0.07, 0.07, wood, { at: [s * (w / 2), y0 - 0.02, 0.035], bevel: 0.01 });
  m.box(w + 0.07, 0.07, 0.07, wood, { at: [0, h, 0.035], bevel: 0.01 });
  m.print(print('memory-title', 768, 112, (g, tw) => {
    g.fillStyle = '#cfc6ac';
    g.fillRect(0, 0, tw, 112);
    text(g, 'What do you want to see first?', tw / 2, 74, 58, '#243642', { align: 'center', font: FONT.serif, maxW: tw - 40 });
  }), Math.min(1.9, w * 0.8), Math.min(0.277, w * 0.8 * 0.146), { at: [0, h - 0.17, 0.05] });
  let s = seed * 9301 + 77;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  const step = 0.135;
  const nx = Math.floor((w - 0.16) / step);
  const ny = Math.floor((h - y0 - 0.44) / step);
  let last = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      // Thinner towards the edges, two deep in the middle
      const edge = Math.abs(i / (nx - 1) - 0.5) * 2;
      if (r() < edge * edge * 0.45) continue;
      last = (last + 11 + Math.floor(r() * 19)) % 40;
      const size = 0.105 + r() * 0.05;
      cellPrint(m, wishes, 8, 5, last, size, size, { at: [(i - (nx - 1) / 2) * step + (r() - 0.5) * 0.05, y0 + 0.14 + (j + 0.5) * step + (r() - 0.5) * 0.05, 0.037 + ((i * 3 + j * 7) % 5) * 0.0016], rot: [0, 0, (r() - 0.5) * 22] });
    }
  }
  // Shelf with candles that are really lamps, and small things left with the wishes
  m.box(w + 0.14, 0.04, 0.24, wood, { at: [0, y0 - 0.04, 0.12], bevel: 0.01 });
  for (const x of [-w * 0.36, w * 0.36]) m.plate([[0, 0], [0.2, 0], [0.18, -0.05], [0.04, -0.2], [0, -0.22]], 0.035, wood, { at: [x + 0.017, y0 - 0.04, 0], rot: [0, -90, 0] });
  const lamps = Math.max(3, Math.round(w * 2.6));
  for (let i = 0; i < lamps; i++) {
    const x = ((i + 0.3 + r() * 0.4) / lamps - 0.5) * w;
    const tall = 0.05 + r() * 0.07;
    const z = 0.08 + r() * 0.09;
    if (i % 4 === 3) {
      keepsake(m, Math.floor(r() * 4), x, y0, z);
      continue;
    }
    m.cyl(0.024, tall, M.plastic(0xaaa28c, { rough: 0.6 }), { at: [x, y0, z], sides: 10, bevel: 0.005 });
    m.lathe([[0.001, 0], [0.007, 0.006], [0.006, 0.016], [0.0005, 0.03]], M.glow(0xffb45a, 3, 'flame'), { at: [x, y0 + tall, z], sides: 6 });
  }
  m.light([-w * 0.25, y0 + 0.25, 0.4], 0xffb060, 0.9, 3).light([w * 0.25, y0 + 0.25, 0.4], 0xffb060, 0.9, 3);
});

function keepsake(m: Model, kind: number, x: number, y: number, z: number): void {
  if (kind === 0) {
    // Door key on a ribbon
    m.tube(Array.from({ length: 10 }, (_, i): V3 => [x + Math.cos(i * 0.628) * 0.015, y + 0.005, z + Math.sin(i * 0.628) * 0.015]), 0.0035, brass(), { closed: true, sides: 5 });
    m.box(0.055, 0.005, 0.006, brass(), { at: [x + 0.042, y + 0.002, z] }).box(0.008, 0.005, 0.016, brass(), { at: [x + 0.063, y + 0.002, z + 0.008] });
  } else if (kind === 1) {
    m.box(0.09, 0.065, 0.012, M.wood(0x5a3a24), { at: [x, y, z], rot: [-14, 10, 0] });
    cellPrint(m, wishes, 8, 5, 16, 0.074, 0.052, { at: [x + 0.001, y + 0.033, z + 0.0005], rot: [-14, 10, 0] });
  } else if (kind === 2) m.add(plushRabbit(0x9a8a74), { at: [x, y, z], scale: 0.6, rot: [0, 20, 0] });
  else {
    m.lathe([[0.018, 0], [0.024, 0.01], [0.022, 0.05], [0.014, 0.075], [0.018, 0.085]], M.glass(0x8fb0a8, 0.4), { at: [x, y, z], sides: 10 });
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      m.tube([[x, y + 0.01, z], [x + Math.cos(a) * 0.02, y + 0.12, z + Math.sin(a) * 0.015]], 0.002, M.leaf(0x55603a), { sides: 4 });
      m.ball(0.013, M.cloth([0x8a4a4a, 0x9a7a34, 0x7a5a7a][i]), { at: [x + Math.cos(a) * 0.02, y + 0.13, z + Math.sin(a) * 0.015], sides: 7 });
    }
  }
}

// ------------------------------------------------------------------ waking up

/** Pair of felt slippers side by side, toes to +Z */
export const slippers = prop((m, color: number) => {
  const c = linen(color, { wear: 0.5 });
  for (const s of [-1, 1]) {
    const x = s * 0.065;
    m.plate([...arc(0, 0.09, 0.043, 0, 180, 7), ...arc(0, -0.09, 0.036, 180, 360, 7)], 0.014, M.leather(0x5a4632), { at: [x, 0, 0], rot: [-90, 180, 0], bevel: 0.004 });
    m.surface(8, 6, (u, v) => {
      const a = u * Math.PI;
      const t = v;
      const wide = 0.045 - 0.006 * t;
      const high = 0.052 * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.6))) + 0.004;
      return [x + Math.cos(a) * wide * Math.sqrt(Math.max(0.02, 1 - Math.pow(t, 3.5))), 0.012 + Math.sin(a) * high, 0.005 + t * 0.125];
    }, c, { leaf: true });
    m.tube([[x - 0.043, 0.016, 0.02], [x - 0.036, 0.02, -0.08], [x, 0.022, -0.125], [x + 0.036, 0.02, -0.08], [x + 0.043, 0.016, 0.02]], 0.009, c, { sides: 6 });
  }
});

/** Sealed envelope, 0.23 m wide, lying on y = 0: "Read this first" */
export const readThisFirst = prop((m) => {
  m.box(0.23, 0.006, 0.16, M.paper(0xa99f86), { bevel: 0.001 });
  m.print(print('read-first', 288, 200, (g, w, h) => {
    g.strokeStyle = 'rgba(60,44,20,0.35)';
    g.lineWidth = 2;
    g.strokeRect(2, 2, w - 4, h - 4);
    text(g, 'Read this first', w / 2, 98, 42, '#26344f', { align: 'center', font: FONT.hand, weight: 700, maxW: w - 40, tilt: -2 });
    text(g, '(then go back to sleep', w / 2, 142, 24, '#26344f', { align: 'center', font: FONT.hand, weight: 400 });
    text(g, 'for ten more minutes)', w / 2, 170, 24, '#26344f', { align: 'center', font: FONT.hand, weight: 400 });
  }), 0.225, 0.156, { at: [0, 0.0075, 0], rot: [-90, 0, 0] });
  m.cyl(0.014, 0.004, M.gloss(0x7a2a22), { at: [0.0, 0.006, -0.045], sides: 12 });
});

/** Wake-up kit in a shallow basket: folded gown, towel, slippers, mug, sealed envelope. 0.62 x 0.42 m, stands on y = 0. */
export const wakeUpKit = prop((m, gown: number) => {
  const wire = M.steel(WARD.chrome);
  const [w, d, h] = [0.62, 0.42, 0.13];
  m.box(w, 0.008, d, M.plastic(0x8f9490), { at: [0, 0.004, 0], bevel: 0.002 });
  for (const y of [0.05, h]) m.tube([[-w / 2, y, -d / 2], [w / 2, y, -d / 2], [w / 2, y, d / 2], [-w / 2, y, d / 2], [-w / 2, y, -d / 2]], y === h ? 0.006 : 0.004, wire, { corner: 0.03 });
  for (let i = 0; i <= 10; i++) for (const s of [-1, 1]) m.box(0.004, h, 0.004, wire, { at: [(i / 10 - 0.5) * (w - 0.05), 0, (s * d) / 2], bevel: 0 });
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) m.box(0.004, h, 0.004, wire, { at: [(s * w) / 2, 0, (i / 6 - 0.5) * (d - 0.05)], bevel: 0 });
  for (let i = 0; i < 3; i++) m.plate(roundRect(0.3 - i * 0.008, 0.32, 0.03), 0.034, linen(i === 2 ? 0x9a988c : gown, { wear: 0.2 }), { at: [-0.13, 0.012 + i * 0.036, -0.02], rot: [-90, 0, 0], bevel: 0.013 });
  m.add(slippers(0x7a4a3a), { at: [0.17, 0.014, 0.02], rot: [0, 6, 0] });
  m.add(readThisFirst(), { at: [-0.12, 0.122, 0.0], rot: [0, -9, 0] });
});

/** Shelf of wake-up kits, one per berth: `cols` baskets by `rows` shelves, back at z = 0, 0.46 m deep */
export const kitShelf = prop((m, cols: number, rows: number) => {
  const [cw, rh] = [0.68, 0.42];
  const f = M.paint(0x5c6b72, { wear: 0.5 });
  const W = cols * cw;
  for (let i = 0; i <= cols; i++) if (i === 0 || i === cols || i % 2 === 0) for (const z of [0.03, 0.43]) m.box(0.035, rows * rh + 0.2, 0.035, f, { at: [(i / cols - 0.5) * W, 0, z], bevel: 0.006 });
  const gowns = [0x6f8790, 0x8a8468, 0x7a8a78, 0x8a7a80];
  for (let j = 0; j < rows; j++) {
    const y = 0.1 + j * rh;
    m.box(W, 0.025, 0.44, f, { at: [0, y, 0.23], bevel: 0.005 });
    m.box(W, 0.04, 0.012, M.steel(0x7f888b), { at: [0, y - 0.006, 0.452], bevel: 0.002 });
    for (let i = 0; i < cols; i++) {
      if ((i * 5 + j * 3) % 11 === 7) continue;
      m.add(wakeUpKit(gowns[(i + j * 2) % 4]), { at: [((i + 0.5) / cols - 0.5) * W, y + 0.025, 0.23] });
    }
  }
  m.box(W, 0.02, 0.44, f, { at: [0, 0.1 + rows * rh, 0.23] });
  m.print(print('kit-shelf', 512, 80, (g, w, h) => {
    g.fillStyle = '#c4c2b2';
    g.fillRect(0, 0, w, h);
    text(g, 'One each. Yes, the slippers fit.', w / 2, 53, 40, '#24343c', { align: 'center', maxW: w - 30 });
  }), 1.1, 0.172, { at: [0, 0.2 + rows * rh, 0.455] });
  m.box(1.14, 0.2, 0.012, M.paint(0x46555d), { at: [0, 0.1 + rows * rh, 0.44], bevel: 0.003 });
  m.solid(W, 0.1 + rows * rh, 0.46, [0, 0, 0.23]);
});

/** Dressing gown on a wall hook, back at z = 0, hook at y = 0, hangs 1.15 m down */
export const hangingGown = prop((m, color: number) => {
  const c = linen(color, { wear: 0.5 });
  m.box(0.05, 0.09, 0.012, brass(), { at: [0, -0.02, 0], bevel: 0.004 }).tube([[0, 0.02, 0.01], [0, 0.0, 0.05], [0, 0.03, 0.075]], 0.007, brass());
  m.surface(18, 14, (u, t) => {
    const v = 1 - t;
    const a = (u - 0.5) * Math.PI * 1.06;
    const fold = 0.016 * Math.sin(u * 32 + v * 3) * v;
    const half = 0.05 + 0.15 * Math.min(1, v * 3.4) + 0.05 * v;
    return [Math.sin(a) * half, -0.005 - v * 1.12 + 0.02 * Math.sin(u * 9), 0.012 + Math.max(0, Math.cos(a)) * (0.05 + 0.05 * Math.min(1, v * 3)) + fold + 0.006];
  }, c, { leaf: true });
  for (const s of [-1, 1]) m.tube([[s * 0.13, -0.16, 0.05], [s * 0.21, -0.36, 0.06], [s * 0.225, -0.62, 0.07]], 0.05, c, { r2: 0.062, sides: 9, segments: 8 });
  m.tube([[-0.03, -0.02, 0.07], [-0.02, -0.3, 0.115], [0.01, -0.56, 0.122]], 0.014, linen(0x9a988c), { sides: 5 }).tube([[0.03, -0.02, 0.07], [0.03, -0.3, 0.115], [0.01, -0.56, 0.122]], 0.014, linen(0x9a988c), { sides: 5 });
  m.tube([[-0.2, -0.56, 0.05], [-0.1, -0.57, 0.115], [0.02, -0.56, 0.13], [0.12, -0.57, 0.11], [0.2, -0.56, 0.05]], 0.012, linen(0x7a7462)).tube([[0.02, -0.56, 0.135], [0.03, -0.7, 0.135], [0.02, -0.84, 0.14]], 0.011, linen(0x7a7462));
});

/** Cubbyholes with the shoes people took off, a tag on every pair: `cols` x `rows` holes of 0.3 m, back at z = 0 */
export const shoeCubby = prop((m, cols: number, rows: number, seed: number) => {
  const wood = M.wood(0x6a5440, { wear: 0.6 });
  const [cw, rh, d] = [0.3, 0.21, 0.36];
  const [W, H] = [cols * cw, rows * rh];
  let s = seed * 4211 + 13;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  m.box(W + 0.05, 0.07, d, M.paint(TINT.iron), { at: [0, 0, d / 2], bevel: 0.01 });
  m.box(W, H, 0.012, wood, { at: [0, 0.07, 0.006], bevel: 0 });
  for (let i = 0; i <= cols; i++) m.box(0.02, H, d, wood, { at: [(i / cols - 0.5) * W, 0.07, d / 2], bevel: 0.003 });
  for (let j = 0; j <= rows; j++) m.box(W + 0.02, 0.02, d, wood, { at: [0, 0.06 + j * rh, d / 2], bevel: 0.003 });
  const colors = [0x3f2c20, 0x1f1c1a, 0x552c26, 0x333f4a, 0x6e6450, 0x3d4a3c, 0x67553a, 0x4a4a4c];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (r() < 0.12) continue;
    const c = colors[Math.floor(r() * colors.length)];
    const at: V3 = [((i + 0.5) / cols - 0.5) * W, 0.08 + j * rh, 0.21];
    m.add(shoes(c, Math.floor(r() * 3)), { at, rot: [0, 180 + (r() - 0.5) * 16, 0], scale: r() < 0.18 ? 0.62 : 0.92 });
    if (r() < 0.75) m.box(0.035, 0.05, 0.002, M.paper(0xaaa28c), { at: [at[0] + 0.05, at[1] + 0.02, d + 0.003], rot: [0, 0, (r() - 0.5) * 16], bevel: 0 });
  }
  m.solid(W, H + 0.08, d, [0, 0, d / 2]);
});

/** Pair of shoes, toes to +Z. `kind` 0 lace-ups, 1 boots, 2 canvas shoes with a white sole */
export const shoes = prop((m, color: number, kind: number) => {
  const up = kind === 2 ? linen(color, { wear: 0.6 }) : M.leather(color, { wear: 0.6, rough: 0.42 });
  for (const s of [-1, 1]) {
    const x = s * 0.055;
    const sole: V2[] = [...arc(0, 0.092, 0.041, 0, 180, 6), ...arc(0, -0.1, 0.034, 180, 360, 5)];
    m.plate(sole, kind === 1 ? 0.024 : 0.018, kind === 2 ? M.rubber(0xa09c90) : M.rubber(0x1c1816), { at: [x, 0, 0], rot: [-90, 180, 0], bevel: 0.004 });
    // Upper: from the toe back and up to the collar
    const high = kind === 1 ? 0.15 : 0.07;
    m.surface(9, 8, (u, v) => {
      const a = (u - 0.5) * Math.PI * 1.25 + Math.PI / 2;
      const z = 0.128 - v * 0.2;
      const top = 0.028 + 0.05 * Math.pow(v, 0.8) + (v > 0.55 ? (v - 0.55) * 2.2 * (high - 0.06) : 0);
      const wide = 0.039 * Math.sqrt(Math.max(0.03, Math.min(1, 1 - Math.pow(1 - v, 5)))) - 0.004 * v;
      return [x + Math.cos(a) * wide, 0.014 + Math.max(0, Math.sin(a)) * top, z];
    }, up, { leaf: true });
    m.lathe([[0.034, 0], [0.036, high * 0.5], [0.031, high], [0.027, high], [0.027, high * 0.4]], up, { at: [x, 0.016, -0.088], scale: [1, 1, 1.35], sides: 10 });
    if (kind !== 1) for (let i = 0; i < 3; i++) m.box(0.032, 0.004, 0.006, M.cloth(kind === 2 ? 0xa8a498 : 0x15120f), { at: [x, 0.07 - i * 0.009, 0.0 + i * 0.024], rot: [28, 0, 0], bevel: 0 });
  }
});

// ------------------------------------------------------------------ watching over them

const sleepScreen = print('sleep-screen', 512, 320, (g, w, h, rnd) => {
  g.fillStyle = '#05120c';
  g.fillRect(0, 0, w, h);
  text(g, 'Sleep watch', 18, 38, 30, '#8df0a8');
  text(g, 'Year 212 of 340', w - 18, 38, 24, '#5fb478', { align: 'right', weight: 400 });
  // Every light is ten people
  for (let y = 0; y < 13; y++) for (let x = 0; x < 40; x++) {
    const v = rnd();
    g.fillStyle = v > 0.985 ? '#e8b050' : `rgba(110,230,140,${0.3 + v * 0.6})`;
    g.beginPath();
    g.arc(24 + x * 11.9, 62 + y * 11.4, 3.4, 0, 7);
    g.fill();
  }
  [['Asleep', '39 999'], ['Awake', '0'], ['Pretending', '1']].forEach(([a, b], i) => {
    text(g, a, 18 + i * 168, 246, 24, '#5fb478', { weight: 400 });
    text(g, b, 18 + i * 168, 292, 44, i === 2 ? '#e8b050' : '#8df0a8');
  });
});

/** Standing console that watches the sleepers: round-shouldered desk with a green screen, 1.3 m wide, 1.45 m tall */
export const sleepConsole = prop((m) => {
  const body = M.paint(0x6d7f83, { wear: 0.55, rough: 0.4 });
  const dark = M.paint(0x343d41, { wear: 0.6 });
  // Side profile pushed across: foot, desk, screen hood
  const side: V2[] = [[-0.26, 0.08], [0.18, 0.08], [0.2, 0.72], [0.34, 0.84], [0.33, 0.9], [0.06, 0.985], [-0.02, 1.38], ...arc(-0.1, 1.36, 0.08, 15, 100, 5), [-0.26, 1.4]];
  m.plate(side, 1.2, body, { at: [0.6, 0, 0], rot: [0, -90, 0], bevel: 0.03 });
  m.box(1.08, 0.09, 0.4, dark, { at: [0, 0, -0.04], bevel: 0.015 });
  m.box(0.74, 0.43, 0.02, dark, { at: [0, 0.985, 0.048], rot: [-11.5, 0, 0], bevel: 0.006 });
  m.print(sleepScreen, 0.66, 0.4125, { at: [0, 1.2, 0.022], rot: [-11.5, 0, 0], glow: 1 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.lathe([[0.026, 0], [0.022, 0.016], [0, 0.017]], i % 2 ? brass() : M.plastic(0x1f2224), { at: [s * 0.47, 1.05 + i * 0.085, 0.052 - i * 0.018], rot: [78, 0, 0], sides: 12 });
  // Desk: keys, slider, tannoy microphone
  const tip: V3 = [17.5, 0, 0];
  m.box(0.5, 0.016, 0.16, dark, { at: [-0.12, 0.928, 0.2], rot: tip, bevel: 0.004 });
  for (let j = 0; j < 3; j++) for (let i = 0; i < 11; i++) m.box(0.032, 0.014, 0.032, M.plastic(i === 10 ? 0x7a3b28 : 0x99968a, { rough: 0.5 }), { at: [-0.32 + i * 0.04, 0.949 - (j - 1) * 0.0125, 0.2 + (j - 1) * 0.043], rot: tip, bevel: 0.005 });
  m.lathe([[0, 0], [0.045, 0], [0.045, 0.02], [0.012, 0.03]], M.cast(0x3a3a38), { at: [0.36, 0.925, 0.2], sides: 14 }).tube([[0.36, 0.95, 0.2], [0.36, 1.08, 0.19], [0.355, 1.13, 0.23]], 0.007, M.steel(WARD.chrome)).cyl(0.02, 0.05, M.steel(0x5a6062), { at: [0.355, 1.12, 0.22], rot: [55, 0, 0], sides: 10 });
  m.plate(crescent(0.055), 0.014, brass(), { at: [0, 0.5, 0.198] });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.box(0.26, 0.012, 0.02, dark, { at: [s * 0.36, 0.3 + i * 0.05, 0.19], rot: [-30, 0, 0], bevel: 0.003 });
  // Its back is what most people see of it: service panel, warm air, and the cables into the deck
  m.box(0.98, 0.62, 0.02, M.paint(0x7f9093, { wear: 0.5 }), { at: [0, 0.18, -0.268], bevel: 0.01 });
  for (let i = 0; i < 7; i++) m.box(0.62, 0.018, 0.016, dark, { at: [-0.1, 0.94 + i * 0.05, -0.27], rot: [28, 0, 0], bevel: 0.003 });
  for (const x of [-0.45, 0.45]) for (const y of [0.24, 0.72]) m.cyl(0.012, 0.012, M.steel(WARD.chrome), { at: [x, y, -0.275], rot: [-90, 0, 0], sides: 6 });
  m.box(0.09, 0.05, 0.02, M.glow(0x2f9a58, 0.9, 'pulse'), { at: [0.42, 1.2, -0.268], bevel: 0.006 });
  m.tube([[0.3, 0.3, -0.27], [0.32, 0.14, -0.4], [0.36, 0.02, -0.5], [0.6, 0.02, -0.72]], 0.024, M.rubber(0x24292c), { sides: 6, segments: 8 }).tube([[0.2, 0.3, -0.27], [0.18, 0.1, -0.38], [0.1, 0.018, -0.46], [-0.1, 0.018, -0.8]], 0.018, M.rubber(0x4a2a24), { sides: 6, segments: 8 });
  m.solid(1.24, 1.42, 0.56);
  m.light([0, 1.25, 0.6], 0x7ff0a0, 0.6, 2.6);
});

export const samples = (): Samples => ({
  'icicles': icicles(1.6, 0.5, 1),
  'ice drift': iceDrift(1.8, 0.4, 1),
  'frost prints': { width: 4.2, build: (s) => { s.lay(floorFrost(0), -1.2, 0, 1.8).lay(floorFrost(1), 0.9, 0.2, 1.6).lay(aislePaint(7), 0.9, 0.2, 1.4); } },
  'nitrogen tank': nitrogenTank(3.4),
  'nitrogen dolly': nitrogenDolly(),
  'dewar flask': dewarFlask(false),
  'dewar flask open': dewarFlask(true),
  'cold vent': coldVent(1.1, 0.6),
  'cold pipe': coldPipe(2.4, 0.09, true),
  'cold valve': coldValve(0.09),
  'cold elbow': coldElbow(0.09, true),
  'cold riser': coldRiser(2, 0.09),
  'aisle sign': aisleSign(7, 'Pods 4 200 to 4 420'),
  'quiet sign': quietSign(),
  'ssh stand': sshStand(),
  'ticket machine': ticketMachine(),
  'queue display': queueDisplay(),
  'visitor chair': visitorChair(0x4a5d58, 0),
  'visitor chair crossword': visitorChair(0x6a4438, 1),
  'visitor chair knitting': visitorChair(0x4a5058, 2),
  'memory wall': memoryWall(3.2, 2.5, 1),
  'wake-up kit': wakeUpKit(0x6f8790),
  'read this first': readThisFirst(),
  slippers: slippers(0x7a4a3a),
  'kit shelf': kitShelf(4, 4),
  'hanging gown': hangingGown(0x6a7a86),
  'shoe cubby': shoeCubby(6, 6, 2),
  'sleep console': sleepConsole(),
});
