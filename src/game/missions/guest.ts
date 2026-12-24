import { LayoutBuilder, circle, curve, ellipse, path } from '../../world/terrainShapes';
import { FACING, around } from '../maps/spec';
import { defineMission } from './spec';

/**
 * The Guest: down the throat of the ship that is holding on to the ark. Mouth and throat in the north, the jaw with
 * its three hooks in the north-east, the stomach in the south-east, the heart in the south-west: one spiral down.
 */
function layout() {
  const L = new LayoutBuilder();
  // The slopes go on last: a floor painted over the end of one leaves a step nobody can climb
  const slopes: Array<() => void> = [];
  const slope = (h0: number, h1: number, p: Array<[number, number]>, w: number) => slopes.push(() => L.ramp('hive', h0, h1, p, w));
  // The mouth: a tongue with a gutter on both sides
  L.floor('hive', 7.2, ellipse(12, 11.6, 8.4, 7.2));
  // Down the throat
  slope(7.2, 4.8, [[18.6, 9.4], [28.4, 7]], 7.4);
  L.floor('hive', 4.8, path(curve([[28, 7], [33, 7.4], [37, 10.4]]), 7.6), ellipse(41, 14.4, 7, 6.2));
  // The way the water goes: along the gills
  slope(7.2, 4.8, [[11, 17.6], [14, 24.4]], 5.6);
  L.floor('hive', 4.8, path(curve([[13.6, 24], [18, 26.6], [25, 24.6], [31, 20.4], [36, 17.4]]), 5.4), ellipse(24.6, 24.6, 4.4, 3.6));
  // The jaw
  L.floor('hive', 4.8, path([[46, 14.4], [54, 14.6]], 6));
  L.floor('plaza', 4.8, ellipse(63, 15, 10.4, 9.4));
  L.floor('plaza', 7.2, ellipse(63.6, 7.6, 5.2, 2.7), ellipse(71.4, 20.4, 2.9, 3.9));
  L.stairs('bridge', 4.8, 7.2, [[57.4, 11], [60.6, 8.2]], 3.6);
  L.stairs('bridge', 4.8, 7.2, [[67, 13.4], [70.8, 17.2]], 3.6);
  L.solid(ellipse(63, 15.4, 2.9, 2.4));
  // Down into the stomach
  slope(4.8, 0, [[60, 23], [54, 34]], 6.4);
  L.floor('sanctum', 0, ellipse(50, 45, 18, 12.6));
  L.pit('goo', -4, ellipse(50, 45.6, 12.4, 8));
  L.floor('sanctum', 0, ellipse(50, 45.4, 4.6, 3.6), circle(41, 41.4, 1.5), circle(58.6, 50.4, 1.5));
  L.floor('bridge', 0, path(curve([[50, 43], [51.6, 39.6], [51, 36]]), 3.4));
  L.floor('bridge', 0, path(curve([[53, 46], [58.6, 44.6], [64, 45.8]]), 3.2));
  L.floor('bridge', 0, path(curve([[47, 47], [41.6, 49], [36, 48.6]]), 3.2));
  // The great vein to the heart, and a narrow one below it
  slope(0, 2.4, [[34.2, 42.6], [27.7, 41.2]], 5.8);
  L.floor('hive', 0, path(curve([[39, 54.4], [33, 57.4], [27, 56.4]]), 4.6));
  slope(0, 2.4, [[27.4, 56.6], [21.4, 53.4]], 4.6);
  L.floor('sanctum', 2.4, ellipse(15.6, 43.4, 12.4, 11.4));
  L.pit('abyss', -8, ellipse(15.6, 43, 4.7, 4.3));
  L.floor('sanctum', 4.8, ellipse(5.8, 38, 3.4, 4.2), ellipse(16, 33.6, 4.6, 2.5));
  L.stairs('bridge', 2.4, 4.8, [[10.4, 44.6], [6.6, 40.6]], 3.4);
  L.stairs('bridge', 2.4, 4.8, [[21.6, 37.2], [18.4, 33.8]], 3.4);
  for (const lay of slopes) lay();
  L.columns(0.8, [41, 9.6], [44.8, 17.6], [23.6, 23], [63, 51.4], [37.4, 39], ...around(15.6, 43.2, 8.4, 60, 118));
  return L.build();
}

