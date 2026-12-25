import { M, type Matter } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT, print, printsBy, text } from '../stage/prints';
import { dice, ring } from './industryKit';
import type { Samples } from './library';
import { blob, noise, sharedPrint, strand } from './organic';

/**
 * What the Guest has swallowed. Most of it is nine hundred years old and nobody's business. The rest is eleven years of
 * post from Earth: a rocket on the first of every month, a hundred and thirty-two of them, and not one got past it.
 */

const TAU = Math.PI * 2;
const CREAM = M.paint(0xc8bea2, { wear: 0.35 });
const RED = M.paint(0x9a3428, { wear: 0.4 });
const IRON = M.cast(0x2e3236, { wear: 0.5 });
const BRASS = M.polished(0xb08a3e, { rough: 0.3, wear: 0.4 });
const GOLD = M.glow(0xffc070, 1.8);

// ------------------------------------------------------------------ the post

const envelope = printsBy((k: number) => print(`mail-${k}`, 168, 112, (g, w, h) => {
  g.fillStyle = ['#d9d0b8', '#cfd4d2', '#d8c2a0', '#c9b48e', '#d6cfc4', '#b9c4c8'][k % 6];
  g.fillRect(0, 0, w, h);
  if (k % 2 === 0) for (let i = 0; i < 40; i++) {
    // The striped edge of something that has a long way to go
    g.fillStyle = i % 2 ? '#a83c30' : '#34507e';
    const s = 11;
    for (const y of [0, h - 6]) { g.beginPath(); g.moveTo(i * s, y); g.lineTo(i * s + 6, y); g.lineTo(i * s + 3, y + 6); g.lineTo(i * s - 3, y + 6); g.fill(); }
  }
  g.fillStyle = ['#8a3a30', '#3a6a5a', '#4a4a7a'][k % 3];
  g.fillRect(w - 38, 12, 26, 31);
  g.strokeStyle = 'rgba(40,40,46,0.6)';
  g.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(w - 48, 28, 9 + i * 4, 0, TAU); g.stroke(); }
  const who = [['Whoever is awake', 'USV Aegis-IX'], ['The janitor', 'USV Aegis-IX'], ['Dear all', 'USV Aegis-IX'], ['Occupant', 'Bunk 31,004'], ['The voice', 'USV Aegis-IX'], ['To be read out', 'at breakfast']][k % 6];
  text(g, who[0], 20, 62, 19, '#2a2c34', { font: FONT.hand, weight: 600, maxW: w - 50 });
  text(g, who[1], 20, 84, 16, '#2a2c34', { font: FONT.hand, weight: 500, maxW: w - 50 });
}));

/** One envelope lying at `at`, as large as a page and turned any way */
function letter(m: Model, at: V3, rot: V3, k: number, s = 1): void {
  const [w, d] = [0.27 * s, 0.18 * s];
  m.box(w, 0.005, d, M.paper([0xb8ae94, 0xaab0ae, 0xb49e7c][k % 3]), { at, rot, mid: true, bevel: 0 });
  m.print(envelope(k % 6), w, d, { at: [at[0], at[1] + 0.004, at[2]], rot: [rot[0] - 90, rot[1], rot[2]] });
}

/** Letters lying about on the floor, over `w` x `d` */
export const strayLetters = prop((m, w: number = 3, d: number = 2, n: number = 14, seed: number = 1) => {
  const r = dice(seed * 17 + 3);
  for (let i = 0; i < n; i++) letter(m, [(r() - 0.5) * w, 0.012 + r() * 0.012, (r() - 0.5) * d], [r() * 5 - 2.5, r() * 360, r() * 5 - 2.5], Math.floor(r() * 6), 0.9 + r() * 0.4);
});

/** A drift of post against something, `w` x `d` and `high` at the back (-Z) */
export const letterDrift = prop((m, w: number = 4, d: number = 2.6, high: number = 1, seed: number = 1) => {
  const r = dice(seed * 31 + 9);
  const top = (x: number, z: number): number => {
    const u = Math.min(1, Math.abs(x) / (w / 2));
    const v = Math.min(1, Math.max(0, z / d + 0.5));
    return Math.max(0, high * (1 - u * u) * (1 - v) ** 1.3 * (0.8 + 0.4 * noise(x * 1.1 + seed, z * 1.3)));
  };
  m.surface(18, 10, (u, v) => { const [x, z] = [(u - 0.5) * w, (0.5 - v) * d]; return [x, top(x, z) - 0.02, z]; }, M.paper(0xa89c80, { wear: 0.5 }), { leaf: true });
  const n = Math.round(w * d * 17);
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * w * 1.08;
    const z = (r() ** 0.8 - 0.5) * d * 1.1;
    const y = top(x, z);
    const tilt = Math.min(38, (high / d) * 50);
    letter(m, [x, y + 0.015 + r() * 0.03, z], [tilt * (0.4 + r() * 0.9) * (y > 0.05 ? 1 : 0.1), (r() - 0.5) * 150, (r() - 0.5) * 34 * (y > 0.05 ? 1 : 0.1)], Math.floor(r() * 6), 0.9 + r() * 0.35);
  }
  m.solid(w * 0.7, high * 0.8, d * 0.45, [0, 0, -d * 0.25]);
});

/** Letters stuck to a wet wall, over `w` x `h`, wall at z = 0 */
export const wallLetters = prop((m, w: number = 3, h: number = 3, n: number = 26, seed: number = 1) => {
  const r = dice(seed * 13 + 5);
  for (let i = 0; i < n; i++) {
    const [x, y] = [(r() - 0.5) * w, r() ** 1.3 * h];
    const [s, k] = [1.1 + r() * 0.5, Math.floor(r() * 6)];
    const turn = (r() - 0.5) * 120;
    m.box(0.27 * s, 0.18 * s, 0.006, M.paper(0xb8ae94), { at: [x, y, 0.05 + r() * 0.1], rot: [-10 * r(), (r() - 0.5) * 30, turn], mid: true, bevel: 0 });
    m.print(envelope(k), 0.27 * s, 0.18 * s, { at: [x, y, 0.16 + r() * 0.03], rot: [-6 * r(), (r() - 0.5) * 20, turn] });
  }
});

