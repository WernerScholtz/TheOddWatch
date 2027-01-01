import { M, type Matter, TINT } from '../stage/matter';
import { type Model, type V3, arc, prop } from '../stage/model';
import { FONT, type PrintRef, creases, lines, paper, scuff, text } from '../stage/prints';
import type { Samples } from './library';
import { AXIS, type V2, bar, bolts, boltRing, brass, chain, corrugation, dice, enamelSign, folded, grain, handWheel, hazard, ink, printFolded, ring, section, stencil, strut, sweep } from './industryKit';

/** The harbour itself: doors, levellers, lamps, the foreman's booth, boards and cabinets, and a shuttle that is docked. */

// ------------------------------------------------------------------ doors

/** Bay number as tall as a man or a house: `stage.lay` it on the deck or `stick` it on a wall. 340 x 400 pixels. */
export const bayNumber = (n: string, color = '#c9b98a'): PrintRef => stencil([[n, 400]], 340, 400, color, { align: 'center', worn: 1.1 });

/** Hatched keep-clear box for the deck, 2:1 */
export const keepClear = (words = 'Keep clear'): PrintRef =>
  ink(`keep-clear-${words}`, 512, 256, (g, w, h, rnd) => {
    g.strokeStyle = '#a8842c';
    g.lineWidth = 12;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.save();
    g.beginPath();
    g.rect(14, 14, w - 28, h - 28);
    g.clip();
    g.lineWidth = 9;
    for (let x = -h; x < w; x += 62) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + h, 0);
      g.stroke();
    }
    g.restore();
    g.clearRect(w * 0.17, h * 0.33, w * 0.66, h * 0.34);
    text(g, words, w / 2, h * 0.6, 62, '#a8842c', { align: 'center', maxW: w * 0.62 });
    scuff(g, w, h, rnd, 1);
  });

/** Curtain of a roller door: interlocking slats, `w` wide from y0 to y1; `dents` push it out */
function slats(m: Model, w: number, y0: number, y1: number, z: number, skin: Matter, sign: string, dents: Array<[x: number, y: number, r: number, d: number]>): void {
  const h = y1 - y0;
  const n = Math.max(1, Math.round(h / 0.105));
  const p = h / n;
  const line: V2[] = [[0, 0]];
  for (let i = 0; i < n; i++) line.push([(i + 0.1) * p, 0.004], [(i + 0.25) * p, 0.02], [(i + 0.75) * p, 0.02], [(i + 0.9) * p, 0.004], [(i + 1) * p, 0]);
  const warp = dents.length ? (up: number, across: number): number => dents.reduce((s, [cx, cy, r, d]) => {
    const q = ((w / 2 - across - cx) ** 2 + (up + y0 - cy) ** 2) / (r * r);
    return s + d * Math.exp(-q) * (1 + 0.16 * Math.sin(up * 31) * Math.exp(-q));
  }, 0) : undefined;
  folded(m, line, w, skin, { at: [w / 2, y0, z], rot: [0, 0, 90], rows: dents.length ? 18 : 1, warp, edge: 0.004, relief: 0.5 });
  if (sign && !dents.length) {
    // The curtain runs upwards, so the print is drawn lying on its side
    const size = Math.min(w * 0.62, 2.6);
    const ref = ink(`door-no-${sign}`, 300, 260, (g, pw, ph, rnd) => {
      g.translate(pw / 2, ph / 2);
      g.rotate(Math.PI / 2);
      text(g, sign, 0, 100, 290, '#d3c79f', { align: 'center', maxW: ph - 20 });
      g.setTransform(1, 0, 0, 1, g.getTransform().e - pw / 2, g.getTransform().f - ph / 2);
      scuff(g, pw, ph, rnd, 0.9);
    });
    const up = 2.05 - y0;
    if (up > 0) printFolded(m, ref, line, up, w / 2, size, size * (260 / 300), { at: [w / 2, y0, z], rot: [0, 0, 90] });
  }
}

/**
 * Dock door for a wall: roller curtain in heavy guides with drum housing, chain, motor, lamp, controls and number.
 * `state` closed, half (open to 1.7 m, dark behind), or dented (something outside wanted in). `h` is the clear height.
 */
export const dockDoor = prop((m, w: number = 3.8, h: number = 3.9, state: 'closed' | 'half' | 'dented' = 'closed', number: string = '4', color: number = 0x55665f) => {
  const skin = M.paint(color, { wear: 0.62, rough: 0.55 });
  const frame = M.paint(0x33393f, { wear: 0.65 });
  const z = 0.16;
  m.box(w + 0.1, h + 0.1, 0.02, M.paint(0x0b0d0f), { at: [0, 0, 0.0], bevel: 0 });
  for (const s of [-1, 1]) {
    bar(m, section.C(0.26, 0.16, 0.022), [s * (w / 2 + 0.06), 0, 0.16], [s * (w / 2 + 0.06), h + 0.1, 0.16], frame, { roll: s > 0 ? 180 : 0 });
    m.box(0.2, h + 0.5, 0.3, frame, { at: [s * (w / 2 + 0.26), 0, 0.15], bevel: 0.02 });
    hazard(m, 0.2, 1.5, { at: [s * (w / 2 + 0.26), 0.86, 0.302] });
    for (let y = 1.9; y < h; y += 0.55) bolts(m, [[s * (w / 2 + 0.2), y, 0.3], [s * (w / 2 + 0.32), y, 0.3]], 0.018);
    // Bump post at the foot
    m.box(0.3, 0.55, 0.12, M.steel(0x5f6466, { wear: 0.9 }), { at: [s * (w / 2 + 0.27), 0, 0.36], bevel: 0.03 });
  }
  if (state === 'half') {
    slats(m, w, 1.7, h, z, skin, number, []);
    m.box(w, 0.13, 0.07, M.steel(0x5f6466, { wear: 0.8 }), { at: [0, 1.58, z + 0.01] }).box(w, 0.06, 0.04, M.rubber(0x17181a), { at: [0, 1.53, z + 0.01] });
    // Bottom of the dark: a sill and the end of a container that never came in
    m.box(w, 0.05, 0.12, M.steel(0x5f6466, { wear: 0.9 }), { at: [0, 0, 0.07] });
    for (const x of [-0.62, 0.62]) m.box(1.1, 1.45, 0.02, M.paint(0x1d2a2c, { wear: 0.5 }), { at: [x, 0.12, 0.012] }).box(0.03, 1.4, 0.03, M.steel(0x3a4042), { at: [x + (x < 0 ? 0.3 : -0.3), 0.14, 0.03], bevel: 0 });
  } else {
    slats(m, w, 0.14, h, z, skin, number, state === 'dented' ? [[-w * 0.2, 1.5, 0.62, 0.24], [w * 0.24, 2.3, 0.5, 0.19], [w * 0.1, 0.75, 0.42, 0.21], [-w * 0.32, 2.9, 0.35, 0.1]] : []);
    m.box(w, 0.13, 0.07, M.steel(0x5f6466, { wear: 0.8 }), { at: [0, 0.05, z + 0.01] }).box(w, 0.05, 0.05, M.rubber(0x17181a), { at: [0, 0, z + 0.01] });
    if (state === 'dented') m.print(ink('door-scrape', 256, 160, (g, pw, ph, rnd) => {
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = `rgba(186,192,192,${0.5 + rnd() * 0.3})`;
        g.lineWidth = 3 + rnd() * 3;
        g.beginPath();
        g.moveTo(20 + i * 26, 14 + rnd() * 12);
        g.quadraticCurveTo(pw * 0.45 + i * 20, ph * 0.4, pw * 0.72 + i * 26, ph - 12 - rnd() * 14);
        g.stroke();
      }
      scuff(g, pw, ph, rnd, 0.6);
    }), 1, 0.62, { at: [w * 0.02, 1.78, z + 0.13] });
  }
  for (const s of [-1, 1]) m.tube([[s * w * 0.18 - 0.08, (state === 'half' ? 1.64 : 0.12) + 0.02, z + 0.05], [s * w * 0.18 - 0.08, (state === 'half' ? 1.64 : 0.12) + 0.02, z + 0.1], [s * w * 0.18 + 0.08, (state === 'half' ? 1.64 : 0.12) + 0.02, z + 0.1], [s * w * 0.18 + 0.08, (state === 'half' ? 1.64 : 0.12) + 0.02, z + 0.05]], 0.012, M.steel(0x8b9092), { corner: 0.02 });
  // Drum housing
  m.plate([[0, 0], [0.34, 0], [0.42, 0.1], [0.42, 0.34], [0.3, 0.48], [0, 0.48]], w + 0.72, frame, { at: [(w + 0.72) / 2, h + 0.02, 0], rot: [0, -90, 0], bevel: 0.02 });
  for (let x = -w / 2; x <= w / 2; x += w / 3) m.box(0.05, 0.36, 0.02, frame, { at: [x, h + 0.09, 0.425] });
  m.print(stencil([[`Dock door ${number}`, 54], [state === 'dented' ? 'Closed. Please stay closed.' : 'Sound horn. Then sound it again. M.R.', 26]], 460, 110, '#d8cfae', { worn: 0.25 }), 1.5, 0.36, { at: [-w / 2 + 0.92, h + 0.25, 0.437] });
  // Motor, hand chain, lamp, button box
  m.cyl(0.12, 0.3, M.paint(0x3f5660, { wear: 0.6 }), { at: [w / 2 + 0.36, h + 0.26, 0.2], rot: AXIS.x, sides: 16 });
  chain(m, [w / 2 + 0.47, h + 0.2, 0.36], [w / 2 + 0.45, 1.05, 0.36], 0.08, 0x6d7274);
  chain(m, [w / 2 + 0.53, h + 0.2, 0.36], [w / 2 + 0.55, 1.05, 0.36], 0.08, 0x6d7274);
  m.cyl(0.07, 0.03, M.paint(0x25292c), { at: [w / 2 - 0.1, h + 0.25, 0.42], rot: AXIS.z }).cyl(0.055, 0.09, M.glow(0xffa53c, 2, 'pulse'), { at: [w / 2 - 0.1, h + 0.25, 0.45], rot: AXIS.z, bevel: 0.03 });
  m.light([w / 2 - 0.1, h + 0.2, 0.75], 0xffa53c, 1.1, 5);
  const bx = -w / 2 - 0.26;
  m.box(0.16, 0.3, 0.08, M.paint(TINT.hazard, { wear: 0.5 }), { at: [bx, 1.72, 0.34] });
  for (const [y, c] of [[1.95, 0x23272a], [1.87, 0x23272a], [1.78, 0x7a2f1c]]) m.cyl(0.024, 0.02, M.plastic(c), { at: [bx, y, 0.38], rot: AXIS.z, sides: 12 });
  m.tube([[bx, 2.02, 0.33], [bx, h + 0.1, 0.33]], 0.012, M.steel(0x7f8587));
});

