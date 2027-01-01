import { sectorGridToWorld } from '../../game/sectors';
import { missionMood } from '../../game/missions/mood';
import { sparkingCables, tornHull } from '../props/damage';
import { container, luggagePile, trafficCone } from '../props/freight';
import { bunting, shuttleNose, tripodLamp } from '../props/freightDock';
import { GUEST, acidPuddle, chapelEnd, gillFan, gland, guestHeart, lighthouse, probe, tooth, tram, uvula, vessel } from '../props/guest';
import { crawlerMoult, eggCluster, resinFloor, slimePool } from '../props/hive';
import { broom, mopAndBucket, wetFloorSign } from '../props/patch';
import { globeLamp, parkBench, pavementBoard, phoneBooth, postBox } from '../props/streetFurniture';
import { pew } from '../props/memorial';
import { classDrawings, darn, driversLamp, fuelBoard, lap, letterDrift, mailRocket, parcelHeap, postSack, roundabout, stoneHead, strayLetters, supplyBoat, tongue, tramSeat, wallLetters } from '../props/swallowed';
import { table } from '../props/basics';
import { tuba } from '../props/band';
import { gramophone, rowingBoat } from '../props/garden';
import { raisedBed, stepLadder } from '../props/gardenGrowing';
import { coatStand, umbrellaStand } from '../props/office';
import { tramStop } from '../props/shops';
import type { Stage, WallBay } from '../stage/stage';
import { M } from '../stage/matter';
import { OFF_SHIP } from '../sectorArchitecture';
import { Body, smoothTone } from '../walls/flesh';
import type { Dressing } from './dressing';
import { alongWalls, type WallThing } from './scenes';

/**
 * The gullet: a ship that is alive, older than the ark and in a lot of discomfort. Wine red and wet, with cyan light
 * running along its veins; whatever is amber and dry in here belongs to the hive and should not be there. Things it has
 * swallowed over nine hundred years stick in the walls, most of them with the lights still on.
 */

/** Where Patch came in: the hole in the keel, his ladder, his lamp, and a sign for whoever looks for him */
function arrival(stage: Stage): void {
  stage.wall(4.4, 9, 3, (w) => {
    w.put(tornHull(3, 2.6, 4), 0, 0.5, 0, { y: 2.3, solid: false });
    w.put(tripodLamp(), 2.6, 1.8, 200).light(2.4, 2.2, 2.6, 0xffe0b0, 5, 13);
    w.put(sparkingCables(3), -1.5, 0.5, 0, { y: 4.6, solid: false });
  });
  stage.spot(6.6, 14.8, 40, (s) => s.put(pavementBoard('Back soon.\nGone to see a\nship about\na cat.'), 0, 0).put(trafficCone(1), 1.2, 0.3));
  stage.spot(14.2, 9.2, 200, (s) => s.put(wetFloorSign(0), 0, 0));
  stage.wall(8, 18, 2, (w) => w.put(mopAndBucket(0), 0, 1.6, 20).note('gullet_tooth', 1.1, 2.2, { y: 0.04 }));
}

/** Teeth in rows round the mouth and, bigger, round the jaw where the hooks are */
function teeth(stage: Stage): void {
  const row = (where: (b: WallBay) => boolean, h: number, out: number): void => {
    let i = 0;
    stage.eachWall((b, w) => {
      if (!where(b) || b.topY - b.baseY < 5) return;
      const n = Math.max(1, Math.round(b.w / 1.55));
      for (let k = 0; k < n; k++, i++) {
        if (i % 9 === 4) continue;
        const size = h * (0.72 + 0.4 * Math.abs(Math.sin(i * 1.7)));
        w.put(tooth(size, i % 4 === 2 ? size * 0.24 : 0.62, i % 7), -b.w / 2 + ((k + 0.5) / n) * b.w, out, (i * 23) % 30, { solid: true });
      }
    });
  };
  const at = (c: number, r: number) => sectorGridToWorld(stage.map, c, r);
  const near = (b: WallBay, c: number, r: number, d: number): boolean => Math.hypot(b.x - at(c, r)[0], b.z - at(c, r)[1]) < d;
  // The front teeth: west and north of the mouth
  row((b) => near(b, 10, 10, 29) && b.z < at(0, 9)[1] && b.x < at(14, 0)[0], 1.7, 1.3);
  row((b) => near(b, 63, 15, 35) && b.x > at(66, 0)[0] && b.z < at(0, 14)[1], 2.6, 1.4);
  row((b) => near(b, 63, 15, 32) && b.z > at(0, 20)[1] && b.x > at(62.6, 0)[0], 2.6, 1.4);
}

