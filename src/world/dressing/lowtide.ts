import { missionMood } from '../../game/missions/mood';
import { container } from '../props/freight';
import { crawlerMoult, eggCluster, resinFloor } from '../props/hive';
import { dice } from '../props/organic';
import { mopAndBucket, wetFloorSign } from '../props/patch';
import { boneFire, cairn, chute, dayOut, eggBox, glowWeed, greatHarp, hideTent, queenRibs, queenSkull, shells, spearRack, surveyFlag } from '../props/shore';
import { anemones, conch, dryingNet, emptySlip, farFlash, farLight, floatLamp, floatRope, harbourHouse, paintedStone, pier, seaBack, shellGarden } from '../props/harbour';
import { tramStop } from '../props/shops';
import { pavementBoard } from '../props/streetFurniture';
import { tramSeat } from '../props/swallowed';
import { OFF_SHIP } from '../sectorArchitecture';
import { SAND, SEA_LEVEL, shoreExterior, type LandShape } from '../shore';
import type { Stage } from '../stage/stage';
import type { Dressing } from './dressing';

/**
 * Low Tide: where the queens come from, and where they were met. Nobody has lived on this beach for nine hundred
 * years. The big bones are queens, the small heaps of stones with a mask on are hunters, and the pegs with the orange
 * flags are three people who were here once, for four days, with a cool box.
 */

/** The pod they came down in, and what Patch has unpacked */
function landing(stage: Stage): void {
  stage.spot(5.8, 23.6, 62, (s) => {
    s.put(container(6, 0xc9a23a, 'open', 3, true), 0, 0, 0, { roll: 4, y: -0.2 });
    s.light(0, 2, 3.4, 0xffd8a0, 5, 11);
  });
  stage.spot(9.4, 32, 200).put(chute(4.4, 2), 0, 0, 0, { solid: false });
  stage.spot(15.4, 31.4, 30, (s) => s.put(dayOut(), 0, 0).note('lowtide_card', 1.9, 1.3, { y: 0.04 }));
  stage.spot(6.9, 26.4, 90, (s) => s.put(pavementBoard('Shore leave.\nBack by tide.\nPlease do not\nfeed the sea.'), 0, 0).put(mopAndBucket(0), 1.5, 0.2, 30));
  stage.spot(24.4, 36.4, 160, (s) => s.put(wetFloorSign(0), 0, 0).note('lowtide_floor', 0.9, 0.5, { y: 0.04 }));
}

/** Where the people of tram number seven got off. It said Harbour on the front, so this is Harbour. They have gone on by boat. */
function harbour(stage: Stage): void {
  stage.spot(9.1, 21.9, 8, (s) => s.put(harbourHouse(1, true), 0, 0).note('lowtide_harbour', 1.9, 3, { y: 0.04 }));
  stage.spot(12.5, 21.4, -7).put(harbourHouse(2), 0, 0);
  stage.spot(5.7, 30.1, 68).put(harbourHouse(3), 0, 0);
  stage.spot(10.7, 21.5, 0).put(floatRope(4.6, 2), -2.2, 1.2, 0, { y: 3.5, solid: false });
  stage.spot(10.8, 23.6, 0, (s) => s.put(tramStop('Harbour'), 0, 0).put(tramSeat(0), -1.7, 0.2, 4).put(tramSeat(3), 1.5, 0.3, -5));
  stage.spot(7.6, 24.6, 0).put(shellGarden(2), 0, 0, 0, { solid: false });
  stage.spot(14.4, 23.2, 0).put(shellGarden(3), 0, 0, 0, { solid: false });
  stage.spot(4.9, 27, 82).put(dryingNet(2), 0, 0);
  stage.spot(13.3, 34.4, -4).put(emptySlip(), 0, 0, 0, { abs: 0.9, tip: 17, solid: false });
  stage.spot(17.6, 34.3, -10).put(pier(15), 0, 0, 0, { abs: 1.5, solid: false });
  // Lamps stand in the water beside every way they walked
  for (const [i, [c, r]] of [[20.4, 36.4], [27.2, 38.6], [30.4, 28.2], [44.8, 36.4], [45.4, 26.6], [57.8, 36], [60.6, 34.8], [64.6, 29.4], [69.2, 33.6], [71.2, 36.2], [75.4, 37.4], [62.4, 36], [66.2, 40.4], [71.8, 43.8], [76.6, 44.4]].entries()) stage.spot(c, r, i * 77).put(floatLamp(3 + (i % 3) * 0.3), 0, 0, 0, { abs: 0, solid: false });
}

