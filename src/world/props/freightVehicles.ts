import { M, type Matter, TINT } from '../stage/matter';
import { type Model, type V3, arc, prop, roundRect } from '../stage/model';
import { FONT, paper, scuff, text } from '../stage/prints';
import type { Samples } from './library';
import { AXIS, type V2, bar, bolts, brass, chain, dice, grain, hazard, ink, ring, rubberWheel, section, stencil } from './industryKit';
import { gasBottle, suitcase } from './freight';

/** Things with wheels: forklifts (Duchess first), trolleys, trailers, pallet jacks, hand trucks. Forks and handles point to +Z. */

/** Side view [z, y] pushed out sideways, `w` wide and centred on x */
const slab = (m: Model, outline: V2[], w: number, mat: Matter, x = 0, bevel = 0.02): void => {
  m.plate(outline, w, mat, { at: [x + w / 2, 0, 0], rot: [0, -90, 0], bevel });
};

interface ForkliftLook {
  color: number;
  wear: number;
  number: string;
  /** Height of the forks over the deck */
  lift: number;
  /** Mags's own touches */
  duchess: boolean;
}

function buildForklift(m: Model, o: ForkliftLook): void {
  const skin = M.paint(o.color, { wear: o.wear, rough: o.duchess ? 0.34 : 0.55 });
  const trim = o.duchess ? M.paint(0xb9ab84, { wear: 0.35 }) : M.paint(0x23272a, { wear: 0.7 });
  const iron = M.paint(0x25292c, { wear: 0.5 });
  const steel = M.steel(0x8b9092, { wear: 0.6 });
  const black = M.rubber(0x17181a);
  const metal = o.duchess ? brass(0.3) : M.steel(0x7f8587);

  // Wheels and what they stand on
  for (const s of [-1, 1]) {
    m.add(rubberWheel(0.33, 0.24, o.duchess ? 0xa89a74 : 0xa8a294), { at: [s * 0.47, 0.33, 0.44], rot: [0, s > 0 ? 0 : 180, 0] });
    m.add(rubberWheel(0.25, 0.19, o.duchess ? 0xa89a74 : 0xa8a294), { at: [s * 0.45, 0.25, -0.84], rot: [0, s > 0 ? 0 : 180, 0] });
    // Mudguard, a bent plate over the front wheel
    slab(m, [...arc(0.44, 0.33, 0.4, 20, 165, 9), ...arc(0.44, 0.33, 0.375, 165, 20, 9)], 0.26, skin, s * 0.47, 0.006);
  }
  m.cyl(0.07, 0.8, iron, { at: [-0.4, 0.33, 0.44], rot: AXIS.x }).cyl(0.05, 0.8, iron, { at: [-0.4, 0.25, -0.84], rot: AXIS.x });

  // Hull: cowl, floor, battery box under the seat
  slab(m, [[0.7, 0.2], [0.7, 0.72], [0.62, 1.06], [0.5, 1.12], [0.4, 1.1], [0.36, 0.7], [0.32, 0.4], [-0.02, 0.4], [-0.06, 0.74], [-0.12, 0.8], [-0.6, 0.86], [-0.7, 0.86], [-0.7, 0.2]], 0.66, skin);
  for (const s of [-1, 1]) {
    slab(m, [[0.02, 0.22], [0.02, 0.4], [-0.06, 0.72], [-0.64, 0.8], [-0.64, 0.56], [-0.5, 0.42], [-0.46, 0.22]], 0.17, skin, s * 0.41);
    // Step, grab handle, louvres and the battery hatch
    m.box(0.2, 0.025, 0.3, M.steel(0x5f6466, { wear: 0.9 }), { at: [s * 0.42, 0.3, 0.12] });
    for (let i = 0; i < 5; i++) m.box(0.006, 0.02, 0.24, black, { at: [s * 0.497, 0.4 + i * 0.045, -0.34 + i * 0.012], rot: [0, 0, s * 18], bevel: 0 });
    m.box(0.008, 0.035, 0.09, metal, { at: [s * 0.498, 0.66, -0.34] });
    m.tube([[s * 0.36, 1.03, 0.55], [s * 0.42, 1.2, 0.5], [s * 0.43, 1.42, 0.44]], 0.011, steel, { sides: 6 });
  }

  // Counterweight: the plan of it, cast in one piece and rounded behind
  const plan = (w: number, z0: number, z1: number, r: number): V2[] => [[-w / 2, -z0], [w / 2, -z0], ...arc(w / 2 - r, -z1 - r, r, 0, 90, 6), ...arc(-w / 2 + r, -z1 - r, r, 90, 180, 6)];
  const lay: V3 = [-90, 0, 0];
  m.plate(plan(1.08, -0.62, -1.2, 0.24), 0.34, skin, { at: [0, 0.55, 0], rot: lay, bevel: 0.035 });
  m.plate(plan(0.98, -0.66, -1.16, 0.22), 0.09, skin, { at: [0, 0.86, 0], rot: lay, bevel: 0.03 });
  m.plate(plan(0.68, -1.03, -1.21, 0.1), 0.38, skin, { at: [0, 0.18, 0], rot: lay, bevel: 0.025 });
  m.box(0.6, 0.34, 0.4, iron, { at: [0, 0.2, -0.86] });
  // Towing pin and rear lamps
  m.box(0.14, 0.14, 0.08, iron, { at: [0, 0.32, -1.22], bevel: 0.015 }).cyl(0.018, 0.22, steel, { at: [0, 0.3, -1.225] }).ball(0.026, steel, { at: [0, 0.53, -1.225], sides: 8 });
  for (const s of [-1, 1]) {
    m.box(0.1, 0.055, 0.02, black, { at: [s * 0.32, 0.76, -1.2] });
    m.box(0.04, 0.04, 0.02, M.glass(0x8c2a1c, 0.9), { at: [s * 0.342, 0.767, -1.207] }).box(0.04, 0.04, 0.02, M.glass(0xb8702c, 0.9), { at: [s * 0.298, 0.767, -1.207] });
  }
  if (!o.duchess) hazard(m, 0.62, 0.12, { at: [0, 0.68, -1.203], rot: [0, 180, 0] });

  // Seat
  const hide = M.leather(o.duchess ? 0x4a2a1c : 0x1f2022, { wear: 0.8 });
  m.box(0.46, 0.1, 0.44, hide, { at: [0, 0.85, -0.32], rot: [-4, 0, 0], bevel: 0.035 });
  m.box(0.44, 0.44, 0.1, hide, { at: [0, 0.93, -0.55], rot: [-10, 0, 0], bevel: 0.04 });
  for (const s of [-1, 1]) m.box(0.07, 0.12, 0.36, hide, { at: [s * 0.21, 0.88, -0.34], bevel: 0.03 });
  m.box(0.4, 0.04, 0.4, black, { at: [0, 0.82, -0.32] });

  // Wheel, levers, pedals, dash
  m.tube([[0, 0.95, 0.44], [0, 1.16, 0.26]], 0.022, black);
  ring(m, 0.155, 0.013, black, { at: [0, 1.165, 0.255], rot: [40 - 90, 0, 0], sides: 22 });
  for (const a of [0, 120, 240]) m.tube([[0, 1.165, 0.255], [Math.sin(a / 57.3) * 0.15, 1.165 + Math.cos(a / 57.3) * 0.15 * 0.77, 0.255 + Math.cos(a / 57.3) * 0.15 * 0.64]], 0.009, steel, { sides: 5 });
  m.ball(0.024, o.duchess ? M.gloss(0xc9c2ae) : black, { at: [-0.1, 1.26, 0.31], sides: 8 });
  for (let i = 0; i < 4; i++) {
    const x = 0.14 + i * 0.05;
    m.tube([[x, 1.06, 0.46], [x + 0.01, 1.2, 0.36 + (i === 1 ? 0.05 : 0)]], 0.006, steel, { sides: 5 });
    m.ball(0.019, M.gloss([0x7a2f1c, 0x1b1c1d, 0xb0a688, 0xa87420][i]), { at: [x + 0.01, 1.21, 0.355 + (i === 1 ? 0.05 : 0)], sides: 8 });
  }
  for (const x of [-0.12, 0.08]) m.box(0.08, 0.012, 0.11, black, { at: [x, 0.47, 0.3], rot: [-38, 0, 0] });
  m.print(ink('forklift-dash', 160, 80, (g, w, h) => {
    g.fillStyle = '#1a1c1d';
    g.fillRect(0, 0, w, h);
    for (const [x, a, t] of [[42, -0.6, 'charge'], [112, 0.5, 'hours']] as Array<[number, number, string]>) {
      g.fillStyle = '#d6cfb6';
      g.beginPath();
      g.arc(x, 36, 28, 0, 7);
      g.fill();
      g.strokeStyle = '#7a2f1c';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, 36);
      g.lineTo(x + Math.sin(a) * 22, 36 - Math.cos(a) * 22);
      g.stroke();
      text(g, t, x, 76, 14, '#d6cfb6', { align: 'center' });
    }
  }), 0.24, 0.12, { at: [-0.1, 1.075, 0.392], rot: [-5, 180, 0] });

  // Overhead guard
  const pipe = 0.024;
  for (const s of [-1, 1]) {
    m.tube([[s * 0.36, 1.0, 0.58], [s * 0.43, 1.5, 0.46], [s * 0.45, 2.1, 0.28], [s * 0.45, 2.13, -0.52], [s * 0.45, 0.9, -0.76]], pipe, trim, { corner: 0.08, sides: 9 });
    m.box(0.05, 0.02, 0.9, trim, { at: [s * 0.45, 2.125, -0.12] });
  }
  for (const z of [0.3, -0.52]) m.tube([[-0.45, 2.13, z], [0.45, 2.13, z]], pipe, trim, { sides: 8 });
  for (let i = 1; i < 8; i++) m.box(0.035, 0.018, 0.82, trim, { at: [-0.45 + i * 0.1125, 2.12, -0.11], bevel: 0.004 });
  if (o.duchess) {
    // Roof of canvas with a fringe, because she is a lady
    m.surface(14, 12, (u, v) => [(u - 0.5) * 1.06, 2.17 + 0.045 * Math.cos((u - 0.5) * 3) - 0.012 * Math.abs(Math.sin(u * 20)), 0.38 - v * 1.02], M.cloth(0x71664a, { wear: 0.4 }), { leaf: true });
    for (const [n, f] of [[22, (t: number): [V3, V3] => [[(t - 0.5) * 1.06, 2.175 + 0.045 * Math.cos((t - 0.5) * 3), 0.38], [0, 0, 0]]], [22, (t: number): [V3, V3] => [[(t - 0.5) * 1.06, 2.175 + 0.045 * Math.cos((t - 0.5) * 3), -0.64], [0, 0, 0]]], [20, (t: number): [V3, V3] => [[-0.53, 2.175, 0.38 - t * 1.02], [0, 90, 0]]], [20, (t: number): [V3, V3] => [[0.53, 2.175, 0.38 - t * 1.02], [0, 90, 0]]]] as Array<[number, (t: number) => [V3, V3]]>) {
      for (let i = 0; i <= n; i++) {
        const [at, rot] = f(i / n);
        m.box(0.034, 0.06 + ((i * 7) % 3) * 0.006, 0.003, M.cloth(i % 2 ? 0x5a2029 : 0x9c8f6c), { at: [at[0], at[1] - 0.07, at[2]], rot, bevel: 0 });
      }
    }
  }
  // Working lamps and beacon
  for (const s of [-1, 1]) {
    m.cyl(0.062, 0.07, iron, { at: [s * 0.36, 2.02, 0.35], rot: [100, 0, 0], sides: 14 });
    m.cyl(0.054, 0.012, M.glass(0x7d7a6c, 0.85), { at: [s * 0.36, 2.008, 0.416], rot: [100, 0, 0], sides: 14 });
    m.box(0.02, 0.09, 0.02, iron, { at: [s * 0.36, 2.04, 0.34] });
  }
  if (!o.duchess) m.cyl(0.055, 0.02, black, { at: [0.3, 2.135, -0.4] }).cyl(0.045, 0.09, M.glass(0xc07a1c, 0.75), { at: [0.3, 2.155, -0.4], bevel: 0.02 });

  // Mast: two pairs of channels, rams, chains
  const zMast = 0.84;
  const top = 2.06;
  const up = Math.max(0, o.lift - 0.12);
  const inner = up * 0.5;
  for (const s of [-1, 1]) {
    bar(m, section.C(0.09, 0.13, 0.018), [s * 0.36, 0.1, zMast], [s * 0.36, top, zMast], iron, { roll: s > 0 ? 180 : 0 });
    bar(m, section.C(0.07, 0.11, 0.016), [s * 0.29, 0.12 + inner, zMast + 0.01], [s * 0.29, top - 0.03 + inner, zMast + 0.01], M.steel(0x565b5d, { wear: 0.9 }), { roll: s > 0 ? 180 : 0 });
    m.cyl(0.028, 1.4, iron, { at: [s * 0.235, 0.16, zMast - 0.07] }).cyl(0.019, 0.55 + inner, M.polished(0xb4b8b8), { at: [s * 0.235, 1.5, zMast - 0.07] });
    // Leaf chain: plates and pins
    const c0 = 0.5 + up;
    const c1 = top - 0.1 + inner;
    m.box(0.026, c1 - c0, 0.012, M.steel(0x2c2f30, { wear: 0.9 }), { at: [s * 0.2, c0, zMast + 0.03], bevel: 0 });
    for (let y = c0; y < c1; y += 0.052) m.box(0.036, 0.034, 0.02, M.steel(0x5a5f61, { wear: 0.9 }), { at: [s * 0.2, y, zMast + 0.03], bevel: 0 });
    // Tilting ram from the frame to the mast
    m.tube([[s * 0.3, 0.5, 0.5], [s * 0.34, 0.66, zMast - 0.05]], 0.022, steel);
    if (!o.duchess) hazard(m, 0.07, 0.5, { at: [s * 0.36, 0.5, zMast + 0.067] });
  }
  for (const y of [0.16, 1.1, top - 0.1]) m.box(0.72, 0.09, 0.03, iron, { at: [0, y, zMast - 0.06] });
  m.box(0.6, 0.08, 0.03, M.steel(0x565b5d, { wear: 0.9 }), { at: [0, top - 0.12 + inner, zMast + 0.02] });
  m.cyl(0.05, 0.03, steel, { at: [-0.215, top - 0.08 + inner, zMast + 0.02], rot: AXIS.x, sides: 14 }).cyl(0.05, 0.03, steel, { at: [0.185, top - 0.08 + inner, zMast + 0.02], rot: AXIS.x, sides: 14 });
  m.tube([[0.12, 0.6, 0.72], [0.15, 1.5, 0.76], [0.13, 1.9 + inner, 0.8], [0.1, 1.3 + up * 0.6, 0.86], [0.12, 0.6 + up, 0.86]], 0.011, black, { sides: 5 });

  // Carriage, load guard and forks
  const zc = zMast + 0.1;
  for (const y of [o.lift + 0.06, o.lift + 0.44]) m.box(0.94, 0.1, 0.035, iron, { at: [0, y, zc] });
  for (const s of [-1, 1]) m.box(0.05, 0.4, 0.03, iron, { at: [s * 0.22, o.lift + 0.1, zc - 0.03] });
  m.tube([[-0.46, o.lift + 0.5, zc], [-0.46, o.lift + 1.1, zc], [0.46, o.lift + 1.1, zc], [0.46, o.lift + 0.5, zc]], 0.017, iron, { corner: 0.05, sides: 7 });
  for (let i = 1; i < 6; i++) m.tube([[-0.46 + i * 0.1533, o.lift + 0.5, zc], [-0.46 + i * 0.1533, o.lift + 1.09, zc]], 0.011, iron, { sides: 5 });
  const tine = M.steel(0x6a6f71, { wear: 1, rough: 0.5 });
  for (const s of [-1, 1]) slab(m, [[zc + 0.02, o.lift - 0.04], [zc + 1.12, o.lift - 0.012], [zc + 1.12, o.lift - 0.002], [zc + 0.065, o.lift + 0.004], [zc + 0.062, o.lift + 0.56], [zc + 0.02, o.lift + 0.56]], 0.1, tine, s * 0.27, 0.006);

  // Number and maker's plate
  const worn = o.duchess ? 0.12 : 0.55;
  const ringed = ink(`forklift-no-${o.number}-${o.duchess}`, 128, 128, (g, w, h, rnd) => {
    g.fillStyle = o.duchess ? '#cfc199' : '#ddd6c0';
    g.beginPath();
    g.arc(w / 2, h / 2, 60, 0, 7);
    g.fill();
    if (o.duchess) {
      g.strokeStyle = '#5a2029';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(w / 2, h / 2, 52, 0, 7);
      g.stroke();
    }
    text(g, o.number, w / 2, h / 2 + 32, 92, '#23211c', { align: 'center', font: o.duchess ? FONT.serif : FONT.sign, maxW: 92 });
    scuff(g, w, h, rnd, worn);
  });
  for (const s of [-1, 1]) m.print(ringed, 0.2, 0.2, { at: [s * 0.499, 0.3 + 0.32, -0.16], rot: [0, s * 90, 0] });
  m.print(ringed, 0.18, 0.18, { at: [0.2, 0.9, 0.669], rot: [-13, 0, 0] });

  m.solid(1.1, 1.0, 1.95, [0, 0, -0.24]).solid(1, 1.15, 0.95, [0, 1, -0.1]).solid(0.95, 2.1, 0.22, [0, 0, 0.84]);
  if (o.lift > 0.4) m.solid(0.7, 0.1, 1.15, [0, o.lift - 0.06, 1.5]);
}

