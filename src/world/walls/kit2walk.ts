import * as THREE from 'three';
import type { Matter } from '../stage/matter';
import { Model } from '../stage/model';
import { type Stage, type WallBay, WallSpot } from '../stage/stage';
import type { WallRun } from '../stage/wallRuns';
import { openingAt } from '../wallChains';
import { type SectionOptions, type Station, type V2, sweep } from './kit2';

/**
 * Walking along the walls of a map: which piece of wall is where, what is cut out of it, where it turns a corner,
 * and how a style fills it in bands from the foot to the head. Used by freight, foundry, vault and burrow.
 */

/** Something cut into a wall, measured along the run and in absolute heights */
interface Hole {
  s0: number;
  s1: number;
  y0: number;
  y1: number;
}

/** A free rectangle of a piece: `x` is its middle, heights are over the deck in front */
export interface Patch {
  x: number;
  w: number;
  y0: number;
  y1: number;
}

/** One bay of wall */
export interface Piece {
  bay: WallBay;
  spot: WallSpot;
  walk: Walk;
  /** Middle, measured along the run */
  s: number;
  w: number;
  /** Height from the deck to the top of the wall or the roof */
  h: number;
  /** Deck height over the wall's foot: only over pits, where the wall goes on down */
  lift: number;
  /** full: the whole programme. low: a parapet. tunnel: under a roof. slope: beside stairs. pit: nobody stands here. */
  kind: 'full' | 'low' | 'tunnel' | 'slope' | 'pit';
  /** The wall ends in the open: it needs a coping */
  open: boolean;
  /** Bends so much that a 3 m panel would stand off it, as round pillars do */
  tight: boolean;
  /** 0 = untouched, 1 = right beside a breach */
  harm: number;
  /** Something here stands on the deck and must stay clear: a door, a hatch */
  door: boolean;
  /** Counted over the whole map */
  n: number;
}

