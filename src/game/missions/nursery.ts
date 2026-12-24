import { LayoutBuilder, circle, ellipse, path } from '../../world/terrainShapes';
import { FACING } from '../maps/spec';
import { defineMission } from './spec';
import type { Spot } from './types';

/**
 * The Nursery: a shaft with one gallery that winds down it in a spiral, a turn and a bit, to the hall where the First
 * Mother sits. Between the turns there is honey, or something one had better call honey.
 */
const MID = 31;

/** The gallery: where it is after so many degrees, clockwise from the west side. Used by the dressing as well. */
export const turnAt = (deg: number, out = 0): Spot => {
  const r = 22.6 - ((deg - 195) * 9) / 340 + out;
  const a = (deg * Math.PI) / 180;
  return [MID + Math.cos(a) * r, MID + Math.sin(a) * r];
};

/** Alcoves in the outer wall: degrees, how far out, how big */
export const ALCOVES: Array<[number, number, number]> = [[232, 3, 3], [288, 3.2, 3.2], [326, 3, 2.8], [392, 2.6, 3], [441, 2.6, 2.8]];

function layout() {
  const L = new LayoutBuilder();
  const W = 5.6;
  const arc = (a: number, b: number): Spot[] => {
    const n = Math.max(1, Math.ceil((b - a) / 5));
    return Array.from({ length: n + 1 }, (_, i) => turnAt(a + ((b - a) * i) / n));
  };
  L.pit('goo', -2.6, circle(MID, MID, 21));
  const flat = (h: number, a: number, b: number) => L.floor('hive', h, path(arc(a, b), W));
  const slope = (h0: number, h1: number, a: number, b: number) => L.ramp('hive', h0, h1, arc(a, b), W);
  // Highest first: where turns come close the lower one lies on top of nothing
  L.floor('plaza', 9.6, ellipse(...turnAt(196), 5, 5.4));
  flat(9.6, 196, 262);
  flat(7.2, 280, 352);
  flat(4.8, 375, 474);
  for (const [deg, out, r] of ALCOVES) L.floor('plaza', deg < 262 ? 9.6 : deg < 352 ? 7.2 : 4.8, circle(...turnAt(deg, out), r));
  flat(2.4, 493, 530);
  L.floor('plaza', 2.4, ellipse(...turnAt(528, -0.4), 3.6, 3.4));
  // The slopes go on last: a floor painted over the end of one leaves a step nobody can climb
  slope(9.6, 7.2, 261, 280);
  slope(7.2, 4.8, 356, 376);
  slope(4.8, 2.4, 475, 495);
  // Her hall
  L.floor('sanctum', 0, ellipse(MID, MID, 10, 9.4));
  const [c, r] = turnAt(531, -1.6);
  const a = Math.atan2(MID - r, MID - c);
  L.stairs('bridge', 2.4, 0, [[c, r], [c + Math.cos(a) * 3.8, r + Math.sin(a) * 3.8]], 5);
  L.pit('goo', -2.6, ellipse(MID + 5.6, MID + 5, 1.5, 1.1), ellipse(MID + 5.4, MID - 5.2, 1.2, 1.6));
  return L.build();
}

const nestIn = (i: number): Spot => turnAt(ALCOVES[i][0], ALCOVES[i][1] - 0.4);
/** Radius by degrees points out of the wall: a mark in an alcove looks back at the gallery */
const facing = (deg: number): number => (Math.atan2(-Math.cos((deg * Math.PI) / 180), -Math.sin((deg * Math.PI) / 180)) * 180) / Math.PI;

