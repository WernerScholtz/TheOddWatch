import { LayoutBuilder, circle, curve, ellipse, path, poly } from '../../world/terrainShapes';
import { FACING } from '../maps/spec';
import { defineMission } from './spec';

/**
 * Low Tide: a black beach under a red sun. The landing cove in the west, the rock pools, two headlands with a harp on
 * each, a causeway through the sea, and an island under a cliff with the great harp. Everything that is not beach or
 * cliff is water. The look of the open country is in `src/world/shore.ts` and `src/world/dressing/lowtide.ts`.
 */
const SEA = -0.75;

function layout() {
  const L = new LayoutBuilder();
  // The sea first; the beaches lie on it
  L.pit('water', SEA, poly([[5, 60.9], [5, 44], [9, 38], [16, 34], [24, 28], [40, 24], [50, 23], [57, 20], [59, 1.1], [68, 1.1], [69.6, 14], [70, 26], [86, 22], [88.9, 20], [88.9, 60.9]]));
  // Where they came down
  L.floor('hive', 2.4, ellipse(11.4, 27, 7.6, 6.8));
  // The high way, along the foot of the cliffs
  L.floor('hive', 2.4, path(curve([[14.4, 22.6], [21, 18.6], [29, 17.2], [36, 18.4]]), 5.8), ellipse(38.4, 18.8, 5, 4.2));
  // The low way, along the water
  L.floor('hive', 0, path(curve([[23, 32.2], [29, 34], [35, 33]]), 7.4), ellipse(37.4, 31.6, 9.4, 6.4), ellipse(34, 39.2, 5.4, 4));
  L.pit('water', SEA, ellipse(33.2, 30.6, 2.3, 1.8), ellipse(41.4, 32.4, 2, 2.3), circle(28.4, 35.4, 1.5));
  // Two headlands, a harp on each
  L.floor('hive', 0, path(curve([[44, 31], [49, 29.4], [54, 29]]), 7.4), ellipse(56, 28.8, 7.6, 6));
  L.pit('water', SEA, ellipse(56.6, 31.6, 1.9, 1.5));
  L.floor('sanctum', 2.4, ellipse(51.6, 18.8, 5.4, 4.2));
  L.stairs('bridge', 0, 2.4, [[53.6, 25.4], [52.6, 21.8]], 4.4);
  L.floor('hive', 0, path(curve([[53, 33], [52.6, 36], [52, 39]]), 5));
  L.floor('sanctum', 0, ellipse(51.6, 41.4, 5.6, 4.4));
  // The causeway, and two bars of sand beside it
  L.floor('bridge', 0, path(curve([[61.6, 30.4], [65.4, 34.6], [69.6, 39.4], [74.4, 40.8], [78, 38]]), 5));
  L.floor('hive', 0, path([[70, 40.6], [69.4, 45.4]], 3.8), ellipse(69.2, 47.4, 4, 3.2), path([[76, 40.6], [81, 43.6]], 3.8), ellipse(82.4, 44.4, 3.9, 3.2));
  for (const [c, r] of LASHES) L.floor('hive', 0, circle(c, r, 1.15));
  // The island
  L.floor('hive', 2.4, ellipse(78, 25.4, 9, 8.8));
  L.pit('water', SEA, ellipse(84, 28.4, 1.7, 2.2));
  L.floor('sanctum', 4.8, ellipse(78, 13.2, 6.8, 4.6));
  L.stairs('bridge', 2.4, 4.8, [[78, 20.2], [78, 16.6]], 6.4);
  // The slopes go on last: a floor painted over the end of one leaves a step nobody can climb
  L.ramp('hive', 2.4, 0, [[37.4, 21.6], [37, 27.6]], 5.4);
  L.ramp('hive', 2.4, 0, [[16.6, 30], [23.4, 32.4]], 6.6);
  L.ramp('bridge', 0, 2.4, [[78, 38.4], [78, 33.2]], 5.4);
  L.columns(0.9, [25, 21.2], [47.4, 33.4], [73.4, 19.6], [83, 20.4]);
  return L.build();
}

const LASHES: Array<[number, number]> = [[66.8, 31.4], [64.6, 37.6], [72.6, 37.6], [73.4, 44]];

