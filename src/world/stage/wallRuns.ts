import type { SectorTerrain } from '../terrain';
import { type Chain, type ChainSegment, type Opening, SMOOTH_DOT, openingAt } from '../wallChains';

/** A flat piece of wall to hang things on. Curved walls bend away behind it. */
export interface WallFrame {
  /** Point on the wall itself, in the middle of the piece */
  x: number;
  z: number;
  /** Out into the hall */
  nx: number;
  nz: number;
  baseY: number;
  /** Top of the wall, or the roof above it where that is lower */
  topY: number;
  /** How far the nearest and the deepest part of the wall stand from that point, along the normal */
  front: number;
  back: number;
}

/** A room behind the wall that a dressing asks for */
export interface RoomWish {
  id: string;
  /** Tile somewhere in front of the wall, or on it; the nearest wall gets the opening */
  at: [number, number];
  /** Opening, metres */
  w: number;
  h: number;
  /** Bottom of the opening above the deck: 0 = down to the floor, 1.1 = a counter or window */
  sill?: number;
  /** Room behind it, metres; as wide and high as the opening unless given */
  depth: number;
  roomW?: number;
  roomH?: number;
  /** Floor of the room above the deck; default 0, or the sill for openings higher than 1.5 m */
  floor?: number;
}

export interface FittedRoom extends WallFrame {
  id: string;
  openW: number;
  openH: number;
  sillY: number;
  floorY: number;
  roomW: number;
  roomH: number;
  depth: number;
}

/** Trim around an opening that fixtures must leave free */
const JAMB = 0.2;

export const roomOpening = (r: FittedRoom): Opening => ({
  x: r.x,
  z: r.z,
  nx: r.nx,
  nz: r.nz,
  halfW: r.openW / 2 + 0.04,
  y0: r.sillY - 0.04,
  y1: r.sillY + r.openH + 0.04,
  clear: [r.sillY - JAMB, r.sillY + r.openH + JAMB],
});

/** Length between sharp corners */
interface Stretch {
  s0: number;
  s1: number;
}

/** One wall from end to end, measured along its curve */
export class WallRun {
  readonly length: number;
  readonly stretches: Stretch[] = [];
  readonly openings: Opening[] = [];

  constructor(
    private readonly terrain: SectorTerrain,
    readonly chain: Chain
  ) {
    this.length = chain.length;
    let from = 0;
    chain.segments.forEach((seg, i) => {
      const next = chain.segments[i + 1];
      if (next && seg.face.nx * next.face.nx + seg.face.nz * next.face.nz >= SMOOTH_DOT) return;
      this.stretches.push({ s0: from, s1: seg.b.s });
      from = seg.b.s;
    });
  }

