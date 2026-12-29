import { sectorGates } from '../../game/spawnGates';
import type { Samples } from '../props/library';
import { HIVE } from '../props/hive';
import { blob, clamp, dice, fbm, hang, mark, mix, noise, smooth, strand, taper, tone, waist } from '../props/organic';
import { M, TINT } from '../stage/matter';
import { Model, type V3, prop } from '../stage/model';
import type { Stage, WallBay } from '../stage/stage';
import type { Steps } from '../steps';
import { openingAt } from '../wallChains';
import { type SkinPoint, laySkin, resinTone, wallPose } from './burrowSkin';
import { type Piece, type Walk, walkWalls } from './kit2walk';

/**
 * What the hive does to a wall. `burrowGrowth` creeps over any wall that is already there: thick beside a breach, in
 * fingers and patches further out, with a lamp or a sign still looking out of it. `burrowWalls` is the wall of a
 * tunnel that the hive dug itself: ribs from deck to roof, with a white company panel or torn steel here and there.
 */
export interface BurrowOptions {
  /** Which bays get it. Default: all */
  where?: (bay: WallBay) => boolean;
  /** 0.6 = thin and patchy, 1 = normal, 1.4 = nothing gets out */
  density?: number;
  /** Light in the holes and the buds */
  glow?: number;
  /** 0 = bare resin, 1 = normal: holes, membranes, buds, ropes */
  detail?: number;
}

export interface GrowthOptions extends BurrowOptions {
  /** How far it has crept from a breach, metres. Default 16 */
  reach?: number;
}

export interface BurrowWallOptions extends BurrowOptions {
  /** Share of the bays where a company panel or torn steel shows. Default 0.3 */
  remains?: number;
}

/** Resin that has to be seen from across a hall: lighter and duller than that of the small hive props */
const RIND = M.flesh(0x383233, { rough: 0.24 });
/** Near a breach it is as dark as the breach */
const FRESH = M.flesh(0x2c2627, { rough: 0.2 });
const ROPE = M.flesh(0x2c2422, { rough: 0.2 });

/** Columns to a rib, and their width */
const RIB = 6;
const COLUMN = 0.21;

// ------------------------------------------------------------------ things that sit in the skin

/**
 * Lip and throat in the resin, `rx` x `ry` half axes; the skin round it stands `out` metres proud. `kind` 0: open, and
 * something glows at the back. 1: closed by a membrane with something asleep behind it. 2: the membrane has burst.
 */
export const burrowHole = prop((m, rx: number = 0.42, ry: number = 0.55, out: number = 0.26, kind: 0 | 1 | 2 = 0, seed: number = 1, glow: number = HIVE.amber) => {
  const from = mark(m);
  const ring: Array<[number, number]> = [[1.85, out - 0.22], [1.48, out - 0.05], [1.2, out + 0.07], [0.98, out + 0.08], [0.82, out * 0.72], [0.7, out * 0.34], [0.52, 0.03]];
  const lobe = (a: number, k: number): number => 1 + 0.1 * Math.cos(a * 7 + seed) * k + (noise(Math.cos(a) * 1.6 + seed, Math.sin(a) * 1.6, seed) - 0.5) * 0.44;
  m.surface(
    30,
    ring.length - 1,
    (u, v) => {
      const a = u * Math.PI * 2;
      const i = Math.round(v * (ring.length - 1));
      const [r, z] = ring[i];
      // Folds run down into the throat
      const k = r * lobe(a, i > 1 ? 1 : 0.4);
      return [Math.cos(a) * rx * k, Math.sin(a) * ry * k, z + 0.035 * Math.cos(a * 7 + seed) * (i > 0 && i < 5 ? 1 : 0)];
    },
    RIND,
    { closeU: true, size: [(rx + ry) * 4, 0.12] }
  );
  tone(m, from, (_x, _y, z) => 0.16 + 1.3 * smooth(0.02, out + 0.16, z));
  const d = dice(seed + 3);
  const disc = (k: number, z: number, mat: Parameters<typeof blob>[3], bulge: number): void => {
    m.surface(16, 3, (u, v) => {
      const a = -u * Math.PI * 2;
      const r = k * v * lobe(a, 0.6);
      return [Math.cos(a) * rx * r, Math.sin(a) * ry * r, z + bulge * (1 - v * v)];
    }, mat, { closeU: true, size: [1, 1] });
  };
  const back = mark(m);
  disc(0.72, 0.02, M.glow(glow, kind === 1 ? 0.5 : 0.36, 'pulse'), 0.015);
  tone(m, back, (x, y) => 0.02 + 0.98 * Math.pow(clamp(1 - Math.hypot(x / rx + 0.1, y / ry - 0.12) / 0.62), 1.6));
  if (kind === 1) {
    // Something curled up, with its back to us
    blob(m, [rx * 0.05, -ry * 0.12, out * 0.45], [rx * 0.42, ry * 0.42, 0.07], HIVE.deep, { sides: 10, rings: 7, lump: 0.2, seed });
    blob(m, [-rx * 0.16, ry * 0.32, out * 0.45], [rx * 0.24, ry * 0.18, 0.06], HIVE.deep, { sides: 8, rings: 6, lump: 0.15, seed: seed + 1 });
    disc(0.94, out * 0.7, HIVE.membrane, 0.12);
    for (let i = 0; i < 6; i++) {
      const a = ((i + d()) / 6) * Math.PI * 2;
      const b = a + (d() - 0.5) * 1.4;
      const at = (r: number, t: number): V3 => [Math.cos(mix(a, b, t)) * rx * r, Math.sin(mix(a, b, t)) * ry * r, out * 0.7 + 0.125 * (1 - r * r)];
      strand(m, [at(0.96, 0), at(0.6, 0.4), at(0.2, 1)], taper(0.016, 0.003), HIVE.sinew, { sides: 4, segs: 6 });
    }
  } else {
    for (let i = 0; i < (kind === 2 ? 5 : 3); i++) {
      const a = ((i + d() * 0.8) / (kind === 2 ? 5 : 3)) * Math.PI * 2;
      const p = (r: number, b: number, z: number): V3 => [Math.cos(b) * rx * r, Math.sin(b) * ry * r, z];
      if (kind === 2) {
        const w = d.between(0.35, 0.7);
        const l = d.between(0.25, 0.6);
        m.surface(4, 4, (u, v) => {
          const q = p(1 - l * v, a + (u - 0.5) * w * (1 - v * 0.7), out * 0.85 + v * 0.06);
          return [q[0], q[1] - v * v * 0.1, q[2] + Math.sin(u * 7) * 0.02 * v];
        }, HIVE.membrane, { sway: (_u, v) => v * 0.2 });
      } else strand(m, [p(0.92, a, out * 0.8), p(0.2, a + 0.6, out * 0.6), p(0.9, a + 2.2 + d(), out * 0.75)], waist(0.03, 0.009, 0.03, 3), HIVE.resin, { sides: 4, segs: 9, lump: 0.3, seed: i });
    }
  }
  m.light([0, 0, out + 0.25], glow, kind === 1 ? 1.6 : 1.1, 5);
});

