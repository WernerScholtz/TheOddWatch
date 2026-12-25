import { M, type Matter, TINT } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import { FONT } from '../stage/prints';
import { container, LIVERY, ropeCoil } from './freight';
import { pottedPlant } from './gardenGrowing';
import { boltRing, brass, dice, stencil, strut } from './industryKit';
import type { Samples } from './library';

/**
 * The tenders of the ark: six stout little freighters that carried everything up here, one hatch full at a time.
 * Swallow is number two (`freightDock.ts`). This is what the others look like when one stands on the quay above them.
 */

const L = 30;
const BEAM = 4;
const DEEP = 5.4;
const HULL = 0xb0aa98;
const DARK = M.paint(0x3a4044, { wear: 0.5 });
const RUST = 0x7a3a24;

/** Half the width of the hull at `x`, bow at +X */
const half = (x: number): number => {
  const t = x / (L / 2);
  const bow = t > 0.35 ? Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.65) ** 2.2)) : 1;
  const stern = t < -0.72 ? 1 - 0.26 * ((-0.72 - t) / 0.28) ** 1.6 : 1;
  return BEAM * bow * stern + 0.02;
};
/** Keel line: it comes up at both ends */
const keel = (x: number): number => {
  const t = Math.abs(x) / (L / 2);
  return -DEEP + (t > 0.55 ? ((t - 0.55) / 0.45) ** 2 * (x > 0 ? 3 : 1.7) : 0);
};
/** Sheer: the deck rises a little towards the bow */
const sheer = (x: number): number => (x > 5 ? ((x - 5) / 10) ** 2 * 0.7 : 0);
/** A point on the skin: `v` runs from the rail on -Z round under the keel to the rail on +Z */
const skinAt = (x: number, v: number, off = 0): V3 => {
  const a = (v - 0.5) * Math.PI;
  const f = (q: number): number => Math.sign(q) * Math.abs(q) ** 0.62;
  const w = half(x);
  const [top, low] = [sheer(x) + 0.55, keel(x)];
  return [x, top - (top - low) * f(Math.cos(a)) - Math.cos(a) * off, (w + off) * f(Math.sin(a))];
};

type Lamp = 'lit' | 'dark';
const pane = (lamp: Lamp, power = 1.1): Matter => (lamp === 'lit' ? M.glow(0xffd9a0, power) : M.gloss(0x141c22));

