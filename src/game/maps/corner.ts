import { LayoutBuilder, circle, curve, path } from '../../world/terrainShapes';
import { FACING, group, ownWaves, type MapSpec } from './spec';

/** The middles of both streets, and of the bend that joins them round the foot of the terrace */
const MAIN = curve([[7, 13], [22, 11], [38, 14], [56, 13]]);
const STATION = curve([[64, 68], [66.6, 54], [63, 40], [65, 22]]);
const CORNER = curve([[50, 13.6], [57.4, 18.4], [62.6, 24], [64.4, 31]]);

/**
 * Commons: a street corner. Main street comes in from the west and Station street from the south, to the
 * diner on the corner where the core stands. A metro station in the crook opens later and feeds both.
 */
function layout() {
  const L = new LayoutBuilder();
  // Pavements first (paving), then the carriageway down the middle (asphalt)
  L.floor('cryo', 0, circle(7, 13, 5.4), path(MAIN, 12));
  L.floor('cryo', 0, circle(64, 68, 5.4), path(STATION, 12), circle(63, 16, 9.4));
  L.floor('plaza', 0, path(MAIN, 6.6), path(STATION, 6.6), path(CORNER, 6.6));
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
  L.floor('hive', 0, path(curve([[29.6, 31], [27, 24], [29, 17]]), 4.4));
  L.stairs('bridge', -2.4, 0, [[32.6, 37.4], [29.8, 30.6]], 4.2);
  L.floor('hive', 0, path(curve([[45, 45.6], [52, 47.4], [60, 45]]), 4.4));
  L.stairs('bridge', -2.4, 0, [[39, 43.6], [45.6, 45.8]], 4.2);
  // Cut-through
  L.floor('hive', 0, path(curve([[43, 17], [46, 26], [58, 30]]), 4.2));
  // The corner diner: core terrace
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
    { name: 'cut-through', points: [[43, 17], [46, 26], [58, 30]], width: 4.4 },
    { name: 'station side', points: curve([[68, 64], [70.2, 54], [67.4, 45], [66.6, 39], [67.4, 31], [66.6, 24.4]]), width: 4.4 },
  ],
  waves: ownWaves('commons', [
    {
      title: 'Late opening',
      entries: [
        group('drone', 20, 0.4, 0),
        group('stalker', 8, 0.9, 12),
        group('juggernaut', 2, 6, 20),
        group('drone', 20, 0.4, 32),
        group('stalker', 8, 0.9, 44),
        group('juggernaut', 3, 6, 52),
      ],
    },
    {
      title: 'Station Street',
      entries: [
        group('spitter', 7, 1.7, 0, [2]),
        group('juggernaut', 4, 6, 12, [2]),
        group('squid', 12, 1.2, 34, [2]),
        group('spitter', 7, 1.7, 50, [2]),
        group('juggernaut', 4, 6, 62, [2]),
      ],
    },
    {
      title: 'Rush hour',
      entries: [
        group('drone', 24, 0.35, 0),
        group('juggernaut', 5, 6, 10, [2]),
        group('stalker', 12, 0.8, 36),
        group('drone', 24, 0.35, 50, [2]),
        group('juggernaut', 4, 6, 58),
        group('stalker', 12, 0.8, 82, [2]),
      ],
    },
    {
      title: 'The metro is running',
      entries: [
        group('squid', 8, 1.4, 0, [3]),
        group('juggernaut', 5, 6, 8, [3]),
        group('spitter', 9, 1.5, 36, [3]),
        group('squid', 8, 1.4, 50, [3]),
        group('juggernaut', 5, 6, 62, [3]),
        group('spitter', 9, 1.5, 88, [3]),
      ],
    },
    {
      title: 'Closing time',
      entries: [
        group('drone', 28, 0.35, 0),
        group('juggernaut', 5, 6, 10, [3]),
        group('stalker', 13, 0.8, 36),
        group('spitter', 18, 1.4, 46, [1, 3]),
        group('drone', 28, 0.35, 72, [3]),
        group('juggernaut', 6, 6, 82),
        group('stalker', 13, 0.8, 112, [3]),
      ],
    },
    {
      title: 'Last train',
      entries: [
        group('stalker', 12, 0.8, 0),
        group('matriarch', 1, 1, 8, [2]),
        group('squid', 8, 1.5, 18, [3]),
        group('juggernaut', 4, 6, 30),
        group('stalker', 12, 0.8, 54, [3]),
        group('squid', 8, 1.5, 66),
        group('juggernaut', 4, 6, 80, [3]),
        group('drone', 20, 0.45, 106),
      ],
    },
  ]),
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