/** Dock leveller: hinged steel plate in the deck, 2.2 m wide, lip up towards the door at -Z */
export const dockLeveller = prop((m, w: number = 2.2, d: number = 2.4) => {
  const steel = M.steel(0x5d6264, { wear: 1, rough: 0.55 });
  m.box(w + 0.24, 0.02, d + 0.2, M.paint(0x25292c, { wear: 0.7 }), { bevel: 0.004 });
  m.box(w, 0.03, d, steel, { at: [0, 0.03, 0], rot: [2.2, 0, 0], bevel: 0.006 });
  const r = 13;
  for (let i = 0; i < 12; i++) for (let j = 0; j < r; j++) {
    const z = -d / 2 + 0.12 + (j * (d - 0.24)) / (r - 1);
    m.box(0.09, 0.004, 0.016, M.steel(0x7d8284, { wear: 1 }), { at: [-w / 2 + 0.12 + (i * (w - 0.24)) / 11, 0.0605 - z * 0.0384, z], rot: [0, (i + j) % 2 ? 45 : -45, 0], bevel: 0 });
  }
  m.box(w - 0.1, 0.022, 0.34, steel, { at: [0, 0.075, -d / 2 - 0.12], rot: [20, 0, 0], bevel: 0.006 });
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.45) m.cyl(0.025, 0.2, M.cast(0x3a3d3e), { at: [x - 0.1, 0.085, -d / 2 + 0.02], rot: AXIS.x, sides: 8 });
  for (const s of [-1, 1]) hazard(m, d, 0.1, { at: [s * (w / 2 + 0.06), 0.0225, 0], rot: [-90, 90, 0] });
  for (const s of [-1, 1]) m.box(0.2, 0.36, 0.13, M.rubber(0x1b1c1d, { wear: 0.8 }), { at: [s * (w / 2 - 0.05), 0, -d / 2 - 0.3], bevel: 0.03 });
});

// ------------------------------------------------------------------ hoses and lamps

/** Air or water hose on a wall reel, half unwound, gun on the hook; middle of the reel at y = 0 */
export const hoseReel = prop((m, color: number = 0x6a2620) => {
  const iron = M.paint(TINT.iron, { wear: 0.6 });
  m.box(0.16, 0.44, 0.02, iron, { at: [0, 0, 0.01], mid: true });
  for (const s of [-1, 1]) m.box(0.03, 0.1, 0.34, iron, { at: [s * 0.13, 0, 0.17], mid: true });
  m.box(0.29, 0.1, 0.03, iron, { at: [0, 0, 0.02], mid: true });
  for (const s of [-1, 1]) {
    m.lathe([[0.05, 0], [0.24, 0], [0.265, 0.014], [0.265, 0.022], [0.235, 0.012], [0.05, 0.012]], M.paint(TINT.oxide, { wear: 0.6 }), { at: [s * 0.075, 0, 0.32], rot: AXIS[s > 0 ? 'x' : '-x'], sides: 24 });
  }
  m.cyl(0.04, 0.32, M.steel(0x7f8587), { at: [-0.16, 0, 0.32], rot: AXIS.x, sides: 12 });
  const hose = M.rubber(color, { wear: 0.5 });
  for (const [R, xs] of [[0.215, [-0.055, -0.018, 0.018, 0.055]], [0.185, [-0.036, 0, 0.036]]] as Array<[number, number[]]>) for (const x of xs) ring(m, R, 0.018, hose, { at: [x, 0, 0.32], rot: AXIS.x, sides: 22, around: 6 });
  m.tube([[0.05, 0.05, 0.535], [0.05, -0.3, 0.54], [0.03, -0.9, 0.46], [-0.02, -1.05, 0.3], [-0.12, -0.85, 0.15], [-0.22, -0.45, 0.08], [-0.24, -0.3, 0.08]], 0.017, hose, { sides: 7, segments: 24 });
  m.tube([[-0.24, -0.32, 0.08], [-0.24, -0.18, 0.08], [-0.24, -0.13, 0.13], [-0.24, -0.12, 0.2]], 0.016, brass(), { corner: 0.03, sides: 8 }).box(0.018, 0.08, 0.03, M.paint(0x25292c), { at: [-0.24, -0.25, 0.1], rot: [20, 0, 0] });
  m.tube([[-0.24, -0.1, 0], [-0.24, -0.14, 0.05], [-0.24, -0.1, 0.07]], 0.007, M.steel(0x7f8587), { corner: 0.02 });
  m.tube([[-0.16, 0, 0.32], [-0.21, 0, 0.32], [-0.21, 0.35, 0.04]], 0.012, M.steel(0x7f8587), { corner: 0.03 });
});

/** Loading lamp on a jointed arm for beside a dock door; bracket at y = 0 on the wall, reaches 1.3 m out and shines ahead */
export const loadingLamp = prop((m, bend: number = 35, color: number = 0xffd9a0) => {
  const arm = M.paint(TINT.hazard, { wear: 0.7 });
  const iron = M.paint(TINT.iron, { wear: 0.6 });
  m.box(0.16, 0.34, 0.03, iron, { at: [0, 0, 0.015], mid: true }).cyl(0.03, 0.34, iron, { at: [0, -0.17, 0.08] });
  const a = bend / 57.3;
  const e: V3 = [Math.sin(a) * 0.7, 0, 0.08 + Math.cos(a) * 0.7];
  const t: V3 = [e[0] - Math.sin(a * 0.8) * 0.7, -0.03, e[2] + Math.cos(a * 0.8) * 0.62];
  for (const y of [-0.09, 0.09]) m.tube([[0, y, 0.08], [e[0], y, e[2]]], 0.014, arm);
  m.tube([[0, -0.09, 0.08], [e[0], 0.09, e[2]]], 0.008, arm);
  m.cyl(0.026, 0.27, iron, { at: [e[0], -0.135, e[2]] });
  for (const y of [-0.06, 0.06]) m.tube([[e[0], y, e[2]], [t[0], y - 0.02, t[2]]], 0.013, arm);
  m.lathe([[0, -0.1], [0.05, -0.1], [0.075, -0.04], [0.13, 0.08], [0.14, 0.13], [0.128, 0.13], [0.12, 0.08], [0.065, -0.03], [0, -0.06]], iron, { at: t, rot: [96, 0, 0], sides: 20, crease: 45 });
  m.cyl(0.12, 0.02, M.glow(color, 3), { at: [t[0], t[1] - 0.01, t[2] + 0.1], rot: [96, 0, 0], sides: 18 });
  for (const s of [-1, 0, 1]) m.tube([[t[0] - 0.13, t[1] + s * 0.06, t[2] + 0.125], [t[0], t[1] + s * 0.06, t[2] + 0.17], [t[0] + 0.13, t[1] + s * 0.06, t[2] + 0.125]], 0.005, M.steel(0x7f8587), { sides: 4 });
  m.tube([[0, 0.17, 0.05], [e[0] * 0.5, 0.14, e[2] * 0.6], [e[0], 0.16, e[2]], [t[0], 0.06, t[2] - 0.1]], 0.008, M.rubber(0x17181a), { sides: 5 });
  m.light([t[0], t[1], t[2] + 0.4], color, 2.4, 8, [0, -0.2, 1]);
});

/** Work lamp on a tripod, 1.9 m, two heads facing +Z, cable trailing off */
export const tripodLamp = prop((m, on: boolean = true, color: number = 0xffe0b0) => {
  const leg = M.paint(TINT.hazard, { wear: 0.7 });
  const iron = M.paint(0x25292c, { wear: 0.6 });
  for (let i = 0; i < 3; i++) {
    const a = (i * 120 + 30) / 57.3;
    m.tube([[Math.cos(a) * 0.04, 1.02, Math.sin(a) * 0.04], [Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55]], 0.016, leg);
    m.tube([[0, 0.46, 0], [Math.cos(a) * 0.3, 0.51, Math.sin(a) * 0.3]], 0.009, M.steel(0x8b9092));
    m.ball(0.026, M.rubber(0x1b1c1d), { at: [Math.cos(a) * 0.55, 0.024, Math.sin(a) * 0.55], sides: 7 });
  }
  m.cyl(0.02, 1.35, M.steel(0x8b9092), { at: [0, 0.42, 0] }).cyl(0.04, 0.12, iron, { at: [0, 0.96, 0] });
  m.box(0.72, 0.035, 0.035, iron, { at: [0, 1.74, 0] });
  for (const s of [-1, 1]) {
    const tip = 10 + s * 5;
    m.tube([[s * 0.24 - 0.17, 1.75, 0], [s * 0.24 - 0.17, 1.92, 0.02], [s * 0.24 - 0.17, 1.92, 0.03]], 0.01, iron).tube([[s * 0.24 + 0.17, 1.75, 0], [s * 0.24 + 0.17, 1.92, 0.02], [s * 0.24 + 0.17, 1.92, 0.03]], 0.01, iron);
    m.box(0.32, 0.24, 0.1, iron, { at: [s * 0.24, 1.93, 0.04], rot: [tip, s * 9, 0], mid: true, bevel: 0.02 });
    for (let i = 0; i < 5; i++) m.box(0.3, 0.012, 0.05, iron, { at: [s * 0.24, 1.85 + i * 0.04, -0.03], rot: [tip, s * 9, 0], mid: true, bevel: 0 });
    m.box(0.28, 0.2, 0.012, on ? M.glow(color, 3.2) : M.glass(0x7d7a6c, 0.9), { at: [s * 0.24 + s * 0.008, 1.92, 0.093], rot: [tip, s * 9, 0], mid: true });
    for (let i = -1; i <= 1; i++) m.box(0.31, 0.005, 0.005, M.steel(0x7f8587), { at: [s * 0.24 + s * 0.012, 1.915 + i * 0.065, 0.108], rot: [tip, s * 9, 0], mid: true, bevel: 0 });
  }
  m.tube([[0, 1.72, -0.03], [0.02, 1.2, -0.07], [-0.03, 0.6, -0.12], [-0.05, 0.03, -0.3], [0.2, 0.012, -0.75], [0.7, 0.012, -0.8]], 0.009, M.rubber(0x8c4a1e), { sides: 5 });
  if (on) m.light([0, 1.9, 0.5], color, 3, 10, [0, -0.35, 1]);
  m.solid(0.95, 2.0, 0.95);
});

