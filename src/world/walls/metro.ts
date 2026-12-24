import type { Samples } from '../props/library';
import { type PosterName, posterPrint, posterSize } from '../props/posters';
import { signPrint } from '../props/shops';
import { M } from '../stage/matter';
import { type Model, prop } from '../stage/model';
import { print } from '../stage/prints';
import type { Stage, WallBay } from '../stage/stage';
import { type Bay, type Joint, PROFILE, type Rect, around, bulb, cableRun, cover, cutThrough, dealer, fill, front, isClear, joints, lampState, archHole, minus, moulding, nowAndThen, scar, shipAbove, slab, snap, survey, wreck } from './kit';

/**
 * The metro: cream and bottle green glazed tile with brown courses, the station's name in enamel all the way round,
 * roundels, posters in arched niches and the line map everybody knew by heart.
 */

export interface MetroPaint {
  name: string;
  tile: number;
  dado: number;
  course: number;
  enamel: string;
}

export const METRO_MAIN: MetroPaint = { name: 'Main Street', tile: 0xa39a7e, dado: 0x2c4c42, course: 0x5a2f1e, enamel: '#1f3f38' };

const D = 0.22;
const DADO = 1.35;
const FRIEZE = 3.05;
const GROUND = 3.75;
const UPPER = 4.15;
const STOREY = 4.4;

const TILE = joints('metro-up', 6, 12, { px: [512, 512], shift: 0.5, width: 3, tone: 0.1, chips: 0.05, mortar: 'rgba(40,34,24,0.8)' });
const TILE_LOW = joints('metro-lo', 5, 8, { px: [480, 480], shift: 0, width: 3, tone: 0.12, chips: 0.05, mortar: 'rgba(12,20,16,0.85)' });

const tileMat = (p: MetroPaint) => M.ceramic(p.tile, { rough: 0.24, wear: 0.3 });
const dadoMat = (p: MetroPaint) => M.ceramic(p.dado, { rough: 0.2, wear: 0.3 });
const courseMat = (p: MetroPaint) => M.ceramic(p.course, { rough: 0.24, wear: 0.3 });
const IRON = M.cast(0x23302c, { wear: 0.5 });
const BRASS = M.polished(0x8f7438, { rough: 0.36 });

/** Tiled face with holes: dado, brown courses, joints */
function face(m: Model, w: number, h: number, p: MetroPaint, holes: Array<[number, number, number, number]> = [], dado = true): void {
  const cut = holes.map(([x, y, hw, hh]): Rect => ({ x0: x - hw / 2 - 0.12, x1: x + hw / 2 + 0.12, y0: y - 0.1, y1: y + hh + 0.12 }));
  front(m, w, h, D, holes.map(([x, y, hw, hh]) => archHole(x, y, hw, hh)), tileMat(p));
  const y0 = dado ? Math.min(DADO, h * 0.5) : 0;
  cover(m, TILE, [1.5, 1.5], minus({ x0: -w / 2, x1: w / 2, y0, y1: h }, cut), D);
  if (!dado) return;
  for (const r of minus({ x0: -w / 2, x1: w / 2, y0: 0, y1: y0 }, cut)) {
    const rw = r.x1 - r.x0;
    const x = (r.x0 + r.x1) / 2;
    slab(m, rw, r.y1 - r.y0, 0.02, dadoMat(p), [x, r.y0, D], { bevel: 0.004 });
    cover(m, TILE_LOW, [1.25, 1.25], [r], D + 0.02);
    if (r.y0 < 0.05) moulding(m, rw, PROFILE.skirting(0.18, 0.05), courseMat(p), [x, 0, D + 0.02]);
    if (r.y1 > y0 - 0.02) moulding(m, rw, PROFILE.rail(0.1, 0.05), courseMat(p), [x, y0 - 0.05, D + 0.01]);
  }
}

