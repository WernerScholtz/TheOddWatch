import { observationBench, plaque } from '../props/commandFittings';
import { breakerBoard, fuseBoard, statusBoard, voicePipes } from '../props/commandMachines';
import { bridgeStool, consoleCurved, consoleStanding, consoleWall, telegraph } from '../props/commandStations';
import { brokenFurniture, burstPipe, fallenGirder, rubbleHeap, scorchMark, shellCasings, sparkingCables, tornHull } from '../props/damage';
import { anvil, deckChair, engineersBath, flywheel, flywheelStand, foundrySign, furnace, ingots, ironPlatform, pigBed, tongsRack, turbine, weldScreen, workBench } from '../props/foundry';
import { cableDrum, gasRack, loadedPallet, trafficCone } from '../props/freight';
import { clockingIn, firePoint, hoseReel } from '../props/freightDock';
import { handTruck } from '../props/freightVehicles';
import { pottedPlant } from '../props/gardenGrowing';
import { parasol } from '../props/streetFurniture';
import { crawlerMoult, eggCluster, resinFloor, slimePool } from '../props/hive';
import { armchair, floorLamp, rug, sideTable } from '../props/home';
import { washingLine } from '../props/homeClothes';
import { cot } from '../props/hospital';
import { officeFiling } from '../props/office';
import { label, mopAndBucket } from '../props/patch';
import { almostRightRepair, sparePartsTray } from '../props/patchNook';
import { chessBoard, coatHooks, crewMug, orangeGauntlets, paperRocket, personalBit } from '../props/people';
import { scrapAnimal } from '../props/scrapAnimals';
import type { Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { M } from '../stage/matter';
import { burrowGrowth } from '../walls/burrow';
import { ductCeiling, highBay, resinCeiling, speakerCluster, trussCeiling } from '../walls/ceilings';
import { type FreightLook, freightWalls } from '../walls/freight';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, cradle, homely, patchWasHere, upstairs, upstairsWindows } from './scenes';

/**
 * Magma Smelter: the engine house. Everybody who ever worked here fell in love with a flywheel. She has turned for two
 * hundred and twelve years, and four percent of what she makes goes somewhere nobody will talk about.
 */

type XY = [number, number];
const WHEEL: XY = [37.2, 18.2];
const YARD: XY = [24, 26.5];
/** Flat roof of the engine house between the crossings, where the bath is */
const ROOF = 8.2;

const ROOMS: RoomWish[] = [
  { id: 'control', at: [69.2, 26.5], w: 6.4, h: 2.8, sill: 0.4, floor: 0, depth: 4.2, roomW: 8, roomH: 3.2 },
  { id: 'oona', at: [67, 32.4], w: 4.2, h: 2.6, depth: 3.8, roomW: 5.8, roomH: 3 },
  { id: 'boots', at: [47.6, 31.4], w: 4, h: 2.6, depth: 3.4, roomW: 5.4, roomH: 3 },
  { id: 'tea', at: [16.4, 22.8], w: 4.2, h: 2.6, depth: 3.6, roomW: 5.8, roomH: 3 },
];
const UP: RoomWish[] = [upstairs('u1', 66.6, 20.4, 3)];