const sackMark = print('mail-sack', 220, 200, (g, w, h) => {
  g.strokeStyle = 'rgba(60,40,30,0.75)';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(w / 2, h / 2, 82, 0, TAU);
  g.stroke();
  text(g, 'Earth', w / 2, 94, 42, 'rgba(60,40,30,0.8)', { align: 'center' });
  text(g, 'mail', w / 2, 134, 42, 'rgba(60,40,30,0.8)', { align: 'center' });
});
/** Sack of post, 0.9 m, standing and slumped; `open` lets it spill */
export const postSack = prop((m, seed: number = 1, open: boolean = false) => {
  const cloth = M.cloth([0x8a7a5a, 0x76705c, 0x94825e][seed % 3], { wear: 0.5 });
  blob(m, [0, 0.36, 0], [0.4, 0.38, 0.34], cloth, { lump: 0.13, seed, sides: 20, rings: 12, warp: (p) => [p[0], Math.max(-0.35, p[1]), p[2]] });
  strand(m, [[0, 0.62, 0], [0.03, 0.78, 0.02], [0.07, open ? 0.86 : 0.95, 0.04]], (v) => (open ? 0.2 + 0.08 * v : 0.17 - 0.24 * v * (1 - v) * 2 + 0.02 * v), cloth, { sides: 14, lump: 0.12, seed, segs: 10 });
  if (!open) ring(m, 0.075, 0.016, M.cloth(0x5a4a34), { at: [0.03, 0.8, 0.02] });
  m.print(sackMark, 0.44, 0.4, { at: [0, 0.4, 0.352], rot: [-6, 0, (seed % 3) * 6 - 6], bend: 0.7 });
  if (open) { const r = dice(seed + 40); for (let i = 0; i < 9; i++) letter(m, [(r() - 0.4) * 0.9, 0.03 + r() * 0.02, 0.34 + r() * 0.7], [r() * 8, r() * 360, 0], i); for (let i = 0; i < 5; i++) letter(m, [0.07 + (r() - 0.5) * 0.2, 0.9, 0.04], [r() * 60, r() * 360, r() * 40], i); }
  m.solid(0.7, 0.8, 0.6);
});

/** Parcels in brown paper and string. One of them is a bicycle and fools nobody. */
export const parcelHeap = prop((m, seed: number = 1) => {
  const r = dice(seed * 7 + 1);
  const wrap = [M.paper(0x9a7a50), M.paper(0xa88a62), M.paper(0x7a8a8a), M.paper(0x8c6a48)];
  const twine = M.cloth(0xc8b48a);
  const parcel = (w: number, h: number, d: number, at: V3, yaw: number, k: number): void => {
    m.box(w, h, d, wrap[k % 4], { at, rot: [0, yaw, 0], bevel: 0.02 });
    m.box(w + 0.008, h + 0.008, 0.014, twine, { at: [at[0], at[1] - 0.004, at[2]], rot: [0, yaw, 0], bevel: 0 }).box(0.014, h + 0.008, d + 0.008, twine, { at: [at[0], at[1] - 0.004, at[2]], rot: [0, yaw, 0], bevel: 0 });
    m.print(envelope(k), 0.24, 0.16, { at: [at[0], at[1] + h + 0.006, at[2]], rot: [-90, yaw + 20, 0] });
  };
  parcel(1.1, 0.6, 0.8, [0, 0, -0.3], 8, 0);
  parcel(0.7, 0.5, 0.6, [1.05, 0, 0.1], -24, 1);
  parcel(0.6, 0.44, 0.5, [0.1, 0.6, -0.26], 30, 2);
  parcel(0.44, 0.24, 0.34, [-0.66, 0, 0.5], 50 + r() * 20, 3);
  parcel(0.36, 0.3, 0.3, [0.98, 0.5, 0.12], 12, 0);
  if (seed % 2) {
    // The bicycle: two wheels, a frame and a pair of handlebars, neatly wrapped
    const p = wrap[1];
    for (const x of [-0.55, 0.55]) m.cyl(0.35, 0.1, p, { at: [x - 0.9, 0.36, 0.95], rot: [84, 0, 0], sides: 20, bevel: 0.03 });
    m.tube([[-1.45, 0.38, 0.94], [-1.1, 0.8, 0.9], [-0.5, 0.82, 0.9], [-0.35, 0.38, 0.94], [-0.95, 0.4, 0.94], [-1.1, 0.8, 0.9]], 0.05, p, { sides: 7, corner: 0.08 }).tube([[-0.5, 0.8, 0.9], [-0.52, 1.05, 0.88]], 0.045, p, { sides: 7 }).tube([[-0.52, 1.05, 0.62], [-0.52, 1.07, 0.88], [-0.52, 1.05, 1.14]], 0.045, p, { sides: 7 });
    m.box(0.16, 0.11, 0.03, M.cloth(0x9a3428), { at: [-0.95, 0.86, 0.92], bevel: 0.01 });
  } else {
    // And a guitar
    blob(m, [-0.9, 0.44, 0.5], [0.3, 0.36, 0.09], wrap[3], { sides: 16, rings: 10, rot: [-14, 0, 10], warp: (p, _u, v) => [p[0] * (1 - 0.3 * Math.exp(-(((v - 0.58) / 0.12) ** 2))), p[1], p[2]] });
    m.box(0.12, 0.72, 0.07, wrap[3], { at: [-1.02, 0.74, 0.42], rot: [-14, 0, 10], bevel: 0.02 });
  }
  m.solid(2.2, 1, 1.2, [0.2, 0, -0.1]);
});

const sideName = print('mail-rocket-name', 620, 130, (g, w) => {
  text(g, 'Earth mail', w / 2, 96, 104, '#8e2f24', { font: FONT.serif, weight: 700, align: 'center' });
});
const serial = printsBy((n: number) => print(`mail-no-${n}`, 200, 110, (g, w) => text(g, String(n), w / 2, 92, 104, '#d8ceb2', { font: FONT.sign, align: 'center' })));

/**
 * Post rocket, 8.4 m from nose to tail, lying along X with its nose at +X; the axis is at y = 0.
 * `split`: the nose half has come off and the hold is open. `no` is the month.
 */
