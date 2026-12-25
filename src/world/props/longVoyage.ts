import { type Matter, M } from '../stage/matter';
import type { Spot } from '../stage/stage';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, type PrintRef, print, printsBy, scuff, text } from '../stage/prints';
import { shipFigure } from './commandFittings';
import { dice, gear, ring } from './industryKit';
import type { Samples } from './library';

/**
 * How far it is. A chart of the whole crossing in brass and enamel, as large as a house, on the wall over the window
 * well, with a ship on it that moves half a millimetre a day; the eight ships that had the name before this one, hung
 * from the ceiling as in a harbour church; and the constellations the night watch had to make up, because the old
 * ones had come apart by then.
 */

type G = CanvasRenderingContext2D;
type V2 = [number, number];
const TAU = Math.PI * 2;
const BRASS = M.polished(0xb48c42, { rough: 0.28, wear: 0.35 });
const OLD_BRASS = M.polished(0x8a6a34, { rough: 0.4, wear: 0.5 });
const WALNUT = M.wood(0x4a2f1c, { rough: 0.4, wear: 0.5 });
const DARK = M.wood(0x2c1c12, { rough: 0.45, wear: 0.4 });
const ROPE = M.cloth(0x8a7654);
const STEEL = M.steel(0x8a9094, { wear: 0.4 });
const IVORY = '#e9dcb8';

// ================================================================== the chart

/** Years the crossing takes, and the one it is */
const WHOLE = 340;
const NOW = 212;
export const CHART = { w: 74, h: 14.6 } as const;

/** Where a year is on the wall */
const course = (year: number): V2 => {
  const t = year / WHOLE;
  return [-26 + 53 * t, 5.4 + 3.2 * t + 2.5 * Math.sin(t * TAU * 1.02 + 0.2)];
};
const heading = (year: number): number => {
  const [a, b] = [course(year - 1), course(year + 1)];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
};

/** The dark, with the river of stars in it, enamelled in one go and never quite even */
const night = print('chart-night', 1480, 292, (g, w, h, rnd) => {
  const back = g.createLinearGradient(0, 0, w, h);
  back.addColorStop(0, '#16294a');
  back.addColorStop(0.5, '#101d38');
  back.addColorStop(1, '#1a2140');
  g.fillStyle = back;
  g.fillRect(0, 0, w, h);
  const cloud = (x: number, y: number, r: number, c: string, a: number): void => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, c + Math.round(a * 255).toString(16).padStart(2, '0'));
    f.addColorStop(1, c + '00');
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 260; i++) {
    const t = rnd();
    const y = h * (0.94 - 0.8 * t) + (rnd() - 0.5) * 90;
    cloud(t * w, y, 26 + rnd() * 70, ['#4a6a9a', '#7a6aa0', '#b89a78', '#3a5a8a', '#94809a'][i % 5], 0.05 + rnd() * 0.08);
  }
  for (let i = 0; i < 60; i++) cloud(rnd() * w, h * (0.94 - 0.8 * rnd()), 10 + rnd() * 26, '#0a1020', 0.2);
  for (let i = 0; i < 1500; i++) {
    const t = rnd();
    const y = i % 3 ? h * (0.94 - 0.8 * t) + (rnd() - 0.5) * 120 * rnd() : rnd() * h;
    g.fillStyle = ['#e9dcb8', '#c8d4ea', '#f0c890'][i % 3];
    g.globalAlpha = 0.25 + rnd() * 0.65;
    const s = rnd() < 0.06 ? 2.2 : 1.1;
    g.fillRect(t * w, y, s, s);
  }
  g.globalAlpha = 1;
});

/** A line of the officers' own lettering, and what it says under it */
const serif = printsBy((k: string) => {
  const [big, small] = k.split('|');
  return print(`chart-${big}`, 420, small ? 118 : 74, (g, w) => {
    text(g, big, w / 2, 56, 58, IVORY, { font: FONT.serif, weight: 700, align: 'center', maxW: w - 8 });
    if (small) text(g, small, w / 2, 100, 30, '#c9b88c', { font: FONT.serif, weight: 400, align: 'center', maxW: w - 8 });
  });
});
/** What Patch has added with the brush for railings */
const brush = printsBy((k: string) => {
  const rows = k.split('|');
  return print(`chart-brush-${rows[0]}`, 420, 58 * rows.length + 12, (g, w, _h, rnd) => {
    rows.forEach((s, i) => text(g, s, w / 2 + (rnd() - 0.5) * 8, 50 + i * 58, 50, '#f2e6c4', { font: FONT.marker, weight: 700, align: 'center', maxW: w - 12, tilt: (rnd() - 0.5) * 1.6 }));
  });
});

/** The other end. The office was going to send a picture of it. */
const thePlace = print('chart-the-place', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#ded8c6';
  g.beginPath();
  g.arc(w / 2, h / 2, 254, 0, TAU);
  g.fill();
  g.save();
  g.clip();
  const line = (c: string, t: number, pts: V2[]): void => {
    g.strokeStyle = c;
    g.lineCap = g.lineJoin = 'round';
    // Three goes at it, as with a brush for railings
    for (let k = 0; k < 3; k++) {
      g.lineWidth = t * (0.7 + rnd() * 0.4);
      g.beginPath();
      pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + (rnd() - 0.5) * 4, y + (rnd() - 0.5) * 4));
      g.stroke();
    }
  };
  // Grass, all the way across and a little over the edge
  g.fillStyle = '#5c8a4c';
  g.beginPath();
  g.moveTo(0, 372);
  for (let x = 0; x <= w; x += 32) g.lineTo(x, 366 - Math.sin(x * 0.012) * 26 + (rnd() - 0.5) * 8);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.fill();
  for (let i = 0; i < 40; i++) line('#46713a', 4, [[rnd() * w, 380 + rnd() * 110], [rnd() * 12 + i * 12.6, 372 + rnd() * 20]].map(([x, y], k, a) => (k ? [a[0][0] + 5, a[0][1] - 16] : [x, y])) as V2[]);
  // A sun that is pleased to see everybody
  g.fillStyle = '#e8b23c';
  g.beginPath();
  g.arc(382, 128, 46, 0, TAU);
  g.fill();
  for (let i = 0; i < 12; i++) line('#e8b23c', 9, [[382 + Math.cos(i * 0.524) * 60, 128 + Math.sin(i * 0.524) * 60], [382 + Math.cos(i * 0.524) * 84, 128 + Math.sin(i * 0.524) * 84]]);
  line('#4a3420', 6, [[366, 118], [367, 120]]);
  line('#4a3420', 6, [[398, 118], [399, 120]]);
  line('#4a3420', 6, [[362, 138], [374, 150], [392, 150], [402, 138]]);
  // House, with a door that fits everybody
  g.fillStyle = '#b8503c';
  g.fillRect(96, 234, 150, 116);
  line('#7a2e20', 12, [[80, 238], [170, 158], [262, 238], [80, 238]]);
  g.fillStyle = '#3f6f9e';
  g.fillRect(150, 280, 42, 70);
  g.fillStyle = '#f0d890';
  g.fillRect(110, 256, 28, 28);
  g.fillRect(206, 256, 28, 28);
  line('#8a8478', 8, [[222, 196], [222, 168]]);
  line('#8a8478', 5, [[222, 160], [236, 146], [228, 130], [246, 112]]);
  // A tree. He has only seen pictures.
  line('#6a4a2c', 16, [[430, 366], [432, 288]]);
  for (const [x, y] of [[430, 262], [404, 280], [458, 278], [432, 236]] as const) { g.fillStyle = '#3f7a44'; g.beginPath(); g.arc(x, y, 34, 0, TAU); g.fill(); }
  // Everybody
  const person = (x: number, y: number, s: number, c: string): void => {
    line(c, 7 * s, [[x, y], [x, y - 40 * s]]);
    line(c, 6 * s, [[x - 14 * s, y + 24 * s], [x, y], [x + 14 * s, y + 24 * s]]);
    line(c, 6 * s, [[x - 20 * s, y - 40 * s], [x, y - 26 * s], [x + 20 * s, y - 42 * s]]);
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y - 52 * s, 12 * s, 0, TAU);
    g.fill();
  };
  ['#2a4a7a', '#8a2e2a', '#2f5a4a', '#7a5a2a', '#5a3a6a', '#26303a'].forEach((c, i) => person(226 + i * 34 + (i % 2) * 6, 402 + (i % 3) * 9, [1, 0.94, 1.05, 0.9, 1, 0.6][i], c));
  // And one that is square, with a mop
  g.fillStyle = '#c8862c';
  g.fillRect(108, 384, 34, 34);
  g.fillRect(114, 362, 22, 18);
  line('#26303a', 6, [[114, 420], [114, 440]]);
  line('#26303a', 6, [[136, 420], [136, 440]]);
  line('#6a4a2c', 5, [[150, 356], [158, 438]]);
  line('#c8c0a8', 9, [[150, 442], [158, 436], [166, 444]]);
  g.restore();
});