function rooms(stage: Stage): void {
  stage.room('control', (r) => {
    const w = homely(r, { wall: 0x4a6058, floor: M.ceramic(0x5a5648), frame: 0x2a241e, lamp: 0xffe0b0, power: 3, proud: 0.34 });
    r.put(consoleCurved('power', 'stars', 'radio', 4), 0, -1.9, 180).put(bridgeStool(), -0.9, -2.9, 30).put(bridgeStool(), 1, -2.9, -20).put(crewMug('Ruth'), 1.5, -0.3, 20, { y: 0.42, solid: false });
    w.back(breakerBoard(5, [3]), -2.2, 0);
    w.back(statusBoard('Engine house', [['Bertha', 'Turning', 0], ['Turbine 1', 'Purring', 0], ['Turbine 2', 'Purring', 0], ['Lost', '4.0 percent', 2]]), 1.2, 1.9);
    r.light(0, 1.6, -2.2, 0x9ad0c0, 1.6, 4);
  });
  stage.room('oona', (r) => {
    const w = homely(r, { wall: 0x7a5a3a, floor: M.wood(0x4a3422), frame: 0x2a241e, lamp: 0xffc070, power: 3, proud: 0.34 });
    r.put(cot(0x8a4a2a, false), -1.8, -2.8, 90).put(rug(2, 1.3, 'kilim'), 0, -1.6, 0, { solid: false }).put(workBench(), 1.3, -3.2).put(orangeGauntlets(), 1.5, -2.95, 14, { y: 0.92, solid: false }).put(floorLamp(0xb06a3a), -0.4, -3.2);
    w.left(coatHooks(1.2, 3), 1.6, 1.7);
  });
  stage.room('boots', (r) => {
    const w = homely(r, { wall: 0x5a5444, floor: M.steel(0x3a3a3a, { wear: 0.7 }), frame: 0x2a241e, lamp: 0xffc890, power: 2.4, proud: 0.34 });
    r.put(observationBench(2), 0, -1.6, 180).put(officeFiling(2), 1.9, -3).put(personalBit('lunchbox'), 0.5, -1.6, 20, { y: 0.48, solid: false });
    w.back(coatHooks(2.2, 8), -0.6, 1.7);
  });
  stage.room('tea', (r) => {
    const w = homely(r, { wall: 0x8a7a54, floor: M.ceramic(0x6a6050), frame: 0x2a241e, lamp: 0xffc080, power: 2.8, proud: 0.34 });
    r.put(sideTable(0x5a3a22), 0, -1.9).put(chessBoard(6, false), 0, -1.9, 0, { y: 0.56, solid: false }).put(armchair(0x3a5a4e, true), -1.1, -2.1, 60).put(armchair(0x7a3a2a, true), 1.1, -2.1, -60).put(pottedPlant('fern', 0.22, 0x7a4a2c, 2), 2.1, -2.9);
    w.back(plaque(['Not during', 'a pour'], 0.8), 0, 1.8);
  });
}

/** Bertha: the picture of this map, and the reason why anybody is still warm */
function wheel(stage: Stage): void {
  const up = 4.4;
  stage.spot(...WHEEL, 90, (s) => {
    s.put(flywheelStand(5.2, up + 2.3), 0, 0, 0, { abs: up, solid: false, over: true });
    s.actor(flywheel(5.2), 0, 0, 0, (o, t) => void (o.rotation.z = -t * 0.55), { abs: up, over: true });
    for (const [q, no] of [[1, 1], [-1, 2]] as const) {
      s.put(ironPlatform(8.4, 4.4, up + 0.5), 0, q * 7.4, 90, { abs: up - 1.75, solid: false, over: true });
      s.put(turbine(7, no === 1 ? 0x24463e : 0x5a2e22, no), 0, q * 6.9, q > 0 ? -90 : 90, { abs: up - 1.75, solid: false, over: true });
    }
    s.light(0, 11, 0, 0xffd8a0, 4, 14).light(3.4, 7, 5, 0xffc080, 3.4, 11).light(3.4, 7, -5, 0xffc080, 3.4, 11);
    s.hum('pump', 0, 0, 1, up).hum('transformer', 0, 7, 0.7, up);
    s.put(paperRocket(0xb8573a), 1.6, 7.6, 60, { abs: up + 1.75, solid: false, over: true });
  });
  // The card stands where one can still read it
  stage.spot(39.6, 24.6, 180, (s) => s.note('smelter_wheel', 0, 0.2, { y: 0.03 }).put(foundrySign('gloves'), 1.4, -0.1, 0, { y: 1.05, solid: false }));
}