/** Where two pieces meet */
export interface Joint {
  spot: WallSpot;
  s: number;
  h: number;
  lift: number;
  /** bay: in the middle of a wall. outer: round a corner towards the hall. inner: in a corner. end: the wall stops. */
  kind: 'bay' | 'outer' | 'inner' | 'end';
  left: Piece | null;
  right: Piece | null;
  /** Counted from the last corner */
  i: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export class Walk {
  readonly pieces: Piece[] = [];
  readonly joints: Joint[] = [];
  private readonly holes: Hole[] = [];

  constructor(
    readonly stage: Stage,
    readonly run: WallRun
  ) {
    const found = run.openings.map((o): Hole => ({ s0: Infinity, s1: -Infinity, y0: o.clear[0], y1: o.clear[1] }));
    for (let s = 0; s <= run.length; s += 0.12) {
      const p = run.point(s);
      run.openings.forEach((o, i) => {
        if (!openingAt(o, p.x, p.z, p.seg.face.nx, p.seg.face.nz, 0.2)) return;
        found[i].s0 = Math.min(found[i].s0, s - 0.06);
        found[i].s1 = Math.max(found[i].s1, s + 0.06);
      });
    }
    this.holes.push(...found.filter((h) => h.s1 > h.s0));
    for (const seg of run.chain.segments) {
      const w = seg.window;
      if (!w) continue;
      const y0 = Math.max(w.windowBottomY, Math.min(seg.face.b0, seg.face.b1) + 0.8) - 0.32;
      const last = this.holes[this.holes.length - 1];
      if (last && Math.abs(last.s1 - seg.a.s) < 0.01 && last.y1 === w.windowTopY + 0.55 && Math.abs(last.y0 - y0) < 0.01) last.s1 = seg.b.s;
      else this.holes.push({ s0: seg.a.s, s1: seg.b.s, y0, y1: w.windowTopY + 0.55 });
    }
  }

  /** Parts of a piece that nothing is cut into, as rectangles, top to bottom clean */
  free(p: Piece): Patch[] {
    const base = p.bay.baseY + p.lift;
    const mine = this.holes
      .filter((h) => h.s1 > p.s - p.w / 2 + 0.05 && h.s0 < p.s + p.w / 2 - 0.05)
      // Along the wall runs against the spot's X
      .map((h) => ({ x0: Math.max(-p.w / 2, p.s - h.s1), x1: Math.min(p.w / 2, p.s - h.s0), y0: h.y0 - base, y1: h.y1 - base }))
      .filter((h) => h.y1 > 0 && h.y0 < p.h);
    if (mine.length === 0) return [{ x: 0, w: p.w, y0: 0, y1: p.h }];
    const ys = [0, p.h, ...mine.flatMap((h) => [h.y0, h.y1])].filter((y) => y >= 0 && y <= p.h).sort((a, b) => a - b);
    const out: Patch[] = [];
    for (let i = 0; i < ys.length - 1; i++) {
      const [y0, y1] = [ys[i], ys[i + 1]];
      if (y1 - y0 < 0.02) continue;
      let x = -p.w / 2;
      const cuts = mine.filter((h) => h.y0 < (y0 + y1) / 2 && h.y1 > (y0 + y1) / 2).sort((a, b) => a.x0 - b.x0);
      const put = (x0: number, x1: number): void => {
        if (x1 - x0 < 0.14) return;
        const mid = (x0 + x1) / 2;
        const below = out.find((o) => Math.abs(o.y1 - y0) < 0.02 && Math.abs(o.x - mid) < 0.02 && Math.abs(o.w - (x1 - x0)) < 0.02);
        if (below) below.y1 = y1;
        else out.push({ x: mid, w: x1 - x0, y0, y1 });
      };
      for (const c of cuts) {
        put(x, c.x0);
        x = Math.max(x, c.x1);
      }
      put(x, p.w / 2);
    }
    return out;
  }

  /** Height ranges over the deck that are free at a joint, `half` metres to either side */
  freeAt(j: Joint, half: number): Array<[number, number]> {
    const base = j.spot.world(0, 0, 0).y + j.lift;
    const cuts = this.holes
      .filter((h) => h.s1 > j.s - half && h.s0 < j.s + half)
      .map((h): [number, number] => [h.y0 - base, h.y1 - base])
      .sort((a, b) => a[0] - b[0]);
    const out: Array<[number, number]> = [];
    let y = 0;
    for (const [a, b] of cuts) {
      if (a > y + 0.05) out.push([y, Math.min(a, j.h)]);
      y = Math.max(y, b);
    }
    if (y < j.h - 0.05) out.push([y, j.h]);
    return out;
  }

  /** Points along the run between two places on it, close enough together to follow its curve */
  stations(s0: number, s1: number, y: number): Station[] {
    const at = [s0, ...this.run.chain.segments.map((g) => g.b.s).filter((s) => s > s0 + 0.05 && s < s1 - 0.05), s1];
    const all = at.map((s): Station => {
      const { seg, u } = this.run.segmentAt(s);
      const nx = seg.a.nx + (seg.b.nx - seg.a.nx) * u;
      const nz = seg.a.nz + (seg.b.nz - seg.a.nz) * u;
      const l = Math.hypot(nx, nz) || 1;
      const p = this.run.point(s);
      return { x: p.x, z: p.z, y: p.base + y, nx: nx / l, nz: nz / l, s };
    });
    const out = [all[0]];
    for (let i = 1; i < all.length - 1; i++) {
      const a = out[out.length - 1];
      const b = all[i + 1];
      if (b.s - a.s > (y > 4 ? 3.4 : 2.2) || a.nx * b.nx + a.nz * b.nz < (y > 4 ? 0.9945 : 0.997) || Math.abs(a.y - b.y) > 0.02) out.push(all[i]);
    }
    out.push(all[all.length - 1]);
    return out;
  }

  /**
   * Carries a section [out, up] along the whole run at `y` metres over the deck, broken where something is cut into
   * the wall, at corners, at steps in the deck and wherever `where` says no. Calls `each` for every length laid.
   */
  rail(
    y: number,
    parts: Array<{ section: V2[]; mat: Matter } & SectionOptions>,
    opts: { where?: (p: Piece) => boolean; min?: number; each?: (stations: Station[], pieces: Piece[]) => void; trap?: boolean } = {}
  ): void {
    const all = parts.flatMap((p) => p.section);
    const lo = y + Math.min(...all.map((q) => q[1]));
    const hi = y + Math.max(...all.map((q) => q[1]));
    const deep = Math.max(...all.map((q) => q[0]));
    let from = -1;
    const spans: Array<{ s0: number; s1: number; pieces: Piece[] }> = [];
    this.pieces.forEach((p, i) => {
      const ok = p.kind !== 'pit' && p.h >= hi - 0.02 && !(opts.where && !opts.where(p));
      const prev = this.pieces[i - 1];
      const joined = prev && Math.abs(prev.s + prev.w / 2 - (p.s - p.w / 2)) < 0.02 && !this.cornerAt(p.s - p.w / 2) && Math.abs(this.run.point(p.s - p.w / 2 - 0.05).base - this.run.point(p.s - p.w / 2 + 0.05).base) < 0.3;
      if (from >= 0 && (!ok || !joined)) {
        spans.push(this.span(from, i - 1));
        from = -1;
      }
      if (ok && from < 0) from = i;
    });
    if (from >= 0) spans.push(this.span(from, this.pieces.length - 1));

    for (const { s0, s1, pieces } of spans) {
      const base = pieces[0].bay.baseY;
      const cuts = this.holes.filter((h) => h.s1 > s0 && h.s0 < s1 && h.y0 < base + hi && h.y1 > base + lo).sort((a, b) => a.s0 - b.s0);
      let s = s0;
      const lay = (a: number, b: number): void => {
        if (b - a < (opts.min ?? 0.4)) return;
        const n = Math.ceil((b - a) / 22);
        for (let k = 0; k < n; k++) {
          const st = this.stations(a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n, y);
          // Round an outer corner one of the two rails runs on, so that they meet
          if (k === n - 1 && Math.abs(b - s1) < 0.01 && this.cornerAt(s1) === 'outer') {
            const e = st[st.length - 1];
            st[st.length - 1] = { ...e, x: e.x - e.nz * deep, z: e.z + e.nx * deep, s: e.s + deep };
          }
          this.lay(st, parts, opts.trap ?? false, deep, lo - y, hi - y);
          opts.each?.(st, pieces.filter((p) => p.s >= st[0].s - 0.1 && p.s <= st[st.length - 1].s + 0.1));
        }
      };
      for (const c of cuts) {
        lay(s, c.s0);
        s = Math.max(s, c.s1);
      }
      lay(s, s1);
    }
  }

  private span(a: number, b: number): { s0: number; s1: number; pieces: Piece[] } {
    const pieces = this.pieces.slice(a, b + 1);
    return { s0: pieces[0].s - pieces[0].w / 2, s1: pieces[pieces.length - 1].s + pieces[pieces.length - 1].w / 2, pieces };
  }

  cornerAt(s: number): 'outer' | 'inner' | null {
    const j = this.joints.find((q) => Math.abs(q.s - s) < 0.03);
    return j && (j.kind === 'outer' || j.kind === 'inner') ? j.kind : null;
  }

  /** Puts a swept rail on the stage. `trap`: wall traps must stand in front of it. */
  lay(st: Station[], parts: Array<{ section: V2[]; mat: Matter } & SectionOptions>, trap: boolean, deep: number, lo: number, hi: number): void {
    const c = st[st.length >> 1];
    const m = new Model();
    const local = st.map((q) => ({ ...q, x: q.x - c.x, y: q.y - c.y, z: q.z - c.z }));
    for (const p of parts) sweep(m, local, p.section, p.mat, p);
    this.stage.stamp(m, new THREE.Matrix4().makeTranslation(c.x, c.y, c.z), { solid: false, low: this.run.point(c.s).base, room: -1, over: false });
    if (!trap) return;
    for (let i = 0; i < st.length - 1; i++) {
      const [a, b] = [st[i], st[i + 1]];
      this.stage.fixtures.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, nx: a.nx, nz: a.nz, halfW: Math.hypot(a.x - b.x, a.z - b.z) / 2, y0: a.y + lo, y1: a.y + hi, depth: deep });
    }
  }

  /** The wall as a flat spot `width` wide at any place along the run */
  at(s: number, width: number): WallSpot {
    return new WallSpot(this.stage, this.run.frame(s, width));
  }
}

