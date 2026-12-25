import { M } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { print, printsBy } from '../stage/prints';
import { bicycle, parasol } from './streetFurniture';
import { dice, ring } from './industryKit';
import type { Samples } from './library';
import { paperMoon } from './mending';
import { blob, noise, strand } from './organic';
import { tuba } from './band';
import { foldedStar } from './well';

/**
 * How one brings up ten thousand: with the washing out, a night light for each of those who are afraid of the dark, a
 * post to measure them against, and lessons on the wall. Nearly all of it comes from the ark, and all of it is clean.
 */

const TAU = Math.PI * 2;
const WAX = M.flesh(0xc89a62, { rough: 0.38 });
const HUSK = M.flesh(0x8a5638, { rough: 0.4 });
const BONE = M.stone(0xcbb08c, { rough: 0.5, wear: 0.2 });
const ROPE = M.cloth(0xb09a74);
/** Everything that is not honey: the colours of the laundry of deck four */
const LINEN = [0x5a86a8, 0x9ac0ac, 0xc88a92, 0xd8ccb4, 0xc8a040, 0x7a5a86, 0x3e6a72, 0xb85a44];
const DOZE = [0x3aa8ff, 0x48f0a0, 0xff5a98, 0xffc850, 0x9468ff];

// ------------------------------------------------------------------ washing

function fabric(m: Model, top: (t: number) => V3, t0: number, t1: number, h: number, color: number, seed: number, band?: number): void {
  const at = (u: number, v: number): V3 => {
    const p = top(t0 + (t1 - t0) * u);
    const sag = 0.06 * Math.sin(u * Math.PI);
    return [p[0], p[1] - sag - h * v, p[2] + 0.13 * v * Math.sin(u * 7 + seed) + 0.1 * v * Math.sin(u * 3 + v * 3 + seed * 2)];
  };
  if (band === undefined) { m.surface(12, 8, (u, v) => at(u, v), M.cloth(color, { wear: 0.2 }), { leaf: true }); return; }
  for (let k = 0; k < 5; k++) m.surface(12, 2, (u, v) => at(u, (k + v) / 5), M.cloth(k % 2 ? band : color, { wear: 0.2 }), { leaf: true });
}
/** Washing line from (0, 0, 0) to (len, rise, 0) with the laundry of a very large family on it */
export const washLine = prop((m, len: number = 20, rise: number = 0, seed: number = 1) => {
  const r = dice(seed * 23 + 1);
  const at = (t: number): V3 => [t * len, rise * t - len * 0.075 * 4 * t * (1 - t), 0];
  m.tube(Array.from({ length: 21 }, (_, i) => at(i / 20)), 0.022, ROPE, { sides: 5 });
  let x = 0.8;
  for (let i = 0; x < len - 1.4; i++) {
    const kind = Math.floor(r() * 5);
    const c = LINEN[Math.floor(r() * 8)];
    const t = (d: number): number => (x + d) / len;
    let w = 0.5;
    if (kind <= 1) fabric(m, at, t(0), t((w = 1.4 + r() * 1.3)), 1.3 + r() * 0.9, c, i, r() < 0.5 ? LINEN[(i + 3) % 8] : undefined);
    else if (kind === 2) {
      // Socks. They do not come in pairs here either
      const n = 3 + Math.floor(r() * 4);
      w = n * 0.24;
      for (let k = 0; k < n; k++) { const p = at(t(k * 0.24 + 0.1)); const q = M.cloth(LINEN[Math.floor(r() * 8)]); strand(m, [[p[0], p[1], 0], [p[0], p[1] - 0.26, 0.01], [p[0] + 0.13, p[1] - 0.36, 0.02]], 0.055, q, { sides: 7, segs: 7 }); }
    } else if (kind === 3) {
      // A romper with six sleeves
      w = 1.1;
      const p = at(t(0.55));
      const q = M.cloth(c);
      blob(m, [p[0], p[1] - 0.5, 0], [0.27, 0.46, 0.07], q, { sides: 14, rings: 8 });
      for (let k = 0; k < 3; k++) for (const s of [-1, 1]) strand(m, [[p[0] + s * 0.2, p[1] - 0.24 - k * 0.2, 0], [p[0] + s * 0.52, p[1] - 0.3 - k * 0.22, 0.03]], 0.07, q, { sides: 7, segs: 4 });
      for (let k = 0; k < 3; k++) m.ball(0.022, M.gloss(0xe0d4b0), { at: [p[0], p[1] - 0.3 - k * 0.16, 0.075], sides: 6 });
    } else fabric(m, at, t(0), t((w = 0.6)), 0.8, c, i, LINEN[(i + 5) % 8]);
    for (const d of [0.05, w - 0.05]) { const p = at(t(d)); m.box(0.03, 0.12, 0.05, M.wood(0xb08a58), { at: [p[0], p[1] - 0.06, 0], bevel: 0.005 }); }
    x += w + 0.16 + r() * 0.5;
  }
});

