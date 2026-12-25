import { crawlerMoult, eggCluster, resinColumn, resinFloor, resinStrand, slimePool } from '../props/hive';
import { brokenFurniture, fallenGirder, rubbleHeap, shellCasings, sparkingCables } from '../props/damage';
import { LIVERY, bollard, cableDrum, cargoNet, carton, container, containerHome, containerStack, foldingBarrier, gasRack, hoseCoil, loadedPallet, luggagePile, palletStack, ropeCoil, sackPile, suitcase, trafficCone, wallNet, wheelStop, woodenCrate } from '../props/freight';
import { cagedLadder, conveyor, conveyorBend, craneRail, gantryBridge, gantryCab, gantryLeg, gantryTrolley, girderHeight, hookBlock, jibCrane, platformScale, riggingRack, spreader } from '../props/freightCranes';
import { bayNumber, bunting, clockingIn, dockDoor, dockLeveller, firePoint, foremanBooth, gangway, hoseReel, keepClear, keyCabinet, loadingLamp, noticeBoard, shuttleNose, shuttleSide, tripodLamp } from '../props/freightDock';
import { duchess, flatTrailer, forklift, gasTrolley, handTruck, luggageBarrow, magsCard, palletJack, tarpaulin } from '../props/freightVehicles';
import { BOARD, type FlapLine, askingRope, boxPlace, canoe, caseFrame, checkIn, confetti, departures, flagTable, flapLine, fourPoster, grandPiano, heapBlock, longClock, plushGiraffe, queuePlate, signalLine, streamers, tooLargeSign } from '../props/embarkation';
import { gramophone, rowingBoat } from '../props/garden';
import { pottedPlant } from '../props/gardenGrowing';
import { swanBoat } from '../props/hillLife';
import { teddyBear } from '../props/hiveNests';
import { bicycle } from '../props/streetFurniture';
import { tuba } from '../props/band';
import { armchair, bookcase, crewBed, floorLamp, rug, sideTable, sofa, wallShelf } from '../props/home';
import { bottle } from '../props/homeKitchen';
import { bowlingLane } from '../props/markingsPlay';
import { forkliftSkid, waterPuddle } from '../props/markingsWear';
import { archiveShelves, companyCamera, companyLamp, metalDesk, officeFiling, forgottenCamera } from '../props/office';
import { label, mopAndBucket, polishTin, wetFloorSign } from '../props/patch';
import { bowlingGear, crewMug, paperRocket } from '../props/people';
import { scrapAnimal } from '../props/scrapAnimals';
import { depthMarks, dockArm, fender, tender, trenchLamp } from '../props/tender';
import { deckChair, engineersBath } from '../props/foundry';
import { bulbString, lanternString } from '../props/streetOverhead';
import type { Spot, Stage } from '../stage/stage';
import { sectorGridToWorld } from '../../game/sectors';
import type { RoomWish } from '../stage/wallRuns';
import { M } from '../stage/matter';
import { Model } from '../stage/model';
import { burrowGrowth } from '../walls/burrow';
import { highBay, resinCeiling, speakerCluster, trussCeiling } from '../walls/ceilings';
import { type FreightLook, freightWalls } from '../walls/freight';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, chargingNook, cradle, homely, patchWasHere, upstairs, upstairsWindows } from './scenes';

/**
 * Long dock: three freight bays in a row, and a harbour in every one of them. Over the second hangs a crane that
 * stopped in the middle of a lift, and on its hook a container with one side open, a sofa, a lamp that still burns
 * and a carpet. Mags lived there. She liked it when it rocked.
 */

const ROOMS: RoomWish[] = [
  { id: 'cage', at: [25.4, 20.6], w: 5, h: 2.6, sill: 0.5, floor: 0, depth: 4.4, roomW: 7, roomH: 3.2 },
  { id: 'foreman', at: [38.4, 20.8], w: 4.6, h: 2.4, sill: 0.8, floor: 0, depth: 4, roomW: 6, roomH: 2.9 },
  { id: 'garage', at: [52.2, 23.4], w: 5.2, h: 3.4, depth: 5, roomW: 7.4, roomH: 3.8 },
  { id: 'white', at: [84.6, 22.2], w: 3.4, h: 2.6, depth: 4.6, roomW: 5, roomH: 3 },
  { id: 'lost', at: [100, 23.6], w: 4.6, h: 2.6, depth: 4, roomW: 6.4, roomH: 3 },
];
const UP: RoomWish[] = [upstairs('u1', 31.4, 21.4), upstairs('u2', 71.8, 24.8, 2.4), upstairs('u3', 91.4, 24.6, 2.6), upstairs('u4', 12.6, 22)];

