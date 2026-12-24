import { M, type Matter, TINT } from '../stage/matter';
import { type Model, type V3, arc, prop, roundRect } from '../stage/model';
import { FONT, print, text } from '../stage/prints';
import type { Samples } from './library';
import { type V2, WARD, brass, castor, drape, hang, label, linen, onCastors, patchNote, pillow, pull, spokeWheel } from './medicalParts';

/** The ward: beds, trolleys, wheels, curtains, and everything on a hospital wall. Beds have their head at -Z. */

const frame = (): Matter => M.steel(WARD.frame, { rough: 0.32, wear: 0.4 });
const enamel = (c: number = WARD.enamel, wear = 0.5): Matter => M.paint(c, { wear, rough: 0.34 });

const chart = (n: number) =>
  print(`ward-chart-${n}`, 208, 288, (g, w, h) => {
    const [name, what, cause, plan] = [
      ['D. Kovac', 'One flat finger', 'Jigsaw', 'Find the piece'],
      ['E. Winters', 'Lip, swollen', 'Trumpet', 'Silence, 3 days.\nFor all of us.'],
      ['L. Bertrand', 'Burnt tongue', 'Own chilli', 'He is proud of it'],
      ['M. Rourke', 'Toe, blue', 'Bowling ball', 'It was a strike'],
    ][n % 4];
    g.fillStyle = '#cfcab8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#35606a';
    g.fillRect(0, 0, w, 34);
    text(g, 'Aegis hospital', 10, 25, 21, '#dfe0d2');
    [['Name', name], ['Complaint', what], ['Cause', cause], ['Treatment', plan]].forEach(([a, b], i) => {
      text(g, a, 10, 58 + i * 52, 15, '#5a6a6a', { weight: 400 });
      b.split('\n').forEach((t, k) => text(g, t, 12, 82 + i * 52 + k * 24, 22, '#26344f', { font: FONT.hand, weight: 600, maxW: w - 22 }));
    });
    text(g, 'Dr I. Halloran', w - 10, h - 8, 17, '#26344f', { font: FONT.hand, align: 'right', weight: 400 });
  });

/** Clipboard with one of four patient charts, 0.23 x 0.33 m, back at z = 0, hangs from y = 0 */
export const patientChart = prop((m, n: number) => {
  m.plate(roundRect(0.23, 0.33, 0.012), 0.005, M.wood(0x6a4c30, { wear: 0.6 }), { at: [0, -0.165, 0] });
  m.print(chart(n), 0.205, 0.284, { at: [0, -0.175, 0.007] });
  m.box(0.09, 0.03, 0.014, M.steel(WARD.chrome), { at: [0, -0.035, 0.003], bevel: 0.003 });
});

/** Tubular bed frame on castors with enamelled ends, crank and folded side rails; mattress top at 0.62 m */
const bedFrame = prop((m, color: number) => {
  const st = frame();
  const [W, L] = [0.92, 2.02];
  const h = onCastors(m, W - 0.12, L - 0.1, 0.055);
  const [z0, z1] = [L / 2 - 0.03, -L / 2 + 0.03];
  for (const s of [-1, 1]) {
    m.box(0.045, 0.06, L - 0.06, st, { at: [s * (W / 2 - 0.05), 0.4, 0], bevel: 0.01 });
    // Side rail, folded down
    m.tube([[s * (W / 2 + 0.01), 0.4, -0.55], [s * (W / 2 + 0.035), 0.26, -0.5], [s * (W / 2 + 0.035), 0.26, 0.45], [s * (W / 2 + 0.01), 0.4, 0.5]], 0.011, st, { corner: 0.06 });
    m.tube([[s * (W / 2 + 0.028), 0.33, -0.5], [s * (W / 2 + 0.028), 0.33, 0.45]], 0.008, st);
    for (const z of [-0.2, 0.15]) m.tube([[s * (W / 2 + 0.03), 0.26, z], [s * (W / 2 + 0.01), 0.41, z]], 0.007, st);
  }
  for (const z of [-0.7, -0.35, 0, 0.35, 0.7]) m.box(W - 0.12, 0.025, 0.06, st, { at: [0, 0.42, z] });
  // Head and foot: a bent tube with an enamelled panel between
  for (const [z, top] of [[z1, 1.08], [z0, 0.88]]) {
    m.tube([[-W / 2 + 0.05, h, z], [-W / 2 + 0.03, top, z], [W / 2 - 0.03, top, z], [W / 2 - 0.05, h, z]], 0.018, st, { corner: 0.13 });
    m.plate(roundRect(W - 0.17, top - 0.56, 0.05), 0.016, enamel(color, 0.4), { at: [0, 0.5 + (top - 0.56) / 2, z - 0.008], bevel: 0.005 });
    m.tube([[-W / 2 + 0.05, 0.47, z], [W / 2 - 0.05, 0.47, z]], 0.011, st);
  }
  // Crank for the back rest
  m.tube([[0.18, 0.36, z0 - 0.3], [0.18, 0.36, z0 + 0.09], [0.18, 0.28, z0 + 0.1], [0.18, 0.28, z0 + 0.17]], 0.009, st, { corner: 0.015 }).cyl(0.014, 0.07, M.plastic(0x26292b), { at: [0.18, 0.28, z0 + 0.11], rot: [90, 0, 0] });
  m.solid(W, 0.62, L).solid(W, 1.05, 0.08, [0, 0, z1]).solid(W, 0.86, 0.08, [0, 0, z0]);
});

/**
 * Hospital bed, head at -Z, 0.95 x 2.1 m. `state`: 'made' with tight corners, 'unmade' as somebody left it,
 * 'bare' striped mattress only. `chart` 0 to 3 hangs a patient chart at the foot, -1 none.
 */
export const hospitalBed = prop((m, state: 'made' | 'unmade' | 'bare', color: number, blanket: number, chartNo: number) => {
  m.add(bedFrame(color));
  const [w, y] = [0.86, 0.45];
  if (state === 'bare') {
    m.box(w, 0.15, 1.9, linen(0x8d8f88), { at: [0, y, 0], bevel: 0.04 });
    for (let i = -4; i <= 4; i++) m.box(0.02, 0.002, 1.8, linen(0x4f6070), { at: [i * 0.09, y + 0.15, 0], bevel: 0 });
    for (let i = 0; i < 3; i++) m.plate(roundRect(0.5, 0.36, 0.05), 0.05, i === 1 ? linen(WARD.sheet) : M.cloth(blanket), { at: [0.03 * (i % 2), y + 0.15 + i * 0.05, -0.55], rot: [-90, 0, 0], bevel: 0.02 });
    m.add(pillow(0.58, 0.38, 0, WARD.sheet), { at: [-0.02, y + 0.3, -0.56], rot: [0, 8, 0] });
  } else if (state === 'made') {
    m.box(w, 0.15, 1.9, linen(WARD.sheet), { at: [0, y, 0], bevel: 0.04 });
    drape(m, w, y + 0.155, 0.95, -0.42, 0.13, M.cloth(blanket, { wear: 0.3 }), { front: 0.02 });
    // Sheet folded back over the blanket
    drape(m, w + 0.012, y + 0.168, -0.3, -0.5, 0.13, linen(WARD.sheet), { nv: 3 });
    m.add(pillow(0.62, 0.4, 0.15, WARD.sheet), { at: [0, y + 0.155, -0.7] });
  } else {
    // Back rest up, blanket thrown aside, a dent in the pillow
    m.box(w, 0.15, 1.12, linen(WARD.sheet), { at: [0, y, 0.39], bevel: 0.04 });
    m.box(w, 0.15, 0.86, linen(WARD.sheet), { at: [0, y + 0.2, -0.53], rot: [28, 0, 0], bevel: 0.04 });
    m.box(0.6, 0.03, 0.7, frame(), { at: [0, y + 0.11, -0.52], rot: [28, 0, 0] });
    m.add(pillow(0.6, 0.38, 1, WARD.sheet), { at: [0.03, y + 0.44, -0.72], rot: [32, -7, 0] });
    drape(m, w, y + 0.155, 0.95, -0.12, 0.2, linen(WARD.sheet), { crumple: 0.8, seed: 3 });
    m.surface(24, 20, (u, v) => {
      const x = -0.5 + u * 0.95 + 0.12 * v;
      const z = 0.92 - v * 1.0 - 0.22 * u * v;
      const ruck = 0.05 * Math.abs(Math.sin(u * 7 + v * 5)) + 0.03 * Math.abs(Math.sin(v * 13 - u * 6)) + 0.012 * Math.sin(u * 31 + v * 17);
      const off = Math.max(0, x - w / 2 + 0.02);
      const left = Math.max(0, -w / 2 - x);
      return [Math.min(x, w / 2 + 0.03 + off * 0.12) + left * 0.8, y + 0.18 + ruck * (off > 0 ? 0.4 : 1) - off * 1.5 - left * 1.4, z];
    }, M.cloth(blanket, { wear: 0.4 }), { leaf: true, size: [1, 1.1] });
  }
  if (chartNo >= 0) m.add(patientChart(chartNo), { at: [-0.1, 0.84, 1.0] });
});

