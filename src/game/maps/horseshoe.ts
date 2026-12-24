import { LayoutBuilder, arcPoints, circle, ellipse, path, rect, union, type Pt } from '../../world/terrainShapes';
import { FACING, group, ownWaves, spoke, type MapSpec } from './spec';

/**
 * Bridge: a horseshoe round the window well. Gate and core look at each other across the void. Patch can take
 * the broken catwalk; aliens on foot cannot.
 */
const CX = 36;
const CY = 36;
const ring = (r: number): Pt[] => [[CX - r, 9], [CX - r, CY], ...arcPoints(CX, CY, r, 180, 0), [CX + r, CY], [CX + r, 9]];

function layout() {
  const L = new LayoutBuilder();
  L.pit('abyss', -12, union(circle(CX, CY, 15), rect(CX - 15, 8, CX + 15, CY)));
  // Reaches a little under the upper tier, so that no hairline of wall is left between them
  L.floor('plaza', 0, path(ring(17.15), 6.3));
  L.floor('cryo', 2.4, path(ring(23), 6));
  L.floor('hive', 2.4, ellipse(16, 8.4, 7.2, 5));
  L.floor('hive', 0, path([[19, 13], [19, 18]], 6));
  L.stairs('bridge', 2.4, 0, [[19, 10.4], [19, 15]], 5.6);
  // Swaps between the tiers
  for (const d of [158, 112, 68, 22]) L.stairs('bridge', 2.4, 0, spoke(CX, CY, d, 24, 17.4), 4);
  L.solid(path(arcPoints(CX, CY, 20, 148, 122), 0.9), 3.4);
  L.solid(path(arcPoints(CX, CY, 20, 58, 32), 0.9), 3.4);
  L.solid(path([[CX - 20, 20], [CX - 20, 32]], 0.9), 3.4);
  L.solid(path([[CX + 20, 22], [CX + 20, 32]], 0.9), 3.4);
  // The captain's catwalk, broken in the middle
  L.floor('bridge', 0, path([[CX - 15, 27], [CX - 3, 27]], 3.4), path([[CX + 3, 27], [CX + 15, 27]], 3.4));
  // Officers' lift at the bottom of the bend
  L.floor('hive', 2.4, circle(36, 65.4, 4.2), path([[36, 65], [36, 59]], 4.6));
  L.floor('sanctum', 4.8, ellipse(56, 9, 7.6, 6.4));
  L.stairs('sanctum', 2.4, 4.8, [[59.2, 20], [58.6, 13.4]], 5);
  L.stairs('sanctum', 0, 4.8, [[53, 21.4], [53.4, 13.4]], 5);
  return L.build();
}

export const horseshoe: MapSpec = {
  id: 'horseshoe',
  sector: 'bridge',
  name: 'Window well',
  blurb: 'They can see the core across the void. They still have to walk all the way round, on two tiers.',
  cols: 72,
  rows: 71,
  ceilingHeight: 24,
  openGates: [1],
  lanes: [
    { name: 'upper tier', points: ring(23), width: 6 },
    { name: 'lower tier', points: ring(17), width: 6 },
  ],
  waves: ownWaves('bridge', [
    {
      title: 'Upper gallery',
      entries: [
        group('stalker', 11, 0.9, 0),
        group('squid', 8, 1.5, 12),
        group('spitter', 12, 1.7, 26),
        group('stalker', 11, 0.9, 50),
        group('squid', 8, 1.5, 62),
      ],
    },
    {
      title: 'Round the well',
      entries: [
        group('drone', 24, 0.4, 0),
        group('juggernaut', 5, 6, 10),
        group('squid', 9, 1.4, 42),
        group('drone', 24, 0.4, 58),
        group('juggernaut', 5, 6, 68),
        group('squid', 9, 1.4, 100),
      ],
    },
    {
      title: 'Both ends',
      entries: [
        group('stalker', 13, 0.8, 0),
        group('juggernaut', 6, 6, 10),
        group('spitter', 10, 1.6, 34, [2]),
        group('stalker', 13, 0.8, 54, [2]),
        group('juggernaut', 5, 6, 66, [2]),
        group('spitter', 10, 1.6, 94),
      ],
    },
    {
      title: "The captain's chair",
      entries: [
        group('drone', 26, 0.4, 0),
        group('matriarch', 1, 1, 12, [2]),
        group('squid', 10, 1.4, 24),
        group('juggernaut', 5, 6, 40),
        group('drone', 26, 0.4, 72, [2]),
        group('squid', 10, 1.4, 86, [2]),
        group('juggernaut', 4, 6, 100),
        group('drone', 18, 0.45, 124, [2]),
      ],
    },
    {
      title: 'Red watch',
      entries: [
        group('juggernaut', 5, 6, 0),
        group('stalker', 14, 0.8, 14, [2]),
        group('spitter', 11, 1.6, 32),
        group('juggernaut', 5, 6, 54, [2]),
        group('stalker', 14, 0.8, 84),
        group('spitter', 11, 1.6, 100, [2]),
        group('juggernaut', 4, 6, 118),
      ],
    },
    {
      title: 'The long way round',
      entries: [
        group('squid', 12, 1.4, 0),
        group('matriarch', 1, 1, 6),
        group('juggernaut', 4, 6, 20),
        group('spitter', 10, 1.6, 46, [2]),
        group('squid', 6, 1.6, 68),
        group('juggernaut', 4, 6, 82, [2]),
        group('stalker', 12, 0.9, 108),
        group('spitter', 10, 1.6, 124),
        group('juggernaut', 4, 6, 144, [2]),
        group('squid', 6, 1.6, 168),
        group('drone', 24, 0.45, 186, [2]),
      ],
    },
  ]),
  plan: {
    layout: layout(),
    spawnTiles: [[13, 7.4], [13, 8.6], [35.4, 66.8], [36.6, 66.8]],
    coreTiles: [[57.2, 7.6], [58, 7.6]],
    playerSpawnTile: [55, 12],
    playerStartYaw: FACING.south,
    skylights: [
      { col: 36, row: 30, radius: 9 },
      { col: 16, row: 8.4, radius: 3.8 },
      { col: 56, row: 9, radius: 4.6 },
    ],
    windows: [
      { side: 'south', start: 20, end: 52, edge: 62, depth: 8, bottomY: 6.4, topY: 20, hero: true },
      { side: 'west', start: 18, end: 44, edge: 10, depth: 5, bottomY: 6.4, topY: 20 },
      { side: 'east', start: 24, end: 44, edge: 62, depth: 5, bottomY: 6.4, topY: 20 },
    ],
    props: {
      br_shutter: { at: [21.8, 38], target: [19, 34] },
      br_cryo: { at: [42, 52.6], target: [36, 53] },
      br_repair: { at: [49.4, 10], target: [53, 13] },
    },
    decor: [],
  },
};
