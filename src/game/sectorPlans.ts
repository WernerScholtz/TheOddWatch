import type { SectorId } from '../types';
import {
  LayoutBuilder,
  arcBand,
  arcPoints,
  circle,
  curve,
  ellipse,
  path,
  poly,
  rect,
  union,
  type Pt,
  type SectorLayout,
} from '../world/terrainShapes';
import type { MapLane } from './sectors';

/**
 * Hand-drawn floor plans for all eight sectors, in tile units (north = row 0, west = col 0).
 *
 * House rules, so every plan stays playable:
 * - Lanes are at least 3.4 tiles wide; the Brood Matriarch needs the room.
 * - Stairs rise at most ~0.9 m per tile and butt against decks of the same height.
 * - Ledges between decks are 1.2 m or more (aliens must use the stairs, PATCH may jump).
 * - Steps up to 0.5 m between decks are walkable by everyone (amphitheatre tiers).
 * - Tunnel roofs clear the deck by 5.6 m or more.
 */
export interface SectorPlan {
  layout: SectorLayout;
  /** In the order the breaches open: the first cluster is breach 1 */
  spawnTiles: Pt[];
  coreTiles: Pt[];
  /** Routes that some aliens prefer over the shortest one */
  lanes?: MapLane[];
  playerSpawnTile: Pt;
  playerStartYaw: number;
  skylights: Array<{ col: number; row: number; radius: number }>;
  /** Hull stretches that open onto space: every outer wall facing `side` in range, within `depth` rows/cols of `edge` */
  windows: Array<{
    side: 'north' | 'south' | 'east' | 'west';
    start: number;
    end: number;
    edge: number;
    depth?: number;
    bottomY: number;
    topY: number;
    hero?: boolean;
  }>;
  /** Console position and effect target, keyed by prop id */
  props: Record<string, { at: Pt; target: Pt }>;
  /** Themed set pieces standing on the deck */
  decor: DecorPlacement[];
}

export interface DecorPlacement {
  kind: 'container' | 'pod' | 'furnace' | 'tree' | 'planter' | 'kiosk' | 'console' | 'egg' | 'obelisk' | 'statue';
  col: number;
  row: number;
  /** Degrees; 0 = long side runs east-west */
  yaw?: number;
  scale?: number;
}

const WEST_FACING = Math.PI / 2;

/** Points spaced evenly on a circle; angles in degrees, 0 = east, 90 = south */
function around(cx: number, cy: number, radius: number, ...degs: number[]): Pt[] {
  return degs.map((d) => [cx + Math.cos((d * Math.PI) / 180) * radius, cy + Math.sin((d * Math.PI) / 180) * radius]);
}

