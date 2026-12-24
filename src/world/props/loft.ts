import { M } from '../stage/matter';
import { prop } from '../stage/model';
import { FONT, print, scuff, text } from '../stage/prints';
import type { Samples } from './library';

/** Eddo Winters' pigeon loft, painted in what was left over from the tram. Fourteen birds, at the time. */

type V2 = [number, number];

const GREEN = 0x3f5f4c;
const CREAM = 0xb8a987;

const loftSign = print('loft-sign', 520, 96, (g, w, h, rnd) => {
  g.fillStyle = '#2f4a3c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c9a24a';
  g.lineWidth = 4;
  g.strokeRect(8, 8, w - 16, h - 16);
  text(g, 'Winters Express', w / 2, 50, 38, '#e6cf8e', { font: FONT.serif, weight: 700, align: 'center', maxW: w - 60 });
  text(g, 'back before you know it', w / 2, 76, 20, '#c9b98a', { font: FONT.serif, weight: 'italic 400', align: 'center', maxW: w - 60 });
  scuff(g, w, h, rnd, 0.5);
});

/** Who was counted when. The first four in chalk by Eddo, the rest by somebody with a very steady hand */
const slate = print('loft-slate', 300, 400, (g, w, h) => {
  g.fillStyle = '#23292a';
  g.fillRect(0, 0, w, h);
  const chalk = '#d8d6c8';
  text(g, 'Head count', w / 2, 46, 32, chalk, { font: FONT.marker, weight: 400, align: 'center' });
  g.strokeStyle = 'rgba(216,214,200,0.6)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(30, 60);
  g.lineTo(w - 30, 64);
  g.stroke();
  const rows: Array<[string, string]> = [['Year 9', '14'], ['Year 11', '14'], ['Year 12', '14'], ['Year 30', '61'], ['Year 60', '212'], ['Year 61', '212?'], ['Year 62', 'yes']];
  rows.forEach(([a, b], i) => {
    const own = i < 3;
    const o = { font: own ? FONT.hand : FONT.type, weight: own ? 700 : 400 } as const;
    text(g, a, 38, 104 + i * 41, own ? 27 : 24, own ? chalk : '#e0c96a', o);
    text(g, b, w - 38, 104 + i * 41, own ? 29 : 25, own ? chalk : '#e0c96a', { ...o, align: 'right' });
  });
});

