import { M } from '../stage/matter';
import { type Model, prop } from '../stage/model';
import type { PrintRef } from '../stage/prints';
import type { Samples } from './library';
import { PICTURES } from './posterArt';
import { NOTICES, glueMarks } from './posterNotices';
import { type G, type V2, FACE, dice, drawn, hoop, knob, lacquer, loft, studs, upright } from './streetKit';

/** Posters and notices: forty-three prints and every way of putting them on a wall. Backs of wall pieces are at z = 0. */

export { PICTURES } from './posterArt';
export { NOTICES, glueMarks } from './posterNotices';

const PRINTS = { ...PICTURES, ...NOTICES };
export type PosterName = keyof typeof PRINTS;
export const POSTERS = Object.keys(PRINTS) as PosterName[];

/** The bare print of a poster, for other people's walls, doors and lockers */
export const posterPrint = (name: PosterName): PrintRef => PRINTS[name];

/** Its size on the wall in metres. A film poster is 0.6 x 0.85, a company letter 0.53 x 0.74. */
export const posterSize = (name: PosterName, scale = 1): V2 => [(PRINTS[name].w / 480) * scale, (PRINTS[name].h / 480) * scale];

// ---------------------------------------------------------------- damage

/** Ragged line between two points, for torn paper */
function ragged(from: V2, to: V2, rnd: () => number, rough: number): V2[] {
  const n = Math.max(6, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 9));
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const nx = -(to[1] - from[1]) / l;
  const ny = (to[0] - from[0]) / l;
  let drift = 0;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    drift = drift * 0.8 + (rnd() - 0.5) * rough;
    const k = (drift + (rnd() - 0.5) * rough * 0.4) * Math.sin(t * Math.PI) ** 0.3;
    return [from[0] + (to[0] - from[0]) * t + nx * k, from[1] + (to[1] - from[1]) * t + ny * k];
  });
}

/** Takes away the area inside `edge` plus `corners` and leaves the white core of the paper along the tear */
function tearOff(g: G, edge: V2[], corners: V2[], rnd: () => number): void {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  [...edge, ...corners].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  g.globalCompositeOperation = 'source-atop';
  g.lineJoin = 'round';
  for (let i = 0; i < edge.length - 1; i++) {
    g.strokeStyle = '#d9d2be';
    g.lineWidth = 4 + rnd() * 9;
    g.beginPath();
    g.moveTo(...edge[i]);
    g.lineTo(...edge[i + 1]);
    g.stroke();
  }
  g.restore();
}

export type Tear = 'corner' | 'strip' | 'half' | 'shreds';

/** A poster someone has had a go at. The hole is see-through. */
export const tornPrint = (name: PosterName, tear: Tear, seed = 1): PrintRef => {
  const p = PRINTS[name];
  return drawn(`torn-${name}-${tear}-${seed}`, p.w, p.h, (g, w, h, rnd) => {
    g.save();
    p.draw(g, w, h, rnd);
    g.restore();
    const d = dice(seed);
    const q = (x: number, y: number): V2 => [x * w, y * h];
    if (tear === 'corner') tearOff(g, ragged(q(1.02, 0.12 + d() * 0.2), q(0.45 + d() * 0.25, -0.02), d, 26), [q(1.1, -0.1)], d);
    if (tear === 'strip') {
      const x = 0.3 + d() * 0.3;
      tearOff(g, [...ragged(q(x, -0.02), q(x + 0.14, 0.72), d, 20), ...ragged(q(x + 0.16, 0.72), q(x + 0.24, -0.02), d, 20)], [], d);
    }
    if (tear === 'half') tearOff(g, ragged(q(-0.02, 0.5 + d() * 0.15), q(1.02, 0.42 + d() * 0.25), d, 60), [q(1.1, 1.1), q(-0.1, 1.1)], d);
    if (tear === 'shreds') {
      tearOff(g, ragged(q(0.24, -0.02), q(1.02, 0.36), d, 40), [q(1.1, -0.1)], d);
      tearOff(g, ragged(q(-0.02, 0.62), q(0.62, 1.02), d, 40), [q(-0.1, 1.1)], d);
      tearOff(g, [...ragged(q(1.02, 0.6), q(0.55, 0.56), d, 16), ...ragged(q(0.56, 0.62), q(1.02, 0.7), d, 16)], [], d);
    }
  });
};