/** Every wall of a map, cut into pieces about `width` wide. `where` leaves out bays that belong to another style. */
export function walkWalls(stage: Stage, where?: (bay: WallBay) => boolean, width = 3.2): Walk[] {
  const bays: Array<[WallBay, WallSpot]> = [];
  stage.eachWall((b, w) => bays.push([b, w]), width);
  const walks: Walk[] = [];
  let k = 0;
  let n = 0;
  for (const run of stage.runs) {
    const walk = new Walk(stage, run);
    const cells = run.bays(width);
    /** Deck next to a pit, so that bands go on at the same height across it. A bay half over a drop has its foot down there. */
    const decks = cells.map((c) => (c.footed && c.baseY > -6 ? c.baseY : null));
    cells.forEach((c, i) => {
      const [bay, spot] = bays[k++];
      if (where && !where(bay)) return;
      const deck = decks[i] ?? [...decks.slice(i + 1).filter((d) => d !== null), ...decks.slice(0, i).reverse().filter((d) => d !== null)][0] ?? Math.max(0, bay.baseY);
      const lift = Math.max(0, deck - bay.baseY);
      const h = bay.topY - bay.baseY - lift;
      if (h < 0.5) return;
      const open = !bay.roofed && bay.topY < stage.terrain.ceilingY - 0.1;
      const kind: Piece['kind'] = !bay.footed ? 'pit' : Math.abs(bay.slope) > 0.12 ? 'slope' : h < 3 ? 'low' : bay.roofed ? 'tunnel' : 'full';
      walk.pieces.push({ bay, spot, walk, s: c.s, w: c.w, h, lift, kind, open, tight: bay.front - bay.back > 0.24, harm: clamp01((11 - bay.hive) / 6.5), door: false, n: n++ });
    });
    if (walk.pieces.length === 0) continue;
    addJoints(walk);
    walks.push(walk);
  }
  return walks;
}