/** Ambulance trolley: folding legs on castors, thin blue mattress, straps, side rails. 0.62 x 2.0 m, 0.9 m high. */
export const gurney = prop((m, pad: number, sheet: boolean) => {
  const st = frame();
  const yl = M.paint(0x9a7428, { wear: 0.7 });
  const top = 0.72;
  for (const [i, [x, z]] of ([[-0.25, -0.72], [0.25, -0.72], [-0.25, 0.72], [0.25, 0.72]] as V2[]).entries()) m.add(castor(0.07), { at: [x, 0, z], rot: [0, 40 + i * 70, 0] });
  for (const s of [-1, 1]) {
    m.tube([[s * 0.27, top, -0.98], [s * 0.27, top, 0.98]], 0.019, yl);
    // Crossed legs
    m.tube([[s * 0.255, 0.19, -0.74], [s * 0.255, top - 0.02, 0.35]], 0.016, st).tube([[s * 0.24, 0.19, 0.74], [s * 0.24, top - 0.02, -0.35]], 0.016, st);
    m.cyl(0.024, 0.05, st, { at: [s * 0.248 + 0.025, 0.445, -0.02], rot: [0, 0, 90], sides: 10 });
    m.tube([[s * 0.255, 0.185, -0.78], [s * 0.255, 0.185, -0.66]], 0.02, st).tube([[s * 0.255, 0.185, 0.66], [s * 0.255, 0.185, 0.78]], 0.02, st);
    // Rail: up on one side, down on the other
    const [y0, out] = s > 0 ? [top + 0.27, 0.0] : [top - 0.16, 0.03];
    m.tube([[s * 0.29, top, -0.42], [s * (0.3 + out), y0, -0.36], [s * (0.3 + out), y0, 0.36], [s * 0.29, top, 0.42]], 0.011, st, { corner: 0.05 });
    for (const z of [-0.18, 0, 0.18]) m.tube([[s * (0.3 + out), y0, z], [s * 0.29, top, z]], 0.007, st);
  }
  for (const z of [-0.74, 0.74]) m.tube([[-0.255, 0.185, z], [0.255, 0.185, z]], 0.016, st);
  for (const z of [-0.98, 0.98]) m.tube([[-0.27, top, z * 0.97], [-0.23, top + 0.02, z * 1.06], [0.23, top + 0.02, z * 1.06], [0.27, top, z * 0.97]], 0.015, yl, { corner: 0.04 });
  for (const z of [-0.6, -0.2, 0.2, 0.6]) m.box(0.52, 0.02, 0.1, st, { at: [0, top - 0.005, z] });
  const cover = M.leather(pad, { rough: 0.5, wear: 0.6 });
  m.box(0.53, 0.09, 1.24, cover, { at: [0, top + 0.015, 0.31], bevel: 0.03 });
  m.box(0.53, 0.09, 0.66, cover, { at: [0, top + 0.115, -0.61], rot: [20, 0, 0], bevel: 0.03 });
  for (const z of [0.05, 0.6]) {
    m.tube([[-0.285, top, z], [-0.27, top + 0.108, z], [0, top + 0.114, z], [0.27, top + 0.108, z], [0.285, top, z]], 0.012, M.cloth(0x7a3226), { sides: 4 });
    m.box(0.07, 0.014, 0.05, M.steel(WARD.chrome), { at: [0.06, top + 0.112, z], bevel: 0.003 });
  }
  if (sheet) {
    drape(m, 0.54, top + 0.115, 0.9, -0.28, 0.2, linen(WARD.sheet), { crumple: 0.35, seed: 5 });
    m.add(pillow(0.44, 0.3, 0.4, WARD.sheet), { at: [0, top + 0.28, -0.7], rot: [20, 0, 0] });
  }
  m.solid(0.62, 0.88, 2.05);
});

/** Padded couch with a roll of paper over it, two drawers and a step. Head at -Z, 0.65 x 1.9 m. */
export const examinationCouch = prop((m, color: number) => {
  const st = frame();
  const pad = M.leather(color, { rough: 0.46, wear: 0.6 });
  for (const x of [-0.27, 0.27]) for (const z of [-0.8, 0.8]) m.box(0.04, 0.55, 0.04, st, { at: [x, 0.02, z], bevel: 0.006 }).cyl(0.026, 0.02, M.rubber(0x25282a), { at: [x, 0, z] });
  m.box(0.6, 0.05, 1.68, st, { at: [0, 0.55, 0] });
  m.box(0.56, 0.24, 0.74, enamel(WARD.enamel), { at: [0, 0.31, 0.4], bevel: 0.012 });
  for (const z of [0.21, 0.59]) {
    m.box(0.012, 0.19, 0.34, enamel(WARD.enamel, 0.35), { at: [0.284, 0.335, z], bevel: 0.004 });
    m.tube([[0.29, 0.43, z - 0.06], [0.315, 0.43, z - 0.06], [0.315, 0.43, z + 0.06], [0.29, 0.43, z + 0.06]], 0.006, M.steel(WARD.chrome), { corner: 0.01 });
  }
  m.box(0.64, 0.1, 1.24, pad, { at: [0, 0.6, 0.31], bevel: 0.035 });
  m.box(0.64, 0.1, 0.62, pad, { at: [0, 0.7, -0.6], rot: [18, 0, 0], bevel: 0.035 });
  // Paper runs from the roll behind the head and over the foot
  const paper = linen(0xa9aaa4, { wear: 0.1 });
  m.cyl(0.05, 0.5, paper, { at: [-0.25, 0.8, -0.98], rot: [0, 0, -90], sides: 16 }).tube([[-0.29, 0.8, -0.98], [0.29, 0.8, -0.98]], 0.01, st);
  m.surface(6, 26, (u, v) => {
    const s = v * 2.26;
    const x = (u - 0.5) * 0.5;
    const wr = 0.004 * Math.sin(s * 29 + u * 5);
    if (s < 0.3) return [x, 0.72 - (0.3 - s) * 1 + 0.0, 0.945 + wr];
    if (s < 1.52) return [x, 0.708 + wr, 0.94 - (s - 0.3)];
    const t = Math.min(1, (s - 1.52) / 0.62);
    return [x, 0.71 + t * 0.2 + wr, -0.28 - (s - 1.52) * 0.95];
  }, paper, { leaf: true });
  m.box(0.42, 0.035, 0.26, M.rubber(0x2a2d2f), { at: [0.55, 0.2, 0.3], bevel: 0.01 });
  for (const x of [0.38, 0.72]) for (const z of [0.2, 0.4]) m.tube([[x, 0.2, z], [x + (x > 0.5 ? 0.03 : -0.03), 0.01, z]], 0.013, st);
  m.solid(0.66, 0.72, 1.8);
});