/** Buds pushing out of a skin; their tips let a little light through */
export const budCluster = prop((m, n: number = 4, color: number = HIVE.amber, seed: number = 1) => {
  const d = dice(seed + 17);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + d();
    const q = i === 0 ? 0 : 0.12 + 0.07 * Math.sqrt(i);
    const r = (i === 0 ? 0.13 : 0.1) * d.between(0.6, 1.15);
    const [x, y] = [Math.cos(a) * q * 1.3, Math.sin(a) * q * 1.6];
    const tip: V3 = [-12 - y * 60, x * 90, 0];
    blob(m, [x, y, r * 0.5], [r, r, r * 1.5], RIND, { sides: 7, rings: 5, lump: 0.24, seed: seed + i, rot: tip });
    blob(m, [x * 1.15, y * 1.15 - 0.01, r * 1.35], [r * 0.62, r * 0.62, r * 0.95], HIVE.husk, { sides: 6, rings: 4, seed: i, rot: tip });
    blob(m, [x * 1.15, y * 1.15, r * 1.5], r * 0.3, M.glow(color, 0.9, 'pulse'), { sides: 5, rings: 3 });
  }
  m.light([0, 0, 0.45], color, 0.45, 2.8);
});

const CELL = M.ceramic(0xc4c8cb, { rough: 0.28, wear: 0.12 });
const SEAM = M.steel(0x1c2024, { rough: 0.8, wear: 0.3 });

/** White panel of the company's corridor that the hive has not covered yet. Centre at the origin, back at z = 0. */
export const cellPanel = prop((m, w: number = 2.2, h: number = 2.4, seed: number = 1, live: boolean = false) => {
  const d = dice(seed + 23);
  const t = h * d.between(0.36, 0.62);
  m.box(w, h, 0.03, SEAM, { at: [0, -h / 2, 0.015], bevel: 0 });
  // A corner has broken away
  const s = seed % 2 ? 1 : -1;
  const [cx, cy] = [w * d.between(0.2, 0.42), t * d.between(0.25, 0.5)];
  const low: Array<[number, number]> = [[-w / 2, 0], [w / 2, 0], [w / 2, t - cy], [w / 2 - cx * 0.35, t - cy * 0.72], [w / 2 - cx * 0.5, t - cy * 0.3], [w / 2 - cx, t], [-w / 2, t]];
  m.plate(s > 0 ? low : low.map(([x, y]): [number, number] => [-x, y]).reverse(), 0.07, CELL, { at: [0, -h / 2, 0.03], bevel: 0.012 });
  m.box(w, h - t - 0.012, 0.07, CELL, { at: [0, -h / 2 + t + 0.012, 0.065], bevel: 0.012 });
  m.box(w * 0.86, 0.022, 0.012, live ? M.glow(0x9e6aff, 1.6, 'faulty') : M.gloss(0x2a2634), { at: [0, -h / 2 + t + 0.17, 0.102], bevel: 0 });
  // Studs and a cable behind the broken corner
  m.tube([[s * (w / 2 - 0.1), -h / 2 + t - cy * 0.9, 0.05], [s * (w / 2 - cx * 0.4), -h / 2 + t - cy * 0.5, 0.12], [s * (w / 2 - cx * 0.2), -h / 2 + t - cy * 1.5, 0.15]], 0.012, M.rubber(0x15171a), { sides: 5 });
  if (live) m.light([0, -h / 2 + t + 0.17, 0.4], 0x9e6aff, 0.5, 3);
});