// ---------------------------------------------------------------- on the wall

/** Poster pasted flat on a wall. `curl` lets a bottom corner come loose and roll up. */
export const pastedPoster = prop((m, name: PosterName = 'pond', curl: boolean = false, scale: number = 1) => {
  const [w, h] = posterSize(name, scale);
  if (!curl) {
    m.print(PRINTS[name], w, h, { at: [0, h / 2, 0.004] });
    return;
  }
  const p = PRINTS[name];
  const c = 0.13 * scale;
  const cut = drawn(`curl-${name}`, p.w, p.h, (g, pw, ph, rnd) => {
    g.save();
    p.draw(g, pw, ph, rnd);
    g.restore();
    const k = (0.13 / posterSize(name)[0]) * pw;
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(pw + 2, ph - k * 1.25);
    g.lineTo(pw - k, ph + 2);
    g.lineTo(pw + 2, ph + 2);
    g.fill();
    g.globalCompositeOperation = 'source-over';
  });
  m.print(cut, w, h, { at: [0, h / 2, 0.004] });
  // The loose corner: a sheet that leaves the wall along the cut and rolls over itself
  const a: V2 = [w / 2, c * 1.25];
  const b: V2 = [w / 2 - c, 0];
  const nx = 0.78;
  const ny = -0.62;
  m.surface(5, 7, (u, v) => {
    const s = v * c * 0.78 * (1 - Math.abs(u - 0.5) * 2) + 0.0005;
    const turn = (s / c) * 4.2;
    const out = Math.sin(turn) * c * 0.24;
    const up = (1 - Math.cos(turn)) * c * 0.24;
    return [a[0] + (b[0] - a[0]) * (1 - u) + nx * out, a[1] + (b[1] - a[1]) * (1 - u) + ny * out, 0.005 + up];
  }, M.leaf(0xb9b09a, { kind: 'paper', rough: 0.9 }), { leaf: true, size: [0.2, 0.2] });
});

/** Torn poster, straight on the wall or over what was there before (`under`) */
export const tornPoster = prop((m, name: PosterName = 'vote vel', tear: Tear = 'strip', under: PosterName | '' = '', seed: number = 1) => {
  const [w, h] = posterSize(name);
  if (under) {
    const [uw, uh] = posterSize(under);
    m.print(PRINTS[under], uw, uh, { at: [0.012, h / 2 - 0.01, 0.003], rot: [0, 0, -1.2] });
  }
  m.print(tornPrint(name, tear, seed), w, h, { at: [0, h / 2, 0.006], rot: [0, 0, (dice(seed)() - 0.5) * 2] });
});

/** Years of pasting on one spot: old glue, three or four layers, the newest in front. About 1.5 x 1.3 m. */
export const pastedOver = prop((m, names: PosterName[] = ['vote rourke', 'band night', 'film laundry', 'skating'], seed: number = 1) => {
  const r = dice(seed);
  m.print(glueMarks, 0.9, 0.9, { at: [-0.28, 0.62, 0.002], rot: [0, 0, 4] });
  m.print(glueMarks, 0.8, 0.8, { at: [0.4, 0.74, 0.0025], rot: [0, 0, 190] });
  names.forEach((name, i) => {
    const last = i === names.length - 1;
    const [w, h] = posterSize(name);
    const x = (i / Math.max(1, names.length - 1) - 0.5) * 0.82 + (r() - 0.5) * 0.1;
    const y = 0.62 + (r() - 0.5) * 0.24;
    const ref = last || r() < 0.3 ? PRINTS[name] : tornPrint(name, (['corner', 'shreds', 'half', 'strip'] as const)[(i + seed) % 4], seed + i);
    m.print(ref, w, h, { at: [x, y, 0.005 + i * 0.0025], rot: [0, 0, (r() - 0.5) * 7] });
  });
});

