import { LayoutBuilder, circle, curve, ellipse, path, type Pt } from '../../world/terrainShapes';
import { FACING, around, group, ownWaves, spoke, type MapSpec } from './spec';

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
  // The cold lake, dug first so that every deck lies over its edge: from the second turn of the coil one looks down
  // across it to the core, and from the core up at everything that is coming
  L.pit('water', -1.6, circle(CX, CY, 9.9), path(coil(292, 390, -6.4), 8.6), path(coil(432, 486, -5.4), 6));
  L.floor('hive', 4.8, ellipse(10.5, 46.5, 7.4, 5.6));
  L.floor('plaza', 4.8, path([[11, 46], ...coil(140, 270)], 6));
  L.floor('cryo', 2.4, path(coil(284, 420), 5.8));
  L.floor('smelter', 0, path(coil(436, 600), 5.6));
  L.stairs('bridge', 4.8, 2.4, coil(268, 286), 5.8);
  L.stairs('bridge', 2.4, 0, coil(418, 440), 5.6);
  // Sleeper alcoves on the outside of the coil
  for (let d = 160; d < 260; d += 12) L.floor('plaza', 4.8, circle(...coil(d, d + 1, 3)[0], 1.7));
  for (let d = 296; d < 412; d += 12) L.floor('cryo', 2.4, circle(...coil(d, d + 1, 3)[0], 1.7));
  // A band of tiles across the road where one ward ends and the next begins
  const band = (d: number, h: number, half: number) => L.floor('hive', h, path([coil(d, d + 1, -half)[0], coil(d, d + 1, half)[0]], 0.62, true));
  for (const d of [166, 190, 214, 238, 262]) band(d, 4.8, 2.9);
  for (const d of [290, 314, 338, 362, 398]) band(d, 2.4, 2.8);
  for (const d of [446, 470, 494, 530, 554, 578]) band(d, 0, 2.7);
  // Heart
  L.floor('sanctum', 0, circle(CX, CY, 8.4));
  L.floor('smelter', 0, path(curve([coil(600, 601)[0], around(CX, CY, 11.4, 258)[0], around(CX, CY, 7, 282)[0]]), 5));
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
  lanes: [{ name: 'coil', points: coil(140, 600), width: 5 }],
  waves: ownWaves('cryo', [
    {
      title: 'Cold feet',
      entries: [
        group('drone', 12, 0.6, 0),
        group('stalker', 4, 1.3, 12),
        group('drone', 10, 0.6, 24),
        group('stalker', 4, 1.3, 38),
      ],
    },
    {
      title: 'Down the drain',
      entries: [
        group('drone', 12, 0.6, 0),
        group('squid', 3, 2, 10),
        group('stalker', 6, 1.2, 18),
        group('drone', 12, 0.6, 32),
        group('stalker', 6, 1.2, 44),
        group('squid', 3, 2, 54),
      ],
    },
    {
      title: 'Second opinion',
      entries: [
        group('juggernaut', 2, 8, 0),
        group('stalker', 7, 1.2, 10, [2]),
        group('spitter', 7, 2, 22),
        group('squid', 7, 1.6, 40, [2]),
        group('stalker', 7, 1.2, 54),
      ],
    },
    {
      title: 'Visiting hours',
      entries: [
        group('juggernaut', 1, 1, 0),
        group('drone', 18, 0.5, 6),
        group('stalker', 8, 1.1, 20),
        group('spitter', 8, 2, 32),
        group('juggernaut', 2, 7, 44),
        group('drone', 18, 0.5, 60),
        group('stalker', 8, 1.1, 74),
      ],
    },
    {
      title: 'The long way down',
      entries: [
        group('juggernaut', 2, 7, 0),
        group('drone', 18, 0.5, 8, [2]),
        group('stalker', 9, 1, 22),
        group('spitter', 9, 1.8, 36),
        group('squid', 10, 1.3, 54, [2]),
        group('drone', 18, 0.5, 70),
        group('juggernaut', 2, 7, 80, [2]),
        group('stalker', 9, 1, 96, [2]),
      ],
    },
  ]),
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
      cr_valve: { at: [12.8, 23.6], target: [20.4, 21.8] },
      cr_decoy: { at: [34.4, 47.1], target: [38, 45] },
      cr_repair: { at: [28.6, 32.4], target: [30, 28] },
    },
    decor: [],
  },
};
