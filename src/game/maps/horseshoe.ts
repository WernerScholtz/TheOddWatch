import { LayoutBuilder, arcPoints, circle, ellipse, path, rect, union, type Pt } from '../../world/terrainShapes';
import { FACING, group, ownWaves, spoke, type MapSpec } from './spec';

/**
 * Bridge: a horseshoe round the window well. Gate and core look at each other across the void. Patch can take
 * the broken catwalk; aliens on foot cannot.
 */
const CX = 36;
const CY = 36;
const WELL_RAIL_R = 15.16;
const bend = (r: number, deg: number): Pt => [CX + Math.cos((deg * Math.PI) / 180) * r, CY + Math.sin((deg * Math.PI) / 180) * r];
const wellLedge = (a0: number, a1: number): Pt[] => Array.from({ length: 6 }, (_, i): Pt => bend(20.2, a0 + ((a1 - a0) * i) / 5));

export const HORSESHOE_RAIL_STEP = 2.4;
/** Every intact brass railing along the window well, broken catwalk, and upper gallery overlooks (tile coordinates). */
export const HORSESHOE_RAIL_PATHS: Pt[][] = [
  [[CX - WELL_RAIL_R, 11.6], [CX - WELL_RAIL_R, 25.2]],
  [[CX - WELL_RAIL_R, 28.8], ...Array.from({ length: 37 }, (_, i): Pt => bend(WELL_RAIL_R, 180 - i * 5)), [CX + WELL_RAIL_R, 28.8]],
  [[CX + WELL_RAIL_R, 25.2], [CX + WELL_RAIL_R, 14.2]],
  [[20.9, 25.36], [33, 25.36]],
  [[39, 25.36], [51.1, 25.36]],
  [[20.9, 28.64], [33, 28.64]],
  [[39, 28.64], [51.1, 28.64]],
  wellLedge(179, 166),
  wellLedge(102, 78),
  wellLedge(14, 1),
  [[15.8, 11.4], [15.8, 20]],
  [[15.8, 32], [15.8, 36]],
  [[56.2, 32], [56.2, 36]],
];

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
  // Butt ends on arcs and grid-aligned straights keep tight wall caps from dropping faces on chord sagitta
  L.solid(path(arcPoints(CX, CY, 20, 148, 122), 0.9, true), 3.4);
  L.solid(path(arcPoints(CX, CY, 20, 58, 32), 0.9, true), 3.4);
  L.solid(rect(CX - 20.5, 20, CX - 19.5, 32), 3.4);
  L.solid(rect(CX + 19.5, 22, CX + 20.5, 32), 3.4);
  // The captain's catwalk, broken in the middle (6.4 m gap: clearable on foot with a jump, unwalkable for aliens)
  L.floor('bridge', 0, path([[CX - 15, 27], [CX - 2.7, 27]], 3.4), path([[CX + 2.7, 27], [CX + 15, 27]], 3.4));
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
        group('squid', 8, 1.5, 10),
        group('spitter', 12, 1.7, 21),
        group('stalker', 11, 0.9, 41),
        group('squid', 8, 1.5, 51),
      ],
    },
    {
      title: 'Round the well',
      entries: [
        group('drone', 24, 0.4, 0),
        group('juggernaut', 5, 4.2, 8),
        group('squid', 9, 1.4, 34),
        group('drone', 24, 0.4, 48),
        group('juggernaut', 5, 4.2, 56),
        group('squid', 9, 1.4, 82),
      ],
    },
    {
      title: 'Both ends',
      entries: [
        group('stalker', 13, 0.8, 0),
        group('juggernaut', 6, 4.2, 8),
        group('spitter', 10, 1.6, 28, [2]),
        group('stalker', 13, 0.8, 44, [2]),
        group('juggernaut', 5, 4.2, 54, [2]),
        group('spitter', 10, 1.6, 77),
      ],
    },
    {
      title: "The captain's chair",
      entries: [
        group('drone', 26, 0.4, 0),
        group('matriarch', 1, 1, 10, [2]),
        group('squid', 10, 1.4, 20),
        group('juggernaut', 5, 4.2, 33),
        group('drone', 26, 0.4, 59, [2]),
        group('squid', 10, 1.4, 71, [2]),
        group('juggernaut', 4, 4.2, 82),
        group('drone', 18, 0.45, 102, [2]),
      ],
    },
    {
      title: 'Red watch',
      entries: [
        group('juggernaut', 5, 4.2, 0),
        group('stalker', 14, 0.8, 11, [2]),
        group('spitter', 11, 1.6, 26),
        group('juggernaut', 5, 4.2, 44, [2]),
        group('stalker', 14, 0.8, 69),
        group('spitter', 11, 1.6, 82, [2]),
        group('juggernaut', 4, 4.2, 97),
      ],
    },
    {
      title: 'The long way round',
      entries: [
        group('squid', 12, 1.4, 0),
        group('matriarch', 1, 1, 5),
        group('juggernaut', 4, 4.2, 16),
        group('spitter', 10, 1.6, 38, [2]),
        group('squid', 6, 1.6, 56),
        group('juggernaut', 4, 4.2, 67, [2]),
        group('stalker', 12, 0.9, 89),
        group('spitter', 10, 1.6, 102),
        group('juggernaut', 4, 4.2, 118, [2]),
        group('squid', 6, 1.6, 146),
        group('drone', 24, 0.45, 168, [2]),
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
      { side: 'west', start: 30, end: 46, edge: 10, depth: 5, bottomY: 6.4, topY: 20 },
      { side: 'east', start: 29, end: 46, edge: 62, depth: 5, bottomY: 6.4, topY: 20 },
    ],
    props: {
      br_shutter: { at: [21.8, 38], target: [19, 34] },
      br_cryo: { at: [42, 52.6], target: [36, 53] },
      br_repair: { at: [49.4, 10], target: [53, 13] },
    },
    decor: [],
  },
};
