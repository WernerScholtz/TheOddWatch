import type { Samples } from '../props/library';
import { M, type Matter, TINT } from '../stage/matter';
import { type Model, type V3, prop, roundRect } from '../stage/model';
import { FONT, print, scuff, text } from '../stage/prints';
import type { Stage, WallBay } from '../stage/stage';
import type { Steps } from '../steps';
import {
  type Bay, type Joint, type LampState, PROFILE, type Rect, archHole, around, bush, cableRun, cover, cutThrough, dealer, fielded, fill, front, isClear, lampState, minus, moulding, nowAndThen, pane,
  rectHole, scar, shipAbove, slab, snap, studs, survey, wallPipe, wreck,
} from './kit';
import { D, GROUND, type Gap, STOREY, UPPER, WARM, archTrim, brass, drainPipe, gallery, iron, sash, underLamp } from './street';
import { houseNo, namePlate, notices, picture, wallpaper } from './streetPrints';

/**
 * Cabins: the crew's corridors, two floors of front doors. Wainscot, chair rail, wallpaper, pictures somebody chose,
 * coats on hooks, radiators, brass lamps. Every one of the twelve people has a door that gives them away.
 */

/** Colours of one stretch of corridor */
export interface CabinPaint {
  /** Wallpaper: ground colour and pattern (0 fern, 1 little ships, 2 stripes) */
  paper: number;
  pattern: number;
  dado: number;
  /** Dado of bare wood instead of paint */
  wood: boolean;
  trim: number;
  door: number;
  cloth: number;
}

export const CABINS: CabinPaint[] = [
  { paper: 0x857d5c, pattern: 0, dado: 0x54371f, wood: true, trim: 0x9c9276, door: 0x2a443e, cloth: 0x74352c },
  { paper: 0x5d6d74, pattern: 1, dado: 0x8f8870, wood: false, trim: 0xa39b84, door: 0x6e3425, cloth: 0xa8956a },
  { paper: 0x86685a, pattern: 2, dado: 0x4a3020, wood: true, trim: 0x9a8e72, door: 0x2f4154, cloth: 0x59674f },
  { paper: 0x707a5e, pattern: 2, dado: 0x7d765c, wood: false, trim: 0xa29a80, door: 0x7c5a24, cloth: 0x435766 },
];

const DADO = 1.08;
const RAIL = 3.68;

const paperOf = (p: CabinPaint): Matter => M.paper(p.paper, { rough: 0.8 });
const dadoOf = (p: CabinPaint): Matter => (p.wood ? M.wood(p.dado, { rough: 0.48, wear: 0.55 }) : M.paint(p.dado, { metal: 0, rough: 0.52, wear: 0.5 }));
const trimOf = (p: CabinPaint): Matter => M.paint(p.trim, { metal: 0, rough: 0.55, wear: 0.4 });

/** Papered wall with panelled dado, chair rail, picture rail and skirting; gaps for doors and windows */
function room(m: Model, w: number, h: number, p: CabinPaint, gaps: Gap[], opts: { rail?: boolean } = {}): void {
  const cut = gaps.map((g): Rect => ({ x0: g.x - g.w / 2 - 0.1, x1: g.x + g.w / 2 + 0.1, y0: g.y, y1: g.y + g.h + 0.1 }));
  const dado = dadoOf(p);
  const trim = trimOf(p);
  front(m, w, h, D, gaps.map((g) => (g.arch ? archHole(g.x, g.y, g.w, g.h, g.arch) : rectHole(g.x, g.y, g.w, g.h))), paperOf(p));
  const top = h > RAIL + 0.4 ? RAIL : h;
  cover(m, wallpaper[p.pattern], [1.2, 1.2], minus({ x0: -w / 2, x1: w / 2, y0: DADO, y1: top }, cut), D);
  for (const r of minus({ x0: -w / 2, x1: w / 2, y0: 0, y1: DADO }, cut)) {
    const rw = r.x1 - r.x0;
    const x = (r.x0 + r.x1) / 2;
    if (r.y1 < DADO - 0.01) {
      slab(m, rw, r.y1 - r.y0, 0.02, dado, [x, r.y0, D], { bevel: 0 });
      continue;
    }
    slab(m, rw, DADO - r.y0, 0.02, dado, [x, r.y0, D], { bevel: 0 });
    const n = Math.max(1, Math.round(rw / 0.56));
    if (r.y0 < 0.1) {
      for (let i = 0; i < n; i++) fielded(m, rw / n - 0.12, 0.66, dado, [r.x0 + ((i + 0.5) * rw) / n, 0.27, D + 0.02], { rim: 0.045, rise: 0.02 });
      moulding(m, rw, PROFILE.skirting(0.18, 0.05), dado, [x, 0, D]);
    }
    moulding(m, rw, PROFILE.rail(0.1, 0.055), dado, [x, DADO - 0.04, D]);
    // Handrail for when the ship leaned, which it did twice
    if (opts.rail && rw > 1) {
      m.tube([[r.x0 + 0.12, 0.9, D + 0.11], [r.x1 - 0.12, 0.9, D + 0.11]], 0.022, M.wood(0x6e4a2a, { wear: 0.8 }));
      for (const k of [0.18, 0.82]) m.tube([[r.x0 + rw * k, 0.84, D + 0.02], [r.x0 + rw * k, 0.84, D + 0.1], [r.x0 + rw * k, 0.9, D + 0.11]], 0.009, brass, { corner: 0.02, sides: 5 });
    }
  }
  if (top < h) {
    slab(m, w, h - top, 0.015, trim, [0, top, D], { bevel: 0 });
    moulding(m, w, PROFILE.rail(0.08, 0.05), trim, [0, top - 0.04, D]);
    if (h - top > 0.36) {
      const n = Math.max(1, Math.round(w / 1.05));
      for (let i = 0; i < n; i++) fielded(m, w / n - 0.16, h - top - 0.22, trim, [-w / 2 + ((i + 0.5) * w) / n, top + 0.11, D + 0.015], { rim: 0.04, rise: 0.014 });
    }
  }
}

/** Picture in a wooden frame. `tilt` in degrees: nobody has straightened it for two hundred years. */
function framed(m: Model, i: number, x: number, y: number, w: number, tilt = 0, z = D): void {
  const h = w * 0.76;
  const wood = M.wood([0x4a2e1a, 0x6e5636, 0x2c2420][i % 3], { rough: 0.4 });
  const a = (tilt * Math.PI) / 180;
  const put = (dx: number, dy: number): V3 => [x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a), z];
  slab(m, w + 0.08, h + 0.08, 0.03, wood, put(0, -h / 2 - 0.04), { bevel: 0.014, rot: [0, 0, tilt] });
  m.print(picture[i % picture.length], w, h, { at: [x, y, z + 0.032], rot: [0, 0, tilt] });
}

