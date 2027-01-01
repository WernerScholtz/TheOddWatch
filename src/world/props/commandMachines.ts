import { M, TINT } from '../stage/matter';
import { type V3, prop, roundRect } from '../stage/model';
import { FONT, text } from '../stage/prints';
import {
  BAKELITE, BLACK, BRASS, CABLE, CHROME, CREAM, DIAL_LIGHT, ENAMEL, ENAMEL_DARK, IRON, METERS, OAK, OLD_BRASS, PANEL, PHOSPHOR, WALNUT, WALNUT_DARK,
  cableMess, cornerScrews, cushion, drawerFront, engraved, fillPanel, gauge, grille, handle, jewel, keys, knob, louvre, printDisc, printOnce, profileBody, scrap, screws, tapeLabel, tilted, toggles, tube,
} from './commandKit';
import { clockFace, sheetOf } from './commandPrints';
import { SCREENS, type ScreenName, TUNING } from './commandScreens';
import { wheelRim } from './commandStations';

/** Everything that hums behind the officers: radio, signals, boards, racks, power. Metres, front to +Z; wall things have their back at z = 0. */

type V2 = [number, number];

// ---------------------------------------------------------------- radio

/** Table radio receiver, 0.56 m wide: lit tuning scale, big brass dial, meters, speaker. The seed changes the small controls. */
export const receiver = prop((m, seed: number = 1) => {
  const [w, h, d] = [0.56, 0.3, 0.32];
  m.box(w, h, d, seed % 2 ? ENAMEL : M.paint(0x3a3f38, { rough: 0.45, wear: 0.5 }), { at: [0, 0.015, 0], bevel: 0.02 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.cyl(0.015, 0.016, M.rubber(0x141414), { at: [x * 0.22, 0, z * 0.11], sides: 8, bevel: 0 });
  const z = d / 2;
  m.box(w - 0.03, h - 0.03, 0.012, PANEL, { at: [0, 0.03, z], bevel: 0.005 });
  const f = z + 0.0065;
  m.plate(roundRect(0.4, 0.085, 0.012), 0.012, BRASS, { at: [-0.05, 0.255, f - 0.002], holes: [roundRect(0.38, 0.066, 0.006)] });
  m.print(TUNING, 0.382, 0.068, { at: [-0.05, 0.255, f + 0.002], glow: 0.7, glowMode: 'steady' });
  m.lathe([[0.062, 0], [0.062, 0.01], [0.05, 0.014], [0.046, 0.034], [0.04, 0.038], [0, 0.038]], BRASS, { at: [0.0, 0.13, f], rot: [90, 0, 0], sides: 24 });
  m.cyl(0.009, 0.014, BAKELITE, { at: [0.028, 0.15, f + 0.036], rot: [90, 0, 0], sides: 8 });
  grille(m, -0.18, 0.125, 0.062, f);
  for (let i = 0; i < 3; i++) knob(m, 0.12 + i * 0.056, 0.085, 0.017, i * 70 + seed * 30, f);
  toggles(m, 0.175, 0.15, 4, 0.034, f, seed, 1);
  jewel(m, 0.205, 0.255, 0.012, 0xffb45a, 1.6, 'steady', f);
  cornerScrews(m, w - 0.04, h - 0.04, [0, h / 2 + 0.015, f], 0.007);
  for (const s of [-1, 1]) handle(m, s * (w / 2 - 0.022), 0.165, 0.14, CHROME, f, 90, 0.03, 0.005);
  m.light([0, 0.25, z + 0.2], DIAL_LIGHT, 0.4, 1.8);
});

/** Tape reel, axis along +Z, `r` 0.09 to 0.18, `full` is how much tape is on it (0 to 1) */
export const tapeReel = prop((m, r: number = 0.13, full: number = 0.6) => {
  const hole = (a: number): V2[] => Array.from({ length: 9 }, (_, i) => [Math.cos((a * Math.PI) / 180) * r * 0.62 + Math.cos((i / 9) * 6.283) * r * 0.22, Math.sin((a * Math.PI) / 180) * r * 0.62 + Math.sin((i / 9) * 6.283) * r * 0.22]);
  const disc = Array.from({ length: 28 }, (_, i): V2 => [Math.cos((i / 28) * 6.283) * r, Math.sin((i / 28) * 6.283) * r]);
  m.plate(disc, 0.0025, M.steel(0xa4a8a6, { rough: 0.24 }), { at: [0, 0, 0.012], bevel: 0, holes: [30, 150, 270].map(hole) });
  m.cyl(r, 0.002, M.steel(0x8c9090), { rot: [90, 0, 0], sides: 24, bevel: 0 });
  m.cyl(r * (0.32 + full * 0.6), 0.009, M.gloss(0x2a1a12, { rough: 0.3 }), { at: [0, 0, 0.002], rot: [90, 0, 0], sides: 24, bevel: 0 });
  m.lathe([[r * 0.16, 0], [r * 0.14, 0.012], [0, 0.013]], M.gloss(0x1b1c1d), { at: [0, 0, 0.013], rot: [90, 0, 0], sides: 8 });
});

/** Reel-to-reel tape machine in a walnut case, 0.52 m wide, deck tipped towards you. `full` is how much is on the left reel. */
export const tapeMachine = prop((m, full: number = 0.7) => {
  profileBody(m, [[-0.2, 0], [0.22, 0], [0.22, 0.1], [-0.12, 0.42], [-0.2, 0.42]], 0.52, WALNUT, 0, 0.012);
  tilted(m, [0, 0.267, 0.058], [-46.7, 0, 0], (p) => {
    p.box(0.48, 0.43, 0.014, M.steel(0x8d9392, { rough: 0.34 }), { mid: true, bevel: 0.005 });
    p.add(tapeReel(0.1, full), { at: [-0.12, 0.09, 0.012] });
    p.add(tapeReel(0.1, 1 - full), { at: [0.12, 0.09, 0.012], rot: [0, 0, 40] });
    p.box(0.13, 0.05, 0.03, BLACK, { at: [0, -0.055, 0.02], mid: true, bevel: 0.008 });
    for (const x of [-0.17, -0.085, 0.085, 0.17]) p.cyl(0.011, 0.028, CHROME, { at: [x, -0.05, 0.006], rot: [90, 0, 0], sides: 10 });
    p.tube([[-0.2, 0.05, 0.02], [-0.172, -0.062, 0.02], [0.172, -0.062, 0.02], [0.2, 0.05, 0.02]], 0.0022, M.gloss(0x2a1a12), { corner: 0.012, sides: 4 });
    p.plate(roundRect(0.17, 0.066, 0.006), 0.01, BLACK, { at: [-0.13, -0.15, 0.006] });
    p.print(METERS, 0.156, 0.056, { at: [-0.13, -0.15, 0.0175], glow: 0.6, glowMode: 'steady' });
    keys(p, 0.07, -0.15, 5, 1, 0.036, { z: 0.006, tall: 0.016, color: 0x2a2d30, lit: 0.2 });
    knob(p, 0.2, -0.15, 0.018, 60, 0.006);
  });
  m.light([0, 0.4, 0.3], DIAL_LIGHT, 0.3, 1.4);
});

/** Headphones, lying as if they had just been put down */
export const headphones = prop((m) => {
  for (const s of [-1, 1]) {
    m.lathe([[0, 0], [0.034, 0], [0.04, 0.008], [0.04, 0.022], [0.03, 0.03], [0, 0.032]], BAKELITE, { at: [s * 0.07, 0.04, 0], rot: [0, 0, s * 78], sides: 18 });
    m.lathe([[0.022, 0], [0.036, 0.004], [0.04, 0.014], [0.028, 0.02], [0.018, 0.014]], M.leather(0x26180f), { at: [s * 0.068, 0.041, 0], rot: [0, 0, -s * 102 + 180], sides: 18, crease: 60 });
  }
  m.tube([[-0.082, 0.045, 0], [-0.09, 0.05, -0.08], [0, 0.03, -0.17], [0.09, 0.05, -0.08], [0.082, 0.045, 0]], 0.0045, CHROME);
  m.tube([[-0.05, 0.036, -0.155], [0, 0.03, -0.172], [0.05, 0.036, -0.155]], 0.0095, M.leather(0x26180f));
  m.tube([[0.075, 0.02, 0.03], [0.12, 0.006, 0.08], [0.05, 0.006, 0.14], [-0.04, 0.006, 0.11], [-0.09, 0.006, 0.17]], 0.003, M.cloth(0x3a2a1a), { sides: 5 });
});

/** Desk microphone with a ring head on a brass foot, 0.3 m */
export const microphone = prop((m) => {
  m.lathe([[0, 0], [0.07, 0], [0.07, 0.01], [0.05, 0.022], [0.013, 0.032], [0.009, 0.05], [0.008, 0.17]], BRASS, { sides: 18 });
  m.geo(wheelRim(0.05, 0.005, 26), BRASS, { at: [0, 0.225, 0] });
  m.lathe([[0, -0.014], [0.03, -0.014], [0.034, -0.008], [0.034, 0.008], [0.03, 0.014], [0, 0.014]], CHROME, { at: [0, 0.225, 0], rot: [90, 0, 0], sides: 18 });
  for (let i = -2; i <= 2; i++) m.box(0.056 - Math.abs(i) * 0.008, 0.0035, 0.004, BLACK, { at: [0, 0.225 + i * 0.01, 0.0145], mid: true, bevel: 0 });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    m.tube([[Math.cos(a) * 0.033, 0.225 + Math.sin(a) * 0.033, 0], [Math.cos(a) * 0.05, 0.225 + Math.sin(a) * 0.05, 0]], 0.0018, CHROME, { sides: 4 });
  }
  m.box(0.02, 0.008, 0.012, M.gloss(0x7a1a10), { at: [0.035, 0.02, 0.03] });
});

/** Radio operator's desk, 1.8 m: receivers in a rack, tape machine, microphone, headphones and the log. Variant 0 is the big set, 1 a small one for a cabin. */
export const radioDesk = prop((m, variant: number = 0) => {
  const w = variant ? 1.25 : 1.8;
  const d = 0.75;
  m.box(w, 0.04, d, WALNUT, { at: [0, 0.72, 0], bevel: 0.012 });
  m.box(w + 0.004, 0.012, d + 0.004, BRASS, { at: [0, 0.732, 0], bevel: 0.004 });
  for (const s of variant ? [1] : [-1, 1]) {
    const x = s * (w / 2 - 0.23);
    m.box(0.42, 0.66, d - 0.1, ENAMEL, { at: [x, 0.06, -0.02], bevel: 0.012 });
    m.box(0.38, 0.07, d - 0.18, IRON, { at: [x, 0, -0.02] });
    for (let i = 0; i < 3; i++) drawerFront(m, x, 0.62 - i * 0.2, 0.38, 0.19, ENAMEL, { z: d / 2 - 0.07, card: true });
  }
  if (variant) for (const z of [-1, 1]) m.tube([[-w / 2 + 0.08, 0, z * 0.28], [-w / 2 + 0.08, 0.72, z * 0.28]], 0.02, BRASS);
  // Rack at the back with the sets in it
  const rh = variant ? 0.4 : 0.78;
  for (const s of [-1, 1]) m.box(0.03, rh, 0.34, WALNUT, { at: [s * (w / 2 - 0.05), 0.76, -0.18], bevel: 0.006 });
  m.box(w - 0.06, 0.028, 0.36, WALNUT, { at: [0, 0.76 + rh, -0.18], bevel: 0.008 });
  if (!variant) m.box(w - 0.12, 0.02, 0.34, WALNUT, { at: [0, 1.125, -0.18] });
  m.box(w - 0.1, rh, 0.012, WALNUT_DARK, { at: [0, 0.76, -0.35] });
  if (variant) {
    m.add(receiver(1), { at: [-0.24, 0.76, -0.17] });
    m.add(headphones(), { at: [0.3, 0.763, 0.12], rot: [0, -30, 0] });
  } else {
    m.add(receiver(1), { at: [-0.55, 0.76, -0.17] }).add(receiver(2), { at: [0.03, 0.76, -0.17] }).add(receiver(3), { at: [-0.55, 1.145, -0.17] });
    // Speaker and a small tube with Earth's channel on it
    m.box(0.36, 0.34, 0.28, WALNUT, { at: [0.62, 0.77, -0.19], bevel: 0.02 });
    grille(m, 0.62, 0.94, 0.12, -0.05);
    m.box(0.52, 0.36, 0.28, ENAMEL, { at: [0.02, 1.145, -0.19], bevel: 0.03 });
    tube(m, SCREENS.radio, 0.46, 0.34, { at: [0.02, 1.325, -0.052] });
    m.box(0.48, 0.32, 0.26, ENAMEL_DARK, { at: [0.6, 1.145, -0.19], bevel: 0.014 });
    fillPanel(m, 0.44, 0.28, 21, { x: 0.6, y: 1.305, z: -0.06, cell: 0.15 });
    m.add(tapeMachine(0.35), { at: [0.55, 0.76, 0.12], rot: [0, -10, 0], scale: 0.86 });
    m.add(headphones(), { at: [-0.2, 0.763, 0.18], rot: [0, 25, 0] });
    m.light([0, 1.3, 0.35], PHOSPHOR, 0.45, 2.2);
    cableMess(m, [-0.3, 1.5, -0.37], [0.5, 0.1, -0.37], 5, 0.2, 0.05);
  }
  m.add(microphone(), { at: [variant ? 0.05 : -0.5, 0.76, 0.18], rot: [0, 12, 0] });
  // The log, open at this Sunday
  const bx = variant ? -0.28 : 0.13;
  m.box(0.3, 0.012, 0.21, M.leather(0x2a1b14), { at: [bx, 0.76, 0.22], rot: [0, 6, 0], bevel: 0.003 });
  tilted(m, [bx, 0.7735, 0.22], [-90, 6, 0], (p) => p.print(RADIO_LOG, 0.285, 0.2, {}));
  m.tube([[bx + 0.05, 0.776, 0.3], [bx + 0.18, 0.779, 0.24]], 0.0035, M.wood(0xb08a2c), { sides: 6 });
  m.solid(w, 0.76, d).solid(w, rh, 0.36, [0, 0.76, -0.18]);
});

/** Patch's log of Earth's channel, one line every Sunday */
export const RADIO_LOG = printOnce('radio-log', 256, 180, (g, w, h) => {
  g.fillStyle = '#d5cbac';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(60,40,16,0.22)';
  g.fillRect(w / 2 - 3, 0, 6, h);
  const page = (x: number, rows: string[]): void =>
    rows.forEach((t, i) => {
      g.fillStyle = 'rgba(60,80,120,0.25)';
      g.fillRect(x, 30 + i * 21, 112, 1);
      text(g, t, x + 2, 27 + i * 21, 15, '#2b2f3d', { font: FONT.marker, weight: 500, maxW: 108 });
    });
  page(8, ['SUNDAY. NOTHING.', 'SUNDAY. NOTHING.', 'SUNDAY. A CLICK.', '(WAS ME.)', 'SUNDAY. NOTHING.', 'SUNDAY. NOTHING.', 'TOLD THEM NEWS.']);
  page(136, ['SUNDAY. NOTHING.', 'SAID HAPPY', 'BIRTHDAY ANYWAY.', 'SUNDAY. NOTHING.', 'SUNDAY.']);
});

// ---------------------------------------------------------------- messages and signals

/** Capsule for the message tubes, 0.24 m, lying along X */
export const messageCapsule = prop((m, note: boolean = true) => {
  m.lathe([[0.034, 0.03], [0.036, 0.034], [0.036, 0.2], [0.034, 0.206]], M.glass(0xb7c9c4, 0.28), { at: [0.12, 0.042, 0], rot: [0, 0, 90], sides: 14 });
  for (const s of [0, 1]) {
    m.lathe([[0, 0], [0.03, 0], [0.036, 0.006], [0.036, 0.03], [0.041, 0.031], [0.041, 0.043], [0.036, 0.044]], BRASS, { at: [s ? -0.12 : 0.12, 0.042, 0], rot: [0, 0, s ? -90 : 90], sides: 14 });
    m.lathe([[0.0415, 0.03], [0.0425, 0.037], [0.0415, 0.044]], M.leather(0x4a2a1a), { at: [s ? -0.12 : 0.12, 0.042, 0], rot: [0, 0, s ? -90 : 90], sides: 14 });
  }
  if (note) m.cyl(0.024, 0.15, M.paper(0xc9bf9e), { at: [0.075, 0.042, 0], rot: [0, 0, 90], sides: 10 });
});

/** Message tube station for a wall: `n` brass tubes going up to `top` metres, with flap doors, name plates and a leather catch basket */
export const messageTubes = prop((m, n: number = 3, top: number = 3) => {
  const names = ['Galley', 'Dock', 'Captain', 'Garden', 'Mop cupboard', 'Doctor'];
  const w = n * 0.24 + 0.16;
  m.box(w, 0.7, 0.05, WALNUT, { at: [0, 0.95, 0.025], bevel: 0.012 });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.24;
    m.cyl(0.052, top - 1.5, BRASS, { at: [x, 1.5, 0.11], sides: 18, bevel: 0 });
    for (let y = 1.56; y < top; y += 0.72) {
      m.lathe([[0.053, 0], [0.066, 0.005], [0.066, 0.035], [0.053, 0.04]], OLD_BRASS, { at: [x, y, 0.11], sides: 14 });
      m.box(0.05, 0.03, 0.07, OLD_BRASS, { at: [x, y + 0.005, 0.03] });
    }
    // Mouth bends out of the wall and ends in a sprung flap
    m.tube([[x, 1.52, 0.11], [x, 1.32, 0.115], [x, 1.2, 0.15], [x, 1.12, 0.22]], 0.055, BRASS, { sides: 16, segments: 10 });
    tilted(m, [x, 1.105, 0.234], [38, 0, 0], (p) => {
      p.lathe([[0.056, -0.012], [0.068, -0.008], [0.068, 0.006], [0.05, 0.008]], OLD_BRASS, { rot: [90, 0, 0], sides: 18 });
      p.cyl(0.054, 0.007, BRASS, { at: [0, i === 1 ? 0.03 : 0, i === 1 ? 0.045 : 0.004], rot: [i === 1 ? 35 : 90, 0, 0], sides: 18, bevel: 0.002 });
      p.box(0.03, 0.02, 0.02, OLD_BRASS, { at: [0, 0.06, 0.004] });
    });
    m.print(engraved([names[i % names.length]], false, 144, 34), 0.17, 0.04, { at: [x, 1.57, 0.1625], bend: 0.054 });
    jewel(m, x, 1.0, 0.011, 0xffb45a, i === 1 ? 1.8 : 0, i === 1 ? 'pulse' : 'steady', 0.05);
  }
  // Catch basket
  m.surface(10, 5, (u, v) => {
    const s = (u - 0.5) * (w - 0.08);
    const a = v * Math.PI;
    return [s, 0.76 + 0.14 * (1 - Math.sin(a)) - (v > 0.5 ? 0 : 0), 0.05 + v * 0.3];
  }, M.leather(0x4a2a1a), { leaf: true });
  m.tube([[-w / 2 + 0.03, 0.9, 0.05], [-w / 2 + 0.03, 0.9, 0.35], [w / 2 - 0.03, 0.9, 0.35], [w / 2 - 0.03, 0.9, 0.05]], 0.009, BRASS, { corner: 0.02 });
  for (const s of [-1, 1]) m.surface(3, 6, (u, v) => [s * (w / 2 - 0.04), 0.76 + 0.14 * (1 - Math.sin(v * Math.PI)) + u * 0.14 * Math.sin(v * Math.PI), 0.05 + v * 0.3], M.leather(0x4a2a1a), { leaf: true });
  m.add(messageCapsule(), { at: [-0.05, 0.762, 0.2], rot: [0, 12, 4] });
  m.solid(w, 0.95, 0.34, [0, 0.7, 0.17]);
});

