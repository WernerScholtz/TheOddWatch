import { LayoutBuilder, arcPoints, circle, curve, path } from '../../world/terrainShapes';
import { FACING, group, ownWaves, type MapSpec } from './spec';

/**
 * Smelter: a casting line folded into three runs, one below the other, with lava between them. Two crane
 * bridges are the short cuts, and the best places to throw something into the lava.
 */
const TOP = curve([[8, 9], [20, 11], [34, 8], [46, 10]]);
const MIDDLE = curve([[49, 28], [38, 31], [26, 28], [14, 31]]);
const BOTTOM = curve([[14, 50], [26, 52], [38, 49], [50, 51], [57, 53]]);

function layout() {
  const L = new LayoutBuilder();
  // The lava reaches the feet of the terraces, so that all three runs look out over each other
  L.pit('lava', -2.2, path(curve([[10.4, 20.8], [18, 21], [32, 18.6], [43.6, 19.4]]), 14.5));
  L.pit('lava', -2.2, path(curve([[20, 40.6], [32, 40.4], [44, 39.8], [56.4, 40]]), 17), circle(60.4, 44.4, 4.6), circle(55.4, 46.4, 3));
  L.floor('smelter', 4.8, path(TOP, 7.4));
  L.floor('hive', 4.8, circle(8, 9, 5.4));
  L.floor('smelter', 4.8, path(arcPoints(46, 19, 9.2, -90, -20), 7));
  L.floor('smelter', 2.4, path(arcPoints(46, 19, 9.2, 20, 90), 7), path(MIDDLE, 7.4));
  L.stairs('bridge', 4.8, 2.4, arcPoints(46, 19, 9.2, -22, 14), 7);
  L.floor('smelter', 2.4, path(arcPoints(15, 40.4, 9.6, 270, 205), 7));
  L.floor('plaza', 0, path(arcPoints(15, 40.4, 9.6, 160, 90), 7), path(BOTTOM, 7.4));
  L.stairs('bridge', 2.4, 0, arcPoints(15, 40.4, 9.6, 207, 170), 7);
  // Crane bridges over the lava
  L.stairs('bridge', 4.8, 2.4, [[21, 14], [22.6, 26.2]], 3.8);
  L.stairs('bridge', 2.4, 0, [[42, 32.6], [41, 46.4]], 3.8);
  L.floor('sanctum', 2.4, circle(63, 54, 7));
  L.stairs('sanctum', 0, 2.4, [[51.4, 51.6], [57.8, 53]], 6);
  // Side furnace gate
  L.floor('hive', 2.4, circle(58.4, 29, 4.2));
  L.floor('smelter', 2.4, path([[56, 29], [48, 28.4]], 4.4));
  // Three piers, dressed as blast furnaces
  L.solid(circle(32, 9, 1.3), 9);
  L.solid(circle(29, 29, 1.3), 6.6);
  L.solid(circle(27, 51.4, 1.3), 4.2);
  return L.build();
}

export const switchback: MapSpec = {
  id: 'switchback',
  sector: 'smelter',
  name: 'Casting line',
  blurb: 'Three runs stacked over lava, tied together by two crane bridges. Every bridge you leave open saves them minutes.',
  cols: 72,
  rows: 64,
  ceilingHeight: 22,
  openGates: [1],
  lanes: [{ name: 'round the bends', points: [...TOP, ...arcPoints(46, 19, 9.2, -90, 90), ...MIDDLE, ...arcPoints(15, 40.4, 9.6, 270, 90), ...BOTTOM], width: 7 }],
  waves: ownWaves('smelter', [
    {
      title: 'Cold iron',
      entries: [
        group('drone', 14, 0.55, 0),
        group('spitter', 4, 2.4, 10),
        group('drone', 14, 0.55, 26),
        group('spitter', 4, 2.4, 36),
      ],
    },
    {
      title: 'Top shelf',
      entries: [
        group('juggernaut', 1, 1, 0),
        group('stalker', 6, 1.2, 8),
        group('spitter', 6, 2, 20),
        group('juggernaut', 2, 7, 34),
        group('stalker', 6, 1.2, 50),
        group('spitter', 6, 2, 60),
      ],
    },
    {
      title: 'Side door',
      entries: [
        group('juggernaut', 3, 8, 0),
        group('drone', 18, 0.5, 12, [2]),
        group('spitter', 10, 1.8, 26),
        group('squid', 8, 1.5, 46, [2]),
        group('drone', 18, 0.5, 62),
        group('juggernaut', 2, 7, 74, [2]),
      ],
    },
    {
      title: 'Slag run',
      entries: [
        group('spitter', 8, 1.8, 0),
        group('juggernaut', 3, 6, 10),
        group('stalker', 9, 0.9, 30),
        group('squid', 9, 1.4, 44),
        group('spitter', 7, 1.8, 60),
        group('juggernaut', 3, 6, 72),
        group('stalker', 9, 0.9, 92),
      ],
    },
    {
      title: 'Full pour',
      entries: [
        group('juggernaut', 4, 6, 0),
        group('drone', 22, 0.45, 14, [2]),
        group('stalker', 9, 0.9, 28),
        group('spitter', 16, 1.5, 40, [1, 2]),
        group('squid', 10, 1.3, 66, [2]),
        group('drone', 22, 0.45, 82),
        group('juggernaut', 4, 6, 92, [2]),
        group('stalker', 9, 0.9, 114, [2]),
      ],
    },
  ]),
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
    views: [
      { col: 50, row: 40.4, radius: 9 },
    ],
    decor: [],
  },
};