export const mailRocket = prop((m, no: number = 41, split: boolean = false) => {
  const R = 1.05;
  const nose = (x: number): number => R * Math.sqrt(Math.max(0, 1 - Math.max(0, (x - 1.2) / 3) ** 2.1));
  const at = (x: number): number => (x > 1.2 ? nose(x) : x < -2.4 ? R * (1 - 0.32 * ((-2.4 - x) / 1.8) ** 1.6) : R);
  const hull = (x0: number, x1: number, pose: { at?: V3; rot?: V3 }): void => {
    const n = 26;
    const tones: Array<[number, number, Matter]> = [[-4.2, -3.2, RED], [-3.2, 1.7, CREAM], [1.7, 2.2, RED], [2.2, 3, CREAM], [3, 4.2, RED]];
    for (const [a, b, mat] of tones) {
      const [lo, hi] = [Math.max(a, x0), Math.min(b, x1)];
      if (hi - lo < 0.02) continue;
      m.surface(32, Math.max(2, Math.round((hi - lo) * 4)), (u, v) => { const x = lo + (hi - lo) * v; const q = u * TAU; return [x, Math.cos(q) * at(x), Math.sin(q) * at(x)]; }, mat, { ...pose, closeU: true });
    }
    for (let k = 0; k <= n; k++) { const x = -3.9 + k * 0.3; if (x > x0 && x < x1 && k % 4 === 0 && x < 2.4) ring(m, at(x) + 0.006, 0.02, IRON, { ...pose, at: along(pose, [x, 0, 0]), rot: [0, pose.rot?.[1] ?? 0, 90 + (pose.rot?.[2] ?? 0)], sides: 30 }); }
  };
  const along = (pose: { at?: V3; rot?: V3 }, p: V3): V3 => {
    const y = ((pose.rot?.[1] ?? 0) * Math.PI) / 180;
    const o = pose.at ?? [0, 0, 0];
    return [o[0] + p[0] * Math.cos(y) + p[2] * Math.sin(y), o[1] + p[1], o[2] - p[0] * Math.sin(y) + p[2] * Math.cos(y)];
  };
  hull(-4.2, split ? 0.3 : 4.2, {});
  // Fins, engine, and the scorch round it
  for (let i = 0; i < 4; i++) {
    const a = 45 + i * 90;
    m.plate([[0, 0], [1.7, 0], [0.5, 1.15], [-0.45, 1.2]], 0.08, RED, { at: [-4.1, Math.cos(a / 57.3) * 0.72, Math.sin(a / 57.3) * 0.72], rot: [a, 0, 0], bevel: 0.02 });
  }
  m.lathe([[0.36, 0], [0.62, -0.6], [0.56, -0.6], [0.3, 0]], IRON, { at: [-4.1, 0, 0], rot: [0, 0, -90], sides: 24 });
  for (const s of [-1, 1]) {
    m.print(sideName, 3.1, 0.65, { at: [-1.15, 0.12, s * (R + 0.012)], rot: [0, s > 0 ? 0 : 180, 0] }).print(serial(no), 0.72, 0.4, { at: [-3.66, 0.1, s * (at(-3.66) + 0.05)], rot: [0, s > 0 ? 0 : 180, 0] });
  }
  m.cyl(0.2, 0.05, BRASS, { at: [0.0, R - 0.02, 0], sides: 18 }).ball(0.09, M.glow(0xff5a3a, 2, 'blink'), { at: [0, R + 0.08, 0], sides: 10 });
  if (split) {
    // Inside: racks, and what is left in them
    m.cyl(R - 0.06, 0.04, IRON, { at: [-1.6, 0, 0], rot: [0, 0, -90], sides: 28 });
    m.surface(28, 1, (u, v) => { const q = -u * TAU; const x = -1.6 + 1.9 * v; return [x, Math.cos(q) * (R - 0.05), Math.sin(q) * (R - 0.05)]; }, M.paint(0x5a5a50, { wear: 0.6 }), { closeU: true });
    for (const y of [-0.5, 0, 0.5]) m.box(1.8, 0.04, 1.7 * Math.sqrt(1 - y * y), IRON, { at: [-0.7, y, 0], bevel: 0.005 });
    const r = dice(no);
    for (let i = 0; i < 40; i++) letter(m, [-1.4 + r() * 1.7, [-0.44, 0.06, 0.56][i % 3] + r() * 0.12, (r() - 0.5) * 1.3], [r() * 30, r() * 360, r() * 30], i);
    m.light([-0.3, 0.2, 0], 0xffd8a0, 2.6, 6);
    hull(0.5, 4.2, { at: [0.8, -0.24, 1.2], rot: [0, -34, 0] });
  } else m.solid(8, 2, 2, [0, -1, 0]);
  if (split) m.solid(4.6, 2, 2, [-2, -1, 0]).solid(3.6, 1.8, 1.9, [2.9, -1.2, 2.2], -34);
});