/** Mark cut into the paper by somebody small: heights with dates, one line that never moves */
const heights = print('cabin-heights', 96, 320, (g, w, h, rnd) => {
  const ages: Array<[number, string, string]> = [[258, '3', '#23508a'], [222, '4', '#23508a'], [190, '5', '#23508a'], [160, '6', '#23508a'], [134, '7', '#23508a']];
  for (const [y, a, c] of ages) {
    g.fillStyle = c;
    g.fillRect(8, y, 34, 3);
    text(g, a, 47, y + 7, 19, c, { font: FONT.hand });
  }
  g.fillStyle = '#a07818';
  for (let i = 0; i < 4; i++) g.fillRect(8 + rnd() * 5, 38 + i * 4, 40, 2.4);
  text(g, 'Mop', 52, 52, 20, '#8a6410', { font: FONT.hand });
  scuff(g, w, h, rnd, 0.1);
});

const menu = print('cabin-menu', 130, 170, (g, w, h, rnd) => {
  g.fillStyle = '#1f2624';
  g.fillRect(0, 0, w, h);
  ['Tonight:', 'chilli.', 'Tomorrow:', 'apologies.'].forEach((t, i) => text(g, t, w / 2, 40 + i * 33, i % 2 ? 24 : 18, i % 2 ? '#e8d9a0' : '#cfd4c8', { align: 'center', font: FONT.hand, maxW: w - 16 }));
  scuff(g, w, h, rnd, 0.12);
});

/** What each of the twelve left beside their own door. `z` is the face of the wall, `s` the side with room on it. */
function keepsake(m: Model, who: number, x: number, s: number): void {
  const side = x + s * 0.86;
  const z = D + 0.04;
  switch (who) {
    case 0: // Ruth: thermos and a pawn on a bracket shelf
      slab(m, 0.34, 0.03, 0.18, M.wood(0x5a3a22), [side, 1.24, D]);
      m.lathe([[0, 0], [0.04, 0], [0.042, 0.02], [0.042, 0.2], [0.03, 0.23], [0.036, 0.235], [0.036, 0.29], [0, 0.295]], M.paint(0x9a2c1e, { wear: 0.5 }), { at: [side - 0.08, 1.27, D + 0.09], sides: 14 });
      m.lathe([[0, 0], [0.022, 0], [0.022, 0.01], [0.009, 0.03], [0.008, 0.05], [0.016, 0.055], [0.013, 0.075], [0, 0.082]], M.wood(0xb09a6c), { at: [side + 0.08, 1.27, D + 0.1], sides: 10 });
      break;
    case 1: // Tomas: a label on the label
      for (let i = 0; i < 3; i++) slab(m, 0.22 - i * 0.03, 0.05, 0.004, M.paper(0xc9bd98), [side, 1.5 - i * 0.09, D], { bevel: 0 });
      slab(m, 0.26, 0.34, 0.03, M.wood(0x6a4c2c), [side, 0.98 + 0.16, D]);
      m.ball(0.1, M.cloth(0xa87c1c), { at: [side, 1.86, D + 0.07], scale: [1, 0.62, 0.8], sides: 12 });
      slab(m, 0.17, 0.02, 0.17, M.cloth(0xa87c1c), [side, 1.81, D + 0.03]);
      break;
    case 2: // Oona: gauntlets on a nail and a giraffe welded where nobody asked
      for (const k of [-1, 1]) {
        slab(m, 0.1, 0.17, 0.05, M.leather(0xa85a20, { wear: 0.8 }), [side + k * 0.07, 1.3, D], { rot: [0, 0, k * 5] });
        slab(m, 0.13, 0.13, 0.07, M.leather(0xa85a20, { wear: 0.7 }), [side + k * 0.075, 1.46, D], { rot: [0, 0, k * 5] });
      }
      m.box(0.13, 0.06, 0.05, M.cast(0x5a5048), { at: [side - 0.04, 0.24, z + 0.1] });
      for (const [a, b] of [[-0.09, 0], [0.01, 0], [-0.09, 0.03], [0.01, 0.03]]) m.tube([[side + a, 0, z + 0.09 + b], [side + a, 0.26, z + 0.09 + b]], 0.007, M.steel(0x8a8580), { sides: 4 });
      m.tube([[side + 0.01, 0.28, z + 0.1], [side + 0.06, 0.52, z + 0.1]], 0.012, M.polished(TINT.copper), { sides: 6 });
      m.box(0.08, 0.035, 0.03, M.cast(0x5a5048), { at: [side + 0.09, 0.51, z + 0.1] });
      break;
    case 3: // Bashir: gumboots
      for (const k of [0, 0.16]) m.tube([[side - 0.08 + k, 0.34, z + 0.1], [side - 0.08 + k, 0.09, z + 0.1], [side - 0.08 + k, 0.05, z + 0.24]], 0.058, M.rubber(0x35522c), { corner: 0.05, sides: 9 });
      m.lathe([[0, 0], [0.07, 0], [0.1, 0.15], [0.08, 0.15], [0, 0.12]], M.stone(0x7a4630), { at: [side + 0.24, 0, z + 0.14], sides: 12 });
      bush(m, 0.28, 0.42, 0.24, [side + 0.24, 0.12, z + 0.14], 20, 0x4a6834);
      break;
    case 4: // Inge: blue wool that runs from under the door and off along the skirting
      m.ball(0.075, M.cloth(0x2f5480), { at: [side, 0.075, z + 0.16], sides: 12 });
      m.tube([[x, 0.012, D], [x + s * 0.3, 0.012, D + 0.2], [side - s * 0.1, 0.012, D + 0.12], [side, 0.02, z + 0.15], [side + s * 0.3, 0.012, D + 0.24], [side + s * 0.7, 0.012, D + 0.1]], 0.006, M.cloth(0x2f5480), { sides: 4 });
      break;
    case 5: // Lou
      slab(m, 0.34, 0.44, 0.02, M.wood(0x5a3a22), [side, 1.28, D]);
      m.print(menu, 0.29, 0.38, { at: [side, 1.5, D + 0.022] });
      break;
    case 6: // Mags: two pins and the ball that did it
      for (const [dx, tip] of [[-0.12, 0], [0.04, 0]]) m.lathe([[0, 0], [0.035, 0], [0.06, 0.12], [0.03, 0.25], [0.035, 0.31], [0, 0.35]], M.gloss(0xb8b2a0), { at: [side + dx, 0, z + 0.1], rot: [0, 0, tip], sides: 12 });
      m.ball(0.11, M.gloss(0x2a2030), { at: [side + 0.24, 0.11, z + 0.13] });
      break;
    case 7: // Eddo: white gloves, music stand folded away, the hook where the trumpet goes
      m.lathe([[0.062, 0], [0.03, 0.05], [0.012, 0.12], [0.01, 0.34]], M.polished(0xb08a3c, { wear: 0.6 }), { at: [side - 0.2, 1.5, D + 0.06], rot: [0, 0, -90], sides: 14 });
      m.tube([[side - 0.02, 1.5, D + 0.06], [side + 0.12, 1.5, D + 0.06], [side + 0.15, 1.43, D + 0.06], [side + 0.02, 1.41, D + 0.06], [side - 0.02, 1.46, D + 0.07]], 0.009, M.polished(0xb08a3c, { wear: 0.6 }), { closed: true, sides: 6 });
      for (const k of [0, 1]) slab(m, 0.08, 0.15, 0.016, M.cloth(0xb8b4a8), [side - 0.05 + k * 0.1, 1.14, D], { rot: [0, 0, k ? -8 : 6] });
      break;
    case 8: // Ilse: stars on a thread
      for (let i = 0; i < 6; i++) {
        const y = 2.3 - i * 0.2;
        const star = Array.from({ length: 10 }, (_, k): [number, number] => [Math.cos(k * 0.628) * (k % 2 ? 0.02 : 0.05), Math.sin(k * 0.628) * (k % 2 ? 0.02 : 0.05)]);
        m.plate(star, 0.004, M.paper([0xc4bca4, 0xb0913e, 0x8ea0ac][i % 3]), { at: [side + Math.sin(i * 2) * 0.03, y, D + 0.05], rot: [0, i * 40, i * 13], bevel: 0 });
      }
      m.tube([[side, 2.5, D + 0.05], [side, 1.25, D + 0.05]], 0.002, M.cloth(0xb8b4a8), { sides: 3 });
      break;
    case 9: // Dray: finished but for one piece
      slab(m, 0.5, 0.38, 0.02, M.wood(0x3a2818), [side, 1.3, D]);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if (i !== 3 || j !== 1) slab(m, 0.085, 0.076, 0.006, M.paper(j > 1 ? [0x6d8a9a, 0x7a96a4][(i + j) % 2] : [0x56703c, 0x486034][(i + j) % 2]), [side - 0.18 + i * 0.09, 1.325 + j * 0.081, D + 0.02], { bevel: 0.002 });
      break;
    case 10: // Pim
      m.print(heights, 0.36, 1.2, { at: [side, 0.62 + 0.55, D + 0.024] });
      m.plate([[0, 0.17], [0.045, 0.05], [0.035, -0.1], [0.075, -0.15], [-0.075, -0.15], [-0.035, -0.1], [-0.045, 0.05]], 0.02, M.paper(0xc8c0aa), { at: [side + s * 0.34, 1.84, D + 0.01], rot: [0, 0, -28] });
      break;
    default: // Crane: nothing at all, very clean
      break;
  }
}

