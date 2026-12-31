import { BLOCKS, BREAK, CAUSEWAY_SPAN_WIDTH, DUCT_HEADS, DUCT_HEAD_RADIUS, DUCT_WIDTH, GATES, HOUSES, type HouseRow, LANTERN, LANTERN_FOOT, NORTH_AQUEDUCT, SOUTH_AQUEDUCT, T, TOWERS, U, V, rim } from '../../game/maps/hill';
import { gateYaw } from '../../game/siege/ground';
import type { Pt } from '../terrainShapes';
import { CROWN, PIER, QUAY_KINDS, SPRING, aqueductArch, aqueductLamp, aqueductParapet, aqueductPiers, aqueductPost, farHouse, greatLantern, houseRoof, quayWall, towerCap } from '../props/hillTown';
import { causewaySpan, gateFrame, gateLeaf, heartWagon, lanternLine, parapet, parapetPost, sluiceWheel, wagonWheel } from '../props/hillWorks';
import { ivy, ivyRail } from '../props/plantWild';
import { ledges } from '../stage/ledges';
import type { Stage, WallBay } from '../stage/stage';
import { cabinWalls } from '../walls/streetCabins';
import { freightWalls } from '../walls/freight';
import { greenhouseWalls } from '../walls/greenhouse';
import { STYLED } from '../walls/kit';
import { type MetroPaint, metroWalls } from '../walls/metro';
import { officerWalls } from '../walls/officer';
import { type HousePaint, streetWalls } from '../walls/street';
import type { Dressing } from './dressing';
import { quarters } from './hillQuarters';

const RAD = Math.PI / 180;
const TILE = 3.2;

/** Column and row of a point in metres */
const tile = (stage: Stage, x: number, z: number): Pt => [x / TILE + (stage.map.cols - 1) / 2, z / TILE + (stage.map.rows - 1) / 2];
/** Which way a point lies from the middle of the hill, 0 = east, 90 = south, up to 360 */
const bearing = ([c, r]: Pt): number => (Math.atan2(r - U.r, c - U.c) / RAD + 360) % 360;
const off = ([a, b]: Pt, [c, d]: Pt): number => Math.hypot(a - c, b - d);

/** Lime, oxblood and dark green: the lower town was painted once, by a committee */
const TOWN: HousePaint[] = [
  { kind: 'boards', wall: 0x6a2a20, trim: 0xb0a080, door: 0x1f3f3c, foot: 0x4a443a, cloth: 0x8a3a28 },
  { kind: 'brick', wall: 0x7a5a44, trim: 0x3a2a20, door: 0x5e1c16, foot: 0x4a443a, cloth: 0xa8905c },
  { kind: 'boards', wall: 0x24443f, trim: 0xb09a68, door: 0x6a2a20, foot: 0x4a443a, cloth: 0xb0a080 },
  { kind: 'brick', wall: 0x8a7a5c, trim: 0x5e1c16, door: 0x24374c, foot: 0x4a443a, cloth: 0x2c5a5a },
  { kind: 'boards', wall: 0x96804e, trim: 0x4a2a1c, door: 0x24443f, foot: 0x4a443a, cloth: 0x8a3a28 },
];
const TERMINUS: MetroPaint = { name: 'Lakeside', tile: 0x9a9680, dado: 0x1d4646, course: 0x8a5a24, enamel: '#1d4646' };

