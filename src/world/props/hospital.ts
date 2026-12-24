import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { FONT, paper, print, text } from '../stage/prints';
import type { Samples } from './library';

/** What makes a hospital more than a row of beds: a winter garden, a nursery, and a wall that shows everybody's pulse. */

const ICE = 0xb9dbe8;

/** Fountain that froze in mid-leap: three stone bowls and all of its water still in the air. 5 m across, 6 m tall. */
export const frozenFountain = prop((m) => {
  const stone = M.stone(0x8f9288, { rough: 0.8, wear: 0.4 });
  const ice = M.glass(ICE, 0.5);
  const milk = M.gloss(0xc4dde8, { rough: 0.16 });
  m.lathe([[2.1, 0], [2.46, 0], [2.5, 0.08], [2.4, 0.16], [2.44, 0.5], [2.54, 0.56], [2.54, 0.66], [2.3, 0.68], [2.22, 0.6], [2.16, 0.32]], stone, { sides: 40 });
  m.lathe([[2.24, 0.5], [0, 0.5]], milk, { sides: 32 });
  m.lathe([[0.5, 0.3], [0.44, 0.7], [0.26, 0.9], [0.22, 1.6], [0.4, 1.76], [1.15, 1.98], [1.3, 2.14], [1.24, 2.18], [1.1, 2.08], [0, 2.02]], stone, { sides: 28 });
  m.lathe([[0.16, 2], [0.13, 2.9], [0.24, 3.02], [0.62, 3.14], [0.7, 3.24], [0.64, 3.27], [0, 3.16]], stone, { sides: 24 });
  // The jet, and what comes down from it
  m.tube([[0, 3.1, 0], [0.03, 4.4, 0.02], [-0.02, 5.5, 0], [0.02, 6, 0.01]], 0.13, milk, { sides: 9, r2: 0.05, segments: 8 });
  const falls = (n: number, r0: number, y0: number, up: number, r1: number, y1: number, thick: number, turn: number): void => {
    for (let i = 0; i < n; i++) {
      const a = ((i + turn + ((i * 7) % 5) * 0.05) / n) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const q = 0.88 + ((i * 13) % 7) * 0.04;
      const at = (r: number, y: number): V3 => [c * r, y, s * r];
      const pts = [at(r0, y0), at(r0 + (r1 - r0) * 0.3 * q, y0 + up * q), at(r0 + (r1 - r0) * 0.7 * q, y0 + up * 0.45 * q), at(r1 * q, y1)];
      m.tube(pts, thick * q, i % 3 ? ice : milk, { sides: 6, segments: 9, r2: thick * 0.5 });
      // Drops that never landed, and the icicle each stream has grown since
      m.cyl(thick * 0.9, 0.3 + ((i * 11) % 5) * 0.09, milk, { at: at(r1 * q * 0.8, y1 + (y0 - y1) * 0.42), r2: 0.004, rot: [180, 0, 0], sides: 5, open: true, bevel: 0 });
      m.ball(thick * 0.8, ice, { at: at(r1 * (q + 0.1), y1 + 0.4 + ((i * 5) % 4) * 0.16), sides: 5 });
    }
  };
  falls(9, 0.03, 5.9, 0.34, 0.95, 3.2, 0.055, 0);
  falls(12, 0.64, 3.24, 0.12, 1.24, 2.1, 0.045, 0.4);
  falls(20, 1.24, 2.14, 0.16, 2.02, 0.5, 0.055, 0.2);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    m.cyl(0.028, 0.2 + ((i * 17) % 9) * 0.045, milk, { at: [Math.cos(a) * 1.29, 2.13, Math.sin(a) * 1.29], r2: 0.003, rot: [180, 0, 0], sides: 4, open: true, bevel: 0 });
  }
  // Everybody's coins, under the ice
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4;
    m.cyl(0.03, 0.005, M.polished([0xb08a3e, 0x9a9c98, 0x8a5a34][i % 3], { rough: 0.3 }), { at: [Math.cos(a) * (0.7 + ((i * 29) % 13) * 0.11), 0.502, Math.sin(a) * (0.7 + ((i * 29) % 13) * 0.11)], sides: 9, bevel: 0 });
  }
  m.solid(4.6, 2, 4.6);
  for (let i = 0; i < 3; i++) m.light([Math.cos(i * 2.1) * 1.8, 0.9, Math.sin(i * 2.1) * 1.8], 0xa8e4f8, 0.7, 6);
  m.light([0, 4.6, 0], 0xd8f0fa, 0.6, 8);
});

