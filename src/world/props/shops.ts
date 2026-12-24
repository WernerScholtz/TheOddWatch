import { M, TINT, type Matter } from '../stage/matter';
import { type Model, type V3, prop, roundRect } from '../stage/model';
import { paper, text } from '../stage/prints';
import { glass, plateStack } from './homeKitchen';
import type { Samples } from './library';
import { FACE, type V2, dice, drawn, hoop, loft } from './streetKit';

/** Shop and station fittings: counters, chairs, machines, the tram, the cinema, the bandstand, market stalls */

const CHROME = M.polished(0xb4b8b8, { rough: 0.2, metal: 0.75 });
const BRASS = M.polished(TINT.brass, { rough: 0.3 });
const IRON = M.paint(0x24292c, { wear: 0.6 });
const WARM = 0xffc27a;

/** Sign with words on a coloured ground, for boards and blinds */
export const signPrint = (words: string, w: number, h: number, ground: string, ink: string, face: keyof typeof FACE = 'geo', line = '') =>
  drawn(`shop-sign-${words}-${line}-${w}x${h}-${ground}`, w, h, (g, pw, ph, rnd) => {
    g.fillStyle = ground;
    g.fillRect(0, 0, pw, ph);
    g.strokeStyle = ink;
    g.globalAlpha = 0.7;
    g.lineWidth = Math.max(2, ph * 0.02);
    g.strokeRect(ph * 0.08, ph * 0.08, pw - ph * 0.16, ph * 0.84);
    g.globalAlpha = 1;
    text(g, words, pw / 2, line ? ph * 0.56 : ph * 0.68, line ? ph * 0.46 : ph * 0.52, ink, { font: FACE[face], align: 'center', maxW: pw * 0.88 });
    if (line) text(g, line, pw / 2, ph * 0.82, ph * 0.17, ink, { font: FACE.geo, align: 'center', maxW: pw * 0.84 });
    g.globalAlpha = 0.1;
    g.fillStyle = '#000';
    for (let i = 0; i < 40; i++) g.fillRect(rnd() * pw, rnd() * ph, rnd() * 14, 1.5);
    g.globalAlpha = 1;
  });

/** Painted name board over a shop, `w` metres wide and 0.62 high, with a cornice and two little lamps. Back at z = 0. */
export const shopBoard = prop((m, words: string, w: number = 4, ground: number = 0x2a443e, ink: string = '#d8c48c', line: string = '', face: keyof typeof FACE = 'didot') => {
  const mat = M.paint(ground, { metal: 0, rough: 0.5 });
  const css = `#${ground.toString(16).padStart(6, '0')}`;
  m.box(w, 0.62, 0.1, mat, { at: [0, 0, 0.05], bevel: 0.015 });
  m.box(w + 0.16, 0.07, 0.2, mat, { at: [0, 0.62, 0.1], bevel: 0.015 }).box(w + 0.06, 0.05, 0.13, mat, { at: [0, -0.05, 0.065], bevel: 0.012 });
  m.print(signPrint(words, Math.round(Math.min(1000, w * 170)), 105, css, ink, face, line), w - 0.08, 0.56, { at: [0, 0.31, 0.102] });
  for (const x of w > 2.6 ? [-w * 0.3, w * 0.3] : [0]) {
    m.tube([[x, 0.68, 0.16], [x, 0.86, 0.26], [x, 0.84, 0.42]], 0.012, BRASS, { sides: 7, corner: 0.05 });
    m.lathe([[0.03, 0.06], [0.05, 0.03], [0.09, 0]], IRON, { at: [x, 0.78, 0.44], sides: 14 }).ball(0.034, M.glow(WARM, 2.2), { at: [x, 0.79, 0.44], sides: 8 });
    m.light([x, 0.7, 0.46], WARM, 0.8, 3.2, [0, -1, -0.4]);
  }
});

/** Shop counter `w` metres long, front to +Z. `glazed` has a display case on top of the panels, with `load` in it. */
export const shopCounter = prop((m, w: number = 2.4, color: number = 0x3f5a50, glazed: boolean = true, load: 'bread' | 'cakes' | 'none' = 'none', seed: number = 1) => {
  const body = M.paint(color, { metal: 0, rough: 0.5 });
  const top = M.wood(0x6a4526, { rough: 0.35 });
  const h = glazed ? 0.7 : 0.95;
  m.box(w, h - 0.08, 0.56, body, { at: [0, 0.08, 0], bevel: 0.01 }).box(w - 0.06, 0.08, 0.48, IRON, { at: [0, 0, -0.02] });
  const n = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i < n; i++) m.box(w / n - 0.1, h - 0.3, 0.02, body, { at: [-w / 2 + ((i + 0.5) * w) / n, 0.18, 0.285], bevel: 0.008 });
  m.box(w + 0.06, 0.04, 0.66, top, { at: [0, h, 0], bevel: 0.012 });
  if (!glazed) return void m.solid(w, 1, 0.6);
  const y = h + 0.04;
  for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) m.box(0.025, 0.46, 0.5, BRASS, { at: [x, y, 0] });
  m.box(w, 0.46, 0.012, M.glass(0xb8ccd0, 0.12), { at: [0, y, 0.24], bevel: 0 }).box(w, 0.012, 0.5, M.glass(0xb8ccd0, 0.2), { at: [0, y + 0.46, 0], bevel: 0 });
  m.box(w - 0.06, 0.012, 0.36, M.glass(0xb8ccd0, 0.25), { at: [0, y + 0.23, -0.04], bevel: 0 });
  m.box(w - 0.08, 0.02, 0.03, M.glow(0xffe2b0, 1.6), { at: [0, y + 0.42, 0.2], bevel: 0.004 }).light([0, y + 0.5, 0.3], 0xffdcaa, 0.8, 3);
  if (load !== 'none') {
    const r = dice(seed);
    for (const [sy, d] of [[y + 0.005, 0.32], [y + 0.245, 0.24]] as const) {
      for (let x = -w / 2 + 0.2; x < w / 2 - 0.15; x += 0.26) {
        m.cyl(0.11, 0.012, M.ceramic(0xb8b4a4), { at: [x, sy, 0], sides: 14 });
        if (load === 'bread') m.add(loaf(Math.floor(r() * 4)), { at: [x, sy + 0.012, 0], rot: [0, r() * 60 - 30, 0] });
        else m.add(cake(Math.floor(r() * 5)), { at: [x, sy + 0.012, 0], rot: [0, r() * 200, 0] });
        void d;
      }
    }
  }
  m.solid(w, 1.18, 0.6);
});

/** One loaf. `kind`: 0 tin loaf, 1 round, 2 long, 3 plait. All of it varnished: Patch did not want the shelves to look sad. */
export const loaf = prop((m, kind: number = 0) => {
  const crust = M.gloss([0x8a5526, 0x7a451e, 0x9a6a34, 0x84501f][kind % 4], { rough: 0.45 });
  if (kind === 0) loft(m, [{ at: [-0.13, 0.05, 0], r: [0.04, 0.04] }, { at: [-0.11, 0.06, 0], r: [0.06, 0.06] }, { at: [0.11, 0.06, 0], r: [0.06, 0.065] }, { at: [0.13, 0.05, 0], r: [0.04, 0.04] }], crust, { side: [0, 0, 1], square: 3, sides: 12 });
  else if (kind === 1) {
    m.lathe([[0, 0], [0.09, 0.005], [0.115, 0.04], [0.09, 0.085], [0.03, 0.1], [0, 0.1]], crust, { sides: 16 });
    for (const a of [0, 60, 120]) m.box(0.15, 0.006, 0.012, M.soil(0xc0a070), { at: [0, 0.094, 0], rot: [0, a, 0], bevel: 0 });
  } else if (kind === 2) {
    loft(m, [{ at: [-0.24, 0.02, 0], r: 0.008 }, { at: [-0.18, 0.03, 0], r: 0.03 }, { at: [0.18, 0.03, 0], r: 0.03 }, { at: [0.24, 0.02, 0], r: 0.008 }], crust, { side: [0, 0, 1], sides: 10 });
    for (let i = -2; i < 3; i++) m.box(0.05, 0.004, 0.01, M.soil(0xc0a070), { at: [i * 0.07, 0.058, 0], rot: [0, 50, 0], bevel: 0 });
  } else for (let i = 0; i < 6; i++) m.ball(0.045, crust, { at: [(i - 2.5) * 0.045, 0.04, i % 2 ? 0.022 : -0.022], sides: 9 });
});