function rooms(stage: Stage): void {
  // Tomas's cage. Every crate has a number. One number has no crate.
  stage.room('cage', (r) => {
    const w = homely(r, { wall: 0x5a5c50, floor: M.steel(0x4a4c48, { wear: 0.8 }), frame: 0x46565e, lamp: 0xffd2a0, power: 2.6, proud: 0.34 });
    for (const [i, n] of [409, 410, 411, 412, 414, 415, 416].entries()) r.put(woodenCrate(0.74, 0.7, 0.7, `${n}`), i < 4 ? -2.9 + i * 0.86 : 1.4 + (i - 4) * 0.86, -3.9).put(woodenCrate(0.7, 0.6, 0.66, `${n + 8}`), i < 4 ? -2.9 + i * 0.86 : 1.4 + (i - 4) * 0.86, -3.94, (i % 3) * 5 - 5, { y: 0.7, solid: false });
    r.put(label('413', 0.24, 1), 0.52, -3.9, 0, { y: 0.03, tip: -80, solid: false }).put(companyLamp(), 0.52, -4.2);
    r.put(metalDesk(0x5b6a62), -1.4, -1.5, 180).put(archiveShelves(1.6), 3.1, -2.2, -90).put(crewMug('Bashir'), -1.1, -1.4, 40, { y: 0.77, solid: false });
    w.left(keyCabinet(true), 1.6, 1.5);
  });
  stage.room('foreman', (r) => {
    const w = homely(r, { wall: 0x6a6450, floor: M.wood(0x4a3826), frame: 0x46565e, lamp: 0xffc890, power: 2.4, proud: 0.34 });
    r.put(metalDesk(0x6a4a34), -0.6, -1.9, 180).put(officeFiling(2), 2.4, -3.5).put(armchair(0x5a2a28, true), 1.6, -2.4, -30).put(pottedPlant('spider', 0.2, 0x7a4a2c, 2), -2.4, -3.4);
    w.back(noticeBoard(0, 1.7), -0.6, 1.6);
  });
  // Where the Duchess was looked after better than most people
  stage.room('garage', (r) => {
    const w = homely(r, { wall: 0x4c5654, floor: M.stone(0x4a4a46), frame: 0x57392f, lamp: 0xffd8a8, power: 3, proud: 0.34 });
    r.put(forklift(0x6a7a3a, '4', 1.1), -1.6, -3.1, 25).put(gasTrolley(), 2.7, -3.9, -20).put(palletJack(0x9a4a2a), 1.5, -2.2, 40).put(sideTable(0x4a2f1c), 0.6, -4.5).put(bowlingGear('trophy'), 0.6, -4.5, 0, { y: 0.56, solid: false });
    w.back(wallShelf(1.8, 0x5a4028, 'mixed'), 1.6, 1.7);
    w.left(riggingRack(3), 2, 1.6);
  });
  // White boxes, labels cut off. The light comes on by itself.
  stage.room('white', (r) => {
    r.shell({ wall: M.paint(0xb4b8b6, { metal: 0 }), floor: M.paint(0x9a9e9c, { metal: 0 }), ceiling: M.paint(0xb4b8b6, { metal: 0 }), frame: M.paint(0x8a8e8c, { wear: 0.3 }), proud: 0.34 });
    r.light(0, 2.7, -2, 0xe4eef4, 3, 7);
    for (let i = 0; i < 11; i++) r.put(carton(0.6, 0.5, 0.5, -1), -1.9 + (i % 6) * 0.72, -4.1, 0, { y: i > 5 ? 0.5 : 0, solid: i < 6 });
    r.put(companyCamera(), 0, -r.depth + 0.05, 0, { y: 2.3, solid: false }).put(container(6, LIVERY.company, 'closed', 4), 40, 0, 0, { y: -40, solid: false });
  });
  stage.room('lost', (r) => {
    const w = homely(r, { wall: 0x5a4c40, floor: M.wood(0x4a3420), frame: 0x57392f, lamp: 0xffc890, power: 2.6, proud: 0.34 });
    r.put(sofa(0x3a5a4a), 0, -3.2).put(bowlingGear('shoes'), 1.6, -3.1, 20).put(bowlingGear('set'), -2.1, -3).put(rug(2.4, 1.6, 'check'), 0, -1.7, 0, { solid: false });
    w.back(noticeBoard(0, 1.8), 0, 1.9);
  });
}

/** Everything Mags owned, in eleven metres by two: one piece, because it swings */
function parlour(): Model {
  const m = new Model();
  const y = 0.17;
  m.add(containerHome(12, LIVERY.sundog, true));
  m.add(rug(3, 1.7, 'persian'), { at: [0.2, y, 0.1] });
  m.add(sofa(0x7a3428), { at: [0.2, y, -0.65] });
  m.add(armchair(0x3a5a4e, true), { at: [2.2, y, -0.3], rot: [0, -40, 0] });
  m.add(floorLamp(0xd0a060, true), { at: [1.55, y, -0.8] });
  m.add(sideTable(0x4a2f1c), { at: [-1.2, y, -0.7] });
  m.add(crewMug('Eddo'), { at: [-1.2, y + 0.55, -0.6] });
  m.add(bookcase(1.1, 1.8, 0x4a3020), { at: [-2.4, y, -0.9] });
  m.add(crewBed(0x6a4a3a, 0xb0803a, 'slept in', 4), { at: [-4.2, y, -0.55], rot: [0, 90, 0] });
  m.add(pottedPlant('monstera', 0.24, 0x8a5636, 1), { at: [3.4, y, -0.7] });
  m.add(bowlingGear('trophy'), { at: [4.1, y + 0.02, -0.7] });
  m.add(suitcase('trunk', 0x4a2f22, 3), { at: [4.7, y, -0.6] });
  return m;
}

/** Crane two: its landward leg stands on the freight island, the other one on the quay. Local x runs across the bay. */
function crane(stage: Stage): void {
  const H = 12.4;
  const north = 16.4;
  const south = 25;
  const span = (south - north) * 3.2;
  const g = girderHeight(span);
  const s = stage.spot(57, (north + south) / 2, -90);
  const side = span / 2;
  s.put(gantryLeg(H - 4, '2'), -side, 0, 0, { abs: 4 }).put(gantryLeg(H, '2'), side, 0, 180, { abs: 0 });
  s.put(gantryBridge(span, 1.6, 'Bay 2', true), 0, 0, 0, { abs: H, over: true });
  const at = 3;
  s.put(gantryTrolley(), at, 0, 0, { abs: H + g + 0.05, over: true }).put(gantryCab(true), at - 8, 1.65, 0, { abs: H, over: true });
  const hook = H + g + 0.7;
  for (const x of [-side, side]) s.put(craneRail(12), x, 0, 0, { abs: x < 0 ? 4 : 0, solid: false });
  s.note('dock_parlour', side - 0.9, 1.5, { y: 0.03 });
  if (stage.mended) {
    // Job done: the hook is up out of the way, with the frame still on it
    s.put(hookBlock(hook - 14.4), at, 0, 0, { abs: hook, over: true }).put(spreader(12), at, 0, 0, { abs: 14.4, over: true });
    return home(stage);
  }
  // Still a little in motion, after two hundred years: somebody gives it a push now and then
  const swing = (o: { rotation: { x: number; y: number; z: number } }, t: number): void => {
    o.rotation.y = Math.sin(t * 0.21) * 0.02;
    o.rotation.x = Math.sin(t * 0.47) * 0.008;
  };
  s.put(hookBlock(hook - 10.6), at, 0, 0, { abs: hook, over: true }).put(spreader(12), at, 0, 0, { abs: 10.6, over: true });
  s.actor(parlour(), at, 0, 0, swing, { abs: 10.6 - 1.55 - 2.75, over: true });
  const h = stage.spot(57, (north + south) / 2, -90);
  h.light(at, 4.6, 1, 0xffb060, 1.4, 9);
}

