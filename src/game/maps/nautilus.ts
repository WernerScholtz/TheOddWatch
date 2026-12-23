import { LayoutBuilder, arcBand, circle, curve, ellipse, path, type Pt } from '../../world/terrainShapes';
import { FACING, around, borrowWaves, spoke, type MapSpec } from './spec';

/**
 * Cryo: one coil from 4.8 m down to 0, like the shell. The frost door through the coil wall is the short cut:
 * barricading it nearly triples the walk, and that choice is the map.
 */
const CX = 34;
const CY = 28;

/** A stretch of the coil; `d` runs from 140 (the mouth, lower left) clockwise to 620 */
function coil(d0: number, d1: number, off = 0): Pt[] {
  const n = Math.ceil(Math.abs(d1 - d0) / 6);
  return Array.from({ length: n + 1 }, (_, i) => {
    const d = d0 + ((d1 - d0) * i) / n;
    return around(CX, CY, 25.4 - (9.6 * (d - 140)) / 360 + off, d)[0];
  });
}

function layout() {
  const L = new LayoutBuilder();
  L.floor('hive', 4.8, ellipse(10.5, 46.5, 7.4, 5.6));
  L.floor('cryo', 4.8, path([[11, 46], ...coil(140, 270)], 6));
  L.floor('cryo', 2.4, path(coil(284, 420), 5.8));
  L.floor('cryo', 0, path(coil(436, 600), 5.6));
  L.stairs('bridge', 4.8, 2.4, coil(268, 286), 5.8);
  L.stairs('bridge', 2.4, 0, coil(418, 440), 5.6);
  // Sleeper alcoves on the outside of the coil
  for (let d = 160; d < 260; d += 12) L.floor('cryo', 4.8, circle(...coil(d, d + 1, 3)[0], 1.7));
  for (let d = 296; d < 412; d += 12) L.floor('cryo', 2.4, circle(...coil(d, d + 1, 3)[0], 1.7));
  // Heart
  L.floor('sanctum', 0, circle(CX, CY, 8.4));
  L.pit('water', -1.6, arcBand(CX, CY, 8.8, 2, 262, 392), arcBand(CX, CY, 8.8, 2, 60, 128));
  L.floor('cryo', 0, path(curve([coil(600, 601)[0], around(CX, CY, 11.4, 258)[0], around(CX, CY, 7, 282)[0]]), 5));
  // Frost door: the short cut through the coil wall
  L.stairs('bridge', 4.8, 0, spoke(CX, CY, 205, 21.6, 14.6), 4);
  // Thaw gate on the outer rim
  L.floor('hive', 2.4, circle(62.4, 40.4, 4.4), path([[62, 40], [54.4, 36.6]], 4.4));
  return L.build();
}

export const nautilus: MapSpec = {
  id: 'nautilus',
  sector: 'cryo',
  name: 'The coil',
  blurb: 'One long spiral down to the core, and one frost door that cuts it short. Shut it or fight at it.',
  cols: 70,
  rows: 56,
  ceilingHeight: 18,
  openGates: [1],
  lanes: [{ name: 'coil', points: [...coil(214, 600)], width: 6 }],
  waves: borrowWaves('cryo', [[1], [1], [1, 2], [1], [1, 2]]),
  plan: {
    layout: layout(),
    spawnTiles: [[7, 46.4], [7, 47.6], [63.6, 41]],
    coreTiles: [[CX, CY - 0.4], [CX, CY + 0.4]],
    playerSpawnTile: [CX - 5, CY + 1],
    playerStartYaw: FACING.west,
    skylights: [
      { col: CX, row: CY, radius: 8 },
      { col: 10.5, row: 46.5, radius: 4.4 },
      { col: 62, row: 40, radius: 3.6 },
    ],
    windows: [
      { side: 'north', start: 20, end: 48, edge: 2, depth: 5, bottomY: 7.6, topY: 15.5, hero: true },
      { side: 'east', start: 14, end: 32, edge: 58, depth: 5, bottomY: 6, topY: 15 },
    ],
    props: {
      cr_valve: { at: [15.4, 24.4], target: [20.4, 21.8] },
      cr_decoy: { at: [36, 51.6], target: [38, 47.4] },
      cr_repair: { at: [28.6, 32.4], target: [30, 28] },
    },
    decor: [],
  },
};