function addJoints(walk: Walk): void {
  const { run, pieces, stage } = walk;
  const corner = (s: number): boolean => run.stretches.some((q) => Math.abs(q.s0 - s) < 0.03 || Math.abs(q.s1 - s) < 0.03);
  let i = 0;
  const add = (s: number, left: Piece | null, right: Piece | null): void => {
    const own = right ?? left!;
    if (!corner(s)) {
      const f = run.frame(s, 0.5);
      walk.joints.push({ spot: new WallSpot(stage, f), s, h: Math.min(left?.h ?? Infinity, right?.h ?? Infinity), lift: own.lift, kind: left && right ? 'bay' : 'end', left, right, i: i++ });
      return;
    }
    i = 0;
    const before = left ? run.segmentAt(Math.max(0, left.s + left.w / 2 - 0.05)).seg.face : null;
    const after = right ? run.segmentAt(Math.min(run.length, right.s - right.w / 2 + 0.05)).seg.face : null;
    const p = run.point(s);
    if (!before || !after) {
      const f = (before ?? after)!;
      walk.joints.push({ spot: new WallSpot(stage, { x: p.x, z: p.z, nx: f.nx, nz: f.nz, baseY: own.bay.baseY, topY: own.bay.topY, front: 0, back: 0 }), s, h: own.h, lift: own.lift, kind: 'end', left, right, i: i++ });
      return;
    }
    const nx = before.nx + after.nx;
    const nz = before.nz + after.nz;
    const l = Math.hypot(nx, nz) || 1;
    const outer = after.nx * -before.nz + after.nz * before.nx > 0;
    const baseY = Math.min(left!.bay.baseY, right!.bay.baseY);
    const topY = Math.min(left!.bay.topY, right!.bay.topY);
    walk.joints.push({ spot: new WallSpot(stage, { x: p.x, z: p.z, nx: nx / l, nz: nz / l, baseY, topY, front: 0, back: 0 }), s, h: Math.min(left!.h, right!.h), lift: own.lift, kind: outer ? 'outer' : 'inner', left, right, i: i++ });
  };
  const closed = run.chain.closed;
  pieces.forEach((p, k) => {
    const s = p.s - p.w / 2;
    const prev = pieces[k - 1];
    const joined = prev && Math.abs(prev.s + prev.w / 2 - s) < 0.02;
    if (joined) add(s, prev, p);
    else {
      if (prev) add(prev.s + prev.w / 2, prev, null);
      const last = pieces[pieces.length - 1];
      const round = k === 0 && closed && s < 0.02 && last.s + last.w / 2 > run.length - 0.02;
      add(s, round ? last : null, p);
    }
    if (k === pieces.length - 1 && !(closed && p.s + p.w / 2 > run.length - 0.02 && pieces[0].s - pieces[0].w / 2 < 0.02)) add(p.s + p.w / 2, p, null);
  });
}

