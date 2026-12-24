import { M, TINT } from '../stage/matter';
import { type Model, type V3, arc, prop, roundRect } from '../stage/model';
import { lines, scuff, text } from '../stage/prints';
import { cafeChair, planter } from './streetFurniture';
import { FACE, type V2, blend, bush, dice, drawn, hoop, knob, lacquer, leafage, loft, pick, scroll, studs, upright } from './streetKit';

/** What hangs over the street and on the houses: awnings, bunting, bulbs, signs, balconies, fire escapes, fans. */

const IRON = 0x222a2c;

// ---------------------------------------------------------------- awnings

/**
 * Striped shop awning `w` wide and `d` deep. Top edge on the wall at y = 0, front bar about 0.45 d lower.
 * `state` 0 = good, 1 = sagging with a dip full of dust, 2 = torn, with strips hanging and one gone
 */
export const awning = prop((m, w: number = 3, d: number = 1.2, a: number = 0xb5a98c, b: number = 0x4c6a5e, state: number = 0) => {
  const st = M.steel(0x7f8688, { wear: 0.5 });
  const drop = d * 0.42;
  const n = Math.max(6, Math.round(w / 0.24));
  const s = w / n;
  const rnd = dice(n + state * 5);
  m.box(w + 0.06, 0.1, 0.09, M.paint(IRON), { at: [0, -0.05, 0.05], bevel: 0.012 });
  m.tube([[-w / 2, -drop, d], [w / 2, -drop, d]], 0.018, st);
  for (const x of w > 4 ? [-w / 2 + 0.04, 0, w / 2 - 0.04] : [-w / 2 + 0.04, w / 2 - 0.04]) {
    m.tube([[x, -drop - 0.55, 0.02], [x, -drop - 0.2, d * 0.55], [x, -drop, d - 0.01]], 0.013, st, { corner: 0.02 });
    m.tube([[x, -0.02, 0.05], [x, -drop, d]], 0.01, st);
    m.box(0.07, 0.12, 0.02, M.paint(IRON), { at: [x, -drop - 0.61, 0.01] });
  }
  const sag = state === 1 ? 0.2 : 0.035;
  for (let i = 0; i < n; i++) {
    const cl = M.cloth(i % 2 ? b : a, { wear: 0.5 });
    const mid = (i + 0.5) / n;
    const gone = state === 2 && i === Math.floor(n * 0.62);
    const hang = state === 2 && (i === Math.floor(n * 0.62) + 1 || i === Math.floor(n * 0.2));
    const cut = hang ? 0.45 : gone ? 0.12 : 1;
    const at = (u: number, v: number): V3 => {
      const x = -w / 2 + (i + u) * s;
      const k = x / w + 0.5;
      const dip = sag * Math.sin(v * Math.PI) * (0.55 + 0.45 * Math.sin(k * Math.PI)) + (state === 1 ? 0.12 * Math.sin(v * Math.PI) * Math.max(0, Math.sin(k * Math.PI * 2 - 0.6)) : 0);
      return [x, -drop * v - dip + 0.012, 0.06 + (d - 0.06) * v];
    };
    const rag = Array.from({ length: 5 }, () => rnd() * 0.07);
    m.surface(gone || hang ? 4 : 2, 7, (u, v) => {
      const p = at(u, v * cut);
      if ((gone || hang) && v === 1) p[2] += rag[Math.round(u * 4)];
      return p;
    }, cl, { leaf: true, sway: (_, v) => v * 0.08 });
    if (hang) {
      // The loose end hangs straight down and has curled
      const e = at(0.5, cut);
      m.surface(3, 6, (u, v) => [e[0] + (u - 0.5) * s * (1 - v * 0.25) + v * 0.05, e[1] - v * 0.62 - (v === 1 ? rag[Math.round(u * 3)] : 0), e[2] + 0.02 + Math.sin(v * 4 + i) * 0.05], cl, { leaf: true, sway: (_, v) => v });
    } else if (!gone) {
      m.surface(5, 2, (u, v) => {
        const p = at(u, 1);
        const len = 0.13 + 0.055 * Math.sin(u * Math.PI);
        return [p[0], p[1] + 0.008 - v * len, d + 0.02 + Math.sin(mid * 40) * 0.006 * v];
      }, cl, { leaf: true, sway: (_, v) => 0.08 + v * 0.45 });
    }
  }
});

/** Rolled-up awning: cassette, canvas roll and folded arms, `w` wide */
export const awningShut = prop((m, w: number = 3, color: number = 0x4c6a5e) => {
  m.box(w + 0.06, 0.18, 0.1, M.paint(IRON), { at: [0, -0.18, 0.05], bevel: 0.015 });
  m.cyl(0.065, w, M.cloth(color), { at: [-w / 2, -0.1, 0.14], rot: [0, 0, -90], sides: 14 });
  m.tube([[-w / 2, -0.17, 0.18], [w / 2, -0.17, 0.18]], 0.016, M.steel(0x7f8688));
  for (const s of [-1, 1]) m.tube([[s * (w / 2 - 0.05), -0.17, 0.17], [s * (w / 2 - 0.55), -0.24, 0.1], [s * (w / 2 - 0.06), -0.3, 0.05]], 0.012, M.steel(0x7f8688), { corner: 0.02 });
});

// ---------------------------------------------------------------- across the street

/** Height of a hanging line at u = 0..1, ends at 0 */
const hang = (sag: number, u: number): number => -sag * 4 * u * (1 - u);

const FLAGS = [0x9c4a34, 0xb08c3c, 0x40647a, 0x5e7a52, 0xb4ab92, 0x7a5470];

/**
 * Bunting across a street: paper or cloth flags on a line, `len` 6 to 14 m, ends at y = 0 on both sides along X.
 * `faded` 0 to 1; some flags are missing or have come loose at one corner
 */