/** The hull from `x0` to `x1`, with deck, rail, stripe, portholes and name */
function hull(m: Model, x0: number, x1: number, name: string, no: number, lamp: Lamp, seed: number): void {
  const r = dice(seed);
  const w = x1 - x0;
  const nu = Math.round(w * 1.4);
  const X = (u: number): number => x0 + w * u;
  const paint = M.paint(HULL, { wear: lamp === 'lit' ? 0.3 : 0.8, rough: 0.44 });
  // Below the turn of the bilge she is red, as she should be
  const red = M.paint(0x6e2f22, { wear: 0.6 });
  for (const [a, b, mat] of [[0, 0.15, paint], [0.15, 0.85, red], [0.85, 1, paint]] as const) m.surface(nu, mat === red ? 22 : 10, (u, v) => skinAt(X(u), b - (b - a) * v), mat, { size: [w, mat === red ? 9 : 3] });
  for (const [a, b] of [[0.93, 0.957], [0.963, 0.972]] as const) for (const s of [0, 1]) m.surface(nu, 1, (u, v) => skinAt(X(u), s ? a + (b - a) * v : 1 - b + (b - a) * v, 0.016), M.paint(RUST, { wear: 0.4 }));
  // Deck plating, a wooden rail on a bulwark
  m.surface(nu, 1, (u, v) => { const x = X(u); return [x, sheer(x), (half(x) - 0.05) * (1 - 2 * v)]; }, M.wood(0x7a6244, { wear: lamp === 'lit' ? 0.2 : 0.8 }), { size: [w, BEAM * 2] });
  for (const s of [-1, 1]) {
    m.surface(nu, 1, (u, v) => { const x = X(u); return [x, sheer(x) + (s > 0 ? v : 1 - v) * 0.55, s * (half(x) - 0.07)]; }, paint);
    m.tube(Array.from({ length: 16 }, (_, i): V3 => { const x = X(i / 15); return [x, sheer(x) + 0.58, s * (half(x) - 0.03)]; }), 0.07, M.wood(0x5a3218, { wear: 0.3 }), { sides: 8, segments: nu });
    // Rubbing strake with tyres on it
    m.tube(Array.from({ length: 16 }, (_, i): V3 => { const p = skinAt(X(i / 15), s > 0 ? 0.915 : 0.085, 0.05); return p; }), 0.09, M.rubber(0x1a1c1e), { sides: 7, segments: nu });
  }
  const at = Math.min(x1 - 1.6, 9.2);
  for (let x = Math.ceil(x0 / 2.4) * 2.4; x < x1 - 0.4; x += 2.4) {
    m.tube(Array.from({ length: 22 }, (_, i) => skinAt(x, i / 21, 0.006)), 0.014, DARK, { sides: 4, segments: 34 });
    for (const s of [0, 1]) {
      const v = s ? 0.875 : 0.125;
      const p = skinAt(x + 1.2, v, 0.02);
      if (x + 1.2 > x1 - 0.5 || half(x + 1.2) < 2.4 || Math.abs(x + 1.2 - at) < 1.7) continue;
      const rot: V3 = [90, 0, 0];
      m.lathe([[0.2, -0.02], [0.28, -0.01], [0.29, 0.04], [0.26, 0.07], [0.2, 0.05]], DARK, { at: p, rot: s ? rot : [-90, 0, 0], sides: 22 });
      m.cyl(0.21, 0.03, pane(r() < 0.25 ? 'dark' : lamp), { at: p, rot: s ? rot : [-90, 0, 0], sides: 18 });
      if (lamp === 'lit') m.light([p[0], p[1], p[2] + (s ? 0.7 : -0.7)], 0xffd9a0, 0.6, 3.6);
    }
  }
  if (at > x0 + 1.5) for (const s of [-1, 1]) {
    const p = skinAt(at, s > 0 ? 0.895 : 0.105, 0.03);
    const yaw = (Math.atan2(half(at + 1) - half(at - 1), 2) * 180) / Math.PI;
    m.print(stencil([[name, 110], [`Aegis IX, tender ${no} of 6`, 34]], 520, 190, '#33383a', { worn: lamp === 'lit' ? 0.1 : 0.6, font: FONT.serif }), 3, 1.1, { at: [p[0], p[1] - 0.2, p[2] + s * 0.02], rot: [0, s > 0 ? -yaw : 180 + yaw, 0] });
  }
}

/** Where she was torn in two: ribs, deck edges, pipes and wool. `s` is the side that is missing. */
function torn(m: Model, x: number, s: number, seed: number): void {
  const r = dice(seed * 7 + 3);
  const iron = M.cast(0x4a3a30, { wear: 0.9 });
  for (let k = 0; k < 3; k++) m.tube(Array.from({ length: 18 }, (_, i) => { const p = skinAt(x + s * k * 0.55, i / 17, -0.1); return p; }), 0.1 - k * 0.02, iron, { sides: 6, segments: 26 });
  for (let i = 0; i < 26; i++) {
    const v = i / 25;
    const p = skinAt(x, v, -0.02);
    const q = skinAt(x, v, 0.25 - r() * 0.7);
    strut(m, [p[0] - s * 0.2, p[1], p[2]], [x + s * (0.3 + r() * 1.3), q[1], q[2]], 0.34 + r() * 0.3, M.paint(HULL, { wear: 1 }), 0.03);
  }
  for (let i = 0; i < 12; i++) {
    const z = ((i + 0.5) / 12 - 0.5) * half(x) * 1.9;
    m.box(0.5 + r() * 1.6, 0.06, half(x) / 7, M.wood(0x6a5238, { wear: 0.9 }), { at: [x + s * 0.4, sheer(x) - 0.04, z], rot: [0, (r() - 0.5) * 12, (r() - 0.5) * 14], bevel: 0.01 });
    if (i % 2) m.tube([[x, -1 - r() * 3, z * 0.8], [x + s * (0.6 + r()), -1.4 - r() * 3, z * 0.8], [x + s * (0.8 + r()), -3 - r() * 2, z * 0.7]], 0.04 + r() * 0.07, i % 4 === 1 ? M.rubber(0x1c1e22) : M.paint(0x8a4a2c, { wear: 0.8 }), { corner: 0.3, sides: 7 });
  }
  m.surface(1, 10, (u, v) => { const p = skinAt(x - s * 0.6, 0.06 + v * 0.88, -0.3); return [p[0], u < 0.5 ? p[1] : sheer(x) - 0.2, p[2]]; }, M.cast(0x15181b));
}

