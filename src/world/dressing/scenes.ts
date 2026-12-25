import { pottedPlant } from '../props/gardenGrowing';
import { bookcase, cafeCurtain, curtains, pendantLamp, wallShelf } from '../props/home';
import { pictureFrame, wallClock } from '../props/homeRooms';
import { coatHooks, paperStar } from '../props/people';
import { pinnedNotice } from '../props/posters';
import { chargingNook } from '../props/patchNook';
import { label, mopAndBucket, wetFloorSign } from '../props/patch';
import { cradleNest, greatNest } from '../props/hiveNests';
import { lullabySpeaker } from '../props/speaker';
import type { Matter } from '../stage/matter';
import { M } from '../stage/matter';
import { Model } from '../stage/model';
import type { RoomSpot, Spot, Stage, WallBay, WallSpot } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import type { Steps } from '../steps';
import { sectorGridToWorld } from '../../game/sectors';

/** Small scenes and helpers that several maps use. One map's own scenes stay in its own file. */

/**
 * Spots on an arc round this one: `r` metres out, `n` of them from angle `a0` to `a1` in degrees (0 = +X, 90 = +Z,
 * the foot of the floor plan). Each looks towards the middle.
 */
export function arc(s: Spot, r: number, a0: number, a1: number, n: number, cb: (t: Spot, i: number, angle: number) => void): void {
  for (let i = 0; i < n; i++) {
    const a = n > 1 ? a0 + ((a1 - a0) * i) / (n - 1) : a0;
    const c = Math.cos((a * Math.PI) / 180);
    const q = Math.sin((a * Math.PI) / 180);
    cb(s.spot(c * r, q * r, (Math.atan2(-c, -q) * 180) / Math.PI), i, a);
  }
}

/** The hive's cradle, under the lullaby loudspeaker it faces. `out` is how far from the wall the nest lies. */
export function cradle(stage: Stage, col: number, row: number, opts: { size?: number; seed?: number; y?: number; out?: number; great?: boolean } = {}): WallSpot {
  const size = opts.size ?? 1.8;
  return stage.wall(col, row, 1.6, (w) => {
    w.put(lullabySpeaker('large'), 0, 0.3, 0, { y: Math.min(opts.y ?? 4.8, w.height - 1.4), solid: false });
    w.hum('lullaby', 0, 0.8, 1, 3);
    w.put(opts.great ? greatNest(size, opts.seed ?? 4) : cradleNest(size, opts.seed ?? 1), 0, opts.out ?? 0.9 + size / 2, 180);
    w.light(0, 1.1, 0.9 + size / 2, 0xc06a78, 0.7, 3.4);
  });
}

/** Patch has been here: mop and bucket, a wet floor sign with a comment, a label on the wall */
export function patchWasHere(s: Spot, x: number, z: number, look = 0, words?: string): void {
  s.put(mopAndBucket(look % 3), x, z, 20 + look * 50);
  s.put(wetFloorSign(look), x + 0.85, z + 0.35, -25);
  if (words) s.put(label(words, 0.42, look % 4), x, 0.01, 0, { y: 1.55, solid: false });
}

export { chargingNook };

/** One thing or small group for `alongWalls`: about 1 m wide, its back at z = 0.1 or more */
export type WallThing = (w: Spot, x: number, seed: number) => void;

/**
 * Sets small things along the walls, the way they pile up where people live: every `every[0]` to `every[1]` bays,
 * between the doors, never the same twice within six. Stays clear of breaches, rooms, stairs, room props, the
 * player's start and whatever stands there already, so call it last. `z` is the depth of the wall style.
 */