/** Outlines of the land one sees when the ship leaves, on a disc of one metre */
const LAND: V2[][] = [
  [[-0.2, 0.42], [0.02, 0.46], [0.2, 0.4], [0.3, 0.2], [0.46, 0.16], [0.34, 0], [0.28, -0.24], [0.16, -0.46], [0.06, -0.5], [-0.02, -0.26], [-0.04, -0.04], [-0.28, 0.02], [-0.38, 0.16], [-0.32, 0.32]],
  [[-0.24, 0.54], [-0.1, 0.52], [0.06, 0.56], [0.28, 0.5], [0.44, 0.5], [0.52, 0.62], [0.4, 0.8], [0.2, 0.9], [0.06, 0.86], [-0.04, 0.72], [-0.18, 0.68]],
  [[-0.92, 0.12], [-0.78, 0.18], [-0.68, 0.02], [-0.72, -0.2], [-0.82, -0.4], [-0.9, -0.28]],
  [[-0.62, 0.72], [-0.44, 0.76], [-0.4, 0.86], [-0.52, 0.82]],
  [[0.4, -0.18], [0.46, -0.2], [0.44, -0.36], [0.37, -0.34]],
];

/** Half a ball standing out of the wall, for worlds one flies past; `depth` squeezes it flat */
const world = (m: Model, x: number, y: number, r: number, mat: Matter, depth = 0.35): void => void m.surface(26, 9, (u, v) => {
  const a = u * TAU;
  const q = (1 - v) * (Math.PI / 2);
  return [x + Math.cos(a) * Math.sin(q) * r, y + Math.sin(a) * Math.sin(q) * r, 0.2 + Math.cos(q) * r * depth];
}, mat);

/**
 * The long chart: 74 x 14.6 m, foot at y = 0, back at z = 0. Every year of the crossing has a mark and a lamp of its
 * own. Two hundred and twelve are lit.
 */
export const longChart = prop((m) => {
  const { w: W, h: H } = CHART;
  const r = dice(212);
  // Enamel in panels as they came through the door, and seams of brass
  m.box(W, H, 0.12, M.paint(0x121c32, { rough: 0.4, wear: 0.2 }), { at: [0, 0, 0.06], bevel: 0 });
  m.print(night, W, H, { at: [0, H / 2, 0.128], glow: 0.2 });
  for (let i = 1; i < 14; i++) m.box(0.035, H, 0.02, OLD_BRASS, { at: [-W / 2 + (W / 14) * i, 0, 0.135], bevel: 0 });
  for (const y of [H / 3, (2 * H) / 3]) m.box(W, 0.035, 0.02, OLD_BRASS, { at: [0, y, 0.135], bevel: 0 });
  // Frame of walnut with a brass lip, corners with a boss
  for (const y of [-0.5, H]) m.box(W + 1.4, 0.55, 0.5, WALNUT, { at: [0, y, 0.25], bevel: 0.08 }).box(W + 0.1, 0.08, 0.56, BRASS, { at: [0, y < 0 ? 0 : H - 0.08, 0.28], bevel: 0.02 });
  for (const s of [-1, 1]) {
    m.box(0.55, H + 0.6, 0.5, WALNUT, { at: [s * (W / 2 + 0.3), -0.3, 0.25], bevel: 0.08 }).box(0.08, H, 0.56, BRASS, { at: [s * (W / 2 - 0.02), 0, 0.28], bevel: 0.02 });
    for (const y of [-0.22, H + 0.27]) m.lathe([[0.5, 0], [0.5, 0.06], [0.34, 0.12], [0.3, 0.2], [0.14, 0.27], [0, 0.29]], BRASS, { at: [s * (W / 2 + 0.3), y, 0.5], rot: [90, 0, 0], sides: 24 });
  }
  // The course: a rail for the ship to run on, lit as far as it has come
  const way = (a: number, b: number, z: number): V3[] => Array.from({ length: Math.ceil((b - a) / 6) + 1 }, (_, i): V3 => { const [x, y] = course(Math.min(b, a + i * 6)); return [x, y, z]; });
  m.tube(way(0, WHOLE, 0.3), 0.07, BRASS, { sides: 7, segments: 120 });
  m.tube(way(0, WHOLE, 0.24).map(([x, y, z]): V3 => [x, y - 0.24, z]), 0.03, OLD_BRASS, { sides: 5, segments: 90 });
  const lit = M.glow(0xffc468, 1.7);
  const late = M.glow(0xff9a50, 0.9);
  const out = M.glass(0x3a4658, 0.9, { rough: 0.15 });
  for (let y = 0; y <= WHOLE; y++) {
    const [cx, cy] = course(y);
    const a = heading(y);
    const long = y % 10 === 0 ? 0.62 : y % 5 === 0 ? 0.4 : 0.22;
    const off = (k: number): V2 => [cx - Math.sin(a) * k, cy + Math.cos(a) * k];
    const [tx, ty] = off(-0.14 - long / 2);
    m.box(y % 10 === 0 ? 0.075 : 0.045, long, 0.03, BRASS, { at: [tx, ty, 0.15], rot: [0, 0, (a * 180) / Math.PI], bevel: 0, mid: true });
    const [lx, ly] = off(0.2);
    // A few have gone out. He has written down which.
    const dead = y < NOW && r() < 0.04;
    m.ball(y % 10 === 0 ? 0.1 : 0.062, y > NOW || dead ? out : y > 201 ? late : lit, { at: [lx, ly, 0.24], sides: y % 10 === 0 ? 10 : 6 });
  }
  const say = (ref: PrintRef, x: number, y: number, w: number, tilt = 0): void => void m.print(ref, w, (w * ref.h) / ref.w, { at: [x, y, 0.16], rot: [0, 0, tilt] });
  const near = (year: number, dy: number, words: string, w = 4.4, dx = 0): void => { const [x, y] = course(year); say(serif(words), x + dx, y + dy, w); };
  for (let y = 50; y <= 300; y += 50) near(y, -1.4, String(y), 2.5);

  // Home, with a moon on an arm
  const [ex, ey] = [-31, 6.4];
  m.cyl(4.1, 0.1, M.gloss(0x1f4a78, { rough: 0.22 }), { at: [ex, ey, 0.13], rot: [90, 0, 0], sides: 56 });
  LAND.forEach((o) => m.plate(o.map(([x, y]): V2 => [ex + x * 3.8, ey + y * 3.9]), 0.09, M.polished(0xa8924e, { rough: 0.35, wear: 0.4 }), { at: [0, 0, 0.25], bevel: 0.02 }));
  ring(m, 4.16, 0.12, BRASS, { at: [ex, ey, 0.24], rot: [90, 0, 0], sides: 60 });
  ring(m, 4.9, 0.035, OLD_BRASS, { at: [ex, ey, 0.2], rot: [90, 0, 0], sides: 60 });
  world(m, ex + 3.5, ey + 3.5, 0.62, M.gloss(0xc8c4b4, { rough: 0.4 }), 0.6);
  say(serif('Home|Year 0. Everybody waves.'), ex + 0.2, 1.1, 6);

  // Worlds on the way out, each with thanks
  const jupiter: V2 = [-20.4, 11];
  for (const [i, c] of [0xb89468, 0x8a5a3a, 0xd0b48c, 0x9a6a48, 0xc8a478, 0x84543a].entries()) {
    const k = (n: number): number => -Math.PI / 2 + (n / 6) * Math.PI;
    m.surface(18, 2, (u, v) => {
      const lat = k(i + v);
      const lon = (u - 0.5) * Math.PI;
      return [jupiter[0] + Math.cos(lat) * Math.sin(lon) * 1.9, jupiter[1] + Math.sin(lat) * 1.9, 0.18 + Math.cos(lat) * Math.cos(lon) * 0.7];
    }, M.gloss(c, { rough: 0.3 }));
  }
  say(serif('Jupiter|Lent us some speed. Not returned yet.'), jupiter[0] + 0.2, 8.05, 6);
  const saturn: V2 = [-11.4, 12.2];
  world(m, saturn[0], saturn[1], 1.15, M.gloss(0xcaa86a, { rough: 0.28 }), 0.5);
  for (const [R, t] of [[1.7, 0.1], [2.02, 0.07], [2.3, 0.04]] as const) {
    const at = (a: number): V3 => [saturn[0] + Math.cos(a) * R * 0.96 - Math.sin(a) * R * 0.1, saturn[1] + Math.cos(a) * R * 0.34 + Math.sin(a) * R * 0.26, 0.42 - Math.sin(a) * 0.36];
    m.tube(Array.from({ length: 25 }, (_, i) => at((i / 24) * TAU)), t, BRASS, { sides: 5, segments: 40 });
  }
  say(serif('Saturn|Nobody slept that night.'), saturn[0] + 0.5, 9.8, 5.6);
  near(12, -2.7, 'Year 12. Good night.', 5.8, 1.6);
  near(170, 2, 'Halfway|There will be cake.', 6);
  // A cloud of gas in mother-of-pearl, which the officers steered round for the view
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4;
    const d = Math.sqrt(i / 46);
    m.plate([[-0.3, -0.18], [0.1, -0.26], [0.34, 0.02], [0.08, 0.28], [-0.26, 0.2]], 0.02, M.gloss([0x46568a, 0x5c4e86, 0x3f6690, 0x7a6a9a][i % 4], { rough: 0.16 }), { at: [15.4 + Math.cos(a) * d * 3.4, 2.6 + Math.sin(a) * d * 1.25, 0.15], rot: [0, 0, i * 47], scale: 0.7 + (1 - d) * 0.8, bevel: 0.004 });
  }
  say(serif('The Veil|Eleven days late. Worth it.'), 21.8, 1.5, 5.2);

  // The other end
  const [px, py] = [30.6, 8.6];
  m.cyl(4.5, 0.1, M.ceramic(0xdcd6c4, { rough: 0.24 }), { at: [px, py, 0.13], rot: [90, 0, 0], sides: 60 });
  m.print(thePlace, 8.9, 8.9, { at: [px, py, 0.238] });
  ring(m, 4.56, 0.14, BRASS, { at: [px, py, 0.24], rot: [90, 0, 0], sides: 64 });
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    const l = i % 2 ? 0.5 : 0.95;
    m.plate([[-0.1, 0], [0.1, 0], [0, l]], 0.05, BRASS, { at: [px + Math.sin(a) * 4.8, py + Math.cos(a) * 4.8, 0.17], rot: [0, 0, (-a * 180) / Math.PI], bevel: 0.01 });
  }
  say(serif('Artist\'s impression to follow'), px, 2.35, 6.4);
  say(brush('IT DID NOT.|SO THIS IS MINE.'), px - 0.2, 1.05, 4.6, 1.5);

  // His own entries
  const mark = (year: number, words: string, dx: number, dy: number, w: number): void => {
    const [x, y] = course(year);
    say(brush(words), x + dx, y + dy, w, year % 3 - 1);
  };
  mark(170, 'THERE WAS CAKE.|I SAVED EVERYBODY A SLICE.', 0.4, 4, 7);
  mark(201, 'EARTH STOPS|HERE', -1, -2.7, 4.2);
  mark(NOW, 'US', -1.4, 2.4, 3);

  // The ship, on the rail, and the lamp over it
  const [sx, sy] = course(NOW);
  m.add(shipFigure(3.6), { at: [sx, sy + 0.5, 0.72], rot: [0, 0, (heading(NOW) * 180) / Math.PI] });
  for (const d of [-0.9, 0.7]) m.tube([[sx + d, sy + 0.02, 0.3], [sx + d, sy + 0.16, 0.6], [sx + d, sy + 0.4, 0.72]], 0.035, BRASS, { sides: 6 });
  m.tube([[sx + 0.1, H, 0.3], [sx + 0.1, H - 1.2, 1.2], [sx + 0.1, sy + 4.1, 1.5]], 0.04, BRASS, { sides: 6 }).lathe([[0.06, 0.4], [0.16, 0.34], [0.46, 0], [0.42, 0], [0.13, 0.3]], BRASS, { at: [sx + 0.1, sy + 3.7, 1.5], sides: 22 }).ball(0.17, M.glow(0xffd48c, 3), { at: [sx + 0.1, sy + 3.78, 1.5], sides: 12 });
  m.light([sx, sy + 3.2, 1.9], 0xffcf88, 5, 9, [0, -1, -0.35]);

  // Light all along it, from a trough at the foot and from above
  for (let i = 0; i < 12; i++) {
    const x = -W / 2 + ((i + 0.5) * W) / 12;
    m.box(2.6, 0.16, 0.3, OLD_BRASS, { at: [x, 0.02, 0.9], rot: [-24, 0, 0], bevel: 0.03 }).box(2.4, 0.03, 0.14, M.glow(0xffd08a, 1.6), { at: [x, 0.17, 0.84], rot: [-24, 0, 0], bevel: 0 });
    m.light([x, 1, 2.6], 0xffd49a, 3.4, 11, [0, 0.55, -0.9]);
    if (i % 2) m.light([x, H - 1.6, 3], 0xbcd0f4, 2.6, 11, [0, -0.6, -0.9]);
  }
});