  segmentAt(s: number): { seg: ChainSegment; u: number } {
    const list = this.chain.segments;
    let lo = 0;
    let hi = list.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].b.s < s) lo = mid + 1;
      else hi = mid;
    }
    const seg = list[lo];
    return { seg, u: Math.max(0, Math.min(1, (s - seg.a.s) / Math.max(1e-6, seg.b.s - seg.a.s))) };
  }

  point(s: number): { x: number; z: number; base: number; top: number; seg: ChainSegment } {
    const { seg, u } = this.segmentAt(s);
    const f = seg.face;
    return {
      x: seg.a.x + (seg.b.x - seg.a.x) * u,
      z: seg.a.z + (seg.b.z - seg.a.z) * u,
      base: f.b0 + (f.b1 - f.b0) * u,
      top: f.t0 + (f.t1 - f.t0) * u,
      seg,
    };
  }

  /** The flat piece `width` wide around `s` */
  frame(s: number, width: number): WallFrame {
    const c = this.point(s);
    const st = this.stretches.find((q) => s >= q.s0 - 1e-6 && s <= q.s1 + 1e-6) ?? { s0: 0, s1: this.length };
    const a = this.point(Math.max(st.s0, s - width / 2));
    const b = this.point(Math.min(st.s1, s + width / 2));
    let nx = c.seg.face.nx;
    let nz = c.seg.face.nz;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l = Math.hypot(dx, dz);
    if (l > 0.05) {
      const sgn = -dz * nx + dx * nz >= 0 ? 1 : -1;
      nx = (-dz / l) * sgn;
      nz = (dx / l) * sgn;
    }
    let front = 0;
    let back = 0;
    const n = Math.max(2, Math.ceil(width / 0.4));
    for (let i = 0; i <= n; i++) {
      const p = this.point(Math.max(st.s0, Math.min(st.s1, s - width / 2 + (width * i) / n)));
      const out = (p.x - c.x) * nx + (p.z - c.z) * nz;
      front = Math.max(front, out);
      back = Math.min(back, out);
    }
    const roof = this.terrain.ceilingAt(c.x + nx * 0.6, c.z + nz * 0.6);
    return { x: c.x, z: c.z, nx, nz, baseY: c.base, topY: Math.min(c.top, roof), front, back };
  }

  /** Splits the wall into bays of about `width`, corner to corner */
  bays(width: number): Array<WallFrame & { index: number; count: number; w: number; s: number; slope: number; taken: Array<[number, number]>; footed: boolean }> {
    const cells: Array<{ s: number; w: number }> = [];
    for (const q of this.stretches) {
      const len = q.s1 - q.s0;
      if (len < 0.3) continue;
      const n = Math.max(1, Math.round(len / width));
      for (let i = 0; i < n; i++) cells.push({ s: q.s0 + ((i + 0.5) * len) / n, w: len / n });
    }
    return cells.map(({ s, w }, index) => {
      const f = this.frame(s, w);
      const b0 = this.point(s - w / 2 + 0.02).base;
      const b1 = this.point(s + w / 2 - 0.02).base;
      const taken: Array<[number, number]> = this.openings.filter((o) => openingAt(o, f.x, f.z, f.nx, f.nz, w / 2 - 0.05)).map((o) => o.clear);
      const win = [s - w / 3, s, s + w / 3].map((q) => this.point(q).seg.window).find((q) => q);
      if (win) taken.push([win.windowBottomY - 0.4, win.windowTopY + 0.6]);
      return {
        ...f,
        baseY: Math.min(b0, b1, f.baseY),
        index,
        count: cells.length,
        w,
        s,
        slope: b1 - b0,
        taken,
        footed: this.terrain.isWalkable(f.x + f.nx * 0.7, f.z + f.nz * 0.7),
      };
    });
  }
}

/** The wall nearest to a point in the hall, as a flat piece `width` wide that keeps clear of corners */
export function frameOnWall(terrain: SectorTerrain, runs: WallRun[], x: number, z: number, width: number): WallFrame {
  let best = Infinity;
  let run: WallRun | null = null;
  let at = 0;
  for (const r of runs) {
    // Slivers of a few centimetres, where outlines all but touch
    if (r.length < 0.3) continue;
    for (const seg of r.chain.segments) {
      const { a, b, face } = seg;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1e-9)));
      const px = a.x + dx * u;
      const pz = a.z + dz * u;
      // The back of a wall belongs to somebody else's hall
      const behind = (x - px) * face.nx + (z - pz) * face.nz < -0.6 ? 6 : 0;
      const d = Math.hypot(x - px, z - pz) + behind;
      if (d < best) {
        best = d;
        run = r;
        at = a.s + (b.s - a.s) * u;
      }
    }
  }
  if (!run) return { x, z, nx: 0, nz: 1, baseY: terrain.heightAt(x, z), topY: terrain.ceilingY, front: 0, back: 0 };
  const st = run.stretches.find((q) => at >= q.s0 - 1e-6 && at <= q.s1 + 1e-6);
  if (st) at = st.s1 - st.s0 > width ? Math.max(st.s0 + width / 2, Math.min(st.s1 - width / 2, at)) : (st.s0 + st.s1) / 2;
  return run.frame(at, width);
}

