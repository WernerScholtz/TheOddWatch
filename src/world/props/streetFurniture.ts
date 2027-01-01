import { M, TINT } from '../stage/matter';
import { type Model, type V3, arc, prop, roundRect } from '../stage/model';
import { lines, paper, scuff, stripes, tape, text } from '../stage/prints';
import { FACE, type G, type V2, blend, bush, dice, drawn, hoop, knob, lacquer, leafage, loft, pick, scroll, studs, upright } from './streetKit';

/** What stands on the pavement: lamps, benches, bins, boxes, bicycles, signs, cafe furniture. */

const IRON = 0x20272a;
const WARM = 0xffb671;

// ---------------------------------------------------------------- lamps

/** Turned cast-iron post: stepped base, beads, a slim tapering shaft. Top at `h`. */
function ironPost(m: Model, h: number, color: number, r = 0.055): void {
  const c = M.paint(color, { wear: 0.55, rough: 0.45 });
  m.lathe(
    [[0, 0], [0.2, 0], [0.2, 0.05], [0.17, 0.08], [0.165, 0.34], [0.18, 0.37], [0.18, 0.41], [0.13, 0.46], [0.095, 0.62], [0.105, 0.66], [0.105, 0.7], [0.075, 0.74], [r * 1.15, 1.05], [r, h * 0.6], [r * 0.82, h - 0.16], [r * 1.25, h - 0.14], [r * 1.25, h - 0.1], [r * 0.9, h - 0.07], [r * 1.1, h], [0, h]],
    c,
    { sides: 16 }
  );
  // Panels on the base and flutes up the shaft
  for (let i = 0; i < 8; i++) {
    const a = i * 45;
    const s = Math.sin((a * Math.PI) / 180);
    const k = Math.cos((a * Math.PI) / 180);
    m.box(0.07, 0.2, 0.012, c, { at: [s * 0.163, 0.11, k * 0.163], rot: [0, a, 0], bevel: 0.005 });
    m.tube([[s * r * 1.12, 1.08, k * r * 1.12], [s * r * 0.84, h - 0.2, k * r * 0.84]], 0.007, lacquer(color), { sides: 4 });
  }
}