// ------------------------------------------------------------------ the office

/** Cardboard time cards, all clocked out but one */
const cardRack = (which: 'in' | 'out'): PrintRef =>
  ink(`time-cards-${which}`, 200, 340, (g, w, h, rnd) => {
    g.fillStyle = '#33393a';
    g.fillRect(0, 0, w, h);
    text(g, which === 'in' ? 'In' : 'Out', w / 2, 32, 30, '#d8cfae', { align: 'center' });
    const names = ['Strand', 'Vel', 'Marchetti', 'Noor', 'Halloran', 'Bertrand', 'Rourke', 'Winters', 'Brandt', 'Kovac', 'Lindqvist', 'Abara'];
    for (let i = 0; i < 12; i++) {
      const x = 8 + (i % 2) * 95;
      const y = 46 + Math.floor(i / 2) * 48;
      g.fillStyle = '#1d2122';
      g.fillRect(x, y, 88, 42);
      if (which === 'in' && i !== 1) continue;
      const lift = rnd() * 6;
      g.fillStyle = which === 'in' ? '#c2a765' : '#d3c9a8';
      g.fillRect(x + 4, y + 4 - lift, 80, 34);
      text(g, which === 'in' ? 'Patch' : names[i], x + 8, y + 24 - lift, 18, '#26211a', { font: FONT.type, maxW: 72 });
      g.fillStyle = '#1d2122';
      g.fillRect(x, y + 32, 88, 12);
      g.fillStyle = '#4b5355';
      g.fillRect(x, y + 32, 88, 2);
    }
  });

/** Clocking-in machine with its card racks for a wall, 1.3 x 0.9 m, centred on y = 0. Everybody is out. Patch is in. */
export const clockingIn = prop((m) => {
  const wood = M.wood(0x4f3823, { wear: 0.6 });
  grain(m, 3, () => m.box(0.42, 0.72, 0.2, wood, { at: [0, 0, 0.1], mid: true, bevel: 0.02 }), true);
  m.box(0.48, 0.05, 0.25, wood, { at: [0, 0.35, 0.12] }).box(0.46, 0.05, 0.23, wood, { at: [0, -0.4, 0.11] });
  m.cyl(0.155, 0.02, brass(), { at: [0, 0.14, 0.195], rot: AXIS.z, sides: 28 });
  m.print(ink('time-clock', 160, 160, (g, w) => {
    g.fillStyle = '#ddd5bc';
    g.beginPath();
    g.arc(80, 80, 78, 0, 7);
    g.fill();
    for (let i = 1; i <= 12; i++) text(g, String(i), 80 + Math.sin((i * Math.PI) / 6) * 60, 88 - Math.cos((i * Math.PI) / 6) * 60, 22, '#26211a', { align: 'center', font: FONT.serif });
    text(g, 'Aegis IX', w / 2, 112, 14, '#5a5142', { align: 'center', font: FONT.serif, weight: 400 });
    g.strokeStyle = '#1a1612';
    for (const [a, l, t] of [[3.05, 34, 6], [0.02, 52, 4]]) {
      g.lineWidth = t;
      g.beginPath();
      g.moveTo(80, 80);
      g.lineTo(80 + Math.sin(a) * l, 80 - Math.cos(a) * l);
      g.stroke();
    }
  }), 0.285, 0.285, { at: [0, 0.14, 0.2165] });
  m.box(0.24, 0.16, 0.05, M.paint(0x25292c, { wear: 0.6 }), { at: [0, -0.21, 0.215], mid: true, bevel: 0.012 }).box(0.13, 0.014, 0.004, M.rubber(0x070707), { at: [0, -0.17, 0.24], bevel: 0 });
  m.tube([[0.12, -0.22, 0.22], [0.17, -0.22, 0.23], [0.19, -0.27, 0.27]], 0.011, brass(), { corner: 0.02 }).ball(0.022, M.gloss(0x17181a), { at: [0.19, -0.275, 0.272], sides: 9 });
  m.print(stencil([['Clock out before', 22], ['the long sleep', 22]], 190, 60, '#d8cfae', { align: 'center', worn: 0.1 }), 0.2, 0.063, { at: [0, -0.24, 0.2415] });
  // The one card that is still in the slot, printed solid
  m.box(0.085, 0.13, 0.002, M.paper(0xc2a765), { at: [-0.005, -0.12, 0.255], rot: [12, 0, 3], mid: true, bevel: 0 });
  for (const [x, k] of [[-0.45, 'out'], [0.45, 'in']] as Array<[number, 'in' | 'out']>) {
    m.box(0.4, 0.68, 0.05, M.paint(0x33393a, { wear: 0.6 }), { at: [x, 0, 0.025], mid: true });
    m.print(cardRack(k), 0.38, 0.646, { at: [x, 0, 0.052] });
    for (let i = 0; i < 6; i++) m.box(0.38, 0.018, 0.02, M.paint(0x3f4749, { wear: 0.5 }), { at: [x, 0.323 - 0.646 * ((84 + i * 48) / 340), 0.06], mid: true, bevel: 0.003 });
  }
  m.box(0.09, 0.075, 0.035, M.paper(0xb79c5c), { at: [0.45 + 0.09, 0.323 - 0.646 * (62 / 340), 0.07], mid: true, bevel: 0.004 });
});

interface Slip {
  x: number;
  y: number;
  w: number;
  h: number;
  tilt: number;
  color?: string;
  title?: string;
  body?: string;
  hand?: boolean;
  foot?: string;
}
const BOARDS: Slip[][] = [
  // Dock
  [
    { x: 16, y: 18, w: 176, h: 220, tilt: -1, title: 'Bowling league, year 12', body: 'Dock Rats  41\nHot Metal  40\nThe Greens  38\nNight Nurses  36\nBridge  9', foot: 'Bridge: it is not the floor.' },
    { x: 206, y: 28, w: 150, h: 112, tilt: 3, color: '#d9c98c', body: 'The crane is not a swing.', hand: true, foot: 'It was for a minute. Pim' },
    { x: 370, y: 16, w: 128, h: 168, tilt: -2, title: 'Shift', body: 'Mon  Mags\nTue  Mags\nWed  Mags\nThu  Mags, late\nFri  Mags' },
    { x: 210, y: 158, w: 144, h: 92, tilt: -3, color: '#b9c9b8', body: 'Found: glove, left. Lost: glove, left.', hand: true },
    { x: 370, y: 200, w: 126, h: 130, tilt: 2, color: '#d6b49a', body: 'Farewell party! Bring a chair. Leave a chair.', hand: true },
    { x: 24, y: 252, w: 164, h: 84, tilt: 2, body: 'WHO KEEPS PUTTING THE CONES IN A CIRCLE', foot: 'SORRY. PATCH' },
    { x: 214, y: 264, w: 136, h: 74, tilt: 1, color: '#c9c2a4', title: 'Tide times', body: 'None.' },
  ],
  // Foundry
  [
    { x: 14, y: 14, w: 250, h: 210, tilt: 0, title: 'Holidays, year 340', body: 'Marchetti  Jan, Feb, Mar\nOkafor  the beach, any beach\nLindqvist  after Marchetti\nAbara  first. I am going first.\nVel  half a day' },
    { x: 280, y: 20, w: 214, h: 120, tilt: -2, title: 'Days since the last accident', body: '76 904', foot: 'It was the stool. O.M.' },
    { x: 284, y: 158, w: 118, h: 100, tilt: 4, color: '#d9c98c', body: 'Eat something. Lou', hand: true },
    { x: 414, y: 164, w: 84, h: 90, tilt: -3, color: '#b9c9b8', body: 'IOU 1 sandwich', hand: true },
    { x: 18, y: 242, w: 200, h: 94, tilt: 1, color: '#d6b49a', body: 'Whoever welded frame 88: lovely work. Come and see me. Oona', hand: true },
    { x: 238, y: 274, w: 250, h: 62, tilt: -1, title: 'Hot metal looks like cold metal' },
  ],
  // Anywhere
  [
    { x: 16, y: 16, w: 170, h: 130, tilt: -2, color: '#d9c98c', title: 'For sale', body: 'Piano. Buyer collects. Seller helps to push.', foot: 'Sold twice.' },
    { x: 204, y: 18, w: 140, h: 176, tilt: 1, title: 'Brass band', body: 'Thursdays, 19:00\nTrombones welcome.\nTrombone practice is not.', foot: 'E. Winters' },
    { x: 362, y: 20, w: 134, h: 104, tilt: 3, color: '#c9b4b0', body: 'Knitting circle is now a knitting square.', hand: true },
    { x: 20, y: 164, w: 164, h: 170, tilt: 2, title: 'Lost', body: 'Jigsaw piece. Sky, with a bit of cloud. You would know it if you saw it. Kovac' },
    { x: 206, y: 212, w: 138, h: 120, tilt: -3, color: '#b9c9b8', body: 'Found: a sock. Another sock. SEE BOX. PATCH', hand: true },
    { x: 362, y: 144, w: 132, h: 188, tilt: -1, title: 'Before you sleep', body: 'Turn off the oven.\nWater the plants.\nSay it now.' },
  ],
];
const boardPrint = (k: number): PrintRef =>
  ink(`notice-board-${k}`, 512, 352, (g, w, h, rnd) => {
    g.fillStyle = '#8a6a42';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(60,40,18,0.28)' : 'rgba(190,150,100,0.24)';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2);
    }
    for (const s of BOARDS[k % BOARDS.length]) {
      g.save();
      g.translate(s.x + s.w / 2, s.y + s.h / 2);
      g.rotate((s.tilt * Math.PI) / 180);
      g.translate(-s.w / 2, -s.h / 2);
      g.fillStyle = 'rgba(20,12,4,0.4)';
      g.fillRect(4, 5, s.w, s.h);
      g.save();
      g.beginPath();
      g.rect(0, 0, s.w, s.h);
      g.clip();
      paper(g, s.w, s.h, rnd, s.color ?? '#d9d0b6', 0.5);
      if (rnd() > 0.5) creases(g, s.w, s.h, 0, 1);
      g.restore();
      let y = 26;
      if (s.title) {
        text(g, s.title, 10, y + 2, 20, '#26211a', { maxW: s.w - 20 });
        y += 27;
      }
      const big = s.body && s.body.length < 9 ? 44 : s.hand ? 21 : 17;
      if (s.body) lines(g, s.body, 10, y + (big > 40 ? 22 : 4), s.w - 18, big, s.hand ? '#23384e' : '#2d2820', { font: s.hand ? FONT.hand : FONT.body, weight: s.hand ? 700 : 400, leading: 1.24 });
      if (s.foot) text(g, s.foot, 10, s.h - 9, 17, '#7a2f1c', { font: FONT.hand, maxW: s.w - 20 });
      g.fillStyle = ['#8c2f22', '#2d5f78', '#a87420'][Math.floor(rnd() * 3)];
      g.beginPath();
      g.arc(s.w / 2, 7, 5, 0, 7);
      g.fill();
      g.restore();
    }
  });