/** Round glazed tub for a tree, `r` metres; the soil lies at 0.72 */
export const treeTub = prop((m, r: number, color: number) => {
  m.lathe([[r * 0.72, 0], [r * 0.8, 0], [r * 0.84, 0.06], [r * 0.95, 0.62], [r * 1.02, 0.7], [r * 1.02, 0.8], [r * 0.92, 0.82], [r * 0.88, 0.74]], M.ceramic(color, { wear: 0.3 }), { sides: 28 });
  m.lathe([[r * 0.885, 0.36], [r * 0.915, 0.36], [r * 0.93, 0.46], [r * 0.9, 0.46]], M.ceramic(0xb8b29a), { sides: 28 });
  m.lathe([[r * 0.9, 0.7], [r * 0.6, 0.75], [0, 0.76]], M.soil(0x2e2219), { sides: 18 });
  m.solid(r * 1.7, 0.82, r * 1.7);
});

/** Steel cot on wheels, 0.9 x 0.55 m, with a mobile of paper stars over it. `kept` lays a folded blanket and a bracelet in it. */
export const cot = prop((m, blanket: number, kept: boolean) => {
  const tube = M.paint(0xa4a89e, { wear: 0.5 });
  const W = 0.55;
  const L = 0.9;
  for (const x of [-W / 2, W / 2]) for (const z of [-L / 2, L / 2]) {
    m.tube([[x, 0.06, z], [x, 1.02, z]], 0.014, tube, { sides: 7 });
    m.cyl(0.035, 0.022, M.rubber(0x24282a), { at: [x - 0.011, 0.036, z], rot: [0, 0, -90], sides: 10 });
  }
  for (const y of [0.52, 1.02]) m.tube([[-W / 2, y, -L / 2], [W / 2, y, -L / 2], [W / 2, y, L / 2], [-W / 2, y, L / 2]], 0.013, tube, { sides: 6, closed: true, corner: 0.05 });
  for (let i = 1; i < 9; i++) for (const x of [-W / 2, W / 2]) m.tube([[x, 0.52, -L / 2 + i * 0.1], [x, 1.02, -L / 2 + i * 0.1]], 0.006, tube, { sides: 4 });
  for (let i = 1; i < 6; i++) for (const z of [-L / 2, L / 2]) m.tube([[-W / 2 + i * 0.092, 0.52, z], [-W / 2 + i * 0.092, 1.02, z]], 0.006, tube, { sides: 4 });
  m.box(W - 0.04, 0.09, L - 0.04, M.cloth(0xaaa798), { at: [0, 0.54, 0], bevel: 0.03 });
  if (kept) m.box(0.34, 0.07, 0.24, M.cloth(blanket), { at: [0, 0.63, 0.22], bevel: 0.025 }).tube(Array.from({ length: 9 }, (_, i): V3 => [Math.cos((i / 9) * 6.283) * 0.026 + 0.06, 0.708, Math.sin((i / 9) * 6.283) * 0.026 + 0.2]), 0.004, M.paper(0xb8c4d0), { sides: 4, closed: true });
  else m.box(W - 0.06, 0.05, 0.6, M.cloth(blanket), { at: [0, 0.62, 0.12], bevel: 0.022 });
  m.tube([[0, 1.02, -L / 2], [0, 1.56, -L / 2], [0, 1.7, -L / 2 + 0.18], [0, 1.68, 0]], 0.008, tube, { sides: 6, corner: 0.08 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283;
    const l = 0.2 + (i % 3) * 0.07;
    m.tube([[0, 1.68, 0], [Math.cos(a) * 0.16, 1.66, Math.sin(a) * 0.16], [Math.cos(a) * 0.17, 1.66 - l, Math.sin(a) * 0.17]], 0.0018, M.cloth(0xc4c0b0), { sides: 3 });
    const star = Array.from({ length: 10 }, (_, k): [number, number] => [Math.sin((k / 10) * 6.283) * (k % 2 ? 0.02 : 0.046), Math.cos((k / 10) * 6.283) * (k % 2 ? 0.02 : 0.046)]);
    m.plate(star, 0.004, M.paper([0xc8b070, 0x8fb0bc, 0xb87a6a][i % 3]), { at: [Math.cos(a) * 0.17, 1.62 - l, Math.sin(a) * 0.17], rot: [0, i * 40, 0], bevel: 0 });
  }
  m.solid(0.62, 1.02, 0.96);
});

const bornPrint = print('hospital-born', 640, 460, (g, w, h, rnd) => {
  paper(g, w, h, rnd, '#e2dac0', 0.4);
  text(g, 'First one born on board', w / 2, 62, 42, '#2f4a56', { font: FONT.serif, weight: '700', align: 'center' });
  text(g, '04:12 in the morning. 3.2 kilos. Loud.', w / 2, 98, 24, '#5a4a38', { font: FONT.serif, weight: '400', align: 'center' });
  // Everybody who was awake signed it
  const names = ['Ruth', 'T. Vel', 'Oona', 'Bashir', 'Inge', 'Lou', 'Mags', 'Eddo', 'Ilse', 'Dray', 'Sam', 'Noor', 'Jo', 'Kit', 'Marta', 'Finn', 'Ada', 'Wim', 'Rosa', 'Teo', 'Bea', 'Nils', 'Yara', 'Hal', 'Uma', 'Gus', 'Ivy', 'Piet', 'Lena', 'Omar', 'Zoe', 'Abe'];
  names.forEach((n, i) => {
    g.save();
    g.translate(48 + (i % 6) * 94 + rnd() * 16, 150 + Math.floor(i / 6) * 42 + rnd() * 10);
    g.rotate((rnd() - 0.5) * 0.4);
    text(g, n, 0, 0, 22 + rnd() * 9, ['#2a4a7a', '#7a2f2a', '#2f5a3a', '#3a3a3a', '#6a4a7a'][i % 5], { font: rnd() < 0.5 ? FONT.hand : FONT.marker, weight: '400' });
    g.restore();
  });
  // One hand, one foot, both very small; one square rubber print next to them
  g.fillStyle = '#c4722a';
  const blob = (x: number, y: number, rx: number, ry: number, a = 0): void => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, a, 0, 7);
    g.fill();
  };
  blob(250, 408, 15, 14);
  for (let i = 0; i < 5; i++) blob(234 + i * 8.5, 386 - Math.sin((i + 0.6) * 0.62) * 8, 3.4, 9, (i - 2) * 0.22);
  blob(316, 410, 10, 20, 0.15);
  for (let i = 0; i < 5; i++) blob(306 + i * 6, 386 + i * 1.5, 3.2 - i * 0.25, 4);
  g.fillStyle = '#3a3a34';
  for (let i = 0; i < 4; i++) g.fillRect(368, 384 + i * 11, 40, 7);
});
/** Framed sheet with sixty signatures, one tiny hand and foot, and the tread of one small robot. 1.4 m wide, back at z = 0, centre at y = 0. */
export const bornBoard = prop((m) => {
  const wood = M.wood(0x6a4a2c);
  m.box(1.5, 1.1, 0.02, wood, { at: [0, -0.55, 0.01], bevel: 0 });
  for (const s of [-1, 1]) m.box(0.07, 1.14, 0.05, wood, { at: [s * 0.74, -0.57, 0.025], bevel: 0.012 }).box(1.55, 0.07, 0.05, wood, { at: [0, s * 0.535 - 0.035, 0.025], bevel: 0.012 });
  m.print(bornPrint, 1.4, 1, { at: [0, 0, 0.024] });
});