/** Forklift, forks to +Z, about 1.1 x 2.2 x 3.2 m. `lift` = height of the forks (0.12 on the deck, up to 2) */
export const forklift = prop((m, color: number = TINT.hazard, number: string = '3', lift: number = 0.14) => {
  buildForklift(m, { color, wear: 0.62, number, lift, duchess: false });
});

/**
 * Forklift number 7, "Duchess": Mags Rourke's own. Burgundy and brass, coach lines, name plate, canvas roof with a
 * fringe, rear-view mirrors, a cushion, a mug holder, a bowling pin on the bonnet and a sticker on the bumper.
 * `covered` folds the mirrors in, for under a tarpaulin.
 */
export const duchess = prop((m, lift: number = 0.14, covered: boolean = false) => {
  buildForklift(m, { color: 0x4c1c22, wear: 0.22, number: '7', lift, duchess: true });
  const gold = brass(0.25);
  // Coach lines along battery box and counterweight
  const cream = M.paint(0xb9ab84, { wear: 0.15 });
  for (const s of [-1, 1]) {
    m.tube([[s * 0.497, 0.27, -0.04], [s * 0.497, 0.4, -0.03], [s * 0.497, 0.69, -0.09], [s * 0.497, 0.75, -0.6]], 0.004, cream, { corner: 0.03, sides: 4 });
    m.tube([[s * 0.545, 0.6, -0.68], [s * 0.545, 0.6, -0.95], [s * 0.46, 0.6, -1.14], [s * 0.28, 0.6, -1.205], [0, 0.6, -1.206]], 0.004, cream, { sides: 4, segments: 18 });
    if (covered) continue;
    // Mirrors on long stalks
    m.tube([[s * 0.44, 1.7, 0.41], [s * 0.6, 1.76, 0.52], [s * 0.66, 1.72, 0.55]], 0.008, gold, { sides: 6 });
    m.lathe([[0, 0], [0.05, 0.006], [0.068, 0.026], [0.07, 0.034], [0.064, 0.036]], gold, { at: [s * 0.67, 1.7, 0.58], rot: [-86, -s * 14, 0], sides: 18, crease: 50 });
    m.cyl(0.064, 0.003, M.steel(0xb9c2c6, { rough: 0.08, wear: 0 }), { at: [s * 0.667, 1.7, 0.546], rot: [-86, -s * 14, 0], sides: 18 });
  }
  // Name plate behind, brass, engraved and polished every Sunday
  m.plate(roundRect(0.5, 0.15, 0.03), 0.012, gold, { at: [0, 0.74, -1.198], rot: [0, 180, 0], bevel: 0.004 });
  m.print(ink('duchess-plate', 300, 90, (g, w, h) => {
    g.strokeStyle = '#33220c';
    g.lineWidth = 3;
    g.strokeRect(7, 7, w - 14, h - 14);
    text(g, 'Duchess', w / 2, 62, 58, '#33220c', { align: 'center', font: FONT.serif, weight: 'italic 700' });
  }), 0.47, 0.14, { at: [0, 0.74, -1.2115], rot: [0, 180, 0] });
  bolts(m, [[-0.22, 0.79, -1.21], [0.22, 0.79, -1.21], [-0.22, 0.69, -1.21], [0.22, 0.69, -1.21]], 0.007, '-z', gold);
  // Bumper sticker
  m.print(ink('duchess-sticker', 300, 96, (g, w, h, rnd) => {
    g.fillStyle = '#d8cfae';
    g.beginPath();
    g.roundRect(2, 2, w - 4, h - 4, 10);
    g.fill();
    text(g, 'My other car', w / 2, 40, 34, '#23384e', { align: 'center', maxW: w - 20 });
    text(g, 'is also a forklift', w / 2, 76, 34, '#7a2f1c', { align: 'center', maxW: w - 20 });
    scuff(g, w, h, rnd, 0.25);
  }), 0.235, 0.075, { at: [0.205, 0.46, -1.2125], rot: [0, 180, 2] });
  // Painted name on the cowl
  m.print(ink('duchess-script', 320, 110, (g, w) => {
    text(g, 'Duchess', w / 2, 76, 82, '#cfb878', { align: 'center', font: FONT.serif, weight: 'italic 700', maxW: w - 16 });
    g.strokeStyle = '#cfb878';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(60, 98);
    g.quadraticCurveTo(w / 2, 84, w - 60, 98);
    g.stroke();
  }), 0.4, 0.1375, { at: [-0.06, 0.93, 0.6655], rot: [-13, 0, 0] });
  // Cushion with crocheted squares, and one for the back
  const wool = [0x8c6a2a, 0x35586a, 0x6d2f2a, 0x8a846e];
  m.box(0.4, 0.07, 0.38, M.cloth(0x35586a), { at: [0, 0.945, -0.3], rot: [-4, 5, 0], bevel: 0.034 });
  for (let i = 0; i < 9; i++) m.box(0.108, 0.006, 0.1, M.cloth(wool[(i * 3 + (i > 4 ? 1 : 0)) % 4]), { at: [((i % 3) - 1) * 0.118 + (Math.floor(i / 3) - 1) * 0.01, 1.013 + (Math.floor(i / 3) - 1) * -0.008, -0.3 + (Math.floor(i / 3) - 1) * -0.11], rot: [-4, 5, 0], bevel: 0.002 });
  // Tartan rug over the backrest
  m.surface(8, 14, (u, v) => {
    const x = (u - 0.5) * 0.4;
    if (v < 0.5) return [x, 1.0 + v * 0.8 + 0.004 * Math.sin(u * 22), -0.475 - v * 0.16 + 0.006 * Math.sin(u * 12)];
    const t = (v - 0.5) * 2;
    return [x + t * 0.02, 1.4 + 0.015 * Math.sin(t * 3.1) - t * t * 0.46, -0.555 - Math.min(1, t * 2.4) * 0.12 - 0.012 * Math.sin(u * 14) * t];
  }, M.cloth(0x6d3a2a, { wear: 0.4 }), { leaf: true, size: [1, 1.8] });
  // Bowling pin on the bonnet: league champions, year 6
  m.cyl(0.035, 0.02, gold, { at: [0, 1.12, 0.52], sides: 14 });
  m.lathe([[0, 0], [0.014, 0], [0.02, 0.025], [0.023, 0.045], [0.018, 0.075], [0.01, 0.1], [0.009, 0.112], [0.0125, 0.128], [0.01, 0.142], [0, 0.147]], gold, { at: [0, 1.14, 0.52], sides: 12, crease: 70 });
  // Mug in a holder bent from wire
  ring(m, 0.047, 0.004, gold, { at: [-0.27, 1.12, 0.5], sides: 14 });
  m.tube([[-0.27, 1.12, 0.45], [-0.27, 1.06, 0.45], [-0.27, 1.06, 0.55]], 0.004, gold, { corner: 0.01, sides: 4 });
  m.lathe([[0, 0.002], [0.036, 0.002], [0.039, 0.09], [0.035, 0.09], [0.033, 0.012], [0, 0.012]], M.ceramic(0xb0a688), { at: [-0.27, 1.065, 0.5], sides: 14 });
  m.print(ink('mags-mug', 90, 60, (g, w) => text(g, 'MAGS', w / 2, 42, 34, '#4c1c22', { align: 'center' })), 0.05, 0.034, { at: [-0.27, 1.11, 0.461], rot: [0, 180, 0], bend: 0.04 });
  // Horn with a rubber bulb, where other forklifts have a beeper
  m.lathe([[0.012, 0], [0.014, 0.08], [0.02, 0.13], [0.034, 0.165], [0.056, 0.185], [0.05, 0.183], [0.03, 0.16]], gold, { at: [-0.44, 1.46, 0.5], rot: [80, -8, 0], sides: 16, crease: 50 });
  m.ball(0.032, M.rubber(0x17181a), { at: [-0.44, 1.45, 0.47], sides: 10 });
});