/** What went down and did not come up */
function swallowed(stage: Stage): void {
  // The tram never made it to the harbour
  stage.spot(64.4, 39.6, 24, (s) => {
    s.put(tram(), 0, 0, 0, { y: -0.35, roll: 5, tip: 6 });
    s.put(acidPuddle(3, 2, 2), -1, 2.4, 0, { solid: false }).put(gland(0.8, 4), 4.2, 2.4).put(globeLamp(3.6, 3), -5.6, 1.8, 30, { roll: 11 });
    s.note('gullet_ticket', -4.4, 2.6, { y: 0.04 });
  });
  stage.spot(37, 37.6, 0, (s) => s.put(lighthouse(9), 0, 0, 20, { y: -0.7, roll: -7, tip: 4 }).put(gland(1, 6), 2.4, 0.6).put(gland(0.7, 7), -1.9, 1.6));
  stage.spot(39.7, 38.8, 60, (s) => s.note('gullet_keeper', 0, 0, { y: 0.04 }));
  stage.spot(24.6, 44.4, 30, (s) => s.note('gullet_pump', 0, 0, { y: 0.04 }));
  stage.wall(51, 58, 7, (w) => {
    w.put(chapelEnd(), 0, 0.5, 0, { y: -0.4, roll: 3 });
    w.put(pew(2.6, 1), -2, 3.4, 170).put(pew(2.6, 2), 1.6, 3.9, 200, { tip: 5 });
  });
  stage.wall(66.6, 53.4, 4, (w) => w.put(shuttleNose('Swallow II', true), 0, 1.6, 0, { y: -0.5, roll: -8 }));
  stage.spot(43.4, 10.6, 210, (s) => s.put(probe(), 0, 0, 0, { roll: 4 }));
  stage.wall(18.4, 29.4, 3, (w) => w.put(phoneBooth(0x7a2a24), -1, 1.4, 14, { roll: 6 }).put(postBox(), 0.8, 1.3, -20, { tip: -9 }));
  stage.wall(31, 24, 4, (w) => w.put(container(6, 0x5a6a3a, 'ajar', 4, true), 0, 1.6, 86, { y: -0.4, roll: 7 }));
  stage.wall(38.6, 59, 2.4, (w) => w.put(parkBench(1.7, 0x6b4a2c, 1), 0, 1.4, 10).put(globeLamp(3.4, 1), 1.6, 1.1, 0, { roll: -7 }));
  stage.wall(24, 60, 3, (w) => w.put(container(6, 0x34506a, 'closed', 2, true), 0, 1.2, 8, { y: -0.9, roll: -5 }));
}