/** Cork notice board in a wooden frame, `w` wide, centred on y = 0. `variant` 0 dock, 1 foundry, 2 anywhere on the ship */
export const noticeBoard = prop((m, variant: number = 0, w: number = 1.5) => {
  const h = (w * 352) / 512;
  const wood = M.wood(0x5a4228, { wear: 0.6 });
  m.box(w, h, 0.014, M.wood(0x6b5232), { at: [0, 0, 0.012], mid: true, bevel: 0 });
  m.print(boardPrint(variant), w, h, { at: [0, 0, 0.0205] });
  grain(m, 3, () => {
    for (const s of [-1, 1]) m.box(w + 0.09, 0.05, 0.035, wood, { at: [0, s * (h / 2 + 0.02), 0.0175], mid: true, bevel: 0.006 });
  });
  grain(m, 3, () => {
    for (const s of [-1, 1]) m.box(0.05, h + 0.06, 0.035, wood, { at: [s * (w / 2 + 0.02), 0, 0.0175], mid: true, bevel: 0.006 });
  }, true);
  // Loose corners stand off the cork
  const r = dice(variant + 5);
  for (let i = 0; i < 3; i++) {
    const x = (r() - 0.5) * w * 0.8;
    const y = (r() - 0.5) * h * 0.7;
    m.surface(4, 3, (u, v) => [x + (u - 0.5) * 0.09, y - v * 0.12, 0.024 + v * v * 0.03 + u * v * 0.012], M.paper([0xb3a988, 0xa3966a, 0x94a392][i]), { leaf: true });
  }
});

/** Key cabinet for a wall, 0.62 x 0.78 m, centred on y = 0. Tomas numbered the hooks; there is a hook too many. */
export const keyCabinet = prop((m, open: boolean = true) => {
  const skin = M.paint(0x4c5a52, { wear: 0.5 });
  const [w, h, d] = [0.62, 0.78, 0.11];
  m.box(w, h, 0.012, skin, { at: [0, 0, 0.006], mid: true });
  for (const s of [-1, 1]) m.box(0.014, h, d, skin, { at: [s * (w / 2 - 0.007), 0, d / 2], mid: true }).box(w, 0.014, d, skin, { at: [0, s * (h / 2 - 0.007), d / 2], mid: true });
  const r = dice(9);
  const door = open ? -118 : 0;
  if (open) {
    m.print(ink('key-board', 240, 300, (g, pw, ph) => {
      g.fillStyle = '#c4bb9d';
      g.fillRect(0, 0, pw, ph);
      for (let i = 0; i < 30; i++) {
        const x = 12 + (i % 6) * 37;
        const y = 24 + Math.floor(i / 6) * 58;
        text(g, i === 29 ? '?' : String(i + 1), x + 10, y, 14, i === 29 ? '#7a2f1c' : '#26211a', { font: FONT.type, align: 'center' });
      }
      text(g, 'Decks 1 to 29. Then what?', 12, ph - 6, 15, '#7a2f1c', { font: FONT.type, maxW: pw - 20 });
    }), w - 0.03, h - 0.03, { at: [0, 0, 0.0135] });
    for (let i = 0; i < 30; i++) {
      const x = -0.295 + (w - 0.03) * ((22 + (i % 6) * 37) / 240);
      const y = 0.375 - (h - 0.03) * ((32 + Math.floor(i / 6) * 58) / 300);
      m.box(0.006, 0.006, 0.025, brass(), { at: [x, y, 0.024], mid: true, bevel: 0 });
      if (i === 29 || r() > 0.82) continue;
      const k = r() > 0.5 ? brass() : M.steel(0x9a9d9c);
      m.plate(arc(0, 0, 0.012, 0, 300, 5), 0.003, k, { at: [x, y - 0.014, 0.03], holes: [arc(0, 0, 0.006, 0, 300, 5)], bevel: 0 });
      m.box(0.006, 0.045, 0.003, k, { at: [x, y - 0.068, 0.03], rot: [0, 0, (r() - 0.5) * 12], bevel: 0 }).box(0.012, 0.012, 0.003, k, { at: [x + 0.006, y - 0.066, 0.03], bevel: 0 });
      if (r() > 0.6) m.box(0.022, 0.034, 0.004, M.plastic([0x7a2f1c, 0x2d5f78, 0xa87420][i % 3]), { at: [x - 0.006, y - 0.07, 0.036], rot: [0, 0, 10], bevel: 0.001 });
    }
  }
  const leaf = new (m.constructor as new () => Model)();
  leaf.box(w, h, 0.016, skin, { at: [w / 2, 0, 0], mid: true });
  leaf.box(w - 0.1, h - 0.1, 0.006, skin, { at: [w / 2, 0, 0.009], mid: true });
  leaf.cyl(0.018, 0.014, brass(), { at: [w - 0.05, 0, 0.008], rot: AXIS.z, sides: 12 });
  leaf.print(stencil([['Keys', 60], ['Sign for it. All of it. T.V.', 22]], 260, 110, '#d8cfae', { align: 'center', worn: 0.2, font: FONT.type }), 0.44, 0.186, { at: [w / 2, 0.12, 0.0135] });
  leaf.print(ink('key-index', 200, 260, (g, pw, ph, rnd) => {
    paper(g, pw, ph, rnd, '#d6ccae', 0.4);
    text(g, 'Signed out', 14, 28, 20, '#26211a', { font: FONT.type });
    ['7  Rourke, always', '12  Noor, for the frog', '19  Pim. Returned.', '19  Pim.', '19  Pim. Returned.', '23  Winters, tram', '29  Crane'].forEach((t, i) => text(g, t, 14, 60 + i * 25, 16, i === 6 ? '#7a2f1c' : '#2d2820', { font: FONT.type, maxW: pw - 24 }));
  }), 0.4, 0.52, { at: [w / 2, 0, -0.0095], rot: [0, 180, 0] });
  m.add(leaf, { at: [-w / 2, 0, d + 0.008], rot: [0, door, 0] });
});

/** Fire point: board with extinguishers, sand bucket, blanket, bell and a plan of what to do; stands 1.9 m tall against a wall */
export const firePoint = prop((m) => {
  const red = M.paint(0x6d2219, { wear: 0.5 });
  m.box(1.25, 1.5, 0.03, red, { at: [0, 0.4, 0.015], bevel: 0.01 });
  m.box(1.3, 0.05, 0.05, M.paint(TINT.bone, { wear: 0.5 }), { at: [0, 1.88, 0.025] });
  for (const s of [-1, 1]) m.box(0.05, 1.9, 0.05, M.paint(TINT.iron), { at: [s * 0.6, 0, 0.03] });
  enamelSign(m, ink('fire-point', 340, 110, (g, w, h) => {
    g.fillStyle = '#d8cfb8';
    g.fillRect(0, 0, w, h);
    text(g, 'Fire point', 16, 50, 46, '#6d2219', {});
    text(g, 'Shout first. Then point. Then foam.', 16, 88, 21, '#26211a', { weight: 400, maxW: w - 30 });
  }), 0.9, 0.29, { at: [0, 1.68, 0.04] });
  for (const [x, r, h] of [[-0.42, 0.082, 0.5], [-0.17, 0.066, 0.42]]) {
    m.lathe([[0, 0], [r * 0.9, 0], [r, 0.02], [r, h - r], [r * 0.85, h - r * 0.45], [r * 0.45, h], [r * 0.25, h + 0.02], [0, h + 0.02]], M.paint(0x7c2a1e, { wear: 0.4, rough: 0.3 }), { at: [x, 0.72, 0.13], sides: 18, crease: 50 });
    m.cyl(0.018, 0.05, brass(), { at: [x, 0.73 + h, 0.13], sides: 8 }).box(0.02, 0.012, 0.12, M.paint(0x25292c), { at: [x, 0.78 + h, 0.16], rot: [8, 0, 0] }).box(0.02, 0.012, 0.11, M.paint(0x25292c), { at: [x, 0.81 + h, 0.16], rot: [-8, 0, 0] });
    m.tube([[x + 0.015, 0.76 + h, 0.13], [x + r + 0.03, 0.72 + h, 0.15], [x + r + 0.025, 0.5 + h * 0.5, 0.17], [x + r + 0.01, 0.8, 0.17]], 0.012, M.rubber(0x17181a), { sides: 6 });
    m.box(r * 2.4, 0.03, 0.05, M.steel(0x7f8587), { at: [x, 0.72 + h * 0.55, 0.055] }).box(0.12, 0.02, 0.16, M.steel(0x7f8587), { at: [x, 0.7, 0.1] });
    m.print(stencil([['Foam', 40]], 120, 60, '#ddd3b8', { align: 'center', worn: 0.2 }), 0.1, 0.05, { at: [x, 0.72 + h * 0.4, 0.13 + r + 0.001], bend: r });
  }
  // Two buckets of sand; one has been used as an ashtray, by whom is not known
  for (const [x, y] of [[0.16, 0.72], [0.44, 0.72]]) {
    m.lathe([[0, 0], [0.085, 0], [0.12, 0.22], [0.126, 0.225], [0.115, 0.22], [0.105, 0.17], [0, 0.18]], M.paint(0x6d2219, { wear: 0.6 }), { at: [x, y, 0.19], sides: 18 });
    m.cyl(0.108, 0.02, M.soil(0x8a7a56), { at: [x, y + 0.165, 0.19], sides: 16 });
    m.tube([[x - 0.12, y + 0.21, 0.19], [x - 0.1, y + 0.32, 0.17], [x, y + 0.37, 0.16], [x + 0.1, y + 0.32, 0.17], [x + 0.12, y + 0.21, 0.19]], 0.005, M.steel(0x8b9092), { sides: 4 });
    m.tube([[x, y + 0.42, 0.03], [x, y + 0.36, 0.13], [x, y + 0.4, 0.18]], 0.009, M.steel(0x7f8587), { corner: 0.03 });
    m.print(stencil([['Sand', 44]], 120, 60, '#ddd3b8', { align: 'center', worn: 0.2 }), 0.13, 0.065, { at: [x, y + 0.11, 0.299], rot: [-9, 0, 0], bend: 0.11 });
  }
  m.box(0.42, 0.16, 0.12, M.paint(0x6d2219, { wear: 0.5 }), { at: [0.33, 1.28, 0.09] });
  m.print(stencil([['Blanket', 34], ['not for naps', 20]], 200, 70, '#ddd3b8', { align: 'center', worn: 0.2 }), 0.34, 0.12, { at: [0.33, 1.36, 0.152] });
  m.lathe([[0.03, 0], [0.1, 0.01], [0.11, 0.03], [0.095, 0.06], [0.05, 0.085], [0, 0.09]], brass(0.4), { at: [0, 1.99, 0.03], rot: AXIS.z, sides: 20, crease: 60 });
  m.box(0.03, 0.14, 0.03, M.paint(TINT.iron), { at: [0, 1.88, 0.02] });
});