/** Shuttered signal lamp on a brass post, 1.5 m high; it shines towards +Z. `open` shows the lamp between the slats. */
export const signalLamp = prop((m, open: boolean = true) => {
  m.lathe([[0, 0], [0.24, 0], [0.24, 0.02], [0.16, 0.05], [0.06, 0.09], [0.045, 0.16], [0.042, 0.86], [0.06, 0.9], [0.06, 0.94], [0, 0.95]], ENAMEL, { sides: 22 });
  for (const y of [0.17, 0.82]) m.lathe([[0.044, 0], [0.054, 0.005], [0.054, 0.025], [0.044, 0.03]], BRASS, { at: [0, y, 0], sides: 16 });
  m.tube([[-0.26, 1.24, 0], [-0.26, 1.05, 0], [0, 0.95, 0], [0.26, 1.05, 0], [0.26, 1.24, 0]], 0.018, BRASS, { corner: 0.1 });
  tilted(m, [0, 1.24, 0], [-8, 0, 0], (p) => {
    p.lathe([[0, -0.2], [0.08, -0.2], [0.1, -0.18], [0.12, -0.14], [0.2, -0.08], [0.212, -0.05], [0.212, 0.12], [0.226, 0.125], [0.226, 0.16], [0.2, 0.162], [0.196, 0.1]], ENAMEL, { rot: [90, 0, 0], sides: 34 });
    p.lathe([[0.213, 0.1], [0.23, 0.105], [0.23, 0.12], [0.213, 0.125]], BRASS, { rot: [90, 0, 0], sides: 34 });
    p.lathe([[0, 0.055], [0.2, 0.075]], open ? M.glow(0xffe8c0, 2.4, 'battery') : M.gloss(0x5c6a70, { rough: 0.08, metal: 0.9 }), { rot: [90, 0, 0], sides: 26 });
    for (let i = 0; i < 9; i++) {
      const y = (i - 4) * 0.043;
      p.box(2 * Math.sqrt(0.2 ** 2 - y * y) - 0.006, 0.042, 0.003, BLACK, { at: [0, y, 0.13], rot: [open ? 70 : 8, 0, 0], mid: true, bevel: 0 });
    }
    p.box(0.012, 0.36, 0.012, BRASS, { at: [0.215, 0, 0.13], mid: true });
    p.tube([[0.222, 0, 0.13], [0.27, -0.02, 0.08], [0.27, -0.06, -0.1]], 0.009, BRASS, { corner: 0.03 });
    p.ball(0.018, BAKELITE, { at: [0.27, -0.065, -0.11] });
    // Cooling chimney, sighting tube, grip
    p.lathe([[0.05, 0], [0.05, 0.05], [0.07, 0.055], [0.066, 0.09], [0, 0.1]], ENAMEL, { at: [0, 0.2, 0], sides: 16 });
    p.lathe([[0.012, 0], [0.018, 0.01], [0.018, 0.22], [0.022, 0.23], [0.016, 0.235]], BRASS, { at: [-0.12, 0.215, -0.1], rot: [90, 0, 0], sides: 12 });
    p.tube([[-0.05, 0.03, -0.2], [-0.05, 0.03, -0.27], [0.05, 0.03, -0.27], [0.05, 0.03, -0.2]], 0.01, BRASS, { corner: 0.02 });
    for (const s of [-1, 1]) p.lathe([[0.04, 0], [0.034, 0.02], [0, 0.026]], BRASS, { at: [s * 0.212, 0, 0], rot: [0, 0, -s * 90], sides: 12 });
  });
  m.tube([[0.05, 0.95, -0.2], [0.09, 0.5, -0.12], [0.16, 0.04, -0.1], [0.3, 0.015, -0.3]], 0.011, CABLE);
  if (open) m.light([0, 1.27, 0.4], 0xffe4b8, 1.8, 7, [0, 0.14, 1]);
  m.solid(0.46, 1.45, 0.42);
});