/** Eleven years of letters from Earth. The aerial there had blown down, so they wrote; and this was in the way. */
function post(stage: Stage): void {
  // The one it bit in two, at the very front, with what class 4b sent
  stage.wall(18.6, 15.4, 9, (w) => {
    w.put(mailRocket(97, true), -1.4, 2.5, 4, { y: 0.98 }).put(letterDrift(4.6, 3.4, 1, 2), 0.2, 4.4, 14).put(postSack(1), -3.4, 4.5, 20).put(postSack(3, true), -4.5, 4.2, 50);
    w.put(classDrawings(), 6.4, 2.1, -18).light(5.4, 3.4, 6.4, 0xffd8a8, 1.3, 9).light(0, 3.4, 5.6, 0xffd8a8, 1.6, 9);
    w.note('gullet_class', 5.4, 4, { y: 0.04 });
  });
  // One that came down through the roof, and hangs
  stage.spot(41.2, 13.4, 60, (s) => {
    s.put(mailRocket(132), 0, 0, 0, { abs: 14.4, roll: -68, solid: false, over: true }).light(0, 5.4, 0, 0xffd8a0, 4, 11);
    s.put(strayLetters(6, 6, 44, 4), 0, 0, 0, { solid: false }).note('gullet_post', 1.4, 0.8, { y: 0.04 });
  });
  // One in the pillar of the jaw, up to the wings
  stage.spot(59.7, 15.6, 0, (s) => s.put(mailRocket(61), 0, 0, 0, { abs: 9.6, roll: -13, solid: false, over: true }).put(strayLetters(4, 4, 18, 5), 0, 0, 0, { solid: false }));
  // Two in the lake
  stage.spot(57.6, 41, 200, (s) => s.put(mailRocket(12), 0, 0, 0, { abs: -2.4, roll: -58, solid: false }).light(0, 3, 0, 0xffd8a0, 2.4, 9));
  stage.spot(55.2, 41.6, 130, (s) => s.put(mailRocket(13), 0, 0, 0, { abs: -4.1, roll: 8, tip: 40, solid: false }));
  // It never let go of a single letter
  const heaps: Array<[number, number, number, number]> = [[38.4, 20.4, 5, 1.1], [15, 29, 4.6, 0.9], [59.6, 35, 6, 1.5], [44.4, 33.4, 5.4, 1.2], [35.6, 53, 4.4, 1], [66, 50, 4, 0.8], [27, 47, 4, 0.8]];
  heaps.forEach(([c, r, w, h], i) => stage.wall(c, r, w, (s) => {
    s.put(letterDrift(w, 2.6, h, i + 5), 0, 1.7).put(wallLetters(w * 0.9, 3.4, 30, i + 5), 0, 0.5, 0, { y: 0.8, solid: false }).put(postSack(i), w / 2 + 0.3, 1.5, i * 50);
    s.light(0, 2.2, 2.4, 0xffe2b8, 2, 7);
  }));
  for (const [c, r, i] of [[22, 4.6, 1], [28.4, 12.2, 2], [35.4, 14, 3], [10.6, 22, 4], [28, 28, 5], [56, 30, 6], [53.4, 25.4, 7], [61.8, 33, 8]] as const) stage.wall(c, r, 3.4, (w) => w.put(wallLetters(3.2, 4, 24, i), 0, 0.5, 0, { y: 0.5, solid: false }).put(strayLetters(3.4, 2, 12, i), 0, 1.8, 0, { solid: false }));
  const trail: Array<[number, number]> = [[14.6, 13.6], [17.8, 10.6], [21, 9.4], [24.4, 7.8], [28.6, 7.6], [33, 8.4], [37, 11.4], [46, 14.6], [51, 14.4], [55, 15], [12.6, 20.6], [15.4, 25.4], [20.6, 26.4], [27.6, 23.6], [33, 19.2], [59, 27.6], [56.6, 31], [53, 35.4], [47.6, 36], [51.2, 40], [49.6, 45.4], [38, 48.6], [33, 42.4], [59, 45]];
  trail.forEach(([c, r], i) => stage.spot(c, r, i * 47, (s) => s.put(strayLetters(3.4 + (i % 3), 2.4, 9 + (i % 4) * 3, i + 9), 0, 0, 0, { solid: false })));
  stage.wall(62.6, 35.8, 4, (w) => w.put(parcelHeap(1), 0, 1.6, 10).light(0, 2, 2.4, 0xffe2b8, 2, 7));
  stage.wall(33.6, 4.6, 4, (w) => w.put(parcelHeap(2), 0, 1.7, -8).light(0, 2, 2.4, 0xffe2b8, 2, 7));
  stage.wall(38.6, 59, 2.4, (w) => w.note('gullet_answer', 0.2, 1.5, { y: 0.52 }));
}

