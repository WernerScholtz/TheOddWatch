import { sectorGridToWorld } from '../../game/sectors';
import { missionMood } from '../../game/missions/mood';
import { sparkingCables, tornHull } from '../props/damage';
import { container, trafficCone } from '../props/freight';
import { bunting, shuttleNose, tripodLamp } from '../props/freightDock';
import { GUEST, acidPuddle, chapelEnd, gillFan, gland, guestHeart, lighthouse, probe, tooth, tram, uvula, vessel } from '../props/guest';
import { crawlerMoult, eggCluster, resinFloor, slimePool } from '../props/hive';
import { mopAndBucket, wetFloorSign } from '../props/patch';
import { globeLamp, parkBench, pavementBoard, phoneBooth, postBox } from '../props/streetFurniture';
import { pew } from '../props/memorial';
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
  dress(stage) {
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
    body.walls();
    body.ceiling();
    body.arches([[17, 9.8], [23, 8], [30, 6.8], [36, 9.4], [41, 14], [46, 14.4]], 8.4, 0.5);
    body.arches([[13.6, 24], [18, 26.6], [25, 24.6], [31, 20.4]], 8, 0.4);
    body.arches([[60, 23], [57.4, 28], [55, 32]], 7, 0.5);
    body.arches([[34, 42.6], [30, 41.7], [26.6, 41]], 6, 0.36);
    body.arches([[39, 54.4], [33, 57.4], [27, 56.4], [22, 53.8]], 7, 0.36);
    body.yokes();
    arrival(stage);
    teeth(stage);
    swallowed(stage);
    heart(stage, body);
    const [ux, uz] = sectorGridToWorld(stage.map, 21, 8.8);
    stage.spotAt(ux, uz).actor(uvula(3.4), 0, 0, 0, (o, t) => void o.rotation.set(Math.sin(t * 0.7) * 0.05, 0, Math.sin(t * 0.9 + 1) * 0.06), { abs: body.roof(ux, uz) + 0.3, over: true });
    // It breathes through these
    for (const [c, r] of [[10, 23], [15.6, 28.4], [22, 21.2], [28.6, 27.4], [33.6, 21.6], [35.4, 15.4]] as const) stage.wall(c, r, 4, (w) => w.put(gillFan(3.8, 3.6, c), 0, 0.3).hum('wind', 0, 1, 0.5));
    // Where the hive has made itself at home it is dry and amber
    for (const n of stage.map.mission!.stages.flatMap((s) => s.nests)) {
      stage.spot(n.at[0], n.at[1], n.at[0] * 40, (s) => {
        s.put(resinFloor(6.4, 5.6, Math.round(n.at[1])), 0, 0, 0, { solid: false });
        s.put(eggCluster(3, Math.round(n.at[0])), 3.6, 1.2, 0, { solid: false }).put(crawlerMoult(Math.round(n.at[0]) % 2), -3.4, 1.4, 60, { solid: false });
        s.light(0, 2.6, 0, 0xff9a40, 4.5, 11);
      });
    }
    for (const [c, r] of [[46, 34], [56, 57], [34, 50], [66, 43], [40, 55]] as const) stage.spot(c, r, c * 30).put(acidPuddle(2.4, 1.6, c), 0, 0, 0, { solid: false });
    // The lake gives a light of its own
    for (const [c, r] of [[42, 45], [46, 51], [56, 41], [59, 47], [50, 40]] as const) stage.spot(c, r).light(0, -1.6, 0, 0xd0b050, 2.4, 11).hum('drip', 0, 0, 0.8);
    stage.wall(24.4, 27.6, 3, (w) => w.put(bunting(4, 'Welcome aboard'), 0, 0.7, 0, { y: 3.4, solid: false }));
    alongWalls(stage, FLOOR, { every: [2, 4], z: 0, where: (b) => b.topY - b.baseY > 5 });
    for (const [c, r] of [[12, 11], [41, 14], [63, 15], [50, 34], [16, 52]] as const) stage.spot(c, r).hum('hive', 0, 0, 0.5, 4);
  },
};