const pulse = print('hospital-pulse', 1024, 512, (g, w, h) => {
  g.fillStyle = '#04120e';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(70,170,120,0.16)';
  g.lineWidth = 1;
  for (let x = 0; x < w; x += 32) g.strokeRect(x, 0, 32, h);
  for (let y = 0; y < h; y += 32) g.strokeRect(0, y, w, 32);
  const trace = (y: number, c: string, f: (x: number) => number): void => {
    g.strokeStyle = c;
    g.lineWidth = 5;
    g.shadowColor = c;
    g.shadowBlur = 12;
    g.beginPath();
    for (let x = 230; x < w - 26; x += 3) g.lineTo(x, y - f(x));
    g.stroke();
    g.shadowBlur = 0;
  };
  const beat = (x: number, n: number): number => {
    const t = (((x - 230) % n) + n) % n;
    return t < 12 ? t : t < 24 ? 24 - t : t < 34 ? -(t - 24) * 1.6 : t < 46 ? -16 + (t - 34) * 7.4 : t < 58 ? 73 - (t - 46) * 7.6 : t < 66 ? -18 + (t - 58) * 2.2 : 0;
  };
  trace(120, '#7ff0a0', (x) => beat(x, 152));
  trace(278, '#7fd8f0', (x) => Math.sin(x * 0.021) * 26);
  trace(430, '#f0c070', () => 0);
  const name = (y: number, a: string, b: string, c: string): void => {
    text(g, a, 26, y - 6, 30, c, { font: FONT.sign, weight: '700' });
    text(g, b, 26, y + 22, 19, c, { font: FONT.body, weight: '400', maxW: 196 });
  };
  name(118, 'The ship', '61, resting', '#a8f4bc');
  name(272, 'Sleepers', 'all 40,000 of them', '#a8e4f4');
  name(424, 'Patch', 'no heart found, seems fine', '#f4d49a');
});
/** The ward sister's big screen, 5.4 m wide: three lives on one wall. Back at z = 0, centre at y = 0. */
export const pulseWall = prop((m) => {
  const frame = M.paint(0x5f6f6a, { wear: 0.5 });
  m.box(5.7, 3, 0.16, frame, { at: [0, -1.5, 0.08], bevel: 0.05 });
  m.box(5.46, 2.76, 0.02, M.rubber(0x101614), { at: [0, -1.38, 0.166], bevel: 0 });
  m.print(pulse, 5.36, 2.68, { at: [0, 0, 0.18], glow: 1.15 });
  for (let i = 0; i < 6; i++) m.cyl(0.05, 0.05, i % 2 ? M.cast(0x2a2f2e) : M.polished(0xa88a4a, { rough: 0.35 }), { at: [2.1 + (i % 3) * 0.16, -1.44, 0.18], rot: [90, 0, 0], sides: 10, bevel: 0.01 });
  m.light([0, 0, 1.4], 0x8fe8b0, 1.6, 7);
});

