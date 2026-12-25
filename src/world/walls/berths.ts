import type { Stage, WallBay } from '../stage/stage';
import { M } from '../stage/matter';
import { type Model, prop } from '../stage/model';
import type { Steps } from '../steps';
import { BERTH, type Sleep, berths, podAloft, podBody } from '../props/cryo';
import { coldRiser } from '../props/cryoDeck';
import type { Samples } from '../props/library';
import { cellPrint } from '../props/medicalParts';
import { PEOPLE_COUNT } from '../props/sleeper';
import { CLINIC_PALETTES, type ClinicPaint, clinicLamp, clinicMain, clinicPlain, clinicStairRail } from './clinic';
import { type Bay, type Joint, around, cutThrough, fill, isClear, lampState, nowAndThen, scar, shipAbove, snap, survey, wreck } from './kit';

/**
 * Sleeping decks: the walls are racks, and every berth in them has somebody in it. A lit window, a face, a number.
 * Forty thousand people is a figure; a wall of them, twelve rows up into the dark, is a place.
 */

const PITCH = BERTH.h;
const FOOT = 0.26;
const FRAME = 0x49565d;
const WARM = 0xffb871;

/** One look per part of the map: the shells change colour from ward to ward, the frost with the depth */
export interface BerthLook {
  /** Colour of the pod shells */
  shell: number;
  /** 0 dry, 1 frost on the pipes, 2 icicles on everything */
  cold: 0 | 1 | 2;
  /** Everybody has a night light again */
  lit?: boolean;
  paint?: ClinicPaint;
}

/** Most sleep by their own lamp up where it is warm; far down the light has gone blue, and some have asked for none */
const sleepOf = (k: number, cold: number): Sleep => {
  const q = (k * 37) % 20;
  return q < [15, 11, 6][cold] ? 'warm' : q < [17, 16, 15][cold] ? 'cool' : 'deep';
};

/** A row of icicles that is only ever seen from below or afar: `icicles` in the props is the one to stand next to */
export const rime = prop((m, w: number, len: number, seed: number) => {
  const ice = M.stone(0xb4c8d2, { rough: 0.5 });
  const n = Math.round(w / 0.13);
  for (let i = 0; i < n; i++) {
    const q = ((i * 7919 + seed * 104729) % 97) / 97;
    if (q < 0.2) continue;
    const h = len * (0.18 + 0.82 * q * q);
    m.cyl(0.012 + 0.022 * q, h, ice, { at: [(i + 0.5 + (q - 0.5) * 0.6 - n / 2) * (w / n), 0, (q - 0.5) * 0.06], r2: 0.002, rot: [180, 0, 0], sides: 4, open: true, bevel: 0 });
  }
});

const NIGHT = [0xffb050, 0xffc070, 0xff9a48, 0xffd090, 0xffa860];
/** A small bulb under a paper shade at the foot of a berth. No two are quite the same, because one person made them all. */
const nightLight = prop((m, k: number, view: 'close' | 'near' | 'far') => {
  const sides = view === 'far' ? 5 : 9;
  if (view !== 'far') m.cyl(0.05, 0.02, M.wood(0x6a4a2c), { sides });
  const s = view === 'far' ? 1.5 : 1.15;
  m.lathe([[0.03 * s, 0.02], [(0.062 + k * 0.004) * s, 0.05], [0.052 * s, (0.15 + k * 0.008) * s], [0.03 * s, (0.17 + k * 0.008) * s]], M.glow(NIGHT[k], view === 'far' ? 6 : 4), { sides });
});