/** Yard with the great furnace, and what was cast here on the last day */
function yard(stage: Stage): void {
  stage.spot(...YARD, 90).put(furnace(5.8, 13, true), 0, 0, 0, { solid: false });
  for (const [c, r, yaw, n, lit] of [[24.6, 20.4, 60, 9, true], [25, 33, -60, 8, false]] as const) stage.spot(c, r, yaw).put(pigBed(n, lit, r | 0), 0, 0, 0, { solid: false });
  stage.wall(18.6, 23, 2, (w) => w.put(tongsRack(2), 0, 0.5));
  stage.wall(18.6, 30.4, 3, (w) => w.put(ingots(5), -0.6, 0.9).put(ingots(3, 0x8a6a3a), 0.8, 0.9, 8).put(foundrySign('hot'), 0, 0.36, 0, { y: 2.1, solid: false }));
  stage.wall(29.6, 33.6, 3, (w) => w.put(anvil(), 0, 0.9, 20).put(weldScreen(), 1.6, 1.2, -10));
  stage.wall(20.6, 14, 3, (w) => w.put(gasRack(5), 0, 0.5).put(firePoint(), 1.6, 0.5));
  stage.wall(20.6, 38.6, 3, (w) => w.put(loadedPallet('sacks', 2), 0, 1).put(handTruck(0x8a3a28), 1.4, 0.7, 14));
}

/** The roof of the engine house: warm from below, and out of the way of Mr Crane */
function roof(stage: Stage): void {
  stage.spot(52.2, 21.4, 70, (s) => {
    const at = { abs: ROOF, solid: false, over: true };
    s.put(engineersBath(), -1.2, 1.4, 20, at).put(parasol(1.5, 0xb8a987, 0x9a4f24), 0.4, 1.6, 0, at).put(deckChair(), 1.6, 1.4, -14, at).put(deckChair(0x2c4a5a), 2.8, 1.2, 8, at).put(sideTable(0x5a3a22), 2.2, 0.6, 0, at);
    s.put(washingLine(5, 4), 0.6, -1, 0, at).put(pottedPlant('monstera', 0.3, 0x8a5636, 2), -2.8, 1.6, 0, at);
    s.light(0.4, 10.4, 1.8, 0xffc070, 2.6, 7);
  });
  stage.spot(52.4, 32, 100, (s) => {
    const at = { abs: ROOF, solid: false, over: true };
    s.put(washingLine(6, 9), 0, 0.4, 0, at).put(cableDrum(0.8, 0.7, 0x5a3a24), 3, 0.6, 20, at).put(deckChair(0x5a6a3a), -2, 1.6, 12, at);
  });
}