type Wall = (w: number, h: number, p: CabinPaint, v: number) => Model;

/** Cabin door with rounded corners, a porthole, a name and something beside it that belongs to the person. `v` 0..11 = who. */
export const cabinDoor: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  const who = v % 12;
  const s = who % 2 ? 1 : -1;
  const x = -s * Math.min(0.36, w * 0.11);
  const g: Gap = { x, y: 0, w: 1.06, h: 2.24 };
  room(m, w, h, p, [g]);
  const crane = who === 11;
  const leaf = M.paint(crane ? 0x7e8486 : p.door, { metal: 0.1, rough: 0.42, wear: crane ? 0.05 : 0.5 });
  const trim = trimOf(p);
  for (const k of [-1, 1]) slab(m, 0.12, 2.3, 0.045, trim, [x + k * 0.58, 0, D]);
  slab(m, 1.28, 0.14, 0.055, trim, [x, 2.24, D]);
  moulding(m, 1.36, PROFILE.cornice(0.07, 0.07), trim, [x, 2.38, D], { caps: true });
  // Frame set back in the wall, with the round corners of a ship
  m.plate(roundRect(1.06, 2.24, 0.02), 0.03, iron, { at: [x, 1.12, 0.02], holes: [roundRect(0.92, 2.1, 0.14)] });
  m.plate(roundRect(0.94, 2.12, 0.15), 0.05, leaf, { at: [x, 1.12, 0.025], bevel: 0.012 });
  m.lathe([[0.12, 0], [0.18, 0], [0.175, 0.03], [0.12, 0.02]], brass, { at: [x, 1.62, 0.075], rot: [90, 0, 0], sides: 18 });
  const home = who % 3 !== 1 && !crane;
  m.lathe([[0, 0], [0.13, 0]], home ? M.glow(WARM, 0.9) : M.gloss(0x12181c, { rough: 0.1 }), { at: [x, 1.62, 0.08], rot: [90, 0, 0], sides: 16 });
  for (const y of [0.34, 0.92]) fielded(m, 0.6, y > 0.5 ? 0.3 : 0.44, leaf, [x, y, 0.075], { rim: 0.04, rise: 0.012 });
  slab(m, 0.05, 0.2, 0.012, brass, [x + s * 0.36, 0.98, 0.075], { bevel: 0.004 });
  m.tube([[x + s * 0.36, 1.1, 0.085], [x + s * 0.36, 1.1, 0.13], [x + s * 0.25, 1.1, 0.135]], 0.011, brass, { corner: 0.02, sides: 6 });
  for (const y of [0.4, 1.8]) m.cyl(0.018, 0.14, M.steel(0x8a8f8e), { at: [x - s * 0.47, y, 0.075], sides: 8 });
  m.print(namePlate[who], 0.24, 0.093, { at: [x, 1.94, 0.079] });
  m.print(houseNo[who], 0.14, 0.14, { at: [x + s * 0.58, 1.72, D + 0.048] });
  if (w > 2.5) keepsake(m, who, x, s);
  // Mat; Crane's has never been stood on
  m.box(0.74, 0.016, 0.42, M.cloth(crane ? 0x6e7274 : p.cloth, { wear: 0.8 }), { at: [x, 0, D + 0.3], rot: [0, crane ? 0 : s * 3, 0], bevel: 0.004 });
  if (home) m.light([x, 1.7, D + 0.4], WARM, 0.5, 3.5);
});

/** Three pictures and the pale patch where a fourth one hung */
export const cabinPictures: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  room(m, w, h, p, [], { rail: true });
  const lay: Array<[number, number, number, number]> = [[-w * 0.28, 1.86, 0.5, v % 3 === 0 ? 4 : -1], [0.04, 2.1, 0.4, 0], [w * 0.27, 1.76, 0.56, v % 2 ? -2 : 1]];
  lay.forEach(([x, y, s, t], i) => framed(m, v + i, x, y, s, t));
  pane(m, 0.36, 0.3, M.paper(p.paper, { opacity: 0.5 }), [0.04, 1.42, D + 0.003]);
  studs(m, [[0.04, 1.75, D + 0.004]], 0.008, brass);
});

