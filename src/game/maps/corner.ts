import { LayoutBuilder, circle, curve, path } from '../../world/terrainShapes';
import { FACING, borrowWaves, type MapSpec } from './spec';

/**
 * Commons: a street corner. Main street comes in from the west and Station street from the south, to the
 * diner on the corner where the core stands. A metro station in the crook opens later and feeds both.
 */
function layout() {
  const L = new LayoutBuilder();
  L.floor('plaza', 0, circle(7, 13, 5.4), path(curve([[7, 13], [22, 11], [38, 14], [56, 13]]), 12));
  L.floor('plaza', 0, circle(64, 68, 5.4), path(curve([[64, 68], [66.6, 54], [63, 40], [65, 22]]), 12));
  // Kiosks and planters split both streets
  L.solid(path(curve([[17, 11.4], [22, 11], [27, 11.8]]), 2.6), 5);
  L.solid(path([[35, 13.6], [40, 14]], 2.4), 1.7);
  L.solid(path(curve([[66, 57], [66, 52], [65, 47]]), 2.6), 5);
  L.solid(path([[63.2, 39], [63.4, 34]], 2.4), 1.7);
  // Raised arcade along the outside of Main street
  L.floor('bridge', 2.4, path(curve([[24, 6.6], [32, 7.2], [42, 8.6]]), 4.2));
  L.stairs('bridge', 0, 2.4, [[19.6, 6.8], [24.6, 6.6]], 4);
  L.stairs('bridge', 2.4, 0, [[41.4, 8.5], [46.6, 9.4]], 4);
  // Metro station in the crook, and the two back alleys out of it
  L.floor('smelter', -2.4, circle(34, 42, 6.6));
  L.floor('plaza', 0, path(curve([[29.6, 31], [27, 24], [29, 17]]), 4.4));
  L.stairs('bridge', -2.4, 0, [[32.6, 37.4], [29.8, 30.6]], 4.2);
  L.floor('plaza', 0, path(curve([[45, 45.6], [52, 47.4], [60, 45]]), 4.4));
  L.stairs('bridge', -2.4, 0, [[39, 43.6], [45.6, 45.8]], 4.2);
  // Cut-through
  L.floor('plaza', 0, path(curve([[43, 17], [46, 26], [58, 30]]), 4.2));
  // The corner diner: core terrace
  L.floor('plaza', 0, circle(63, 16, 9.4));
  L.floor('sanctum', 2.4, circle(68, 11, 7.4));
  L.stairs('sanctum', 0, 2.4, [[54.6, 13], [61.4, 12]], 6);
  L.stairs('sanctum', 0, 2.4, [[66, 24.4], [67.4, 17.6]], 6);
  return L.build();
}

export const corner: MapSpec = {
  id: 'corner',
  sector: 'commons',
  name: 'Corner of Main',
  blurb: 'Two streets, two attacks at right angles, and a metro station that will not stay shut.',
  cols: 80,
  rows: 75,
  ceilingHeight: 20,
  openGates: [1],
  lanes: [
    { name: 'arcade', points: [[19, 6.8], [32, 7.2], [47, 9.4]], width: 4.4 },
    { name: 'cut-through', points: curve([[62, 33], [58, 30], [46, 26], [43, 17], [46.6, 14], [54, 13]]), width: 4.4 },
    { name: 'station side', points: curve([[68, 64], [70.2, 54], [67.4, 45], [66.6, 39], [67.4, 31], [66.6, 24.4]]), width: 4.4 },
  ],
  waves: borrowWaves('commons', [[1], [2], [1, 2], [3], [1, 3], [1, 2, 3]]),
  plan: {
    layout: layout(),
    spawnTiles: [[5, 12.4], [5, 13.6], [63.4, 70], [64.6, 70], [33.6, 43], [34.6, 43]],
    coreTiles: [[69.6, 9.4], [70.4, 9.4]],
    playerSpawnTile: [66, 14.4],
    playerStartYaw: FACING.west,
    skylights: [
      { col: 63, row: 16, radius: 6 },
      { col: 34, row: 42, radius: 4.4 },
      { col: 14, row: 13, radius: 4 },
      { col: 65, row: 62, radius: 4 },
    ],
    windows: [{ side: 'east', start: 6, end: 22, edge: 75, depth: 5, bottomY: 6, topY: 16, hero: true }],
    props: {
      cm_decoy: { at: [48, 18], target: [44, 13] },
      cm_drop: { at: [69.6, 38], target: [66, 37] },
      cm_repair: { at: [58.4, 20.4], target: [61, 17] },
    },
    decor: [],
  },
};
