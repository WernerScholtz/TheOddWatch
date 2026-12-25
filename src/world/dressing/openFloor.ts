import { type SectorDef, sectorGridToWorld } from '../../game/sectors';
import type { Spot, Stage } from '../stage/stage';
import type { Steps } from '../steps';
import { LABELS_ON_RING, ringDecade, ringLabel, ringNumber } from '../props/yearRing';

/**
 * The middle of the floor. A map's own file furnishes the walls and the places that matter; what is left is a lot of
 * bare deck, and bare deck is what people remember of an empty game. Here small scenes are stood where there is most
 * room, always with a wide lane on both sides, and flat things are laid wherever nothing else lies.
 */

/** A small scene that stands by itself, no wall behind it. +Z looks at the core. */
export interface Island {
  /** Everything solid in it is nearer to the middle than this (metres) */
  r: number;
  put: (s: Spot, n: number) => void;
  /** `hive`: only within reach of a breach. `core`: only within sight of the core. */
  where?: 'hive' | 'core';
  /** Turns that much away from looking at the core, instead of a little at random */
  yaw?: number;
}

/** Something flat or tiny that everybody steps over */
export interface Flat {
  /** Level floor it needs (metres from its middle) */
  r: number;
  put: (s: Spot, n: number) => void;
  where?: 'hive' | 'core';
}

export interface OpenFloor {
  /** The first things one sees: they stand left and right of the way Patch looks at the start */
  start?: Island[];
  /** Most important first: the first ones get the largest gaps */
  islands: Island[];
  flats: Flat[];
  /** Metres between two flat things */
  every?: number;
  /** The years of the voyage, let into the deck round the core. Off where the deck there is not the ship's. */
  years?: boolean;
}

/** Room for the Matriarch between an island and whatever is next to it */
const LANE = 4.6;
const STEP = 1.6;
/** Islands keep this far from a breach, from the core and from anything one uses */
const KEEP_GATE = 10;
const KEEP_CORE = 9.5;
const KEEP_PROP = 4;
const KEEP_ROAD = 3.4;
/** People made of light walk about there */
const KEEP_REEL = 7;
const HIVE_REACH = 34;
const CORE_REACH = 34;

interface Keep {
  x: number;
  z: number;
  r: number;
}

const keepOuts = (map: SectorDef, gates: Array<{ x: number; z: number }>): Keep[] => {
  const at = (c: number, r: number, k: number): Keep => {
    const [x, z] = sectorGridToWorld(map, c, r);
    return { x, z, r: k };
  };
  return [
    ...gates.map((g) => ({ x: g.x, z: g.z, r: KEEP_GATE })),
    ...map.coreTiles.map(([c, r]) => at(c, r, KEEP_CORE)),
    ...map.props.map((p) => at(p.col, p.row, KEEP_PROP)),
    ...map.props.filter((p) => p.kind === 'cargo_drop').map((p) => at(p.targetCol, p.targetRow, KEEP_PROP + 1.5)),
    at(...map.playerSpawnTile, KEEP_PROP + 0.5),
    ...(map.siege?.acts ?? []).flatMap((act) => [
      at(...act.heart, KEEP_CORE),
      at(...act.start, KEEP_PROP + 0.5),
      ...(act.work ? [at(...act.work.at, KEEP_PROP)] : []),
      // The road of the wagon, metre by metre
      ...(act.road ?? []).flatMap((p, i, road) => {
        const q = road[Math.min(i + 1, road.length - 1)];
        const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * 2));
        return Array.from({ length: n }, (_, k) => at(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, KEEP_ROAD));
      }),
    ]),
  ];
};

/** `reach` metres round a point are deck of one height, without a step in them */
function level(stage: Stage, x: number, z: number, reach: number, tolerance = 0.06): boolean {
  const pts: Array<[number, number]> = [[x, z]];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (const k of reach > 1.5 ? [0.5, 1] : [1]) pts.push([x + Math.cos(a) * reach * k, z + Math.sin(a) * reach * k]);
  }
  return pts.every(([px, pz]) => stage.terrain.isWalkable(px, pz)) && stage.terrain.isLevel(pts, tolerance);
}

/** Metres ahead of somebody who looks along `yaw`, and to their right */
const inView = (dx: number, dz: number, yaw: number): [number, number] => {
  const [fx, fz] = [-Math.sin(yaw), -Math.cos(yaw)];
  return [dx * fx + dz * fz, -dx * fz + dz * fx];
};