/** Fly-posting: the same poster over and over, one row, one of them upside down if somebody was tired */
export const posterRow = prop((m, name: PosterName = 'band night', n: number = 4, tired: boolean = false) => {
  const [w, h] = posterSize(name);
  for (let i = 0; i < n; i++) {
    const r = dice(i + name.length * 7);
    const flip = tired && i === n - 2 ? 180 : 0;
    m.print(PRINTS[name], w, h, { at: [(i - (n - 1) / 2) * (w - 0.012), h / 2 + (r() - 0.5) * 0.02, 0.004 + (i % 2) * 0.0015], rot: [0, 0, flip + (r() - 0.5) * 1.6] });
  }
});

/** A sheet held by drawing pins or tape, standing a little off the wall at the bottom */
export const pinnedNotice = prop((m, name: PosterName = 'lost cat', hold: 'pins' | 'tape' | 'one pin' = 'pins', tilt: number = 0) => {
  const [w, h] = posterSize(name);
  const lift = 1.6;
  const z = Math.sin((lift * Math.PI) / 180) * (h / 2) + 0.004;
  const paperBack = M.paper(0xa8a08c);
  m.box(w - 0.004, h - 0.004, 0.0012, paperBack, { at: [0, h / 2, z], rot: [-lift, 0, tilt], bevel: 0, mid: true });
  m.print(PRINTS[name], w, h, { at: [0, h / 2, z + 0.0022], rot: [-lift, 0, tilt] });
  const c = Math.cos((tilt * Math.PI) / 180);
  const s = Math.sin((tilt * Math.PI) / 180);
  const spot = (x: number, y: number): [number, number] => [x * c - y * s, h / 2 + x * s + y * c];
  const colors = [0x9a3a2c, 0x3a5a78, 0xb08a34, 0x4a6a4a];
  if (hold === 'tape') {
    for (const q of [-1, 1]) {
      const [x, y] = spot((q * w) / 2 - q * 0.02, h / 2 - 0.01);
      m.box(0.075, 0.026, 0.0008, M.plastic(0xb8ab84, { rough: 0.7 }), { at: [x, y, 0.008 + 0.002], rot: [0, 0, tilt + q * 40], bevel: 0, mid: true });
    }
    return;
  }
  const at = hold === 'pins' ? [[-1, 1], [1, 1]] : [[0, 1]];
  at.forEach(([a, b], i) => {
    const [x, y] = spot(a * (w / 2 - 0.018), b * (h / 2 - 0.018));
    m.lathe([[0.009, 0], [0.007, 0.004], [0.004, 0.008], [0.006, 0.013], [0, 0.015]], M.gloss(colors[(i + name.length) % 4]), { at: [x, y, 0.009], rot: [90, 0, 0], sides: 8 });
  });
});

/** Poster behind glass in a frame. `frame`: 0 black steel, 1 brass, 2 oak. `lamp` puts a picture light above it. */
export const framedPoster = prop((m, name: PosterName = 'atrium', frame: number = 0, lamp: boolean = false, scale: number = 1) => {
  const [w, h] = posterSize(name, scale);
  const mount = frame === 2 ? 0.05 : 0.022;
  const W = w + mount * 2;
  const H = h + mount * 2;
  const t = frame === 0 ? 0.022 : 0.036;
  const mat = [M.paint(0x23282b, { wear: 0.4 }), M.polished(0x8a6a34, { rough: 0.3 }), M.wood(0x5c4330)][frame] ?? M.wood(0x5c4330);
  m.box(W, H, 0.012, M.paper(frame === 1 ? 0x2c3a36 : 0xa9a18c), { at: [0, H / 2 + t, 0.008], bevel: 0, mid: true });
  m.print(PRINTS[name], w, h, { at: [0, H / 2 + t, 0.016] });
  const d = 0.034;
  for (const s of [-1, 1]) {
    m.box(W + t * 2, t, d, mat, { at: [0, s < 0 ? 0 : H + t, d / 2], bevel: 0.005 });
    upright(m, () => m.box(t, H, d, mat, { at: [s * (W / 2 + t / 2), t, d / 2], bevel: 0.005 }));
  }
  if (frame === 1) for (const x of [-1, 1]) for (const y of [0, 1]) studs(m, [[x * (W / 2 + t / 2), t / 2 + y * (H + t), d]], 0.007, M.polished(0xa8843e));
  m.box(W, H, 0.003, M.glass(0x6a7a80, 0.05), { at: [0, H / 2 + t, 0.026], bevel: 0, mid: true });
  if (lamp) {
    const top = H + t * 2;
    m.tube([[0, top - 0.01, 0.02], [0, top + 0.07, 0.05], [0, top + 0.08, 0.13]], 0.007, M.polished(0x8a6a34), { corner: 0.04 });
    m.lathe([[0.028, -0.17], [0.028, 0.17]], M.polished(0x8a6a34), { at: [0, top + 0.07, 0.15], rot: [0, 90, 90], sides: 12, arc: 200 });
    m.cyl(0.01, 0.3, M.glow(0xffd9a0, 1.6), { at: [0.15, top + 0.068, 0.148], rot: [0, 0, 90], sides: 6, bevel: 0 });
    m.light([0, top + 0.03, 0.2], 0xffd9a0, 0.9, 2.6, [0, -0.9, -0.35]);
  }
});

