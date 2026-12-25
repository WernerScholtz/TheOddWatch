import { checkIn, earthStone, flapBoard, lockLeaf } from '../props/boarding';
import { observationBench, plaque, ropeBarrier, suitLocker, wallFlag } from '../props/commandFittings';
import { brokenFurniture, buckledDoor, fallenGirder, rubbleHeap, scorchMark, shellCasings, sparkingCables, tornHull } from '../props/damage';
import { LIVERY, cableDrum, carton, container, containerStack, gasRack, loadedPallet, luggagePile, palletStack, suitcase, trafficCone, woodenCrate } from '../props/freight';
import { conveyor, platformScale } from '../props/freightCranes';
import { bunting, clockingIn, firePoint, noticeBoard, tripodLamp } from '../props/freightDock';
import { forklift, handTruck, luggageBarrow } from '../props/freightVehicles';
import { pottedPlant } from '../props/gardenGrowing';
import { crawlerMoult, eggCluster, resinFloor, slimePool } from '../props/hive';
import { armchair, floorLamp, rug, sideTable } from '../props/home';
import { deconShower } from '../props/medicalLab';
import { companyCamera, companyChair, companyDesk, companyLamp, metalDesk, officeFiling } from '../props/office';
import { label, retiredMops } from '../props/patch';
import { almostRightRepair, bootGroove, chargingNook, halfBuiltFriend, lostSocksBox, plasticPlantCare, tallyWall } from '../props/patchNook';
import { blueKnitting, craneItems, crewMug, paperRocket, pimDrawing } from '../props/people';
import { scrapAnimal } from '../props/scrapAnimals';
import { turnstiles } from '../props/shops';
import { litterBin, platformBench, wallPhone } from '../props/streetFurniture';
import { waterPuddle } from '../props/markingsWear';
import type { Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { M } from '../stage/matter';
import { burrowGrowth } from '../walls/burrow';
import { ductCeiling, highBay, resinCeiling, speakerCluster, trussCeiling } from '../walls/ceilings';
import { type FreightLook, freightWalls } from '../walls/freight';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, cradle, homely, patchWasHere, upstairs, upstairsWindows } from './scenes';

/**
 * Cargo Airlock: the front door of the ship. Forty thousand people came in here in seven days, put a hand on the last
 * stone of home and went to bed. The board over the hall still says that everything is on time. Then somebody
 * knocked, from the outside, and the door came in.
 */

type XY = [number, number];
const HALL: XY = [37, 27];
const RAD = Math.PI / 180;
/** Tiles from the middle of the sunken hall and an angle as on the plan: 0 east, 90 south */
const at = (r: number, deg: number): XY => [HALL[0] + Math.cos(deg * RAD) * r, HALL[1] + Math.sin(deg * RAD) * r];

const ROOMS: RoomWish[] = [
  { id: 'cupboard', at: [54.2, 20.8], w: 4.6, h: 2.6, sill: 0.1, floor: 0, depth: 4, roomW: 6.4, roomH: 3 },
  { id: 'suits', at: [54.2, 32.2], w: 4.6, h: 2.6, depth: 3.8, roomW: 6.4, roomH: 3 },
  { id: 'cloak', at: at(10.6, 222), w: 5, h: 2.6, sill: 0.9, floor: 0, depth: 4, roomW: 6.6, roomH: 3 },
  { id: 'nurse', at: at(10.6, 318), w: 4.4, h: 2.6, sill: 0.4, floor: 0, depth: 4, roomW: 6, roomH: 3 },
  { id: 'grey', at: at(10.6, 142), w: 3.6, h: 2.6, depth: 4.2, roomW: 5.2, roomH: 3 },
];
const UP: RoomWish[] = [upstairs('u3', 68.8, 24, 2.4), upstairs('u5', 68.4, 30.4, 2)];

