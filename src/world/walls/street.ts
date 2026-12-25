import { M, type Matter, TINT } from '../stage/matter';
import { type Model, type V3, prop } from '../stage/model';
import type { Stage, WallBay } from '../stage/stage';
import type { Steps } from '../steps';
import type { Samples } from '../props/library';
import {
  type Bay, type Joint, type LampState, PROFILE, type Rect, archHole, around, bars, bulb, bush, cableRun, cover, cutThrough, dealer, fielded, fill, front, isClear, joints, lampState, leaves, louvre, lying, minus, moulding, nowAndThen, pane,
  rectHole, rowOf, scar, shipAbove, slab, snap, spread, streaks, studs, survey, tiles, valve, wallPipe, wreck,
} from './kit';
import {
  RESIDENTS, SHOP_COUNT, VIEW_COUNT, boxLabels, chalkRobot, ghostSign, houseNo, mural, namePlate, notices, picture, shopSign, shopView, smallSign, view,
} from './streetPrints';

/**
 * Street: the inside of a ship made into a street by people who were homesick. House fronts two to four bays wide,
 * each with its own paint, doors, lit windows, shop, gallery and roof edge; the bare ship shows above the roofs.
 * `cabinWalls` in `streetCabins.ts` is the quieter indoor version for corridors.
 */

/** Paint of one house. `kind` is what its front is made of. */
export interface HousePaint {
  kind: 'brick' | 'boards' | 'steel';
  wall: number;
  trim: number;
  door: number;
  foot: number;
  cloth: number;
}

export const HOUSES: HousePaint[] = [
  { kind: 'boards', wall: 0x8a744a, trim: 0xa79e86, door: 0x5e261d, foot: 0x4f382f, cloth: 0x74352c },
  { kind: 'brick', wall: 0x683f32, trim: 0xa0967c, door: 0x263f38, foot: 0x34322f, cloth: 0xa0946f },
  { kind: 'steel', wall: 0x46585f, trim: 0x9a9686, door: 0x8f6a26, foot: 0x2e3234, cloth: 0x967537 },
  { kind: 'boards', wall: 0x59674f, trim: 0xa5a08a, door: 0x6e3b26, foot: 0x463a32, cloth: 0xaea288 },
  { kind: 'brick', wall: 0x786959, trim: 0x4c312a, door: 0x24374c, foot: 0x40362f, cloth: 0x435766 },
  { kind: 'steel', wall: 0x74524b, trim: 0xa69c82, door: 0x263748, foot: 0x35302e, cloth: 0xa89a78 },
];

export const WARM = 0xffbe78;
/** How far a house front stands before the ship's wall */
export const D = 0.26;
/** Top of the ground floor and floor of the next */
export const GROUND = 4.35;
export const UPPER = 4.7;
export const STOREY = 3.15;

const BRICK = joints('brick', 10, 16, { px: [600, 320], width: 3, tone: 0.1 });
const BOARDS = joints('boards', 10, 1, { px: [400, 256], shift: 0, width: 3, tone: 0.1, chips: 0, upright: true });
const PLATES = joints('plates', 2, 2, { px: [320, 320], shift: 0, width: 2.4, tone: 0.07, chips: 0 });
const GLAZED = joints('glazed', 8, 12, { px: [512, 384], width: 2.4, tone: 0.1, mortar: 'rgba(196,186,160,0.7)' });
const SKIN = { brick: { ref: BRICK, size: [2.4, 1.28] }, boards: { ref: BOARDS, size: [1.5, 2.4] }, steel: { ref: PLATES, size: [2.1, 2.1] } } as const;

const wallOf = (p: HousePaint): Matter => (p.kind === 'brick' ? M.stone(p.wall, { rough: 0.82 }) : p.kind === 'boards' ? M.paint(p.wall, { metal: 0, rough: 0.66, wear: 0.42 }) : M.paint(p.wall, { wear: 0.55 }));
export const trimOf = (p: HousePaint): Matter => M.paint(p.trim, { metal: 0.05, rough: 0.58, wear: 0.4 });
const footOf = (p: HousePaint): Matter => M.stone(p.foot, { wear: 0.8 });
/** Window glass: mostly reflections, a little soot */
export const GLASS = M.glass(0x2c3538, 0.14);
export const iron = M.paint(0x23282b, { wear: 0.55 });
export const brass = M.polished(0xb38a42, { rough: 0.3 });

// ================================================================== the plain front

export interface Gap {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Rise of a round top */
  arch?: number;
}

/** Front of a house with its covering, a brick plinth and holes for doors and windows */
function face(m: Model, w: number, h: number, p: HousePaint, gaps: Gap[], opts: { foot?: number; d?: number; bare?: Rect[] } = {}): void {
  const d = opts.d ?? D;
  const foot = opts.foot ?? 0.55;
  const cut = gaps.map((g): Rect => ({ x0: g.x - g.w / 2, x1: g.x + g.w / 2, y0: g.y, y1: g.y + g.h }));
  front(m, w, h, d, gaps.map((g) => (g.arch ? archHole(g.x, g.y, g.w, g.h, g.arch) : rectHole(g.x, g.y, g.w, g.h))), wallOf(p));
  const all: Rect = { x0: -w / 2, x1: w / 2, y0: foot, y1: h };
  cover(m, SKIN[p.kind].ref, [...SKIN[p.kind].size], minus(all, [...cut, ...(opts.bare ?? [])]), d);
  if (p.kind === 'steel') {
    for (const x of spread(-w / 2 + 0.1, w / 2 - 0.1, 2)) studs(m, rowOf([x, foot + 0.2, d], [x, h - 0.2, d], Math.max(2, Math.round(h / 0.42))).filter(([a, b]) => !cut.some((c) => a > c.x0 - 0.03 && a < c.x1 + 0.03 && b > c.y0 - 0.03 && b < c.y1 + 0.03)), 0.014, wallOf(p), 5);
  }
  if (foot > 0) {
    for (const r of minus({ x0: -w / 2, x1: w / 2, y0: 0, y1: foot }, cut)) {
      const x = (r.x0 + r.x1) / 2;
      slab(m, r.x1 - r.x0, r.y1 - r.y0, 0.05, footOf(p), [x, r.y0, d], { bevel: 0.01 });
      cover(m, BRICK, [2.4, 1.28], [r], d + 0.05);
      if (r.y1 > foot - 0.01) moulding(m, r.x1 - r.x0, PROFILE.sill(0.07, 0.085), trimOf(p), [x, foot, d]);
    }
  }
}

/** Front without anything in it, for odd corners and beside openings */
export const plainFront = prop((m, w: number, h: number, p: HousePaint, foot: number = 0) => face(m, w, h, p, [], { foot: Math.min(foot, h * 0.6) }));

// ================================================================== parts of a house

/** Curtain that hangs from `y + h`, gathered; lit from behind when `glow` is on */
export function curtain(m: Model, x: number, y: number, w: number, h: number, z: number, color: number, glow: number, seed: number): void {
  const f = Math.max(2, Math.round(w / 0.09));
  m.surface(Math.min(12, f * 2), 2, (u, v) => [x + (u - 0.5) * w * (0.86 + 0.14 * v), y + v * h, z + Math.sin(u * f * 3.14 * 2 + seed) * 0.014 * (1.3 - v * 0.5)], M.cloth(color, { glow, wear: 0.3 }));
}

interface SashLook {
  /** Which room is behind it; negative = nobody home, dark */
  room: number;
  /** 0 none, 1 drawn aside, 2 half curtain across the lower part, 3 closed, 4 roller blind */
  drape?: number;
  cols?: number;
  rows?: number;
  head?: 'lintel' | 'arch' | 'none';
  /** Gives light into the hall */
  light?: number;
  arch?: number;
}

/** Wooden sash window in a hole of the front: frame, bars, glass, curtains, the room behind it, sill and lintel */
export function sash(m: Model, g: Gap, p: HousePaint, look: SashLook): void {
  const { x, y, w, h } = g;
  const lit = look.room >= 0;
  const trim = trimOf(p);
  const glow = lit ? 0.72 : 0;
  if (lit) m.print(view[look.room % VIEW_COUNT], w, h, { at: [x, y + h / 2, 0.012], glow, glowMode: 'steady' });
  else pane(m, w, h, M.gloss(0x10161a, { rough: 0.12 }), [x, y, 0.012]);
  const c = lit ? 0.3 : 0;
  const drape = look.drape ?? 1;
  if (drape === 1) for (const s of [-1, 1]) curtain(m, x + s * (w / 2 - w * 0.14), y, w * 0.28, h, 0.05, p.cloth, c, s + look.room);
  if (drape === 2) curtain(m, x, y, w, h * 0.42, 0.05, 0xc9c2ae, c, look.room);
  if (drape === 3) curtain(m, x, y, w, h, 0.05, p.cloth, c * 0.9, look.room);
  if (drape === 4) {
    slab(m, w - 0.06, h * 0.46, 0.012, M.cloth(0xb9a878, { glow: c }), [x, y + h * 0.54, 0.05], { bevel: 0 });
    m.tube([[x, y + h * 0.54, 0.065], [x, y + h * 0.4, 0.065]], 0.004, M.cloth(0xb9a878), { sides: 4 });
  }
  const zf = 0.085;
  const t = 0.055;
  slab(m, w, t, 0.045, trim, [x, y, zf]);
  if (!g.arch) slab(m, w, t, 0.045, trim, [x, y + h - t, zf]);
  for (const s of [-1, 1]) slab(m, t, h - t * 2, 0.045, trim, [x + s * (w / 2 - t / 2), y + t, zf]);
  const cols = look.cols ?? 2;
  const rows = look.rows ?? 2;
  for (let i = 1; i < cols; i++) slab(m, 0.028, h - t * 2, 0.03, trim, [x - w / 2 + (i * w) / cols, y + t, zf], { bevel: 0.006 });
  for (let i = 1; i < rows; i++) slab(m, w - t * 2, i === Math.floor(rows / 2) ? 0.05 : 0.028, i === Math.floor(rows / 2) ? 0.045 : 0.03, trim, [x, y + (i * h) / rows - 0.02, zf], { bevel: 0.006 });
  pane(m, w, h, GLASS, [x, y, zf + 0.012]);
  // Sill, and something to carry the wall above
  const d = g.y < 0.01 ? 0 : D;
  if (d > 0) moulding(m, w + 0.16, PROFILE.sill(0.075, 0.12), trim, [x, y - 0.075, D], { caps: true });
  const head = look.head ?? 'lintel';
  if (head === 'lintel') {
    slab(m, w + 0.22, 0.17, 0.035, trim, [x, y + h, D]);
    moulding(m, w + 0.28, PROFILE.cornice(0.07, 0.08), trim, [x, y + h + 0.17, D], { caps: true });
  }
  if (head === 'arch' && g.arch) archTrim(m, g, 0.12, trim);
  if (lit && (look.light ?? 1) > 0) m.light([x, y + h * 0.5, D + 0.45], WARM, 0.6 * (look.light ?? 1), 4.5);
}

/** Moulded band round an arched opening, with a keystone */
export function archTrim(m: Model, g: Gap, band: number, mat: Matter, z = D): void {
  const rise = g.arch!;
  const inner = archHole(g.x, g.y, g.w, g.h, rise).slice(2);
  const outer = archHole(g.x, g.y, g.w + band * 2, g.h + band, rise + band * (rise >= g.w / 2 - 0.001 ? 1 : 0.8)).slice(2);
  m.plate([...outer, ...inner.reverse()], 0.04, mat, { at: [0, 0, z], bevel: 0.008 });
  m.plate([[g.x - 0.06, g.y + g.h - 0.03], [g.x + 0.06, g.y + g.h - 0.03], [g.x + 0.09, g.y + g.h + band + 0.07], [g.x - 0.09, g.y + g.h + band + 0.07]], 0.065, mat, { at: [0, 0, z] });
}

