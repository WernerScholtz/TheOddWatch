import { BLOCKS, HEART, HOUSES, T, type Terrace, U, V, reach, rim } from '../../game/maps/hill';
import { type Pt, curve } from '../terrainShapes';
import type { Model } from '../stage/model';
import type { Spot, Stage, WallBay } from '../stage/stage';
import type { Steps } from '../steps';
import { bandstand, barCounter, coffeeMachine, departures, fountain, marketStall, shopBoard, ticketMachine, tram, tramStop, turnstiles } from '../props/shops';
import { advertColumn, flowerTower, kiosk } from '../props/plaza';
import { bicycle, cafeChair, cafeChairStack, cafeTable, deliveryTrike, fingerPost, globeLamp, lanternPost, litterBin, newsStand, parasol, parkBench, pavementBoard, phoneBooth, planter, platformBench, postBox, pram, swanLamp } from '../props/streetFurniture';
import { hangingSign, tradeSign } from '../props/streetOverhead';
import { admiralGnome, allotmentPlot, beeSwarm, beehive, birdBath, gardenLanterns, gardenSwing, gardenTeaTable, hammock, jetty, mossStatue, picnicBlanket, pottingShed, roseBench, rowingBoat, scarecrow, weddingArch } from '../props/garden';
import { crateStack, fruitCrate, glasshouseBay, pottedPlant, raisedBed, wateringCan, wheelbarrow } from '../props/gardenGrowing';
import { appleTree, birch, boxHedge, topiary, tree, willow } from '../props/plantTrees';
import { fallenLeaves, ivyRail, lawn, meadow, reeds, waterLily } from '../props/plantWild';
import { cableDrum, container, containerStack, loadedPallet, luggagePile, palletStack, ropeCoil, suitcase } from '../props/freight';
import { clockingIn, foremanBooth, hoseReel, noticeBoard } from '../props/freightDock';
import { jibCrane } from '../props/freightCranes';
import { handTruck, luggageBarrow } from '../props/freightVehicles';
import { greatClock } from '../props/rink';
import { musicStand, seatFor } from '../props/band';
import { nameSlab, orreryArm, orreryHub, pew, watchLamps } from '../props/memorial';
import { tramRail } from '../props/markingsDeck';
import { floorRing } from '../props/inlays';
import { label, longDuster, mopAndBucket, sweptHeap, wetFloorSign } from '../props/patch';
import { tallyWall } from '../props/patchNook';
import { clockLadder } from '../props/rink';
import { balloons, partyBanner, partyCake } from '../props/mending';
import { crewMug, drumKit, doubleBass, eddoTrumpet } from '../props/people';
import { confettiScatter } from '../props/garden';
import { forgottenCamera } from '../props/office';
import { bunting } from '../props/streetOverhead';
import { boatHut, carpPole, carpPost, ferry, heronSign, hullBanner, hullGallery, hullRib, lampCorner, lanternCrate, lanternTable, lanternTree, shedArch, stationName, swanBoat, wagonStand } from '../props/hillLife';
import { lanternLine, lanternPole, standingLantern } from '../props/hillWorks';

/**
 * What stands in the quarters of Lantern hill. Everything keeps to walls and parapets: the streets belong to whoever
 * runs through them, and the wagon of the heart needs four metres and a half.
 */

const RAD = Math.PI / 180;
/** Middle of the promenade on the far shore */
const PROMENADE = curve([[15, 8.4], [21, 17], [25.2, 29], [26.2, 42], [25.2, 55], [21, 67], [15, 75.6]]);
/** A place on the promenade: `off` tiles towards the lake, looking at the lake */
const shoreAt = (stage: Stage, row: number, off: number, cb: (s: Spot) => void): void => {
  let i = 1;
  while (i < PROMENADE.length - 1 && PROMENADE[i][1] < row) i++;
  const [a, b] = [PROMENADE[i - 1], PROMENADE[i]];
  const k = (row - a[1]) / (b[1] - a[1]);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, nz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  stage.spot(a[0] + (b[0] - a[0]) * k + nx * off, row + nz * off, Math.atan2(nx, nz) / RAD, cb);
};
/** A place `off` tiles from the edge of a terrace, looking at the middle of the hill */
const street = (stage: Stage, t: Terrace, deg: number, off: number, cb: (s: Spot) => void): void => void stage.spot(...rim(t, deg, off), 270 - deg, cb);
/** The same, looking out over the water */
const view = (stage: Stage, t: Terrace, deg: number, off: number, cb: (s: Spot) => void): void => void stage.spot(...rim(t, deg, off), 90 - deg, cb);

/** Which way a point lies from another one: 0 = east, 90 = south */
const bearingTo = (c: number, r: number, c0: number, r0: number): number => Math.atan2(r - r0, c - c0) / RAD;

// ================================================================== the far shore