/** One cake. `kind` 0..4: sponge with cherries, chocolate, slice of layer cake, jelly, buns */
export const cake = prop((m, kind: number = 0) => {
  if (kind === 0 || kind === 1) {
    const c = kind ? 0x3a2016 : 0xc4a070;
    m.cyl(0.085, 0.075, M.gloss(c, { rough: 0.5 }), { sides: 20, bevel: 0.012 }).cyl(0.087, 0.016, M.gloss(kind ? 0x54301e : 0xc8b8a0), { at: [0, 0.066, 0], sides: 20, bevel: 0.006 });
    for (let i = 0; i < 6; i++) m.ball(0.013, M.gloss(kind ? 0xc8b8a0 : 0x8c1f22), { at: [Math.cos(i * 1.047) * 0.058, 0.09, Math.sin(i * 1.047) * 0.058], sides: 8 });
  } else if (kind === 2) {
    for (let i = 0; i < 4; i++) m.plate([[0, -0.06], [0.14, -0.045], [0.14, 0.045], [0, 0.06]], 0.022, M.gloss(i % 2 ? 0xb8a890 : 0x8a4a3a, { rough: 0.6 }), { at: [-0.07, 0.012 + i * 0.022, 0], rot: [-90, 0, 0] });
  } else if (kind === 3) m.lathe([[0.075, 0], [0.07, 0.03], [0.05, 0.07], [0.03, 0.085], [0, 0.088]], M.gloss(0x7a2a24, { rough: 0.08, opacity: 1 }), { sides: 14, crease: 60 });
  else for (let i = 0; i < 4; i++) m.lathe([[0.03, 0], [0.042, 0.02], [0.034, 0.045], [0, 0.056]], M.gloss(0xa06a30, { rough: 0.4 }), { at: [(i % 2) * 0.08 - 0.04, 0, Math.floor(i / 2) * 0.08 - 0.04], sides: 12 });
});

/** Mechanical till with flags in the window: "No sale" */
export const till = prop((m, color: number = 0x5a2a20) => {
  const c = M.paint(color, { rough: 0.35, metal: 0.3 });
  m.box(0.42, 0.12, 0.4, c, { bevel: 0.015 }).box(0.3, 0.07, 0.01, BRASS, { at: [0, 0.03, 0.202] });
  loft(m, [{ at: [-0.2, 0.22, -0.04], r: [0.13, 0.1] }, { at: [0.2, 0.22, -0.04], r: [0.13, 0.1] }], c, { side: [0, 0, 1], square: 3, sides: 14, steps: 3 });
  for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) m.cyl(0.011, 0.016, M.ceramic(k === 5 ? 0x8c2f26 : 0xc4beac), { at: [-0.13 + k * 0.052, 0.18 + r * 0.032, 0.115 - r * 0.026], rot: [40, 0, 0], sides: 8 });
  m.box(0.34, 0.1, 0.1, c, { at: [0, 0.31, -0.08], bevel: 0.014 });
  m.print(signPrint('No sale', 200, 60, '#d8d0b4', '#2a2420', 'slab'), 0.28, 0.074, { at: [0, 0.362, -0.028], glow: 0.35 });
  m.tube([[0.22, 0.2, 0], [0.27, 0.2, 0], [0.27, 0.32, 0.05]], 0.009, CHROME, { sides: 7 }).ball(0.02, M.wood(0x3a2416), { at: [0.27, 0.33, 0.055], sides: 9 });
});

/** Barber's chair of the good old kind: porcelain, red leather, a foot rest, a lever */
export const barberChair = prop((m, color: number = 0x6a221e, turned: number = 0) => {
  const enamel = M.ceramic(0xb8b6aa, { wear: 0.4 });
  const hide = M.leather(color, { rough: 0.4, wear: 0.5 });
  m.lathe([[0.32, 0], [0.32, 0.03], [0.12, 0.07], [0.07, 0.12], [0.065, 0.36], [0.12, 0.4]], enamel, { sides: 24 });
  const c = roundRect(0.58, 0.14, 0.05);
  m.plate(c, 0.54, hide, { at: [0, 0.52, -0.26], rot: [0, turned, 0], bevel: 0.03 });
  m.box(0.56, 0.74, 0.12, hide, { at: [0, 0.6, -0.27], rot: [-12, 0, 0], bevel: 0.045 });
  for (let i = 0; i < 3; i++) m.box(0.5, 0.012, 0.01, M.leather(0x3a1210), { at: [0, 0.76 + i * 0.16, -0.225 - i * 0.034], rot: [-12, 0, 0], bevel: 0.003 });
  m.box(0.28, 0.16, 0.09, hide, { at: [0, 1.4, -0.44], rot: [-12, 0, 0], bevel: 0.035 }).tube([[0, 1.3, -0.44], [0, 1.44, -0.46]], 0.014, CHROME);
  for (const s of [-1, 1]) {
    m.tube([[s * 0.3, 0.5, 0.2], [s * 0.34, 0.74, 0.18], [s * 0.34, 0.76, -0.2], [s * 0.3, 0.56, -0.26]], 0.02, enamel, { corner: 0.05, sides: 9 });
    m.box(0.09, 0.04, 0.34, hide, { at: [s * 0.34, 0.765, 0], bevel: 0.018 });
    m.tube([[s * 0.17, 0.46, 0.24], [s * 0.17, 0.2, 0.52]], 0.013, CHROME);
  }
  m.box(0.42, 0.025, 0.24, CHROME, { at: [0, 0.17, 0.55], rot: [24, 0, 0], bevel: 0.008 }).tube([[0.1, 0.34, 0.05], [0.42, 0.3, 0.1]], 0.012, CHROME).ball(0.022, M.gloss(0x141414), { at: [0.42, 0.3, 0.1], sides: 8 });
  m.solid(0.7, 0.62, 0.7).solid(0.6, 1.3, 0.2, [0, 0, -0.32]);
});

/** Turning pole for the barber's wall: put the inner part with `barberPoleCore` as an actor if you want it to turn */
export const barberPole = prop((m, lit: boolean = true) => {
  for (const y of [0, 0.86]) m.lathe([[0.05, 0], [0.1, 0.03], [0.1, 0.1], [0.075, 0.13]], CHROME, { at: [0, y, 0.18], rot: y ? [180, 0, 0] : [0, 0, 0], sides: 16 });
  m.ball(0.075, CHROME, { at: [0, 0.94, 0.18], sides: 14 }).box(0.06, 0.04, 0.18, CHROME, { at: [0, 0.04, 0.09] }).box(0.06, 0.04, 0.18, CHROME, { at: [0, 0.8, 0.09] });
  const wrap = drawn('barber-pole', 128, 256, (g, w, h) => {
    g.fillStyle = '#d8d2c0';
    g.fillRect(0, 0, w, h);
    for (let i = -2; i < 6; i++) {
      for (const [c, o] of [['#8c2a22', 0], ['#2c4a6a', 0.5]] as const) {
        g.fillStyle = c;
        g.beginPath();
        const y = (i + o) * 64;
        g.moveTo(0, y);
        g.lineTo(w, y - 64);
        g.lineTo(w, y - 46);
        g.lineTo(0, y + 18);
        g.fill();
      }
    }
  });
  for (let i = 0; i < 3; i++) m.print(wrap, 0.135, 0.68, { at: [Math.sin((i - 1) * 1.05) * 0.068, 0.45, 0.18 + Math.cos((i - 1) * 1.05) * 0.068], rot: [0, (i - 1) * 60, 0], glow: lit ? 0.7 : 0, bend: 0.018 });
  if (lit) m.light([0, 0.45, 0.36], 0xffe6cc, 0.7, 2.6);
});

/** Diner booth: two padded benches with a table between them, along X. 1.9 x 1.15 x 1.3 m, open side to +Z. */
export const dinerBooth = prop((m, color: number = 0x7a2a24, laid: boolean = true) => {
  const hide = M.leather(color, { rough: 0.35, wear: 0.45 });
  const cream = M.leather(0xa89c80, { rough: 0.4 });
  for (const s of [-1, 1]) {
    m.box(0.12, 1.12, 1.24, M.wood(0x4a2e1a), { at: [s * 0.92, 0, 0], bevel: 0.02 });
    m.box(0.46, 0.34, 1.2, M.paint(0x3a4448, { metal: 0 }), { at: [s * 0.64, 0, 0] });
    m.box(0.48, 0.13, 1.2, hide, { at: [s * 0.63, 0.34, 0], bevel: 0.05 });
    for (let i = 0; i < 5; i++) m.box(0.1, 0.56, 0.228, i % 2 ? cream : hide, { at: [s * 0.82, 0.5, -0.48 + i * 0.24], rot: [0, 0, -s * 6], bevel: 0.045 });
  }
  m.box(0.66, 0.035, 1.16, M.gloss(0xa8a494), { at: [0, 0.73, 0], bevel: 0.01 }).box(0.675, 0.03, 1.175, CHROME, { at: [0, 0.732, 0], bevel: 0.008 });
  m.lathe([[0.2, 0], [0.2, 0.02], [0.04, 0.06], [0.035, 0.7], [0.1, 0.73]], CHROME, { sides: 14 });
  if (laid) {
    m.lathe([[0.03, 0], [0.036, 0.1], [0.012, 0.15], [0.012, 0.18]], M.gloss(0x8c2018), { at: [-0.1, 0.766, -0.46], sides: 10 }).lathe([[0.03, 0], [0.036, 0.1], [0.012, 0.15], [0.012, 0.18]], M.gloss(0xb08a24), { at: [-0.02, 0.766, -0.47], sides: 10 });
    m.box(0.09, 0.12, 0.07, CHROME, { at: [0.12, 0.766, -0.46], bevel: 0.01 }).box(0.075, 0.11, 0.05, M.paper(0xc4bea8), { at: [0.12, 0.79, -0.46] });
    m.add(plateStack(1), { at: [-0.14, 0.766, 0.1] }).add(glass('tumbler'), { at: [0.12, 0.766, 0.18] });
  }
  m.solid(0.6, 1.1, 1.24, [0.72, 0, 0]).solid(0.6, 1.1, 1.24, [-0.72, 0, 0]).solid(0.6, 0.78, 1.1);
});