/** Tarpaulin thrown over a load `w` x `h` x `d` and tied down; hangs to `hem` metres above the deck */
export const tarpaulin = prop((m, w: number, h: number, d: number, color: number, hem: number = 0.25) => {
  const cloth = M.cloth(color, { wear: 0.5, rough: 0.8 });
  const n = 72;
  const edge = (a: number): V2 => {
    // Superellipse: nearly a rectangle with soft corners
    const c = Math.cos(a);
    const s = Math.sin(a);
    const k = Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(s), 7), -1 / 7);
    return [(c * k * w) / 2, (s * k * d) / 2];
  };
  m.surface(n, 16, (u, v) => {
    const a = u * Math.PI * 2;
    const [x, z] = edge(a);
    const corner = Math.pow(Math.abs(Math.sin(a * 2)), 3);
    if (v < 0.35) {
      const t = v / 0.35;
      return [x * t, h + 0.03 - 0.045 * Math.sin(t * Math.PI) * (0.6 + 0.4 * Math.sin(a * 3)) - 0.02 * t * t, z * t];
    }
    const t = (v - 0.35) / 0.65;
    const fold = Math.sin(a * 13 + 1) * 0.5 + Math.sin(a * 21) * 0.3 + Math.sin(a * 7) * 0.4;
    const out = 1 + (0.05 * t + 0.1 * t * corner) + (fold * 0.035 * t) / Math.max(w, d) * 1.6;
    const pinch = t > 0.55 && t < 0.75 ? 0.985 : 1;
    return [x * out * pinch, h + 0.01 - t * (h - hem) + 0.05 * Math.sin(a * 5) * t, z * out * pinch];
  }, cloth, { leaf: true, closeU: true, size: [(w + d) * 2, h + w / 2] });
  // Line round the waist
  const y = h - 0.46 * (h - hem);
  m.tube(Array.from({ length: 24 }, (_, i): V3 => {
    const a = (i / 24) * Math.PI * 2;
    const [x, z] = edge(a);
    const k = 1.045 + 0.05 * Math.pow(Math.abs(Math.sin(a * 2)), 3);
    return [x * k, y + 0.03 * Math.sin(a * 3), z * k];
  }), 0.011, M.cloth(0x8f7f58), { closed: true, segments: 60, sides: 5 });
  m.tube([[w * 0.2, y, d * 0.535], [w * 0.2 + 0.05, y - 0.12, d * 0.55], [w * 0.2 + 0.02, y - 0.4, d * 0.56]], 0.01, M.cloth(0x8f7f58), { sides: 5 });
  m.solid(w, h, d);
});