/** What a child on Earth thinks a janitor on a starship looks like. `kind`: box, ball, tin, cat, cloud, television. */
function janitor(g: CanvasRenderingContext2D, pw: number, ph: number, i: number, rnd: () => number): void {
  g.fillStyle = ['#ddd6c2', '#d6dcd8', '#e2d8b8', '#d8ccd0'][i % 4];
  g.fillRect(0, 0, pw, ph);
  const c = i === 16 ? '#2e5a8a' : ['#b8452e', '#2e5a8a', '#3a7a4a', '#c08a20', '#6a4a8a', '#222428'][Math.floor(rnd() * 6)];
  g.strokeStyle = c;
  g.fillStyle = c;
  g.lineWidth = 3 + rnd() * 2;
  g.lineCap = 'round';
  const cx = pw * (0.42 + rnd() * 0.12);
  const s = 0.8 + rnd() * 0.35;
  const line = (...p: number[]): void => { g.beginPath(); for (let k = 0; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); g.stroke(); };
  const kind = i === 16 ? 3 : i % 6;
  g.beginPath();
  if (kind === 1 || kind === 4) g.arc(cx, 42, 19 * s, 0, TAU);
  else g.rect(cx - 19 * s, 24, 38 * s, 32 * s);
  g.stroke();
  if (kind === 3) { line(cx - 18 * s, 24, cx - 12 * s, 10, cx - 4 * s, 24); line(cx + 4 * s, 24, cx + 12 * s, 10, cx + 18 * s, 24); }
  if (kind === 0 || kind === 5) line(cx, 24, cx + 4, 8);
  for (const q of kind === 2 ? [-8, 0, 8] : [-7, 7]) { g.beginPath(); g.arc(cx + q * s, 38, 2.6 + rnd() * 2, 0, TAU); g.fill(); }
  g.beginPath();
  g.arc(cx, 42, 9 * s, 0.4, 2.7);
  g.stroke();
  // Body, two or four legs, and always the mop
  g.strokeRect(cx - 14 * s, 60, 28 * s, 30 * s);
  for (let k = 0; k < 2 + (i % 5 === 0 ? 2 : 0); k++) line(cx - 9 + k * 9, 60 + 30 * s, cx - 11 + k * 10, ph - 12);
  const mx = pw - 24 + rnd() * 8;
  line(cx + 14 * s, 70, mx, 62);
  line(mx, 30, mx + 4, ph - 20);
  for (let k = -2; k <= 2; k++) line(mx + 4, ph - 20, mx + 4 + k * 5, ph - 8);
  line(cx - 14 * s, 70, 14, 50 + rnd() * 30);
  if (i % 4 === 1) { g.fillStyle = '#d8a020'; g.beginPath(); g.arc(20, 20, 9, 0, TAU); g.fill(); }
}

const class4b = print('mail-class', 1120, 640, (g, w, h, rnd) => {
  const cols = 7;
  for (let i = 0; i < 26; i++) {
    const [cw, ch] = [w / cols, h / 4];
    const [x, y] = [(i % cols) * cw + 8 + rnd() * 10, Math.floor(i / cols) * ch + 6 + rnd() * 10];
    const [pw, ph] = [cw - 30, ch - 26];
    g.save();
    g.translate(x + pw / 2, y + ph / 2);
    g.rotate((rnd() - 0.5) * 0.16);
    g.translate(-pw / 2, -ph / 2);
    janitor(g, pw, ph, i, rnd);
    g.restore();
  }
});
/** The one Patch has chosen. It hangs in his nook from then on. */
export const number17 = sharedPrint('mail-17', 130, 134, (g, w, h, rnd) => janitor(g, w, h, 16, rnd));
/** The drawings of class 4b, all twenty-six, put up on the loading hatch of a rocket, 3.8 m; it leans back against a wall behind it */
export const classDrawings = prop((m) => {
  m.box(3.86, 2.36, 0.09, CREAM, { at: [0, 0, 0], rot: [-9, 0, 0], bevel: 0.03 }).box(3.9, 0.2, 0.1, RED, { at: [0, 0, 0.004], rot: [-9, 0, 0], bevel: 0.02 });
  m.print(class4b, 3.5, 2, { at: [0, 1.24, -0.138], rot: [-9, 0, 0] });
  for (const s of [-1, 1]) m.tube([[s * 1.3, 1.9, -0.36], [s * 1.36, 0, -1.1]], 0.04, IRON, { sides: 6 });
  m.solid(3.8, 2.2, 0.8, [0, 0, -0.4]);
});

// ------------------------------------------------------------------ older things

const board = print('fuel-board', 1000, 420, (g, w, h) => {
  g.fillStyle = '#2c4a46';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d8cba4';
  g.lineWidth = 9;
  g.strokeRect(18, 18, w - 36, h - 36);
  text(g, 'Last fuel', 60, 140, 118, '#e6d8ae', { font: FONT.serif, weight: 700 });
  text(g, 'for nine light years', 62, 226, 74, '#e6d8ae', { font: FONT.serif, weight: 400, maxW: 640 });
  text(g, 'Also soup. Closed on Sundays.', 62, 330, 46, '#d8a24a', { font: FONT.serif, weight: 400 });
  // An arrow that points straight up
  g.fillStyle = '#c8542e';
  g.beginPath();
  g.moveTo(850, 60);
  g.lineTo(940, 180);
  g.lineTo(884, 180);
  g.lineTo(884, 350);
  g.lineTo(816, 350);
  g.lineTo(816, 180);
  g.lineTo(760, 180);
  g.fill();
});
/** Roadside board, 5.6 m wide, from a road nobody will ever find again; lamps along the top still lit */
export const fuelBoard = prop((m) => {
  m.box(5.7, 2.5, 0.12, IRON, { at: [0, 1.5, 0], bevel: 0.02 }).print(board, 5.5, 2.31, { at: [0, 2.75, 0.066] });
  for (const s of [-1, 1]) m.box(0.2, 4.2, 0.2, M.wood(0x5a4430), { at: [s * 2.3, -0.6, -0.16], bevel: 0.03 }).tube([[s * 2.3, 3.4, -0.2], [s * 2.3, 0, -1.9]], 0.06, M.wood(0x5a4430), { sides: 6 });
  for (const x of [-2, 0, 2]) m.tube([[x, 4, 0], [x, 4.26, 0.2], [x, 4.2, 0.7]], 0.025, IRON, { sides: 6, corner: 0.1 }).lathe([[0.05, 0.1], [0.24, -0.04], [0.22, -0.05], [0.04, 0.06]], M.paint(0x2c4a46), { at: [x, 4.14, 0.72], sides: 16 }).ball(0.07, x === 0 ? M.glow(0xffd8a0, 1.6, 'faulty') : GOLD, { at: [x, 4.1, 0.72], sides: 10 });
  m.light([-1.6, 3.6, 1.2], 0xffd8a0, 3, 8).light([1.6, 3.6, 1.2], 0xffd8a0, 3, 8).solid(5, 3.4, 0.6);
});