/** Chromed stool on a column, for bars and counters: seat at 0.74 m */
export const barStool = prop((m, color: number = 0x7a2a24) => {
  m.lathe([[0.2, 0], [0.2, 0.02], [0.05, 0.05], [0.03, 0.1], [0.03, 0.62], [0.12, 0.66]], CHROME, { sides: 16 });
  hoop(m, 0.17, 0.01, CHROME, { at: [0, 0.24, 0] });
  m.cyl(0.19, 0.09, M.leather(color, { rough: 0.35 }), { at: [0, 0.65, 0], sides: 20, bevel: 0.035 }).cyl(0.195, 0.03, CHROME, { at: [0, 0.66, 0], sides: 20 });
  m.solid(0.34, 0.74, 0.34);
});

/** Bar counter with a chrome edge, ribbed front and foot rail, `w` metres; staff side at -Z */
export const barCounter = prop((m, w: number = 4, color: number = 0x3a5a5c) => {
  m.box(w, 0.98, 0.5, M.paint(color, { metal: 0.1, rough: 0.35 }), { at: [0, 0.06, -0.04], bevel: 0.01 });
  for (let x = -w / 2 + 0.1; x < w / 2; x += 0.16) m.tube([[x, 0.12, 0.22], [x, 0.98, 0.22]], 0.028, M.paint(color, { metal: 0.1, rough: 0.3 }), { sides: 6 });
  m.box(w + 0.1, 0.05, 0.72, M.gloss(0x9a9482, { rough: 0.18 }), { at: [0, 1.04, 0.02], bevel: 0.012 });
  for (const y of [1.045, 1.07]) m.box(w + 0.11, 0.012, 0.73, CHROME, { at: [0, y, 0.02], bevel: 0.004 });
  m.tube([[-w / 2, 0.18, 0.38], [w / 2, 0.18, 0.38]], 0.022, BRASS, { sides: 9 });
  for (let x = -w / 2 + 0.3; x <= w / 2 - 0.29; x += (w - 0.6) / Math.max(1, Math.round(w / 1.4))) m.tube([[x, 0.18, 0.38], [x, 0.24, 0.22]], 0.012, BRASS);
  m.solid(w, 1.09, 0.7);
});

/** Jukebox with bubbling tubes. It still has credit. */
export const jukebox = prop((m, on: boolean = true) => {
  const wood = M.wood(0x5a2a18, { rough: 0.3 });
  const arch = (w: number, h: number): V2[] => {
    const pts: V2[] = [[-w / 2, 0], [w / 2, 0], [w / 2, h - w / 2]];
    for (let i = 1; i < 14; i++) pts.push([Math.cos((i / 14) * Math.PI) * (w / 2), h - w / 2 + Math.sin((i / 14) * Math.PI) * (w / 2)]);
    pts.push([-w / 2, h - w / 2]);
    return pts;
  };
  m.plate(arch(0.94, 1.52), 0.58, wood, { bevel: 0.03 });
  const tubeAt = (r: number, c: number, y1: number): void => {
    const pts: V3[] = [[-r, 0.22, 0.6]];
    for (let i = 0; i <= 12; i++) pts.push([-Math.cos((i / 12) * Math.PI) * r, y1 + Math.sin((i / 12) * Math.PI) * r, 0.6]);
    pts.push([r, 0.22, 0.6]);
    m.tube(pts, 0.034, on ? M.glow(c, 1.5, 'pulse') : M.glass(c, 0.5), { sides: 9, segments: 40 });
  };
  tubeAt(0.4, 0xff9a3a, 1.05);
  tubeAt(0.325, 0xd84a6a, 1.05);
  m.plate(arch(0.54, 0.62), 0.02, M.gloss(0x17100c), { at: [0, 0.76, 0.58] });
  for (let i = 0; i < 3; i++) m.lathe([[0.02, 0], [0.15, 0], [0.15, 0.004], [0.02, 0.004]], M.gloss(0x0f0f10), { at: [0, 0.9 + i * 0.05, 0.54 + i * 0.016], rot: [70, 0, 0], sides: 24 });
  m.plate(arch(0.56, 0.64), 0.008, M.glass(0xc0d0d0, 0.12), { at: [0, 0.75, 0.62] });
  m.box(0.6, 0.12, 0.08, CHROME, { at: [0, 0.6, 0.6], rot: [-20, 0, 0], bevel: 0.015 });
  for (let i = 0; i < 12; i++) m.box(0.036, 0.03, 0.02, M.ceramic(i % 4 === 1 ? 0x8c2f26 : 0xc4beac), { at: [-0.24 + i * 0.044, 0.65, 0.63], rot: [-20, 0, 0], bevel: 0.005 });
  for (let i = -3; i < 4; i++) m.box(0.028, 0.32, 0.02, CHROME, { at: [i * 0.075, 0.2, 0.59], bevel: 0.006 });
  m.box(0.56, 0.32, 0.012, M.cloth(0x7a5a24), { at: [0, 0.2, 0.578] }).box(1, 0.1, 0.64, wood, { bevel: 0.02, at: [0, 0, 0.3] });
  if (on) m.light([0, 1, 0.9], 0xff9a5a, 1.5, 4.5);
  m.solid(0.96, 1.5, 0.62, [0, 0, 0.3]);
});

/** Popcorn cart with spoked wheels, half full and glowing */
export const popcornCart = prop((m) => {
  const red = M.paint(0x8a2a22, { metal: 0.1, rough: 0.4 });
  m.box(0.9, 0.62, 0.56, red, { at: [0, 0.42, 0], bevel: 0.02 });
  for (const s of [-1, 1]) {
    hoop(m, 0.3, 0.018, BRASS, { at: [s * 0.5, 0.3, 0.05], rot: [0, 0, 90], n: 24 });
    for (let i = 0; i < 6; i++) m.tube([[s * 0.5, 0.3 - Math.cos(i * 0.524) * 0.29, 0.05 - Math.sin(i * 0.524) * 0.29], [s * 0.5, 0.3 + Math.cos(i * 0.524) * 0.29, 0.05 + Math.sin(i * 0.524) * 0.29]], 0.008, BRASS, { sides: 5 });
    for (const z of [-0.26, 0.26]) m.box(0.03, 0.74, 0.03, BRASS, { at: [s * 0.42, 1.04, z] });
  }
  m.print(signPrint('Popcorn', 420, 150, '#7a221c', '#e0c070', 'script'), 0.76, 0.27, { at: [0, 0.76, 0.283] });
  m.box(0.86, 0.72, 0.5, M.glass(0xd8d8c8, 0.1), { at: [0, 1.05, 0], bevel: 0 });
  const r = dice(5);
  for (let i = 0; i < 90; i++) {
    const a = r() * 6.28;
    const q = Math.sqrt(r());
    m.ball(0.026, M.paper(r() > 0.3 ? 0xc8bc94 : 0xb89a5a), { at: [Math.cos(a) * q * 0.38, 1.07 + (1 - q) * 0.2 + r() * 0.03, Math.sin(a) * q * 0.2], sides: 5 });
  }
  m.lathe([[0.1, 0], [0.12, 0.05], [0.1, 0.12]], CHROME, { at: [0, 1.5, 0], sides: 14 });
  m.lathe([[0.56, 0], [0.5, 0.07], [0.3, 0.2], [0.05, 0.26], [0, 0.3]], red, { at: [0, 1.78, 0], sides: 8 });
  m.box(0.7, 0.03, 0.04, M.glow(0xffd890, 2), { at: [0, 1.74, 0.16] }).light([0, 1.5, 0.4], 0xffc878, 1.2, 3.6);
  m.tube([[-0.45, 0.95, -0.2], [-0.8, 1, -0.2], [-0.8, 1, 0.2], [-0.45, 0.95, 0.2]], 0.018, BRASS, { corner: 0.05 });
  m.solid(1.1, 1.9, 0.6);
});

/** Dressmaker's dummy on a stand; `coat` pins half a jacket on it */
export const dressDummy = prop((m, color: number = 0x8f8264, coat: number = -1) => {
  m.lathe([[0.18, 0], [0.16, 0.03], [0.03, 0.08], [0.018, 0.14], [0.018, 0.8]], M.wood(0x4a2e1a), { sides: 14 });
  const cloth = M.cloth(coat < 0 ? color : coat);
  loft(m, [{ at: [0, 0.78, 0], r: [0.15, 0.11] }, { at: [0, 0.9, 0], r: [0.165, 0.125] }, { at: [0, 1.06, 0], r: [0.12, 0.09] }, { at: [0, 1.26, 0.02], r: [0.165, 0.125] }, { at: [0, 1.4, 0], r: [0.17, 0.09] }, { at: [0, 1.47, 0], r: [0.06, 0.055] }, { at: [0, 1.54, 0], r: [0.05, 0.05] }], cloth, { side: [1, 0, 0], sides: 16 });
  m.lathe([[0.052, 0], [0.03, 0.03], [0.012, 0.06], [0.02, 0.08], [0, 0.1]], M.wood(0x4a2e1a), { at: [0, 1.53, 0], sides: 12 });
  if (coat >= 0) for (let i = 0; i < 9; i++) m.tube([[0.004, 0.86 + i * 0.06, 0.128 - Math.abs(i - 3) * 0.004], [0.03, 0.87 + i * 0.06, 0.13 - Math.abs(i - 3) * 0.004]], 0.0025, M.cloth(0xc8c2b0), { sides: 4 });
  m.solid(0.34, 1.5, 0.3);
});