/** Canvas stretcher on two poles, 2.2 m long. `folded` stands it upright, rolled, leaning on a wall at z = 0. */
export const stretcher = prop((m, folded: boolean) => {
  const pole = M.wood(0x7a5c3a, { wear: 0.8 });
  const canvas = linen(0x6b6a4e, { wear: 0.8 });
  if (folded) {
    for (const x of [-0.035, 0.035]) m.cyl(0.02, 2.2, pole, { at: [x, 0, 0.42], rot: [-10, 0, x * 8] });
    m.surface(12, 14, (u, v) => {
      const a = u * Math.PI * 2;
      const r = 0.062 + 0.012 * Math.sin(a * 3 + v * 4) + 0.006 * Math.sin(v * 30);
      return [Math.cos(a) * r * 1.25, 0.2 + v * 1.8, 0.42 - Math.tan(0.1745) * (0.2 + v * 1.8) + Math.sin(a) * r];
    }, canvas, { closeU: true });
    for (const y of [0.55, 1.1, 1.65]) m.lathe([[0.078, -0.015], [0.09, 0], [0.078, 0.015]], M.leather(0x4a3222), { at: [0, y, 0.42 - Math.tan(0.1745) * y], rot: [-10, 0, 0], scale: [1.2, 1, 1], sides: 12 });
    return;
  }
  for (const s of [-1, 1]) {
    m.tube([[s * 0.28, 0.13, -1.1], [s * 0.28, 0.13, 1.1]], 0.02, pole);
    for (const z of [-0.65, 0.65]) m.tube([[s * 0.28, 0.12, z - 0.09], [s * 0.28, 0.01, z - 0.05], [s * 0.28, 0.01, z + 0.05], [s * 0.28, 0.12, z + 0.09]], 0.01, frame(), { corner: 0.04 });
  }
  for (const z of [-0.65, 0.65]) m.tube([[-0.28, 0.1, z], [0.28, 0.1, z]], 0.01, frame());
  m.surface(12, 22, (u, v) => [(u - 0.5) * 0.58, 0.15 - 0.045 * Math.sin(u * Math.PI) * (0.7 + 0.3 * Math.sin(v * 7)) + 0.004 * Math.sin(v * 40), 0.86 - v * 1.72], canvas, { leaf: true });
});

/** Drip stand on five castors with `bags` bags and their lines, 2 m tall */
export const dripStand = prop((m, bags: number) => {
  const st = M.steel(WARD.chrome);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566;
    m.tube([[0, 0.14, 0], [Math.sin(a) * 0.27, 0.1, Math.cos(a) * 0.27]], 0.013, st);
    m.add(castor(0.035), { at: [Math.sin(a) * 0.27, 0, Math.cos(a) * 0.27], rot: [0, i * 80, 0] });
  }
  m.cyl(0.03, 0.08, st, { at: [0, 0.11, 0] }).cyl(0.014, 1.1, st, { at: [0, 0.15, 0] }).cyl(0.009, 0.85, st, { at: [0, 1.2, 0] }).cyl(0.022, 0.05, M.plastic(0x26292b), { at: [0, 1.2, 0] });
  for (const s of [-1, 1]) m.tube([[0, 2.0, 0], [s * 0.1, 2.05, 0], [s * 0.17, 2.0, 0], [s * 0.19, 1.95, 0], [s * 0.21, 1.98, 0]], 0.006, st);
  for (let i = 0; i < bags; i++) {
    const s = i ? 1 : -1;
    const y = 1.72;
    m.surface(8, 8, (u, v) => {
      const a = u * Math.PI * 2;
      const flat = 0.026 * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.85 + 0.35);
      return [s * 0.19 + Math.cos(a) * 0.062 * (v < 0.12 ? 0.35 + v * 5.4 : 1), y + (v - 0.5) * 0.26 + 0.06, Math.sin(a) * flat];
    }, M.glass(i ? 0xb8a05a : 0xb0c2c4, 0.5, { wear: 0 }), { closeU: true });
    m.print(label(i ? 'soup' : 'tea', i ? ['Chicken soup', '1 litre'] : ['Saline', 'Not tea']), 0.09, 0.034, { at: [s * 0.19, y + 0.07, 0.029] });
    m.cyl(0.009, 0.05, M.glass(0xc0ccd0, 0.5), { at: [s * 0.19, y - 0.14, 0] });
    m.tube([[s * 0.19, y - 0.13, 0], [s * 0.2, 1.3, 0.05], [s * 0.1, 0.85, 0.1], [s * 0.16, 0.7, 0.12], [s * 0.05, 1.0, 0.06], [s * 0.02, 1.2, 0.02]], 0.0035, M.plastic(0x9fb0b2), { sides: 4, segments: 22 });
  }
  m.box(0.09, 0.14, 0.07, enamel(0x6f8a8c), { at: [0, 1.0, 0.045], bevel: 0.012 }).box(0.05, 0.025, 0.004, M.glow(0x66e088, 0.8, 'screen'), { at: [0, 1.09, 0.081], bevel: 0 });
});

/** Wheelchair with big spoked wheels, leather seat; `cushion` colour of the crocheted cushion */
export const wheelchair = prop((m, leather: number, cushion: number) => {
  const st = frame();
  const hide = M.leather(leather, { rough: 0.5, wear: 0.7 });
  for (const s of [-1, 1]) {
    m.add(spokeWheel(0.3), { at: [s * 0.29, 0.3, -0.12], rot: [0, 0, s * -2] });
    m.tube(Array.from({ length: 16 }, (_, i): V3 => [s * 0.325, 0.3 + Math.cos(i * 0.3927) * 0.25, -0.12 + Math.sin(i * 0.3927) * 0.25]), 0.007, M.steel(WARD.chrome), { closed: true, segments: 26, sides: 5 });
    m.add(castor(0.065), { at: [s * 0.22, 0, 0.3], rot: [0, 12 * s, 0] });
    // Side frame: back post with a push handle, arm, front post, foot plate
    m.tube([[s * 0.24, 0.3, -0.12], [s * 0.24, 0.94, -0.24], [s * 0.24, 0.97, -0.38]], 0.012, st, { corner: 0.05 });
    m.cyl(0.018, 0.11, M.rubber(0x25282a), { at: [s * 0.24, 0.968, -0.37], rot: [-78, 0, 0] });
    m.tube([[s * 0.24, 0.68, -0.19], [s * 0.24, 0.68, 0.16], [s * 0.24, 0.48, 0.24], [s * 0.24, 0.17, 0.3]], 0.012, st, { corner: 0.08 });
    m.box(0.055, 0.03, 0.27, hide, { at: [s * 0.24, 0.69, -0.02], bevel: 0.012 });
    m.tube([[s * 0.24, 0.48, -0.15], [s * 0.24, 0.48, 0.24]], 0.012, st).tube([[s * 0.24, 0.48, 0.24], [s * 0.17, 0.35, 0.4], [s * 0.15, 0.12, 0.47]], 0.011, st, { corner: 0.06 });
    m.plate(roundRect(0.13, 0.16, 0.02), 0.014, M.steel(0x7d8385, { wear: 0.8 }), { at: [s * 0.11, 0.11, 0.51], rot: [-76, 0, 0] });
    m.plate(roundRect(0.36, 0.17, 0.05), 0.006, enamel(0x5f7a80, 0.5), { at: [s * 0.245, 0.58, 0.0], rot: [0, 90, 0] });
  }
  m.tube([[-0.24, 0.42, 0.2], [0.24, 0.42, 0.2]], 0.01, st).tube([[-0.24, 0.3, -0.12], [0.24, 0.3, -0.12]], 0.012, st);
  m.surface(8, 8, (u, v) => [(u - 0.5) * 0.47, 0.49 - 0.035 * Math.sin(u * Math.PI), 0.25 - v * 0.42], hide, { leaf: true });
  m.surface(8, 8, (u, v) => [(u - 0.5) * 0.47, 0.5 + v * 0.42, -0.165 - v * 0.08 - 0.03 * Math.sin(u * Math.PI)], hide, { leaf: true });
  m.box(0.4, 0.06, 0.38, M.cloth(cushion, { wear: 0.5 }), { at: [0, 0.475, 0.04], bevel: 0.028 });
  m.solid(0.68, 0.9, 0.85);
});

/** Pair of wooden crutches leaning against a wall at z = 0 */
export const crutches = prop((m) => {
  const wood = M.wood(0x8a6a42, { wear: 0.7 });
  const one = (x: number, roll: number, z: number): void => {
    const p = (dx: number, y: number): V3 => {
      const a = (roll * Math.PI) / 180;
      return [x + dx * Math.cos(a) - y * Math.sin(a), y * Math.cos(a) + dx * Math.sin(a), z * (1 - y / 1.32) + 0.03];
    };
    m.tube([p(0, 0.02), p(0, 0.42), p(-0.05, 0.6), p(-0.065, 1.24)], 0.012, wood, { corner: 0.12 }).tube([p(0, 0.02), p(0, 0.42), p(0.05, 0.6), p(0.065, 1.24)], 0.012, wood, { corner: 0.12 });
    m.tube([p(-0.055, 0.8), p(0.055, 0.8)], 0.014, wood);
    m.tube([p(-0.085, 1.23), p(-0.04, 1.25), p(0.04, 1.25), p(0.085, 1.23)], 0.022, M.leather(0x5a3a26, { wear: 0.8 }));
    m.tube([p(0, 0), p(0, 0.045)], 0.018, M.rubber(0x25282a));
  };
  one(-0.06, 4, 0.34);
  one(0.14, -6, 0.28);
});

