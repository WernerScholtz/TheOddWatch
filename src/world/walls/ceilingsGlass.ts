import { hangingVines } from '../props/plantWild';
import { mix } from '../props/organic';
import { M } from '../stage/matter';
import { type V3, prop } from '../stage/model';
import { print } from '../stage/prints';
import type { Stage } from '../stage/stage';
import { type LampState, growLamp, lanternLamp } from './ceilingsLamps';
import { type CeilingOptions, Overlay, type Underside, hash, levels } from './ceilingsPlan';
import { type Bay, collars, facing, inSkylight, insetBay, rib, sheetOf, vaultOf, webOf } from './ceilingsWeb';
import type { V2 } from './kit2';

/**
 * Greenhouse roofs: iron ribs with panes between them, vaulted over halls of any shape. The dusk outside is as real
 * as the crew could make it. Panes are green with age, some are broken, and whatever was at hand went over the holes.
 */
export interface GlassRoofOptions extends CeilingOptions {
  /** Metres that the roof springs below the ceiling at the walls. Default a quarter of the hall's height, at most 7 */
  rise?: number;
  /** Paint of the ribs */
  iron?: number;
  /** Colour of the light outside, on the side of the sun and away from it */
  dusk?: [number, number];
  /** Way to the sun (world x, z) */
  sun?: V2;
  /** Share of broken and patched panes. Default 0.1 */
  broken?: number;
  /** Vines that found the holes. Default true */
  vines?: boolean;
  /** Width of the panes at the wall, metres. Default 2.6 */
  pane?: number;
}