/** Lakeside: where the trams ended and the walk began */
function terminus(stage: Stage): void {
  // Arches over the hall, from wall to wall
  [[33.6, 13.4], [38.75, 15.6], [45.25, 15.6], [50.4, 13.4]].forEach(([r, h], i) => {
    const half = 9 * Math.sqrt(1 - ((r - 42) / 11.4) ** 2);
    stage.spot(13.4, r).put(shedArch(Math.round(half * 6.4 * 2) / 2 - 0.6, h, i), 0, 0, 0, { over: true });
  });
  // Two trams that never left, and their rails into the tunnels
  stage.spot(6.5, 39.9, 90).put(tram('Main Street', 0x2f5a52), 0, 0).put(suitcase('leather', 0x6a4a2c), 1.2, 1.9, 40);
  stage.spot(6.5, 44.4, 90).put(tram('Out of service', 0x7a3024, true), 0, 0);
  for (let r = 36.4; r < 48.4; r += 1.75) stage.spot(6.5, r, 90).put(tramRail(5.6), 0, 0);
  stage.spot(8.6, 37.2, 90).put(stationName('Lakeside'), 0, 0);
  stage.spot(8.6, 47.2, 90).put(stationName('Lakeside'), 0, 0);
  for (const r of [39.4, 44.8]) stage.spot(9.3, r, 90).put(platformBench(4, 0x8a5a30, true), 0, 0);
  stage.spot(9.6, 42.1, 90).put(luggagePile(3), 0, 0, 20);
  stage.spot(10.4, 36.4, 60).put(tramStop('Lakeside'), 0, 0);

  // The island in the middle: papers, a clock, somewhere to wait for somebody
  stage.spot(16.2, 42, 90, (s) => {
    s.put(kiosk('Papers', 'last edition. Really the last', 0x1d4646), 0, 0);
    s.put(platformBench(3, 0x8a5a30), 0, 2.6, 0).put(litterBin(0x1d4646), 1.9, 2.5);
    s.put(pavementBoard('Up the hill:\nfollow anybody'), -2.3, 1.4, -20);
  });
  stage.spot(20.2, 42, 270).put(greatClock(15, 3.4), 0, 0, 0, { y: 8.6, solid: false, over: true });
  stage.spot(20.6, 39.9, 270).put(departures(true), 0, 0, 0, { y: 7.6, solid: false, over: true });
  stage.spot(20.6, 44.1, 270).put(departures(true), 0, 0, 0, { y: 7.6, solid: false, over: true });

  // North side: tickets, bags. South side: what was lost
  stage.spot(20.6, 35.5, 90).put(turnstiles(3), 0, 0);
  stage.wall(12, 31, 5, (w) => w.put(ticketMachine(), -1.4, 0.55).put(ticketMachine(0x1d4646), 0, 0.55).put(label('GOES UP THE HILL FOR FREE. ALWAYS DID. PATCH', 0.46, 2), 1.1, 0.02, 0, { y: 1.5, solid: false }));
  stage.wall(17.6, 33.4, 3, (w) => w.put(phoneBooth(0x5e1c16), 0, 0.8));
  stage.wall(5.6, 49, 4, (w) => w.put(newsStand(0x1d4646), 0, 0.8).put(postBox(), 2, 0.5));
  // They came down here for the last tram, on the last night. The camera was there before them
  stage.spot(15.4, 50.4, 180).reel(forgottenCamera(), 5.4, 7, [0, 2.4]);
  stage.wall(12, 53, 5, (w) => w.put(luggageBarrow(), -0.8, 1.1, 10).put(luggagePile(5), 1.4, 0.9, -10));
  stage.spot(18.6, 36.6, 200).put(pram(0x2c3a52, 1), 0, 0).put(suitcase('child', 0x9a3a2c, 1), 0.9, 0.2, 30);
}