/** Folding screen of three cloth panels on castors, 1.75 m tall, about 1.9 m wide */
export const foldingScreen = prop((m, color: number) => {
  const st = frame();
  const [w, h] = [0.66, 1.72];
  const panel = prop((p, c: number) => {
    p.tube([[-w / 2, 0.1, 0], [-w / 2, h, 0], [w / 2, h, 0], [w / 2, 0.1, 0]], 0.012, st, { corner: 0.05 });
    p.tube([[-w / 2, 0.22, 0], [w / 2, 0.22, 0]], 0.008, st);
    for (const s of [-1, 1]) p.add(castor(0.03), { at: [(s * w) / 2, 0.02, 0], rot: [0, s * 50, 0] });
    p.surface(26, 6, (u, v) => [(u - 0.5) * (w - 0.05), 0.25 + v * (h - 0.29), 0.014 * Math.sin(u * 62) * (0.6 + 0.4 * Math.abs(v - 0.5) * 2)], linen(c, { wear: 0.3 }), { leaf: true, size: [w, h] });
  });
  const turn = [28, -30, 26];
  let [x, z] = [-0.88, 0.1];
  for (const t of turn) {
    const a = (t * Math.PI) / 180;
    m.add(panel(color), { at: [x + (Math.cos(a) * w) / 2, 0, z - (Math.sin(a) * w) / 2], rot: [0, t, 0] });
    x += Math.cos(a) * w;
    z -= Math.sin(a) * w;
  }
  m.solid(1.8, 1.7, 0.3, [0, 0, -0.05]);
});

/** Bed curtain on a rail 2.2 m up, along X; stands on the floor plan at y = 0. `open` 0 drawn .. 1 pushed aside, `rods` metres of hangers above. */
export const wardCurtain = prop((m, len: number, open: number, color: number, rods: number) => {
  const st = frame();
  const y = 2.2;
  m.tube([[-len / 2, y, 0], [len / 2, y, 0]], 0.014, st);
  const n = Math.max(2, Math.round(len / 1.3) + 1);
  for (let i = 0; i < n; i++) m.tube([[(i / (n - 1) - 0.5) * (len - 0.1), y, 0], [(i / (n - 1) - 0.5) * (len - 0.1), y + rods, 0]], 0.007, st);
  const w = Math.max(0.28, len * (1 - open) - 0.06);
  const folds = Math.round(len * 5.5);
  const x0 = -len / 2 + 0.04;
  const amp = Math.min(0.085, 0.028 + (open * 0.06));
  m.surface(
    folds * 4,
    5,
    (u, v) => [x0 + u * w + 0.01 * Math.sin(v * 5 + u * 20), 0.34 + v * (y - 0.4), amp * Math.sin(u * folds * Math.PI * 2) * (1.12 - 0.35 * v)],
    linen(color, { wear: 0.2 }),
    { leaf: true, size: [len, 1.8], sway: (_u, v) => 0.35 * (1 - v) }
  );
  // Mesh top with hooks
  for (let i = 0; i <= folds; i++) m.box(0.007, 0.075, 0.004, M.steel(WARD.chrome), { at: [x0 + (i / folds) * w, y - 0.07, 0], bevel: 0 });
});

/** Bedside cabinet with a drawer, a door and a towel rail; `still` adds a carafe, a paper flower and spectacles */
export const bedsideCabinet = prop((m, color: number, still: boolean) => {
  onCastors(m, 0.34, 0.32, 0.025);
  m.box(0.44, 0.66, 0.42, enamel(color), { at: [0, 0.065, 0], bevel: 0.018 });
  m.box(0.46, 0.022, 0.44, M.plastic(WARD.cream, { rough: 0.4, wear: 0.6 }), { at: [0, 0.725, 0], bevel: 0.007 });
  m.box(0.39, 0.13, 0.014, enamel(color, 0.35), { at: [0, 0.57, 0.208], bevel: 0.004 }).box(0.39, 0.45, 0.014, enamel(color, 0.35), { at: [0, 0.1, 0.208], bevel: 0.004 });
  pull(m, 0, 0.635, 0.215, 0.11);
  pull(m, 0.13, 0.44, 0.215, 0.06);
  m.tube([[-0.225, 0.62, -0.13], [-0.27, 0.62, -0.13], [-0.27, 0.62, 0.13], [-0.225, 0.62, 0.13]], 0.007, frame(), { corner: 0.02 });
  m.surface(6, 8, (u, v) => {
    const s = (v - 0.5) * 0.62;
    return [-0.27 + (s > 0 ? -0.012 : 0.012) + 0.004 * Math.sin(u * 14), 0.632 - Math.abs(s) * 1.0, -0.09 + u * 0.18];
  }, linen(0x8a9a9a), { leaf: true });
  if (still) {
    m.lathe([[0.03, 0], [0.045, 0.004], [0.052, 0.05], [0.045, 0.11], [0.02, 0.15], [0.026, 0.18]], M.glass(0xa8c4cc, 0.35), { at: [-0.1, 0.747, -0.05], sides: 14 });
    m.lathe([[0.028, 0], [0.034, 0.07], [0.03, 0.07], [0.026, 0.006]], M.glass(0xa8c4cc, 0.35), { at: [0.0, 0.747, 0.02], sides: 12 });
    m.tube([[0.12, 0.75, -0.09], [0.125, 0.86, -0.08], [0.13, 0.95, -0.05]], 0.0025, M.leaf(0x4f5f3a)).cyl(0.02, 0.09, M.ceramic(0x6a7f8f), { at: [0.12, 0.747, -0.09], r2: 0.014 });
    for (let i = 0; i < 6; i++) m.ball(0.017, linen(0x8a4038), { at: [0.13 + Math.cos(i * 1.047) * 0.018, 0.955, -0.048 + Math.sin(i * 1.047) * 0.018], scale: [1, 0.5, 1], sides: 6 });
    m.ball(0.01, linen(0xa08038), { at: [0.13, 0.962, -0.048], sides: 6 });
    m.box(0.14, 0.022, 0.1, M.leather(0x37485a), { at: [0.09, 0.747, 0.11], rot: [0, 14, 0], bevel: 0.003 });
  }
  m.solid(0.46, 0.75, 0.44);
});

/** Table on a C-shaped foot that rolls over a bed, 0.85 m high. `tray` adds a breakfast nobody finished. */
export const overbedTable = prop((m, tray: boolean) => {
  const st = frame();
  for (const [x, z] of [[-0.36, -0.2], [0.24, -0.2], [-0.36, 0.2], [0.24, 0.2]]) m.add(castor(0.028), { at: [x, 0, z] });
  m.tube([[0.26, 0.085, -0.2], [-0.36, 0.085, -0.2], [-0.36, 0.085, 0.2], [0.26, 0.085, 0.2]], 0.017, st, { corner: 0.06 });
  m.box(0.05, 0.76, 0.07, st, { at: [-0.35, 0.08, 0], bevel: 0.012 });
  m.plate(roundRect(0.84, 0.4, 0.05), 0.024, M.wood(0x8a6c48, { rough: 0.4 }), { at: [0.02, 0.83, 0], rot: [-90, 0, 0], bevel: 0.008 });
  if (!tray) return;
  m.plate(roundRect(0.44, 0.31, 0.03), 0.012, M.plastic(0x7f8f86), { at: [0.08, 0.856, 0], rot: [-90, 0, 0], bevel: 0.004 });
  m.lathe([[0, 0], [0.05, 0], [0.095, 0.018], [0.098, 0.022], [0.05, 0.007], [0, 0.007]], M.ceramic(WARD.enamel), { at: [0.02, 0.869, 0.02], sides: 20 });
  m.lathe([[0.02, 0], [0.034, 0.05], [0.03, 0.05], [0.016, 0.006]], M.ceramic(WARD.enamel), { at: [0.2, 0.869, -0.07], sides: 12 });
  m.plate([...arc(0, 0, 0.045, 20, 340, 14)], 0.012, linen(0x8f6a3a), { at: [0.0, 0.878, 0.03], rot: [-90, 30, 0] });
  m.cyl(0.03, 0.045, M.gloss(0x7a4a26, { opacity: 0.8 }), { at: [0.22, 0.869, 0.07], r2: 0.026, sides: 12 });
  m.box(0.02, 0.003, 0.15, M.steel(WARD.chrome), { at: [0.13, 0.869, 0.04], rot: [0, 6, 0], bevel: 0 });
});