export const bunting = prop((m, len: number = 8, sag: number = 0.7, seed: number = 1, faded: number = 0.4) => {
  const rnd = dice(seed);
  const pts: V3[] = Array.from({ length: 13 }, (_, i) => [(i / 12 - 0.5) * len, hang(sag, i / 12), 0]);
  m.tube(pts, 0.006, M.cloth(0xa09880), { segments: 26, sides: 4 });
  const n = Math.round(len / 0.34);
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.07) continue;
    const u = (i + 0.5) / n;
    const x = (u - 0.5) * len;
    const y = hang(sag, u);
    const slope = Math.atan2(hang(sag, u + 0.01) - y, len * 0.01) * 57.3;
    const loose = rnd() < 0.08;
    const c = M.cloth(blend(FLAGS[(i + seed) % FLAGS.length], 0x9a9484, faded * (0.4 + rnd() * 0.5)));
    const swing = (rnd() - 0.5) * 30;
    m.surface(2, 3, (p, v) => [(p - 0.5) * 0.23 * (1 - v * 0.97) + (loose ? 0.11 : 0), -v * 0.29, Math.sin(v * 2.5) * 0.02 + (p - 0.5) * 0.02], c, { at: [x, y, 0], rot: [swing, 0, slope + (loose ? 62 : 0)], leaf: true, sway: (_, v) => 0.05 + v * 0.7 });
  }
});

/** Cloth banner across a street with painted words, `len` metres long and `h` high, hung from its top corners */
export const streetBanner = prop((m, words: string = 'See you at the other end', len: number = 6, h: number = 0.8, cloth: number = 0xb0a68a, ink: number = 0x2f4a5c) => {
  const sag = len * 0.035;
  m.tube([[-len / 2 - 0.8, 0.25, 0], [-len / 2, 0, 0], ...Array.from({ length: 7 }, (_, i): V3 => [((i + 1) / 8 - 0.5) * len, hang(sag, (i + 1) / 8), 0]), [len / 2, 0, 0], [len / 2 + 0.8, 0.25, 0]], 0.009, M.cloth(0x8a8068), { segments: 30, sides: 5 });
  const f = (u: number, v: number): V3 => [(u - 0.5) * len, hang(sag, u) - v * h * (1 + 0.05 * Math.sin(u * 9)), Math.sin(u * 11) * 0.05 * v + Math.sin(u * 31) * 0.014];
  const cl = M.cloth(cloth, { wear: 0.4 });
  m.surface(24, 3, f, cl, { leaf: true, sway: (_, v) => v * 0.4 });
  const w = 1024;
  const px = Math.round((w * h) / len);
  const p = drawn(`banner-${words}-${len}-${h}`, w, px, (g, gw, gh, rnd) => {
    text(g, words, gw / 2, gh * 0.68, gh * 0.62, `#${ink.toString(16).padStart(6, '0')}`, { align: 'center', font: FACE.marker, maxW: gw - 60 });
    scuff(g, gw, gh, rnd, 0.12);
  });
  // The lettering follows the folds: the print is laid on in twelve upright strips
  for (const face of [1, -1]) {
    const k = m.parts.decal;
    m.print(p, len, h, { at: [0, -h / 2, 0], rot: [0, face > 0 ? 0 : 180, 0] });
    const from = k.verts - 4;
    const slot = k.print[from];
    const tone = [...k.tint.subarray(from * 4, from * 4 + 4)];
    const surf = [...k.surf.subarray(from * 4, from * 4 + 4)];
    k.verts = from;
    k.count -= 6;
    const base = k.verts;
    const cols = 24;
    for (let i = 0; i <= cols; i++) for (let v = 0; v < 2; v++) {
      const u = i / cols;
      const q = f(face > 0 ? u : 1 - u, 1 - v);
      const id = k.vertex(q[0], q[1], q[2] + face * 0.006, 0, 0, face, u, v);
      k.print[id] = slot;
      tone.forEach((t, j) => (k.tint[id * 4 + j] = t));
      surf.forEach((t, j) => (k.surf[id * 4 + j] = t));
      k.fx[id * 4 + 2] = (1 - v) * 0.4 * 255;
    }
    for (let i = 0; i < cols; i++) {
      const a = base + i * 2;
      k.tri(a, a + 2, a + 3);
      k.tri(a, a + 3, a + 1);
    }
  }
});

const BULBS = [0xff9a4a, 0xffc46a, 0x6ab8d8, 0xe07a90, 0x9ad08a];

/**
 * String of bulbs along X, `len` 6 to 14 m, ends at y = 0. `colour` 0 = warm white, 1 = mixed colours;
 * `chase` lets them run; `dead` = share of bulbs that have gone, 0 to 1
 */
export const bulbString = prop((m, len: number = 8, sag: number = 0.6, colour: number = 0, chase: boolean = false, dead: number = 0.08) => {
  const rnd = dice(len * 10 + colour);
  m.tube(Array.from({ length: 13 }, (_, i): V3 => [(i / 12 - 0.5) * len, hang(sag, i / 12), 0]), 0.008, M.rubber(0x1a1c1c), { segments: 26, sides: 4 });
  const n = Math.round(len / 0.42);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const p: V3 = [(u - 0.5) * len, hang(sag, u), 0];
    const off = rnd() < dead;
    const hue = colour ? BULBS[i % BULBS.length] : 0xffb264;
    m.lathe([[0, 0.01], [0.016, 0.005], [0.018, -0.045], [0, -0.045]].reverse() as V2[], M.plastic(0x22262a), { at: p, sides: 6 });
    m.lathe([[0, -0.125], [0.022, -0.115], [0.034, -0.09], [0.026, -0.06], [0.015, -0.04]], off ? M.glass(0x8a8478, 0.6) : M.glow(hue, colour ? 2.2 : 2, chase ? 'chase' : i % 17 === 5 ? 'faulty' : 'steady'), { at: p, sides: 7, crease: 60 });
  }
  const lights = Math.max(2, Math.round(len / 2.4));
  for (let i = 0; i < lights; i++) {
    const u = (i + 0.5) / lights;
    m.light([(u - 0.5) * len, hang(sag, u) - 0.25, 0], colour ? BULBS[i % BULBS.length] : 0xffb878, 0.8, 5.5);
  }
});