/** The promenade along the water, from the north end to the south end */
function promenade(stage: Stage): void {
  for (const r of [10, 14, 19.4, 24.8, 30.2, 35.4, 48.6, 53.8, 59.2, 64.6, 70, 74.2]) {
    shoreAt(stage, r, 2.78, (s) => s.put(swanLamp(5, 1.4, 0x1d4646), 0, 0, 180).light(0, 3.9, -1.6, 0xffcf90, 5.4, 15).light(0, 3.6, 2.4, 0xffcf90, 2.4, 14));
  }
  // Warm street lamps and soft ambient fill for the south and north far-shore plaza corners (near Breaches 1 & 2)
  for (const [c, r, yaw] of [
    [16.8, 77.6, 220], [14.4, 71.0, 200], [8.8, 72.4, 135],
    [16.8, 6.4, 320], [8.8, 11.6, 45],
  ] as const) {
    stage.spot(c, r, yaw).put(globeLamp(4.2, 3, 0x1d4646), 0, 0).light(0, 3.8, 1.2, 0xffcf90, 5.4, 18);
  }
  stage.spot(13.6, 74.2, 0).light(0, 7.2, 0, 0xffc688, 5.8, 24).light(0, 15, 0, 0xffb878, 4.4, 26);
  stage.spot(13.6, 9.8, 0).light(0, 7.2, 0, 0xffc688, 4.6, 22);
  for (const r of [16.6, 27.4, 33, 51.2, 56.6, 67.4]) shoreAt(stage, r, 2.5, (s) => s.put(parkBench(1.9, 0x6b4a2c, Math.round(r) % 4), 0, 0).put(litterBin(0x1d4646, r > 50), 1.6, 0.1));

  // The table where everybody was given one, and the queue that was left standing
  shoreAt(stage, 31.4, -2.35, (s) => {
    s.put(lanternTable(2), 0, 0).put(lanternCrate(true, 1), 2.9, -0.1, 8).put(lanternCrate(false, 2), 3.1, -1.1, -4);
    s.put(lanternCrate(false, 3), -3.1, -0.5, 6).put(lanternCrate(true, 4), -3, -0.5, 14, { y: 0.69 });
    s.put(label('SPARES. I MAKE THEM ON SUNDAYS. PATCH', 0.44, 1), 3.05, 0.42, 0, { y: 0.4, solid: false });
    s.note('hill_one_each', 0.2, 0.38, { y: 0.86 });
  });
  // Under the arcade: a counter for something hot
  shoreAt(stage, 53, -2.5, (s) => {
    s.put(barCounter(3.4, 0x1d4646), 0, 0).put(coffeeMachine(), -0.9, -0.1, 0, { y: 1.08, solid: false }).put(shopBoard('Hot things', 3.2, 0x1d4646, '#e6d3a0', 'for the walk up'), 0, -0.9, 0, { y: 2.6, solid: false });
    s.put(cafeTable(), 3.1, 0.7).put(cafeChair(0x5e1c16), 3.7, 1, -120).put(cafeChair(0x5e1c16), 2.6, 1.2, 150);
    s.put(cafeChairStack(5, 0x5e1c16), -2.6, 0, 20);
  });
  shoreAt(stage, 25.6, -2.6, (s) => s.put(bicycle(1, 0x24374c), -0.6, 0, 4).put(bicycle(2, 0x7a3024), 0.5, 0.1, -3).put(noticeBoard(1), 2.6, -0.2));
  shoreAt(stage, 19.6, -2.6, (s) => s.put(luggagePile(7), 0, 0).put(luggagePile(2), 1.7, 0.1, 30).put(handTruck(0x5e1c16), -1.6, 0.1, 160));
  shoreAt(stage, 59.4, -2.6, (s) => s.put(advertColumn(['pond', 'atrium', 'skating'], 0x1d4646), 0, 0));
  shoreAt(stage, 63.4, -2.5, (s) => s.put(deliveryTrike('Crumbs', 'warm until the lake'), 0, 0.1, 90));

  // Boats by the half hour
  shoreAt(stage, 61.8, 2.2, (s) => {
    s.put(boatHut(), 0, 0, 180).put(ropeCoil(0.4, 0x8a7a54), 2.2, 0.4).put(ropeCoil(0.32, 0x8a7a54), 2.9, -0.1);
    s.put(jetty(9, 2), 0, 6.4, 90, { abs: -2.2, solid: false });
    s.note('hill_boats', -1.7, -0.5, { y: 0.02 });
  });
  // The stool from which the carp are counted
  shoreAt(stage, 22.2, 2.4, (s) => s.put(carpPost(), 0, 0, 180).put(heronSign(), 2.4, 0.4, 180).note('hill_carp', 1.2, -0.8, { y: 0.02 }));
  shoreAt(stage, 12, 2.4, (s) => s.put(carpPole(9, [0x1c1c22, 0x8a2a1c, 0x24507a], 1), 0, 0, 60));
  shoreAt(stage, 72.4, 2.4, (s) => s.put(carpPole(9, [0x24507a, 0xa86a1c, 0x3a6a4a], 4), 0, 0, 120));

  // He only wanted to mop under it
  stage.spot(...HEART[0], 0, (s) => {
    s.put(wagonStand(), 0, 0, 90).put(mopAndBucket(1), -3.6, -3.4, 30).put(wetFloorSign(2), -4.4, -1.6, 60);
    s.put(sweptHeap(0.6, 'FROM UNDER THE HEART. TWO CENTURIES. MOSTLY MINE.'), -2.4, -4.6, 20);
    s.note('hill_mop', -4.3, -3.1, { y: 0.02 });
  });
  stage.spot(23.7, 47, 90).put(fingerPost(['Lower town', 'Gardens', 'The square', 'Way back'], '128'), 0, 0);
  for (const [r, c] of [[38, 0], [46.4, 1]] as const) shoreAt(stage, r, 2.6, (s) => s.put(standingLantern(c + 1), 0, 0));
}