// ------------------------------------------------------------------ what drives it

/** Window in the chart with the clockwork behind it, 5.6 x 3.2 m; the wheels go in by themselves, `at` as in `CLOCKWORK` */
export const chartWorks = prop((m) => {
  m.box(5.6, 3.2, 0.06, DARK, { at: [0, 0, 0.03], bevel: 0 });
  for (const y of [0, 3.2]) m.box(6, 0.22, 0.42, BRASS, { at: [0, y - 0.11, 0.21], bevel: 0.05 });
  for (const s of [-1, 1]) m.box(0.22, 3.2, 0.42, BRASS, { at: [s * 2.9, 0, 0.21], bevel: 0.05 });
  for (const w of CLOCKWORK) m.cyl(0.09, 0.44, STEEL, { at: [w.x, w.y, 0.04], rot: [90, 0, 0], sides: 12, bevel: 0.02 });
  m.print(serif('One turn a year|Do not oil. Do not help.'), 2.4, 0.67, { at: [0, -0.62, 0.16] });
  m.light([0, 1.8, 1.6], 0xffcf88, 2.2, 6, [0, 0, -1]);
});
/** The wheels behind it: the small one ticks, the others follow as their teeth allow */
export const CLOCKWORK = [
  { x: -1.35, y: 1.62, r: 1.22, teeth: 48, ratio: 1 / 3 },
  { x: 0.52, y: 1.1, r: 0.72, teeth: 28, ratio: -48 / 84 },
  { x: 1.7, y: 1.98, r: 0.75, teeth: 29, ratio: 48 / 87 },
] as const;
export const chartWheel = prop((m, i: number = 0) => {
  const w = CLOCKWORK[i];
  gear(m, w.r, w.teeth, 0.1, i === 1 ? STEEL : BRASS);
  ring(m, w.r * 0.42, 0.04, OLD_BRASS, { at: [0, 0, 0.08], rot: [90, 0, 0], sides: 24 });
  m.cyl(0.05, 0.05, OLD_BRASS, { at: [w.r * 0.66, 0, 0.09], rot: [90, 0, 0], sides: 10 });
});

/** The pendulum, `len` metres from where it hangs (the origin) to the middle of the bob */
export const longPendulum = prop((m, len: number = 11) => {
  for (const s of [-1, 1]) m.box(0.09, len - 1.1, 0.06, s > 0 ? BRASS : STEEL, { at: [s * 0.17, -len + 1.1, 0], bevel: 0.015 });
  for (let i = 1; i < 5; i++) m.box(0.62, 0.12, 0.1, OLD_BRASS, { at: [0, -len + 1.1 + ((len - 1.1) * i) / 5, 0], bevel: 0.03 });
  m.box(0.7, 0.3, 0.16, BRASS, { at: [0, -0.2, 0], bevel: 0.04 });
  m.lathe([[0, -0.3], [0.7, -0.24], [1.18, -0.08], [1.24, 0], [1.18, 0.08], [0.7, 0.24], [0, 0.3]], BRASS, { at: [0, -len, 0], rot: [90, 0, 0], sides: 48 });
  ring(m, 0.86, 0.03, OLD_BRASS, { at: [0, -len, 0.2], rot: [90, 0, 0], sides: 40 });
  m.print(bob, 1.5, 1.5, { at: [0, -len, 0.31] });
  m.tube([[0, -len - 1.2, 0], [0, -len - 1.7, 0]], 0.05, STEEL, { r2: 0.01, sides: 8 });
});
const bob = print('chart-bob', 200, 200, (g, w, h) => {
  text(g, 'There is', w / 2, 82, 36, '#3a2812', { font: FONT.serif, weight: 700, align: 'center' });
  text(g, 'time', w / 2, 132, 56, '#3a2812', { font: FONT.serif, weight: 700, align: 'center' });
  g.strokeStyle = 'rgba(58,40,18,0.6)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(w / 2, h / 2, 94, 0, TAU);
  g.stroke();
});