/** Shelves behind a counter: `w` wide, 2.3 high, full of what the shop sells */
export const shopShelves = prop((m, w: number = 2.4, kind: 'bottles' | 'jars' | 'bread' | 'boxes' | 'mixed' = 'mixed', wood: number = 0x54371f, seed: number = 1) => {
  const t = M.wood(wood, { rough: 0.45 });
  const h = 2.3;
  m.box(w, h, 0.02, M.wood(wood, { rough: 0.7 }), { at: [0, 0, 0.01] });
  const cols = Math.max(1, Math.round(w / 1.1));
  for (let i = 0; i <= cols; i++) m.box(0.04, h, 0.34, t, { at: [-w / 2 + (i * w) / cols, 0, 0.17] });
  m.box(w + 0.1, 0.1, 0.4, t, { at: [0, h, 0.18], bevel: 0.02 });
  const r = dice(seed + 3);
  const tones = [0x7a3a2a, 0x3f5a5c, 0x8a7434, 0x54603c, 0x5a4a5e, 0x9a8c6a];
  for (let k = 0; k < 5; k++) {
    const y = 0.32 + k * 0.42;
    m.box(w, 0.025, 0.32, t, { at: [0, y - 0.025, 0.17] });
    for (let x = -w / 2 + 0.12; x < w / 2 - 0.1; ) {
      if (r() < 0.12) {
        x += 0.16;
        continue;
      }
      const what = kind === 'mixed' ? (['bottles', 'jars', 'boxes'] as const)[Math.floor(r() * 3)] : kind;
      // Behind glass and across a room: plain turned shapes will do
      if (what === 'bottles') {
        const q = 0.03 + r() * 0.012;
        const l = 0.24 + r() * 0.08;
        m.lathe([[q, 0], [q, l * 0.6], [0.012, l * 0.78], [0.013, l], [0, l]], M.gloss([0x2c4a34, 0x5a3014, 0x24384a, 0x7a6a2c][Math.floor(r() * 4)]), { at: [x, y, 0.16 + r() * 0.05], sides: 8 }).cyl(q * 1.03, l * 0.26, M.paper(0xa89c7c), { at: [x, y + l * 0.2, 0.18], sides: 8, bevel: 0, open: true });
      } else if (what === 'jars') {
        const q = 0.15 + Math.floor(r() * 3) * 0.03;
        m.lathe([[0.042, 0], [0.046, 0.01], [0.046, q * 0.8], [0.036, q * 0.9]], M.gloss([0x5a2a1c, 0x8a7a2c, 0x7a4a1c, 0xa59878, 0x5a6a3a][Math.floor(r() * 5)]), { at: [x, y, 0.18], sides: 9 }).cyl(0.042, 0.022, M.polished(0x8a7a4a, { rough: 0.4 }), { at: [x, y + q * 0.9, 0.18], sides: 9, bevel: 0 });
      }
      else if (what === 'bread') m.add(loaf(Math.floor(r() * 4)), { at: [x + 0.06, y, 0.17], rot: [0, r() * 40 - 20, 0] });
      else m.box(0.13 + r() * 0.05, 0.12 + r() * 0.2, 0.2, M.paper(tones[Math.floor(r() * 6)]), { at: [x + 0.04, y, 0.17], bevel: 0.004 });
      x += what === 'bread' ? 0.3 : what === 'boxes' ? 0.21 : 0.12;
    }
  }
  m.solid(w, h, 0.36, [0, 0, 0.18]);
});

/** Big espresso machine with an eagle on top, or what Oona thought an eagle looked like */
export const coffeeMachine = prop((m) => {
  m.box(0.74, 0.34, 0.42, CHROME, { at: [0, 0.1, 0], bevel: 0.05 }).box(0.8, 0.06, 0.5, M.paint(0x6a221e), { at: [0, 0.04, 0.02], bevel: 0.015 }).box(0.8, 0.05, 0.46, M.paint(0x6a221e), { at: [0, 0.44, 0], bevel: 0.015 });
  for (const x of [-0.2, 0.2]) {
    m.cyl(0.04, 0.06, CHROME, { at: [x, 0.22, 0.25], sides: 12 }).tube([[x, 0.23, 0.26], [x, 0.21, 0.42]], 0.013, M.gloss(0x17110e)).cyl(0.036, 0.05, M.ceramic(0xc4beac), { at: [x, 0.101, 0.26], sides: 12, r2: 0.045 });
  }
  m.cyl(0.05, 0.02, M.ceramic(0xc4beac), { at: [0, 0.32, 0.21], rot: [90, 0, 0], sides: 16 });
  for (let i = 0; i < 8; i++) m.cyl(0.04, 0.055, M.ceramic([0xc4beac, 0x8fa0a0][i % 2]), { at: [-0.3 + (i % 4) * 0.2, 0.49, i < 4 ? -0.1 : 0.08], r2: 0.046, sides: 10 });
  loft(m, [{ at: [0, 0.5, 0], r: 0.03 }, { at: [0, 0.58, 0.02], r: 0.045 }, { at: [0, 0.68, 0], r: 0.025 }, { at: [0, 0.72, 0.03], r: 0.02 }, { at: [0, 0.71, 0.07], r: 0.004 }], BRASS, { sides: 9 });
  for (const s of [-1, 1]) m.plate([[0, 0], [0.16, 0.1], [0.12, 0.02], [0.14, -0.03], [0.02, -0.05]].map(([x, y]) => [s * x, y] as V2), 0.012, BRASS, { at: [s * 0.02, 0.62, 0] });
});

// ------------------------------------------------------------------ the tram

/**
 * Tram number 12, 10 m long, 2.45 wide, 3.5 high, standing on its rails along X with its doors open to +Z and its
 * lights on. `dest` is on the blinds. Solid: nobody gets in without a ticket.
 */