/** Wheelhouse on the after deck, windows forward: 5 m long, roof 4 m over the deck */
function wheelhouse(m: Model, at: number, name: string, lamp: Lamp): void {
  const white = M.paint(0xb9b4a4, { wear: lamp === 'lit' ? 0.2 : 0.8 });
  const wood = M.wood(0x5a3218, { wear: 0.3 });
  const plan = (k: number, y: number): V3[] => [[at - 2.5 * k, y, 2.4 * k], [at + 1.6 * k, y, 2.4 * k], [at + 2.5 * k, y, 1.3 * k], [at + 2.5 * k, y, -1.3 * k], [at + 1.6 * k, y, -2.4 * k], [at - 2.5 * k, y, -2.4 * k]];
  const poly = (k: number): Array<[number, number]> => plan(k, 0).map(([x, , z]) => [x - at, z]);
  m.plate(poly(1), 0.12, wood, { at: [at, 0.12, 0], rot: [90, 0, 0], bevel: 0.02 });
  const [a, b, c] = [plan(1, 0.1), plan(1, 1.35), plan(0.97, 2.7)];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    const face = (p: V3, q: V3, r: V3, s: V3, mat: Matter, inset = 0): void => {
      const mid: V3 = [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2];
      const pull = (v: V3): V3 => [v[0] + (at - mid[0]) * inset * 0.02, v[1], v[2] - mid[2] * inset * 0.02];
      m.surface(1, 1, (u, v) => { const lo: V3 = [p[0] + (q[0] - p[0]) * u, p[1], p[2] + (q[2] - p[2]) * u]; const hi: V3 = [r[0] + (s[0] - r[0]) * u, r[1], r[2] + (s[2] - r[2]) * u]; return pull([lo[0] + (hi[0] - lo[0]) * v, lo[1] + (hi[1] - lo[1]) * v, lo[2] + (hi[2] - lo[2]) * v]); }, mat);
    };
    face(a[i], a[j], b[i], b[j], white);
    face(b[i], b[j], c[i], c[j], pane(lamp, 0.8), 1);
    strut(m, b[i], c[i], 0.13, white);
    strut(m, b[i], b[j], 0.14, wood, 0.09);
    const n = Math.round(Math.hypot(b[j][0] - b[i][0], b[j][2] - b[i][2]) / 1.1);
    for (let k = 1; k < n; k++) {
      const t = k / n;
      strut(m, [b[i][0] + (b[j][0] - b[i][0]) * t, 1.35, b[i][2] + (b[j][2] - b[i][2]) * t], [c[i][0] + (c[j][0] - c[i][0]) * t, 2.7, c[i][2] + (c[j][2] - c[i][2]) * t], 0.07, white);
    }
  }
  m.plate(poly(1.12), 0.1, white, { at: [at, 2.82, 0], rot: [90, 0, 0], bevel: 0.03 }).plate(poly(1.02), 0.09, M.paint(RUST, { wear: 0.4 }), { at: [at, 2.92, 0], rot: [90, 0, 0], bevel: 0.03 });
  // Doors, name board, lifebuoys
  for (const s of [-1, 1]) {
    m.box(0.85, 2.05, 0.07, wood, { at: [at - 1.5, 0.12, s * 2.42], bevel: 0.015 }).cyl(0.17, 0.09, pane(lamp), { at: [at - 1.5, 1.6, s * 2.41], rot: [90 * s, 0, 0], sides: 16 }).ball(0.04, brass(), { at: [at - 1.2, 1.1, s * 2.5], sides: 8 });
    m.lathe([[0.2, 0], [0.26, -0.06], [0.34, -0.06], [0.39, 0], [0.34, 0.06], [0.26, 0.06], [0.2, 0]], M.paint(0xb0482c, { wear: 0.3 }), { at: [at + 0.4, 0.75, s * 2.5], rot: [90, 0, 0], sides: 24 });
  }
  m.print(stencil([[name, 96]], 480, 120, '#d8cba6', { align: 'center', worn: 0.1, font: FONT.serif }), 1.7, 0.42, { at: [at + 2.53, 1.05, 0], rot: [0, 90, 0] });
  // On the roof: searchlight, dish, horns
  m.cyl(0.08, 0.3, DARK, { at: [at + 1.7, 2.92, 0], sides: 12 }).cyl(0.24, 0.34, DARK, { at: [at + 1.55, 3.38, 0], rot: [0, 0, -90], r2: 0.27, sides: 20 }).cyl(0.23, 0.02, pane(lamp, 2.4), { at: [at + 1.9, 3.38, 0], rot: [0, 0, -90], sides: 20 });
  for (const s of [-1, 1]) m.lathe([[0.03, 0], [0.04, 0.4], [0.07, 0.52], [0.13, 0.6]], brass(), { at: [at + 1, 3.06, s * 1.1], rot: [0, 0, -90], sides: 16 });
  m.cyl(0.05, 0.7, DARK, { at: [at - 0.8, 2.92, 1], sides: 10 }).lathe([[0, 0], [0.3, 0.05], [0.52, 0.18], [0.53, 0.17], [0.3, 0.02], [0, -0.03]], white, { at: [at - 0.8, 3.7, 1], rot: [30, 0, -50], sides: 24 });
  if (lamp === 'lit') m.light([at + 3.4, 1.9, 0], 0xffd9a0, 2.2, 8).light([at, 2, 3.4], 0xffd9a0, 1.4, 6).light([at, 2, -3.4], 0xffd9a0, 1.4, 6);
}

