import { missionMood } from '../../game/missions/mood';
import { ALCOVES, turnAt } from '../../game/missions/nursery';
import { mopAndBucket, wetFloorSign } from '../props/patch';
import { eggCluster, hangingPod, resinColumn, resinFloor, slimePool } from '../props/hive';
import { cradleNest, greatNest, nestInDrawer, nestInPram, nestInSuitcase, softPile } from '../props/hiveNests';
import { dice } from '../props/organic';
import { cradle as crib, cradleWall, homeAgain, mobile } from '../props/nursery';
import { bigCradle, bigSleeper, blockTower, combTower, honeyBar, lessonSlab, mobileHoop, mobileSun, nightJar, tallPost, tinTrain, washLine } from '../props/littleOnes';
import { sectorGridToWorld } from '../../game/sectors';
import { M } from '../stage/matter';
import { OFF_SHIP } from '../sectorArchitecture';
import { Body, smoothTone } from '../walls/flesh';
import type { Stage } from '../stage/stage';
import type { Dressing } from './dressing';

/**
 * The cradles: a warm shaft that smells of wax and milk. The walls are shelves of cradles from the floor to where one
 * cannot see any more; every one of them is lined with something that somebody aboard has been looking for. It should
 * make the player feel rude for having brought a gun.
 */

/** The walls are full, except where a mark or a nest needs the room */
function shelves(stage: Stage): void {
  let i = 0;
  stage.eachWall((b, w) => {
    i++;
    if (b.topY - b.baseY < 6 || b.w < 2.2 || i % 5 === 3) return;
    w.put(cradleWall(Math.round(b.w * 1.9) / 2, 3.6 + (i % 3) * 0.7, i % 7), 0, 0.34);
  }, 4.4);
}

/** Along the edge of the gallery, where it is quiet; and overhead, what they look at before they fall asleep */
function gallery(stage: Stage): void {
  const d = dice(5);
  for (let deg = 206; deg < 524; deg += 7.6) {
    if ([355, 406, 476, 384, 424, 464].some((q) => Math.abs(q - deg) < 6.5)) continue;
    const [c, r] = turnAt(deg, -2.25 + (d() - 0.5) * 0.24);
    const back = 90 - deg;
    const n = Math.floor(d() * 40);
    if (n % 8 === 0) stage.spot(c, r, back + 180).put([nestInPram(), nestInSuitcase(), nestInDrawer()][n % 3], 0, 0);
    else stage.spot(c, r, back + 180 + (d() - 0.5) * 40).put(crib(n % 9), 0, 0);
  }
  for (let deg = 214; deg < 520; deg += 21) {
    const [c, r] = turnAt(deg, (d() - 0.5) * 1.6);
    stage.spot(c, r, d() * 360).put(mobile(5.4 + d() * 1.6, Math.floor(deg) % 6), 0, 0, 0, { y: 11, solid: false });
  }
}

/** The alcoves that have no nest in them now have had one, and the good things are still there */
function alcoves(stage: Stage): void {
  for (const [i, [deg, out]] of ALCOVES.entries()) {
    const [c, r] = turnAt(deg, out + 1.7);
    stage.spot(c, r, 270 - deg).put(cradleNest(1.7, i + 1), 0, 0);
    const [c2, r2] = turnAt(deg + 5, out + 1.1);
    stage.spot(c2, r2, i * 70).put(softPile(i + 1, 4 + (i % 3)), 0, 0, 0, { scale: 0.62 });
  }
}

/** Tiles from the middle of the shaft: over the honey, between the gallery and her hall */
const over = (deg: number, r: number): [number, number] => [30.5 + Math.cos((deg * Math.PI) / 180) * r, 30.5 + Math.sin((deg * Math.PI) / 180) * r];
/** Towers of cradles in the honey: degrees, distance, thickness */
const TOWERS: Array<[number, number, number]> = [[213, 14.4, 2.3], [243, 16, 1.7], [263, 13, 2], [306, 13.6, 2.3], [333, 12.8, 1.7]];

