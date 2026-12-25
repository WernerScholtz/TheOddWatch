import { fbm, mix, noise, smooth } from '../props/organic';
import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { type PrintRef, FONT, print, text } from '../stage/prints';
import type { Stage } from '../stage/stage';
import { type CeilingOptions, type Cell, type Level, Overlay, type Underside, evenly, hash, levels } from './ceilingsPlan';
import { type LampState, dishLamp, globeLamp, lanternLamp } from './ceilingsLamps';
import type { V2 } from './kit2';

/**
 * The crew's idea of outdoors: a grid of screens with an evening sky, which bends down to a glowing horizon along
 * the walls, with rooftops sawn out of plywood standing in front of it. Two hundred years on, some screens are
 * dead, some have lost their place, and one or two have been replaced with paint and a brush.
 */

export type SkyMood = 'evening' | 'dusk' | 'night' | 'morning';

export interface SkyOptions extends CeilingOptions {
  mood?: SkyMood;
  /** Light that falls from the sky into the hall, 1 = as the mood says. The screens themselves stay as bright. */
  fall?: number;
  /** Way to where the sun went down (world x, z). Screens on that side are warmer and brighter. */
  sun?: V2;
  /** Share of screens that have a fault. Default 0.14; more near a breach by itself */
  faults?: number;
  /** Size of a screen in metres. Default 2.4, or 3.2 in halls above 14 m */
  cell?: number;
  /** How far the horizon comes down the wall. Default: down to about 8 m over the deck, at least 1.1 m */
  horizon?: number;
  /** Rooftops in front of the horizon. Default true */
  rooftops?: boolean;
  /** Colour of the frame between the screens */
  frame?: number;
  /** Which lamps hang from it */
  lamp?: 'dish' | 'globe' | 'lantern';
  /** Metres between them. Default 13 */
  lampGap?: number;
}

interface SkyInk {
  zenith: V3;
  low: V3;
  lit: V3;
  shade: V3;
  horizon: string[];
  /** Light that falls from the screens, on the side of the sun and away from it */
  near: number;
  far: number;
  power: number;
  stars: number;
}

const INKS: Record<SkyMood, SkyInk> = {
  evening: {
    zenith: [48, 74, 128], low: [150, 116, 146], lit: [255, 190, 142], shade: [112, 92, 128],
    horizon: ['#ffc27c', '#f79a6c', '#c97a86', '#8a6f9c', '#5a6a9c'], near: 0xffc8a0, far: 0xa8a6d8, power: 0.92, stars: 26,
  },
  dusk: {
    zenith: [22, 32, 72], low: [70, 62, 112], lit: [198, 126, 138], shade: [44, 42, 78],
    horizon: ['#e88a5c', '#b8606c', '#7a5088', '#46467c', '#28325e'], near: 0xd89aa0, far: 0x7888d0, power: 0.85, stars: 120,
  },
  night: {
    zenith: [13, 20, 48], low: [30, 32, 70], lit: [84, 74, 112], shade: [20, 24, 52],
    horizon: ['#b0683c', '#7a4450', '#483860', '#262c56', '#141c3c'], near: 0xa88a9a, far: 0x5a70b8, power: 0.72, stars: 300,
  },
  morning: {
    zenith: [104, 146, 176], low: [186, 190, 184], lit: [250, 240, 216], shade: [142, 152, 164],
    horizon: ['#ffe6b8', '#f4d4b4', '#d4ccc4', '#aabcc4', '#88aabc'], near: 0xfff0d4, far: 0xc4d8e4, power: 0.95, stars: 0,
  },
};

/** Cells of the grid that one picture of the sky covers */
const PICTURE = 8;