/** Finds a place for every room; says so on the console when one does not fit */
export function fitRooms(terrain: SectorTerrain, runs: WallRun[], wishes: RoomWish[], toWorld: (col: number, row: number) => [number, number]): FittedRoom[] {
  const out: FittedRoom[] = [];
  for (const wish of wishes) {
    const [wx, wz] = toWorld(...wish.at);
    const sill = wish.sill ?? 0;
    const floor = wish.floor ?? (sill > 1.5 ? sill : 0);
    const roomW = Math.max(wish.w, wish.roomW ?? wish.w);
    const f = frameOnWall(terrain, runs, wx, wz, wish.w + JAMB * 2);
    const openH = Math.min(wish.h, f.topY - f.baseY - sill - 0.3);
    const roomH = Math.max(openH + sill - floor + 0.05, wish.roomH ?? openH + sill - floor + 0.25);
    const refuse = (why: string): void => console.warn(`Room "${wish.id}" at ${wish.at} does not fit: ${why}`);
    if (openH < 0.6) {
      refuse('the wall is too low');
      continue;
    }
    const inShip = (u: number, d: number): boolean => {
      const x = f.x + f.nz * u + f.nx * d;
      const z = f.z - f.nx * u + f.nz * d;
      return Math.abs(x) < terrain.halfW - 0.2 && Math.abs(z) < terrain.halfD - 0.2 && terrain.kindAt(x, z) === 'solid' && terrain.heightAt(x, z) >= f.baseY + floor + 1;
    };
    const free = (depth: number): boolean => {
      for (let d = 0.35; d <= depth + 0.25; d += 0.35) {
        for (let i = -4; i <= 4; i++) if (!inShip((i / 4) * (roomW / 2 + 0.2), f.back - d)) return false;
      }
      const mine = [f.baseY + floor, f.baseY + floor + roomH];
      return out.every((o) => {
        if (o.floorY > mine[1] || o.floorY + o.roomH < mine[0]) return true;
        return !boxesTouch(
          { x: f.x + f.nx * (f.back - depth / 2), z: f.z + f.nz * (f.back - depth / 2), nx: f.nx, nz: f.nz, hw: roomW / 2 + 0.14, hd: depth / 2 + 0.1 },
          { x: o.x + o.nx * (o.back - o.depth / 2), z: o.z + o.nz * (o.back - o.depth / 2), nx: o.nx, nz: o.nz, hw: o.roomW / 2 + 0.14, hd: o.depth / 2 + 0.1 }
        );
      });
    };
    let depth = wish.depth;
    while (depth >= 0.8 && !free(depth)) depth -= 0.2;
    if (depth < 0.8) {
      refuse('there is no ship behind it, or another room');
      continue;
    }
    if (depth < wish.depth - 0.3) console.warn(`Room "${wish.id}" is only ${depth.toFixed(1)} m deep, wanted ${wish.depth} m`);
    out.push({ ...f, id: wish.id, openW: wish.w, openH, sillY: f.baseY + sill, floorY: f.baseY + floor, roomW, roomH, depth });
  }
  return out;
}

interface Rect {
  x: number;
  z: number;
  nx: number;
  nz: number;
  hw: number;
  hd: number;
}

/** Separating axis test for two turned rectangles */
function boxesTouch(a: Rect, b: Rect): boolean {
  const axes: Array<[number, number]> = [[a.nx, a.nz], [a.nz, -a.nx], [b.nx, b.nz], [b.nz, -b.nx]];
  const reach = (r: Rect, ax: number, az: number) => Math.abs(r.nx * ax + r.nz * az) * r.hd + Math.abs(r.nz * ax - r.nx * az) * r.hw;
  return axes.every(([ax, az]) => Math.abs((a.x - b.x) * ax + (a.z - b.z) * az) < reach(a, ax, az) + reach(b, ax, az));
}