// ------------------------------------------------------------------ lights

/** A night light in a jar on `drop` metres of thread, from y = 0 down. `k` is its colour: whoever asked for it chose. */
export const nightJar = prop((m, drop: number = 4, k: number = 0) => {
  const c = DOZE[k % 5];
  m.cyl(0.006, drop, ROPE, { at: [0, -drop, 0], sides: 4 });
  m.lathe([[0.001, 0], [0.15, 0.02], [0.17, 0.1], [0.16, 0.3], [0.1, 0.36], [0.1, 0.42]], M.glass(c, 0.36, { rough: 0.05 }), { at: [0, -drop - 0.42, 0], sides: 16 }).cyl(0.11, 0.05, M.polished(0xb08a3e), { at: [0, -drop - 0.03, 0], sides: 14 });
  blob(m, [0, -drop - 0.26, 0], [0.085, 0.11, 0.085], M.glow(c, 1.25, 'lullaby'), { lump: 0.2, seed: k, sides: 10, rings: 7 });
  m.light([0, -drop - 0.4, 0], c, 1.7, 7);
});

// ------------------------------------------------------------------ towers of cradles

/** Column of cradles from the honey to the roof, `h` high and about `r` thick, every one of them made up with something else */
export const combTower = prop((m, h: number = 24, r: number = 2.1, seed: number = 1) => {
  const d = dice(seed * 41 + 2);
  const wide = (y: number): number => r * (0.82 + 0.5 * Math.pow(Math.abs((y / h) * 2 - 1), 3) + 0.08 * Math.sin(y * 0.9 + seed));
  m.surface(40, 40, (u, v) => { const a = u * TAU; const y = v * h; const q = wide(y) * (0.94 + 0.1 * noise(Math.cos(a) * 2 + seed, y * 0.5, Math.sin(a) * 2)); return [Math.cos(a) * q, y, -Math.sin(a) * q]; }, HUSK, { closeU: true });
  const [cw, ch] = [1.42, 1.24];
  for (let row = 0; row * ch < h - 2.6; row++) {
    const y = 1.5 + row * ch;
    const q = wide(y);
    const n = Math.max(5, Math.round((TAU * q) / cw));
    for (let i = 0; i < n; i++) {
      if (d() < 0.1) continue;
      const a = ((i + (row % 2) * 0.5) / n) * TAU;
      const deg = (a * 180) / Math.PI;
      const p = (out: number, side: number, up: number): V3 => [Math.sin(a) * (q + out) + Math.cos(a) * side, y + up, Math.cos(a) * (q + out) - Math.sin(a) * side];
      m.tube(Array.from({ length: 7 }, (_, k) => { const b = (k / 6) * TAU + 0.52; return p(0.22 + 0.07 * Math.max(0, -Math.sin(b)), Math.cos(b) * 0.62, Math.sin(b) * 0.55); }), 0.1, WAX, { sides: 5, segments: 12 });
      const c = LINEN[Math.floor(d() * 8)];
      // Tucked in, with a head on a pillow, or empty and made
      blob(m, p(0.06, 0, -0.2), [0.48, 0.22, 0.16], M.cloth(c), { rot: [0, deg, 0], sides: 10, rings: 6 });
      if (d() < 0.72) blob(m, p(0.12, 0.04, 0.06), [0.15, 0.13, 0.13], M.flesh([0xb87a5a, 0x8a6a7a, 0xa88a5a][Math.floor(d() * 3)], { rough: 0.3 }), { rot: [0, deg, 0], sides: 8, rings: 6 });
      if (d() < 0.24) m.ball(0.06, M.glow(DOZE[Math.floor(d() * 5)], 2.4, 'lullaby'), { at: p(0.26, 0.34, 0.28), sides: 7 });
    }
  }
  // Wax that ran down, and light on the way up
  for (let i = 0; i < 9; i++) { const a = d() * TAU; const y = h * d(); const q = wide(y) + 0.1; strand(m, [[Math.sin(a) * q, y, Math.cos(a) * q], [Math.sin(a) * (q + 0.1), y - 0.9, Math.cos(a) * (q + 0.1)], [Math.sin(a) * (q + 0.12), y - 1.7 - d(), Math.cos(a) * (q + 0.12)]], (v) => 0.12 * (1 - v) + 0.03, WAX, { sides: 7, segs: 8 }); }
  for (const y of [3, 9, 15]) if (y < h - 3) for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + y; m.light([Math.sin(a) * (r + 1.6), y, Math.cos(a) * (r + 1.6)], DOZE[(i + y) % 5], 1.8, 7); }
  m.solid(r * 1.6, h, r * 1.6);
});