/** The cradle he polishes it from: a plank on two ropes `up` long, with a bucket, and a mop for the high notes */
export const polishingCradle = prop((m, up: number = 9) => {
  m.box(3.2, 0.08, 0.72, M.wood(0x8a6c48, { wear: 0.7 }), { bevel: 0.02 });
  for (const s of [-1, 1]) {
    m.tube([[s * 1.4, 0.04, -0.36], [s * 1.4, 0.5, -0.3], [s * 1.4, 1.3, 0]], 0.022, ROPE, { sides: 5 }).tube([[s * 1.4, 0.04, 0.36], [s * 1.4, 0.5, 0.3], [s * 1.4, 1.3, 0]], 0.022, ROPE, { sides: 5 });
    m.tube([[s * 1.4, 1.3, 0], [s * 1.4, up, 0]], 0.022, ROPE, { sides: 5, segments: 2 }).ball(0.08, ROPE, { at: [s * 1.4, 1.3, 0], sides: 8 });
  }
  m.tube([[-1.4, 0.86, 0.3], [0, 0.8, 0.32], [1.4, 0.86, 0.3]], 0.016, ROPE, { sides: 5 });
  m.cyl(0.17, 0.32, M.steel(0x9aa0a2, { wear: 0.5 }), { at: [0.86, 0.08, 0.1], r2: 0.21, sides: 18 }).cyl(0.19, 0.01, M.glass(0x6a8088, 0.7, { rough: 0.05 }), { at: [0.86, 0.35, 0.1], sides: 18 });
  m.tube([[-0.5, 0.1, 0.24], [0.1, 1.9, -0.3]], 0.02, M.wood(0x9a7a4c), { sides: 6 });
  for (let i = 0; i < 9; i++) m.tube([[0.1, 1.9, -0.3], [0.1 + Math.cos(i * 0.7) * 0.12, 2, -0.3 + Math.sin(i * 0.7) * 0.12], [0.1 + Math.cos(i * 0.7) * 0.2, 1.7, -0.3 + Math.sin(i * 0.7) * 0.2]], 0.022, M.cloth(0xb8b098), { sides: 5, segments: 5 });
  // Rags, sorted
  for (const [i, c] of [0x8a3a34, 0x3a5a7a, 0xb0a078].entries()) m.box(0.3, 0.26, 0.012, M.cloth(c), { at: [-1.1 + i * 0.36, 0.56, 0.31], rot: [4, 0, (i - 1) * 4], bevel: 0 });
});

// ================================================================== the eight before this one

const SHIPS = [
  ['Aegis', '', 'Went to look for tin. Found tin.'],
  ['Aegis II', '', 'Wool, wine, and one camel.'],
  ['Aegis III', '', 'Forty guns. Never hit anybody.'],
  ['Aegis IV', '', 'Late nine hundred times. Arrived nine hundred times.'],
  ['Aegis V', '', 'Two winters in the ice. All home, and the cat.'],
  ['Aegis VI', '', 'We may not say where it went. It came back.'],
  ['Aegis VII', '', 'Slow. Lovely view.'],
  ['Aegis VIII', '', 'Bricks to the moon, for thirty years.'],
  ['Aegis IX', '', 'This hook is reserved.'],
] as const;
const shipBoard = printsBy((k: number) => print(`voyage-board-${k}`, 440, 128, (g, w, h, rnd) => {
  g.fillStyle = '#1a2740';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#b48c42';
  g.lineWidth = 4;
  g.strokeRect(7, 7, w - 14, h - 14);
  text(g, SHIPS[k][0], w / 2, 62, 50, '#ecd9a4', { font: FONT.serif, weight: 700, align: 'center' });
  text(g, SHIPS[k][2], w / 2, 101, 26, '#cbbb92', { font: FONT.serif, weight: 400, align: 'center', maxW: w - 40 });
  scuff(g, w, h, rnd, 0.3);
}));

/** Bent skin over a row of ribs: length along X with the bow at +X, `half` wide at height t and length x */
function hull(m: Model, L: number, foot: number, sheer: (x: number) => number, half: (x: number, t: number) => number, rows: Array<[number, number, Matter]>, rake = 0): void {
  for (const [v0, v1, mat] of rows) for (const s of [-1, 1]) m.surface(26, 5, (u, v) => {
    const k = s > 0 ? u - 0.5 : 0.5 - u;
    const t = v0 + (v1 - v0) * v;
    return [k * L + rake * k * 2 * t, foot + (sheer(k) - foot) * t, s * half(k, t)];
  }, mat);
}
const deckOf = (m: Model, L: number, y: (x: number) => number, half: (x: number) => number, mat: Matter, rake = 0): void => void m.surface(22, 3, (u, v) => { const k = u - 0.5; return [k * L + rake * k * 2, y(k), (0.5 - v) * 2 * half(k)]; }, mat);
/** Square of canvas full of wind, hung from a yard at `y`, `w` wide and `h` high, on a mast at `x` */
function sail(m: Model, x: number, y: number, w: number, h: number, mat: Matter, belly = 0.34, taper = 0.86): void {
  m.surface(10, 8, (u, v) => [x + 0.05 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.9 + 0.15) * belly, y - h * (1 - v), (0.5 - u) * w * (taper + (1 - taper) * (1 - v))], mat, { leaf: true });
  m.tube([[x, y, -w / 2 - 0.05], [x, y, w / 2 + 0.05]], 0.028, WALNUT, { sides: 6, segments: 2 });
}
const line = (m: Model, a: V3, b: V3, r = 0.009): void => void m.tube([a, b], r, ROPE, { sides: 4, segments: 1 });
const lens = (k: number, p = 2, q = 1): number => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(k) * 2, p)), q);

const OAK = M.wood(0x7a5632, { wear: 0.4 });
const PINE = M.wood(0xa88858, { wear: 0.4 });
const TAR = M.wood(0x2e241c, { wear: 0.4 });
const CREAM = M.paint(0xd8ccaa, { wear: 0.3 });
const RED = M.paint(0x8a2e26, { wear: 0.3 });
const NAVY = M.paint(0x22344e, { wear: 0.3 });
const IRON = M.paint(0x3a4046, { wear: 0.4 });
const LINEN = M.cloth(0xd8ccb0);
const WINDOW = M.glow(0xffc878, 1.3);

