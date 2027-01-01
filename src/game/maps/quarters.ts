import { LayoutBuilder, circle, curve, path } from '../../world/terrainShapes';
import { FACING, group, ownWaves, type MapSpec } from './spec';

/**
 * Commons: the crew quarters. The one small map: four corridors crossing like a hash sign, cabins behind every
 * wall, and the muster hall with the core in the middle block. Short walks, narrow necks.
 */
const NORTH = curve([[3.4, 14.6], [14, 13.2], [23, 12.8], [32, 13.2], [42.6, 14.6]]);
const SOUTH = curve([[3.4, 29.4], [14, 30.8], [23, 31.2], [32, 30.8], [42.6, 29.4]]);
const WEST = curve([[13.6, 3.4], [12.6, 13], [12.2, 22], [12.6, 31], [13.6, 40.6]]);
const EAST = curve([[32.4, 3.4], [33.4, 13], [33.8, 22], [33.4, 31], [32.4, 40.6]]);

function layout() {
  const L = new LayoutBuilder();
  L.floor('plaza', 0, path(NORTH, 4.2), path(SOUTH, 4.2), path(WEST, 4.2), path(EAST, 4.2));
  // Lobbies where the corridors cross
  L.floor('plaza', 0, circle(12.8, 13.4, 3.7), circle(33.2, 13.4, 3.7), circle(12.8, 30.6, 3.7), circle(33.2, 30.6, 3.7));
  // Corridor ends, wide enough for a breach
  L.floor('hive', 0, circle(4.4, 14.6, 3.3), circle(41.6, 29.4, 3.3), circle(13.4, 39.6, 3.3), circle(32.6, 4.4, 3.3));
  // Muster hall, with a door to each side corridor
  L.floor('sanctum', 0, circle(23, 22, 6));
  L.floor('sanctum', 0, path([[13, 22], [33, 22]], 3.8));
  return L.build();
}

export const quarters: MapSpec = {
  id: 'quarters',
  sector: 'commons',
  name: 'Crew quarters',
  blurb: 'Compact quarters. Four corridors, two doors, and the cabins of everyone Patch used to dust for.',
  cols: 47,
  rows: 45,
  ceilingHeight: 9.4,
  openGates: [1],
  lanes: [
    { name: 'north corridor', points: NORTH, width: 4.4 },
    { name: 'south corridor', points: SOUTH, width: 4.4 },
  ],
  waves: ownWaves('commons', [
    {
      title: 'Knock knock',
      bounty: 1.3,
      entries: [
        group('drone', 24),
        group('stalker', 10),
        group('juggernaut', 2),
      ],
    },
    {
      title: 'Thin walls',
      bounty: 1.3,
      entries: [
        group('spitter', 10, [2]),
        group('juggernaut', 5, [2]),
        group('squid', 9, [2]),
      ],
    },
    {
      title: 'Bathroom queue',
      bounty: 1.3,
      entries: [
        group('drone', 30, [1, 2]),
        group('stalker', 16, [1, 2]),
        group('juggernaut', 6, [1, 2]),
      ],
    },
    {
      title: 'House rules',
      bounty: 1.3,
      entries: [
        group('squid', 13, [3]),
        group('spitter', 13, [3]),
        group('juggernaut', 7, [3]),
      ],
    },
    {
      title: 'Everybody out of bed',
      bounty: 1.25,
      entries: [
        group('drone', 40, [1, 4]),
        group('stalker', 19, [1, 4]),
        group('spitter', 8),
        group('juggernaut', 8, [1, 4]),
        group('spitter', 6, [4]),
      ],
    },
    {
      title: 'Table for sixty-five',
      bounty: 1.2,
      entries: [
        group('stalker', 9, [1, 3]),
        group('squid', 13, [1, 4]),
        group('juggernaut', 6, [1, 3]),
        group('matriarch', 1, [2]),
        group('stalker', 8, [4]),
        group('drone', 20, [1, 2, 3, 4]),
      ],
    },
  ]),
  plan: {
    layout: layout(),
    spawnTiles: [[3.8, 14.6], [42.2, 29.4], [13.4, 40.2], [32.6, 3.8]],
    coreTiles: [[23, 21.6], [23, 22.4]],
    playerSpawnTile: [18.6, 22],
    playerStartYaw: FACING.west,
    skylights: [],
    windows: [],
    props: {
      cm_decoy: { at: [23, 14.2], target: [18, 13] },
      cm_drop: { at: [23, 29.8], target: [27, 31] },
      cm_repair: { at: [26.6, 25.6], target: [28, 22] },
    },
    decor: [],
  },
  hasSpaceWindows: false,
};