// ------------------------------------------------------------------ the one who is too big

/** Cradle for somebody who has not stopped growing, 7 m long, on rockers; middle of the rockers at y = 0. The one in it is `bigSleeper`. */
export const bigCradle = prop((m) => {
  m.surface(44, 16, (u, v) => {
    const a = -u * TAU;
    const p = v < 0.5 ? v * 2 : 2 - v * 2;
    const k = (0.55 + 0.45 * Math.sqrt(p)) * (v < 0.5 ? 1.05 : 0.95);
    const hood = 1.5 * Math.max(0, -Math.cos(a)) ** 2 * p * p;
    return [Math.cos(a) * 3.5 * k, 0.8 + 1.7 * p ** 1.3 + hood, Math.sin(a) * 1.9 * k];
  }, WAX, { closeU: true });
  for (const x of [-1.9, 1.9]) m.tube(Array.from({ length: 13 }, (_, i): V3 => { const a = ((i / 12) * 2 - 1) * 0.72; return [x, 3.4 - Math.cos(a) * 3.3, Math.sin(a) * 3.3]; }), 0.17, BONE, { sides: 9 });
  for (const x of [-1.9, 1.9]) for (const s of [-1, 1]) strand(m, [[x, 0.3, s * 1.1], [x * 0.95, 1.1, s * 1.35], [x * 0.9, 1.7, s * 1.7]], 0.13, BONE, { sides: 8 });
  m.tube([[-3.2, 3.9, 0], [-2.4, 4.7, 0], [-1.4, 4.5, 0]], 0.05, BONE, { sides: 7, corner: 0.3 }).add(paperMoon(0xffd890), { at: [-1.4, 4.5, 0] });
});
/** Whoever sleeps in it: horns, a night cap, and a quilt of nine blankets. Same origin as the cradle. */
export const bigSleeper = prop((m) => {
  const hide = M.flesh(0x7a5a62, { rough: 0.4 });
  blob(m, [-1.9, 2.3, 0], [0.86, 0.72, 0.8], hide, { lump: 0.08, seed: 3 });
  for (const s of [-1, 1]) { strand(m, [[-1.8, 2.7, s * 0.55], [-1.7, 3.05, s * 0.95], [-1.95, 3.4, s * 1.05]], (v) => 0.17 * (1 - v) + 0.02, BONE, { sides: 9 }); m.tube([[-1.24, 2.5, s * 0.2], [-1.14, 2.42, s * 0.34], [-1.2, 2.44, s * 0.48]], 0.022, M.flesh(0x3a2a30), { sides: 6 }); }
  // The cap, with a bobble
  strand(m, [[-2.2, 2.7, 0], [-2.5, 3.2, 0.1], [-2.7, 3.2, 0.6], [-2.66, 2.8, 0.9]], (v) => 0.56 * (1 - v) ** 0.8 + 0.04, M.cloth(0x5a86a8), { sides: 16, segs: 18 });
  m.ball(0.15, M.cloth(0xe0d4bc), { at: [-2.66, 2.7, 0.92], sides: 10 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m.surface(8, 8, (u, v) => {
    const x = -1.2 + (i + u) * 1.32;
    const wide = 1.66 * Math.sqrt(1 - (Math.max(0, x) / 3.3) ** 2);
    const z = ((j + v) / 3 - 0.5) * 2 * wide;
    const q = 1 - (z / (wide * 1.06)) ** 2;
    return [x, 1.75 + 1.05 * Math.sqrt(Math.max(0.02, q)) * (1 - 0.1 * ((x - 0.4) / 2.4) ** 2) + 0.05 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), -z];
  }, M.cloth(LINEN[(i * 3 + j * 5) % 8]), { leaf: true });
  blob(m, [-0.95, 2.5, 0.9], [0.2, 0.17, 0.22], hide);
  m.add(plush(), { at: [-0.9, 2.68, 0.5] });
});
const plush = prop((m) => {
  const c = M.cloth(0xc8a86a);
  blob(m, [0, 0.18, 0], [0.17, 0.2, 0.14], c);
  blob(m, [0, 0.46, 0], [0.13, 0.12, 0.12], c);
  for (const s of [-1, 1]) { blob(m, [s * 0.1, 0.56, 0], [0.05, 0.05, 0.03], c); blob(m, [s * 0.19, 0.2, 0.05], [0.06, 0.11, 0.06], c); blob(m, [s * 0.1, 0.03, 0.12], [0.07, 0.06, 0.12], c); }
});

// ------------------------------------------------------------------ over all of them

/** The great mobile's outer hoop, 15 m across, hanging from y = 0 with its hoop at y = -5: whatever was interesting on the ark */
export const mobileHoop = prop((m) => {
  const R = 7.4;
  m.tube(Array.from({ length: 41 }, (_, i): V3 => { const a = (i / 40) * TAU; return [Math.sin(a) * R, -5 + 0.12 * Math.sin(a * 5), Math.cos(a) * R]; }), 0.17, BONE, { sides: 8 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.tube([[0, 0, 0], [Math.sin(a) * R, -4.9, Math.cos(a) * R]], 0.03, ROPE, { sides: 5 }); }
  const hang = (a: number, drop: number, thing: Model, rot: V3 = [0, 0, 0], up = 0): void => {
    const p: V3 = [Math.sin(a) * R, -5, Math.cos(a) * R];
    m.tube([p, [p[0], -5 - drop, p[2]]], 0.02, ROPE, { sides: 5 }).add(thing, { at: [p[0], -5 - drop - up, p[2]], rot });
  };
  hang(0.2, 1.6, bicycle(0, 0x9a3a34), [0, 70, 0], 1);
  hang(1.1, 2.2, paperMoon(0xffd890));
  hang(1.9, 1, tuba(), [20, 40, 160], -0.2);
  hang(2.8, 1.4, parasol(1.3, 0x5a86a8, 0xd8ccb4), [0, 0, 0], 2.4);
  hang(3.7, 2.4, paperMoon(0x9affc8));
  hang(4.5, 1.4, bicycle(2, 0x3e6a72), [0, 250, 0], 0.7);
  hang(5.4, 1.2, parasol(1.1, 0xc88a92, 0xd8ccb4), [0, 0, 0], 2.4);
  for (let i = 0; i < 14; i++) hang((i / 14) * TAU + 0.35, 0.6 + ((i * 7) % 5) * 0.4, foldedStar(0.7 + (i % 3) * 0.2, i), [90, i * 40, 0], 0.3);
});
/** Inner hoop, 8 m across, turning the other way: a sun, and everybody who goes round it */
export const mobileSun = prop((m) => {
  m.tube([[0, 0, 0], [0, -4, 0]], 0.03, ROPE, { sides: 5 });
  blob(m, [0, -5, 0], [1.05, 1.05, 1.05], M.glow(0xffa83a, 1.1, 'lullaby'), { lump: 0.03 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; m.plate([[-0.2, 0], [0.2, 0], [0, 0.8]], 0.03, M.polished(0xc09a48), { at: [Math.sin(a) * 1.1, -5 + Math.cos(a) * 1.1, 0], rot: [0, 0, (-a * 180) / Math.PI], bevel: 0 }); }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const q = 2.4 + (i % 3) * 0.8;
    m.tube([[0, -3.9, 0], [Math.sin(a) * q, -4.1, Math.cos(a) * q], [Math.sin(a) * q, -5 - (i % 2) * 0.6, Math.cos(a) * q]], 0.02, BONE, { sides: 5 }).ball(0.24 + (i % 3) * 0.09, M.gloss([0x5a86a8, 0xb85a44, 0xc8a040, 0x9ac0ac, 0x7a5a86, 0xd8ccb4][i]), { at: [Math.sin(a) * q, -5.3 - (i % 2) * 0.6, Math.cos(a) * q], sides: 16 });
    if (i === 3) ring(m, 0.62, 0.03, M.polished(0xc09a48), { at: [Math.sin(a) * q, -5.9, Math.cos(a) * q], rot: [16, 0, 10], sides: 26 });
  }
  m.light([0, -6.6, 0], 0xffb050, 2.2, 14);
});

// ------------------------------------------------------------------ lessons

/** Claws and wax: everything is drawn in strokes of three */
const scratch = (g: CanvasRenderingContext2D, w: number, color: string) => (...p: number[]): void => {
  g.strokeStyle = color;
  g.lineCap = 'round';
  for (const o of [-1, 0, 1]) { g.lineWidth = w * (o ? 0.5 : 1); g.globalAlpha = o ? 0.45 : 1; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i] + o * w, p[i + 1] + o * w * 0.6); g.stroke(); }
  g.globalAlpha = 1;
};
const DARK = '#4a2416';
/** One of the small ones: a round body and six legs, `s` high */
function small(g: CanvasRenderingContext2D, x: number, y: number, s: number, color = DARK, happy = true): void {
  const l = scratch(g, s * 0.05, color);
  g.fillStyle = color;
  g.beginPath(); g.ellipse(x, y - s * 0.5, s * 0.34, s * 0.26, 0, 0, TAU); g.fill();
  for (let k = 0; k < 3; k++) for (const q of [-1, 1]) l(x + q * s * 0.2, y - s * 0.4, x + q * s * (0.44 + k * 0.08), y - s * (0.62 - k * 0.14), x + q * s * (0.5 + k * 0.1), y - k * 3);
  g.fillStyle = '#e8c894';
  for (const q of [-1, 1]) { g.beginPath(); g.arc(x + q * s * 0.12, y - s * 0.55, s * 0.05, 0, TAU); g.fill(); }
  if (happy) { g.strokeStyle = '#e8c894'; g.lineWidth = s * 0.03; g.beginPath(); g.arc(x, y - s * 0.48, s * 0.1, 0.4, 2.7); g.stroke(); }
}
/** Him. With the mop. */
function washer(g: CanvasRenderingContext2D, x: number, y: number, s: number, terrible: boolean): void {
  const l = scratch(g, s * 0.028, DARK);
  l(x - s * 0.22, y - s * 0.95, x + s * 0.22, y - s * 0.95, x + s * 0.22, y - s * 0.62, x - s * 0.22, y - s * 0.62, x - s * 0.22, y - s * 0.95);
  l(x - s * 0.18, y - s * 0.58, x + s * 0.18, y - s * 0.58, x + s * 0.15, y - s * 0.2, x - s * 0.15, y - s * 0.2, x - s * 0.18, y - s * 0.58);
  l(x - s * 0.1, y - s * 0.2, x - s * 0.14, y); l(x + s * 0.1, y - s * 0.2, x + s * 0.14, y);
  l(x + s * 0.18, y - s * 0.5, x + s * 0.44, y - s * 0.62); l(x + s * 0.44, y - s * 1.1, x + s * 0.44, y - s * 0.12);
  for (let k = -3; k <= 3; k++) l(x + s * 0.44, y - s * 0.14, x + s * (0.44 + k * 0.05), y);
  l(x, y - s * 0.95, x, y - s * 1.08);
  g.fillStyle = terrible ? '#c8482c' : DARK;
  for (const q of [-1, 1]) { g.beginPath(); g.arc(x + q * s * 0.1, y - s * 0.82, s * (terrible ? 0.055 : 0.035), 0, TAU); g.fill(); }
  if (terrible) for (let k = 0; k < 6; k++) l(x - s * 0.16 + k * s * 0.055, y - s * 0.72, x - s * 0.135 + k * s * 0.055, y - s * 0.65, x - s * 0.11 + k * s * 0.055, y - s * 0.72);
  else { g.strokeStyle = DARK; g.lineWidth = s * 0.03; g.beginPath(); g.arc(x, y - s * 0.76, s * 0.09, 0.3, 2.8); g.stroke(); }
}
const LESSONS: Array<(g: CanvasRenderingContext2D, w: number, h: number) => void> = [
  // What comes for those who leave their things lying about
  (g, w, h) => {
    washer(g, w * 0.36, h * 0.95, h * 0.82, true);
    for (let i = 0; i < 5; i++) small(g, w * (0.66 + (i % 3) * 0.12), h * (0.62 + Math.floor(i / 3) * 0.32), 62, DARK, false);
    const l = scratch(g, 3, '#c8482c');
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; l(w * 0.36 + Math.cos(a) * h * 0.36, h * 0.42 + Math.sin(a) * h * 0.34, w * 0.36 + Math.cos(a) * h * 0.44, h * 0.42 + Math.sin(a) * h * 0.4); }
  },
  // The family
  (g, w, h) => {
    const l = scratch(g, 7, DARK);
    l(w * 0.5, h * 0.2, w * 0.42, h * 0.36, w * 0.4, h * 0.66); l(w * 0.5, h * 0.2, w * 0.58, h * 0.36, w * 0.6, h * 0.66);
    g.fillStyle = DARK; g.beginPath(); g.ellipse(w * 0.5, h * 0.72, w * 0.16, h * 0.16, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(w * 0.5, h * 0.26, 34, 0, TAU); g.fill();
    for (let k = -2; k <= 2; k++) l(w * 0.5 + k * 10, h * 0.2, w * 0.5 + k * 30, h * 0.05);
    l(w * 0.42, h * 0.42, w * 0.2, h * 0.56); l(w * 0.58, h * 0.42, w * 0.8, h * 0.56);
    for (let i = 0; i < 13; i++) small(g, w * (0.07 + i * 0.072), h * 0.97, 44 + ((i * 7) % 3) * 8);
    // One place in the row has been left free
    const q = scratch(g, 3, '#c8482c');
    q(w * 0.47, h * 0.98, w * 0.53, h * 0.98);
  },
  // How to put one's feet
  (g, w, h) => {
    const l = scratch(g, 4, DARK);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) { const [x, y] = [w * (0.12 + i * 0.15), h * (0.26 + row * 0.3) + (i % 2) * 24]; l(x, y, x - 10, y - 24); l(x, y, x + 10, y - 24); l(x, y, x, y - 28); g.fillStyle = '#c8482c'; for (let k = 0; k <= (i + row * 6) % 6; k++) { g.beginPath(); g.arc(x - 14 + k * 7, y + 14, 2.6, 0, TAU); g.fill(); } }
  },
  // The same one, by somebody small, who has met him
  (g, w, h) => {
    washer(g, w * 0.34, h * 0.95, h * 0.78, false);
    small(g, w * 0.68, h * 0.95, 110);
    const l = scratch(g, 4, '#c8482c');
    l(w * 0.54, h * 0.4, w * 0.5, h * 0.32, w * 0.46, h * 0.36, w * 0.47, h * 0.44, w * 0.54, h * 0.54, w * 0.61, h * 0.44, w * 0.62, h * 0.36, w * 0.58, h * 0.32, w * 0.54, h * 0.4);
  },
];
const lesson = printsBy((i: number) => print(`little-lesson-${i}`, 640, 420, (g, w, h) => LESSONS[i % 4](g, w, h)));
/** Slab of wax with a lesson scratched into it, 3.4 x 2.3 m, leaning on two bones; `i`: 0 the washer, 1 the family, 2 feet, 3 the washer again */
export const lessonSlab = prop((m, i: number = 0) => {
  const edge = Array.from({ length: 22 }, (_, k): [number, number] => { const a = (k / 22) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; const q = 1 / Math.pow(Math.abs(c) ** 5 + Math.abs(s) ** 5, 0.2); return [c * 1.8 * q * (1 + 0.03 * Math.sin(k * 5 + i)), 1.55 + s * 1.24 * q * (1 + 0.03 * Math.sin(k * 3 + i))]; });
  m.plate(edge, 0.16, M.ceramic(0xc09a62, { rough: 0.5 }), { at: [0, 0, -0.16], rot: [-6, 0, 0], bevel: 0.05 }).print(lesson(i), 3.3, 2.16, { at: [0, 1.545, -0.153], rot: [-6, 0, 0] });
  for (const s of [-1, 1]) strand(m, [[s * 1.3, -0.1, 0.24], [s * 1.36, 0.7, -0.06], [s * 1.3, 2.4, -0.5]], (v) => 0.13 - 0.06 * v, BONE, { sides: 8 });
  m.light([0, 2.4, 1.8], 0xffe0b0, 1.6, 6).solid(3.5, 2.6, 0.6, [0, 0, -0.2]);
});