/** Dock office: a hut of steel and glass, 2.8 x 2.2 x 2.5 m, lit, with desk, chair, kettle, pigeon holes and trophies. `raise` puts it on legs with a stair. */
export const foremanBooth = prop((m, raise: number = 0, lit: boolean = true) => {
  const b = new (m.constructor as new () => Model)();
  const [w, d, h] = [2.8, 2.2, 2.4];
  const skin = M.paint(0x48584f, { wear: 0.55 });
  const frame = M.paint(0xa79c80, { wear: 0.5 });
  const sill = 0.98;
  b.box(w, 0.1, d, M.paint(TINT.iron, { wear: 0.7 }), { bevel: 0.015 });
  grain(b, 3, () => b.sheet(w - 0.1, d - 0.1, M.wood(0x5a452e, { wear: 0.8 }), { at: [0, 0.102, d / 2 - 0.05], rot: [-90, 0, 0] }));
  const line = (l: number): V2[] => corrugation(l, 0.2, 0.02, 0.16);
  // Below the sill: ribbed steel outside, boards inside. The door is on the right of the front.
  const door = 0.82;
  const front = w - door - 0.2;
  const lower = (l: number, at: V3, turn: number): void => {
    folded(b, line(l), sill - 0.14, skin, { at: [at[0], 0.1, at[2]], rot: [0, turn, 0] });
    b.box(l, 0.05, 0.1, frame, { at: [at[0], sill - 0.05, at[2]], rot: [0, turn, 0] });
  };
  lower(front, [-w / 2 + 0.06 + front / 2, 0, d / 2 - 0.03], 0);
  lower(d - 0.1, [-w / 2 + 0.03, 0, 0], -90);
  lower(d - 0.1, [w / 2 - 0.03, 0, 0], 90);
  folded(b, line(w - 0.1), h - 0.1, skin, { at: [0, 0.1, -d / 2 + 0.03], rot: [0, 180, 0] });
  const inside = M.wood(0x8d7a56, { wear: 0.4 });
  grain(b, 3, () => {
    b.sheet(w - 0.1, h - 0.1, inside, { at: [0, 0.1, -d / 2 + 0.05] });
    for (const s of [-1, 1]) b.sheet(d - 0.1, sill - 0.1, inside, { at: [s * (w / 2 - 0.055), 0.1, 0], rot: [0, -s * 90, 0] });
    b.sheet(front, sill - 0.1, inside, { at: [-w / 2 + 0.06 + front / 2, 0.1, d / 2 - 0.055], rot: [0, 180, 0] });
  }, true);
  // Corner posts, mullions and glass
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.08, h, 0.08, frame, { at: [x * (w / 2 - 0.04), 0, z * (d / 2 - 0.04)] });
  b.box(0.07, h, 0.07, frame, { at: [w / 2 - 0.08 - door - 0.04, 0, d / 2 - 0.04] });
  const glass = M.glass(0x9ab4b0, 0.14);
  const pane = (l: number, n: number, at: V3, turn: number): void => {
    b.box(l, h - sill - 0.1, 0.01, glass, { at: [at[0], sill, at[2]], rot: [0, turn, 0], bevel: 0 });
    const a = (turn * Math.PI) / 180;
    for (let i = 1; i < n; i++) {
      const q = -l / 2 + (i * l) / n;
      b.box(0.04, h - sill - 0.08, 0.05, frame, { at: [at[0] + Math.cos(a) * q, sill, at[2] - Math.sin(a) * q], rot: [0, turn, 0] });
    }
    b.box(l, 0.03, 0.045, frame, { at: [at[0], sill + 0.95, at[2]], rot: [0, turn, 0] });
  };
  pane(front, 3, [-w / 2 + 0.06 + front / 2, 0, d / 2 - 0.03], 0);
  pane(d - 0.14, 3, [-w / 2 + 0.03, 0, 0], -90);
  pane(d - 0.14, 3, [w / 2 - 0.03, 0, 0], 90);
  // Door, ajar
  const leaf = new (m.constructor as new () => Model)();
  leaf.box(door, 2.12, 0.04, skin, { at: [-door / 2, 0, 0], bevel: 0.006 });
  leaf.box(door - 0.22, 0.9, 0.044, M.glow(0xc9a76a, lit ? 0.35 : 0), { at: [-door / 2, 1.05, 0], bevel: 0 }).box(door - 0.14, 0.06, 0.055, frame, { at: [-door / 2, 0.98, 0] }).box(door - 0.14, 0.06, 0.055, frame, { at: [-door / 2, 1.93, 0] });
  leaf.tube([[-door + 0.08, 1.02, 0.02], [-door + 0.08, 1.02, 0.07], [-door + 0.2, 1.02, 0.07]], 0.011, brass(), { corner: 0.015 });
  leaf.print(stencil([['Dock office', 44], ['Ring for Mags.', 26], ['Then ring again.', 26]], 230, 130, '#d8cfae', { align: 'center', worn: 0.2 }), 0.62, 0.35, { at: [-door / 2, 0.62, 0.0225] });
  b.add(leaf, { at: [w / 2 - 0.09, 0.1, d / 2 - 0.02], rot: [0, 24, 0] });
  // Roof with an overhang, gutter, horn
  b.box(w + 0.36, 0.09, d + 0.36, M.paint(TINT.iron, { wear: 0.6 }), { at: [0, h, 0], bevel: 0.03 });
  b.sheet(w - 0.1, d - 0.1, M.paint(0xa79c80), { at: [0, h - 0.004, -d / 2 + 0.05], rot: [90, 0, 0] });
  b.box(1.7, 0.3, 0.05, M.paint(0x23303a, { wear: 0.4 }), { at: [-0.35, h + 0.1, d / 2 + 0.13] });
  b.print(stencil([['Dock office', 70]], 440, 84, '#d8cfae', { align: 'center', worn: 0.2 }), 1.5, 0.286, { at: [-0.35, h + 0.25, d / 2 + 0.157] });
  for (const x of [-1, 0.3]) b.box(0.03, 0.12, 0.03, frame, { at: [x, h + 0.06, d / 2 + 0.1] });
  b.lathe([[0.02, 0], [0.03, 0.08], [0.06, 0.16], [0.12, 0.22], [0.112, 0.22], [0.055, 0.155], [0.024, 0.075], [0, 0.06]], M.paint(TINT.panel, { wear: 0.6 }), { at: [w / 2 - 0.3, h + 0.24, d / 2 - 0.15], rot: [84, 20, 0], sides: 16, crease: 50 });

  // The desk under the window and what is on it
  const top = 0.86;
  b.box(front - 0.1, 0.035, 0.55, M.wood(0x5f4427, { wear: 0.6 }), { at: [-w / 2 + 0.1 + front / 2, top - 0.035, d / 2 - 0.36] });
  for (const x of [-w / 2 + 0.2, -w / 2 + front - 0.05]) b.box(0.05, top - 0.13, 0.45, M.paint(TINT.iron), { at: [x, 0.1, d / 2 - 0.36] });
  const r = dice(4);
  for (let i = 0; i < 7; i++) b.box(0.21, 0.003 + r() * 0.015, 0.29, M.paper([0xc4bb9d, 0xb8b093, 0xa9b0a2][i % 3]), { at: [-1.1 + i * 0.22 + r() * 0.05, top, d / 2 - 0.36 + (r() - 0.5) * 0.12], rot: [0, r() * 40 - 20, 0], bevel: 0 });
  b.lathe([[0, 0], [0.085, 0], [0.09, 0.02], [0.07, 0.12], [0.03, 0.15], [0, 0.155]], M.steel(0x9a9d9c, { rough: 0.25 }), { at: [0.25, top, d / 2 - 0.3], sides: 16 }).tube([[0.33, top + 0.06, d / 2 - 0.3], [0.4, top + 0.14, d / 2 - 0.3]], 0.012, M.steel(0x9a9d9c)).tube([[0.19, top + 0.13, d / 2 - 0.3], [0.25, top + 0.23, d / 2 - 0.3], [0.31, top + 0.13, d / 2 - 0.3]], 0.008, M.plastic(0x17181a), { sides: 5 });
  // Desk lamp
  b.cyl(0.07, 0.015, M.paint(0x33503f), { at: [-1.1, top, d / 2 - 0.22] }).tube([[-1.1, top, d / 2 - 0.22], [-1.14, top + 0.24, d / 2 - 0.24], [-1.0, top + 0.36, d / 2 - 0.3]], 0.008, brass(), { corner: 0.05 });
  b.lathe([[0.02, 0.048], [0.08, -0.03], [0.085, -0.03], [0.03, 0.05], [0.02, 0.06]], M.paint(0x33503f, { wear: 0.3 }), { at: [-1.0, top + 0.33, d / 2 - 0.3], sides: 16 }).ball(0.03, M.glow(0xffcf8c, lit ? 3 : 0), { at: [-1.0, top + 0.315, d / 2 - 0.3], sides: 8 });
  // Pigeon holes and the trophy shelf behind
  const zb = -d / 2 + 0.05;
  const holes = M.wood(0x6d5232, { wear: 0.5 });
  b.box(1.1, 0.7, 0.012, holes, { at: [-0.7, 1.25, zb + 0.01], bevel: 0 });
  for (let i = 0; i <= 6; i++) b.box(0.014, 0.7, 0.2, holes, { at: [-1.25 + i * 0.1833, 1.25, zb + 0.1], bevel: 0 });
  for (let j = 0; j <= 4; j++) b.box(1.1, 0.014, 0.2, holes, { at: [-0.7, 1.25 + j * 0.172, zb + 0.1], bevel: 0 });
  for (let i = 0; i < 24; i++) if (r() > 0.35) b.box(0.14, 0.02 + r() * 0.08, 0.16, M.paper([0xc4bb9d, 0x9a8f6a, 0x8c6a4a][i % 3]), { at: [-1.158 + (i % 6) * 0.1833, 1.264 + Math.floor(i / 6) * 0.172, zb + 0.1], bevel: 0 });
  b.box(1.0, 0.03, 0.18, holes, { at: [0.75, 1.75, zb + 0.09] });
  const gold = brass(0.3);
  for (let i = 0; i < 5; i++) {
    const x = 0.36 + i * 0.19;
    const k = 0.75 + r() * 0.5;
    b.box(0.07, 0.04, 0.07, M.wood(0x3a2718), { at: [x, 1.78, zb + 0.09] });
    if (i % 2) b.lathe([[0, 0], [0.014, 0], [0.02, 0.025], [0.023, 0.045], [0.018, 0.075], [0.01, 0.1], [0.009, 0.112], [0.0125, 0.128], [0.01, 0.142], [0, 0.147]], gold, { at: [x, 1.82, zb + 0.09], scale: k, sides: 10, crease: 70 });
    else {
      b.lathe([[0.008, 0], [0.008, 0.05], [0.03, 0.08], [0.042, 0.13], [0.044, 0.15], [0.038, 0.15], [0.02, 0.08]], gold, { at: [x, 1.82, zb + 0.09], scale: k, sides: 12, crease: 50 });
      for (const s of [-1, 1]) b.tube([[x + s * 0.038 * k, 1.82 + 0.135 * k, zb + 0.09], [x + s * 0.066 * k, 1.82 + 0.12 * k, zb + 0.09], [x + s * 0.03 * k, 1.82 + 0.08 * k, zb + 0.09]], 0.004, gold, { sides: 4 });
    }
  }
  b.print(ink('booth-calendar', 160, 220, (g, pw, ph, rnd) => {
    paper(g, pw, ph, rnd, '#d9d0b6', 0.5);
    g.fillStyle = '#6d4a2a';
    g.fillRect(10, 10, pw - 20, 88);
    g.fillStyle = '#b8702c';
    g.beginPath();
    g.arc(92, 62, 26, 0, 7);
    g.fill();
    text(g, 'December, year 12', 14, 120, 17, '#26211a', { maxW: pw - 28 });
    for (let i = 0; i < 31; i++) {
      const x = 22 + (i % 7) * 20;
      const y = 138 + Math.floor(i / 7) * 17;
      text(g, String(i + 1), x, y, 11, '#26211a', { align: 'center', weight: 400 });
      if (i < 20) text(g, '/', x, y + 1, 15, '#7a2f1c', { align: 'center' });
    }
    text(g, 'sleep!', 118, 208, 17, '#23384e', { font: FONT.hand });
  }), 0.34, 0.47, { at: [0.72, 1.4, zb + 0.004] });
  // Chair, turned towards whoever comes in
  const hide = M.leather(0x5a2a1c, { wear: 0.8 });
  b.box(0.44, 0.07, 0.42, hide, { at: [-0.35, 0.55, 0.12], rot: [0, 28, 0], bevel: 0.03 }).box(0.4, 0.42, 0.06, hide, { at: [-0.46, 0.68, -0.08], rot: [-8, 28, 0], bevel: 0.028 });
  b.cyl(0.03, 0.4, M.steel(0x7f8587), { at: [-0.35, 0.16, 0.12] });
  for (let i = 0; i < 5; i++) b.tube([[-0.35, 0.19, 0.12], [-0.35 + Math.cos(i * 1.257) * 0.27, 0.13, 0.12 + Math.sin(i * 1.257) * 0.27]], 0.017, M.paint(0x25292c));
  if (lit) {
    b.box(0.9, 0.04, 0.14, M.glow(0xffd9a0, 2.4), { at: [-0.2, h - 0.05, 0] });
    b.light([-0.2, h - 0.5, 0], 0xffcf8c, 2.4, 6.5);
  }

  m.add(b, { at: [0, raise, 0] });
  if (raise < 0.3) {
    m.solid(w, h + 0.1, d);
    return;
  }
  // Legs, braces and a steep stair to the door
  const steel = M.paint(0x91681d, { wear: 0.65 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    m.box(0.14, raise, 0.14, steel, { at: [x * (w / 2 - 0.12), 0, z * (d / 2 - 0.12)] }).box(0.3, 0.02, 0.3, steel, { at: [x * (w / 2 - 0.12), 0, z * (d / 2 - 0.12)] });
    m.solid(0.16, raise, 0.16, [x * (w / 2 - 0.12), 0, z * (d / 2 - 0.12)]);
  }
  for (const z of [-1, 1]) {
    bar(m, section.I(0.12, 0.2, 0.016), [-w / 2, raise - 0.1, z * (d / 2 - 0.12)], [w / 2, raise - 0.1, z * (d / 2 - 0.12)], steel);
    strut(m, [-w / 2 + 0.12, raise * 0.35, z * (d / 2 - 0.12)], [-w / 2 + 0.95, raise - 0.2, z * (d / 2 - 0.12)], 0.06, steel);
    strut(m, [w / 2 - 0.12, raise * 0.35, z * (d / 2 - 0.12)], [w / 2 - 0.95, raise - 0.2, z * (d / 2 - 0.12)], 0.06, steel);
  }
  const land = 0.9;
  m.box(1.1, 0.05, land, M.steel(0x5f6466, { wear: 0.8 }), { at: [w / 2 - 0.5, raise - 0.02, d / 2 + land / 2] });
  const n = Math.round(raise / 0.21);
  const run = raise * 0.78;
  const x0 = w / 2 + 0.05;
  const zs = d / 2 + land / 2;
  for (const s of [-1, 1]) strut(m, [x0 + run, 0, zs + s * 0.4], [x0, raise - 0.02, zs + s * 0.4], 0.04, steel, 0.2);
  for (let i = 0; i < n; i++) m.box(0.24, 0.03, 0.78, M.steel(0x6a6f71, { wear: 0.9 }), { at: [x0 + run * (1 - (i + 0.5) / n), (i + 0.5) * (raise / n), zs] });
  for (const s of [-1, 1]) {
    m.tube([[x0 + run, 0.1, zs + s * 0.42], [x0 + run, 1.0, zs + s * 0.42], [x0, raise + 0.98, zs + s * 0.42], ...(s > 0 ? [[w / 2 - 1.03, raise + 0.98, zs + 0.42] as V3, [w / 2 - 1.03, raise, zs + 0.42] as V3] : [])], 0.02, steel, { corner: 0.08 });
    m.box(0.035, 0.98, 0.035, steel, { at: [x0, raise, zs + s * 0.42] });
  }
  m.tube([[w / 2 - 1.03, raise + 0.5, zs + 0.42], [x0, raise + 0.5, zs + 0.42]], 0.014, steel);
  m.solid(w, h, d, [0, raise, 0]).solid(run, raise * 0.5, 0.9, [x0 + run / 2, 0, zs]).solid(1.1, 0.05, land, [w / 2 - 0.5, raise - 0.02, zs]);
});