export const tram = prop((m, dest: string = 'Main Street', color: number = 0x2f5a52, dead: boolean = false) => {
  const L = 10;
  const W = 2.4;
  const paint = M.paint(color, { rough: 0.35, metal: 0.3, wear: 0.4 });
  const cream = M.paint(0xa89f84, { rough: 0.4, metal: 0.1, wear: 0.4 });
  const wood = M.wood(0x6a4526, { rough: 0.4 });
  const lamp = dead ? M.glass(0x8a8a7a, 0.4) : M.glow(0xffdca0, 2.4);
  const y0 = 0.42;
  const y1 = 3.0;
  // Long sides: windows with round corners, doors cut right down on the open side
  const half = L / 2 - 0.55;
  const windows = [-3.9, -2.75, -1.6, 1.6, 2.75, 3.9];
  for (const side of [1, -1]) {
    const open = side === 1;
    const holes = [...windows, ...(open ? [] : [-0.45, 0.45])].map((x) => roundRect(open || Math.abs(x) > 1 ? 1 : 0.8, 0.95, 0.12).map(([a, b]): V2 => [a + x, b + 1.33 + 0.475]));
    if (open) {
      const door: V2[] = [[-0.95, 0.02], [0.95, 0.02], [0.95, 2.1], [0.85, 2.2], [-0.85, 2.2], [-0.95, 2.1]];
      holes.push(door);
    }
    m.plate([[-half, 0], [half, 0], [half, y1 - y0], [-half, y1 - y0]], 0.06, cream, { at: [0, y0, side > 0 ? W / 2 - 0.06 : -W / 2], holes, bevel: 0.006 });
    const strips: V2[] = open ? [[-half, -1.0], [1.0, half]] : [[-half, half]];
    for (const [a, b] of strips) {
      m.box(b - a, 0.86, 0.03, paint, { at: [(a + b) / 2, y0, (side * W) / 2], bevel: 0.008 });
      m.box(b - a, 0.035, 0.05, BRASS, { at: [(a + b) / 2, y0 + 0.86, (side * W) / 2], bevel: 0.01 });
    }
    m.print(signPrint('12', 128, 128, `#${color.toString(16).padStart(6, '0')}`, '#d8c48c', 'didot'), 0.5, 0.5, { at: [side * 3.2, y0 + 0.42, side * (W / 2 + 0.017)], rot: [0, side > 0 ? 0 : 180, 0] });
    for (const x of [...windows, ...(open ? [] : [-0.45, 0.45])]) m.box(1, 0.95, 0.01, M.glass(0xa8c0c0, 0.14), { at: [x, y0 + 1.33, side * (W / 2 - 0.03)], bevel: 0 });
    m.box(L - 0.8, 0.26, 0.05, M.paint(0x2c2f30, { wear: 0.8 }), { at: [0, y0 - 0.24, side * (W / 2 - 0.05)], bevel: 0.01 });
  }
  // Folding doors, pushed aside
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const x = s * (0.88 - k * 0.09);
    m.box(0.04, 2.05, 0.42, paint, { at: [x, y0 + 0.04, W / 2 - 0.22], rot: [0, s * (k ? 12 : -10), 0], bevel: 0.008 }).box(0.045, 0.9, 0.28, M.glass(0xa8c0c0, 0.25), { at: [x, y0 + 0.95, W / 2 - 0.22], rot: [0, s * (k ? 12 : -10), 0], bevel: 0 });
  }
  m.box(1.7, 0.06, 0.3, M.steel(0x7a8082, { wear: 0.8 }), { at: [0, 0.2, W / 2 + 0.05], bevel: 0.01 });
  // Rounded ends with three windows each
  for (const s of [-1, 1]) {
    const bow = (t: number, out = 0): V3 => {
      const a = (t - 0.5) * Math.PI;
      return [s * (half + Math.cos(a) * (0.55 + out)), 0, Math.sin(a) * (W / 2 + out) * (Math.abs(Math.sin(a)) > 0.98 ? 1 : 1)];
    };
    const wall = (h0: number, h1: number, mat: Matter, out = 0): void => {
      m.surface(16, 1, (u, v) => {
        const p = bow(s > 0 ? 1 - u : u, out);
        return [p[0], h0 + (h1 - h0) * v, p[2]];
      }, mat);
      m.surface(16, 1, (u, v) => {
        const p = bow(s > 0 ? u : 1 - u, out - 0.05);
        return [p[0], h0 + (h1 - h0) * v, p[2]];
      }, cream);
    };
    wall(y0, y0 + 0.86, paint, 0.012);
    wall(y0 + 0.86, y0 + 1.2, cream);
    wall(y0 + 2.2, y1, cream);
    m.surface(16, 1, (u, v) => {
      const p = bow(s > 0 ? 1 - u : u);
      return [p[0], y0 + 1.2 + v, p[2]];
    }, M.glass(0xa8c0c0, 0.16));
    for (const t of [0.04, 0.3, 0.7, 0.96]) {
      const p = bow(t, 0.005);
      m.box(0.07, 1.02, 0.07, cream, { at: [p[0], y0 + 1.19, p[2]], rot: [0, 0, 0], bevel: 0.012 });
    }
    const rail: V3[] = Array.from({ length: 13 }, (_, i) => {
      const p = bow(i / 12, 0.03);
      return [p[0], y0 + 0.88, p[2]];
    });
    m.tube(rail, 0.022, BRASS, { sides: 7 });
    m.tube(rail.map(([x, , z]): V3 => [x + s * 0.06, 0.32, z]), 0.05, M.paint(0x2c2f30, { wear: 0.9 }), { sides: 8 });
    // Lamp, blind, coupling
    m.lathe([[0.16, 0], [0.17, 0.08], [0.13, 0.12]], BRASS, { at: [s * (half + 0.55), y0 + 0.5, 0], rot: [0, 0, -s * 90], sides: 20 }).lathe([[0, 0.02], [0.12, 0]], dead ? M.glass(0xb0b0a0, 0.6) : M.glow(0xffe8c0, 3), { at: [s * (half + 0.66), y0 + 0.5, 0], rot: [0, 0, -s * 90], sides: 18 });
    if (!dead) m.light([s * (half + 1), y0 + 0.5, 0], 0xffe0b0, 2.2, 8, [s, -0.15, 0]);
    m.box(0.12, 0.3, 1.3, IRON, { at: [s * (half + 0.44), y1 - 0.36, 0], bevel: 0.02 });
    m.print(signPrint(dest, 420, 90, '#15120e', '#e8dcb0', 'geo'), 1.2, 0.25, { at: [s * (half + 0.505), y1 - 0.21, 0], rot: [0, s * 90, 0], glow: dead ? 0 : 1.1 });
    m.box(0.3, 0.12, 0.2, IRON, { at: [s * (half + 0.6), 0.22, 0] });
  }
  // Roof with a raised clerestory
  const roof = (w: number, base: number, rise: number, len: number, mat: Matter): void => {
    m.surface(12, 10, (u, v) => {
      const a = u * Math.PI;
      const x = (v - 0.5) * len;
      const e = Math.min(1, (len / 2 - Math.abs(x)) / 0.7);
      const k = Math.sqrt(Math.max(0, 1 - (1 - e) * (1 - e)));
      return [x, base + Math.sin(a) * rise * (0.3 + 0.7 * k), Math.cos(a) * (w / 2) * (0.55 + 0.45 * k)];
    }, mat);
  };
  roof(W + 0.16, y1 - 0.02, 0.26, L + 0.16, M.paint(0x6a6a60, { rough: 0.6, wear: 0.8 }));
  m.box(L - 2, 0.28, 1.1, cream, { at: [0, y1 + 0.14, 0], bevel: 0.03 });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) m.box(0.62, 0.16, 0.012, dead ? M.gloss(0x1a2020) : M.glow(0xffd49a, 0.7), { at: [-3.4 + i * 0.85, y1 + 0.2, s * 0.552], bevel: 0 });
  roof(1.3, y1 + 0.41, 0.1, L - 1.8, M.paint(0x6a6a60, { rough: 0.6, wear: 0.8 }));
  // Pantograph, folded
  for (const s of [-1, 1]) m.tube([[-0.9, y1 + 0.52, s * 0.3], [0.5, y1 + 0.72, s * 0.34], [-0.7, y1 + 0.94, s * 0.3]], 0.02, IRON, { corner: 0.03 });
  m.tube([[-0.7, y1 + 0.95, -0.62], [-0.7, y1 + 0.95, 0.62]], 0.024, M.steel(0x6f5a40));
  // Inside: slatted floor, benches, straps, light
  m.box(L - 0.9, 0.05, W - 0.14, wood, { at: [0, y0, 0], bevel: 0 });
  m.surface(1, 8, (u, v) => [(v - 0.5) * (L - 1), y1 - 0.12, (0.5 - u) * (W - 0.12)], cream);
  for (const s of [-1, 1]) {
    for (const z of [-0.82, ...(s ? [0.82] : [])]) {
      m.box(3.1, 0.05, 0.44, wood, { at: [s * 2.75, y0 + 0.45, z], bevel: 0.012 }).box(3.1, 0.4, 0.05, wood, { at: [s * 2.75, y0 + 0.55, z + Math.sign(z) * 0.24], rot: [-Math.sign(z) * -8, 0, 0], bevel: 0.012 });
      for (const x of [-1.3, 0, 1.3]) m.box(0.05, 0.45, 0.36, IRON, { at: [s * 2.75 + x, y0, z] });
    }
    m.tube([[s * 1.15, y0, 0.9], [s * 1.15, y1 - 0.12, 0.9]], 0.02, BRASS).tube([[s * 1.15, y0, -0.9], [s * 1.15, y1 - 0.12, -0.9]], 0.02, BRASS);
    m.tube([[-4.2, y1 - 0.32, s * 0.5], [4.2, y1 - 0.32, s * 0.5]], 0.014, BRASS, { sides: 6 });
    for (let i = 0; i < 8; i++) {
      const x = -3.6 + i * 1.03;
      m.tube([[x, y1 - 0.32, s * 0.5], [x + (i % 3) * 0.01, y1 - 0.52, s * 0.5]], 0.008, M.leather(0x3a2618), { sides: 5 });
      hoop(m, 0.05, 0.008, M.leather(0x3a2618), { at: [x, y1 - 0.57, s * 0.5], rot: [90, 0, 0], n: 10, sides: 5 });
    }
  }
  for (const x of [-3, -1, 1, 3]) {
    m.lathe([[0.05, 0.1], [0.1, 0.06], [0.12, 0]], M.ceramic(0xc8c0a4), { at: [x, y1 - 0.24, 0], sides: 14 }).ball(0.05, lamp, { at: [x, y1 - 0.25, 0], sides: 10 });
    if (!dead) m.light([x, y1 - 0.45, 0], 0xffd69a, 1.3, 5);
  }
  // Wheels, half hidden
  for (const x of [-2.9, -1.9, 1.9, 2.9]) for (const s of [-1, 1]) m.cyl(0.31, 0.1, M.steel(0x6a6e70, { wear: 0.8 }), { at: [x, 0.31, s * 0.66 - 0.05], rot: [90, 0, 0], sides: 22 });
  m.box(5, 0.24, 1.2, IRON, { at: [0, 0.26, 0] });
  m.solid(L - 0.2, 3.3, W);
});