export function* alongWalls(stage: Stage, things: WallThing[], opts: { every?: [number, number]; where?: (b: WallBay) => boolean; z?: number; hive?: number } = {}): Steps {
  const rnd = stage.rnd;
  const [min, max] = opts.every ?? [1, 3];
  const { map, terrain } = stage;
  const keep = [...map.props.map((p): [number, number] => [p.col, p.row]), map.playerSpawnTile, ...map.spawnTiles].map(([c, r]) => sectorGridToWorld(map, c, r));
  const recent: number[] = [];
  let wait = 1;
  let n = 0;
  for (const [b, w] of stage.bays()) {
    if (--wait > 0) continue;
    if (!b.footed || Math.abs(b.slope) > 0.02 || b.hive < (opts.hive ?? 9) || b.w < 2 || b.taken.some(([y0]) => y0 < b.baseY + 2.2)) continue;
    if (opts.where && !opts.where(b)) continue;
    // Near the edge of the bay, where the styles have posts and not doors
    const x = (b.w / 2 - 0.62) * (rnd() < 0.5 ? -1 : 1);
    const p = w.world(x, 0, 0.8);
    if (!terrain.isWalkable(p.x, p.z) || keep.some(([kx, kz]) => Math.hypot(kx - p.x, kz - p.z) < 3)) continue;
    if (stage.obstacles.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.95 + Math.min(1.6, Math.max(o.halfW, o.halfD)))) continue;
    let k = Math.floor(rnd() * things.length);
    for (let t = 0; t < 12 && recent.includes(k); t++) k = Math.floor(rnd() * things.length);
    recent.push(k);
    if (recent.length > Math.min(6, things.length - 1)) recent.shift();
    things[k](w.spot(x, opts.z ?? 0.26, (rnd() - 0.5) * 8), 0, n++);
    wait = min + Math.floor(rnd() * (max - min + 1));
    yield;
  }
}

/** Helpers for putting things on the three walls of a room behind the wall */
export interface Walls {
  /** On the back wall */
  back: (m: Model, x: number, y: number, z?: number) => void;
  /** On the left and right wall, `z` metres into the room (a positive number) */
  left: (m: Model, z: number, y: number) => void;
  right: (m: Model, z: number, y: number) => void;
}
export const wallsOf = (r: RoomSpot): Walls => ({
  back: (m, x, y, z = 0) => void r.put(m, x, -r.depth + 0.01 + z, 0, { y, solid: false }),
  left: (m, z, y) => void r.put(m, -r.w / 2 + 0.01, -z, 90, { y, solid: false }),
  right: (m, z, y) => void r.put(m, r.w / 2 - 0.01, -z, -90, { y, solid: false }),
});

/** Wall and floor of one lived-in room */
export interface RoomLook {
  wall: number;
  floor?: Matter;
  frame?: number;
  lamp?: number;
  power?: number;
  /** Panelling up to the chair rail; null for none */
  dado?: number | null;
  /** How far the wall style of the map stands out from the wall */
  proud?: number;
  glass?: Matter;
}

const darker = (c: number, k: number): number => ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k);