// ---------------------------------------------------------------------------
// 1. Cargo Airlock: twin round docks, a sunken freight rotunda, a raised north
//    gallery and a south service tunnel, meeting at a grand stair to the core.
// ---------------------------------------------------------------------------
function airlock(): SectorPlan {
  const L = new LayoutBuilder();
  L.solid(poly([[8, 12], [22, 9.4], [50, 9.4], [59, 17], [59, 36], [52, 42.6], [46, 47.4], [20, 47.4], [8, 42]], 1), 7.4);

  // Twin docks and the crescent quay between them
  L.floor('hive', 0, circle(8, 13, 6.2), circle(8, 40, 6.2));
  L.floor('hive', 0, path(curve([[8, 13], [13.5, 26.5], [8, 40]]), 5.4));
  L.solid(ellipse(8.6, 26.5, 1.9, 4.6), 5);

  // North gallery: up a stair, then a long bowed balcony to the core terrace
  L.floor('plaza', 0, path(curve([[9, 11], [16, 8.6], [23, 8.4]]), 5));
  L.floor('plaza', 2.4, path(curve([[27.6, 8.6], [37, 9.6], [46, 8.4], [55, 11], [60, 19]]), 5.4));
  L.stairs('bridge', 0, 2.4, [[22.6, 8.4], [28, 8.7]], 5);

  // Sunken freight rotunda
  L.floor('plaza', -2.4, circle(37, 27, 10.6));
  L.floor('hive', 0, path([[13, 26.5], [22.5, 26.5]], 5.4));
  L.stairs('bridge', 0, -2.4, [[22, 26.5], [28, 26.5]], 5.4);
  L.stairs('bridge', 2.4, -2.4, [[38, 11.6], [38, 18.4]], 3.8);

  // South service tunnel, bored under the bulkheads
  L.floor('hive', 0, path(curve([[9, 42], [15, 45.4], [21, 45.6]]), 5));
  L.floor('hive', -2.4, path(curve([[25, 45], [32, 43], [36, 36]]), 5));
  L.stairs('bridge', 0, -2.4, [[20.4, 45.6], [26, 44.7]], 5);
  L.roof(union(path(curve([[17, 45.6], [25, 45], [32, 43], [35.4, 37.8]]), 6)), 5.6, 7.4);

  // South-east stair and loading balcony
  L.floor('plaza', 2.4, path(curve([[48, 40.4], [53.5, 43], [59, 40.4], [61, 33]]), 5.2));
  L.stairs('bridge', -2.4, 2.4, [[43.4, 34.4], [48.8, 40.6]], 4.2);

  // Grand stair and the core terrace
  L.floor('sanctum', 2.4, ellipse(61, 26.5, 8.6, 9.4));
  L.stairs('sanctum', -2.4, 2.4, [[46.4, 26.5], [53, 26.5]], 8.6);

  // Freight islands inside the rotunda
  L.solid(arcBand(37, 27, 5.6, 1.3, 200, 285), 1.6);
  L.solid(arcBand(37, 27, 5.6, 1.3, 35, 120), 1.6);
  // Open cargo shaft: nothing thrown down there comes back
  L.pit('abyss', -15, circle(37, 27, 2.7));
  L.columns(0.7, [31.5, 19.8], [44.5, 19.8], [31, 34.4], [56, 20.6], [56, 32.4]);
  L.solid(rect(44.6, 7.4, 47.2, 9.2, 0.7), 4.6);

  return {
    layout: L.build(),
    spawnTiles: [[4, 13], [5, 13], [4, 40], [5, 40]],
    coreTiles: [[64, 26], [64, 27]],
    lanes: [
      { name: 'gallery', points: curve([[16, 8.6], [27.6, 8.6], [37, 9.6], [46, 8.4], [55, 11], [60, 19]]), width: 5.4 },
      { name: 'service tunnel', points: curve([[9, 42], [15, 45.4], [21, 45.6], [32, 43], [36.4, 36], [43.4, 34.4], [48.8, 40.6], [53.5, 43], [59, 40.4], [61, 33]]), width: 5 },
    ],
    playerSpawnTile: [56, 26],
    playerStartYaw: WEST_FACING,
    skylights: [
      { col: 8, row: 13, radius: 4.6 },
      { col: 37, row: 27, radius: 7.4 },
      { col: 8, row: 40, radius: 4.6 },
      { col: 61, row: 26.5, radius: 5.8 },
    ],
    windows: [
      { side: 'north', start: 29, end: 56, edge: 6, depth: 4, bottomY: 4, topY: 13.5 },
      { side: 'south', start: 49, end: 60, edge: 44, depth: 4, bottomY: 4, topY: 13.5 },
    ],
    props: {
      al_vent: { at: [14.6, 30.4], target: [12.6, 26.5] },
      al_cargo: { at: [42.6, 30.6], target: [32.4, 27] },
      al_repair: { at: [59, 22], target: [58, 26] },
    },
    decor: [
      { kind: 'container', col: 34, row: 35, yaw: 12 },
      { kind: 'container', col: 44.6, row: 23, yaw: 68 },
      { kind: 'container', col: 11.2, row: 9.4, yaw: 40 },
      { kind: 'container', col: 11.4, row: 43.8, yaw: -40 },
      { kind: 'container', col: 56, row: 42.4, yaw: -14 },
      { kind: 'console', col: 66, row: 21.4, yaw: -40 },
      { kind: 'console', col: 66, row: 31.6, yaw: 40 },
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. Cryo Med-Bay: a frozen lake ringed by a promenade, a high sleeper arc to the
//    north and a roofed one to the south, like the chambers of a nautilus.
// ---------------------------------------------------------------------------
function cryo(): SectorPlan {
  const L = new LayoutBuilder();
  const cx = 32;
  const cy = 26.5;
  L.solid(ellipse(cx, cy + 2.4, 26, 21.4), 7.4);

  // Gate lobbies and the quay joining them
  L.floor('hive', 0, circle(7, 14, 5.4), circle(7, 39, 5.4));
  L.floor('hive', 0, path(curve([[7, 14], [11, 26.5], [7, 39]]), 4.6));

  // High sleeper arc (north)
  L.floor('cryo', 2.4, arcBand(cx, cy, 18.4, 5, 222, 352));
  for (const [c, r] of around(cx, cy, 21.4, 236, 249, 262, 275, 288, 301, 314)) L.floor('cryo', 2.4, circle(c, r, 1.9));
  L.floor('hive', 0, path([[7, 14], [13, 14.2]], 4.6));
  L.stairs('bridge', 0, 2.4, [[12.4, 14.3], [18.4, 13.4]], 4.6);

  // Low sleeper arc (south), half of it under a roof
  L.floor('cryo', -2.4, arcBand(cx, cy, 18.4, 5, 12, 138));
  for (const [c, r] of around(cx, cy, 21.4, 46, 59, 72, 85, 98, 111, 124)) L.floor('cryo', -2.4, circle(c, r, 1.9));
  L.floor('hive', 0, path([[7, 39], [13, 38.8]], 4.6));
  L.stairs('bridge', 0, -2.4, [[12.4, 38.7], [18.4, 39.6]], 4.6);
  L.roof(arcBand(cx, cy, 19, 9, 62, 118), 4.4, 7.4);

  // Promenade round the frozen lake, with four causeways to the middle island
  L.floor('cryo', 0, circle(cx, cy, 12.4));
  L.pit('water', -1.6, circle(cx, cy, 7.8));
  L.floor('cryo', 0, circle(cx, cy, 3.6));
  L.floor('bridge', 0, path([[cx - 9, cy], [cx + 9, cy]], 3.6));
  L.floor('bridge', 0, path(curve([[cx + 1, cy - 9], [cx - 1.4, cy - 5.5], [cx, cy - 2]]), 3.4));
  L.floor('hive', 0, path([[10.6, cy], [21, cy]], 4.4));

  // Radial stairs between the three rings
  L.stairs('bridge', 0, 2.4, around(cx, cy, 11.2, 270).concat(around(cx, cy, 16.6, 270)), 4);
  L.stairs('bridge', 0, 2.4, around(cx, cy, 11.2, 318).concat(around(cx, cy, 16.6, 318)), 3.8);
  L.stairs('bridge', 0, -2.4, around(cx, cy, 11.2, 48).concat(around(cx, cy, 16.6, 48)), 4);
  L.stairs('bridge', 0, -2.4, around(cx, cy, 11.2, 122).concat(around(cx, cy, 16.6, 122)), 3.8);

  // Core chamber
  L.floor('sanctum', 2.4, circle(61, cy, 8.2));
  L.floor('sanctum', 2.4, path([[48.6, cy], [56, cy]], 7));
  L.stairs('sanctum', 0, 2.4, [[43.2, cy], [49, cy]], 7);
  L.floor('cryo', 2.4, path(curve([[50.2, 23.6], [53, 23.4], [56, 24]]), 4));
  L.floor('cryo', -2.4, path(curve([[49.8, 30.6], [48.6, 35], [51.4, 37.6]]), 4.6));
  L.stairs('bridge', -2.4, 2.4, [[51, 37.4], [57.2, 32.4]], 4.2);

  // Waist-high curved screens to fight around, and columns
  L.solid(arcBand(cx, cy, 10.2, 0.9, 150, 172), 1.6);
  L.solid(arcBand(cx, cy, 10.2, 0.9, 292, 304), 1.6);
  L.solid(arcBand(cx, cy, 10.2, 0.9, 66, 104), 1.6);
  L.columns(0.65, ...around(61, cy, 6.4, 55, 125, 235, 305));

  return {
    layout: L.build(),
    spawnTiles: [[4, 14], [4, 39], [10, 26]],
    coreTiles: [[64, 26], [64, 27]],
    lanes: [
      { name: 'high arc', points: [[13, 14.2], [17, 13.6], ...around(cx, cy, 18.4, 226, 244, 262, 280, 298, 316, 334, 350), [53, 23.4]], width: 5 },
      { name: 'low arc', points: [[13, 38.8], [17, 39.4], ...around(cx, cy, 18.4, 134, 116, 98, 80, 62, 44, 26), [48.6, 35], [51.4, 37.4], [57.2, 32.4]], width: 5 },
    ],
    playerSpawnTile: [55, 26],
    playerStartYaw: WEST_FACING,
    skylights: [
      { col: cx, row: cy, radius: 8.4 },
      { col: 7, row: 14, radius: 4.2 },
      { col: 7, row: 39, radius: 4.2 },
      { col: 61, row: cy, radius: 5.6 },
    ],
    windows: [
      { side: 'north', start: 20, end: 45, edge: 4, depth: 7, bottomY: 4, topY: 15 },
      { side: 'south', start: 57, end: 66, edge: 34, depth: 3, bottomY: 4.2, topY: 15 },
    ],
    props: {
      cr_valve: { at: [34.6, 24.6], target: [32, 26.5] },
      cr_decoy: { at: [22.8, 22.6], target: [18, 26.5] },
      cr_repair: { at: [58, 21.6], target: [57, 26.5] },
    },
    decor: [
      ...around(cx, cy, 22, 236, 249, 262, 275, 288, 301, 314).map(([col, row]) => ({ kind: 'pod' as const, col, row })),
      ...around(cx, cy, 22, 46, 59, 72, 85, 98, 111, 124).map(([col, row]) => ({ kind: 'pod' as const, col, row })),
      { kind: 'console', col: 61, row: 19.8 },
      { kind: 'console', col: 61, row: 33.2 },
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. Magma Smelter: a lava river snakes north to south; three crossings at three
//    heights, stepped foundry banks and a crucible terrace moated with slag.
// ---------------------------------------------------------------------------
function smelter(): SectorPlan {
  const L = new LayoutBuilder();
  L.solid(poly([[6, 10], [20, 9.4], [40, 9.4], [52, 11], [59, 17], [60, 37], [56, 48], [31, 48], [22, 42.6], [6, 42.6]], 1), 8.2);

  // West bank: three furnace alleys that merge in a kidney-shaped yard
  L.floor('smelter', 0, circle(6.6, 11, 4.8), circle(6.6, 27, 4.8), circle(6.6, 42.6, 4.8));
  L.floor('smelter', 0, path(curve([[7, 11], [14, 9.4], [20, 12], [24, 19]]), 5));
  L.floor('smelter', 0, path(curve([[7, 27], [14, 29], [20, 26], [27, 27]]), 5));
  L.floor('smelter', 0, path(curve([[7, 42.6], [14, 43.6], [20, 40], [24, 33]]), 5));
  L.floor('smelter', 0, ellipse(25, 26.5, 6, 9));
  L.floor('smelter', 0, path(curve([[6, 14], [10.4, 19], [6.6, 25]]), 4), path(curve([[6.6, 30], [10.6, 35], [6, 40]]), 4));

  // The river
  const river = path(curve([[34, 2], [30, 9], [37, 17], [40, 26.5], [34, 36], [31, 44], [36, 52]]), 7);
  L.floor('smelter', 2.4, path(curve([[41, 5.5], [38, 10], [43.5, 17]]), 6));
  L.pit('lava', -2.2, river);

  // North crossing: climbs over the river to the upper foundry
  L.floor('plaza', 2.4, path(curve([[25, 8], [32, 8.4], [41, 9.6], [49, 10], [56, 13.6]]), 5));
  L.stairs('bridge', 0, 2.4, [[17.2, 10.4], [18.4, 9.8], [24.4, 8]], 4.4);
  L.floor('bridge', 2.4, path([[26, 8.1], [38, 9.3]], 4));

  // Middle crossing: a broad flat span
  L.floor('bridge', 0, path([[29, 26.5], [45, 26.5]], 5.2));
  L.floor('smelter', 0, poly([[43.6, 23], [48, 22], [50, 26.5], [48, 31], [43.6, 30]], 0.8));

  // South crossing: down through the slag tunnel
  L.floor('smelter', -1.2, path(curve([[27.6, 41.2], [34, 42], [42, 43.4], [48.6, 42]]), 5));
  L.stairs('bridge', 0, -1.2, [[24, 38.4], [28.4, 41.2]], 4.4);
  L.roof(path(curve([[36.4, 42.4], [42, 43.4], [48, 42.2]]), 7), 5.4, 8.2);
  L.floor('smelter', 2.4, path(curve([[54, 39.4], [58, 36], [60, 32]]), 5));
  L.stairs('bridge', -1.2, 2.4, [[48, 42.2], [54.4, 39.2]], 4.6);

  // Crucible terrace behind its slag moat
  L.floor('smelter', 2.4, path(curve([[55, 13], [59, 16], [60, 21]]), 5));
  L.floor('sanctum', 4.8, ellipse(62, 26.5, 7.2, 8));
  L.pit('lava', -1, arcBand(62, 26.5, 9.4, 2.2, 145, 164), arcBand(62, 26.5, 9.4, 2.2, 196, 215));
  L.stairs('sanctum', 0, 4.8, [[49.2, 26.5], [56.4, 26.5]], 5);
  L.stairs('sanctum', 2.4, 4.8, [[59.6, 16.4], [60.4, 20.6]], 4.6);
  L.stairs('sanctum', 2.4, 4.8, [[59.6, 36.6], [60.4, 32.4]], 4.6);

  // Middle yard to the two banks: side stairs so lanes can be swapped
  L.stairs('bridge', 0, 2.4, [[46.4, 23.4], [46.4, 17.4]], 3.8);
  L.floor('smelter', 2.4, path([[46.4, 17.8], [46.4, 11]], 3.8));

  // Furnaces and columns
  L.solid(circle(24, 26.5, 2.3), 6.4);
  L.solid(circle(14, 18.6, 3.1), 8.2);
  L.solid(circle(14, 35.2, 3.1), 8.2);
  L.columns(0.65, [57, 21.8], [57, 31.2], [43.4, 24.2], [43.4, 28.8]);

  return {
    layout: L.build(),
    spawnTiles: [[4, 27], [4, 11], [4, 42]],
    coreTiles: [[65, 26], [65, 27]],
    lanes: [
      { name: 'upper foundry', points: curve([[14, 9.6], [18.4, 9.8], [24.4, 8], [32, 8.4], [41, 9.6], [49, 10], [56, 13.2], [59.6, 16.4], [60.4, 21]]), width: 5 },
      { name: 'slag tunnel', points: curve([[24, 38.4], [28.4, 41.2], [34, 42], [42, 43.4], [48, 42.2], [54.4, 39.2], [58.4, 36], [60.4, 32]]), width: 5 },
    ],
    playerSpawnTile: [59, 26],
    playerStartYaw: WEST_FACING,
    skylights: [
      { col: 25, row: 20.6, radius: 4.6 },
      { col: 37, row: 26.5, radius: 6.4 },
      { col: 48, row: 9.4, radius: 4.6 },
      { col: 62, row: 26.5, radius: 5.6 },
    ],
    windows: [
      { side: 'north', start: 38, end: 58, edge: 7, depth: 4, bottomY: 4.4, topY: 18 },
      { side: 'south', start: 9, end: 20, edge: 46, depth: 4, bottomY: 2.4, topY: 16 },
    ],
    props: {
      sm_drop: { at: [41.6, 24.8], target: [37, 26.5] },
      sm_shutter: { at: [44, 41.6], target: [38, 42.8] },
      sm_repair: { at: [63, 21], target: [61, 26.5] },
    },
    decor: [
      { kind: 'furnace', col: 20.8, row: 21, yaw: 90 },
      { kind: 'furnace', col: 20.8, row: 32, yaw: 90 },
      { kind: 'furnace', col: 9.8, row: 27, yaw: 90, scale: 0.8 },
      { kind: 'container', col: 57.4, row: 12.4, yaw: 30 },
      { kind: 'console', col: 66.4, row: 21.6, yaw: -40 },
      { kind: 'console', col: 66.4, row: 31.4, yaw: 40 },
    ],
  };
}

// ---------------------------------------------------------------------------
// 4. Hydroponics: an overgrown dome with a spiral hill in the middle, two winding
//    streams, root tunnels and meandering garden paths.
// ---------------------------------------------------------------------------
function hydroponics(): SectorPlan {
  const L = new LayoutBuilder();
  const hx = 33;
  const hy = 26.5;

  // Gate glades
  L.floor('hive', 0, circle(6.4, 11, 4.6), circle(6.4, 42, 4.6), ellipse(33, 6.4, 5.6, 3.8), ellipse(33, 46.6, 5.6, 3.8));
  // The garden floor: overlapping blobs rather than one round room
  L.floor('hive', 0, ellipse(20, 21, 9, 9.4), ellipse(20, 33, 9.4, 8.6), ellipse(33, 15, 9.6, 7), ellipse(34, 38, 10.4, 7), ellipse(46, 24, 8, 10), ellipse(45, 33.4, 7.4, 7));
  L.floor('hive', 0, ellipse(hx, hy, 14, 13));
  // Meandering approaches
  L.floor('hive', 0, path(curve([[6.4, 11], [12, 9.6], [16, 14]]), 4.6));
  L.floor('hive', 0, path(curve([[6.4, 42], [12, 43.4], [16, 38]]), 4.6));
  L.floor('hive', 0, path(curve([[7, 13], [9, 20], [6.6, 27], [9.6, 34], [7, 40]]), 4));
  L.floor('hive', 0, path([[33, 7], [33, 12]], 6), path([[33, 46], [33, 40]], 6));

  // Streams
  L.pit('water', -1.5, path(curve([[25, 9], [21.4, 15], [23.4, 21], [18, 26.5], [21, 33], [17.4, 39], [22, 44.6]]), 2.6));
  L.pit('water', -1.5, path(curve([[45, 13], [47.4, 19], [44.4, 26], [48, 33], [44, 40.6]]), 2.4));
  L.floor('bridge', 0, path(curve([[17, 18.4], [22.4, 17.6], [27, 18.4]]), 3.8));
  L.floor('bridge', 0, path([[14, 26.5], [24, 26.5]], 4));
  L.floor('bridge', 0, path(curve([[15.6, 36.6], [20, 36], [25, 35]]), 3.8));
  L.floor('bridge', 0, path([[42, 18.6], [51, 18.6]], 3.8), path([[40, 34.6], [51, 34.6]], 3.8), path([[41, 26.5], [50, 26.5]], 4.2));

  // The spiral hill: two terraces and a stair that winds up around them
  L.floor('cryo', 2.4, circle(hx, hy, 8.4));
  L.floor('sanctum', 4.8, circle(hx, hy, 4.4));
  L.stairs('bridge', 0, 2.4, arcPoints(hx, hy, 9.4, 200, 158), 3.8);
  L.floor('sanctum', 4.8, arcBand(hx, hy, 6, 3.4, 302, 326));
  L.stairs('bridge', 2.4, 4.8, arcPoints(hx, hy, 6, 246, 303), 3.4);
  L.stairs('bridge', 0, 2.4, around(hx, hy, 12.4, 352).concat(around(hx, hy, 7.4, 352)), 3.8);
  L.stairs('bridge', 0, 2.4, around(hx, hy, 12, 45).concat(around(hx, hy, 7, 45)), 3.8);

  // Root tunnels hugging the dome wall on both flanks
  L.floor('hive', 0, path(curve([[39, 8], [47, 6.6], [55, 10], [59, 17]]), 4.4));
  L.floor('hive', 0, path(curve([[39, 45.4], [47, 46.6], [55, 43], [59, 36]]), 4.4));
  L.roof(path(curve([[42.6, 7], [47, 6.6], [55, 10], [57, 13]]), 6), 5.8, 7.6);
  L.roof(path(curve([[42.6, 46.2], [47, 46.6], [55, 43], [57, 40]]), 6), 5.8, 7.6);

  // Conservatory sanctum
  L.floor('sanctum', 2.4, ellipse(61.4, 26.5, 7.4, 8.4));
  L.stairs('sanctum', 0, 2.4, [[50.6, 26.5], [56, 26.5]], 6.4);
  L.stairs('sanctum', 0, 2.4, [[59.2, 15], [60.6, 20.8]], 4.2);
  L.stairs('sanctum', 0, 2.4, [[59.2, 38], [60.6, 32.2]], 4.2);

  // Leaf-shaped hedges and planters
  L.solid(poly([[27, 11.6], [30.4, 13.4], [27.4, 15.2], [25.6, 13.8]], 0.5), 1.7);
  L.solid(poly([[39, 38], [42.4, 40], [38, 41.4], [36.4, 40]], 0.5), 1.7);
  L.solid(path(curve([[13.4, 18.6], [15.2, 22], [14, 24.4]]), 1.3), 1.7);
  L.solid(path(curve([[15.4, 30], [16, 32.4], [14.8, 34.8]]), 1.3), 1.7);
  L.solid(path(curve([[40.4, 12.4], [42.6, 14.4], [42.4, 16.4]]), 1.2), 1.7);
  L.solid(circle(29.4, 38.4, 1.4), 1.7);

  return {
    layout: L.build(),
    spawnTiles: [[4, 11], [4, 42], [33, 5], [33, 48]],
    coreTiles: [[64, 26], [64, 27]],
    lanes: [
      { name: 'north roots', points: curve([[35, 8], [39, 8], [47, 6.6], [55, 10], [59, 17], [60.6, 21]]), width: 4.4 },
      { name: 'south roots', points: curve([[35, 45.4], [39, 45.4], [47, 46.6], [55, 43], [59, 36], [60.6, 32]]), width: 4.4 },
      { name: 'over the hill', points: [...arcPoints(hx, hy, 9.4, 202, 158), ...arcPoints(hx, hy, 6.4, 140, 45), ...around(hx, hy, 12, 45)], width: 4 },
    ],
    playerSpawnTile: [58, 26],
    playerStartYaw: WEST_FACING,
    skylights: [
      { col: hx, row: hy, radius: 9.6 },
      { col: 14, row: 20, radius: 5 },
      { col: 14, row: 33.6, radius: 5 },
      { col: 61, row: 26.5, radius: 5.6 },
    ],
    windows: [
      { side: 'north', start: 40, end: 57, edge: 6, depth: 6, bottomY: 7.8, topY: 24, hero: true },
      { side: 'south', start: 40, end: 57, edge: 47, depth: 6, bottomY: 7.8, topY: 24, hero: true },
      { side: 'north', start: 11, end: 29, edge: 9, depth: 5, bottomY: 1.6, topY: 22, hero: true },
      { side: 'south', start: 11, end: 29, edge: 44, depth: 5, bottomY: 1.6, topY: 22, hero: true },
    ],
    props: {
      hy_cryo: { at: [27.4, 24], target: [29, 22] },
      hy_decoy: { at: [37.4, 16.6], target: [34, 15] },
      hy_repair: { at: [60, 21.6], target: [59, 26.5] },
    },
    decor: [
      { kind: 'tree', col: hx, row: hy, scale: 1.5 },
      { kind: 'tree', col: 27.6, row: 13.4 },
      { kind: 'tree', col: 39, row: 39.8 },
      { kind: 'tree', col: 14.4, row: 21.6, scale: 0.8 },
      { kind: 'tree', col: 15.9, row: 32.4, scale: 0.8 },
      { kind: 'tree', col: 29.4, row: 38.4, scale: 0.7 },
      { kind: 'tree', col: 51.4, row: 22, scale: 0.9 },
      { kind: 'tree', col: 51, row: 31, scale: 0.9 },
      { kind: 'planter', col: 65.4, row: 21.4, yaw: -40 },
      { kind: 'planter', col: 65.4, row: 31.6, yaw: 40 },
    ],
  };
}

// ---------------------------------------------------------------------------
// 5. Crew Commons: crooked shopping lanes around a stepped amphitheatre, with a
//    transit tunnel on one side and a roof-top promenade on the other.
// ---------------------------------------------------------------------------
function commons(): SectorPlan {
  const L = new LayoutBuilder();
  const px = 35;
  const py = 26.5;
  L.solid(poly([[8, 10.4], [15, 9.4], [26, 6], [44, 6], [50, 10], [57, 13.6], [59, 18], [59, 38], [50, 48], [26, 49], [8, 44]], 1), 7.6);

  // Gate forecourts
  L.floor('plaza', 0, circle(6.6, 9.6, 4.6), rect(2.4, 22.4, 11, 30.6, 2.6), circle(6.6, 43.4, 4.6), ellipse(36, 5.8, 5.4, 3.4));

  // Crooked market lanes
  L.floor('plaza', 0, path(curve([[7, 9.6], [14, 8], [19, 12.6], [18, 19], [23, 23]]), 4.6));
  L.floor('plaza', 0, path([[10, 26.5], [24, 26.5]], 5));
  L.floor('plaza', 0, path(curve([[7, 43.4], [13.6, 45], [18.6, 41], [17.6, 34.4], [23, 30]]), 4.6));
  L.floor('plaza', 0, path(curve([[6.6, 12], [11.6, 17.6], [7.6, 24]]), 4), path(curve([[7.6, 29], [11.6, 35.4], [6.6, 41]]), 4));

  // Amphitheatre: shallow tiers everyone can walk, down to the fountain stage
  L.floor('plaza', 0, ellipse(px, py, 14, 13.4));
  L.floor('sanctum', -0.48, ellipse(px, py, 11.6, 11));
  L.floor('plaza', -0.96, ellipse(px, py, 9.2, 8.6));
  L.floor('sanctum', -1.44, ellipse(px, py, 6.8, 6.2));
  L.pit('water', -2.6, circle(px, py, 2.1));
  L.floor('plaza', 0, path([[36, 6], [36, 15]], 5));

  // Roof-top promenade (north-east): up, over and round to the core
  L.floor('bridge', 3.6, path(curve([[44.4, 11.4], [50, 8.6], [56.4, 11], [59.4, 17]]), 5));
  L.stairs('bridge', 0, 3.6, [[40.6, 16.6], [45, 10.8]], 4.4);

  // Transit tunnel (south): ramps down to the old monorail bed
  L.floor('smelter', -2.4, path(curve([[25, 44.6], [34, 45.6], [44, 44.6], [51, 40.4]]), 5.4));
  L.stairs('bridge', 0, -2.4, [[19, 43.4], [25.6, 44.8]], 4.6);
  L.ramp('smelter', 0, -2.4, [[35, 38.6], [35, 44]], 4.6);
  L.roof(path(curve([[25.4, 44.7], [31.6, 45.5], [38.4, 45.4], [44, 44.6], [50, 41]]), 8), 4.4, 7.6);
  L.stairs('bridge', -2.4, 2.4, [[50.4, 40.8], [56.6, 35.4]], 4.6);

  // Core terrace
  L.floor('sanctum', 2.4, ellipse(61, 26.5, 8, 9.6));
  L.stairs('sanctum', 0, 2.4, [[47.6, 26.5], [54, 26.5]], 7.4);
  L.stairs('bridge', 3.6, 2.4, [[59, 16.4], [60.6, 19.8]], 4.8);

  // Shop kiosks with rounded corners, and planters round the plaza
  L.solid(poly([[12.6, 12.4], [15, 13], [14.4, 17], [12.8, 16.4]], 0.4), 5);
  L.solid(arcBand(px, py, 12.8, 1, 128, 152), 1.6);
  L.solid(arcBand(px, py, 12.8, 1, 208, 232), 1.6);
  L.solid(arcBand(px, py, 8, 0.9, 60, 88), 0.6);
  L.solid(arcBand(px, py, 8, 0.9, 272, 300), 0.6);
  L.columns(0.6, ...around(px, py, 12.6, 20, 340, 75, 285), [57, 20.8], [57, 32.2]);

  return {
    layout: L.build(),
    spawnTiles: [[4, 26], [4, 9], [4, 43], [36, 4]],
    coreTiles: [[64, 26], [64, 27]],
    lanes: [
      { name: 'roof walk', points: curve([[39.6, 18], [45, 10.8], [50, 8.6], [56.4, 11], [59.4, 17], [60.6, 20]]), width: 5 },
      // The back alleys from the corner gates to the main street
      { name: 'main street', points: [...curve([[6.6, 12], [11.6, 17.6], [7.6, 24]]), [10, 26.5], [24, 26.5], [10, 26.5], ...curve([[7.6, 29], [11.6, 35.4], [6.6, 41]])], width: 4.6 },
      { name: 'transit tunnel', points: curve([[13.6, 45], [19, 43.6], [25.6, 44.8], [34, 45.6], [44, 44.6], [50.4, 40.8], [56.6, 35.4]]), width: 5 },
    ],
    playerSpawnTile: [57, 26],
    playerStartYaw: WEST_FACING,
    skylights: [
      { col: px, row: py, radius: 9 },
      { col: 6.6, row: 26.5, radius: 4 },
      { col: 50, row: 9.4, radius: 4 },
      { col: 61, row: 26.5, radius: 5.6 },
    ],
    windows: [
      { side: 'north', start: 44, end: 59, edge: 7, depth: 6, bottomY: 5.2, topY: 15.5 },
      { side: 'south', start: 56, end: 66, edge: 35, depth: 4, bottomY: 4.2, topY: 15.5 },
      { side: 'north', start: 10, end: 20, edge: 6, depth: 4, bottomY: 2, topY: 14 },
    ],
    props: {
      cm_decoy: { at: [38.6, 23], target: [35, 22] },
      cm_drop: { at: [22.6, 24.4], target: [18, 26.5] },
      cm_repair: { at: [60, 21], target: [58, 26.5] },
    },
    decor: [
      { kind: 'kiosk', col: 28.8, row: 15.8, yaw: -30 },
      { kind: 'kiosk', col: 28.8, row: 37.2, yaw: 30 },
      { kind: 'kiosk', col: 44.8, row: 34.2, yaw: -46 },
      { kind: 'planter', col: 65.6, row: 21, yaw: -40 },
      { kind: 'planter', col: 65.6, row: 32, yaw: 40 },
    ],
  };
}

// ---------------------------------------------------------------------------
// 6. Command Bridge: a fan of curved command tiers stepping down to the core, in
//    front of a bowed panoramic window.
// ---------------------------------------------------------------------------
function bridge(): SectorPlan {
  const L = new LayoutBuilder();
  const fx = 58;
  const fy = 26.5;
  const ring = (radius: number, width: number, a0: number, a1: number) => arcBand(fx, fy, radius, width, a0, a1);
  const spoke = (deg: number, r0: number, r1: number) => around(fx, fy, r0, deg).concat(around(fx, fy, r1, deg));

  L.solid(ring(29, 48, 114, 246), 8.4);

  // Outer tier: the long back corridor every gate opens onto
  L.floor('plaza', 4.8, ring(43, 5.2, 148, 212));
  L.floor('plaza', 4.8, circle(17.4, 6.6, 4.4), circle(17.4, 46.4, 4.4), circle(8.6, 26.5, 5.2));
  L.floor('plaza', 4.8, path(curve([[17.4, 6.6], [20, 9.4], [22, 10.6]]), 4), path(curve([[17.4, 46.4], [20, 43.6], [22, 42.4]]), 4));

  // Middle tier
  L.floor('cryo', 2.4, ring(31.4, 6, 133, 227));
  // Inner tier
  L.floor('plaza', 0, ring(20, 6.4, 116, 244));
  // The pit of the theatre
  L.floor('sanctum', -2.4, circle(fx, fy, 12.4));

  // Walls between tiers only open at the stairs, staggered so no lane is straight
  L.stairs('bridge', 4.8, 2.4, spoke(156, 41.4, 34), 4.4);
  L.stairs('bridge', 4.8, 2.4, spoke(180, 41.4, 34), 4.6);
  L.stairs('bridge', 4.8, 2.4, spoke(204, 41.4, 34), 4.4);
  L.stairs('bridge', 2.4, 0, spoke(142, 29, 22.6), 4.4);
  L.stairs('bridge', 2.4, 0, spoke(168, 29, 22.6), 4.2);
  L.stairs('bridge', 2.4, 0, spoke(194, 29, 22.6), 4.2);
  L.stairs('bridge', 2.4, 0, spoke(220, 29, 22.6), 4.4);
  L.stairs('sanctum', 0, -2.4, spoke(180, 17.4, 11.2), 7);
  L.stairs('bridge', 0, -2.4, spoke(126, 17.4, 11.2), 4.4);
  L.stairs('bridge', 0, -2.4, spoke(234, 17.4, 11.2), 4.4);

  // North officers' gate and its curved tunnel into the middle tier
  L.floor('hive', 2.4, circle(46, 5.2, 3.8));
  L.floor('hive', 2.4, path(curve([[45, 5], [40, 3.9], [36.4, 6]]), 4.2));
  L.roof(path(curve([[42.6, 4.2], [40, 3.9], [38.4, 4.6]]), 7), 8.2, 9.4);

  // Command podium: the core sits proud of the pit, reached by three short stairs
  L.floor('sanctum', 0, circle(fx + 3, fy, 5.6));
  L.stairs('sanctum', -2.4, 0, [[fx - 6.8, fy], [fx - 1.8, fy]], 5);
  L.stairs('sanctum', -2.4, 0, [[fx + 1.4, fy - 10], [fx + 2.2, fy - 4.6]], 4);
  L.stairs('sanctum', -2.4, 0, [[fx + 1.4, fy + 10], [fx + 2.2, fy + 4.6]], 4);

  // Console rows, curved with the tiers
  for (const [a0, a1] of [[150, 160], [174, 186], [200, 210]]) L.solid(ring(20, 1, a0, a1), 1.4);
  for (const [a0, a1] of [[150, 158], [177, 185], [204, 212]]) L.solid(ring(31.4, 1, a0, a1), 3.8);
  L.columns(0.65, ...around(fx, fy, 11, 65, 295, 153, 207));

  return {
    layout: L.build(),
    spawnTiles: [[6, 26], [17, 6], [17, 47], [47, 5]],
    coreTiles: [[61, 26], [61, 27]],
    lanes: [
      { name: 'port tiers', points: [...spoke(156, 41.4, 32), ...arcPoints(fx, fy, 31.4, 155, 142), ...spoke(142, 29, 21), ...arcPoints(fx, fy, 20, 141, 126), ...spoke(126, 17.4, 11)], width: 5 },
      { name: 'starboard tiers', points: [...spoke(204, 41.4, 32), ...arcPoints(fx, fy, 31.4, 205, 220), ...spoke(220, 29, 21), ...arcPoints(fx, fy, 20, 221, 234), ...spoke(234, 17.4, 11)], width: 5 },
    ],
    playerSpawnTile: [55, 26],
    playerStartYaw: WEST_FACING,
    skylights: [
      { col: 8.6, row: 26.5, radius: 4 },
      { col: 32, row: 26.5, radius: 6 },
      { col: 58, row: 26.5, radius: 8.6 },
    ],
    windows: [
      { side: 'east', start: 14, end: 39, edge: 69, depth: 9, bottomY: -0.6, topY: 21.5, hero: true },
      { side: 'north', start: 50, end: 67, edge: 15, depth: 7, bottomY: -0.6, topY: 20.5, hero: true },
      { side: 'south', start: 50, end: 67, edge: 38, depth: 7, bottomY: -0.6, topY: 20.5, hero: true },
    ],
    props: {
      br_shutter: { at: [28.6, 22.4], target: [26.8, 21] },
      br_cryo: { at: [48.6, 30.8], target: [47, 26.5] },
      br_repair: { at: [58, 23.4], target: [57, 26.5] },
    },
    decor: [
      { kind: 'console', col: 64.6, row: 18.4, yaw: -50 },
      { kind: 'console', col: 64.6, row: 34.6, yaw: 50 },
      { kind: 'console', col: 39.4, row: 21, yaw: 74 },
      { kind: 'console', col: 39.4, row: 32, yaw: -74 },
      { kind: 'statue', col: 15.4, row: 31.6 },
      { kind: 'statue', col: 15.4, row: 21.4 },
    ],
  };
}

// ---------------------------------------------------------------------------
// 7. Xenocrypt: five gates spiral down into an abyss around the monolith island.
// ---------------------------------------------------------------------------
function xenocrypt(): SectorPlan {
  const L = new LayoutBuilder();
  const cx = 35.5;
  const cy = 26.5;
  // Spiral lane from (radius r0, angle a0) in to (r1, a1), slightly squashed to fit the hull
  const spiral = (r0: number, a0: number, r1: number, a1: number): Pt[] =>
    Array.from({ length: 15 }, (_, i) => {
      const t = i / 14;
      const a = ((a0 + (a1 - a0) * t) * Math.PI) / 180;
      const rad = r0 + (r1 - r0) * t;
      return [cx + Math.cos(a) * rad * 1.12, cy + Math.sin(a) * rad * 0.94];
    });
  L.solid(ellipse(cx, cy, 27, 21), 9.4);

  // Gates
  L.floor('hive', 4.8, circle(6.4, 13, 4.4), circle(5.6, 30, 4.4), circle(14, 45, 4.4), circle(45, 5.4, 4.2), circle(60, 43, 4.4));
  // Bends feeding the spirals
  L.floor('hive', 4.8, path(curve([[6.4, 13], [11, 12.4], [15.6, 14.4]]), 4.6));
  L.floor('hive', 4.8, path(curve([[5.6, 30], [9.4, 33.4], [13.4, 34.6]]), 4.6));
  L.floor('hive', 4.8, path(curve([[14, 45], [20, 46.2], [25.4, 44.8]]), 4.6));
  L.floor('hive', 4.8, path(curve([[45, 5.4], [50.6, 8.4], [55, 12.4]]), 4.6));
  L.floor('hive', 4.8, path(curve([[60, 43], [57.6, 38.4], [58.6, 33]]), 4.6));

  // Mid terrace: a broken ring at 2.4 m that the stairs drop onto
  L.floor('plaza', 2.4, arcBand(cx, cy, 17.4, 5, 196, 300), arcBand(cx, cy, 17.4, 5, 330, 384), arcBand(cx, cy, 17.4, 5, 52, 170));
  L.stairs('bridge', 4.8, 2.4, [[14.6, 14], [20, 16.4]], 4.4);
  L.stairs('bridge', 4.8, 2.4, [[12.8, 34.4], [18.8, 32.6]], 4.4);
  L.stairs('bridge', 4.8, 2.4, [[24.6, 45], [29.6, 41.4]], 4.4);
  L.stairs('bridge', 4.8, 2.4, [[55, 12.2], [51.4, 17.6]], 4.4);
  L.stairs('bridge', 4.8, 2.4, [[58.4, 34], [52.6, 31.6]], 4.4);
  // Nest burrows joining the pieces of the ring
  L.floor('hive', 2.4, arcBand(cx, cy, 17.4, 3.8, 296, 334), arcBand(cx, cy, 17.4, 3.8, 18, 58), arcBand(cx, cy, 17.4, 3.8, 164, 202));
  L.roof(arcBand(cx, cy, 17.4, 7, 301, 325), 8.2, 9.4);
  L.roof(arcBand(cx, cy, 17.4, 7, 34, 52), 8.2, 9.4);

  // Inner ring round the abyss
  L.floor('cryo', 0, circle(cx, cy, 13));
  L.pit('abyss', -16, circle(cx, cy, 9.4));
  L.stairs('bridge', 2.4, 0, spiral(16.6, 238, 12, 212), 3.8);
  L.stairs('bridge', 2.4, 0, spiral(16.6, 120, 12, 94), 3.8);
  L.stairs('bridge', 2.4, 0, spiral(16.6, 0, 12, -26), 3.8);

  // Monolith island on three curved causeways
  L.floor('sanctum', 0, circle(cx, cy, 5.8));
  for (const a of [150, 270, 30]) {
    L.floor('bridge', 0, path(curve([...around(cx, cy, 10.6, a + 24), ...around(cx, cy, 7.4, a + 12), ...around(cx, cy, 4.4, a)]), 3.7));
  }

  // Bone-like ribs and resin columns
  for (const a of [246, 262, 278]) L.solid(arcBand(cx, cy, 18.6, 1, a - 2.6, a + 2.6), 4.4);
  for (const a of [74, 136, 152]) L.solid(arcBand(cx, cy, 18.6, 1, a - 2.6, a + 2.6), 4.4);
  L.columns(0.6, ...around(cx, cy, 11.6, 62, 182, 302));

  return {
    layout: L.build(),
    spawnTiles: [[12, 46], [45, 3], [4, 12], [62, 45], [3, 30]],
    coreTiles: [[35, 26], [36, 26], [35, 27], [36, 27]],
    lanes: [
      { name: 'west stair', points: [...arcPoints(cx, cy, 17.4, 180, 242), ...spiral(16.6, 238, 12, 212)], width: 5 },
      { name: 'south stair', points: [...arcPoints(cx, cy, 17.4, 60, 124), ...spiral(16.6, 120, 12, 94)], width: 5 },
      { name: 'east stair', points: [...arcPoints(cx, cy, 17.4, -60, 4), ...spiral(16.6, 0, 12, -26)], width: 5 },
    ],
    playerSpawnTile: [38, 29],
    playerStartYaw: WEST_FACING,
    skylights: [
      { col: cx, row: cy, radius: 10 },
      { col: 6.4, row: 13, radius: 3.6 },
      { col: 60, row: 43, radius: 3.6 },
    ],
    windows: [
      { side: 'north', start: 40, end: 52, edge: 3, depth: 5, bottomY: 6.4, topY: 25, hero: true },
      { side: 'south', start: 9, end: 26, edge: 48, depth: 5, bottomY: 6.4, topY: 25, hero: true },
      { side: 'south', start: 55, end: 66, edge: 47, depth: 5, bottomY: 6.4, topY: 25, hero: true },
      { side: 'north', start: 2, end: 14, edge: 9, depth: 5, bottomY: 6.4, topY: 25, hero: true },
    ],
    props: {
      xc_vent: { at: [24.2, 23.4], target: [18.2, 27.4] },
      xc_decoy: { at: [44.6, 19.8], target: [46.6, 27.5] },
      xc_repair: { at: [31.6, 29.4], target: [35.5, 30.6] },
    },
    decor: [
      { kind: 'egg', col: 9.4, row: 10.4 },
      { kind: 'egg', col: 8.6, row: 27.4 },
      { kind: 'egg', col: 17, row: 47.4, scale: 0.8 },
      { kind: 'egg', col: 48, row: 5, scale: 0.8 },
      { kind: 'egg', col: 62.8, row: 40.4 },
      { kind: 'egg', col: 41.6, row: 43.8 },
      { kind: 'egg', col: 24.4, row: 10.6 },
      { kind: 'obelisk', col: 35.5, row: 7.4 },
      { kind: 'obelisk', col: 35.5, row: 45.6 },
    ],
  };
}

// ---------------------------------------------------------------------------
// 8. Grand Atrium: a cathedral rose. Four gates, a cloister ring above, a sunken
//    nave ring below, twin curved staircases per side and the core on its island.
// ---------------------------------------------------------------------------
function atrium(): SectorPlan {
  const L = new LayoutBuilder();
  const cx = 43.5;
  const cy = 35.5;
  const ring = (radius: number, width: number, a0: number, a1: number) => arcBand(cx, cy, radius, width, a0, a1);
  L.solid(ellipse(cx, cy, 34, 29.4), 9.6);

  // Cloister ring (upper level), broken into four quarters by the gate halls
  for (const a of [45, 135, 225, 315]) {
    L.floor('plaza', 4.8, ring(27.6, 5.6, a - 32, a + 32));
    // Rose-window chapel at the middle of every quarter
    const [c, r] = around(cx, cy, 31.4, a)[0];
    L.floor('sanctum', 4.8, circle(c, r, 4.6));
  }

  // Gate halls
  L.floor('hive', 2.4, ellipse(7, cy, 5.4, 6.4), ellipse(80, cy, 5.4, 6.4));
  L.floor('cryo', 2.4, ellipse(cx, 5.8, 7.4, 4.2));
  L.floor('smelter', 2.4, ellipse(cx, 65.2, 7.4, 4.2));
  L.floor('hive', 2.4, path([[9, cy], [23, cy]], 6.4), path([[78, cy], [64, cy]], 6.4));
  L.floor('cryo', 2.4, path([[cx, 7], [cx, 16]], 6.4));
  L.floor('smelter', 2.4, path([[cx, 64], [cx, 55]], 6.4));

  // From each hall: curved stairs up to the cloister on both sides
  for (const a of [0, 90, 180, 270]) {
    L.floor('plaza', 2.4, ring(27.6, 5.6, a - 9, a + 9));
    L.stairs('bridge', 2.4, 4.8, arcPoints(cx, cy, 27.6, a + 7, a + 18), 5);
    L.stairs('bridge', 2.4, 4.8, arcPoints(cx, cy, 27.6, a - 7, a - 18), 5);
  }

  // Nave ring (lower level) and its moat
  L.floor('plaza', 0, circle(cx, cy, 19.4));
  L.pit('abyss', -14, circle(cx, cy, 11.4));

  // Grand stairs down from the halls, side stairs down from the cloister
  for (const a of [0, 90, 180, 270]) L.stairs('sanctum', 2.4, 0, [...around(cx, cy, 24, a), ...around(cx, cy, 17.6, a)], 7);
  for (const a of [45, 135, 225, 315]) L.stairs('bridge', 4.8, 0, [...around(cx, cy, 25.6, a), ...around(cx, cy, 17.4, a)], 4.8);

  // Core island, raised, on four bridges
  L.floor('bridge', 0, path([[cx - 13, cy], [cx + 13, cy]], 5), path([[cx, cy - 13], [cx, cy + 13]], 5));
  L.floor('sanctum', 0, circle(cx, cy, 8));
  L.floor('sanctum', 0.48, circle(cx, cy, 6.8));

  // Curved screens in the nave, colonnade above
  for (const a of [22, 68, 112, 158, 202, 248, 292, 338]) L.solid(ring(14.8, 1.1, a - 6, a + 6), 1.6);
  L.columns(0.85, ...around(cx, cy, 18.2, 24, 66, 114, 156, 204, 246, 294, 336));
  L.columns(0.7, ...around(cx, cy, 34, 40, 50, 130, 140, 220, 230, 310, 320));
  // Processional tunnels through the west and east halls
  L.roof(rect(13.4, cy - 4, 18, cy + 4), 8.4, 9.6);
  L.roof(rect(69, cy - 4, 73.6, cy + 4), 8.4, 9.6);
  L.roof(rect(cx - 4, 10.6, cx + 4, 13.4), 8.4, 9.6);
  L.roof(rect(cx - 4, 57.6, cx + 4, 60.4), 8.4, 9.6);

  return {
    layout: L.build(),
    spawnTiles: [[4, 35], [4, 36], [83, 35], [83, 36], [43, 4], [44, 4], [43, 67], [44, 67]],
    coreTiles: [[43, 35], [44, 35], [43, 36], [44, 36]],
    lanes: [
      ...(
        [
          ['south-east cloister', 45],
          ['south-west cloister', 135],
          ['north-west cloister', 225],
          ['north-east cloister', 315],
        ] as const
      ).map(([name, a]) => ({
        name,
        // Up from the hall on either side, and down the stairs in the middle
        points: [...arcPoints(cx, cy, 27.6, a - 39, a), ...around(cx, cy, 17.4, a), ...around(cx, cy, 27.6, a), ...arcPoints(cx, cy, 27.6, a, a + 39)],
        width: 5.6,
      })),
    ],
    playerSpawnTile: [43, 41],
    playerStartYaw: 0,
    skylights: [
      { col: cx, row: cy, radius: 13 },
      ...around(cx, cy, 31.4, 45, 135, 225, 315).map(([col, row]) => ({ col, row, radius: 4.6 })),
    ],
    windows: [
      { side: 'north', start: 6, end: 34, edge: 9, depth: 9, bottomY: 6.6, topY: 42, hero: true },
      { side: 'north', start: 53, end: 81, edge: 9, depth: 9, bottomY: 6.6, topY: 42, hero: true },
      { side: 'south', start: 6, end: 34, edge: 62, depth: 9, bottomY: 6.6, topY: 42, hero: true },
      { side: 'south', start: 53, end: 81, edge: 62, depth: 9, bottomY: 6.6, topY: 42, hero: true },
      { side: 'west', start: 28, end: 43, edge: 2, depth: 5, bottomY: 9.8, topY: 42, hero: true },
      { side: 'east', start: 28, end: 43, edge: 85, depth: 5, bottomY: 9.8, topY: 42, hero: true },
    ],
    props: {
      at_repair: { at: [46.6, 39.4], target: [43.5, 35.5] },
      at_cryo: { at: [46, 19.6], target: [43.5, 19] },
      at_drop: { at: [27.6, 33], target: [28.4, 35.5] },
      at_decoy: { at: [59.4, 33], target: [58.6, 35.5] },
    },
    decor: [
      ...around(cx, cy, 34.4, 45, 135, 225, 315).map(([col, row]) => ({ kind: 'statue' as const, col, row, scale: 1.5 })),
      ...around(cx, cy, 27.6, 32, 58, 122, 148, 212, 238, 302, 328).map(([col, row], i) => ({
        kind: 'planter' as const,
        col,
        row,
        yaw: [122, 148, 32, 58, 122, 148, 32, 58][i],
      })),
    ],
  };
}

export const SECTOR_PLANS: Record<SectorId, SectorPlan> = {
  airlock: airlock(),
  cryo: cryo(),
  smelter: smelter(),
  hydroponics: hydroponics(),
  commons: commons(),
  bridge: bridge(),
  xenocrypt: xenocrypt(),
  atrium: atrium(),
};