/** Louvred shutters, open against the wall on both sides of a window, or closed over it. `lean` makes one hang askew. */
function shutters(m: Model, g: Gap, color: number, opts: { closed?: boolean; lean?: number } = {}): void {
  const mat = M.paint(color, { metal: 0, wear: 0.6 });
  const w = g.w / 2;
  for (const s of [-1, 1]) {
    const x = opts.closed ? g.x + (s * w) / 2 : g.x + s * (g.w / 2 + w / 2 + 0.03);
    const z = opts.closed ? D - 0.05 : D + 0.01;
    const roll = s > 0 ? (opts.lean ?? 0) : 0;
    const n = 9;
    slab(m, w - 0.02, g.h, 0.018, mat, [x, g.y, z], { bevel: 0, rot: [0, 0, roll] });
    for (const e of [-1, 1]) slab(m, 0.05, g.h, 0.036, mat, [x + e * (w / 2 - 0.035), g.y, z], { bevel: 0.006, rot: [0, 0, roll] });
    for (let i = 0; i < n; i++) moulding(m, w - 0.12, [[0.018, 0], [0.036, 0.006], [0.02, 0.055]], mat, [x, g.y + 0.07 + (i * (g.h - 0.14)) / n, z]);
    if (!opts.closed) slab(m, 0.03, 0.09, 0.05, iron, [g.x + s * (g.w / 2 + w - 0.02), g.y + 0.1, z], { bevel: 0.004 });
  }
}

/** Planter box under a window with something growing in it. `dead` = nobody told it to stop. */
function flowerBox(m: Model, x: number, y: number, w: number, color: number, flower: number, z = D): void {
  const wood = M.wood(color, { wear: 0.6 });
  slab(m, w, 0.17, 0.2, wood, [x, y, z], { bevel: 0.012 });
  for (const s of [-1, 1]) slab(m, 0.03, 0.12, 0.16, iron, [x + s * w * 0.36, y - 0.1, z], { bevel: 0.004 });
  bush(m, w - 0.06, 0.24, 0.2, [x, y + 0.15, z + 0.12], Math.round(w * 34), 0x4a6a34, flower);
}

/** Panelled front door with frame, fanlight, knob, letter slot and plate. Stands on y = 0 in a hole of the front. */
function frontDoor(m: Model, g: Gap, p: HousePaint, who: number, style: number): void {
  const { x, w } = g;
  const h = 2.18;
  const door = M.paint(p.door, { metal: 0, rough: 0.42, wear: 0.4 });
  const trim = trimOf(p);
  const j = 0.07;
  for (const s of [-1, 1]) slab(m, j, g.h - (g.arch ?? 0), 0.16, trim, [x + s * (w / 2 - j / 2), 0, 0.02]);
  slab(m, w, 0.09, 0.17, trim, [x, h, 0.02]);
  const lw = w - j * 2;
  slab(m, lw, h, 0.055, door, [x, 0.005, 0.045], { bevel: 0.008 });
  const z = 0.1;
  const dark = M.paint(p.door, { metal: 0, rough: 0.5, wear: 0.55 });
  if (style % 3 === 0) {
    for (const s of [-1, 1]) for (const [y, ph] of [[0.2, 0.62], [1.18, 0.8]]) fielded(m, lw * 0.36, ph, dark, [x + s * lw * 0.225, y, z], { rim: 0.035, rise: 0.016 });
    slab(m, lw * 0.8, 0.12, 0.012, dark, [x, 0.94, z]);
  } else if (style % 3 === 1) {
    // Upper half glazed
    pane(m, lw * 0.68, 0.84, M.glow(WARM, 0.75), [x, 1.14, z + 0.002]);
    curtain(m, x, 1.14, lw * 0.68, 0.84, z + 0.012, 0xcabf9f, 0.3, who);
    for (const s of [-1, 1]) slab(m, 0.05, 0.94, 0.03, dark, [x + s * lw * 0.36, 1.09, z], { bevel: 0.006 });
    for (const y of [1.09, 1.98]) slab(m, lw * 0.77, 0.05, 0.03, dark, [x, y, z], { bevel: 0.006 });
    slab(m, 0.03, 0.86, 0.022, dark, [x, 1.13, z + 0.012], { bevel: 0.004 });
    fielded(m, lw * 0.74, 0.66, dark, [x, 0.22, z], { rim: 0.05, rise: 0.018 });
  } else {
    for (let i = 0; i < 5; i++) slab(m, lw / 5 - 0.012, h - 0.06, 0.02, dark, [x - lw / 2 + ((i + 0.5) * lw) / 5, 0.03, z - 0.005], { bevel: 0.006 });
    for (const y of [0.3, 1.8]) slab(m, lw * 0.7, 0.07, 0.03, iron, [x - lw * 0.13, y, z], { bevel: 0.006 });
    m.lathe([[0, 0], [0.13, 0], [0.13, 0.03], [0.1, 0.045], [0, 0.045]], brass, { at: [x, 1.62, z], rot: [90, 0, 0], sides: 16 });
    m.lathe([[0, 0], [0.095, 0]], M.glass(0x8ab0b4, 0.6), { at: [x, 1.62, z + 0.047], rot: [90, 0, 0], sides: 14 });
  }
  m.ball(0.034, brass, { at: [x + lw * 0.4, 1.03, z + 0.055], sides: 10 });
  m.cyl(0.022, 0.05, brass, { at: [x + lw * 0.4, 1.03, z], rot: [90, 0, 0] });
  slab(m, 0.26, 0.06, 0.012, brass, [x - lw * 0.06, 0.985, z + (style % 3 === 0 ? 0.012 : 0.016)], { bevel: 0.004 });
  slab(m, lw - 0.06, 0.13, 0.008, brass, [x, 0.03, z], { bevel: 0.003 });
  // Fanlight
  const fy = h + 0.09;
  const fh = g.h - fy;
  if (fh > 0.12) {
    if (g.arch) m.plate(archHole(x, fy, w - j * 2, fh, Math.min(g.arch, fh)), 0.01, M.glow(WARM, 1), { at: [0, 0, 0.04], bevel: 0 });
    else pane(m, w - j * 2, fh, M.glow(WARM, 1), [x, fy, 0.05]);
    if (g.arch) for (const a of [-50, -17, 17, 50]) slab(m, 0.022, fh * 0.97, 0.025, trim, [x, fy, 0.06], { bevel: 0.004, rot: [0, 0, a] });
    else for (const k of [-1, 0, 1]) slab(m, 0.025, fh, 0.03, trim, [x + (k * w) / 4, fy, 0.06], { bevel: 0.004 });
  }
  m.light([x, h + 0.35, D + 0.4], WARM, 0.6, 4);
  if (RESIDENTS[who % RESIDENTS.length]) m.print(namePlate[who % namePlate.length], 0.26, 0.1, { at: [x + w / 2 + 0.26, 1.42, D + 0.012] });
  slab(m, 0.28, 0.12, 0.01, brass, [x + w / 2 + 0.26, 1.36, D], { bevel: 0.003 });
  m.lathe([[0, 0], [0.03, 0], [0.032, 0.012], [0.014, 0.016], [0.012, 0.026], [0, 0.026]], brass, { at: [x + w / 2 + 0.26, 1.24, D], rot: [90, 0, 0], sides: 12 });
  m.print(houseNo[who % houseNo.length], 0.2, 0.2, { at: [x + w / 2 + 0.26, 1.66, D + 0.014] });
}

/** Pent roof over a door: brackets and a row of tiles */
function hood(m: Model, x: number, y: number, w: number, p: HousePaint): void {
  const trim = trimOf(p);
  for (const s of [-1, 1]) m.plate([[0, 0], [0.36, 0.3], [0.36, 0.36], [0, 0.36]], 0.06, trim, { at: [x + s * (w / 2 - 0.1) + 0.03, y, D], rot: [0, -90, 0] });
  const clay = [M.stone(0x6d3a2a), M.stone(0x7a4632), M.stone(0x5c3226)];
  slab(m, w, 0.04, 0.42, trim, [x, y + 0.34, D]);
  m.box(w + 0.04, 0.03, 0.5, clay[0], { at: [x, y + 0.42, D + 0.2], rot: [26, 0, 0], bevel: 0.006 });
  const n = Math.round(w / 0.17);
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) m.box(w / n - 0.008, 0.022, 0.25, clay[(i * 7 + r * 3) % 3], { at: [x - w / 2 + ((i + 0.5) * w) / n, y + 0.51 - r * 0.115, D + 0.09 + r * 0.22], rot: [30, 0, 0], bevel: 0.005 });
}

/** Doorstep of worn stone with a mat; 0.42 m deep, low enough to walk over */
export const doorstep = prop((m, w: number, mat: number) => {
  m.box(w, 0.13, 0.44, M.stone(0x7c7568, { wear: 0.8 }), { at: [0, 0, 0.22], bevel: 0.025 });
  m.box(w * 0.68, 0.018, 0.3, M.cloth([0x6a4a2a, 0x4a3a34, 0x5a5a3a][mat % 3], { wear: 0.9 }), { at: [0, 0.13, 0.24], rot: [0, 2, 0], bevel: 0.004 });
});

/** Enamelled lamp on a swan neck, 0.44 m out; its foot is at y = 0, the shade hangs beside it */
export const swanLamp = prop((m, state: LampState, color: number) => {
  slab(m, 0.12, 0.2, 0.025, iron, [0, -0.1, 0]);
  m.tube([[0, 0, 0.02], [0, 0.03, 0.12], [0, 0.26, 0.2], [0, 0.32, 0.33], [0, 0.22, 0.4], [0, 0.14, 0.4]], 0.014, iron, { segments: 14, sides: 6 });
  m.lathe([[0.17, -0.02], [0.165, -0.005], [0.13, 0.06], [0.05, 0.105], [0.035, 0.16], [0, 0.165]], M.paint(color, { rough: 0.35, wear: 0.5 }), { at: [0, 0.02, 0.4], sides: 20 });
  m.lathe([[0, 0.05], [0.12, 0.05], [0.16, -0.012]].map(([r, y]): [number, number] => [r, y]).reverse(), M.gloss(0xd0cab8, { glow: state === 'dark' ? 0 : 0.5 }), { at: [0, 0.02, 0.4], sides: 16 });
  m.ball(0.052, bulb(0xffcf90, 3.4, state), { at: [0, 0.03, 0.4], sides: 10 });
  if (state !== 'dark') m.light([0, -0.12, 0.6], 0xffb468, state === 'faulty' ? 1.3 : 2.3, 7.5);
});

/** Caged porch lantern flat on the wall, 0.2 m out */
export const lantern = prop((m, state: LampState) => {
  slab(m, 0.15, 0.36, 0.03, iron, [0, -0.18, 0]);
  for (const y of [-0.15, 0.13]) m.lathe([[0, 0], [0.085, 0], [0.095, 0.015], [0.085, 0.03], [0, 0.03]], iron, { at: [0, y, 0.12], sides: 8 });
  m.lathe([[0.1, 0], [0.03, 0.09], [0, 0.1]], iron, { at: [0, 0.16, 0.12], sides: 8 });
  m.lathe([[0.066, 0], [0.076, 0.12], [0.066, 0.25]], bulb(0xffc684, 2.4, state), { at: [0, -0.12, 0.12], sides: 8 });
  for (let i = 0; i < 4; i++) m.tube([[Math.cos(i * 1.571 + 0.785) * 0.084, -0.13, 0.12 + Math.sin(i * 1.571 + 0.785) * 0.084], [Math.cos(i * 1.571 + 0.785) * 0.084, 0.14, 0.12 + Math.sin(i * 1.571 + 0.785) * 0.084]], 0.006, iron, { sides: 4 });
  if (state !== 'dark') m.light([0, 0, 0.42], 0xffb468, state === 'faulty' ? 1 : 1.7, 6);
});

/** Cast-iron rain pipe for a street without rain: hopper on top, clips, a shoe at the bottom */
export const drainPipe = prop((m, h: number, color: number) => {
  const mat = M.paint(color, { wear: 0.6 });
  m.cyl(0.052, h - 0.3, mat, { at: [0, 0.2, 0.09], open: true, sides: 9 });
  for (let y = 0.9; y < h - 0.4; y += 1.7) {
    m.cyl(0.066, 0.09, mat, { at: [0, y, 0.09], sides: 9 });
    slab(m, 0.2, 0.035, 0.06, mat, [0, y + 0.03, 0], { bevel: 0.004 });
  }
  m.tube([[0, 0.24, 0.09], [0, 0.12, 0.1], [0, 0.05, 0.2]], 0.052, mat, { corner: 0.05, sides: 9 });
  m.plate([[-0.16, 0], [0.16, 0], [0.11, -0.24], [-0.11, -0.24]], 0.17, mat, { at: [0, h - 0.02, 0.01] });
});

// ================================================================== ground floor

