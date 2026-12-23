import { M, TINT } from '../stage/matter';
import { arc, prop, roundRect } from '../stage/model';
import { FONT, print, scuff, text } from '../stage/prints';
import type { Samples } from './library';

/** Things found all over the ship. Metres, front to +Z, standing on y = 0. */

const stencil = (key: string, words: string[], ink: string) =>
  print(`stencil-${key}`, 256, 128, (g, w, h, rnd) => {
    words.forEach((t, i) => text(g, t, 10, 46 + i * 44, i === 0 ? 44 : 30, ink, { weight: 700, maxW: w - 20, track: 2 }));
    scuff(g, w, h, rnd, 0.5);
  });

const CRATE_LABELS = [
  ['Aegis stores', 'Dry goods'],
  ['Deck 9', 'Keep upright'],
  ['Filters', '24 off'],
  ['Spares', 'Do not stack'],
];

/** Moulded steel crate with a lid, corner castings, latches and a grip at each end */
export const crate = prop((m, w: number, h: number, d: number, color: number, label: number = 0) => {
  const paint = M.paint(color, { wear: 0.65 });
  m.box(w - 0.06, h - 0.1, d - 0.06, paint, { at: [0, 0.03, 0], bevel: 0.02 });
  m.box(w, 0.09, d, paint, { at: [0, h - 0.09, 0], bevel: 0.025 });
  // Ribs and corner castings
  const n = Math.max(2, Math.round(w / 0.42));
  for (let i = 1; i < n; i++) for (const s of [-1, 1]) m.box(0.05, h - 0.2, 0.03, paint, { at: [-w / 2 + (i * w) / n, 0.07, s * (d / 2 - 0.02)] });
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      m.box(0.1, 0.12, 0.1, M.cast(TINT.iron), { at: [x * (w / 2 - 0.045), 0, z * (d / 2 - 0.045)], bevel: 0.015 });
      m.box(0.1, 0.1, 0.1, M.cast(TINT.iron), { at: [x * (w / 2 - 0.045), h - 0.095, z * (d / 2 - 0.045)], bevel: 0.015 });
    }
    m.tube([[x * (w / 2 - 0.03), h * 0.62, -0.12], [x * (w / 2 + 0.035), h * 0.6, -0.12], [x * (w / 2 + 0.035), h * 0.6, 0.12], [x * (w / 2 - 0.03), h * 0.62, 0.12]], 0.012, M.steel(0x8a8f92), { corner: 0.03 });
  }
  for (const x of w > 0.9 ? [-0.28, 0.28] : [0]) {
    m.box(0.09, 0.16, 0.03, M.steel(0x9a9d9c), { at: [x * w, h - 0.2, d / 2 + 0.002], bevel: 0.008 });
    m.box(0.05, 0.03, 0.05, M.steel(0x7c8082), { at: [x * w, h - 0.13, d / 2 + 0.014] });
  }
  if (label >= 0) m.print(stencil(`crate-${label}`, CRATE_LABELS[label % CRATE_LABELS.length], '#e9e2cc'), Math.min(0.62, w * 0.6), Math.min(0.31, w * 0.3), { at: [0, h * 0.44, d / 2 + 0.002] });
  m.solid(w, h, d);
});

/** 200 litre drum with rolling hoops and a bung */
export const drum = prop((m, color: number) => {
  m.lathe(
    [[0, 0.02], [0.27, 0.02], [0.29, 0], [0.3, 0.02], [0.29, 0.05], [0.29, 0.27], [0.305, 0.29], [0.305, 0.31], [0.29, 0.33], [0.29, 0.55], [0.305, 0.57], [0.305, 0.59], [0.29, 0.61], [0.29, 0.84], [0.3, 0.87], [0.29, 0.89], [0.27, 0.87], [0, 0.87]],
    M.paint(color, { wear: 0.75 }),
    { sides: 24 }
  );
  m.cyl(0.035, 0.02, M.steel(0x9a9d9c), { at: [0.17, 0.87, 0.05] }).cyl(0.02, 0.015, M.steel(0x9a9d9c), { at: [-0.18, 0.87, -0.06] });
  m.solid(0.54, 0.89, 0.54);
});

/** Jerry can */
export const jerrycan = prop((m, color: number) => {
  const c = M.paint(color, { wear: 0.6 });
  m.plate(roundRect(0.34, 0.42, 0.05), 0.16, c, { at: [0, 0.21, -0.08], bevel: 0.02 });
  m.plate(roundRect(0.22, 0.28, 0.03), 0.012, c, { at: [0, 0.2, 0.078] });
  m.tube([[-0.13, 0.42, 0], [-0.13, 0.49, 0], [0.05, 0.49, 0], [0.05, 0.42, 0]], 0.012, c, { corner: 0.03 });
  m.cyl(0.03, 0.05, M.steel(0x5a5f60), { at: [0.12, 0.41, 0], rot: [0, 0, -20] });
});