/** Where the parlour stands now: on the freight island, on its own four feet, with the awning out */
function home(stage: Stage): void {
  stage.spot(60, 16, 0, (s) => {
    s.put(parlour(), 0, -0.3, 0, { abs: 4 });
    for (const [x, k] of [[-3.4, 0], [0.4, 1], [3.6, 2]] as const) s.light(x, 6, 0.5, [0xffb870, 0xffc888, 0xffa860][k], 3.4, 9);
    s.put(lanternString(11, 0.7, 4), 0, 1.7, 0, { abs: 7.3, solid: false, over: true }).put(bulbString(11.6, 0.5, 1, false, 0), 0, -1.2, 0, { abs: 7.5, solid: false, over: true });
    // A front garden, one metre deep
    s.put(deckChair(0x7a3428, 0xb8ae94), -4.6, 1.6, 24, { abs: 4 }).put(deckChair(0x3a5a4e, 0xb8ae94), -3.2, 1.7, -14, { abs: 4 });
    for (const [x, kind, c] of [[-5.6, 'fern', 0x8a5636], [1.6, 'daisy', 0x4a6a7a], [4.4, 'monstera', 0x7a4a2c], [5.4, 'tulip', 0x8a5636]] as const) s.put(pottedPlant(kind, 0.24, c, 1), x, 1.7, x * 40, { abs: 4 });
  });
}

/** What hangs on the wall of a trench: tyres, lamps, depths, rungs. `n` times round, `lit` lamps out of ten. */
function trench(stage: Stage, col: number, row: number, rx: number, ry: number, n: number, lit: number, bare: (i: number) => boolean = () => false): void {
  const { map, terrain } = stage;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    // Outwards from inside the trench until there is deck
    let k = 0.86;
    while (k < 1.2 && terrain.heightAt(...sectorGridToWorld(map, col + Math.cos(a) * rx * k, row + Math.sin(a) * ry * k)) < -4) k += 0.002;
    const [c, r] = [col + Math.cos(a) * rx * k, row + Math.sin(a) * ry * k];
    const yaw = (Math.atan2(-Math.cos(a) / rx, -Math.sin(a) / ry) * 180) / Math.PI;
    const hang = { solid: false, over: true };
    stage.spot(c, r, yaw, (s) => {
      if (i % 3 === 1) s.put(trenchLamp((i * 7) % 10 < lit ? 0xffb868 : 0x4a1c14), 0, 0.02, 0, { ...hang, abs: -1.5 });
      else if (!bare(i)) s.put(fender(0.9 + (i % 4) * 0.12), 0, 0.02, 0, { ...hang, abs: -0.2, roll: ((i * 5) % 7) - 3 });
      if (i % 8 === 2) s.put(depthMarks(11), 1.1, 0.03, 0, { ...hang, abs: 0 });
    });
  }
}

/** The tenders in their trenches: number one, which somebody has kept ready for two hundred years, and number four */
function ships(stage: Stage): void {
  const over = { solid: false, over: true };
  trench(stage, 33, 13.4, 6.6, 2.4, 30, 9);
  stage.spot(33, 13.4, 180, (s) => {
    s.put(tender('Puffin', 1), 0, 0, 0, { ...over, abs: -3.3 });
    const hemp = M.cloth(0x8f7d58);
    for (const [x, z, wx, wz] of [[12, 1.9, 15.4, 5.1], [12, -1.9, 15.4, -5.1], [7.6, 2.9, 2.6, 7.4], [7.6, -2.9, 2.6, -7.4]] as const) s.cable([[x, -2.6, z], [wx, -0.4, wz]], 0.05, hemp, 0.5);
    for (const x of [-7, 4.6]) for (const q of [-1, 1]) s.put(dockArm(3.5), x, q * 7.3, q > 0 ? 180 : 0, { ...over, abs: -5.4 });
  });
  // Tuesdays
  stage.spot(30.2, 16.3, 8, (s) => s.put(mopAndBucket(0), 0, 0).put(polishTin(), 0.5, 0.25).put(label('TUESDAY: PUFFIN', 0.4, 2), 0, -0.36, 0, { y: 0.55, solid: false }).note('dock_puffin', 1, 0.2, { y: 0.03 }));

  trench(stage, 94, 16.6, 7.6, 2.7, 34, 3, (i) => i % 4 === 0);
  // Number four was in when it came up from below. It did not go round.
  stage.spot(94, 16.6, 0, (s) => {
    s.put(tender('Curlew', 4, 'fore'), 6, 0.6, 7, { ...over, abs: -1.5, roll: -21, tip: 14 });
    s.put(tender('Curlew', 4, 'aft'), -5.2, -0.5, -6, { ...over, abs: -1.9, roll: 17, tip: -12 });
    for (const [x, z, h, r, k] of [[0.4, 0.6, 12.4, 1.5, 1], [-1.8, -1.6, 11, 1, 2], [2.4, -2.2, 10.2, 0.9, 5]] as const) s.put(resinColumn(h, r, k), x, z, k * 50, { ...over, abs: -13.6 });
    for (const [x, y, z, k, size] of [[0.2, -1.5, 0.8, 1, 1.7], [-1.8, -2.9, -1.6, 2, 1.3], [2.4, -3.6, -2.2, 4, 1.2], [9, -4.6, 0.4, 3, 1.4]] as const) s.put(eggCluster(5, k), x, z, k * 70, { ...over, abs: y, scale: size });
    for (const [i, [x, y, z, wx, wy, wz]] of ([[0.6, -1.6, 1.4, 3.4, -0.5, 8.2], [-1.4, -2, -1.6, -4.4, -0.6, -8], [5, -0.9, 3.4, 9.4, -0.6, 7.7], [-6, -2, 3, -10.6, -0.6, 7.4], [2.4, -2.4, -2.4, 5.4, -0.6, -8], [-0.4, -1.8, 1.4, -2.6, -0.7, 8.4], [0.4, -1.4, 0, 5, -1.4, 2.4], [-0.6, -1.6, 0, -6, -1.9, -1.6]] as const).entries()) s.put(resinStrand([x, y, z], [wx, wy, wz], 0.22 + (i % 3) * 0.1, 0.5, i + 3), 0, 0, 0, { ...over, abs: 0 });
    s.light(0.4, -0.2, 0, 0xff9a50, 4, 10).light(0.4, -7, 0, 0xff7a40, 6, 13).light(-10, -1.4, 2.4, 0x8fc4e0, 2.4, 9).light(11, -2, 2, 0x8fc4e0, 2.4, 9);
  });
}