type Front = (w: number, h: number, p: HousePaint, v: number) => Model;

/** Front door to one side, a narrow window beside it */
export const doorFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const flip = v % 2 ? -1 : 1;
  const round = v % 3 === 0;
  const dx = -flip * Math.min(0.62, w * 0.2);
  const door: Gap = { x: dx, y: 0, w: 1.12, h: round ? 2.84 : 2.62, arch: round ? 0.5 : undefined };
  const win: Gap = { x: flip * (w / 2 - 0.62), y: 1.02, w: 0.62, h: 1.5 };
  const two = w > 2.9;
  face(m, w, h, p, two ? [door, win] : [door]);
  frontDoor(m, door, p, v, v);
  if (round) archTrim(m, door, 0.13, trimOf(p));
  else hood(m, dx, 2.7, 1.5, p);
  if (two) sash(m, win, p, { room: v * 3 + 1, cols: 1, rows: 2, drape: 2, light: 0.7 });
  if (h > 3.9) conduit(m, w, 3.75, p, v);
});

/** One good window with shutters and a flower box */
export const windowFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const g: Gap = { x: 0, y: 1.02, w: Math.min(1.3, w * 0.42), h: 1.62 };
  face(m, w, h, p, [g]);
  sash(m, g, p, { room: v % 4 === 3 ? -1 : v, cols: 2, rows: 2, drape: 1 + (v % 2) });
  if (w > 2.5) shutters(m, g, p.door, { lean: v % 5 === 2 ? 5 : 0 });
  flowerBox(m, 0, 0.74, g.w + 0.1, 0x5a4230, [0xb03c2e, 0xc9a43a, 0xb9708a, 0xcfc8b4][v % 4]);
  if (h > 3.9) conduit(m, w, 3.7, p, v + 2);
});

/** Two tall windows with a blind and half curtains, a small sign between them */
export const twinFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const gw = Math.min(0.92, w * 0.29);
  const gs = [-1, 1].map((s): Gap => ({ x: s * w * 0.24, y: 0.95, w: gw, h: 1.75, arch: 0.18 }));
  face(m, w, h, p, gs);
  gs.forEach((g, i) => sash(m, g, p, { room: (v + i) % 3 === 0 ? -1 : v * 2 + i, cols: 2, rows: 3, drape: i ? 4 : 2, head: 'arch', light: 0.7 }));
  m.print(smallSign[v % smallSign.length], 0.3, 0.186, { at: [0, 1.62, D + 0.008] });
  if (h > 3.9) conduit(m, w, 3.6, p, v);
});

/** Shop: a big display window over a tiled riser, columns, painted fascia, lamps in the soffit */
export const shopFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const i = v % SHOP_COUNT;
  const g: Gap = { x: 0, y: 0.62, w: w - 0.62, h: 2.02 };
  face(m, w, h, p, [g], { foot: 0, bare: [{ x0: -w / 2, x1: w / 2, y0: 0, y1: 3.32 }] });
  const trim = M.paint(p.door, { metal: 0, rough: 0.45, wear: 0.45 });
  m.print(shopView[i], g.w, g.h, { at: [0, g.y + g.h / 2, 0.012], glow: 0.72, glowMode: 'steady' });
  tiles(m, w - 0.4, 0.5, 0.2, 0.12, [M.ceramic(p.trim), M.ceramic(p.cloth), M.ceramic(p.trim, { rough: 0.24 })], [0, 0.06, D + 0.002], { shift: 0.5, gone: 0.03 });
  slab(m, w, 0.07, 0.06, footOf(p), [0, 0, D]);
  moulding(m, w - 0.36, PROFILE.sill(0.09, 0.15), trim, [0, 0.55, D]);
  for (const s of [-1, 1]) {
    slab(m, 0.2, 2.72, 0.1, trim, [s * (w / 2 - 0.16), 0, D]);
    fielded(m, 0.13, 1.7, trim, [s * (w / 2 - 0.16), 0.75, D + 0.1], { rim: 0.025, rise: -0.012 });
    slab(m, 0.26, 0.5, 0.16, trim, [s * (w / 2 - 0.16), 2.64, D], { bevel: 0.02 });
  }
  // Glazing bars, curved glass corners would be too much to ask
  for (const x of [-g.w / 6, g.w / 6]) slab(m, 0.035, g.h, 0.05, trim, [x, g.y, 0.17], { bevel: 0.008 });
  slab(m, g.w, 0.045, 0.05, trim, [0, g.y + g.h * 0.76, 0.17], { bevel: 0.008 });
  pane(m, g.w, g.h, GLASS, [0, g.y, 0.18]);
  // Fascia, tilted forward a little so it can be read from the street
  slab(m, w - 0.5, 0.46, 0.09, trim, [0, 2.7, D]);
  m.print(shopSign[i], w - 0.62, 0.4, { at: [0, 2.93, D + 0.093] });
  moulding(m, w, PROFILE.cornice(0.16, 0.2), trim, [0, 3.16, D], { caps: true });
  for (const x of [-g.w * 0.3, g.w * 0.3]) {
    m.tube([[x, 3.3, D + 0.12], [x, 3.4, D + 0.3], [x, 3.32, D + 0.36]], 0.01, brass, { sides: 5, segments: 7 });
    m.lathe([[0.055, 0], [0.03, 0.07], [0, 0.075]], brass, { at: [x, 3.24, D + 0.36], rot: [18, 0, 0], sides: 10 });
    m.lathe([[0, 0.012], [0.045, 0.012]], M.glow(0xffd9a0, 2.6), { at: [x, 3.235, D + 0.36], rot: [18, 0, 0], sides: 8 });
  }
  if (h > 3.9) for (const x of [-w * 0.26, w * 0.26]) louvre(m, 0.5, 0.3, wallOf(p), [x, 3.62, D]);
  m.light([0, 1.5, D + 0.6], 0xffcf90, 1.5, 6);
  m.light([0, 3, D + 0.5], 0xffcf90, 0.8, 4);
});

/** Roller shutter; `v` odd = half up with a light left on inside, otherwise closed with Pim's chalk robot */
export const shutterFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const open = v % 2 === 1;
  const g: Gap = { x: 0, y: 0, w: Math.min(2.5, w - 0.6), h: 2.72 };
  face(m, w, h, p, [g]);
  const steel = M.paint(open ? 0x76807c : 0x5c6a66, { wear: 0.8 });
  const y0 = open ? 0.95 : 0.02;
  const n = Math.round((g.h - y0) / 0.1);
  const step = (g.h - y0) / n;
  const prof: Array<[number, number]> = [[0.06, 0]];
  for (let i = 0; i < n; i++) prof.push([0.092, i * step + 0.02], [0.098, i * step + 0.045], [0.092, i * step + step - 0.026], [0.06, i * step + step - 0.006]);
  moulding(m, g.w - 0.08, prof, steel, [0, y0, 0], { crease: 65 });
  slab(m, g.w - 0.08, 0.07, 0.05, M.steel(0x868c8a), [0, y0 - 0.02, 0.06]);
  slab(m, 0.24, 0.03, 0.05, M.steel(0x9a9d9a), [0, y0 + 0.06, 0.1]);
  for (const s of [-1, 1]) slab(m, 0.08, g.h, 0.14, iron, [s * (g.w / 2 - 0.02), 0, 0.02]);
  slab(m, g.w + 0.24, 0.34, 0.12, trimOf(p), [0, g.h - 0.02, D], { bevel: 0.02 });
  if (open) {
    m.print(shopView[(v >> 1) % SHOP_COUNT], g.w, 1.4, { at: [0, 0.52, 0.012], glow: 1.3, glowMode: 'faulty' });
    m.light([0, 0.5, D + 0.5], WARM, 1.4, 5);
    m.box(0.42, 0.3, 0.16, M.wood(0x7a5a34), { at: [-g.w * 0.24, 0, 0.12] });
    m.lathe([[0, 0], [0.09, 0], [0.12, 0.2], [0.1, 0.2], [0.08, 0.02]], M.steel(0x8a8f8c), { at: [g.w * 0.2, 0, 0.14], sides: 14 });
  } else {
    m.print(chalkRobot, Math.min(1.5, g.w * 0.7), Math.min(1.3, g.w * 0.6), { at: [0.1, 0.98, 0.102], tint: 0xdddddd });
    // A padlock nobody has the key of
    m.box(0.07, 0.08, 0.035, brass, { at: [0, 0.05, 0.13] });
  }
  m.print(smallSign[(v + 3) % smallSign.length], 0.34, 0.21, { at: [g.w * 0.32, g.h + 0.15, D + 0.124] });
  if (h > 3.9) conduit(m, w, 3.75, p, v);
});

/** Arched niche with a bench in it and a lamp over the bench */
export const nicheFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const g: Gap = { x: 0, y: 0.02, w: Math.min(1.9, w - 0.8), h: 2.75, arch: Math.min(0.95, (w - 0.8) / 2) };
  face(m, w, h, p, [g]);
  archTrim(m, g, 0.16, trimOf(p));
  // Tiled inside, still bright where people leaned
  pane(m, g.w, g.h, M.ceramic(p.cloth, { rough: 0.3 }), [0, 0, 0.01]);
  cover(m, GLAZED, [2.4, 1.8], [{ x0: -g.w / 2, x1: g.w / 2, y0: 0, y1: g.h - g.arch! * 0.35 }], 0.01);
  const wood = M.wood(0x7a5634, { wear: 0.7 });
  for (let i = 0; i < 3; i++) m.box(g.w - 0.06, 0.035, 0.11, wood, { at: [0, 0.45, 0.08 + i * 0.125], bevel: 0.008 });
  for (let i = 0; i < 3; i++) slab(m, g.w - 0.06, 0.1, 0.03, wood, [0, 0.62 + i * 0.15, 0.02], { bevel: 0.008 });
  for (const s of [-1, 1]) m.box(0.06, 0.45, 0.36, iron, { at: [s * (g.w / 2 - 0.16), 0, 0.2] });
  m.lathe([[0, 0], [0.09, 0], [0.1, 0.02], [0.09, 0.08], [0, 0.11]], bulb(0xffd09a, 2.4, 'steady'), { at: [0, 2.2, 0.01], rot: [90, 0, 0], sides: 14 });
  m.light([0, 2.1, 0.5], WARM, 1.3, 5);
  // Left on the bench
  if (v % 3 === 0) m.box(0.2, 0.035, 0.14, M.leather(0x6e2a22), { at: [g.w * 0.22, 0.486, 0.18], rot: [0, 24, 0] });
  if (v % 3 === 1) {
    m.lathe([[0, 0], [0.036, 0], [0.04, 0.09], [0.034, 0.09], [0.03, 0.02], [0, 0.02]], M.ceramic(0xb84a32), { at: [-g.w * 0.25, 0.486, 0.2], sides: 12 });
    m.box(0.3, 0.01, 0.2, M.paper(0xc9bfa2), { at: [g.w * 0.1, 0.487, 0.2], rot: [0, -14, 0], bevel: 0 });
  }
  if (v % 3 === 2) m.surface(8, 5, (a, b) => [-g.w * 0.2 + (a - 0.5) * 0.5, 0.49 + Math.sin(b * 3.1) * 0.05 + 0.02 * Math.sin(a * 13), 0.06 + b * 0.36], M.cloth(0x39639a), { leaf: true });
  if (h > 3.9) conduit(m, w, 3.7, p, v + 1);
});