/** What passes by, and who else is up */
function farOut(stage: Stage): void {
  const swim = (c: number, r: number, size: number, late: number): void => {
    stage.spot(c, r).actor(seaBack(size), 0, 0, 0, (o, t) => {
      const a = t * 0.045 + late;
      const up = Math.sin(t * 0.13 + late * 9);
      o.position.set(Math.cos(a) * 62, (up < 0 ? 4.4 * up : 0.5 * up) * size, Math.sin(a) * 30);
      o.rotation.set(0, Math.atan2(-Math.cos(a) * 30, -Math.sin(a) * 62), 0.1 * Math.cos(t * 0.13 + late * 9));
    }, { abs: SEA_LEVEL, over: true });
  };
  swim(56, 78, 1, 0);
  swim(56, 78, 0.55, -0.3);
  swim(58, 81, 0.42, -0.42);
  stage.spot(15, 98, 0).put(farLight(), 0, 0, 0, { abs: SEA_LEVEL, solid: false });
  stage.spot(15, 98, 0).actor(farFlash(), 0, 0, 0, (o, t) => void (o.visible = t % 6 < 1.1), { abs: SEA_LEVEL, over: true });
}

/** One fire, two tents, and more spears than there were hands left to carry them home */
function hunters(stage: Stage): void {
  stage.spot(23.4, 16.6, 8, (s) => {
    s.put(hideTent(1), -2.4, -0.4, 14).put(hideTent(2), 2, -0.9, -12).put(boneFire(1), 0.2, 2.2);
    s.put(spearRack(6, 1), 5.6, -0.2, -8).note('lowtide_spear', 5.4, 1.3, { y: 0.04 });
  });
  stage.spot(48.6, 21, 60, (s) => s.put(hideTent(3), 0, 0, 0).put(boneFire(2), 0.6, 2.6));
  stage.spot(73, 29.8, -60, (s) => s.put(spearRack(4, 3), 0, 0));
  for (const [i, [c, r]] of [[14.4, 20.7], [16.2, 19.5], [18, 18.4], [19.9, 17.3]].entries()) stage.spot(c, r, 33).put(paintedStone(i), 0, 0).light(0, 1.6, 2.6, 0xffc890, 1.6, 6);
  stage.spot(18.6, 19.4, 33, (s) => s.note('lowtide_stones', 0, 0, { y: 0.04 }));
  // Those who stayed. They all look at the harp.
  const row = (at: Array<[number, number]>, to: [number, number]): void => {
    for (const [i, [c, r]] of at.entries()) stage.spot(c, r, (Math.atan2(to[0] - c, to[1] - r) * 180) / Math.PI).put(cairn(0.9 + ((i * 7) % 5) * 0.17, i + Math.round(c), i % 4 !== 2), 0, 0);
  };
  row([[47.4, 17.2], [48.6, 16.2], [54.8, 16.4], [55.8, 17.6], [56, 19.4]], [51.4, 17.6]);
  row([[47.2, 42.8], [47.6, 40.6], [56, 40.4], [55, 39]], [50.6, 42.2]);
  row([[72.6, 12.2], [73, 14.4], [74.2, 16], [82.2, 15.8], [83.6, 14.2], [70, 21], [70.8, 19.6], [85.4, 20], [86, 21.8], [85.9, 26]], [78, 10]);
  row([[16.6, 21.4], [19.4, 20.6], [35, 21], [41.8, 20.4]], [51, 17]);
}

