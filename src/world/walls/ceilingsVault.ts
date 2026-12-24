import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { print } from '../stage/prints';
import type { Stage } from '../stage/stage';
import { type LampState, globeLamp, ringLamp } from './ceilingsLamps';
import { type CeilingOptions, Overlay, type Underside, evenly, hash, levels } from './ceilingsPlan';
import { type Knot, collars, facing, inSkylight, insetBay, rib, sheetOf, vaultOf, webOf } from './ceilingsWeb';

/**
 * The bridge deck's pride: a coffered vault in navy and brass that follows every curve of the galleries, with the
 * stars of the old sky in gold leaf. Lit from behind the cornice, so that the gold is the last thing to go dark.
 */
export interface VaultOptions extends CeilingOptions {
  /** Metres that the vault springs below the ceiling at the walls. Default a fifth of the hall's height, at most 5 */
  rise?: number;
  /** Colours: field of the coffers, frame between them, metal */
  field?: number;
  frame?: number;
  brass?: number;
  /** Gold stars on the coffers. Default true */
  stars?: boolean;
  /** Width of a coffer at the wall, metres. Default 3.2 */
  coffer?: number;
  /** Light behind the cornice */
  glow?: number;
}

const SHEETS = 3;
/** Nine pieces of a star chart in gold leaf, rubbed thin here and there */
const STARS = print('ceil-gold-stars', 768, 768, (g, w, _h, rnd) => {
  const s = w / SHEETS;
  const gold = (a: number): string => `rgba(214,172,92,${a})`;
  for (let i = 0; i < SHEETS * SHEETS; i++) {
    const ox = (i % SHEETS) * s;
    const oy = Math.floor(i / SHEETS) * s;
    g.save();
    g.beginPath();
    g.rect(ox, oy, s, s);
    g.clip();
    g.translate(ox, oy);
    const star = (x: number, y: number, r: number, rays: number): void => {
      g.fillStyle = gold(0.95);
      g.beginPath();
      for (let k = 0; k < rays * 2; k++) g.lineTo(x + Math.cos((k / rays) * Math.PI) * (k % 2 ? r * 0.36 : r), y + Math.sin((k / rays) * Math.PI) * (k % 2 ? r * 0.36 : r));
      g.fill();
    };
    // Arcs of the chart run through every sheet
    g.strokeStyle = gold(0.35);
    g.lineWidth = 1.6;
    for (const r of [s * 0.8, s * 1.25]) {
      g.beginPath();
      g.arc(s * (i % 2 ? -0.3 : 1.3), s * 1.2, r, 0, 7);
      g.stroke();
    }
    if (i === 4) {
      // The sun they left
      star(s / 2, s / 2, 62, 16);
      g.strokeStyle = gold(0.9);
      g.lineWidth = 4;
      g.beginPath();
      g.arc(s / 2, s / 2, 74, 0, 7);
      g.stroke();
    } else {
      const n = 5 + Math.floor(rnd() * 3);
      const pts: Array<[number, number]> = [];
      let [x, y, a] = [s * (0.18 + rnd() * 0.2), s * (0.2 + rnd() * 0.5), rnd() - 0.5];
      for (let k = 0; k < n; k++) {
        pts.push([x, y]);
        a += (rnd() - 0.5) * 1.7;
        x = Math.max(24, Math.min(s - 24, x + Math.cos(a) * s * 0.17));
        y = Math.max(24, Math.min(s - 24, y + Math.sin(a) * s * 0.17));
      }
      g.strokeStyle = gold(0.62);
      g.lineWidth = 2;
      g.beginPath();
      pts.forEach((p) => g.lineTo(...p));
      g.stroke();
      pts.forEach((p, k) => star(...p, k === 1 ? 15 : 8 + rnd() * 4, k === 1 ? 8 : 5));
    }
    for (let k = 0; k < 22; k++) {
      g.fillStyle = gold(0.4 + rnd() * 0.5);
      g.beginPath();
      g.arc(rnd() * s, rnd() * s, 1 + rnd() * 1.6, 0, 7);
      g.fill();
    }
    // Leaf that has come off
    g.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 26; k++) {
      g.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.6})`;
      g.beginPath();
      g.ellipse(rnd() * s, rnd() * s, 2 + rnd() * 13, 1 + rnd() * 5, rnd() * 3, 0, 7);
      g.fill();
    }
    g.restore();
  }
});

/** Bracket under a main rib. Its back is at z = 0, its top at y = 0. */
const corbel = prop((m, frame: number, brass: number) => {
  const wood = M.paint(frame, { wear: 0.35, rough: 0.4 });
  const metal = M.polished(brass, { rough: 0.3, wear: 0.4 });
  m.plate([[0, 0], [0.72, 0], [0.72, -0.16], [0.56, -0.24], [0.42, -0.42], [0.26, -0.86], [0.16, -1.12], [0, -1.16]], 0.42, wood, { at: [-0.21, 0, 0], rot: [0, -90, 0], bevel: 0.025 });
  m.box(0.56, 0.07, 0.82, wood, { at: [0, 0, 0.4], bevel: 0.02 });
  m.box(0.6, 0.03, 0.86, metal, { at: [0, 0.07, 0.42], bevel: 0.008 });
  m.box(0.3, 0.05, 0.02, metal, { at: [0, -0.12, 0.725], bevel: 0 });
  m.lathe([[0, 0], [0.05, 0.02], [0.075, 0.07], [0.04, 0.12], [0, 0.13]], metal, { at: [0, -1.24, 0.1], sides: 10 });
});

/** Boss where ribs meet */
const boss = prop((m, brass: number) => {
  const metal = M.polished(brass, { rough: 0.3, wear: 0.4 });
  m.lathe([[0, -0.34], [0.06, -0.32], [0.1, -0.24], [0.26, -0.2], [0.34, -0.12], [0.5, -0.08], [0.54, 0]], metal, { sides: 20 });
});

/** Coffers over every hall that asks for them */
export function vaultCeiling(stage: Stage, opts: VaultOptions = {}): Underside {
  const [holed] = levels(stage, opts.where, 'hall');
  const level = holed.bare();
  const high = level.y;
  const rise = Math.min(opts.rise ?? Math.min(5, high * 0.2), high - 6);
  const shape = vaultOf(level, rise, Math.max(4.5, Math.min(14, level.widest * 0.9)), -0.5);
  const over = new Overlay(stage, level.y);
  const paint = opts.frame ?? 0x25364a;
  const metal = opts.brass ?? 0xc0943f;
  const frame = M.paint(paint, { wear: 0.35, rough: 0.38 });
  const step = M.paint(shade(paint, 0.72), { wear: 0.25, rough: 0.5 });
  const fields = [1, 0.86, 1.14].map((k) => M.paint(shade(opts.field ?? 0x2c527a, k), { wear: 0.3, rough: 0.46 }));
  const brass = M.polished(metal, { rough: 0.34, wear: 0.45 });
  const gap = opts.coffer ?? 3.2;
  const web = webOf(shape, gap, gap * 0.94);
  const glow = opts.glow ?? 0xffc078;

  sheetOf(over, shape, step, 0.36, holed);
  const DEEP = -0.3;
  for (const b of web.bays) {
    if (b.q.some((k) => inSkylight(holed, k.p[0], k.p[2], 0))) continue;
    const n = facing(b);
    const flat = b.w < 1 || b.h < 1;
    const e0 = insetBay(b, 0, 0);
    if (flat) {
      over.quad(frame, e0, n);
      continue;
    }
    const e1 = insetBay(b, 0.3, 0);
    const e2 = insetBay(b, 0.35, 0.02);
    const e3 = insetBay(b, 0.52, DEEP);
    const mid = e3.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4] as V3, [0, 0, 0] as V3);
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      over.quad(frame, [e0[k], e0[j], e1[j], e1[k]], n);
      over.quad(brass, [e1[k], e1[j], e2[j], e2[k]], n);
      const c = [0, 1, 2].map((i) => mid[i] - (e3[k][i] + e3[j][i]) / 2) as V3;
      const l = Math.hypot(...c) || 1;
      over.quad(step, [e2[k], e2[j], e3[j], e3[k]], [c[0] / l, c[1] / l, c[2] / l]);
    }
    const v = hash(b.i, b.k, b.line);
    const near = Math.max(0, 1 - b.hive / 13);
    if (hash(b.i, b.k, 4) < near * 0.7) {
      // Boards fallen out near a breach: laths and dark
      over.quad(LATH, e3, n);
      continue;
    }
    over.quad(fields[Math.floor(v * 3)], e3, n);
    if (opts.stars === false || hash(b.i, b.k, 7) > 0.9) continue;
    const s = v < 0.05 ? 4 : [0, 1, 2, 3, 5, 6, 7, 8][Math.floor(hash(b.i, b.k, 9) * 8)];
    const u0 = (s % SHEETS) / SHEETS;
    const v0 = 1 - (Math.floor(s / SHEETS) + 1) / SHEETS;
    over.picture(STARS, insetBay(b, 0.6, DEEP + 0.012), n, { uv: [u0 + 0.004, v0 + 0.004, u0 + 0.329, v0 + 0.329] });
  }

  // Main ribs stand on brackets and carry two brass lines
  const lines = level.lines(0.35);
  for (const r of web.ribs) {
    if (r.rank < 2) continue;
    const open = r.knots.filter((k) => !inSkylight(holed, k.p[0], k.p[2], 0.1));
    rib(over, frame, open, 0.5, 0.42, -0.1);
    const shift = (o: number): Knot[] => open.map((k, i) => {
      const [a, b] = [open[Math.max(0, i - 1)], open[Math.min(open.length - 1, i + 1)]];
      const l = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]) || 1;
      return { p: [k.p[0] - ((b.p[2] - a.p[2]) / l) * o + k.n[0] * 0.41, k.p[1] + k.n[1] * 0.41, k.p[2] + ((b.p[0] - a.p[0]) / l) * o + k.n[2] * 0.41], n: k.n };
    });
    if (open.length > 1) for (const o of [-0.17, 0.17]) rib(over, brass, shift(o), 0.07, 0.035);
    const k = r.knots[0];
    if (r.i < 1000 && holed.at(k.p[0], k.p[2]) > 0) {
      const away = level.away(k.p[0], k.p[2]);
      over.hang(corbel(paint, metal), k.p[0] - away[0] * 0.34, k.p[2] - away[1] * 0.34, (Math.atan2(away[0], away[1]) * 180) / Math.PI, -rise - 0.66);
    }
  }
  const met: Array<[number, number]> = [];
  for (const [a, c] of web.spine) {
    if (inSkylight(holed, a.p[0], a.p[2], 0.1) || inSkylight(holed, c.p[0], c.p[2], 0.1)) continue;
    rib(over, frame, [a, c], 0.62, 0.3, -0.1);
    if (met.every(([x, z]) => Math.hypot(x - a.p[0], z - a.p[2]) > 6.4)) {
      met.push([a.p[0], a.p[2]]);
      over.hang(boss(metal), a.p[0], a.p[2], 0, a.p[1] - 0.28);
    }
  }
  collars(over, shape, holed, step, brass);

  // Cornice with the light behind it
  const y = -rise - 0.5;
  for (const line of lines) {
    const shifted = { ...line, pts: line.pts.map((p) => ({ ...p, x: p.x - p.nx * 0.35, z: p.z - p.nz * 0.35 })) };
    over.sweep(shifted, [[-0.4, y - 0.72], [0.1, y - 0.72], [0.14, y - 0.6], [0.2, y - 0.56], [0.22, y - 0.42], [0.34, y - 0.3], [0.5, y - 0.24], [0.54, y - 0.12], [0.66, y - 0.08], [0.66, y + 0.06], [0.58, y + 0.06], [0.52, y - 0.06], [-0.3, y - 0.06]], frame, 0, { bevel: 0.014 });
    over.sweep(shifted, [[0.65, y - 0.05], [0.69, y - 0.04], [0.69, y + 0.02], [0.65, y + 0.03]], brass, 0, { bevel: 0, ends: false });
    over.sweep(shifted, [[0.21, y - 0.55], [0.25, y - 0.53], [0.25, y - 0.45], [0.21, y - 0.43]], brass, 0, { bevel: 0, ends: false });
    evenly(shifted, 4.8).forEach((p, i, all) => {
      if (i === all.length - 1 && line.closed) return;
      const alive = hash(i, all.length, 3) > 0.12 && level.hive(p.x, p.z) > 8;
      const [x, z] = [p.x + p.nx * 0.4, p.z + p.nz * 0.4];
      over.hang(coveTube(alive ? glow : 0), x, z, (Math.atan2(p.nx, p.nz) * 180) / Math.PI, y - 0.04);
      if (alive && i % 2 === 0) over.uplight(p.x + p.nx * 1.6, p.z + p.nz * 1.6, glow, 3.4, 13);
    });
  }

  // What the gold gives back
  for (const p of level.spots(11, 1.6, 9, true)) over.uplight(p.x, p.z, glow, 3, 14);
  if (opts.lamps !== false) {
    for (const p of level.spots(17, 2.6, 12)) {
      const top = shape.y(level.at(p.x, p.z));
      const drop = Math.round(Math.max(1, Math.min(9, high + top - 9)) * 5) / 5;
      const state: LampState = hash(p.x, p.z) > 0.9 ? 'faulty' : 'lit';
      const big = level.at(p.x, p.z) > 5.5;
      if (!holed.clear(p.x, p.z, big ? 2 : 0.8, drop - top)) continue;
      over.hang(big ? ringLamp(drop, 1.7, state) : globeLamp(drop, 3, state), p.x, p.z, hash(p.z, p.x) * 120, top);
    }
  }
  over.done();
  return (x, z) => level.y + shape.y(level.at(x, z)) - 0.1;
}

const LATH = M.wood(0x2c241a, { wear: 0.8, rough: 0.95 });

const coveTube = prop((m, glow: number) => {
  m.cyl(0.03, 4.3, glow ? M.glow(glow, 3) : M.gloss(0x8d897c), { at: [2.15, 0.02, 0], rot: [0, 0, 90], sides: 5, bevel: 0 });
});

const shade = (hex: number, k: number): number => [16, 8, 0].reduce((n, s) => n | (Math.min(255, Math.round(((hex >> s) & 255) * k)) << s), 0);