/** Steel ribs of the ship, bent and bitten through, with what is left of the plate between them */
export const tornFrame = prop((m, w: number = 2.2, h: number = 2.6, seed: number = 1) => {
  const d = dice(seed + 29);
  const steel = M.steel(0x5a5f62, { rough: 0.6, wear: 0.8 });
  m.box(w, h, 0.02, M.steel(0x0c0e10, { rough: 1, wear: 0 }), { at: [0, -h / 2, 0.012], bevel: 0 });
  // Eaten through by acid, the edges of the holes black
  const [pw, ph] = [w * 0.68, h * 0.7];
  const bite = (x: number, y: number, r: number, n: number, k: number): Array<[number, number]> =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const e = r * (0.6 + 0.75 * noise(Math.cos(a) * 1.4 + k, Math.sin(a) * 1.4, seed));
      return [x + Math.cos(a) * e, y + Math.sin(a) * e];
    });
  const spots: Array<[number, number, number]> = [[-pw * 0.2, -ph * 0.2, 0.3], [pw * 0.24, ph * 0.02, 0.2], [-pw * 0.14, ph * 0.26, 0.14]];
  const top = Array.from({ length: 7 }, (_, i): [number, number] => [pw * (0.5 - i / 6), ph * (0.5 - 0.34 * noise(i * 1.3, seed) * Math.sin(((i + 0.5) / 7) * Math.PI))]);
  m.plate([[-pw / 2, -ph / 2], [pw / 2, -ph / 2], ...top], 0.03, M.paint(TINT.hull, { wear: 0.9 }), { at: [-w * 0.13, -h * 0.03, 0.05], rot: [0, 0, d.between(-7, 7)], bevel: 0.006, holes: spots.map(([x, y, r], i) => bite(x, y, r, 12, i)) });
  for (const x of [-w * 0.3, w * 0.24]) {
    const y1 = h * d.between(-0.1, 0.4);
    m.box(0.14, y1 + h / 2, 0.02, steel, { at: [x, -h / 2, 0.16], bevel: 0.004 });
    m.box(0.02, y1 + h / 2, 0.12, steel, { at: [x, -h / 2, 0.09], bevel: 0 });
    m.box(0.13, 0.5, 0.02, steel, { at: [x + 0.03, y1 - 0.02, 0.17], rot: [d.between(20, 50), 0, d.between(-24, 24)], bevel: 0.004 });
  }
  for (let i = 0; i < 3; i++) {
    const x = d.between(-0.4, 0.4) * w;
    m.tube([[x, h / 2, 0.06], [x + 0.05, h * 0.1, 0.1], [x + d.between(-0.2, 0.2), -h * d.between(0, 0.2), 0.24], [x + d.between(-0.3, 0.3), -h * 0.3, 0.18]], 0.018, i ? M.rubber(0x17191c) : M.steel(0x7a5a3a), { sides: 5 });
  }
});

// ------------------------------------------------------------------ the field

interface Cut {
  s0: number;
  s1: number;
  y0: number;
  y1: number;
}

/** Doors, windows and rooms along a run, heights in world metres */
function cutsOf(walk: Walk): Cut[] {
  const { run } = walk;
  const out: Cut[] = run.openings.map((o) => ({ s0: Infinity, s1: -Infinity, y0: o.clear[0], y1: o.clear[1] }));
  for (let s = 0; s <= run.length; s += 0.12) {
    const p = run.point(s);
    run.openings.forEach((o, i) => {
      if (!openingAt(o, p.x, p.z, p.seg.face.nx, p.seg.face.nz, 0.2)) return;
      out[i].s0 = Math.min(out[i].s0, s - 0.06);
      out[i].s1 = Math.max(out[i].s1, s + 0.06);
    });
  }
  for (const seg of run.chain.segments) if (seg.window) out.push({ s0: seg.a.s, s1: seg.b.s, y0: Math.max(seg.window.windowBottomY, Math.min(seg.face.b0, seg.face.b1) + 0.8) - 0.3, y1: seg.window.windowTopY + 0.5 });
  return out.filter((h) => h.s1 > h.s0);
}

/** How far what is already on the walls stands out, by place */
class Under {
  private readonly cells = new Map<string, number[]>();
  private readonly list: Stage['fixtures'];

  constructor(stage: Stage) {
    this.list = [...stage.fixtures];
    this.list.forEach((f, i) => {
      const r = f.halfW + 0.3;
      for (let a = Math.floor((f.x - r) / 2); a <= Math.floor((f.x + r) / 2); a++) {
        for (let b = Math.floor((f.z - r) / 2); b <= Math.floor((f.z + r) / 2); b++) {
          const k = `${a},${b}`;
          const c = this.cells.get(k);
          if (c) c.push(i);
          else this.cells.set(k, [i]);
        }
      }
    });
  }

  near(x: number, z: number): Stage['fixtures'] {
    return (this.cells.get(`${Math.floor(x / 2)},${Math.floor(z / 2)}`) ?? []).map((i) => this.list[i]);
  }

  /** Thickness of the cladding and small things here; what stands out further than `most` sticks out of the resin */
  at(x: number, y: number, z: number, nx: number, nz: number, most: number): number {
    let d = 0;
    for (const i of this.cells.get(`${Math.floor(x / 2)},${Math.floor(z / 2)}`) ?? []) {
      const f = this.list[i];
      if (f.nx * nx + f.nz * nz < 0.5 || y < f.y0 - 0.05 || y > f.y1 + 0.05) continue;
      const [dx, dz] = [x - f.x, z - f.z];
      if (Math.abs(dx * f.nz - dz * f.nx) > f.halfW + 0.05 || Math.abs(dx * f.nx + dz * f.nz) > 0.8) continue;
      d = Math.max(d, Math.min(f.depth, most));
    }
    return d;
  }
}

/** A place kept free of skin: a hole, a panel, a lamp that still looks out. `s` along the run, `y` in world metres. */
interface Gap {
  s: number;
  y: number;
  rx: number;
  ry: number;
  round: boolean;
}