/** Hand pallet jack; the drawbar leans to -Z */
export const palletJack = prop((m, color: number) => {
  const skin = M.paint(color, { wear: 0.8 });
  const steel = M.steel(0x8b9092, { wear: 0.7 });
  for (const s of [-1, 1]) {
    const x = s * 0.19;
    slab(m, [[-0.02, 0.055], [1.12, 0.055], [1.17, 0.07], [1.17, 0.085], [-0.02, 0.105]], 0.15, skin, x, 0.008);
    for (const z of [0.98, 1.06]) m.cyl(0.036, 0.09, M.plastic(0x8a6a3a), { at: [x - 0.045, 0.036, z], rot: AXIS.x, sides: 12 });
    m.add(rubberWheel(0.09, 0.05, 0x8a8478), { at: [s * 0.07, 0.09, -0.16] });
  }
  slab(m, [[0.02, 0.07], [0.02, 0.32], [-0.04, 0.44], [-0.1, 0.44], [-0.1, 0.07]], 0.5, skin, 0, 0.014);
  m.cyl(0.05, 0.32, skin, { at: [0, 0.16, -0.16] }).cyl(0.026, 0.12, M.polished(0xb4b8b8), { at: [0, 0.48, -0.16] });
  m.box(0.14, 0.1, 0.12, skin, { at: [0, 0.14, -0.16] });
  m.tube([[0, 0.24, -0.2], [0, 0.7, -0.33], [0, 1.02, -0.42]], 0.021, skin);
  m.tube([[-0.02, 1.0, -0.42], [-0.13, 1.08, -0.445], [-0.13, 1.2, -0.48], [0.13, 1.2, -0.48], [0.13, 1.08, -0.445], [0.02, 1.0, -0.42]], 0.015, M.rubber(0x1b1c1d), { corner: 0.05, sides: 8 });
  m.tube([[0, 1.03, -0.43], [0.05, 1.12, -0.46]], 0.006, steel);
  bolts(m, [[-0.12, 0.3, 0.02], [0.12, 0.3, 0.02]], 0.014);
  m.print(stencil([['2 000 kg', 40], ['Not a scooter', 26]], 220, 90, '#e4dcc4', { align: 'center' }), 0.32, 0.13, { at: [0, 0.22, 0.022] });
  m.solid(0.55, 0.46, 1.35, [0, 0, 0.48]).solid(0.42, 1.22, 0.48, [0, 0, -0.3]);
});