// ---------------------------------------------------------------- boards

/** Lamp colours for `statusBoard`: off, amber, cream, a dull red */
export type BoardLamp = 0 | 1 | 2 | 3;
const flapRow = (name: string, value: string): ReturnType<typeof printOnce> =>
  printOnce(`flap-${name}-${value}`, 432, 34, (g, w, h) => {
    text(g, name, 6, 24, 22, '#d9cfb0', { font: FONT.sign, weight: 600, maxW: 196, track: 0.6 });
    const n = 14;
    const s = 15.6;
    for (let i = 0; i < n; i++) {
      const x = w - 6 - (n - i) * s;
      g.fillStyle = '#101214';
      g.fillRect(x, 3, s - 2, h - 6);
      const c = value[i] ?? '';
      if (c) text(g, c, x + s / 2 - 1, 25, 21, '#efe6cc', { align: 'center', font: FONT.sign, weight: 700, maxW: 13 });
      g.fillStyle = 'rgba(0,0,0,0.75)';
      g.fillRect(x, h / 2 - 1, s - 2, 1.6);
      g.fillStyle = 'rgba(255,255,255,0.13)';
      g.fillRect(x, 3, s - 2, 1.5);
    }
  });

/**
 * Big flap board for a wall, 1.9 m wide: a title and one line per row as [name, up to 14 letters, lamp]. Lamps: 0 off,
 * 1 amber, 2 cream, 3 dull red. Its height is 0.4 m + 0.15 m per row.
 */