interface Strength {
  (x: number, y: number, z: number, over: number, share: number): number;
}

/** A stretch of wall of one height */
interface Span {
  walk: Walk;
  pieces: Piece[];
  s0: number;
  s1: number;
  top: number;
  open: boolean;
  closed: boolean;
}

function spansOf(walk: Walk): Span[] {
  const out: Span[] = [];
  for (const p of walk.pieces) {
    const last = out[out.length - 1];
    const s0 = p.s - p.w / 2;
    if (last && Math.abs(last.s1 - s0) < 0.03 && Math.abs(last.top - p.bay.topY) < 0.3 && last.s1 - last.s0 < 60) {
      last.pieces.push(p);
      last.s1 = p.s + p.w / 2;
    } else out.push({ walk, pieces: [p], s0, s1: p.s + p.w / 2, top: p.bay.topY, open: p.open, closed: false });
  }
  const only = out[0];
  if (out.length === 1 && walk.run.chain.closed && only.s0 < 0.03 && only.s1 > walk.run.length - 0.03) only.closed = true;
  return out;
}

interface Node extends SkinPoint {
  s: number;
  y: number;
  /** Its row */
  j: number;
  out: number;
  /** Coverage before ribs and edges */
  cov: number;
}

class Rind {
  readonly cols: number;
  readonly rows: number[] = [];
  readonly gaps: Gap[] = [];
  /** Row where the skin gets coarser */
  readonly coarse: number;
  private readonly made: Array<Node | undefined> = [];
  private readonly height: number;

  constructor(
    readonly stage: Stage,
    readonly span: Span,
    private readonly under: Under,
    private readonly cuts: Cut[],
    private readonly strength: Strength,
    readonly seed: number,
    /** What stands out further than this pokes through; and the most that the skin itself stands out at trap height */
    readonly most = 0.2,
    readonly cap = 0.45,
    readonly mat = RIND
  ) {
    const len = span.s1 - span.s0;
    this.cols = Math.max(1, Math.round(len / COLUMN / RIB)) * RIB;
    const base = Math.min(...span.pieces.map((p) => p.bay.baseY));
    this.height = Math.max(0.6, span.top - base);
    let y = 0;
    while (y < this.height - 0.2) {
      this.rows.push(y / this.height);
      y += y < 0.6 ? 0.3 : y < 5 ? 0.56 : 1.3;
    }
    this.rows.push(1);
    if (span.open) this.rows.push(1.0001);
    const c = this.rows.findIndex((r) => r * this.height > 5.1);
    this.coarse = c < 0 ? this.rows.length - 1 : c;
  }

  /** Point and normal of the bare wall, the normal turned softly round corners */
  wall(s: number): { x: number; z: number; nx: number; nz: number; base: number } {
    const { run } = this.span.walk;
    const wrap = (v: number): number => (this.span.closed ? ((v % run.length) + run.length) % run.length : clamp(v, this.span.s0, this.span.s1));
    const p = run.point(wrap(s));
    let [nx, nz] = [0, 0];
    for (const o of [-0.36, 0, 0.36]) {
      const { seg, u } = run.segmentAt(wrap(s + o));
      nx += mix(seg.a.nx, seg.b.nx, u);
      nz += mix(seg.a.nz, seg.b.nz, u);
    }
    const l = Math.hypot(nx, nz) || 1;
    return { x: p.x, z: p.z, nx: nx / l, nz: nz / l, base: p.base };
  }

  /** Metres to the nearest door, window or gap; negative inside */
  private away(s: number, y: number, ragged: number): number {
    let d = 9;
    for (const c of this.cuts) d = Math.min(d, Math.max(c.s0 - s, s - c.s1, c.y0 - y, y - c.y1) - 0.06);
    for (const g of this.gaps) {
      let ds = Math.abs(s - g.s);
      if (this.span.closed) ds = Math.min(ds, this.span.walk.run.length - ds);
      if (ds > g.rx + 1 || Math.abs(y - g.y) > g.ry + 1) continue;
      const q = g.round ? (Math.hypot(ds / g.rx, (y - g.y) / g.ry) - 1) * Math.min(g.rx, g.ry) : Math.max(ds - g.rx, Math.abs(y - g.y) - g.ry) + (ragged - 0.5) * 0.9;
      d = Math.min(d, q);
    }
    return d;
  }

