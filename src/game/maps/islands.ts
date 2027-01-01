import { LayoutBuilder, path, poly, type Pt } from '../../world/terrainShapes';
import { FACING, group, ownWaves, type MapSpec } from './spec';

/** The plates, in tiles, with the height of their deck and the zone that gives each its own floor. `dressing/islands.ts` hangs torn beams on their edges. */
export const PLATES: Array<{ y: number; zone: 'hive' | 'cryo' | 'smelter' | 'plaza' | 'sanctum'; at: Pt[] }> = [
  { y: 2.4, zone: 'hive', at: [[4, 6], [14, 5], [17, 12], [12, 18], [4, 16]] },
  { y: 2.4, zone: 'cryo', at: [[26, 5.8], [38, 6], [36.8, 18], [28, 19], [24, 13]] },
  { y: 0, zone: 'smelter', at: [[10, 28], [19, 25], [26, 31], [22, 40], [12, 38]] },
  { y: 0, zone: 'plaza', at: [[36, 27], [46, 25], [50, 34], [43, 40], [34, 36]] },
  { y: 2.4, zone: 'cryo', at: [[49, 6.4], [61, 8.4], [63.6, 20], [55, 24], [48, 18]] },
  { y: 0, zone: 'hive', at: [[30, 46], [40, 47], [42, 54], [32, 54]] },
  { y: 2.4, zone: 'sanctum', at: [[60, 34], [70, 31], [75, 40], [70, 49], [60, 47]] },
];

/** Xenocrypt: a deck torn into plates over open space. Drops on every side: launch plates and rams shine. */
function layout() {
  const L = new LayoutBuilder();
  L.pit('abyss', -16, poly([[8, 4], [30, 6], [48, 4], [70, 14], [74, 34], [70, 52], [50, 56], [30, 50], [12, 42], [5, 22]], 3));
  for (const p of PLATES) L.floor(p.zone, p.y, poly(p.at, p.zone === 'sanctum' ? 1.4 : 1.2));
  L.floor('bridge', 2.4, path([[15, 11], [27, 13]], 3.8), path([[36, 13], [51, 15]], 3.8), path([[58, 21], [64, 34]], 3.8));
  L.stairs('bridge', 2.4, 0, [[10, 17], [14, 28]], 3.8);
  L.stairs('bridge', 2.4, 0, [[33, 18.6], [39, 28]], 3.8);
  L.floor('bridge', 0, path([[24, 33], [36, 32]], 3.8), path([[20, 38], [31, 48]], 3.8), path([[39, 48], [41, 38]], 3.8));
  L.stairs('sanctum', 0, 2.4, [[48, 34], [61, 39]], 4.4);
  return L.build();
}

export const islands: MapSpec = {
  id: 'islands',
  sector: 'xenocrypt',
  name: 'Broken deck',
  blurb: 'Seven floating platforms over open space. Anything you knock off the edge is as good as dead.',
  cols: 80,
  rows: 61,
  ceilingHeight: 26,
  openGates: [1],
  lanes: [
    { name: 'high road', points: [[15, 11], [31, 13], [51, 15], [58, 21], [64, 34]], width: 5 },
    { name: 'low road', points: [[10, 17], [17, 32], [36, 32], [48, 34], [61, 39]], width: 5 },
    { name: 'long way', points: [[20, 38], [31, 48], [40, 47], [41, 38]], width: 5 },
  ],
  waves: ownWaves('xenocrypt', [
    {
      title: 'Stepping stones',
      entries: [
        group('stalker', 24),
        group('squid', 18),
        group('juggernaut', 10),
      ],
    },
    {
      title: 'Mind the gap',
      entries: [
        group('drone', 60),
        group('spitter', 22),
        group('juggernaut', 12),
      ],
    },
    {
      title: 'From below',
      lasts: 110,
      entries: [
        group('stalker', 13),
        group('matriarch', 1),
        group('squid', 17, [2]),
        group('stalker', 19, [2]),
        group('squid', 11),
        group('drone', 24, [2]),
      ],
    },
    {
      title: 'High road, low road',
      entries: [
        group('squid', 24),
        group('spitter', 24),
        group('juggernaut', 16),
      ],
    },
    {
      title: 'Nothing under your feet',
      lasts: 110,
      entries: [
        group('drone', 64, [1, 2]),
        group('matriarch', 1),
        group('juggernaut', 14, [1, 2]),
        group('spitter', 24, [1, 2]),
      ],
    },
    {
      title: 'The last seven plates',
      lasts: 105,
      entries: [
        group('stalker', 30, [1, 2]),
        group('matriarch', 1),
        group('squid', 24, [1, 2]),
        group('juggernaut', 12, [1, 2]),
        group('matriarch', 1, [2]),
        group('drone', 24),
      ],
    },
  ]),
  plan: {
    layout: layout(),
    spawnTiles: [[6.6, 8.6], [6.6, 9.8], [35, 52]],
    coreTiles: [[69, 39.6], [69, 40.4]],
    playerSpawnTile: [64, 40],
    playerStartYaw: FACING.west,
    skylights: [
      { col: 41, row: 32, radius: 8 },
      { col: 31, row: 13, radius: 5 },
    ],
    windows: [],
    props: {
      xc_vent: { at: [22, 30.4], target: [17, 32] },
      xc_decoy: { at: [58, 13], target: [55, 16] },
      xc_repair: { at: [63, 45], target: [62, 40] },
    },
    decor: [],
  },
};