export const guest = defineMission({
  id: 'guest',
  mapId: 'gullet',
  order: 0,
  name: 'The Guest',
  shortName: 'The Guest',
  mapName: 'The gullet',
  blurb: 'Something is holding on to the keel. Go down its throat and find out what is wrong with it.',
  requires: 'atrium',
  cols: 76,
  rows: 62,
  ceilingHeight: 27,
  accent: '#59d8e6',
  palette: {
    floorPrimary: 0x8a4a50,
    floorSecondary: 0x7a4048,
    bridgeTint: 0xb8a88c,
    conduitAccent: 0x59d8e6,
    wallTint: 0x5a2a34,
    ceilingTint: 0x5a2a34,
    lightPrimary: 0xffa28a,
    lightSecondary: 0x59d8e6,
    lightAccent: 0x59d8e6,
    fogColor: 0x12060c,
    fogDensity: 0.006,
    spacePalette: 'violet_void',
  },
  scrap: { start: 2600, clear: 4200 },
  preview: ['brood', 'stalk', 'auntie', 'drone', 'stalker', 'spitter', 'squid', 'juggernaut'],
  start: { at: [8, 12], yaw: FACING.east },
  layout: layout(),
  // The heart hangs here, and the uvula there
  views: [{ col: 15.6, row: 43, radius: 18 }, { col: 21, row: 9, radius: 7 }],
  mission: {
    place: 'Under the keel',
    arrival: [
      { from: [4.8, 13.4, 1.4], to: [6.6, 12.6, 1.8], look: [20, 8.6, 2.4], dur: 3.6, line: 'Under the keel. The wet floor sign is his.' },
      { from: [23, 7.6, 3.2], to: [31, 6.8, 2.6], look: [37, 10, 1.6], dur: 4, line: 'It is alive, it is very old, and it has a sore throat.' },
      { from: [24, 50, 3], to: [21.6, 48, 4.4], look: [15.6, 43, 7], dur: 6, line: 'Somebody has moved into its heart.' },
    ],
    markName: 'hook',
    markLook: 'hook',
    doors: [
      { id: 'jaw', at: [49.4, 14.5], yaw: 90, w: 19, h: 9, look: 'valve' },
      { id: 'gullet', at: [58.6, 25.4], yaw: -29, w: 20, h: 9, look: 'valve' },
      { id: 'vein', at: [31.4, 42], yaw: 78, w: 18, h: 8.4, look: 'thorns' },
      { id: 'narrow', at: [31.4, 57.3], yaw: 90, w: 15, h: 8, look: 'thorns' },
    ],
    stages: [
      {
        title: 'Knock knock',
        goal: 'nests',
        task: 'Two nests sit in its throat. Destroy them',
        camp: [10, 12],
        nests: [
          { at: [36, 9.2], litters: [['drone', 'drone', 'drone', 'drone'], ['stalker', 'stalker'], ['drone', 'drone', 'drone', 'stalker']], tough: 0.65 },
          { at: [25, 24.8], litters: [['drone', 'drone', 'drone'], ['spitter', 'drone', 'drone'], ['stalker', 'stalker']], tough: 0.65 },
        ],
        hp: 6.2,
        bounty: 0.5,
      },
      {
        title: 'Loose teeth',
        goal: 'plant',
        task: 'Three hooks hold on to the ark. Set a charge on each, then keep away',
        camp: [41, 14.4],
        opens: ['jaw'],
        nests: [{ at: [63, 20.6], litters: [['stalker', 'stalker', 'drone', 'drone'], ['squid', 'squid'], ['juggernaut']], every: 9, most: 10, tough: 0.8 }],
        stalks: [[69.4, 11]],
        marks: [
          { at: [63.6, 7.2], yaw: 0, wakes: ['stalker', 'stalker', 'drone', 'drone', 'drone'] },
          { at: [71.8, 21], yaw: -90, wakes: ['squid', 'squid', 'spitter'] },
          { at: [55.8, 20.2], yaw: 120, wakes: ['juggernaut', 'drone', 'drone', 'drone', 'drone'] },
        ],
        call: { first: 34, every: 60, pack: ['drone', 'drone', 'drone', 'drone', 'stalker', 'stalker'] },
        hp: 6.8,
        bounty: 0.5,
      },
      {
        title: 'The stomach',
        goal: 'nests',
        task: 'Three nests have settled in its stomach. Destroy them',
        camp: [58.4, 36.2],
        opens: ['gullet'],
        nests: [
          { at: [50, 45.6], litters: [['spitter', 'drone', 'drone', 'drone'], ['juggernaut', 'drone', 'drone'], ['spitter', 'spitter']], tough: 0.9 },
          { at: [65, 49], litters: [['stalker', 'stalker', 'stalker'], ['squid', 'squid', 'drone', 'drone']], tough: 0.9 },
          { at: [35, 46], litters: [['drone', 'drone', 'drone', 'drone', 'drone'], ['stalker', 'stalker'], ['squid', 'squid']], tough: 0.9 },
        ],
        stalks: [[41, 41.4], [58.6, 50.4]],
        auntie: { first: 45, every: 80 },
        call: { first: 80, every: 80, pack: ['drone', 'drone', 'drone', 'stalker', 'stalker', 'stalker', 'drone', 'drone', 'spitter'] },
        hp: 7.2,
        bounty: 0.45,
      },
      {
        title: 'Heartburn',
        goal: 'nests',
        task: 'Four nests are choking its heart. Destroy them',
        camp: [28.6, 42],
        opens: ['vein', 'narrow'],
        nests: [
          { at: [16, 33.8], litters: [['drone', 'drone', 'drone', 'drone'], ['spitter', 'spitter']], tough: 0.7 },
          { at: [5.8, 37.4], litters: [['stalker', 'stalker', 'stalker'], ['juggernaut']], tough: 0.7 },
          { at: [9.4, 51], litters: [['squid', 'squid', 'drone', 'drone'], ['drone', 'drone', 'drone', 'drone', 'drone']], tough: 0.7 },
          { at: [22.4, 49.6], litters: [['juggernaut', 'drone', 'drone'], ['stalker', 'stalker', 'spitter']], tough: 0.7 },
        ],
        stalks: [[12.4, 53]],
        auntie: { first: 50, every: 75 },
        call: { first: 25, every: 75, pack: ['drone', 'stalker', 'drone', 'stalker', 'drone', 'juggernaut', 'drone', 'stalker', 'drone', 'drone', 'stalker', 'spitter'] },
        hp: 8,
        bounty: 0.45,
      },
    ],
  },
});