// ------------------------------------------------------------------ filling pieces

export type Make<L> = (w: number, h: number, v: number, look: L) => Model;

/** Something that fills a bay in one band of the wall */
export interface Module<L> {
  id: string;
  make: Make<L>;
  /** Heights it can be built in, metres */
  h: [number, number];
  /** Needs a bay at least this wide; default 2.2 */
  w?: number;
  /** Stands on the deck and takes the foot band as well */
  tall?: boolean;
  /** How often: 1 = normal */
  weight?: number;
  /** Plain panelling, for the rests between the loud ones */
  quiet?: boolean;
  /** Stands further out than 0.45 m: at most one bay in five */
  deep?: boolean;
  /** How many versions `v` counts through */
  variants?: number;
}

/** Deals modules out at random, never the same within five bays, resting between the loud ones */
export class Dealer<L> {
  private readonly recent: string[] = [];
  private loud = 0;
  private sinceDeep = 9;

  constructor(
    private readonly rnd: () => number,
    private readonly modules: Module<L>[],
    /** Share of loud modules, 0..1 */
    private readonly density: number,
    private readonly memory = 5
  ) {}

  next(w: number, h: number, ok: (m: Module<L>) => boolean = () => true): Module<L> | null {
    const fits = this.modules.filter((m) => w >= (m.w ?? 2.2) && h >= m.h[0] - 0.01 && ok(m) && !(m.deep && this.sinceDeep < 5));
    const wantQuiet = this.loud >= 2 || this.rnd() > this.density;
    const fresh = fits.filter((m) => !this.recent.includes(m.id));
    const pool = fresh.filter((m) => !!m.quiet === wantQuiet);
    const list = pool.length > 0 ? pool : fresh.length > 0 ? fresh : fits;
    if (list.length === 0) return null;
    let r = this.rnd() * list.reduce((n, m) => n + (m.weight ?? 1), 0);
    const pick = list.find((m) => (r -= m.weight ?? 1) <= 0) ?? list[list.length - 1];
    this.recent.push(pick.id);
    if (this.recent.length > Math.min(this.memory, this.modules.length - 2)) this.recent.shift();
    this.loud = pick.quiet ? 0 : this.loud + 1;
    this.sinceDeep = pick.deep ? 0 : this.sinceDeep + 1;
    return pick;
  }
}