  at(i: number, j: number): Node {
    const key = j * (this.cols + 1) + i;
    const had = this.made[key];
    if (had) return had;
    const { span, seed } = this;
    const len = span.s1 - span.s0;
    const si = span.s0 + (i / this.cols) * len;
    const share = Math.min(1, this.rows[j]);
    const p0 = this.wall(si);
    const y0 = mix(p0.base, span.top, share);
    // Ribs wander, but not at the ends, where the next piece goes on
    const free = span.closed ? 1 : Math.min(1, (si - span.s0) / 2.4, (span.s1 - si) / 2.4);
    const s = si + ((fbm(p0.x * 0.3 + 3, y0 * 0.3, p0.z * 0.3) - 0.5) * 1.1 + (noise(p0.x * 0.1, y0 * 0.2, p0.z * 0.1 + 7) - 0.5) * 3.2) * free;
    const w = this.wall(s);
    const y = mix(w.base, span.top, share);
    const over = y - w.base;
    const rib = Math.floor(i / RIB) % (this.cols / RIB);
    const crest = Math.pow(Math.sin(((i % RIB) / RIB) * Math.PI), 0.8);
    // Some swell, some die away and leave a hollow
    const amp = 0.04 + 1.5 * smooth(0.2, 0.85, noise(rib * 1.71 + seed, y * 0.26, seed * 3.1));
    const lump = fbm(w.x * 0.95, y * 0.7, w.z * 0.95 + seed);
    const c = this.strength(w.x, y, w.z, over, share);
    const d = this.away(s, y, fbm(w.x * 1.3 + 40, y * 1.3, w.z * 1.3));
    // Ribs run on where the crust has already ended: these are the fingers
    let e = Math.min(c + 0.62 * crest * amp - 0.22, 1.4);
    e = Math.min(e, d * 3.4);
    const cover = smooth(0, 0.5, e);
    const clad = this.under.at(w.x, y, w.z, w.nx, w.nz, this.most) * smooth(0, 0.55, e);
    const h = span.top - w.base;
    const cove = h > 5.4 && !span.open ? Math.pow(clamp((over - h + 2.4) / 2.4), 1.8) : 0;
    let out = clad + cover * (1 - clad) * (0.03 + 0.33 * crest * amp * (1 - 0.55 * cove) + 0.13 * lump + 0.05 * smooth(0.7, 0.1, d));
    if (over > 1.25 && over < 5.1) out = Math.min(out, this.cap);
    if (h > 2) out += cover * 0.42 * Math.pow(clamp(1 - over / 1.25), 2) * (0.4 + lump);
    if (cove > 0) out += cover * 0.7 * cove * (0.5 + lump);
    let py = y;
    if (span.open && j >= this.rows.length - 2) {
      // Over the top of a wall that ends in the open
      py += cover * 0.1;
      if (j === this.rows.length - 1) out = -0.34;
    }
    if (e <= 0) out = Math.max(-0.03, e * 0.2);
    const high = clamp((0.62 * crest * amp * (1 - 0.45 * cove) + 0.5 * lump) * 1.1 - 0.08);
    const n: Node = {
      s,
      y,
      j,
      out,
      cov: c,
      t: e,
      p: [w.x + w.nx * out, py, w.z + w.nz * out],
      n: j === this.rows.length - 1 && span.open ? [w.nx * 0.3, 0.95, w.nz * 0.3] : [w.nx, 0, w.nz],
      c: resinTone(high * cover, (1 - smooth(0.05, 0.45, e)) * 0.7, fbm(w.x * 0.7, y * 0.5, w.z * 0.7 + 9)),
    };
    this.made[key] = n;
    return n;
  }

  /** The skin's surface at any place, for things that sit on it */
  on(s: number, y: number): Node {
    const i = Math.round(((s - this.span.s0) / (this.span.s1 - this.span.s0)) * this.cols);
    const w = this.wall(s);
    const share = (y - w.base) / Math.max(0.1, this.span.top - w.base);
    let j = 0;
    while (j < this.rows.length - 1 && this.rows[j + 1] <= share) j++;
    return this.at(clamp(i, 0, this.cols), j);
  }

  lay(): number {
    const { span, rows, coarse, cols } = this;
    const low = (p: V3): number => this.stage.terrain.heightAt(p[0], p[2]);
    const uv = (i: number, j: number): [number, number] => [i * COLUMN * 1.6, rows[j] * this.height * 0.15];
    let n = laySkin(this.stage, { mat: this.mat, nu: cols, nv: coarse, at: (i, j) => this.at(i, j), uv, tile: [RIB * 4, 8], over: false, low });
    if (coarse < rows.length - 1) {
      // Every other column up high; its first row lies under the last one of the fine part
      const from = Math.max(0, coarse - 1);
      n += laySkin(this.stage, { mat: this.mat, nu: cols / 2, nv: rows.length - 1 - from, at: (i, j) => this.at(i * 2, j + from), uv: (i, j) => uv(i * 2, j + from), tile: [RIB * 4, 8], over: false, low });
    }
    // Wall traps stand in front of it
    const BANDS = [1.3, 2.5, 3.8, 5.1, 7];
    for (let a = 0; a < cols; a += RIB * 2) {
      const b = Math.min(cols, a + RIB * 2);
      for (let k = 0; k < BANDS.length - 1; k++) {
        let deep = 0;
        for (let j = 0; j < rows.length; j++) {
          const over = rows[j] * this.height;
          if (over < BANDS[k] - 0.2 || over > BANDS[k + 1] + 0.2) continue;
          for (let i = a; i <= b; i++) {
            const q = this.at(i, j);
            if (q.t > 0) deep = Math.max(deep, q.out);
          }
        }
        if (deep < 0.06) continue;
        const w = this.wall(span.s0 + ((a + b) / 2 / cols) * (span.s1 - span.s0));
        this.stage.fixtures.push({ x: w.x, z: w.z, nx: w.nx, nz: w.nz, halfW: ((b - a) * COLUMN) / 2, y0: w.base + BANDS[k], y1: w.base + BANDS[k + 1], depth: deep });
      }
    }
    return n;
  }