/** Two short funnels side by side, with the band of the ship */
function funnels(m: Model, at: number, wear: number): void {
  for (const s of [-1, 1]) m.lathe([[0.62, 0], [0.56, 0.2], [0.52, 1.9], [0.56, 2.05], [0.6, 2.08], [0.6, 2.2], [0.46, 2.2], [0.44, 1.6], [0, 1.6]], M.paint(0xb48a3a, { wear }), { at: [at, 0, s * 0.85], rot: [0, 0, 8], sides: 26 }).lathe([[0.55, 0], [0.545, 0.42]], M.paint(RUST, { wear }), { at: [at - 0.19, 1.3, s * 0.85], rot: [0, 0, 8], sides: 26 });
  m.box(1.2, 0.5, 3.2, DARK, { at: [at, 0, 0], bevel: 0.08 });
}

/** Three engine bells at the stern, with their ring of bolts */
function engines(m: Model, wear: number): void {
  for (const [y, z, k] of [[-2.2, 0, 1], [-1.6, 2, 0.72], [-1.6, -2, 0.72]] as const) {
    m.lathe([[0.5, 0], [0.62, 0.1], [0.66, 0.4], [0.86, 0.9], [1.14, 1.7], [1.1, 1.72], [0.8, 0.95], [0.5, 0.5], [0, 0.4]].map(([a, b]) => [a * k, b * k]), M.steel(0x6a5a50, { wear }), { at: [-L / 2 + 0.1, y, z], rot: [0, 0, 90], sides: 34 });
    boltRing(m, [-L / 2 + 0.05, y, z], 0.62 * k, 14, 0.04, 'x');
  }
}