/** Lit glass case for the big posters outside a cinema or at a stop: 0.86 x 1.3 m, `legs` for a free-standing one */
export const posterCase = prop((m, name: PosterName = 'film laundry', lit: boolean = true, legs: boolean = false, color: number = 0x2c3c3a, heading: string = 'Now showing') => {
  const [pw, ph] = posterSize(name, 1.12);
  const w = pw + 0.2;
  const h = ph + 0.36;
  const y0 = legs ? 0.62 : 0;
  const d = 0.12;
  const z = legs ? 0 : d / 2;
  const f = lacquer(color);
  m.box(w, h, d - 0.03, f, { at: [0, y0, z - 0.012], bevel: 0.014 });
  for (const s of [-1, 1]) {
    m.box(0.055, h, 0.05, f, { at: [s * (w / 2 - 0.0275), y0, z + d / 2 - 0.028], bevel: 0.01 });
    m.box(w, 0.055, 0.05, f, { at: [0, s < 0 ? y0 : y0 + h - 0.055, z + d / 2 - 0.028], bevel: 0.01 });
  }
  m.box(w - 0.1, 0.02, 0.03, f, { at: [0, y0 + ph + 0.125, z + d / 2 - 0.03], bevel: 0.004 });
  const paperZ = z + d / 2 - 0.024;
  m.box(w - 0.1, h - 0.1, 0.004, M.paper(lit ? 0xa89c80 : 0x6a6254), { at: [0, y0 + h / 2, paperZ - 0.006], bevel: 0, mid: true });
  m.print(PRINTS[name], pw, ph, { at: [0, y0 + 0.09 + ph / 2, paperZ], ...(lit ? { glow: 0.42, glowMode: 'steady' as const } : {}) });
  const head = drawn(`case-${heading}`, 220, 44, (g, W, H) => {
    g.fillStyle = '#2a221c';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#d8b46a';
    g.font = `700 27px ${FACE.didot}`;
    g.textAlign = 'center';
    g.fillText(heading, W / 2, 32, W - 16);
  });
  m.print(head, w - 0.12, 0.125, { at: [0, y0 + h - 0.12, paperZ + 0.002], ...(lit ? { glow: 0.6, glowMode: 'steady' as const } : {}) });
  m.box(w - 0.1, h - 0.1, 0.004, M.glass(0x5a6a70, 0.05), { at: [0, y0 + h / 2, z + d / 2 - 0.012], bevel: 0, mid: true });
  // Lock, hinges, a small roof against the drips
  m.cyl(0.012, 0.01, M.polished(0x8a6a34), { at: [w / 2 - 0.028, y0 + h * 0.5, z + d / 2 - 0.002], rot: [90, 0, 0], sides: 10 });
  for (const q of [0.2, 0.8]) m.cyl(0.009, 0.07, M.steel(0x7a7f80), { at: [-w / 2 - 0.002, y0 + h * q, z + d / 2 - 0.02], sides: 8 });
  m.box(w + 0.06, 0.022, d + 0.05, f, { at: [0, y0 + h, z + 0.01], bevel: 0.008 });
  if (legs) {
    for (const s of [-1, 1]) {
      m.cyl(0.026, y0 + h - 0.1, lacquer(color), { at: [s * (w / 2 - 0.06), 0, -0.05], sides: 10 });
      m.lathe([[0.07, 0], [0.07, 0.012], [0.034, 0.03], [0.026, 0.07]], M.cast(0x2a2e30), { at: [s * (w / 2 - 0.06), 0, -0.05], sides: 12 });
    }
    m.solid(w, y0 + h, 0.16);
  }
  if (lit) m.light([0, y0 + h * 0.6, z + 0.35], 0xe8cfa0, 0.7, 2.8, [0, -0.2, 1]);
});

