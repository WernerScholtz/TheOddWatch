import { LayoutBuilder, arcPoints, circle, curve, path } from '../../world/terrainShapes';
import { FACING, borrowWaves, type MapSpec } from './spec';

/**
 * Smelter: a casting line folded into three runs, one below the other, with lava between them. Two crane
 * bridges are the short cuts, and the best places to throw something into the lava.
 */
const TOP = curve([[8, 9], [20, 11], [34, 8], [46, 10]]);
const MIDDLE = curve([[49, 28], [38, 31], [26, 28], [14, 31]]);
const BOTTOM = curve([[14, 50], [26, 52], [38, 49], [50, 51], [57, 53]]);

function layout() {
  const L = new LayoutBuilder();
  L.pit('lava', -2.2, path(curve([[6, 20.6], [18, 21], [32, 18.6], [43.6, 19.4]]), 9.4));
  L.pit('lava', -2.2, path(curve([[20, 41], [32, 40.6], [44, 39.4], [57, 40]]), 9.4));
  L.floor('smelter', 4.8, path(TOP, 7.4), circle(8, 9, 5.4));
  L.floor('smelter', 4.8, path(arcPoints(46, 19, 9.2, -90, -20), 7));
  L.floor('smelter', 2.4, path(arcPoints(46, 19, 9.2, 20, 90), 7), path(MIDDLE, 7.4));
  L.stairs('bridge', 4.8, 2.4, arcPoints(46, 19, 9.2, -22, 14), 7);
  L.floor('smelter', 2.4, path(arcPoints(15, 40.4, 9.6, 270, 205), 7));
  L.floor('smelter', 0, path(arcPoints(15, 40.4, 9.6, 160, 90), 7), path(BOTTOM, 7.4));
  L.stairs('bridge', 2.4, 0, arcPoints(15, 40.4, 9.6, 207, 170), 7);
  // Crane bridges over the lava
  L.stairs('bridge', 4.8, 2.4, [[21, 14], [22.6, 26.2]], 3.8);
  L.stairs('bridge', 2.4, 0, [[42, 32.6], [41, 46.4]], 3.8);
  L.floor('sanctum', 2.4, circle(63, 54, 7));
  L.stairs('sanctum', 0, 2.4, [[51.4, 51.6], [57.8, 53]], 6);
  // Side furnace gate
  L.floor('smelter', 2.4, circle(58.4, 29, 4.2), path([[58, 29], [48, 28.4]], 4.4));
  L.solid(circle(32, 9, 1.7), 9);
  L.solid(circle(29, 29, 1.7), 7);
  L.solid(circle(27, 51.4, 1.7), 5);
  return L.build();
}

export const switchback: MapSpec = {
  id: 'switchback',
  sector: 'smelter',
  name: 'Casting line',
  blurb: 'Three runs stacked over lava, tied together by two crane bridges. Every bridge you leave open saves them minutes.',
  cols: 72,
  rows: 62,
  ceilingHeight: 22,
  openGates: [1],
  lanes: [{ name: 'round the bends', points: [...TOP, ...arcPoints(46, 19, 9.2, -90, 90), ...MIDDLE, ...arcPoints(15, 40.4, 9.6, 270, 90), ...BOTTOM], width: 7 }],
  waves: borrowWaves('smelter', [[1], [1], [1, 2], [1], [1, 2]]),
  plan: {
    layout: layout(),
    spawnTiles: [[5, 8.4], [5, 9.6], [60, 29]],
    coreTiles: [[64.5, 53.6], [64.5, 54.4]],
    playerSpawnTile: [58.8, 53.4],
    playerStartYaw: FACING.west,
    skylights: [
      { col: 63, row: 54, radius: 5 },
      { col: 8, row: 9, radius: 4 },
    ],
    windows: [
      { side: 'north', start: 14, end: 30, edge: 5, depth: 4, bottomY: 9, topY: 17 },
      { side: 'east', start: 46, end: 60, edge: 70, depth: 4, bottomY: 6, topY: 16 },
    ],
    props: {
      sm_drop: { at: [36, 11.4], target: [33.4, 12.4] },
      sm_shutter: { at: [48.8, 30.8], target: [44, 29.4] },
      sm_repair: { at: [58.6, 57.4], target: [57, 53] },
    },
    decor: [],
  },
};