/** Sizes are rounded so that models are shared, and the rest is stretched */
const SNAP_W = 0.4;
const SNAP_H = 0.3;

/** Builds a module for a gap and puts it there: `x` is the middle, `y` the foot, over the deck */
export function fit<L>(p: Piece, make: Make<L>, look: L, x: number, w: number, y: number, h: number, v: number, opts: { z?: number; solid?: boolean } = {}): void {
  if (w < 0.1 || h < 0.06) return;
  const qw = w < SNAP_W ? 0.3 : Math.round(w / SNAP_W) * SNAP_W;
  const qh = h < SNAP_H ? 0.2 : Math.round(h / SNAP_H) * SNAP_H;
  const model = make(+qw.toFixed(2), +qh.toFixed(2), v, look);
  p.spot.put(model, x, opts.z ?? 0, 0, { y: y + p.lift, stretch: [w / qw, h / qh, 1], solid: opts.solid ?? true });
}

/** What a style has to offer; `compose` puts it on the walls */
export interface WallStyle<L> {
  /** Colours for one piece; pieces of one stretch usually share them */
  look: (p: Piece) => L;
  /** Colours above 4.5 m, if they differ */
  lookUp?: (p: Piece) => L;
  /** Fills any gap */
  plain: Make<L>;
  foot: Module<L>[];
  main: Module<L>[];
  upper: Module<L>[];
  high: Module<L>[];
  tunnel: Module<L>[];
  /** What is left within reach of a breach */
  torn: Make<L>;
  /** A strip beside stairs, 0.8 m wide */
  stair: Make<L>;
  /** Slab for tight curves, about 1.1 m wide */
  stave: Make<L>;
  /** Post on a joint. `role`: 0 light, 1 heavy, 2 corner */
  rib: (h: number, role: number, v: number, look: L) => Model;
  ribWidth: number;
  /** Which joints get a post, by their number from the last corner */
  ribAt: (j: Joint) => 0 | 1 | null;
  /** Top of the wall where it stands free */
  coping: (w: number, look: L) => Model;
  /** Kept free under the ceiling for the head rail */
  head: number;
  /** Wall lamp, hung on a joint `y` metres up and `z` out */
  lamp: { make: (state: 'on' | 'faulty' | 'dead', v: number) => Model; y: number; z: number; tunnelY: number };
}

export interface ComposeOptions {
  where?: (bay: WallBay) => boolean;
  /** Share of bays with something in them, 0..1 */
  density: number;
  /** Bays between two lamps, on average */
  lampGap: number;
}