// ------------------------------------------------------------------ along the wall

/** Row of `n` scrub sinks, elbow taps, splashback and a mirror; back at z = 0, 0.72 m per basin */
export const scrubSink = prop((m, n: number) => {
  const w = n * 0.72;
  const st = M.steel(0x9aa0a2, { rough: 0.3, metal: 0.75 });
  m.box(w, 0.42, 0.02, st, { at: [0, 0.98, 0], bevel: 0.005 });
  // Trough: rim, sloped belly
  m.box(w, 0.035, 0.05, st, { at: [0, 0.94, 0.525], bevel: 0.012 }).box(w, 0.035, 0.12, st, { at: [0, 0.94, 0.06], bevel: 0.012 });
  for (const s of [-1, 1]) m.plate([[0, 0], [0.55, 0], [0.55, -0.12], [0.3, -0.3], [0, -0.3]], 0.02, st, { at: [s * (w / 2) + (s > 0 ? 0 : 0.02), 0.975, 0], rot: [0, -90, 0] });
  m.surface(2, 8, (u, v) => {
    const pts: V2[] = [[0.12, 0.95], [0.13, 0.78], [0.2, 0.71], [0.32, 0.7], [0.42, 0.75], [0.5, 0.84], [0.505, 0.9], [0.505, 0.93], [0.505, 0.95]];
    const [z, y] = pts[Math.round(v * 8)];
    return [(0.5 - u) * (w - 0.03), y, z];
  }, st, { leaf: true });
  m.box(w - 0.06, 0.2, 0.3, enamel(WARD.enamel), { at: [0, 0.52, 0.17], bevel: 0.02 });
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * 0.72 - w / 2;
    m.tube([[x, 1.12, 0.02], [x, 1.12, 0.12], [x, 1.2, 0.16], [x, 1.2, 0.26], [x, 1.12, 0.29]], 0.012, M.steel(WARD.chrome), { corner: 0.05 });
    for (const s of [-1, 1]) m.cyl(0.02, 0.045, M.steel(WARD.chrome), { at: [x + s * 0.12, 1.1, 0.03], rot: [90, 0, 0] }).tube([[x + s * 0.12, 1.1, 0.07], [x + s * 0.17, 1.1, 0.24]], 0.008, M.steel(WARD.chrome)).ball(0.013, M.plastic(s < 0 ? 0x8a3a2a : 0x3a5f7a), { at: [x + s * 0.12, 1.1, 0.078], sides: 8 });
    m.tube([[x, 0.7, 0.3], [x, 0.42, 0.3], [x, 0.36, 0.2], [x, 0.36, 0.02]], 0.022, M.steel(0x8d9395), { corner: 0.06 });
    m.box(0.09, 0.15, 0.09, M.plastic(0x7f9a94), { at: [x + 0.28, 1.17, 0.055], bevel: 0.018 }).box(0.03, 0.02, 0.05, M.plastic(0x26292b), { at: [x + 0.28, 1.155, 0.09] });
  }
  m.plate(roundRect(w - 0.1, 0.62, 0.04), 0.012, M.polished(0x6f8086, { metal: 0.8, rough: 0.06, wear: 0.4 }), { at: [0, 1.78, 0.004], bevel: 0.004 });
  m.print(patchNote('hands', ['WASH YOUR HANDS.', 'I HAVE WASHED MINE.', 'THEY ARE CLAWS.', 'PATCH']), 0.24, 0.165, { at: [-w / 2 + 0.22, 1.66, 0.02], rot: [0, 0, 3] });
  m.solid(w, 0.98, 0.55, [0, 0, 0.275]);
});

const cross: V2[] = [[-0.12, -0.36], [0.12, -0.36], [0.12, -0.12], [0.36, -0.12], [0.36, 0.12], [0.12, 0.12], [0.12, 0.36], [-0.12, 0.36], [-0.12, 0.12], [-0.36, 0.12], [-0.36, -0.12], [-0.12, -0.12]];
/** Medical cross, `s` across, back at z = 0 */
function crossPlate(m: Model, at: V3, s: number, mat: Matter, depth = 0.004, rot?: V3): void {
  m.plate(cross.map(([x, y]) => [x * s * 1.389, y * s * 1.389] as V2), depth, mat, { at, rot, bevel: 0 });
}

/** Bottles, tubes and boxes in a row on y = 0, `w` wide, for shelves and cabinets */
export const medicineRow = prop((m, w: number, seed: number) => {
  let s = seed * 7919 + 17;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  const glassy = [0x5a3416, 0x5a3416, 0x37585e, 0x8f9a98, 0x3f5a3a];
  const paint = [0x9a9a90, 0x6f3a30, 0x37586a, 0x8a7a40, 0x66806e, 0xa09684];
  for (let x = -w / 2 + 0.02; x < w / 2 - 0.03; ) {
    const kind = r();
    if (kind < 0.55) {
      const rad = 0.016 + r() * 0.016;
      const h = 0.07 + r() * 0.08;
      const c = glassy[Math.floor(r() * 5)];
      m.lathe([[0, 0], [rad, 0], [rad, h * 0.68], [rad * 0.45, h * 0.82], [rad * 0.45, h * 0.9]], M.gloss(c, { rough: 0.12 }), { at: [x + rad, 0, 0], sides: 10 });
      m.cyl(rad * 0.55, h * 0.13, M.plastic(r() < 0.5 ? 0x1f2224 : 0x9c9a90), { at: [x + rad, h * 0.88, 0], sides: 8, bevel: 0.001 });
      m.lathe([[rad + 0.0006, h * 0.18], [rad + 0.0006, h * 0.52]], M.paper(0xa9a48f), { at: [x + rad, 0, 0], sides: 10 });
      x += rad * 2 + 0.006;
    } else if (kind < 0.85) {
      const [bw, bh] = [0.03 + r() * 0.06, 0.05 + r() * 0.08];
      m.box(bw, bh, 0.06, linen(paint[Math.floor(r() * 6)]), { at: [x + bw / 2, 0, 0], bevel: 0.001 });
      m.box(bw * 0.7, bh * 0.35, 0.001, M.paper(0xa9a48f), { at: [x + bw / 2, bh * 0.4, 0.0305], bevel: 0 });
      x += bw + 0.004;
    } else {
      // A roll of bandage
      const rad = 0.025 + r() * 0.012;
      m.lathe([[0.006, 0], [rad, 0], [rad, 0.045], [0.006, 0.045]], linen(0xa29d8c), { at: [x + rad, 0, 0], sides: 12 });
      x += rad * 2 + 0.006;
    }
  }
});

/** Glass-fronted medicine cabinet for a wall, 0.7 x 0.9 m, back at z = 0, bottom at y = 0. `open` swings one door out. */
export const medicineCabinet = prop((m, open: boolean) => {
  const [w, h, d] = [0.7, 0.9, 0.2];
  const c = enamel(WARD.enamel);
  m.box(w, h, 0.012, c, { at: [0, 0, 0] });
  for (const s of [-1, 1]) m.box(0.018, h, d, c, { at: [s * (w / 2 - 0.009), 0, d / 2], bevel: 0.004 });
  for (const y of [0, h - 0.018]) m.box(w, 0.018, d, c, { at: [0, y, d / 2], bevel: 0.004 });
  for (let i = 0; i < 3; i++) {
    const y = 0.02 + i * 0.29;
    if (i) m.box(w - 0.04, 0.008, d - 0.03, M.glass(0x9fc0c4, 0.5), { at: [0, y - 0.008, d / 2 - 0.01], bevel: 0 });
    m.add(medicineRow(w - 0.08, i + 3), { at: [0, y, 0.1] });
  }
  const door = prop((p) => {
    const dw = w / 2 - 0.004;
    p.plate(roundRect(dw, h - 0.01, 0.01), 0.018, c, { at: [dw / 2, h / 2, 0], holes: [roundRect(dw - 0.1, h - 0.11, 0.02)] });
    p.box(dw - 0.09, h - 0.1, 0.004, M.glass(0xa4c0c6, 0.2), { at: [dw / 2, 0.05, 0.007], bevel: 0 });
  });
  m.add(door(), { at: [-w / 2, 0.0, d + 0.002], rot: [0, open ? -105 : 0, 0] });
  m.add(door(), { at: [w / 2, 0.0, d + 0.02], rot: [0, 180, 0] });
  m.cyl(0.012, 0.02, brass(), { at: [0.03, h * 0.45, d + 0.02], rot: [90, 0, 0] });
  if (!open) m.cyl(0.012, 0.02, brass(), { at: [-0.03, h * 0.45, d + 0.02], rot: [90, 0, 0] });
  m.box(w, 0.13, 0.03, c, { at: [0, h, 0.03], bevel: 0.006 });
  crossPlate(m, [0, h + 0.066, 0.046], 0.085, M.paint(0x7f2f26));
});