// ------------------------------------------------------------------ the shuttle

const HULL = 0xb0aa98;
/** Side of the shuttle, how far it stands out from the wall at height `y` */
const bulge = (y: number, top: number, out: number): number => {
  const t = Math.max(-1, Math.min(1, (y - top * 0.47) / (top * 0.53)));
  return out * Math.pow(1 - Math.pow(Math.abs(t), 2.6), 1 / 2.1);
};

/**
 * Flank of a docked shuttle, `len` along X, 4 m high, standing 1.7 m out from the wall (back at z = 0). A round hatch in the
 * middle, sill 0.62 m up: `open` shows the lit cabin inside, otherwise it is shut. Lit portholes, stripe, name.
 */
export const shuttleSide = prop((m, len: number = 8, open: boolean = true, name: string = 'Swallow') => {
  const top = 4;
  const out = 1.7;
  const y0 = 0.32;
  const skin = M.paint(HULL, { wear: 0.35, rough: 0.42 });
  const dark = M.paint(0x3a4044, { wear: 0.5 });
  const cy = 1.62;
  const R = 1;
  const half = 1.3;
  const z = (y: number): number => bulge(y, top + 0.05, out);
  const y1 = top - 0.02;
  // Two long plates and, between them, one that fits round the hatch
  const taper = (x: number): number => {
    const e = Math.max(0, Math.abs(x) - len / 2 + 1.5) / 1.5;
    return 1 - 0.3 * e * e;
  };
  for (const s of [-1, 1]) {
    const w = len / 2 - half;
    m.surface(10, 20, (u, v) => {
      const x = s > 0 ? half + u * w : -len / 2 + u * w;
      const y = y0 + (y1 - y0) * v;
      return [x, y, z(y) * taper(x)];
    }, skin, { size: [w, 5] });
    m.surface(1, 20, (u, v) => {
      const y = y0 + (y1 - y0) * v;
      const q = z(y) * taper(len / 2);
      return [s * len / 2, y, s > 0 ? q * (1 - u) : q * u];
    }, dark);
  }
  m.surface(40, 5, (u, v) => {
    const a = u * Math.PI * 2;
    const c = Math.cos(a);
    const q = Math.sin(a);
    // Out to the edge of a rectangle that spans the full height
    const up = q > 0 ? y1 - cy : cy - y0;
    const k = Math.min(half / Math.max(1e-4, Math.abs(c)), up / Math.max(1e-4, Math.abs(q)));
    const r = R + (k - R) * v;
    const y = cy + q * r;
    return [c * r, y, z(y)];
  }, skin, { closeU: true, size: [7, 1.2] });
  // Seams, rivets, stripe
  const seam = (x: number): void => {
    m.tube(Array.from({ length: 12 }, (_, i): V3 => {
      const y = y0 + ((y1 - y0) * i) / 11;
      return [x, y, z(y) * taper(x) + 0.002];
    }), 0.012, dark, { sides: 4, segments: 22 });
  };
  for (const x of [-len / 2 + 0.02, -half, half, len / 2 - 0.02]) seam(x);
  if (len > 6) for (const x of [-(len / 2 + half) / 2, (len / 2 + half) / 2]) seam(x);
  for (const s of [-1, 1]) {
    const band = (a: number, b: number, c: number): void => {
      const w = len / 2 - half - 0.03;
      m.surface(8, 2, (u, v) => {
        const x = s > 0 ? half + 0.015 + u * w : -len / 2 + 0.015 + u * w;
        const y = a + (b - a) * v;
        return [x, y, z(y) * taper(x) + 0.006];
      }, M.paint(c, { wear: 0.4 }));
    };
    band(0.98, 1.2, 0x7a3a24);
    band(1.24, 1.3, 0x7a3a24);
    // Portholes
    const n = Math.max(1, Math.floor((len / 2 - half - 0.5) / 0.95));
    for (let i = 0; i < n; i++) {
      const x = s * (half + 0.6 + i * 0.95);
      const y = 2.25;
      const at: V3 = [x, y, z(y) * taper(x)];
      const tip = -9;
      m.lathe([[0.17, -0.03], [0.235, -0.02], [0.245, 0.02], [0.225, 0.045], [0.18, 0.045], [0.165, 0.02]], dark, { at, rot: [90 + tip, 0, 0], sides: 24 });
      m.cyl(0.175, 0.012, M.glow(0xffd9a0, i === 1 && s > 0 ? 0.05 : 0.9), { at, rot: [90 + tip, 0, 0], sides: 20 });
      boltRing(m, [x, y - 0.004, at[2] + 0.02], 0.212, 8, 0.012);
      m.light([x, y, at[2] + 0.4], 0xffd9a0, 0.5, 2.6);
    }
  }
  const nw = Math.min(1.9, len / 2 - half - 0.3);
  m.print(stencil([[name, 110], ['Aegis IX, tender 2 of 6', 34]], 520, 190, '#33383a', { worn: 0.25, font: FONT.serif }), nw, nw * (190 / 520), { at: [half + 0.2 + nw / 2, 1.66, z(1.66) + 0.008], rot: [0, 0, 0] });
  // Hatch: collar, rubber seal, hinge
  const zh = z(cy) - 0.42;
  m.lathe([[R - 0.01, 0], [R + 0.13, 0], [R + 0.15, 0.05], [R + 0.15, 0.5], [R + 0.11, 0.56], [R + 0.03, 0.56], [R, 0.52], [R, 0]], dark, { at: [0, cy, zh], rot: AXIS.z, sides: 44, crease: 40 });
  ring(m, R + 0.07, 0.028, M.rubber(0x141414), { at: [0, cy, zh + 0.57], rot: AXIS.z, sides: 44 });
  boltRing(m, [0, cy, zh + 0.05], R + 0.2, 28, 0.024);
  m.box(0.22, 0.5, 0.2, dark, { at: [-R - 0.2, cy - 0.25, zh + 0.42], bevel: 0.03 });
  const disc = new (m.constructor as new () => Model)();
  disc.lathe([[0, 0.02], [0.2, 0.02], [0.24, 0], [R - 0.12, 0], [R - 0.02, 0.03], [R + 0.05, 0.08], [R + 0.05, 0.15], [R - 0.06, 0.2], [0.5, 0.25], [0, 0.27]], skin, { at: [0, 0, -0.08], rot: AXIS.z, sides: 40, crease: 30 });
  disc.add(handWheel(0.2, 0x7a3a24), { at: [0, -0.22, 0.26] });
  disc.lathe([[0.15, 0], [0.22, 0], [0.23, 0.05], [0.2, 0.07], [0.15, 0.05]], dark, { at: [0, 0.32, 0.17], rot: AXIS.z, sides: 22 });
  disc.cyl(0.155, 0.03, M.glow(0xffd9a0, 0.7), { at: [0, 0.32, 0.17], rot: AXIS.z, sides: 20 });
  for (let i = 0; i < 6; i++) disc.box(0.12, 0.06, 0.06, M.steel(0x7f8587), { at: [Math.cos(i * 1.047 + 0.52) * (R - 0.14), Math.sin(i * 1.047 + 0.52) * (R - 0.14), 0.15], rot: [0, 0, i * 60 + 30], mid: true });
  if (!open) {
    m.add(disc, { at: [0, cy, zh + 0.52] });
    m.solid(len, top, out);
    return;
  }
  m.add(disc, { at: [-R - 0.24, cy, zh + 0.66], rot: [0, -112, 0] });
  m.tube([[-R - 0.2, cy + 0.16, zh + 0.5], [-R - 0.27, cy + 0.16, zh + 0.66]], 0.035, dark).tube([[-R - 0.2, cy - 0.16, zh + 0.5], [-R - 0.27, cy - 0.16, zh + 0.66]], 0.035, dark);
  // Cabin, as deep as the wall allows
  const cream = M.plastic(0xa79f88, { wear: 0.4 });
  const by = cy - R;
  m.sheet(2.6, 2.3, cream, { at: [0, by, 0.03] });
  m.sheet(2.6, zh, M.rubber(0x3a3d3f), { at: [0, by + 0.01, zh], rot: [-90, 0, 0] });
  m.sheet(2.6, zh, cream, { at: [0, by + 2.1, 0.03], rot: [90, 0, 0] });
  for (const s of [-1, 1]) m.sheet(zh, 2.2, cream, { at: [s * 1.25, by, zh / 2], rot: [0, -s * 90, 0] });
  for (const x of [-0.5, 0.35]) {
    const seat = M.cloth(0x7a3a24, { wear: 0.5 });
    m.box(0.52, 0.12, 0.42, seat, { at: [x, by + 0.4, 0.28], bevel: 0.04 }).box(0.5, 0.62, 0.1, seat, { at: [x, by + 0.5, 0.1], rot: [-5, 0, 0], bevel: 0.04 }).box(0.3, 0.18, 0.09, seat, { at: [x, by + 1.14, 0.08], bevel: 0.035 });
    m.box(0.5, 0.36, 0.3, dark, { at: [x, by + 0.02, 0.22] });
    for (const s of [-1, 1]) m.box(0.045, 0.62, 0.006, M.cloth(0x23272a), { at: [x + s * 0.12, by + 0.52, 0.165], rot: [-5, 0, s * 7], bevel: 0 });
    m.box(0.06, 0.06, 0.02, brass(), { at: [x, by + 0.56, 0.2] });
  }
  m.print(ink('shuttle-card', 200, 130, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#cfd2c4', 0.3);
    text(g, 'In an emergency', 12, 28, 21, '#7a2f1c', { maxW: w - 24 });
    lines(g, '1. Sit.\n2. Strap in.\n3. Hold hands if you like.', 12, 54, w - 20, 17, '#26211a', { leading: 1.35 });
    text(g, 'Window seat: Pim', 12, 122, 15, '#23384e', { font: FONT.hand });
  }), 0.42, 0.27, { at: [0.93, by + 1.3, 0.034] });
  m.box(0.7, 0.05, 0.12, M.glow(0xffe0b0, 2.2), { at: [0, by + 2.03, 0.3] });
  m.light([0, cy + 0.5, zh * 0.6], 0xffdba6, 2, 6);
  m.light([0, cy, zh + 1.2], 0xffdba6, 1.1, 5, [0, -0.3, 1]);
  m.solid(len, top, out - 0.1).solid(len * 0.96, 1.6, 0.2, [0, 1, out]);
});