/** Two-wheeled hand truck, 1.25 m, standing up and leaning on nothing */
export const handTruck = prop((m, color: number) => {
  const skin = M.paint(color, { wear: 0.75 });
  for (const s of [-1, 1]) {
    m.tube([[s * 0.17, 0.02, 0.0], [s * 0.19, 0.6, -0.02], [s * 0.19, 1.08, -0.05], [s * 0.19, 1.2, -0.13], [s * 0.19, 1.22, -0.2]], 0.015, skin, { corner: 0.08, sides: 8 });
    m.cyl(0.02, 0.1, M.rubber(0x1b1c1d), { at: [s * 0.19, 1.216, -0.15], rot: [-82, 0, 0], sides: 8 });
    m.add(rubberWheel(0.125, 0.06, 0x8a8478), { at: [s * 0.235, 0.125, -0.13] });
    m.tube([[s * 0.17, 0.32, -0.005], [s * 0.18, 0.125, -0.13], [s * 0.17, 0.06, -0.005]], 0.011, skin, { corner: 0.02, sides: 6 });
  }
  m.tube([[-0.27, 0.125, -0.13], [0.27, 0.125, -0.13]], 0.012, M.steel(0x8b9092));
  for (const y of [0.28, 0.52, 0.76, 1.0]) m.tube([[-0.185, y, -0.01 - y * 0.03], [0, y, -0.045 - y * 0.03], [0.185, y, -0.01 - y * 0.03]], 0.01, skin, { sides: 6 });
  m.box(0.42, 0.012, 0.24, M.steel(0x6a6f71, { wear: 1 }), { at: [0, 0.006, 0.12], bevel: 0.003 });
  m.box(0.38, 0.11, 0.012, M.steel(0x6a6f71, { wear: 1 }), { at: [0, 0.01, 0.005], bevel: 0.003 });
  m.solid(0.56, 1.24, 0.44, [0, 0, 0]);
});