/** Boxes on the quay against a wall */
const street = (stage: Stage, col: number, row: number, w: number, cb: (s: Spot) => void): void => void stage.wall(col, row, w, cb);

function bays(stage: Stage): void {
  // Numbers one can read from the other end of the hall
  for (const [c, r, n] of [[43.6, 18.4, '1'], [51.2, 20.4, '2'], [82.6, 19, '3']] as const) stage.spot(c, r, 0).lay(bayNumber(n, '#c8a850'), 0, 0, 7, -90);
  for (const [c, r] of [[33, 19.6], [66.4, 21.4], [92, 21.2]] as const) stage.spot(c, r, 0).lay(keepClear(), 0, 0, 5, -90);
  for (const [c, r, w] of [[29, 18.6, 3.2], [40.4, 19.4, 2.4], [59.6, 23.6, 3.6], [74.6, 18.6, 2.6], [86.4, 11, 3], [98.6, 20.6, 3.4], [49, 16.8, 2.2], [103.6, 16.6, 2.4]] as const) stage.spot(c, r, c * 31).put(waterPuddle(w), 0, 0, 0, { solid: false });
  for (const [c, r, a] of [[36, 18.6, 82], [54, 22.4, 96], [70, 21.6, 70], [89, 21.8, 88], [47, 18.6, 100]] as const) stage.spot(c, r, a).put(forkliftSkid(5), 0, 0, 0, { solid: false });

  // Freight island in the middle bay: a street of boxes on top of it
  const isle: Array<[number, number, number]> = stage.mended ? [[64.7, 16.05, 2], [66.7, 16.3, 1]] : [[60.7, 16, 2], [62.7, 15.9, 1], [64.7, 16.05, 2], [66.7, 16.3, 1]];
  for (const [i, [c, r, high]] of isle.entries()) stage.spot(c, r, 0).put(containerStack(6, high, 11 + i * 3), 0, 0, i % 2 ? 0 : 180 + 2, { abs: 4 });
  stage.spot(68.2, 16.5, 0, (s) => s.put(jibCrane(4.4, 4, 0.8, 2), 0, 0, 160, { abs: 4 }).light(0, 8, 0, 0xffb060, 2.4, 9));
  ships(stage);

  // At the ends of the holds, where the two quays part: boxes that were next in line, and what was fetching them
  stage.spot(24.7, 13.7, 0, (s) => s.put(containerStack(6, 2, 21), 0, 0, 3).put(forklift(0xb07c22, '3', 0.14), 1.6, 2.6, 160).put(woodenCrate(0.9, 0.8, 0.8, '417'), -1.8, 1.9, 12).light(0, 3.2, 2.6, 0xffb060, 1.6, 7));
  stage.spot(41.5, 13.5, 0, (s) => s.put(container(6, LIVERY.halcyon, 'open', 7), 0, 0, 176).put(container(6, LIVERY.sundog, 'closed', 8), 0.3, 0, -4, { y: 2.6, solid: false }).put(loadedPallet('sacks', 4), -4, 0.6, 20).put(cableDrum(0.6, 0.5, 0x2a4a5a), 1.4, 2, 70).light(0, 3.2, -2.4, 0xffb060, 1.6, 7));
  stage.spot(103.6, 16.6, 0, (s) => s.put(container(6, LIVERY.ostrava, 'ajar', 12, true), 0, 0, 8).put(container(6, LIVERY.meridian, 'closed', 13, true), 0.5, 0.2, -14, { y: 2.6, solid: false }).put(resinFloor(3, 2, 6), 1, 2, 0, { solid: false }).light(-3.4, 2.4, 0, 0x86b8e8, 1.8, 7));
  // One hung on by a single corner while the hive came in below it. It has been about to fall for a while.
  stage.spot(94.4, 16.6, 14, (s) => {
    s.put(container(12, LIVERY.northway, 'open', 17, true), 0, 0, 0, { abs: 3.4, roll: 24, over: true }).cable([[4.6, 17, 0], [4.6, 8.6, 0]], 0.05, M.steel(0x4a4e50), 0).cable([[-4, 17, 0.6], [-1.6, 5.6, 0.6]], 0.05, M.steel(0x4a4e50), 0);
    s.put(hookBlock(4.4), 4.6, 0, 0, { abs: 13, over: true }).light(0, 8.4, 3, 0x9ac8ee, 4, 13).light(0, -3, 0, 0xc06a4a, 3, 12);
  });
  stage.spot(33, 13.4, 0, (s) => s.put(hookBlock(5), 0, 0, 0, { abs: 14.6, over: true }).put(spreader(6), 0, 0, 0, { abs: 9.6, over: true }).cable([[0, 17.4, 0], [0, 14.4, 0]], 0.05, M.steel(0x4a4e50), 0));

  // Bay one: weighed, counted, stamped
  stage.wall(29, 21.4, 3, (w) => w.put(platformScale(), 0, 1).put(sackPile(3, 0x8a7a5a, 3), 1.6, 0.9).put(handTruck(0x8a3a28), -1.3, 0.7, 20).put(scrapAnimal('crab'), -1.3, 0.55, 30, { y: 1.3, solid: false }));
  stage.wall(35, 21.5, 3, (w) => w.put(clockingIn(), -0.6, 0.36, 0, { y: 1.45, solid: false }).put(noticeBoard(0, 1.5), 1.2, 0.36, 0, { y: 1.6, solid: false }).note('dock_gap', 0.35, 0.38, { wall: true, y: 1.5 }));
  stage.wall(42.4, 19.6, 2, (w) => w.put(firePoint(), 0, 0.5));

  // Duchess, asleep, near the garage door
  stage.wall(48.6, 21.6, 3.4, (w) => {
    w.put(duchess(0.14, true), 0, 1.5, 90).put(tarpaulin(1.4, 2.34, 2.3, 0x4a5a48, 0.75), -0.1, 1.5, 90, { solid: false }).put(magsCard(), 1.3, 2.3, 30, { y: 0.02, solid: false });
    w.light(0, 3, 2.4, 0xffb060, 2, 6).note('dock_duchess', 1.5, 2.2, { y: 0.03 });
  });
  // Loading doors, one of them tried from the outside
  stage.wall(72.6, 23.8, 4.4, (w) => w.put(dockDoor(3.8, 3.9, 'dented', '6'), 0, 0.3, 0, { solid: false }).put(dockLeveller(), 0, 1.7, 0, { solid: false }).put(loadingLamp(), 2.3, 0.4, 0, { y: 3, solid: false }).put(wheelStop(1.6), 0, 3.2, 0, { solid: false }));
  stage.wall(68.4, 25.6, 3.4, (w) => w.put(loadedPallet('drums', 2), -0.8, 1).put(loadedPallet('tins', 5, true), 0.8, 1));
  street(stage, 60.4, 26, 6.2, (w) => w.put(container(6, LIVERY.northway, 'ajar', 6), 0, 1.6).put(ropeCoil(0.4, 0xa08a5a), 3.4, 1.2));

  // The raised gantry: a sorting line that stopped with things still on it
  for (const [c, r, a] of [[60.6, 9.2, 4], [63, 9.05, 0], [65.4, 9.2, -4]] as const) stage.spot(c, r, a, (s) => {
    s.put(conveyor(7.4, 'roller'), 0, 0);
    for (let i = 0; i < 3; i++) s.put(i === 1 ? suitcase('shell', [0x5a6a7a, 0x8a3a30, 0x4a5a3a][(c | 0) % 3], i) : carton(0.6, 0.44, 0.46, (i + (c | 0)) % 6), -2.4 + i * 2.2, 0, i * 9, { y: 0.78, solid: false });
  });
  stage.wall(56, 9.6, 2.4, (w) => w.put(foremanBooth(0, true), 0, 1.5).light(0, 1.9, 2.8, 0xffc080, 2, 6));
  stage.spot(68.4, 9.7, 0).put(conveyorBend(1), 0, 0);

  // Bay three: the league
  const lane = stage.spot(93.4, 23.6, -88);
  lane.put(bowlingLane(13, 1.75, 1), 0, 0, 0, { solid: false });
  for (let row = 0; row < 4; row++) for (let k = 0; k < 4 - row; k++) lane.put(bottle(row % 2 ? 'wine' : 'beer', 0), (k - (3 - row) / 2) * 0.2, -5.6 + row * 0.42, k * 40, { scale: 1.25, solid: false });
  lane.put(bowlingGear('ball'), 0.95, 6, 0, { solid: false }).reel(forgottenCamera(), -3.6, 9.8, [0.6, 4.4]);
  stage.wall(96.4, 24, 2.4, (w) => w.put(noticeBoard(0, 1.5), 0, 0.36, 0, { y: 1.6, solid: false }).note('dock_league', 1.1, 0.38, { wall: true, y: 1.5 }).light(0, 3, 1.6, 0xffb060, 1.8, 6));
  street(stage, 81.6, 13, 3, (w) => w.put(cableDrum(0.75, 0.7, 0x2a2c2e), 0, 1.1, 15).put(cableDrum(0.6, 0.5, 0x7a3a24, true), 1.6, 1));
  street(stage, 106, 17.6, 3, (w) => w.put(loadedPallet('crates', 3), 0, 1.1, 12).put(cargoNet(1.2, 1.3, 0.9), 0, 1.1, 12, { solid: false }));
  stage.wall(104, 12.6, 3, (w) => w.put(palletStack(9, 2), 0, 1).put(foldingBarrier('Closed for lunch'), 1.6, 1.4, -20));

  // Forty suitcases in one straight row along the edge of the hold. Nobody has come for them yet.
  const kinds = ['leather', 'shell', 'vanity', 'duffel', 'trunk'] as const;
  const tones = [0x5a3a24, 0x3a5a6a, 0x8a3a30, 0x4a5a3a, 0x8a7a5a, 0x3a3a5a, 0x6a4a5a];
  const row = stage.spot(33, 10.62, 180);
  for (let n = 0; n < 40; n++) row.put(suitcase(n === 30 ? 'child' : kinds[(n * 7) % 5], n === 30 ? 0x3a6a9a : tones[(n * 5) % 7], n % 6), (n - 19.5) * 0.84, 0, (n % 3) - 1);
  row.note('dock_forty', 9, 0.9, { y: 0.03 });
  for (const x of [-11, 0, 11]) row.light(x, 2.6, 1.4, 0xffc080, 1.4, 7);
}