/** The name of the station in a band of enamel; `h` is the height of the whole ground floor */
function frieze(m: Model, w: number, h: number, p: MetroPaint, named = true): void {
  if (h < FRIEZE + 0.4) return;
  slab(m, w, 0.42, 0.03, M.gloss(parseInt(p.enamel.slice(1), 16), { rough: 0.24 }), [0, FRIEZE, D], { bevel: 0.006 });
  if (named && w > 2) m.print(signPrint(p.name, 620, 96, p.enamel, '#d8cfae'), Math.min(2.4, w - 0.3), Math.min(2.4, w - 0.3) * 0.155, { at: [0, FRIEZE + 0.21, D + 0.032] });
  for (const y of [FRIEZE - 0.05, FRIEZE + 0.42]) slab(m, w, 0.05, 0.05, courseMat(p), [0, y, D], { bevel: 0.012 });
}

export const metroPlain = prop((m, w: number, h: number, p: MetroPaint, foot: boolean) => {
  face(m, w, h, p, [], foot);
  frieze(m, w, h, p, false);
});

export const metroName = prop((m, w: number, h: number, p: MetroPaint) => {
  face(m, w, h, p);
  frieze(m, w, h, p);
});

/** Round enamel sign with the name across it */
export const metroRoundel = prop((m, w: number, h: number, p: MetroPaint) => {
  face(m, w, h, p);
  frieze(m, w, h, p, false);
  m.lathe([[0.36, 0], [0.62, 0], [0.64, 0.02], [0.62, 0.05], [0.37, 0.05], [0.35, 0.03]], M.gloss(0x9a3a20, { rough: 0.22 }), { at: [0, 2.2, D + 0.02], rot: [90, 0, 0], sides: 40 });
  m.box(1.62, 0.32, 0.05, M.gloss(parseInt(p.enamel.slice(1), 16), { rough: 0.22 }), { at: [0, 2.04, D + 0.07], bevel: 0.012 });
  m.print(signPrint(p.name, 520, 96, p.enamel, '#e0d8bc'), 1.52, 0.28, { at: [0, 2.2, D + 0.097] });
  for (const s of [-1, 1]) m.cyl(0.018, 0.02, BRASS, { at: [s * 0.75, 2.2, D + 0.094], rot: [90, 0, 0], sides: 8 });
});

/** Two posters in an arched niche with a lamp of its own */
export const metroNiche = prop((m, w: number, h: number, p: MetroPaint, a: PosterName) => {
  face(m, w, h, p, [[0, 0.62, 1.5, 2.2]]);
  frieze(m, w, h, p, false);
  slab(m, 1.5, 2.2, 0.03, courseMat(p), [0, 0.62, 0], { bevel: 0 });
  const [pw, ph] = posterSize(a);
  const k = Math.min(1.2 / pw, 1.7 / ph);
  m.print(posterPrint(a), pw * k, ph * k, { at: [0, 1.58, 0.04] });
  m.box(1.62, 0.07, 0.34, M.stone(0x6f6a5c), { at: [0, 0.56, D - 0.08], bevel: 0.015 });
  m.box(0.5, 0.03, 0.05, M.glow(0xffdca0, 2), { at: [0, 2.62, 0.1], bevel: 0.006 }).light([0, 2.3, D + 0.4], 0xffcf90, 1.1, 4.4);
});