/** Welder's trolley: oxygen and acetylene, chained in, with regulators, hoses and a torch hung over the handle */
export const gasTrolley = prop((m) => {
  const skin = M.paint(0x3a4a42, { wear: 0.8 });
  for (const s of [-1, 1]) {
    m.tube([[s * 0.2, 0.06, 0.02], [s * 0.2, 0.9, -0.14], [s * 0.2, 1.12, -0.24], [s * 0.2, 1.14, -0.32]], 0.017, skin, { corner: 0.08 });
    m.add(rubberWheel(0.16, 0.06, 0x8a8478), { at: [s * 0.32, 0.16, -0.16] });
  }
  m.tube([[-0.2, 1.14, -0.31], [0.2, 1.14, -0.31]], 0.017, skin).tube([[-0.34, 0.16, -0.16], [0.34, 0.16, -0.16]], 0.014, M.steel(0x8b9092));
  m.box(0.52, 0.02, 0.3, skin, { at: [0, 0.05, 0.06] }).box(0.52, 0.06, 0.02, skin, { at: [0, 0.05, 0.21] });
  for (const y of [0.45, 0.85]) m.box(0.5, 0.05, 0.02, skin, { at: [0, y, -0.09] });
  for (const s of [-1, 1]) {
    m.add(gasBottle(s < 0 ? 0 : 1), { at: [s * 0.125, 0.07, 0.06], rot: [0, s * 20, 0] });
    // Regulator: a body and two gauges
    const x = s * 0.125;
    m.cyl(0.028, 0.05, brass(), { at: [x, 1.52, 0.1], rot: AXIS.z, sides: 12 });
    for (const [dx, dy] of [[-0.035, 0.04], [0.035, 0.045]]) {
      m.cyl(0.03, 0.022, brass(), { at: [x + dx, 1.52 + dy, 0.115], rot: AXIS.z, sides: 14 }).cyl(0.026, 0.002, M.paper(0xc9c4b4), { at: [x + dx, 1.52 + dy, 0.137], rot: AXIS.z, sides: 14 });
      m.box(0.003, 0.02, 0.001, M.paint(0x7a2f1c), { at: [x + dx, 1.52 + dy, 0.1395], rot: [0, 0, dx * 900], bevel: 0 });
    }
    m.tube([[x, 1.5, 0.15], [x + s * 0.09, 1.3, 0.24], [x + s * 0.13, 0.7, 0.2], [x + s * 0.02, 0.42, 0.24], [x - s * 0.07, 0.62, 0.23], [-0.02 + s * 0.008, 1.0, 0.12], [-0.02 + s * 0.012, 1.18, -0.26], [-0.02 + s * 0.012, 0.95, -0.36]], 0.009, M.rubber(s < 0 ? 0x24405c : 0x6a2620), { sides: 5, segments: 34 });
  }
  m.tube([[-0.02, 0.97, -0.36], [-0.02, 0.8, -0.38], [-0.02, 0.66, -0.4], [-0.02, 0.62, -0.37]], 0.011, brass(), { sides: 7 });
  chain(m, [-0.24, 0.87, -0.08], [-0.235, 0.85, 0.1], 0.06);
  chain(m, [-0.235, 0.85, 0.1], [0.235, 0.85, 0.1], 0.06, 0x5d6264, -0.05);
  chain(m, [0.235, 0.85, 0.1], [0.24, 0.87, -0.08], 0.06);
  m.solid(0.6, 1.5, 0.45);
});