/** Cork board full of notices. `w` 0.9 to 3 m wide, 1.1 m high; `names` are pinned from the left, then scraps fill the gaps. */
export const noticeBoard = prop((m, w: number = 1.8, names: PosterName[] = ['swaps', 'bowling', 'lost cat'], seed: number = 1, title: string = 'Main Street') => {
  const h = 1.1;
  const oak = M.wood(0x4c3828);
  m.box(w - 0.05, h - 0.05, 0.016, M.paper(0x6e4f30, { rough: 0.95 }), { at: [0, h / 2, 0.012], bevel: 0, mid: true });
  for (const s of [-1, 1]) {
    m.box(w, 0.045, 0.038, oak, { at: [0, s < 0 ? 0 : h - 0.045, 0.019], bevel: 0.006 });
    upright(m, () => m.box(0.045, h - 0.09, 0.038, oak, { at: [s * (w / 2 - 0.0225), 0.045, 0.019], bevel: 0.006 }));
  }
  const plate = drawn(`board-${title}`, 200, 40, (g, W, H) => {
    g.fillStyle = '#b4934e';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#2a2016';
    g.font = `700 25px ${FACE.didot}`;
    g.textAlign = 'center';
    g.fillText(title, W / 2, 28, W - 14);
  });
  m.box(0.36, 0.075, 0.012, M.polished(0x8a6a34), { at: [0, h - 0.06, 0.036], bevel: 0.004 });
  m.print(plate, 0.34, 0.062, { at: [0, h - 0.0225, 0.0495] });
  const r = dice(seed);
  let x = -w / 2 + 0.08;
  names.forEach((name, i) => {
    const [pw, ph] = posterSize(name, 0.92);
    if (x + pw > w / 2 - 0.05) return;
    m.add(pinnedNotice(name, i % 3 === 1 ? 'one pin' : 'pins', Math.round((r() - 0.5) * 6)), { at: [x + pw / 2, 0.12 + r() * Math.max(0, h - ph - 0.24), 0.016], scale: 0.92 });
    x += pw + 0.03 + r() * 0.05;
  });
  // Loose scraps, a ticket, a photograph, a button on a string
  const scraps = Math.round(w * 5);
  const tones = [0xb8a878, 0xa8b0a4, 0xb89a90, 0xb5ad98, 0xa49a5a];
  for (let i = 0; i < scraps; i++) {
    const sw = 0.07 + r() * 0.08;
    const sh = 0.06 + r() * 0.09;
    const px = i < scraps * 0.55 && x < w / 2 - 0.2 ? x + r() * (w / 2 - 0.08 - x) : (r() - 0.5) * (w - 0.24);
    const py = i % 2 ? 0.09 + r() * 0.1 : h - 0.2 - r() * 0.1;
    const y = i < scraps * 0.55 && x < w / 2 - 0.2 ? 0.12 + r() * (h - 0.32) : py;
    const roll = (r() - 0.5) * 24;
    m.box(sw, sh, 0.001, M.paper(tones[i % 5]), { at: [px, y, 0.034 + i * 0.0006], rot: [-3, 0, roll], bevel: 0, mid: true });
    m.print(scrawl(i % 6), sw * 0.9, sh * 0.86, { at: [px, y, 0.0362 + i * 0.0006], rot: [-3, 0, roll] });
    knob(m, 0.006, M.gloss([0x9a3a2c, 0x3a5a78, 0xb08a34][i % 3]), [px, y + sh * 0.4, 0.04 + i * 0.0006], 6);
  }
});