export const nursery = defineMission({
  id: 'nursery',
  mapId: 'cradle',
  order: 2,
  name: 'The Nursery',
  shortName: 'The Nursery',
  mapName: 'The cradles',
  blurb: 'Ten thousand cradles on the way down, and one mother at the bottom. Speak softly, and give the child back.',
  requires: 'shore',
  cols: 62,
  rows: 62,
  ceilingHeight: 40,
  accent: '#ff9ab0',
  palette: {
    floorPrimary: 0x9a6448,
    floorSecondary: 0x7c4a3c,
    bridgeTint: 0xc4a07c,
    conduitAccent: 0xffb858,
    wallTint: 0x8a5240,
    ceilingTint: 0x8a5240,
    lightPrimary: 0xffb868,
    lightSecondary: 0xff8aa6,
    lightAccent: 0xff8aa6,
    fogColor: 0x2a141a,
    fogDensity: 0.0062,
    spacePalette: 'violet_void',
  },
  scrap: { start: 3200, clear: 6000 },
  preview: ['mother', 'brood', 'stalk', 'auntie', 'drone', 'stalker', 'spitter', 'squid', 'juggernaut', 'matriarch'],
  start: { at: turnAt(190), yaw: FACING.north },
  layout: layout(),
  // Nothing hangs over her
  views: [{ col: MID, row: MID, radius: 13 }],
  mission: {
    place: 'Under the cliff',
    arrival: [
      { from: [...turnAt(204, -1.6), 2.6], to: [...turnAt(214, -1.4), 2.2], look: [...turnAt(236), 1.6], dur: 4, line: 'Somebody has lined ten thousand cradles with whatever was warm.' },
      { from: [...turnAt(300, 1), 7], to: [...turnAt(312, 0), 6], look: [MID, MID, -2], dur: 5, line: 'It goes down a long way. Take the stairs. There are no stairs.' },
      { from: [MID + 7, MID + 4, 4], to: [MID + 7.4, MID + 1.6, 5.6], look: [MID, MID, 7.4], dur: 5.4, line: 'She has not slept since the day one of them was gone.' },
    ],
    markName: 'loudspeaker',
    markLook: 'speaker',
    crib: [MID - 2.6, MID + 0.4],
    doors: [
      { id: 'second', at: turnAt(355), yaw: -5, w: 19, h: 8.4, look: 'valve' },
      { id: 'hall', at: turnAt(476), yaw: 476 - 360, w: 19, h: 8.4, look: 'valve' },
    ],
    stages: [
      {
        title: 'Quiet please',
        goal: 'nests',
        task: 'Three nests keep the whole gallery awake. Destroy them',
        camp: turnAt(200),
        nests: [
          { at: nestIn(0), litters: [['drone', 'drone', 'drone', 'drone', 'drone'], ['spitter', 'spitter']], tough: 0.6 },
          { at: nestIn(1), litters: [['stalker', 'stalker', 'stalker', 'stalker'], ['juggernaut', 'drone', 'drone']], tough: 0.6 },
          { at: nestIn(2), litters: [['squid', 'squid', 'squid'], ['drone', 'drone', 'drone', 'drone', 'drone', 'drone']], tough: 0.6 },
        ],
        stalks: [turnAt(306, 1.8)],
        auntie: { first: 60, every: 80 },
        call: { first: 30, every: 80, pack: ['drone', 'stalker', 'drone', 'stalker', 'drone', 'stalker', 'drone', 'juggernaut', 'drone', 'stalker', 'spitter', 'drone'] },
        hp: 10,
        bounty: 0.45,
      },
      {
        title: 'House rules',
        goal: 'plant',
        task: 'Set up three loudspeakers, so that she can hear who it is',
        camp: turnAt(349),
        opens: ['second'],
        nests: [
          { at: nestIn(3), litters: [['stalker', 'stalker', 'stalker'], ['spitter', 'spitter', 'drone', 'drone']], every: 9, most: 7, tough: 0.7 },
          { at: nestIn(4), litters: [['juggernaut', 'squid', 'squid'], ['drone', 'drone', 'drone', 'drone', 'drone', 'drone']], every: 9, most: 7, tough: 0.7 },
        ],
        stalks: [turnAt(414, 1.7)],
        auntie: { first: 50, every: 75 },
        marks: [
          { at: turnAt(384, -1.5), yaw: facing(384) + 180, wakes: ['drone', 'drone', 'drone', 'drone', 'stalker', 'stalker'] },
          { at: turnAt(424, -1.4), yaw: facing(424) + 180, wakes: ['juggernaut', 'spitter', 'spitter'] },
          { at: turnAt(464, -1.4), yaw: facing(464) + 180, wakes: ['matriarch'] },
        ],
        call: { first: 85, every: 75, pack: ['drone', 'stalker', 'drone', 'stalker', 'drone', 'juggernaut', 'drone', 'stalker', 'squid', 'squid'] },
        hp: 9.8,
        bounty: 0.45,
      },
      {
        title: 'The First Mother',
        goal: 'boss',
        task: 'She cannot be killed. Make her hold still, and Solaris will sing',
        camp: turnAt(527, -0.2),
        opens: ['hall'],
        nests: [],
        marks: [{ at: [MID, MID] }],
        hp: 9,
        bounty: 0.45,
      },
    ],
  },
});
