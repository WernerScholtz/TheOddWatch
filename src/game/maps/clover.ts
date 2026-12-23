import { LayoutBuilder, arcBand, circle, curve, ellipse, path, type Pt } from '../../world/terrainShapes';
import { FACING, borrowWaves, spoke, type MapSpec } from './spec';

/** Hydroponics: three domes (a pond, a planted hill, a hedge maze) on one stem, and the root chamber below */
const HUB: Pt = [40, 36];

function layout() {
  const L = new LayoutBuilder();
  L.floor('hive', 0, circle(...HUB, 7.6));
  // West dome: pond
  L.floor('hive', 0, circle(16, 39, 12.6), circle(4.8, 43, 3.8), path([[27, 38], [35, 36.6]], 5.6));
  L.pit('water', -1.5, ellipse(16, 39, 6.6, 5.4));
  L.floor('bridge', 0, path(curve([[8, 33.6], [16, 39.4], [24, 43.6]]), 3.6));
  // North dome: planted hill
  L.floor('hive', 0, circle(35, 14, 12.4), circle(31, 3.8, 3.8), path([[37.4, 25], [39, 31]], 5.6));
  L.floor('cryo', 2.4, circle(35, 14.4, 6.2));
  L.stairs('bridge', 0, 2.4, spoke(35, 14.4, 200, 10, 5.4), 3.8);
  L.stairs('bridge', 0, 2.4, spoke(35, 14.4, 60, 10, 5.4), 3.8);
  // East dome: hedge maze
  L.floor('hive', 0, circle(65, 30, 12.6), circle(76.6, 25.8, 3.8), path([[53.4, 33], [45, 35]], 5.6));
  L.solid(arcBand(65, 30, 8, 1.2, 100, 235), 1.8);
  L.solid(arcBand(65, 30, 8, 1.2, 280, 415), 1.8);
  L.solid(circle(65, 30, 2.2), 1.8);
  // Garden walks from dome to dome
  L.floor('hive', 0, path(curve([[13, 28.6], [15, 21], [24, 17]]), 4));
  L.floor('hive', 0, path(curve([[45.6, 10.4], [55, 11.6], [61, 19]]), 4));
  // Stem and root sanctum
  L.floor('hive', 0, path(curve([[40, 41], [42.6, 49], [40.4, 56]]), 6.6));
  L.floor('sanctum', 2.4, ellipse(40, 67.6, 9.4, 7));
  L.stairs('sanctum', 0, 2.4, [[40.4, 55.6], [40, 62]], 6);
  L.solid(circle(...HUB, 1.9), 7);
  return L.build();
}

export const clover: MapSpec = {
  id: 'clover',
  sector: 'hydroponics',
  name: 'Three domes',
  blurb: 'A pond, a hill and a hedge maze, each with its own fight. They all meet on one stem.',
  cols: 82,
  rows: 77,
  ceilingHeight: 26,
  openGates: [1],
  lanes: [
    { name: 'west walk', points: [[31, 4], [22, 12], [15, 21], [13, 29], [10, 38], [16, 49], [27, 40]], width: 5 },
    { name: 'east walk', points: [[31, 4], [45, 9], [55, 12], [62, 19], [54, 33]], width: 5 },
  ],
  waves: borrowWaves('hydroponics', [[1], [2], [1, 2], [2, 3], [1, 3], [1, 2, 3]]),
  plan: {
    layout: layout(),
    spawnTiles: [[3.8, 42.6], [3.8, 43.6], [30.6, 3.2], [31.6, 3.2], [77.4, 25.6]],
    coreTiles: [[39.6, 69], [40.4, 69]],
    playerSpawnTile: [40, 63.4],
    playerStartYaw: FACING.north,
    skylights: [
      { col: 16, row: 39, radius: 9 },
      { col: 35, row: 14, radius: 9 },
      { col: 65, row: 30, radius: 9 },
      { col: 40, row: 67, radius: 5 },
    ],
    windows: [
      { side: 'north', start: 25, end: 45, edge: 2, depth: 5, bottomY: 6, topY: 20, hero: true },
      { side: 'west', start: 30, end: 50, edge: 4, depth: 5, bottomY: 6, topY: 20 },
      { side: 'east', start: 20, end: 40, edge: 77, depth: 5, bottomY: 6, topY: 20 },
    ],
    props: {
      hy_cryo: { at: [24.6, 34], target: [27, 38] },
      hy_decoy: { at: [59, 37.6], target: [56, 32] },
      hy_repair: { at: [33.6, 64], target: [40, 60] },
    },
    decor: [],
  },
};