/** Coats on hooks, hats above, shoes in a row below. Nobody took them along. */
export const cabinCoats: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  room(m, w, h, p, []);
  const bw = Math.min(2.1, w - 0.6);
  const wood = dadoOf(p);
  slab(m, bw, 0.14, 0.03, wood, [0, 1.74, D]);
  slab(m, bw, 0.03, 0.24, wood, [0, 1.96, D]);
  for (const x of [-bw * 0.42, bw * 0.42]) m.plate([[0, 0], [0.2, 0], [0, -0.16]], 0.025, wood, { at: [x + 0.012, 1.96, D], rot: [0, -90, 0] });
  const n = 6;
  const tones = [0x3c4a5a, 0x74352c, 0x8f6a26, 0x2f4a40, 0x6a5a44, 0x2e2c2e];
  for (let i = 0; i < n; i++) {
    const x = -bw / 2 + ((i + 0.5) * bw) / n;
    m.tube([[x, 1.78, D + 0.03], [x, 1.77, D + 0.1], [x, 1.82, D + 0.12]], 0.008, brass, { corner: 0.02, sides: 5 });
    if ((i * 5 + v) % 6 === 4) continue;
    const l = 0.72 + ((i * 7 + v) % 4) * 0.1;
    const cw = 0.3;
    m.surface(8, 6, (a, b) => {
      const t = a * Math.PI;
      const spread0 = 0.35 + 0.65 * Math.min(1, b * 3.4) + b * 0.12;
      return [x - Math.cos(t) * cw * 0.5 * spread0, 1.8 - b * l, D + 0.035 + Math.sin(t) * (0.1 + 0.03 * b) + 0.012 * Math.sin(a * 19 + i) * b];
    }, M.cloth(tones[(i + v) % 6], { wear: 0.4 }), { leaf: true });
  }
  // On the shelf: a hat, a cap, a box of odd socks
  m.lathe([[0, 0.13], [0.09, 0.12], [0.1, 0.02], [0.17, 0.008], [0.17, 0], [0, 0]].map(([r, y]): [number, number] => [r, y]).reverse(), M.cloth(0x5a4a36), { at: [-bw * 0.3, 1.99, D + 0.13], sides: 16 });
  m.box(0.34, 0.17, 0.18, M.paper(0x8f7a54), { at: [bw * 0.16, 1.99, D + 0.12], bevel: 0.006 });
  slab(m, 0.2, 0.07, 0.003, M.paper(0xc4bca4), [bw * 0.16, 2.04, D + 0.21], { bevel: 0 });
  for (let i = 0; i < 4; i++) for (const k of [0, 0.1]) {
    const x = -bw * 0.4 + i * bw * 0.26 + k;
    m.box(0.075, 0.06, 0.24, M.leather([0x3a2418, 0x23201e, 0x6e3425, 0x35522c][i]), { at: [x, 0, D + 0.17], rot: [0, (i * 13) % 9 - 4, 0], bevel: 0.025 });
    m.box(0.07, 0.07, 0.1, M.leather([0x3a2418, 0x23201e, 0x6e3425, 0x35522c][i]), { at: [x, 0.05, D + 0.11], bevel: 0.02 });
  }
});

/** Window from a cabin onto the corridor, curtains half drawn, a light on */
export const cabinWindow: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  const g: Gap = { x: 0, y: 1.24, w: Math.min(1.35, w * 0.45), h: 1.12 };
  room(m, w, h, p, [g], { rail: v % 2 === 0 });
  sash(m, g, { kind: 'boards', wall: p.paper, trim: p.trim, door: p.door, foot: p.dado, cloth: p.cloth }, { room: v % 4 === 1 ? -1 : v, cols: 3, rows: 2, drape: 1 + (v % 4), light: 0.8 });
  if (w > 2.6) framed(m, v + 2, w * 0.36, 1.9, 0.34, 2);
  m.lathe([[0, 0], [0.05, 0], [0.07, 0.11], [0.06, 0.11], [0, 0.09]], M.ceramic(0x9a9074), { at: [-g.w * 0.3, 1.24, D + 0.05], sides: 12 });
  bush(m, 0.24, 0.26, 0.16, [-g.w * 0.3, 1.33, D + 0.06], 14, 0x4f7038, v % 2 ? 0xa84a5a : undefined);
});

/** Bookshelf let into the wall: books, a wireless, a trophy for second place */
export const cabinShelves: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  const g: Gap = { x: 0, y: 1.2, w: Math.min(1.8, w - 0.8), h: 1.45 };
  room(m, w, h, p, [g]);
  const wood = dadoOf(p);
  pane(m, g.w, g.h, M.wood(0x2e2016), [0, g.y, 0.01]);
  for (const r of [0, 0.5, 0.98]) m.box(g.w, 0.028, D - 0.03, wood, { at: [0, g.y + r, D / 2], bevel: 0.004 });
  const covers = [0x5e261d, 0x24374c, 0x46543a, 0x7a5f30, 0x2a2b30, 0x5c4660, 0x8a806a, 0x2e4c4e];
  for (const [r, from, to] of [[0, -0.48, 0.16], [0.5, -0.16, 0.48], [0.98, -0.48, -0.02]]) {
    for (let x = from * g.w; x < to * g.w; ) {
      const bw = 0.024 + m.random() * 0.032;
      const bh = 0.2 + m.random() * 0.13;
      const lean = m.random() > 0.9 ? 9 : 0;
      slab(m, bw, bh, 0.16 + m.random() * 0.03, M.leather(covers[Math.floor(m.random() * covers.length)], { rough: 0.7 }), [x + bw / 2, g.y + r + 0.028, 0.02], { bevel: 0.004, rot: [0, 0, lean] });
      x += bw + 0.003 + (lean ? 0.04 : 0);
    }
  }
  slab(m, 0.36, 0.24, 0.17, M.wood(0x7a4e2a, { rough: 0.35 }), [g.w * 0.33, g.y + 0.028, 0.02], { bevel: 0.03 });
  slab(m, 0.2, 0.05, 0.006, M.glow(0xffc070, 0.9), [g.w * 0.33, g.y + 0.18, 0.19], { bevel: 0 });
  m.lathe([[0, 0], [0.045, 0], [0.04, 0.02], [0.012, 0.05], [0.012, 0.09], [0.05, 0.13], [0.06, 0.21], [0.052, 0.21], [0, 0.14]], M.polished(0x9a9a94), { at: [-g.w * 0.34, g.y + 0.528, 0.12], sides: 14 });
  framed(m, v, g.w * 0.26, g.y + 1.2, 0.24, 0, 0.06);
  for (const k of [-1, 1]) slab(m, 0.09, g.h + 0.18, 0.03, trimOf(p), [k * (g.w / 2 + 0.045), g.y - 0.09, D]);
  for (const y of [g.y - 0.09, g.y + g.h]) slab(m, g.w + 0.18, 0.09, 0.03, trimOf(p), [0, y, D]);
  m.light([0, 2.1, D + 0.35], WARM, 0.55, 3.4);
  slab(m, g.w * 0.5, 0.02, 0.03, M.glow(0xffd6a0, 1.8), [0, g.y + g.h - 0.03, D - 0.05], { bevel: 0 });
});