const NOTES = ['Gone to look\nat stars. I.', 'Room 6:\nplease stop.', 'One glove.\nLeft.', 'Meeting\nabout\nmeetings', 'IOU 1 pie.\nT.', 'You left\nyour ladder\non me'];

/** Half a dozen small handwritten notes, 0 to 5 */
export const scrawl = (n: number): PrintRef =>
  drawn(`scrawl-${n}`, 96, 84, (g, w) => {
    g.fillStyle = ['#2c3a5a', '#5a2a22', '#26262a'][n % 3];
    g.textAlign = 'center';
    NOTES[n].split('\n').forEach((s, i, all) => {
      g.font = `700 17px ${n % 2 ? FACE.marker : FACE.hand}`;
      g.fillText(s, w / 2, 46 - all.length * 10 + i * 20 + 6, w - 4);
    });
  });

// ---------------------------------------------------------------- around the posters

/** Paste bucket with its brush, and a bundle of rolled posters that never went up */
export const pasteBucket = prop((m) => {
  m.lathe([[0.105, 0], [0.11, 0.012], [0.135, 0.25], [0.142, 0.256], [0.142, 0.262], [0.13, 0.26], [0.108, 0.17], [0, 0.17]], M.steel(0x6f7678, { wear: 0.8 }), { sides: 18 });
  m.cyl(0.111, 0.01, M.gloss(0xa9a28a, { rough: 0.35 }), { at: [0, 0.165, 0], bevel: 0, sides: 16 });
  hoop(m, 0.14, 0.004, M.steel(0x5a6062), { at: [0, 0.255, 0], rot: [62, 0, 0], arc: [0, 180], n: 12 });
  for (let i = 0; i < 4; i++) loft(m, [{ at: [0, 0, 0], r: 0.004 }, { at: [0.002, -0.05, 0.003], r: 0.009 }, { at: [0, -0.1 - i * 0.02, 0.006], r: 0.003 }], M.gloss(0xb0a990, { rough: 0.35 }), { at: [Math.sin(i * 1.4) * 0.14, 0.26, Math.cos(i * 1.4) * 0.14], sides: 6, steps: 5 });
  upright(m, () => m.cyl(0.013, 0.42, M.wood(0x6a5236), { at: [0.03, 0.17, 0], rot: [0, 0, -24], sides: 8 }));
  m.box(0.13, 0.05, 0.04, M.wood(0x5a4430), { at: [0.2, 0.545, 0], rot: [0, 0, -24], bevel: 0.006 });
  m.box(0.12, 0.05, 0.032, M.cloth(0x8a7c60), { at: [0.222, 0.592, 0], rot: [0, 0, -24], bevel: 0.004 });
  const roll = (x: number, z: number, y: number, len: number, a: number, c: number): void => {
    m.lathe([[0.026, 0], [0.026, len]], M.paper(c), { at: [x, y, z], rot: [0, a, 90], sides: 12 });
    for (const e of [0, 1]) m.cyl(0.026, 0.001, M.paper(blendRoll(c, e)), { at: [x - Math.cos((a * Math.PI) / 180) * len * e, y, z + Math.sin((a * Math.PI) / 180) * len * e], rot: [0, a, 90], sides: 12, bevel: 0 });
  };
  roll(0.42, 0.24, 0.026, 0.62, 8, 0xa89a78);
  roll(0.44, 0.295, 0.026, 0.62, 5, 0x8c9a94);
  roll(0.4, 0.268, 0.071, 0.6, 11, 0xa8806a);
  hoop(m, 0.052, 0.003, M.rubber(0x7a4a30), { at: [0.12, 0.045, 0.31], rot: [0, 8, 90], n: 12 });
});
const blendRoll = (c: number, e: number): number => (e ? c - 0x202020 : c - 0x181818);