/** Paper lanterns on a line across a street, some lit; ends at y = 0 along X */
export const lanternString = prop((m, len: number = 8, sag: number = 0.8, seed: number = 1) => {
  const rnd = dice(seed);
  m.tube(Array.from({ length: 13 }, (_, i): V3 => [(i / 12 - 0.5) * len, hang(sag, i / 12), 0]), 0.007, M.rubber(0x1a1c1c), { segments: 26, sides: 4 });
  const n = Math.max(3, Math.round(len / 1.1));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const r = 0.13 + rnd() * 0.09;
    const y = hang(sag, u) - 0.06 - r;
    const x = (u - 0.5) * len;
    const hue = pick([0xc88a4a, 0xb86a4a, 0xc0a87a, 0x8aa07a], rnd());
    const lit = rnd() > 0.25;
    const tall = 0.8 + rnd() * 0.5;
    const ribs = 7;
    const profile: V2[] = [[r * 0.35, -r * tall]];
    for (let k = 1; k < ribs * 2; k++) {
      const a = (k / (ribs * 2)) * Math.PI;
      profile.push([Math.max(r * 0.35, Math.sin(a) * r * (k % 2 ? 1.02 : 0.96)), -Math.cos(a) * r * tall]);
    }
    profile.push([r * 0.35, r * tall]);
    m.lathe(profile, lit ? M.glow(hue, 0.85) : M.paper(hue), { at: [x, y, 0], sides: 14, crease: 20 });
    for (const s of [-1, 1]) m.cyl(r * 0.36, 0.02, M.wood(0x3a2a1c), { at: [x, y + s * r * tall - 0.01, 0], sides: 12 });
    m.tube([[x, hang(sag, u), 0], [x, y + r * tall, 0]], 0.003, M.rubber(0x1a1c1c), { sides: 3 });
    m.tube([[x, y - r * tall, 0], [x, y - r * tall - 0.14, 0]], 0.007, M.cloth(0x9a4a34), { sides: 4, r2: 0.014 });
    if (lit) m.light([x, y - 0.1, 0], hue, 0.9, 4.5);
  }
});

/** Enamel lamp hung over the middle of the street on a wire between two houses, `len` metres; ends at y = 0 */
export const spanLamp = prop((m, len: number = 8, sag: number = 0.4, lit: number = 1) => {
  const c = M.steel(0x5a6062);
  m.tube([[-len / 2, 0, 0], [0, -sag, 0], [len / 2, 0, 0]], 0.007, c, { corner: 0.2, sides: 4 });
  m.tube([[-len / 2, 0.03, 0.02], [-len / 4, -sag * 0.55, 0.03], [-0.03, -sag - 0.03, 0.02]], 0.008, M.rubber(0x15181a), { sides: 4 });
  for (const s of [-1, 1]) knob(m, 0.03, M.ceramic(0x8a7458), [s * (len / 2 - 0.25), -sag * 0.06, 0]);
  const y = -sag - 0.32;
  m.tube([[0, -sag, 0], [0, y + 0.24, 0]], 0.01, c);
  m.lathe([[0.34, 0], [0.345, 0.015], [0.25, 0.08], [0.12, 0.13], [0.07, 0.16], [0.06, 0.24], [0, 0.25]], M.paint(0x3c5148, { wear: 0.4, rough: 0.3 }), { at: [0, y, 0], sides: 24 });
  m.lathe([[0.06, 0.14], [0.24, 0.074], [0.335, 0.008], [0.34, 0]], M.paint(0xc8c2b0, { rough: 0.35, wear: 0.2 }), { at: [0, y, 0], sides: 24 });
  m.lathe([[0, -0.07], [0.07, -0.05], [0.1, 0.01], [0.07, 0.08], [0.04, 0.1]], lit > 0 ? M.glow(0xffcf98, 2 * lit) : M.glass(0xd0ccc0, 0.6), { at: [0, y, 0], sides: 14, crease: 60 });
  if (lit > 0) m.light([0, y - 0.25, 0], 0xffbf80, 3.4 * lit, 12, [0, -1, 0]);
});

// ---------------------------------------------------------------- signs

export const TRADES = ['scissors', 'pretzel', 'key', 'book', 'mortar', 'boot', 'cup', 'spectacles', 'rocket', 'fish'] as const;
export type Trade = (typeof TRADES)[number];