export const statusBoard = prop((m, title: string = 'Ship', rows: Array<[string, string, BoardLamp]> = STATUS_ROWS) => {
  const [w, rh] = [1.9, 0.15];
  const h = rows.length * rh + 0.4;
  m.box(w, h, 0.12, ENAMEL, { at: [0, 0, 0.06], bevel: 0.02 });
  for (const s of [-1, 1]) m.box(0.07, h + 0.06, 0.16, WALNUT, { at: [s * (w / 2 + 0.02), -0.03, 0.08], bevel: 0.016 });
  m.box(w + 0.16, 0.08, 0.18, WALNUT, { at: [0, h, 0.09], bevel: 0.02 });
  m.box(w + 0.12, 0.05, 0.17, WALNUT, { at: [0, -0.05, 0.085], bevel: 0.016 });
  m.print(engraved([title, 'Aegis-IX'], true, 320, 72), 0.74, 0.1665, { at: [0, h - 0.13, 0.1215] });
  cornerScrews(m, 0.8, 0.2, [0, h - 0.13, 0.12], 0.009);
  rows.forEach(([name, value, lamp], i) => {
    const y = h - 0.36 - i * rh;
    m.box(w - 0.2, rh - 0.02, 0.006, ENAMEL_DARK, { at: [0, y, 0.12], mid: true, bevel: 0.002 });
    m.print(flapRow(name, value), 1.52, 0.12, { at: [0.09, y, 0.1245] });
    m.box(0.83, 0.004, 0.02, BRASS, { at: [0.43, y + 0.062, 0.13], mid: true, bevel: 0 });
    jewel(m, -0.8, y, 0.024, [0x6a5a3a, 0xffb045, 0xf5e6bc, 0xb03a24][lamp], lamp ? 1.8 : 0, lamp === 3 ? 'pulse' : 'steady', 0.122);
  });
  m.light([-0.4, h * 0.5, 0.4], 0xffc27a, 0.5, 2.4);
});
const STATUS_ROWS: Array<[string, string, BoardLamp]> = [
  ['Hull', 'mostly shut', 1],
  ['Song', 'playing', 2],
  ['Sleepers', '40000', 2],
  ['Tram', 'on time', 2],
  ['Earth', '', 0],
  ['Visitors', 'too many', 3],
  ['Mop', 'in use', 1],
];

/** Wall of small lamps, one for every ten sleepers of a block: `w` x `h` metres, cheap (two triangles a lamp). A few blink: they are dreaming. */
export const sleeperWall = prop((m, w: number = 2.4, h: number = 1.6, seed: number = 1) => {
  m.box(w, h, 0.07, PANEL, { at: [0, 0, 0.035], bevel: 0.012 });
  for (const s of [-1, 1]) {
    m.box(0.05, h + 0.04, 0.1, WALNUT, { at: [s * (w / 2 + 0.015), -0.02, 0.05], bevel: 0.012 });
    m.box(w + 0.08, 0.05, 0.1, WALNUT, { at: [0, s > 0 ? h : -0.05, 0.05], bevel: 0.012 });
  }
  let r = seed * 16807 + 77;
  const rnd = (): number => (r = (r * 16807) % 2147483647) / 2147483647;
  const [bx, by] = [Math.max(1, Math.round(w / 0.58)), Math.max(1, Math.round(h / 0.5))];
  const [bw, bh] = [w / bx, h / by];
  const mats = [M.glow(0xd8a860, 1.5), M.glow(0xe8cfa0, 1.3), M.glow(0xc98a45, 1.4), M.glow(0xe2c184, 1.8, 'blink'), M.glow(0xd8a860, 1.8, 'pulse'), M.gloss(0x2a2620)];
  for (let j = 0; j < by; j++) {
    for (let i = 0; i < bx; i++) {
      const [x, y] = [(i + 0.5) * bw - w / 2, (j + 0.5) * bh];
      const [nx, ny] = [Math.floor((bw - 0.07) / 0.034), Math.floor((bh - 0.12) / 0.034)];
      m.print(engraved([`Block ${1 + ((seed - 1) * by * bx + (by - 1 - j) * bx + i)}`], true, 120, 30), 0.17, 0.0425, { at: [x - bw / 2 + 0.12, y + bh / 2 - 0.04, 0.0725] });
      if (i > 0) m.box(0.008, bh - 0.04, 0.004, BRASS, { at: [x - bw / 2, y, 0.071], mid: true, bevel: 0 });
      if (j > 0 && i === 0) m.box(w - 0.04, 0.008, 0.004, BRASS, { at: [0, y - bh / 2, 0.071], mid: true, bevel: 0 });
      for (let b = 0; b < ny; b++) {
        for (let a = 0; a < nx; a++) {
          const k = rnd();
          const mat = mats[k < 0.55 ? 0 : k < 0.8 ? 1 : k < 0.93 ? 2 : k < 0.945 ? 3 : k < 0.96 ? 4 : 5];
          const [lx, ly] = [x + (a - (nx - 1) / 2) * 0.034, y - 0.03 + (b - (ny - 1) / 2) * 0.034];
          m.surface(1, 1, (u, v) => [lx + (u - 0.5) * 0.018, ly + (v - 0.5) * 0.018, 0.073], mat);
        }
      }
    }
  }
  m.light([0, h / 2, 0.45], 0xe0b070, 0.9, 3.6);
});

/** Fuse cabinet for a wall, 0.8 x 1.1 m, with its glass door open: rows of china fuses on slate, and one teaspoon */
export const fuseBoard = prop((m) => {
  const [w, h] = [0.8, 1.1];
  m.box(w, h, 0.03, ENAMEL_DARK, { at: [0, 0, 0.015] });
  for (const s of [-1, 1]) {
    m.box(0.03, h, 0.18, ENAMEL, { at: [s * (w / 2 - 0.015), 0, 0.09], bevel: 0.008 });
    m.box(w, 0.03, 0.18, ENAMEL, { at: [0, s > 0 ? h - 0.03 : 0, 0.09], bevel: 0.008 });
  }
  m.box(w - 0.1, h - 0.1, 0.03, M.stone(0x3a4045), { at: [0, 0.05, 0.045], bevel: 0.005 });
  const china = M.ceramic(0xbdb49a);
  const [nx, ny] = [6, 4];
  for (let j = 0; j < ny; j++) {
    const y = 0.86 - j * 0.23;
    m.box(w - 0.16, 0.018, 0.012, M.steel(TINT.copper, { wear: 0.4 }), { at: [0, y + 0.075, 0.066], mid: true, bevel: 0.003 });
    m.print(tapeLabel(['Lamps', 'Song', 'Kettle, tram', 'Not sure'][j]), 0.15, 0.026, { at: [-0.25, y + 0.108, 0.0615] });
    for (let i = 0; i < nx; i++) {
      const x = (i - (nx - 1) / 2) * 0.108;
      const odd = i === 4 && j === 2;
      for (const s of [-1, 1]) m.box(0.032, 0.03, 0.024, BRASS, { at: [x, y + s * 0.052, 0.072], mid: true, bevel: 0.004 });
      if (odd) {
        // Patch's repair
        m.tube([[x - 0.004, y - 0.09, 0.096], [x, y, 0.094], [x + 0.002, y + 0.05, 0.096]], 0.0045, CHROME);
        m.ball(0.02, CHROME, { at: [x + 0.003, y + 0.085, 0.096], scale: [1, 1.5, 0.35], sides: 12 });
      } else {
        m.lathe([[0.012, 0], [0.018, 0.006], [0.018, 0.02], [0.022, 0.028], [0.022, 0.07], [0.018, 0.078], [0.018, 0.092], [0.012, 0.098]], china, { at: [x, y - 0.049, 0.094], sides: 10 });
      }
    }
  }
  m.print(scrap(['TEMPORARY.', 'PATCH, YEAR 31'], { font: FONT.marker, size: 18, w: 150, color: '#d8c46a' }), 0.15, 0.067, { at: [0.2, 0.225, 0.064], rot: [0, 0, -4] });
  // Door swung open to the left
  tilted(m, [-w / 2 + 0.005, 0, 0.18], [0, -108, 0], (p) => {
    p.plate([[0, 0], [w, 0], [w, h], [0, h]], 0.022, ENAMEL, { bevel: 0.006, holes: [[[0.07, 0.07], [w - 0.07, 0.07], [w - 0.07, h - 0.07], [0.07, h - 0.07]]] });
    p.box(w - 0.13, h - 0.13, 0.006, M.glass(0x9fb8b8, 0.16), { at: [w / 2, 0.065, 0.011], bevel: 0 });
    handle(p, w - 0.035, h * 0.52, 0.09, BRASS, 0.022, 90, 0.025);
  });
  for (const y of [0.15, h - 0.15]) m.cyl(0.011, 0.08, BRASS, { at: [-w / 2, y - 0.04, 0.185], sides: 8 });
  for (const x of [-0.2, -0.08, 0.05, 0.2]) m.tube([[x, h, 0.09], [x, h + 0.4, 0.05]], 0.016, x > 0 ? CABLE : M.steel(0x6d7476), { sides: 8 });
});