/** Folding stool */
export const stool = prop((m, seat: number) => {
  m.cyl(0.18, 0.05, M.leather(seat, { wear: 0.8 }), { at: [0, 0.44, 0], bevel: 0.02 });
  m.cyl(0.165, 0.02, M.steel(0x8d9294), { at: [0, 0.425, 0] });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.78;
    m.tube([[Math.cos(a) * 0.1, 0.43, Math.sin(a) * 0.1], [Math.cos(a) * 0.2, 0.01, Math.sin(a) * 0.2]], 0.013, M.steel(0x8d9294));
  }
  m.tube([[0.15, 0.17, 0], [0, 0.17, 0.15], [-0.15, 0.17, 0], [0, 0.17, -0.15]], 0.008, M.steel(0x8d9294), { closed: true });
});

/** Moulded mess chair on a steel frame */
export const chair = prop((m, color: number) => {
  const shell = M.plastic(color, { wear: 0.5, rough: 0.42 });
  m.surface(6, 10, (u, v) => {
    // Seat from front edge to back, then up the backrest
    const x = (u - 0.5) * (0.44 - Math.max(0, v - 0.75) * 0.3);
    const dish = Math.cos((u - 0.5) * Math.PI);
    if (v < 0.5) return [x, 0.45 - 0.02 * dish - (v < 0.08 ? (0.08 - v) * 0.4 : 0), 0.23 - v * 0.84];
    const t = (v - 0.5) * 2;
    return [x, 0.44 + Math.pow(t, 1.3) * 0.42, -0.19 - 0.1 * t - 0.035 * dish * t];
  }, shell, { leaf: true });
  const leg = M.steel(0x7d8385);
  for (const s of [-1, 1]) m.tube([[s * 0.2, 0.01, 0.24], [s * 0.17, 0.43, 0.16], [s * 0.17, 0.43, -0.14], [s * 0.21, 0.01, -0.25]], 0.012, leg, { corner: 0.04 });
  m.tube([[-0.17, 0.425, 0.1], [0.17, 0.425, 0.1]], 0.01, leg).tube([[-0.17, 0.425, -0.1], [0.17, 0.425, -0.1]], 0.01, leg);
});

/** Square mess table on one leg, bolted down */
export const table = prop((m, w: number, d: number, top: number) => {
  m.plate(roundRect(w, d, 0.06), 0.035, M.plastic(top, { rough: 0.34, wear: 0.7 }), { at: [0, 0.72, 0], rot: [-90, 0, 0], bevel: 0.006 });
  m.plate(roundRect(w + 0.012, d + 0.012, 0.066), 0.02, M.steel(0x9a9d9c), { at: [0, 0.727, 0], rot: [-90, 0, 0], bevel: 0.004 });
  const legs = w > 1.3 ? [-w * 0.3, w * 0.3] : [0];
  for (const x of legs) {
    m.cyl(0.045, 0.7, M.paint(TINT.charcoal), { at: [x, 0.02, 0] });
    m.cyl(0.2, 0.03, M.paint(TINT.charcoal, { wear: 0.9 }), { at: [x, 0, 0], bevel: 0.012 });
    m.box(0.5, 0.03, 0.07, M.paint(TINT.charcoal), { at: [x, 0.69, 0] });
  }
  m.solid(w, 0.76, d);
});

export const mug = prop((m, color: number) => {
  m.lathe([[0, 0.004], [0.034, 0.004], [0.038, 0.01], [0.04, 0.09], [0.036, 0.092], [0.034, 0.02], [0, 0.02]], M.ceramic(color), { sides: 14 });
  m.tube([[0.038, 0.075, 0], [0.066, 0.07, 0], [0.064, 0.035, 0], [0.038, 0.028, 0]], 0.006, M.ceramic(color));
  m.cyl(0.034, 0.002, M.gloss(0x1c0f08), { at: [0, 0.07, 0], open: false });
});

/** Row of books. The seed decides sizes, colours and which ones lean. */
export const books = prop((m, width: number, seed: number) => {
  let s = seed * 7919 + 17;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cover = [0x6e2a22, 0x27384e, 0x4a5a3a, 0x8a6a34, 0x2a2b30, 0x7a5a7a, 0x9a8f78, 0x31565a];
  for (let x = -width / 2; x < width / 2 - 0.03; ) {
    const w = 0.018 + r() * 0.035;
    const h = 0.17 + r() * 0.1;
    const d = 0.12 + r() * 0.05;
    const c = M.leather(cover[Math.floor(r() * cover.length)], { rough: 0.7 });
    const lean = r() > 0.88 ? -12 : 0;
    m.box(w, h, d, c, { at: [x + w / 2 + (lean ? 0.02 : 0), 0, 0], rot: [0, 0, lean], bevel: 0.003 });
    m.box(w - 0.006, h - 0.012, d, M.paper(0xc8bda0), { at: [x + w / 2 + (lean ? 0.02 : 0), 0.006, -0.004], rot: [0, 0, lean], bevel: 0 });
    x += w + 0.002 + (lean ? 0.05 : 0);
  }
});