/** The lake holds up what it has grown fond of */
function kept(stage: Stage): void {
  stage.wall(29.6, 4, 6, (w) => w.put(fuelBoard(), 0, 1.9, 6, { roll: -3 }));
  stage.spot(41.7, 45.3, 0, (s) => {
    s.put(lap(5.9, 3.7), 0, 0, 0, { abs: -4.2, solid: false });
    s.actor(roundabout(), 0, 0, 0, (o, t) => void (o.rotation.y = t * 0.14), { abs: -0.5, tip: 4, roll: 3 });
    for (let i = 0; i < 4; i++) s.light(Math.sin(i * 1.571) * 3.4, 3, Math.cos(i * 1.571) * 3.4, 0xffc890, 3.4, 9);
  });
  stage.spot(50.2, 51.4, 8, (s) => s.put(supplyBoat(), 0, 0, 0, { abs: -4.35, tip: 9, roll: 3, solid: false }));
  stage.spot(41, 48.8, 20, (s) => s.note('gullet_song', 0, 0, { y: 0.04 }));
  stage.spot(46.8, 40.9, 96, (s) => s.put(stoneHead(), 0, 0, 0, { abs: -7, tip: -12, roll: 9, scale: 1.24, solid: false }).light(-4, 3, 4, 0xffe8c8, 2.6, 10));
}

/** The people of tram number seven walked as far as the heart, and stayed for nineteen years to look after it */
function terminus(stage: Stage): void {
  stage.wall(17, 54.6, 9, (w) => {
    w.put(tramStop('Terminus'), -3.7, 1.5, 10).put(tramSeat(0), -2.2, 1.6, 4).put(tramSeat(2), 0.7, 1.5, -6).put(table(1.1, 0.8, 0.74), -0.8, 2.9, 8).put(tramSeat(3), -0.9, 4, 184).put(driversLamp(), -0.7, 2.9, 0, { y: 0.77, solid: false });
    w.put(coatStand(), 2, 1.3).put(umbrellaStand(), 2.8, 1.4).put(raisedBed(2, 0.9, 0.4, 'mixed', 4), 4.3, 1.7, -8).put(broom(1), 3.3, 0.8, 0, { tip: -8 }).put(broom(1), -4.7, 0.9, 0, { tip: -8 });
    w.light(0, 2.4, 2.4, 0xffd8a0, 3, 9).note('gullet_terminus', 0.9, 2.9, { y: 0.04 });
  });
  stage.wall(25.2, 36.4, 3, (w) => w.put(stepLadder(2.4), 0, 1.7, 4).put(darn(1.5, 1.2, 3), 0, 0.66, 0, { y: 2.6, solid: false }).put(darn(1, 1.4, 1), 1.5, 0.66, 0, { y: 1.6, solid: false }).light(0, 3, 2, 0xffd8a0, 2.4, 7));
  // Mended wherever it was sore, all the way to the front
  const sore: Array<[number, number, number, number, number]> = [[27, 40, 1.6, 1.2, 0], [27.6, 46.6, 1.2, 1.5, 4], [4, 47, 1.7, 1.3, 2], [9.8, 33.6, 1.3, 1.1, 6], [12, 52, 1, 1, 5], [20, 52, 1.1, 0.9, 7], [36, 36, 1.4, 1.1, 8], [48.6, 57.8, 1.2, 1.4, 9], [68, 46, 1.6, 1.3, 1], [60.6, 14, 1.4, 1.1, 3], [66, 16.6, 1.2, 1.2, 4], [45.4, 17, 1, 1.3, 2], [24.4, 22.6, 1.2, 1, 0], [30.4, 25.4, 1.4, 1.2, 6], [20, 10.8, 1.3, 1.6, 7]];
  for (const [c, r, w, h, i] of sore) stage.wall(c, r, 1.6, (s) => s.put(darn(w, h, i), 0, 0.62, 0, { y: 1.9 + (i % 3) * 0.4, roll: (i * 13) % 17 - 8, solid: false }));
}