  /** Ropes that run up the ribs, threads across the hollows, roots out over the deck */
  ropes(detail: number): void {
    const { cols, rows, coarse, span, seed } = this;
    const ribs = cols / RIB;
    const group = 4;
    for (let g = 0; g < ribs; g += group) {
      const mid = this.at(Math.min(cols, g * RIB + RIB * 2), Math.min(rows.length - 1, 4));
      const m = new Model();
      const o = mid.p;
      const d = dice(seed * 7 + g + Math.abs(Math.round(o[0] * 3 + o[2])));
      const to = (n: Node, up = 0.02): V3 => [n.p[0] - o[0] + n.n[0] * up, n.p[1] - o[1], n.p[2] - o[2] + n.n[2] * up];
      let any = false;
      for (let k = g; k < Math.min(ribs, g + group); k++) {
        const i = k * RIB + RIB / 2;
        if (d() < 0.34 * detail) {
          const j0 = Math.floor(d() * 5);
          const j1 = Math.min(coarse, j0 + 5 + Math.floor(d() * 9));
          const pts: V3[] = [];
          const side = d() > 0.5 ? 1 : -1;
          for (let j = j0; j <= j1; j += 2) {
            const n = this.at(clamp(i + (j % 4 ? side : 0), 0, cols), j);
            if (n.t < 0.12) break;
            pts.push(to(n));
          }
          if (pts.length > 2) {
            any = true;
            const r = d.between(0.022, 0.055);
            strand(m, pts, waist(0.012, r, 0.012, 5), d() > 0.7 ? HIVE.warm : ROPE, { sides: 5, segs: Math.min(12, pts.length * 2), lump: 0.4, seed: k });
          }
        }
        if (k + 1 >= ribs || d() > 0.42 * detail) continue;
        const j = 3 + Math.floor(d() * Math.max(1, coarse - 4));
        const a = this.at(i, Math.min(rows.length - 1, j));
        const b = this.at(Math.min(cols, i + RIB), clamp(j + Math.round((d() - 0.5) * 3), 0, rows.length - 1));
        if (a.t < 0.3 || b.t < 0.3 || a.out < 0.16 || b.out < 0.16) continue;
        any = true;
        // Like the bars of a rib cage, one below the other
        const bars = 2 + Math.floor(d() * 3);
        for (let q = 0; q < bars; q++) {
          const [a1, b1] = [this.at(i, Math.max(0, a.j - q)), this.at(Math.min(cols, i + RIB), clamp(b.j - q + Math.round((d() - 0.5) * 2.6), 0, rows.length - 1))];
          if (a1.t < 0.3 || b1.t < 0.3) break;
          const thick = d.between(0.03, 0.075);
          strand(m, hang(to(a1), to(b1), d.between(-0.16, 0.12), 4, 0.07, k + q), waist(thick, thick * 0.3, thick * 0.9, 2.4), q % 3 === 1 ? HIVE.warm : ROPE, { sides: 4, segs: 5 });
        }
      }
      // Roots
      const n0 = this.at(Math.min(cols, g * RIB + 3 + Math.floor(d() * 12)), 0);
      if (n0.t > 0.5 && d() < 0.55 * detail && Math.abs(this.wall(n0.s + 0.5).base - this.wall(n0.s - 0.5).base) < 0.1) {
        for (let q = 0; q < 2; q++) {
          const l = d.between(0.5, 1.5);
          const turn = (d() - 0.5) * 1.6;
          const pts: V3[] = [];
          let ok = true;
          for (let k = 0; k <= 5; k++) {
            const t = k / 5;
            const f = n0.out * 0.6 + l * t;
            const x = n0.p[0] + n0.n[0] * (f - n0.out) + n0.n[2] * (turn * l * t * t + (q - 0.5) * 0.5 + (noise(k, q, g) - 0.5) * 0.2);
            const z = n0.p[2] + n0.n[2] * (f - n0.out) - n0.n[0] * (turn * l * t * t + (q - 0.5) * 0.5 + (noise(k, q, g) - 0.5) * 0.2);
            const y = this.stage.terrain.heightAt(x, z);
            if (Math.abs(y - n0.p[1]) > 0.1) ok = false;
            pts.push([x - o[0], y - o[1] + 0.02 + 0.14 * Math.pow(1 - t, 3), z - o[2]]);
          }
          if (!ok) continue;
          any = true;
          strand(m, pts, taper(d.between(0.05, 0.09), 0.006, 0.9), q ? HIVE.warm : ROPE, { sides: 5, segs: 10, lump: 0.35, seed: g + q });
        }
      }
      if (any) this.stage.stamp(m, wallPose(o[0], o[1], o[2], 0, 1), { solid: false, low: this.wall(clamp(mid.s, span.s0, span.s1)).base, room: -1, over: false });
    }
  }

  /** Sets a model on the wall: `out` metres in front of it */
  put(model: Model, s: number, y: number, out: number, roll = 0, tip = 0): void {
    const w = this.wall(s);
    this.stage.stamp(model, wallPose(w.x + w.nx * out, y, w.z + w.nz * out, w.nx, w.nz, roll, tip), { solid: false, low: w.base, room: -1, over: false });
  }

  /** Room for something `rx` x `ry` here, away from doors, ends, corners and other such things */
  fits(s: number, y: number, rx: number, ry: number): boolean {
    const { span } = this;
    if (!span.closed && (s - rx < span.s0 + 0.5 || s + rx > span.s1 - 0.5)) return false;
    const [a, b, c] = [this.wall(s - rx), this.wall(s), this.wall(s + rx)];
    if (a.nx * c.nx + a.nz * c.nz < 0.93 || Math.abs(a.base - c.base) > 0.4) return false;
    if (y - ry < b.base + 0.1 || y + ry > span.top - 0.6) return false;
    return this.away(s, y, 0.5) > Math.max(rx, ry) + 0.35;
  }
}

/** Metres to the nearest breach */
function hiveOf(stage: Stage): (x: number, z: number) => number {
  const gates = sectorGates(stage.map);
  return (x, z) => gates.reduce((d, g) => Math.min(d, Math.hypot(x - g.x, z - g.z)), Infinity);
}