/** One deck of a rack, `n` berths across `w` metres. `real` uses the pods one can walk up to. */
const deck = prop((m, w: number, n: number, shell: number, seed: number, cold: number, view: 'close' | 'near' | 'far', light: boolean, lit: boolean = false) => {
  const real = view === 'close';
  const frame = M.paint(FRAME, { wear: 0.6 });
  const step = w / n;
  m.sheet(w, PITCH, M.paint(0x36424a, { wear: 0.4 }), { at: [0, 0, 0.012], cell: view === 'far' ? 2.4 : 1.6 });
  const edge = view === 'far' ? 0 : 0.016;
  m.box(w, 0.12, 0.38, frame, { at: [0, 0, 0.19], bevel: edge });
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * step;
    if (i) m.box(0.07, PITCH, 0.26, frame, { at: [x - step / 2, 0, 0.13], bevel: edge });
    const k = seed * 5 + i * 7;
    // Now and then a berth stands dark: reserved for somebody who was going to be born on the way
    if (k % 23 === 4) {
      m.box(step - 0.2, PITCH - 0.3, 0.02, M.paint(0x14191d), { at: [x, 0.14, 0.02], bevel: 0 });
      m.box(0.5, 0.12, 0.3, M.cloth(0x7a8088), { at: [x, 0.14, 0.2], bevel: 0.03 });
      continue;
    }
    if (real) m.add(podBody(k % PEOPLE_COUNT, shell, 'rack'), { at: [x, 0.13, 0.02] });
    else m.add(podAloft(k % PEOPLE_COUNT, shell, sleepOf(k, lit ? 0 : cold), view === 'far'), { at: [x, 0.13, 0.02] });
    if (lit) m.add(nightLight(k % NIGHT.length, view), { at: [x + (k % 2 ? 0.3 : -0.3), 0.13, 0.5] });
    if (view === 'far') continue;
    cellPrint(m, berths, 8, 8, (seed * 13 + i * 29) % 64, 0.17, 0.085, { at: [x + step / 2 - 0.16, 0.06, 0.382] });
    m.box(0.5, 0.012, 0.03, M.glow(0xbfe0ee, 0.8), { at: [x, PITCH - 0.02, 0.34], bevel: 0 });
  }
  if (light || (lit && seed % 3 !== 0)) m.light([0, lit ? 0.5 : 1.5, 1], WARM, real ? (lit ? 1.6 : 0.9) : lit ? 3 : 1.1, real ? 3.8 : 6);
});

/** Post between two racks with the frosted feed line of its berths */
const post = prop((m, h: number, cold: number) => {
  m.box(0.17, h, 0.36, M.paint(FRAME, { wear: 0.6 }), { at: [0, 0, 0.18], bevel: 0.016 });
  m.tube([[0, 0, 0.4], [0, h, 0.4]], cold ? 0.04 : 0.026, cold ? M.stone(0x9fb2bc, { rough: 0.9 }) : M.steel(0x7d8689), { sides: 7 });
  for (let y = 1.3; y < h; y += PITCH) m.box(0.12, 0.06, 0.1, M.cast(0x33393f), { at: [0, y, 0.38], bevel: 0.01 });
});

/** Service gallery in front of the upper decks: grating, brackets, a rail worn bright */
const gallery = prop((m, w: number) => {
  const iron = M.paint(0x3a454c, { wear: 0.7 });
  const rail = M.steel(0x8a9294, { wear: 0.6 });
  m.box(w, 0.05, 0.72, iron, { at: [0, -0.05, 0.36], bevel: 0.01 });
  m.box(w, 0.13, 0.03, iron, { at: [0, -0.06, 0.72], bevel: 0.008 });
  for (const y of [0.52, 0.98]) m.box(w, 0.035, 0.035, rail, { at: [0, y, 0.7], bevel: 0.008 });
  for (const s of [-0.5, 0]) {
    m.box(0.04, 1, 0.04, iron, { at: [(s + 0.25) * w, 0, 0.7], bevel: 0.006 });
    m.tube([[(s + 0.25) * w, -0.55, 0.38], [(s + 0.25) * w, -0.07, 0.68]], 0.025, iron, { sides: 5 });
  }
});

/** Ladder from one gallery to the next */
const rungs = prop((m, h: number) => {
  const steel = M.steel(0x8a9294, { wear: 0.6 });
  for (const s of [-0.21, 0.21]) m.box(0.04, h, 0.04, steel, { at: [s, 0, 0.56], bevel: 0.006 });
  for (let y = 0.25; y < h; y += 0.3) m.box(0.42, 0.028, 0.028, steel, { at: [0, y, 0.56], bevel: 0 });
});