/** Caught between the teeth, and never got further than the front */
function caught(stage: Stage): void {
  stage.spot(12, 10.4, 6, (s) => s.put(tongue(38, 12.5), 0, 0, 0, { solid: false }));
  stage.wall(4.4, 14.6, 3, (w) => w.put(rowingBoat(), 0, 1.7, 90, { y: 1.7, roll: 72 }).light(1.4, 2.2, 3.4, 0xffd8a8, 2.4, 8));
  stage.wall(16.2, 5.6, 5, (w) => w.put(luggagePile(3), -1, 1.7, 10).put(luggagePile(5), 1.2, 1.5, 200).put(tuba(), 2.7, 1.6, 30).put(gramophone(), -2.6, 1.8, -20).light(0, 2.2, 3, 0xffd8a8, 2.6, 8));
  stage.wall(14.6, 18.2, 2, (w) => w.put(luggagePile(2), 0, 1.4, 30));
}

/** The heart, and everything that goes in and out of it */
function heart(stage: Stage, body: Body): void {
  const [x, z] = sectorGridToWorld(stage.map, 15.6, 43);
  const y = Math.min(9.6, body.roof(x, z) - 7);
  /** Two beats and a rest while it is well; a flutter that never finishes while it is not */
  const beat = (t: number): number => {
    if (missionMood.done) {
      const p = (t * 0.92) % 1;
      return 0.075 * Math.exp(-Math.pow((p - 0.12) / 0.06, 2)) + 0.05 * Math.exp(-Math.pow((p - 0.36) / 0.07, 2));
    }
    const p = (t * 0.31) % 1;
    return 0.022 * Math.exp(-Math.pow((p - 0.2) / 0.03, 2)) + 0.014 * Math.exp(-Math.pow((p - 0.29) / 0.02, 2)) + 0.005 * Math.sin(t * 17) * (p < 0.4 ? 1 : 0);
  };
  stage.spotAt(x, z).actor(guestHeart(3.7), 0, 0, 20, (o, t) => void o.scale.setScalar(1 + beat(t)), { abs: y, over: true });
  stage.spotAt(x, z).actor(guestHeart(3.7, true), 0, 0, 20, (o, t) => {
    o.scale.setScalar(1.004 + beat(t));
    o.visible = missionMood.done;
  }, { abs: y, over: true });
  const s = stage.spotAt(x, z);
  s.light(0, 2, 0, 0xffc0a8, 2, 15).light(6, 6, 5, 0xffe0d0, 1.4, 9).light(-6, 6, 5, 0xffe0d0, 1.4, 9).light(0, 6, -7, 0xffe0d0, 1.4, 9);
  s.hum('pump', 0, 0, 1.3, 6);
}

const FLOOR: WallThing[] = [
  (w, _x, i) => w.put(gland(0.45 + (i % 3) * 0.2, i, i % 4 === 0), 0, 1.3, i * 40),
  (w, _x, i) => w.put(vessel(9.5, 0.34 + (i % 3) * 0.09, i), 0, 0.5),
  (w, _x, i) => w.put(gland(0.5, i + 3), -0.5, 1.2, i * 40).put(gland(0.34, i + 5, true), 0.5, 1.4),
  (w, _x, i) => w.put(slimePool(1.6, 1.1, i), 0, 1.5, i * 30, { solid: false }),
];