/** What the siege moves about: the great doors, the piece of the causeway that falls, and the wagon of the heart */
function works(stage: Stage): void {
  const names: Record<string, string> = { lake: 'The lower town', market: 'The upper town', garden: 'To the gardens', north: '', grand: 'The square', back: '' };
  for (const g of GATES) {
    const yaw = gateYaw(g);
    const s = stage.spot(...g.at, yaw / RAD);
    const cy = s.world(0, 0, 0).y;
    [0, 1].forEach((i) => {
      const p = s.world((i ? 1 : -1) * (g.w / 2), 0, 0);
      stage.puppet(`door_${g.id}_${i}`, gateLeaf(g.w / 2 - 0.02, g.h, i), [p.x, cy, p.z], yaw);
    });
    const postDrop = (side: -1 | 1): number => {
      const p = s.world(side * (g.w / 2 + 0.62), 0, 0);
      let minH = cy;
      for (const dx of [-1.0, 0, 1.0]) {
        for (const dz of [-1.0, 0, 1.0]) {
          minH = Math.min(minH, stage.terrain.heightAt(p.x + dx, p.z + dz));
        }
      }
      return Math.ceil((Math.max(0, cy - minH) + 0.9) * 2) / 2;
    };
    s.put(gateFrame(g.w, g.h, names[g.id], g.id !== 'lake', postDrop(-1), postDrop(1)), 0, 0);
  }
  const [a, b] = BREAK.map((p) => stage.spot(...p).world(0, 0, 0));
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    stage.puppet(`span_${i}`, causewaySpan(CAUSEWAY_SPAN_WIDTH, len / n, i), [a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k], yaw);
  }
  stage.puppet('wagon', heartWagon(), [0, -50, 0]);
  for (let i = 0; i < 4; i++) stage.puppet(`wheel_${i}`, wagonWheel(), [0, -50, 0]);
  stage.spot(...rim(U, 113.5, -0.9), 180).put(sluiceWheel(), 0, 0);
}

/** Stone and iron along everything one could fall over, open where a bridge starts, now or later */
function railings(stage: Stage): void {
  const open: Array<[Pt, number]> = [[BREAK[0], 3.2], [BREAK[1], 3.2]];
  for (const l of ledges(stage.terrain, 3, 1.1)) {
    const at = tile(stage, l.x, l.z);
    if (open.some(([p, r]) => off(p, at) < r && Math.abs(l.rise) < 0.5)) continue;
    const s = stage.spotAt(l.x - l.nx * 0.24, l.z - l.nz * 0.24, Math.atan2(-l.nx, -l.nz) / RAD);
    const roll = Math.atan2(-l.rise, l.w) / RAD;
    s.put(parapet(Math.round((l.w / Math.cos(roll * RAD) + 0.04) * 20) / 20, l.index % 5), 0, 0, 0, { abs: l.y, roll: -roll, solid: false });
    // The bridges bring their own posts to the corner
    const p = s.world(l.w / 2, 0, 0);
    if ([0, 1, 2, 3, 4, 5, 6, 7].some((a) => stage.terrain.bridgedAt(p.x + Math.cos(a * 0.785) * 1.1, p.z + Math.sin(a * 0.785) * 1.1, l.y))) continue;
    if (Math.abs(l.rise) < 0.3 && l.index % 3 === 0) stage.spotAt(l.x - l.nx * 0.24, l.z - l.nz * 0.24, Math.atan2(-l.nx, -l.nz) / RAD).put(parapetPost(l.index % 6 === 0, l.index), l.w / 2, 0, 0, { abs: l.y, solid: false });
  }
}

/** Roofs over the rows of houses, and what hangs from them */
function roofs(stage: Stage): void {
  const lay = (h: HouseRow, seed: number): void => {
    const y = h.t.y + h.over;
    const middle = (h.from + h.to) / 2;
    const [c0, r0] = rim(h.t, middle, h.off);
    const R = Math.hypot(c0 - h.t.c, r0 - h.t.r) * TILE;
    const n = Math.max(1, Math.round(((h.to - h.from) * RAD * R) / 3.3));
    const step = (h.to - h.from) / n;
    for (let i = 0; i < n; i++) {
      const a = h.from + (i + 0.5) * step;
      const p = rim(h.t, a, h.off);
      const wide = (d: number): number => (step * RAD * (Math.hypot(p[0] - h.t.c, p[1] - h.t.r) * TILE + d)) * 1.02;
      const s = stage.spot(...p, 90 - a);
      if (h.over > 2) {
        const d = h.width * TILE;
        s.put(houseRoof(wide(d / 2 + 0.6), wide(-d / 2 - 0.6), d, seed * 7 + i, [0, 1, 0, 2, 3, 1][(i + seed) % 6], seed), 0, 0, 0, { abs: y + 0.12, solid: false });
      }
    }
  };
  HOUSES.forEach(lay);
  BLOCKS.forEach((b, i) => lay(b, i + 20));
  TOWERS.forEach((p, i) => stage.spot(...p, i * 40).put(towerCap(4.8, i + 1), 0, 0, 0, { abs: V.y + 9, solid: false }));
  // Two of it: one dark, one that burns
  const big = stage.spot(...LANTERN, 0).world(0, 0, 0);
  [0, 1].forEach((lit) => stage.puppet(`lantern_${lit}`, greatLantern(lit === 1), [big.x, LANTERN_FOOT, big.z], (90 - 183) * RAD));
}