/** The queens. One can walk through some of them, and has to. */
function queens(stage: Stage): void {
  stage.spot(31, 17.3, 93).put(queenRibs(6, 6.6, 3.5, 1), 0, 0);
  stage.spot(41.8, 36.4, -40).put(queenSkull(1.25, 1), 0, 0, 0, { y: -0.35, roll: 9 });
  stage.spot(68.6, 38.2, 36).put(queenRibs(5, 8.9, 4.4, 4), 0, 0, 0, { abs: -0.9 });
  stage.spot(71.6, 26.2, 70).put(queenSkull(1.5, 3), 0, 0, 0, { y: -0.5, roll: -7 });
  stage.spot(58.4, 23.8, -20).put(queenSkull(0.8, 5), 0, 0, 0, { y: -0.2, roll: 14 });
  // Out in the water, where nobody has to walk
  stage.spot(29, 49, 70).put(queenRibs(7, 15, 7.5, 6), 0, 0, 0, { abs: -3, solid: false });
  stage.spot(45.6, 53, 20).put(queenSkull(4.2, 7), 0, 0, 0, { abs: -3.4, solid: false, roll: -12 });
  stage.spot(63.6, 14, 12).put(queenRibs(6, 12, 6.4, 9), 0, 0, 0, { abs: -2.4, solid: false });
  stage.spot(81, 54, -34).put(greatHarp(17), 0, 0, 0, { abs: -2.6, solid: false, roll: 15 });
}

function people(stage: Stage): void {
  for (const [i, [c, r]] of [[20.6, 34], [30.4, 36.6], [42.4, 27.6], [49, 33.2], [60, 24.4]].entries()) stage.spot(c, r, i * 50).put(surveyFlag(i + 1), 0, 0, 0, { roll: (i % 3) * 6 - 6 });
  stage.spot(61.4, 26, -70, (s) => s.note('lowtide_list', -1.3, 1, { y: 0.04 }).put(eggBox(), 0, 0).put(surveyFlag(6), 1.1, -0.4, 40, { roll: 11 }));
}

/** Things that grow and lie along the edge of the water, all the way round */
function tideline(stage: Stage): void {
  const { terrain } = stage;
  const d = dice(99);
  const near = (x: number, z: number, r: number): boolean => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => terrain.isWalkable(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r));
  let [weeds, shell, open] = [0, 0, 0];
  for (let i = 0; i < 9000 && (weeds < 80 || shell < 60 || open < 30); i++) {
    const [x, z] = [(d() - 0.5) * terrain.halfW * 2, (d() - 0.5) * terrain.halfD * 2];
    const kind = terrain.kindAt(x, z);
    if (kind === 'pit' && weeds < 80 && !near(x, z, 1.6) && near(x, z, 3.4)) {
      weeds++;
      stage.spotAt(x, z, d() * 360).put(glowWeed(d.between(0.7, 1.7), 5 + (weeds % 5), 1 + (weeds % 6)), 0, 0, 0, { abs: SEA_LEVEL - 0.3, solid: false });
    } else if (kind === 'floor' && shell < 60 && terrain.edgeDistance(x, z) < 1.6 && terrain.heightAt(x, z) < 1) {
      shell++;
      stage.spotAt(x, z, d() * 360).put(shells(3 + (shell % 4), 1 + (shell % 7)), 0, 0, 0, { solid: false });
    } else if (kind === 'floor' && open < 30 && terrain.edgeDistance(x, z) < 1.4 && terrain.heightAt(x, z) < 0.4) {
      open++;
      stage.spotAt(x, z, d() * 360).put(anemones(1 + (open % 6)), 0, 0, 0, { solid: false });
    }
  }
}

/** Shells as large as sheds, wherever nobody walks */
const SHELLS: Array<[col: number, row: number, size: number, yaw: number]> = [[36.6, 42.4, 1.5, 30], [31, 41.6, 0.9, 200], [48.8, 44.6, 1.2, 80], [52.6, 45, 0.7, 0], [57.8, 34, 1.3, 140], [66.4, 48.6, 1.4, 60], [85, 46, 0.9, 250], [71.6, 31, 1.6, 100], [27.4, 37.4, 0.8, 320], [16.2, 26.6, 0.8, 110], [41.8, 28.2, 1, 40]];