function works(stage: Stage): void {
  // Round the core
  stage.wall(66.4, 21, 3.4, (w) => w.put(consoleWall(2.6, 'power', 3), 0, 0.42).note('smelter_log', 1.7, 0.5, { wall: true, y: 1.5 }));
  stage.wall(68.8, 22.8, 2.4, (w) => w.put(fuseBoard(), 0, 0.36, 0, { solid: false }));
  stage.wall(68.8, 30.6, 2.4, (w) => w.put(voicePipes(4), 0, 0.36, 0, { solid: false }).note('smelter_four', 1, 0.38, { wall: true, y: 1.6 }));
  stage.wall(62, 34.4, 3, (w) => {
    patchWasHere(w, -0.4, 1, 2, 'BERTHA: OILED. WEDNESDAY.');
    w.put(sparePartsTray(), 1.4, 0.8).note('smelter_patch', 0.6, 0.38, { wall: true, y: 1.5 });
  });
  stage.wall(57.8, 21, 2, (w) => w.put(telegraph(3), 0, 0.9));
  // Middle yard and both banks
  stage.wall(48.6, 22.4, 3, (w) => w.put(consoleStanding(), 0, 0.8).put(scrapAnimal('beetle'), 0.5, 0.75, 40, { y: 1.32, solid: false }));
  stage.wall(50.4, 29.6, 2, (w) => w.note('smelter_bath', 0, 0.38, { wall: true, y: 1.6 }).put(mopAndBucket(1), 0.9, 0.7));
  stage.wall(44, 4, 4, (w) => w.put(cableDrum(0.9, 0.8, 0x5a3a24), 0, 1).put(ingots(4), 1.8, 0.9));
  stage.wall(51, 13, 3, (w) => w.put(clockingIn(), -0.4, 0.36, 0, { y: 1.45, solid: false }).put(observationBench(2), 1, 0.8));
  stage.wall(57, 38.8, 3, (w) => w.put(hoseReel(), 0, 0.4, 0, { y: 1.2, solid: false }).put(almostRightRepair(1), 1.2, 0.8));
  stage.wall(41, 45.8, 2.4, (w) => w.put(burstPipe(), 0, 0.4, 0, { solid: false }).put(scorchMark(2), 0, 1.5, 0, { solid: false }));
  // The furnace doors, opened from the inside
  stage.wall(12, 7, 2, (w) => w.put(tornHull(1.6), 0, 0.4, 0, { y: 1.5, solid: false }).put(rubbleHeap(1.8, 2), 0.4, 1.1));
  stage.wall(12, 46, 2, (w) => w.put(fallenGirder(2.8), 0, 0.9, 10).put(sparkingCables(3), 0, 0.4, 0, { y: 3.4, solid: false }));
  stage.wall(12, 31.6, 2, (w) => w.put(brokenFurniture(1), 0, 1.1, 20));
  cradle(stage, 8.4, 22.6, { size: 1.6, seed: 6 });
  cradle(stage, 8.8, 47, { size: 1.9, seed: 12 });
  stage.wall(9, 6.6, 2, (w) => w.put(eggCluster(4, 2), 0, 1).put(crawlerMoult(1), 1.4, 1.2, 30));
  for (const [c, r, k] of [[10.4, 27.4, 1], [10.6, 11, 2], [10.6, 42.6, 3]] as const) stage.spot(c, r, k * 60, (s) => s.put(slimePool(1.6, 1.2, k), 0, 0, 0, { solid: false }).put(resinFloor(2.4, 1.8, k + 2), 1.3, 0.6, 0, { solid: false }));
  stage.spot(30.6, 27.4, 0).put(shellCasings(2), 0, 0, 0, { solid: false });
}

function lamps(stage: Stage): void {
  for (const [i, [c, r]] of [[8, 11], [8, 27], [8, 42.6], [16.4, 10.6], [16, 27.6], [16.6, 42.4], [22, 19.4], [22, 34], [30.6, 26.5], [43.6, 26.5], [47.4, 26.5], [27, 8.4], [41, 7], [49.6, 10.4], [46.4, 15], [57.6, 16.4], [56.6, 38], [61, 23], [61, 30]].entries()) {
    const s = stage.spot(c, r, c * 30);
    const cold = i % 5 === 4;
    const glow = cold ? 0xa8d8e0 : 0xffc888;
    s.put(highBay(3, i === 1 ? 'dead' : i === 7 ? 'faulty' : 'lit', 0x24463e, glow), 0, 0, 0, { abs: 14.8, solid: false, over: true });
    s.light(0, 6.2, 0, cold ? 0x84c0d0 : glow, i === 1 ? 0.6 : 3, 12);
  }
  stage.spot(44, 20, 0).put(speakerCluster(), 0, 0, 0, { abs: 14, solid: false, over: true });
}