/** The post they are measured against, 4.6 m: a mark of wool for everybody who is big enough to go out */
export const tallPost = prop((m) => {
  strand(m, [[0, -0.3, 0], [0.04, 2, 0], [-0.03, 4.6, 0]], (v) => 0.2 - 0.05 * v, BONE, { sides: 12, segs: 16 });
  const r = dice(8);
  for (let i = 0; i < 34; i++) { const y = 0.35 + 4 * r() ** 1.5; ring(m, 0.215 - y * 0.008, 0.016, M.cloth(LINEN[i % 8]), { at: [0.01, y, 0], sides: 16 }); if (i % 3 === 0) strand(m, [[0.2, y, 0], [0.3, y - 0.05, 0.02], [0.32, y - 0.24, 0.02]], 0.012, M.cloth(LINEN[i % 8]), { sides: 5 }); }
  for (let y = 0.5; y < 4.4; y += 0.5) m.box(0.34, 0.03, 0.05, HUSK, { at: [0.04, y, 0.17], bevel: 0.008 });
  // A step stool for whoever would like to be a little taller
  m.box(0.7, 0.07, 0.4, M.wood(0x9a7448), { at: [0.5, 0.3, 0.4], bevel: 0.02 });
  for (const s of [-1, 1]) m.box(0.06, 0.3, 0.34, M.wood(0x8a6640), { at: [0.5 + s * 0.28, 0, 0.4], bevel: 0.015 });
  m.solid(0.6, 4, 0.6);
});