/** Row down to which there is cliff, column by column */
const COAST: Array<[number, number]> = [[-20, 48], [4, 44], [8, 36], [12, 33.4], [17, 25], [24, 22], [34, 23], [42, 24], [48, 22], [56, 21], [59, 8], [61, -14], [67, -14], [70, 14], [73, 22], [78, 21], [83, 22], [88, 18], [96, 10], [120, 4]];

const land: LandShape = (c, r) => {
  let i = 1;
  while (i < COAST.length - 1 && COAST[i][0] < c) i++;
  const [a, b] = [COAST[i - 1], COAST[i]];
  const k = Math.max(0, Math.min(1, (c - a[0]) / (b[0] - a[0])));
  return 0.5 + (a[1] + (b[1] - a[1]) * k - r) / 5;
};

export const lowtide: Dressing = {
  without: [...OFF_SHIP, 'walls'],
  decks: {
    hive: SAND,
    plaza: SAND,
    bridge: { name: 'sand', colors: [0x6a6068, 0x342e3a, 0xbcaea8], wet: 0.35, grime: 0 },
    sanctum: { name: 'bone', colors: [0x6e6468, 0x2a2630, 0x8a7c7a], wet: 0.2, grime: 0.3 },
  },
  edges: { face: { name: 'bone', colors: [0x4a444e, 0x1c1a24, 0x6a6066] }, cap: 0x4a444e, nosing: 0x8a7c78, glow: 0.02 },
  pits: { rails: false, sea: true, water: { deep: 0x02181e, bright: 0x5fe8d8, glow: 0x2aa89c, flow: 0.4 } },
  exterior: shoreExterior(land, [[24, 48, 7, 9], [40, 52, 5, 5], [61, 48, 6, 13], [88, 52, 9, 16], [62, 8, 6, 12], [30, 56, 9, 14], [70, 58, 7, 7], [25, 21.2, 3.2, 8], [47.4, 33.4, 3.2, 6.5], [73.4, 19.6, 3.2, 9], [83, 20.4, 3.2, 7.6]]),
  dust: 0,
  *dress(stage) {
    yield landing(stage);
    yield hunters(stage);
    yield queens(stage);
    yield people(stage);
    yield tideline(stage);
    yield harbour(stage);
    yield farOut(stage);
    for (const [i, [c, r, size, yaw]] of SHELLS.entries()) stage.spot(c, r, yaw).put(conch(size, i), 0, 0);
    stage.spot(78, 10.3, 0).put(greatHarp(25), 0, 0);
    stage.spot(78, 10.3, 0).actor(greatHarp(25, true), 0, 0, 0, (o) => void (o.visible = missionMood.done), { over: true });
    stage.spot(78, 11, 0).light(0, 5, 2, 0x6ff0dc, 4, 16);
    for (const n of stage.map.mission!.stages.flatMap((s) => s.nests)) {
      stage.spot(n.at[0], n.at[1], n.at[0] * 40, (s) => {
        s.put(resinFloor(6.4, 5.6, Math.round(n.at[1])), 0, 0, 0, { solid: false });
        s.put(eggCluster(3, Math.round(n.at[0])), 3.4, 1.2, 0, { solid: false }).put(crawlerMoult(Math.round(n.at[0]) % 2), -3.4, 1.4, 60, { solid: false });
        // Low and to both sides: a lamp in the middle shines through the nest from within and bleaches its bark
        s.light(4.2, 1.2, 2.4, 0xffa658, 1.7, 8).light(-4.2, 1.2, -2.4, 0xffa658, 1.7, 8);
      });
    }
    for (const [c, r] of [[11, 27], [37, 31], [52, 18], [52, 41], [70, 40], [78, 25], [78, 12]] as const) stage.spot(c, r).hum('wind', 0, 0, 0.7, 4);
  },
};