const STONE = M.stone(0x8a8478, { wear: 0.5 });
/** Head of a statue, 7 m from chin to crown, with three shut eyes and a kind mouth, facing +Z. Nobody knows who it was. */
export const stoneHead = prop((m) => {
  const bump = (x: number, y: number, cx: number, cy: number, w: number, h: number): number => Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2);
  m.surface(72, 56, (u, v) => {
    const a = u * TAU;
    const f = v * Math.PI;
    const [sx, sy, sz] = [Math.sin(a) * Math.sin(f), -Math.cos(f), Math.cos(a) * Math.sin(f)];
    // Long face: narrow chin, wide crown
    const wide = 2.3 * (0.8 + 0.24 * sy - 0.1 * sy * sy);
    let [x, y, z] = [sx * wide, 3.5 + sy * 3.5, sz * 2.5];
    if (sz > 0) {
      const X = Math.abs(x);
      let k = 0;
      k += 0.95 * bump(X, y, 0, 3 + 0.1, 0.34 + 0.12 * Math.max(0, 3.4 - y), 0.75); // nose
      k += 0.34 * bump(X, y, 0.85, 4.35, 0.7, 0.2) + 0.3 * bump(X, y, 0, 5.35, 0.62, 0.16); // brows
      k -= 0.42 * bump(X, y, 0.86, 3.78, 0.6, 0.36) + 0.3 * bump(X, y, 0, 4.9, 0.5, 0.24); // sockets
      k += 0.34 * bump(X, y, 0.86, 3.72, 0.42, 0.2) + 0.28 * bump(X, y, 0, 4.86, 0.36, 0.15); // lids
      k += 0.34 * bump(X, y, 0, 1.94, 0.72, 0.13) + 0.36 * bump(X, y, 0, 1.62, 0.56, 0.15); // lips
      k -= 0.26 * bump(X, y - 0.16 * X * X, 0, 1.79, 0.95, 0.05); // and they smile
      k += 0.3 * bump(X, y, 1.25, 2.6, 0.5, 0.7) + 0.3 * bump(X, y, 0, 0.7, 0.6, 0.4); // cheeks, chin
      z += 1.45 * k * Math.min(1, sz * 2.2);
    }
    const n = 0.1 * (noise(x * 1.5 + 4, y * 1.5 + z) - 0.5);
    x += n;
    z += n;
    // One temple has gone
    const gone = bump(x, y, -2.1, 5.6, 0.7, 0.8) * (z > -1 ? 1 : 0.4);
    return [x + gone * 0.7, y - gone * 0.2, z - gone * 0.5];
  }, STONE, { closeU: true });
  // A band across the crown, with the holes where the stones were, and long ears
  for (const s of [-1, 1]) blob(m, [s * 2.2, 3.3, -0.1], [0.24, 1.15, 0.5], STONE, { rot: [6, 0, s * 5], sides: 14, rings: 12 });
  m.tube(Array.from({ length: 33 }, (_, i): V3 => { const a = (i / 32) * TAU; return [Math.sin(a) * 2.2, 5.86, Math.cos(a) * 2.16]; }), 0.13, BRASS, { sides: 8 });
  for (let i = -2; i <= 2; i++) m.ball(0.13, i === 1 ? M.glow(0x66d8e8, 1.6) : M.rubber(0x15171a), { at: [Math.sin(i * 0.4) * 2.32, 5.86, Math.cos(i * 0.4) * 2.28], sides: 10 });
  m.solid(4.4, 6.4, 4.6);
});

/** What holds a thing up above the lake: a stalk of flesh with a lap, `r` across the top and `h` high */
export const lap = prop((m, r: number = 5.6, h: number = 4) => {
  const skin = M.flesh(0x8a4048, { rough: 0.24 });
  m.surface(44, 18, (u, v) => {
    const a = -u * TAU;
    const t = Math.min(1, v / 0.72);
    const inside = Math.max(0, (v - 0.72) / 0.28);
    const waves = 0.12 * Math.sin(a * 7 + 1) + 0.1 * Math.sin(a * 11);
    const q = v < 0.72 ? r * (0.52 - 0.18 * Math.sin(t * 2.4) + 0.66 * t ** 3) : r * (1 - inside);
    const y = v < 0.72 ? h * t + 0.3 * t ** 4 : h + 0.3 * (1 - inside) ** 3 - 0.24 * Math.sin(inside * Math.PI);
    const k = 1 + waves * 0.5 * (v < 0.72 ? 1 : 1 - inside);
    return [Math.cos(a) * q * k, y + waves * 0.8 * t ** 4 * (1 - inside), Math.sin(a) * q * k];
  }, skin, { closeU: true });
});

/** The tongue, `l` along X and `w` across, tip at -X. So low that a boot only sinks in a little. */
export const tongue = prop((m, l: number = 36, w: number = 11) => {
  const lick = M.flesh(0x9c4e58, { rough: 0.26 });
  m.surface(150, 54, (u, v) => {
    const t = u;
    const q = v * 2 - 1;
    const half = (w / 2) * (t < 0.2 ? Math.sqrt(Math.max(0, 1 - ((0.2 - t) / 0.2) ** 2)) : 1 - 0.16 * Math.sin((t - 0.2) * 3.6)) + 0.01;
    const x = (t - 0.5) * l;
    const z = -q * half + 1.4 * Math.sin(t * 4.4) + 0.25 * Math.sin(t * 23) * Math.sign(q);
    const rim = Math.min(1, (1 - Math.abs(q)) * half / 0.55) * Math.min(1, (1 - t) * l / 2.5);
    const furrow = Math.exp(-(((q * half) / 0.34) ** 2));
    const buds = Math.max(0, Math.sin(x * 5.2 + Math.sin(z * 2.2)) * Math.sin(z * 5.4)) * 0.035;
    return [x, -0.05 + 0.17 * Math.sqrt(Math.max(0, rim)) - furrow * 0.1 * rim + buds * rim + 0.03 * noise(x * 0.5, z * 0.5), z];
  }, lick, { size: [l * 0.28, w * 0.28] });
});