/**
 * Where the piers of the aqueducts stand, in tiles from the middle of their towers: at the edge of the lower town and in
 * a planter of its gardens, never in the middle of a street, which is why the last arch is so much wider.
 */
const DUCT_PIERS: Array<[Pt[], number[]]> = [
  [NORTH_AQUEDUCT, [6.65, 10.15, 13.65, 17.15]],
  [SOUTH_AQUEDUCT, [6.6, 10.1, 13.6, 17.15, 20.7, 24.2, 27.75]],
];
/** Joints where ivy has found its way over the parapet, and on which side */
const DUCT_IVY: Array<Array<[number, -1 | 1]>> = [[[2, 1], [4, -1]], [[2, -1], [4, 1], [7, -1]]];

/** The aqueducts: arches from pier to pier under the deck that the map lays there, and a parapet along both sides of it */
function aqueducts(stage: Stage): void {
  const { terrain } = stage;
  const W = DUCT_WIDTH * TILE;
  const HALF = W / 2;
  interface Joint { l: Pt; r: Pt; x: number; z: number }
  const joint = (l: Pt, r: Pt): Joint => ({ l, r, x: (l[0] + r[0]) / 2, z: (l[1] + r[1]) / 2 });
  DUCT_PIERS.forEach(([line, piers], k) => {
    const pts = line.map((p) => stage.spot(...p).world(0, 0, 0));
    const run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const mid = (s: number): Pt => {
      let i = 1;
      while (i < pts.length - 1 && run[i] < s) i++;
      const u = (s - run[i - 1]) / (run[i] - run[i - 1]);
      return [pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, pts[i - 1].z + (pts[i].z - pts[i - 1].z) * u];
    };
    /** A point `out` metres to the right of the middle, `s` metres along it */
    const at = (s: number, out: number): Pt => {
      const [a, b] = [mid(s - 1), mid(s + 1)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [x, z] = mid(s);
      return [x + ((b[1] - a[1]) / d) * out, z - ((b[0] - a[0]) / d) * out];
    };
    // The bridge begins at a round tower and ends at a round terrace, so each side of it has its own length
    const ends = ([-1, 1] as const).map((side) => {
      const there = (s: number): boolean => terrain.bridgedAt(...at(s, side * (HALF - 0.05)), U.y);
      let [from, to] = [2.5 * TILE, run[run.length - 1]];
      while (!there(from)) from += 0.02;
      while (!there(to)) to -= 0.02;
      return { side, from, to };
    });
    const [left, right] = ends;
    const joints = [
      joint(at(left.from - 0.25, -HALF), at(right.from - 0.25, HALF)),
      ...piers.map((t) => joint(at(t * TILE, -HALF), at(t * TILE, HALF))),
      joint(at(left.to + 0.25, -HALF), at(right.to + 0.25, HALF)),
    ];
    const reach = joints.slice(1).map((b, i) => Math.hypot(b.x - joints[i].x, b.z - joints[i].z));
    reach.forEach((l, i) => {
      const [a, b] = [joints[i], joints[i + 1]];
      const [dx, dz] = [(b.x - a.x) / l, (b.z - a.z) / l];
      /** How far a joint leans away from square */
      const lean = ({ l: p, r: q }: Joint): number => {
        const [x, z] = [q[0] - p[0], q[1] - p[1]];
        return Math.round(((x * dx + z * dz) / (x * dz - z * dx)) * 1000) / 1000;
      };
      stage.spotAt((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(dx, dz) / RAD).put(aqueductArch(l, W, lean(a), lean(b), i), 0, 0, 0, { abs: U.y, solid: false });
      if (l > 14) stage.spotAt((a.x + b.x) / 2, (a.z + b.z) / 2, 0).put(aqueductLamp(true), 0, 0, 0, { abs: U.y + CROWN, solid: false });
    });
    joints.forEach((j, i) => {
      const yaw = Math.atan2(j.l[1] - j.r[1], j.r[0] - j.l[0]);
      const s = stage.spotAt(j.x, j.z, yaw / RAD);
      /** From the deck down to the lowest ground below a pier, or to the bed of the lake */
      const down = (side: number): number => {
        let low = U.y;
        for (const x of [-1.1, 0, 1.1]) for (const z of [-1, 0, 1]) {
          const p = s.world(side * (HALF - 1) + x, 0, z);
          low = Math.min(low, terrain.kindAt(p.x, p.z) === 'pit' ? -6 : terrain.heightAt(p.x, p.z));
        }
        return Math.round((U.y - low) * 20) / 20;
      };
      s.put(aqueductPiers(W, down(-1), down(1), reach[i - 1] ?? 0, reach[i] ?? 0), 0, 0, 0, { abs: U.y, solid: true });
      // A lamp on each pier, one looking either way, wherever there is room for a head below it
      if (i === 0 || i === joints.length - 1) return;
      const high = U.y + SPRING - 0.7;
      for (const side of [-1, 1]) {
        const way = [side, -side].find((d) => {
          const p = s.world(side * (HALF - 1), 0, d * 1.7);
          return high - terrain.heightAt(p.x, p.z) > 3;
        });
        if (way) s.put(aqueductLamp(), side * (HALF - 1), way * PIER, way > 0 ? 0 : 180, { abs: high, solid: false });
      }
    });
    for (const { side, from, to } of ends) {
      const n = Math.round((to - from) / 3);
      const line = Array.from({ length: n + 1 }, (_, i) => at(from + ((to - from) * i) / n, side * (HALF - 0.28)));
      for (let i = 0; i < n; i++) {
        const [a, b] = [line[i], line[i + 1]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const face = Math.atan2(-side * (b[1] - a[1]), side * (b[0] - a[0])) / RAD;
        stage.spotAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, face).put(aqueductParapet(Math.floor(l * 100) / 100, i % 5), 0, 0, 0, { abs: U.y, solid: true });
        // Both ends of the bridge are lit, and every sixth joint in between
        if (i % 3 === 0 && i < n - 1) stage.spotAt(...a, face).put(aqueductPost(i % 6 === 0, i), 0, 0, 0, { abs: U.y, solid: true });
        if (i === n - 1) stage.spotAt(...b, face).put(aqueductPost(true, i), 0, 0, 0, { abs: U.y, solid: true });
      }
    }
    for (const [i, side] of DUCT_IVY[k]) {
      const [p, q] = [at(piers[i - 1] * TILE + 1.9, side * (HALF + 0.24)), at(piers[i - 1] * TILE + 1.9, side * (HALF - 0.28))];
      const out = Math.atan2(p[0] - q[0], p[1] - q[1]) / RAD;
      stage.spotAt(...p, out).put(ivy(2.8, 2.3, i + k, true), 0, 0, 0, { abs: U.y - 2.35, solid: false });
      stage.spotAt(...q, out).put(ivyRail(2.6, 0.9, i), 0, 0, 0, { abs: U.y, solid: false });
    }
  });
}

/** Boathouses, landings and windows on the lake side of the far shore. Every fourth has a lamp over it. */
function quays(stage: Stage, where: (b: WallBay) => boolean): void {
  let last = -1;
  let k = 0;
  stage.eachWall((b, spot) => {
    if (!where(b)) return;
    let kind = Math.floor(stage.rnd() * QUAY_KINDS);
    if (kind === last) kind = (kind + 1) % QUAY_KINDS;
    last = kind;
    spot.put(quayWall(Math.round(b.w * 5) / 5, kind, Math.floor(stage.rnd() * 3)), 0, 0, 0, { abs: 0, solid: false });
    if (k++ % 4 === 0) spot.light(0, 5.4 - b.baseY, 1.6, 0xffb468, 3.4, 13);
  }, 6.4);
}

/** The town on the other side of the water: three rows of houses up to the glass, dark until everybody comes home */
function farTown(stage: Stage): void {
  const rnd = stage.rnd;
  for (const [k, tiers] of [[1.0, 8], [1.07, 10.5], [1.14, 13]] as const) {
    for (let a = 0; a < 360; a += 5.2 / k) {
      const deg = a + rnd() * 1.6;
      const p: Pt = [54 + Math.cos(deg * RAD) * 46.4 * k, 42 + Math.sin(deg * RAD) * 35.2 * k];
      const [x, z] = [(p[0] - (stage.map.cols - 1) / 2) * TILE, (p[1] - (stage.map.rows - 1) / 2) * TILE];
      if (p[0] < 24 || Math.hypot(p[0] - 54, (p[1] - 42) * 1.3) > 53.5) continue;
      if (stage.terrain.kindAt(x, z) !== 'solid') continue;
      if (k === 1 && [0, 1, 2, 3, 4, 5].some((q) => stage.terrain.isWalkable(x + Math.cos(q) * 5, z + Math.sin(q) * 5))) continue;
      const yaw = Math.atan2(U.c - p[0], U.r - p[1]) / RAD;
      const floors = 1 + Math.floor(rnd() * 2.6);
      const house = [yaw + rnd() * 14 - 7, Math.round(8 + rnd() * 6) / 2, Math.floor(rnd() * 9)];
      // Nobody ever built on the bridges, or on the towers they start from
      if (DUCT_HEADS.some((q) => off(p, q) < DUCT_HEAD_RADIUS + 1.6)) continue;
      stage.spotAt(x, z, house[0]).put(farHouse(house[1], floors, house[2]), 0, 0, 0, { abs: tiers - 0.4, solid: false });
    }
  }
}

/** Lantern hill */
export const hill: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs', 'ceiling'],
  lanterns: 0xffa04a,
  decks: {
    plaza: { name: 'cobbles', colors: [0x5e584c, 0x6e6250, 0x26241f] },
    sanctum: { name: 'paving', colors: [0x7a705c, 0x3a352c] },
    smelter: { name: 'hex', colors: [0x8a8470, 0x1d4646, 0x8a5a24, 0x2a2a26] },
    hive: { name: 'moss' },
    cryo: { name: 'marble', colors: [0x6a6a64, 0x3a3e40, 0x2a2e30, 0x9a7a3a] },
    bridge: { name: 'cobbles', colors: [0x6a6456, 0x5a5244, 0x24221e], scale: 1.3 },
  },
  edges: { face: { name: 'firebrick', colors: [0x6e6656, 0x565044, 0x2e2b25], scale: 2.6 }, cap: 0x8a8068, nosing: 0x7a6a4a, glow: 0.05 },
  wall: { name: 'plaster', colors: [0x3a3c40, 0x2c2e32] },
  pits: { rails: false, water: { deep: 0x04121c, bright: 0x1c4a58, glow: 0x0a1a22, flow: 0.1 }, lake: { deep: 0x04121c, shallow: 0x1c4a58, walls: [170, 130], island: { x: 33, z: -13, r: 70, high: 58 }, arches: { from: BREAK[0], to: BREAK[1], width: CAUSEWAY_SPAN_WIDTH } } },
  dust: 0.3,
  mood: {
    hemiSky: 0x5a74a8, hemiGround: 0x1a1e2c, hemi: 0.4,
    keyColor: 0xa8c4f0, key: 0.6, rimColor: 0xff9a50, rim: 0.2,
    fogColor: 0x0c1424, fogDensity: 0.0024, haze: 0.004,
    lampColor: 0xffc080, lampAccent: 0x8cc4f0, lamp: 0.3,
    env: { top: 0x6a80b0, side: 0x3a4258, floor: 0x12141c, intensity: 0.4 },
    grade: { shadows: 0x081226, highlights: 0xffe6c4, saturation: 1.08, contrast: 1.12, exposure: 1 },
  },
  *dress(stage: Stage) {
    const where = (b: WallBay): { at: Pt; way: number; shore: boolean; hill: number } => {
      const at = tile(stage, b.x, b.z);
      return { at, way: bearing(at), shore: at[0] < 23 && b.baseY < 1, hill: off(at, [U.c, U.r]) };
    };
    const low = (b: WallBay): boolean => b.topY < 30;
    yield metroWalls(stage, { where: (b) => low(b) && where(b).shore, paint: TERMINUS });
    const town = (b: WallBay): boolean => low(b) && !where(b).shore && b.footed && where(b).hill < 24;
    const east = (b: WallBay): boolean => where(b).way < 62 || where(b).way > 318;
    const north = (b: WallBay): boolean => where(b).way > 236 && where(b).way <= 318;
    const square = (b: WallBay): boolean => b.baseY > T.y - 1;
    yield streetWalls(stage, { where: (b) => town(b) && !square(b) && !east(b) && !north(b), houses: TOWN, galleries: 0.4, lamps: [4, 8] });
    yield greenhouseWalls(stage, { where: (b) => town(b) && !square(b) && east(b) });
    yield freightWalls(stage, { where: (b) => town(b) && !square(b) && north(b) && b.baseY < V.y + 1, words: ['LAKE FERRY', 'CARP'], catwalks: false });
    yield cabinWalls(stage, { where: (b) => town(b) && !square(b) && north(b) && b.baseY > V.y + 1 });
    yield officerWalls(stage, { where: (b) => town(b) && square(b) });
    // Round the landings on the other shore, up to the first roofs
    const landing = (b: WallBay, from: number, to: number): boolean => low(b) && b.footed && b.baseY < 1 && !where(b).shore && where(b).hill >= 24 && (from < to ? where(b).way >= from && where(b).way < to : where(b).way >= from || where(b).way < to);
    yield freightWalls(stage, { where: (b) => landing(b, 236, 318), words: ['LAKE FERRY', 'CARP', 'PAPER'], catwalks: false });
    yield greenhouseWalls(stage, { where: (b) => landing(b, 318, 50) });
    yield officerWalls(stage, { where: (b) => landing(b, 50, 140), galleries: 0 });
    yield quays(stage, (b) => low(b) && !b.footed && where(b).hill >= 24);
    yield works(stage);
    yield railings(stage);
    yield roofs(stage);
    yield aqueducts(stage);
    yield farTown(stage);
    yield* quarters(stage);
    // Lines over the streets
    for (let a = 6; a < 360; a += 15) {
      const [p, q] = [rim(V, a, -0.3), rim(U, a + 3, 1.2)].map((k) => stage.spot(...k).world(0, 0, 0));
      if ([82, 172, 131, 33, 58, 300].some((g) => Math.abs(a - g) < 11)) continue;
      const len = Math.hypot(p.x - q.x, p.z - q.z);
      stage.spotAt((p.x + q.x) / 2, (p.z + q.z) / 2, -Math.atan2(q.z - p.z, q.x - p.x) / RAD).put(lanternLine(Math.round(len * 2) / 2, 1.5, a % 11, 0.55, 1.35), 0, 0, 0, { abs: V.y + 6.2, solid: false });
    }
  },
};
