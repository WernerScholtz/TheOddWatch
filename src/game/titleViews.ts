import { MAP_MAP, mainMap } from './maps';
import { loadSaveGame } from './save';
import type { MapId } from '../types';
import type { SectorDef } from './sectors';
import type { SectorTerrain } from '../world/terrain';

/**
 * What is to be seen behind the title: the map somebody is in the middle of, or else the street with the parade over
 * it. The camera drifts between two places and back, in a little over a minute, and never cuts.
 */

/** Tile column, tile row, metres over the deck the drift starts from */
type Spot = [col: number, row: number, up: number];
interface TitleView {
  from: Spot;
  to: Spot;
  look: Spot;
  /** Where it looks at the other end, if somewhere else */
  lookTo?: Spot;
  fov?: number;
}

/** The menu stands on the left, so what is worth seeing is in the middle and to the right of it */
const VIEWS: Partial<Record<MapId, TitleView>> = {
  corner: { from: [68.4, 13.6, 3.2], to: [68.2, 15.4, 5], look: [55, 18.2, 5.8], lookTo: [55, 17.4, 5.8], fov: 58 },
  dock: { from: [10.2, 15.6, 3], to: [9.8, 13.6, 4.4], look: [24, 13.4, 4.2], fov: 58 },
  nautilus: { from: [52, 24, 4], to: [53.6, 21.4, 5.2], look: [35, 30.4, 5.6], fov: 60 },
  switchback: { from: [36.4, 32.4, 10], to: [37.4, 31.8, 8.8], look: [58, 47, 3], lookTo: [57, 44.6, 3], fov: 60 },
  clover: { from: [41.4, 65.2, 4], to: [38.6, 64.8, 5.4], look: [39, 50, 5.4], fov: 58 },
  hourglass: { from: [77, 22.4, 3.2], to: [76.8, 24.4, 4.8], look: [60, 26.4, 5], fov: 58 },
  quarters: { from: [18.3, 25.6, 3.4], to: [18.1, 23.8, 4.4], look: [22, 16.4, 4.8], fov: 60 },
  horseshoe: { from: [56.4, 9.8, 4.4], to: [52.4, 11, 6], look: [55.6, 28, 3.4], fov: 58 },
  nest: { from: [51.6, 28.6, 4], to: [47, 32.4, 6], look: [41, 27.6, 4], lookTo: [40.4, 25.6, 4], fov: 60 },
  islands: { from: [63, 35.8, 7], to: [63.6, 34.8, 8], look: [48, 47, 3], fov: 60 },
};
const FIRST: MapId = 'corner';

/** The map that is built for the title */
export function titleMap(): SectorDef {
  const save = loadSaveGame();
  const at = save && MAP_MAP[save.activeMapId];
  if (!at) return MAP_MAP[FIRST];
  if (VIEWS[at.mapId]) return at;
  // Somebody plays one of the first maps: another place in the same part of the ship
  const near = mainMap(at.id);
  return MAP_MAP[VIEWS[near.mapId] ? near.mapId : FIRST];
}

export interface TitleShot {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

/** Where the camera of the title is at `t` seconds; null on a map nobody has chosen a view for */
export function titleShot(map: SectorDef, terrain: SectorTerrain, t: number): TitleShot | null {
  const view = VIEWS[map.mapId];
  if (!view) return null;
  const world = ([c, r, up]: Spot): [number, number, number] => [(c - (map.cols - 1) / 2) * map.tileSize, up, (r - (map.rows - 1) / 2) * map.tileSize];
  const [a, b] = [world(view.from), world(view.to)];
  const [p, q] = [world(view.look), world(view.lookTo ?? view.look)];
  const deck = terrain.heightAt(a[0], a[2]);
  const k = 0.5 - 0.5 * Math.cos(t * 0.09);
  const mix = (m: number, n: number): number => m + (n - m) * k;
  return { x: mix(a[0], b[0]), y: deck + mix(a[1], b[1]), z: mix(a[2], b[2]), lookX: mix(p[0], q[0]), lookY: deck + mix(p[1], q[1]), lookZ: mix(p[2], q[2]), fov: view.fov ?? 60 };
}