/** Cardboard cut-out of the monster from "It came from the laundry", 1.75 m, with a hole for your face */
export const filmStandee = prop((m) => {
  const card = M.paper(0x7c6a50);
  const out: V2[] = [[-0.42, 0], [0.42, 0], [0.4, 0.7], [0.46, 0.86], [0.6, 1.2], [0.66, 1.5], [0.6, 1.66], [0.48, 1.62], [0.46, 1.46], [0.38, 1.16], [0.3, 1.3], [0.24, 1.52], [0.2, 1.75], [0.06, 1.76], [-0.08, 1.7], [-0.2, 1.78], [-0.26, 1.54], [-0.34, 1.28], [-0.42, 1.14], [-0.5, 1.44], [-0.56, 1.62], [-0.7, 1.6], [-0.68, 1.4], [-0.56, 1.02], [-0.44, 0.72]];
  const hole: V2[] = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * 6.283) * 0.115, 1.0 + Math.sin((i / 16) * 6.283) * 0.14]);
  m.plate(out, 0.012, card, { at: [0, 0, 0], rot: [-3, 0, 0], bevel: 0, holes: [hole] });
  const art = drawn('standee', 420, 540, (g, w, h) => {
    g.scale(w / 1.4, -h / 1.8);
    g.translate(0.7, -1.8);
    const path = (pts: V2[]): void => {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
    };
    path(out);
    g.save();
    g.clip();
    g.fillStyle = '#cfc6ae';
    g.fillRect(-1, 0, 2, 2);
    g.fillStyle = '#5a7f94';
    for (const [x, y] of [[-0.62, 1.56], [0.58, 1.58], [-0.18, 1.74], [0.16, 1.72]]) { g.beginPath(); g.ellipse(x, y, 0.13, 0.09, 0, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(60,50,46,0.55)';
    g.lineWidth = 0.014;
    for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(i * 0.062, 0); g.quadraticCurveTo(i * 0.09, 0.5, i * 0.05, 0.8); g.stroke(); }
    g.fillStyle = '#7a2c20';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.17, 1.3, 0.085, 0, 7); g.fill(); }
    g.fillStyle = '#d8a83c';
    for (const s of [-1, 1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.arc(s * 0.17 + a * 0.026, 1.3 + b * 0.026, 0.013, 0, 7); g.fill(); }
    // The mouth is the hole, so the teeth go round it
    g.fillStyle = '#2c1614';
    g.beginPath();
    g.ellipse(0, 1.0, 0.19, 0.21, 0, 0, 7);
    g.fill();
    g.fillStyle = '#e0d8bc';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283;
      g.beginPath();
      g.moveTo(Math.cos(a - 0.17) * 0.19, 1 + Math.sin(a - 0.17) * 0.21);
      g.lineTo(Math.cos(a + 0.17) * 0.19, 1 + Math.sin(a + 0.17) * 0.21);
      g.lineTo(Math.cos(a) * 0.13, 1 + Math.sin(a) * 0.15);
      g.fill();
    }
    g.fillStyle = '#8a3422';
    g.fillRect(-0.36, 0.14, 0.72, 0.3);
    g.save();
    g.scale(1, -1);
    g.fillStyle = '#e8c45a';
    g.textAlign = 'center';
    g.font = `0.115px ${FACE.heavy}`;
    g.fillText('Be the laundry', 0, -0.31, 0.66);
    g.font = `700 0.07px ${FACE.sign}`;
    g.fillStyle = '#e0d8bc';
    g.fillText('Put your face here', 0, -0.2, 0.6);
    g.restore();
    g.restore();
    g.globalCompositeOperation = 'destination-out';
    path(hole);
    g.fill();
    g.globalCompositeOperation = 'source-over';
  });
  m.print(art, 1.4, 1.8, { at: [0, 0.9 * Math.cos(0.052), 0.0145 - 0.9 * Math.sin(0.052)], rot: [-3, 0, 0] });
  // Folded strut behind it and the wear of many faces
  m.plate([[0, 0], [0.4, 0], [0.06, 1.05], [0, 1.05]], 0.008, card, { at: [0.004, 0, -0.03], rot: [0, 90, 0], bevel: 0 });
  m.box(0.6, 0.03, 0.05, M.wood(0x4a3a2a), { at: [0, 0, 0.0], bevel: 0.006 });
  m.solid(0.9, 1.7, 0.3, [0, 0, -0.1]);
});