const GRID = 4;
/** Sixteen dirty panes: 0 to 9 ordinary, 10 to 12 mossy, 13 leaves, 14 a cat, 15 cracked */
const PANES = print('ceil-panes', 640, 640, (g, w, _h, rnd) => {
  const s = w / GRID;
  for (let i = 0; i < GRID * GRID; i++) {
    g.save();
    g.beginPath();
    g.rect((i % GRID) * s, Math.floor(i / GRID) * s, s, s);
    g.clip();
    g.translate((i % GRID) * s, Math.floor(i / GRID) * s);
    const base = g.createLinearGradient(0, 0, s * 0.4, s);
    const bright = 212 + rnd() * 30;
    base.addColorStop(0, `rgb(${bright},${bright - 8},${bright - 26})`);
    base.addColorStop(1, `rgb(${bright - 36},${bright - 34},${bright - 38})`);
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    // Rain that ran down in lines for two hundred years of cleaning days
    for (let k = 0; k < 16; k++) {
      const x = rnd() * s;
      const l = s * (0.3 + rnd() * 0.7);
      const c = g.createLinearGradient(0, 0, 0, l);
      c.addColorStop(0, `rgba(64,72,44,${0.1 + rnd() * 0.2})`);
      c.addColorStop(1, 'rgba(64,72,44,0)');
      g.fillStyle = c;
      g.fillRect(x, 0, 1 + rnd() * 5, l);
    }
    const moss = i >= 10 && i <= 12 ? 1 : 0.36;
    for (let k = 0; k < 150 * moss; k++) {
      const edge = Math.pow(rnd(), 2.6) * s * (0.16 + moss * 0.34);
      const along = rnd() * s;
      const side = Math.floor(rnd() * 4);
      const [x, y] = side === 0 ? [along, s - edge] : side === 1 ? [edge, along] : side === 2 ? [s - edge, along] : [along, edge * 0.5];
      g.fillStyle = `rgba(${34 + rnd() * 30},${48 + rnd() * 34},${22 + rnd() * 14},${0.05 + rnd() * 0.13})`;
      g.beginPath();
      g.arc(x, y, 5 + rnd() * 17, 0, 7);
      g.fill();
    }
    if (i === 13 || i === 4 || i === 7) for (let k = 0; k < (i === 13 ? 26 : 5); k++) {
      g.save();
      g.translate(rnd() * s, s * (i === 13 ? 0.35 + rnd() * 0.6 : rnd()));
      g.rotate(rnd() * 6);
      g.fillStyle = `rgba(${58 + rnd() * 40},${40 + rnd() * 20},18,${0.55 + rnd() * 0.35})`;
      g.beginPath();
      g.ellipse(0, 0, 5 + rnd() * 4, 2.4 + rnd() * 1.6, 0, 0, 7);
      g.fill();
      g.restore();
    }
    if (i === 14) {
      // Somebody's cat, asleep where it is warm
      g.fillStyle = 'rgba(38,30,26,0.86)';
      g.beginPath();
      g.ellipse(s * 0.5, s * 0.55, 27, 20, 0.2, 0, 7);
      g.ellipse(s * 0.36, s * 0.42, 12, 11, 0, 0, 7);
      g.fill();
      for (const q of [0.31, 0.4]) {
        g.beginPath();
        g.moveTo(s * q - 5, s * 0.38);
        g.lineTo(s * q, s * 0.29);
        g.lineTo(s * q + 6, s * 0.37);
        g.fill();
      }
      g.strokeStyle = 'rgba(38,30,26,0.86)';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(s * 0.66, s * 0.62);
      g.quadraticCurveTo(s * 0.62, s * 0.8, s * 0.38, s * 0.68);
      g.stroke();
    }
    if (i === 15) {
      g.strokeStyle = 'rgba(250,246,230,0.75)';
      g.lineWidth = 1.6;
      for (let k = 0; k < 8; k++) {
        let [x, y, a] = [s * 0.4, s * 0.56, k * 0.8 + rnd() * 0.4];
        g.beginPath();
        g.moveTo(x, y);
        for (let q = 0; q < 7; q++) {
          a += (rnd() - 0.5) * 0.6;
          x += Math.cos(a) * 16;
          y += Math.sin(a) * 16;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    }
    g.restore();
  }
});

/** What is left in the frame of a broken pane */
const SHARDS = print('ceil-shards', 192, 192, (g, w, _h, rnd) => {
  for (let side = 0; side < 4; side++) {
    g.save();
    g.translate(w / 2, w / 2);
    g.rotate((side * Math.PI) / 2);
    g.translate(-w / 2, -w / 2);
    let x = 0;
    while (x < w) {
      const l = 12 + rnd() * 34;
      const tall = 6 + rnd() * rnd() * 62;
      const c = 150 + rnd() * 60;
      g.fillStyle = `rgba(${c},${c - 6},${c - 34},0.72)`;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + l, 0);
      g.lineTo(x + l * (0.2 + rnd() * 0.6), tall);
      g.fill();
      x += l * 0.8;
    }
    g.restore();
  }
});

const BOARDS = [0x6a5438, 0x7a6448, 0x5a4630].map((c) => M.wood(c, { wear: 0.8 }));
const TIN = M.steel(0x6e7472, { wear: 0.9, rough: 0.5 });
const TARP = [0x3f5a62, 0x7a5a30, 0x4e5a3c].map((c) => M.cloth(c, { wear: 0.7 }));
const NIGHT = M.paint(0x0d1012, { rough: 0.95, wear: 0.1 });

/** Little winch that opens a row of roof lights */
const ventWinch = prop((m, iron: number) => {
  const mat = M.cast(iron, { wear: 0.6 });
  m.box(0.16, 0.2, 0.12, mat, { at: [0, -0.2, 0], bevel: 0.02 });
  m.cyl(0.16, 0.03, mat, { at: [0, -0.12, 0.08], rot: [90, 0, 0], sides: 16, bevel: 0 });
  m.tube([[0.15, -0.12, 0.1], [0.14, -1.6, 0.1], [-0.02, -2.1, 0.1], [-0.14, -1.6, 0.1], [-0.15, -0.12, 0.1]], 0.009, M.steel(0x5a6062, { wear: 0.8 }), { sides: 3 });
});

const channel = (hex: number, s: number): number => (hex >> s) & 255;
const blend = (a: number, b: number, t: number, k = 1): number => [16, 8, 0].reduce((n, s) => n | (Math.min(255, Math.round(mix(channel(a, s), channel(b, s), t) * k)) << s), 0);

/** Iron and glass over every hall that asks for it */
export function glassRoof(stage: Stage, opts: GlassRoofOptions = {}): Underside {
  const [holed] = levels(stage, opts.where, 'hall');
  const level = holed.bare();
  const high = level.y;
  const widest = level.widest;
  const rise = Math.min(opts.rise ?? Math.min(7, high * 0.26), high - 6);
  const shape = vaultOf(level, rise, Math.max(5, Math.min(26, widest * 0.94)));
  const over = new Overlay(stage, level.y);
  const paint = opts.iron ?? 0x2a4a3c;
  const iron = M.paint(paint, { wear: 0.75, rough: 0.6 });
  const [near, far] = opts.dusk ?? [0xff9244, 0x7f8ed0];
  const [sx, sz] = opts.sun ?? [-1, 0.3];
  const sl = Math.hypot(sx, sz) || 1;
  const span = Math.hypot(stage.terrain.halfW, stage.terrain.halfD) * 0.75;
  /** Panes that lean towards the sun are brighter, wherever they are */
  const warm = (x: number, z: number, n: V3 = [0, -1, 0]): number => Math.max(0, Math.min(1, 0.5 + (x * sx + z * sz) / sl / span / 2.6 - ((n[0] * sx + n[2] * sz) / sl) * 0.75));
  const pane = opts.pane ?? 2.6;
  const web = webOf(shape, pane, pane * 0.95);

  // Dim glass behind the seams, so that no gap is ever a hole
  sheetOf(over, shape, M.glow(blend(far, near, 0.45, 0.6), 0.3), 0.09, holed);
  const broken = (opts.broken ?? 0.1) * (opts.density ?? 1);
  let cats = 0;
  let vines = 0;
  for (const b of web.bays) {
    if (b.q.some((k) => inSkylight(holed, k.p[0], k.p[2], 0))) continue;
    const n = facing(b);
    const h = hash(b.i * 3 + b.line, b.k * 7 + 1, b.line);
    const torn = Math.max(0, 1 - b.hive / 14) * 0.7;
    const t = warm(b.x, b.z, n);
    const v = hash(b.i, b.k, 3);
    if (h > broken + torn) {
      let kind = v < 0.72 ? Math.floor((v / 0.72) * 10) : v < 0.9 ? 10 + Math.floor(((v - 0.72) / 0.18) * 3) : v < 0.965 ? 13 : 15;
      if (cats === 0 && b.k >= 2 && b.k <= 4 && b.w > pane * 0.8 && v > 0.5) {
        kind = 14;
        cats++;
      }
      const u0 = (kind % GRID) / GRID;
      const v0 = 1 - (Math.floor(kind / GRID) + 1) / GRID;
      const e = 0.004;
      const flip = hash(b.i, b.k, 8) > 0.5 && kind !== 14;
      over.picture(PANES, insetBay(b, 0, 0), n, { glow: mix(1.05, 1.8, t) * (0.88 + hash(b.i, b.k, 6) * 0.2), tint: blend(far, near, t), uv: flip ? [u0 + 0.25 - e, v0 + e, u0 + e, v0 + 0.25 - e] : [u0 + e, v0 + e, u0 + 0.25 - e, v0 + 0.25 - e] });
      continue;
    }
    // A hole, and what somebody did about it
    over.quad(NIGHT, insetBay(b, 0, -0.03), n);
    const fix = torn > 0.15 ? 0.9 : hash(b.i, b.k, 11);
    if (fix < 0.36) {
      const q = insetBay(b, 0.04, 0.03);
      const boards = 4 + Math.floor(v * 2);
      for (let k = 0; k < boards; k++) {
        if (hash(b.i + k, b.k, 13) > 0.88) continue;
        const cut = (s: number, c: number): V3 => [0, 1, 2].map((i) => (q[0][i] * (1 - s) + q[1][i] * s) * (1 - c) + (q[3][i] * (1 - s) + q[2][i] * s) * c + n[i] * hash(k, b.i) * 0.03) as V3;
        const [c0, c1] = [k / boards + 0.012, (k + 1) / boards - 0.012];
        const skew = (hash(k, b.k, 2) - 0.5) * 0.05;
        over.quad(BOARDS[k % 3], [cut(-0.03, c0 + skew), cut(1.03, c0 - skew), cut(1.03, c1 - skew), cut(-0.03, c1 + skew)], n);
      }
    } else if (fix < 0.58) over.quad(TIN, insetBay(b, 0.12, 0.05), n);
    else if (fix < 0.78) {
      // Tarpaulin, sagging under its own puddle
      const q = insetBay(b, -0.08, 0.05);
      const m = TARP[Math.floor(v * 3) % 3];
      const c = [0, 1, 2].map((i) => (q[0][i] + q[1][i] + q[2][i] + q[3][i]) / 4 + n[i] * 0.34) as V3;
      for (let k = 0; k < 4; k++) {
        const [a, d] = [q[k], q[(k + 1) % 4]];
        const e = [0, 1, 2].map((i) => (a[i] + d[i]) / 2 - c[i]) as V3;
        const l = Math.hypot(e[0], e[2]) || 1;
        const side: V3 = [n[0] * 0.9 + (e[0] / l) * 0.42, n[1] * 0.9, n[2] * 0.9 + (e[2] / l) * 0.42];
        over.tri(m, [a, d, c], [side, side, n]);
      }
    } else {
      over.picture(SHARDS, insetBay(b, 0.02, 0.02), n);
      if (opts.vines !== false && torn < 0.3 && vines < 26 && b.w > 1.4) {
        over.hang(hangingVines(1.8, 2.2 + Math.round(v * 3), hash(b.i, b.k, 17) > 0.6 ? 0xc8788c : null, 1 + (vines % 3)), b.x, b.z, hash(b.i, 3) * 360, (b.q[0].p[1] + b.q[2].p[1]) / 2);
        vines++;
      }
    }
  }

  // Bars: every rib, with a heavy one every eighth, and purlins between them
  const edges = webEdges(web.bays);
  for (const [a, c] of edges) if (!inSkylight(holed, a.p[0], a.p[2], 0.2) && !inSkylight(holed, c.p[0], c.p[2], 0.2)) rib(over, iron, [a, c], 0.075, 0.11, -0.02);
  for (const r of web.ribs) {
    const open = r.knots.filter((k) => !inSkylight(holed, k.p[0], k.p[2], 0.1));
    if (r.rank < 2) rib(over, iron, open, 0.09, 0.15, -0.02);
    else {
      rib(over, iron, open, 0.07, 0.52, 0);
      const flange = open.map((k) => ({ p: [k.p[0] + k.n[0] * 0.5, k.p[1] + k.n[1] * 0.5, k.p[2] + k.n[2] * 0.5] as V3, n: k.n }));
      rib(over, iron, flange, 0.26, 0.045);
    }
  }
  for (const [a, c] of web.spine) if (!inSkylight(holed, a.p[0], a.p[2], 0.1)) rib(over, iron, [a, c], 0.42, 0.2, -0.1);
  collars(over, shape, holed, NIGHT, iron);

  // Gutter where the roof meets the wall, on a painted sill
  const y = -rise - 0.12;
  for (const line of level.lines(0.12)) {
    over.sweep(line, [[-0.5, y - 0.42], [0.34, y - 0.42], [0.4, y - 0.34], [0.4, y - 0.18], [-0.5, y - 0.18]], M.paint(blend(paint, 0x8a8c78, 0.35), { wear: 0.7 }), 0, { bevel: 0.015 });
    over.sweep(line, [[0.02, y - 0.18], [0.36, y - 0.16], [0.52, y - 0.02], [0.55, y + 0.16], [0.6, y + 0.18], [0.6, y + 0.2], [0.5, y + 0.2], [0.44, y + 0.06], [0.1, y + 0.02]], iron, 0, { bevel: 0.01, crease: 50 });
  }

  // Dusk that falls through
  for (const p of level.spots(9.5, 2.2, 30)) {
    if (inSkylight(holed, p.x, p.z, 1)) continue;
    const t = warm(p.x, p.z);
    const e = shape.y(p.d);
    over.light(p.x, e - 0.8, p.z, blend(0xa8b0d0, 0xffb47c, t), mix(3, 5.4, t) * (high > 20 ? 1.35 : 1), high * 1.15, [sx / sl * -0.45, -0.88, sz / sl * -0.45]);
  }
  if (opts.lamps !== false) {
    let k = 0;
    for (const p of level.spots(17, 3)) {
      const drop = Math.max(1.2, high + shape.y(p.d) - 9.2);
      const state: LampState = hash(p.x, p.z) > 0.82 ? 'faulty' : 'lit';
      if (!holed.clear(p.x, p.z, 1.2, drop - shape.y(p.d))) continue;
      const d = Math.round(drop * 5) / 5;
      over.hang(k % 3 === 1 ? lanternLamp(d, state) : growLamp(2.4, d, state, 0xffc8a8), p.x, p.z, hash(p.z, p.x) * 180, shape.y(level.at(p.x, p.z)) - 0.1);
      if (k % 4 === 2) over.hang(ventWinch(paint), p.x + 2, p.z, 0, shape.y(level.at(p.x + 2, p.z)) - 0.1);
      k++;
    }
  }
  over.done();
  return (x, z) => level.y + shape.y(level.at(x, z)) - 0.1;
}

/** Every edge between two purlin points once */
function webEdges(bays: Bay[]): Array<[Bay['q'][0], Bay['q'][0]]> {
  const seen = new Set<string>();
  const out: Array<[Bay['q'][0], Bay['q'][0]]> = [];
  const id = (p: V3): string => `${Math.round(p[0] * 8)},${Math.round(p[2] * 8)}`;
  for (const b of bays) {
    for (const [a, c] of [[b.q[0], b.q[1]], [b.q[3], b.q[2]]]) {
      const key = [id(a.p), id(c.p)].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push([a, c]);
    }
  }
  return out;
}