/** What fills the shaft: towers of cradles, the washing of ten thousand between them, and a night light for whoever asked */
function shaft(stage: Stage, body: Body): void {
  const at = (c: number, r: number): [number, number] => sectorGridToWorld(stage.map, c, r);
  const roof = (c: number, r: number): number => body.roof(...at(c, r));
  for (const [i, [deg, d, wide]] of TOWERS.entries()) {
    const [c, r] = over(deg, d);
    stage.spot(c, r, deg * 3).put(combTower(Math.round(roof(c, r) + 4.4), wide, i + 1), 0, 0, 0, { abs: -3 });
  }
  // In the moat between the wall and the lower turns, where only the honey was
  for (const [i, [c, r, wide]] of ([[12.9, 37.4, 1.3], [17.6, 45.2, 1.5], [24.6, 49.7, 1.2], [29.8, 50.7, 1], [41.6, 47.9, 1.2]] as const).entries()) stage.spot(c, r, i * 71).put(combTower(Math.round(roof(c, r) + 4.4), wide, i + 11), 0, 0, 0, { abs: -3 });
  const line = (a: [number, number], y0: number, b: [number, number], y1: number, seed: number): void => {
    const [[x0, z0], [x1, z1]] = [at(...a), at(...b)];
    stage.spot(...a, (Math.atan2(z0 - z1, x1 - x0) * 180) / Math.PI).put(washLine(Math.round(Math.hypot(x1 - x0, z1 - z0) * 10) / 10, y1 - y0, seed), 0, 0, 0, { abs: y0, solid: false, over: true });
  };
  const top = TOWERS.map(([deg, d]) => over(deg, d));
  line(top[0], 17.4, top[1], 18.2, 1);
  line(top[0], 14.4, top[2], 13.8, 2);
  line(top[1], 16.8, turnAt(268, 2.4), 18.2, 3);
  line(top[2], 17, top[3], 16.2, 4);
  line(top[3], 13, top[4], 12.6, 5);
  line(top[3], 17, turnAt(312, 2.4), 16.4, 6);
  line(top[4], 14.6, turnAt(343, 2.4), 15.2, 7);
  line(turnAt(206, 2.2), 19.6, top[0], 18.8, 8);
  line(turnAt(400, 2), 16.6, turnAt(452, -2.2), 16, 9);
  line(turnAt(420, -2.4), 16.8, turnAt(474, 1.6), 16, 10);
  line(turnAt(505, -2), 10.6, turnAt(484, 2.4), 11.4, 11);
  const d = dice(77);
  for (let i = 0; i < 84; i++) {
    const deg = 200 + d() * 326;
    const [c, r] = i % 3 ? turnAt(deg, -2.6 - d() * (deg < 370 ? 6 : 2)) : turnAt(deg, (d() - 0.5) * 3.4);
    if (top.some(([a, b]) => Math.hypot(a - c, b - r) < 1.5)) continue;
    const y = roof(c, r) + 0.3;
    const deck = deg < 270 ? 9.6 : deg < 366 ? 7.2 : deg < 485 ? 4.8 : 2.4;
    const drop = Math.max(1, y - deck - 5.4 - d() * 6);
    stage.spot(c, r, d() * 360).put(nightJar(Math.round(drop * 2) / 2, i), 0, 0, 0, { abs: y, solid: false, over: true });
  }
  // Somebody who has not stopped growing, and is rocked all the same
  const [bc, br] = over(284, 14.9);
  stage.spot(bc, br, 20, (s) => {
    s.put(combTower(8.6, 1.9, 9), 0, 0, 0, { abs: -3 });
    const rock = (t: number): number => 0.1 * Math.sin(t * 0.9);
    s.actor(bigCradle(), 0, 0, 0, (o, t) => void o.rotation.set(rock(t), 0, 0), { abs: 5.7 });
    s.actor(bigSleeper(), 0, 0, 0, (o, t) => { o.rotation.set(rock(t), 0, 0); o.scale.y = 1 + 0.02 * Math.sin(t * 1.1); }, { abs: 5.7 });
    s.light(0, 8, 3, 0xffd8a0, 3, 10);
  });
  // Over her, and over the one place that is empty
  const [mx, mr] = [30.5, 30.5];
  const y = roof(mx, mr) + 0.2;
  stage.spot(mx, mr).actor(mobileHoop(), 0, 0, 0, (o, t) => void o.rotation.set(0.02 * Math.sin(t * 0.3), t * 0.05, 0.02 * Math.sin(t * 0.23)), { abs: y, over: true });
  stage.spot(mx, mr).actor(mobileSun(), 0, 0, 0, (o, t) => void o.rotation.set(0, -t * 0.09, 0), { abs: y, over: true });
}

