import { LayoutBuilder, circle, curve, ellipse, mirrorLayout, path, type Pt } from '../../world/terrainShapes';
import { FACING, group, ownWaves, type MapSpec } from './spec';

/**
 * Airlock: one very long dock. The lane splits and joins again in three bays with chokes between them, so
 * the player falls back bay by bay. A shuttle docks behind the front line in a later wave.
 * Drawn west to east and flipped: the aliens come from the east.
 */
const COLS = 122;
const flip = ([c, r]: Pt): Pt => [COLS - 1 - c, r];

function layout() {
  const L = new LayoutBuilder();
  const mid = curve([[7, 20], [24, 16], [44, 19], [64, 16], [84, 13], [104, 15], [114, 15]]);
  L.floor('hive', 0, ellipse(8, 20, 6.4, 7.4));
  L.floor('hive', 0, path(mid, 5.6));
  L.floor('plaza', 0, ellipse(27, 16.4, 13, 8.4), ellipse(58, 17.4, 14, 9), ellipse(88, 13.8, 12, 7.8));
  // Docking trenches split the outer bays into two lanes
  L.pit('abyss', -14, ellipse(27, 16.6, 7.6, 2.7), ellipse(88, 13.4, 6.6, 2.4));
  // Middle bay: a raised freight gantry in the north, the floor lane in the south
  L.floor('plaza', 2.4, path(curve([[50, 11.8], [58, 10.8], [66, 11.6]]), 4.8));
  L.stairs('bridge', 0, 2.4, [[46, 15.4], [50, 12.4]], 4.2);
  L.stairs('bridge', 0, 2.4, [[70.2, 15], [66, 12]], 4.2);
  L.solid(path(curve([[52, 16.6], [58, 15.8], [64, 16.4]]), 2.2), 4);
  // Side berth: a shuttle docked half way
  L.floor('hive', 0, circle(56, 32.4, 4.4), path([[56.4, 31], [57.6, 24]], 4.6));
  L.floor('sanctum', 2.4, ellipse(113, 15, 7.4, 8.6));
  L.stairs('sanctum', 0, 2.4, [[100, 14.4], [106.6, 14.8]], 6);
  L.columns(0.8, [40.4, 14.4], [40.8, 22.4], [75, 11.4], [75.6, 18.6]);
  return mirrorLayout(L.build(), COLS);
}

export const dock: MapSpec = {
  id: 'dock',
  sector: 'airlock',
  name: 'Long dock',
  blurb: 'Three bays in a row, 384 metres from hatch to core. Fall back one bay at a time.',
  cols: COLS,
  rows: 38,
  ceilingHeight: 18,
  openGates: [1],
  lanes: [
    {
      name: 'inner quay',
      points: curve([[15, 15], [20, 11.8], [27, 10.8], [34, 11.8], [39, 16.8], [42, 18.4], [46, 15.4], [50, 12.2], [58, 10.8], [66, 11.8], [70, 14.6], [74, 14.4], [79, 10.4], [88, 8.8], [97, 10.6], [101, 14.4]]).map(flip),
      width: 5,
    },
    {
      name: 'outer quay',
      points: curve([[14, 19], [20, 21], [27, 22.2], [34, 21.4], [39, 19.8], [42, 19.2], [46, 21], [52, 22.8], [58, 23.4], [64, 22.4], [70, 19], [74, 15], [79, 17.4], [88, 18.8], [96, 17.6], [101, 14.8]]).map(flip),
      width: 5,
    },
  ],
  waves: ownWaves('airlock', [
    {
      title: 'Early shift',
      entries: [
        group('drone', 10, 0.6, 0),
        group('drone', 10, 0.6, 16),
        group('drone', 10, 0.5, 34),
      ],
    },
    {
      title: 'Something at the far end',
      entries: [
        group('drone', 12, 0.6, 0),
        group('stalker', 3, 1.5, 14),
        group('drone', 14, 0.6, 26),
        group('stalker', 3, 1.5, 44),
      ],
    },
    {
      title: 'The late shuttle',
      entries: [
        group('drone', 12, 0.6, 0),
        group('stalker', 4, 1.3, 8),
        group('drone', 10, 0.6, 24, [2]),
        group('squid', 3, 2, 34),
        group('stalker', 4, 1.3, 44, [2]),
      ],
    },
    {
      title: 'Night freight',
      entries: [
        group('spitter', 3, 3, 0),
        group('drone', 14, 0.6, 10),
        group('stalker', 5, 1.3, 22),
        group('squid', 5, 2, 34),
        group('drone', 14, 0.6, 52),
        group('stalker', 5, 1.3, 62),
      ],
    },
    {
      title: 'Overtime',
      entries: [
        group('juggernaut', 2, 9, 0),
        group('drone', 16, 0.6, 14),
        group('stalker', 6, 1.2, 26, [2]),
        group('spitter', 5, 2.5, 38),
        group('drone', 16, 0.6, 56, [2]),
        group('squid', 6, 1.6, 72),
        group('stalker', 6, 1.2, 88, [2]),
      ],
    },
  ]),
  plan: {
    layout: layout(),
    spawnTiles: ([[5, 19.4], [5, 20.6], [56, 33.4]] as Pt[]).map(flip),
    coreTiles: ([[115, 14.6], [115, 15.4]] as Pt[]).map(flip),
    playerSpawnTile: flip([108.6, 15]),
    playerStartYaw: FACING.east,
    skylights: [
      { col: 94, row: 16.6, radius: 5.6 },
      { col: 63, row: 17.4, radius: 6 },
      { col: 33, row: 13.4, radius: 5 },
      { col: 8, row: 15, radius: 5 },
    ],
    // The crane with the parlour on its hook, as seen when coming from the core
    views: [{ col: 53, row: 20.6, radius: 17 }, { col: 60, row: 21, radius: 12 }],
    windows: [
      { side: 'north', start: 24, end: 42, edge: 6, depth: 4, bottomY: 4, topY: 14.5, hero: true },
      { side: 'north', start: 52, end: 74, edge: 8, depth: 4, bottomY: 5.5, topY: 14.5 },
      { side: 'north', start: 84, end: 104, edge: 8, depth: 4, bottomY: 4, topY: 14.5, hero: true },
    ],
    props: {
      al_vent: { at: flip([19, 21.4]), target: flip([12, 19]) },
      al_cargo: { at: flip([66, 20.6]), target: flip([57, 21]) },
      al_repair: { at: flip([108, 20]), target: flip([106, 15]) },
    },
    decor: [],
  },
};