function rooms(stage: Stage): void {
  // The first thing one should notice: a robot lives here, and he has made it nice
  stage.room('cupboard', (r) => {
    const w = homely(r, { wall: 0x8a6a34, floor: M.wood(0x5e4226), frame: 0xa8501f, lamp: 0xffc070, power: 3.2, proud: 0.34 });
    r.put(chargingNook(), -1.7, -3.4).put(halfBuiltFriend(), 1.5, -3.2).put(rug(2.4, 1.5, 'kilim'), 0, -1.6, 0, { solid: false }).put(retiredMops(6), -2.9, -1.7, 90).put(lostSocksBox(), 2.7, -1.4, -30).put(plasticPlantCare(), -0.9, -0.9);
    w.right(tallyWall(), 1.9, 1.5);
    r.light(-1.6, 1.7, -2.4, 0xffd080, 1.4, 4);
  });
  stage.room('suits', (r) => {
    const w = homely(r, { wall: 0x5a6a70, floor: M.steel(0x4a5254, { wear: 0.6 }), frame: 0x2c4258, lamp: 0xffe0b8, power: 2.6, proud: 0.34 });
    r.put(suitLocker(5), -1, -3.4).put(observationBench(2), 0.2, -1.6, 180).put(suitLocker(2), 2.3, -3.4);
    w.left(plaque(['Check your seals', 'Then check a friend'], 0.8), 1.8, 1.7);
  });
  // Left luggage: what was over the limit and came anyway
  stage.room('cloak', (r) => {
    const w = homely(r, { wall: 0x7a6844, floor: M.wood(0x4a3420), frame: 0x2c4258, lamp: 0xffc890, power: 2.8, proud: 0.34 });
    for (const [i, x] of [-2.6, -1.5, -0.3, 0.9, 2.1].entries()) r.put(luggagePile(i + 2), x, -3.4, i * 9 - 18);
    r.put(suitcase('trunk', 0x5a3a24, 2), -1.8, -2, 12).put(suitcase('leather', 0x8a3a30, 4), 1.7, -2.1, -8).put(crewMug('Ilse'), 0.4, -0.2, 30, { y: 0.92, solid: false });
    w.back(noticeBoard(2, 1.5), 0, 2);
  });
  stage.room('nurse', (r) => {
    const w = homely(r, { wall: 0x7c8c84, floor: M.ceramic(0x8a8c80), frame: 0x2c4258, lamp: 0xfff0d8, power: 2.6, proud: 0.34 });
    r.put(metalDesk(0x8a948a), -0.8, -2, 180).put(officeFiling(1), 2.3, -3.4).put(armchair(0x3a5a6a), 1.4, -2.3, -30).put(blueKnitting('scarf'), 1.4, -2.2, 10, { y: 0.5, solid: false }).put(pottedPlant('fern', 0.2, 0x7a4a2c, 1), -2.3, -3.4);
    w.back(plaque(['Any allergies?', 'Space does not count'], 0.8), -0.4, 1.8);
  });
  // One desk, one chair, one passenger
  stage.room('grey', (r) => {
    r.shell({ wall: M.paint(0x8a8e8e, { metal: 0 }), floor: M.paint(0x6a6e6e, { metal: 0 }), ceiling: M.paint(0x9a9e9e, { metal: 0 }), frame: M.paint(0x7a7e7e, { wear: 0.2 }), proud: 0.34 });
    r.light(0, 2.7, -2, 0xe4eef4, 2, 6);
    r.put(companyDesk(), 0, -2.6).put(companyChair(), 0, -3.4).put(companyLamp(), 0.6, -2.6, 0, { y: 0.76, solid: false }).put(craneItems('suits'), -1.6, -3.7).put(companyCamera(), 1.9, -3.9, -20, { y: 2.3, solid: false });
  });
}