/** Nose of a shuttle that has come in through the wall, pointing to +Z: 4.6 m long, 3.6 m high, cockpit glass, landing lamps */
export const shuttleNose = prop((m, name: string = 'Swallow', lit: boolean = true) => {
  const skin = M.paint(HULL, { wear: 0.4, rough: 0.42 });
  const dark = M.paint(0x3a4044, { wear: 0.5 });
  const L = 4.6;
  const sectionAt = (t: number): { w: number; h: number; y: number } => {
    const k = Math.pow(Math.max(0, 1 - Math.pow(t, 2.5)), 0.56);
    return { w: 1.75 * k + 0.02, h: 1.55 * k + 0.02, y: 2.05 - 0.55 * t * t };
  };
  const at = (u: number, t: number, off = 0): V3 => {
    const a = u * Math.PI * 2;
    const s = sectionAt(t);
    const c = Math.cos(a);
    const q = Math.sin(a);
    const f = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), 0.82);
    return [f(c) * (s.w + off), s.y + f(q) * (q < 0 ? s.h * 0.82 : s.h) + q * off, t * L];
  };
  m.surface(40, 26, (u, v) => at(1 - u, Math.sin((v * Math.PI) / 2)), skin, { closeU: true, size: [10, 6] });
  // Seams and the stripe of the ship
  for (const t of [0.02, 0.3, 0.56, 0.8]) m.tube(Array.from({ length: 24 }, (_, i) => at(i / 24, t, 0.002)), 0.012, dark, { closed: true, segments: 44, sides: 4 });
  for (const s of [0, 1]) {
    const u0 = s === 0 ? -0.045 : 0.545;
    m.surface(2, 16, (u, v) => at(u0 + (s === 0 ? 1 - u : 1 - u) * 0.055 - (s === 1 ? 0.055 : 0), 0.01 + v * 0.86, 0.006), M.paint(0x7a3a24, { wear: 0.45 }));
  }
  // Cockpit: five panes set into a dark brow
  const pane = (u0: number, u1: number, t0: number, t1: number, off: number, mat: Matter): void => void m.surface(5, 5, (u, v) => at(u1 + (u0 - u1) * u, t0 + (t1 - t0) * v, off), mat);
  pane(0.075, 0.425, 0.5, 0.82, 0.008, dark);
  const g = lit ? M.glow(0x6f8c92, 0.35) : M.glass(0x1c2a30, 0.95);
  for (let i = 0; i < 5; i++) pane(0.092 + i * 0.0645, 0.146 + i * 0.0645, 0.55 - (i === 2 ? 0.02 : 0), 0.79 - Math.abs(i - 2) * 0.035, 0.018, g);
  // Landing lamps, chin thrusters, pitot
  for (const s of [-1, 1]) {
    m.lathe([[0.1, 0], [0.17, 0], [0.18, 0.06], [0.14, 0.1]], dark, { at: [s * 0.72, 1.12, 3.72], rot: [82, s * 22, 0], sides: 20 });
    m.cyl(0.14, 0.05, lit ? M.glow(0xffe9c8, 3) : M.glass(0x7d7a6c, 0.9), { at: [s * 0.72, 1.125, 3.74], rot: [82, s * 22, 0], sides: 18 });
    if (lit) m.light([s * 0.8, 1.1, 4.2], 0xffe9c8, 1.8, 8, [s * 0.2, -0.3, 1]);
    for (const y of [2.42, 2.7]) m.lathe([[0.03, 0], [0.075, 0.09], [0.066, 0.09]], M.steel(0x4d5254, { wear: 0.8 }), { at: [s * 1.27, y - 0.3, 3.05], rot: [90, s * 74, 0], sides: 14 });
    m.print(stencil([[name, 110], ['Tender 2 of 6', 34]], 520, 190, '#33383a', { worn: 0.25, font: FONT.serif }), 1.35, 0.49, { at: [s * 1.752, 2.4, 0.95], rot: [0, s * 90, 0] });
  }
  sweep(m, [[0.18, 1.25, 4.42], [0.18, 1.2, 4.8], [0.18, 1.2, 5.1]], [0.03, 0.02, 0.008], M.steel(0x8b9092), { sides: 7 });
  // Collar round the hole it came through
  m.surface(40, 1, (u, v) => { const p = at(u, 0, 0.02 + v * 0.34); return [p[0], p[1], 0.05 + 0.09 * (1 - v)]; }, M.rubber(0x1b1c1d, { wear: 0.6 }), { closeU: true, leaf: true });
  m.tube(Array.from({ length: 24 }, (_, i) => { const p = at(i / 24, 0, 0.36); return [p[0], p[1], 0.06] as V3; }), 0.07, M.paint(TINT.hazard, { wear: 0.7 }), { closed: true, segments: 44, sides: 8 });
  // Cradle it rests on
  for (const z of [0.9, 2.5]) {
    const s = sectionAt(z / L);
    const low = s.y - s.h * 0.82;
    for (const x of [-1, 1]) strut(m, [x * 1.05, 0, z], [x * 0.75, low + 0.22, z], 0.13, M.paint(TINT.hazard, { wear: 0.7 }));
    m.box(2.4, 0.12, 0.3, M.paint(TINT.iron, { wear: 0.7 }), { at: [0, 0, z] }).box(1.4, 0.14, 0.26, M.rubber(0x1b1c1d), { at: [0, low - 0.06, z] });
  }
  m.solid(3.3, 3.5, 2.6, [0, 0, 1.3]).solid(2.5, 2.8, 1.3, [0, 0.2, 3.2]).solid(1.3, 1.6, 0.8, [0, 0.6, 4.2]);
});