/** Wire rack of film postcards, 1.5 m; turn it and it squeaks */
export const postcardRack = prop((m) => {
  const wire = M.steel(0x8d9394, { wear: 0.5 });
  m.lathe([[0.2, 0], [0.2, 0.012], [0.06, 0.03], [0.016, 0.05]], M.cast(0x2c3032), { sides: 18 });
  m.cyl(0.013, 1.42, wire, { at: [0, 0.03, 0], sides: 8 });
  knob(m, 0.022, M.polished(0x8a6a34), [0, 1.47, 0], 8);
  const cards: PosterName[] = ['atrium', 'pond', 'earth', 'new home', 'skating', 'coffee', 'tram', 'film horse', 'last dance'];
  for (let side = 0; side < 4; side++) {
    const a = side * 90;
    const c = Math.cos((a * Math.PI) / 180);
    const s = Math.sin((a * Math.PI) / 180);
    const p = (x: number, y: number, z: number): [number, number, number] => [x * c + z * s, y, -x * s + z * c];
    for (const x of [-0.115, 0.115]) m.tube([p(x, 0.46, 0.09), p(x, 1.4, 0.09)], 0.003, wire, { sides: 4 });
    for (let row = 0; row < 4; row++) {
      const y = 0.48 + row * 0.235;
      m.tube([p(-0.115, y + 0.05, 0.12), p(0.115, y + 0.05, 0.12)], 0.0025, wire, { sides: 4 });
      m.tube([p(-0.115, y, 0.12), p(0.115, y, 0.12)], 0.0025, wire, { sides: 4 });
      for (const x of [-0.055, 0.057]) {
        const name = cards[(side * 5 + row * 2 + (x > 0 ? 1 : 0)) % cards.length];
        if ((side * 3 + row + (x > 0 ? 1 : 0)) % 7 === 3) continue;
        m.box(0.103, 0.146, 0.008, M.paper(0xa59c86), { at: p(x, y, 0.104), rot: [-8, a, 0], bevel: 0 });
        m.print(PRINTS[name], 0.103, 0.146, { at: p(x, y + 0.074, 0.1), rot: [-8, a, 0] });
      }
    }
  }
  m.solid(0.4, 1.45, 0.4);
});

const flat = (name: PosterName): Model => pastedPoster(name);

export const samples = (): Samples => ({
  ...Object.fromEntries((Object.keys(PICTURES) as PosterName[]).map((n) => [n, flat(n)])),
  ...Object.fromEntries((Object.keys(NOTICES) as PosterName[]).map((n) => [n, pinnedNotice(n, 'tape')])),
  'curling corner': pastedPoster('coffee', true),
  'torn corner': tornPoster('earth', 'corner', '', 2),
  'torn strip': tornPoster('vote vel', 'strip', 'vote rourke'),
  'torn half': tornPoster('film tuesday', 'half', 'choir', 3),
  'torn shreds': tornPoster('airlocks', 'shreds', 'company noise', 4),
  'pasted over': pastedOver(),
  'pasted over 2': pastedOver(['choir', 'vote noor', 'airlocks', 'last dance'], 5),
  'poster row': posterRow('band night', 4, true),
  'pinned one': pinnedNotice('lost cat', 'one pin', 5),
  'pinned two': pinnedNotice('rocket show', 'pins', -2),
  'framed black': framedPoster('atrium'),
  'framed brass lamp': framedPoster('film mop', 1, true),
  'framed oak': framedPoster('new home', 2),
  'poster case': posterCase(),
  'poster case legs': posterCase('second trumpet', true, true, 0x5a2e26, 'This week'),
  'notice board': noticeBoard(),
  'notice board wide': noticeBoard(2.8, ['bowling', 'knitting', 'rocket show', 'heating'], 6, 'Residents, please read'),
  'paste bucket': pasteBucket(),
  'film standee': filmStandee(),
  'postcard rack': postcardRack(),
});