/** Marble switchboard with `n` big knife switches, 2.1 m high, on an iron frame with a rubber mat before it. `open` lists the ones left open. */
export const breakerBoard = prop((m, n: number = 5, open: number[] = [3]) => {
  const w = n * 0.34 + 0.2;
  for (const s of [-1, 1]) {
    m.box(0.06, 2.1, 0.06, IRON, { at: [s * (w / 2 - 0.05), 0, -0.02] });
    m.box(0.12, 0.03, 0.5, IRON, { at: [s * (w / 2 - 0.05), 0, 0.02] });
    m.tube([[s * (w / 2 - 0.05), 1.5, -0.04], [s * (w / 2 - 0.05), 0.03, -0.22]], 0.016, IRON);
  }
  m.box(w, 1.12, 0.045, M.stone(0x9d988c, { rough: 0.28 }), { at: [0, 0.7, 0.03], bevel: 0.01 });
  m.box(w, 0.3, 0.045, M.stone(0x9d988c, { rough: 0.28 }), { at: [0, 1.84, 0.03], bevel: 0.01 });
  m.box(w, 0.012, 0.05, BRASS, { at: [0, 1.824, 0.03], bevel: 0 });
  const copper = M.steel(0x9a5a36, { rough: 0.3, wear: 0.5 });
  const names = ['Lamps', 'Tram', 'Song', 'Domes', 'Kettle', 'Bow', 'Horn', 'Spare'];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.34;
    for (const d of [-0.05, 0.05]) {
      m.box(0.022, 0.38, 0.014, copper, { at: [x + d, 1.36, 0.06], bevel: 0.003 });
      m.box(0.022, 0.24, 0.014, copper, { at: [x + d, 0.78, 0.06], bevel: 0.003 });
      for (const y of [1.36, 1.0]) for (const k of [-1, 1]) m.box(0.006, 0.07, 0.05, copper, { at: [x + d + k * 0.011, y, 0.085], mid: true, bevel: 0.001 });
    }
    // Blades pivot at the lower jaws
    tilted(m, [x, 1.0, 0.092], [open.includes(i) ? 58 : 0, 0, 0], (p) => {
      for (const d of [-0.05, 0.05]) p.box(0.012, 0.42, 0.036, copper, { at: [d, -0.02, 0], bevel: 0.003 });
      p.box(0.15, 0.034, 0.03, BAKELITE, { at: [0, 0.4, 0], bevel: 0.008 });
      p.lathe([[0.012, 0], [0.016, 0.05], [0.026, 0.08], [0.028, 0.12], [0.02, 0.15], [0, 0.155]], BAKELITE, { at: [0, 0.42, 0.01], rot: [68, 0, 0], sides: 12 });
    });
    gauge(m, x, 1.99, 0.085, i % 2 ? 1 : 2, open.includes(i) ? 0.02 : 0.45 + (i % 3) * 0.12, 0.053);
    m.print(engraved([names[i % names.length]], false, 144, 34), 0.19, 0.045, { at: [x, 0.735, 0.0545] });
    jewel(m, x + 0.12, 1.72, 0.014, 0xffb045, open.includes(i) ? 0 : 1.6, 'steady', 0.0525);
  }
  screws(m, [[-1, 1.78], [1, 1.78], [-1, 0.74], [1, 0.74], [-1, 2.1], [1, 2.1]].map(([a, b]): V2 => [a * (w / 2 - 0.04), b]), 0.052, 0.014);
  cableMess(m, [-w * 0.2, 0.8, -0.03], [-w * 0.1, 0.03, -0.12], 7, 0.5, 0.04, 0.014);
  m.box(w, 0.012, 0.7, M.rubber(0x1b1e20), { at: [0, 0, 0.62], bevel: 0.004 });
  for (let i = 0; i < 9; i++) m.box(w - 0.04, 0.004, 0.03, M.rubber(0x131516), { at: [0, 0.012, 0.32 + i * 0.075], bevel: 0 });
  m.light([0, 1.9, 0.4], DIAL_LIGHT, 0.5, 2.2);
  m.solid(w, 2.1, 0.32);
});

/** Bank of glass battery jars on a two-shelf rack, `n` jars a shelf (0.2 m each), linked with copper */
export const batteryBank = prop((m, n: number = 7) => {
  const w = n * 0.2 + 0.1;
  for (const s of [-1, 1]) for (const z of [-0.15, 0.15]) m.box(0.05, 1.12, 0.05, OAK, { at: [s * (w / 2 - 0.02), 0, z] });
  const copper = M.steel(0x9a5a36, { rough: 0.35, wear: 0.6 });
  for (const [row, y] of [0.12, 0.66].entries()) {
    for (const z of [-0.12, 0, 0.12]) m.box(w, 0.035, 0.09, OAK, { at: [0, y, z], bevel: 0.005 });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.2;
      const top = y + 0.035;
      m.box(0.165, 0.3, 0.25, M.glass(0x9fc0b4, 0.2), { at: [x, top, 0], bevel: 0.014 });
      m.box(0.15, 0.2, 0.235, M.glass(0x6f9a7c, 0.36), { at: [x, top + 0.008, 0], bevel: 0.008 });
      for (let k = 0; k < 5; k++) m.box(0.008, 0.2, 0.19, k % 2 ? M.cast(0x4c4f50) : M.cast(0x4a3024), { at: [x + (k - 2) * 0.027, top + 0.02, 0], bevel: 0 });
      m.box(0.172, 0.026, 0.257, BAKELITE, { at: [x, top + 0.292, 0], bevel: 0.007 });
      for (const s of [-1, 1]) m.lathe([[0.016, 0], [0.016, 0.02], [0.022, 0.022], [0.022, 0.034], [0, 0.036]], s > 0 ? BRASS : OLD_BRASS, { at: [x + s * 0.048, top + 0.316, s * (i % 2 ? 0.06 : -0.06)], sides: 8 });
      if (i < n - 1) m.tube([[x + 0.048, top + 0.342, i % 2 ? 0.06 : -0.06], [x + 0.1, top + 0.365, i % 2 ? 0.06 : -0.06], [x + 0.152, top + 0.342, i % 2 ? 0.06 : -0.06]], 0.009, copper, { sides: 6 });
      m.lathe([[0.012, 0], [0.012, 0.014], [0.006, 0.02], [0, 0.02]], M.gloss(0x8a2f1e), { at: [x, top + 0.318, 0], sides: 8 });
    }
    m.print(tapeLabel(row ? 'Cells 1 to 7, well behaved' : 'Cell 4 sulks. Be kind'), Math.min(0.62, w * 0.5), 0.05, { at: [0, y + 0.017, 0.1655] });
  }
  m.tube([[w / 2 - 0.12, 1.05, 0.06], [w / 2 + 0.05, 1.1, 0.04], [w / 2 + 0.06, 0.6, -0.1], [w / 2 + 0.06, 0.03, -0.14]], 0.016, M.rubber(0x3a1512));
  m.tube([[-w / 2 + 0.12, 0.5, -0.06], [-w / 2 - 0.05, 0.5, -0.04], [-w / 2 - 0.06, 0.03, -0.14]], 0.016, CABLE);
  m.solid(w, 1.12, 0.36);
});

// ---------------------------------------------------------------- thinking machines

/**
 * Machine cabinet, 0.62 x 2.0 x 0.72 m, one of a row: kind 0 lamps and keys, 1 plug-in units with handles, 2 a screen and
 * drawers of switches, 3 half empty with its cables hanging out. The seed changes the lamps.
 */