/** The sunken hall: the board, two belts of luggage, and the queue that is not there any more */
function hall(stage: Stage): void {
  const mid = stage.spot(...HALL, 0);
  mid.put(flapBoard(10.2), 0, 0, 0, { abs: 5.4, over: true });
  mid.put(paperRocket(0xb06a4a), 4, 6.2, 130, { abs: 10.45, solid: false, over: true });
  mid.light(0, 1, 0, 0x7fb4e0, 3, 14);
  // Luggage on both belts, still going round if anybody asks
  let n = 0;
  for (const [a, b] of [[204, 281], [39, 116]] as const) {
    arc(mid, 17.9, a, b, 26, (s, i) => {
      n++;
      if (i % 9 === 5) return;
      s.put(suitcase((['leather', 'shell', 'duffel', 'vanity', 'trunk'] as const)[(n * 3) % 5], [0x5a3a24, 0x3a5a6a, 0x8a3a30, 0x4a5a3a, 0x8a7a5a, 0x6a4a5a][n % 6], n % 6), 0, ((n * 7) % 5) * 0.22 - 0.44, 90 + ((n * 37) % 50) - 25, { abs: -0.8, solid: false });
    });
    arc(mid, 17.9, a + 20, b - 20, 2, (s) => s.light(0, 3.2, 0, 0xffc890, 2.4, 9));
  }
  mid.put(scrapAnimal('giraffe'), Math.cos(262 * RAD) * 17.9, Math.sin(262 * RAD) * 17.9, 200, { abs: -0.8, scale: 1.5, solid: false });

  // Four desks for four quarters of the alphabet, and one that is grey
  for (const [d, words] of [[208, 'Cabins A to F'], [236, 'Cabins G to M'], [304, 'Cabins N to S'], [331, 'Cabins T to Z']] as const) {
    stage.wall(...at(10.6, d), 2.4, (w) => w.put(checkIn(words), 0, 1.3).put(suitcase('leather', 0x5a3a24, 1), 1.3, 0.8, 10));
  }
  stage.wall(...at(10.6, 210), 1.4, (w) => w.note('airlock_desk', 0, 0.38, { wall: true, y: 1.6 }));
  stage.wall(...at(10.6, 152), 2, (w) => w.put(ropeBarrier(1.6), 0, 1.2).note('airlock_grey', 0.9, 0.38, { wall: true, y: 1.6 }));
  stage.wall(...at(10.6, 124), 2.6, (w) => w.put(platformScale(), 0, 1).put(luggageBarrow(), 1.7, 1.1, 80));
  stage.wall(...at(10.6, 20), 2.4, (w) => w.put(wallPhone(), -0.6, 0.36, 0, { y: 1.35, solid: false }).put(litterBin(1), 0.5, 0.7));
  stage.wall(...at(10.6, 340), 2.4, (w) => w.put(platformBench(3), 0, 0.8));
  for (const [c, r, w] of [[33, 31.4, 3], [42.6, 24.4, 2.4], [30.4, 24, 2]] as const) stage.spot(c, r, c * 20).put(waterPuddle(w), 0, 0, 0, { solid: false });
  // Where the queue came in from the quay
  for (const row of [24.5, 28.5]) stage.spot(18.6, row, 90).put(turnstiles(3), 0, 0);
}

/** Before the grand stair: the stone, and the best seat in the house */
function terrace(stage: Stage): void {
  stage.spot(57, 30.4, -70, (s) => {
    s.put(earthStone(), 0, 0).light(0, 3.4, 1.4, 0xffe4b8, 2.6, 6).light(0, 2.2, -1, 0x9ac0e0, 1, 5);
    s.note('airlock_stone', 1.3, 1.7, { y: 0.03 });
  });
  stage.wall(55.6, 19.4, 1.4, (w) => w.note('airlock_today', 0, 0.38, { wall: true, y: 1.6 }));
  stage.wall(68.6, 21.4, 3, (w) => w.put(wallFlag('ensign'), -0.2, 0.36, 0, { y: 2.2, solid: false }).put(observationBench(2), 0, 0.8));
  stage.wall(68.6, 31.6, 3, (w) => w.put(wallFlag('watch'), 0, 0.36, 0, { y: 2.2, solid: false }).put(sideTable(0x4a2f1c), -1.2, 0.7).put(pottedPlant('monstera', 0.26, 0x8a5636, 2), 0.8, 0.8));
  stage.wall(63.6, 35.6, 2, (w) => patchWasHere(w, -0.4, 1.1, 0, 'PLEASE WIPE YOUR FEET. ALL OF THEM.'));
  stage.wall(65.8, 18.8, 2, (w) => w.put(almostRightRepair(0), -0.4, 0.8, 15).put(pimDrawing(3), 0.7, 0.36, 0, { y: 1.3, solid: false }));
}