/** Gilded shape of a trade, about 0.6 m, centred on the origin in the X,Y plane */
function tradeShape(m: Model, kind: Trade): void {
  const gold = M.polished(0xa8803c, { rough: 0.34, wear: 0.5 });
  const dark = M.paint(0x2a2622, { wear: 0.4 });
  const red = M.paint(0x7a3626, { wear: 0.4 });
  if (kind === 'scissors') {
    for (const s of [-1, 1]) {
      const p = prop((q: Model) => {
        q.plate([[0.02, -0.03], [0.045, 0.02], [0.03, 0.34], [0.002, 0.38], [-0.005, 0.02], [-0.02, -0.05]], 0.016, M.polished(0xa0a4a4, { rough: 0.3 }), { at: [0, 0, s * 0.01 - 0.008], bevel: 0.005 });
        q.tube([[-0.005, -0.04, s * 0.004], [-0.05, -0.13, 0]], 0.017, gold);
        hoop(q, 0.075, 0.017, gold, { at: [-0.085, -0.21, 0], rot: [90, 0, 0], scale: [1, 1, 1.25] });
      })();
      m.add(p, { rot: [0, s > 0 ? 0 : 180, s > 0 ? 17 : 17] });
    }
    m.cyl(0.02, 0.05, gold, { at: [0, 0, -0.025], rot: [90, 0, 0] });
  } else if (kind === 'pretzel') {
    // One rope: down one side, round, crossing in the middle, up the other
    m.tube([[-0.16, -0.1, 0.045], [-0.05, -0.01, 0.045], [0.04, 0.05, 0.025], [0.1, 0.16, 0.0], [0.2, 0.24, 0], [0.29, 0.14, 0], [0.24, -0.08, 0], [0.1, -0.21, 0], [-0.1, -0.21, 0], [-0.24, -0.08, 0], [-0.29, 0.14, 0], [-0.2, 0.24, 0], [-0.1, 0.16, 0.0], [-0.04, 0.05, -0.02], [0.05, -0.01, 0.0], [0.16, -0.1, 0.04]], 0.042, M.gloss(0x8a4e22, { rough: 0.3 }), { segments: 54, sides: 9 });
    const r = dice(3);
    for (let i = 0; i < 16; i++) { const a = -0.4 - (i / 16) * 2.3; m.box(0.014, 0.014, 0.01, M.paper(0xd0ccc0), { at: [Math.cos(a) * 0.25 * (1 + (r() - 0.5) * 0.12), Math.sin(a) * 0.2 + 0.0, 0.04], rot: [r() * 40, r() * 90, r() * 90], bevel: 0 }); }
  } else if (kind === 'key') {
    hoop(m, 0.1, 0.024, gold, { at: [0, 0.2, 0], rot: [90, 0, 0] });
    m.lathe([[0, -0.32], [0.022, -0.31], [0.022, 0.03], [0.035, 0.04], [0.035, 0.06], [0.022, 0.07], [0.03, 0.1], [0, 0.1]], gold);
    m.plate([[0.01, -0.3], [0.13, -0.3], [0.13, -0.25], [0.09, -0.25], [0.09, -0.22], [0.13, -0.22], [0.13, -0.16], [0.01, -0.16]], 0.024, gold, { at: [0, 0, -0.012] });
  } else if (kind === 'book') {
    for (const s of [-1, 1]) {
      m.surface(6, 1, (u, v) => [s * u * 0.3, -0.19 + v * 0.38, Math.sin(u * 2.6) * 0.05 * 1], M.paper(0xc8bc9a), { leaf: true });
      m.surface(6, 1, (u, v) => [s * u * 0.32, -0.205 + v * 0.41, Math.sin(u * 2.6) * 0.045 - 0.03], M.leather(0x5a2c24), { leaf: true });
      for (let i = 0; i < 6; i++) m.box(0.2, 0.012, 0.004, dark, { at: [s * 0.15, 0.12 - i * 0.045, 0.056], bevel: 0 });
    }
    m.box(0.03, 0.42, 0.03, M.leather(0x4a2018), { at: [0, -0.21, -0.025] });
  } else if (kind === 'mortar') {
    m.lathe([[0, -0.24], [0.13, -0.24], [0.14, -0.21], [0.07, -0.16], [0.08, -0.12], [0.17, 0], [0.2, 0.1], [0.215, 0.12], [0.2, 0.13], [0.17, 0.1], [0, 0.02]], gold, { sides: 22 });
    m.tube([[0.02, 0.06, 0], [0.17, 0.33, 0]], 0.022, red, { r2: 0.03 });
    knob(m, 0.04, red, [0.18, 0.345, 0], 10);
  } else if (kind === 'boot') {
    m.plate([[-0.12, 0.28], [0.06, 0.28], [0.055, 0], [0.12, -0.07], [0.24, -0.12], [0.27, -0.17], [0.27, -0.21], [-0.14, -0.21], [-0.13, -0.05]], 0.1, M.leather(0x5a3420, { rough: 0.4 }), { at: [0, 0, -0.05], bevel: 0.03 });
    m.plate([[-0.15, -0.21], [0.28, -0.21], [0.28, -0.24], [0, -0.24], [-0.02, -0.28], [-0.15, -0.28]], 0.11, dark, { at: [0, 0, -0.055] });
    m.box(0.2, 0.05, 0.12, gold, { at: [-0.03, 0.235, 0], bevel: 0.015 });
  } else if (kind === 'cup') {
    m.lathe([[0, -0.14], [0.08, -0.14], [0.09, -0.11], [0.19, 0], [0.22, 0.12], [0.205, 0.125], [0.17, 0.01], [0, -0.06]], M.ceramic(0xc0b8a0), { sides: 24 });
    m.lathe([[0, -0.2], [0.12, -0.19], [0.26, -0.16], [0.27, -0.15], [0.12, -0.165], [0, -0.17]], M.ceramic(0xc0b8a0), { sides: 24 });
    hoop(m, 0.065, 0.016, M.ceramic(0xc0b8a0), { at: [0.25, 0.03, 0], rot: [90, 0, 0] });
    for (const x of [-0.07, 0.03]) m.tube([[x, 0.15, 0], [x + 0.04, 0.21, 0], [x - 0.02, 0.27, 0], [x + 0.03, 0.34, 0]], 0.012, gold);
  } else if (kind === 'spectacles') {
    for (const s of [-1, 1]) {
      hoop(m, 0.14, 0.02, gold, { at: [s * 0.18, 0, 0], rot: [90, 0, 0] });
      m.cyl(0.135, 0.012, M.glass(0x86a8a0, 0.35), { at: [s * 0.18, 0, -0.006], rot: [90, 0, 0], sides: 22 });
      m.tube([[s * 0.32, 0.02, 0], [s * 0.36, 0.06, 0], [s * 0.36, 0.02, -0.16]], 0.013, gold);
    }
    m.tube([[-0.05, 0.03, 0], [0, 0.07, 0], [0.05, 0.03, 0]], 0.015, gold);
  } else if (kind === 'rocket') {
    m.lathe([[0, -0.2], [0.07, -0.2], [0.1, -0.12], [0.115, 0.02], [0.09, 0.18], [0.03, 0.3], [0, 0.34]], M.paint(0xb0a68c, { wear: 0.4 }), { sides: 16 });
    m.lathe([[0.092, 0.17], [0.032, 0.3], [0, 0.345]], red, { sides: 16, scale: 1.02 });
    for (let i = 0; i < 4; i++) m.plate([[0.08, -0.05], [0.2, -0.2], [0.2, -0.28], [0.08, -0.17]], 0.016, red, { rot: [0, i * 90 + 45, 0] });
    hoop(m, 0.036, 0.01, gold, { at: [0, 0.06, 0.108], rot: [90, 0, 0] });
    m.cyl(0.05, 0.05, dark, { at: [0, -0.25, 0], r2: 0.03 });
  } else {
    loft(m, [{ at: [-0.32, 0, 0], r: [0.004, 0.02] }, { at: [-0.27, 0, 0], r: [0.03, 0.06] }, { at: [-0.12, 0.005, 0], r: [0.055, 0.12] }, { at: [0.05, 0, 0], r: [0.05, 0.1] }, { at: [0.2, 0, 0], r: [0.02, 0.035] }, { at: [0.24, 0, 0], r: [0.014, 0.03] }], gold, { side: [0, 0, 1], sides: 14 });
    m.plate([[0.2, 0], [0.34, 0.13], [0.3, 0], [0.34, -0.13]], 0.012, gold, { at: [0, 0, -0.006] });
    m.plate([[-0.15, 0.1], [0.02, 0.18], [0.08, 0.07]], 0.01, gold, { at: [0, 0, -0.005] });
    for (const s of [-1, 1]) m.cyl(0.016, 0.012, dark, { at: [-0.22, 0.03, s * 0.042 - 0.006], rot: [90, 0, 0] });
  }
}