/** Cast-iron radiator with a shelf over it and somebody's socks drying */
export const cabinRadiator: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  room(m, w, h, p, []);
  const own = M.paint(p.trim, { wear: 0.6 });
  const n = 11;
  const rw = Math.min(1.5, w - 0.9);
  for (let i = 0; i < n; i++) {
    const x = -rw / 2 + ((i + 0.5) * rw) / n;
    m.box(rw / n - 0.02, 0.62, 0.13, own, { at: [x, 0.12, D + 0.12], bevel: 0.03 });
  }
  for (const y of [0.2, 0.66]) m.cyl(0.026, rw + 0.12, own, { at: [-rw / 2 - 0.06, y, D + 0.12], rot: [0, 0, -90], sides: 8 });
  wallPipe(m, [[rw / 2 + 0.06, 0.2], [rw / 2 + 0.22, 0.2], [rw / 2 + 0.22, 0]], 0.02, own, 0.12, { z: D });
  slab(m, rw + 0.2, 0.035, 0.26, dadoOf(p), [0, 0.86, D], { bevel: 0.01 });
  const sock = [0x74352c, 0x2f5480, 0x8f6a26, 0x59674f];
  for (let i = 0; i < 3; i++) m.surface(3, 5, (a, b) => [-rw * 0.3 + i * 0.2 + (a - 0.5) * 0.09 + (b > 0.7 ? (b - 0.7) * 0.24 : 0), 0.76 - b * 0.34, D + 0.2 + 0.006 * Math.sin(b * 9)], M.cloth(sock[(i + v) % 4]), { leaf: true });
  m.lathe([[0, 0], [0.036, 0], [0.04, 0.09], [0.034, 0.09], [0.03, 0.02], [0, 0.02]], M.ceramic(0xa8a08a), { at: [rw * 0.3, 0.895, D + 0.14], sides: 12 });
  // Long mirror: you may look, but it is only Patch
  slab(m, 0.62, 0.86, 0.03, M.wood(0x4a2e1a), [0, 1.36, D], { bevel: 0.014 });
  pane(m, 0.52, 0.76, M.polished(0x9aa4a6, { rough: 0.07 }), [0, 1.41, D + 0.032]);
});

/** Linen cupboard with louvred doors, one ajar */
export const cabinCupboard: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  const g: Gap = { x: 0, y: 0.18, w: Math.min(1.5, w - 0.8), h: 2.12 };
  room(m, w, h, p, [g]);
  pane(m, g.w, g.h, M.wood(0x20160e), [0, g.y, 0.01]);
  for (const y of [0.55, 1.1, 1.6]) m.box(g.w, 0.03, D - 0.06, M.wood(0x6e5636), { at: [0, y, D / 2 - 0.02], bevel: 0 });
  for (let i = 0; i < 7; i++) m.box(0.34, 0.07, 0.17, M.cloth([0xa8a290, 0x8e9aa0, 0xa38f78][i % 3]), { at: [g.w * 0.24, (i < 4 ? 1.13 : 1.63) + (i % 4) * 0.072, 0.12], rot: [0, (i * 7) % 5 - 2, 0], bevel: 0.02 });
  const door = M.paint(p.door, { metal: 0, rough: 0.5, wear: 0.5 });
  for (const s of [-1, 1]) {
    const open = s > 0 && v % 2 === 0;
    const dw = g.w / 2 - 0.01;
    const at: V3 = open ? [g.w / 2 - 0.01, g.y, D - 0.05] : [(s * g.w) / 4, g.y, D - 0.06];
    const rot: V3 = open ? [0, 38, 0] : [0, 0, 0];
    const c = Math.cos((rot[1] * Math.PI) / 180);
    const q = Math.sin((rot[1] * Math.PI) / 180);
    const put = (dx: number, y: number, dz = 0): V3 => (open ? [at[0] + (dx - dw / 2) * c + dz * q, y, at[2] - (dx - dw / 2) * q + dz * c] : [at[0] + dx, y, at[2] + dz]);
    for (const e of [-1, 1]) m.box(0.06, g.h, 0.035, door, { at: put(e * (dw / 2 - 0.03), g.y), rot, bevel: 0.006 });
    for (const y of [0, g.h * 0.46, g.h - 0.08]) m.box(dw - 0.12, 0.08, 0.032, door, { at: put(0, g.y + y), rot, bevel: 0.006 });
    for (let i = 0; i < 18; i++) m.box(dw - 0.12, 0.014, 0.045, door, { at: put(0, g.y + 0.14 + i * 0.105), rot: [38, rot[1], 0], bevel: 0 });
    m.ball(0.02, brass, { at: put(-s * (dw / 2 - 0.035), g.y + 0.95, 0.035) });
  }
  for (const k of [-1, 1]) slab(m, 0.1, g.h + 0.1, 0.035, trimOf(p), [k * (g.w / 2 + 0.05), g.y, D]);
  slab(m, g.w + 0.2, 0.11, 0.04, trimOf(p), [0, g.y + g.h, D]);
});

/** Speaking tube, wall telephone and the list of numbers nobody needs now */
export const cabinPhone: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  room(m, w, h, p, [], { rail: false });
  const x = -w * 0.2;
  slab(m, 0.34, 0.56, 0.05, M.wood(0x5a3a22, { rough: 0.4 }), [x, 1.26, D], { bevel: 0.02 });
  slab(m, 0.24, 0.3, 0.12, M.gloss(0x1c1a1a, { rough: 0.3 }), [x, 1.36, D + 0.05], { bevel: 0.035 });
  m.lathe([[0, 0], [0.075, 0], [0.08, 0.012], [0.03, 0.02], [0, 0.02]], brass, { at: [x, 1.5, D + 0.17], rot: [90, 0, 0], sides: 18 });
  for (let i = 0; i < 9; i++) studs(m, [[x + Math.cos(i * 0.6 + 0.6) * 0.055, 1.5 + Math.sin(i * 0.6 + 0.6) * 0.055, D + 0.186]], 0.009, M.rubber(0x101010), 5);
  m.tube([[x - 0.2, 1.72, D + 0.1], [x - 0.23, 1.6, D + 0.1], [x - 0.2, 1.48, D + 0.1]], 0.02, M.gloss(0x1c1a1a), { sides: 8 });
  for (const y of [1.72, 1.48]) m.lathe([[0, 0], [0.036, 0], [0.03, 0.03], [0, 0.034]], M.gloss(0x1c1a1a), { at: [x - 0.2, y, D + 0.1], rot: [0, 0, y > 1.6 ? -90 : -90], sides: 12 });
  m.tube([[x - 0.2, 1.47, D + 0.1], [x - 0.24, 1.2, D + 0.09], [x - 0.06, 1.12, D + 0.09], [x, 1.35, D + 0.06]], 0.006, M.rubber(0x101010), { sides: 5 });
  const nw = 0.62;
  slab(m, nw + 0.06, nw * 0.72 + 0.06, 0.02, M.wood(0x4e3320), [w * 0.18, 1.42, D]);
  m.print(notices[v % 3], nw, nw * 0.72, { at: [w * 0.18, 1.45 + nw * 0.36, D + 0.022] });
  // Seat that folds down
  slab(m, 0.46, 0.05, 0.36, dadoOf(p), [x, 0.46, D + 0.02], { bevel: 0.014 });
  for (const k of [-0.18, 0.18]) m.tube([[x + k, 0.2, D + 0.02], [x + k, 0.45, D + 0.32]], 0.011, iron, { sides: 5 });
});