export const shore = defineMission({
  id: 'shore',
  mapId: 'lowtide',
  order: 1,
  name: 'Low Tide',
  shortName: 'Low Tide',
  mapName: 'The harps',
  blurb: 'A black beach where it is always evening. Tune the harps, walk the bucket over the causeway, do not wake the sea.',
  requires: 'guest',
  cols: 90,
  rows: 62,
  ceilingHeight: 40,
  accent: '#ffb27a',
  palette: {
    floorPrimary: 0x57505a,
    floorSecondary: 0x4a4450,
    bridgeTint: 0x6a6068,
    conduitAccent: 0x7af0de,
    wallTint: 0x4a4650,
    ceilingTint: 0x4a4650,
    lightPrimary: 0xffb27a,
    lightSecondary: 0x7af0de,
    lightAccent: 0x7af0de,
    fogColor: 0x5a3440,
    fogDensity: 0.0042,
    spacePalette: 'violet_void',
  },
  scrap: { start: 2800, clear: 4600 },
  preview: ['brood', 'lash', 'stalk', 'auntie', 'drone', 'stalker', 'spitter', 'squid', 'juggernaut', 'matriarch'],
  start: { at: [8.6, 27], yaw: FACING.east },
  layout: layout(),
  // Under an open sky there is nothing to hang a gantry from
  views: [{ col: 45, row: 31, radius: 400 }],
  mission: {
    place: 'The shore of the queens',
    arrival: [
      { from: [30, 46, 3], to: [36, 45, 4.4], look: [51, 30, 8], dur: 5, line: 'It is always evening here. Bring a jacket.' },
      { from: [44.6, 24, 5], to: [47, 21.6, 6.4], look: [52, 18.4, 6], dur: 4.4, line: 'The harps of the hunters. Nobody has played them for nine hundred years.' },
      { from: [70, 33, 7], to: [71.6, 29.6, 8], look: [78, 12, 11], dur: 5.6, line: 'The last one was built for something very big.' },
    ],
    markName: 'harp',
    markLook: 'harp',
    doors: [
      { id: 'pools', at: [46.2, 30.6], yaw: 78, w: 25, h: 8, look: 'thorns' },
      { id: 'tide', at: [63.2, 32.2], yaw: 131, w: 18, h: 7.6, look: 'thorns' },
      { id: 'island', at: [78, 36], yaw: 0, w: 19, h: 8, look: 'thorns' },
    ],
    stages: [
      {
        title: 'Footprints',
        goal: 'nests',
        task: 'Two nests lie between the pools. Destroy them',
        camp: [12.6, 27],
        nests: [
          { at: [38.8, 18.4], litters: [['drone', 'drone', 'drone', 'drone', 'drone'], ['stalker', 'stalker', 'stalker'], ['spitter', 'drone', 'drone']], tough: 0.65 },
          { at: [34, 39.4], litters: [['stalker', 'stalker', 'drone', 'drone'], ['squid', 'squid'], ['juggernaut']], tough: 0.65 },
        ],
        stalks: [[43, 27.4]],
        call: { first: 40, every: 65, pack: ['drone', 'stalker', 'drone', 'stalker', 'drone', 'stalker', 'drone', 'drone'] },
        hp: 8,
        bounty: 0.45,
      },
      {
        title: 'First string',
        goal: 'tune',
        task: 'Stand in the ring of each harp until it is in tune',
        camp: [37.4, 31.4],
        opens: ['pools'],
        nests: [
          { at: [60.6, 26.4], litters: [['drone', 'drone', 'drone', 'drone', 'spitter'], ['juggernaut', 'drone', 'drone'], ['stalker', 'stalker', 'stalker']], every: 9, tough: 0.8 },
          { at: [55.2, 43], litters: [['squid', 'squid', 'squid'], ['stalker', 'stalker', 'drone', 'drone']], every: 10, tough: 0.8 },
        ],
        stalks: [[59.4, 32.6]],
        auntie: { first: 60, every: 85 },
        marks: [
          { at: [51.4, 17.6], yaw: 0, wakes: ['stalker', 'stalker', 'stalker', 'drone', 'drone'] },
          { at: [50.6, 42.2], yaw: 200, wakes: ['juggernaut', 'spitter', 'spitter'] },
        ],
        call: { first: 30, every: 85, pack: ['drone', 'stalker', 'drone', 'stalker', 'drone', 'squid', 'drone', 'stalker', 'juggernaut'] },
        hp: 8.6,
        bounty: 0.45,
      },
      {
        title: 'The causeway',
        goal: 'walk',
        task: 'Walk with the bucket to the island. It only walks while somebody is near',
        camp: [78, 30.4],
        road: [[56, 29], [61.6, 30.4], [65.4, 34.6], [69.6, 39.4], [74.4, 40.8], [78, 38], [78, 30.4]],
        opens: ['tide', 'island'],
        nests: [
          { at: [69, 47.6], litters: [['drone', 'drone', 'drone', 'drone'], ['squid', 'squid']], every: 9, tough: 0.7 },
          { at: [82.8, 44.6], litters: [['stalker', 'stalker', 'stalker'], ['spitter', 'drone', 'drone', 'drone'], ['juggernaut']], every: 9, tough: 0.7 },
        ],
        lashes: LASHES,
        auntie: { first: 40, every: 90 },
        hp: 8.8,
        bounty: 0.45,
      },
      {
        title: 'Last string',
        goal: 'tune',
        task: 'Tune the great harp under the cliff',
        camp: [78, 28],
        nests: [
          { at: [71.6, 22.4], litters: [['drone', 'drone', 'drone', 'drone', 'drone'], ['juggernaut', 'spitter']], every: 8, tough: 0.8 },
          { at: [84.4, 23], litters: [['stalker', 'stalker', 'stalker', 'stalker'], ['squid', 'squid', 'squid']], every: 8, tough: 0.8 },
        ],
        stalks: [[71.4, 28.4], [83.4, 12.4]],
        auntie: { first: 45, every: 75 },
        marks: [{ at: [78, 12], yaw: 0, wakes: ['matriarch', 'drone', 'drone', 'drone', 'drone'] }],
        call: { first: 22, every: 70, pack: ['drone', 'stalker', 'drone', 'stalker', 'drone', 'juggernaut', 'drone', 'stalker', 'drone', 'squid', 'stalker', 'spitter'] },
        hp: 10,
        bounty: 0.45,
      },
    ],
  },
});