const LINE = ['Aft Gate', 'Dockside', 'Market', 'Main Street', 'The Pond', 'Cryo', 'Bridge'];
/** The line, with one stop somebody has added in chalk */
const linePrint = print('metro-line', 1024, 300, (g, w, h) => {
  g.fillStyle = '#c4b994';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1f3f38';
  g.lineWidth = 6;
  g.strokeRect(10, 10, w - 20, h - 20);
  g.lineWidth = 16;
  g.strokeStyle = '#9a3a20';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(70, 190);
  g.lineTo(330, 190);
  g.lineTo(400, 150);
  g.lineTo(w - 70, 150);
  g.stroke();
  g.font = '600 26px Georgia, serif';
  LINE.forEach((s, i) => {
    const x = 70 + (i * (w - 140)) / (LINE.length - 1);
    const y = x < 330 ? 190 : x > 400 ? 150 : 190 - ((x - 330) / 70) * 40;
    g.fillStyle = '#c4b994';
    g.strokeStyle = '#26221a';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(x, y, 13, 0, 7);
    g.fill();
    g.stroke();
    g.save();
    g.translate(x + 4, y - 26);
    g.rotate(-0.5);
    g.fillStyle = '#26221a';
    g.fillText(s, 0, 0);
    g.restore();
  });
  g.fillStyle = '#e8e4d4';
  g.strokeStyle = '#e8e4d4';
  g.lineWidth = 4;
  g.setLineDash([9, 7]);
  g.beginPath();
  g.moveTo(w - 70, 164);
  g.quadraticCurveTo(w - 90, 230, w - 190, 236);
  g.stroke();
  g.font = 'italic 24px "Comic Sans MS", "Marker Felt", cursive';
  g.fillText('home', w - 260, 244);
});
export const metroMap = prop((m, w: number, h: number, p: MetroPaint) => {
  face(m, w, h, p);
  frieze(m, w, h, p, false);
  const W = Math.min(2.7, w - 0.3);
  m.box(W + 0.12, W * 0.293 + 0.12, 0.05, IRON, { at: [0, 1.62, D + 0.02], bevel: 0.015 }).print(linePrint, W, W * 0.293, { at: [0, 1.68 + W * 0.1465, D + 0.05] });
  m.tube([[-W / 2 + 0.1, 2.78, D], [-W / 2 + 0.1, 2.84, D + 0.24], [W / 2 - 0.1, 2.84, D + 0.24], [W / 2 - 0.1, 2.78, D]], 0.014, BRASS, { sides: 6, corner: 0.05 });
  m.box(W * 0.8, 0.05, 0.07, IRON, { at: [0, 2.8, D + 0.24] }).box(W * 0.78, 0.012, 0.05, M.glow(0xffe2b0, 2), { at: [0, 2.79, D + 0.24], bevel: 0 }).light([0, 2.5, D + 0.4], 0xffd8a0, 1.2, 4);
});

/** Staff door */
export const metroDoor = prop((m, w: number, h: number, p: MetroPaint, v: number) => {
  face(m, w, h, p, [[0, 0, 1.2, 2.5]]);
  frieze(m, w, h, p, false);
  const leaf = M.paint(0x3f5a4c, { metal: 0.05, wear: 0.6 });
  m.box(1.2, 2.5, 0.05, leaf, { at: [0, 0, 0.03] });
  for (const y of [0.2, 1.15]) m.box(0.84, 0.75, 0.02, leaf, { at: [0, y, 0.085], bevel: 0.01 });
  m.box(0.36, 0.05, 0.03, BRASS, { at: [0.3, 1.04, 0.1] }).ball(0.035, BRASS, { at: [0.46, 1.06, 0.12], sides: 10 });
  m.print(signPrint(['Staff', 'Pumps', 'Lost umbrellas', 'Night shift'][v % 4], 300, 80, '#c4b994', '#26221a'), 0.6, 0.16, { at: [0, 2.08, 0.112] });
});

const HIGH_VENT = (m: Model, x: number, y: number): void => {
  m.lathe([[0.42, 0], [0.5, 0], [0.52, 0.03], [0.5, 0.07], [0.42, 0.07]], BRASS, { at: [x, y, D], rot: [90, 0, 0], sides: 30 });
  for (let i = -4; i <= 4; i++) m.box(Math.sqrt(0.18 - (i * 0.09) ** 2) * 2, 0.02, 0.05, IRON, { at: [x, y + i * 0.09, D + 0.02], rot: [30, 0, 0], bevel: 0 });
};