/** Arched niche with a lamp and a thing somebody loved in it: 0 gnome, 1 model ship, 2 vase */
export const cabinNiche: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  const g: Gap = { x: 0, y: 1.25, w: 0.86, h: 1.3, arch: 0.43 };
  room(m, w, h, p, [g], { rail: true });
  archTrim(m, g, 0.1, trimOf(p));
  pane(m, g.w, g.h, M.paint(0x7c6a48, { metal: 0 }), [0, g.y, 0.01]);
  slab(m, g.w + 0.16, 0.06, D + 0.08, dadoOf(p), [0, g.y - 0.06, 0]);
  const z = 0.15;
  if (v % 3 === 0) {
    m.lathe([[0, 0], [0.1, 0], [0.12, 0.05], [0.1, 0.2], [0.05, 0.27]], M.cloth(0x24476e), { at: [0, g.y, z], sides: 14 });
    m.lathe([[0.09, 0.1], [0.1, 0.14], [0.07, 0.24], [0.055, 0.3]], M.cloth(0xb4ac9a), { at: [0, g.y, z + 0.015], sides: 12 });
    m.ball(0.06, M.gloss(0xa87a5c), { at: [0, g.y + 0.31, z] });
    m.ball(0.018, M.gloss(0xa86a52), { at: [0, g.y + 0.3, z + 0.06] });
    m.lathe([[0.072, 0], [0.06, 0.05], [0.02, 0.17], [0, 0.22]], M.cloth(0x8a2a1e), { at: [0, g.y + 0.33, z], rot: [-6, 0, 5], sides: 12 });
  } else if (v % 3 === 1) {
    m.lathe([[0, 0], [0.05, 0.05], [0.07, 0.2], [0.065, 0.4], [0.03, 0.56], [0, 0.6]], M.paint(0x8a9296, { wear: 0.3 }), { at: [-0.3, g.y + 0.2, z], rot: [0, 0, -90], sides: 16 });
    for (const k of [0.1, 0.24, 0.38]) m.lathe([[0.07, 0], [0.08, 0.01], [0.08, 0.03], [0.07, 0.04]], brass, { at: [-0.3 + k, g.y + 0.2, z], rot: [0, 0, -90], sides: 16 });
    m.plate([[0, 0], [0.12, 0], [0.05, 0.1]], 0.012, M.paint(0x7c2c20), { at: [-0.29, g.y + 0.25, z] });
    for (const k of [-0.12, 0.12]) m.tube([[k, g.y, z], [k, g.y + 0.15, z]], 0.008, brass, { sides: 5 });
    slab(m, 0.4, 0.025, 0.12, M.wood(0x4a2e1a), [0, g.y, z - 0.06]);
  } else {
    m.lathe([[0, 0], [0.06, 0], [0.1, 0.12], [0.075, 0.26], [0.04, 0.32], [0.055, 0.36], [0.045, 0.36], [0, 0.3]], M.ceramic(0x35596a), { at: [0, g.y, z], sides: 18 });
    bush(m, 0.42, 0.5, 0.2, [0, g.y + 0.32, z + 0.02], 20, 0x59703c, 0xa84a5a);
  }
  m.lathe([[0, 0], [0.05, 0], [0.055, 0.02], [0.03, 0.035]], M.glow(0xffd09a, 2.4), { at: [0, g.y + g.h - 0.05, z], rot: [180, 0, 0], sides: 12 });
  m.light([0, g.y + 0.9, D + 0.25], WARM, 0.9, 4);
});

/** Hatch of the dumb waiter from Lou's kitchen, with a slate */
export const cabinHatch: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  const g: Gap = { x: -w * 0.12, y: 1.18, w: 0.8, h: 0.85 };
  room(m, w, h, p, [g], { rail: false });
  const steel = M.steel(0x8f9492, { wear: 0.4 });
  pane(m, g.w, g.h, M.steel(0x4a4e4e), [g.x, g.y, 0.01]);
  slab(m, g.w, 0.42, 0.03, steel, [g.x, g.y + 0.45, D - 0.09]);
  slab(m, 0.3, 0.03, 0.04, steel, [g.x, g.y + 0.5, D - 0.06], { bevel: 0.008 });
  for (const k of [-1, 1]) slab(m, 0.09, g.h + 0.1, 0.03, steel, [g.x + k * (g.w / 2 + 0.04), g.y - 0.05, D]);
  slab(m, g.w + 0.17, 0.08, 0.03, steel, [g.x, g.y + g.h, D]);
  slab(m, g.w + 0.3, 0.04, 0.3, steel, [g.x, g.y - 0.05, 0.02], { bevel: 0.01 });
  m.lathe([[0, 0], [0.09, 0], [0.13, 0.02], [0.125, 0.025], [0, 0.01]], M.ceramic(0xa8a290), { at: [g.x - 0.1, g.y - 0.01, 0.16], sides: 18 });
  m.lathe([[0.125, 0], [0.11, 0.07], [0.04, 0.12], [0.012, 0.13], [0.02, 0.15], [0, 0.16]], steel, { at: [g.x - 0.1, g.y + 0.005, 0.16], sides: 18 });
  slab(m, 0.34, 0.44, 0.02, M.wood(0x5a3a22), [w * 0.3, 1.36, D]);
  m.print(menu, 0.29, 0.38, { at: [w * 0.3, 1.58, D + 0.022] });
  slab(m, g.w * 0.7, 0.014, 0.02, M.glow(0xffd6a0, 1.6), [g.x, g.y + 0.42, D - 0.1], { bevel: 0 });
  m.light([g.x, g.y + 0.3, D + 0.3], WARM, 0.5, 3);
  void v;
});

/** Bench under a row of small high windows, with cushions of two different opinions */
export const cabinBench: Wall = prop((m, w: number, h: number, p: CabinPaint, v: number) => {
  const gw = Math.min(0.5, (w - 1) / 3);
  const gs = [-1, 0, 1].map((k): Gap => ({ x: k * (gw + 0.18), y: 1.62, w: gw, h: 0.8, arch: 0.12 }));
  room(m, w, h, p, gs);
  gs.forEach((g, i) => sash(m, g, { kind: 'boards', wall: p.paper, trim: p.trim, door: p.door, foot: p.dado, cloth: p.cloth }, { room: (v + i) % 4 === 0 ? -1 : v, cols: 1, rows: 1, drape: 2, head: 'arch', light: i === 1 ? 0.8 : 0 }));
  const bw = Math.min(1.7, w - 0.7);
  const wood = M.wood(0x6e4a2a, { wear: 0.7 });
  m.box(bw, 0.05, 0.38, wood, { at: [0, 0.43, D + 0.2], bevel: 0.012 });
  for (const k of [-1, 1]) m.box(0.06, 0.43, 0.34, wood, { at: [k * (bw / 2 - 0.12), 0, D + 0.19], bevel: 0.01 });
  m.box(bw - 0.3, 0.08, 0.03, wood, { at: [0, 0.3, D + 0.2] });
  for (const [k, c, r] of [[-0.3, p.cloth, 8], [0.12, 0x2f5480, -10]] as Array<[number, number, number]>) m.box(0.4, 0.12, 0.36, M.cloth(c), { at: [k * bw, 0.48, D + 0.2], rot: [0, r, 0], bevel: 0.055 });
  m.box(0.36, 0.34, 0.12, M.cloth(0x8a7a50), { at: [bw * 0.36, 0.48, D + 0.1], rot: [-14, 0, 6], bevel: 0.05 });
});