/** Six fat frosted feed lines with their valves, in place of a column of berths */
const feed = prop((m, w: number, h: number, cold: number) => {
  m.sheet(w, h, M.paint(0x2c373e, { wear: 0.4 }), { at: [0, 0, 0.012], cell: 1.6 });
  const n = Math.max(3, Math.floor(w / 0.42));
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * (w / n);
    const r = [0.13, 0.08, 0.16, 0.1][i % 4];
    m.cyl(r, h, cold ? M.stone([0xa9bcc6, 0x90a5b0, 0xb6c6ce][i % 3], { rough: 0.92 }) : M.paint([0x6f7f86, 0x7d6a44, 0x5d7480][i % 3], { wear: 0.5 }), { at: [x, 0, 0.19], open: true, sides: 9 });
    for (let y = 0.8 + (i % 3) * 0.7; y < h; y += PITCH) m.cyl(r + 0.035, 0.09, M.cast(0x3a4248), { at: [x, y, 0.19], sides: 9, bevel: 0.01 });
  }
  for (let y = 1.7; y < h; y += PITCH * 2) m.box(w, 0.07, 0.05, M.cast(0x33393f), { at: [0, y, 0.37], bevel: 0.01 });
});

export interface BerthOptions {
  where?: (bay: WallBay) => boolean;
  look: (bay: WallBay) => BerthLook;
  /** Share of the ground floor that is berths and not ward furniture. Default 0.7 */
  share?: number;
  /** Draw close-up pods in this bay's lowest deck; default wherever the wall has a floor */
  close?: (bay: WallBay) => boolean;
}