/** Builds a style on every wall of a map. Returns the walks, for rails, lettering and anything else that runs along. */
export function compose<L>(stage: Stage, style: WallStyle<L>, opts: ComposeOptions): Walk[] {
  const rnd = stage.rnd;
  const walks = walkWalls(stage, opts.where);
  const foot = new Dealer(rnd, style.foot, opts.density, 3);
  const main = new Dealer(rnd, style.main, opts.density);
  const upper = new Dealer(rnd, style.upper, opts.density, 4);
  const high = new Dealer(rnd, style.high, 0.4, 1);
  const tunnel = new Dealer(rnd, style.tunnel, opts.density, 4);
  let lampIn = 1 + Math.floor(rnd() * 2);

  for (const walk of walks) {
    for (const p of walk.pieces) {
      const look = style.look(p);
      const above = style.lookUp?.(p) ?? look;
      const patches = walk.free(p);
      const cap = p.open ? 0.12 : p.kind === 'full' ? style.head : 0.1;
      const H = p.h - cap;
      const v = (m: Module<L>): number => Math.floor(rnd() * (m.variants ?? 3));
      if (p.open) fit(p, (w) => style.coping(w, look), look, 0, p.w, p.h, 1, 0);

      if (p.kind === 'pit') {
        fit(p, style.plain, look, 0, p.w, -Math.min(p.lift, 4), Math.min(p.lift, 4), 9);
        for (const q of patches) {
          if (q.y0 < 4.5) panels(p, style, high, q.x, q.w, q.y0, Math.min(q.y1, H, 4.5), look, v);
          if (q.y1 > 4.5) panels(p, style, high, q.x, q.w, Math.max(4.5, q.y0), Math.min(q.y1, H), above, v);
        }
        continue;
      }
      if (p.kind === 'slope') {
        slope(p, style, look, H, rnd);
        for (const q of patches) if (q.y1 > 4.5) panels(p, style, high, q.x, q.w, Math.max(4.5, q.y0), Math.min(q.y1, H), above, v);
        continue;
      }
      if (p.tight) {
        staves(p, style, look, H, rnd);
        continue;
      }

      /** Main modules that start on the deck leave the foot band alone */
      let footFree = true;
      const t1 = 1.2;
      const tunnelLike = p.kind === 'tunnel';
      const t2 = tunnelLike || H <= 5.4 ? H : 4.5;
      const t3 = H <= 10.6 ? H : 9;
      for (const q of patches) {
        const whole = q.w > p.w - 0.1;
        const band = (a: number, b: number): [number, number] => [Math.max(a, q.y0), Math.min(b, q.y1)];
        if (H > 2.4) {
          const [a, b] = band(t1, t2);
          if (b - a > 0.08) {
            const torn = whole && b - a > 1 && p.harm > 0.25 && rnd() < p.harm * 1.25;
            const tall = q.y0 < 0.05;
            const m = torn || !whole ? null : (tunnelLike ? tunnel : main).next(q.w, b - a, (k) => (!k.tall || (tall && p.harm < 0.2)) && !(k.deep && p.harm > 0.1));
            if (torn) {
              fit(p, style.torn, look, q.x, q.w, a, b - a, Math.floor(rnd() * 5));
            } else if (m) {
              const from = m.tall ? 0 : a;
              if (m.tall) {
                footFree = false;
                p.door = true;
              }
              const h = Math.min(b - from, m.h[1] + (m.tall ? t1 : 0));
              fit(p, m.make, look, q.x, q.w, from, h, v(m));
              if (from + h < b - 0.08) fit(p, style.plain, look, q.x, q.w, from + h, b - from - h, 1);
            } else fit(p, style.plain, look, q.x, q.w, a, b - a, Math.floor(rnd() * 3));
          }
          if (H > t2 + 0.05) {
            const [c, d] = band(t2, t3);
            if (d - c > 0.08) {
              const hurt = whole && d - c > 1 && rnd() < p.harm * 0.9;
              const u = hurt || !whole ? null : upper.next(q.w, d - c);
              if (hurt) fit(p, style.torn, above, q.x, q.w, c, d - c, Math.floor(rnd() * 5));
              else if (u) {
                const h = Math.min(d - c, u.h[1]);
                fit(p, u.make, above, q.x, q.w, c, h, v(u));
                if (c + h < d - 0.08) fit(p, style.plain, above, q.x, q.w, c + h, d - c - h, 1);
              } else fit(p, style.plain, above, q.x, q.w, c, d - c, Math.floor(rnd() * 3));
            }
          }
          if (H > t3 + 0.05) panels(p, style, high, q.x, q.w, Math.max(t3, q.y0), Math.min(H, q.y1), above, v);
        }
        const [a, b] = band(0, H > 2.4 ? t1 : H);
        if (b - a > 0.05 && footFree) {
          const m = whole && b - a > 1 && H > 2.4 ? foot.next(q.w, b - a, (k) => !(k.deep && p.harm > 0.1)) : null;
          fit(p, m ? m.make : style.plain, look, q.x, q.w, a, b - a, m ? v(m) : 0);
        }
      }
    }

    for (const j of walk.joints) {
      const near = j.right ?? j.left!;
      if (near.kind === 'pit' && (j.left ?? near).kind === 'pit' && j.h < 6) continue;
      const look = style.look(near);
      const corner = j.kind === 'outer' || j.kind === 'inner';
      const tight = (j.left?.tight ?? true) && (j.right?.tight ?? true);
      const role = corner ? 2 : tight ? null : style.ribAt(j);
      const slopes = near.kind === 'slope' && j.left?.kind === 'slope';
      if (role !== null) {
        for (const [a, b] of walk.freeAt(j, style.ribWidth / 2)) {
          if (b - a < 0.3) continue;
          const h = Math.max(0.5, Math.round((b - a) * 2) / 2);
          const y = slopes ? walk.run.point(j.s).base - near.bay.baseY : a;
          const top = b - (near.open ? 0.1 : 0);
          if (top - y < 0.3) continue;
          j.spot.put(style.rib(h, a > 0.5 ? role + 10 : role, Math.floor(rnd() * 3), look), 0, 0, 0, { y: y + j.lift, stretch: [1, (top - y) / h, 1] });
        }
      }
      if (near.kind === 'pit' || slopes || j.kind === 'inner' || j.kind === 'outer') continue;
      if (--lampIn > 0) continue;
      const tunnelLike = near.kind === 'tunnel';
      const y = tunnelLike ? Math.min(style.lamp.tunnelY, j.h - 0.7) : Math.min(style.lamp.y, j.h - 0.8);
      const clear = walk.freeAt(j, 0.5).some(([a, b]) => a < y - 0.7 && b > y + 0.5);
      if (y < 1.7 || !clear || near.bay.hive < 5) continue;
      const roll = rnd() + near.harm * 0.5;
      const state = roll < 0.7 ? 'on' : roll < 0.85 ? 'faulty' : 'dead';
      j.spot.put(style.lamp.make(state, Math.floor(rnd() * 3)), 0, role === null ? 0.06 : style.lamp.z, 0, { y: y + j.lift, solid: false });
      lampIn = Math.max(2, Math.round((opts.lampGap * (tunnelLike ? 0.7 : 1)) + (rnd() - 0.5) * 2.4));
    }
  }
  return walks;
}