export const gullet: Dressing = {
  without: OFF_SHIP,
  decks: {
    hive: { name: 'flesh', colors: [0x7a3640, 0x32204a, 0xb87a70], wet: 0.5, grime: 0.2 },
    plaza: { name: 'flesh', colors: [0x8a4a4c, 0x3a2450, 0xc48c80], wet: 0.45, grime: 0.2, scale: 1.4 },
    sanctum: { name: 'flesh', colors: [0x642a3e, 0x2a1c48, 0x9c5a64], wet: 0.6, grime: 0.25 },
    bridge: { name: 'bone', colors: [0x94786c, 0x3a2430, 0x6a3a44], wet: 0.4, grime: 0.4 },
  },
  wall: { name: 'flesh', colors: [0x5a2430, 0x2a1a34, 0x9a645c] },
  ceiling: { name: 'flesh', colors: [0x5a2430, 0x2a1a34, 0x9a645c] },
  edges: { face: { name: 'flesh', colors: [0x6a2c38, 0x2a1a34, 0xa06a60] }, cap: 0x7c4048, nosing: 0xa07868, glow: 0.05 },
  pits: { rails: false, goo: { deep: 0x2a2008, bright: 0xc4a83c, glow: 0x5a4a14, flow: 0.3 } },
  dust: 0,
  *dress(stage) {
    const body = new Body(stage, {
      skin: M.flesh(0x9c4650, { rough: 0.22 }),
      bone: GUEST.bone,
      vein: GUEST.vein,
      tone: smoothTone([0.12, 0.08, 0.16], [0.95, 0.74, 0.76], [0.42, 0.3, 0.7]),
      wall: 6.4,
      rise: 6.6,
      lamps: 1.7,
      warm: 0xffb48c,
      reach: 10,
    });
    yield body.walls();
    yield body.ceiling();
    yield body.arches([[17, 9.8], [23, 8], [30, 6.8], [36, 9.4], [41, 14], [46, 14.4]], 8.4, 0.5);
    yield body.arches([[13.6, 24], [18, 26.6], [25, 24.6], [31, 20.4]], 8, 0.4);
    yield body.arches([[60, 23], [57.4, 28], [55, 32]], 7, 0.5);
    yield body.arches([[34, 42.6], [30, 41.7], [26.6, 41]], 6, 0.36);
    yield body.arches([[39, 54.4], [33, 57.4], [27, 56.4], [22, 53.8]], 7, 0.36);
    yield body.yokes();
    yield arrival(stage);
    yield teeth(stage);
    yield swallowed(stage);
    yield post(stage);
    yield kept(stage);
    yield terminus(stage);
    yield caught(stage);
    yield heart(stage, body);
    const [ux, uz] = sectorGridToWorld(stage.map, 21, 8.8);
    stage.spotAt(ux, uz).actor(uvula(3.4), 0, 0, 0, (o, t) => void o.rotation.set(Math.sin(t * 0.7) * 0.05, 0, Math.sin(t * 0.9 + 1) * 0.06), { abs: body.roof(ux, uz) + 0.3, over: true });
    // It breathes through these
    for (const [c, r] of [[10, 23], [15.6, 28.4], [22, 21.2], [28.6, 27.4], [33.6, 21.6], [35.4, 15.4]] as const) stage.wall(c, r, 4, (w) => w.put(gillFan(3.8, 3.6, c), 0, 0.3).hum('wind', 0, 1, 0.5));
    // Where the hive has made itself at home it is dry and amber
    for (const n of stage.map.mission!.stages.flatMap((s) => s.nests)) {
      stage.spot(n.at[0], n.at[1], n.at[0] * 40, (s) => {
        s.put(resinFloor(6.4, 5.6, Math.round(n.at[1])), 0, 0, 0, { solid: false });
        s.put(eggCluster(3, Math.round(n.at[0])), 3.6, 1.2, 0, { solid: false }).put(crawlerMoult(Math.round(n.at[0]) % 2), -3.4, 1.4, 60, { solid: false });
        // Low and to both sides: a lamp in the middle shines through the nest from within and bleaches its bark
        s.light(4.2, 1.2, 2.4, 0xffa658, 1.7, 8).light(-4.2, 1.2, -2.4, 0xffa658, 1.7, 8);
      });
    }
    for (const [c, r] of [[46, 34], [56, 57], [34, 50], [66, 43], [40, 55]] as const) stage.spot(c, r, c * 30).put(acidPuddle(2.4, 1.6, c), 0, 0, 0, { solid: false });
    // The lake gives a light of its own
    for (const [c, r] of [[42, 45], [46, 51], [56, 41], [59, 47], [50, 40]] as const) stage.spot(c, r).light(0, -1.6, 0, 0xd0b050, 2.4, 11).hum('drip', 0, 0, 0.8);
    stage.wall(24.4, 27.6, 3, (w) => w.put(bunting(4, 'Welcome aboard'), 0, 0.7, 0, { y: 3.4, solid: false }));
    yield alongWalls(stage, FLOOR, { every: [2, 4], z: 0, where: (b) => b.topY - b.baseY > 5 });
    for (const [c, r] of [[12, 11], [41, 14], [63, 15], [50, 34], [16, 52]] as const) stage.spot(c, r).hum('hive', 0, 0, 0.5, 4);
  },
};