export const serverRack = prop((m, kind: number = 0, seed: number = 1, name: ScreenName = 'log') => {
  const [w, h, d] = [0.62, 2.0, 0.72];
  m.box(w - 0.04, 0.08, d - 0.08, IRON);
  const z = d / 2;
  // Open frame: sides, top, back
  for (const s of [-1, 1]) m.box(0.035, h - 0.08, d, ENAMEL, { at: [s * (w / 2 - 0.0175), 0.08, 0], bevel: 0.01 });
  m.box(w, 0.06, d + 0.01, ENAMEL, { at: [0, h - 0.06, 0], bevel: 0.012 });
  m.box(w - 0.05, h - 0.12, 0.02, ENAMEL_DARK, { at: [0, 0.08, -z + 0.01], bevel: 0 });
  m.box(w - 0.06, 0.03, d - 0.02, ENAMEL_DARK, { at: [0, 0.08, 0] });
  for (const s of [-1, 1]) {
    m.box(0.025, h - 0.2, 0.02, CHROME, { at: [s * (w / 2 - 0.05), 0.12, z - 0.04], bevel: 0.003 });
    m.box(0.012, h - 0.12, 0.006, BRASS, { at: [s * (w / 2 - 0.0175), 0.1, z + 0.001], bevel: 0.002 });
  }
  let r = seed * 48271 + kind * 977;
  const rnd = (): number => (r = (r * 16807) % 2147483647) / 2147483647;
  const iw = w - 0.1;
  const f = z - 0.03;
  /** One drawer of the rack: face at height y, `u` high */
  const unit = (y: number, u: number, k: number): void => {
    m.box(iw, u - 0.008, 0.4, k === 2 ? CREAM : PANEL, { at: [0, y + u / 2, f - 0.2], mid: true, bevel: 0.005 });
    const c = y + u / 2;
    const g = f + 0.0005;
    screws(m, [[-iw / 2 + 0.014, c], [iw / 2 - 0.014, c]], g, 0.006);
    if (k === 0) {
      const mats = [M.glow(0xffb45a, 1.6), M.glow(0xf2dca8, 1.4), M.glow(0x9fd8c0, 1.3), M.glow(0xffb45a, 2, 'blink'), M.gloss(0x2b2519)];
      const ny = Math.max(1, Math.floor((u - 0.03) / 0.026));
      for (let j = 0; j < ny; j++) for (let i = 0; i < 14; i++) {
        const q = rnd();
        const [lx, ly] = [(i - 6.5) * 0.03 + (i > 6 ? 0.012 : -0.012), c + (j - (ny - 1) / 2) * 0.026];
        const mat = mats[q < 0.3 ? 0 : q < 0.42 ? 1 : q < 0.5 ? 2 : q < 0.58 ? 3 : 4];
        m.surface(1, 1, (a, b) => [lx + (a - 0.5) * 0.013, ly + (b - 0.5) * 0.013, g + 0.003], mat);
      }
    } else if (k === 1) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (iw * 0.9 / n);
        m.box(iw * 0.9 / n - 0.006, u - 0.03, 0.012, i % 3 === 2 ? CREAM : ENAMEL, { at: [x, c, g + 0.004], mid: true, bevel: 0.003 });
        handle(m, x, c - u * 0.16, 0.05, CHROME, g + 0.01, 90, 0.018, 0.003);
        const on = rnd() > 0.35;
        m.box(0.012, 0.012, 0.004, on ? M.glow(0xffc070, 1.8, rnd() > 0.8 ? 'blink' : 'steady') : M.gloss(0x2b2519), { at: [x, c + u * 0.32, g + 0.012], mid: true, bevel: 0 });
      }
    } else if (k === 2) {
      toggles(m, 0, c + u * 0.12, 12, 0.036, g, Math.floor(rnd() * 90), 1);
      for (let i = 0; i < 4; i++) m.box(0.1, 0.004, 0.002, BLACK, { at: [(i - 1.5) * 0.118, c - u * 0.22, g + 0.001], mid: true, bevel: 0 });
    } else if (k === 3) louvre(m, 0, c, iw * 0.86, u * 0.66, Math.max(3, Math.round(u / 0.03)), ENAMEL, g);
    else if (k === 4) fillPanel(m, iw * 0.92, u * 0.86, seed + Math.floor(y * 10), { y: c, z: g, cell: 0.14 });
    else {
      // Patch field: jacks and short cords
      const n = 12;
      for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) m.lathe([[0.01, 0], [0.009, 0.004], [0.005, 0.002]], BRASS, { at: [(i - (n - 1) / 2) * 0.037, c + (j ? 1 : -1) * u * 0.2, g], rot: [90, 0, 0], sides: 6 });
      const tone = [0x7a2418, 0x2c4a6a, 0xa07a22, 0x1c1e20];
      for (let i = 0; i < 6; i++) {
        const [a, b] = [Math.floor(rnd() * n), Math.floor(rnd() * n)];
        const p = (t: number, s: number): V3 => [(t - (n - 1) / 2) * 0.037, c + s * u * 0.2, g + 0.012];
        const mid: V3 = [(p(a, 1)[0] + p(b, -1)[0]) / 2, c - u * 0.3 - rnd() * 0.12, g + 0.06 + rnd() * 0.03];
        m.tube([p(a, 1), [p(a, 1)[0], p(a, 1)[1] - 0.01, g + 0.045], mid, [p(b, -1)[0], p(b, -1)[1] - 0.01, g + 0.045], p(b, -1)], 0.004, M.rubber(tone[i % 4]), { sides: 5, segments: 12 });
      }
    }
  };
  const plans: Array<Array<[number, number]>> = [
    [[0.3, 3], [0.2, 2], [0.34, 0], [0.12, 2], [0.34, 0], [0.2, 5], [0.28, 0]],
    [[0.26, 3], [0.3, 1], [0.3, 1], [0.12, 0], [0.3, 1], [0.3, 1], [0.2, 4]],
    [[0.34, 3], [0.2, 2], [0.28, 4], [0.42, 6], [0.2, 0], [0.34, 1]],
    [[0.26, 3], [0.24, 1], [0.4, -1], [0.16, 0], [0.34, -1], [0.38, 5]],
  ];
  let y = 0.13;
  for (const [u, k] of plans[kind % 4]) {
    if (k === 6) {
      m.box(iw, u - 0.008, 0.4, ENAMEL_DARK, { at: [0, y + u / 2, f - 0.2], mid: true, bevel: 0.005 });
      tube(m, SCREENS[name], 0.48, 0.38, { at: [0, y + u / 2, f] });
      m.light([0, y + u / 2, z + 0.3], PHOSPHOR, 0.5, 2.2);
    } else if (k >= 0) unit(y, u, k);
    else {
      cableMess(m, [-0.12, y + u + 0.02, f - 0.1], [0.1, y - 0.02, f - 0.06], 7, 0.16, 0.02, 0.008);
      if (y < 0.9) cableMess(m, [0.05, y + u * 0.8, f - 0.05], [0.16, 0.02, z + 0.16], 4, 0.1, -0.16, 0.009);
    }
    y += u;
  }
  cableMess(m, [-0.1, h + 0.12, -0.2], [0.12, h - 0.01, -0.16], 5, 0.12, -0.1, 0.014);
  m.light([0, 1.3, z + 0.35], 0xffc27a, 0.35, 2);
  m.solid(w, h, d);
});