/** The day everybody came aboard: the board, the flags, the hours on the floor, three desks, and what was too large */
function embarked(stage: Stage): void {
  const up = { solid: false, over: true } as const;
  // Over the top of the stairs, so that it is the first thing anybody reads. The lower line knows more than Solaris.
  stage.spot(19.3, 14.55, -90, (s) => {
    const foot = 8.5;
    s.put(departures(3.9), 0, 0, 0, { ...up, abs: foot });
    const before = s.world(0, 0, 8);
    stage.keepSeen.push({ x: before.x, z: before.z, r: 9, high: true });
    const turn = (k: FlapLine, y: number, shown: (t: number, alert: number) => boolean): void => {
      let open = -1;
      s.actor(flapLine(k), 0, 0.27, 0, (o, t, dt, view) => {
        const want = shown(t, view.alert) ? 1 : 0;
        open = open < 0 ? want : open + Math.max(-dt * 3, Math.min(dt * 3, want - open));
        // The one that goes is out of the way before the next one falls
        const k = Math.max(0, open * 2 - 1);
        o.visible = k > 0.01;
        o.scale.y = Math.max(0.01, k);
      }, { ...up, abs: foot + y });
    };
    turn('calm', BOARD.arrivals, (_t, a) => a < 0.5);
    turn('alarm', BOARD.arrivals, (_t, a) => a >= 0.5);
    for (const i of [0, 1, 2] as const) turn(`puffin${i}`, BOARD.puffin, (t) => Math.floor(t / 7) % 3 === i);
  });
  // Mags hung them. They were meant to say something else.
  for (const [c, r, words, len, size] of [
    [27.4, 13.9, 'MIND THE STEP', 38, 1.7], [39.4, 13.7, 'ONE CASE EACH', 38, 1.7], [66.2, 17.4, 'TOMAS OWES ME TEN', 45, 1.7], [73.4, 18.4, 'I MEAN IT TOMAS', 31, 1.5],
    [86.8, 16.6, 'SEE YOU THERE', 37, 1.7], [101, 16.8, 'WIPE YOUR FEET', 38, 1.7],
  ] as const) stage.spot(c, r, -90).put(signalLine(words, len, 2, size), 0, 0, 0, { ...up, abs: 13.4 });
  for (const [i, [c, r, y]] of ([[24.4, 11.4, 14], [30.6, 9.4, 14.6], [33.4, 17.6, 14.4], [36.8, 10.2, 14.8], [41.8, 16.4, 14], [22.2, 16.8, 13.4], [57, 20.2, 12.3], [57, 23.4, 12.3], [62.4, 21.6, 14.8], [70.2, 17.6, 14.4], [64.6, 28.6, 13], [84.6, 17.8, 14.4], [90.6, 11.2, 14.8]] as const).entries()) stage.spot(c, r, i * 50).put(streamers(16, 5.4, i % 5), 0, 0, 0, { ...up, abs: y });
  // Nine hours, from the hatch to the desks
  for (const [k, c, r, a] of [[0, 107.6, 19.4, -96], [1, 87, 19.7, -84], [2, 77, 18.7, -92], [3, 64.4, 22.8, -88], [4, 46.6, 16.4, -70], [5, 37.2, 18.7, -86]] as const) {
    const p = stage.spot(c, r, 0).lay(queuePlate(k), 0, 0, 5.8, a).world(0, 0, 0);
    stage.keepSeen.push({ x: p.x, z: p.z, r: 3 });
  }
  for (const [k, c, r, a] of [[0, 71, 22.6, 62], [1, 61.2, 20.4, 4], [2, 99.8, 13.6, 78], [3, 84.4, 16.8, 96], [4, 35, 8.7, 2]] as const) stage.spot(c, r, 0).lay(boxPlace(k), 0, 0, 6.2, a);
  for (const [i, [c, r, w]] of ([[24.2, 11.2, 5], [30.4, 9.2, 5.6], [33.6, 18.2, 6], [36.6, 9.6, 4.6], [42, 16.6, 5], [57, 22.2, 6.4], [62.4, 21.8, 5], [70, 18, 5.4], [64.6, 28.4, 5.6], [84.6, 18.4, 5], [90.4, 11.6, 5.8], [17.4, 14.6, 5]] as const).entries()) stage.spot(c, r, i * 77).lay(confetti(i % 3), 0, 0, w);
  stage.spot(25.6, 11.4, 0).put(wetFloorSign(2), 0, 0, -30).put(label('IT IS STILL COMING DOWN. I GAVE UP IN YEAR 40. PATCH', 0.5, 0), 0, 0.22, -30, { y: 0.44, tip: -14, solid: false });
  for (const [k, c, r] of [[0, 26, 8.6], [1, 28.6, 7.2], [2, 31.4, 6.4]] as const) stage.wall(c, r, 3.2, (w) => {
    w.put(checkIn(k), 0, 1.6);
    if (k === 1) w.put(caseFrame(), 2.1, 2.5, -14, { solid: false });
    if (k === 2) w.put(label('CLOSED. NO QUESTIONS SO FAR. PATCH', 0.5, 2), -0.6, 1.94, 0, { y: 0.62, solid: false });
  });
  stage.wall(32.8, 21.5, 2, (w) => w.put(flagTable(), 0, 0.34, 0, { y: 0.72, solid: false }).note('dock_flags', 1.15, 0.38, { wall: true, y: 1.5 }).light(0, 3, 1.5, 0xffd8a8, 1.4, 5));

  // What did not fit in the frame
  stage.wall(90.4, 8.9, 9, (w) => {
    const loose = { solid: false } as const;
    w.put(heapBlock(9.6, 3.5), 0, 0.2);
    w.put(woodenCrate(1.9, 1.5, 1.3, 'Too large'), -0.8, 1.1, 3, loose).put(woodenCrate(1.7, 1.4, 1.3, 'Sent on'), 1.3, 1, -4, loose).put(woodenCrate(1.2, 0.9, 1, ''), 1.1, 1, 14, { ...loose, y: 1.4 });
    w.put(plushGiraffe(), -0.9, 1.1, 24, { ...loose, y: 1.5 }).put(fourPoster(), -3.4, 1.4, 8, loose).put(bicycle(0, 0x35586a), -3.4, 0.9, 12, { ...loose, y: 2.16 });
    w.put(canoe(), 3.1, 0.62, 0, { ...loose, y: 2.32, roll: 81 }).put(longClock(), 4.1, 1, -14, { ...loose, roll: -4 }).put(swanBoat(), 1.5, 1.2, 18, { ...loose, y: 2.42, roll: 6 });
    w.put(grandPiano(), 2.2, 2.5, -16, loose).put(tuba(), 2.4, 2.2, 40, { ...loose, y: 0.98 }).put(gramophone(), 1.8, 1.8, -24, { ...loose, y: 0.98 });
    w.put(engineersBath(), -2.1, 2.9, 12, loose).put(pottedPlant('palm', 0.36, 0x7a4a2c, 2), -2.3, 2.9, 0, { ...loose, y: 0.26, scale: 1.5 }).put(teddyBear(0x6a4a30, 3), 0.3, 2.7, 6, { ...loose, scale: 4 });
    w.put(rowingBoat(), -4.8, 0.6, 90, { ...loose, y: 2, tip: 0, roll: 74 });
    w.put(askingRope([[-5.4, 1.2], [-4.6, 3.4], [-2.2, 4.3], [0.6, 4.5], [3.2, 4.2], [5, 3], [5.4, 1.2]]), 0, 0, 0, loose).put(tooLargeSign(), -0.6, 4.9, 6, loose);
    w.note('dock_large', 0.7, 4.9, { y: 0.03 });
    w.light(-2.6, 3.4, 4.2, 0xffd0a0, 3, 8, [0, -0.5, -1]).light(2.4, 3.4, 4.2, 0xffd0a0, 3, 8, [0, -0.5, -1]).light(-0.4, 6.6, 3.4, 0xffd8b0, 2.4, 8, [0, -0.6, -1]);
  });
}