/** Model of ship number `k` of the name (0 .. 7), 5 to 6 m long, bow to +X, keel about y = 0 */
export const namesake = prop((m, k: number = 0) => {
  if (k === 0) {
    // Trireme, with an eye to see where it is going
    const [L, w] = [5.6, 0.42];
    const top = (x: number): number => 0.62 + Math.pow(Math.max(0, -x - 0.3) * 5, 2) * 1.1 + Math.pow(Math.max(0, x - 0.36) * 6, 2) * 0.3;
    const half = (x: number, t: number): number => w * Math.sqrt(lens(x, 3.4)) * (0.25 + 0.75 * Math.sqrt(t)) + 0.015;
    hull(m, L, 0, top, half, [[0, 0.5, TAR], [0.5, 0.88, OAK], [0.88, 1, RED]]);
    deckOf(m, L * 0.96, () => 0.56, (x) => half(x, 0.95) * 0.94, PINE);
    m.lathe([[0.12, 0], [0.09, 0.3], [0.02, 0.62]], BRASS, { at: [L / 2 - 0.16, 0.2, 0], rot: [0, 0, -90], sides: 10 });
    for (const s of [-1, 1]) {
      m.cyl(0.1, 0.02, CREAM, { at: [L / 2 - 0.42, 0.46, s * 0.17], rot: [90, 0, 0], sides: 16 }).cyl(0.045, 0.03, NAVY, { at: [L / 2 - 0.42, 0.46, s * 0.175], rot: [90, 0, 0], sides: 12 });
      m.box(L * 0.7, 0.05, 0.12, OAK, { at: [0, 0.58, s * 0.5], bevel: 0.01 });
      for (let i = 0; i < 24; i++) { const x = -1.8 + i * 0.155; m.tube([[x, 0.56, s * 0.5], [x - 0.16, -0.12, s * 1.36]], 0.014, PINE, { sides: 4, segments: 1 }); m.box(0.05, 0.2, 0.02, PINE, { at: [x - 0.18, -0.26, s * 1.44], rot: [s * 60, 0, 0], bevel: 0 }); }
    }
    m.tube([[-L / 2 + 0.1, 1.5, 0], [-L / 2 - 0.06, 1.86, 0], [-L / 2 + 0.2, 2.06, 0], [-L / 2 + 0.44, 1.96, 0]], 0.05, OAK, { r2: 0.02, sides: 7 });
    m.cyl(0.05, 2.5, WALNUT, { at: [0.3, 0.5, 0], r2: 0.03, sides: 10 });
    sail(m, 0.34, 2.8, 2.2, 1.5, M.cloth(0xc8a870), 0.3, 1);
    for (const s of [-1, 1]) line(m, [0.3, 3, 0], [-1.4, 0.6, s * 0.36]);
    line(m, [0.3, 3, 0], [2.3, 0.7, 0]);
  } else if (k === 1) {
    // A cog: as round as a nut, one mast, and the camel looks over the side
    const L = 4.4;
    const top = (x: number): number => 1.3 + Math.pow(Math.abs(x) * 2, 2.4) * 0.6;
    const half = (x: number, t: number): number => 0.86 * Math.pow(lens(x, 2.2), 0.6) * Math.pow(t, 0.4) + 0.02;
    hull(m, L, 0, top, half, [[0, 0.34, TAR], [0.34, 0.56, OAK], [0.56, 0.78, M.wood(0x8a6238)], [0.78, 1, OAK]], 0.3);
    deckOf(m, L * 0.94, () => 1.1, (x) => half(x, 0.85) * 0.95, PINE, 0.2);
    for (const s of [-1, 1]) {
      // Fighting castles with a crown of boards
      m.box(1, 0.06, 1.2, OAK, { at: [s * 1.86, 1.96, 0], bevel: 0.01 });
      for (const z of [-0.58, 0.58]) for (let i = 0; i < 4; i++) m.box(0.18, 0.34, 0.05, i % 2 ? RED : CREAM, { at: [s * 1.86 - 0.38 + i * 0.25, 2, z], bevel: 0.01 });
      for (let i = 0; i < 5; i++) m.box(0.05, 0.34, 0.18, i % 2 ? RED : CREAM, { at: [s * 2.34, 2, -0.48 + i * 0.24], bevel: 0.01 });
      for (const z of [-0.5, 0.5]) m.cyl(0.04, 0.9, WALNUT, { at: [s * 1.6, 1.1, z], sides: 7 });
    }
    m.cyl(0.075, 3.3, WALNUT, { at: [0, 1.1, 0], r2: 0.045, sides: 12 }).cyl(0.24, 0.26, OAK, { at: [0, 4.05, 0], r2: 0.3, sides: 14 });
    sail(m, 0.06, 3.9, 2.8, 2.1, M.cloth(0xa8483a), 0.5, 1);
    for (const s of [-1, 1]) for (const x of [-0.9, -0.5]) line(m, [0, 4, 0], [x, 1.5, s * 0.8]);
    // The camel
    const fur = M.cloth(0xb08a52);
    m.tube([[0.7, 1.5, 0.3], [0.8, 1.9, 0.62], [0.82, 2.16, 0.94]], 0.075, fur, { sides: 8 }).box(0.13, 0.13, 0.32, fur, { at: [0.82, 2.12, 1.06], rot: [14, 0, 0], bevel: 0.05 }).ball(0.24, fur, { at: [0.72, 1.56, 0.1], sides: 12 });
    for (const s of [-1, 1]) m.box(0.03, 0.1, 0.03, fur, { at: [0.82 + s * 0.06, 2.24, 0.96], bevel: 0.01 });
  } else if (k === 2) {
    // Frigate under everything it has
    const L = 5;
    const top = (x: number): number => 1.12 + Math.pow(Math.abs(x) * 2, 2) * 0.26 + Math.max(0, -x - 0.26) * 1.2;
    const half = (x: number, t: number): number => 0.58 * Math.pow(lens(x < 0 ? x * 0.86 : x, 3), 0.55) * Math.pow(t, 0.42) * (1 - 0.14 * t) + 0.02;
    hull(m, L, 0, top, half, [[0, 0.38, M.polished(0x8a5a3a, { rough: 0.5 })], [0.38, 0.6, TAR], [0.6, 0.76, CREAM], [0.76, 1, TAR]], 0.12);
    deckOf(m, L * 0.94, (x) => top(x) - 0.16, (x) => half(x, 0.9) * 0.94, PINE, 0.1);
    for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const x = -1.7 + i * 0.36; const z = s * (half(x / L, 0.68) + 0.005); m.box(0.13, 0.12, 0.03, RED, { at: [x, 0.74, z], bevel: 0.005 }).cyl(0.026, 0.16, IRON, { at: [x, 0.8, z], rot: [s * 90, 0, 0], sides: 7 }); }
    m.box(0.05, 0.5, 0.8, CREAM, { at: [-L / 2 + 0.06, 0.92, 0], bevel: 0.01 });
    for (let i = 0; i < 4; i++) m.box(0.03, 0.18, 0.13, WINDOW, { at: [-L / 2 + 0.025, 1.12, -0.27 + i * 0.18], bevel: 0 });
    m.tube([[L / 2 - 0.1, 1.34, 0], [L / 2 + 0.9, 1.86, 0]], 0.04, WALNUT, { r2: 0.02, sides: 7 });
    for (const [x, h, w] of [[1.3, 3.5, 1.9], [-0.1, 3.9, 2.1], [-1.5, 3, 1.5]] as const) {
      m.cyl(0.05, h, WALNUT, { at: [x, 1, 0], r2: 0.02, sides: 9 });
      const y = 1 + h;
      sail(m, x, y - 0.16, w * 0.5, h * 0.17, LINEN, 0.12);
      sail(m, x, y - h * 0.2, w * 0.72, h * 0.26, LINEN, 0.2);
      sail(m, x, y - h * 0.48, w, h * 0.32, LINEN, 0.28, 1);
      for (const s of [-1, 1]) for (const d of [0.1, 0.34]) line(m, [x, y - h * 0.3, 0], [x - d, 1.2, s * 0.5]);
    }
    for (const y of [2.4, 3.3, 4]) line(m, [L / 2 + 0.8, 1.84, 0], [1.3, y, 0]);
    for (const [a, b] of [[4.5, 1.62], [4.7, 2.1]] as const) m.surface(5, 5, (u, v) => { const t = u * (1 - v); return [1.36 + (L / 2 - 0.6) * t * 0.62 + v * 0.02, b + (a - b) * v * 0.7 + t * -0.1, Math.sin(t * Math.PI) * 0.1]; }, LINEN, { leaf: true });
    m.surface(6, 3, (u, v) => [-2.5 - u * 0.62, 2.1 + v * 0.36, Math.sin(u * 5) * 0.06], RED, { leaf: true });
  } else if (k === 3) {
    // Paddle steamer with a tall thin funnel
    const L = 5.2;
    const top = (x: number): number => 0.9 + Math.pow(Math.abs(x) * 2, 2) * 0.2;
    const half = (x: number, t: number): number => 0.46 * Math.pow(lens(x, 2.6), 0.7) * Math.pow(t, 0.35) + 0.015;
    hull(m, L, 0, top, half, [[0, 0.45, RED], [0.45, 0.92, TAR], [0.92, 1, BRASS]]);
    deckOf(m, L * 0.97, (x) => top(x) - 0.04, (x) => half(x, 1) * 0.97, PINE);
    for (const s of [-1, 1]) {
      // Wheels in their boxes
      const z = s * 0.72;
      ring(m, 0.62, 0.03, RED, { at: [0.1, 0.7, z], rot: [90, 0, 0], sides: 26 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; m.box(0.05, 0.16, 0.36, OAK, { at: [0.1 + Math.cos(a) * 0.6, 0.7 + Math.sin(a) * 0.6, z], rot: [0, 0, (a * 180) / Math.PI - 90], bevel: 0, mid: true }).tube([[0.1, 0.7, z], [0.1 + Math.cos(a) * 0.6, 0.7 + Math.sin(a) * 0.6, z]], 0.012, RED, { sides: 4, segments: 1 }); }
      m.surface(16, 1, (u, v) => { const a = (1 - u) * Math.PI; return [0.1 + Math.cos(a) * 0.76, 0.84 + Math.sin(a) * 0.76, z + s * 0.24 * (v * 2 - 1) * s]; }, CREAM, { leaf: true });
      m.plate(Array.from({ length: 13 }, (_, i): V2 => [Math.cos((i / 12) * Math.PI) * 0.76, Math.sin((i / 12) * Math.PI) * 0.76]), 0.03, CREAM, { at: [0.1, 0.84, z + s * 0.25], rot: [0, s > 0 ? 0 : 180, 0], bevel: 0.005 });
      for (let i = 0; i < 5; i++) m.box(0.03, 0.03 + 0.42 * Math.sin(((i + 1) / 6) * Math.PI), 0.02, BRASS, { at: [-0.36 + i * 0.23, 0.92, z + s * 0.275], bevel: 0 });
    }
    m.box(2.2, 0.42, 0.62, CREAM, { at: [-0.9, 0.9, 0], bevel: 0.02 }).box(2.4, 0.05, 0.74, OAK, { at: [-0.9, 1.32, 0], bevel: 0.01 });
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) m.box(0.16, 0.18, 0.02, WINDOW, { at: [-1.8 + i * 0.3, 1.03, s * 0.312], bevel: 0 });
    m.cyl(0.17, 1.9, TAR, { at: [0.72, 0.9, 0], rot: [0, 0, 4], sides: 18 }).cyl(0.18, 0.3, RED, { at: [0.62, 2.3, 0], rot: [0, 0, 4], sides: 18 }).cyl(0.21, 0.06, BRASS, { at: [0.587, 2.78, 0], rot: [0, 0, 4], sides: 18 });
    for (const x of [1.8, -2]) { m.cyl(0.035, 2.3, WALNUT, { at: [x, 0.9, 0], r2: 0.018, sides: 8 }); line(m, [x, 3.1, 0], [x > 0 ? 2.6 : -2.6, 1.1, 0]); }
    line(m, [1.8, 3.1, 0], [-2, 3.1, 0]);
    for (let i = 0; i < 9; i++) m.surface(1, 1, (u, v) => [1.6 - i * 0.38 + u * 0.16 * (1 - v), 3.09 - 0.2 * v, 0], [RED, CREAM, NAVY][i % 3], { leaf: true });
  } else if (k === 4) {
    // The ice ship, a barrel at the top of the mast for whoever looks out
    const L = 4.8;
    const top = (x: number): number => 1.24 + Math.pow(Math.abs(x) * 2, 2) * 0.3;
    const half = (x: number, t: number): number => 0.68 * Math.pow(lens(x, 2.4), 0.62) * Math.pow(t, 0.3) + 0.02;
    hull(m, L, 0, top, half, [[0, 0.42, RED], [0.42, 0.9, M.paint(0x22362e, { wear: 0.4 })], [0.9, 1, CREAM]], 0.2);
    deckOf(m, L * 0.96, (x) => top(x) - 0.14, (x) => half(x, 0.92) * 0.96, PINE, 0.18);
    m.box(1.3, 0.5, 0.8, CREAM, { at: [-1.3, 1.2, 0], bevel: 0.03 }).box(0.8, 0.42, 0.7, CREAM, { at: [-1.1, 1.7, 0], bevel: 0.03 }).box(1, 0.05, 0.84, OAK, { at: [-1.1, 2.12, 0], bevel: 0.01 });
    for (const z of [-0.2, 0, 0.2]) m.box(0.02, 0.2, 0.15, WINDOW, { at: [-0.69, 1.82, z], bevel: 0 });
    m.cyl(0.16, 1, M.paint(0xb08a34, { wear: 0.4 }), { at: [-0.4, 1.2, 0], sides: 16 }).cyl(0.17, 0.2, TAR, { at: [-0.4, 2.1, 0], sides: 16 });
    for (const [x, h] of [[1.1, 3], [-2, 2.4]] as const) {
      m.cyl(0.045, h, WALNUT, { at: [x, 1.1, 0], r2: 0.025, sides: 9 });
      for (const s of [-1, 1]) line(m, [x, 1.1 + h * 0.9, 0], [x - 0.4, 1.4, s * 0.56]);
      // Furled for the winter
      m.tube([[x, 1.1 + h * 0.62, -0.8], [x + 0.05, 1.05 + h * 0.62, 0], [x, 1.1 + h * 0.62, 0.8]], 0.075, LINEN, { sides: 8 });
    }
    m.cyl(0.16, 0.3, OAK, { at: [1.1, 3.6, 0], r2: 0.19, sides: 12 });
    line(m, [1.1, 4, 0], [2.6, 1.6, 0]); line(m, [1.1, 4, 0], [-2, 3.4, 0]);
    // Ice it has brought along, the sledge, and the cat on the rail
    for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; const x = -2 + i * 0.36; m.cyl(0.05, 0.2 + (i % 3) * 0.12, M.glass(0xcfe4ee, 0.8, { rough: 0.1 }), { at: [x, 1.06, s * (half(x / L, 0.96) + 0.02)], rot: [180, 0, 0], r2: 0.005, sides: 6 }); }
    m.box(0.6, 0.03, 0.24, OAK, { at: [0.3, 1.32, 0], rot: [0, 20, 0], bevel: 0.005 });
    m.ball(0.075, TAR, { at: [1.9, 1.62, 0.3], sides: 9 }).ball(0.05, TAR, { at: [1.96, 1.73, 0.3], sides: 8 }).tube([[1.84, 1.6, 0.3], [1.74, 1.54, 0.34], [1.72, 1.42, 0.34]], 0.014, TAR, { sides: 5 });
    for (const s of [-1, 1]) m.box(0.02, 0.035, 0.02, TAR, { at: [1.96, 1.765, 0.3 + s * 0.025], bevel: 0 });
  } else if (k === 5) {
    // Submarine, which would rather not be looked at
    const L = 5.8;
    const skin = M.paint(0x30383e, { rough: 0.5, wear: 0.3 });
    m.lathe([[0, 0], [0.12, 0.1], [0.3, 0.7], [0.42, 1.6], [0.44, 3.4], [0.42, 4.6], [0.32, 5.3], [0.16, 5.7], [0, 5.8]], skin, { at: [-L / 2, 0.6, 0], rot: [0, 0, -90], sides: 30 });
    m.box(4, 0.1, 0.36, M.paint(0x24292e, { wear: 0.3 }), { at: [0, 0.98, 0], bevel: 0.04 });
    m.box(1, 0.86, 0.26, skin, { at: [0.5, 1, 0], bevel: 0.1 }).box(0.3, 0.04, 1.1, skin, { at: [0.66, 1.5, 0], bevel: 0.015 });
    for (const [x, h] of [[0.3, 0.7], [0.5, 1], [0.72, 0.5]] as const) m.cyl(0.03, h, STEEL, { at: [x, 1.84, 0], sides: 8 }).ball(0.045, STEEL, { at: [x, 1.86 + h, 0], sides: 8 });
    for (const a of [0, 90, 180, 270]) m.box(0.4, 0.62, 0.05, skin, { at: [-L / 2 + 0.44, 0.6 + Math.cos((a * Math.PI) / 180) * 0.16, Math.sin((a * Math.PI) / 180) * 0.16], rot: [a, 0, 0], bevel: 0.015 });
    for (let i = 0; i < 5; i++) m.box(0.03, 0.34, 0.13, BRASS, { at: [-L / 2 - 0.02, 0.6 + Math.cos((i / 5) * TAU) * 0.18, Math.sin((i / 5) * TAU) * 0.18], rot: [(i / 5) * 360, 26, 0], bevel: 0.01, mid: true });
    for (let i = 0; i < 9; i++) m.cyl(0.035, 0.012, BRASS, { at: [-1.6 + i * 0.42, 0.72, 0.425], rot: [90, 0, 0], sides: 10 });
    m.box(0.26, 0.16, 0.01, CREAM, { at: [0.5, 1.42, 0.137], bevel: 0 });
  } else if (k === 6) {
    // Airship, with a restaurant
    const L = 6;
    const silver = M.cloth(0xb8b4a4);
    for (let i = 0; i < 12; i++) m.surface(20, 2, (u, v) => {
      const a = ((i + v) / 12) * TAU;
      const R = 0.86 * Math.pow(lens(u - 0.5, 2.3), 0.55);
      return [(0.5 - u) * L * -1, 1.7 + Math.cos(a) * R, Math.sin(a) * R];
    }, i % 4 === 0 ? M.cloth(0x8a3a30) : silver);
    m.box(1.7, 0.34, 0.5, CREAM, { at: [0.6, 0.52, 0], bevel: 0.06 }).box(1.72, 0.04, 0.52, OAK, { at: [0.6, 0.5, 0], bevel: 0.01 });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) m.box(0.13, 0.13, 0.02, WINDOW, { at: [-0.1 + i * 0.2, 0.64, s * 0.255], bevel: 0 });
      for (const x of [-1.3, 0.2]) { m.lathe([[0, 0], [0.1, 0.05], [0.13, 0.2], [0.08, 0.42], [0, 0.5]], STEEL, { at: [x, 1.1, s * 0.98], rot: [0, 0, -90], sides: 14 }).box(0.02, 0.62, 0.06, WALNUT, { at: [x - 0.01, 1.1, s * 0.98], rot: [30, 0, 0], bevel: 0, mid: true }); line(m, [x + 0.2, 1.1, s * 0.94], [x + 0.2, 1.3, s * 0.66], 0.014); }
      for (const x of [-0.1, 1.3]) line(m, [x, 0.86, s * 0.2], [x, 1.06, s * 0.36], 0.012);
    }
    for (const a of [0, 90, 180, 270]) m.plate([[0, 0], [0.9, 0.12], [0.86, 0.46], [0.2, 0.62], [0, 0.6]], 0.03, M.cloth(0x8a3a30), { at: [-L / 2 + 0.16, 1.7 + Math.cos((a * Math.PI) / 180) * 0.12, Math.sin((a * Math.PI) / 180) * 0.12], rot: [a, 0, 0], bevel: 0 });
    m.tube([[L / 2, 1.7, 0], [L / 2 + 0.2, 1.7, 0]], 0.05, BRASS, { r2: 0.02, sides: 8 });
  } else {
    // The brick lorry: a tank, four legs, and pallets
    const foil = M.polished(0xb08a3e, { rough: 0.45, wear: 0.4 });
    m.cyl(0.62, 1.9, CREAM, { at: [-1.4, 1.2, 0], rot: [0, 0, -90], sides: 24, bevel: 0.08 }).cyl(0.64, 0.12, NAVY, { at: [-0.2, 1.2, 0], rot: [0, 0, -90], sides: 24 });
    for (const z of [-0.34, 0.34]) for (const y of [0.9, 1.5]) m.lathe([[0.08, 0], [0.12, 0.12], [0.26, 0.5], [0.24, 0.5], [0.09, 0.1]], IRON, { at: [-1.4, y, z], rot: [0, 0, 90], sides: 16 });
    m.lathe([[0.62, 0], [0.62, 0.7], [0.5, 1.1], [0.26, 1.3], [0, 1.34]], CREAM, { at: [1.5, 1.2, 0], rot: [0, 0, -90], sides: 24 });
    for (const s of [-1, 1]) m.box(0.34, 0.24, 0.05, WINDOW, { at: [2.35, 1.42, s * 0.42], rot: [0, s * 28, 0], bevel: 0.02 });
    m.box(1.2, 0.1, 1.2, IRON, { at: [0.95, 0.66, 0], bevel: 0.02 }).box(1.2, 0.08, 0.1, IRON, { at: [0.95, 1.74, 0], bevel: 0.02 });
    // Bricks. All of them.
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) m.box(0.2, 0.1, 0.46, M.stone([0xa8563c, 0x9a4a34, 0xb4664a][(i * 3 + j) % 3], { rough: 0.85 }), { at: [0.5 + i * 0.22 + (j % 2) * 0.02, 0.77 + j * 0.11, s * 0.26], bevel: 0.012 });
    for (const x of [-1, 0.9]) for (const s of [-1, 1]) m.tube([[x, 0.8, s * 0.5], [x + 0.1, 0.4, s * 0.95], [x + 0.12, 0.06, s * 1.02]], 0.045, STEEL, { sides: 7 }).cyl(0.17, 0.05, foil, { at: [x + 0.12, 0, s * 1.02], sides: 14 });
    for (const s of [-1, 1]) m.box(0.9, 0.02, 1.5, M.gloss(0x1c2c50, { rough: 0.2 }), { at: [-0.5, 1.5, s * 1.5], rot: [s * -8, 0, 0], bevel: 0 }).tube([[-0.5, 1.4, s * 0.5], [-0.5, 1.5, s * 0.8]], 0.03, STEEL, { sides: 6 });
    m.tube([[-0.9, 1.8, 0], [-0.9, 2.3, 0]], 0.02, STEEL, { sides: 6 }).lathe([[0, 0], [0.2, 0.04], [0.32, 0.14], [0.3, 0.14], [0.18, 0.06]], CREAM, { at: [-0.9, 2.3, 0], rot: [0, 0, -30], sides: 18 });
  }
});