/** Gangway up to a hatch: runs from the deck at +Z up to `rise` at z = 0, 1.1 m wide, with canvas on the rails */
export const gangway = prop((m, len: number = 2.4, rise: number = 0.6, words: string = 'Mind the gap. It is quite a gap.') => {
  const a = Math.atan2(rise, len);
  const deg = (a * 180) / Math.PI;
  const w = 1.1;
  const l = Math.hypot(len, rise);
  const skin = M.paint(HULL, { wear: 0.6 });
  const at = (t: number, up: number): [number, number] => [rise * (1 - t) + up, len * t];
  for (const s of [-1, 1]) {
    const [y0, z0] = at(0, -0.07);
    const [y1, z1] = at(1, -0.0);
    strut(m, [s * (w / 2 - 0.03), y0, z0], [s * (w / 2 - 0.03), y1 + 0.02, z1], 0.05, skin, 0.13);
    m.add(new (m.constructor as new () => Model)().cyl(0.07, 0.05, M.rubber(0x1b1c1d), { rot: AXIS.x, sides: 14 }), { at: [s * w / 2 + (s > 0 ? 0 : -0.05), 0.07, len - 0.05] });
    const posts = Math.max(2, Math.round(l / 1.1)) + 1;
    for (let i = 0; i < posts; i++) {
      const [y, z] = at(i / (posts - 1), 0);
      m.box(0.03, 0.98, 0.03, brass(), { at: [s * (w / 2 - 0.02), y, z], bevel: 0.004 }).ball(0.027, brass(), { at: [s * (w / 2 - 0.02), y + 1.0, z], sides: 8 });
    }
    m.tube([[s * (w / 2 - 0.02), rise + 0.95, 0], [s * (w / 2 - 0.02), rise * 0.5 + 0.91, len / 2], [s * (w / 2 - 0.02), 0.95, len]], 0.019, M.cloth(0x7a3a24), { sides: 7 });
    // Canvas laced to the posts
    m.surface(12, 5, (u, v) => {
      const [y, z] = at(u, 0.16 + v * 0.66 - 0.02 * Math.sin(u * Math.PI * (posts - 1)) ** 2 * (v > 0.5 ? 1 : -1));
      return [s * (w / 2 + 0.004) + 0.008 * Math.sin(u * 14 + v * 3), y, z];
    }, M.cloth(0x3b4a56, { wear: 0.4 }), { leaf: true, size: [l * 2, 1.4] });
    const [py, pz] = at(0.5, 0.49);
    m.print(stencil([['Swallow', 80], [words, 24]], 460, 130, '#d3cbb2', { align: 'center', worn: 0.2, font: FONT.serif }), 1.35, 0.38, { at: [s * (w / 2 + 0.02), py, pz], rot: [0, s * 90, s > 0 ? deg : -deg] });
  }
  m.box(w - 0.04, 0.03, l, M.steel(0x5f6466, { wear: 0.8 }), { at: [0, rise / 2, len / 2], rot: [deg, 0, 0], mid: true });
  const n = Math.round(l / 0.3);
  for (let i = 0; i < n; i++) {
    const [y, z] = at((i + 0.5) / n, 0.024);
    m.box(w - 0.16, 0.022, 0.035, M.wood(0x64503a, { wear: 0.9 }), { at: [0, y, z], rot: [deg, 0, 0], mid: true, bevel: 0.004 });
  }
  // A mat, because somebody cared
  m.box(0.8, 0.014, 0.5, M.cloth(0x5a452e, { rough: 1 }), { at: [0, 0, len + 0.36] });
  m.solid(w + 0.08, rise + 1.05, len, [0, 0, len / 2]);
});

/** Paper bunting with letters, `len` metres along X, hung at y = 0 and sagging; it still says what it was hung up for */
export const bunting = prop((m, len: number, words: string = 'Welcome aboard', sag: number = 0.35) => {
  const letters = [...words];
  const n = Math.max(letters.length, Math.round(len / 0.26));
  const start = Math.floor((n - letters.length) / 2);
  const line = (t: number): V3 => [(t - 0.5) * len, -sag * (1 - Math.pow(2 * t - 1, 2)), 0];
  m.tube(Array.from({ length: 13 }, (_, i) => line(i / 12)), 0.004, M.cloth(0xb3a988), { sides: 4, segments: 26 });
  const tone = [0x7a3a24, 0x9c8f6c, 0x35586a, 0x8a6a24, 0x4a5f46];
  const r = dice(words.length + n);
  for (let i = 0; i < n; i++) {
    const [x, y] = line((i + 0.5) / n);
    const w = (len / n) * 0.88;
    const c = letters[i - start];
    if (c === ' ') continue;
    const loose = r() > 0.93 ? 34 : (r() - 0.5) * 9;
    const flag = new (m.constructor as new () => Model)();
    flag.surface(2, 4, (u, v) => [(u - 0.5) * w * (1 - v * 0.86), -v * w * 1.35, 0.012 * Math.sin(v * 3 + i)], M.paper(tone[i % 5], { wear: 0.4 }), { leaf: true, sway: (_, v) => v * 0.5 });
    if (c) flag.print(ink(`bunting-${c}`, 64, 64, (g) => text(g, c, 32, 52, 56, '#e2d9bd', { align: 'center', font: FONT.serif })), w * 0.56, w * 0.56, { at: [0, -w * 0.38, 0.016] });
    m.add(flag, { at: [x, y, 0], rot: [0, 0, loose] });
  }
});

export const samples = (): Samples => ({
  'dock door closed': dockDoor(),
  'dock door half': dockDoor(3.4, 3.4, 'half', '2', 0x6a4a34),
  'dock door dented': dockDoor(3.4, 3.4, 'dented', '3', 0x4c5a66),
  'dock leveller': dockLeveller(),
  'hose reel': hoseReel(),
  'loading lamp': loadingLamp(),
  'tripod lamp': tripodLamp(),
  'foreman booth': foremanBooth(),
  'foreman booth raised': foremanBooth(2.6),
  'clocking in': clockingIn(),
  'notice board dock': noticeBoard(0),
  'notice board foundry': noticeBoard(1),
  'notice board anywhere': noticeBoard(2),
  'key cabinet': keyCabinet(),
  'fire point': firePoint(),
  'shuttle side': shuttleSide(),
  'shuttle side shut': shuttleSide(6, false),
  'shuttle nose': shuttleNose(),
  gangway: gangway(),
  bunting: bunting(4.6),
  'deck marks': { width: 4, build: (s) => void s.lay(bayNumber('2'), -1, 0, 1.6).lay(keepClear(), 1.1, 0, 2.2) },
});