/** Bracket of wrought iron that holds a sign clear of the wall; back plate at z = 0, `d` metres deep */
function signBracket(m: Model, d: number): void {
  const c = lacquer(IRON, 0.6);
  m.plate([[-0.035, -0.32], [0.035, -0.32], [0.045, -0.2], [0.035, 0.12], [0, 0.17], [-0.035, 0.12], [-0.045, -0.2]], 0.016, M.cast(IRON), { bevel: 0.005 });
  studs(m, [[0, 0.09, 0.016], [0, -0.27, 0.016]], 0.01);
  m.tube([[0, 0, 0.01], [0, 0, d]], 0.015, c);
  m.tube([[0, -0.26, 0.01], [0, -0.2, d * 0.4], [0, -0.01, d * 0.72]], 0.011, c);
  scroll(m, 0.1, 0.008, c, { at: [0, -0.105, 0.14], rot: [0, -90, 0], turns: 1.4, from: 160 });
  scroll(m, 0.07, 0.007, c, { at: [0, 0.075, 0.12], rot: [0, -90, 0], turns: 1.3, from: -60, flip: true });
  m.lathe([[0, 0], [0.024, 0.01], [0.018, 0.03], [0.026, 0.045], [0, 0.08]], c, { at: [0, 0, d], rot: [90, 0, 0], sides: 8 });
}

/** Gilded shape of a trade hanging from a wrought-iron bracket: scissors, a key, a boot. 0.95 m deep; bracket at y = 0 */
export const tradeSign = prop((m, kind: Trade = 'scissors') => {
  signBracket(m, 0.92);
  for (const z of [0.42, 0.66]) m.tube([[0, 0, z], [0, -0.12, z]], 0.005, M.steel(0x6a7072), { sides: 4 });
  m.box(0.02, 0.024, 0.36, M.cast(IRON), { at: [0, -0.14, 0.54] });
  m.add(prop((q: Model) => tradeShape(q, kind))(), { at: [0, kind === 'spectacles' ? -0.33 : -0.5, 0.54], rot: [0, 90, 0] });
});

/** Painted board on a bracket, readable from both sides of the street; `words` large, `line` small below */
export const hangingSign = prop((m, words: string = 'Lou\'s', line: string = 'eat something', color: number = 0x5a2f26, ink: string = '#d8c48c') => {
  signBracket(m, 1);
  for (const z of [0.3, 0.88]) for (let i = 0; i < 3; i++) hoop(m, 0.016, 0.004, M.steel(0x6a7072), { at: [0, -0.03 - i * 0.026, z], rot: [90, i % 2 ? 0 : 90, 0], n: 8, sides: 3 });
  const o = [...arc(0.32, 0.18, 0.06, 0, 90, 4), ...arc(0, 0.2, 0.12, 60, 120, 6).map(([x, y]): V2 => [x, y + 0.02]), ...arc(-0.32, 0.18, 0.06, 90, 180, 4), ...arc(-0.32, -0.18, 0.06, 180, 270, 4), ...arc(0.32, -0.18, 0.06, 270, 360, 4)];
  m.plate(o, 0.034, M.wood(color, { wear: 0.4 }), { at: [-0.017, -0.38, 0.59], rot: [0, 90, 0], bevel: 0.009 });
  const p = drawn(`hang-${words}-${line}-${ink}`, 256, 160, (g, w, h, rnd) => {
    g.strokeStyle = ink;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(8, 8, w - 16, h - 16, 18);
    g.stroke();
    text(g, words, w / 2, line ? 86 : 100, 62, ink, { align: 'center', font: FACE.script, maxW: w - 40 });
    if (line) text(g, line, w / 2, 128, 22, ink, { align: 'center', font: FACE.serif, weight: 400, maxW: w - 40 });
    scuff(g, w, h, rnd, 0.2);
  });
  for (const s of [-1, 1]) m.print(p, 0.7, 0.4375, { at: [s * 0.0195, -0.38, 0.59], rot: [0, s * 90, 0] });
});

// ---------------------------------------------------------------- on the houses

/**
 * Balcony `w` wide and `d` deep on iron brackets, its floor at y = 0. `things` 0 = bare, 1 = plants and a chair,
 * 2 = a rug airing and a lantern, 3 = a bicycle nobody could get down again (a telescope and stool stand there too)
 */