/** Line of signal flags between two points */
function flags(m: Model, a: V3, b: V3, sag: number, seed: number): void {
  const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  m.tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.012, M.cloth(0x9a9078), { sides: 4, segments: 20 });
  const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.62);
  const colors = [0xb0402c, 0xc8a24a, 0x2f5a7a, 0xc0b89e, 0x4a6b3a];
  const yaw = (-Math.atan2(b[2] - a[2], b[0] - a[0]) * 180) / Math.PI;
  for (let i = 1; i < n; i++) {
    const p = at(i / n);
    const c = M.cloth(colors[(i * 3 + seed) % 5]);
    m.surface(4, 2, (u, v) => [(u - 0.5) * 0.4, -v * 0.44 * (i % 3 === 0 ? 1 - Math.abs(u - 0.5) * 1.6 : 1), Math.sin(u * 5 + i) * 0.03 * v], c, { at: p, rot: [0, yaw, 0], leaf: true, sway: (_u, v) => 0.5 * v });
  }
}

/**
 * One of the tenders, 30 m long and 8 m wide, bow at +X, deck at y = 0 and keel 5.4 m under it. `state`: `kept` is
 * lit, polished and dressed with flags; `fore` and `aft` are the two halves of one that was torn apart at x = -1. (hero)
 */