export function* berthWalls(stage: Stage, opts: BerthOptions): Steps {
  const rnd = stage.rnd;
  const share = opts.share ?? 0.7;
  const main = clinicMain(rnd);
  const lampNow = nowAndThen(rnd, 2, 4);
  let nth = 0;
  for (const line of survey(stage, { where: opts.where })) {
    let run = 0;
    let ward = false;
    let k = Math.floor(rnd() * 40);
    for (const b of line.bays) {
      if (run-- <= 0) {
        ward = !ward && rnd() < (1 - share) * 1.6;
        run = ward ? 1 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 4);
      }
      yield bay(b, ward, k++);
    }
    line.joints.forEach((j) => joint(j));
  }

  function bay(b: Bay, ward: boolean, k: number): void {
    const { shell, cold, paint, lit } = opts.look(b);
    const p = paint ?? CLINIC_PALETTES[1];
    const plain = (y0: number, y1: number, foot: boolean): void => {
      for (const r of around(b, y0, y1)) fill(b, (w, q) => clinicPlain(w, q, p, foot && r.y0 < 0.1), r.y0, r.y1, { x0: r.x0, x1: r.x1 });
    };
    let y = 0;
    const sloped = Math.abs(b.slope) > 0.3;
    if (b.h < 3) return plain(0, b.h, b.footed);
    if (b.harm === 2) {
      y = Math.min(b.h, FOOT + PITCH * 2);
      wreck(b, rnd, y, { skin: M.paint(shell, { wear: 0.6 }), trim: M.paint(FRAME, { wear: 0.6 }), depth: 0.3 });
    } else if (sloped && b.footed) {
      y = Math.min(b.h, FOOT + PITCH);
      plain(0, y, true);
      if (isClear(b, 0, y)) b.spot.put(clinicStairRail(snap(b.w), snap(Math.abs(b.slope), 0.1) * Math.sign(-b.slope), p), 0, 0, 0, { solid: false });
    } else if (ward && b.footed && b.w > 1.9 && b.h > 4.4 && isClear(b, 0, FOOT + PITCH * 2)) {
      y = FOOT + PITCH * 2;
      const make = main(b);
      fill(b, (w, q) => (make ? make(w, q, p, k % 12) : clinicPlain(w, q, p, true)), 0, y);
      if (lampNow()) b.spot.put(clinicLamp(lampState(rnd, 0.2, 0.14), p), 0, 0.265, 0, { y: y - 0.4, solid: false });
    } else if (b.footed) {
      plain(0, FOOT, true);
      y = FOOT;
    }
    const n = Math.max(1, Math.round(b.w / 1.12));
    // One column in eleven carries the cold and not the sleepers
    const pipes = k % 11 === 6 && isClear(b, y, b.h) && b.w > 1.4;
    const top = y;
    let j = Math.round((y - FOOT) / PITCH);
    for (; y + PITCH <= b.h + 0.01; y += PITCH, j++) {
      if (pipes) continue;
      const real = b.footed && y < 1 && (opts.close?.(b) ?? true);
      const seed = (k * 3 + j * 5) % 12;
      const light = real ? nth++ % 2 === 0 : (k * 2 + j * 3) % 7 === 0;
      if (isClear(b, y, y + PITCH)) fill(b, (w) => deck(w, n, shell, seed, cold, real ? 'close' : y < 5.5 ? 'near' : 'far', light, lit), y, y + PITCH, { step: PITCH });
      else plain(y, y + PITCH, false);
      if (j >= 2 && j % 2 === 0) {
        const clear = isClear(b, y - 0.6, y + 1.1);
        if (clear) b.spot.put(gallery(snap(b.w + 0.16)), 0, 0.02, 0, { y: y + 0.06, solid: false });
        if (clear && cold && (k + j) % 3 !== 0) b.spot.put(rime(snap(b.w * 0.9), cold === 2 ? 0.62 : 0.26, (k + j) % 6), 0, 0.66, 0, { y: y - 0.02, solid: false });
        if (clear && (k + j) % 9 === 0 && y + PITCH * 2 <= b.h && isClear(b, y, y + PITCH * 2)) b.spot.put(rungs(snap(PITCH * 2)), 0, 0, 0, { y: y + 0.06, solid: false });
      }
    }
    if (pipes) fill(b, (w, q) => feed(w, q, cold), top, y, { step: 0.5 });
    if (b.h - y > 0.4) for (const r of around(b, y, b.h, 0.4)) fill(b, (w, q) => shipAbove(w, q, 0x39454c, k), r.y0, r.y1, { x0: r.x0, x1: r.x1, step: 0.5 });
    if (b.harm === 1) scar(b, rnd, Math.min(b.h, 4), 0.42, M.paint(shell, { wear: 0.6 }));
  }

  function joint(j: Joint): void {
    if (j.h < 3) return;
    const b = j.bays[0] ?? j.bays[1];
    if (!b) return;
    const { cold } = opts.look(b);
    const low = j.harm === 2 ? FOOT + PITCH * 2 : 0;
    const z = j.kind === 'inner' ? 0.08 : 0;
    if (j.h - low > 1 && !cutThrough(j, low, j.h)) j.spot.put(post(snap(j.h - low, 0.5), cold), 0, z, 0, { y: low, solid: false });
    else if (j.h - low > 8 && !cutThrough(j, 6.2, j.h)) j.spot.put(post(snap(j.h - 6.2, 0.5), cold), 0, z, 0, { y: 6.2, solid: false });
  }
}

/**
 * Tower of sleepers, for standing in the middle of something: eight berths round a mast, `rows` decks high, with a ring
 * gallery on every other deck. 5.6 m across. The foot is all frosted pipes and may stand in water.
 */