/** On the water: they go up and down with it */
function fleet(stage: Stage): void {
  const boats: Array<[Model, Pt, number]> = [
    [swanBoat(0xc8c0ac, 1), [30.4, 58.2], 20], [swanBoat(0xc8c0ac, 2), [31.2, 60.6], 110], [swanBoat(0x8a9a9a, 3), [29.6, 63.2], 200],
    [swanBoat(0xc8c0ac, 5), [40.6, 63.4], 300], [ferry(), [33.6, 25.4], 72], [rowingBoat(), [31.6, 33.6], 130], [rowingBoat(), [45.2, 62.4], 10],
    [rowingBoat(), [88.6, 49.6], 40], [swanBoat(0xc8c0ac, 7), [91.6, 24.6], 160], [swanBoat(0xb0a890, 9), [60.6, 73.4], 70], [rowingBoat(), [80.6, 71.4], 220],
  ];
  boats.forEach(([m, at, yaw], i) => {
    const p = stage.spot(...at).world(0, 0, 0);
    stage.puppet(`float_${i}`, m, [p.x, -2.4, p.z], yaw * RAD);
  });
  // And two things that have been missing from the shore for some time: the Heron wears them
  stage.puppet('catch_0', swanBoat(0xc8c0ac, 11), [0, -50, 0]);
  stage.puppet('catch_1', heronSign(), [0, -50, 0]);
}

// ================================================================== at the foot of the hill

/** North: everything the town ate came up from here */
function yard(stage: Stage): void {
  stage.spot(54.6, 6, 0).put(container(12, 1, 'ajar', 2), 0, 0);
  stage.spot(59.4, 5.7, 0).put(containerStack(12, 2, 4), 0, 0);
  stage.spot(64.6, 5.8, 0, (s) => {
    s.put(loadedPallet('crates', 3), -3, 0.4, 8).put(loadedPallet('sacks', 5), -0.6, 0.3, -6);
    for (let i = 0; i < 5; i++) s.put(lanternCrate(i === 4, i), 1.8 + (i % 2) * 1.25, 0.2, i * 5 - 10, { y: Math.floor(i / 2) * 0.69 });
    s.put(palletStack(6, 2), 5, 0.2, 12);
  });
  stage.spot(50.2, 8.2, 150).put(jibCrane(6, 4.6, 0.7, 2.2, 0x8a6a24), 0, 0);
  stage.spot(48.8, 10.6, 160).put(cableDrum(0.8, 0.7, 0x23403e), 0, 0).put(cableDrum(0.6, 0.6, 0x5e1c16, true), 1.8, 0.4, 20);
  stage.spot(70.6, 8.2, 340).put(foremanBooth(0, true), 0, 0);
  stage.spot(74.4, 9.6, 320).put(clockingIn(), 0, 0).put(hoseReel(), 2, 0.2);
  for (const [c, r] of [[52.4, 7], [62, 6.6], [72.6, 9.2]]) stage.spot(c, r, 0).put(lanternPost(4, 0x24282b), 0, 0).light(0, 3.6, 0.8, 0xffcf90, 4, 13);
}

/** South: the quay with the names, where nobody has ever said anything loudly */
function quay(stage: Stage): void {
  for (let i = 0; i < 9; i++) {
    const a = 118 + i * 14.5;
    const [c, r] = [72 + Math.cos(a * RAD) * 7.9, 77 + Math.sin(a * RAD) * 3.75];
    stage.spot(c, r, 90 - Math.atan2((77 - r) / 3.75 ** 2, (72 - c) / 7.9 ** 2) / RAD, (s) => {
      s.put(nameSlab(i + 3), 0, -0.2);
      if (i % 3 === 1) s.put(watchLamps(), 0.6, 0.7);
    });
  }
  for (const [c, r] of [[65.4, 75.4], [69.2, 80.2], [78.4, 78.6], [75, 73.6]]) stage.spot(c, r, 270 - bearingTo(c, r, 72, 77)).put(globeLamp(4, 3, 0x24282b), 0, 0).light(0, 3.4, 1.4, 0xffcf90, 5, 14);
  stage.spot(78.8, 75.4, 270).put(carpPole(10, [0x1c1c22, 0x8a2a1c, 0x24507a, 0xa86a1c], 7), 0, 0, 200);
  stage.spot(67.4, 74.6, 180).put(pew(2.4, 3), 0, 0);
  stage.spot(76.2, 73.9, 180).put(pew(2.4, 5), 0, 0).put(standingLantern(4), 2, 0);
}

/** East: the shore the gardeners went home to */
function gardenShore(stage: Stage): void {
  stage.spot(97.6, 26.6, 200).put(willow(7.4, 3), 0, 0).put(roseBench(), 1.6, 2.4);
  stage.spot(98, 39.6, 330).put(lanternTree(6.4, 5), 0, 0);
  stage.spot(101.6, 27.8, 250).put(glasshouseBay(4, 3.4, 1.6, 0.3, 2), 0, 0);
  stage.spot(101.8, 38, 290).put(pottingShed(), 0, 0);
  for (const [c, r] of [[95.4, 28], [96, 37.4], [100, 26.4], [100.6, 39.6], [103.2, 36]]) stage.spot(c, r, 270 - bearingTo(c, r, 99.4, 33)).put(lanternPole(3.6, Math.round(c), true), 0, 0).light(0, 3, 1, 0xffb866, 4.6, 14);
  for (const [c, r, y] of [[95.6, 31.4, 0], [95.4, 33.8, 40]] as const) stage.spot(c, r, y).put(reeds(1.6, 1.8, Math.floor(c)), 0, 0, 0, { solid: false }).put(standingLantern(Math.floor(r)), 0.9, 0);
  for (const [c, r] of [[91.4, 33.8], [92.6, 31.6], [94, 32.4], [91.8, 29.8], [94.4, 30.2], [93.2, 34.6]]) stage.spot(c, r).put(waterLily(1.6, c % 1 > 0.5 ? 0xd8b4c0 : 0xe0d0a0, Math.round(c)), 0, 0, c * 50, { abs: -2.36, solid: false });
}