/** Supper: a rail with bottles from the med-bay, each with the finger of a rubber glove on it, 3 m */
export const honeyBar = prop((m) => {
  for (const s of [-1, 1]) strand(m, [[s * 1.5, -0.2, 0], [s * 1.55, 1, 0], [s * 1.4, 2, 0]], (v) => 0.11 - 0.05 * v, BONE, { sides: 8 });
  m.tube([[-1.45, 1.9, 0], [1.45, 1.9, 0]], 0.05, BONE, { sides: 8 });
  const honey = M.glow(0xffa030, 0.7);
  for (let i = 0; i < 9; i++) {
    const x = -1.2 + i * 0.3;
    const y = 1.62 - (i % 3) * 0.28;
    m.tube([[x, 1.9, 0], [x, y + 0.16, 0]], 0.01, ROPE, { sides: 4 }).cyl(0.085, 0.34, M.glass(0xe8f0f0, 0.35, { rough: 0.05 }), { at: [x, y - 0.18, 0], sides: 12 }).cyl(0.075, 0.06 + ((i * 5) % 7) * 0.035, honey, { at: [x, y - 0.17, 0], sides: 10 });
    blob(m, [x, y - 0.26, 0], [0.035, 0.09, 0.035], M.rubber(0xd8b0a0), { sides: 8, rings: 5 });
  }
  m.cyl(0.34, 0.5, M.steel(0x8a8e90), { at: [1, 0, 0.7], sides: 20, bevel: 0.02 }).cyl(0.31, 0.02, honey, { at: [1, 0.47, 0.7], sides: 18 }).tube([[0.8, 0.5, 0.7], [0.5, 1, 0.8]], 0.02, M.steel(0x8a8e90), { sides: 6 });
  m.light([0, 1.4, 0.8], 0xffb050, 1.6, 6).solid(3.2, 1.9, 0.4);
});

