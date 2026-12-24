import { LayoutBuilder, arcBand, circle, curve, ellipse, path, type Pt } from '../../world/terrainShapes';
import { FACING, group, ownWaves, spoke, type MapSpec } from './spec';

/** Hydroponics: three domes (a pond, a planted hill, a hedge maze) on one stem, and the root chamber below */
const HUB: Pt = [40, 36];

function layout() {
  const L = new LayoutBuilder();
  L.floor('plaza', 0, circle(...HUB, 7.6));
  // West dome: pond, with a path round it through the grass
  L.floor('hive', 0, circle(16, 39, 12.6), circle(4.8, 43, 3.8));
  L.floor('plaza', 0, path([[25.4, 38.4], [35, 36.6]], 5.6), ellipse(16, 39, 9.4, 8.2));
  L.floor('hive', 0, ellipse(16, 39, 7.8, 6.6));
  L.pit('water', -1.5, ellipse(16, 39, 6.6, 5.4));
  L.floor('bridge', 0, path(curve([[8, 33.6], [16, 39.4], [24, 43.6]]), 3.6));
  // North dome: planted hill
  L.floor('hive', 0, circle(35, 14, 12.4), circle(31, 3.8, 3.8));
  L.floor('plaza', 0, path([[37.4, 23.4], [39, 31]], 5.6), circle(35, 14.4, 9.6));
  L.floor('smelter', 0, circle(35, 14.4, 7.3));
  L.floor('cryo', 2.4, circle(35, 14.4, 6.2));
  L.stairs('bridge', 0, 2.4, spoke(35, 14.4, 200, 10, 5.4), 3.8);
  L.stairs('bridge', 0, 2.4, spoke(35, 14.4, 60, 10, 5.4), 3.8);
  // East dome: hedge maze, two rings with their gaps turned away from each other
  L.floor('hive', 0, circle(65, 30, 12.6), circle(76.6, 25.8, 3.8));
  L.floor('plaza', 0, path([[53.4, 33], [45, 35]], 5.6), circle(65, 30, 10.6));
  L.solid(arcBand(65, 30, 8, 0.44, 104, 232), 2.2);
  L.solid(arcBand(65, 30, 8, 0.44, 284, 412), 2.2);
  L.solid(arcBand(65, 30, 4.7, 0.44, 200, 340), 2.2);
  L.solid(arcBand(65, 30, 4.7, 0.44, 20, 160), 2.2);
  L.solid(circle(65, 30, 1.1), 1);
  // Garden walks from dome to dome
  L.floor('plaza', 0, path(curve([[13, 28.6], [15, 21], [25.4, 16.6]]), 4));
  L.floor('plaza', 0, path(curve([[44.4, 10.8], [55, 11.6], [61, 20.2]]), 4));
  // Stem and root sanctum
  L.floor('plaza', 0, path(curve([[40, 41], [42.6, 49], [40.4, 56]]), 6.6));
  L.floor('sanctum', 2.4, ellipse(40, 67.6, 9.4, 7));
  L.stairs('sanctum', 0, 2.4, [[40.4, 55.6], [40, 62]], 6);
  // The old fig: its trunk is a pillar of the ship by now
  L.solid(circle(...HUB, 0.74), 1);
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
  waves: ownWaves('hydroponics', [
    {
      title: 'Weeding',
      entries: [
        group('drone', 16, 0.5, 0),
        group('squid', 5, 1.8, 10),
        group('drone', 16, 0.5, 22),
        group('squid', 5, 1.8, 32),
      ],
    },
    {
      title: 'Hill walk',
      entries: [
        group('squid', 6, 1.6, 0, [2]),
        group('stalker', 9, 1, 10, [2]),
        group('spitter', 10, 1.8, 22, [2]),
        group('stalker', 9, 1, 42, [2]),
        group('squid', 6, 1.6, 52, [2]),
      ],
    },
    {
      title: 'Hedge trimmers',
      entries: [
        group('juggernaut', 2, 7, 0),
        group('drone', 21, 0.45, 8, [2]),
        group('spitter', 6, 2, 22),
        group('squid', 14, 1.2, 34, [2]),
        group('drone', 21, 0.45, 52),
        group('spitter', 6, 2, 62, [2]),
        group('juggernaut', 3, 7, 74, [2]),
      ],
    },
    {
      title: 'Lost in the maze',
      entries: [
        group('stalker', 11, 0.9, 0, [2]),
        group('juggernaut', 3, 7, 8, [3]),
        group('squid', 9, 1.3, 30, [2]),
        group('spitter', 14, 1.6, 42, [2, 3]),
        group('stalker', 11, 0.9, 62, [3]),
        group('juggernaut', 3, 7, 72, [2]),
        group('squid', 9, 1.3, 92, [3]),
      ],
    },
    {
      title: 'Harvest',
      entries: [
        group('drone', 24, 0.4, 0),
        group('juggernaut', 4, 6, 10, [3]),
        group('squid', 10, 1.3, 34),
        group('spitter', 15, 1.5, 46),
        group('drone', 24, 0.4, 66, [3]),
        group('juggernaut', 4, 6, 76),
        group('squid', 10, 1.3, 100, [3]),
      ],
    },
    {
      title: 'Garden party',
      entries: [
        group('stalker', 10, 0.9, 0, [2]),
        group('matriarch', 1, 1, 6),
        group('squid', 9, 1.6, 20, [3]),
        group('juggernaut', 3, 7, 36, [2]),
        group('stalker', 10, 0.9, 58, [3]),
        group('squid', 9, 1.6, 70, [2]),
        group('juggernaut', 3, 7, 86, [3]),
        group('drone', 16, 0.5, 108, [2]),
      ],
    },
  ]),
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