/** Blank wall that keeps the house running: gas and power meters, stopcock, pipes, a cabinet */
export const meterFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  face(m, w, h, p, []);
  const own = M.paint(p.wall, { wear: 0.8 });
  const x0 = -w * 0.28;
  // Painted over with the wall, twice
  wallPipe(m, [[x0 - 0.1, 0], [x0 - 0.1, h - 0.08]], 0.034, own, 0.055, { clip: own, z: D });
  m.cyl(0.06, 0.024, iron, { at: [x0 - 0.1, h - 0.09, D + 0.055], sides: 10 });
  wallPipe(m, [[x0 + 0.08, 1.56], [x0 + 0.08, 2.9], [w / 2 - 0.12, 2.9]], 0.024, own, 0.04, { clip: own, z: D });
  m.cyl(0.045, 0.06, iron, { at: [w / 2 - 0.12, 2.9, D], rot: [90, 0, 0], sides: 10 });
  wallPipe(m, [[x0 + 0.48, 1.56], [x0 + 0.48, 3.2], [-w / 2 + 0.16, 3.2]], 0.05, M.polished(TINT.copper, { rough: 0.42 }), 0.08, { clip: iron, z: D });
  m.cyl(0.075, 0.09, iron, { at: [-w / 2 + 0.16, 3.2, D], rot: [90, 0, 0], sides: 12 });
  for (const [i, x] of [x0, x0 + 0.42].entries()) {
    slab(m, 0.34, 0.46, 0.16, M.paint(i ? 0x8d9088 : 0x4e5a58, { wear: 0.6 }), [x + 0.06, 1.12, D], { bevel: 0.02 });
    m.lathe([[0, 0], [0.09, 0], [0.1, 0.02], [0.088, 0.03]], M.steel(0x9a9d9a), { at: [x + 0.06, 1.42, D + 0.16], rot: [90, 0, 0], sides: 14 });
    m.lathe([[0, 0], [0.085, 0]], M.ceramic(0xd0cab4), { at: [x + 0.06, 1.42, D + 0.182], rot: [90, 0, 0], sides: 12 });
    m.box(0.006, 0.07, 0.004, M.paint(0x8a2a1c), { at: [x + 0.06, 1.42, D + 0.186], rot: [0, 0, 40 - i * 95], bevel: 0 });
    slab(m, 0.15, 0.05, 0.01, M.glow(0x9fe0b0, 0.7, 'battery'), [x + 0.06, 1.22, D + 0.16], { bevel: 0 });
  }
  valve(m, 0.1, M.paint(0x9a3424, { wear: 0.6 }), [x0 + 0.48, 2.3, D + 0.12]);
  // Cabinet somebody uses for shoes
  const cx = w * 0.24;
  const cab = M.paint(p.door, { wear: 0.65 });
  slab(m, 0.86, 1.3, 0.17, cab, [cx, 0.62, D], { bevel: 0.02 });
  for (const s of [-1, 1]) {
    slab(m, 0.4, 1.2, 0.02, cab, [cx + s * 0.208, 0.67, D + 0.17], { bevel: 0.008 });
    for (let i = 0; i < 4; i++) slab(m, 0.22, 0.02, 0.012, iron, [cx + s * 0.208, 1.55 + i * 0.05, D + 0.19], { bevel: 0.002 });
  }
  slab(m, 0.02, 0.14, 0.035, brass, [cx + 0.04, 1.2, D + 0.19], { bevel: 0.004 });
  m.print(smallSign[4], 0.3, 0.186, { at: [cx, 2.1, D + 0.006] });
  if (v % 2) m.print(streaks, 0.8, 1.6, { at: [x0 + 0.4, 2.3, D + 0.004] });
});

/** Bank of letter boxes, a notice board and a shelf for parcels */
export const letterFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  face(m, w, h, p, []);
  const x = -w * 0.24;
  const bw = Math.min(1.1, w * 0.36);
  const red = M.paint(0x7c2c20, { wear: 0.55 });
  slab(m, bw + 0.1, 0.84, 0.18, red, [x, 1.0, D], { bevel: 0.02 });
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const bx = x + (c - 1.5) * (bw / 4);
      const by = 1.06 + r * 0.25;
      const ajar = (c * 3 + r * 5 + v) % 11 === 0;
      slab(m, bw / 4 - 0.02, 0.225, 0.014, red, [bx, by, D + 0.18 + (ajar ? 0.012 : 0)], { bevel: 0.006, rot: ajar ? [0, -12, 0] : undefined });
      slab(m, bw / 4 - 0.09, 0.018, 0.018, M.rubber(0x0d0d0d), [bx, by + 0.17, D + 0.18], { bevel: 0 });
    }
  }
  m.print(boxLabels, bw, 0.74, { at: [x, 1.42, D + 0.2] });
  for (const [k, c] of [[-1.5, 0], [0.5, 1], [1.5, 2]]) slab(m, 0.13, 0.05, 0.05, M.paper([0xd8ccaa, 0xbfcad0, 0xd9c9a0][c]), [x + (k * bw) / 4, 1.23 + c * 0.25, D + 0.17], { bevel: 0, rot: [0, 0, 4 - c * 5] });
  moulding(m, bw + 0.2, PROFILE.sill(0.05, 0.26), red, [x, 1.84, D], { caps: true });
  // Notice board under its own little lamp
  const nx = w * 0.23;
  const nw = Math.min(1.24, w * 0.4);
  const nh = nw * 0.72;
  slab(m, nw + 0.12, nh + 0.12, 0.05, M.wood(0x4e3320), [nx, 1.24, D], { bevel: 0.012 });
  m.print(notices[v % notices.length], nw, nh, { at: [nx, 1.3 + nh / 2, D + 0.053] });
  m.cyl(0.03, nw * 0.6, iron, lying(nw * 0.6, [nx, 1.3 + nh + 0.2, D + 0.16]));
  slab(m, nw * 0.56, 0.02, 0.03, M.glow(0xffd6a0, 2.2), [nx, 1.3 + nh + 0.165, D + 0.145], { bevel: 0 });
  for (const s of [-1, 1]) m.tube([[nx + s * nw * 0.2, 1.3 + nh + 0.1, D], [nx + s * nw * 0.2, 1.3 + nh + 0.2, D + 0.15]], 0.008, iron, { sides: 4 });
  m.light([nx, 2.2, D + 0.5], 0xffd6a0, 0.9, 4);
  if (h > 3.9) conduit(m, w, 3.6, p, v);
});

/** Arch bricked up for good, with a landscape painted on it by somebody who missed one */
export const muralFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const gw = Math.min(2, w - 0.7);
  const g: Gap = { x: 0, y: 0.5, w: gw, h: Math.min(gw * 1.28, h - 0.9), arch: gw / 2 };
  face(m, w, h, p, [g]);
  archTrim(m, g, 0.14, trimOf(p));
  pane(m, g.w, g.h, M.stone(p.kind === 'brick' ? 0x8a7a64 : 0x7c4a38), [0, g.y, 0.13]);
  m.print(mural, g.w, g.h, { at: [0, g.y + g.h / 2, 0.133] });
  cover(m, BRICK, [2.4, 1.28], [{ x0: -g.w / 2, x1: g.w / 2, y0: g.y, y1: g.y + g.h - gw * 0.2 }], 0.134, 0xffffff);
  moulding(m, g.w + 0.3, PROFILE.sill(0.09, 0.16), trimOf(p), [0, g.y - 0.09, D], { caps: true });
  // Two jars of brushes
  for (const x of [-0.5, -0.36]) {
    m.cyl(0.04, 0.1, M.glass(0x9ab8b0, 0.5), { at: [x, g.y, D + 0.05], sides: 10 });
    for (let i = 0; i < 3; i++) m.tube([[x, g.y + 0.02, D + 0.05], [x + (i - 1) * 0.04, g.y + 0.26, D + 0.04]], 0.005, M.wood(0x9a7a4a), { sides: 4 });
  }
  void v;
});

/** Trellis with a climber made of plastic, watered every Sunday */
export const trellisFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  face(m, w, h, p, []);
  const lath = M.wood(0x9a8a68, { wear: 0.7 });
  const tw = Math.min(2.4, w - 0.6);
  const top = Math.min(3.5, h - 0.4);
  const n = Math.round(tw / 0.3);
  bars(m, spread(-tw / 2, tw / 2, n + 1), 0.3, top, D + 0.045, 0.026, lath);
  for (let y = 0.6; y < top; y += 0.34) moulding(m, tw + 0.1, [[0.055, 0], [0.075, 0], [0.075, 0.03], [0.055, 0.03]], lath, [0, y, D]);
  const spots: Array<{ at: V3; to: V3; size: number }> = [];
  for (let s = 0; s < 5; s++) {
    let x = (s / 4 - 0.5) * tw * 0.8;
    const pts: V3[] = [[x, 0.28, D + 0.09]];
    const reach = top * (0.72 + m.random() * 0.28);
    for (let y = 0.46; y < reach; y += 0.22) {
      x += (m.random() - 0.5) * 0.28;
      x = Math.max(-tw * 0.48, Math.min(tw * 0.48, x));
      pts.push([x, y, D + 0.09]);
      for (let k = 0; k < 6; k++) spots.push({ at: [x + (m.random() - 0.5) * 0.28, y + (m.random() - 0.5) * 0.24, D + 0.09 + m.random() * 0.07], to: [m.random() - 0.5, -0.5 - m.random() * 0.4, 0.55], size: 0.09 + m.random() * 0.08 });
    }
    m.tube(pts, 0.009, M.wood(0x4a3a24), { sides: 4, segments: pts.length * 2 });
  }
  leaves(m, spots.filter((_, i) => i % 3 === 0), M.leaf(0x2e4c24));
  leaves(m, spots.filter((_, i) => i % 3 === 1), M.leaf(0x416230));
  leaves(m, spots.filter((_, i) => i % 3 === 2), M.leaf(0x56753b));
  slab(m, tw + 0.1, 0.34, 0.3, M.wood(0x5a4230, { wear: 0.7 }), [0, 0, D], { bevel: 0.02 });
  pane(m, tw, 0.24, M.soil(0x2a1c12), [0, 0.3, D + 0.02]);
  m.print(smallSign[v % 2 ? 0 : 3], 0.3, 0.186, { at: [tw * 0.3, 0.17, D + 0.305] });
});

/** Shallow bay window on corbels, three lights wide, 0.42 m out */
export const bayFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const gw = Math.min(1.9, w - 0.8);
  const g: Gap = { x: 0, y: 0.8, w: gw, h: 1.95 };
  face(m, w, h, p, [g]);
  const trim = trimOf(p);
  const out = 0.18;
  const s1 = gw * 0.32;
  m.print(view[(v * 3 + 2) % VIEW_COUNT], gw * 0.64, g.h, { at: [0, g.y + g.h / 2, 0.012], glow: 0.75, glowMode: 'steady' });
  for (const s of [-1, 1]) pane(m, gw * 0.18, g.h, M.cloth(p.cloth, { glow: 0.4 }), [s * gw * 0.41, g.y, 0.012]);
  // Roof and floor of the bay follow its plan
  const plan: Array<[number, number]> = [[-gw / 2 - 0.05, 0], [-s1 - 0.03, out + 0.05], [s1 + 0.03, out + 0.05], [gw / 2 + 0.05, 0]];
  for (const [y, t, k] of [[g.y - 0.14, 0.14, 1], [g.y + g.h, 0.2, 1.06]]) m.plate(plan.map(([x, z]) => [x * k, -z * k]), t, trim, { at: [0, y, D], rot: [-90, 0, 0], bevel: 0.015 });
  const wing = Math.hypot(gw / 2 - s1, out);
  const turn = (Math.atan2(out, gw / 2 - s1) * 180) / Math.PI;
  for (const s of [-1, 0, 1]) {
    const cx = s * (s1 + gw / 2) * 0.5;
    const cz = s === 0 ? D + out : D + out / 2;
    const ww = s === 0 ? s1 * 2 : wing;
    const rot: V3 = [0, s * turn, 0];
    const put = (dx: number): V3 => [cx + dx * Math.cos((s * turn * Math.PI) / 180), 0, cz - dx * Math.sin((s * turn * Math.PI) / 180)];
    for (const e of [-1, 1]) {
      const at = put(e * (ww / 2 - 0.025));
      m.box(0.055, g.h, 0.05, trim, { at: [at[0], g.y, at[2]], rot, bevel: 0.01 });
    }
    for (const y of [0, g.h * 0.68, g.h - 0.05]) m.box(ww - 0.04, 0.05, 0.045, trim, { at: [cx, g.y + y, cz], rot, bevel: 0.008 });
    if (s === 0) m.box(0.03, g.h * 0.68, 0.035, trim, { at: [0, g.y, cz], bevel: 0.006 });
    m.box(ww - 0.05, g.h - 0.05, 0.008, GLASS, { at: [cx, g.y + 0.02, cz], rot, bevel: 0 });
  }
  for (const s of [-1, 1]) curtain(m, s * gw * 0.36, g.y, gw * 0.22, g.h, D - 0.06, p.cloth, 0.4, s);
  // On the sill inside: a plastic plant that is doing very well
  m.lathe([[0, 0], [0.06, 0], [0.08, 0.13], [0.07, 0.13], [0, 0.11]], M.stone(0x8a4a30), { at: [gw * 0.12, g.y, D + 0.05], sides: 12 });
  bush(m, 0.3, 0.34, 0.2, [gw * 0.12, g.y + 0.1, D + 0.05], 18, 0x4f7038);
  for (const s of [-1, 1]) m.plate([[0, 0], [out + 0.02, 0], [0, -0.42]], 0.09, trim, { at: [s * s1 * 0.9 + 0.045, g.y - 0.14, D], rot: [0, -90, 0] });
  moulding(m, s1 * 2 + 0.16, PROFILE.cornice(0.1, 0.09), trim, [0, g.y + g.h + 0.17, D + out + 0.04], { caps: true });
  m.light([0, 1.8, D + 0.8], WARM, 1.2, 5.5);
  if (h > 3.9) conduit(m, w, 3.7, p, v);
});