/** Letters off crates and doors, made into blocks; a tower of them that somebody was very proud of */
const face = printsBy((i: number) => print(`little-block-${i}`, 96, 96, (g, w, h) => { g.fillStyle = ['#c8563c', '#3e7a86', '#c8a040', '#6a8a4a', '#7a5a86'][i % 5]; g.font = '700 76px Georgia, serif'; g.textAlign = 'center'; g.fillText('MOTHERCUBSX'[i % 11], w / 2, h / 2 + 27); }));
export const blockTower = prop((m, seed: number = 1) => {
  const r = dice(seed * 9);
  const wood = M.wood(0xc0a070, { wear: 0.5 });
  const block = (x: number, y: number, z: number, s: number, yaw: number, k: number): void => {
    m.box(s, s, s, wood, { at: [x, y, z], rot: [0, yaw, 0], bevel: 0.03 });
    const a = (yaw * Math.PI) / 180;
    for (const q of [0, 1]) m.print(face(k + q * 3), s * 0.8, s * 0.8, { at: [x + Math.sin(a + q * 1.571) * (s / 2 + 0.006), y + s / 2, z + Math.cos(a + q * 1.571) * (s / 2 + 0.006)], rot: [0, yaw + q * 90, 0] });
  };
  let [x, y, z] = [0, 0, 0];
  for (let i = 0; i < 7; i++) { const s = 0.5 - i * 0.035; block(x, y, z, s, r() * 40 - 20, i + seed); y += s; x += (r() - 0.45) * 0.1; z += (r() - 0.5) * 0.1; }
  for (let i = 0; i < 6; i++) { const a = r() * TAU; const q = 0.8 + r() * 0.9; block(Math.cos(a) * q, 0, Math.sin(a) * q, 0.34 + r() * 0.12, r() * 90, i * 3 + seed); }
  m.solid(0.6, 2.6, 0.6);
});