const toCore = (x: number, z: number, cx: number, cz: number): number => (Math.atan2(cx - x, cz - z) * 180) / Math.PI;

export function* furnishFloor(stage: Stage, floor: OpenFloor, gates: Array<{ x: number; z: number }>): Steps {
  const { map, terrain, rnd } = stage;
  const [cc, cr] = map.coreTiles[0];
  const [cx, cz] = sectorGridToWorld(map, cc, cr);
  const keep = keepOuts(map, gates);
  if (map.siege) {
    if (stage.reel) keep.push({ x: stage.reel.middle.x, z: stage.reel.middle.z, r: KEEP_REEL });
    for (const g of stage.guests) keep.push({ x: g.x, z: g.z, r: KEEP_PROP });
  }
  keep.push(...stage.keepSeen.filter((k) => k.high !== 'only'));
  const hive = (x: number, z: number): number => Math.min(...gates.map((g) => Math.hypot(g.x - x, g.z - z)));
  const fits = (where: Island['where'], x: number, z: number): boolean =>
    where === 'hive' ? hive(x, z) < HIVE_REACH : where === 'core' ? Math.hypot(x - cx, z - cz) < CORE_REACH : hive(x, z) > KEEP_GATE + 4;
  // In a siege the heart moves about; the years lie where it comes home
  const home = map.siege?.acts.at(-1)?.heart ?? map.coreTiles[0];
  if (floor.years !== false) yearRing(stage, ...sectorGridToWorld(map, ...home));

  // How much room there is round every bit of deck
  terrain.setObstacles(stage.obstacles);
  const spots: Array<{ x: number; z: number; free: number }> = [];
  for (let x = -terrain.halfW; x < terrain.halfW; x += STEP) {
    for (let z = -terrain.halfD; z < terrain.halfD; z += STEP) {
      if (!terrain.isWalkable(x, z)) continue;
      const y = terrain.heightAt(x, z);
      let free = terrain.edgeDistance(x, z);
      if (free < LANE) continue;
      free = Math.min(free, terrain.propDistance(x, z, y + 0.2, y + 3, 14));
      if (free < LANE) continue;
      for (const k of keep) free = Math.min(free, Math.hypot(k.x - x, k.z - z) - k.r + LANE);
      if (free >= LANE) spots.push({ x, z, free });
    }
  }
  yield;
  const stand = (island: Island, n: number, s: { x: number; z: number }): void => {
    const { x, z } = s;
    const yaw = toCore(x, z, cx, cz) + (island.yaw ?? (rnd() - 0.5) * 50);
    island.put(stage.spotAt(x, z, yaw), n);
    for (const q of spots) q.free = Math.min(q.free, Math.hypot(q.x - x, q.z - z) - island.r);
  };
  const [px, pz] = sectorGridToWorld(map, ...map.playerSpawnTile);
  for (const [n, island] of (floor.start ?? []).entries()) {
    const side = n % 2 ? 1 : -1;
    let best: (typeof spots)[number] | null = null;
    let least = 7;
    for (const s of spots) {
      if (s.free < island.r + LANE) continue;
      const [ahead, aside] = inView(s.x - px, s.z - pz, map.playerStartYaw);
      const off = Math.atan2(aside * side, ahead) * (180 / Math.PI);
      const far = Math.hypot(ahead, aside);
      if (off < 8 || off > 58 || far > 20) continue;
      const cost = Math.abs(far - 8 - island.r) * 0.6 + Math.abs(off - 28) / 9;
      if (cost < least && level(stage, s.x, s.z, island.r + 0.6)) [least, best] = [cost, s];
    }
    if (best) yield stand(island, n + 2, best);
  }
  for (const [n, island] of floor.islands.entries()) {
    const need = island.r + LANE;
    let best: (typeof spots)[number] | null = null;
    let most = 0;
    for (const s of spots) {
      if (s.free < need || !fits(island.where, s.x, s.z)) continue;
      // More room than it could use is no better, so that halls fill up from everywhere and not from their middles
      const worth = Math.min(s.free, need + 3.5) + rnd() * 1.6;
      if (worth <= most || terrain.ceilingAt(s.x, s.z) - terrain.heightAt(s.x, s.z) < 4 || !level(stage, s.x, s.z, island.r + 1.2)) continue;
      most = worth;
      best = s;
    }
    if (best) yield stand(island, n, best);
  }

  // Flat things: near nothing that lies there already
  terrain.setObstacles(stage.obstacles);
  if (floor.flats.length === 0) return;
  const every = floor.every ?? 6;
  const lying = stage.laid.map((p) => ({ x: p.x, z: p.z, r: 2.2 }));
  const recent: number[] = [];
  let n = 0;
  const tries = Math.round((terrain.halfW * terrain.halfD * 4) / (every * every)) * 7;
  for (let i = 0; i < tries; i++) {
    if (i % 256 === 255) yield;
    const x = (rnd() * 2 - 1) * terrain.halfW;
    const z = (rnd() * 2 - 1) * terrain.halfD;
    if (!terrain.isWalkable(x, z) || lying.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) continue;
    const y = terrain.heightAt(x, z);
    if (keep.some((k) => Math.hypot(k.x - x, k.z - z) < (k.r === KEEP_CORE ? KEEP_CORE + 0.6 : 2.6))) continue;
    const near = hive(x, z) < HIVE_REACH * 0.7;
    const free = Math.min(terrain.edgeDistance(x, z), terrain.propDistance(x, z, y + 0.05, y + 2, 4));
    const choice = floor.flats.map((_, k) => k).filter((k) => {
      const f = floor.flats[k];
      if (f.r > free || recent.includes(k)) return false;
      return f.where === 'hive' ? near : f.where === 'core' ? fits('core', x, z) : !near || rnd() < 0.5;
    });
    if (choice.length === 0) continue;
    const k = choice[Math.floor(rnd() * choice.length)];
    const f = floor.flats[k];
    if (!level(stage, x, z, f.r, 0.03)) continue;
    f.put(stage.spotAt(x, z, rnd() * 360), n++);
    lying.push({ x, z, r: every + f.r * 0.6 });
    recent.push(k);
    if (recent.length > Math.min(5, floor.flats.length - 2)) recent.shift();
  }
}