/** Big simple panels up into the dark */
function panels<L>(p: Piece, style: WallStyle<L>, dealer: Dealer<L>, x: number, w: number, y0: number, y1: number, look: L, v: (m: Module<L>) => number): void {
  const h = y1 - y0;
  if (h < 0.08) return;
  const n = Math.max(1, Math.round(h / 4.6));
  for (let i = 0; i < n; i++) {
    const m = w > p.w - 0.1 ? dealer.next(w, h / n) : null;
    fit(p, m ? m.make : style.plain, look, x, w, y0 + (h * i) / n, h / n, m ? v(m) : 1);
  }
}

/** Narrow strips that step up with the deck beside stairs and ramps */
function slope<L>(p: Piece, style: WallStyle<L>, look: L, H: number, rnd: () => number): void {
  const n = Math.max(2, Math.round(p.w / 0.8));
  const top = Math.min(4.5, H);
  for (let i = 0; i < n; i++) {
    const x = -p.w / 2 + ((i + 0.5) * p.w) / n;
    const foot = p.walk.run.point(p.s - x).base - p.bay.baseY;
    if (top - foot < 0.3) continue;
    fit(p, style.stair, look, x, p.w / n, foot, top - foot, Math.floor(rnd() * 3));
  }
}

/** Upright staves round a pillar or a tight bend, each on its own piece of the curve */
function staves<L>(p: Piece, style: WallStyle<L>, look: L, H: number, rnd: () => number): void {
  const n = Math.max(2, Math.round(p.w / 1.1));
  const w = p.w / n;
  for (let i = 0; i < n; i++) {
    const s = p.s - p.w / 2 + (i + 0.5) * w;
    const spot = p.walk.at(s, w);
    const qh = Math.max(0.5, Math.round(H * 2) / 2);
    spot.put(style.stave(1.1, qh, Math.floor(rnd() * 4), look), 0, 0, 0, { y: p.lift, stretch: [w / 1.1, H / qh, 1] });
  }
}