/** First floor: blind arches of tile, a vent or a clock in every other one */
export const metroUpper = prop((m, w: number, h: number, p: MetroPaint, v: number) => {
  front(m, w, h, D, [archHole(0, 0.55, w * 0.7, h - 1.1)], tileMat(p));
  const r = { x0: -w * 0.35 - 0.14, x1: w * 0.35 + 0.14, y0: 0.45, y1: h - 0.42 };
  cover(m, TILE, [1.5, 1.5], minus({ x0: -w / 2, x1: w / 2, y0: 0, y1: h }, [r]), D);
  slab(m, w * 0.7, h - 1.1, 0.02, dadoMat(p), [0, 0.55, 0], { bevel: 0 });
  cover(m, TILE_LOW, [1.25, 1.25], [{ x0: -w * 0.35, x1: w * 0.35, y0: 0.55, y1: h - 0.55 }], 0.021);
  moulding(m, w * 0.7 + 0.3, PROFILE.sill(0.12, 0.12), courseMat(p), [0, 0.45, D]);
  if (v % 3 === 0) HIGH_VENT(m, 0, h * 0.52);
});

const crown = prop((m, w: number, h: number, p: MetroPaint) => {
  slab(m, w, h, D, courseMat(p), [0, 0, 0], { bevel: 0.004 });
  moulding(m, w, PROFILE.cornice(h, 0.16), courseMat(p), [0, 0, D]);
});

/** Iron rib between two bays, with a foot and a collar */
const rib = prop((m, h: number, p: MetroPaint, bracket: boolean) => {
  m.box(0.34, h, 0.2, IRON, { at: [0, 0, D + 0.06], bevel: 0.02 }).box(0.46, 0.4, 0.3, M.stone(0x5f5a4e), { at: [0, 0, D + 0.08], bevel: 0.03 }).box(0.2, h - 0.8, 0.04, M.paint(p.course, { wear: 0.5 }), { at: [0, 0.6, D + 0.17], bevel: 0.01 });
  for (let y = 0.7; y < h - 0.3; y += 0.45) for (const s of [-1, 1]) m.cyl(0.018, 0.016, IRON, { at: [s * 0.13, y, D + 0.16], rot: [90, 0, 0], sides: 6, bevel: 0 });
  if (!bracket) return;
  m.tube([[0, h - 0.9, D + 0.16], [0, h - 0.5, D + 0.5], [0, h - 0.05, D + 0.66]], 0.035, IRON, { sides: 7 });
});
const lamp = prop((m, state: 'steady' | 'faulty' | 'dark') => {
  m.tube([[0, 0, D], [0, 0.18, D + 0.2], [0, 0.06, D + 0.42]], 0.018, BRASS, { sides: 7 }).ball(0.15, bulb(0xffd9a0, 2.6, state), { at: [0, -0.1, D + 0.42], sides: 16 }).cyl(0.07, 0.05, BRASS, { at: [0, 0.02, D + 0.42], sides: 14 });
  if (state !== 'dark') m.light([0, -0.12, D + 0.55], 0xffcf94, state === 'faulty' ? 1.2 : 2, 7);
});

type Make = (w: number, h: number, p: MetroPaint, v: number) => Model;
const POSTERS: PosterName[] = ['mind the doors', 'tram', 'pond', 'skating', 'coffee', 'choir', 'red lamps', 'earth'];
const MODULES: Array<{ it: Make; weight?: number }> = [
  { it: (w, h, p) => metroName(w, h, p) },
  { it: (w, h, p) => metroRoundel(w, h, p) },
  { it: (w, h, p, v) => metroNiche(w, h, p, POSTERS[v % POSTERS.length]) },
  { it: (w, h, p) => metroMap(w, h, p) },
  { it: (w, h, p, v) => metroDoor(w, h, p, v) },
  { it: (w, h, p, v) => metroNiche(w, h, p, POSTERS[(v + 3) % POSTERS.length]) },
];

export interface MetroOptions {
  where?: (bay: WallBay) => boolean;
  paint?: MetroPaint;
}