/** Four-sided glass lantern on its seat at `at`; `lit` 0 = dead with a pane missing */
function lanternHead(m: Model, at: V3, color: number, lit: number, s = 1): void {
  const c = M.paint(color, { wear: 0.5, rough: 0.42 });
  const y = at[1];
  const lo = 0.105 * s;
  const hi = 0.18 * s;
  const h = 0.42 * s;
  m.lathe([[0, 0], [0.03, 0], [0.05, 0.03], [0.09, 0.05], [0.115, 0.075], [0.115, 0.09], [0, 0.09]], c, { at: [at[0], y - 0.01, at[2]], scale: s, sides: 12 });
  const y0 = y + 0.08 * s;
  const y1 = y0 + h;
  const pane = lit > 0 ? M.glow(0xffb468, 1.15 * lit) : M.glass(0xcfd8d0, 0.3, { wear: 0.9 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const [dx, dz] = [Math.round(Math.sin(a)), Math.round(Math.cos(a))];
    const p = (side: number, r: number, yy: number): V3 => [at[0] + dx * r + dz * side * r, yy, at[2] + dz * r - dx * side * r];
    m.tube([p(1, lo, y0), p(1, hi, y1)], 0.011 * s, c, { sides: 4 });
    m.tube([p(-1, lo, y0), p(1, lo, y0)], 0.012 * s, c, { sides: 4 });
    m.tube([p(-1, hi, y1), p(1, hi, y1)], 0.016 * s, c, { sides: 4 });
    m.tube([p(-1, lo + (hi - lo) * 0.72, y0 + h * 0.72), p(1, lo + (hi - lo) * 0.72, y0 + h * 0.72)], 0.006 * s, c, { sides: 4 });
    if (lit > 0 || i !== 0) {
      m.surface(1, 1, (u, v) => {
        const r = lo + (hi - lo) * v - 0.006;
        return p((u - 0.5) * 2 * 0.97, r, y0 + h * v);
      }, pane, { leaf: lit <= 0 });
    }
    // Hipped roof with a curved sweep, and a little crown along its edge
    m.surface(1, 4, (u, v) => {
      const r = hi * 1.14 * Math.pow(1 - v, 1.35) + 0.045 * s;
      return p((u - 0.5) * 2, r, y1 + 0.015 + v * 0.17 * s);
    }, c);
    m.box(0.03 * s, 0.035 * s, 0.01, c, { at: p(0, hi * 1.12, y1 + 0.02), rot: [0, i * 90, 0] });
    for (const q of [-1, 1]) knob(m, 0.013 * s, c, p(q, hi * 1.12, y1 + 0.03), 5);
  }
  m.box(hi * 2.3, 0.02, hi * 2.3, c, { at: [at[0], y1, at[2]], bevel: 0.006 });
  m.lathe([[0.05, 0], [0.055, 0.05], [0.075, 0.06], [0.06, 0.085], [0.02, 0.1], [0.012, 0.12], [0.026, 0.14], [0.02, 0.165], [0, 0.19]], c, { at: [at[0], y1 + 0.18 * s, at[2]], scale: s, sides: 10 });
  if (lit > 0) m.light([at[0], y0 + h * 0.45, at[2]], WARM, 2 * lit, 9);
  else m.lathe([[0.012, 0], [0.012, 0.06], [0.03, 0.1], [0.026, 0.16], [0, 0.18]], M.glass(0xc8c0b0, 0.4), { at: [at[0], y0, at[2]], scale: s, sides: 8 });
}

/** Street lamp with a four-sided glass lantern on a cast-iron post. `h` 3 to 4.5 m; `lit` 0 = dead and broken, 1 = normal */
export const lanternPost = prop((m, h: number = 3.4, color: number = IRON, lit: number = 1) => {
  ironPost(m, h, color);
  const c = lacquer(color);
  // Bar for the lamplighter's ladder, with ball ends
  m.tube([[-0.34, h - 0.32, 0], [0.34, h - 0.32, 0]], 0.012, c);
  for (const s of [-1, 1]) {
    knob(m, 0.024, c, [s * 0.35, h - 0.32, 0]);
    scroll(m, 0.1, 0.007, c, { at: [s * 0.14, h - 0.21, 0], flip: s < 0, turns: 1.3, from: -60 });
  }
  lanternHead(m, [0, h, 0], color, lit);
  m.solid(0.4, h * 0.9, 0.4);
});

/** Promenade lamp with opal globes on curled arms. `globes` 1, 2, 3 or 5 (the fifth on top) */
export const globeLamp = prop((m, h: number = 3.6, globes: number = 3, color: number = 0x2c4038, lit: number = 1) => {
  ironPost(m, h, color, 0.06);
  const c = lacquer(color);
  const globe = (x: number, y: number, z: number, r: number): void => {
    m.lathe([[0.03, -0.07], [0.055, -0.04], [0.085, 0], [0.085, 0.02], [0.06, 0.025]], c, { at: [x, y, z], sides: 14 });
    m.ball(r, lit > 0 ? M.glow(0xffcf98, 1.05 * lit) : M.glass(0xd8d4c8, 0.75), { at: [x, y + r * 0.93, z], sides: 18 });
    m.lathe([[0.05, 0], [0.045, 0.015], [0.014, 0.03], [0.018, 0.05], [0, 0.07]], M.polished(TINT.brass, { wear: 0.6 }), { at: [x, y + r * 1.87, z], sides: 10 });
  };
  const around = globes === 1 ? 0 : globes === 2 ? 2 : globes >= 5 ? 4 : 3;
  for (let i = 0; i < around; i++) {
    const a = (i / around) * 360 + (around === 2 ? 0 : 30);
    const k = Math.cos((a * Math.PI) / 180);
    const s = -Math.sin((a * Math.PI) / 180);
    const at = (r: number, y: number): V3 => [k * r, y, s * r];
    m.tube([at(0.04, h - 0.5), at(0.22, h - 0.62), at(0.44, h - 0.52), at(0.47, h - 0.34), at(0.46, h - 0.27)], 0.018, c, { segments: 14 });
    scroll(m, 0.12, 0.009, c, { at: at(0.18, h - 0.42), rot: [0, a, 0], turns: 1.4, from: 200 });
    globe(...at(0.46, h - 0.2), 0.13);
  }
  if (globes !== 2 && globes !== 3) globe(0, h + 0.07, 0, 0.16);
  else m.lathe([[0.05, 0], [0.07, 0.04], [0.03, 0.1], [0.045, 0.14], [0, 0.26]], c, { at: [0, h - 0.01, 0], sides: 12 });
  if (lit > 0) m.light([0, h + 0.05, 0], 0xffc98e, 2 * lit, 9.5);
  m.solid(0.4, h * 0.9, 0.4);
});

/** Swan-neck lamp: bent pipe with an enamel shade, reaching `reach` metres forward (+Z) */
export const swanLamp = prop((m, h: number = 4.2, reach: number = 1, shade: number = 0x3d5a50, lit: number = 1) => {
  const c = M.paint(0x3a4144, { wear: 0.6 });
  m.lathe([[0, 0], [0.16, 0], [0.16, 0.025], [0.09, 0.05], [0.085, 0.9], [0.095, 0.92], [0.095, 0.96], [0.06, 1], [0, 1]], c, { sides: 14 });
  for (let i = 0; i < 4; i++) m.cyl(0.014, 0.02, M.steel(0x8a8f92), { at: [Math.cos(i * 1.571 + 0.785) * 0.13, 0.03, Math.sin(i * 1.571 + 0.785) * 0.13], sides: 6 });
  m.box(0.1, 0.28, 0.02, M.paint(0x4a5256), { at: [0, 0.4, 0.085], bevel: 0.006 });
  m.tube([[0, 0.95, 0], [0, h - reach * 0.5, 0], [0, h - reach * 0.12, reach * 0.13], [0, h, reach * 0.5], [0, h - reach * 0.12, reach * 0.9], [0, h - reach * 0.32, reach]], 0.032, c, { segments: 28 });
  m.tube([[0, h - reach * 0.75, 0], [0, h - reach * 0.3, reach * 0.42]], 0.012, c);
  const y = h - reach * 0.32 - 0.3;
  const e = M.paint(shade, { wear: 0.35, rough: 0.28 });
  m.lathe([[0.27, 0], [0.275, 0.012], [0.2, 0.09], [0.1, 0.16], [0.06, 0.2], [0.06, 0.29], [0.035, 0.31], [0, 0.31]], e, { at: [0, y, reach], sides: 22 });
  m.lathe([[0.06, 0.17], [0.19, 0.085], [0.262, 0.012], [0.27, 0]], M.paint(0xc8c2b0, { rough: 0.3, wear: 0.2 }), { at: [0, y, reach], sides: 22 });
  if (lit > 0) {
    m.ball(0.07, M.glow(0xffd7a0, 3.2 * lit), { at: [0, y + 0.06, reach], sides: 12 });
    m.light([0, y - 0.12, reach], WARM, 2.6 * lit, 10, [0, -1, 0]);
  } else m.ball(0.07, M.glass(0xd8d8d0, 0.5), { at: [0, y + 0.06, reach], sides: 12 });
  m.solid(0.3, 2.4, 0.3);
});

/** The lantern on a wall bracket, 0.75 m deep; lamp centre near y = 0 */
export const wallLantern = prop((m, color: number = IRON, lit: number = 1) => {
  const c = M.paint(color, { wear: 0.5 });
  m.plate([[-0.05, -0.55], [0.05, -0.55], [0.07, -0.45], [0.05, 0.1], [0, 0.18], [-0.05, 0.1], [-0.07, -0.45]], 0.025, c, { bevel: 0.008 });
  studs(m, [[0, 0.08, 0.026], [0, -0.48, 0.026]], 0.012);
  m.tube([[0, -0.36, 0.02], [0, -0.34, 0.25], [0, -0.42, 0.44], [0, -0.33, 0.55], [0, -0.24, 0.55]], 0.016, c, { segments: 18 });
  scroll(m, 0.14, 0.01, c, { at: [0, -0.18, 0.17], rot: [0, -90, 0], turns: 1.5, from: 180 });
  scroll(m, 0.08, 0.008, c, { at: [0, -0.45, 0.17], rot: [0, -90, 0], turns: 1.3, from: 90, flip: true });
  lanternHead(m, [0, -0.24, 0.55], color, lit, 0.9);
});

// ---------------------------------------------------------------- sitting down

const PLAQUES = [
  ['For Grandma Halloran', 'who hated it here, and said so'],
  ['Eddo and Mags sat here', 'and did not speak, for a whole year'],
  ['In memory of the pigeon', 'nobody knows how it got on board'],
  ['Reserved for later', ''],
];

/** Park bench: iron ends with scrolls, wooden slats, a small brass plaque (`plaque` 0 to 3, -1 = none). Two slats go missing when `broken`. */
export const parkBench = prop((m, len: number = 1.7, wood: number = 0x6b4a2c, plaque: number = 0, broken: boolean = false) => {
  const c = M.cast(0x2a3230, { wear: 0.5 });
  const ends = len > 2.2 ? [-len / 2 + 0.12, 0, len / 2 - 0.12] : [-len / 2 + 0.12, len / 2 - 0.12];
  for (const x of ends) {
    m.tube([[x, 0.01, 0.27], [x, 0.18, 0.21], [x, 0.4, 0.23], [x, 0.435, 0.1], [x, 0.42, -0.14], [x, 0.6, -0.24], [x, 0.86, -0.31]], 0.02, c, { segments: 26, sides: 6 });
    m.tube([[x, 0.42, -0.14], [x, 0.22, -0.18], [x, 0.01, -0.3]], 0.02, c, { sides: 6 });
    m.tube([[x, 0.6, -0.23], [x, 0.66, -0.02], [x, 0.63, 0.2], [x, 0.55, 0.26], [x, 0.42, 0.21]], 0.017, c, { segments: 16, sides: 6 });
    scroll(m, 0.075, 0.009, c, { at: [x, 0.53, 0.05], rot: [0, 90, 0], turns: 1.6 });
    scroll(m, 0.07, 0.009, c, { at: [x, 0.2, 0.0], rot: [0, 90, 0], turns: 1.4, from: 120 });
    for (const z of [0.27, -0.3]) m.cyl(0.035, 0.015, c, { at: [x, 0, z] });
  }
  const plank = (y: number, z: number, tip: number, i: number): void => {
    if (broken && (i === 2 || i === 6)) return;
    const w = M.wood(blend(wood, i % 3 === 0 ? 0x8a7a68 : 0x2c1c10, 0.1 + (i % 4) * 0.06), { wear: 0.6 });
    m.box(len, 0.022, 0.062, w, { at: [0, y, z], rot: [tip, 0, i === 1 && broken ? 1.4 : 0], mid: true, bevel: 0.006 });
    for (const x of ends) m.lathe([[0.009, 0], [0.006, 0.004], [0, 0.005]], M.steel(0x8f948f), { at: [x, y + 0.01 * Math.cos((tip * Math.PI) / 180), z + 0.012 * Math.sin((tip * Math.PI) / 180)], rot: [tip, 0, 0], sides: 6 });
  };
  [0.2, 0.125, 0.05, -0.025, -0.1].forEach((z, i) => plank(0.462 - (i === 0 ? 0.008 : 0) - (i > 2 ? (i - 2) * 0.004 : 0), z, i === 0 ? 14 : 2, i));
  [[0.55, -0.185], [0.64, -0.215], [0.73, -0.24], [0.82, -0.262]].forEach(([y, z], i) => plank(y, z, 105 - 180 + 180, i + 5));
  if (plaque >= 0) {
    const [a, b] = PLAQUES[plaque % PLAQUES.length];
    m.print(
      drawn(`bench-plaque-${plaque}`, 224, 72, (g, w, h) => {
        g.fillStyle = '#a8853f';
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#4d3b17';
        g.lineWidth = 2;
        g.strokeRect(5, 5, w - 10, h - 10);
        text(g, a, w / 2, b ? 32 : 44, 20, '#2b2008', { align: 'center', font: FACE.serif, maxW: w - 24 });
        if (b) text(g, b, w / 2, 55, 15, '#2b2008', { align: 'center', font: FACE.serif, weight: 400, maxW: w - 20 });
      }),
      0.2, 0.064, { at: [0, 0.735, -0.222], rot: [-15, 0, 0] }
    );
  }
  m.solid(len, 0.48, 0.56, [0, 0, -0.02]);
});

/** Waiting-room bench: curved laths on steel frames, `seats` places with armrests between them. `double` = back to back */
export const platformBench = prop((m, seats: number = 4, color: number = 0x8a5a30, double: boolean = false) => {
  const len = seats * 0.56;
  const ply = M.wood(color, { wear: 0.5, rough: 0.4 });
  const st = M.steel(0x8d9294, { wear: 0.4 });
  for (const f of double ? [0, 180] : [0]) {
    const q = f === 0 ? 1 : -1;
    const dz = double ? 0.27 : 0;
    // Laths laid along the curve of a sitting back
    const pts: V2[] = [[0.3, 0.42], [0.25, 0.45], [0.1, 0.435], [-0.06, 0.425], [-0.14, 0.47], [-0.19, 0.6], [-0.23, 0.78], [-0.25, 0.88], [-0.28, 0.9]];
    const n = 15;
    for (let k = 0; k < n; k++) {
      const t = ((k + 0.5) / n) * (pts.length - 1.001);
      const i = Math.floor(t);
      const [a, b] = [pts[i], pts[i + 1]];
      const z = a[0] + (b[0] - a[0]) * (t - i) + dz;
      m.box(len, 0.052, 0.016, M.wood(blend(color, 0x2c1c10, m.random() * 0.25), { wear: 0.5, rough: 0.45 }), { at: [0, a[1] + (b[1] - a[1]) * (t - i), z * q], rot: [(Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 * q) / Math.PI, 0, 0], mid: true, bevel: 0.006 });
    }
    for (let i = 0; i <= seats; i++) {
      const x = -len / 2 + i * 0.56;
      m.tube([[x, 0.44, (0.22 + dz) * q], [x, 0.63, (0.2 + dz) * q], [x, 0.65, (-0.05 + dz) * q], [x, 0.62, (-0.17 + dz) * q]], 0.013, st, { corner: 0.04 });
      m.box(0.045, 0.02, 0.22, ply, { at: [x, 0.655, (0.07 + dz) * q], bevel: 0.008 });
    }
  }
  for (const x of [-len / 2 + 0.3, len / 2 - 0.3]) {
    m.tube([[x, 0.02, 0.24], [x, 0.4, 0.16], [x, 0.4, -0.12], [x, 0.02, double ? -0.24 : -0.2]], 0.018, st, { corner: 0.05 });
    m.box(0.07, 0.02, 0.6, st, { at: [x, 0, 0], bevel: 0.006 });
  }
  m.box(len - 0.2, 0.03, 0.05, st, { at: [0, 0.385, 0.05] });
  m.solid(len, 0.48, double ? 1.1 : 0.55);
});

// ---------------------------------------------------------------- bins, water, post, telephone

/** Slatted litter bin with a steel hood; `full` = nobody emptied it */
export const litterBin = prop((m, color: number = 0x35503f, full: boolean = false) => {
  const c = M.paint(color, { wear: 0.4 });
  m.lathe([[0, 0], [0.2, 0], [0.2, 0.68], [0.19, 0.68], [0.19, 0.018], [0, 0.018]], M.steel(0x5c6264, { wear: 0.6 }), { at: [0, 0.06, 0], sides: 18 });
  for (let i = 0; i < 16; i++) {
    const a = i * 22.5;
    m.box(0.055, 0.66, 0.014, c, { at: [Math.sin((a * Math.PI) / 180) * 0.222, 0.07, Math.cos((a * Math.PI) / 180) * 0.222], rot: [0, a, 0], bevel: 0.005 });
  }
  for (const y of [0.1, 0.68]) hoop(m, 0.232, 0.01, M.steel(0x7a8082), { at: [0, y, 0] });
  hoop(m, 0.205, 0.016, c, { at: [0, 0.745, 0] });
  for (let i = 0; i < 3; i++) m.tube([[Math.sin(i * 2.094) * 0.21, 0.7, Math.cos(i * 2.094) * 0.21], [Math.sin(i * 2.094) * 0.2, 0.92, Math.cos(i * 2.094) * 0.2]], 0.01, c);
  m.lathe([[0, 0.088], [0.11, 0.074], [0.2, 0.042], [0.236, 0.008], [0.24, 0], [0.245, 0.012], [0.21, 0.05], [0.12, 0.085], [0.03, 0.1], [0.02, 0.12], [0.03, 0.135], [0, 0.15]], c, { at: [0, 0.9, 0], sides: 20 });
  for (let i = 0; i < 3; i++) m.cyl(0.03, 0.06, c, { at: [Math.sin(i * 2.094) * 0.13, 0, Math.cos(i * 2.094) * 0.13] });
  m.print(drawn('bin-badge', 96, 96, (g, w, h, r) => {
    g.strokeStyle = g.fillStyle = '#d9cfa6';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(w / 2, h / 2, 40, 0, 7);
    g.stroke();
    text(g, 'Thank', w / 2, 46, 24, '#d9cfa6', { align: 'center' });
    text(g, 'you', w / 2, 68, 24, '#d9cfa6', { align: 'center' });
    scuff(g, w, h, r, 0.4);
  }), 0.11, 0.11, { at: [0, 0.42, 0.2315] });
  if (full) {
    const r = dice(4);
    for (let i = 0; i < 9; i++) loft(m, [{ at: [0, 0, 0], r: 0.004 }, { at: [0, 0.02, 0], r: 0.04 + r() * 0.02 }, { at: [0.01, 0.07, 0], r: 0.035 + r() * 0.03 }, { at: [0, 0.1, 0], r: 0.004 }], M.paper(pick([0xb8ae94, 0x8a6a44, 0x5e7a80, 0xa85a3a], r())), { at: [(r() - 0.5) * 0.24, 0.68 + r() * 0.06, (r() - 0.5) * 0.24], rot: [r() * 180, r() * 90, 0], sides: 6, steps: 3 });
  }
  m.solid(0.46, 1, 0.46);
});

/** Three sorting bins in one frame, with round, slotted and square holes and honest labels */
export const sortingBins = prop((m) => {
  const names: Array<[string, number]> = [['Paper', 0x3a5876], ['Tins', 0x8a6a2c], ['Not sure', 0x59624a]];
  m.box(1.3, 0.06, 0.44, M.paint(0x33393d), { at: [0, 0, 0], bevel: 0.01 });
  names.forEach(([word, color], i) => {
    const x = (i - 1) * 0.42;
    const c = M.paint(color, { wear: 0.55 });
    m.plate([[-0.2, 0], [0.2, 0], [0.2, 0.9], [-0.2, 0.9]], 0.02, c, { at: [x, 0.06, 0.185], holes: [i === 0 ? roundRect(0.28, 0.05, 0.02).map(([a, b]): V2 => [a, b + 0.76]) : i === 1 ? arc(0, 0.75, 0.08, 0, 337, 15) : roundRect(0.26, 0.17, 0.03).map(([a, b]): V2 => [a, b + 0.74])], bevel: 0.006 });
    m.box(0.4, 0.9, 0.34, M.paint(blend(color, 0x101010, 0.55)), { at: [x, 0.06, -0.01], bevel: 0.012 });
    const hood: V2[] = Array.from({ length: 7 }, (_, k) => [0.2 - (k / 6) * 0.4, 0.96 + Math.sin((k / 6) * Math.PI) * 0.07]);
    m.plate([...hood, [-0.2, 0.945], [0.2, 0.945]], 0.4, c, { at: [x - 0.2, 0, 0], rot: [0, 90, 0], bevel: 0.005 });
    m.print(drawn(`sort-${word}`, 160, 64, (g, w) => text(g, word, w / 2, 44, 40, '#ddd5be', { align: 'center', maxW: w - 8 })), 0.3, 0.12, { at: [x, 0.42, 0.207] });
  });
  m.solid(1.3, 1, 0.44);
});

/** Drinking fountain: enamelled pedestal with a bowl, brass spout, pedal and a step for children */
export const drinkingFountain = prop((m, color: number = 0x5f7f7a) => {
  const c = M.paint(color, { wear: 0.35, rough: 0.3 });
  m.lathe([[0, 0], [0.2, 0], [0.2, 0.04], [0.15, 0.07], [0.115, 0.14], [0.1, 0.5], [0.115, 0.66], [0.17, 0.74], [0.25, 0.79], [0.265, 0.83], [0.255, 0.86], [0.235, 0.855], [0.2, 0.81], [0.05, 0.785], [0, 0.785]], c, { sides: 24 });
  m.lathe([[0.03, 0.79], [0.2, 0.812], [0.238, 0.857], [0.252, 0.862]], M.ceramic(0xc4c2b6), { sides: 24 });
  m.cyl(0.025, 0.008, M.steel(0x6f7476), { at: [0, 0.79, 0] });
  const b = M.polished(TINT.brass, { wear: 0.6, rough: 0.25 });
  m.tube([[0, 0.82, -0.2], [0, 0.95, -0.2], [0, 0.985, -0.14], [0, 0.965, -0.09]], 0.011, b);
  m.cyl(0.018, 0.02, b, { at: [0, 0.95, -0.2] });
  m.tube([[0.07, 0.93, -0.21], [-0.07, 0.93, -0.21]], 0.007, b);
  m.box(0.1, 0.02, 0.14, M.steel(0x7f8588), { at: [0, 0.05, 0.22], rot: [-12, 0, 0] });
  m.box(0.34, 0.16, 0.26, M.wood(0x7a5a38, { wear: 0.8 }), { at: [0.42, 0, 0.1], bevel: 0.012 });
  m.print(drawn('fountain-step', 160, 60, (g, w) => text(g, 'Pim', w / 2, 46, 46, '#c98a24', { align: 'center', font: FACE.marker, tilt: -4 })), 0.2, 0.075, { at: [0.42, 0.085, 0.232] });
  m.solid(0.44, 0.87, 0.44);
});

/** Pillar post box, mustard and navy, with a slot, a door and an enamel plate about the next collection */
export const postBox = prop((m, color: number = 0xb07a20) => {
  const c = M.paint(color, { wear: 0.45, rough: 0.35 });
  const d = M.paint(0x232c3a, { wear: 0.5 });
  m.lathe([[0, 0], [0.27, 0], [0.27, 0.14], [0.245, 0.17], [0, 0.17]], d, { sides: 28 });
  m.lathe([[0.235, 0.17], [0.235, 1.28], [0.25, 1.3], [0.29, 1.32], [0.3, 1.35], [0.29, 1.38], [0.25, 1.4], [0.2, 1.45], [0.1, 1.49], [0, 1.5]], c, { sides: 28 });
  for (let i = 0; i < 20; i++) m.box(0.03, 0.03, 0.02, c, { at: [Math.sin(i * 0.314) * 0.262, 1.27, Math.cos(i * 0.314) * 0.262], rot: [0, i * 18, 0], bevel: 0.005 });
  // Slot under a hood
  m.box(0.24, 0.028, 0.03, M.rubber(0x0c0d0e), { at: [0, 1.12, 0.222], bevel: 0.004 });
  m.surface(8, 3, (u, v) => [Math.sin((u - 0.5) * 1.2) * (0.24 + v * 0.045), 1.185 - v * 0.025, Math.cos((u - 0.5) * 1.2) * (0.24 + v * 0.045)], c, { leaf: true });
  // Door, hinges, keyhole
  m.surface(8, 1, (u, v) => [Math.sin((u - 0.5) * 1.5) * 0.243, 0.26 + v * 0.74, Math.cos((u - 0.5) * 1.5) * 0.243], c);
  for (const y of [0.4, 0.84]) m.cyl(0.013, 0.09, d, { at: [-0.176, y, 0.166] });
  for (const e of [-0.75, 0.75]) m.tube([[Math.sin(e) * 0.241, 0.26, Math.cos(e) * 0.241], [Math.sin(e) * 0.241, 1, Math.cos(e) * 0.241]], 0.004, d, { sides: 4 });
  m.cyl(0.013, 0.006, M.polished(TINT.brass), { at: [0.135, 0.64, 0.202], rot: [90, 34, 0] });
  m.print(drawn('post-plate', 200, 236, (g, w, h) => {
    g.fillStyle = '#d6d0bc';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#232c3a';
    g.lineWidth = 4;
    g.strokeRect(7, 7, w - 14, h - 14);
    text(g, 'Post', w / 2, 54, 42, '#232c3a', { align: 'center' });
    lines(g, 'Letters for on board: collected daily by M. Rourke', w / 2, 86, w - 36, 18, '#232c3a', { align: 'center', font: FACE.sign });
    g.fillRect(24, 152, w - 48, 2);
    lines(g, 'Letters for Earth: next collection on arrival', w / 2, 178, w - 36, 18, '#8c3a28', { align: 'center', font: FACE.sign, weight: 700 });
  }), 0.2, 0.236, { at: [0, 0.82, 0.2465], bend: 0.246 });
  m.solid(0.5, 1.45, 0.5);
});

/** Wall telephone with a handset on a hook, a coin box, a shelf and a much-used number list; back at z = 0 */
export const wallPhone = prop((m, color: number = 0x2a3036) => {
  const c = M.plastic(color, { rough: 0.3 });
  m.box(0.24, 0.42, 0.1, c, { at: [0, 0, 0.05], mid: true, bevel: 0.025 });
  m.box(0.13, 0.12, 0.012, M.steel(0x9a9d9c), { at: [0.03, 0.09, 0.1], mid: true });
  for (let i = 0; i < 12; i++) m.box(0.026, 0.022, 0.012, M.plastic(0xc4beac), { at: [-0.002 + (i % 3) * 0.036, 0.128 - Math.floor(i / 3) * 0.028, 0.11], mid: true, bevel: 0.004 });
  m.box(0.1, 0.012, 0.02, M.steel(0xa0a4a4), { at: [0.03, 0.17, 0.1] });
  m.box(0.07, 0.05, 0.02, M.steel(0x7a7f80), { at: [0.04, -0.15, 0.1] });
  loft(m, [{ at: [-0.09, 0.17, 0.125], r: 0.005 }, { at: [-0.09, 0.165, 0.125], r: 0.028 }, { at: [-0.09, 0.13, 0.125], r: 0.026 }, { at: [-0.09, 0.1, 0.145], r: 0.013 }, { at: [-0.09, -0.02, 0.145], r: 0.013 }, { at: [-0.09, -0.05, 0.125], r: 0.026 }, { at: [-0.09, -0.085, 0.125], r: 0.028 }, { at: [-0.09, -0.09, 0.125], r: 0.005 }], M.plastic(0x15181a, { rough: 0.25 }), { sides: 10, steps: 16 });
  m.box(0.03, 0.02, 0.04, M.steel(0xa0a4a4), { at: [-0.09, 0.085, 0.11] });
  m.tube([[-0.09, -0.09, 0.12], [-0.13, -0.24, 0.12], [-0.05, -0.32, 0.1], [0, -0.21, 0.06]], 0.008, M.steel(0x767c7e), { segments: 18 });
});

/** Telephone booth: glazed on four sides, domed roof, lit sign, telephone inside, door left ajar */
export const phoneBooth = prop((m, color: number = 0x2b4a49, lit: number = 1) => {
  const c = M.paint(color, { wear: 0.35, rough: 0.36 });
  const w = 0.94;
  const h = 2.2;
  const p = w / 2 - 0.045;
  m.box(w + 0.06, 0.1, w + 0.06, M.stone(0x6d6a62), { bevel: 0.02 });
  for (const x of [-p, p]) for (const z of [-p, p]) m.box(0.09, h - 0.1, 0.09, c, { at: [x, 0.1, z], bevel: 0.014 });
  const glass = M.glass(0xb8c8c4, 0.14);
  const side = (pose: { at: V3; rot: V3 }, wide: number, handle: boolean): void => {
    const f = prop((s: Model) => {
      s.plate([[-wide / 2, 0], [wide / 2, 0], [wide / 2, 1.94], [-wide / 2, 1.94]], 0.035, c, { holes: [[[-wide / 2 + 0.07, 0.42], [wide / 2 - 0.07, 0.42], [wide / 2 - 0.07, 1.86], [-wide / 2 + 0.07, 1.86]]], bevel: 0.006 });
      s.box(wide - 0.16, 0.26, 0.012, c, { at: [0, 0.09, 0.035], bevel: 0.005 });
      s.box(wide - 0.14, 1.44, 0.006, glass, { at: [0, 0.42, 0.017], bevel: 0 });
      for (let i = 1; i < 6; i++) s.box(wide - 0.12, 0.018, 0.024, c, { at: [0, 0.42 + i * 0.24 - 0.009, 0.017], bevel: 0.004 });
      for (const x of [-wide / 2 + 0.2, wide / 2 - 0.2]) s.box(0.018, 1.46, 0.024, c, { at: [x, 0.42, 0.017], bevel: 0.004 });
      if (handle) s.tube([[wide / 2 - 0.04, 0.95, 0.035], [wide / 2 - 0.04, 0.96, 0.08], [wide / 2 - 0.04, 1.14, 0.08], [wide / 2 - 0.04, 1.15, 0.035]], 0.009, M.polished(TINT.brass), { corner: 0.02 });
    })();
    m.add(f, pose);
  };
  const wide = w - 0.18;
  side({ at: [-p + 0.017, 0.12, 0], rot: [0, -90, 0] }, wide, false);
  side({ at: [p - 0.017, 0.12, 0], rot: [0, 90, 0] }, wide, false);
  side({ at: [0, 0.12, -p], rot: [0, 180, 0] }, wide, false);
  // Door hinged on the left, pushed open a little
  const a = 24;
  const r = (a * Math.PI) / 180;
  side({ at: [-wide / 2 + (Math.cos(r) * wide) / 2, 0.12, p - 0.01 + (Math.sin(r) * wide) / 2], rot: [0, -a, 0] }, wide, true);
  // Head: lit sign on four sides, dome above
  m.box(w, 0.26, w, c, { at: [0, h - 0.06, 0], bevel: 0.016 });
  m.box(w + 0.07, 0.04, w + 0.07, c, { at: [0, h + 0.2, 0], bevel: 0.014 });
  m.surface(8, 8, (u, v) => {
    const x = (u - 0.5) * 2;
    const z = (0.5 - v) * 2;
    return [x * w * 0.5, h + 0.23 + 0.17 * Math.pow(Math.max(0, (1 - x * x * x * x) * (1 - z * z * z * z)), 0.6), z * w * 0.5];
  }, c);
  const sign = drawn('phone-sign', 256, 56, (g, gw, gh) => {
    g.fillStyle = '#d8c490';
    g.fillRect(0, 0, gw, gh);
    text(g, 'Telephone', gw / 2, 41, 40, '#0c1c1a', { align: 'center', font: FACE.serif, track: 3, maxW: gw - 20 });
  });
  for (let i = 0; i < 4; i++) m.print(sign, 0.7, 0.153, { at: [Math.sin(i * 1.5708) * (w / 2 + 0.003), h + 0.075, Math.cos(i * 1.5708) * (w / 2 + 0.003)], rot: [0, i * 90, 0], glow: 0.6 * lit, glowMode: 'steady' });
  // Inside
  m.box(0.56, 1.5, 0.03, M.paint(0x3a4042), { at: [0, 0.6, -p + 0.06] });
  m.add(wallPhone(), { at: [-0.06, 1.4, -p + 0.075] });
  m.box(0.44, 0.02, 0.18, M.wood(0x5a3c22), { at: [0, 1, -p + 0.17] });
  m.box(0.16, 0.035, 0.2, M.paper(0xb8ac88), { at: [0.12, 1.02, -p + 0.18], rot: [0, 12, 0], bevel: 0.004 });
  m.print(drawn('phone-note', 144, 176, (g, gw, gh, rnd) => {
    paper(g, gw, gh, rnd, '#d8cfae', 0.6);
    text(g, 'Earth', gw / 2, 36, 26, '#2a241a', { align: 'center' });
    lines(g, 'No answer.\nDo not hang up.\nThey may be in the bath.', gw / 2, 66, gw - 20, 17, '#2a241a', { align: 'center', font: FACE.hand });
    tape(g, gw / 2, 6, 50, 14, 3);
  }), 0.18, 0.22, { at: [0.18, 1.52, -p + 0.078], rot: [0, 0, -4] });
  if (lit > 0) {
    m.box(0.3, 0.02, 0.3, M.glow(0xffe6bc, 1.8 * lit), { at: [0, h - 0.085, 0] });
    m.light([0, h - 0.4, 0.1], 0xffdcae, 1.4 * lit, 4.5);
    m.light([0, h + 0.1, 0.8], 0xffdcae, 0.5 * lit, 3);
  }
  m.solid(w, h + 0.3, w);
});

/** One frame of a photo strip: who sat in the booth and what they did */
function snapshot(g: G, x: number, y: number, s: number, kind: number): void {
  g.save();
  g.beginPath();
  g.rect(x, y, s, s * 0.86);
  g.clip();
  g.fillStyle = '#b9b19c';
  g.fillRect(x, y, s, s);
  g.fillStyle = 'rgba(70,64,52,0.35)';
  for (let i = 0; i < 9; i++) g.fillRect(x + (i * s) / 8.5, y, s * 0.045, s);
  const robot = (cx: number, cy: number, k: number, tilt: number): void => {
    g.save();
    g.translate(cx, cy);
    g.rotate(tilt);
    g.fillStyle = '#d8d0b6';
    g.beginPath();
    g.roundRect(-k * 0.5, -k * 0.36, k, k * 0.72, k * 0.16);
    g.fill();
    g.fillRect(-k * 0.35, k * 0.42, k * 0.7, k);
    g.fillStyle = '#2b2a26';
    g.beginPath();
    g.roundRect(-k * 0.4, -k * 0.2, k * 0.8, k * 0.38, k * 0.12);
    g.fill();
    g.fillStyle = '#e9e2c8';
    for (const e of [-0.17, 0.17]) {
      g.beginPath();
      g.arc(k * e, 0, k * 0.075, 0, 7);
      g.fill();
    }
    g.restore();
  };
  const child = (cx: number, cy: number, k: number, tongue: boolean): void => {
    g.fillStyle = '#7a705a';
    g.beginPath();
    g.ellipse(cx, cy + k * 0.95, k * 0.6, k * 0.5, 0, 0, 7);
    g.fill();
    g.fillStyle = '#cdbf9f';
    g.beginPath();
    g.arc(cx, cy, k * 0.4, 0, 7);
    g.fill();
    g.fillStyle = '#3a3226';
    g.beginPath();
    g.arc(cx, cy - k * 0.12, k * 0.43, Math.PI * 1.02, Math.PI * 1.98);
    g.fill();
    for (const e of [-0.14, 0.14]) {
      g.beginPath();
      g.arc(cx + k * e, cy + k * 0.04, k * 0.04, 0, 7);
      g.fill();
    }
    g.fillStyle = tongue ? '#8a4a3c' : '#3a3226';
    g.beginPath();
    g.ellipse(cx, cy + k * 0.22, k * 0.09, tongue ? k * 0.1 : k * 0.025, 0, 0, 7);
    g.fill();
  };
  if (kind === 0) robot(x + s * 0.5, y + s * 0.42, s * 0.46, 0);
  if (kind === 1) robot(x + s * 0.44, y + s * 0.45, s * 0.46, -0.22);
  if (kind === 2) robot(x + s * 0.5, y + s * 0.86, s * 0.46, 0);
  if (kind === 4 || kind === 5) {
    robot(x + s * 0.66, y + s * 0.34, s * 0.4, kind === 5 ? 0.18 : 0);
    child(x + s * 0.27, y + s * 0.5, s * 0.36, kind === 5);
  }
  if (kind === 6) child(x + s * 0.5, y + s * 0.45, s * 0.5, true);
  g.restore();
}

/** Photo strips from the booth as a print; 0 = Pim and Patch, 1 = Patch by himself, trying */
export const photoStrip = (kind: number): ReturnType<typeof drawn> =>
  drawn(`photo-strip-${kind}`, 72, 248, (g, w, h, rnd) => {
    g.fillStyle = '#d8d2c0';
    g.fillRect(0, 0, w, h);
    (kind === 0 ? [4, 5, 6, 4] : [0, 1, 3, 2]).forEach((k, i) => snapshot(g, 6, 7 + i * 59, 60, k));
    g.globalCompositeOperation = 'multiply';
    paper(g, w, h, rnd, '#f0e6cc', 0.5);
    g.globalCompositeOperation = 'source-over';
  });

/** Photo booth with a pleated curtain, a stool, a lit header and sample strips by the slot */
export const photoBooth = prop((m, color: number = 0x3d5c60, curtain: number = 0x7a2f2a) => {
  const c = M.paint(color, { wear: 0.4, rough: 0.35 });
  const trim = M.steel(0x9a9d9c, { wear: 0.3 });
  const [w, h, d] = [1.8, 2, 0.78];
  m.box(w, 0.08, d, M.paint(0x2a2e32), { bevel: 0.01 });
  m.box(0.86, h - 0.08, d, c, { at: [-w / 2 + 0.43, 0.08, 0], bevel: 0.05 });
  m.box(0.05, h - 0.08, d, c, { at: [w / 2 - 0.025, 0.08, 0], bevel: 0.02 });
  m.box(w, h - 0.08, 0.04, M.paint(0x9a917a), { at: [0, 0.08, -d / 2 + 0.02] });
  m.box(w + 0.04, 0.09, d + 0.05, c, { at: [0, h, 0], bevel: 0.03 });
  m.box(0.92, 0.2, 0.05, c, { at: [0.42, h - 0.2, d / 2 - 0.025], bevel: 0.01 });
  for (const y of [0.34, 0.4, 0.46]) m.box(0.8, 0.014, 0.012, trim, { at: [-w / 2 + 0.43, y, d / 2 + 0.002], bevel: 0.004 });
  // Curtain on rings, drawn two thirds shut
  const cl = M.cloth(curtain, { wear: 0.4 });
  m.surface(44, 6, (u, v) => {
    const s = 0.02 + 0.014 * (1 - v);
    return [0.02 + u * 0.56 + Math.sin(u * 71) * 0.006, h - 0.22 - v * 1.05, d / 2 - 0.08 + Math.sin(u * 82) * s];
  }, cl, { leaf: true, sway: (_, v) => v * 0.25 });
  m.tube([[-0.04, h - 0.215, d / 2 - 0.08], [w / 2, h - 0.215, d / 2 - 0.08]], 0.009, trim);
  // Stool
  m.cyl(0.15, 0.05, M.leather(0x2a2624), { at: [0.45, 0.5, -0.02], bevel: 0.018 });
  m.cyl(0.02, 0.44, trim, { at: [0.45, 0.08, -0.02] }).cyl(0.13, 0.02, trim, { at: [0.45, 0.08, -0.02] });
  // Header
  m.box(1.5, 0.34, 0.2, c, { at: [0, h + 0.08, 0.1], bevel: 0.03 });
  m.print(drawn('photo-header', 384, 80, (g, gw, gh) => {
    g.fillStyle = '#d8b878';
    g.fillRect(0, 0, gw, gh);
    text(g, 'Photographs', gw * 0.44, 56, 50, '#4a1410', { align: 'center', font: FACE.script, maxW: 290 });
    g.fillStyle = '#3d5c60';
    g.beginPath();
    g.arc(gw - 48, 40, 27, 0, 7);
    g.fill();
    text(g, '4', gw - 48, 53, 36, '#f0dcae', { align: 'center', font: FACE.geo });
  }), 1.4, 0.292, { at: [0, h + 0.25, 0.202], glow: 0.6, glowMode: 'steady' });
  m.light([0, h + 0.25, 0.6], 0xffd9a0, 0.9, 3.5);
  // Machine side: mirror, slot, samples, coin box
  m.box(0.3, 0.42, 0.02, trim, { at: [-0.68, 1.15, d / 2 + 0.002], bevel: 0.006 });
  m.box(0.26, 0.38, 0.004, M.polished(0x9aa2a4, { rough: 0.08 }), { at: [-0.68, 1.17, d / 2 + 0.012], bevel: 0 });
  m.box(0.24, 0.3, 0.014, M.paint(0xb4aa8c), { at: [-0.27, 1.22, d / 2 + 0.002] });
  m.print(photoStrip(0), 0.075, 0.258, { at: [-0.325, 1.37, d / 2 + 0.019] });
  m.print(photoStrip(1), 0.075, 0.258, { at: [-0.215, 1.37, d / 2 + 0.019] });
  m.box(0.1, 0.26, 0.05, trim, { at: [-0.27, 0.72, d / 2 + 0.01], bevel: 0.012 });
  m.box(0.06, 0.2, 0.02, M.rubber(0x0e0f10), { at: [-0.27, 0.75, d / 2 + 0.028] });
  m.print(drawn('photo-rules', 160, 120, (g, gw, gh, rnd) => {
    paper(g, gw, gh, rnd, '#cfc6a8', 0.4);
    lines(g, '1. Sit.\n2. Smile.\n3. Robots: do your best.', 12, 30, gw - 20, 19, '#2b2620', { font: FACE.type, weight: 700 });
  }), 0.24, 0.18, { at: [-0.68, 0.98, d / 2 + 0.003] });
  m.box(0.6, 0.03, 0.02, M.glow(0xffeccc, 1.4), { at: [0.42, h - 0.24, -d / 2 + 0.06] });
  m.light([0.45, 1.6, 0.05], 0xffeccc, 0.8, 2.4);
  m.solid(w, h, d);
});

// ---------------------------------------------------------------- papers

const HEADLINES = [
  ['Heating: both sides speak', 'Upper deck "boiled", lower deck "in gloves"'],
  ['Tram on time again', 'Driver Winters: "It is a tram. It has a time."'],
  ['Soup returns', 'Committee thanks the public for its patience'],
];

/** Front page of the ship's paper as a print; `n` 0 to 2 */
export const frontPage = (n: number): ReturnType<typeof drawn> =>
  drawn(`front-page-${n}`, 208, 288, (g, w, h, rnd) => {
    paper(g, w, h, rnd, '#cfc5a6', 0.7);
    const ink = '#28241c';
    text(g, 'The Aegis Echo', w / 2, 34, 29, ink, { align: 'center', font: FACE.serif, maxW: w - 20 });
    g.fillStyle = ink;
    g.fillRect(12, 42, w - 24, 2);
    text(g, `Year ${12 - n}`, 14, 58, 14, ink, { font: FACE.serif, weight: 400 });
    text(g, 'Weather: none', w - 14, 58, 14, ink, { font: FACE.serif, weight: 400, align: 'right' });
    g.fillRect(12, 63, w - 24, 1);
    const [a, b] = HEADLINES[n % HEADLINES.length];
    let y = lines(g, a, 14, 90, w - 28, 25, ink, { font: FACE.serif, weight: 700, leading: 1.02 });
    y = lines(g, b, 14, y - 6, w - 28, 14, ink, { font: FACE.serif, weight: 400, leading: 1.15 });
    g.fillStyle = '#8f8668';
    g.fillRect(14, y - 4, w * 0.48, h - y - 16);
    g.fillStyle = '#5d553f';
    g.beginPath();
    if (n === 1) g.roundRect(24, y + 14, w * 0.38, 34, 8);
    else g.ellipse(14 + w * 0.24, y + 32, 24, 18, 0, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(40,36,28,0.55)';
    for (let r = y; r < h - 14; r += 6) g.fillRect(w * 0.58, r, w * 0.35 * (0.7 + rnd() * 0.3), 2);
  });

/** Folded newspapers in a heap, `n` high */
export const paperStack = prop((m, n: number = 12, page: number = 0) => {
  for (let i = 0; i < n; i++) m.box(0.3, 0.012, 0.21, M.paper(blend(0xb8ae90, 0x9a8f70, m.random())), { at: [(m.random() - 0.5) * 0.02, i * 0.012, (m.random() - 0.5) * 0.02], rot: [0, (m.random() - 0.5) * 6, 0], bevel: 0.004 });
  m.print(frontPage(page), 0.205, 0.284, { at: [0, n * 0.012 + 0.003, 0], rot: [-90, 90, 0] });
});

/** Newspaper stand: sloping racks of papers under a little tin roof, with a headline board in front */
export const newsStand = prop((m, color: number = 0x34506a) => {
  const c = M.paint(color, { wear: 0.6 });
  const wd = M.wood(0x6a4a2c, { wear: 0.6 });
  for (const s of [-1, 1]) m.plate([[-0.32, 0], [0.32, 0], [0.32, 0.62], [-0.12, 1.5], [-0.32, 1.5]], 0.03, c, { at: [s * 0.62 + 0.015, 0, 0], rot: [0, -90, 0], bevel: 0.006 });
  m.box(1.24, 1.42, 0.025, c, { at: [0, 0.06, -0.3] });
  m.box(1.24, 0.03, 0.6, wd, { at: [0, 0.12, 0] });
  [[0.42, 0.2, 0], [0.74, 0.06, 1], [1.06, -0.08, 2]].forEach(([y, z, row]) => {
    m.box(1.22, 0.02, 0.3, wd, { at: [0, y, z], rot: [38, 0, 0] });
    m.box(1.22, 0.05, 0.014, wd, { at: [0, y - 0.085, z + 0.118], rot: [38, 0, 0] });
    for (let i = 0; i < 4; i++) {
      if (row === 1 && i === 2) continue;
      m.add(paperStack(2 + ((i + row) % 3), (i + row) % 3), { at: [-0.44 + i * 0.295, y + 0.018, z], rot: [38, 0, 0], scale: [0.86, 1, 1] });
    }
  });
  m.surface(1, 5, (u, v) => [(u - 0.5) * 1.5, 1.56 + Math.sin(v * Math.PI) * 0.03 - v * 0.1 + 0.05, -0.34 + v * 0.86], c, { leaf: true, size: [1.5, 0.9] });
  m.box(1.5, 0.16, 0.014, c, { at: [0, 1.38, 0.515], bevel: 0.004 });
  m.print(drawn('news-fascia', 320, 40, (g, w) => text(g, 'Papers, comics, string', w / 2, 30, 30, '#ded3b4', { align: 'center', font: FACE.serif, maxW: w - 10 })), 1.24, 0.155, { at: [0, 1.46, 0.531] });
  for (const s of [-1, 1]) m.tube([[s * 0.61, 1.12, 0.06], [s * 0.7, 1.47, 0.5]], 0.012, M.steel(0x7a7f80));
  m.solid(1.3, 1.6, 0.66);
});

/** What a sponge leaves behind on a blackboard */
export function chalkDust(g: G, w: number, h: number, rnd: () => number, n = 7): void {
  for (let i = 0; i < n; i++) {
    const [x, y, r] = [rnd() * w, rnd() * h, w * (0.2 + rnd() * 0.3)];
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(205,205,195,${0.03 + rnd() * 0.04})`);
    s.addColorStop(1, 'rgba(205,205,195,0)');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
  }
}

/** Folding board on the pavement with chalked words, up to four short lines */
export const pavementBoard = prop((m, words: string = 'Soup today.\nSame as\nyesterday.', wood: number = 0x5a3c22) => {
  const f = M.wood(wood, { wear: 0.5 });
  for (const s of [1, -1]) {
    const pose = { at: [0, 0, s * 0.17] as V3, rot: [s > 0 ? -11 : -11, s > 0 ? 0 : 180, 0] as V3 };
    m.plate([[-0.29, 0], [-0.24, 0], [-0.24, 0.1], [0.24, 0.1], [0.24, 0], [0.29, 0], [0.29, 0.9], ...arc(0, 0.9, 0.29, 0, 180, 10).slice(1, -1).map(([x, y]): V2 => [x, 0.9 + (y - 0.9) * 0.35]), [-0.29, 0.9]], 0.022, f, pose);
    m.add(prop((b: Model) => {
      b.box(0.48, 0.74, 0.01, M.plastic(0x1c2225, { rough: 0.85, wear: 0.2 }), { at: [0, 0.14, 0.023], bevel: 0.002 });
      b.print(drawn(`board-${words}`, 192, 288, (g, w, h, rnd) => {
        chalkDust(g, w, h, rnd);
        const rows = words.split('\n');
        rows.forEach((r, i) => text(g, r, w / 2, h / 2 - (rows.length - 1) * 24 + i * 50 + 10, 38, i === 0 ? '#e8dfc6' : '#cfc9b6', { align: 'center', font: FACE.hand, maxW: w - 16, tilt: -1.5 }));
      }), 0.46, 0.69, { at: [0, 0.51, 0.0295] });
    })(), pose);
  }
  m.solid(0.55, 0.9, 0.4);
});

// ---------------------------------------------------------------- wheels

/** Spoked wheel standing upright, axle along Z, centre at the origin */
export const spokeWheel = prop((m, r: number = 0.33, tyre: number = 0.018, spokes: number = 18, rim: number = 0x9a9d9c) => {
  hoop(m, r - tyre, tyre, M.rubber(0x191a1b, { wear: 0.6 }), { rot: [90, 0, 0], n: 26, sides: 5 });
  hoop(m, r - tyre * 2.1, tyre * 0.55, M.steel(rim, { wear: 0.5 }), { rot: [90, 0, 0], n: 26, sides: 4 });
  m.cyl(0.02, 0.075, M.steel(0x8d9294), { at: [0, 0, -0.0375], rot: [90, 0, 0] });
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const b = a + (i % 2 ? 0.22 : -0.22);
    m.tube([[Math.cos(b) * 0.018, Math.sin(b) * 0.018, i % 4 < 2 ? 0.03 : -0.03], [Math.cos(a) * (r - tyre * 2), Math.sin(a) * (r - tyre * 2), 0]], 0.0016, M.steel(0xb0b4b4), { sides: 3 });
  }
});

/** Strip of bent sheet over a wheel, axle at the origin; angles in degrees */
function mudguard(m: Model, r: number, wide: number, from: number, to: number, color: number, at: V3): void {
  m.surface(3, 14, (u, v) => {
    const a = ((from + (to - from) * v) * Math.PI) / 180;
    const k = r + Math.cos((u - 0.5) * 2.4) * 0.012;
    return [at[0] + Math.cos(a) * k, at[1] + Math.sin(a) * k, at[2] + (0.5 - u) * wide];
  }, lacquer(color), { leaf: true });
}

/** Bicycle pointing along +X on its stand. `kind` 0 = town bike with a basket, 1 = racer, 2 = child's with stabilisers */
export const bicycle = prop((m, kind: number = 0, color: number = 0x7a3024) => {
  const c = lacquer(color);
  const st = M.polished(0xa8acac, { rough: 0.28 });
  const k = kind === 2 ? 0.62 : 1;
  const r = 0.33 * k;
  const bk: V3 = [-0.5 * k, r, 0];
  const fr: V3 = [0.54 * k, r, 0];
  const bb: V3 = [-0.06 * k, r * 0.86, 0];
  const seat: V3 = [-0.22 * k, r + 0.42 * k, 0];
  const head: V3 = [0.33 * k, r + 0.52 * k, 0];
  const low: V3 = [0.37 * k, r + 0.38 * k, 0];
  for (const w of [bk, fr]) m.add(spokeWheel(r, kind === 1 ? 0.012 : 0.02, kind === 2 ? 12 : 18), { at: w });
  const t = 0.015;
  m.tube([bb, seat], t, c).tube([bb, low], t * 1.15, c).tube([head, low], t * 1.25, c);
  if (kind === 1) m.tube([seat, head], t, c);
  else m.tube([[seat[0] * 0.75 + bb[0] * 0.25, seat[1] * 0.72 + bb[1] * 0.28, 0], [0.12 * k, r + 0.12 * k, 0], [low[0], low[1] + 0.05 * k, 0]], t, c, { segments: 12 });
  for (const z of [-0.045, 0.045]) {
    m.tube([[seat[0], seat[1] - 0.03, z * 0.3], [bk[0], bk[1], z]], 0.008, c);
    m.tube([[bb[0], bb[1], z * 0.6], [bk[0], bk[1], z]], 0.009, c);
    m.tube([[low[0] + 0.01, low[1] - 0.02, z * 0.7], [low[0] + 0.05 * k, r + 0.2 * k, z], [fr[0], fr[1], z]], 0.01, kind === 1 ? c : st, { segments: 8 });
  }
  // Saddle
  m.tube([seat, [seat[0] - 0.03, seat[1] + 0.13 * k, 0]], 0.012, st);
  loft(m, [{ at: [-0.15, 0, 0], r: [0.02, 0.01] }, { at: [-0.13, 0.005, 0], r: [0.09, 0.026] }, { at: [-0.05, 0.005, 0], r: [0.07, 0.026] }, { at: [0.06, 0.005, 0], r: [0.024, 0.02] }, { at: [0.13, 0, 0], r: [0.012, 0.012] }], M.leather(kind === 2 ? 0xa04a40 : 0x4a2a18), { at: [seat[0] - 0.02, seat[1] + 0.15 * k, 0], side: [0, 0, 1], sides: 10, steps: 10, scale: k });
  // Handlebar and stem
  const hb: V3 = [head[0] - 0.02, head[1] + 0.1 * k, 0];
  m.tube([head, hb], 0.012, st);
  const g = M.rubber(kind === 2 ? 0x8a7a30 : 0x2a1c14);
  for (const z of [-1, 1]) {
    const bar: V3[] = kind === 1
      ? [[hb[0], hb[1], 0], [hb[0] + 0.02, hb[1], z * 0.2], [hb[0] + 0.12, hb[1] - 0.02, z * 0.21], [hb[0] + 0.1, hb[1] - 0.13, z * 0.21], [hb[0], hb[1] - 0.14, z * 0.21]]
      : [[hb[0], hb[1], 0], [hb[0] + 0.03, hb[1] + 0.05 * k, z * 0.12 * k], [hb[0] - 0.06, hb[1] + 0.07 * k, z * 0.26 * k], [hb[0] - 0.2 * k, hb[1] + 0.05 * k, z * 0.28 * k]];
    m.tube(bar, 0.01, st, { segments: 14 });
    const e = bar[bar.length - 1];
    const f = bar[bar.length - 2];
    m.tube([[e[0] * 0.45 + f[0] * 0.55, e[1] * 0.45 + f[1] * 0.55, e[2]], [e[0] - 0.01, e[1], e[2]]], 0.015, g);
    m.tube([[hb[0] + 0.02, hb[1] + (kind === 1 ? -0.02 : 0.045 * k), z * 0.17 * k], [hb[0] - 0.08 * k, hb[1] + 0.02, z * 0.23 * k]], 0.005, st, { sides: 4 });
  }
  // Crank, chain and guard
  m.cyl(0.075 * k, 0.006, st, { at: [bb[0], bb[1], 0.05], rot: [90, 0, 0], sides: 18 });
  for (const s of [1, -1]) {
    m.tube([[bb[0], bb[1], s * 0.065], [bb[0] + s * 0.12 * k, bb[1] - s * 0.09 * k, s * 0.075]], 0.008, st);
    m.box(0.08 * k, 0.02, 0.06, M.rubber(0x1c1c1c), { at: [bb[0] + s * 0.12 * k, bb[1] - s * 0.09 * k - 0.01, s * 0.115] });
  }
  m.tube([[bb[0], bb[1] + 0.074 * k, 0.05], [bk[0], bk[1] + 0.03, 0.05]], 0.004, M.steel(0x3a3632), { sides: 4 });
  m.tube([[bb[0], bb[1] - 0.074 * k, 0.05], [bk[0], bk[1] - 0.03, 0.05]], 0.004, M.steel(0x3a3632), { sides: 4 });
  if (kind !== 1) {
    m.plate([...arc(0, 0, 0.09 * k, -90, 90, 8).map(([x, y]): V2 => [bb[0] + x, bb[1] + y]), [bk[0], bk[1] + 0.05], [bk[0] - 0.03, bk[1]], [bk[0], bk[1] - 0.05]], 0.012, c, { at: [0, 0, 0.056], bevel: 0.004 });
    mudguard(m, r + 0.015, 0.05, 40, 205, color, bk);
    mudguard(m, r + 0.015, 0.05, 20, 170, color, fr);
  }
  if (kind === 0) {
    // Wicker basket, lamp, carrier with a strapped parcel
    const w = M.cloth(0x8a6840, { wear: 0.6, rough: 0.7 });
    for (let i = 0; i < 7; i++) m.surface(24, 1, (u, v) => {
      const a = u * Math.PI * 2;
      const q = 1 + (i + v) * 0.035;
      const wob = 1 + (Math.sin(u * 75 + i * Math.PI) > 0 ? 0.018 : -0.012);
      return [0.52 + Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.6) * 0.11 * q * wob, r + 0.44 + (i + v) * 0.028, -Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.6) * 0.15 * q * wob];
    }, w, { closeU: true, leaf: true });
    m.box(0.2, 0.01, 0.28, w, { at: [0.52, r + 0.445, 0] });
    m.tube([[0.4, r + 0.62, 0.12], [0.33, r + 0.6, 0.06]], 0.005, st).tube([[0.4, r + 0.62, -0.12], [0.33, r + 0.6, -0.06]], 0.005, st);
    m.lathe([[0, -0.03], [0.02, -0.03], [0.035, 0], [0.04, 0.03], [0.036, 0.034]], st, { at: [0.47, r + 0.36, 0], rot: [90, 90, 0], sides: 12 });
    m.cyl(0.034, 0.004, M.glass(0xd8d4b8, 0.8), { at: [0.503, r + 0.36, 0], rot: [90, 90, 0] });
    m.box(0.3, 0.008, 0.12, st, { at: [-0.56, r + 0.37, 0] });
    for (const z of [-0.05, 0.05]) m.tube([[-0.66, r + 0.37, z], [bk[0], bk[1], z]], 0.006, st);
    m.box(0.22, 0.1, 0.15, M.paper(0x8a6a44), { at: [-0.56, r + 0.378, 0], bevel: 0.008 });
    m.box(0.226, 0.104, 0.012, M.cloth(0x3a4a5a), { at: [-0.56, r + 0.377, 0.03], bevel: 0 });
  }
  if (kind === 2) for (const z of [-1, 1]) {
    m.tube([[bk[0], bk[1], z * 0.05], [bk[0] - 0.02, 0.05, z * 0.2]], 0.006, st);
    m.cyl(0.05, 0.02, M.rubber(0x2a2a2a), { at: [bk[0] - 0.02, 0.05, z * 0.2 - 0.01], rot: [90, 0, 0] });
    // Streamers
    for (let i = 0; i < 4; i++) m.tube([[hb[0] - 0.13, hb[1] + 0.03, z * 0.18], [hb[0] - 0.18 - i * 0.01, hb[1] - 0.04, z * (0.19 + i * 0.012)], [hb[0] - 0.19, hb[1] - 0.12 - i * 0.01, z * (0.2 + i * 0.015)]], 0.003, M.plastic([0xb08a30, 0x4a7a80, 0xa85040, 0xc8c0a8][i]), { sides: 3 });
  }
  else m.tube([[bb[0] - 0.02, bb[1], -0.04], [bb[0] - 0.12, 0.01, -0.14]], 0.008, st);
});

/** Rack of steel hoops for bicycles, `n` places, 0.45 m apart along X; bikes stand across it */
export const bicycleRack = prop((m, n: number = 5) => {
  const st = M.steel(0x868c8e, { wear: 0.6 });
  const len = n * 0.45;
  for (const z of [-0.2, 0.2]) m.box(len + 0.2, 0.035, 0.05, st, { at: [0, 0, z], bevel: 0.008 });
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + i * 0.45;
    m.tube([[x, 0.02, 0.2], [x, 0.45, 0.2], [x, 0.62, 0.08], [x, 0.62, -0.08], [x, 0.45, -0.2], [x, 0.02, -0.2]], 0.016, st, { corner: 0.1 });
  }
  m.solid(len + 0.2, 0.6, 0.44);
});

/** Delivery trike pointing along +X: a painted box between two front wheels, with the shop's name on it */
export const deliveryTrike = prop((m, name: string = 'Crumbs', line: string = 'bread at your door by six', color: number = 0x35564e) => {
  const c = M.paint(color, { wear: 0.5, rough: 0.35 });
  const st = M.steel(0x8d9294);
  const r = 0.31;
  for (const z of [-0.45, 0.45]) {
    m.add(spokeWheel(r, 0.022, 16, 0xa07a34), { at: [0.55, r, z] });
    mudguard(m, r + 0.03, 0.07, 15, 165, blend(color, 0x101010, 0.3), [0.55, r, z]);
  }
  m.tube([[0.55, r, -0.45], [0.55, r, 0.45]], 0.014, st);
  m.add(spokeWheel(r, 0.022, 16, 0xa07a34), { at: [-0.72, r, 0] });
  mudguard(m, r + 0.03, 0.06, 40, 200, blend(color, 0x101010, 0.3), [-0.72, r, 0]);
  // Box with a lid, brass corners and a rail
  m.box(0.86, 0.56, 0.74, c, { at: [0.56, 0.4, 0], bevel: 0.02 });
  m.box(0.92, 0.05, 0.8, c, { at: [0.56, 0.96, 0], bevel: 0.018 });
  m.box(0.9, 0.03, 0.78, M.wood(0x5a3c24), { at: [0.56, 0.39, 0] });
  for (const x of [0.14, 0.98]) for (const z of [-0.36, 0.36]) m.box(0.03, 0.56, 0.03, M.polished(TINT.brass, { wear: 0.6 }), { at: [x, 0.4, z], bevel: 0.01 });
  hoop(m, 0.02, 0.006, st, { at: [0.99, 0.94, 0], rot: [90, 90, 0] });
  const side = drawn(`trike-${name}-${line}`, 256, 160, (g, w, h, rnd) => {
    g.strokeStyle = '#cdb272';
    g.lineWidth = 4;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.lineWidth = 1.5;
    g.strokeRect(15, 15, w - 30, h - 30);
    text(g, name, w / 2, 88, 62, '#d8c48c', { align: 'center', font: FACE.script, maxW: w - 50 });
    text(g, line, w / 2, 124, 19, '#cfc5a4', { align: 'center', font: FACE.serif, weight: 400, maxW: w - 44 });
    scuff(g, w, h, rnd, 0.25);
  });
  for (const s of [1, -1]) m.print(side, 0.78, 0.4875, { at: [0.56, 0.68, s * 0.3725], rot: [0, s > 0 ? 0 : 180, 0] });
  // Cycle half
  const f = lacquer(blend(color, 0x101010, 0.35));
  m.tube([[0.12, 0.48, 0], [-0.24, 0.3, 0], [-0.72, r, 0.05]], 0.018, f, { corner: 0.08 });
  m.tube([[-0.24, 0.3, 0], [-0.4, 0.78, 0]], 0.018, f).tube([[-0.38, 0.7, 0], [-0.72, r, 0.05]], 0.012, f).tube([[-0.38, 0.7, 0], [-0.72, r, -0.05]], 0.012, f);
  m.tube([[0.12, 0.62, 0], [-0.3, 0.42, 0]], 0.016, f);
  loft(m, [{ at: [-0.15, 0, 0], r: [0.02, 0.01] }, { at: [-0.13, 0.01, 0], r: [0.1, 0.03] }, { at: [-0.04, 0.005, 0], r: [0.08, 0.03] }, { at: [0.07, 0, 0], r: [0.028, 0.022] }, { at: [0.14, -0.005, 0], r: [0.012, 0.012] }], M.leather(0x5a331c), { at: [-0.42, 0.85, 0], side: [0, 0, 1], sides: 10, steps: 10 });
  m.tube([[0.13, 0.98, -0.3], [0.04, 1.03, -0.3], [0.02, 1.03, 0], [0.04, 1.03, 0.3], [0.13, 0.98, 0.3]], 0.014, M.polished(TINT.brass, { wear: 0.6 }), { corner: 0.05 });
  m.cyl(0.08, 0.008, st, { at: [-0.24, 0.3, 0.045], rot: [90, 0, 0], sides: 18 });
  for (const s of [1, -1]) {
    m.tube([[-0.24, 0.3, s * 0.06], [-0.24 + s * 0.12, 0.3 - s * 0.1, s * 0.07]], 0.009, st);
    m.box(0.09, 0.02, 0.07, M.rubber(0x1c1c1c), { at: [-0.24 + s * 0.12, 0.29 - s * 0.1, s * 0.115] });
  }
  m.lathe([[0, 0], [0.035, 0], [0.034, 0.02], [0.02, 0.035], [0, 0.04]], M.polished(TINT.brass), { at: [0.03, 1.035, 0.18], sides: 12 });
  m.solid(0.95, 1, 0.95, [0.55, 0, 0]).solid(0.8, 0.85, 0.3, [-0.45, 0, 0]);
});

/** Coach-built pram, handle towards -X. `load` 0 = made up with a blanket, 1 = used for shopping: soup and a cabbage */
export const pram = prop((m, color: number = 0x2c3a52, load: number = 0) => {
  const c = M.paint(color, { wear: 0.35, rough: 0.25 });
  const st = M.polished(0xa8acac, { rough: 0.25 });
  for (const [x, r] of [[-0.3, 0.25], [0.33, 0.21]]) for (const z of [-0.2, 0.2]) m.add(spokeWheel(r, 0.014, 14), { at: [x, r, z] });
  for (const z of [-0.2, 0.2]) m.tube([[-0.3, 0.25, z * 0.9], [-0.36, 0.4, z * 0.8], [-0.1, 0.42, z * 0.8], [0.2, 0.4, z * 0.8], [0.4, 0.38, z * 0.8], [0.33, 0.21, z * 0.9]], 0.009, st, { segments: 26 });
  // Tub: boat-shaped shell with a rolled rim
  const rim = (a: number): V2 => [Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.72) * 0.46, Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.72) * 0.21];
  const lift = (x: number): number => 0.06 * Math.pow(x / 0.46, 2);
  m.surface(30, 9, (u, v) => {
    const a = -u * Math.PI * 2;
    const [x, z] = rim(a);
    const k = 0.32 + 0.68 * Math.sin(Math.min(1, v * 1.02) * Math.PI * 0.5);
    return [x * k, 0.45 + v * v * (0.3 + lift(x)) + (1 - k) * 0.0, z * k];
  }, c, { closeU: true });
  m.surface(30, 1, (u, v) => { const [x, z] = rim(u * Math.PI * 2); return [x * (0.32 + 0.66 * v), 0.47 + v * (0.27 + lift(x)), z * (0.32 + 0.66 * v)]; }, M.cloth(0xb8ac90), { closeU: true });
  m.tube(Array.from({ length: 24 }, (_, i): V3 => { const [x, z] = rim((i / 24) * Math.PI * 2); return [x, 0.752 + lift(x), z]; }), 0.012, st, { closed: true, segments: 40 });
  m.print(drawn('pram-line', 200, 32, (g, w) => {
    g.strokeStyle = '#c9b06a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(4, 8);
    g.quadraticCurveTo(w / 2, 34, w - 4, 8);
    g.stroke();
  }), 0.6, 0.1, { at: [0, 0.66, 0.206], rot: [-14, 0, 0] });
  // Hood: folding ribs with cloth stretched between them
  const hood = M.cloth(blend(color, 0x0c0c10, 0.25), { wear: 0.4 });
  m.surface(14, 12, (u, v) => {
    const a = (0.02 + u * 0.96) * Math.PI;
    const t = (12 + v * 128) * (Math.PI / 180);
    const sag = 1 - 0.035 * Math.abs(Math.sin(v * Math.PI * 4));
    const rr = 0.4 * sag;
    const s = Math.sin(a);
    return [0.12 + Math.cos(t) * s * rr * 0.95, 0.79 + Math.sin(t) * s * rr * 0.95, Math.cos(a) * 0.215];
  }, hood, { leaf: true });
  for (let i = 0; i <= 4; i++) {
    const t = (12 + i * 32) * (Math.PI / 180);
    m.tube(Array.from({ length: 11 }, (_, k): V3 => { const a = (k / 10) * Math.PI; return [0.12 + Math.cos(t) * Math.sin(a) * 0.384, 0.79 + Math.sin(t) * Math.sin(a) * 0.384, Math.cos(a) * 0.218]; }), 0.005, st, { segments: 18, sides: 4 });
  }
  for (const z of [-0.2, 0.2]) m.tube([[-0.42, 0.74, z * 0.7], [-0.62, 0.9, z * 0.9], [-0.68, 0.95, z * 0.9]], 0.009, st);
  m.tube([[-0.68, 0.95, -0.2], [-0.68, 0.95, 0.2]], 0.014, M.leather(0x2a1c14));
  if (load === 0) {
    loft(m, [{ at: [-0.42, 0.76, 0], r: [0.1, 0.01] }, { at: [-0.36, 0.78, 0], r: [0.17, 0.05] }, { at: [-0.12, 0.79, 0], r: [0.2, 0.06] }, { at: [0.08, 0.79, 0], r: [0.2, 0.055] }, { at: [0.12, 0.78, 0], r: [0.18, 0.01] }], M.cloth(0x5a6e7c), { side: [0, 0, 1] });
    loft(m, [{ at: [0.16, 0.78, 0], r: [0.1, 0.01] }, { at: [0.2, 0.81, 0], r: [0.14, 0.045] }, { at: [0.3, 0.83, 0], r: [0.13, 0.045] }, { at: [0.36, 0.84, 0], r: [0.08, 0.01] }], M.cloth(0xc4bda8), { side: [0, 0, 1] });
  } else {
    for (const [x, z] of [[-0.3, 0.05], [-0.28, -0.07], [-0.19, 0.09], [-0.17, -0.03], [-0.07, 0.06], [-0.05, -0.08]]) {
      m.cyl(0.042, 0.11, M.steel(0xa4a8a6), { at: [x, 0.72, z], rot: [m.random() * 14 - 7, m.random() * 90, m.random() * 14 - 7], bevel: 0.004 });
      m.cyl(0.0425, 0.08, M.paper(0x8a3f2c), { at: [x, 0.735, z], open: true });
    }
    m.ball(0.095, M.leaf(0x6f8a4a), { at: [0.1, 0.8, 0.02], sides: 12 });
    leafage(m, [0.1, 0.8, 0.02], [0.1, 0.08, 0.1], 16, [0x7a9450, 0x5f7a40], 0.11, dice(3), 0.6);
  }
  m.solid(0.95, 0.8, 0.46);
});

// ---------------------------------------------------------------- green things

const PLASTIC_GREENS = [0x4c6a3a, 0x5c7a42, 0x3c5a36, 0x6a8048];

/**
 * Street planter with plastic plants (Patch waters them). `kind` 0 = round tub, 1 = long trough, 2 = tall urn;
 * `plant` 0 = bare soil, 1 = clipped ball, 2 = flowers, 3 = small cone tree
 */
export const planter = prop((m, kind: number = 0, color: number = 0x7a7466, plant: number = 1) => {
  const c = kind === 1 ? M.wood(color, { wear: 0.6 }) : M.stone(color, { wear: 0.4 });
  let y = 0.5;
  let r: V2 = [0.3, 0.3];
  if (kind === 0) {
    m.lathe([[0, 0], [0.26, 0], [0.28, 0.03], [0.33, 0.4], [0.37, 0.42], [0.375, 0.5], [0.36, 0.52], [0.31, 0.52], [0.3, 0.44], [0, 0.44]], c, { sides: 26 });
    y = 0.45;
  } else if (kind === 1) {
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) m.box(1.3, 0.105, 0.03, c, { at: [0, 0.07 + i * 0.11, s * 0.2], bevel: 0.006 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.box(0.03, 0.105, 0.4, c, { at: [s * 0.65, 0.07 + i * 0.11, 0], bevel: 0.006 });
    for (const x of [-0.65, 0.65]) for (const z of [-0.21, 0.21]) m.box(0.06, 0.54, 0.05, M.paint(0x3a4144), { at: [x, 0, z], bevel: 0.008 });
    m.box(1.28, 0.02, 0.38, M.soil(0x3a2a1c), { at: [0, 0.43, 0] });
    r = [0.58, 0.17];
    y = 0.45;
  } else {
    m.lathe([[0, 0], [0.2, 0], [0.2, 0.06], [0.13, 0.1], [0.075, 0.16], [0.075, 0.22], [0.14, 0.27], [0.25, 0.38], [0.29, 0.55], [0.27, 0.64], [0.34, 0.69], [0.35, 0.73], [0.29, 0.73], [0.25, 0.66], [0, 0.66]], c, { sides: 26 });
    for (const s of [-1, 1]) scroll(m, 0.09, 0.014, c, { at: [s * 0.32, 0.55, 0], flip: s < 0, turns: 1.2, from: -120 });
    y = 0.67;
    r = [0.24, 0.24];
  }
  if (kind !== 1) m.lathe([[r[0], 0], [r[0] * 0.6, 0.025], [0, 0.03]], M.soil(0x3a2a1c), { at: [0, y - 0.01, 0], sides: 18 });
  const rnd = dice(kind * 7 + plant);
  const spots: number[] = kind === 1 ? [-0.44, 0, 0.44] : [0];
  for (const x of spots) {
    if (plant === 1) {
      m.tube([[x, y - 0.02, 0], [x + 0.01, y + 0.24, 0]], 0.018, M.wood(0x5a4330));
      bush(m, [x, y + 0.38, 0], [0.22, 0.22, 0.22], kind === 1 ? 70 : 130, PLASTIC_GREENS, 0.085, rnd);
    } else if (plant === 2) {
      const n = kind === 1 ? 16 : 30;
      leafage(m, [x, y + 0.03, 0], [kind === 1 ? 0.22 : r[0], 0.12, kind === 1 ? 0.16 : r[1]], n * 2, PLASTIC_GREENS, 0.14, rnd, 0.7);
      const hue = pick([0xb0563c, 0xb88f3a, 0xa8788c, 0xc0b8a0], rnd());
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.28;
        const k = Math.sqrt(rnd()) * (kind === 1 ? 0.2 : r[0] * 0.95);
        const p: V3 = [x + Math.cos(a) * k, y + 0.16 + rnd() * 0.14, Math.sin(a) * k * (kind === 1 ? 0.75 : 1)];
        m.tube([[p[0] * 0.92 + x * 0.08, y, p[2] * 0.8], p], 0.003, M.plastic(0x5a7a42), { sides: 3 });
        for (let q = 0; q < 5; q++) m.surface(1, 1, (u, v) => [(u - 0.5) * 0.03 * (0.5 + v), v * 0.012, v * 0.035], M.leaf(hue), { at: p, rot: [0, q * 72 + a * 50, 0], leaf: true });
        knob(m, 0.008, M.plastic(0xc09a3c), [p[0], p[1] + 0.006, p[2]], 4);
      }
    } else if (plant === 3) {
      m.tube([[x, y - 0.02, 0], [x, y + 0.2, 0]], 0.022, M.wood(0x5a4330));
      for (let i = 0; i < 5; i++) bush(m, [x, y + 0.24 + i * 0.16, 0], [0.25 - i * 0.045, 0.14, 0.25 - i * 0.045], 40 - i * 6, PLASTIC_GREENS, 0.1 - i * 0.008, rnd);
    }
  }
  if (kind === 1) m.solid(1.36, 0.55, 0.46);
  else m.solid(0.6, y + (plant === 1 || plant === 3 ? 0.55 : 0.05), 0.6);
});

// ---------------------------------------------------------------- cafe

/** Parasol, `r` metres across half its width, in two colours of canvas; `open` false = furled and tied */
export const parasol = prop((m, r: number = 1.15, a: number = 0xb8a987, b: number = 0x4a6a62, open: boolean = true) => {
  const pole = M.wood(0x7a5a38, { wear: 0.5 });
  m.lathe([[0, 0], [0.26, 0], [0.27, 0.03], [0.26, 0.07], [0.07, 0.1], [0.045, 0.12], [0.045, 0.34], [0, 0.34]], M.cast(0x3a4144), { sides: 20 });
  upright(m, () => m.cyl(0.024, 2.2, pole, { at: [0, 0.1, 0] }));
  m.box(0.03, 0.05, 0.05, M.polished(TINT.brass), { at: [0, 1.1, 0.03] });
  m.lathe([[0.028, 0], [0.04, 0.02], [0.025, 0.05], [0.03, 0.075], [0, 0.1]], pole, { at: [0, 2.44, 0], sides: 10 });
  const n = 8;
  if (open) {
    for (let i = 0; i < n; i++) {
      const cl = M.cloth(i % 2 ? b : a, { wear: 0.5 });
      const at = (u: number, v: number): V3 => {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        const e = Math.sin(u * Math.PI);
        const x = (Math.sin(a0) * (1 - u) + Math.sin(a1) * u) * r * v;
        const z = (Math.cos(a0) * (1 - u) + Math.cos(a1) * u) * r * v;
        const s = 1 - 0.05 * e * v * v;
        return [x * s, 2.46 - Math.pow(v, 1.35) * 0.42 - e * 0.045 * Math.sin(v * Math.PI), z * s];
      };
      m.surface(6, 6, (u, v) => at(u, 0.02 + v * 0.98), cl, { leaf: true, sway: (_, v) => v * 0.12 });
      m.surface(12, 2, (u, v) => {
        const p = at(u, 1);
        const drop = 0.16 - 0.05 * Math.abs(Math.sin(u * Math.PI * 3)) * -1;
        return [p[0] * (1 + v * 0.015), p[1] - v * drop, p[2] * (1 + v * 0.015)];
      }, cl, { leaf: true, sway: (_, v) => 0.12 + v * 0.3 });
      const t = (i / n) * Math.PI * 2;
      m.tube([[Math.sin(t) * 0.03, 2.43, Math.cos(t) * 0.03], [Math.sin(t) * r * 0.55, 2.24, Math.cos(t) * r * 0.55], [Math.sin(t) * r * 0.99, 2.03, Math.cos(t) * r * 0.99]], 0.007, pole, { sides: 4 });
      m.tube([[Math.sin(t) * 0.03, 1.86, Math.cos(t) * 0.03], [Math.sin(t) * r * 0.55, 2.23, Math.cos(t) * r * 0.55]], 0.006, pole, { sides: 4 });
    }
    m.cyl(0.04, 0.05, M.polished(TINT.brass, { wear: 0.6 }), { at: [0, 1.83, 0] });
  } else {
    m.surface(32, 9, (u, v) => {
      const t = -u * Math.PI * 2;
      const fold = 1 + 0.32 * Math.cos(t * n);
      const k = (0.028 + 0.085 * Math.pow(v, 0.7) - (v > 0.72 && v < 0.82 ? 0.045 : 0) + (v > 0.9 ? 0.02 : 0)) * fold;
      return [Math.cos(t) * k, 2.44 - v * 1.2, Math.sin(t) * k];
    }, M.cloth(a, { wear: 0.5 }), { closeU: true, leaf: true });
    hoop(m, 0.075, 0.009, M.cloth(b), { at: [0, 1.52, 0] });
  }
  m.solid(0.5, 0.35, 0.5);
});

/** Small round cafe table on a cast-iron foot */
export const cafeTable = prop((m, r: number = 0.32, top: number = 0xb4aea0) => {
  const c = M.cast(0x22292a, { wear: 0.4 });
  m.cyl(r, 0.022, M.stone(top, { rough: 0.3, wear: 0.4 }), { at: [0, 0.72, 0], sides: 30, bevel: 0.005 });
  m.lathe([[r - 0.01, 0], [r + 0.008, 0], [r + 0.008, 0.026], [r - 0.004, 0.026]], M.polished(TINT.brass, { wear: 0.7, rough: 0.3 }), { at: [0, 0.717, 0], sides: 30 });
  m.lathe([[0, 0.7], [0.12, 0.72], [0.12, 0.71], [0.035, 0.66], [0.03, 0.48], [0.045, 0.45], [0.045, 0.42], [0.026, 0.38], [0.03, 0.2], [0.05, 0.17], [0.05, 0.13], [0, 0.12]].reverse() as V2[], c, { sides: 14 });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5;
    const p = (q: number, y: number): V3 => [Math.sin(a) * q, y, Math.cos(a) * q];
    m.tube([p(0.02, 0.17), p(0.13, 0.15), p(0.2, 0.06), p(0.29, 0.02)], 0.017, c, { segments: 12 });
    m.cyl(0.024, 0.014, c, { at: p(0.29, 0) });
  }
  m.solid(r * 1.8, 0.74, r * 1.8);
});

/** Bistro chair: bent steel rod, round slatted seat, curled back */
export const cafeChair = prop((m, color: number = 0x3f5f57) => {
  const c = lacquer(color, 0.6);
  hoop(m, 0.19, 0.011, c, { at: [0, 0.445, 0] });
  for (let i = 0; i < 6; i++) {
    const z = -0.14 + i * 0.056;
    m.box(Math.sqrt(0.19 * 0.19 - z * z) * 2, 0.012, 0.042, c, { at: [0, 0.446, z], bevel: 0.004 });
  }
  for (const s of [-1, 1]) {
    m.tube([[s * 0.19, 0.01, 0.2], [s * 0.15, 0.44, 0.12]], 0.01, c);
    m.tube([[s * 0.2, 0.01, -0.24], [s * 0.16, 0.44, -0.12], [s * 0.165, 0.62, -0.17]], 0.01, c, { segments: 10 });
  }
  m.tube([[-0.165, 0.62, -0.17], [-0.17, 0.8, -0.21], [-0.1, 0.9, -0.235], [0, 0.92, -0.24], [0.1, 0.9, -0.235], [0.17, 0.8, -0.21], [0.165, 0.62, -0.17]], 0.01, c, { segments: 24 });
  for (const s of [-1, 1]) scroll(m, 0.075, 0.006, c, { at: [s * 0.08, 0.74, -0.2], rot: [-12, 0, 0], flip: s > 0, turns: 1.5, from: -90 });
  m.tube([[-0.16, 0.58, -0.155], [0.16, 0.58, -0.155]], 0.007, c);
  hoop(m, 0.165, 0.006, c, { at: [0, 0.2, 0] });
});

/** Cafe chairs stacked `n` high for the night */
export const cafeChairStack = prop((m, n: number = 4, color: number = 0x3f5f57) => {
  for (let i = 0; i < n; i++) m.add(cafeChair(color), { at: [0, i * 0.09, i * 0.035], rot: [0, (m.random() - 0.5) * 3, 0] });
  m.solid(0.44, 0.9 + n * 0.09, 0.5);
});

// ---------------------------------------------------------------- the road itself

const LID_WORDS = ['Aegis-IX drains', 'Water, grey', 'Tram signals', 'Please do not look'];

/** Cast-iron cover flush with the deck, 0.7 m across, with raised lettering; `words` 0 to 3 */
export const manholeCover = prop((m, words: number = 0) => {
  const c = M.cast(0x3c4143, { wear: 0.7 });
  m.lathe([[0, 0], [0.38, 0], [0.38, 0.012], [0.345, 0.016], [0.342, 0.006], [0.33, 0.006], [0.328, 0.018], [0, 0.018]], c, { sides: 32 });
  for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) {
    const x = (i - 4) * 0.044;
    const z = (k - 4) * 0.044;
    if (Math.hypot(x, z) < 0.185) m.box(0.03, 0.008, 0.011, c, { at: [x, 0.017, z], rot: [0, (i + k) % 2 ? 45 : -45, 0], bevel: 0 });
  }
  hoop(m, 0.2, 0.006, c, { at: [0, 0.018, 0], n: 28 });
  hoop(m, 0.31, 0.007, c, { at: [0, 0.018, 0], n: 32 });
  for (const s of [-1, 1]) m.box(0.07, 0.004, 0.03, M.rubber(0x0c0d0e), { at: [s * 0.255, 0.0175, 0], rot: [0, 90, 0], bevel: 0 });
  m.print(drawn(`lid-${words}`, 256, 256, (g, w) => {
    const s = LID_WORDS[words % LID_WORDS.length];
    g.translate(w / 2, w / 2);
    for (const half of [0, Math.PI]) {
      g.save();
      g.rotate(half);
      const step = 0.165;
      [...s].forEach((ch, i) => {
        g.save();
        g.rotate((i - (s.length - 1) / 2) * step);
        text(g, ch, 0, -85, 25, '#8b9192', { align: 'center' });
        g.restore();
      });
      g.restore();
    }
  }), 0.68, 0.68, { at: [0, 0.0205, 0], rot: [-90, 0, 0] });
});

/** Kerb stones along X with a worn top, 0.12 m high and 0.25 m deep */
export const kerb = prop((m, len: number = 3, color: number = 0x77756c) => {
  const n = Math.max(1, Math.round(len / 0.75));
  for (let i = 0; i < n; i++) m.box(len / n - 0.008, 0.12, 0.25, M.stone(blend(color, i % 2 ? 0x5a5850 : 0x8a887e, 0.25 * m.random()), { wear: 0.6 }), { at: [-len / 2 + ((i + 0.5) * len) / n, 0, (m.random() - 0.5) * 0.008], rot: [0, (m.random() - 0.5) * 0.5, 0], bevel: 0.022 });
});

/** Quarter-round kerb for a corner; centre of the circle at the origin, curve in +X +Z */
export const kerbCorner = prop((m, r: number = 1.2, color: number = 0x77756c) => {
  const n = Math.max(3, Math.round((r * 1.57) / 0.5));
  for (let i = 0; i < n; i++) {
    const [a0, a1] = [(i / n) * 90 + 0.25, ((i + 1) / n) * 90 - 0.25];
    m.plate([...arc(0, 0, r, a0, a1, 5), ...arc(0, 0, r - 0.25, a1, a0, 5)], 0.12, M.stone(blend(color, 0x5a5850, m.random() * 0.3), { wear: 0.6 }), { rot: [90, 0, 0], at: [0, 0.12, 0], bevel: 0.015 });
  }
});

/** Cast bollard, 0.9 m */
export const bollard = prop((m, color: number = 0x2a3230) => {
  m.lathe([[0, 0], [0.12, 0], [0.12, 0.05], [0.09, 0.08], [0.08, 0.12], [0.065, 0.62], [0.08, 0.64], [0.08, 0.67], [0.06, 0.7], [0.075, 0.76], [0.085, 0.8], [0.07, 0.86], [0.03, 0.89], [0, 0.895]], M.cast(color, { wear: 0.6 }), { sides: 16 });
  m.lathe([[0.0785, 0.4], [0.076, 0.48]], M.paint(0xb8b09a), { sides: 16 });
  m.solid(0.2, 0.9, 0.2);
});

/** What the round, square and three-cornered signs of the ship say */
export const SIGNS = ['gap', 'tram', 'slow', 'mopping', 'no horses', 'sleepers', 'one way', 'crossing'] as const;
export type SignKind = (typeof SIGNS)[number];

function signFace(kind: SignKind): ReturnType<typeof drawn> {
  return drawn(`road-sign-${kind}`, 192, 192, (g, w, h, rnd) => {
    const cream = '#d8d0ba';
    const navy = '#2c4058';
    const ink = '#1f2324';
    const disc = (fill: string, rim: string, band = 16): void => {
      g.fillStyle = rim;
      g.beginPath();
      g.arc(96, 96, 95, 0, 7);
      g.fill();
      g.fillStyle = fill;
      g.beginPath();
      g.arc(96, 96, 95 - band, 0, 7);
      g.fill();
    };
    const tri = (): void => {
      g.fillStyle = '#b86a20';
      g.fillRect(0, 0, w, h);
      g.fillStyle = cream;
      g.beginPath();
      g.moveTo(96, 42);
      g.lineTo(166, 162);
      g.lineTo(26, 162);
      g.fill();
    };
    if (kind === 'gap') {
      tri();
      g.fillStyle = ink;
      g.fillRect(48, 140, 36, 10);
      g.fillRect(106, 140, 36, 10);
      g.beginPath();
      g.arc(90, 84, 8, 0, 7);
      g.fill();
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.strokeStyle = ink;
      for (const [a, b, c, d] of [[88, 96, 82, 118], [82, 118, 72, 136], [84, 118, 104, 132], [87, 100, 104, 106], [86, 100, 70, 108]]) {
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(c, d);
        g.stroke();
      }
    } else if (kind === 'tram') {
      g.fillStyle = navy;
      g.fillRect(0, 0, w, h);
      g.fillStyle = cream;
      g.beginPath();
      g.roundRect(56, 44, 80, 92, 14);
      g.fill();
      g.fillRect(90, 24, 12, 24);
      g.fillRect(66, 22, 60, 6);
      g.fillStyle = navy;
      g.beginPath();
      g.roundRect(65, 56, 62, 38, 5);
      g.fill();
      for (const x of [74, 118]) {
        g.beginPath();
        g.arc(x, 114, 7, 0, 7);
        g.fill();
      }
      text(g, 'Tram', 96, 172, 32, cream, { align: 'center' });
    } else if (kind === 'slow') {
      disc(cream, '#8c3a28');
      text(g, 'Slow', 96, 96, 46, ink, { align: 'center' });
      text(g, 'we have 340 years', 96, 124, 17, ink, { align: 'center', maxW: 136 });
    } else if (kind === 'mopping') {
      tri();
      g.strokeStyle = ink;
      g.lineCap = 'round';
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(112, 74);
      g.lineTo(74, 142);
      g.stroke();
      g.lineWidth = 6;
      for (const d of [-14, -7, 0, 7, 14]) {
        g.beginPath();
        g.moveTo(74, 140);
        g.lineTo(66 + d, 154);
        g.stroke();
      }
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(104, 128);
      g.lineTo(136, 128);
      g.lineTo(131, 154);
      g.lineTo(109, 154);
      g.fill();
    } else if (kind === 'no horses') {
      disc(cream, '#8c3a28');
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(52, 100);
      g.quadraticCurveTo(80, 82, 112, 88);
      g.lineTo(124, 58);
      g.lineTo(132, 52);
      g.lineTo(134, 60);
      g.lineTo(150, 74);
      g.lineTo(146, 82);
      g.lineTo(132, 78);
      g.quadraticCurveTo(130, 100, 122, 110);
      g.lineTo(126, 142);
      g.lineTo(118, 142);
      g.lineTo(110, 114);
      g.lineTo(78, 114);
      g.lineTo(72, 142);
      g.lineTo(64, 142);
      g.lineTo(64, 112);
      g.quadraticCurveTo(48, 112, 44, 132);
      g.fill();
      g.save();
      g.translate(96, 96);
      g.rotate(0.785);
      g.fillStyle = '#8c3a28';
      g.fillRect(-84, -7, 168, 14);
      g.restore();
    } else if (kind === 'sleepers') {
      g.fillStyle = navy;
      g.fillRect(0, 0, w, h);
      text(g, 'Quiet', 96, 60, 44, cream, { align: 'center' });
      lines(g, '40,000 people\nasleep below', 96, 96, 170, 25, cream, { align: 'center', font: FACE.sign, weight: 600 });
      text(g, 'z  z  z', 96, 164, 30, '#8fa6b8', { align: 'center' });
    } else if (kind === 'one way') {
      disc(navy, cream, 8);
      g.fillStyle = cream;
      g.beginPath();
      g.moveTo(96, 32);
      g.lineTo(136, 78);
      g.lineTo(110, 78);
      g.lineTo(110, 128);
      g.lineTo(82, 128);
      g.lineTo(82, 78);
      g.lineTo(56, 78);
      g.fill();
      text(g, 'only way', 96, 154, 22, cream, { align: 'center' });
    } else {
      tri();
      g.fillStyle = ink;
      for (let i = 0; i < 5; i++) g.fillRect(42 + i * 23, 146, 14, 10);
      for (const [x, s] of [[84, 1], [112, 0.68]]) {
        g.beginPath();
        g.arc(x, 142 - 62 * s, 8 * s, 0, 7);
        g.fill();
        g.fillRect(x - 6 * s, 142 - 52 * s, 12 * s, 30 * s);
        g.fillRect(x - 6 * s, 142 - 24 * s, 5 * s, 24 * s);
        g.fillRect(x + 1 * s, 142 - 24 * s, 5 * s, 24 * s);
      }
    }
    scuff(g, w, h, rnd, 0.12);
  });
}

/** Street sign on its own post, plate centre about 2.2 m up; `lean` in degrees */
export const streetSign = prop((m, kind: SignKind = 'gap', lean: number = 0) => {
  const st = M.steel(0x7d8486, { wear: 0.6 });
  const s = prop((q: Model) => {
    q.cyl(0.028, 2.5, st, { at: [0, 0, 0] });
    q.lathe([[0.03, 0], [0.034, 0.02], [0, 0.03]], M.rubber(0x202324), { at: [0, 2.49, 0] });
    q.lathe([[0, 0], [0.11, 0], [0.11, 0.015], [0.045, 0.03], [0.04, 0.12], [0.028, 0.13]], M.cast(0x3a4042), { sides: 14 });
    const y = 2.18;
    const tri = kind === 'gap' || kind === 'mopping' || kind === 'crossing';
    const round = kind === 'slow' || kind === 'no horses' || kind === 'one way';
    const o: V2[] = tri ? [...arc(0, 0.245, 0.03, 30, 150, 4), ...arc(-0.245, -0.19, 0.03, 150, 270, 4), ...arc(0.245, -0.19, 0.03, 270, 390, 4)] : round ? arc(0, 0, 0.27, 0, 348, 29) : roundRect(0.5, 0.5, 0.04);
    q.plate(o, 0.012, M.steel(0x8a9092, { wear: 0.5 }), { at: [0, y, 0.034], bevel: 0.003 });
    if (tri) {
      // The print is a full square: draw it as a triangle fan so that nothing hangs over the edge
      q.plate([...arc(0, 0.215, 0.022, 30, 150, 4), ...arc(-0.215, -0.172, 0.022, 150, 270, 4), ...arc(0.215, -0.172, 0.022, 270, 390, 4)], 0.003, M.paint(0xb86a20), { at: [0, y, 0.046], bevel: 0.001 });
      q.plate([[0, 0.15], [-0.17, -0.145], [0.17, -0.145]], 0.002, M.paint(0xb4ad98, { wear: 0.3 }), { at: [0, y, 0.049], bevel: 0.0005 });
      q.print(signSymbol(kind), 0.3, 0.3, { at: [0, y - 0.02, 0.0525] });
    } else q.print(signFace(kind), round ? 0.53 : 0.48, round ? 0.53 : 0.48, { at: [0, y, 0.0475] });
    for (const d of [-0.12, 0.12]) {
      q.box(0.09, 0.025, 0.012, st, { at: [0, y + d, 0.022], mid: true });
      q.cyl(0.031, 0.03, st, { at: [0, y + d - 0.015, 0] });
    }
  })();
  m.add(s, { rot: [0, 0, lean] });
});

/** Only the black drawing of a three-cornered sign */
function signSymbol(kind: SignKind): ReturnType<typeof drawn> {
  const whole = signFace(kind);
  return drawn(`road-symbol-${kind}`, 160, 160, (g, w, h, rnd) => {
    // Draw the sign, keep its dark ink
    const c = document.createElement('canvas');
    c.width = c.height = 192;
    const q = c.getContext('2d')!;
    whole.draw(q, 192, 192, rnd);
    const d = q.getImageData(0, 0, 192, 192);
    for (let i = 0; i < d.data.length; i += 4) if (d.data[i] > 90) d.data[i + 3] = 0;
    q.putImageData(d, 0, 0);
    g.drawImage(c, 26, 42, 140, 124, 0, 8, w, h - 16);
  });
}

/** Finger post with up to five arms pointing both ways; the last arm gives the years to arrival, corrected by Patch */
export const fingerPost = prop((m, arms: string[] = ['Cinema', 'Tram', 'Lou\'s', 'Lost and found'], years: string = '128') => {
  ironPost(m, 2.9, 0x2a3a38, 0.045);
  m.ball(0.06, M.polished(TINT.brass, { wear: 0.6 }), { at: [0, 2.96, 0] });
  arms.forEach((word, i) => {
    const right = i % 2 === 0;
    const y = 2.68 - i * 0.2;
    const len = 0.78;
    const o: V2[] = [[0.03, -0.075], [len, -0.075], [len + 0.09, 0], [len, 0.075], [0.03, 0.075]];
    const turn = (i * 37) % 24 - 12;
    const arm = prop((q: Model) => {
      q.plate(right ? o : o.map(([x, v]): V2 => [-x, v]), 0.028, M.paint(0x32504a, { wear: 0.4 }), { at: [0, 0, -0.014], bevel: 0.006 });
      const p = drawn(`finger-${word}-${right}`, 256, 44, (g, w) => {
        text(g, word, right ? 16 : w - 16, 32, 31, '#d8cfb0', { align: right ? 'left' : 'right', maxW: w - 34 });
      });
      for (const s of [1, -1]) q.print(p, 0.8, 0.1375, { at: [(right ? 1 : -1) * 0.45, 0, s * 0.0165], rot: [0, s > 0 ? 0 : 180, 0] });
      q.cyl(0.055, 0.17, M.paint(0x2a3a38), { at: [0, -0.085, 0] });
    })();
    m.add(arm, { at: [0, y, 0], rot: [0, turn, 0] });
  });
  const y = 2.68 - arms.length * 0.2 - 0.06;
  m.box(0.66, 0.24, 0.03, M.paint(0x32504a, { wear: 0.4 }), { at: [0, y, 0.06], mid: true, bevel: 0.008 });
  m.print(drawn(`finger-years-${years}`, 256, 92, (g, w) => {
    text(g, 'Arrival in', w / 2, 27, 25, '#d8cfb0', { align: 'center' });
    text(g, 'years', w - 14, 76, 26, '#d8cfb0', { align: 'right' });
    g.save();
    g.translate(100, 64);
    g.rotate(-0.04);
    g.fillStyle = '#c9bf9c';
    g.fillRect(-46, -30, 92, 54);
    text(g, years, 0, 16, 46, '#1d1a14', { align: 'center', font: FACE.marker });
    g.restore();
    tape(g, 56, 44, 34, 13, -40);
    tape(g, 146, 44, 34, 13, 38);
  }), 0.62, 0.223, { at: [0, y, 0.0765] });
  m.solid(0.34, 2.6, 0.34);
});

/** Barrier of tube and striped board, for a hole in the road; `words` painted on the board */
export const roadBarrier = prop((m, len: number = 1.4, words: string = '') => {
  const st = M.steel(0x868c8e, { wear: 0.7 });
  for (const s of [-1, 1]) {
    for (const z of [-0.22, 0.22]) m.tube([[s * (len / 2 - 0.12), 0.95, 0], [s * (len / 2 - 0.12), 0.01, z]], 0.018, st);
    m.tube([[s * (len / 2 - 0.12), 0.35, -0.14], [s * (len / 2 - 0.12), 0.35, 0.14]], 0.012, st);
  }
  for (const y of [0.52, 0.82]) {
    m.box(len, 0.17, 0.022, M.wood(0xa89c80, { wear: 0.7 }), { at: [0, y - 0.085, 0.035], bevel: 0.005 });
    m.print(drawn(`barrier-${words}-${y > 0.6}`, 320, 40, (g, w, h, rnd) => {
      if (words && y > 0.6) {
        g.fillStyle = '#c9bd9a';
        g.fillRect(0, 0, w, h);
        text(g, words, w / 2, 30, 28, '#1d1a14', { align: 'center', font: FACE.marker, maxW: w - 16 });
      } else stripes(g, 0, 0, w, h, '#b88a2a', '#24221e', 36);
      scuff(g, w, h, rnd, 0.6);
    }), len - 0.01, 0.16, { at: [0, y, 0.0475] });
  }
  for (const s of [-1, 1]) {
    m.cyl(0.04, 0.05, M.plastic(0x2a2c2e), { at: [s * (len / 2 - 0.12), 0.95, 0] });
    m.lathe([[0.045, 0], [0.05, 0.05], [0.035, 0.08], [0, 0.09]], M.glow(0xd07a1c, 0.9, 'blink'), { at: [s * (len / 2 - 0.12), 1, 0], sides: 12 });
  }
  m.solid(len, 1, 0.44);
});