/** Steel trolley with two trays. `load`: 0 empty, 1 instruments laid out on green cloth, 2 bandages and bottles, 3 tea for two */
export const instrumentTrolley = prop((m, load: number) => {
  const st = M.steel(0x9aa0a2, { rough: 0.32, metal: 0.75 });
  const [w, d] = [0.7, 0.45];
  onCastors(m, w - 0.05, d - 0.05, 0.04);
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.cyl(0.012, 0.76, st, { at: [x * (w / 2 - 0.02), 0.09, z * (d / 2 - 0.02)] });
  for (const y of [0.28, 0.82]) {
    m.box(w, 0.014, d, st, { at: [0, y, 0], bevel: 0.004 });
    m.tube([[-w / 2, y + 0.05, -d / 2], [w / 2, y + 0.05, -d / 2], [w / 2, y + 0.05, d / 2], [-w / 2, y + 0.05, d / 2], [-w / 2, y + 0.05, -d / 2]], 0.007, st, { corner: 0.02 });
  }
  m.tube([[-w / 2, 0.84, -d / 2 + 0.05], [-w / 2 - 0.09, 0.88, -d / 2 + 0.05], [-w / 2 - 0.09, 0.88, d / 2 - 0.05], [-w / 2, 0.84, d / 2 - 0.05]], 0.01, st, { corner: 0.04 });
  const y = 0.835;
  if (load === 1) {
    m.add(surgeonsTools(), { at: [0.03, y, 0] });
    m.add(kidneyDish(true), { at: [-0.22, y, 0.08], rot: [0, 20, 0] });
    m.add(medicineRow(0.5, 5), { at: [0, 0.295, 0.05] });
  } else if (load === 2) {
    m.add(medicineRow(0.56, 9), { at: [0, y, -0.1] }).add(medicineRow(0.5, 12), { at: [0, 0.295, 0] }).add(bandageHeap(), { at: [-0.12, y, 0.09] }).add(kidneyDish(false), { at: [0.17, y, 0.09], rot: [0, -15, 0] });
  } else if (load === 3) {
    m.lathe([[0, 0], [0.05, 0], [0.085, 0.03], [0.09, 0.07], [0.065, 0.115], [0.04, 0.125], [0.04, 0.13], [0.02, 0.14], [0, 0.142]], M.ceramic(0x6a5a3c), { at: [0, y, -0.04], sides: 20 });
    m.ball(0.013, M.ceramic(0x6a5a3c), { at: [0, y + 0.152, -0.04], sides: 8 }).tube([[0.08, y + 0.05, -0.04], [0.12, y + 0.07, -0.04], [0.145, y + 0.115, -0.04]], 0.014, M.ceramic(0x6a5a3c), { r2: 0.009 }).tube([[-0.082, y + 0.09, -0.04], [-0.13, y + 0.09, -0.04], [-0.125, y + 0.04, -0.04], [-0.085, y + 0.035, -0.04]], 0.008, M.ceramic(0x6a5a3c));
    for (const x of [-0.2, 0.22]) {
      m.lathe([[0, 0], [0.04, 0.003], [0.07, 0.012], [0.04, 0.008], [0, 0.007]], M.ceramic(0x9c988a), { at: [x, y, 0.1], sides: 16 }).lathe([[0.018, 0], [0.034, 0.02], [0.04, 0.055], [0.036, 0.055], [0.028, 0.018], [0, 0.012]], M.ceramic(0x9c988a), { at: [x, y + 0.009, 0.1], sides: 16 });
      m.cyl(0.032, 0.002, M.gloss(0x2c160a), { at: [x, y + 0.045, 0.1] }).tube([[x + 0.036, y + 0.05, 0.1], [x + 0.06, y + 0.045, 0.1], [x + 0.034, y + 0.025, 0.1]], 0.004, M.ceramic(0x9c988a));
    }
  }
  m.solid(w, 0.86, d);
});

/** Surgeon's tools on a green cloth, 0.36 x 0.3 m, with one spoon among them */
export const surgeonsTools = prop((m) => {
  const st = M.steel(0xa4a9ab, { rough: 0.24, metal: 0.8 });
  m.surface(10, 8, (u, v) => [(u - 0.5) * 0.4, 0.004 + 0.002 * Math.sin(u * 19 + v * 9), 0.17 - v * 0.34], linen(0x4a6a58), { leaf: true });
  for (let i = 0; i < 4; i++) {
    const x = -0.17 + i * 0.032;
    m.box(0.007, 0.004, 0.11, st, { at: [x, 0.008, 0.03], bevel: 0.001 }).plate([[0, 0], [0.007, 0.002], [0.005, 0.045 + i * 0.004], [0, 0.03]], 0.0015, st, { at: [x - 0.0035, 0.009, -0.024], rot: [-90, 0, 0], bevel: 0 });
  }
  for (let i = 0; i < 3; i++) {
    const x = -0.03 + i * 0.055;
    for (const s of [-1, 1]) {
      m.tube([[x + s * 0.012, 0.01, 0.075], [x + s * 0.006, 0.01, 0.02], [x - s * 0.004, 0.011, -0.04], [x - s * 0.002, 0.011, -0.1 + i * 0.015]], 0.0028, st, { sides: 5 });
      m.tube(Array.from({ length: 8 }, (_, k): V3 => [x + s * 0.02 + Math.cos(k * 0.785) * 0.012, 0.01, 0.088 + Math.sin(k * 0.785) * 0.013]), 0.0025, st, { closed: true, sides: 4, segments: 12 });
    }
  }
  // The spoon is for the soup
  m.tube([[0.155, 0.009, 0.1], [0.158, 0.011, 0.02], [0.16, 0.009, -0.045]], 0.0035, brass()).ball(0.016, brass(), { at: [0.161, 0.011, -0.065], scale: [0.8, 0.3, 1.25], sides: 10 });
});

/** Kidney dish, 0.25 m; `cotton` puts cotton wool in it */
export const kidneyDish = prop((m, cotton: boolean) => {
  const st = M.steel(0x9da3a5, { rough: 0.26, metal: 0.75 });
  const edge = (r: number): V2[] => Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    const dent = 1 - 0.5 * Math.exp(-(((a - Math.PI / 2) / 0.62) ** 2));
    return [Math.cos(a) * 0.125 * r, Math.sin(a) * 0.075 * r * dent + 0.012 * r] as V2;
  });
  const [o, i2] = [edge(1), edge(0.8)];
  const ring = (a: V2[], ya: number, b: V2[], yb: number) => m.surface(22, 1, (u, v) => { const k = Math.round(u * 22) % 22; const p = v < 0.5 ? a[k] : b[k]; return [p[0], v < 0.5 ? ya : yb, -p[1]]; }, st, { closeU: true, leaf: true });
  ring(i2, 0.002, o, 0.045);
  ring(o, 0.045, edge(1.05), 0.043);
  m.plate(i2, 0.003, st, { at: [0, 0, 0], rot: [-90, 0, 0], bevel: 0 });
  if (cotton) for (const [x, z, r] of [[-0.04, 0, 0.026], [0.01, -0.012, 0.022], [0.045, 0.004, 0.027]]) m.ball(r, linen(0xaeaca6), { at: [x, 0.02, z], sides: 8 });
});