export const balcony = prop((m, w: number = 2.6, d: number = 0.9, color: number = IRON, things: number = 1) => {
  const c = lacquer(color, 0.6);
  const p = M.paint(color, { wear: 0.5 });
  m.box(w, 0.07, d, M.stone(0x6f6a5e), { at: [0, -0.07, d / 2], bevel: 0.02 });
  m.box(w + 0.06, 0.05, d + 0.04, p, { at: [0, -0.12, d / 2], bevel: 0.012 });
  for (const x of w > 3 ? [-w / 2 + 0.2, 0, w / 2 - 0.2] : [-w / 2 + 0.2, w / 2 - 0.2]) {
    m.plate([[0, 0], [d * 0.9, 0], [d * 0.9, -0.05], ...arc(d * 0.9, -0.62, 0.57, 92, 178, 7).map(([a, b]): V2 => [Math.max(0.05, a * 1), b]), [0.05, -0.72], [0, -0.72]], 0.06, p, { at: [x + 0.03, -0.12, 0], rot: [0, -90, 0], bevel: 0.01 });
    scroll(m, 0.12, 0.012, c, { at: [x, -0.3, 0.2], rot: [0, -90, 0], turns: 1.4, from: 150 });
  }
  // Railing: posts, top rail, belly bars with a curl
  const rail = (a: V2, b: V2): void => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(3, Math.round(len / 0.13));
    const dx = (b[0] - a[0]) / len;
    const dz = (b[1] - a[1]) / len;
    const out: V2 = [-dz, dx];
    m.tube([[a[0], 0.98, a[1]], [b[0], 0.98, b[1]]], 0.022, M.wood(0x4a3020), { sides: 7 });
    m.tube([[a[0], 0.945, a[1]], [b[0], 0.945, b[1]]], 0.01, c, { sides: 4 });
    m.tube([[a[0], 0.09, a[1]], [b[0], 0.09, b[1]]], 0.01, c, { sides: 4 });
    for (let i = 1; i < n; i++) {
      const x = a[0] + (dx * len * i) / n;
      const z = a[1] + (dz * len * i) / n;
      m.tube([[x, 0.09, z], [x + out[0] * 0.075, 0.2, z + out[1] * 0.075], [x + out[0] * 0.06, 0.38, z + out[1] * 0.06], [x, 0.62, z], [x, 0.945, z]], 0.0065, c, { sides: 4, segments: 7 });
    }
  };
  const h = w / 2 - 0.05;
  const f = d - 0.05;
  rail([h, 0.02], [h, f]);
  rail([h, f], [-h, f]);
  rail([-h, f], [-h, 0.02]);
  for (const x of [-h, h]) {
    m.box(0.045, 1, 0.045, p, { at: [x, 0, f] });
    knob(m, 0.038, M.polished(TINT.brass, { wear: 0.7 }), [x, 1.03, f], 10);
  }
  const rnd = dice(w * 10 + things);
  if (things === 1) {
    m.add(cafeChair(0x7a5a34), { at: [-w * 0.2, 0, d * 0.42], rot: [0, 25, 0] });
    m.add(planter(0, 0x86583c, 2), { at: [w * 0.3, 0, d * 0.5], scale: 0.62 });
    for (const x of [-w * 0.3, 0, w * 0.3]) {
      m.box(0.5, 0.14, 0.15, M.wood(0x5e4128, { wear: 0.5 }), { at: [x, 0.78, f + 0.12] });
      m.box(0.46, 0.02, 0.12, M.soil(0x33241a), { at: [x, 0.905, f + 0.12] });
      leafage(m, [x, 0.96, f + 0.14], [0.25, 0.1, 0.09], 30, [0x4c6a3a, 0x5c7a42, 0x6a8048], 0.12, rnd, 0.9);
      leafage(m, [x, 0.98, f + 0.16], [0.24, 0.1, 0.09], 12, [pick([0xa8583c, 0xa8788c, 0xb8973c], rnd())], 0.07, rnd, 0.2);
    }
  } else if (things === 2) {
    const cl = [0x7a3c2c, 0xb09a6a, 0x2f4a56];
    for (let i = 0; i < 7; i++) {
      const [x0, x1] = [-w * 0.32 + i * 0.13, -w * 0.32 + (i + 1) * 0.13];
      m.surface(1, 12, (u, v) => {
        const t = (v - 0.32) * 1.5;
        const x = x0 + (x1 - x0) * u;
        const r = 0.03;
        if (Math.abs(t) < 0.05) return [x, 0.985 + r * Math.cos(t * 25), f + r * Math.sin(t * 31)];
        return t > 0 ? [x, 0.985 - (t - 0.05), f + r + 0.05 + Math.sin(x * 9) * 0.01] : [x, 0.985 + (t + 0.05), f - r];
      }, M.cloth(cl[[0, 1, 2, 1, 2, 1, 0][i]]), { leaf: true, sway: (_, v) => Math.max(0, v - 0.4) * 0.5 });
    }
    m.tube([[w * 0.32, 1.75, 0.02], [w * 0.32, 1.82, 0.3]], 0.01, c);
    m.lathe([[0.03, -0.16], [0.07, -0.14], [0.085, -0.02], [0.05, 0.05], [0.02, 0.07]], M.glow(0xffb468, 1.4), { at: [w * 0.32, 1.7, 0.3], sides: 10 });
    m.lathe([[0.1, 0.03], [0.05, 0.08], [0, 0.1]], p, { at: [w * 0.32, 1.7, 0.3], sides: 10 });
    m.light([w * 0.32, 1.6, 0.45], 0xffb46c, 1.1, 5);
  } else if (things === 3) {
    m.tube([[w * 0.12, 0.02, d * 0.3], [w * 0.14, 0.9, d * 0.45]], 0.012, M.wood(0x6a4a2c));
    m.tube([[w * 0.2, 0.02, d * 0.35], [w * 0.14, 0.9, d * 0.45]], 0.012, M.wood(0x6a4a2c));
    m.tube([[w * 0.15, 0.02, d * 0.75], [w * 0.14, 0.9, d * 0.45]], 0.012, M.wood(0x6a4a2c));
    m.tube([[w * 0.14 - 0.2, 0.78, d * 0.3], [w * 0.14 + 0.12, 1.02, d * 0.52]], 0.035, M.polished(TINT.brass, { wear: 0.6 }), { sides: 10 });
    m.tube([[w * 0.14 + 0.1, 1.005, d * 0.505], [w * 0.14 + 0.42, 1.245, d * 0.73]], 0.045, M.paint(0x3a4c4a), { sides: 12 });
    m.cyl(0.14, 0.03, M.leather(0x5a3a26), { at: [-w * 0.2, 0.44, d * 0.42] }).cyl(0.02, 0.44, c, { at: [-w * 0.2, 0, d * 0.42] }).cyl(0.13, 0.02, c, { at: [-w * 0.2, 0, d * 0.42] });
    m.lathe([[0, 0], [0.034, 0], [0.04, 0.09], [0.034, 0.09], [0.03, 0.015], [0, 0.015]], M.ceramic(0xb8b09a), { at: [-w * 0.2, 0.47, d * 0.42], sides: 12 });
  }
});