const PLUSH = [0x5a6a44, 0x7a3a34, 0x34506a, 0x8a6a34, 0x5c4460];
/** A place that was sore once, `w` x `h`: somebody sewed a piece of a coat or a tram seat over it, with string, and very neatly. Wall at z = 0. */
export const darn = prop((m, w: number = 1.4, h: number = 1.1, seed: number = 1) => {
  const cloth = M.cloth(PLUSH[seed % 5], { wear: 0.5 });
  const twine = M.cloth(0xd8c8a0);
  const r = dice(seed * 5 + 2);
  const out = (x: number, y: number): number => 0.16 * Math.max(0, 1 - (x / w) ** 2 * 3 - (y / h) ** 2 * 3) + 0.05;
  m.surface(12, 10, (u, v) => { const [x, y] = [(u - 0.5) * w * (1 + 0.08 * Math.sin(v * 5 + seed)), (v - 0.5) * h * (1 + 0.08 * Math.sin(u * 6 + seed))]; return [x, y, out(x, y)]; }, cloth, { leaf: true });
  const stitch = (x: number, y: number, a: number): void => {
    const [c, s] = [Math.cos(a) * 0.09, Math.sin(a) * 0.09];
    m.tube([[x - c, y - s, 0.03], [x, y, 0.1], [x + c, y + s, 0.03]], 0.012, twine, { sides: 5 });
  };
  const [nx, ny] = [Math.round(w / 0.17), Math.round(h / 0.17)];
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) stitch((i / nx - 0.5) * w, s * h * 0.5, 1.571 + (r() - 0.5) * 0.4);
  for (let i = 1; i < ny; i++) for (const s of [-1, 1]) stitch(s * w * 0.5, (i / ny - 0.5) * h, (r() - 0.5) * 0.4);
  if (seed % 3 === 0) for (let i = 0; i < 4; i++) m.cyl(0.05, 0.02, M.gloss([0x2c2a26, 0xb8a060][i % 2]), { at: [(i - 1.5) * w * 0.2, 0, out((i - 1.5) * w * 0.2, 0)], rot: [90, 0, 0], sides: 12 });
});

/** The lamp a tram driver carries when he walks in front, 0.4 m, still lit */
export const driversLamp = prop((m) => {
  m.cyl(0.11, 0.07, IRON, { sides: 16, bevel: 0.015 }).cyl(0.075, 0.17, M.glow(0xffc46a, 2.6), { at: [0, 0.07, 0], sides: 14 }).cyl(0.1, 0.03, IRON, { at: [0, 0.24, 0], sides: 16 }).lathe([[0.1, 0.27], [0.05, 0.34], [0.05, 0.37], [0, 0.38]], IRON, { sides: 14 });
  for (let i = 0; i < 4; i++) m.tube([[Math.sin(i * 1.571) * 0.1, 0.07, Math.cos(i * 1.571) * 0.1], [Math.sin(i * 1.571) * 0.1, 0.25, Math.cos(i * 1.571) * 0.1]], 0.008, IRON, { sides: 5 });
  ring(m, 0.09, 0.01, IRON, { at: [0, 0.43, 0], rot: [90, 0, 0], sides: 14 });
  m.light([0, 0.4, 0], 0xffc46a, 3, 8);
});

/** One bench out of tram number seven, for two, brought all the way here */
export const tramSeat = prop((m, color: number = 0) => {
  const wood = M.wood(0x7a4e2a);
  for (const s of [-1, 1]) m.box(0.05, 0.42, 0.42, IRON, { at: [s * 0.46, 0, 0], bevel: 0.01 });
  m.box(1.06, 0.06, 0.46, wood, { at: [0, 0.4, 0], bevel: 0.015 }).box(1.02, 0.08, 0.42, M.cloth(PLUSH[color % 5], { wear: 0.6 }), { at: [0, 0.45, 0.01], bevel: 0.03 }).box(1.06, 0.5, 0.05, wood, { at: [0, 0.5, -0.24], rot: [-8, 0, 0], bevel: 0.015 });
  m.tube([[-0.5, 1, -0.3], [0.5, 1, -0.3]], 0.02, BRASS, { sides: 8 }).solid(1.1, 0.95, 0.55);
});