/** Flat trolley to tow behind a forklift, `len` m long, on four rubber wheels, drawbar towards +Z */
export const flatTrailer = prop((m, len: number, color: number, stakes: boolean = true) => {
  const skin = M.paint(color, { wear: 0.8 });
  const w = 1.3;
  const y = 0.5;
  for (const s of [-1, 1]) {
    bar(m, section.C(0.05, 0.12, 0.01), [s * (w / 2 - 0.03), y - 0.09, -len / 2], [s * (w / 2 - 0.03), y - 0.09, len / 2], skin, { roll: s > 0 ? 180 : 0 });
    for (const z of [-1, 1]) {
      m.add(rubberWheel(0.21, 0.13, 0x9a9486), { at: [s * (w / 2 - 0.12), 0.21, z * (len / 2 - 0.42)], rot: [0, z > 0 ? 11 : 0, 0] });
      m.box(0.1, 0.12, 0.14, skin, { at: [s * (w / 2 - 0.24), 0.26, z * (len / 2 - 0.42)] });
    }
  }
  for (const z of [-1, 1]) {
    bar(m, section.C(0.05, 0.12, 0.01), [-w / 2 + 0.03, y - 0.09, z * (len / 2 - 0.02)], [w / 2 - 0.03, y - 0.09, z * (len / 2 - 0.02)], skin, { roll: z > 0 ? 0 : 180 });
    m.tube([[-w / 2 + 0.2, 0.21, z * (len / 2 - 0.42)], [w / 2 - 0.2, 0.21, z * (len / 2 - 0.42)]], 0.025, M.steel(0x5f6466));
    m.box(0.12, 0.1, 0.12, M.paint(0x25292c), { at: [0, 0.28, z * (len / 2 - 0.42)] });
    hazard(m, w - 0.1, 0.1, { at: [0, y - 0.09, z * (len / 2 + 0.007)], rot: [0, z > 0 ? 0 : 180, 0] });
  }
  const r = dice(Math.round(len * 10));
  const n = 9;
  grain(m, 2.4, () => {
    for (let i = 0; i < n; i++) m.box(w / n - 0.008, 0.035, len - 0.02 - r() * 0.03, M.wood([0x594732, 0x64503a, 0x4f3f2c][i % 3], { wear: 0.9 }), { at: [-w / 2 + ((i + 0.5) * w) / n, y - 0.03, 0], bevel: 0.004 });
  }, true);
  if (stakes) {
    for (const s of [-1, 1]) for (const z of [-1, 1]) m.box(0.05, 0.62, 0.05, skin, { at: [s * (w / 2 - 0.05), y - 0.02, z * (len / 2 - 0.06)] });
    m.tube([[-w / 2 + 0.05, y + 0.58, -len / 2 + 0.06], [w / 2 - 0.05, y + 0.58, -len / 2 + 0.06]], 0.018, skin);
    for (const h of [0.2, 0.38]) m.box(w - 0.1, 0.07, 0.02, M.wood(0x64503a, { wear: 0.8 }), { at: [0, y + h, -len / 2 + 0.06] });
  }
  // Drawbar with an eye, resting on the deck
  m.tube([[-0.25, 0.26, len / 2 - 0.3], [0, 0.2, len / 2 + 0.35], [0.25, 0.26, len / 2 - 0.3]], 0.022, skin, { corner: 0.05 });
  m.tube([[0, 0.2, len / 2 + 0.33], [0, 0.05, len / 2 + 0.95]], 0.024, skin);
  ring(m, 0.045, 0.014, M.steel(0x6a6f71, { wear: 1 }), { at: [0, 0.05, len / 2 + 1.0], rot: [6, 0, 0] });
  m.solid(w, y + 0.01, len);
});