/** Fire escape along the wall: `floors` landings 3 m apart joined by steep stairs, a drop ladder at the bottom. 3.6 m wide, 1 m deep */
export const fireEscape = prop((m, floors: number = 2, color: number = 0x3a3230) => {
  const c = lacquer(color, 0.7);
  const p = M.paint(color, { wear: 0.35 });
  const [w, d] = [3.6, 1];
  const grate = (y: number, x0: number, x1: number): void => {
    for (let z = 0.05; z < d; z += 0.075) m.box(x1 - x0, 0.03, 0.012, p, { at: [(x0 + x1) / 2, y - 0.03, z], bevel: 0 });
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 0.6))) m.box(0.035, 0.05, d, p, { at: [x, y - 0.06, d / 2], bevel: 0.005 });
  };
  const rail = (pts: V3[]): void => {
    m.tube(pts, 0.016, c, { corner: 0.02, sides: 5 });
    m.tube(pts.map(([x, y, z]): V3 => [x, y - 0.45, z]), 0.01, c, { corner: 0.02, sides: 4 });
  };
  for (let f = 1; f <= floors; f++) {
    const y = f * 3;
    const flip = f % 2 ? 1 : -1;
    const hole = 1.0;
    // The landing leaves a gap where the stairs from below come up
    const x0 = f > 1 && flip > 0 ? hole - w / 2 : -w / 2;
    const x1 = f > 1 && flip < 0 ? w / 2 - hole : w / 2;
    grate(y, x0, x1);
    if (f > 1) m.box(0.04, 0.06, d, p, { at: [flip > 0 ? -w / 2 : w / 2, y - 0.06, d / 2] });
    rail([[-w / 2, y + 1, 0.02], [-w / 2, y + 1, d], [w / 2, y + 1, d], [w / 2, y + 1, 0.02]]);
    for (let i = 0; i <= 6; i++) m.tube([[-w / 2 + (i * w) / 6, y - 0.05, d], [-w / 2 + (i * w) / 6, y + 1, d]], 0.011, c, { sides: 4 });
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) m.plate([[0, 0], [d, 0], [d, -0.05], [0.06, -0.75], [0, -0.75]], 0.03, p, { at: [x + 0.015, y - 0.06, 0], rot: [0, -90, 0], holes: [[[0.07, -0.07], [d * 0.72, -0.07], [0.07, -0.55]]] });
    if (f === floors) continue;
    // Stairs to the next landing
    const a = flip * (0.55 - w / 2);
    const run = 2.5 * flip;
    for (const z of [0.22, 0.78]) {
      m.plate([[0, 0], [0.12 * flip, 0], [0.12 * flip + run, 3], [run, 3]], 0.02, p, { at: [a, y, z], bevel: 0.003 });
      m.tube([[a + 0.1 * flip, y + 0.05, z], [a + 0.05 * flip, y + 0.9, z], [a + run - 0.05 * flip, y + 3.75, z]], 0.012, c, { corner: 0.04, sides: 4 });
    }
    for (let i = 1; i < 14; i++) m.box(0.2, 0.02, 0.56, p, { at: [a + (i / 14) * run + 0.06 * flip, y + (i / 14) * 3, 0.5], bevel: 0 });
  }
  // Drop ladder, pulled up; its counterweight hangs beside it
  const lx = -w / 2 + 0.4;
  for (const s of [-0.2, 0.2]) m.box(0.035, 2.4, 0.02, p, { at: [lx + s, 2.05, d + 0.05] });
  for (let i = 0; i < 8; i++) m.tube([[lx - 0.2, 2.2 + i * 0.3, d + 0.05], [lx + 0.2, 2.2 + i * 0.3, d + 0.05]], 0.011, c, { sides: 5 });
  m.cyl(0.07, 0.3, M.cast(0x2a2c2c), { at: [lx + 0.42, 2.3, d + 0.05] });
  m.tube([[lx + 0.42, 2.6, d + 0.05], [lx + 0.42, 4.05, d + 0.05]], 0.005, M.steel(0x7a7f80), { sides: 3 });
  // Somebody's plants
  m.lathe([[0, 0], [0.08, 0], [0.11, 0.18], [0.12, 0.2], [0.1, 0.2], [0, 0.17]], M.stone(0x7a4a32), { at: [w / 2 - 0.25, 3, 0.75], sides: 14 });
  bush(m, [w / 2 - 0.25, 3.33, 0.75], [0.15, 0.17, 0.15], 40, [0x4c6a3a, 0x5c7a42], 0.11, dice(5));
});