const CABIN_WALLS = [
  { it: cabinPictures, weight: 1.4 },
  { it: cabinCoats, weight: 1.1, when: (b: Bay) => b.w > 2.4 },
  { it: cabinWindow, weight: 1.5 },
  { it: cabinShelves, weight: 0.9, when: (b: Bay) => b.w > 2.4 },
  { it: cabinRadiator, weight: 0.9 },
  { it: cabinCupboard, weight: 0.8 },
  { it: cabinPhone, weight: 0.6 },
  { it: cabinNiche, weight: 0.8 },
  { it: cabinHatch, weight: 0.5 },
  { it: cabinBench, weight: 0.8, when: (b: Bay) => b.w > 2.6 },
];

// ================================================================== joints, bands, lamps

/** Pilaster between two bays of a corridor: base, shaft with a sunk panel, capital */
export const cabinPost = prop((m, h: number, p: CabinPaint) => {
  const t = trimOf(p);
  const dado = dadoOf(p);
  slab(m, 0.3, h, D + 0.05, t, [0, 0, 0], { bevel: 0.012 });
  slab(m, 0.36, DADO, D + 0.075, dado, [0, 0, 0], { bevel: 0.014 });
  moulding(m, 0.4, PROFILE.skirting(0.22, 0.04), dado, [0, 0, D + 0.075], { caps: true });
  if (h > 2.4) fielded(m, 0.18, h - DADO - 0.42, t, [0, DADO + 0.15, D + 0.05], { rim: 0.03, rise: -0.012 });
  moulding(m, 0.4, PROFILE.cornice(0.2, 0.09), t, [0, h - 0.2, D + 0.05], { caps: true });
});

/** Brass bracket lamp with one or two glass tulips; its plate is centred on y = 0 */
export const tulipLamp = prop((m, arms: number, state: LampState) => {
  m.lathe([[0, 0], [0.055, 0], [0.06, 0.012], [0.03, 0.03], [0, 0.034]], brass, { rot: [90, 0, 0], sides: 16 });
  const xs = arms === 2 ? [-0.12, 0.12] : [0];
  for (const x of xs) {
    m.tube([[0, 0, 0.02], [x * 0.5, -0.05, 0.08], [x, -0.04, 0.14], [x, 0.03, 0.15]], 0.009, brass, { sides: 6, segments: 9 });
    m.lathe([[0.02, 0], [0.028, 0.01], [0.026, 0.03]], brass, { at: [x, 0.02, 0.15], sides: 10 });
    m.lathe([[0.02, 0], [0.05, 0.03], [0.062, 0.08], [0.058, 0.12], [0.075, 0.145]], state === 'dark' ? M.gloss(0xa09478) : M.glow(0xffc88c, 1.5, state === 'faulty' ? 'faulty' : 'steady'), { at: [x, 0.045, 0.15], sides: 12 });
  }
  if (state !== 'dark') m.light([0, 0.1, 0.42], 0xffb878, state === 'faulty' ? 0.9 : arms === 2 ? 1.6 : 1.25, 6);
});

/** Coving between wall and ceiling with a pipe on it that was there first */
export const coving = prop((m, w: number, h: number, p: CabinPaint) => {
  const t = trimOf(p);
  slab(m, w, h, D, t, [0, 0, 0], { bevel: 0 });
  moulding(m, w, PROFILE.rail(0.1, 0.05), t, [0, 0.02, D]);
  if (h > 0.7) {
    const n = Math.max(1, Math.round(w / 0.8));
    for (let i = 0; i < n; i++) fielded(m, w / n - 0.14, h - 0.55, t, [-w / 2 + ((i + 0.5) * w) / n, 0.18, D], { rim: 0.05, rise: 0.02 });
  }
  moulding(m, w, PROFILE.cornice(Math.min(0.34, h * 0.45), Math.min(0.34, h * 0.45)), t, [0, h - Math.min(0.34, h * 0.45), D]);
});

export interface CabinOptions {
  where?: (bay: WallBay) => boolean;
  paints?: CabinPaint[];
  /** Share of the stretches with a gallery along the upper floor, where the wall is higher than 7.5 m */
  galleries?: number;
  /** Bays between two lamps */
  lamps?: [number, number];
  /** Bays between two doors, at least and at most */
  doors?: [number, number];
}