/** Side berth: the Swallow came in, hung out the bunting and never undocked */
function berth(stage: Stage): void {
  stage.wall(60.8, 32.4, 8.4, (w) => {
    w.put(shuttleSide(8, true, 'Swallow'), 0, 0.2).put(gangway(2.2, 0.62), 0, 1.95).put(bunting(6, 'Welcome aboard'), 0, 2.4, 0, { y: 4.4, solid: false, over: true });
    w.light(0, 2.4, 1.2, 0xffe0b0, 2.6, 6).light(-2.8, 3.2, 3, 0xffb060, 1.8, 7);
  });
  stage.wall(69, 30.4, 4, (w) => w.put(shuttleNose('Wren', false), 0, 0.2).light(0, 2.6, 5, 0x9ac8e0, 1.8, 7));
  stage.wall(67, 27.2, 2, (w) => w.put(luggageBarrow(), 0, 1, 80));
  stage.wall(61.6, 28.2, 2, (w) => w.put(luggagePile(4), 0, 0.9));
}

function ends(stage: Stage): void {
  // Harbour master's corner, by appointment of himself
  stage.wall(10.4, 22.8, 2.4, (w) => {
    w.put(chargingNook(), 0, 0.5).light(0, 2.4, 1.2, 0xffb060, 1.8, 6).put(label('HARBOUR MASTER. SHIPS IN: 0. SHIPS OUT: 0. NO ACCIDENTS. PATCH', 0.7, 2), 1.4, 0.36, 0, { y: 1.5, solid: false });
  });
  stage.wall(13.4, 8.4, 2, (w) => patchWasHere(w, -0.4, 1.1, 1, 'THIS FLOOR IS WET ON PURPOSE.'));
  stage.wall(4.4, 8.4, 3, (w) => w.put(container(6, LIVERY.aegis, 'open', 2), 0, 1.7));
  stage.wall(8, 6.8, 2, (w) => w.put(luggageBarrow(), 0, 1.1, 85));
  stage.wall(4.6, 22, 2.6, (w) => w.put(gasRack(4), -0.6, 0.4).put(hoseReel(), 1.2, 0.4, 0, { y: 1.2, solid: false }));
  // The box without a name, in the corridor nobody uses
  stage.wall(80.6, 21.6, 6.4, (w) => w.put(container(6, LIVERY.company, 'closed', 9), 0, 1.7).put(companyCamera(), 2.4, 0.4, 0, { y: 4.1, solid: false }).put(trafficCone(1), 3.6, 1.8));

  cradle(stage, 111, 13.2, { size: 2.2, seed: 5 });
  cradle(stage, 107.4, 21.6, { size: 1.5, seed: 9 });
  stage.wall(107, 14.4, 2, (w) => w.put(sparkingCables(3), 0, 0.4, 0, { y: 4, solid: false }).put(rubbleHeap(1.6, 2), 0, 1.1));
  stage.spot(110.4, 17.4, 40, (s) => s.put(slimePool(1.8, 1.4, 1), 0, 0, 0, { solid: false }).put(resinFloor(2.4, 2, 3), 1.8, 0.8, 0, { solid: false }));
  stage.wall(116, 13.6, 2, (w) => w.put(eggCluster(5, 2), 0, 1.1));
  stage.wall(112, 26.4, 3, (w) => w.put(container(6, LIVERY.meridian, 'open', 5, true), 0, 1.8, 6).put(crawlerMoult(1), 3.8, 1.8, 40));
  stage.wall(100.4, 9.4, 2.4, (w) => w.put(fallenGirder(2.6), 0, 1.2, 10));
  stage.wall(78.6, 13.6, 2, (w) => w.put(brokenFurniture(1), 0, 1, 20));
  stage.spot(20, 17.6, 0).put(shellCasings(3), 0, 0, 0, { solid: false });
  // A paper rocket came down on the girder of crane two, where nobody can sweep
  stage.spot(57, 22.8, 20).put(paperRocket(0xb8c4d0), 0, 0, 0, { abs: 13.75, tip: 20, solid: false, over: true });
  stage.spot(80, 14.4, 90).put(cagedLadder(6), 0, 0, 0, { solid: false });
}