/** A train of ration tins on buttons for wheels, going round on forks, 2.4 m across; under one's feet */
export const tinTrain = prop((m, seed: number = 1) => {
  const R = 1.1;
  for (const q of [R - 0.09, R + 0.09]) m.tube(Array.from({ length: 33 }, (_, i): V3 => { const a = (i / 32) * TAU; return [Math.cos(a) * q, 0.03, Math.sin(a) * q]; }), 0.012, M.steel(0xa0a4a6), { sides: 5 });
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; m.box(0.32, 0.015, 0.035, M.steel(0xa0a4a6), { at: [Math.cos(a) * R, 0.005, Math.sin(a) * R], rot: [0, (-a * 180) / Math.PI, 0], bevel: 0.004 }); }
  for (let i = 0; i < 6; i++) {
    const a = 0.5 + i * 0.42 + seed;
    const [x, z, deg] = [Math.cos(a) * R, Math.sin(a) * R, (-a * 180) / Math.PI + 90];
    m.cyl(0.12, 0.34, M.paint([0xb85a44, 0x5a86a8, 0xc8a040, 0x9ac0ac][i % 4], { wear: 0.5 }), { at: [x - Math.cos((-deg * Math.PI) / 180) * 0.17, 0.19, z - Math.sin((-deg * Math.PI) / 180) * 0.17], rot: [0, deg, -90], sides: 16 });
    for (const [d, s] of [[-0.1, -1], [-0.1, 1], [0.1, -1], [0.1, 1]]) { const b = (-deg * Math.PI) / 180; m.ball(0.05, M.gloss(0x2a2624), { at: [x + Math.cos(b) * d - Math.sin(b) * s * 0.1, 0.08, z + Math.sin(b) * d + Math.cos(b) * s * 0.1], sides: 8 }); }
    if (i === 5) m.cyl(0.04, 0.16, M.paint(0x2a2624), { at: [x, 0.3, z], r2: 0.06, sides: 10 });
    else m.add(plush(), { at: [x, 0.26, z], rot: [0, deg + 90, 0], scale: 0.42 });
  }
});