export const berthTower = prop((m, rows: number, shell: number, seed: number, lit: boolean = false) => {
  const frame = M.paint(FRAME, { wear: 0.6 });
  const iron = M.paint(0x3a454c, { wear: 0.7 });
  const frost = M.stone(0xa9bcc6, { rough: 0.92 });
  const H = rows * PITCH;
  const R = 1.5;
  const FOOT_H = 2.6;
  m.cyl(R - 0.1, H + FOOT_H + 1.6, M.paint(0x2c373e, { wear: 0.4 }), { sides: 16, open: true });
  m.cyl(2.3, 0.5, iron, { at: [0, FOOT_H - 0.5, 0], sides: 24, bevel: 0.06 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    m.tube([[Math.cos(a) * 1.9, FOOT_H - 0.3, Math.sin(a) * 1.9], [Math.cos(a) * 1.95, 1.2, Math.sin(a) * 1.95], [Math.cos(a) * 2.7, 0, Math.sin(a) * 2.7]], i % 3 ? 0.09 : 0.15, frost, { sides: 7, segments: 5 });
  }
  for (let j = 0; j <= rows; j++) {
    const y = FOOT_H + j * PITCH;
    m.cyl(2.04, 0.14, frame, { at: [0, y, 0], sides: 24, bevel: 0.02 });
    if (j === rows) break;
    for (let i = 0; i < 8; i++) {
      const a = i * 45;
      const rad = (a * Math.PI) / 180;
      const k = seed * 5 + i * 7 + j * 11;
      if (k % 19 !== 4) m.add(podAloft(k % PEOPLE_COUNT, shell, sleepOf(k, lit ? 0 : 2)), { at: [Math.sin(rad) * 1.48, y + 0.13, Math.cos(rad) * 1.48], rot: [0, a, 0] });
      if (lit) m.add(nightLight(k % NIGHT.length, 'far'), { at: [Math.sin(rad + 0.16) * 1.96, y + 0.14, Math.cos(rad + 0.16) * 1.96] });
      const b = rad + Math.PI / 8;
      m.box(0.1, PITCH, 0.3, frame, { at: [Math.sin(b) * 1.72, y, Math.cos(b) * 1.72], rot: [0, a + 22.5, 0], bevel: 0.012 });
    }
    if (j % 2 === 0 && j > 0) {
      m.cyl(2.75, 0.05, iron, { at: [0, y - 0.02, 0], sides: 24 });
      for (const [h, r] of [[0.52, 0.018], [1, 0.024]] as const) m.tube(Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2) * 2.7, y + h, Math.sin((i / 24) * Math.PI * 2) * 2.7] as [number, number, number]), r, M.steel(0x8a9294, { wear: 0.6 }), { sides: 5, closed: true });
      for (let i = 0; i < 12; i++) m.box(0.035, 1, 0.035, iron, { at: [Math.cos((i / 12) * Math.PI * 2) * 2.7, y, Math.sin((i / 12) * Math.PI * 2) * 2.7], bevel: 0 });
      for (let i = 0; i < 6; i++) {
        const a = i * 60 + seed * 17;
        m.add(rime(1.2, 0.6, (i + j) % 6), { at: [Math.sin((a * Math.PI) / 180) * 2.66, y - 0.02, Math.cos((a * Math.PI) / 180) * 2.66], rot: [0, a, 0] });
      }
    }
    for (const s of [0, 180]) {
      const a = ((s + j * 90 + seed * 40) * Math.PI) / 180;
      m.light([Math.sin(a) * 3, y + 1.4, Math.cos(a) * 3], WARM, lit ? 4 : 1.3, 7);
    }
  }
  // Collar and hoses up into the roof
  m.cyl(2.2, 0.3, iron, { at: [0, FOOT_H + H + 0.14, 0], sides: 24, bevel: 0.05 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    m.tube([[Math.cos(a) * 1.7, FOOT_H + H + 0.4, Math.sin(a) * 1.7], [Math.cos(a) * 1.8, FOOT_H + H + 1.8, Math.sin(a) * 1.8], [Math.cos(a) * 0.9, FOOT_H + H + 4, Math.sin(a) * 0.9]], 0.11, i % 2 ? frost : M.rubber(0x30363a), { sides: 7, segments: 6 });
  }
  m.solid(5.4, H + FOOT_H, 5.4);
});

export const samples = (): Samples => ({
  'berths deck': deck(3.4, 3, 0x5d7480, 3, 0, 'close', true),
  'berths deck far': deck(3.4, 3, 0x76897c, 5, 2, 'far', true),
  'berths gallery': gallery(3.2) as Model,
  'berths feed': feed(2.4, 7, 1),
  'berths tower': berthTower(3, 0x5d7480, 2),
  'berths riser': coldRiser(3, 0.1),
});
