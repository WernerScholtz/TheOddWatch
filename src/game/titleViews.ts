import { MAP_MAP } from './maps';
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
  // From the far shore over the lake: there is a town to be seen in every act
  hill: { from: [28.6, 47.5, 5], to: [28.6, 45.6, 7], look: [54, 34, 13], lookTo: [54, 33, 13], fov: 58 },
  // The landings
  gullet: { from: [9.5, 15, 4], to: [9, 12.6, 5.6], look: [24, 9.5, 4], lookTo: [24, 9, 4], fov: 60 },
  lowtide: { from: [8.4, 25.4, 3.6], to: [8.8, 28.2, 5.2], look: [24, 24.4, 3.2], lookTo: [24, 25, 3.2], fov: 60 },
  cradle: { from: [13, 25, 5], to: [13.4, 27.4, 7], look: [31, 28.5, -3], lookTo: [31, 29.5, -3], fov: 62 },
  // The first maps, from above and well clear of roofs and pillars
  airlock: { from: [37.4, 36.3, 13.1], to: [41.5, 35.4, 14.9], look: [34.8, 22.1, 7.9], lookTo: [33.4, 22.5, 7.9], fov: 62 },
  cryo: { from: [22.6, 23.1, 10.7], to: [21.8, 26.2, 12.5], look: [40, 28, 5.5], lookTo: [40.3, 26.7, 5.5], fov: 62 },
  smelter: { from: [37.4, 36.3, 12.9], to: [41.1, 35.5, 14.7], look: [34.8, 22.1, 7.7], lookTo: [33.5, 22.4, 7.7], fov: 62 },
  hydroponics: { from: [22.6, 23.1, 10.6], to: [21.8, 26.2, 12.4], look: [40, 28, 5.4], lookTo: [40.3, 26.7, 5.4], fov: 62 },
  commons: { from: [36.9, 36.3, 11.2], to: [41.5, 35.4, 13], look: [35, 22.1, 6], lookTo: [33.4, 22.5, 6], fov: 62 },
  bridge: { from: [37.4, 36.3, 10.7], to: [41.1, 35.5, 12.5], look: [34.8, 22.1, 5.5], lookTo: [33.5, 22.4, 5.5], fov: 62 },
  xenocrypt: { from: [36.9, 36.3, 10.7], to: [42, 35.2, 12.5], look: [35, 22.1, 5.5], lookTo: [33.2, 22.6, 5.5], fov: 62 },
  atrium: { from: [45.7, 50.3, 17.2], to: [53.2, 48.6, 19], look: [42.7, 28.9, 17], lookTo: [40.1, 29.6, 17], fov: 68 },
};
const FIRST: MapId = 'corner';

/** The map that is built for the title. Always the one of the saved run: "Continue" takes it over instead of building it */
export function titleMap(): SectorDef {
  const save = loadSaveGame();
  return (save && MAP_MAP[save.activeMapId]) || MAP_MAP[FIRST];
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