/** Papered walls over a panelled dado, boards, a pale ceiling with a moulding, a painted door frame, one ceiling light */
export function homely(r: RoomSpot, look: RoomLook): Walls {
  const frame = M.paint(look.frame ?? 0x4a3020, { metal: 0, rough: 0.5, wear: 0.45 });
  r.shell({ wall: M.paper(look.wall, { rough: 0.82 }), floor: look.floor ?? M.wood(0x5c4229, { rough: 0.5 }), ceiling: M.paint(0x8f897a, { metal: 0, rough: 0.8 }), frame, proud: look.proud ?? 0.2, glass: look.glass });
  const m = new Model();
  const { w, h, depth } = r;
  const dado = M.paint(look.dado ?? darker(look.wall, 0.62), { metal: 0, rough: 0.56, wear: 0.5 });
  const rail = M.paint(darker(look.wall, 1.12), { metal: 0, rough: 0.5, wear: 0.4 });
  const sides: Array<[number, number, number, number]> = [[0, -depth, 0, w], [-w / 2, -depth / 2, 90, depth], [w / 2, -depth / 2, -90, depth]];
  for (const [x, z, yaw, len] of sides) {
    const wall = new Model();
    if (look.dado !== null) {
      wall.box(len, 0.92, 0.014, dado, { at: [0, 0, 0.007], bevel: 0 }).box(len, 0.05, 0.035, rail, { at: [0, 0.92, 0.0175], bevel: 0.008 });
      const n = Math.round(len / 0.62);
      for (let i = 0; i < n; i++) wall.box(len / n - 0.14, 0.56, 0.012, dado, { at: [-len / 2 + ((i + 0.5) * len) / n, 0.22, 0.018], bevel: 0.006 });
    }
    wall.box(len, 0.13, 0.03, frame, { at: [0, 0, 0.015], bevel: 0.006 }).box(len, 0.08, 0.06, rail, { at: [0, h - 0.08, 0.03], bevel: 0.02 });
    m.add(wall, { at: [x, 0, z], rot: [0, yaw, 0] });
  }
  r.put(m, 0, 0, 0, { solid: false });
  r.light(0, h - 0.35, -depth * 0.42, look.lamp ?? 0xffc588, look.power ?? 2.1, 6.5);
  return wallsOf(r);
}

// ------------------------------------------------------------------ upstairs

/** A lit window on the first floor: shallow, curtains half drawn. For wall styles with an upper storey at 4.7 m. */
export const upstairs = (id: string, col: number, row: number, w = 2, depth = 2.2, lift = 0): RoomWish => ({ id, at: [col, row], w, h: 1.7, sill: 5.1 + lift, floor: 4.5 + lift, roomW: w + 1.2, roomH: 2.7, depth });

/** Curtains, a lamp and one thing that tells who lives there: enough for a window one looks up to */
export function upstairsWindows(stage: Stage, wishes: RoomWish[], proud = 0.2): void {
  const cloths = [0x8a4a34, 0x4a6a72, 0x8a7a3a, 0x5a6a4a, 0x6a4a5a, 0x9a8a6a];
  const papers = [0x8a7f68, 0x6f8268, 0x7f6a5c, 0x5f7378, 0x8a7a4a];
  wishes.forEach((wish, i) => {
    stage.room(wish.id, (r) => {
      const dark = i % 5 === 3;
      r.shell({ wall: M.paper(papers[i % 5]), floor: M.wood(0x5a4028), ceiling: M.paint(0x8a8678, { metal: 0 }), frame: M.paint(0xa39b84, { metal: 0, wear: 0.4 }), glass: M.glass(0x2c3538, 0.12), proud });
      const back = -r.depth;
      if (!dark) r.light(0, 2.1, back * 0.45, i % 7 === 2 ? 0xbcd4e0 : 0xffc27c, 1.5, 5);
      if (i % 3 === 2) r.put(cafeCurtain(r.fit.openW, 0.8, cloths[i % 6], i % 4), 0, -0.14, 0, { y: 1.5, solid: false });
      else r.put(curtains(r.fit.openW + 0.3, 1.8, cloths[i % 6], dark ? 0.15 : 0.4 + (i % 4) * 0.15, i % 4), 0, -0.14, 0, { y: 2.35, solid: false });
      if (dark) return;
      r.put(pendantLamp(cloths[(i + 2) % 6], 0.5, i % 2 ? 'fabric' : 'enamel'), 0.2, back * 0.5, 0, { y: r.h, solid: false });
      const kind = i % 6;
      if (kind === 0) r.put(bookcase(1.6, 2.1, 0x54371f, 'books', i % 4), 0, back + 0.2);
      if (kind === 1) r.put(wallShelf(1.5, 0x54371f, 'treasures', i % 4), 0, back + 0.01, 0, { y: 1.4 }).put(pinnedNotice('skating'), 0, back + 0.02, 0, { y: 2.1 });
      if (kind === 2) r.put(pottedPlant('spider', 0.13, 0x9a5a38, 1), -0.5, -0.3, 0, { y: 0.62 }).put(pottedPlant('daisy', 0.12, 0x7a7a6a, 2), 0.4, -0.3, 0, { y: 0.62 }).put(pinnedNotice('atrium'), 0.2, back + 0.02, 0, { y: 1.9 });
      if (kind === 3) r.put(pictureFrame(0.62, 0.46, 'sea'), 0, back + 0.02, 0, { y: 1.7 }).put(paperStar('string', 1 + (i % 3)), 0.4, back * 0.4, 0, { y: r.h - 0.05 });
      if (kind === 4) r.put(coatHooks(1.2, 4), 0, back + 0.02, 0, { y: 1.8 });
      if (kind === 5) r.put(pinnedNotice('tram'), -0.4, back + 0.02, 0, { y: 1.7 }).put(wallClock('sunburst', 9, 42), 0.5, back + 0.02, 0, { y: 1.8 });
    });
  });
}

