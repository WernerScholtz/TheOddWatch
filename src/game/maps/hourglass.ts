import { LayoutBuilder, circle, curve, path, poly } from '../../world/terrainShapes';
import { FACING, group, ownWaves, spoke, type MapSpec } from './spec';

/** Commons: the skating rink and the market, with one neck between them and two service ducts that leak round it */
const NORTH_DUCT = curve([[33, 9], [42, 5.4], [52, 5.6], [60, 11]]);
const SOUTH_DUCT = curve([[33, 37], [42, 40.6], [52, 40.4], [60, 35]]);

function layout() {
  const L = new LayoutBuilder();
  // The Winter Hall: a promenade round the ice, which has a round kiosk in the middle
  L.floor('hive', 2.4, poly([[7, 9], [20, 5], [33, 10], [42, 20], [42, 26], [33, 36], [20, 41], [7, 37], [10, 23]], 1.6));
  L.floor('cryo', 0, circle(26, 23, 8.6));
  for (const d of [170, 290, 70]) L.stairs('bridge', 2.4, 0, spoke(26, 23, d, 11.4, 6), 4.4);
  L.floor('bridge', 0, path([[34.2, 23], [58, 23]], 6.4));
  L.solid(circle(26, 23, 2), 7);
  // Service ducts round the neck
  L.floor('smelter', 2.4, path(NORTH_DUCT, 3.8));
  L.floor('smelter', 2.4, path(SOUTH_DUCT, 3.8));
  L.roof(path(curve([[37, 7], [42, 5.4], [52, 5.6], [56, 7.8]]), 5.6), 8.2, 9.2);
  L.roof(path(curve([[37, 39], [42, 40.6], [52, 40.4], [56, 38.2]]), 5.6), 8.2, 9.2);
  // The market
  L.floor('plaza', 0, poly([[55, 19], [63, 9], [76, 6], [86, 13], [88, 23], [86, 33], [76, 40], [63, 37], [55, 27]], 1.4));
  L.stairs('bridge', 2.4, 0, [[58, 9.4], [64, 14]], 3.8);
  L.stairs('bridge', 2.4, 0, [[58, 36.6], [64, 32]], 3.8);
  L.floor('sanctum', 2.4, circle(79, 23, 7));
  L.stairs('sanctum', 0, 2.4, [[67.4, 23], [73, 23]], 6);
  return L.build();
}

export const hourglass: MapSpec = {
  id: 'hourglass',
  sector: 'commons',
  name: 'Hourglass',
  blurb: 'Hold the neck and the day is yours. Mind the two ducts that go round it.',
  cols: 94,
  rows: 47,
  ceilingHeight: 18,
  openGates: [1],
  lanes: [
    { name: 'north duct', points: NORTH_DUCT, width: 4.4 },
    { name: 'south duct', points: SOUTH_DUCT, width: 4.4 },
  ],
  waves: ownWaves('commons', [
    {
      title: 'Doors open',
      entries: [
        group('drone', 20, 0.4, 0),
        group('stalker', 8, 0.9, 12),
        group('juggernaut', 2, 6, 22),
        group('drone', 20, 0.4, 34),
        group('stalker', 8, 0.9, 46),
        group('juggernaut', 3, 6, 54),
      ],
    },
    {
      title: 'Thin ice',
      entries: [
        group('squid', 6, 1.5, 0, [2]),
        group('spitter', 7, 1.7, 8, [2]),
        group('juggernaut', 4, 6, 20, [2]),
        group('squid', 6, 1.5, 44, [2]),
        group('spitter', 7, 1.7, 54, [2]),
        group('juggernaut', 4, 6, 66, [2]),
      ],
    },
    {
      title: 'Through the neck',
      entries: [
        group('drone', 24, 0.35, 0, [1, 2]),
        group('juggernaut', 5, 6, 10),
        group('stalker', 12, 0.8, 38, [2]),
        group('drone', 24, 0.35, 52, [1, 2]),
        group('juggernaut', 4, 6, 62, [2]),
        group('stalker', 12, 0.8, 86),
      ],
    },
    {
      title: 'Balcony seats',
      entries: [
        group('squid', 8, 1.4, 0, [3]),
        group('spitter', 9, 1.5, 10, [3]),
        group('juggernaut', 5, 6, 24, [3]),
        group('squid', 8, 1.4, 54, [3]),
        group('spitter', 9, 1.5, 64, [3]),
        group('juggernaut', 5, 6, 78, [3]),
      ],
    },
    {
      title: 'Sand running out',
      entries: [
        group('drone', 28, 0.35, 0),
        group('juggernaut', 5, 6, 10, [3]),
        group('stalker', 13, 0.8, 38),
        group('spitter', 18, 1.4, 48, [1, 3]),
        group('drone', 28, 0.35, 74, [3]),
        group('juggernaut', 6, 6, 84),
        group('stalker', 13, 0.8, 114, [3]),
      ],
    },
    {
      title: 'Midnight',
      entries: [
        group('stalker', 12, 0.8, 0),
        group('matriarch', 1, 1, 8, [2]),
        group('squid', 8, 1.5, 18, [3]),
        group('juggernaut', 4, 6, 32),
        group('stalker', 12, 0.8, 58, [3]),
        group('spitter', 8, 1.6, 70, [2]),
        group('squid', 8, 1.5, 84),
        group('juggernaut', 4, 6, 98, [3]),
        group('drone', 22, 0.45, 124, [1, 2]),
      ],
    },
  ]),
  plan: {
    layout: layout(),
    spawnTiles: [[8.6, 10.6], [9.4, 10], [8.6, 35.4], [9.4, 36], [20, 6.6]],
    coreTiles: [[80, 22.6], [80, 23.4]],
    playerSpawnTile: [74.6, 23],
    playerStartYaw: FACING.west,
    skylights: [
      { col: 26, row: 23, radius: 7 },
      { col: 79, row: 23, radius: 6 },
    ],
    windows: [
      { side: 'north', start: 66, end: 84, edge: 7, depth: 5, bottomY: 4, topY: 14.5, hero: true },
      { side: 'south', start: 66, end: 84, edge: 39, depth: 5, bottomY: 4, topY: 14.5 },
    ],
    props: {
      cm_decoy: { at: [50, 25.4], target: [44, 23] },
      cm_drop: { at: [60, 26.6], target: [57, 23] },
      cm_repair: { at: [70, 27.6], target: [72, 23] },
    },
    decor: [],
  },
};
