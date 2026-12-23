import { LayoutBuilder, path, poly, type Pt } from '../../world/terrainShapes';
import { FACING, borrowWaves, type MapSpec } from './spec';

/** Xenocrypt: a deck torn into plates over open space. Drops on every side: launch plates and rams shine. */
function layout() {
  const L = new LayoutBuilder();
  L.pit('abyss', -16, poly([[8, 4], [30, 6], [48, 4], [70, 14], [74, 34], [70, 52], [50, 56], [30, 50], [12, 42], [5, 22]], 3));
  const plate = (h: number, ...p: Pt[]) => L.floor('plaza', h, poly(p, 1.2));
  plate(2.4, [4, 6], [14, 5], [17, 12], [12, 18], [4, 16]);
  plate(2.4, [27, 7], [37, 9], [36, 18], [28, 19], [24, 13]);
  plate(0, [10, 28], [19, 25], [26, 31], [22, 40], [12, 38]);
  plate(0, [36, 27], [46, 25], [50, 34], [43, 40], [34, 36]);
  plate(2.4, [50, 9], [60, 11], [63, 20], [55, 24], [48, 18]);
  plate(0, [30, 46], [40, 47], [42, 54], [32, 54]);
  L.floor('sanctum', 2.4, poly([[60, 34], [70, 31], [75, 40], [70, 49], [60, 47]], 1.4));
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
  blurb: 'Seven plates over nothing at all. Anything you can knock sideways is as good as dead.',
  cols: 80,
  rows: 61,
  ceilingHeight: 26,
  openGates: [1],
  lanes: [
    { name: 'high road', points: [[15, 11], [31, 13], [51, 15], [58, 21], [64, 34]], width: 5 },
    { name: 'low road', points: [[10, 17], [17, 32], [36, 32], [48, 34], [61, 39]], width: 5 },
    { name: 'long way', points: [[20, 38], [31, 48], [40, 47], [41, 38]], width: 5 },
  ],
  waves: borrowWaves('xenocrypt', [[1], [1], [1, 2], [1], [1, 2], [1, 2]]),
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