/** Double doors of the community hall, under a wide fanlight */
export const hallFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const gw = Math.min(1.9, w - 0.7);
  const g: Gap = { x: 0, y: 0, w: gw, h: Math.min(3.1, h - 0.5), arch: gw * 0.36 };
  face(m, w, h, p, [g]);
  archTrim(m, g, 0.16, trimOf(p));
  const wood = M.wood(0x5c3a22, { rough: 0.45, wear: 0.5 });
  for (const s of [-1, 1]) {
    const x = (s * gw) / 4;
    slab(m, gw / 2 - 0.02, 2.2, 0.07, wood, [x, 0.005, 0.05], { bevel: 0.01 });
    fielded(m, gw / 2 - 0.22, 0.72, wood, [x, 0.18, 0.12], { rim: 0.05, rise: 0.02 });
    pane(m, gw / 2 - 0.24, 0.9, M.glow(WARM, 0.7), [x, 1.12, 0.122]);
    for (let i = 0; i < 3; i++) slab(m, gw / 2 - 0.2, 0.025, 0.03, wood, [x, 1.1 + i * 0.45, 0.12], { bevel: 0.005 });
    slab(m, 0.025, 0.92, 0.03, wood, [x, 1.1, 0.12], { bevel: 0.005 });
    m.tube([[s * 0.07, 0.86, 0.12], [s * 0.07, 0.86, 0.18], [s * 0.07, 1.3, 0.18], [s * 0.07, 1.3, 0.12]], 0.014, brass, { corner: 0.03, sides: 6 });
    slab(m, gw / 2 - 0.08, 0.13, 0.008, brass, [x, 0.03, 0.12], { bevel: 0.002 });
  }
  slab(m, gw, 0.12, 0.2, trimOf(p), [0, 2.21, 0.02]);
  m.plate(archHole(0, 2.33, gw, g.h - 2.33, Math.min(g.arch!, g.h - 2.34)), 0.01, M.glow(WARM, 1.1), { at: [0, 0, 0.04], bevel: 0 });
  for (const x of spread(-gw / 2 + gw / 6, gw / 2 - gw / 6, 5)) slab(m, 0.025, g.h - 2.36 - Math.abs(x) * 0.28, 0.03, trimOf(p), [x, 2.33, 0.055], { bevel: 0.005 });
  m.light([0, 2.4, D + 0.6], WARM, 1.4, 6);
  if (w > 2.9) for (const s of [-1, 1]) {
    slab(m, 0.34, 0.5, 0.035, M.wood(0x3e2818), [s * (w / 2 - 0.28), 1.35, D], { bevel: 0.01 });
    m.print(picture[(v + (s + 1) * 2) % picture.length], 0.27, 0.34, { at: [s * (w / 2 - 0.28), 1.6, D + 0.037] });
  }
});

/** Window whose shutters have been closed for good, and a faded advertisement beside or above it */
export const ghostFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const g: Gap = { x: -w * 0.2, y: 1.0, w: Math.min(1.05, w * 0.34), h: 1.5 };
  face(m, w, h, p, [g]);
  shutters(m, g, p.door, { closed: true });
  slab(m, g.w + 0.2, 0.16, 0.035, trimOf(p), [g.x, g.y + g.h, D]);
  moulding(m, g.w + 0.16, PROFILE.sill(0.075, 0.1), trimOf(p), [g.x, g.y - 0.075, D], { caps: true });
  if (h > 3.9) m.print(ghostSign[v % 3], Math.min(w - 0.3, 2.3), Math.min(w - 0.3, 2.3) * 0.583, { at: [0, 3.35, D + 0.005] });
  // Bicycle hook without a bicycle, and an iron tie
  m.lathe([[0, 0], [0.13, 0], [0.13, 0.015], [0.05, 0.04], [0, 0.045]], iron, { at: [w * 0.3, 2.2, D], rot: [90, 0, 0], sides: 8 });
  m.tube([[w * 0.28, 1.5, D], [w * 0.28, 1.5, D + 0.18], [w * 0.28, 1.58, D + 0.2]], 0.012, iron, { corner: 0.03, sides: 5 });
  m.print(streaks, 0.7, 1.3, { at: [w * 0.3, 1.5, D + 0.004] });
});

/** Porthole window, hose reel in a glazed box, ship's plate: the street remembers it is a ship */
export const portFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const r = 0.46;
  const cx = -w * 0.22;
  const cy = 1.72;
  const round = Array.from({ length: 20 }, (_, i): [number, number] => [cx + Math.cos((i / 20) * 6.283) * r, cy + Math.sin((i / 20) * 6.283) * r]);
  front(m, w, h, D, [round], wallOf(p));
  const cut: Rect = { x0: cx - r - 0.03, x1: cx + r + 0.03, y0: cy - r - 0.03, y1: cy + r + 0.03 };
  cover(m, SKIN[p.kind].ref, [...SKIN[p.kind].size], minus({ x0: -w / 2, x1: w / 2, y0: 0.55, y1: h }, [cut]), D);
  slab(m, w, 0.55, 0.05, footOf(p), [0, 0, D]);
  cover(m, BRICK, [2.4, 1.28], [{ x0: -w / 2, x1: w / 2, y0: 0, y1: 0.55 }], D + 0.05);
  moulding(m, w, PROFILE.sill(0.07, 0.085), trimOf(p), [0, 0.55, D]);
  m.print(view[(v + 3) % VIEW_COUNT], r * 2.1, r * 2.1, { at: [cx, cy, 0.012], glow: 0.75, glowMode: 'steady' });
  m.lathe([[r - 0.03, 0], [r + 0.12, 0], [r + 0.12, 0.03], [r + 0.05, 0.075], [r - 0.03, 0.05]], brass, { at: [cx, cy, D - 0.01], rot: [90, 0, 0], sides: 26 });
  studs(m, Array.from({ length: 10 }, (_, i): V3 => [cx + Math.cos(i * 0.628) * (r + 0.085), cy + Math.sin(i * 0.628) * (r + 0.085), D + 0.045]), 0.018, brass);
  m.lathe([[0, 0], [r, 0]], GLASS, { at: [cx, cy, D + 0.01], rot: [90, 0, 0], sides: 20 });
  m.light([cx, cy, D + 0.5], WARM, 0.9, 5);
  const hx = w * 0.25;
  const red = M.paint(0x8a2c20, { wear: 0.5 });
  front(m, 0.82, 0.86, 0.2, [rectHole(0, 0.08, 0.66, 0.7)], red, [hx, 1.1, D]);
  pane(m, 0.7, 0.72, M.paint(0x30201c), [hx, 1.17, D + 0.012]);
  m.cyl(0.26, 0.07, M.cloth(0xb8ac90), { at: [hx, 1.53, D + 0.04], rot: [90, 0, 0], sides: 18 });
  for (const k of [0.13, 0.19, 0.25]) m.lathe([[k, 0], [k + 0.02, 0.012], [k + 0.04, 0]], M.cloth(0xa79a7c), { at: [hx, 1.53, D + 0.108], rot: [90, 0, 0], sides: 16 });
  m.cyl(0.06, 0.1, brass, { at: [hx, 1.53, D + 0.05], rot: [90, 0, 0] });
  pane(m, 0.68, 0.72, M.glass(0xb8ccd0, 0.18), [hx, 1.17, D + 0.19]);
  if (h > 3.9) conduit(m, w, 3.6, p, v + 1);
});

/** Conduits high on the ground floor, painted over with the wall, now and then one that was forgotten */
function conduit(m: Model, w: number, y: number, p: HousePaint, v: number): void {
  const own = M.paint(p.wall, { wear: 0.7 });
  if (v % 4 === 0) {
    wallPipe(m, [[-w / 2, y], [w / 2, y]], 0.03, own, 0.05, { clip: own, z: D, every: 1.6 });
    wallPipe(m, [[-w / 2, y + 0.13], [w * 0.1, y + 0.13], [w * 0.1, y + 0.55]], 0.018, own, 0.035, { z: D });
  } else if (v % 4 === 1) {
    slab(m, 0.24, 0.2, 0.09, own, [w * 0.3, y - 0.1, D], { bevel: 0.014 });
    wallPipe(m, [[-w / 2, y], [w * 0.18, y]], 0.022, M.steel(0x7e8384), 0.045, { clip: iron, z: D });
    wallPipe(m, [[w * 0.42, y], [w / 2, y]], 0.022, M.steel(0x7e8384), 0.045, { z: D });
  } else if (v % 4 === 2) {
    louvre(m, 0.62, 0.34, own, [-w * 0.2, y - 0.1, D], { bent: true });
    m.print(streaks, 0.55, 0.9, { at: [-w * 0.2, y - 0.52, D + 0.005] });
  }
}

// ================================================================== upper floors, STOREY high

/** Sash window with shutters, upstairs */
export const upperSash: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const g: Gap = { x: 0, y: 0.72, w: Math.min(1.15, w * 0.4), h: Math.min(1.6, h - 1.15) };
  face(m, w, h, p, [g], { foot: 0 });
  sash(m, g, p, { room: v % 3 === 1 ? -1 : v + 4, cols: 2, rows: 2, drape: [1, 3, 4, 2][v % 4], light: 0.6 });
  if (w > 2.4) shutters(m, g, p.door, { lean: v % 6 === 4 ? -6 : 0 });
});

/** Two narrow windows, one dark */
export const upperTwin: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const gw = Math.min(0.8, w * 0.27);
  const gs = [-1, 1].map((s): Gap => ({ x: s * w * 0.23, y: 0.7, w: gw, h: Math.min(1.65, h - 1.1), arch: 0.16 }));
  face(m, w, h, p, gs, { foot: 0 });
  gs.forEach((g, i) => sash(m, g, p, { room: (v + i) % 2 ? v + i * 5 : -1, cols: 1, rows: 2, drape: 1 + ((v + i) % 4), head: 'arch', light: 0.55 }));
});

/** French window with an iron rail before it */
export const upperFrench: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const g: Gap = { x: 0, y: 0.12, w: Math.min(1.3, w * 0.45), h: Math.min(2.3, h - 0.5) };
  face(m, w, h, p, [g], { foot: 0 });
  sash(m, g, p, { room: v % 4 === 2 ? -1 : v + 6, cols: 2, rows: 4, drape: v % 2 ? 1 : 3, light: 0.7 });
  if (w > 2.6) shutters(m, g, p.door);
  const rw = g.w + 0.3;
  for (const y of [0.16, 1.02]) m.box(rw, 0.035, 0.035, iron, { at: [0, y, D + 0.15], bevel: 0.006 });
  bars(m, spread(-rw / 2, rw / 2, 11), 0.17, 1.03, D + 0.15, 0.016, iron);
  for (const s of [-1, 1]) for (const y of [0.18, 1.02]) m.box(0.03, 0.03, 0.17, iron, { at: [(s * rw) / 2, y, D + 0.08], bevel: 0 });
  // Something always hangs over it
  if (v % 3 === 0) m.surface(6, 6, (a, b) => {
    const k = b * 1.3;
    return [-0.2 + (a - 0.5) * 0.6, k < 0.15 ? 1.05 : 1.05 - (k - 0.15) * 0.62, k < 0.15 ? D + 0.05 + k * 0.7 : D + 0.175 + 0.012 * Math.sin(a * 14)];
  }, M.cloth([0x8c3a30, 0x39639a, 0xc9b27a][v % 3]), { leaf: true });
});