/** Lessons, supper and toys along the outer wall of the gallery */
function school(stage: Stage): void {
  const wall = (deg: number, out: number, put: (s: ReturnType<Stage['spot']>) => void): void => void put(stage.spot(...turnAt(deg, out), 270 - deg));
  wall(219, 1.8, (s) => s.put(lessonSlab(0), 0, 0).note('cradle_teeth', 1.4, 1.4, { y: 0.04 }));
  wall(303, 1.8, (s) => s.put(lessonSlab(1), 0, 0));
  wall(347, 1.8, (s) => s.put(lessonSlab(2), 0, 0));
  wall(513, 1.7, (s) => s.put(lessonSlab(3), 0, 0).note('cradle_heart', 1.4, 1.4, { y: 0.04 }));
  wall(253, 1.8, (s) => s.put(tallPost(), 0, 0));
  wall(340.6, 1.9, (s) => s.put(honeyBar(), 0, 0));
  wall(414, 1.7, (s) => s.put(honeyBar(), 0, 0));
  wall(247, 1.5, (s) => s.put(blockTower(1), 0, 0));
  wall(405, 1.9, (s) => s.put(blockTower(4), 0, 0));
  for (const [deg, out, k] of [[208, 0.9, 1], [298, -1, 2], [434, 1, 3], [505, -0.6, 4]]) wall(deg, out, (s) => s.put(tinTrain(k), 0, 0, 0, { solid: false }));
}

/** Her hall. There is a place in front of her that has been kept free, with one cradle in it, and that one is empty. */
function hall(stage: Stage): void {
  const c = (stage.map.cols - 1) / 2 + 0.5;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    // The way in stays open
    if (Math.abs(((a * 180) / Math.PI - 171 + 540) % 360 - 180) < 30) continue;
    stage.spot(c + Math.cos(a) * 9, c + Math.sin(a) * 8.4, 90 - (a * 180) / Math.PI + 180).put(crib(i % 9), 0, 0);
  }
  stage.spot(c - 4.4, c + 5.4, 130).put(greatNest(3, 4), 0, 0);
  stage.spot(c + 0.6, c - 7.4, 0).put(greatNest(2.7, 6), 0, 0);
  for (const [dx, dy] of [[-6.6, -4.6], [7.4, 0.6], [2.4, 7.2]]) stage.spot(c + dx, c + dy, dx * 30).put(resinColumn(19, 0.7, Math.round(dx + 9)), 0, 0);
  for (const [dx, dy, s] of [[-3, -5.6, 2.2], [4, 4.6, 2.8], [-5.8, 1.8, 1.8]]) stage.spot(c + dx, c + dy).put(slimePool(s, s * 0.8, 3), 0, 0, 0, { solid: false });
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    stage.spot(c + Math.cos(a) * (3 + (i % 5) * 1.5), c + Math.sin(a) * (3 + (i % 4) * 1.5)).put(hangingPod(5 + (i % 4) * 1.8, 0.6 + (i % 3) * 0.18, i % 2 ? 0xff9a70 : 0xffb858, i), 0, 0, 0, { abs: 25 - (i % 3), solid: false });
  }
  // High over her crown: lower down it burned her head away. What is left of the light comes from the sides
  stage.spot(c, c).light(0, 21, 0, 0xffb080, 4.5, 30).light(-13, 5, 7, 0xff9a80, 4, 16).light(13, 5, -7, 0xff9a80, 4, 16);
}