/**
 * Ship number `k` on its chains, as in a harbour church, `up` metres of cable above it, and its board underneath.
 * Origin at the lower edge of the board. Number 8 is only the hook.
 */
export const votiveShip = prop((m, k: number = 0, up: number = 10) => {
  m.box(2.5, 0.74, 0.07, WALNUT, { bevel: 0.025 });
  for (const s of [0, 180]) m.print(shipBoard(k), 2.34, 0.68, { at: [0, 0.37, s ? -0.041 : 0.041], rot: [0, s, 0] });
  // The first one needs room for its oars
  const keel = k ? 1.24 : 1.66;
  for (const s of [-1, 1]) m.tube([[s * 1.05, 0.7, 0], [s * 1.05, keel + 0.3, 0]], 0.012, BRASS, { sides: 5, segments: 1 });
  if (k > 7) {
    // Two chains and a cushion of nothing
    for (const s of [-1, 1]) m.tube([[s * 1.05, keel + 0.3, 0], [s * 1.05, up, 0]], 0.014, BRASS, { sides: 5, segments: 1 });
    m.box(2.6, 0.08, 0.3, WALNUT, { at: [0, keel + 0.26, 0], bevel: 0.02 });
    for (const s of [-1, 1]) m.tube([[s * 0.8, keel + 0.34, 0], [s * 0.8, keel + 0.62, 0], [s * 0.62, keel + 0.7, 0], [s * 0.56, keel + 0.56, 0]], 0.03, BRASS, { sides: 6 });
    return;
  }
  // The heights at which fore and aft may be held without tearing off a sail
  const hold = [0.9, 1.9, 1.3, 1, 1.5, 1.04, 2.3, 1.9][k];
  m.add(namesake(k), { at: [0, keel, 0] });
  for (const s of [-1, 1]) for (const z of [-1, 1]) m.tube([[s * 1.5, keel + hold, z * 0.36], [s * 1.4, keel + 4.6, 0]], 0.011, STEEL, { sides: 4, segments: 1 });
  for (const s of [-1, 1]) m.tube([[s * 1.4, keel + 4.6, 0], [s * 1.4, up, 0]], 0.014, STEEL, { sides: 5, segments: 1 });
  // Light from both sides, so that its shadow does not matter
  m.light([1.6, keel + 0.6, 1.9], 0xffd8a0, 1.6, 5, [-0.5, 0.3, -0.8]).light([-1.6, keel + 0.6, -1.9], 0xffd8a0, 1.6, 5, [0.5, 0.3, 0.8]);
});