/** The long balcony under the windows, where people waited for their number, and one still does */
function gallery(stage: Stage): void {
  for (const [c, r] of [[31, 6.4], [35.6, 6.8], [42, 6.6], [49.6, 6.6]] as const) stage.wall(c, r, 5, (w) => {
    w.put(platformBench(4), -0.4, 0.9).put(c > 40 ? suitcase('shell', 0x3a5a6a, 3) : sideTable(0x4a2f1c), 1.6, 0.8).light(0, 2.6, 1.8, 0xffcf98, 1.4, 6);
  });
  stage.wall(38.8, 7, 2, (w) => w.put(bootGroove(), 0, 1).put(label('THE DOT ON THE LEFT WAS HOME', 0.5, 1), 0, 0.36, 0, { y: 1.1, solid: false }).note('airlock_window', 0.9, 1.1, { y: 0.03 }));
  stage.wall(33, 12.2, 3, (w) => w.put(floorLamp(0xb08a4a), -1.2, 0.7).put(armchair(0x7a3a2c, true), 0, 0.9, 10).put(armchair(0x3a5a4e), 1.4, 0.9, -16));
  stage.wall(44, 11.2, 3, (w) => w.put(clockingIn(), 0, 0.36, 0, { y: 1.45, solid: false }).put(luggagePile(7), 1.5, 0.8));
  stage.wall(52, 13.2, 2.4, (w) => w.put(firePoint(), 0, 0.5));
  stage.wall(57, 8.8, 3, (w) => w.put(luggageBarrow(), 0, 1.1, 84));
}

/** Two locks and the quay between them: the way in, for everybody */
function quay(stage: Stage): void {
  // The leaf of the main lock lies where it landed, against the pier in the middle of the quay
  stage.spot(11.35, 26.5, 90, (s) => {
    s.put(lockLeaf(3.4), 0, 0.2, 0, { y: 3.25, tip: -13, roll: -9 });
    s.put(rubbleHeap(2, 3), -2.6, 0.7, 20).put(fallenGirder(2.4), 3.6, 0.6, 70).put(scorchMark(4), 0.6, 2.4, 0, { solid: false });
    s.light(0, 3.4, 4, 0xffb070, 3.4, 10).light(-3, 5, 3, 0x86b8e8, 1.8, 9);
  });
  stage.spot(8.6, 26.5, 0, (s) => s.put(containerStack(6, 1, 5), 0, -3.4, 82, { abs: 5 }).put(container(6, LIVERY.halcyon, 'open', 3, true), 0.4, 6, 78, { abs: 5 }).put(cableDrum(0.75, 0.7, 0x7a3a24), 0.3, 1.2, 40, { abs: 5 }));
  stage.wall(16.6, 21.6, 4, (w) => w.put(deconShower(), -1, 1).put(deconShower(), 1, 1).put(tornHull(1.6), 2.6, 0.4, 0, { y: 1.6, solid: false }));
  stage.wall(16.4, 32, 4, (w) => w.put(suitLocker(4), 0, 0.6).put(brokenFurniture(2), 2.4, 1, 20));
  stage.wall(18.6, 11.4, 3, (w) => w.put(container(6, LIVERY.meridian, 'ajar', 4), 0, 1.7, 2));
  stage.wall(18, 6.2, 3, (w) => w.put(conveyor(3, 'belt'), 0, 0.9).put(carton(0.6, 0.44, 0.46, 2), 0.4, 0.9, 10, { y: 0.78, solid: false }).put(bunting(4, 'Welcome aboard'), 0, 0.5, 0, { y: 3.6, solid: false }));
  stage.wall(4.6, 19.4, 2, (w) => w.put(buckledDoor(1.6), 0, 0.4, 0, { solid: false }));
  stage.wall(12.6, 8.4, 2, (w) => w.put(sparkingCables(3), 0, 0.4, 0, { y: 4, solid: false }).put(rubbleHeap(1.6, 1), 0, 1.1));
  stage.wall(12.8, 45, 2, (w) => w.put(gasRack(4), 0, 0.4).put(trafficCone(2), 1.2, 0.8));

  cradle(stage, 5.6, 8, { size: 1.9, seed: 3 });
  cradle(stage, 13.2, 36.4, { size: 1.5, seed: 11 });
  stage.wall(10.4, 45.8, 2, (w) => w.put(eggCluster(4, 1), 0, 1).put(crawlerMoult(0), 1.4, 1.2, 30));
  for (const [c, r, k] of [[8.6, 16.4, 1], [9.4, 36.8, 2]] as const) stage.spot(c, r, k * 50, (s) => s.put(slimePool(1.6, 1.2, k), 0, 0, 0, { solid: false }).put(resinFloor(2.4, 1.8, k + 3), 1.4, 0.6, 0, { solid: false }));
  stage.spot(20.6, 25.4, 0).put(shellCasings(1), 0, 0, 0, { solid: false });
}