const skyPicture = (mood: SkyMood): PrintRef => print(`ceil-sky-${mood}`, 768, 768, (g, w, h, rnd) => {
  const ink = INKS[mood];
  const n = 384;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const k = c.getContext('2d')!;
  const img = k.createImageData(n, n);
  const bank = (x: number, y: number): number => {
    const bend = fbm(x * 1.3 + 9, y * 1.3, 4) * 0.9;
    // Long banks of cloud, all drawn out the same way
    return fbm(x * 1.7 + bend, y * 4.1 + bend * 1.6, 1) * 0.72 + fbm(x * 6.2, y * 11, 7) * 0.28;
  };
  const P = 2.6;
  /** The last bit fades into what comes before the first, so that pictures join on all sides */
  const cover = (x: number, y: number): number => {
    const a = smooth(P * 0.72, P, x);
    const b = smooth(P * 0.72, P, y);
    const row = (v: number): number => (a > 0 ? bank(x, v) * (1 - a) + bank(x - P, v) * a : bank(x, v));
    return b > 0 ? row(y) * (1 - b) + row(y - P) * b : row(y);
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x / n) * P;
      const v = (y / n) * P;
      const d = cover(u, v);
      const a = smooth(0.47, 0.6, d);
      // Lit from below on the side of the sun
      const rim = Math.max(-1, Math.min(1, (d - cover(u + 0.03, v + 0.05)) * 9));
      const thick = smooth(0.52, 0.74, d);
      const light = Math.max(0, Math.min(1, 0.62 + rim * 0.55 - thick * 0.42));
      const base = 0.5 + 0.28 * Math.sin((u / P) * 6.283 + 1) * Math.cos((v / P) * 6.283);
      const brush = 1 + (noise(u * 38, v * 90, 5) - 0.5) * 0.09;
      const i = (y * n + x) * 4;
      for (let q = 0; q < 3; q++) img.data[i + q] = mix(mix(ink.zenith[q], ink.low[q], base * 0.7), mix(ink.shade[q], ink.lit[q], light), a * 0.94) * brush;
      img.data[i + 3] = 255;
    }
  }
  k.putImageData(img, 0, 0);
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, w, h);
  for (let i = 0; i < ink.stars; i++) {
    g.fillStyle = `rgba(255,246,226,${0.35 + rnd() * 0.6})`;
    const r = 0.7 + rnd() * rnd() * 1.6;
    g.beginPath();
    g.arc(rnd() * w, rnd() * h, r, 0, 7);
    g.fill();
  }
});

/** Glow that the wall is washed with, from the foot of the sky up; the ends meet */
const horizonPicture = (mood: SkyMood): PrintRef => print(`ceil-horizon-${mood}`, 768, 128, (g, w, h) => {
  const wash = g.createLinearGradient(0, h, 0, 0);
  INKS[mood].horizon.forEach((c, i, all) => wash.addColorStop(Math.pow(i / (all.length - 1), 1.25), c));
  g.fillStyle = wash;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 38; i++) {
    const y = h * (0.12 + hash(i, 3) * 0.66);
    const x = hash(i, 5) * w;
    const l = 40 + hash(i, 7) * 190;
    const t = 1.5 + hash(i, 9) * 5;
    for (const o of [-w, 0, w]) {
      const s = g.createLinearGradient(x + o - l / 2, 0, x + o + l / 2, 0);
      const c = hash(i, 11) > 0.4 ? '255,206,156' : '96,74,112';
      s.addColorStop(0, `rgba(${c},0)`);
      s.addColorStop(0.5, `rgba(${c},${0.22 + hash(i, 13) * 0.3})`);
      s.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = s;
      g.fillRect(x + o - l / 2, y, l, t);
    }
  }
});