/** Caged bulkhead lamp for walls; lens faces +Z, centre at y = 0 */
export const cageLamp = prop((m, color: number, power: number) => {
  m.box(0.22, 0.36, 0.05, M.paint(TINT.iron), { at: [0, 0, 0.025], mid: true, bevel: 0.015 });
  m.plate(roundRect(0.14, 0.28, 0.065), 0.07, M.glow(color, power), { at: [0, 0, 0.05], bevel: 0.03 });
  const wire = M.steel(0x6a7072);
  for (const y of [-0.1, 0, 0.1]) m.tube([[-0.09, y, 0.04], [-0.085, y, 0.135], [0.085, y, 0.135], [0.09, y, 0.04]], 0.006, wire, { corner: 0.03 });
  m.tube([[0, -0.17, 0.04], [0, -0.15, 0.142], [0, 0.15, 0.142], [0, 0.17, 0.04]], 0.006, wire, { corner: 0.04 });
  m.light([0, 0, 0.35], color, power * 0.7, 7);
});

/** Cable tray, along X */
export const cableTray = prop((m, len: number, cables: number) => {
  const st = M.steel(0x6d7476, { wear: 0.5 });
  for (const s of [-1, 1]) m.box(len, 0.07, 0.012, st, { at: [0, 0, s * 0.15], bevel: 0.003 });
  for (let x = -len / 2 + 0.15; x < len / 2; x += 0.3) m.box(0.03, 0.01, 0.3, st, { at: [x, 0.004, 0], bevel: 0 });
  const tone = [0x16181a, 0x2a2320, 0x3a1614, 0x1c2a34, 0x3a3420];
  for (let i = 0; i < cables; i++) {
    const z = -0.11 + (i / Math.max(1, cables - 1)) * 0.22;
    m.tube([[-len / 2, 0.03, z], [-len / 6, 0.035 + m.random() * 0.02, z + (m.random() - 0.5) * 0.05], [len / 6, 0.03 + m.random() * 0.02, z + (m.random() - 0.5) * 0.05], [len / 2, 0.03, z]], 0.012 + m.random() * 0.008, M.rubber(tone[i % tone.length]), { sides: 5 });
  }
});

/** Pressed-steel bracket that holds a shelf, tray or gallery `d` metres deep; top at y = 0, wall at z = 0 */
export const bracket = prop((m, d: number, h: number) => {
  m.plate([[0, 0], [d, 0], [d, -0.06], ...arc(d, -h, h - 0.06, 90, 180, 6), [0, -h]], 0.05, M.paint(TINT.iron, { wear: 0.6 }), { at: [0.025, 0, 0], rot: [0, -90, 0] });
});

/** Round clock, face to +Z, stopped at the time it stopped */
export const clock = prop((m, hour: number, minute: number) => {
  m.lathe([[0, 0], [0.2, 0], [0.215, 0.015], [0.215, 0.05], [0.2, 0.06], [0.19, 0.045]], M.paint(TINT.iron), { rot: [90, 0, 0], sides: 28 });
  m.print(
    print('clock-face', 192, 192, (g, w) => {
      g.fillStyle = '#e6dfca';
      g.beginPath();
      g.arc(w / 2, w / 2, w / 2 - 2, 0, 7);
      g.fill();
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI) / 30;
        g.strokeStyle = '#26211a';
        g.lineWidth = i % 5 === 0 ? 5 : 1.5;
        g.beginPath();
        g.moveTo(w / 2 + Math.sin(a) * (w / 2 - 8), w / 2 - Math.cos(a) * (w / 2 - 8));
        g.lineTo(w / 2 + Math.sin(a) * (w / 2 - (i % 5 === 0 ? 22 : 14)), w / 2 - Math.cos(a) * (w / 2 - (i % 5 === 0 ? 22 : 14)));
        g.stroke();
      }
      text(g, 'Aegis', w / 2, w * 0.66, 15, '#5a5142', { align: 'center', font: FONT.serif, weight: 400 });
    }),
    0.385,
    0.385,
    { at: [0, 0, 0.044] }
  );
  const hand = (deg: number, len: number, w: number, z: number) => m.box(w, len, 0.004, M.paint(0x14110d), { at: [0, 0, z], rot: [0, 0, -deg], bevel: 0 });
  hand(hour * 30 + minute / 2, 0.1, 0.012, 0.048);
  hand(minute * 6, 0.15, 0.008, 0.053);
  m.cyl(0.01, 0.014, M.steel(0x9a9d9c), { at: [0, 0, 0.046], rot: [90, 0, 0] });
});

export const samples = (): Samples => ({
  'crate long': crate(1.2, 0.8, 0.8, TINT.teal),
  'crate small': crate(0.8, 0.6, 0.6, TINT.oxide, 1),
  drum: drum(TINT.navy),
  jerrycan: jerrycan(TINT.olive),
  stool: stool(0x5a2a1c),
  chair: chair(0x9a5a2c),
  table: table(1.4, 0.8, 0xb9b09a),
  mug: mug(0xd8d2c0),
  books: books(0.6, 3),
  'cage lamp': cageLamp(0xffb870, 3),
  'cable tray': cableTray(2.4, 4),
  bracket: bracket(0.6, 0.5),
  clock: clock(3, 12),
});