// ================================================================== the lower town

function lowerTown(stage: Stage): void {
  // The gate, and a tree everybody could still reach
  street(stage, V, 184.5, -5.6, (s) => s.put(lanternTree(8, 2), 0, 0).put(parkBench(1.9, 0x6b4a2c, 2), 0, 3, 0).put(parkBench(1.9, 0x6b4a2c, 1), 3, 0.4, 90));
  street(stage, V, 176.0, -0.7, (s) => s.put(postBox(), 0, 0));
  street(stage, V, 185.8, -0.6, (s) => s.put(fingerPost(['Upper town', 'Market', 'Shore', 'Gardens'], '128'), 0, 0));

  // Saturday market, along the parapet and under the houses
  const kinds = ['fruit', 'cloth', 'pots', 'books', 'closed'] as const;
  [146.5, 151.4, 156.2, 160.8].forEach((a, i) => street(stage, V, a, -0.62, (s) => s.put(marketStall(kinds[i], [0x7a3428, 0x1d4646, 0x8a6a24, 0x24374c][i], 0xa89c80, i + 2), 0, 0).light(0, 2, 0.8, 0xffb866, 2.2, 8)));
  [151, 156].forEach((a, i) => view(stage, U, a, 1.72, (s) => s.put(marketStall(kinds[4 - i], [0x5e1c16, 0x2c5a5a][i], 0xb0a080, i + 9), 0, 0)));
  view(stage, U, 163.5, 1.75, (s) => {
    // The lantern maker: frames, glue, and one that was never finished
    s.put(shopBoard('Lanterns', 3.4, 0x5e1c16, '#ecd9a4', 'made while you wait'), 0, -0.6, 0, { y: 2.9, solid: false });
    s.put(lanternTable(5), 0, 0.5).put(lanternPole(3, 4, true), -2.9, 0.6).put(lanternCrate(true, 8), 3, 0.3, 10);
  });
  street(stage, V, 141.6, -0.5, (s) => s.put(crateStack(3), 0, 0).put(fruitCrate('apples', 3), 0.9, 0.1, 12));

  // Along the south side: benches with the best view there was
  for (const a of [124, 106, 92.6]) view(stage, V, a, -0.5, (s) => s.put(parkBench(1.9, 0x6b4a2c, Math.floor(a) % 4), 0, 0));
  for (const a of [127.4, 113, 99.4, 88.6, 75.4, 64.6]) view(stage, V, a, -0.42, (s) => s.put(lanternPost(4, 0x24282b), 0, 0).light(0, 3.5, -1.2, 0xffcf90, 3.8, 12));
  view(stage, V, 109.6, -0.5, (s) => s.put(carpPole(8, [0x8a2a1c, 0x24507a], 3), 0, 0, 90));
  view(stage, U, 122.6, 0.62, (s) => s.put(bicycle(0, 0x5e1c16), -1, 0.1).put(noticeBoard(2), 1, -0.3));
  view(stage, U, 92, 1.7, (s) => {
    s.put(cafeTable(0.4), -1.4, 0.7).put(cafeChair(0x23403e), -2.1, 0.9, 80).put(cafeChair(0x23403e), -0.8, 0.9, -80).put(parasol(1.2, 0xb8a987, 0x5e1c16), -1.4, 0.7);
    s.put(cafeTable(0.4), 1.6, 0.7).put(cafeChair(0x23403e), 0.9, 0.9, 80).put(pavementBoard('Soup.\nStill soup.'), 3, 0.9, -20);
    s.put(hangingSign('Lou\'s', 'on the hill'), 0, -0.2, 0, { y: 3, solid: false });
  });
  view(stage, U, 75, 1.8, (s) => s.put(flowerTower(3), 0, 0.2).put(planter(1), 2.2, 0).put(planter(0), -2.2, 0));

  // West and north: a street for people who had somewhere to be
  for (const a of [180.6, 190.4, 201.6, 214, 226.6, 239.6, 252.4]) view(stage, V, a, -0.42, (s) => s.put(lanternPost(4, 0x24282b), 0, 0).light(0, 3.5, -1.2, 0xffcf90, 3.8, 12));
  for (const a of [186, 208, 220.6, 246]) view(stage, V, a, -0.5, (s) => s.put(parkBench(1.9, 0x6b4a2c, Math.floor(a) % 4), 0, 0).put(planter(Math.floor(a) % 3), 2, 0));
  street(stage, V, 235.6, -5.1, (s) => {
    s.put(bandstand(), 0, 0).put(musicStand(1), -0.6, 0.6, 20, { y: 0.6, solid: false }).put(musicStand(2), 0.6, 0.6, -20, { y: 0.6, solid: false });
    s.put(seatFor('Reserved. The robot'), 0, 3.6, 180).put(cafeChair(0x5e1c16), -1, 3.7, 170).put(cafeChair(0x5e1c16), 1, 3.6, 190);
  });
  view(stage, U, 222, 1.7, (s) => s.put(phoneBooth(0x5e1c16), -1.8, 0.4).put(bicycle(1, 0x24443f), 0.4, 0.2).put(litterBin(0x1d4646), 2, 0.2));
  view(stage, U, 201, 1.75, (s) => s.put(deliveryTrike('Lakeside', 'letters, small dogs'), 0, 0.4, 90).put(tradeSign('scissors'), 1.8, -0.4, 0, { y: 2.8, solid: false }));
}