const boatName = print('supply-name', 300, 80, (g, w) => text(g, 'Supply', w / 2, 62, 66, '#ddd2b4', { font: FONT.serif, weight: 700, align: 'center' }));
/** The boat the keeper of the lighthouse was waiting for: 11 m, one funnel, bow at +X; waterline at y = 0. It got as far as this. */
export const supplyBoat = prop((m) => {
  const L = 11;
  const half = (x: number): number => { const t = x / (L / 2); return 1.7 * (t > 0.1 ? Math.sqrt(Math.max(0, 1 - ((t - 0.1) / 0.9) ** 2.4)) : t < -0.7 ? 1 - 0.4 * ((-0.7 - t) / 0.3) ** 1.5 : 1) + 0.02; };
  const sheer = (x: number): number => 1 + (x > 0 ? (x / 5.5) ** 2 * 0.9 : (x / 5.5) ** 2 * 0.3);
  const skin = (v0: number, v1: number, mat: Matter): void => {
    for (const s of [-1, 1]) m.surface(30, 6, (u, v) => { const x = (s > 0 ? u - 0.5 : 0.5 - u) * L; const t = v0 + (v1 - v0) * v; const y = -1.2 + (sheer(x) + 1.2) * t; return [x + (x > 0 ? t * 0.5 : 0) * (x / 5.5), y, s * half(x) * (0.25 + 0.75 * Math.sin(t * 1.5708) ** 0.7)]; }, mat);
  };
  skin(0, 0.45, M.paint(0x7a2e24, { wear: 0.7 }));
  skin(0.45, 0.94, M.paint(0x2a3a44, { wear: 0.6 }));
  skin(0.94, 1.03, M.wood(0x7a5a38));
  m.surface(24, 4, (u, v) => { const x = (u - 0.5) * L * 0.98; return [x, sheer(x) - 0.12, (0.5 - v) * 2 * half(x) * 0.97]; }, M.wood(0x8a6c48, { wear: 0.6 }));
  // Wheelhouse, funnel, a mast with its lamp lit
  m.box(2.2, 1.5, 1.9, M.paint(0xb8b098, { wear: 0.5 }), { at: [0.2, 0.9, 0], bevel: 0.04 }).box(2.6, 0.1, 2.3, M.paint(0x7a2e24), { at: [0.2, 2.4, 0], bevel: 0.03 });
  for (const s of [-1, 1]) for (const x of [-0.4, 0.8]) m.box(0.66, 0.56, 0.03, M.glow(0xffc878, 0.9), { at: [x, 1.6, s * 0.955], bevel: 0 });
  m.box(0.03, 0.6, 1.4, M.glow(0xffc878, 0.9), { at: [1.31, 1.56, 0], bevel: 0 });
  m.cyl(0.42, 2, M.paint(0x24282c, { wear: 0.5 }), { at: [-1.8, 0.9, 0], rot: [0, 0, 6], sides: 22 }).cyl(0.435, 0.36, M.paint(0x9a3428), { at: [-1.93, 2.2, 0], rot: [0, 0, 6], sides: 22 }).cyl(0.36, 0.04, M.rubber(0x0c0d0f), { at: [-2.01, 2.89, 0], rot: [0, 0, 6], sides: 18 });
  m.cyl(0.06, 4.4, M.wood(0x6a4c30), { at: [3, 1.1, 0], r2: 0.04, sides: 10 }).ball(0.12, GOLD, { at: [3, 5.3, 0.12], sides: 10 }).tube([[3, 5.4, 0], [5.6, 2, 0]], 0.012, IRON, { sides: 4 }).tube([[3, 5.4, 0], [-4.9, 1.4, 0]], 0.012, IRON, { sides: 4 });
  for (const s of [-1, 1]) m.print(boatName, 1.5, 0.4, { at: [4, 1.16, s * (half(4) + 0.13)], rot: [-8, s > 0 ? 14 : 166, 0] });
  // Everything he had ordered
  const box = (x: number, z: number, y: number, yaw: number, s: number): void => void m.box(0.8 * s, 0.6 * s, 0.6 * s, M.wood(0x8a6a42), { at: [x, sheer(x) - 0.12 + y, z], rot: [0, yaw, 0], bevel: 0.02 });
  box(-3.4, 0.5, 0, 10, 1); box(-3.5, -0.5, 0, -14, 1); box(-3.4, 0.1, 0.6, 30, 0.9); box(2, 0.8, 0, 20, 0.8);
  m.cyl(0.3, 0.8, M.wood(0x6a4a2c), { at: [-4.4, sheer(-4.4) - 0.12, 0.2], sides: 16, bevel: 0.03 });
  m.light([0.2, 1.7, 2.2], 0xffc878, 2.4, 6).light([0.2, 1.7, -2.2], 0xffc878, 2.4, 6).light([3, 5.2, 0.6], 0xffc878, 2, 7);
});

/** One animal of the merry-go-round, facing +X, its pole through the middle: 0 horse, 1 fish, 2 bird, 3 something nobody has a name for */
function mount(m: Model, kind: number, color: number, at: V3, yaw: number, rise: number): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const p = (x: number, y: number, z: number): V3 => [at[0] + x * c + z * s, at[1] + y + rise, at[2] - x * s + z * c];
  const deg = (yaw * 180) / Math.PI;
  const body = M.paint(color, { rough: 0.3, wear: 0.4 });
  const trim = M.paint(0xc8a24a, { rough: 0.3, wear: 0.3 });
  m.cyl(0.035, 3.7, BRASS, { at: [at[0], 0.2, at[2]], sides: 8 });
  if (kind === 0 || kind === 3) {
    blob(m, p(0, 1.1, 0), [0.62, 0.3, 0.24], body, { rot: [0, deg, 0] });
    strand(m, [p(0.42, 1.2, 0), p(0.72, 1.6, 0), p(0.8, 1.86, 0)], (v) => 0.2 - 0.08 * v, body, { sides: 10 });
    strand(m, [p(0.74, 1.9, 0), p(1.02, 1.78, 0), p(1.2, 1.64, 0)], (v) => 0.14 - 0.05 * v, body, { sides: 9 });
    for (const z of [-0.14, 0.14]) { strand(m, [p(0.42, 1, z), p(0.74, 0.8, z), p(0.62, 0.48, z)], (v) => 0.09 - 0.04 * v, body, { sides: 7 }); strand(m, [p(-0.44, 1, z), p(-0.72, 0.72, z), p(-0.9, 0.44, z)], (v) => 0.1 - 0.05 * v, body, { sides: 7 }); }
    strand(m, [p(-0.58, 1.24, 0), p(-0.86, 1.2, 0), p(-1, 0.86, 0)], (v) => 0.06 + 0.04 * Math.sin(v * 3), trim, { sides: 7 });
    for (let i = 0; i < 5; i++) blob(m, p(0.5 + i * 0.07, 1.5 + i * 0.12, 0), [0.1, 0.1, 0.05], trim, { rot: [0, deg, 0] });
    if (kind === 3) for (const z of [-0.12, 0.12]) strand(m, [p(0.82, 2, z * 0.5), p(0.74, 2.3, z * 2), p(0.94, 2.5, z * 3)], (v) => 0.04 * (1 - v) + 0.006, trim, { sides: 6 });
  } else if (kind === 1) {
    blob(m, p(0, 1.2, 0), [0.85, 0.36, 0.22], body, { rot: [0, deg, 0] });
    for (const q of [-1, 1]) strand(m, [p(-0.74, 1.2, 0), p(-1.02, 1.2 + q * 0.22, 0), p(-1.16, 1.2 + q * 0.42, 0)], (v) => 0.12 - 0.08 * v, trim, { sides: 7, flat: 0.4, face: [s, 0, c] });
    strand(m, [p(0.2, 1.5, 0), p(-0.1, 1.76, 0), p(-0.4, 1.5, 0)], 0.05, trim, { sides: 6 });
  } else {
    blob(m, p(0, 1.15, 0), [0.6, 0.34, 0.3], body, { rot: [0, deg, 0] });
    strand(m, [p(0.44, 1.3, 0), p(0.76, 1.56, 0), p(0.66, 1.94, 0), p(0.9, 2.08, 0)], (v) => 0.13 - 0.05 * v, body, { sides: 9 });
    strand(m, [p(0.92, 2.08, 0), p(1.2, 2, 0)], (v) => 0.06 * (1 - v) + 0.008, trim, { sides: 6 });
    for (const z of [-1, 1]) blob(m, p(-0.12, 1.3, z * 0.3), [0.5, 0.2, 0.06], trim, { rot: [0, deg, 10] });
  }
  m.box(0.4, 0.1, 0.44, M.leather(0x5a2a20), { at: p(-0.04, 1.42, 0), rot: [0, deg, 0], bevel: 0.03 });
  blob(m, p(kind === 1 ? 0.6 : kind === 2 ? 0.86 : 0.92, kind === 1 ? 1.28 : kind === 2 ? 2.1 : 1.88, 0.12), 0.026, M.gloss(0x101214), { sides: 6, rings: 4 });
}