/** Oriel: a closed bay on brackets, 0.62 m out, for upper floors only */
export const upperOriel: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const gw = Math.min(1.7, w - 0.8);
  const out = 0.62;
  face(m, w, h, p, [], { foot: 0 });
  const trim = trimOf(p);
  const own = wallOf(p);
  const y0 = 0.55;
  const y1 = Math.min(h - 0.35, 2.6);
  // Body below and above the glass
  slab(m, gw, 0.42, out, own, [0, 0.12, D], { bevel: 0.02 });
  for (const x of spread(-gw / 3, gw / 3, 3)) fielded(m, gw / 3 - 0.06, 0.3, trim, [x, 0.18, D + out], { rim: 0.04, rise: 0.018 });
  moulding(m, gw + 0.1, PROFILE.sill(0.08, 0.08), trim, [0, y0 - 0.02, D + out], { caps: true });
  m.print(view[(v * 5 + 1) % VIEW_COUNT], gw - 0.1, y1 - y0, { at: [0, (y0 + y1) / 2, D + 0.02], glow: 0.75, glowMode: 'steady' });
  for (const s of [-1, 1]) curtain(m, s * gw * 0.38, y0, gw * 0.2, y1 - y0, D + out - 0.09, p.cloth, 0.4, s + v);
  for (const x of [-gw / 2 + 0.035, -gw / 6, gw / 6, gw / 2 - 0.035]) m.box(0.06, y1 - y0, 0.06, trim, { at: [x, y0, D + out - 0.03], bevel: 0.01 });
  for (const s of [-1, 1]) {
    m.box(0.05, 0.05, out - 0.06, trim, { at: [s * (gw / 2 - 0.03), y0 + (y1 - y0) * 0.7, D + out / 2], bevel: 0.006 });
    m.box(0.012, y1 - y0, out - 0.06, GLASS, { at: [s * (gw / 2 - 0.03), y0, D + out / 2], bevel: 0 });
  }
  m.box(gw - 0.1, 0.04, 0.045, trim, { at: [0, y0 + (y1 - y0) * 0.7, D + out - 0.03], bevel: 0.006 });
  pane(m, gw - 0.08, y1 - y0, GLASS, [0, y0, D + out - 0.03]);
  slab(m, gw + 0.06, 0.2, out + 0.03, trim, [0, y1, D], { bevel: 0.015 });
  moulding(m, gw + 0.14, PROFILE.cornice(0.12, 0.1), trim, [0, y1 + 0.12, D + out], { caps: true });
  m.box(gw + 0.16, 0.03, out + 0.16, M.stone(0x4c3a34), { at: [0, y1 + 0.3, D + out / 2], rot: [9, 0, 0], bevel: 0.008 });
  for (const s of [-1, 1]) m.plate([[0, 0], [out - 0.08, 0], [out - 0.08, -0.07], [0.09, -0.5], [0, -0.5]], 0.1, trim, { at: [s * gw * 0.34 + 0.05, 0.13, D], rot: [0, -90, 0] });
  m.light([0, 1.5, D + out + 0.45], WARM, 1.1, 5.5);
});

/** Blind window: painted on, with a view nobody has and a vase that never needs water */
export const upperBlind: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const g: Gap = { x: 0, y: 0.72, w: Math.min(1.15, w * 0.4), h: Math.min(1.6, h - 1.15) };
  face(m, w, h, p, [g], { foot: 0 });
  pane(m, g.w, g.h, M.stone(0x6e6a60), [0, g.y, D - 0.07]);
  m.print(view[(v + 2) % VIEW_COUNT], g.w - 0.16, g.h - 0.16, { at: [0, g.y + g.h / 2, D - 0.066], tint: 0x9a9184 });
  slab(m, g.w + 0.22, 0.17, 0.035, trimOf(p), [0, g.y + g.h, D]);
  moulding(m, g.w + 0.16, PROFILE.sill(0.075, 0.12), trimOf(p), [0, g.y - 0.075, D], { caps: true });
  louvre(m, 0.5, 0.36, wallOf(p), [w * 0.34, 0.3, D]);
});

/** Faded advertisement across the whole bay, with the pipe that was put through it later */
export const upperGhost: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  face(m, w, h, p, [], { foot: 0 });
  const s = Math.min(w - 0.2, 2.9);
  m.print(ghostSign[(v + 1) % 3], s, s * 0.583, { at: [0, h * 0.52, D + 0.005] });
  wallPipe(m, [[w * 0.3, 0], [w * 0.3, h * 0.62], [w / 2, h * 0.62]], 0.045, M.paint(p.wall, { wear: 0.8 }), 0.07, { clip: iron, z: D });
  m.lathe([[0, 0], [0.15, 0], [0.15, 0.015], [0.06, 0.045], [0, 0.05]], iron, { at: [-w * 0.36, h * 0.86, D], rot: [90, 0, 0], sides: 8 });
});

/** Fan coil in a cage, its drain hose, pipes down to it: the back of somebody's kitchen */
export const upperFan: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const g: Gap = { x: -w * 0.24, y: 0.95, w: 0.7, h: 1.15 };
  face(m, w, h, p, [g], { foot: 0 });
  sash(m, g, p, { room: 6, cols: 2, rows: 1, drape: 2, light: 0.6 });
  const x = w * 0.2;
  const can = M.paint(0xa8a694, { wear: 0.7 });
  slab(m, 0.9, 0.66, 0.36, can, [x, 0.8, D], { bevel: 0.03 });
  m.lathe([[0, 0], [0.26, 0], [0.28, 0.02], [0.27, 0.045], [0.25, 0.03]], M.paint(0x2b2f31), { at: [x - 0.1, 1.13, D + 0.36], rot: [90, 0, 0], sides: 18 });
  for (let i = 0; i < 5; i++) m.box(0.2, 0.07, 0.008, M.plastic(0x5a605e), { at: [x - 0.1 + Math.cos(i * 1.257) * 0.12, 1.13 + Math.sin(i * 1.257) * 0.12, D + 0.375], rot: [0, 24, i * 72], mid: true, bevel: 0 });
  for (const k of [0.08, 0.16, 0.24]) m.lathe([[k, 0], [k + 0.007, 0.008], [k + 0.014, 0]], M.steel(0x8a8f8e), { at: [x - 0.1, 1.13, D + 0.4], rot: [90, 0, 0], sides: 14 });
  for (const s of [-1, 1]) slab(m, 0.05, 0.05, 0.42, iron, [x + s * 0.32, 0.74, D]);
  m.tube([[x + 0.36, 0.84, D + 0.1], [x + 0.42, 0.5, D + 0.06], [x + 0.4, 0, D + 0.05]], 0.018, M.rubber(0x3a3a34), { sides: 5, segments: 8 });
  wallPipe(m, [[x + 0.3, 1.46], [x + 0.3, h]], 0.03, M.polished(TINT.copper, { rough: 0.4 }), 0.12, { clip: iron, z: D });
  m.print(streaks, 0.8, 0.9, { at: [x, 0.42, D + 0.005] });
  void v;
});

/** Three arched lights in a row */
export const upperTriple: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const gw = Math.min(0.72, (w - 0.8) / 3);
  const gs = [-1, 0, 1].map((s): Gap => ({ x: s * (gw + 0.16), y: 0.66, w: gw, h: Math.min(1.85, h - 0.85), arch: gw / 2 }));
  face(m, w, h, p, gs, { foot: 0 });
  gs.forEach((g, i) => {
    sash(m, g, p, { room: (v + i) % 5 === 0 ? -1 : v + 1, cols: 1, rows: 3, drape: i === 1 ? 0 : 1, head: 'arch', light: i === 1 ? 0.9 : 0 });
  });
});

const GROUND_FRONTS = [
  { it: doorFront, weight: 2.4 },
  { it: windowFront, weight: 1.6 },
  { it: twinFront, weight: 1.2 },
  { it: shopFront, weight: 1.1, when: (b: Bay) => b.w > 2.6 && b.h > 3.7 },
  { it: shutterFront, weight: 0.8, when: (b: Bay) => b.w > 2.4 && b.h > 3.4 },
  { it: nicheFront, weight: 0.8 },
  { it: meterFront, weight: 0.7 },
  { it: letterFront, weight: 0.6, when: (b: Bay) => b.w > 2.6 },
  { it: muralFront, weight: 0.16, when: (b: Bay) => b.w > 2.4 && b.h > 3.4 },
  { it: trellisFront, weight: 0.45 },
  { it: bayFront, weight: 1 },
  { it: hallFront, weight: 0.6, when: (b: Bay) => b.w > 2.4 && b.h > 3.7 },
  { it: ghostFront, weight: 0.45 },
  { it: portFront, weight: 0.5 },
];

const UPPER_FRONTS = [
  { it: upperSash, weight: 2 },
  { it: upperTwin, weight: 1.6 },
  { it: upperFrench, weight: 1.3, when: (b: Bay) => b.h > 8 },
  { it: upperOriel, weight: 1, when: (b: Bay) => b.w > 2.6 && b.h > 8 },
  { it: upperBlind, weight: 0.6 },
  { it: upperGhost, weight: 0.3 },
  { it: upperFan, weight: 0.7 },
  { it: upperTriple, weight: 0.9, when: (b: Bay) => b.w > 2.6 },
];

// ================================================================== galleries, roofs, joints

/** Walkway along the first floor: deck on brackets, iron railing, 0.95 m deep. Its deck is at y = 0. */
export const gallery = prop((m, w: number, v: number) => {
  const deep = 0.95;
  const steel = M.paint(0x3d4649, { wear: 0.7 });
  m.box(w, 0.05, deep, M.wood(0x6a4e34, { wear: 0.8 }), { at: [0, -0.05, D + deep / 2], bevel: 0.006 });
  moulding(m, w, [[0, 0], [0.05, 0], [0.05, 0.014], [0.016, 0.014], [0.016, 0.13], [0.05, 0.13], [0.05, 0.15], [0, 0.15]], steel, [0, -0.2, D + deep - 0.03]);
  for (const s of [-1, 1]) m.plate([[0, 0], [deep - 0.06, 0], [deep - 0.06, -0.07], [0.12, -0.5], [0, -0.56]], 0.05, steel, { at: [s * w * 0.32 + 0.025, -0.05, D], rot: [0, -90, 0] });
  const z = D + deep - 0.05;
  m.box(w, 0.05, 0.055, M.wood(0x7a5634, { wear: 0.8 }), { at: [0, 1.0, z], bevel: 0.015 });
  m.box(w, 0.03, 0.03, steel, { at: [0, 0.09, z], bevel: 0.004 });
  const n = Math.round(w / 0.15);
  bars(m, spread(-w / 2 + w / n / 2, w / 2 - w / n / 2, n), 0, 1.02, z, 0.016, steel);
  for (const s of [-1, 1]) m.box(0.05, 1.08, 0.05, steel, { at: [s * (w / 2 - 0.03), 0, z], bevel: 0.008 });
  if (v % 3 === 0) {
    m.lathe([[0, 0], [0.13, 0], [0.17, 0.28], [0.15, 0.29], [0.13, 0.25], [0, 0.25]], M.stone(0x8a4a30), { at: [-w * 0.3, 0, D + 0.6], sides: 14 });
    bush(m, 0.5, 0.6, 0.4, [-w * 0.3, 0.24, D + 0.6], 34, 0x4f7038, 0xb9708a);
  }
  if (v % 3 === 1) {
    // Washing: socks in pairs, one pair short
    m.tube([[-w / 2, 0.9, z + 0.07], [0, 0.84, z + 0.08], [w / 2, 0.9, z + 0.07]], 0.004, M.cloth(0xb8b09a), { sides: 4 });
    const line = [0x8c3a30, 0xc9bfa2, 0x39639a, 0xb58a3a, 0x6b7d62];
    for (let i = 0; i < 5; i++) {
      const cw = 0.26 + ((i * 7) % 3) * 0.1;
      const ch = 0.38 + ((i * 5) % 4) * 0.09;
      const x = -w * 0.36 + i * w * 0.18;
      m.surface(4, 5, (a, b) => [x + (a - 0.5) * cw * (1 - b * 0.06), 0.86 - b * ch, z + 0.08 + 0.02 * Math.sin(a * 6 + i) * b], M.cloth(line[(i + v) % 5]), { leaf: true, sway: (_, b) => b * 0.35 });
    }
  }
  if (v % 3 === 2) {
    m.box(0.42, 0.04, 0.4, M.wood(0x8a6a44), { at: [w * 0.24, 0.42, D + 0.5] });
    m.box(0.42, 0.44, 0.035, M.wood(0x8a6a44), { at: [w * 0.24, 0.44, D + 0.31], rot: [-8, 0, 0] });
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box(0.035, 0.42, 0.035, M.wood(0x7a5a38), { at: [w * 0.24 + a * 0.18, 0, D + 0.5 + b * 0.17] });
  }
});

