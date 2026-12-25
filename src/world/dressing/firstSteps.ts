import type { MapId } from '../../types';
import { carpMosaic, deckChess, floorRing, foundrySeal, housePlan, mopSweeps, nautilusInlay, sandDrawing, sunflowerMosaic } from '../props/inlays';
import { bayNumber, hazardHatch, laneLine, wardNumber } from '../props/markingsDeck';
import { childChalk, compassRose, hopscotch, runner, shipCrest, shuffleboard } from '../props/markingsPlay';
import { bootPrints, forkliftSkid, frostPatch, leaves, paperLitter, stain } from '../props/markingsWear';
import { mopAndBucket, wetFloorSign } from '../props/patch';
import type { Spot, Stage } from '../stage/stage';

/**
 * What lies in the floor where the player takes the first steps. That floor has to stay free, so it is the emptiest
 * part of every map and at the same time the first thing anybody sees of it: everything here is flat, or stands well
 * to the side. Metres from the start: x to the right, z negative ahead, the way the player looks. The camera hangs over
 * the right shoulder, so what lies a little to the right is not hidden behind the player.
 */
const flat = { solid: false } as const;
/** Chalk for light tiles */
const BLUE = 0x34567e;

const FIRST: Partial<Record<MapId, (s: Spot) => void>> = {
  // He was halfway through the crest when the alarm went
  airlock: (s) => {
    s.put(shipCrest(6.6), 1.7, -5.2, 0, flat);
    s.put(mopSweeps(8, 2.9), 5, -6.6, 0, { ...flat, y: 0.014 }).put(mopAndBucket(0), 5.4, -7.5, 30).put(wetFloorSign(2), 7.6, -3.4, -24);
  },
  dock: (s) => {
    s.put(bayNumber('1', 5.6, 0xd6c8a2, 'Long dock'), 2, -3.6, 0, flat);
    s.put(forkliftSkid(4.4, 1.3, 1), 6.4, -2.4, 72, flat).put(forkliftSkid(3.8, 1.25, 2), -4.6, -4.2, 98, flat);
  },
  cryo: (s) => {
    s.put(wardNumber('1', 'Sleepers 1 to 8,000', 5.2), 2, -5.4, 0, flat);
    s.put(frostPatch(2.6, 1.9, 1), -5.4, -5.6, 20, flat).put(frostPatch(1.7, 1.3, 2), 6.4, -7.8, -30, flat).put(childChalk(1, 1.5), 3.2, -1.4, -14, flat);
  },
  nautilus: (s) => s.put(nautilusInlay(7), 2, -5, 0, flat),
  smelter: (s) => {
    s.put(foundrySeal(5.2), 1.8, -5, 0, flat);
    s.put(stain('oil', 1.6, 2), 5.6, -2.4, 40, flat).put(stain('rust', 1.3, 3), -4.8, -2.4, 0, flat);
  },
  switchback: (s) => {
    s.put(bayNumber('7', 4.4, 0xcfa02c, 'Casting line'), -4.6, -1.5, 0, flat);
    s.put(forkliftSkid(4, 1.25, 3), 1.2, -1.6, 60, flat).put(stain('oil', 1.4, 1), 3.4, 0.6, 0, flat);
  },
  hydroponics: (s) => {
    s.put(sunflowerMosaic(5.8), 1.8, -3.8, 0, flat);
    s.put(leaves(1.3, 2, 'garden'), -4.8, -3, 0, flat).put(leaves(1, 5, 'garden'), 4.4, -4.6, 50, flat);
  },
  clover: (s) => {
    s.put(hopscotch(2), 2.2, -3.2, 8, flat).put(childChalk(3, 1.4), 3.9, -2.2, 20, flat);
    s.put(leaves(1.5, 1), -3.4, -3.2, 0, flat).put(leaves(1.1, 4), 5.6, -1.4, 80, flat).put(leaves(1.2, 7), 0.8, -5.2, 30, flat);
  },
  commons: (s) => s.put(shuffleboard(5.8, 2.2, 0xe4dcc4, 0x7a2f26), 2.6, -4.4, 82, flat).put(hopscotch(3, BLUE), 6.4, -3.4, -14, flat),
  corner: (s) => {
    // A crossing on a street where the only traffic was a tram, twice an hour
    for (let i = 0; i < 11; i++) s.put(laneLine(3.4, 0.56, 'solid', 0xe6dfca), (i - 5) * 1.12, -4.9, 90, flat);
    s.put(hopscotch(4, BLUE), 2.4, -0.9, 12, flat).put(childChalk(1, 1.5), -4.8, -1.4, -8, flat);
    s.put(paperLitter(1.2, 3, 'tickets'), 5, -5, 0, flat);
  },
  hourglass: (s) => s.put(deckChess(6.6), 1.8, -5, 0, flat),
  quarters: (s) => {
    s.put(runner(5, 1.3), 0, -6.2, 90, flat).put(runner(5, 1.3), 0, -12, 90, flat);
    s.put(childChalk(2, 1.4), -3.8, -4.2, -10, flat);
  },
  horseshoe: (s) => s.put(compassRose(6), 1.6, -1.8, 0, flat),
  xenocrypt: (s) => {
    s.put(floorRing('Do not linger', 'You were not here', 'I was. Patch', 5.6, '#b9c6cc'), 1, -5.4, 0, flat);
    s.put(hazardHatch(4, 0.5, 'strip', 0xb9c6cc), 0, -9.4, 0, flat);
  },
  nest: (s) => {
    s.put(floorRing(), 1.6, -5.4, 0, flat);
    s.put(bootPrints(3.2, 'mud', 2), 3.6, -4, 70, flat).put(bootPrints(3, 'mud', 5), -3.4, -6.4, 110, flat);
  },
  atrium: (s) => s.put(compassRose(6.8), 1.6, -4.8, 0, flat),
  // Where forty thousand people stood in line, on top of the only two carp that are never missing
  hill: (s) => s.put(carpMosaic(6.4), 2.4, -5.6, 0, flat),
  // The company let people walk round in it before they signed
  islands: (s) => s.put(housePlan(8.6), 1.9, -5, 0, flat).put(bootPrints(3, 'mud', 3), -4.4, -1.6, 96, flat),
  // At a landing he has walked a little from the ship by the time the player takes over
  lowtide: (s) => s.put(sandDrawing(6.8), 6.6, -17.8, 0, flat),
  // The whole gallery needs doing. He has made a start
  cradle: (s) => {
    s.put(mopSweeps(8, 2.8), 7.4, -10.4, 0, flat).put(mopAndBucket(0), 7.8, -16, 30).put(wetFloorSign(1), 9.6, -12.4, -24);
  },
  // Something to do for Crumb, who is waiting
  gullet: (s) => s.put(hopscotch(5), 7.6, -10.4, -8, flat).put(childChalk(1, 1.5), 9.4, -9.4, 10, flat),
};

export function firstSteps(stage: Stage): void {
  const { map } = stage;
  const [col, row] = map.playerSpawnTile;
  FIRST[map.mapId]?.(stage.spot(col, row, (map.playerStartYaw * 180) / Math.PI));
}