/** Post of a tram stop: round sign, timetable, a small roofed lamp */
export const tramStop = prop((m, name: string = 'Main Street') => {
  m.lathe([[0.16, 0], [0.16, 0.05], [0.06, 0.12], [0.036, 0.2], [0.036, 2.7]], IRON, { sides: 14 });
  m.cyl(0.32, 0.05, M.paint(0xb08a24, { rough: 0.4 }), { at: [0, 2.45, -0.025], rot: [90, 0, 0], sides: 28 });
  for (const s of [1, -1]) m.print(signPrint('Tram', 200, 110, '#b08a24', '#1c1a16', 'geo', name), 0.5, 0.275, { at: [0, 2.45, s * 0.052], rot: [0, s > 0 ? 0 : 180, 0] });
  m.box(0.42, 0.6, 0.03, IRON, { at: [0, 1.2, 0.05] });
  m.print(drawn('tram-times', 200, 290, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#d8cfb0', 0.5);
    text(g, 'Line 12', w / 2, 34, 28, '#2a2420', { font: FACE.didot, align: 'center' });
    for (let i = 0; i < 7; i++) text(g, `${6 + i * 2}.00   ${6 + i * 2}.12   ${6 + i * 2}.24`, w / 2, 70 + i * 24, 16, '#3a342c', { font: FACE.type, align: 'center' });
    text(g, 'On time. Always. E.W.', w / 2, 262, 17, '#6e2820', { font: FACE.hand, align: 'center' });
  }), 0.38, 0.55, { at: [0, 1.5, 0.068] });
  m.solid(0.3, 2.6, 0.3);
});

// ------------------------------------------------------------------ the cinema

const bulbs = (m: Model, a: V3, b: V3, gap: number, dead: (i: number) => boolean, r = 0.032): void => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(1, Math.round(len / gap));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    m.ball(r, dead(i) ? M.gloss(0x8a8270) : M.glow(0xffc878, 1.8, 'chase'), { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], sides: 7 });
  }
};

/**
 * Front of the Meridian, 9.4 m wide, against a wall: canopy with the programme in loose letters, rows of bulbs with
 * a broken stretch, a blade sign 6 m high, glass doors, poster frames and a ticket window. Top at 9.6 m.
 */
export const cinemaFront = prop((m, whole: boolean = false) => {
  const W = 9.4;
  const stone = M.stone(0x8a7a62, { rough: 0.7 });
  const navy = M.paint(0x22344a, { metal: 0.1, rough: 0.4 });
  const gold = M.paint(0xa8843a, { metal: 0.5, rough: 0.35 });
  m.box(W, 3.5, 0.3, stone, { at: [0, 0, 0.15], bevel: 0.02 });
  for (let i = 0; i < 4; i++) {
    const x = -1.95 + i * 1.3;
    m.box(1.16, 2.5, 0.06, M.wood(0x4a2416, { rough: 0.35 }), { at: [x, 0.1, 0.32], bevel: 0.015 }).box(0.84, 1.7, 0.03, M.glow(0xffc078, 0.45), { at: [x, 0.62, 0.35], bevel: 0.005 });
    for (let k = 1; k < 4; k++) m.box(0.84, 0.03, 0.03, BRASS, { at: [x, 0.62 + k * 0.42, 0.37], bevel: 0.004 });
    m.tube([[x + 0.46, 0.95, 0.37], [x + 0.46, 0.98, 0.43], [x + 0.46, 1.5, 0.43], [x + 0.46, 1.53, 0.37]], 0.016, BRASS, { corner: 0.03 });
  }
  // Fluted piers and a stepped gable
  for (const x of [-4.4, -2.75, 2.75, 4.4]) for (let k = 0; k < 5; k++) m.tube([[x - 0.2 + k * 0.1, 0.2, 0.34], [x - 0.2 + k * 0.1, 9, 0.34]], 0.055, k % 2 ? gold : stone, { sides: 6 });
  for (let i = 0; i < 4; i++) m.box(W - 1.6 - i * 1.7, 1.25, 0.24 + i * 0.05, i % 2 ? navy : stone, { at: [0, 4.6 + i * 1.22, 0.12 + i * 0.03], bevel: 0.03 });
  // Canopy
  const y = 3.5;
  const D = 2.5;
  const w0 = 6.4;
  const w1 = 5.2;
  m.plate([[-w0 / 2, 0], [w0 / 2, 0], [w1 / 2, D], [-w1 / 2, D]], 1.0, navy, { at: [0, y, 0.25], rot: [90, 0, 0], bevel: 0.02 });
  m.plate([[-w0 / 2, 0], [w0 / 2, 0], [w1 / 2, D], [-w1 / 2, D]], 0.02, M.glow(0xffd8a0, 0.45), { at: [0, y - 0.99, 0.25], rot: [90, 0, 0], bevel: 0 });
  const board = drawn(whole ? 'cinema-programme-new' : 'cinema-programme', 900, 170, (g, w, h, rnd) => {
    g.fillStyle = '#e8dcba';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,90,50,0.14)';
    for (let i = 1; i < 3; i++) g.fillRect(0, (h / 3) * i - 1, w, 3);
    const row = (s: string, yy: number, size: number): void => {
      let x = w / 2 - (s.length * size * 0.6) / 2;
      for (const c of s) {
        text(g, c, x + size * 0.3, yy + (rnd() - 0.5) * 5, size, c === 'k' ? '#8c2a22' : '#1c1814', { font: FACE.heavy, align: 'center' });
        x += size * 0.6;
      }
    };
    row(whole ? 'Home before dark' : 'The Last Good Mop', 74, 60);
    row(whole ? 'every night  come in  sit anywhere' : 'final night  sold out  thank y u', 142, 42);
  });
  m.print(board, w1 - 0.3, 0.86, { at: [0, y - 0.5, 0.25 + D + 0.012], glow: 0.9 });
  const lean = (Math.atan2((w0 - w1) / 2, D) * 180) / Math.PI;
  for (const s of [-1, 1]) m.print(signPrint('Meridian', 500, 190, '#e8dcba', '#8c2a22', 'script'), 2.2, 0.84, { at: [s * ((w0 + w1) / 4 + 0.012), y - 0.5, 0.25 + D / 2], rot: [0, s * (90 - lean), 0], glow: 0.8 });
  for (const yy of [y - 1.02, y + 0.03]) {
    const broken = (i: number): boolean => !whole && yy > y && i > 13 && i < 21;
    bulbs(m, [-w1 / 2, yy, 0.27 + D], [w1 / 2, yy, 0.27 + D], 0.2, broken);
    for (const s of [-1, 1]) bulbs(m, [(s * w1) / 2, yy, 0.25 + D], [(s * w0) / 2, yy, 0.4], 0.2, (i) => !whole && i % 9 === 4);
  }
  for (const s of [-1, 1]) m.tube([[s * 2.2, y, 0.25 + D - 0.4], [s * 2.2, y + 2.6, 0.3]], 0.03, IRON);
  // Blade sign
  m.box(0.5, 5.4, 1.5, navy, { at: [0, y + 0.6, 1.1], bevel: 0.05 }).box(0.56, 0.2, 1.6, gold, { at: [0, y + 6, 1.1], bevel: 0.04 }).box(0.4, 0.5, 1.1, gold, { at: [0, y + 6.2, 0.9], bevel: 0.05 });
  const blade = drawn(whole ? 'cinema-blade-new' : 'cinema-blade', 220, 860, (g, w, h) => {
    g.fillStyle = '#22344a';
    g.fillRect(0, 0, w, h);
    [...'MERIDIAN'].forEach((c, i) => text(g, c, w / 2, 100 + i * 100, 104, i === 5 && !whole ? '#6a5a44' : '#ffd08a', { font: FACE.heavy, align: 'center' }));
  });
  for (const s of [-1, 1]) {
    m.print(blade, 1.3, 5.1, { at: [s * 0.256, y + 3.3, 1.1], rot: [0, s * 90, 0], glow: 1.3 });
    for (const z of [0.42, 1.78]) bulbs(m, [s * 0.27, y + 0.75, z], [s * 0.27, y + 5.85, z], 0.26, (i) => !whole && i > 9 && i < 13);
    m.light([s * 1, y + 3.3, 1.4], 0xffb870, 2.2, 9);
  }
  m.light([0, y - 1.2, 1.6], 0xffcf90, 2.4, 8, [0, -1, 0]).light([0, y - 0.4, 3.4], 0xffdca8, 1.6, 7);
  // Ticket window with a stool nobody sits on
  m.cyl(0.62, 1, M.wood(0x4a2416, { rough: 0.3 }), { at: [0, 0, 1.15], sides: 8 }).cyl(0.66, 0.06, BRASS, { at: [0, 1, 1.15], sides: 8 }).cyl(0.58, 1.1, M.glass(0xc0ccc4, 0.16), { at: [0, 1.06, 1.15], sides: 8 }).lathe([[0.72, 0], [0.7, 0.14], [0.4, 0.3], [0, 0.36]], gold, { at: [0, 2.14, 1.15], sides: 8 });
  m.print(signPrint('Tickets', 260, 80, '#4a2416', '#e0c070', 'script', 'back tomorrow'), 0.42, 0.13, { at: [0, 0.8, 1.15 + 0.6], rot: [0, 0, 0] }).light([0, 1.9, 1.15], WARM, 0.9, 3);
  m.solid(W, 4.4, 0.4, [0, 0, 0.18]).solid(1.25, 2.5, 1.25, [0, 0, 1.15]);
});

// ------------------------------------------------------------------ out on the square