/** Tall tape drive, 0.68 m wide and 1.95 m high: two big reels behind glass and the loops that take up the slack. `turn` staggers the reels. */
export const tapeDrive = prop((m, full: number = 0.75, turn: number = 0) => {
  const [w, h, d] = [0.68, 1.95, 0.66];
  const z = d / 2;
  m.box(w - 0.05, 0.08, d - 0.08, IRON);
  m.box(w, h - 0.08, d - 0.06, ENAMEL, { at: [0, 0.08, -0.03], bevel: 0.02 });
  m.box(w - 0.06, 1.08, 0.012, CREAM, { at: [0, 0.8, z - 0.055], bevel: 0.004 });
  const f = z - 0.045;
  m.add(tapeReel(0.145, full), { at: [-0.16, 1.62, f], rot: [0, 0, turn] });
  m.add(tapeReel(0.145, 1 - full), { at: [0.16, 1.62, f], rot: [0, 0, turn * 2 + 25] });
  // Two vacuum columns with a loop of tape in each
  for (const s of [-1, 1]) {
    m.box(0.12, 0.52, 0.016, M.paint(0x0c0f12), { at: [s * 0.2, 0.86, f + 0.002], bevel: 0.003 });
    const loop = s < 0 ? 0.98 : 1.12;
    m.tube([[s * 0.2 - 0.045, 1.42, f + 0.014], [s * 0.2 - 0.045, loop, f + 0.014], [s * 0.2, loop - 0.045, f + 0.014], [s * 0.2 + 0.045, loop, f + 0.014], [s * 0.2 + 0.045, 1.42, f + 0.014]], 0.003, M.gloss(0x2a1a12), { sides: 4, corner: 0.04 });
  }
  m.box(0.16, 0.12, 0.05, BLACK, { at: [0, 1.32, f + 0.02], bevel: 0.012 });
  m.box(0.1, 0.02, 0.012, CHROME, { at: [0, 1.37, f + 0.045] });
  for (const x of [-0.245, -0.09, 0.09, 0.245]) m.cyl(0.014, 0.03, CHROME, { at: [x, 1.44, f], rot: [90, 0, 0], sides: 10 });
  // Glass door in a brass frame, control strip, louvred skirt
  m.plate(roundRect(w - 0.05, 1.1, 0.03), 0.02, BRASS, { at: [0, 1.345, z - 0.022], holes: [roundRect(w - 0.1, 1.05, 0.02)] });
  m.box(w - 0.09, 1.06, 0.005, M.glass(0xa8bcbc, 0.1), { at: [0, 0.815, z - 0.012], bevel: 0 });
  handle(m, w / 2 - 0.04, 1.2, 0.14, BRASS, z - 0.002, 90);
  m.box(w - 0.08, 0.12, 0.02, PANEL, { at: [0, 0.65, z - 0.055], bevel: 0.005 });
  keys(m, -0.16, 0.71, 6, 1, 0.042, { z: z - 0.045, lit: 0.35, tall: 0.014 });
  for (let i = 0; i < 4; i++) jewel(m, 0.1 + i * 0.05, 0.71, 0.012, i % 2 ? 0xf2dca8 : 0xffb45a, i === 2 ? 0 : 1.6, i === 3 ? 'blink' : 'steady', z - 0.045);
  louvre(m, 0, 0.36, w - 0.14, 0.42, 13, ENAMEL, z - 0.058);
  m.box(w - 0.2, 0.02, 0.01, M.glow(0xffe0b0, 1.2), { at: [0, 1.86, f], bevel: 0 });
  m.light([0, 1.6, z + 0.2], 0xffe0b0, 0.4, 2);
  m.solid(w, h, d);
});

const JACKS = printOnce('jacks', 384, 224, (g, w, h) => {
  g.fillStyle = '#17120e';
  g.fillRect(0, 0, w, h);
  for (let j = 0; j < 7; j++) {
    g.fillStyle = '#cbbf9c';
    g.fillRect(0, 2 + j * 32, w, 9);
    for (let i = 0; i < 24; i++) {
      const x = 8 + i * 16;
      g.fillStyle = '#5a4520';
      g.beginPath();
      g.arc(x, 21 + j * 32, 5, 0, 7);
      g.fill();
      g.fillStyle = '#050403';
      g.beginPath();
      g.arc(x, 21 + j * 32, 2.8, 0, 7);
      g.fill();
      g.fillStyle = '#4a3c28';
      g.fillRect(x - 4, 5 + j * 32, 8, 2);
    }
  }
});

/** Telephone switchboard, 1.0 m wide and 1.6 m high: a field of jacks with patch cords in it, keyshelf, headset on a hook. The note is on the top. */
export const switchboard = prop((m, cords: number = 9) => {
  const w = 1.0;
  profileBody(m, [[-0.34, 0], [0.06, 0], [0.06, 0.66], [0.36, 0.7], [0.36, 0.75], [0.04, 0.82], [0.0, 1.52], [-0.34, 1.52]], w - 0.08, WALNUT, 0, 0.01);
  for (const s of [-1, 1]) profileBody(m, [[-0.36, 0], [0.12, 0], [0.12, 0.04], [0.08, 0.64], [0.39, 0.68], [0.39, 0.79], [0.09, 0.86], [0.06, 1.56], [-0.36, 1.56]], 0.045, WALNUT_DARK, s * (w / 2 - 0.022), 0.01);
  m.box(w + 0.04, 0.045, 0.48, WALNUT_DARK, { at: [0, 1.55, -0.14], bevel: 0.014 });
  tilted(m, [0, 1.17, 0.022], [-3.3, 0, 0], (p) => {
    p.box(0.88, 0.6, 0.012, BLACK, { mid: true, bevel: 0.003 });
    p.print(JACKS, 0.86, 0.5, { at: [0, 0.035, 0.0075] });
    for (let i = 0; i < 12; i++) jewel(p, (i - 5.5) * 0.07, -0.255, 0.01, 0xffb45a, i === 4 ? 2 : 0, i === 4 ? 'blink' : 'steady', 0.006);
  });
  // Cords run from the shelf up to their jacks
  const tone = [0x7a2418, 0x27486a, 0xa8842a, 0x2a5a3e, 0xb0a88e];
  const jack = (i: number, j: number): V3 => {
    const [x, y] = [-0.43 + ((8 + i * 16) / 384) * 0.86, 1.205 + 0.25 - ((21 + j * 32) / 224) * 0.5];
    return [x, y, 0.034 - (y - 1.17) * 0.058];
  };
  for (let c = 0; c < cords; c++) {
    const from: V3 = [(c - (cords - 1) / 2) * 0.09, 0.795, 0.12];
    const to = jack(Math.floor(m.random() * 24), Math.floor(m.random() * 7));
    const plug = (p: V3): void => void m.cyl(0.006, 0.045, M.gloss(tone[c % 5]), { at: p, rot: [78, 0, 0], sides: 8, bevel: 0.001 });
    plug([to[0], to[1], to[2]]);
    m.lathe([[0.008, 0], [0.009, 0.02], [0.005, 0.045], [0, 0.046]], M.gloss(tone[c % 5]), { at: from, sides: 8 });
    const sag = 0.05 + m.random() * 0.1;
    m.tube([[from[0], from[1] + 0.045, from[2]], [from[0], from[1] + 0.09, from[2] + 0.04], [(from[0] + to[0]) / 2, Math.min(from[1] + 0.12, to[1]) - sag * 0.3, 0.2 + sag * 0.5], [to[0], to[1] - 0.03, to[2] + 0.1], [to[0], to[1] + 0.006, to[2] + 0.044]], 0.0048, M.rubber(tone[c % 5]), { sides: 6, segments: 16 });
  }
  // Keys on the shelf
  tilted(m, [0, 0.773, 0.27], [-80, 0, 0], (p) => {
    p.box(0.84, 0.15, 0.01, BLACK, { mid: true, bevel: 0.003 });
    toggles(p, 0, 0.02, 11, 0.07, 0.005, 3, 1.4);
  });
  m.tube([[w / 2 + 0.0, 1.3, -0.05], [w / 2 + 0.05, 1.3, -0.05], [w / 2 + 0.06, 1.33, -0.05]], 0.007, BRASS);
  m.add(headphones(), { at: [w / 2 + 0.045, 1.12, -0.05], rot: [90, 90, 0] });
  m.print(scrap(['Do not connect', 'Mags and Eddo', 'before breakfast'], { size: 19 }), 0.17, 0.0676, { at: [0.3, 1.5, 0.012], rot: [-3, 0, 3] });
  m.solid(w, 1.55, 0.72, [0, 0, 0.01]);
});

// ---------------------------------------------------------------- brass on the wall

/** Voice pipes for a wall: `n` flared brass mouths with whistle plugs on chains, pipes going up to `top` metres */
export const voicePipes = prop((m, n: number = 4, top: number = 2.8) => {
  const names = ['Engines', 'Galley', 'Captain', 'Garden', 'Crow\'s nest', 'Nobody'];
  const w = n * 0.24 + 0.08;
  m.box(w, 0.2, 0.03, WALNUT, { at: [0, 1.55, 0.015], bevel: 0.01 });
  m.box(w, 0.09, 0.03, WALNUT, { at: [0, Math.min(top - 0.2, 2.3), 0.015], bevel: 0.01 });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.24;
    const drop = 1.36 + (i % 2) * 0.09;
    m.tube([[x, top, 0.07], [x, drop + 0.12, 0.07], [x, drop, 0.1], [x, drop - 0.035, 0.19]], 0.026, BRASS, { corner: 0.12, sides: 14 });
    tilted(m, [x, drop - 0.035, 0.185], [66, 0, 0], (p) => {
      p.lathe([[0.026, 0], [0.03, 0.02], [0.044, 0.05], [0.066, 0.072], [0.07, 0.074], [0.064, 0.07], [0.04, 0.048], [0.022, 0.02], [0, 0.02]], BRASS, { rot: [90, 0, 0], sides: 20, crease: 50 });
      if (i !== 2) {
        p.lathe([[0, 0.05], [0.04, 0.05], [0.044, 0.062], [0.04, 0.074], [0.014, 0.08], [0.01, 0.1], [0.016, 0.106], [0.012, 0.118], [0, 0.12]], WALNUT_DARK, { rot: [90, 0, 0], sides: 14 });
      }
    });
    if (i === 2) {
      // Somebody left this one open
      m.tube([[x + 0.03, drop + 0.02, 0.13], [x + 0.045, drop - 0.1, 0.13], [x + 0.03, drop - 0.2, 0.13]], 0.0025, BRASS, { sides: 4 });
      m.lathe([[0, 0], [0.04, 0], [0.044, 0.012], [0.04, 0.024], [0.014, 0.03], [0.01, 0.05], [0, 0.066]], WALNUT_DARK, { at: [x + 0.03, drop - 0.25, 0.13], sides: 14 });
    }
    for (const y of [1.65, Math.min(top - 0.155, 2.345)]) m.lathe([[0.027, -0.012], [0.034, -0.01], [0.034, 0.01], [0.027, 0.012]], OLD_BRASS, { at: [x, y, 0.07], sides: 12 });
    m.print(engraved([names[i % names.length]], false, 144, 34), 0.17, 0.04, { at: [x, 1.59, 0.0315] });
  }
});