const THINGS: WallThing[] = [
  (w, _x, i) => w.put(ingots(2 + (i % 4), [0x6a6c6c, 0x8a6a3a, 0x7a6a58][i % 3]), 0, 0.85, (i % 5) * 4 - 8),
  (w, _x, i) => w.put(consoleStanding(), 0, 0.6).put(label(['DUSTED', 'DO NOT PRESS', 'PRESSED ONCE'][i % 3], 0.3, i % 3), 0, 0.12, 0, { y: 1.8, solid: false }),
  (w, _x, i) => w.put(gasRack(3, i), 0, 0.4).put(trafficCone(i % 3), 0.9, 0.7),
  (w) => w.put(observationBench(2), 0, 0.7),
  (w, _x, i) => w.put(cableDrum(0.6, 0.6, [0x5a3a24, 0x2c4a44][i % 2]), 0, 0.7, (i % 4) * 20),
  (w, _x, i) => w.put(tongsRack(i + 4), 0, 0.5),
  (w, _x, i) => w.put(pottedPlant((['fern', 'spider', 'monstera'] as const)[i % 3], 0.24, 0x7a4a2c, i % 4), 0, 0.6),
  (w, _x, i) => w.put(loadedPallet((['drums', 'crates'] as const)[i % 2], i, false), 0, 0.85, (i % 5) * 4 - 8),
  (w, _x, i) => w.put(foundrySign((['hot', 'gloves', 'water'] as const)[i % 3]), 0, 0.12, 0, { y: 2.1, solid: false }).put(anvil(), 0, 0.8, (i % 5) * 20),
];

/** An engine house that was painted every spring: bottle green, cream and brass */
const LOOKS: FreightLook[] = [
  { paint: 0x24463e, old: 0x9a917c, upper: 0x5c5a4c, frame: 0x2a241e, accent: 0xa8823c },
  { paint: 0x8a8268, old: 0x24463e, upper: 0x545244, frame: 0x24302c, accent: 0xa8823c },
  { paint: 0x5a2e22, old: 0x24463e, upper: 0x5c5a4c, frame: 0x2a241e, accent: 0xa8823c },
];

export const smelter: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'slag', grime: 0.3 },
    smelter: { name: 'plate', colors: [0x3e4642], grime: 0.3 },
    plaza: { name: 'tread', colors: [0x4a463c] },
    bridge: { name: 'grating' },
    sanctum: { name: 'encaustic', colors: [0x24463e, 0x9a8f74, 0x6a3424, 0xa8823c], grime: 0.2 },
  },
  edges: { face: { name: 'rivets', colors: [0x2c4840] }, cap: 0x2a241e, nosing: 0xa8823c, glow: 0.35 },
  rooms: [...ROOMS, ...UP],
  dust: 0.2,
  mood: {
    hemiSky: 0xa0b8b8, hemiGround: 0x5a3a20, hemi: 0.95,
    keyColor: 0xd0e0e0, key: 0.9, rimColor: 0xffa460, rim: 0.5,
    fogColor: 0x16191a, fogDensity: 0.003, haze: 0.0026,
    lampColor: 0xffc080, lampAccent: 0x80c0c8, lamp: 0.44,
    env: { top: 0x6a8c8c, side: 0x5c5040, floor: 0x34200f, intensity: 0.55 },
    grade: { shadows: 0x0c1616, highlights: 0xfff0d4, saturation: 1.06, contrast: 1.13, exposure: 1.02 },
  },
  *dress(stage) {
    const { cols, rows } = stage.map;
    const pier = (b: { x: number; z: number }): boolean => Math.hypot(b.x / 3.2 + cols / 2 - YARD[0], b.z / 3.2 + rows / 2 - YARD[1]) < 2.8;
    yield freightWalls(stage, { where: (b) => !pier(b), looks: LOOKS, words: ['ENGINE HOUSE', 'TURBINE ONE', 'MIND BERTHA', 'STEAM'] });
    yield rooms(stage);
    yield upstairsWindows(stage, UP, 0.34);
    yield wheel(stage);
    yield yard(stage);
    yield roof(stage);
    yield works(stage);
    yield lamps(stage);
    yield ductCeiling(stage, { level: 'roofs', paint: 0x2c4840, duct: 0x8a8268, pipes: [0x5a2e22, 0xa8823c], glow: 0xffd8a8, tubes: true });
    const over = trussCeiling(stage, { paint: 0x33443e, roof: 0x2a2e2a, glow: 0xffd090, rooflights: 0.04, hoists: 3, signs: ['Turbines', 'Engine house', 'Mind Bertha'], foundry: true });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, THINGS, { every: [1, 2], z: 0.3, where: (b) => !pier(b) });
  },
};