function lamps(stage: Stage): void {
  const sodium = 0xffa850;
  for (const [i, [c, r]] of [[24.6, 13.8], [33, 9], [33, 18.6], [41.4, 14.6], [47, 16.6], [52.6, 21], [63, 22.6], [70.6, 20.4], [66, 11.4], [58.6, 11.4], [77.6, 18], [84, 15], [94, 11], [94, 21.8], [103.6, 17], [109.6, 19.6], [15.6, 12.4], [8, 10.8], [8, 19.2]].entries()) {
    const s = stage.spot(c, r, (c * 40) % 90);
    // One in three is a cold replacement: Patch ran out of the orange ones in year 90
    const cold = i % 3 === 1;
    s.put(highBay(3.4, 'lit', 0x2e3a40, cold ? 0xb8dcff : sodium), 0, 0, 0, { abs: 16.6, solid: false, over: true });
    s.light(0, 6.8, 0, cold ? 0x86b8e8 : sodium, cold ? 3 : 2.7, 13);
  }
  stage.spot(46, 12.9, 0).put(speakerCluster(), 0, 0, 0, { abs: 15.4, solid: false, over: true });
}

const THINGS: WallThing[] = [
  (w, _x, i) => w.put(loadedPallet((['cartons', 'sacks', 'drums', 'crates', 'tins'] as const)[i % 5], i, i % 3 === 0), 0, 0.85, (i % 5) * 4 - 8),
  (w, _x, i) => w.put(palletStack(4 + (i % 5), i), 0, 0.8),
  (w, _x, i) => w.put(gasRack(3, i), 0, 0.4),
  (w, _x, i) => w.put(bollard(0xa9781f, (i % 3) * 5), -0.3, 0.9).put(ropeCoil(0.34, 0xa08a5a), 0.4, 0.8),
  (w, _x, i) => w.put(wallNet(1.6, 1.8), 0, 0.1, 0, { y: 1.9, solid: false }).put(hoseCoil(0.36, [0x2a2c2e, 0x6a2620][i % 2]), 0, 0.7),
  (w, _x, i) => w.put(woodenCrate(0.9, 0.8, 0.8, `${418 + i}`), 0, 0.75, (i % 5) * 5 - 10).put(woodenCrate(0.6, 0.5, 0.55, ''), 0.05, 0.75, 20, { y: 0.8, solid: false }),
  (w, _x, i) => w.put(handTruck([0x8a3a28, 0x3a5a6a, 0x6a6a3a][i % 3]), 0, 0.5, 10).put(carton(0.5, 0.4, 0.4, i % 6), 0.55, 0.6, 12),
  (w, _x, i) => w.put(cableDrum(0.55, 0.5, [0x2a2c2e, 0x7a3a24, 0x2a4a5a][i % 3], i % 2 === 0), 0, 0.85, i * 13),
  (w, _x, i) => w.put(riggingRack(i), 0, 0.02, 0, { y: 1.7, solid: false }).put(sackPile(2, 0x8a7a5a, i % 5), 0, 0.7),
  (w, _x, i) => w.put(tripodLamp(i % 2 === 0), 0, 0.7, (i % 5) * 14 - 28),
  (w, _x, i) => w.put(flatTrailer(1.8, [0x3a4f4c, 0x8a5a24][i % 2], false), 0, 0.9, 90).put(luggagePile(i), 0, 0.9, 0, { y: 0.42, scale: 0.8, solid: false }),
];