/** Dresses walls as a metro station */
export function metroWalls(stage: Stage, opts: MetroOptions = {}): void {
  const rnd = stage.rnd;
  const p = opts.paint ?? METRO_MAIN;
  const deal = dealer(rnd, MODULES, 3);
  const lampNow = nowAndThen(rnd, 1, 3);
  for (const line of survey(stage, { where: opts.where })) {
    for (const b of line.bays) bay(b);
    line.joints.forEach(joint);
  }

  function bay(b: Bay): void {
    const v = Math.floor(rnd() * 24);
    const parts = (y0: number, y1: number, foot: boolean): void => {
      for (const r of around(b, y0, y1)) fill(b, (w, q) => metroPlain(w, q, p, foot && r.y0 < 0.1), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
    };
    if (b.h < 3) return parts(0, b.h, b.footed);
    if (b.harm === 2) {
      wreck(b, rnd, Math.min(b.h, 7), { skin: tileMat(p), trim: IRON, depth: D });
      if (b.h > 7.4) above(b, 7, v);
      return;
    }
    const two = b.h > UPPER + 2.6;
    const g = two ? GROUND : Math.min(GROUND, b.h);
    const whole = isClear(b, 0, g) && b.footed && Math.abs(b.slope) < 0.3 && b.w > 2.1 && g > FRIEZE + 0.4;
    const make = whole ? deal(b) : null;
    if (make) fill(b, (w, q) => make(w, q, p, v), 0, g);
    else parts(0, g, b.footed);
    if (b.harm === 1) scar(b, rnd, g, D, tileMat(p));
    if (!two) return;
    for (const r of around(b, GROUND, UPPER)) fill(b, (w, q) => crown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });
    const y1 = Math.min(UPPER + STOREY, b.h);
    if (isClear(b, UPPER, y1) && b.w > 1.9) fill(b, (w, q) => metroUpper(w, q, p, v), UPPER, y1);
    else parts(UPPER, y1, false);
    above(b, y1, v);
  }

  function above(b: Bay, y: number, v: number): void {
    if (b.h - y < 0.7) return;
    for (const r of around(b, y, y + 0.4)) fill(b, (w, q) => crown(w, q, p), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.05 });
    for (const r of around(b, y + 0.4, b.h, 0.5)) fill(b, (w, q) => shipAbove(w, q, 0x3a4440, v), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 1 });
    if (v % 4 === 0 && isClear(b, y + 0.6, y + 1.4)) fill(b, (w) => cableRun(w, 1 + (v % 5)), y + 0.7, y + 1.2, { step: 0.5 });
  }

  function joint(j: Joint): void {
    if (j.harm === 2 || j.h < 3) return;
    const h = snap(Math.min(GROUND, j.h), 0.1);
    const z = j.kind === 'inner' ? 0.06 : 0;
    if (!cutThrough(j, 0, h)) j.spot.put(rib(h, p, j.h > UPPER), 0, z, 0, { solid: false });
    if (j.h > UPPER + 2.6 && !cutThrough(j, UPPER, UPPER + STOREY)) j.spot.put(rib(snap(Math.min(STOREY, j.h - UPPER), 0.1), p, false), 0, z, 0, { y: UPPER, solid: false });
    if (j.h > 3.4 && lampNow()) j.spot.put(lamp(lampState(rnd, 0.14, 0.12)), 0, 0.12 + z, 0, { y: 2.7, solid: false });
  }
}

export const samples = (): Samples => ({
  name: metroName(3.2, GROUND, METRO_MAIN),
  roundel: metroRoundel(3.2, GROUND, METRO_MAIN),
  niche: metroNiche(3.2, GROUND, METRO_MAIN, 'pond'),
  map: metroMap(3.2, GROUND, METRO_MAIN),
  door: metroDoor(3.2, GROUND, METRO_MAIN, 2),
  upper: metroUpper(3.2, STOREY, METRO_MAIN, 0),
});