/** Loading balcony and the service tunnel: how the ship ate */
function freight(stage: Stage): void {
  stage.wall(56.6, 44.6, 7, (w) => w.put(containerStack(6, 2, 7), 0, 1.6).put(palletStack(6, 1), 4.2, 1));
  stage.wall(51.6, 44, 3, (w) => w.put(loadedPallet('tins', 2, true), -0.8, 1).put(loadedPallet('sacks', 3), 0.8, 1));
  stage.wall(62.4, 40.6, 3.4, (w) => w.put(forklift(0xa8501f, '9', 0.14), 0, 1.2, 84).light(0, 3, 2, 0xffc080, 1.6, 6));
  stage.wall(55.6, 38.4, 3, (w) => w.put(woodenCrate(0.9, 0.8, 0.8, 'Accordions'), -0.5, 0.8).put(woodenCrate(0.9, 0.8, 0.8, 'Medical'), 0.6, 0.8, 8).put(woodenCrate(0.8, 0.7, 0.7, 'Not accordions'), 0, 0.8, -6, { y: 0.8, solid: false }));
  stage.wall(24, 47.4, 3, (w) => w.put(handTruck(0x8a3a28), 0, 0.7, 12).put(loadedPallet('drums', 1), 1.3, 1).light(0, 3, 1.6, 0xffb868, 1.8, 7));
  stage.wall(32.6, 40.4, 3, (w) => w.put(tripodLamp(true), 0, 0.8, 20).light(0, 2.4, 1.6, 0xffd8a0, 1.8, 7));
}

function lamps(stage: Stage): void {
  for (const [i, [c, r]] of [[8, 9.6], [8, 43.4], [12.6, 21], [12.6, 32], [18.6, 26.5], [18.6, 8.6], [30, 20.6], [30, 33], [44.4, 33.4], [44.8, 22], [32.6, 9], [41, 9], [50, 9.2], [57.4, 14.4], [57, 24], [64.6, 21], [64.6, 32], [59.4, 38.6], [52.6, 42.2]].entries()) {
    const s = stage.spot(c, r, c * 30);
    const cold = i % 4 === 2;
    const glow = cold ? 0xb8dcff : 0xffc888;
    s.put(highBay(2.8, i === 6 ? 'dead' : 'lit', 0x9a937e, glow), 0, 0, 0, { abs: 14.8, solid: false, over: true });
    s.light(0, 6.6, 0, cold ? 0x8cbcec : glow, i === 6 ? 0.6 : 3, 13);
  }
  stage.spot(29.6, 14.6, 0).put(speakerCluster(), 0, 0, 0, { abs: 14, solid: false, over: true });
}