/** Eddo's bandstand: eight iron columns, a copper roof, bulbs under the eaves, 6 m across and 5.4 high. Floor at 0.55 m. */
export const bandstand = prop((m) => {
  const n = 8;
  const R = 2.75;
  const green = M.paint(0x2f4f46, { rough: 0.4 });
  const at = (i: number, r: number, y: number): V3 => [Math.cos(((i + 0.5) * Math.PI * 2) / n) * r, y, Math.sin(((i + 0.5) * Math.PI * 2) / n) * r];
  m.cyl(R + 0.2, 0.45, M.stone(0x7a7264), { sides: n, rot: [0, 0, 0] }).cyl(R + 0.28, 0.08, M.stone(0x8f8774), { at: [0, 0.45, 0], sides: n }).cyl(R + 0.1, 0.03, M.wood(0x5a4028, { rough: 0.5 }), { at: [0, 0.53, 0], sides: n });
  for (let i = 0; i < n; i++) {
    const p = at(i, R, 0);
    const q = at(i + 1, R, 0);
    m.lathe([[0.1, 0], [0.1, 0.1], [0.05, 0.16], [0.045, 1.1], [0.06, 1.16], [0.045, 1.22], [0.04, 2.7], [0.1, 2.86], [0.1, 2.94]], green, { at: [p[0], 0.55, p[2]], sides: 12 });
    m.tube([[p[0], 3.4, p[2]], [q[0], 3.4, q[2]]], 0.05, green, { sides: 7 });
    // Iron lace in the corners
    for (const [a, b] of [[p, q], [q, p]] as const) {
      const d: V3 = [(b[0] - a[0]) / 2.1, 0, (b[2] - a[2]) / 2.1];
      m.tube([[a[0], 2.6, a[2]], [a[0] + d[0] * 0.25, 3.05, a[2] + d[2] * 0.25], [a[0] + d[0] * 0.75, 3.34, a[2] + d[2] * 0.75]], 0.018, green, { sides: 6 });
    }
    if (i !== 1) {
      m.tube([[p[0], 1.42, p[2]], [q[0], 1.42, q[2]]], 0.026, BRASS, { sides: 7 });
      for (let k = 1; k < 9; k++) m.tube([[p[0] + ((q[0] - p[0]) * k) / 9, 0.6, p[2] + ((q[2] - p[2]) * k) / 9], [p[0] + ((q[0] - p[0]) * k) / 9, 1.42, p[2] + ((q[2] - p[2]) * k) / 9]], 0.011, green, { sides: 5 });
    }
    bulbs(m, [p[0] * 1.09, 3.36, p[2] * 1.09], [q[0] * 1.09, 3.36, q[2] * 1.09], 0.3, (k) => (k + i * 3) % 11 === 5, 0.03);
  }
  m.lathe([[R + 0.45, 0], [R + 0.4, 0.08], [2.2, 0.5], [1.2, 0.95], [0.55, 1.25], [0.5, 1.6], [0.3, 1.72], [0, 1.78]], M.steel(0x4f7a68, { metal: 0.4, rough: 0.6 }), { at: [0, 3.42, 0], sides: n, crease: 20 });
  m.lathe([[0, 0], [R + 0.3, 0]], M.wood(0x6a5030), { at: [0, 3.45, 0], rot: [180, 0, 0], sides: n });
  m.lathe([[0.05, 0], [0.09, 0.1], [0.02, 0.24], [0.01, 0.6], [0, 0.62]], BRASS, { at: [0, 5.18, 0], sides: 12 });
  m.light([0, 3, 0], WARM, 2.4, 8).light([2.6, 3.1, 2.6], WARM, 1, 6).light([-2.6, 3.1, -2.6], WARM, 1, 6);
  // Steps at the open side
  const s0 = at(1, 1, 0);
  const s1 = at(2, 1, 0);
  const dx = (s0[0] + s1[0]) / 2;
  const dz = (s0[2] + s1[2]) / 2;
  const l = Math.hypot(dx, dz);
  for (let k = 0; k < 3; k++) m.box(1.6, 0.18 * (3 - k), 0.32, M.stone(0x8f8774), { at: [(dx / l) * (2.75 + k * 0.3), 0, (dz / l) * (2.75 + k * 0.3)], rot: [0, (Math.atan2(dx, dz) * 180) / Math.PI, 0] });
  m.solid(4.6, 0.56, 4.6).solid(3.9, 0.56, 3.9, [0, 0, 0], 45);
  for (let i = 0; i < n; i++) m.solid(0.2, 3.4, 0.2, at(i, R, 0));
});

/** Round fountain, 4.4 m across, dry for the night: a bowl on fishes, coins on the bottom, one rubber duck */
export const fountain = prop((m, dry: boolean = false) => {
  const stone = M.stone(0x857c6a, { rough: 0.75 });
  m.lathe([[1.9, 0.02], [2.2, 0], [2.2, 0.1], [2.08, 0.16], [2.08, 0.4], [2.2, 0.46], [2.2, 0.54], [1.9, 0.54], [1.86, 0.42], [1.84, 0.1]], stone, { sides: 32 });
  m.cyl(1.86, 0.06, stone, { at: [0, 0.04, 0], sides: 32 });
  if (!dry) m.cyl(1.85, 0.01, M.glass(0x3a5a5c, 0.5, { rough: 0.04 }), { at: [0, 0.4, 0], sides: 32 });
  m.lathe([[0.5, 0.05], [0.46, 0.2], [0.2, 0.34], [0.16, 0.7], [0.24, 0.98], [0.9, 1.16], [1, 1.24], [0.94, 1.26], [0.3, 1.14], [0.16, 1.2], [0.12, 1.55], [0.42, 1.66], [0.46, 1.72], [0.1, 1.7], [0.06, 1.9], [0, 1.96]], stone, { sides: 24 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    const c = Math.cos(a);
    const s = Math.sin(a);
    loft(m, [{ at: [c * 0.34, 0.1, s * 0.34], r: 0.03 }, { at: [c * 0.46, 0.24, s * 0.46], r: [0.09, 0.12] }, { at: [c * 0.42, 0.52, s * 0.42], r: [0.08, 0.1] }, { at: [c * 0.3, 0.76, s * 0.3], r: [0.03, 0.05] }, { at: [c * 0.36, 0.9, s * 0.36], r: [0.12, 0.012] }], M.steel(0x5a7a6c, { metal: 0.5, rough: 0.55 }), { side: [-s, 0, c], sides: 10 });
  }
  const r = dice(8);
  for (let i = 0; i < 34; i++) {
    const a = r() * 6.28;
    const q = 0.7 + r() * 1;
    m.cyl(0.026, 0.005, r() > 0.4 ? BRASS : CHROME, { at: [Math.cos(a) * q, 0.102, Math.sin(a) * q], sides: 8, bevel: 0 });
  }
  const duck: V3 = [0.9, 0.42, 1.1];
  loft(m, [{ at: [duck[0] - 0.09, duck[1] + 0.05, duck[2]], r: 0.005 }, { at: [duck[0] - 0.04, duck[1] + 0.02, duck[2]], r: [0.05, 0.035] }, { at: [duck[0] + 0.05, duck[1] + 0.03, duck[2]], r: [0.05, 0.04] }, { at: [duck[0] + 0.09, duck[1] + 0.04, duck[2]], r: 0.01 }], M.gloss(0xc09a24), { side: [0, 0, 1], sides: 10 });
  m.ball(0.036, M.gloss(0xc09a24), { at: [duck[0] + 0.05, duck[1] + 0.09, duck[2]], sides: 10 }).box(0.03, 0.01, 0.024, M.gloss(0xb0501e), { at: [duck[0] + 0.088, duck[1] + 0.082, duck[2]] });
  m.solid(4.2, 0.54, 1.8).solid(1.8, 0.54, 4.2).solid(3.1, 0.54, 3.1, [0, 0, 0], 45).solid(1, 1.8, 1);
});

/** Market stall, 2.6 m wide, open to +Z, striped roof. `kind` is what lies on it. */
export const marketStall = prop((m, kind: 'fruit' | 'books' | 'cloth' | 'pots' | 'closed' = 'fruit', a: number = 0x7a3428, b: number = 0xa89c80, seed: number = 1) => {
  const wood = M.wood(0x6a4c2c, { wear: 0.7 });
  const w = 2.6;
  const r = dice(seed);
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const [z, h] of [[-0.55, 2.5], [0.55, 2.2]]) m.box(0.07, h, 0.07, wood, { at: [x, 0, z] });
  m.box(w, 0.04, 1.1, wood, { at: [0, 0.82, 0], rot: [kind === 'closed' ? 0 : 8, 0, 0] }).box(w, 0.5, 0.03, M.cloth(a), { at: [0, 0.3, 0.56] }).box(w - 0.1, 0.03, 0.9, wood, { at: [0, 0.2, 0] });
  const n = 9;
  for (let i = 0; i < n; i++) {
    const c = M.cloth(i % 2 ? b : a);
    const x0 = -w / 2 - 0.12 + (i * (w + 0.24)) / n;
    const dx = (w + 0.24) / n;
    m.surface(1, 5, (u, v) => [x0 + dx * u, 2.56 - v * 0.42 - Math.sin(v * Math.PI) * 0.05, -0.66 + v * 1.6], c, { leaf: true });
    m.surface(2, 1, (u, v) => [x0 + dx * u, 2.14 - v * (0.16 + Math.sin(u * Math.PI) * 0.06), 0.945], c, { leaf: true, sway: (_u, v) => v * 0.1 });
  }
  const top = (z: number): number => 0.86 + 0.02 - z * 0.14;
  if (kind === 'closed') m.box(w - 0.1, 0.34, 0.96, M.cloth(0x59625a), { at: [0, 0.86, 0], bevel: 0.09 });
  if (kind === 'fruit') for (let i = 0; i < 4; i++) {
    const x = -0.96 + i * 0.64;
    const c = [0x8a2f24, 0xb07a24, 0x5f7a34, 0x6a3a54][i];
    m.box(0.56, 0.1, 0.86, M.wood(0x8a6a40), { at: [x, 0.86, 0], rot: [8, 0, 0] });
    for (let q = 0; q < 26; q++) m.ball(0.05, M.gloss(c, { rough: 0.5 }), { at: [x - 0.2 + (q % 5) * 0.1 + r() * 0.02, top(-0.34 + Math.floor(q / 5) * 0.14) + 0.1 + r() * 0.03, -0.32 + Math.floor(q / 5) * 0.13], sides: 7 });
  }
  if (kind === 'books') for (let i = 0; i < 46; i++) m.box(0.14, 0.03 + r() * 0.03, 0.2, M.leather([0x5e2620, 0x27384e, 0x46543a, 0x7d6234, 0x5d4a5e][i % 5]), { at: [-1.1 + (i % 12) * 0.2, top(-0.3 + Math.floor(i / 12) * 0.22) + (i % 3) * 0.03, -0.32 + Math.floor(i / 12) * 0.22], rot: [8, r() * 20 - 10, 0], bevel: 0.003 });
  if (kind === 'cloth') for (let i = 0; i < 9; i++) m.cyl(0.07, 0.94, M.cloth([0x7a3a2a, 0x4a6a72, 0x8a7a3a, 0x5a6a4a, 0x6a4a5a, 0x9a8a6a][i % 6]), { at: [-1.08 + i * 0.27, top(0.45) + 0.075, 0.45], rot: [-82, 0, 0], sides: 12 });
  if (kind === 'pots') for (let i = 0; i < 14; i++) m.lathe([[0.05, 0], [0.09, 0.06], [0.085, 0.14], [0.05, 0.18 + r() * 0.05], [0.06, 0.24]], M.ceramic([0x7a4a34, 0x4a6a72, 0x9a8c6a, 0x54603c][i % 4], { rough: 0.35 }), { at: [-1.08 + (i % 7) * 0.36, top(i < 7 ? -0.25 : 0.2) - 0.01, i < 7 ? -0.25 : 0.2], sides: 12 });
  m.ball(0.05, M.glow(WARM, 2.2), { at: [0, 2.12, 0], sides: 9 }).tube([[0, 2.16, 0], [0, 2.42, 0]], 0.006, IRON).light([0, 1.9, 0.2], WARM, 1.3, 4.5);
  m.solid(w, 0.95, 1.15);
});