/** A merry-go-round, 10 m across, all of it that turns; deck at y = 0.2, middle at x = z = 0 */
export const roundabout = prop((m) => {
  const R = 5;
  m.cyl(R, 0.24, M.wood(0x7a5a3a, { wear: 0.6 }), { sides: 40, bevel: 0.05 }).cyl(R + 0.06, 0.12, M.paint(0x9a3428, { wear: 0.5 }), { at: [0, 0.04, 0], sides: 40 });
  // Drum with mirrors and pictures of places
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * TAU;
    const pose = { at: [Math.sin(a) * 1.24, 0.5, Math.cos(a) * 1.24] as V3, rot: [0, (a * 180) / Math.PI, 0] as V3 };
    m.box(0.84, 3.2, 0.1, i % 2 ? M.polished(0xb8c0c4, { rough: 0.1 }) : M.paint([0x2f5a4e, 0x7a3a5a, 0x3a5a7a, 0xa8682a, 0x5a6a34][i >> 1], { wear: 0.4 }), { ...pose, bevel: 0.02 }).box(0.08, 3.4, 0.14, BRASS, { at: [Math.sin(a + 0.314) * 1.3, 0.4, Math.cos(a + 0.314) * 1.3], rot: [0, ((a + 0.314) * 180) / Math.PI, 0], bevel: 0.01 });
  }
  // Striped roof, sixteen panels, with a scalloped edge and a row of lamps
  const N = 16;
  for (let i = 0; i < N; i++) {
    const [a0, a1] = [(i / N) * TAU, ((i + 1) / N) * TAU];
    const mat = M.cloth(i % 2 ? 0xc0b496 : 0x9a3428, { wear: 0.5 });
    const pt = (u: number, r: number, y: number): V3 => { const a = a0 + (a1 - a0) * u; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    m.surface(3, 5, (u, v) => pt(u, 0.2 + (R + 0.1) * v, 5.7 - 1.7 * v ** 0.8 - 0.06 * Math.sin(u * Math.PI) * v), mat, { leaf: true });
    m.surface(5, 2, (u, v) => pt(u, R + 0.32, 4 - v * (0.36 + 0.2 * Math.sin(u * Math.PI))), mat, { leaf: true });
    for (const u of [0.25, 0.75]) m.ball(0.06, M.glow(i % 2 ? 0xffc070 : 0xff9a60, 2.2, i % 5 === 2 ? 'faulty' : 'chase'), { at: pt(u, R + 0.4, 4.05), sides: 8 });
  }
  ring(m, R + 0.32, 0.07, BRASS, { at: [0, 4, 0], sides: 48 });
  m.ball(0.24, BRASS, { at: [0, 5.86, 0], sides: 14 }).cyl(0.04, 0.9, BRASS, { at: [0, 6, 0], sides: 8 }).box(0.7, 0.4, 0.01, M.cloth(0xd0a040), { at: [0.36, 6.4, 0], bevel: 0 });
  const colors = [0xb8b0a0, 0x5a8a9a, 0xb07a4a, 0x8a5a7a, 0x9ab09a, 0xc09048, 0x6a7ab0, 0xa85a4a, 0xc8c0a8, 0x4a8a7a];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const r = i % 2 ? 3.9 : 2.9;
    mount(m, i % 4, colors[i], [Math.sin(a) * r, 0.2, Math.cos(a) * r], a, 0.14 * Math.sin(i * 2.3));
  }
});

export const samples = (): Samples => ({
  'mail rocket': { width: 11, build: (s) => void s.put(mailRocket(41), 0, 0, 0, { y: 1.1 }) },
  'mail rocket, split': { width: 12, build: (s) => void s.put(mailRocket(97, true), 0, 0, 0, { y: 1.05 }).put(letterDrift(4.4, 3.2, 0.9, 2), 1.4, 0.9, 20) },
  'letter drift': { width: 6, build: (s) => void s.put(letterDrift(), 0, 0) },
  'letters on a wall': { width: 4, build: (s) => void s.put(wallLetters(), 0, 0) },
  sacks: { width: 4, build: (s) => void s.put(postSack(1), -0.8, 0).put(postSack(2), 0, -0.2).put(postSack(3, true), 0.9, 0) },
  parcels: { width: 5, build: (s) => void s.put(parcelHeap(1), 0, 0) },
  'parcels, guitar': { width: 5, build: (s) => void s.put(parcelHeap(2), 0, 0) },
  'class 4b': { width: 5, build: (s) => void s.put(classDrawings(), 0, 0) },
  'fuel board': { width: 8, build: (s) => void s.put(fuelBoard(), 0, 0) },
  'stone head': { width: 9, build: (s) => void s.put(stoneHead(), 0, 0) },
  'supply boat': { width: 13, build: (s) => void s.put(supplyBoat(), 0, 0, 0, { y: 1.2 }) },
  tongue: { width: 30, build: (s) => void s.put(tongue(24, 9), 0, 0) },
  darn: { width: 4, build: (s) => void s.put(darn(), -0.9, 0, 0, { y: 1.2 }).put(darn(1, 1.6, 3), 0.9, 0, 0, { y: 1.2 }) },
  'tram seat and lamp': { width: 3, build: (s) => void s.put(tramSeat(1), 0, 0).put(driversLamp(), 0.9, 0.3) },
  lap: { width: 13, build: (s) => void s.put(lap(), 0, 0) },
  roundabout: { width: 13, build: (s) => void s.put(roundabout(), 0, 0) },
});