/** 340 brass strokes round the core, one for every year of the voyage. Patch polishes them as they come. */
function yearRing(stage: Stage, cx: number, cz: number): void {
  const { map, terrain } = stage;
  const deck = terrain.heightAt(cx + 5, cz);
  const flat = (x: number, z: number): boolean => terrain.isWalkable(x, z) && Math.abs(terrain.heightAt(x, z) - deck) < 0.03;
  /** Share of the circle that lies on the core's own deck */
  const share = (r: number): number => {
    let n = 0;
    for (let i = 0; i < 68; i++) {
      const a = (i / 68) * Math.PI * 2;
      if (flat(cx + Math.cos(a) * (r + 0.6), cz + Math.sin(a) * (r + 0.6))) n++;
    }
    return n / 68;
  };
  const r = [8.4, 7.8, 7.2, 6.6].find((q) => share(q) === 1) ?? [8.4, 7.8, 7.2, 6.6].sort((a, b) => share(b) - share(a))[0];
  if (share(r) < 0.55) return;
  // Year 0 lies where Patch starts, so that he walks in at the beginning
  const [px, pz] = sectorGridToWorld(map, ...map.playerSpawnTile);
  const from = Math.atan2(pz - cz, px - cx);
  const at = (year: number, out: number): [number, number, number] => {
    const a = from + (year / 340) * Math.PI * 2;
    const x = cx + Math.cos(a) * out;
    const z = cz + Math.sin(a) * out;
    return [x, z, (Math.atan2(Math.cos(a), Math.sin(a)) * 180) / Math.PI];
  };
  const lie = (year: number, out: number, put: (s: Spot) => void): void => {
    const [x, z, yaw] = at(year, out);
    if (flat(x, z)) put(stage.spotAt(x, z, yaw));
  };
  for (let d = 0; d < 34; d++) {
    const ends = [d * 10, d * 10 + 5, d * 10 + 10].every((y) => [r - 0.5, r + 0.5].every((q) => flat(...(at(y, q).slice(0, 2) as [number, number]))));
    if (ends) lie(d * 10 + 5, r, (s) => s.put(ringDecade(d, r), 0, 0, 0, { solid: false }));
  }
  for (let y = 0; y < 340; y += 50) lie(y + 2.6, r - 0.78, (s) => s.put(ringNumber(y), 0, 0, 0, { solid: false }));
  for (const y of LABELS_ON_RING) lie(y, r + 0.95, (s) => s.put(ringLabel(y), 0, 0, 0, { solid: false }));
}