/** Spots every `step` metres along a line of tiles, X along the way, for rails, kerbs, hedges and rows of lamps */
export function along(stage: Stage, tiles: Array<[number, number]>, step: number, cb: (s: Spot, i: number, last: boolean) => void): void {
  const pts = tiles.map(([c, r]) => sectorGridToWorld(stage.map, c, r));
  const at: number[] = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = at[at.length - 1];
  const n = Math.max(1, Math.round(total / step));
  for (let k = 0; k < n; k++) {
    const d = ((k + 0.5) * total) / n;
    let i = 1;
    while (i < pts.length - 1 && at[i] < d) i++;
    const t = (d - at[i - 1]) / (at[i] - at[i - 1]);
    const col = tiles[i - 1][0] + (tiles[i][0] - tiles[i - 1][0]) * t;
    const row = tiles[i - 1][1] + (tiles[i][1] - tiles[i - 1][1]) * t;
    const yaw = (Math.atan2(-(pts[i][1] - pts[i - 1][1]), pts[i][0] - pts[i - 1][0]) * 180) / Math.PI;
    cb(stage.spot(col, row, yaw), k, k === n - 1);
  }
}

/**
 * Lays something without a gap along a line of tiles, up and down stairs: a rail, a hose, a scarf. `cb` gets a spot at
 * the start of every piece with X along the way, the length of the piece, and how much it climbs (for `roll`).
 * `lift(s)` raises the line above the deck, `s` from 0 at the start to 1 at the end.
 */
export function follow(stage: Stage, tiles: Array<[number, number]>, step: number, cb: (p: { s: Spot; y: number; len: number; climb: number; i: number; n: number }) => void, lift: (s: number) => number = () => 0): void {
  const pts = tiles.map(([c, r]) => sectorGridToWorld(stage.map, c, r));
  const at: number[] = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = at[at.length - 1];
  const n = Math.max(1, Math.round(total / step));
  let j = 1;
  const line = Array.from({ length: n + 1 }, (_, k) => {
    const d = (k * total) / n;
    while (j < pts.length - 1 && at[j] < d) j++;
    const t = (d - at[j - 1]) / (at[j] - at[j - 1]);
    const x = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t;
    const z = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t;
    return { x, z, deck: stage.deckAt(x, z), lift: lift(k / n), col: tiles[j - 1][0] + (tiles[j][0] - tiles[j - 1][0]) * t, row: tiles[j - 1][1] + (tiles[j][1] - tiles[j - 1][1]) * t };
  });
  for (let i = 0; i < n; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const flat = Math.hypot(b.x - a.x, b.z - a.z);
    const rise = b.deck + b.lift - a.deck - a.lift;
    const yaw = (Math.atan2(-(b.z - a.z), b.x - a.x) * 180) / Math.PI;
    cb({ s: stage.spot(a.col, a.row, yaw), y: a.lift, len: Math.hypot(flat, rise), climb: (Math.atan2(rise, flat) * 180) / Math.PI, i, n });
  }
}