/** 1.7 m wide, faces +Z */
export const pigeonLoft = prop((m) => {
  const wood = M.wood(0x6a4a2c, { wear: 0.6 });
  const green = M.paint(GREEN, { wear: 0.7, metal: 0 });
  const cream = M.paint(CREAM, { wear: 0.6, metal: 0 });
  const dark = M.cloth(0x14110e);
  const [w, h, d, y0] = [1.56, 0.92, 0.6, 0.72];
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.075, y0 + 0.04, 0.075, wood, { at: [x * (w / 2 - 0.07), 0, z * (d / 2 - 0.06)] });
  for (const z of [-1, 1]) m.box(w - 0.1, 0.06, 0.035, wood, { at: [0, 0.24, z * (d / 2 - 0.06)] });
  for (const z of [-1, 1]) m.box(0.9, 0.05, 0.03, wood, { at: [0, 0.4, z * (d / 2 - 0.06)], rot: [0, 0, z * 26] });
  m.box(w, 0.05, d, wood, { at: [0, y0, 0] });
  // Sides and back of upright boards
  const boards = 9;
  for (let i = 0; i < boards; i++) m.box(w / boards - 0.006, h, 0.028, green, { at: [-w / 2 + (w * (i + 0.5)) / boards, y0 + 0.05, -d / 2 + 0.014] });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.box(0.028, h, d / 4 - 0.006, green, { at: [s * (w / 2 - 0.014), y0 + 0.05, -d / 2 + (d * (i + 0.5)) / 4] });
  m.box(w - 0.06, h - 0.02, 0.02, dark, { at: [0, y0 + 0.06, d / 2 - 0.26] });
  // The front: two rows of four doors with round heads, cut right through
  const arch = (cx: number, y: number): V2[] => {
    const [hw, up] = [0.088, 0.13];
    const l: V2[] = [[cx - hw, y], [cx + hw, y]];
    for (let i = 0; i <= 8; i++) l.push([cx + Math.cos((i / 8) * Math.PI) * hw, y + up + Math.sin((i / 8) * Math.PI) * hw]);
    return l;
  };
  const holes: V2[][] = [];
  for (const y of [0.09, 0.51]) for (let i = 0; i < 4; i++) holes.push(arch(-0.555 + i * 0.37, y));
  m.plate([[-w / 2 + 0.02, 0], [w / 2 - 0.02, 0], [w / 2 - 0.02, h], [-w / 2 + 0.02, h]], 0.03, green, { at: [0, y0 + 0.05, d / 2 - 0.03], holes, bevel: 0.004 });
  for (let r = 0; r < 2; r++) {
    const y = y0 + 0.05 + (r ? 0.51 : 0.09);
    m.box(w - 0.04, 0.022, 0.17, wood, { at: [0, y - 0.026, d / 2 + 0.075] });
    for (const s of [-1, 0, 1]) m.box(0.022, 0.09, 0.12, cream, { at: [s * 0.7, y - 0.116, d / 2 + 0.05] });
    // Walls between the boxes, and straw that sticks out
    for (let i = 0; i < 5; i++) m.box(0.018, 0.36, 0.22, wood, { at: [-0.74 + i * 0.37, y - 0.02, d / 2 - 0.15] });
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 7; k++) {
        const a = m.random() * 6.28;
        m.box(0.1 + m.random() * 0.07, 0.005, 0.006, M.paper(0xb8964a), { at: [-0.555 + i * 0.37 + (m.random() - 0.5) * 0.11, y + 0.002 + k * 0.004, d / 2 - 0.03 + (m.random() - 0.5) * 0.12], rot: [m.random() * 14 - 7, (a * 180) / Math.PI, m.random() * 16 - 8], bevel: 0 });
      }
    }
  }
  for (const s of [-1, 1]) m.box(0.05, h + 0.02, 0.05, cream, { at: [s * (w / 2 - 0.012), y0 + 0.04, d / 2 - 0.012] });
  // A roof of overlapping boards, and gables under it
  const eave = y0 + 0.05 + h;
  const [run, rise] = [d / 2 + 0.17, 0.3];
  const tilt = (Math.atan2(rise, run) * 180) / Math.PI;
  for (const s of [-1, 1]) {
    m.plate([[-d / 2, 0], [d / 2, 0], [0, (rise * d) / 2 / run]], 0.03, green, { at: [s * (w / 2 - 0.02) - (s > 0 ? 0.01 : 0.02), eave - 0.005, 0], rot: [0, 90, 0], bevel: 0.003 });
    for (let i = 0; i < 4; i++) {
      const k = (i + 0.5) / 4;
      m.box(w + 0.22, 0.022, (Math.hypot(run, rise) / 4) * 1.22, M.wood(i % 2 ? 0x54402c : 0x5e4830, { wear: 0.8 }), { at: [0, eave - 0.02 + rise * (1 - k) + 0.012, s * run * k], rot: [s * (tilt - 4), 0, 0] });
    }
  }
  m.box(w + 0.24, 0.035, 0.09, cream, { at: [0, eave + rise - 0.005, 0] });
  // Weather vane. There is no weather, so it points at the tram stop.
  const top = eave + rise + 0.03;
  const brass = M.polished(0xb08a3a, { rough: 0.3 });
  m.cyl(0.009, 0.34, brass, { at: [0, top, 0], sides: 8 });
  m.tube([[-0.24, top + 0.2, 0], [0.24, top + 0.2, 0]], 0.006, brass, { sides: 6 });
  const tram: V2[] = [[-0.15, 0], [0.15, 0], [0.16, 0.03], [0.15, 0.105], [0.1, 0.125], [-0.1, 0.125], [-0.15, 0.105], [-0.16, 0.03]];
  const windows: V2[][] = [-0.1, -0.034, 0.034, 0.1].map((x) => [[x - 0.022, 0.05], [x + 0.022, 0.05], [x + 0.022, 0.092], [x - 0.022, 0.092]]);
  m.plate(tram, 0.012, brass, { at: [0, top + 0.31, -0.006], holes: windows, bevel: 0.002 });
  for (const x of [-0.09, 0.09]) m.cyl(0.022, 0.014, brass, { at: [x, top + 0.31, -0.007], rot: [90, 0, 0], sides: 12 });
  m.plate([[0, 0], [0.07, 0.035], [0, 0.07]], 0.008, brass, { at: [0.24, top + 0.165, -0.004], bevel: 0.001 });
  // His name on it, and the count on a nail
  m.box(0.82, 0.16, 0.018, wood, { at: [0, y0 - 0.13, d / 2 + 0.012] });
  m.print(loftSign, 0.79, 0.142, { at: [0, y0 - 0.05, d / 2 + 0.0225] });
  m.box(0.33, 0.43, 0.02, wood, { at: [w / 2 + 0.012, y0 + 0.28, 0], rot: [0, 90, 0] });
  m.print(slate, 0.29, 0.386, { at: [w / 2 + 0.0235, y0 + 0.495, 0], rot: [0, 90, 0] });
  m.solid(w + 0.1, eave + 0.2, d + 0.24);
});

/** A tin dish and what has been left of supper */
export const grainDish = prop((m, full: boolean = true) => {
  m.lathe([[0.001, 0.008], [0.13, 0.008], [0.165, 0.05], [0.172, 0.05], [0.14, 0], [0.001, 0]], M.steel(0x8d9594, { wear: 0.7 }), { sides: 20 });
  if (full) m.lathe([[0.138, 0.018], [0.09, 0.03], [0.001, 0.036]], M.soil(0xb08a42), { sides: 14 });
  for (let i = 0; i < 26; i++) {
    const a = m.random() * 6.28;
    const r = 0.18 + m.random() * m.random() * 0.5;
    m.box(0.012, 0.006, 0.008, M.paper(i % 3 ? 0xb8923e : 0x8a5a2a), { at: [Math.cos(a) * r, 0, Math.sin(a) * r], rot: [0, a * 57, 0], bevel: 0 });
  }
});

export const samples = (): Samples => ({ 'pigeon loft': pigeonLoft(), 'grain dish': grainDish(), 'empty dish': grainDish(false) });