export const cradle: Dressing = {
  without: OFF_SHIP,
  decks: {
    hive: { name: 'flesh', colors: [0x9a6446, 0x4e2c30, 0xd0a078], wet: 0.25, grime: 0.15 },
    plaza: { name: 'flesh', colors: [0xa87050, 0x5a3234, 0xd8ac84], wet: 0.25, grime: 0.15, scale: 1.3 },
    sanctum: { name: 'flesh', colors: [0x965a50, 0x4a2434, 0xd09a88], wet: 0.35, grime: 0.15, scale: 1.7 },
    bridge: { name: 'bone', colors: [0xb8946c, 0x5a3a2c, 0x8a6048], wet: 0.2, grime: 0.3 },
  },
  wall: { name: 'flesh', colors: [0x7a4838, 0x3c2028, 0xb8805c] },
  ceiling: { name: 'flesh', colors: [0x7a4838, 0x3c2028, 0xb8805c] },
  edges: { face: { name: 'flesh', colors: [0x8a5440, 0x40222a, 0xc08c64] }, cap: 0x9a6a48, nosing: 0xc8a070, glow: 0.06 },
  pits: { rails: false, goo: { deep: 0x8a4208, bright: 0xf0a030, glow: 0x9a5210, flow: 0.07 } },
  dust: 0,
  *dress(stage) {
    const body = new Body(stage, {
      skin: M.flesh(0xb0744e, { rough: 0.32 }),
      bone: M.stone(0xc8a880, { rough: 0.5, wear: 0.2 }),
      vein: 0xffb050,
      tone: smoothTone([0.2, 0.1, 0.1], [1, 0.84, 0.72], [0.66, 0.34, 0.36]),
      wall: 6.6,
      rise: 15,
      reach: 26,
      ring: 3.4,
      veins: 0.7,
      lamps: 1.6,
      warm: 0xffb880,
      drips: 0.8,
    });
    yield body.walls();
    yield body.ceiling();
    yield body.yokes();
    yield shelves(stage);
    yield gallery(stage);
    yield alcoves(stage);
    yield hall(stage);
    yield shaft(stage, body);
    yield school(stage);
    const [sc, sr] = turnAt(190);
    stage.spot(sc - 1, sr + 2.2, 40, (s) => s.put(wetFloorSign(0), 0, 0).put(mopAndBucket(0), 1.2, 0.3, 30).note('cradle_crane', 2.3, 0.6, { y: 0.04 }));
    stage.spot(...turnAt(239, 1.4), 60, (s) => s.note('cradle_blanket', 0, 0, { y: 0.04 }));
    stage.spot(...turnAt(317, 1.9), 20, (s) => s.note('cradle_wall', 0, 0, { y: 0.04 }));
    stage.spot(...turnAt(406, -1.7), 200, (s) => s.put(nestInPram(), 0, 0).note('cradle_tally', 1.1, 0.3, { y: 0.04 }));
    for (const n of stage.map.mission!.stages.flatMap((s) => s.nests)) {
      stage.spot(n.at[0], n.at[1], n.at[0] * 40, (s) => {
        s.put(resinFloor(5.4, 4.8, Math.round(n.at[1])), 0, 0, 0, { solid: false }).put(eggCluster(3, Math.round(n.at[0])), 2.8, 1.2, 0, { solid: false });
        // Low and to both sides: a lamp in the middle shines through the nest from within and bleaches its bark
        s.light(4.2, 1.2, 2.4, 0xffa658, 1.7, 8).light(-4.2, 1.2, -2.4, 0xffa658, 1.7, 8);
      });
    }
    // The honey lights the shaft from below
    for (let deg = 200; deg < 520; deg += 24) stage.spot(...turnAt(deg, -4)).light(0, 0.4, 0, 0xffa838, 4, 13);
    for (let deg = 212; deg < 520; deg += 44) stage.spot(...turnAt(deg)).hum('hive', 0, 0, 0.4, 4);
    // Somebody has come home
    const [bc, br] = stage.map.mission!.crib!;
    stage.spot(bc, br, 100).actor(homeAgain(), 0, 0, 0, (o) => void (o.visible = missionMood.done), { y: 0.62 });
    stage.spot(bc, br, 100).put(crib(3), 0, 0, 0, { solid: false });
  },
};