export const samples = (): Samples => ({
  'wash line': { width: 16, build: (s) => void s.put(washLine(14, 0, 2), -7, 0, 0, { y: 4 }) },
  'night jars': { width: 5, build: (s) => { for (let i = 0; i < 5; i++) s.put(nightJar(1 + (i % 2) * 0.6, i), -1.6 + i * 0.8, 0, 0, { y: 3.4 }); } },
  'comb tower': { width: 12, build: (s) => void s.put(combTower(13, 2, 1), 0, 0) },
  'big cradle': { width: 11, build: (s) => void s.put(bigCradle(), 0, 0).put(bigSleeper(), 0, 0) },
  'great mobile': { width: 20, build: (s) => void s.put(mobileHoop(), 0, 0, 0, { y: 11 }).put(mobileSun(), 0, 0, 0, { y: 11 }) },
  'lessons, one and two': { width: 9, build: (s) => void s.put(lessonSlab(0), -2.1, 0).put(lessonSlab(1), 2.1, 0) },
  'lessons, three and four': { width: 9, build: (s) => void s.put(lessonSlab(2), -2.1, 0).put(lessonSlab(3), 2.1, 0) },
  'tall post': { width: 6, build: (s) => void s.put(tallPost(), 0, 0) },
  'honey bar': { width: 5, build: (s) => void s.put(honeyBar(), 0, 0) },
  'blocks and train': { width: 6, build: (s) => void s.put(blockTower(1), -1.6, 0).put(tinTrain(1), 1.5, 0) },
});