/** Bracket for a bell on the wall: the bell hangs from y = 0.37, 0.2 m before the wall */
export const bellBracket = prop((m) => {
  m.plate([[-0.07, 0.1], [0.07, 0.1], [0.09, 0.3], [0.05, 0.5], [-0.05, 0.5], [-0.09, 0.3]], 0.025, WALNUT, { bevel: 0.008 });
  m.tube([[0, 0.42, 0.02], [0, 0.46, 0.12], [0, 0.42, 0.2], [0, 0.36, 0.2]], 0.013, BRASS);
  m.tube([[0, 0.22, 0.02], [0, 0.3, 0.08], [0, 0.44, 0.1]], 0.009, BRASS);
});
/** Turned post to hang it on where there is no wall; the bracket goes on its front at y = 1.25 */
export const bellPost = prop((m) => {
  m.lathe([[0.3, 0], [0.3, 0.03], [0.24, 0.07], [0.1, 0.1], [0.075, 0.16]], IRON, { sides: 32 });
  m.lathe([[0.075, 0.1], [0.085, 0.3], [0.06, 0.38], [0.085, 0.46], [0.075, 1.2], [0.075, 1.82], [0.1, 1.86], [0.1, 1.9], [0.05, 1.95], [0.07, 2.02], [0, 2.09]], WALNUT, { sides: 24 });
  m.solid(0.5, 2, 0.5);
});
/** The ship's bell for it, engraved, hanging from y = 0; 0.3 m at the mouth */
export const wallBell = prop((m) => {
  m.lathe([[0.15, 0], [0.158, 0.006], [0.15, 0.022], [0.12, 0.06], [0.104, 0.12], [0.096, 0.19], [0.08, 0.23], [0.04, 0.25], [0.022, 0.27], [0.022, 0.3], [0, 0.31]], M.polished(TINT.brass, { wear: 0.4 }), { at: [0, -0.31, 0], sides: 30, crease: 36 });
  m.lathe([[0.146, 0], [0.11, 0.07], [0.09, 0.19], [0, 0.22]].reverse() as V2[], OLD_BRASS, { at: [0, -0.31, 0], sides: 22 });
  for (const y of [0.1, 0.24]) m.lathe([[0.11 - y * 0.1, 0], [0.116 - y * 0.1, 0.004], [0.11 - y * 0.1, 0.008]], BRASS, { at: [0, y - 0.31, 0], sides: 28 });
  m.print(printOnce('bell-name', 192, 48, (g, w) => {
    text(g, 'Aegis-IX', w / 2, 35, 34, '#3a2408', { font: FONT.serif, align: 'center' });
  }), 0.17, 0.0425, { at: [0, -0.155, 0.106], bend: 0.105 });
});
/** Its clapper, and the rope one rings it with */
export const wallClapper = prop((m) => {
  m.tube([[0, -0.1, 0], [0, -0.3, 0]], 0.006, IRON).ball(0.024, IRON, { at: [0, -0.31, 0] });
  m.tube([[0, -0.33, 0], [0.01, -0.43, 0], [0, -0.53, 0]], 0.008, M.cloth(0xa9a084));
  m.lathe([[0, -0.03], [0.02, -0.02], [0.014, 0], [0.022, 0.02], [0.01, 0.04]], M.cloth(0x27384e), { at: [0, -0.55, 0], sides: 10 });
});

/** Three clocks on a walnut board, 1.7 m: Home, Ship and Arrival. Hours as numbers; the note under Home is Patch's. */
export const clockSet = prop((m, home: number = 4.2, ship: number = 9.7, arrival: number = 12) => {
  m.plate(roundRect(1.72, 0.66, 0.06), 0.045, WALNUT, { at: [0, 0.33, 0], bevel: 0.014 });
  m.plate(roundRect(1.66, 0.6, 0.05), 0.004, BRASS, { at: [0, 0.33, 0.044], bevel: 0.001, holes: [roundRect(1.64, 0.58, 0.045)] });
  (['Home', 'Ship', 'Arrival'] as const).forEach((name, i) => {
    const x = (i - 1) * 0.55;
    tilted(m, [x, 0.37, 0.044], [0, 0, 0], (p) => {
      p.lathe([[0.215, 0], [0.222, 0.02], [0.21, 0.045], [0.196, 0.05], [0.19, 0.012]], BRASS, { rot: [90, 0, 0], sides: 34 });
      printDisc(p, clockFace(name, i === 1 ? 24 : 12), 0.193, { at: [0, 0, 0.012], glow: 0.22, sides: 30 });
      const t = [home, ship, arrival][i];
      const hour = i === 1 ? t * 15 : t * 30;
      p.box(0.012, 0.115, 0.003, M.paint(0x14110d), { at: [0, 0, 0.018], rot: [0, 0, -hour], bevel: 0 });
      p.box(0.007, 0.165, 0.003, M.paint(0x14110d), { at: [0, 0, 0.022], rot: [0, 0, -(t % 1) * 360], bevel: 0 });
      p.cyl(0.013, 0.012, BRASS, { at: [0, 0, 0.014], rot: [90, 0, 0], sides: 10 });
      p.lathe([[0.19, 0.03], [0.1, 0.042], [0, 0.046]], M.glass(0xc8d4d4, 0.08), { rot: [90, 0, 0], sides: 20, crease: 60 });
    });
    m.print(engraved([name], false, 144, 34), 0.22, 0.052, { at: [x, 0.085, 0.0465] });
  });
  m.print(scrap(['HOME IS A GUESS NOW.', 'PATCH'], { font: FONT.marker, size: 18, w: 176, color: '#d8c46a' }), 0.2, 0.076, { at: [-0.68, 0.055, 0.05], rot: [0, 0, 3] });
});

/** Notice typed for the bridge crew, for a wall or a console */
export const BRIDGE_RULES = sheetOf('bridge-rules', 'On watch\nWho drinks the last coffee makes the next. Who makes it badly makes it again.\nThe big red one is the horn. We know.', { sign: 'R. Strand' });

/** Padded stool cushion for kneeling at low cabinets, leather, 0.45 m */
export const kneeler = prop((m) => {
  cushion(m, 0.46, 0.28, 0.08, M.leather(0x3a1610, { wear: 0.8 }), { rot: [-90, 0, 0], at: [0, 0.012, 0] });
  m.box(0.44, 0.02, 0.26, WALNUT_DARK);
});

/** Lamp that hangs from the ceiling over a chart or a card table, `drop` metres down: enamel shade, warm inside */
export const hangingLamp = prop((m, drop: number = 1.4) => {
  m.lathe([[0.05, -0.03], [0.05, -0.008], [0.02, 0]], BRASS, { sides: 14 });
  m.tube([[0, 0, 0], [0, -drop + 0.2, 0]], 0.006, CABLE);
  m.lathe([[0.24, 0], [0.235, 0.012], [0.15, 0.1], [0.06, 0.15], [0.045, 0.2], [0.02, 0.22], [0, 0.222]], ENAMEL, { at: [0, -drop, 0], sides: 30 });
  m.lathe([[0.05, 0.146], [0.14, 0.096], [0.228, 0.006]], CREAM, { at: [0, -drop, 0], sides: 26 });
  m.lathe([[0.241, 0], [0.244, 0.005], [0.238, 0.014]], BRASS, { at: [0, -drop, 0], sides: 30 });
  m.ball(0.045, M.glow(0xffd9a0, 3), { at: [0, -drop + 0.06, 0], sides: 12 });
  m.light([0, -drop, 0], 0xffd2a0, 2, 6, [0, -1, 0]);
});