/** Sawn rooftops, trees, a water tower and one rocket, 12 m of them; the ends meet */
const ROOFTOPS = print('ceil-rooftops', 1152, 128, (g, w, h) => {
  const ink = ['#23263a', '#2b2c42', '#1c2032'];
  const lamp = '#e8a860';
  const window = (x: number, y: number): void => {
    g.fillStyle = lamp;
    g.fillRect(x, y, 5, 7);
    g.fillStyle = '#1c2032';
    g.fillRect(x + 2, y, 1, 7);
  };
  const tree = (x: number, s: number): void => {
    g.fillStyle = '#1f2a30';
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      g.arc(x + (hash(x, k) - 0.5) * 30 * s, h - 24 * s - hash(x, k + 20) * 30 * s, (8 + hash(x, k + 40) * 7) * s, 0, 7);
      g.fill();
    }
    g.fillRect(x - 2, h - 26 * s, 4, 26 * s);
  };
  let x = 0;
  let i = 0;
  while (x < w - 6) {
    const wide = Math.min(w - x, 38 + hash(i, 1) * 56);
    const tall = 26 + hash(i, 2) * 40;
    const y = h - tall;
    g.fillStyle = ink[i % 3];
    g.fillRect(x, y, wide, tall);
    const kind = Math.floor(hash(i, 3) * 5);
    g.beginPath();
    if (kind === 0) {
      g.moveTo(x - 4, y);
      g.lineTo(x + wide / 2, y - 24);
      g.lineTo(x + wide + 4, y);
    } else if (kind === 1) {
      // Stepped gable
      for (let k = 0; k < 4; k++) g.rect(x + k * (wide / 9), y - (k + 1) * 6, wide - (k * 2 * wide) / 9, 7);
    } else if (kind === 2) {
      g.moveTo(x - 3, y);
      g.lineTo(x + 7, y - 17);
      g.lineTo(x + wide - 7, y - 17);
      g.lineTo(x + wide + 3, y);
    } else if (kind === 3) g.ellipse(x + wide / 2, y, wide / 2.4, 17, 0, Math.PI, 0);
    else g.rect(x + wide * 0.2, y - 9, wide * 0.6, 10);
    g.fill();
    if (hash(i, 4) > 0.35) g.fillRect(x + wide * (0.2 + hash(i, 5) * 0.5), y - 34, 7, 34);
    if (hash(i, 8) > 0.7) {
      g.fillRect(x + wide * 0.7, y - 44, 1.6, 40);
      for (const q of [0, 6, 12]) g.fillRect(x + wide * 0.7 - 7, y - 44 + q, 15, 1.4);
    }
    for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) if (hash(i * 9 + a, b + 60) > 0.66 && a * 13 + 14 < wide) window(x + 8 + a * 13, y + 9 + b * 15);
    x += wide + (hash(i, 6) > 0.6 ? 12 : 0);
    i++;
  }
  for (const [a, s] of [[92, 1], [402, 1.25], [431, 0.9], [760, 1.1], [1010, 0.85]]) tree(a, s);
  // Water tower, a church that nobody could agree on, and the rocket
  g.fillStyle = '#1c2032';
  g.fillRect(560, 40, 44, 34);
  g.beginPath();
  g.moveTo(554, 42);
  g.lineTo(582, 22);
  g.lineTo(610, 42);
  g.fill();
  for (const q of [563, 581, 598]) g.fillRect(q, 70, 3.4, 58);
  g.beginPath();
  g.moveTo(842, h);
  g.lineTo(842, 50);
  g.lineTo(856, 4);
  g.lineTo(870, 50);
  g.lineTo(870, h);
  g.fill();
  g.fillStyle = '#2b2c42';
  g.beginPath();
  g.moveTo(236, h - 20);
  g.quadraticCurveTo(230, 40, 248, 12);
  g.quadraticCurveTo(266, 40, 260, h - 20);
  g.lineTo(272, h);
  g.lineTo(224, h);
  g.fill();
  window(245, 46);
  // The cat was somebody's idea
  g.fillStyle = '#12141f';
  g.beginPath();
  g.ellipse(486, h - 74, 9, 6, 0, 0, 7);
  g.ellipse(495, h - 81, 5, 5, 0, 0, 7);
  g.fill();
  g.fillRect(476, h - 94, 2, 20);
  for (const q of [491, 497]) g.fillRect(q, h - 90, 2.4, 6);
});

const LOST = print('ceil-sky-lost', 192, 192, (g, w, h) => {
  g.fillStyle = '#16283c';
  g.fillRect(0, 0, w, h);
  const bars = ['#8c8a7a', '#8a7a34', '#3a7a7c', '#4a7444', '#7c4a72', '#7c3c34', '#34406e'];
  bars.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect((i * w) / 7, 0, w / 7 + 1, h * 0.6);
  });
  text(g, 'Looking for the sky', w / 2, h * 0.76, 19, '#d8d4c0', { font: FONT.sign, align: 'center' });
  text(g, 'Please stay outdoors', w / 2, h * 0.9, 15, '#a8a898', { font: FONT.sign, align: 'center' });
});