/** The gardens, a few steps below the street */
function gardens(stage: Stage): void {
  // The long beds are chest high, spaced cleanly so the garden stair landing stays open and airy
  const beds: Array<[number, number, number]> = [[2, 18, 3], [40, 50, 2]];
  beds.forEach(([a, b, count], k) => {
    for (let i = 0; i < count; i++) {
      const d = a + ((b - a) * (i + 0.5)) / count;
      street(stage, V, d, -2.6, (s) => {
        const up = { abs: V.y - 0.1, solid: false } as const;
        s.put(lawn(3.4, 3.2, k * 9 + i), 0, 0, 0, up);
        s.put(i % 2 ? appleTree(4.0, i + k) : tree(4.8, (['blossom', 'copper', 'blossom'] as const)[i % 3], i + k * 5), 0, 0, i * 70, up);
        s.put(meadow(2.4, 0.6, i), i % 2 ? 0.9 : -0.9, 0.7, 0, up);
      });
    }
  });
  // Plots along the retaining wall of the upper town, kept clear of the garden stairs and aqueduct
  [4, 13, 47].forEach((a, i) => view(stage, U, a, 1.55, (s) => s.put(allotmentPlot(i), 0, 0.4)));
  view(stage, U, -14, 1.4, (s) => s.put(pottingShed(), 0, 0.3).put(wheelbarrow(0x4a6b4c, 'soil', 2), 2.2, 0.8, 30).put(wateringCan(), 1.5, 1.4));
  view(stage, U, 57, 1.5, (s) => s.put(beehive(1), -1, 0).put(beehive(2), 0.3, 0.1, 8).put(beehive(3), 1.5, 0, -6).put(beeSwarm(9), 0.3, 0.6, 0, { y: 1.6, solid: false }));
  // Along the water
  view(stage, V, -10, -0.55, (s) => s.put(gardenSwing(), 0, 0, 180));
  view(stage, V, 24.6, -0.8, (s) => s.put(weddingArch(), 0, 0).put(standingLantern(2), -1.6, 0).put(standingLantern(5), 1.6, 0));
  view(stage, V, 5, -0.55, (s) => s.put(roseBench(), 0, 0));
  view(stage, V, 37, -0.6, (s) => s.put(gardenTeaTable(), 0, 0).put(admiralGnome(1), 1.5, 0.2, 200));
  view(stage, V, 47, -0.55, (s) => s.put(birdBath(), 0, 0).put(boxHedge(2.2), 2.1, 0.2));
  view(stage, V, 14, -0.55, (s) => s.put(scarecrow(), 0, 0, 180).put(boxHedge(2.2), 2, 0.2));
  street(stage, V, -24, -5.4, (s) => s.put(birch(8, 2), 0, 0).put(picnicBlanket(), 1.8, 1.4, 20, { solid: false }).put(hammock(), -2.6, 0.4, 20));
  view(stage, V, -30, -0.5, (s) => s.put(topiary('swan'), 0, 0).put(topiary('robot'), 2.2, 0.1));
  view(stage, V, 54.6, -0.6, (s) => s.put(gardenLanterns(4.2), 0, 0));
}

// ================================================================== the upper town