/** Cooling unit on brackets with a fan behind a wire guard and a drip tray; bottom at y = 0. `size` 0 small, 1 tall with two fans */
export const coolingBox = prop((m, size: number = 0, color: number = 0x9a9788, patched: boolean = false) => {
  const c = M.paint(color, { wear: 0.7 });
  const [w, h, d] = size ? [0.9, 1.25, 0.4] : [0.85, 0.62, 0.38];
  const z = 0.12 + d / 2;
  m.box(w, h, d, c, { at: [0, 0.05, z], bevel: 0.03 });
  m.box(w + 0.02, 0.03, d + 0.02, c, { at: [0, h + 0.035, z], bevel: 0.012 });
  const st = M.steel(0x5f6668);
  for (let k = 0; k <= size; k++) {
    const y = 0.05 + (size ? 0.32 + k * 0.6 : h / 2);
    const x = -0.12;
    const f = 0.12 + d;
    m.lathe([[0, 0], [0.25, 0], [0.26, 0.012], [0.235, 0.016]], M.rubber(0x0e1012), { at: [x, y, f - 0.004], rot: [90, 0, 0], sides: 26 });
    for (let i = 0; i < 5; i++) m.surface(2, 3, (u, v) => [(u - 0.5) * (0.05 + v * 0.1), 0.03 + v * 0.18, (u - 0.5) * 0.05], M.plastic(0x3a4042), { at: [x, y, f + 0.018], rot: [0, 0, i * 72], leaf: true });
    m.cyl(0.035, 0.02, st, { at: [x, y, f + 0.006], rot: [90, 0, 0] });
    for (const r of [0.07, 0.13, 0.19, 0.245]) hoop(m, r, 0.003, st, { at: [x, y, f + 0.034], rot: [90, 0, 0], sides: 3, n: 22 });
    for (let i = 0; i < 4; i++) m.tube([[x + Math.cos(i * 0.785) * 0.25, y + Math.sin(i * 0.785) * 0.25, f + 0.03], [x - Math.cos(i * 0.785) * 0.25, y - Math.sin(i * 0.785) * 0.25, f + 0.03]], 0.0035, st, { sides: 3 });
  }
  for (let i = 0; i < 9; i++) m.box(0.16, 0.012, 0.012, c, { at: [w / 2 - 0.13, h * 0.34 + i * 0.035, 0.12 + d + 0.002], rot: [30, 0, 0], bevel: 0 });
  m.print(drawn('cooling-label', 128, 64, (g, gw) => {
    text(g, 'Halden Air', gw / 2, 28, 24, '#33434a', { align: 'center', font: FACE.geo, maxW: gw - 8 });
    text(g, 'Not a shelf', gw / 2, 52, 18, '#33434a', { align: 'center', maxW: gw - 8 });
  }), 0.17, 0.085, { at: [w / 2 - 0.13, h * 0.82, 0.12 + d + 0.002] });
  for (const s of [-1, 1]) {
    m.box(0.035, 0.035, d + 0.12, st, { at: [s * w * 0.36, 0.01, (d + 0.12) / 2] });
    m.tube([[s * w * 0.36, -0.28, 0.02], [s * w * 0.36, 0.01, d]], 0.01, st, { sides: 4 });
  }
  m.tube([[w / 2 - 0.05, 0.2, 0.14], [w / 2 + 0.06, 0.16, 0.12], [w / 2 + 0.07, -0.1, 0.05], [w / 2 + 0.05, -0.5, 0.03]], 0.02, M.rubber(0x24282a));
  if (patched) {
    // Patch had tape and a tea towel
    m.print(drawn('cooling-tape', 128, 128, (g) => {
      g.fillStyle = 'rgba(150,146,130,0.95)';
      for (const [x, y, r] of [[64, 50, 0.3], [64, 74, -0.25], [58, 62, 1.3]]) {
        g.save();
        g.translate(x, y);
        g.rotate(r);
        g.fillRect(-58, -10, 116, 20);
        g.restore();
      }
      text(g, 'better', 66, 70, 24, '#24221e', { align: 'center', font: FACE.marker, tilt: -12 });
    }), 0.28, 0.28, { at: [-0.12, h * 0.55, 0.12 + d + 0.042] });
  }
});

/** Window box with plastic geraniums, `w` wide, hangs with its back at z = 0 */
export const windowBox = prop((m, w: number = 1.1, seed: number = 1) => {
  const rnd = dice(seed);
  m.box(w, 0.18, 0.2, M.wood(0x5e4a38, { wear: 0.6 }), { at: [0, 0, 0.12], bevel: 0.01 });
  m.box(w - 0.05, 0.02, 0.15, M.soil(0x33241a), { at: [0, 0.17, 0.12] });
  for (const x of [-w * 0.35, w * 0.35]) m.plate([[0, 0], [0.22, 0], [0.22, -0.02], [0.02, -0.18], [0, -0.18]], 0.02, M.paint(IRON), { at: [x + 0.01, 0, 0], rot: [0, -90, 0] });
  leafage(m, [0, 0.24, 0.13], [w * 0.48, 0.12, 0.12], Math.round(w * 55), [0x4c6a3a, 0x5c7a42, 0x6a8048], 0.11, rnd, 0.9);
  const hue = pick([0xa84a38, 0xa8788c, 0xb8973c], rnd());
  for (let i = 0; i < w * 9; i++) {
    const x = (rnd() - 0.5) * w * 0.9;
    const z = 0.08 + rnd() * 0.14;
    const y = 0.33 + rnd() * 0.12;
    m.tube([[x * 0.95, 0.18, 0.12], [x, y, z]], 0.003, M.plastic(0x5a7a42), { sides: 3 });
    for (let q = 0; q < 6; q++) m.surface(1, 1, (u, v) => [(u - 0.5) * 0.035, v * 0.03 + 0.005, v * 0.035], M.leaf(hue), { at: [x, y, z], rot: [q % 2 ? 0 : -35, q * 60, 0] });
  }
});

/** Painted advertisement for a house wall, faded; `n` 0 to 2, about 3 x 2 m. A print: use `stick` */
export const wallAdvert = (n: number): ReturnType<typeof drawn> =>
  drawn(`wall-advert-${n}`, 512, 340, (g, w, h, rnd) => {
    const [ground, ink, a, b, c] = [
      ['#6e4a34', '#cbbd98', 'Halden\'s soap', 'Out, spot.', 'All of the spots.'],
      ['#34504e', '#cbbd98', 'Tea', 'It is wet and it is warm', 'at Lou\'s'],
      ['#8a7440', '#2b2a22', 'Watches mended', 'Yours says year 12.', 'They all do.'],
    ][n % 3];
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = ink;
    g.lineWidth = 6;
    g.strokeRect(14, 14, w - 28, h - 28);
    text(g, a, w / 2, 130, 110, ink, { align: 'center', font: n === 1 ? FACE.didot : FACE.slab, maxW: w - 80 });
    text(g, b, w / 2, 210, 46, ink, { align: 'center', font: FACE.serif, maxW: w - 80 });
    lines(g, c, w / 2, 274, w - 80, 38, ink, { align: 'center', font: FACE.script });
    scuff(g, w, h, rnd, 1.3);
  });

/** Ventilation hood on a wall, for kitchens; bottom at y = 0 */
export const ventHood = prop((m, w: number = 0.6) => {
  const c = M.steel(0x7d8486, { wear: 0.7 });
  m.plate([[0, 0], [0.42, -0.02], [0.42, 0.06], [0.1, 0.42], [0, 0.42]], w, c, { at: [w / 2, 0, 0], rot: [0, -90, 0], bevel: 0.006 });
  for (let i = 0; i < 5; i++) m.box(w - 0.06, 0.012, 0.05, M.steel(0x3a3e40), { at: [0, -0.012, 0.07 + i * 0.075], rot: [35, 0, 0], bevel: 0 });
  upright(m, () => m.cyl(0.07, 0.5, c, { at: [0, 0.4, 0.1] }));
  m.plate(roundRect(w + 0.08, 0.5, 0.03), 0.014, c, { at: [0, 0.22, 0] });
});