// ================================================================== a new sky

/** Constellations of the night watch: stars in metres on a disc of radius 1, joined by lines */
const SKY: Array<{ name: string; small: string; stars: V2[]; lines: Array<[number, number]>; ghost: (g: G) => void }> = [
  {
    name: 'The Mop', small: 'overhead at four in the morning',
    stars: [[0.42, 0.62], [0.14, 0.2], [-0.12, -0.2], [-0.42, -0.36], [-0.3, -0.58], [-0.06, -0.62], [0.12, -0.42]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 2]],
    ghost: (g) => { g.moveTo(0.46, 0.66); g.lineTo(-0.1, -0.2); for (let i = 0; i < 7; i++) { g.moveTo(-0.12, -0.2); g.quadraticCurveTo(-0.5 + i * 0.1, -0.3, -0.52 + i * 0.11, -0.66 + Math.abs(i - 3) * 0.03); } },
  },
  {
    name: 'The Kettle', small: 'never sets',
    stars: [[-0.34, -0.42], [0.34, -0.42], [0.42, 0], [0.24, 0.28], [-0.24, 0.28], [-0.4, 0.02], [0.72, 0.24], [0, 0.6]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [2, 6], [4, 7], [7, 3]],
    ghost: (g) => { g.moveTo(-0.36, -0.46); g.lineTo(0.36, -0.46); g.bezierCurveTo(0.52, -0.1, 0.4, 0.3, 0.2, 0.32); g.lineTo(-0.2, 0.32); g.bezierCurveTo(-0.42, 0.3, -0.52, -0.1, -0.36, -0.46); g.moveTo(0.44, -0.1); g.quadraticCurveTo(0.6, 0.02, 0.74, 0.28); g.moveTo(-0.24, 0.32); g.quadraticCurveTo(0, 0.92, 0.24, 0.32); },
  },
  {
    name: 'The Queue', small: 'moves slowly to the left',
    stars: [[-0.7, 0.1], [-0.44, 0.16], [-0.2, 0.06], [0.06, 0.14], [0.3, 0.04], [0.52, 0.12], [0.76, -0.04]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
    ghost: (g) => { for (let i = 0; i < 7; i++) { const x = -0.7 + i * 0.243; const h = 0.3 + (i % 3) * 0.05; g.moveTo(x + 0.07, h); g.arc(x, h, 0.07, 0, TAU); g.moveTo(x, h - 0.07); g.lineTo(x, -0.16); g.lineTo(x - 0.08, -0.46); g.moveTo(x, -0.16); g.lineTo(x + 0.08, -0.46); g.moveTo(x - 0.12, 0); g.lineTo(x, 0.12); g.lineTo(x + 0.12, 0); } },
  },
  {
    name: 'The Other Shoe', small: 'has not dropped yet',
    stars: [[-0.52, 0.42], [-0.2, 0.46], [-0.12, 0.08], [0.3, -0.06], [0.62, -0.28], [0.56, -0.44], [-0.5, -0.44]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]],
    ghost: (g) => { g.moveTo(-0.56, 0.48); g.lineTo(-0.16, 0.5); g.quadraticCurveTo(-0.16, 0.1, 0.24, 0.02); g.bezierCurveTo(0.6, -0.04, 0.74, -0.3, 0.64, -0.46); g.lineTo(-0.54, -0.46); g.closePath(); for (let i = 0; i < 4; i++) { g.moveTo(-0.2 + i * 0.1, 0.2 - i * 0.07); g.lineTo(-0.06 + i * 0.1, 0.3 - i * 0.09); } },
  },
  {
    name: 'The Bishop', small: 'taken. Ruth',
    stars: [[0, 0.66], [-0.14, 0.4], [0.14, 0.4], [0, 0.12], [-0.2, -0.3], [0.2, -0.3], [-0.34, -0.56], [0.34, -0.56]],
    lines: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 6], [5, 7], [6, 7]],
    ghost: (g) => { g.moveTo(0, 0.7); g.bezierCurveTo(-0.34, 0.42, -0.2, 0.2, -0.1, 0.12); g.lineTo(-0.2, -0.34); g.lineTo(-0.38, -0.6); g.lineTo(0.38, -0.6); g.lineTo(0.2, -0.34); g.lineTo(0.1, 0.12); g.bezierCurveTo(0.2, 0.2, 0.34, 0.42, 0, 0.7); g.moveTo(0.02, 0.5); g.lineTo(0.14, 0.32); },
  },
  {
    name: 'The Small Dog', small: 'the old one was over there',
    stars: [[0.6, 0.34], [0.4, 0.42], [0.3, 0.12], [-0.3, 0.1], [-0.56, 0.4], [-0.34, -0.44], [0.32, -0.44]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [2, 6]],
    ghost: (g) => { g.moveTo(0.72, 0.3); g.lineTo(0.5, 0.5); g.lineTo(0.36, 0.54); g.lineTo(0.3, 0.32); g.lineTo(0.26, 0.2); g.lineTo(-0.34, 0.18); g.quadraticCurveTo(-0.5, 0.3, -0.58, 0.48); g.moveTo(-0.34, 0.18); g.lineTo(-0.36, -0.48); g.moveTo(-0.2, -0.06); g.lineTo(-0.2, -0.48); g.moveTo(-0.24, -0.06); g.lineTo(0.24, -0.06); g.lineTo(0.22, -0.48); g.moveTo(0.36, -0.48); g.lineTo(0.38, 0.1); g.lineTo(0.56, 0.2); g.lineTo(0.72, 0.3); },
  },
  {
    name: 'Dray\'s Ladder', small: 'he says he will come and get it',
    stars: [[-0.3, -0.62], [-0.16, -0.1], [-0.02, 0.4], [0.24, 0.62], [0.08, 0.1], [-0.06, -0.44]],
    lines: [[0, 1], [1, 2], [3, 4], [4, 5], [0, 5], [1, 4], [2, 3]],
    ghost: (g) => { g.moveTo(-0.38, -0.7); g.lineTo(0.02, 0.7); g.moveTo(-0.1, -0.76); g.lineTo(0.3, 0.64); for (let i = 0; i < 7; i++) { const t = 0.08 + i * 0.14; g.moveTo(-0.38 + 0.4 * t, -0.7 + 1.4 * t); g.lineTo(-0.1 + 0.4 * t, -0.76 + 1.4 * t); } },
  },
  {
    name: 'The Bucket', small: 'NEW. PATCH',
    stars: [[-0.42, 0.24], [0.42, 0.24], [0.28, -0.46], [-0.28, -0.46], [0, 0.66]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 1]],
    ghost: (g) => { g.moveTo(-0.46, 0.28); g.lineTo(-0.3, -0.5); g.lineTo(0.3, -0.5); g.lineTo(0.46, 0.28); g.ellipse(0, 0.28, 0.46, 0.1, 0, 0, TAU); g.moveTo(-0.46, 0.28); g.quadraticCurveTo(0, 1.08, 0.46, 0.28); },
  },
];