/** Station luggage barrow with brass rail; `load` puts cases on it */
export const luggageBarrow = prop((m, load: boolean = true) => {
  const wood = M.wood(0x5a3d24, { wear: 0.6 });
  const gold = brass(0.5);
  const iron = M.paint(0x2c3a34, { wear: 0.7 });
  for (let i = 0; i < 6; i++) m.box(0.125, 0.03, 1.25, wood, { at: [-0.3375 + i * 0.135, 0.4, 0], bevel: 0.004 });
  for (const s of [-1, 1]) {
    m.box(0.04, 0.07, 1.3, iron, { at: [s * 0.37, 0.335, 0] });
    m.add(rubberWheel(0.17, 0.05, 0x5a3d24), { at: [s * 0.43, 0.17, -0.4] }).add(rubberWheel(0.17, 0.05, 0x5a3d24), { at: [s * 0.43, 0.17, 0.4] });
    m.box(0.05, 0.18, 0.05, iron, { at: [s * 0.37, 0.17, -0.4] }).box(0.05, 0.18, 0.05, iron, { at: [s * 0.37, 0.17, 0.4] });
  }
  m.tube([[-0.37, 0.4, -0.6], [-0.37, 1.35, -0.66], [0.37, 1.35, -0.66], [0.37, 0.4, -0.6]], 0.016, gold, { corner: 0.16, sides: 9 });
  for (const x of [-0.18, 0, 0.18]) m.tube([[x, 0.42, -0.602], [x, 1.33, -0.659]], 0.009, gold);
  m.tube([[-0.37, 0.95, -0.635], [0.37, 0.95, -0.635]], 0.009, gold);
  if (load) {
    m.add(suitcase('trunk', 0x3a2a20, 4), { at: [0, 0.43, -0.28], scale: 0.82 });
    m.add(suitcase('leather', 0x6d4526, 2), { at: [-0.02, 0.43, 0.14], rot: [-6, 3, 0] });
    m.add(suitcase('leather', 0x54301c, 8), { at: [0.03, 0.43, 0.38], rot: [-7, -4, 0] });
    m.add(suitcase('vanity', 0x35586a, 1), { at: [0.05, 0.93, -0.28], rot: [0, 30, 0], scale: 0.9 });
  }
  m.solids.length = 0;
  m.solid(0.86, load ? 1 : 0.43, 1.3);
});

/** Card for the windscreen of a parked forklift, folded once; 0.15 m */
export const magsCard = prop((m) => {
  for (const s of [-1, 1]) m.box(0.15, 0.11, 0.002, M.paper(0xc9c0a2), { at: [0, 0, s * 0.024], rot: [s * -13, 0, 0], bevel: 0 });
  m.print(ink('mags-card', 225, 165, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#ddd3b4', 0.4);
    text(g, 'Dear whoever wakes first,', 14, 34, 19, '#26211a', { font: FONT.hand, maxW: w - 24 });
    text(g, 'she pulls to the left.', 14, 66, 21, '#26211a', { font: FONT.hand, maxW: w - 24 });
    text(g, 'Talk to her. Not about', 14, 94, 21, '#26211a', { font: FONT.hand, maxW: w - 24 });
    text(g, 'the gantry crane.', 14, 122, 21, '#26211a', { font: FONT.hand, maxW: w - 24 });
    text(g, 'Mags', 150, 152, 26, '#4c1c22', { font: FONT.hand });
  }), 0.146, 0.107, { at: [0, 0.055, 0.0135], rot: [-13, 0, 0] });
});

export const samples = (): Samples => ({
  duchess: duchess(),
  forklift: forklift(TINT.hazard, '3', 1.1),
  'forklift teal': forklift(0x35545a, '12', 0.14),
  'duchess under tarp': { width: 3.4, build: (s) => s.put(duchess(0.14, true), 0, 0, 30).spot(0, 0, 30, (t) => void t.put(tarpaulin(1.2, 2.28, 1.95, 0x55583a, 0.55), 0, -0.25, 0, { solid: false }).put(magsCard(), 0.27, 1.55, 0, { y: 0.145, solid: false })) },
  tarpaulin: tarpaulin(1.8, 1.1, 1.3, 0x3d4a50),
  'pallet jack': palletJack(TINT.oxide),
  'hand truck': handTruck(0x35545a),
  'gas trolley': gasTrolley(),
  'flat trailer': flatTrailer(2.6, TINT.hazard),
  'luggage barrow': luggageBarrow(true),
  'mags card': magsCard(),
});