function upperTown(stage: Stage): void {
  for (const a of [152, 168, 184, 200, 218, 234, 262, 280, 316, 332, 348, 8, 24, 44, 62, 108]) {
    view(stage, U, a, -0.42, (s) => s.put(globeLamp(3.8, 3, 0x24282b), 0, 0).light(0, 3.3, -1.2, 0xffcf90, 3.6, 11));
  }
  // Behind the parapet: big ones turn the corner of the grand stair here
  view(stage, U, 80, 0.5, (s) => s.put(globeLamp(3.8, 3, 0x24282b), 0, 0, 0, { abs: U.y + 1.05, solid: false }));
  view(stage, U, 80, -0.42, (s) => s.light(0, 3.9, -1.2, 0xffcf90, 3.6, 11));
  for (const a of [158, 176, 226, 270, 324, 340, 16, 52]) view(stage, U, a, -0.48, (s) => s.put(parkBench(1.8, 0x6b4a2c, Math.floor(a) % 4), 0, 0));

  // Under the square: a cafe, a clockmaker, and the corner of whoever lights the lamps
  view(stage, T, 146, 1.5, (s) => {
    s.put(cafeTable(0.4), -2, 0.5).put(cafeChair(0x5e1c16), -2.7, 0.6, 80).put(cafeChair(0x5e1c16), -1.3, 0.6, -80).put(parasol(1.2, 0xb8a987, 0x1d4646), -2, 0.5);
    s.put(cafeTable(0.4), 1.2, 0.5).put(cafeChair(0x5e1c16), 0.5, 0.6, 80).put(cafeChair(0x5e1c16), 1.9, 0.6, -80).put(parasol(1.2, 0xb8a987, 0x1d4646, false), 1.2, 0.5);
  });
  view(stage, T, 214, 1.32, (s) => {
    s.put(lampCorner(), 0, 0).put(clockLadder(4.4), 2.3, 0.4).put(longDuster(3), 2.9, 0.3).put(tallyWall(1.8, 1.2), -3.4, 0.02, 0, { y: 1.1, solid: false });
    s.note('hill_round_two', 0.2, 0.8, { y: 0.02 });
  });
  view(stage, T, 186, 1.32, (s) => {
    s.put(shopBoard('Time', 2.8, 0x24374c, '#e6d3a0', 'repairs, and some of it free'), 0, 0.1, 0, { y: 2.8, solid: false });
    s.put(newsStand(0x24374c), -1.8, 0.6).put(pavementBoard('It is later\nthan you think.\nCome in anyway.'), 1.6, 0.9, 15);
  });
  view(stage, T, 176, 1.4, (s) => s.put(flowerTower(5), 0, 0.2));
  view(stage, T, 327, 1.3, (s) => s.put(noticeBoard(3), 0, 0).put(postBox(), 1.6, 0.2));
  view(stage, T, 226, 1.4, (s) => s.put(pottedPlant('ficus', 0.3), 0, 0.2).put(lanternCrate(false, 3), 1.4, 0.2, 10));

  // The low rows end in a terrace each: trees, lanterns, a statue somebody was fond of
  const low = [...HOUSES, ...BLOCKS].filter((h) => h.over < 2);
  low.forEach((h, k) => {
    const long = (h.to - h.from) * RAD * (reach(h.t, (h.from + h.to) / 2) + h.off) * 3.2;
    const n = Math.max(2, Math.round(long / 4.2));
    for (let i = 0; i < n; i++) {
      const a = h.from + ((h.to - h.from) * (i + 0.5)) / n;
      view(stage, h.t, a, h.off, (s) => {
        const up = { abs: h.t.y + h.over, solid: false } as const;
        const what = (i + k * 2) % 5;
        if (what === 0) s.put(raisedBed(2.6, 1.1, 0.4, 'none', i + k), 0, 0, 0, up).put(tree(4.2, k % 2 ? 'gold' : 'blossom', i + k), 0, 0, 0, { ...up, abs: up.abs + 0.3 });
        else if (what === 1) s.put(standingLantern(i + k), -0.9, 0.6, 0, up).put(cafeTable(0.4), 0.4, 0, 0, up).put(cafeChair(0x5e1c16), 1.1, 0.1, -90, up);
        else if (what === 2) s.put(planter(k % 3), -0.7, 0.6, 0, up).put(planter((k + 1) % 3), 1, 0.6, 0, up).put(topiary('ball'), 0.1, -0.5, 0, up);
        else if (what === 3) s.put(k % 2 ? mossStatue() : topiary('spiral'), 0, 0, 180, up).put(standingLantern(i), 1.3, 0.4, 0, up);
        else s.put(carpPole(5.4, [[0x8a2a1c, 0x24507a], [0xa86a1c, 0x1c1c22]][k % 2], i), 0, 0, i * 80, up).put(boxHedge(2.2), 0, 1, 0, up);
        s.put(ivyRail(3, 0.1, i + k), 0, h.width * 1.6 - 0.1, 0, up);
      });
    }
  });
  void fallenLeaves;
}

// ================================================================== the square on top

function square(stage: Stage): void {
  const mid = stage.spot(T.c, T.r, 180);
  mid.put(floorRing('See you at the other end', 'forty thousand', 'still here. Patch', 9.6, '#c9a050'), 0, 0, 0, { solid: false });
  // The sky as they thought it would look on the day of the arrival
  const y = 38;
  const k = 1.75;
  mid.put(orreryHub(12.4, 9), 0, 0, 0, { abs: y, scale: k, over: true, solid: false });
  for (const [world, r, from, pace] of [['home', 4.4, 30, 0.05], ['giant', 7.6, 150, 0.022], ['far', 10.6, 260, 0.012]] as const) {
    mid.actor(orreryArm(r, world), 0, 0, 0, (o, t) => void (o.rotation.y = from * RAD - t * pace), { abs: y + (world === 'giant' ? 0.24 : world === 'far' ? -0.24 : 0), scale: k, over: true });
  }
  for (const a of [172, 190, 206, 222, 324]) street(stage, T, a, -0.12, (s) => s.put(nameSlab(Math.floor(a)), 0, 0));
  for (const a of [181, 214, 332]) street(stage, T, a, -0.4, (s) => s.put(pew(2, a), 0, 0));
  for (const a of [60, 120, 150, 248, 270, 340, 20, 34]) view(stage, T, a, -0.42, (s) => s.put(globeLamp(3.8, 5, 0x24282b), 0, 0).light(0, 3.4, -1.2, 0xffcf90, 4, 12));
  for (const a of [40, 134, 260, 338]) view(stage, T, a, -0.5, (s) => s.put(parkBench(1.8, 0x6b4a2c, Math.floor(a) % 4), 0, 0).put(planter(Math.floor(a) % 3), 1.8, 0));
  street(stage, T, 240, -0.7, (s) => s.put(topiary('robot'), 0, 0).put(label('NOT A GOOD LIKENESS. PATCH', 0.4, 2), 0, 0.5, 0, { y: 0.4, solid: false }));
  void fountain;
}