/** Three coats in three bays: blue, mustard, and the red lead nobody painted over */
const LOOKS: FreightLook[] = [
  { paint: 0x3f5562, old: 0x7a6a44, upper: 0x37434a, frame: 0x26323a, accent: 0xb07c22 },
  { paint: 0x7a6838, old: 0x46565e, upper: 0x3a4246, frame: 0x2c3236, accent: 0xb07c22 },
  { paint: 0x6a3a2e, old: 0x46565e, upper: 0x384044, frame: 0x2a3034, accent: 0xb07c22 },
];

export const dock: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    plaza: { name: 'plate', colors: [0x46525a] },
    hive: { name: 'concrete', colors: [0x5a5e5c] },
    bridge: { name: 'tread', colors: [0x4a4e4c] },
    sanctum: { name: 'boards', colors: [0x5e452c] },
  },
  edges: { face: { name: 'corrugated', colors: [0x46525a] }, cap: 0x5a605c, nosing: 0xc08a2c, glow: 0.3 },
  rooms: [...ROOMS, ...UP],
  dust: 0.45,
  mood: {
    hemiSky: 0x86a8c8, hemiGround: 0x2e2c2a, hemi: 0.72,
    keyColor: 0xb4d0ec, key: 0.8, rimColor: 0x6aa4d0, rim: 0.7,
    fogColor: 0x122030, fogDensity: 0.003, haze: 0.0026,
    lampColor: 0xffb468, lampAccent: 0x78b4dc, lamp: 0.44,
    env: { top: 0x6a90b0, side: 0x4c5058, floor: 0x1a1e22, intensity: 0.55 },
    grade: { shadows: 0x081626, highlights: 0xfff0d8, saturation: 1.06, contrast: 1.12, exposure: 1.02 },
  },
  *dress(stage) {
    yield freightWalls(stage, { looks: LOOKS, words: ['LONG DOCK', 'BAY TWO', 'STAND CLEAR', 'BAY THREE'] });
    yield rooms(stage);
    yield upstairsWindows(stage, UP, 0.34);
    yield crane(stage);
    yield bays(stage);
    yield embarked(stage);
    yield berth(stage);
    yield ends(stage);
    yield lamps(stage);
    const over = trussCeiling(stage, { paint: 0x3a464c, roof: 0x222c32, glow: 0xffb060, rooflights: 0.05, hoists: 3, signs: ['Bay one', 'Bay two', 'Bay three'] });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, THINGS, { every: [1, 2], z: 0.3 });
  },
};