const eggPlate = print('hospital-egg', 300, 380, (g, w, h) => {
  const s = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 210);
  s.addColorStop(0, '#4f6f80');
  s.addColorStop(1, '#0c161c');
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
  for (const [k, a] of [[1, 0.16], [0.94, 0.2], [0.88, 0.14]] as const) {
    g.fillStyle = `rgba(190,226,240,${a})`;
    g.beginPath();
    for (let t = 0; t <= 60; t++) {
      const q = (t / 60) * 6.283;
      g.lineTo(w / 2 + Math.sin(q) * 92 * k * (1 + 0.16 * Math.cos(q)), h / 2 - 8 - Math.cos(q) * -122 * k);
    }
    g.fill();
  }
  // Something curled up, with more arms than one would like
  g.strokeStyle = 'rgba(226,244,250,0.6)';
  for (let i = 0; i < 6; i++) {
    g.lineWidth = 9 - i;
    g.beginPath();
    for (let t = 0; t < 30; t++) {
      const q = i * 1.05 + t * 0.16;
      const r = 18 + t * 1.7;
      g.lineTo(w / 2 + Math.cos(q) * r, h / 2 + 10 + Math.sin(q) * r * 1.2);
    }
    g.stroke();
  }
  text(g, 'Cargo. Not a patient.', 14, h - 40, 19, '#d8ecf4', { font: FONT.type, weight: '700' });
  text(g, 'No name given. A. C.', 14, h - 16, 16, '#a8c4d0', { font: FONT.type, weight: '400' });
});
/** Light box with one X-ray too many on it, 0.56 x 0.68 m, back at z = 0, centre at y = 0 */
export const cargoXray = prop((m) => {
  m.box(0.62, 0.76, 0.07, M.paint(0x8a9290, { wear: 0.4 }), { at: [0, -0.38, 0.035], bevel: 0.014 });
  m.print(eggPlate, 0.54, 0.684, { at: [0, 0, 0.074], glow: 0.8, glowMode: 'steady' });
  for (const x of [-0.2, 0.2]) m.box(0.06, 0.03, 0.02, M.steel(0x9aa2a4), { at: [x, 0.335, 0.078], bevel: 0.005 });
  m.light([0, 0, 0.5], 0xa8d4e8, 0.6, 2.4);
});

export const samples = (): Samples => ({
  'frozen fountain': frozenFountain(),
  'tree tub': treeTub(0.9, 0x4a7a72),
  'cot kept': cot(0xc8a84a, true),
  'cot': cot(0x8fb0bc, false),
  'born board': bornBoard(),
  'pulse wall': pulseWall(),
  'cargo xray': cargoXray(),
});