const skyPrint = printsBy((k: number) => print(`voyage-sky-${k}`, 440, 440, (g, w, h, rnd) => {
  const s = SKY[k];
  g.beginPath();
  g.arc(w / 2, h / 2, 219, 0, TAU);
  g.clip();
  g.fillStyle = '#1b2a44';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) { g.fillStyle = i % 4 ? 'rgba(190,200,224,0.35)' : 'rgba(236,217,164,0.6)'; const z = rnd() < 0.2 ? 2.4 : 1.3; g.fillRect(rnd() * w, rnd() * h, z, z); }
  // What it is meant to be, very faintly, for those who do not see it
  g.save();
  g.translate(w / 2, h / 2 - 14);
  g.scale(170, -170);
  g.strokeStyle = 'rgba(150,172,206,0.5)';
  g.lineWidth = 3 / 170;
  g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  s.ghost(g);
  g.stroke();
  g.restore();
  text(g, s.name, w / 2, 378, 34, '#ecd9a4', { font: k === 7 ? FONT.marker : FONT.serif, weight: 700, align: 'center' });
  text(g, s.small, w / 2, 402, 17, '#a9b2c4', { font: k === 7 ? FONT.marker : FONT.serif, weight: 400, align: 'center' });
  scuff(g, w, h, rnd, 0.35);
}));

/** One of the eight new constellations, let into the floor in brass and stone, `d` across, readable from +Z */
export const skyInlay = prop((m, k: number = 0, d: number = 5) => {
  const R = d / 2;
  const s = SKY[k % SKY.length];
  m.cyl(R, 0.01, BRASS, { sides: 56, bevel: 0.003 });
  m.print(skyPrint(k % SKY.length), d * 0.965, d * 0.965, { at: [0, 0.0135, 0], rot: [-90, 0, 0] });
  const e = R * (170 / 220);
  const at = ([x, y]: V2): V2 => [x * e, -y * e - R * (14 / 220)];
  for (const [a, b] of s.lines) {
    const [p, q] = [at(s.stars[a]), at(s.stars[b])];
    m.box(Math.hypot(q[0] - p[0], q[1] - p[1]), 0.016, 0.05, BRASS, { at: [(p[0] + q[0]) / 2, 0.012, (p[1] + q[1]) / 2], rot: [0, (-Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI, 0], bevel: 0 });
  }
  s.stars.forEach((p, i) => {
    const [x, z] = at(p);
    const big = i % 3 === 0 ? 0.24 : 0.17;
    m.plate(Array.from({ length: 16 }, (_, j): V2 => { const r = j % 2 ? 0.34 : j % 4 ? 0.62 : 1; return [Math.sin((j / 16) * TAU) * r * big, Math.cos((j / 16) * TAU) * r * big]; }), 0.02, M.polished(0xe0c484, { rough: 0.2, wear: 0.2 }), { at: [x, 0.02, z], rot: [-90, 0, 0], bevel: 0.003 });
  });
});

export const samples = (): Samples => ({
  'long chart': { width: 80, build: (s) => void s.put(longChart(), 0, 0) },
  works: { width: 7, build: (s) => { s.put(chartWorks(), 0, 0, 0, { y: 1 }); CLOCKWORK.forEach((w, i) => s.put(chartWheel(i), w.x, 0.2 + i * 0.08, 0, { y: 1 + w.y })); } },
  pendulum: { width: 5, build: (s) => void s.put(longPendulum(6), 0, 0, 0, { y: 8 }) },
  'polishing cradle': { width: 5, build: (s) => void s.put(polishingCradle(5), 0, 0, 0, { y: 0.4 }) },
  ...Object.fromEntries(Array.from({ length: 9 }, (_, k) => [`ship ${k + 1}`, { width: 7.5, build: (s: Spot) => void s.put(votiveShip(k, 7), 0, 0, 0, { y: 0.4 }) }])),
  ...Object.fromEntries(Array.from({ length: 8 }, (_, k) => [`sky ${k + 1}`, { width: 5.6, build: (s: Spot) => void s.put(skyInlay(k), 0, 0) }])),
});