const THINGS: WallThing[] = [
  (w, _x, i) => w.put(platformBench(3), 0, 0.7).put(i % 2 ? suitcase('vanity', 0x8a3a30, i % 6) : litterBin(0), 1.1, 0.7),
  (w, _x, i) => w.put(luggagePile(i + 3), 0, 0.8, (i % 5) * 8),
  (w, _x, i) => w.put(loadedPallet((['cartons', 'sacks', 'crates', 'tins'] as const)[i % 4], i, i % 3 === 0), 0, 0.85, (i % 5) * 4 - 8),
  (w, _x, i) => w.put(suitLocker(2), 0, 0.5).put(trafficCone(i % 3), 1, 0.7),
  (w, _x, i) => w.put(ropeBarrier(1.4), 0, 0.8).put(suitcase('shell', [0x3a5a6a, 0x6a4a5a][i % 2], i % 6), 0.1, 0.45),
  (w, _x, i) => w.put(gasRack(3, i), 0, 0.4),
  (w, _x, i) => w.put(pottedPlant((['fern', 'monstera', 'spider'] as const)[i % 3], 0.24, [0x7a4a2c, 0x2c4258][i % 2], i % 4), 0, 0.6),
  (w, _x, i) => w.put(handTruck([0x8a3a28, 0x2c4258][i % 2]), 0, 0.5, 10).put(carton(0.5, 0.4, 0.4, i % 6), 0.6, 0.6, 12),
  (w, _x, i) => w.put(woodenCrate(0.9, 0.8, 0.8, ['Teapots', 'Seeds', 'Socks', 'Spare spoons'][i % 4]), 0, 0.75, (i % 5) * 5 - 10),
  (w, _x, i) => w.put(palletStack(3 + (i % 5), i), 0, 0.8),
];

/** The colours on the posters: ivory hull, orange locks, navy doors */
const LOOKS: FreightLook[] = [
  { paint: 0x9a937e, old: 0x5a6468, upper: 0x6a6a60, frame: 0x26364a, accent: 0xb0561f },
  { paint: 0x33506a, old: 0x9a937e, upper: 0x6a6a60, frame: 0x26323e, accent: 0xb0561f },
  { paint: 0x9a937e, old: 0x33506a, upper: 0x646660, frame: 0x26364a, accent: 0xb0561f },
  { paint: 0x9a4f24, old: 0x9a937e, upper: 0x6a6a60, frame: 0x26323e, accent: 0xc08a2c },
];

export const airlock: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'plate', colors: [0x4c5860] },
    plaza: { name: 'hex', colors: [0x8a8470, 0x3a4c5a, 0x9a5a30] },
    bridge: { name: 'studs', colors: [0x2c3a46] },
    sanctum: { name: 'terrazzo', colors: [0x7c7868, 0xb0a88e, 0x33485a, 0x9a5a30, 0xa8823c] },
  },
  edges: { face: { name: 'rivets', colors: [0x3a4c5c] }, cap: 0x9a937e, nosing: 0xc0682c, glow: 0.35 },
  rooms: [...ROOMS, ...UP],
  dust: 0.3,
  mood: {
    hemiSky: 0xa8bcc8, hemiGround: 0x443c30, hemi: 0.76,
    keyColor: 0xd8e4ec, key: 0.85, rimColor: 0x78acd8, rim: 0.6,
    fogColor: 0x1a2024, fogDensity: 0.0028, haze: 0.0028,
    lampColor: 0xffcf98, lampAccent: 0x84bce4, lamp: 0.5,
    env: { top: 0x7a98b0, side: 0x605c50, floor: 0x1e2226, intensity: 0.55 },
    grade: { shadows: 0x10161c, highlights: 0xfff0d8, saturation: 1.08, contrast: 1.13, exposure: 1.02 },
  },
  *dress(stage) {
    yield freightWalls(stage, { looks: LOOKS, words: ['WELCOME ABOARD', 'MAIN LOCK', 'ONE WAY', 'MIND THE STEP'] });
    yield rooms(stage);
    yield upstairsWindows(stage, UP, 0.34);
    yield hall(stage);
    yield terrace(stage);
    yield gallery(stage);
    yield quay(stage);
    yield freight(stage);
    yield lamps(stage);
    yield ductCeiling(stage, { level: 'roofs', paint: 0x3a4a56, duct: 0x8a8876, pipes: [0x9a4f24, 0x5a6a74], glow: 0xffd8a8, tubes: true });
    const over = trussCeiling(stage, { paint: 0x46525a, roof: 0x3c444a, glow: 0xffcf98, rooflights: 0.05, hoists: 2, signs: ['Cabins', 'Main lock', 'Please wait'] });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, THINGS, { every: [1, 2], z: 0.3 });
  },
};