/** Corridors of the crew quarters: cabin doors on two floors between papered walls */
export function* cabinWalls(stage: Stage, opts: CabinOptions = {}): Steps {
  const rnd = stage.rnd;
  const paints = opts.paints ?? CABINS;
  const walls = dealer(rnd, CABIN_WALLS, 5);
  const door = nowAndThen(rnd, ...(opts.doors ?? [2, 4]));
  const lampNow = nowAndThen(rnd, ...(opts.lamps ?? [2, 4]));
  let who = Math.floor(rnd() * 12);
  let last = -1;

  for (const line of survey(stage, { where: opts.where })) {
    // One paper runs for five to nine bays, or up to a corner
    const look: CabinPaint[] = [];
    const deck: boolean[] = [];
    let left = 0;
    let up = false;
    for (const b of line.bays) {
      if (left-- <= 0 || b.right.kind === 'outer') {
        left = 5 + Math.floor(rnd() * 5);
        let k = Math.floor(rnd() * paints.length);
        if (k === last) k = (k + 1) % paints.length;
        last = k;
        up = rnd() < (opts.galleries ?? 0.45);
      }
      look.push(paints[last]);
      deck.push(up);
    }
    const raise = (b: Bay, i: number): void => {
      const p = look[i];
      const skin = paperOf(p);
      if (b.h < 3) {
        for (const r of around(b, 0, b.h)) fill(b, (w, q) => lowWall(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
        return;
      }
      if (b.harm === 2) {
        wreck(b, rnd, Math.min(b.h, 8.4), { skin, trim: trimOf(p), depth: D });
        return;
      }
      const two = b.h > 7.5;
      const top = two ? GROUND : Math.min(GROUND, b.h - 0.35);
      const storey = (y0: number, y1: number, plain: boolean): void => {
        if (isClear(b, y0, y1) && b.w > 1.9 && !plain && y1 - y0 > 2.6) {
          if (door()) {
            const v = who++ % 12;
            fill(b, (w, q) => cabinDoor(w, q, p, v), y0, y1);
          } else {
            const make = walls(b);
            const v = Math.floor(rnd() * 6);
            if (make) fill(b, (w, q) => make(w, q, p, v), y0, y1);
          }
        } else for (const r of around(b, y0, y1)) fill(b, (w, q) => (r.y0 <= y0 + 0.05 && q > 1.3 ? cabinPlain(w, q, p) : papered(w, q, p)), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
      };
      storey(0, top, Math.abs(b.slope) > 0.3 || !b.footed);
      if (b.harm === 1) scar(b, rnd, top, D, skin);
      let y = top;
      if (two) {
        for (const r of around(b, top, UPPER)) fill(b, (w, q) => coving(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });
        const y1 = Math.min(UPPER + STOREY, b.h - 0.35);
        storey(UPPER, y1, false);
        y = y1;
        const flatRun = b.right.kind === 'flat' && Math.abs(b.right.bend) < 4 && b.left.kind === 'flat' && Math.abs(b.left.bend) < 4;
        if (deck[i] && flatRun && isClear(b, 3.9, 6.2) && b.harm === 0) {
          fill(b, (w) => gallery(w, i % 5), UPPER, UPPER + 1);
          if (i % 2) b.spot.put(underLamp(lampState(rnd)), 0, D + 0.5, 0, { y: UPPER - 0.2, solid: false });
        }
      }
      const end = Math.min(b.h, y + 1.4);
      for (const r of around(b, y, b.h - end < 0.8 ? b.h : end)) fill(b, (w, q) => coving(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
      if (b.h - end >= 0.8) {
        for (const r of around(b, end, b.h, 0.5)) fill(b, (w, q) => shipAbove(w, q, 0x2e3438, 1 + Math.floor(rnd() * 5)), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 1 });
        if (b.h - end > 1.2 && isClear(b, end, end + 0.9)) fill(b, (w) => cableRun(w, 1 + Math.floor(rnd() * 5)), end + 0.2, end + 0.7, { step: 0.5 });
      }
    };
    for (const [i, b] of line.bays.entries()) yield raise(b, i);
    line.joints.forEach((j) => post(j, look, line.bays));
  }

  function post(j: Joint, look: CabinPaint[], bays: Bay[]): void {
    if (j.harm === 2) return;
    const at = Math.max(0, bays.indexOf((j.bays[0] ?? j.bays[1])!));
    const p = look[at];
    if (j.h < 3) {
      j.spot.put(lisenePost(snap(j.h, 0.1), p), 0, 0, 0, { solid: false });
      return;
    }
    const two = j.h > 7.5;
    const top = two ? GROUND : Math.min(GROUND, j.h - 0.35);
    const clear = j.bays.every((b) => !b || isClear(b, 0, top));
    const low = !cutThrough(j, 0, top);
    const high = two && !cutThrough(j, UPPER, UPPER + STOREY);
    const inner = j.kind === 'inner';
    // Every second flat joint is left bare unless the wall bends there
    if (j.kind !== 'flat' || Math.abs(j.bend) > 2 || at % 2 === 0 || !clear) {
      if (low) j.spot.put(cabinPost(snap(top, 0.1), p), 0, inner ? 0.1 : 0, 0, { solid: false });
      if (high) j.spot.put(cabinPost(snap(Math.min(STOREY, j.h - UPPER - 0.35), 0.1), p), 0, inner ? 0.1 : 0, 0, { y: UPPER, solid: false });
      if (j.kind === 'outer') j.spot.put(drainPipe(snap(top, 0.1), p.trim), 0, D + 0.12, 0, { solid: false });
      if (low && j.footed && !inner && lampNow()) j.spot.put(tulipLamp(1 + (at % 2), lampState(rnd, j.harm ? 0.5 : 0.12)), 0, D + 0.052, 0, { y: 2.05, solid: false });
      if (high && !inner && lampNow()) j.spot.put(tulipLamp(1, lampState(rnd, 0.3)), 0, D + 0.052, 0, { y: UPPER + 1.9, solid: false });
    }
  }
}

/** Papered wall and dado, nothing on it */
export const cabinPlain = prop((m, w: number, h: number, p: CabinPaint) => room(m, w, h, p, [], { rail: true }));
/** Paper only, for the space over and beside openings */
export const papered = prop((m, w: number, h: number, p: CabinPaint) => {
  front(m, w, h, D, [], paperOf(p));
  cover(m, wallpaper[p.pattern], [1.2, 1.2], [{ x0: -w / 2, x1: w / 2, y0: 0, y1: h }], D);
});
/** Panelled balustrade wall under 3 m */
export const lowWall = prop((m, w: number, h: number, p: CabinPaint) => {
  slab(m, w, h - 0.06, 0.14, dadoOf(p), [0, 0, 0], { bevel: 0.008 });
  const n = Math.max(1, Math.round(w / 0.7));
  if (h > 0.7) for (let i = 0; i < n; i++) fielded(m, w / n - 0.14, h - 0.55, dadoOf(p), [-w / 2 + ((i + 0.5) * w) / n, 0.28, 0.14], { rim: 0.045, rise: 0.02 });
  moulding(m, w, PROFILE.skirting(0.18, 0.05), dadoOf(p), [0, 0, 0.14]);
  moulding(m, w, PROFILE.rail(0.13, 0.12), M.wood(0x5a3a22, { wear: 0.8 }), [0, h - 0.13, 0.12]);
});
const lisenePost = prop((m, h: number, p: CabinPaint) => {
  slab(m, 0.24, h, 0.2, dadoOf(p), [0, 0, 0], { bevel: 0.014 });
});

export const samples = (): Samples => {
  const [a, b, c, d] = CABINS;
  const G = GROUND;
  return {
    ...Object.fromEntries(['Strand', 'Vel', 'Marchetti', 'Noor', 'Halloran', 'Bertrand', 'Rourke', 'Winters', 'Brandt', 'Kovac', 'Pim', 'Crane'].map((n, i) => [`door ${n}`, cabinDoor(3.2, 3.2, CABINS[i % 4], i)])),
    pictures: cabinPictures(3.2, G, a, 0),
    coats: cabinCoats(3.2, G, b, 0),
    window: cabinWindow(3.2, G, c, 0),
    shelves: cabinShelves(3.2, G, d, 0),
    radiator: cabinRadiator(3.2, G, a, 1),
    cupboard: cabinCupboard(3.2, G, b, 0),
    phone: cabinPhone(3.2, G, c, 0),
    'niche gnome': cabinNiche(3.2, G, d, 0),
    'niche ship': cabinNiche(3.2, G, a, 1),
    hatch: cabinHatch(3.2, G, b, 0),
    bench: cabinBench(3.2, G, c, 1),
    post: cabinPost(G, a),
    'tulip lamp': { width: 0.5, build: (s) => s.put(tulipLamp(2, 'steady'), 0, 0, 0, { y: 1.4 }) },
  };
};