/** Little heap of rolled bandages, one unrolling, 0.2 m */
export const bandageHeap = prop((m) => {
  const roll = (x: number, y: number, z: number, r: number, rot: V3) => m.lathe([[0.006, 0], [r, 0], [r, 0.05], [0.006, 0.05]], linen(0xa39e8d), { at: [x, y, z], rot, sides: 14 });
  roll(-0.06, 0, 0, 0.033, [0, 0, 0]);
  roll(0.02, 0, 0.02, 0.03, [0, 0, 0]);
  roll(-0.02, 0.05, 0.01, 0.03, [0, 0, 0]);
  roll(0.055, 0.03, -0.05, 0.03, [90, 30, 0]);
  m.surface(2, 10, (u, v) => [0.07 + v * 0.13, 0.003 + 0.02 * Math.pow(1 - v, 6) + 0.004 * Math.sin(v * 9), -0.055 + u * 0.05 + v * 0.03], linen(0xa39e8d), { leaf: true });
});

/** First aid box for a wall, 0.36 x 0.28 m, back at z = 0, centre at y = 0. `used` hangs it open and empty but for a note. */
export const firstAidBox = prop((m, used: boolean) => {
  const g = M.paint(0x3a6a52, { wear: 0.55 });
  const [w, h, d] = [0.36, 0.28, 0.13];
  if (!used) {
    m.box(w, h, d, g, { at: [0, -h / 2, d / 2], bevel: 0.018 });
    crossPlate(m, [0, 0.01, d + 0.0005], 0.15, M.paint(0xb0b0a6));
    m.box(0.05, 0.03, 0.012, M.steel(WARD.chrome), { at: [0, h / 2 - 0.03, d], bevel: 0.003 });
    m.box(w + 0.004, 0.006, d + 0.004, M.paint(0x25453a), { at: [0, h / 2 - 0.05, d / 2], bevel: 0 });
    return;
  }
  m.box(w, h, 0.01, g, { at: [0, -h / 2, 0.005] });
  for (const s of [-1, 1]) m.box(0.012, h, d - 0.03, g, { at: [s * (w / 2 - 0.006), -h / 2, d / 2 - 0.01] }).box(w, 0.012, d - 0.03, g, { at: [0, s * (h / 2 - 0.006) - 0.006, d / 2 - 0.01] });
  m.box(w, h, 0.02, g, { at: [0, -h / 2 - 0.02, d - 0.02], rot: [0, 0, 0], bevel: 0.006 });
  m.print(patchNote('plaster', ['I USED THE PLASTER', 'ON A PIPE. IT IS', 'MUCH BETTER NOW.', 'PATCH']), 0.24, 0.165, { at: [0, 0, d + 0.002], rot: [0, 0, -3] });
});

/** Two oxygen bottles chained to a bracket, 1.35 m tall, back at z = 0. `n` 1 to 4 bottles. */
export const oxygenBottles = prop((m, n: number) => {
  const st = frame();
  const w = n * 0.27;
  for (const y of [0.45, 1.0]) m.box(w + 0.06, 0.06, 0.03, M.paint(TINT.iron), { at: [0, y, 0.015] });
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * 0.27 - w / 2;
    const z = 0.155;
    const c = [0x4c6a78, 0x55685a, 0x4c6a78, 0x6a5f58][i % 4];
    m.lathe([[0, 0.01], [0.09, 0.01], [0.105, 0.03], [0.112, 0.06], [0.112, 1.02], [0.1, 1.1], [0.07, 1.16], [0.035, 1.185], [0.035, 1.21]], M.paint(c, { wear: 0.6, rough: 0.4 }), { at: [x, 0, z], sides: 20 });
    m.lathe([[0.1125, 0.98], [0.1005, 1.1], [0.0705, 1.16], [0.036, 1.185]], M.paint(0x9c9f98), { at: [x, 0.001, z], sides: 20 });
    m.cyl(0.022, 0.07, brass(), { at: [x, 1.21, z] }).cyl(0.03, 0.02, M.cast(0x4a4d4a), { at: [x, 1.28, z], sides: 8 });
    if (i % 2 === 0) {
      m.box(0.05, 0.03, 0.05, brass(), { at: [x, 1.225, z + 0.04] });
      for (const s of [-1, 1]) m.lathe([[0, 0], [0.026, 0], [0.028, 0.014], [0.024, 0.018], [0, 0.016]], brass(), { at: [x + s * 0.032, 1.27, z + 0.06], rot: [90, 0, 0], sides: 12 }).cyl(0.022, 0.002, M.paper(0xaaa68f), { at: [x + s * 0.032, 1.27, z + 0.079], rot: [90, 0, 0], sides: 12 });
      hang(m, [x, 1.225, z + 0.06], [x + 0.13, 0.75, z + 0.1], -0.05, 0.007, M.rubber(0x3f5a4a));
    }
    for (const y of [0.46, 1.01]) m.tube([[x - 0.13, y + 0.02, 0.03], [x - 0.118, y + 0.02, z], [x, y - 0.0, z + 0.119], [x + 0.118, y + 0.02, z], [x + 0.13, y + 0.02, 0.03]], 0.006, st, { sides: 4 });
  }
  m.solid(w, 1.28, 0.28, [0, 0, 0.14]);
});

/** Defibrillator in a lit wall case, 0.42 x 0.52 m, back at z = 0, centre at y = 0 */
export const defibrillator = prop((m) => {
  const c = enamel(0x9a9c94, 0.4);
  m.box(0.42, 0.52, 0.02, c, { at: [0, -0.26, 0] });
  for (const s of [-1, 1]) m.box(0.02, 0.52, 0.17, c, { at: [s * 0.2, -0.26, 0.085], bevel: 0.006 }).box(0.42, 0.02, 0.17, c, { at: [0, s * 0.25 - 0.01, 0.085], bevel: 0.006 });
  m.plate(roundRect(0.3, 0.26, 0.04), 0.09, M.plastic(0x9a6a24, { wear: 0.4 }), { at: [0, -0.06, 0.025], bevel: 0.018 });
  m.tube([[-0.07, 0.06, 0.07], [-0.07, 0.11, 0.07], [0.07, 0.11, 0.07], [0.07, 0.06, 0.07]], 0.011, M.plastic(0x26292b), { corner: 0.025 });
  m.box(0.14, 0.08, 0.004, M.plastic(0x15181a), { at: [-0.04, -0.06, 0.116], bevel: 0.001 }).box(0.12, 0.06, 0.003, M.glow(0x3fae66, 0.9, 'screen'), { at: [-0.04, -0.05, 0.119], bevel: 0 });
  m.cyl(0.024, 0.012, M.glow(0xff8a3c, 1, 'pulse'), { at: [0.09, -0.02, 0.115], rot: [90, 0, 0], sides: 14 });
  m.add(label2('Heart starter', 'Not for engines. O.'), { at: [0, 0.18, 0.024] });
  m.box(0.38, 0.48, 0.006, M.glass(0xb0c8ce, 0.16), { at: [0, -0.24, 0.166], bevel: 0 });
  m.box(0.36, 0.012, 0.02, M.glow(0xd8ecf0, 1.6), { at: [0, 0.222, 0.13], bevel: 0 });
  m.light([0, 0.05, 0.4], 0xd8ecf0, 0.5, 2.2);
});

const label2 = prop((m, a: string, b: string) => {
  m.print(label(`pair-${a}`, [a, b], '#1f2f36', '#cfccba', 320, 88), 0.34, 0.0935, { at: [0, 0, 0] });
});

/** Doctor's scales with a sliding weight and a height rod, 1.6 m tall */
export const doctorScales = prop((m) => {
  const c = enamel(WARD.enamel);
  m.plate(roundRect(0.4, 0.55, 0.05), 0.07, c, { at: [0, 0, 0.08], rot: [-90, 0, 0], bevel: 0.02 });
  m.plate(roundRect(0.33, 0.36, 0.03), 0.01, M.rubber(0x2c2f31, { wear: 0.7 }), { at: [0, 0.07, 0.14], rot: [-90, 0, 0] });
  m.box(0.07, 1.25, 0.045, c, { at: [0, 0.06, -0.14], bevel: 0.014 });
  // Beam and weights
  m.box(0.46, 0.02, 0.012, brass(), { at: [0.03, 1.36, -0.13], bevel: 0.002 }).box(0.46, 0.014, 0.01, brass(), { at: [0.03, 1.325, -0.12], bevel: 0.002 });
  m.box(0.035, 0.06, 0.03, M.cast(0x3c3f40), { at: [0.12, 1.335, -0.125], bevel: 0.005 }).box(0.022, 0.035, 0.024, M.cast(0x3c3f40), { at: [-0.06, 1.312, -0.115], bevel: 0.004 });
  m.box(0.1, 0.1, 0.05, c, { at: [0, 1.28, -0.14], bevel: 0.015 }).cyl(0.028, 0.03, M.steel(WARD.chrome), { at: [-0.23, 1.335, -0.125], rot: [0, 0, 90] });
  m.cyl(0.009, 0.62, brass(), { at: [0.02, 1.3, -0.17] }).box(0.018, 0.016, 0.26, brass(), { at: [0.02, 1.72, -0.05], bevel: 0.003 });
  m.print(patchNote('scales', ['PATCH: 84 KG', 'WITHOUT MOP'], 224, 96), 0.2, 0.086, { at: [0.0, 0.95, -0.116], rot: [0, 0, -2] });
});

