import { LayoutBuilder, curve, ellipse, path, type Pt } from '../../world/terrainShapes';
import { FACING, group, ownWaves, type MapSpec } from './spec';

/** Xenocrypt: a burrow nest. No front line: chambers and burrows on every side of the core, and short walks. */
function layout() {
  const L = new LayoutBuilder();
  /** Dug by the hive, or a hall of the company that it broke into (`white`) */
  const room = (h: number, c: number, r: number, rx: number, ry: number, white = false) => L.floor(white ? 'cryo' : 'hive', h, ellipse(c, r, rx, ry));
  room(4.8, 9, 14, 6, 5);
  room(4.8, 30, 7, 6.4, 4.6, true);
  room(2.4, 23, 22, 7, 5.4);
  room(2.4, 10, 36, 5.8, 6.8);
  room(0, 27, 41, 7, 6);
  room(2.4, 72, 16, 6, 5.4);
  room(2.4, 41, 58, 7, 4.8);
  room(2.4, 68, 50, 6.4, 5.4);
  // Not quite on the grid: an outline that just touches a line of it leaves a sliver of wall, and that would stand in the door
  room(0, 61.06, 35, 5, 6.4, true);
  room(2.4, 52, 9, 5.4, 4.2, true);
  L.floor('sanctum', 0, ellipse(45, 27, 10.4, 9.4));
  L.pit('goo', -4, path(curve([[40.4, 22.4], [45.0, 21.6], [49.4, 22.8]]), 1.8), ellipse(41, 32.6, 2.6, 1.8));
  // Burrows
  const flat = (h: number, p: Pt[], w = 3.8) => L.floor('hive', h, path(curve(p), w));
  L.stairs('bridge', 4.8, 2.4, [[13.4, 16], [18, 19.8]], 3.8);
  L.stairs('bridge', 4.8, 2.4, [[28, 10.6], [25.4, 17.6]], 3.8);
  flat(4.8, [[14, 11.6], [19, 7.6], [25, 7]], 4.2);
  flat(4.8, [[8, 18], [5.6, 23], [7, 26]]);
  L.stairs('bridge', 4.8, 2.4, [[6.6, 24.6], [8.4, 31]], 3.8);
  flat(4.8, [[35, 7], [40, 5.6], [42, 6]]);
  L.stairs('bridge', 4.8, 2.4, [[41.6, 5.9], [48, 8]], 3.8);
  L.stairs('bridge', 2.4, 0, [[29, 23], [35.8, 25]], 4);
  flat(2.4, [[15, 38], [18, 39]]);
  L.stairs('bridge', 2.4, 0, [[17, 38.8], [22, 40]], 3.8);
  flat(0, [[31, 37], [34.4, 33.6], [38, 32]], 4);
  L.pit('goo', -4, ellipse(26, 42.4, 2.4, 1.7));
  L.stairs('bridge', 2.4, 0, [[51, 12.4], [48, 19]], 4);
  flat(2.4, [[56.6, 9.6], [62, 10], [67, 13.4]], 4.2);
  L.stairs('bridge', 2.4, 0, [[70, 20.6], [64, 30]], 3.8);
  flat(0, [[57, 32], [53, 30]], 4);
  L.stairs('bridge', 2.4, 0, [[66, 46], [62.4, 40]], 3.8);
  flat(2.4, [[47, 58], [55, 57.6], [63.4, 52.6]], 4.2);
  L.stairs('bridge', 2.4, 0, [[37, 55], [30.6, 46]], 3.8);
  flat(0, [[46, 40], [45, 35.6]], 4);
  L.stairs('bridge', 2.4, 0, [[43, 55], [46, 40]], 3.8);
  L.roof(path(curve([[56.6, 9.6], [62, 10], [67, 13.4]]), 6), 11, 12);
  L.roof(path(curve([[48, 58], [55, 57.6], [62, 53]]), 6), 11, 12);
  L.roof(path(curve([[15, 10.6], [19, 7.6], [24, 7]]), 6), 13.5, 14.5);
  L.columns(0.7, [22, 21.6], [10, 36], [71.6, 16.4], [41, 58], [38.6, 26], [51.4, 29.6]);
  return L.build();
}