export const tender = prop((m, name: string = 'Puffin', no: number = 1, state: 'kept' | 'fore' | 'aft' = 'kept') => {
  const lamp: Lamp = state === 'kept' ? 'lit' : 'dark';
  const wear = state === 'kept' ? 0.25 : 0.85;
  const cut = -1;
  const [x0, x1] = state === 'kept' ? [-L / 2, L / 2] : state === 'fore' ? [cut, L / 2] : [-L / 2, cut];
  hull(m, x0, x1, name, no, lamp, no * 13);
  if (state !== 'kept') torn(m, cut, state === 'fore' ? -1 : 1, no);
  if (state !== 'fore') {
    // Transom, engines, wheelhouse, funnels
    m.surface(1, 16, (u, v) => { const p = skinAt(-L / 2, 1 - v); return [p[0], u < 0.5 ? 0.55 : p[1], p[2]]; }, M.paint(HULL, { wear }));
    engines(m, wear);
    wheelhouse(m, -6.4, name, lamp);
    funnels(m, -11, wear);
  }
  if (state === 'aft') return;
  // Hatch with its boards, and what is in it
  const hold = M.paint(TINT.iron, { wear });
  const [h0, h1] = state === 'kept' ? [-1.2, 5.6] : [1.6, 5.6];
  for (const s of [-1, 1]) m.box(h1 - h0, 0.7, 0.14, hold, { at: [(h0 + h1) / 2, 0, s * 2.1], bevel: 0.02 }).box(0.14, 0.7, 4.3, hold, { at: [s > 0 ? h1 : h0, 0, 0], bevel: 0.02 });
  const boards = Math.round((h1 - h0) / 0.62);
  for (let i = 0; i < boards; i++) {
    if (state === 'kept' ? i > boards - 5 : i % 3 !== 1) continue;
    m.box(0.58, 0.07, 4.3, M.wood(0x6e5638, { wear: 0.5 }), { at: [h0 + (i + 0.5) * 0.62, 0.7, 0], rot: [0, (i % 3) - 1, 0], bevel: 0.012 });
  }
  m.box(h1 - h0 - 0.1, 0.05, 4.1, M.cast(0x101214), { at: [(h0 + h1) / 2, 0.06, 0], bevel: 0 });
  if (state === 'kept') {
    m.box(1.5, 0.5, 1.2, M.wood(0x8a6a40), { at: [4.5, 0.1, -0.9], bevel: 0.02 }).box(1.1, 0.62, 1, M.wood(0x7a5c38), { at: [4.6, 0.1, 0.8], rot: [0, 12, 0], bevel: 0.02 });
    m.add(container(6, LIVERY.halcyon, 'closed', 31), { at: [2, 0.78, 0], rot: [0, 90, 0], scale: 0.6 });
  }
  // Foredeck: anchor winch, bollards, bell, coils of rope
  const y = sheer(9.6);
  m.cyl(0.34, 1.7, M.steel(0x6b7072, { wear }), { at: [9.6, y + 0.55, -0.85], rot: [90, 0, 0], sides: 20 });
  for (const s of [-1, 1]) m.lathe([[0.36, 0], [0.56, 0.02], [0.56, 0.1], [0.36, 0.12]], hold, { at: [9.6, y + 0.55, s * 0.9 - 0.05], rot: [90, 0, 0], sides: 24 }).box(0.7, 0.6, 0.12, hold, { at: [9.6, y, s * 1.05], bevel: 0.03 });
  for (const x of [7.6, 12]) for (const s of [-1, 1]) for (const d of [-0.22, 0.22]) m.lathe([[0.14, 0], [0.13, 0.36], [0.19, 0.4], [0.19, 0.46], [0, 0.48]], hold, { at: [x + d, sheer(x), s * half(x) * 0.72], sides: 16 });
  m.add(ropeCoil(0.4, 0xa08a5a), { at: [8.4, sheer(8.4), 1.7] }).add(ropeCoil(0.34, 0x8a7a5a), { at: [11, sheer(11), -1] });
  if (state !== 'kept') return;
  // Derrick mast between hatch and wheelhouse, dressed from bow to stern
  const mast = M.paint(0xb48a3a, { wear: 0.3 });
  m.cyl(0.17, 9.6, mast, { at: [-2.4, 0, 0], r2: 0.09, sides: 16 }).box(0.08, 0.08, 3.4, mast, { at: [-2.4, 8, 0], bevel: 0.01 });
  strut(m, [-2.3, 1.3, 0], [6.6, 4.3, 0], 0.13, mast);
  for (const p of [[-2.4, 6.4, 0], [-2.4, 7.6, 0]] as V3[]) m.tube([p, [6.5, 4.3, 0]], 0.014, M.steel(0x55595c), { sides: 4 });
  for (const s of [-1, 1]) for (const x of [-3.6, -1.2]) m.tube([[-2.4, 7.8, 0], [x, 0.5, s * (half(x) - 0.1)]], 0.016, M.steel(0x55595c), { sides: 4 });
  m.ball(0.12, M.glow(0xffe2ae, 4), { at: [-2.4, 9.72, 0], sides: 12 }).light([-2.4, 9.4, 0], 0xffe2ae, 2, 9);
  flags(m, [14.4, 1.4, 0], [-2.4, 9.4, 0], 0.7, 0);
  flags(m, [-2.4, 9.4, 0], [-14.6, 2.2, 0], 0.7, 2);
  // Somebody looks after her
  m.add(pottedPlant('fern', 0.24, 0x7a4a2c, 3), { at: [-3.2, 0.12, 1.2] }).add(pottedPlant('fern', 0.24, 0x5a6a7a, 5), { at: [-3.2, 0.12, -1.2] });
  m.lathe([[0, 0.3], [0.05, 0.29], [0.08, 0.22], [0.1, 0.1], [0.15, 0.02], [0.16, 0], [0.13, 0]], M.polished(0xb88a3e), { at: [13.2, sheer(13.2) + 0.9, 0], sides: 20 }).tube([[13.2, sheer(13.2), 0.24], [13.2, sheer(13.2) + 1.26, 0.2], [13.2, sheer(13.2) + 1.26, -0.2], [13.2, sheer(13.2), -0.24]], 0.03, brass(), { corner: 0.12, sides: 8 });
});

/** Arm that holds a tender in her trench: out of the wall at z = 0, `len` metres towards +Z, with a rubber pad for the hull */
export const dockArm = prop((m, len: number = 3) => {
  const paint = M.paint(TINT.hazard, { wear: 0.7 });
  m.box(1.5, 1.5, 0.3, DARK, { at: [0, -0.75, 0.15], bevel: 0.05 }).box(0.7, 0.7, len * 0.62, paint, { at: [0, -0.35, len * 0.31], bevel: 0.04 }).box(0.5, 0.5, len * 0.6, M.steel(0x7f8587, { wear: 0.6 }), { at: [0, -0.25, len * 0.62], bevel: 0.03 });
  for (const s of [-1, 1]) m.tube([[s * 0.6, 0.55, 0.3], [s * 0.3, 0.2, len * 0.75]], 0.07, M.steel(0x7f8587, { wear: 0.5 }), { sides: 9 });
  boltRing(m, [0, 0, 0.31], 0.56, 10, 0.05);
  m.box(1.3, 1.1, 0.24, DARK, { at: [0, -0.55, len - 0.34], bevel: 0.05 }).box(1.2, 1, 0.2, M.rubber(0x17191b, { wear: 0.6 }), { at: [0, -0.5, len - 0.12], bevel: 0.07 });
});