/** Holes and buds. `chance` by how thick the skin is there. */
function furnish(rind: Rind, opts: BurrowOptions, late: Array<() => void>): void {
  const { span } = rind;
  const detail = opts.detail ?? 1;
  const glow = opts.glow ?? HIVE.amber;
  const step = 6;
  const n = Math.floor((span.s1 - span.s0) / step);
  for (let k = 0; k < n; k++) {
    const d = dice(rind.seed * 31 + k * 7 + 1);
    d();
    const s = span.s0 + (k + d.between(0.2, 0.8)) * step;
    const w = rind.wall(s);
    for (const level of [0, 1]) {
      if (d() > (level ? 0.2 : 0.55) * detail) continue;
      const y = w.base + (level ? d.between(5.4, 7.6) : d.between(1.5, 3.1));
      const big = level ? 1.35 : 1;
      const c = rind.on(s, y);
      if (c.cov < 0.5 || !rind.fits(s, y, 0.7 * big, 0.85 * big)) continue;
      const v = d();
      if (v < 0.62) {
        const [rx, ry] = [d.between(0.32, 0.5) * big, d.between(0.42, 0.66) * big];
        rind.gaps.push({ s, y, rx: rx * 1.28, ry: ry * 1.28, round: true });
        const kind = v < 0.24 ? 0 : v < 0.5 ? 1 : 2;
        const look = Math.floor(d() * 5);
        late.push(() => rind.put(burrowHole(Math.round(rx * 10) / 10, Math.round(ry * 10) / 10, level ? 0.4 : 0.26, kind, look, glow), s, y, 0, (d() - 0.5) * 0.5));
      } else if (level === 0) {
        const look = Math.floor(d() * 5);
        const count = 3 + Math.floor(d() * 3);
        late.push(() => {
          const q = rind.on(s, y);
          if (q.t > 0.4) rind.put(budCluster(count, glow, look), q.s, q.y, q.out - 0.04, d() * 6);
        });
      }
    }
  }
}

/** Clears the memory of a rind when gaps were added after it had been asked for points */
function settle(stage: Stage, rind: Rind, under: Under, cuts: Cut[], strength: Strength): Rind {
  const fresh = new Rind(stage, rind.span, under, cuts, strength, rind.seed, rind.most, rind.cap, rind.mat);
  fresh.gaps.push(...rind.gaps);
  return fresh;
}

/** Roots that crawl along a wall, away from the breach, over whatever hangs there */
function crawl(stage: Stage, rind: Rind, under: Under, cuts: Cut[], hive: (x: number, z: number) => number, reach: number, density: number): void {
  const { span } = rind;
  let near = Infinity;
  let sNear = span.s0;
  for (let s = span.s0; s <= span.s1; s += 0.5) {
    const w = rind.wall(s);
    const h = hive(w.x, w.z);
    if (h < near) [near, sNear] = [h, s];
  }
  if (near > reach * 0.8) return;
  const d = dice(rind.seed + 5);
  const n = Math.round(9 * density * (1 - near / reach) + 2);
  for (const dir of [-1, 1]) {
    for (let k = 0; k < n; k++) {
      let s = sNear + dir * d.between(0, 1.5);
      const w0 = rind.wall(s);
      let y = w0.base + 0.25 + Math.pow(d(), 1.3) * Math.min(6, span.top - w0.base - 0.8);
      const len = (reach - near) * d.between(0.35, 1.05);
      const pts: V3[] = [];
      let slope = (d() - 0.5) * 0.8;
      const h0 = y - w0.base;
      for (let t = 0; t <= len; t += 0.7) {
        if (s < span.s0 + 0.1 || s > span.s1 - 0.1) break;
        const w = rind.wall(s);
        if (cuts.some((c) => s > c.s0 - 0.1 && s < c.s1 + 0.1 && y > c.y0 - 0.1 && y < c.y1 + 0.1)) break;
        const c = under.at(w.x, y, w.z, w.nx, w.nz, 0.4);
        const o = c + 0.05 + 0.06 * noise(t * 1.3, k);
        pts.push([w.x + w.nx * o, y, w.z + w.nz * o]);
        slope += (noise(t * 0.7, k * 3.3, rind.seed) - 0.5) * 0.9 - (y - w.base - h0) * 0.05;
        slope = clamp(slope, -1.1, 1.1);
        const f = Math.hypot(1, slope);
        s += (dir * 0.7) / f;
        y = clamp(y + (slope * 0.7) / f, w.base + 0.08, span.top - 0.3);
      }
      if (pts.length < 4) continue;
      const o = pts[pts.length >> 1];
      const m = new Model();
      const at = pts.map((p): V3 => [p[0] - o[0], p[1] - o[1], p[2] - o[2]]);
      const r = d.between(0.05, 0.13);
      strand(m, at, taper(r, 0.006, 0.8), k % 3 ? ROPE : HIVE.warm, { sides: r > 0.06 ? 6 : 5, segs: Math.min(40, Math.round(pts.length * 1.9)), lump: 0.4, seed: k });
      if (pts.length > 7) {
        // A side root
        const b = 2 + Math.floor(d() * (pts.length - 6));
        const e = b + 3;
        const drop = d.between(-0.9, 0.9);
        strand(m, [at[b], [at[b + 1][0], at[b + 1][1] + drop * 0.4, at[b + 1][2]], [at[e][0], at[e][1] + drop, at[e][2]]], taper(r * 0.55, 0.004), HIVE.resin, { sides: 4, segs: 9, lump: 0.35, seed: k + 9 });
      }
      stage.stamp(m, wallPose(o[0], o[1], o[2], 0, 1), { solid: false, low: rind.wall(sNear).base, room: -1, over: false });
    }
  }
}