/** Height chart for a wall, 0.4 x 1.76 m as a giraffe's neck; origin at the deck. Pim's marks stop, the robot's never move. */
export const heightChart = prop((m) => {
  const art = print('height-chart', 200, 880, (g, w, h) => {
    g.fillStyle = '#c9c2a6';
    g.fillRect(0, 0, w, h);
    // Neck, head and spots; y = 0 is 1.76 m up
    g.fillStyle = '#c2953f';
    g.beginPath();
    g.moveTo(118, h);
    g.lineTo(120, 170);
    g.lineTo(178, h);
    g.fill();
    g.beginPath();
    g.moveTo(112, h);
    g.bezierCurveTo(118, 600, 106, 330, 116, 150);
    g.lineTo(152, 150);
    g.bezierCurveTo(152, 330, 176, 600, 192, h);
    g.fill();
    g.beginPath();
    g.ellipse(118, 108, 50, 27, 0.12, 0, 7);
    g.fill();
    g.fillRect(132, 58, 8, 40);
    g.fillRect(148, 62, 8, 40);
    g.fillStyle = '#6e4522';
    for (const [x, y, r] of [[136, 56, 8], [152, 60, 8], [130, 200, 13], [142, 262, 15], [126, 330, 13], [148, 398, 17], [130, 470, 15], [156, 536, 18], [134, 606, 17], [164, 676, 20], [134, 748, 19], [172, 812, 20]]) {
      g.beginPath();
      g.ellipse(x, y, r, r * 1.2, x * 0.1, 0, 7);
      g.fill();
    }
    g.fillStyle = '#1d1712';
    g.beginPath();
    g.arc(110, 98, 4.5, 0, 7);
    g.fill();
    g.strokeStyle = '#7a5226';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(84, 112, 14, 0.4, 1.7);
    g.stroke();
    // 5 pixels a centimetre
    for (let cm = 5; cm < 176; cm += 5) {
      const y = h - cm * 5;
      g.fillStyle = '#3a3428';
      g.fillRect(0, y - 1, cm % 10 ? 12 : 22, 2);
      if (cm % 20 === 0) text(g, String(cm), 26, y + 6, 18, '#3a3428');
    }
    const mark = (cm: number, who: string, c: string): void => {
      const y = h - cm * 5;
      g.strokeStyle = c;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(12, y);
      g.lineTo(100, y - 2);
      g.stroke();
      text(g, who, 30, y - 5, 17, c, { font: FONT.hand, weight: 700 });
    };
    mark(74, 'Pim 1', '#a03a2a');
    mark(87, 'Pim 2', '#a03a2a');
    mark(97, 'Pim 3', '#a03a2a');
    mark(105, 'Pim 5', '#a03a2a');
    mark(119, 'Pim 7', '#a03a2a');
    mark(160, 'Mop 1 to 7', '#2a4a86');
  });
  m.print(art, 0.4, 1.76, { at: [0, 0.88, 0.006] });
});

/** Laundry hamper on wheels with a striped sack and sheets coming out, 0.9 m tall */
export const laundryHamper = prop((m, color: number) => {
  const st = frame();
  const h = onCastors(m, 0.42, 0.42, 0.03);
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.tube([[x * 0.23, h, z * 0.23], [x * 0.23, 0.82, z * 0.23]], 0.011, st);
  for (const y of [h + 0.02, 0.82]) m.tube([[-0.23, y, -0.23], [0.23, y, -0.23], [0.23, y, 0.23], [-0.23, y, 0.23], [-0.23, y, -0.23]], 0.011, st, { corner: 0.03 });
  m.surface(28, 10, (u, v) => {
    const a = u * Math.PI * 2;
    const k = Math.pow(Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4, -0.25);
    const r = 0.205 * k * (1 + 0.1 * Math.sin(v * 3)) + 0.008 * Math.sin(a * 9 + v * 5);
    return [Math.sin(a) * r, 0.14 + v * 0.7, Math.cos(a) * r];
  }, linen(color, { wear: 0.6 }), { closeU: true });
  m.surface(18, 14, (u, v) => {
    const a = u * Math.PI * 2;
    const r = 0.225 * Math.sqrt(1 - v);
    return [Math.sin(a) * r, 0.83 + 0.11 * Math.sin(v * 1.5) + 0.035 * Math.sin(a * 3 + v * 9), Math.cos(a) * r];
  }, linen(WARD.sheet), { closeU: true });
  m.surface(6, 10, (u, v) => [0.1 + u * 0.16 + v * 0.04, 0.9 - 0.02 * Math.sin(v * 8) - Math.pow(v, 2) * 0.45, 0.12 + 0.16 * Math.sin(v * 1.6) + 0.02 * Math.sin(u * 9)], linen(WARD.sheet), { leaf: true });
  m.solid(0.48, 0.9, 0.48);
});

/** Lit sign with a cross for a wall or hung from above: 1.5 m wide, centre at y = 0, back at z = 0 */
export const wardSign = prop((m, words: string, small: string) => {
  const art = print(`ward-sign-${words}`, 448, 128, (g, w, h) => {
    g.fillStyle = '#dde0da';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f6a5e';
    g.fillRect(0, 0, 112, h);
    g.fillStyle = '#e4e8e2';
    g.fillRect(45, 28, 22, 72);
    g.fillRect(20, 53, 72, 22);
    text(g, words, 130, small ? 62 : 82, 52, '#1f3a38', { maxW: w - 148 });
    text(g, small, 131, 102, 29, '#54706c', { weight: 400, maxW: w - 148 });
  });
  m.box(1.56, 0.5, 0.11, M.paint(0x4a5a5c, { wear: 0.5 }), { at: [0, -0.25, 0.055], bevel: 0.02 });
  m.print(art, 1.48, 0.423, { at: [0, 0, 0.112], glow: 0.8, glowMode: 'steady' });
  m.light([0, 0, 0.8], 0xd6e8e0, 0.8, 3.5);
});

export const samples = (): Samples => ({
  'bed made': hospitalBed('made', WARD.mint, 0x5f7682, 0),
  'bed unmade': hospitalBed('unmade', WARD.enamel, 0x7a5648, 1),
  'bed bare': hospitalBed('bare', WARD.cream, 0x6a7258, -1),
  gurney: gurney(0x35505c, false),
  'gurney with sheet': gurney(0x35505c, true),
  'examination couch': examinationCouch(0x5a3a32),
  stretcher: stretcher(false),
  'stretcher folded': stretcher(true),
  'drip stand': dripStand(2),
  wheelchair: wheelchair(0x3a2a22, 0x7a5a3a),
  crutches: crutches(),
  'folding screen': foldingScreen(0x7f968c),
  'ward curtain drawn': wardCurtain(2.4, 0, 0x7d9690, 0.8),
  'ward curtain open': wardCurtain(2.4, 0.75, 0x7d9690, 0.8),
  'bedside cabinet': bedsideCabinet(WARD.mint, true),
  'overbed table': overbedTable(true),
  'scrub sink': scrubSink(2),
  'medicine cabinet': medicineCabinet(false),
  'medicine cabinet open': medicineCabinet(true),
  'trolley instruments': instrumentTrolley(1),
  'trolley bandages': instrumentTrolley(2),
  'trolley tea': instrumentTrolley(3),
  'kidney dish': kidneyDish(true),
  bandages: bandageHeap(),
  'first aid box': firstAidBox(false),
  'first aid box used': firstAidBox(true),
  'oxygen bottles': oxygenBottles(3),
  defibrillator: defibrillator(),
  scales: doctorScales(),
  'height chart': heightChart(),
  'laundry hamper': laundryHamper(0x6f7f80),
  'ward sign': wardSign('Surgery', 'Knock, then groan'),
});