// ================================================================== the hall round all of it

/** Ribs, galleries and long banners on the inside of the hull, between the windows */
function vault(stage: Stage): void {
  let n = 0;
  stage.eachWall((b: WallBay, w) => {
    if (b.topY < 30 || b.taken.some(([a, z]) => z - a > 12)) return;
    n++;
    const h = Math.min(40, b.topY - b.baseY);
    if (b.index % 3 === 0) w.put(hullRib(Math.round(h), b.index), 0, -0.3, 0, { solid: false });
    else if (b.index % 6 === 1) w.put(hullBanner(n % 3, 18), 1.6, 0.1, 0, { y: Math.min(h - 3, 30), solid: false });
    else if (b.index % 6 === 4) for (const y of [9, 17, 25]) if (y < h - 4) w.put(hullGallery(7.6, n + y), 1.6, 0, 0, { y, solid: false });
  });
}

// ================================================================== that evening

/** The party: by the lake, where one sees all of them at once */
function party(stage: Stage): void {
  shoreAt(stage, 52.6, 0.5, (s) => {
    s.put(partyCake(), 0, 0).put(balloons(7, 3), -1.8, -0.3, 0, { solid: false }).put(balloons(6, 5), 1.9, -0.2, 0, { solid: false });
    for (const [x, z] of [[-2.4, 1], [0.6, 2.2], [2.4, 1.1], [-0.9, -2.2]] as const) {
      const p = s.world(x, 0, z);
      const q = s.world(0, 0, 0);
      stage.guests.push({ x: p.x, y: p.y, z: p.z, yaw: Math.atan2(q.x - p.x, q.z - p.z) });
    }
    s.light(0, 3, -2, 0xffc070, 0.8, 8);
  });
  // The band, next to the hot things
  shoreAt(stage, 57, -2.1, (s) => {
    s.put(drumKit(), 0, -0.4).put(doubleBass(), -1.7, 0, 24).put(eddoTrumpet(), 1.4, 0.3, -20, { y: 0.02, solid: false }).put(crewMug('Eddo'), 1.1, 0.9, 30, { solid: false });
    s.hum('jukebox', 0, 0, 1.6, 1.4).light(0, 3, 1.4, 0xffb870, 1.8, 8);
  });
  shoreAt(stage, 53, -3.02, (s) => s.put(partyBanner(11), 0, 0, 0, { y: 7.4, solid: false, over: true }));
  // Lines across the promenade, from the roof of the terminus to the lamps by the water
  for (let i = 0; i < 9; i++) {
    const r = 34 + i * 3.4 + (i > 2 ? 4 : 0);
    shoreAt(stage, r, 0, (s) => {
      const line = i % 3 === 1 ? bunting(18, 1.4, i + 2, 0) : lanternLine(18, 1.6, i + 1, 1.3, 1);
      s.put(line, 0, 0, 90, { y: 6.4, solid: false, over: true, roll: 0 });
      if (i % 3 === 1) s.light(0, 4.4, 0, 0xffa888, 1.6, 10);
    });
  }
  for (let i = 0; i < 60; i++) {
    shoreAt(stage, 34 + ((i * 7.3) % 28), ((i * 3.7) % 5) - 2.5, (s) => {
      const p = s.world(0, 0, 0);
      if (stage.terrain.isWalkable(p.x, p.z) && stage.terrain.edgeDistance(p.x, p.z) > 1.4) s.put(confettiScatter(1.5 + (i % 3) * 0.5), 0, 0, i * 50, { solid: false });
    });
  }
  for (const [r, o] of [[37.6, -2.7], [46.6, -2.7], [49.6, 2.6], [55.6, 2.5], [59, -2.4]] as const) shoreAt(stage, r, o, (s) => s.put(balloons(5 + (Math.round(r) % 3), Math.round(r)), 0, 0, 0, { solid: false }));
}

export function* quarters(stage: Stage): Steps {
  yield terminus(stage);
  yield promenade(stage);
  yield fleet(stage);
  yield yard(stage);
  yield quay(stage);
  yield gardenShore(stage);
  yield lowerTown(stage);
  yield gardens(stage);
  yield upperTown(stage);
  yield square(stage);
  yield vault(stage);
  if (stage.mended) yield party(stage);
}