/** Lamp that hangs under a gallery */
export const underLamp = prop((m, state: LampState) => {
  m.cyl(0.05, 0.05, iron, { at: [0, -0.05, 0] });
  m.lathe([[0, -0.2], [0.05, -0.19], [0.075, -0.14], [0.07, -0.05]], bulb(0xffc684, 2.8, state), { sides: 12 });
  if (state !== 'dark') m.light([0, -0.35, 0.1], 0xffb468, 1.6, 6);
});

/** Crown of a house: 0 plain cornice, 1 with dentils and a low parapet, 2 stepped gable piece, 3 iron cresting. About 0.5 to 1.3 m high. */
export const roofEdge = prop((m, w: number, p: HousePaint, kind: number, rise: number) => {
  const trim = trimOf(p);
  slab(m, w, 0.24, D + 0.01, trim, [0, 0, 0], { bevel: 0.01 });
  moulding(m, w, PROFILE.cornice(0.3, 0.34), trim, [0, 0.2, D]);
  if (kind === 1) for (const x of spread(-w / 2 + 0.12, w / 2 - 0.12, Math.round(w / 0.24))) slab(m, 0.11, 0.1, 0.1, trim, [x, 0.12, D], { bevel: 0.008 });
  if (kind === 1 || kind === 2) {
    const h = kind === 1 ? 0.42 : 0.34 + rise * 0.42;
    slab(m, w, h, 0.22, wallOf(p), [0, 0.5, 0.08], { bevel: 0.01 });
    cover(m, SKIN[p.kind].ref, [...SKIN[p.kind].size], [{ x0: -w / 2, x1: w / 2, y0: 0.5, y1: 0.5 + h }], 0.3);
    moulding(m, w + 0.02, PROFILE.sill(0.1, 0.34), trim, [0, 0.5 + h, 0.02], { caps: true });
  } else slab(m, w, 0.05, D + 0.3, M.stone(0x46403c), [0, 0.5, 0], { bevel: 0.01 });
  if (kind === 3) {
    bars(m, spread(-w / 2 + 0.1, w / 2 - 0.1, Math.round(w / 0.2)), 0.55, 0.82, D + 0.2, 0.014, iron);
    m.box(w, 0.025, 0.025, iron, { at: [0, 0.76, D + 0.2], bevel: 0 });
  }
});

/** What collects on roofs: 0 chimney pots, 1 aerials, 2 a dovecote without doves, 3 water tank, 4 pots with dead plants */
export const roofThing = prop((m, kind: number) => {
  if (kind === 0) {
    slab(m, 0.9, 0.7, 0.4, M.stone(0x6a4436), [0, 0, 0], { bevel: 0.015 });
    cover(m, BRICK, [2.4, 1.28], [{ x0: -0.45, x1: 0.45, y0: 0, y1: 0.7 }], 0.4);
    moulding(m, 0.98, PROFILE.cornice(0.12, 0.06), M.stone(0x7c7060), [0, 0.62, 0.4], { caps: true });
    for (const x of [-0.24, 0.08, 0.3]) m.lathe([[0.1, 0], [0.12, 0.03], [0.09, 0.1], [0.085, 0.36], [0.11, 0.4], [0.09, 0.42], [0.06, 0.36]], M.stone(0x8a4a30), { at: [x, 0.72, 0.2], sides: 12 });
  } else if (kind === 1) {
    m.cyl(0.02, 1.7, M.steel(0x8a8f8e), { at: [0, 0, 0.2] });
    for (const [y, l] of [[1.1, 0.9], [1.3, 0.7], [1.5, 0.5]]) m.cyl(0.009, l, M.steel(0x8a8f8e), lying(l, [0, y, 0.2]));
    m.lathe([[0, 0], [0.12, 0.02], [0.24, 0.09], [0.25, 0.1], [0.12, 0.035], [0, 0.015]], M.paint(0xa8a694), { at: [0.3, 0.7, 0.25], rot: [62, 24, 0], sides: 18 });
    m.tube([[0, 0.75, 0.2], [0.3, 0.7, 0.24]], 0.012, iron);
    m.tube([[0, 0.6, 0.2], [-0.4, 0.2, 0.18], [-0.5, 0, 0.16]], 0.008, M.rubber(0x14171a), { sides: 4 });
  } else if (kind === 2) {
    const wood = M.wood(0x8a7a5c, { wear: 0.7 });
    front(m, 0.8, 0.6, 0.35, [-0.24, 0, 0.24].map((x) => archHole(x, 0.2, 0.13, 0.2)), wood, [0, 0.1, 0]);
    pane(m, 0.7, 0.3, M.rubber(0x100e0c), [0, 0.28, 0.02]);
    m.box(0.95, 0.03, 0.5, M.stone(0x5c3226), { at: [0, 0.74, 0.2], rot: [22, 0, 0] });
    slab(m, 0.8, 0.025, 0.46, wood, [0, 0.26, 0]);
  } else if (kind === 3) {
    m.lathe([[0, 0], [0.4, 0], [0.42, 0.03], [0.42, 0.75], [0.4, 0.78], [0.2, 0.94], [0, 0.96]], M.wood(0x6e543a, { wear: 0.8 }), { at: [0, 0.32, 0.36], sides: 16 });
    for (const y of [0.45, 0.72, 0.98]) m.lathe([[0.42, 0], [0.432, 0.01], [0.432, 0.03], [0.42, 0.04]], iron, { at: [0, y, 0.36], sides: 16 });
    for (const [x, z] of [[-0.28, 0.12], [0.28, 0.12], [-0.28, 0.62], [0.28, 0.62]]) m.box(0.06, 0.34, 0.06, iron, { at: [x, 0, z] });
  } else {
    for (const [x, s] of [[-0.35, 1], [0.05, 0.8], [0.4, 1.15]]) {
      m.lathe([[0, 0], [0.1, 0], [0.14, 0.22], [0.12, 0.22], [0, 0.18]], M.stone(0x8a4a30), { at: [x, 0, 0.2], scale: s, sides: 12 });
      bush(m, 0.24 * s, 0.4 * s, 0.24 * s, [x, 0.18 * s, 0.2], 12, x > 0 ? 0x7a6a3a : 0x5a6a38);
    }
  }
});

/** Where two houses meet: quoins up the edge. `bent` for joints on a curve. */
export const quoins = prop((m, h: number, w: number, color: number) => {
  const mat = M.stone(color, { wear: 0.5 });
  const n = Math.max(2, Math.round(h / 0.36));
  slab(m, w - 0.05, h, D + 0.02, mat, [0, 0, 0], { bevel: 0.01 });
  for (let i = 0; i < n; i++) slab(m, w + (i % 2 ? 0 : 0.12), h / n - 0.02, D + 0.045, mat, [0, (i * h) / n + 0.01, 0], { bevel: 0.014 });
});

/** Narrow pilaster strip in the colour of the house, for joints within one house */
export const lisene = prop((m, h: number, p: HousePaint) => {
  slab(m, 0.24, h, D + 0.05, trimOf(p), [0, 0, 0], { bevel: 0.014 });
  slab(m, 0.32, 0.5, D + 0.09, footOf(p), [0, 0, 0], { bevel: 0.02 });
  moulding(m, 0.36, PROFILE.cornice(0.16, 0.08), trimOf(p), [0, h - 0.16, D + 0.05], { caps: true });
});

/** Rounded street corner: a corner column with a base and capital, `r` thick */
export const cornerColumn = prop((m, h: number, r: number, p: HousePaint) => {
  const trim = trimOf(p);
  m.lathe([[r + 0.1, 0], [r + 0.1, 0.5], [r + 0.05, 0.58], [r + 0.04, 0.66], [r, 0.72], [r, h - 0.4], [r + 0.04, h - 0.34], [r + 0.03, h - 0.26], [r + 0.12, h - 0.1], [r + 0.12, h]], trim, { sides: 20, crease: 30 });
  m.lathe([[r + 0.104, 0.02], [r + 0.112, 0.06], [r + 0.112, 0.42], [r + 0.104, 0.46]], footOf(p), { sides: 20 });
  for (const y of [1.6, 2.7]) if (y < h - 0.8) m.lathe([[r, 0], [r + 0.02, 0.01], [r + 0.02, 0.05], [r, 0.06]], M.paint(p.door, { wear: 0.6 }), { at: [0, y, 0], sides: 20 });
});

/** Low wall along a drop: plinth, panels, a coping to lean on */
export const parapet = prop((m, w: number, h: number, p: HousePaint) => {
  const d = 0.12;
  slab(m, w, h - 0.1, d, wallOf(p), [0, 0, 0]);
  slab(m, w, Math.min(0.4, h * 0.3), d + 0.05, footOf(p), [0, 0, 0]);
  const y0 = Math.min(0.4, h * 0.3) + 0.12;
  if (h - y0 > 0.5) for (const x of [-w / 4, w / 4]) fielded(m, w / 2 - 0.2, h - y0 - 0.3, trimOf(p), [x, y0, d], { rim: 0.05, rise: 0.025 });
  moulding(m, w, PROFILE.sill(0.16, d + 0.1), trimOf(p), [0, h - 0.14, 0]);
});

/** Handrail beside stairs: follows a rise of `slope` metres over the bay */
export const stairRail = prop((m, w: number, slope: number) => {
  const y = (x: number): number => 0.95 + slope / 2 + (x / w) * slope;
  m.tube([[-w / 2, y(-w / 2), D + 0.1], [w / 2, y(w / 2), D + 0.1]], 0.026, M.wood(0x7a5634, { wear: 0.8 }));
  for (const x of [-w * 0.32, w * 0.32]) m.tube([[x, y(x) - 0.06, D], [x, y(x) - 0.06, D + 0.1], [x, y(x), D + 0.1]], 0.011, brass, { corner: 0.03, sides: 5 });
});

// ================================================================== the style

interface House {
  paint: HousePaint;
  bays: Bay[];
  gallery: boolean;
  floors: number;
  crown: number;
  /** Stands this far before its neighbours */
  z: number;
}

export interface StreetOptions {
  /** Which bays to dress; default all */
  where?: (bay: WallBay) => boolean;
  houses?: HousePaint[];
  /** Share of houses with a gallery along the first floor */
  galleries?: number;
  /** Bays between two street lamps, at least and at most */
  lamps?: [number, number];
}