/** Painted on a board by somebody with a good heart and a big brush */
const BRUSHED = [0, 1].map((v) => print(`ceil-sky-brush-${v}`, 192, 192, (g, w, h, rnd) => {
  g.fillStyle = v ? '#51739a' : '#7a86a8';
  g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(${v ? '90,124,164' : '160,140,160'},${0.15 + rnd() * 0.3})`;
    g.lineWidth = 8 + rnd() * 12;
    const y = rnd() * h;
    const x = rnd() * w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 30 + rnd() * 50, y + (rnd() - 0.5) * 12);
    g.stroke();
  }
  const cloud = (x: number, y: number, s: number): void => {
    for (let i = 0; i < 12; i++) {
      g.fillStyle = `rgba(232,222,206,${0.55 + rnd() * 0.4})`;
      g.beginPath();
      g.ellipse(x + (rnd() - 0.5) * 62 * s, y + (rnd() - 0.5) * 18 * s, 16 * s, 12 * s, 0, 0, 7);
      g.fill();
    }
  };
  cloud(66, 128, 1.1);
  cloud(140, 60, 0.8);
  if (v) {
    g.strokeStyle = '#d8a43c';
    g.fillStyle = '#dcae48';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(52, 50, 20, 0, 7);
    g.fill();
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(52 + Math.cos(i * 0.7) * 27, 50 + Math.sin(i * 0.7) * 27);
      g.lineTo(52 + Math.cos(i * 0.7) * 38, 50 + Math.sin(i * 0.7) * 38);
      g.stroke();
    }
    g.strokeStyle = '#4a3220';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(52, 52, 10, 0.4, 2.7);
    g.stroke();
    for (const x of [45, 59]) g.fillRect(x - 1, 42, 4, 5);
  } else {
    g.strokeStyle = '#38303a';
    g.lineWidth = 3;
    for (const [x, y] of [[120, 118], [140, 128], [104, 132]]) {
      g.beginPath();
      g.moveTo(x - 9, y - 5);
      g.quadraticCurveTo(x - 4, y - 8, x, y);
      g.quadraticCurveTo(x + 4, y - 8, x + 9, y - 5);
      g.stroke();
    }
  }
}));

/** Glass gone over a dead screen */
const CRACK = print('ceil-sky-crack', 192, 192, (g, w, h, rnd) => {
  const [cx, cy] = [w * 0.62, h * 0.4];
  g.strokeStyle = 'rgba(190,204,214,0.5)';
  for (let i = 0; i < 11; i++) {
    let a = (i / 11) * 6.283 + rnd() * 0.3;
    let [x, y] = [cx, cy];
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 7; k++) {
      a += (rnd() - 0.5) * 0.7;
      x += Math.cos(a) * 18;
      y += Math.sin(a) * 18;
      g.lineTo(x, y);
    }
    g.stroke();
  }
});

/** Space behind a screen that is gone: struts, a junction box, plugs that hang down */
const emptyBay = prop((m, size: number, v: number) => {
  for (let i = 0; i < v; i++) m.random();
  const r = m.random.bind(m);
  const h = size / 2;
  const iron = M.steel(0x4a4f51, { wear: 0.8 });
  for (const x of [-0.25, 0.25]) m.box(0.05, 0.05, size, iron, { at: [x * size, 0.06, 0], bevel: 0 });
  m.box(0.34, 0.12, 0.26, M.paint(0x5c625c, { wear: 0.7 }), { at: [h * 0.3, 0, -h * 0.35], bevel: 0.012 });
  const tone = [0x17191a, 0x4a1f18, 0x24343c, 0x5a4a20];
  for (let i = 0; i < 5; i++) {
    const [x, z] = [(r() - 0.5) * size * 0.7, (r() - 0.5) * size * 0.7];
    const l = 0.4 + r() * 0.9;
    m.tube([[h * 0.3, 0.05, -h * 0.35], [(x + h * 0.3) / 2, -0.12, z / 2 - h * 0.2], [x, -l * 0.55, z], [x + 0.05, -l, z + 0.04]], 0.012, M.rubber(tone[i % 4]), { sides: 4, segments: 10 });
    m.box(0.05, 0.07, 0.035, M.plastic(0xa8a496), { at: [x + 0.05, -l - 0.06, z + 0.04], bevel: 0 });
  }
});

/** A screen that hangs by two corners, its back showing */
const slipped = prop((m, size: number) => {
  const s = size - 0.12;
  m.box(s, 0.05, s, M.paint(0x4c5252, { wear: 0.6 }), { at: [0, 0, s / 2], bevel: 0.012 });
  m.box(s * 0.96, 0.02, s * 0.96, M.gloss(0x0d1116, { rough: 0.12 }), { at: [0, -0.018, s / 2], bevel: 0 });
  m.print(CRACK, s * 0.94, s * 0.94, { at: [0, -0.021, s / 2], rot: [90, 0, 0] });
  for (const x of [-0.3, 0.3]) m.box(0.1, 0.05, s * 0.8, M.steel(0x6a7072, { wear: 0.6 }), { at: [x * s, 0.05, s / 2], bevel: 0 });
  m.box(0.4, 0.08, 0.3, M.plastic(0x33383a), { at: [0, 0.05, s * 0.6], bevel: 0.01 });
  m.tube([[0.1, 0.1, s * 0.6], [0.3, 0.5, s * 0.4], [0.35, 0.3, 0.1]], 0.014, M.rubber(0x17191a), { sides: 4 });
});

type Fault = 'none' | 'dead' | 'faulty' | 'lost' | 'astray' | 'brushed' | 'empty' | 'slipped';

const wrap = (i: number): number => ((i % PICTURE) + PICTURE) % PICTURE;

/** Screens with an evening sky over every hall that asks for one */
export function skyCeiling(stage: Stage, opts: SkyOptions = {}): Underside {
  const [level] = levels(stage, opts.where, 'hall');
  const mood = opts.mood ?? 'evening';
  const fall = opts.fall ?? (mood === 'night' ? 0.4 : 1);
  const ink = INKS[mood];
  const high = level.y;
  const size = opts.cell ?? (high > 14 ? 3.2 : 2.4);
  const drop = opts.horizon ?? Math.min(5.5, Math.max(1.15, high - 8.4));
  const out = Math.max(1.05, drop * 0.62);
  const over = new Overlay(stage, level.y);
  const sky = skyPicture(mood);
  const [sx, sz] = opts.sun ?? [-1, 0.25];
  const sl = Math.hypot(sx, sz) || 1;
  const span = Math.hypot(stage.terrain.halfW, stage.terrain.halfD) * 0.75;
  /** 0 away from the sun .. 1 towards it */
  const warm = (x: number, z: number): number => Math.max(0, Math.min(1, 0.5 + (x * sx + z * sz) / sl / span / 2));
  const tint = (x: number, z: number, k = 1): number => {
    const t = warm(x, z);
    const c = [mix(0.58, 1, t), mix(0.7, 0.96, t), mix(1, 0.9, t)].map((v) => Math.round(Math.sqrt(Math.min(1, v * k)) * 255));
    return (c[0] << 16) | (c[1] << 8) | c[2];
  };

  const cells = level.cells(size, out - 0.35);
  const faults = faultsOf(cells, opts.faults ?? 0.14, opts.density ?? 1);
  screens(over, cells, faults, size, sky, ink, tint);
  frame(over, cells, size, opts.frame ?? 0x8f8a7c);
  if (!level.roof) horizon(over, level, mood, drop, out, warm, tint, opts.rooftops ?? true, fall);

  // Light from the screens themselves: one lamp for every block of sixteen that still has some alive
  const blocks = new Map<string, { x: number; z: number; n: number; lit: number }>();
  for (const c of cells) {
    const key = `${c.i >> 2},${c.j >> 2}`;
    const b = blocks.get(key) ?? { x: 0, z: 0, n: 0, lit: 0 };
    if (c.d < 0.4) continue;
    b.x += c.x;
    b.z += c.z;
    b.n++;
    const f = faults.get(c);
    b.lit += f === 'none' || f === 'astray' ? 1 : f === 'faulty' || f === 'lost' ? 0.6 : 0;
    blocks.set(key, b);
  }
  for (const b of blocks.values()) {
    if (b.lit < 5) continue;
    const [x, z] = [b.x / b.n, b.z / b.n];
    const t = warm(x, z);
    const share = Math.min(1, b.lit / 13) * ink.power * (size / 2.4);
    over.light(x, -0.5, z, blend(ink.far, ink.near, t), fall * (1.7 + high * 0.15) * share * mix(0.85, 1.15, t), 11 + high * 0.85);
  }

  if (opts.lamps !== false) hangLamps(over, level, opts, high);
  over.done();
  return () => level.y - 0.3;
}

function faultsOf(cells: Cell[], share: number, density: number): Map<Cell, Fault> {
  const out = new Map<Cell, Fault>();
  let slippedNow = 9;
  for (const c of cells) {
    // Faults come in patches, where one feeder went
    const patch = noise(c.i * 0.31, c.j * 0.31, 8);
    const near = Math.max(0, 1 - c.hive / 13);
    const p = share * density * (0.35 + smooth(0.45, 0.75, patch) * 2.4) + near * 0.75;
    slippedNow++;
    if (hash(c.i, c.j) > p) {
      out.set(c, 'none');
      continue;
    }
    const k = hash(c.i, c.j, 5);
    let f: Fault = k < 0.38 ? 'dead' : k < 0.54 ? 'faulty' : k < 0.62 ? 'lost' : k < 0.74 ? 'astray' : k < 0.84 ? 'brushed' : k < 0.95 ? 'empty' : 'slipped';
    if (near > 0.2 && (f === 'lost' || f === 'brushed' || f === 'astray')) f = k < 0.7 ? 'empty' : 'dead';
    if (f === 'slipped' && (!c.whole || slippedNow < 9)) f = 'empty';
    if (f === 'slipped') slippedNow = 0;
    out.set(c, f);
  }
  return out;
}

const DARK = M.gloss(0x10151c, { rough: 0.16, wear: 0.4 });
const PLENUM = M.paint(0x101315, { rough: 0.95, wear: 0.2 });
const DOWN: V3 = [0, -1, 0];

function screens(over: Overlay, cells: Cell[], faults: Map<Cell, Fault>, size: number, sky: PrintRef, ink: SkyInk, tint: (x: number, z: number, k?: number) => number): void {
  const h = size / 2;
  /** Screens lie a little higher than the bottom of their frame */
  const Y = -0.11;
  for (const c of cells) {
    const f = faults.get(c)!;
    const face = (y: number, k = h): [V3, V3, V3, V3] => [[c.x + k, y, c.z + k], [c.x - k, y, c.z + k], [c.x - k, y, c.z - k], [c.x + k, y, c.z - k]];
    // Every repeat is shifted sideways, so that no two stand next to each other
    const window = (i: number, j: number): [number, number, number, number] => {
      const u = wrap(-i + Math.floor(j / PICTURE) * 3);
      const v = wrap(j);
      return [u / PICTURE, v / PICTURE, (u + 1) / PICTURE, (v + 1) / PICTURE];
    };
    const age = 0.86 + hash(c.i, c.j, 2) * 0.14;
    if (f === 'none' || f === 'faulty') over.picture(sky, face(Y), DOWN, { glow: ink.power * 1.05, mode: f === 'faulty' ? 'faulty' : 'steady', tint: tint(c.x, c.z, age), uv: window(c.i, c.j) });
    else if (f === 'astray') over.picture(sky, face(Y), DOWN, { glow: ink.power * 1.05, mode: 'screen', tint: tint(c.x, c.z, 0.8), uv: window(c.j + 3, c.i + 5) });
    else if (f === 'lost') over.picture(LOST, face(Y), DOWN, { glow: 0.55, mode: 'screen' });
    else if (f === 'brushed') {
      over.quad(M_BOARD, face(Y + 0.004), DOWN);
      over.picture(BRUSHED[Math.floor(hash(c.i, c.j, 9) * 2)], face(Y - 0.004, h - 0.07), DOWN);
    } else if (f === 'dead') {
      over.quad(DARK, face(Y), DOWN);
      if (hash(c.i, c.j, 7) > 0.55) over.picture(CRACK, face(Y - 0.004, h - 0.06), DOWN);
    } else {
      over.quad(PLENUM, face(-0.008), DOWN);
      over.hang(emptyBay(size, Math.floor(hash(c.i, c.j, 3) * 3)), c.x, c.z, Math.floor(hash(c.i, c.j, 4) * 4) * 90, -0.1);
      if (f === 'slipped') over.hang(slipped(size), c.x, c.z - h + 0.05, 0, -0.14, { tip: 52 });
    }
  }
}

const M_BOARD = M.wood(0x8a7a5c, { wear: 0.6 });

/** Light bars between all screens, a heavy one every fourth, with hangers where they cross */
function frame(over: Overlay, cells: Cell[], size: number, color: number): void {
  const thin = M.paint(color, { wear: 0.45, rough: 0.55 });
  const thick = M.paint(color, { wear: 0.6, rough: 0.5 });
  const key = (i: number, j: number): number => j * 4096 + i;
  const has = new Map<number, Cell>(cells.map((c) => [key(c.i, c.j), c]));
  const h = size / 2;
  const every = 4;
  for (const across of [false, true]) {
    // Collect the edges of one direction, then join those in a row
    const edges = new Map<number, Set<number>>();
    for (const c of cells) {
      const [line, at] = across ? [c.i, c.j] : [c.j, c.i];
      for (const o of [0, 1]) (edges.get(line + o) ?? edges.set(line + o, new Set()).get(line + o)!).add(at);
    }
    for (const [line, set] of edges) {
      const heavy = line % every === 0;
      const at = [...set].sort((a, b) => a - b);
      for (let k = 0; k < at.length; ) {
        let e = k;
        while (e + 1 < at.length && at[e + 1] === at[e] + 1 && e - k < 5) e++;
        const c = has.get(across ? key(line, at[k]) : key(at[k], line)) ?? has.get(across ? key(line - 1, at[k]) : key(at[k], line - 1))!;
        const l = (at[e] - at[k] + 1) * size;
        const x0 = across ? c.x + (c.i === line ? -h : h) : c.x - h;
        const z0 = across ? c.z - h : c.z + (c.j === line ? -h : h);
        const [y, w, d, b] = heavy ? [across ? -0.36 : -0.345, 0.24, 0.36, 0.025] : [across ? -0.165 : -0.16, 0.085, 0.07, 0];
        over.bar(heavy ? thick : thin, [x0, y, z0], [across ? x0 : x0 + l, y, across ? z0 + l : z0], w, d, b);
        k = e + 1;
      }
    }
  }
  // Plates with bolts where the heavy ones cross
  for (const c of cells) if (c.i % every === 0 && c.j % every === 0 && c.d > 0.4) over.hang(knot(color), c.x - h, c.z - h, 0, -0.37);
}

const knot = prop((m, color: number) => {
  m.box(0.52, 0.03, 0.52, M.paint(color, { wear: 0.8 }), { at: [0, -0.02, 0], bevel: 0.008 });
  for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) m.cyl(0.026, 0.024, M.steel(0x7c8284, { wear: 0.7 }), { at: [x, -0.042, z], sides: 6, bevel: 0 });
});

/** Sky that bends down to the walls, the trough its light comes from, and the rooftops in front */
function horizon(over: Overlay, level: Level, mood: SkyMood, drop: number, out: number, warm: (x: number, z: number) => number, tint: (x: number, z: number, k?: number) => number, rooftops: boolean, fall: number): void {
  const pic = horizonPicture(mood);
  const ink = INKS[mood];
  const STEPS = 5;
  /** Quarter ellipse from the foot (0) up to the screens (1) */
  const curve = (t: number): V2 => {
    const a = (t * Math.PI) / 2;
    return [0.1 + (out - 0.1) * (1 - Math.cos(a)), -drop + (drop - 0.13) * Math.sin(a)];
  };
  const trim = M.paint(0x57564e, { wear: 0.6 });
  const ledge = M.paint(0x3c4142, { wear: 0.6 });
  const metres = 12;
  for (const line of level.lines(0.12)) {
    const n = 8;
    const list = evenly(line, metres / n);
    for (let i = 0; i < list.length - 1; i++) {
      const [a, b] = [list[i], list[i + 1]];
      const near = level.hive(a.x, a.z);
      const dark = near < 9 && hash(i, 3, line.length) > near / 11;
      const dead = dark || hash(i >> 1, 9, line.length) > 0.95;
      const k = i % n;
      for (let q = 0; q < STEPS; q++) {
        const [o0, y0] = curve(q / STEPS);
        const [o1, y1] = curve((q + 1) / STEPS);
        const at = (p: typeof a, o: number, y: number): V3 => [p.x + p.nx * (o - 0.12), y, p.z + p.nz * (o - 0.12)];
        const l = Math.hypot(o1 - o0, y1 - y0);
        const normal: V3 = [(a.nx * (y1 - y0)) / l, -(o1 - o0) / l, (a.nz * (y1 - y0)) / l];
        if (dead) {
          over.quad(DARK, [at(a, o0, y0), at(b, o0, y0), at(b, o1, y1), at(a, o1, y1)], normal);
          continue;
        }
        const t = tint(a.x, a.z, 0.94);
        const left: V3 = at(a, o0, y0);
        const right: V3 = at(b, o0, y0);
        // Which end is on the left depends on the way the line runs
        const flip = (b.x - a.x) * a.nz - (b.z - a.z) * a.nx < 0;
        const quad: [V3, V3, V3, V3] = flip ? [right, left, at(a, o1, y1), at(b, o1, y1)] : [left, right, at(b, o1, y1), at(a, o1, y1)];
        over.picture(pic, quad, normal, { glow: ink.power * mix(1.25, 0.95, q / STEPS), tint: t, uv: flip ? [(k + 1) / n, q / STEPS, k / n, (q + 1) / STEPS] : [k / n, q / STEPS, (k + 1) / n, (q + 1) / STEPS] });
      }
      // Seams of the panels, and light on the wall and the street below
      if (i % 2 === 0) for (let q = 0; q < STEPS; q++) {
        const [o0, y0] = curve(q / STEPS);
        const [o1, y1] = curve((q + 1) / STEPS);
        const c = (o: number, y: number, s: number): V3 => [a.x + a.nx * (o - 0.12) - a.nz * s, y, a.z + a.nz * (o - 0.12) + a.nx * s];
        over.quad(trim, [c(o0 + 0.03, y0, -0.03), c(o0 + 0.03, y0, 0.03), c(o1 + 0.02, y1 - 0.02, 0.03), c(o1 + 0.02, y1 - 0.02, -0.03)], [a.nx, -0.3, a.nz]);
      }
      if (!dead && i % 8 === 1) {
        const [x, z] = [a.x + a.nx * 0.9, a.z + a.nz * 0.9];
        over.light(x, -drop + 0.25, z, blend(0xc08aa0, 0xffa868, warm(x, z)), fall * (2 + drop * 0.3), 10 + drop, [a.nx * 0.55, -0.8, a.nz * 0.55]);
      }
      if (rooftops && !dead) {
        const o = 0.42 + drop * 0.05;
        const tall = Math.min(1.35, 0.45 + drop * 0.18);
        const flip = (b.x - a.x) * a.nz - (b.z - a.z) * a.nx < 0;
        const [p, r] = flip ? [b, a] : [a, b];
        const at = (s: typeof a, y: number): V3 => [s.x + s.nx * o, y, s.z + s.nz * o];
        over.picture(ROOFTOPS, [at(p, -drop - 0.03), at(r, -drop - 0.03), at(r, -drop + tall), at(p, -drop + tall)], [a.nx, 0, a.nz], { uv: flip ? [(k + 1) / n, 0, k / n, 1] : [k / n, 0, (k + 1) / n, 1] });
      }
    }
    // The trough: a painted ledge that hides the wall's head
    const w = 0.58 + drop * 0.06;
    over.sweep(line, [[-0.5, -drop - 0.34], [w - 0.16, -drop - 0.34], [w - 0.05, -drop - 0.24], [w, -drop - 0.2], [w, -drop + 0.05], [w - 0.05, -drop + 0.05], [w - 0.05, -drop - 0.03], [-0.3, -drop - 0.03]], ledge, 0, { bevel: 0.015, ends: true });
    over.sweep(line, [[w - 0.012, -drop - 0.06], [w + 0.025, -drop - 0.05], [w + 0.025, -drop + 0.02], [w - 0.012, -drop + 0.03]], M_BRASS, 0, { bevel: 0, ends: false });
    // Where the bent sky meets the flat one
    over.sweep(line, [[out - 0.28, -0.2], [out + 0.02, -0.2], [out + 0.02, -0.06], [out - 0.28, -0.06]], trim, 0, { bevel: 0.012, ends: false });
  }
}

const M_BRASS = M.steel(0x8a6c3a, { wear: 0.6, rough: 0.4 });

const blend = (a: number, b: number, t: number): number => {
  const k = (s: number): number => Math.round(mix((a >> s) & 255, (b >> s) & 255, t)) << s;
  return k(16) | k(8) | k(0);
};

/** Street lamps that hang from the frame, in a zigzag along the middle of the hall */
function hangLamps(over: Overlay, level: Level, opts: SkyOptions, high: number): void {
  const kind = opts.lamp ?? 'dish';
  // Low halls: just under the frame. High halls: down where the street is, but out of the player's way
  const drop = Math.min(high - 7, Math.max(1.5, high - 10.5));
  let n = 0;
  for (const p of level.spots(opts.lampGap ?? 13, 2.4)) {
    if (over.stage.keepSeen.some((k) => k.high && Math.hypot(p.x - k.x, p.z - k.z) < k.r)) continue;
    const state: LampState = hash(p.x, p.z) > 0.93 ? 'dead' : hash(p.x, p.z) > 0.84 ? 'faulty' : 'lit';
    if (!level.clear(p.x, p.z, 0.8, drop + 0.4)) continue;
    const d = Math.round(drop * 10) / 10;
    const model = kind === 'globe' ? globeLamp(d, 3, state) : kind === 'lantern' ? lanternLamp(d, state) : dishLamp(d, [0x2f4d43, 0x6e2f26, 0x3a4450][n % 3], state, 0xffc88c, high > 14 ? 0.62 : 0.46);
    over.hang(model, p.x, p.z, hash(p.z, p.x) * 90, -0.12);
    n++;
  }
}