/** Tyre on a chain, for the wall of a trench; the top of the chain is the origin, the wall is behind it */
export const fender = prop((m, drop: number = 1.2) => {
  for (let i = 0; i < 9; i++) m.lathe([[0.016, -0.045], [0.03, 0], [0.016, 0.045]], M.steel(0x6b6f70, { wear: 0.8 }), { at: [0, -(i + 0.5) * (drop / 9), 0.08], rot: [0, i % 2 ? 90 : 0, 0], sides: 6 });
  m.lathe([[0.3, -0.1], [0.36, -0.15], [0.52, -0.14], [0.58, -0.06], [0.58, 0.06], [0.52, 0.14], [0.36, 0.15], [0.3, 0.1]], M.rubber(0x17191b, { wear: 0.5 }), { at: [0, -drop - 0.5, 0.18], rot: [90, 0, 0], sides: 28 });
});

/** Lamp in a cage low on a trench wall, shining down it */
export const trenchLamp = prop((m, color: number = 0xffb868) => {
  m.box(0.5, 0.3, 0.1, DARK, { at: [0, -0.1, 0.05], bevel: 0.02 }).cyl(0.13, 0.3, M.glow(color, 2.6), { at: [0, -0.12, 0.2], sides: 14 });
  for (let i = 0; i < 5; i++) m.box(0.015, 0.36, 0.015, DARK, { at: [Math.sin(i * 1.26) * 0.16, -0.15, 0.2 + Math.cos(i * 1.26) * 0.16], bevel: 0 });
  m.box(0.4, 0.05, 0.42, DARK, { at: [0, 0.2, 0.2], bevel: 0.01 }).light([0, -0.5, 0.9], color, 2.2, 8);
});

/** Depth in white paint and a ladder of rungs beside it, down from the edge of a trench */
export const depthMarks = prop((m, metres: number = 9) => {
  const white = '#c9c3ae';
  for (let i = 1; i <= Math.floor(metres / 2); i++) m.print(stencil([[String(i * 2), 90]], 120, 110, white, { align: 'center', worn: 0.35 }), 0.7, 0.64, { at: [0.9, -i * 2, 0.02] }).box(0.5, 0.06, 0.012, M.paint(0xc9c3ae, { wear: 0.6 }), { at: [0.35, -i * 2, 0.01], bevel: 0 });
  for (let i = 0; i < Math.floor(metres / 0.34); i++) m.tube([[-0.24, -i * 0.34, 0], [-0.24, -i * 0.34, 0.14], [0.24, -i * 0.34, 0.14], [0.24, -i * 0.34, 0]], 0.016, M.steel(0x7a5a3a, { wear: 0.8 }), { corner: 0.04, sides: 6 });
});

export const samples = (): Samples => ({
  'tender, kept': { width: 34, build: (s) => void s.put(tender(), 0, 0, 0, { y: 6 }) },
  'fore half': { width: 22, build: (s) => void s.put(tender('Curlew', 4, 'fore'), 0, 0, 0, { y: 6 }) },
  'after half': { width: 22, build: (s) => void s.put(tender('Curlew', 4, 'aft'), 0, 0, 0, { y: 6 }) },
  'dock arm': { width: 5, build: (s) => void s.put(dockArm(), 0, 0, 0, { y: 1.4 }) },
  fender: { width: 3, build: (s) => void s.put(fender(), 0, 0, 0, { y: 2.4 }) },
  'trench lamp': { width: 3, build: (s) => void s.put(trenchLamp(), 0, 0, 0, { y: 1.6 }) },
  'depth marks': { width: 4, build: (s) => void s.put(depthMarks(6), 0, 0, 0, { y: 6.4 }) },
});