/** Middle of the burrow where the hive's mobile turns: the drones fly round it */
export const MOBILE_AT: [number, number] = [27, 40.6];

export const nest: MapSpec = {
  id: 'nest',
  sector: 'xenocrypt',
  name: 'The burrows',
  blurb: 'No front line. Five holes in the dark, and every one of them leads to you.',
  cols: 80,
  rows: 65,
  ceilingHeight: 16,
  openGates: [1],
  lanes: [
    { name: 'north burrows', points: [[14, 11.6], [30, 7], [42, 6], [52, 9], [48, 19]], width: 5 },
    { name: 'west burrows', points: [[7, 24], [10, 36], [27, 41], [34, 34], [38, 32]], width: 5 },
    { name: 'south burrows', points: [[68, 50], [55, 57.6], [41, 58], [46, 40]], width: 5 },
  ],
  waves: ownWaves('xenocrypt', [
    {
      title: 'Scratching',
      entries: [
        group('stalker', 12, 0.9, 0),
        group('squid', 9, 1.5, 12),
        group('juggernaut', 5, 7, 26),
        group('stalker', 12, 0.9, 58),
        group('squid', 9, 1.5, 70),
        group('juggernaut', 5, 7, 82),
      ],
    },
    {
      title: 'The other wall',
      entries: [
        group('drone', 30, 0.35, 0, [2]),
        group('spitter', 11, 1.6, 12, [2]),
        group('juggernaut', 6, 6, 30, [2]),
        group('drone', 30, 0.35, 64, [2]),
        group('spitter', 11, 1.6, 76, [2]),
        group('juggernaut', 6, 6, 92, [2]),
      ],
    },
    {
      title: 'From three sides',
      entries: [
        group('stalker', 13, 0.8, 0),
        group('matriarch', 1, 1, 14, [3]),
        group('squid', 11, 1.4, 22),
        group('stalker', 13, 0.8, 42, [3]),
        group('squid', 11, 1.4, 56, [3]),
        group('drone', 20, 0.4, 74),
      ],
    },
    {
      title: 'Under the floor',
      entries: [
        group('squid', 12, 1.3, 0, [4]),
        group('spitter', 12, 1.5, 12, [2]),
        group('juggernaut', 8, 6, 30, [4]),
        group('squid', 12, 1.3, 74, [2]),
        group('spitter', 12, 1.5, 86, [4]),
        group('juggernaut', 8, 6, 102, [2]),
      ],
    },
    {
      title: 'No front line',
      entries: [
        group('drone', 32, 0.35, 0),
        group('juggernaut', 7, 6, 10, [5]),
        group('matriarch', 1, 1, 40, [4]),
        group('spitter', 12, 1.5, 48),
        group('drone', 32, 0.35, 66, [5]),
        group('juggernaut', 7, 6, 78),
        group('spitter', 12, 1.5, 112, [4]),
      ],
    },
    {
      title: 'All five holes',
      entries: [
        group('stalker', 15, 0.7, 0, [1, 2]),
        group('squid', 12, 1.3, 12, [4, 5]),
        group('matriarch', 1, 1, 26, [3]),
        group('juggernaut', 6, 7, 34, [1, 2]),
        group('stalker', 15, 0.7, 62, [3, 4, 5]),
        group('matriarch', 1, 1, 78, [2]),
        group('squid', 12, 1.3, 86, [1, 2, 3]),
        group('juggernaut', 6, 7, 100, [4, 5]),
        group('drone', 24, 0.4, 132, [1, 3, 5]),
      ],
    },
  ]),
  plan: {
    layout: layout(),
    spawnTiles: [[4.1, 13.4], [4.1, 14.4], [76.8, 16.0], [76.8, 16.8], [5.5, 37.5], [73.4, 51.0], [39.6, 61.9]],
    coreTiles: [[44.6, 27], [45.4, 27]],
    playerSpawnTile: [49, 27],
    playerStartYaw: FACING.west,
    skylights: [{ col: 45, row: 27, radius: 6 }],
    windows: [],
    props: {
      xc_vent: { at: [27, 25.4], target: [30, 23] },
      xc_decoy: { at: [58.6, 38.4], target: [61, 34] },
      xc_repair: { at: [51, 33.4], target: [47, 30] },
    },
    decor: [],
  },
};