/** Resin over whatever wall style is there already. Call it after the style. */
export function burrowGrowth(stage: Stage, opts: GrowthOptions = {}): void {
  const reach = opts.reach ?? 16;
  const density = opts.density ?? 1;
  const hive = hiveOf(stage);
  const under = new Under(stage);
  const strength: Strength = (x, y, z, over, share) => {
    const h = Math.hypot(Math.max(0, hive(x, z) - 4.5), Math.max(0, over - 5) * 0.8);
    const near = 1 - h / reach;
    if (near < -0.3) return -1;
    // It likes the foot of a wall and the corner below the ceiling
    const nook = 0.32 * Math.exp(-over / 0.7) + 0.25 * smooth(0.82, 1, share);
    return near * 1.9 - 0.65 + (density - 1) * 0.8 + nook + (fbm(x * 0.32 + 11, y * 0.13, z * 0.32) - 0.5) * 2.1;
  };
  walkWalls(stage, opts.where).forEach((walk, wi) => {
    const cuts = cutsOf(walk);
    spansOf(walk).forEach((span, si) => {
      if (Math.min(...span.pieces.map((p) => p.bay.hive)) > reach * 1.3 + 7) return;
      const seed = wi * 5 + si + 1;
      let rind = new Rind(stage, span, under, cuts, strength, seed, 0.36, 0.55, FRESH);
      const late: Array<() => void> = [];
      furnish(rind, { ...opts, detail: (opts.detail ?? 1) * 1.1 }, late);
      // A lamp, a sign, a handle that it has not swallowed yet
      const seen = new Set<object>();
      for (let s = span.s0 + 1; s < span.s1 - 1; s += 1) {
        const w = rind.wall(s);
        for (const f of under.near(w.x, w.z)) {
          if (seen.has(f) || f.halfW > 0.65 || f.halfW < 0.1 || f.y1 - f.y0 > 1.5 || Math.hypot(f.x - w.x, f.z - w.z) > 0.6 || f.nx * w.nx + f.nz * w.nz < 0.7) continue;
          seen.add(f);
          const y = (f.y0 + f.y1) / 2;
          if (noise(f.x * 7.7, y * 5, f.z * 7.7) < 0.47 || !rind.fits(s, y, f.halfW, (f.y1 - f.y0) / 2)) continue;
          rind.gaps.push({ s: s + (f.x - w.x) * w.nz - (f.z - w.z) * w.nx, y, rx: f.halfW + 0.12, ry: (f.y1 - f.y0) / 2 + 0.12, round: true });
        }
      }
      rind = settle(stage, rind, under, cuts, strength);
      rind.lay();
      rind.ropes(opts.detail ?? 1);
      late.forEach((f) => f());
      crawl(stage, rind, under, cuts, hive, reach, density);
    });
  });
}

/** Wall of a tunnel that the hive dug: resin from deck to roof, and here and there what it dug through */
export function* burrowWalls(stage: Stage, opts: BurrowWallOptions = {}): Steps {
  const density = opts.density ?? 1;
  const remains = opts.remains ?? 0.3;
  const under = new Under(stage);
  const strength: Strength = (x, y, z) => 0.95 + (density - 1) * 0.8 + (fbm(x * 0.2 + 5, y * 0.2, z * 0.2) - 0.5) * 0.9;
  for (const [wi, walk] of walkWalls(stage, opts.where).entries()) {
    const cuts = cutsOf(walk);
    for (const [si, span] of spansOf(walk).entries()) {
      yield;
      const seed = wi * 5 + si + 1;
      let rind = new Rind(stage, span, under, cuts, strength, seed);
      const late: Array<() => void> = [];
      const d = dice(seed + 61);
      const bays = Math.floor((span.s1 - span.s0) / 3.6);
      for (let k = 0; k < bays; k++) {
        if (d() > remains) continue;
        const s = span.s0 + (k + d.between(0.3, 0.7)) * 3.6;
        const w = rind.wall(s);
        const torn = d() > 0.62;
        const [pw, ph] = torn ? [2.4, 2.6] : [d.between(1.7, 2.6), d.between(2, 2.8)].map((v) => Math.round(v * 5) / 5);
        const y = w.base + ph / 2 + d.between(0.25, 0.9);
        if (!rind.fits(s, y, pw * 0.4, ph * 0.42)) continue;
        rind.gaps.push({ s, y, rx: pw * 0.36, ry: ph * 0.38, round: false });
        const look = Math.floor(d() * 4);
        const live = d() > 0.5;
        const roll = (d() - 0.5) * 0.12;
        late.push(() => (torn ? rind.put(tornFrame(pw, ph, look), s, y, 0) : rind.put(cellPanel(pw, ph, look, live), s, y, 0.05, roll, 0.03)));
      }
      furnish(rind, opts, late);
      rind = settle(stage, rind, under, cuts, strength);
      rind.lay();
      yield;
      rind.ropes(opts.detail ?? 1);
      yield;
      late.forEach((f) => f());
    }
  }
}

export const samples = (): Samples => ({
  'open hole': burrowHole(0.42, 0.55),
  'sleeper hole': burrowHole(0.5, 0.6, 0.26, 1, 2),
  'burst hole': burrowHole(0.45, 0.6, 0.26, 2, 3),
  'bud cluster': budCluster(5),
  'cell panel': cellPanel(2.2, 2.4, 1, true),
  'torn frame': tornFrame(),
});

export const walls = (stage: Stage): Steps => burrowWalls(stage);
