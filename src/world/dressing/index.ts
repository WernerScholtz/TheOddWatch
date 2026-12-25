import { SECTOR_MOODS, type SectorMood } from '../../graphics/sectorMoods';
import type { SectorDef } from '../../game/sectors';
import { sectorGates } from '../../game/spawnGates';
import type { MapId } from '../../types';
import { Stage } from '../stage/stage';
import { type FittedRoom, WallRun, fitRooms } from '../stage/wallRuns';
import { Mounds } from '../mounds';
import { type Steps, atOnce, inSteps } from '../steps';
import { type SectorTerrain, getSectorTerrain } from '../terrain';
import { buildChains } from '../wallChains';
import { sectorGridToWorld } from '../../game/sectors';
import { BENCH } from '../../game/maps/bench';
import { benchDressing } from './bench';
import { airlock } from './airlock';
import { atrium } from './atrium';
import { bridge } from './bridge';
import { clover } from './clover';
import { commons } from './commons';
import { corner } from './corner';
import { cradle } from './cradle';
import { cryo } from './cryo';
import { dock } from './dock';
import { firstSteps } from './firstSteps';
import type { Dressing } from './dressing';
import { horseshoe } from './horseshoe';
import { hourglass } from './hourglass';
import { hydroponics } from './hydroponics';
import { islands } from './islands';
import { nautilus } from './nautilus';
import { gullet } from './gullet';
import { hill } from './hill';
import { lowtide } from './lowtide';
import { nest } from './nest';
import { settleLife } from './life';
import { scatterLoose } from './loose';
import { furnishFloor } from './openFloor';
import { OPEN_FLOORS } from './openFloors';
import { quarters } from './quarters';
import { smelter } from './smelter';
import { switchback } from './switchback';
import { xenocrypt } from './xenocrypt';
import { MEND_MAP } from '../../game/mending';
import { mendedPlate, workOrder } from '../props/mending';
import { hangingLoad, loadHeight, loadHook, loadOf } from '../props/loads';

export type { Dressing } from './dressing';

/** Maps without a dressing get the random clutter of `sectorDressing.ts` */
const DRESSINGS: Partial<Record<MapId, Dressing>> = { airlock, atrium, bridge, clover, commons, corner, cradle, cryo, dock, gullet, hill, horseshoe, hourglass, hydroponics, islands, lowtide, nautilus, nest, quarters, smelter, switchback, xenocrypt };

if (BENCH) DRESSINGS['bench' as MapId] = benchDressing(BENCH);

export const dressingOf = (map: SectorDef): Dressing | null => DRESSINGS[map.mapId] ?? null;

/** Colour script of a map: its sector's, with whatever its dressing changes */
export function moodOf(map: SectorDef): SectorMood {
  return { ...SECTOR_MOODS[map.id], ...dressingOf(map)?.mood };
}

/** Furnishes a map and tells the terrain what now stands in the way. Null for maps without a dressing. */
export function* dressMap(map: SectorDef, terrain: SectorTerrain, runs: WallRun[], rooms: FittedRoom[]): Steps<Stage | null> {
  const dressing = dressingOf(map);
  if (!dressing) {
    terrain.mounds = null;
    terrain.setObstacles([]);
    return null;
  }
  const stage = new Stage(map, terrain, runs, rooms, sectorGates(map));
  const scenes = dressing.dress(stage);
  for (let s = scenes?.next(); scenes && s && !s.done; s = scenes.next()) {
    if (inSteps(s.value)) yield* s.value;
    yield;
  }
  layJob(stage);
  firstSteps(stage);
  for (const p of map.props) {
    if (p.kind !== 'cargo_drop') continue;
    const s = stage.spot(p.targetCol, p.targetRow, 24);
    const deck = terrain.heightAt(...sectorGridToWorld(map, p.targetCol, p.targetRow));
    const y = loadHeight(deck, map.ceilingHeight);
    s.put(loadHook(Math.max(1, map.ceilingHeight - y - 4.4)), 0, 0, 0, { abs: y + 3.5, solid: false, over: true });
    s.actor(loadOf(map.id), 0, 0, 0, (o) => void (o.position.y = hangingLoad.y - hangingLoad.rest), { abs: y, over: true });
  }
  const open = OPEN_FLOORS[map.mapId];
  if (open) yield* furnishFloor(stage, open, sectorGates(map));
  yield;
  scatterLoose(stage, sectorGates(map));
  settleLife(stage, sectorGates(map));
  terrain.setObstacles(stage.obstacles);
  // Not before: until now it may be the ground of the map that still stands
  terrain.mounds = stage.mounds.length > 0 ? new Mounds(stage.mounds, terrain) : null;
  return stage;
}

/** The work order of the big repair, or the plate that says that it is done */
function layJob(stage: Stage): void {
  const def = MEND_MAP[stage.map.mapId];
  if (!def) return;
  const [col, row, yaw] = def.at;
  stage.spot(col, row, yaw).put(stage.mended ? mendedPlate(def.name) : workOrder(def.name), 0, 0);
  const [x, z] = sectorGridToWorld(stage.map, col, row);
  stage.job = { x, y: stage.deckAt(x, z), z };
}

/** Furnishes a map without drawing it, for tools that only need to know what stands where */
export function dressBlind(map: SectorDef): Stage | null {
  const terrain = getSectorTerrain(map);
  const faces = terrain.faces.filter((f) => f.kind === 'hull' || f.kind === 'bulkhead');
  const runs = buildChains(faces, () => null).map((c) => new WallRun(terrain, c));
  const rooms = fitRooms(terrain, runs, dressingOf(map)?.rooms ?? [], (c, r) => sectorGridToWorld(map, c, r));
  return atOnce(dressMap(map, terrain, runs, rooms));
}