/** House fronts on every wall, with doors, shops, galleries, roofs and the ship above them */
export function* streetWalls(stage: Stage, opts: StreetOptions = {}): Steps {
  const rnd = stage.rnd;
  const paints = opts.houses ?? HOUSES;
  const ground = dealer(rnd, GROUND_FRONTS, 6);
  const upper = dealer(rnd, UPPER_FRONTS, 4);
  const nextPaint = dealer(rnd, paints.map((it) => ({ it })), Math.min(3, paints.length - 1));
  const roofs = dealer(rnd, [0, 1, 2, 3, 4].map((it) => ({ it })), 2);
  const lampNow = nowAndThen(rnd, ...(opts.lamps ?? [2, 5]));
  const lampColor = [0x2f4a44, 0x3a3f44, 0x5a2a20];

  for (const line of survey(stage, { where: opts.where })) {
    const houses: House[] = [];
    let house: House | null = null;
    let left = 0;
    for (const b of line.bays) {
      const prev = house?.bays[house.bays.length - 1];
      const turn = prev && (b.right.kind !== 'flat' || Math.abs(prev.h - b.h) > 1.2 || prev.roofed !== b.roofed || Math.abs(prev.baseY - b.baseY) > 0.5);
      if (!house || left <= 0 || turn) {
        left = 2 + Math.floor(rnd() * 3);
        house = { paint: nextPaint(b)!, bays: [], gallery: rnd() < (opts.galleries ?? 0.3), floors: b.h > 13 && rnd() < 0.45 ? 3 : 2, crown: Math.floor(rnd() * 4), z: rnd() < 0.5 ? 0 : 0.05 };
        houses.push(house);
      }
      house.bays.push(b);
      left--;
    }
    for (const h of houses) yield raise(h);
    line.joints.forEach((j) => joint(j, houses));
  }

  function raise(h: House): void {
    const p = h.paint;
    const wide = h.bays.length;
    if (wide < 3 || h.bays.some((b) => !isClear(b, 3.9, 6.2) || Math.abs(b.slope) > 0.3 || b.harm > 0)) h.gallery = false;
    h.bays.forEach((b, i) => {
      const v = Math.floor(rnd() * 12);
      if (b.h < 3) {
        for (const r of around(b, 0, b.h)) fill(b, (w, q) => (b.harm < 2 ? parapet(w, q, p) : plainFront(w, q, p)), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
        return;
      }
      if (b.harm === 2) {
        wreck(b, rnd, Math.min(b.h, 8), { skin: wallOf(p), trim: trimOf(p), depth: D });
        if (b.h > 8) above(b, 8);
        return;
      }
      const hasUpper = b.h >= UPPER + 0.9;
      const g = hasUpper ? GROUND : b.h - 0.32;
      const plain = Math.abs(b.slope) > 0.3 || !b.footed;
      const z = h.z;
      if (isClear(b, 0, g) && !plain) {
        const make = b.w < 1.9 ? null : ground(b);
        if (make) fill(b, (w, q) => make(w, q, p, v), 0, g, { z });
        else fill(b, (w, q) => plainFront(w, q, p, 0.55), 0, g, { z });
        if (make === doorFront && b.footed) b.spot.put(doorstep(1.3, v), (v % 2 ? 1 : -1) * Math.min(0.62, b.w * 0.2), D + z, 0, { solid: false });
        if (make === hallFront && b.footed) b.spot.put(doorstep(2.1, v), 0, D + z, 0, { solid: false });
      } else {
        for (const r of around(b, 0, g)) fill(b, (w, q) => plainFront(w, q, p, r.y0 < 0.1 ? (plain ? 1.1 : 0.55) : 0), r.y0, r.y1, { x0: r.x0, x1: r.x1, z });
        if (plain && b.footed && isClear(b, 0, g)) b.spot.put(stairRail(snap(b.w), snap(Math.abs(b.slope), 0.1) * Math.sign(-b.slope)), 0, z, 0, { solid: false });
      }
      if (b.harm === 1) scar(b, rnd, g, D + z, wallOf(p));
      // String course, with the shop awnings and lamps under it
      if (isClear(b, g, hasUpper ? UPPER : b.h)) fill(b, (w) => course(w, p, snap((hasUpper ? UPPER : b.h) - g, 0.05)), g, hasUpper ? UPPER : b.h, { z });
      let top = UPPER;
      if (hasUpper) {
        const floors = b.h > UPPER + STOREY * 2 + 1.6 ? h.floors - 1 : 1;
        for (let f = 0; f < floors; f++) {
          const y0 = top;
          const y1 = Math.min(y0 + STOREY, b.h - 0.34);
          const low = y1 - y0 < 2.3;
          if (isClear(b, y0, y1) && b.w > 1.9 && !low) {
            const make = h.gallery && f === 0 ? (i % 2 ? upperSash : upperFrench) : upper(b);
            if (make) fill(b, (w, q) => make(w, q, p, v + f * 5), y0, y1, { z });
          } else for (const r of around(b, y0, y1)) fill(b, (w, q) => (low && q > 1.1 && w > 1.9 && r.y1 - r.y0 > 1.1 ? atticFront(w, q, p, v) : plainFront(w, q, p)), r.y0, r.y1, { x0: r.x0, x1: r.x1, z });
          top = y1;
        }
        if (h.gallery) {
          fill(b, (w) => gallery(w, v), UPPER, UPPER + 1, { z });
          if (i % 2 === 0) b.spot.put(underLamp(lampState(rnd)), 0, D + 0.5 + z, 0, { y: UPPER - 0.2, solid: false });
        }
        // Crown: stepped gables rise towards the middle of the house
        const room = b.h - top;
        const kind = room < 1.7 ? 0 : h.crown;
        const rise = Math.min(i, wide - 1 - i, 2);
        if (room > 0.55 && isClear(b, top, top + 0.55)) {
          fill(b, (w) => roofEdge(w, p, kind, rise), top, top + 1, { z, step: 1 });
          const done = top + 0.5 + (kind === 1 ? 0.5 : kind === 2 ? 0.44 + rise * 0.42 : 0.05);
          if (room > 2.8 && rnd() < 0.42) b.spot.put(roofThing(roofs(b)!), (rnd() - 0.5) * b.w * 0.5, 0.02, 0, { y: kind === 1 || kind === 2 ? done : top + 0.54, solid: false });
          top += kind === 1 || kind === 2 ? 0.5 : 0.54;
        } else if (room > 0.1) {
          // Beside a doorway the roof line goes on as a plain band
          const y1 = Math.min(b.h, top + 0.5);
          for (const r of around(b, top, y1)) fill(b, (w, q) => band(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, z });
          top = y1;
        }
        above(b, top);
      }
    });
  }

  /** The ship over the roofs */
  function above(b: Bay, y: number): void {
    if (b.h - y < 0.5) return;
    if (b.h - y < 2.4) {
      if (isClear(b, y, y + 0.9)) fill(b, (w) => cableRun(w, 1 + Math.floor(rnd() * 5)), y + 0.12, y + 0.62, { step: 0.5 });
      return;
    }
    for (const r of around(b, y, b.h, 0.5)) fill(b, (w, q) => shipAbove(w, q, 0x2e3438, 1 + Math.floor(rnd() * 5)), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 1 });
    if (isClear(b, y + 2.2, y + 3.4) && b.h - y > 4) fill(b, (w) => cableRun(w, 1 + Math.floor(rnd() * 5)), y + 2.4, y + 2.9, { step: 0.5 });
  }

  function joint(j: Joint, houses: House[]): void {
    const [l, r] = j.bays;
    const own = (b: Bay | null) => houses.find((h) => b && h.bays.includes(b)) ?? null;
    const a = own(l);
    const b = own(r);
    const p = (a ?? b)!.paint;
    if (j.harm === 2 || j.h < 1) return;
    if (j.h < 3) {
      j.spot.put(lisene(snap(j.h, 0.1), p), 0, -0.12, 0, { solid: false });
      return;
    }
    const top = Math.max(l ? topOf(l) : 0, r ? topOf(r) : 0);
    const h = snap(top, 0.1);
    if (cutThrough(j, 0, top)) return;
    if (j.kind === 'outer') {
      const k = Math.max(0.16, (D + 0.08) / Math.max(0.5, Math.cos((Math.abs(j.bend) * Math.PI) / 360)));
      j.spot.put(cornerColumn(h, snap(Math.min(0.55, k), 0.05), p), 0, 0, 0, { solid: false });
    } else if (a !== b || j.kind === 'end') {
      j.spot.put(quoins(h, 0.34, p.kind === 'brick' ? p.trim : (b ?? a)!.paint.foot), 0, 0, 0, { solid: false });
      if (j.kind !== 'end' && rnd() < 0.6) j.spot.put(drainPipe(h, rnd() < 0.5 ? 0x2c3a3a : p.door), 0, D + 0.05, 0, { solid: false });
    } else if (j.kind === 'inner') j.spot.put(drainPipe(h, 0x2c3a3a), 0, D + 0.1, 0, { solid: false });
    else if (Math.abs(j.bend) > 2 || p.kind === 'steel') j.spot.put(lisene(snap(Math.min(h, GROUND), 0.1), p), 0, 0, 0, { solid: false });
    if (j.footed && j.kind !== 'inner' && j.harm < 2 && lampNow()) {
      const s = lampState(rnd, j.harm ? 0.5 : 0.14);
      if (rnd() < 0.7) j.spot.put(swanLamp(s, lampColor[Math.floor(rnd() * 3)]), 0, D + 0.05, 0, { y: Math.min(3.15, j.h - 0.7), solid: false });
      else j.spot.put(lantern(s), 0, D + 0.05, 0, { y: Math.min(2.5, j.h - 0.7), solid: false });
    }
  }

  /** Height of the panelling in a bay, where its posts must end */
  function topOf(b: Bay): number {
    if (b.h < UPPER + 0.9) return b.h;
    return Math.min(b.h, UPPER + STOREY);
  }
}

/** String course between ground floor and first floor */
export const course = prop((m, w: number, p: HousePaint, h: number) => {
  const trim = trimOf(p);
  slab(m, w, h, D + 0.01, trim, [0, 0, 0], { bevel: 0.008 });
  moulding(m, w, PROFILE.rail(h * 0.42, 0.07), trim, [0, 0, D]);
  moulding(m, w, PROFILE.sill(h * 0.4, 0.13), trim, [0, h * 0.6, D]);
});

/** Plain painted band with a lip, for the roof line beside doorways */
export const band = prop((m, w: number, h: number, p: HousePaint) => {
  slab(m, w, h, D + 0.02, trimOf(p), [0, 0, 0], { bevel: 0.01 });
  if (h > 0.2) moulding(m, w, PROFILE.sill(Math.min(0.14, h * 0.4), 0.16), trimOf(p), [0, h - Math.min(0.14, h * 0.4), D]);
});

/** Low top floor: a pair of small square windows between ground floor and ceiling */
export const atticFront: Front = prop((m, w: number, h: number, p: HousePaint, v: number) => {
  const gh = Math.min(0.85, h - 0.6);
  const gs = [-1, 1].map((s): Gap => ({ x: s * w * 0.22, y: (h - gh) * 0.5, w: 0.66, h: gh }));
  face(m, w, h, p, gs, { foot: 0 });
  gs.forEach((g, i) => sash(m, g, p, { room: (v + i) % 3 ? v + i * 4 : -1, cols: 2, rows: 1, drape: 1 + ((v + i) % 4), head: 'none', light: 0.5 }));
});

// ================================================================== samples

/** Bay-sized modules side by side, to look at one at a time */
export const samples = (): Samples => {
  const [a, b, c, d, e, f] = HOUSES;
  const G = GROUND;
  return {
    'door round': doorFront(3.2, G, a, 0),
    'door hood': doorFront(3.2, G, b, 1),
    window: windowFront(3.2, G, c, 0),
    twin: twinFront(3.2, G, d, 1),
    'shop wool': shopFront(3.2, G, b, 0),
    'shop bakery': shopFront(3.2, G, e, 4),
    'shutter closed': shutterFront(3.2, G, f, 0),
    'shutter half open': shutterFront(3.2, G, a, 1),
    niche: nicheFront(3.2, G, d, 1),
    meters: meterFront(3.2, G, c, 1),
    letters: letterFront(3.2, G, e, 0),
    mural: muralFront(3.2, G, b, 0),
    trellis: trellisFront(3.2, G, a, 0),
    'bay window': bayFront(3.2, G, f, 0),
    'hall door': hallFront(3.2, G, d, 0),
    ghost: ghostFront(3.2, G, b, 0),
    porthole: portFront(3.2, G, c, 2),
    'upper sash': upperSash(3.2, STOREY, a, 0),
    'upper twin': upperTwin(3.2, STOREY, b, 1),
    'upper french': upperFrench(3.2, STOREY, c, 0),
    oriel: upperOriel(3.2, STOREY, d, 0),
    'upper blind': upperBlind(3.2, STOREY, e, 1),
    'upper ghost': upperGhost(3.2, STOREY, b, 1),
    fan: upperFan(3.2, STOREY, f, 0),
    triple: upperTriple(3.2, STOREY, a, 1),
    gallery: { width: 3.2, build: (s) => s.put(gallery(3.2, 1), 0, 0, 0, { y: 0.8, solid: false }) },
    'gallery chair': { width: 3.2, build: (s) => s.put(gallery(3.2, 2), 0, 0, 0, { y: 0.8, solid: false }) },
    'swan lamp': { width: 0.6, build: (s) => s.put(swanLamp('steady', 0x2f4a44), 0, 0, 0, { y: 1.4 }) },
    lantern: { width: 0.4, build: (s) => s.put(lantern('steady'), 0, 0, 0, { y: 1.4 }) },
    'drain pipe': drainPipe(4, 0x2c3a3a),
    'corner column': cornerColumn(4.3, 0.35, a),
    quoins: quoins(4.3, 0.34, 0xc2b698),
    'stepped gable': roofEdge(3.2, b, 2, 1),
    cresting: roofEdge(3.2, a, 3, 0),
    ...Object.fromEntries([0, 1, 2, 3, 4].map((k) => [`roof thing ${k}`, roofThing(k)])),
  };
};