// ------------------------------------------------------------------ the station

/** Hanging board of split flaps: where the trains would have gone. `w` 2.4 m, hangs from y = 0. */
export const departures = prop((m, on: boolean = true) => {
  m.box(2.5, 1.2, 0.24, IRON, { at: [0, -1.5, 0], bevel: 0.03 });
  for (const x of [-0.9, 0.9]) m.tube([[x, 0, 0], [x, -0.32, 0]], 0.025, IRON);
  const print = drawn('departures', 620, 280, (g, w, h) => {
    g.fillStyle = '#12140f';
    g.fillRect(0, 0, w, h);
    const rows = [['12', 'Main Street', 'on time'], ['12', 'Hydroponics', 'on time'], ['4', 'The other end', '128 years'], ['', 'Please mind the', 'robot']];
    rows.forEach((row, i) => {
      for (let k = 0; k < 26; k++) {
        g.fillStyle = '#1d2019';
        g.fillRect(14 + k * 23, 18 + i * 64, 20, 48);
      }
      text(g, row[0], 20, 54 + i * 64, 36, '#f0c060', { font: FACE.type });
      text(g, row[1], 86, 54 + i * 64, 36, '#e8e0c4', { font: FACE.type, maxW: 330 });
      text(g, row[2], w - 18, 54 + i * 64, 32, '#f0c060', { font: FACE.type, align: 'right', maxW: 170 });
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(0, 41 + i * 64, w, 2);
    });
  });
  for (const s of [1, -1]) m.print(print, 2.36, 1.06, { at: [0, -0.9, s * 0.122], rot: [0, s > 0 ? 0 : 180, 0], glow: on ? 0.8 : 0 });
  if (on) m.light([0, -1, 0.6], 0xffd890, 0.9, 4).light([0, -1, -0.6], 0xffd890, 0.9, 4);
});

/** Row of `n` turnstiles across a passage along X, 0.95 m each, with one arm bent */
export const turnstiles = prop((m, n: number = 3) => {
  for (let i = 0; i <= n; i++) {
    const x = (i - n / 2) * 0.95;
    m.box(0.24, 0.96, 1, M.paint(0x4a5a5c, { wear: 0.6 }), { at: [x, 0, 0], bevel: 0.04 }).box(0.26, 0.04, 1.02, CHROME, { at: [x, 0.96, 0], bevel: 0.012 });
    m.box(0.12, 0.1, 0.01, M.glow(i % 2 ? 0xffb050 : 0x70c8b0, 1), { at: [x, 0.72, 0.506] });
    if (i < n) for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 + 0.5;
      m.tube([[x + 0.12, 0.8, 0], [x + 0.36, 0.8 + Math.sin(a) * 0.36, Math.cos(a) * 0.4]], 0.018, CHROME);
    }
    m.solid(0.26, 1, 1, [x, 0, 0]);
  }
});

/** Ticket machine with a brass slot, a lamp and a note from its admirer */
export const ticketMachine = prop((m, color: number = 0x8a3024) => {
  const c = M.paint(color, { rough: 0.4 });
  m.box(0.74, 1.75, 0.46, c, { at: [0, 0.06, 0.23], bevel: 0.05 }).box(0.66, 0.06, 0.4, IRON, { at: [0, 0, 0.23] });
  m.print(signPrint('Tickets', 300, 90, '#e0d4b0', '#6a221c', 'geo'), 0.6, 0.18, { at: [0, 1.64, 0.462], glow: 0.9 });
  for (let i = 0; i < 6; i++) m.box(0.16, 0.1, 0.02, M.ceramic(0xb8b29c), { at: [-0.2 + (i % 3) * 0.2, 1.18 + Math.floor(i / 3) * 0.16, 0.465], bevel: 0.01 });
  m.box(0.26, 0.05, 0.03, BRASS, { at: [0.12, 0.98, 0.465] }).box(0.36, 0.2, 0.05, CHROME, { at: [0, 0.6, 0.46], bevel: 0.015 }).box(0.3, 0.14, 0.02, M.gloss(0x121414), { at: [0, 0.63, 0.485] });
  m.light([0, 1.6, 0.8], 0xffe0b0, 0.7, 2.6).solid(0.76, 1.8, 0.48, [0, 0, 0.23]);
});

/** Luggage lift, left at the kerb: a flat barrow piled with cases; see `luggageBarrow` in freight for the big one */
export const samples = (): Samples => ({
  tram: { width: 13, build: (s) => void s.put(tram(), 0, 0) },
  cinema: { width: 12, build: (s) => void s.put(cinemaFront(), 0, -1) },
  bandstand: bandstand(),
  fountain: fountain(),
  'stall fruit': marketStall('fruit'),
  'stall books': marketStall('books', 0x3f5a5c),
  'stall cloth': marketStall('cloth', 0x5a6a34),
  'stall pots': marketStall('pots', 0x8a7434),
  'counter bread': shopCounter(2.4, 0x3f5a50, true, 'bread'),
  'counter cakes': shopCounter(2.4, 0x7a4a5a, true, 'cakes', 2),
  'barber chair': barberChair(),
  'barber pole': barberPole(),
  'diner booth': dinerBooth(),
  bar: { width: 5, build: (s) => void s.put(barCounter(4), 0, 0).each(barStool(), [[-1.5, 0.8], [-0.5, 0.8], [0.5, 0.85], [1.5, 0.75]]).put(coffeeMachine(), -1.2, -0.05, 0, { y: 1.09 }).put(till(), 1.2, 0, 180, { y: 1.09 }) },
  jukebox: jukebox(),
  popcorn: popcornCart(),
  dummy: dressDummy(0x8f8264, 0x3a4a5c),
  shelves: shopShelves(2.4, 'mixed'),
  board: shopBoard('Crumbs', 3.6, 0x7a4a24, '#ecd8a0', 'bread at your door by six'),
  departures: departures(),
  turnstiles: turnstiles(3),
  'ticket machine': ticketMachine(),
  'tram stop': tramStop(),
});
