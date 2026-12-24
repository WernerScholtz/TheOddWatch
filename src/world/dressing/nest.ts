import { bedsideCabinet } from '../props/medicalWard';
import { brokenFurniture, rubbleHeap, scorchMark, shellCasings, sparkingCables, tornHull } from '../props/damage';
import { suitcase } from '../props/freight';
import { pottedPlant } from '../props/gardenGrowing';
import { crawlerMoult, eggCluster, hangingPod, resinFloor, slimePool } from '../props/hive';
import { cradleNest, greatNest, nestHalfBuilt, nestInDrawer, nestInPram, nestInSuitcase, nestOnDesk, plushSquid, softPile, teddyBear } from '../props/hiveNests';
import { blanketHeap, floorLamp, sideTable } from '../props/home';
import { paperMoon } from '../props/mending';
import { tinStack } from '../props/homeKitchen';
import { cot } from '../props/hospital';
import { companyCamera, companyChair, companyCrate, companyDesk, companyDeskBits, companyFiling, companyLamp, forgottenCamera } from '../props/office';
import { mopAndBucket } from '../props/patch';
import { bootGroove, chargingNook } from '../props/patchNook';
import { clipboard, craneItems, crewMug, paperRocket, pimDrawing } from '../props/people';
import { scrapAnimal } from '../props/scrapAnimals';
import { lullabySpeaker } from '../props/speaker';
import { brokenShell, burrowCutCorridor, containmentCylinder, observationWindow, pencilTallies, reelTapeRecorder, sampleDrawers, sealedGreyCrate } from '../props/vault';
import type { RoomSpot, Stage, WallBay } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { M } from '../stage/matter';
import type { Model } from '../stage/model';
import { burrowGrowth, burrowWalls } from '../walls/burrow';
import { resinCeiling, slabCeiling, speakerCluster } from '../walls/ceilings';
import { companyWalls } from '../walls/company';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, cradle, patchWasHere } from './scenes';

/**
 * The burrows: the deck that is not on the plan. Four white halls of the company, and everything the hive dug between
 * them. It looks like a nightmare until one sees what they are building: beds, dozens of them, under every loudspeaker.
 */

/** The company's halls: tile and half-axes */
const WHITE: Array<[number, number, number, number]> = [[30, 7, 6.4, 4.6], [52, 9, 5.4, 4.2], [61, 35, 5, 6.4], [45, 27, 10.4, 9.4]];

const ROOMS: RoomWish[] = [
  { id: 'corridor', at: [22, 45.6], w: 6.4, h: 3, sill: 0.1, floor: 0, depth: 4.6, roomW: 8, roomH: 3.2 },
  { id: 'crane', at: [21.8, 27.6], w: 5.4, h: 2.8, depth: 4.2, roomW: 7, roomH: 3 },
  { id: 'wait', at: [30, 2.4], w: 6, h: 2.8, depth: 4, roomW: 7.6, roomH: 3.2 },
  { id: 'records', at: [54.6, 5.2], w: 4.4, h: 2.7, depth: 3.8, roomW: 6, roomH: 3 },
  { id: 'lab', at: [66, 34.4], w: 4.6, h: 3.2, depth: 3.4, roomW: 5.6, roomH: 3.6 },
  { id: 'booth', at: [36.4, 20.4], w: 4.4, h: 2.2, sill: 0.9, floor: 0, depth: 3.6, roomW: 5.6, roomH: 3 },
  { id: 'patch', at: [52.6, 34], w: 4, h: 2.6, depth: 3.6, roomW: 5.4, roomH: 3 },
];

const clean = (color: number): ReturnType<typeof M.ceramic> => M.ceramic(color, { rough: 0.3, wear: 0.02 });
function white(r: RoomSpot, power = 1.9, tone = 0x92989c): void {
  r.shell({ wall: clean(tone), floor: clean(0x7a8084), ceiling: clean(0x9a9ea2), frame: clean(0x8a9094), proud: 0.2 });
  r.light(0, r.h - 0.3, -r.depth * 0.45, 0xeaf2ff, power, 7);
}

function rooms(stage: Stage): void {
  // Lights on, desk, one plant, nobody. The burrow went through it like a spoon.
  stage.room('corridor', (r) => {
    white(r, 2.8, 0x9a9ea2);
    r.put(companyDesk(), 1.6, -2.9, 180).put(companyChair(), 1.6, -3.8).put(companyDeskBits(), 1.6, -2.9, 180, { y: 0.76, solid: false }).put(companyLamp(), 2.2, -2.9, 0, { y: 0.76, solid: false });
    r.put(pottedPlant('monstera', 0.24, 0xb4b8ba, 1), -2.8, -4.2).put(pottedPlant('monstera', 0.24, 0xb4b8ba, 1), 3.8, -4.2).put(mopAndBucket(0), -1.3, -2.6, 30);
    r.light(-2.4, 2.6, -2.4, 0xeaf2ff, 2, 6);
  });
  // A man who told everybody he had gone to bed
  stage.room('crane', (r) => {
    white(r, 1.2, 0x868c90);
    r.put(cot(0x6a7074, false), -2.3, -2.9, 90).put(bedsideCabinet(0x8a9094, true), -2.6, -1.3, 90).put(crewMug('Oona'), -2.5, -1.3, 40, { y: 0.72, solid: false });
    for (let i = 0; i < 22; i++) r.put(tinStack((['beans', 'soup', 'peaches', 'fish'] as const)[i % 4], 3 + ((i * 5) % 5)), 0.4 + (i % 8) * 0.34, -3.85 + Math.floor(i / 8) * 0.3, (i * 37) % 60, { solid: false });
    r.put(companyDesk(), 1.7, -1.9, 200).put(companyChair(), 1.5, -2.7, 10).put(companyLamp(), 2.3, -2, 0, { y: 0.76, solid: false }).put(scrapAnimal('horse'), 1.3, -1.7, -30, { y: 0.76, scale: 1.4, solid: false });
    r.put(pencilTallies(), -0.8, -4.18, 0, { y: 1.7, solid: false }).put(pimDrawing(4), -3.46, -2.4, 90, { y: 1.6, solid: false }).put(craneItems('suits'), 3, -3.6);
    r.light(2, 1.7, -2, 0xffd8a0, 1.8, 4).reel(forgottenCamera(), 0, 1.1, [0, -1.6]);
  });
  stage.room('wait', (r) => {
    white(r);
    for (let i = 0; i < 6; i++) r.put(companyChair(), -2.6 + i * 1.04, -3.4);
    r.put(clipboard(), -0.5, -3.3, 20, { y: 0.48, solid: false }).put(pottedPlant('monstera', 0.24, 0xb4b8ba, 1), 3.2, -3.4).put(companyCamera(), -3.2, -3.5, 30, { y: 2.7, solid: false });
    r.put(teddyBear(0x5e4128, 2), 2.6, -3.3, -20, { y: 0.46, solid: false });
  });
  stage.room('records', (r) => {
    white(r, 2.2);
    r.put(sampleDrawers(), -1.7, -3.2).put(companyFiling(), 0.2, -3.3).put(companyFiling(), 1.2, -3.3).put(companyDesk(), 0.6, -1.7, 180).put(reelTapeRecorder(), 0.6, -1.7, 180, { y: 0.76, solid: false });
  });
  stage.room('lab', (r) => {
    white(r, 1.8);
    r.put(containmentCylinder('cracked', 3.2), -1.7, -1.9).put(containmentCylinder('whole', 3.2), 0, -2.3).put(containmentCylinder('empty', 3.2), 1.7, -1.9);
    r.light(0, 1.6, -1.4, 0xa890d8, 1.6, 5);
  });
  // Two chairs, to watch from. They were sat in.
  stage.room('booth', (r) => {
    white(r, 1.6, 0x8a9094);
    r.put(companyChair(), -0.7, -1.4).put(companyChair(), 0.7, -1.5, -14).put(companyFiling(), 2.2, -2.8).put(clipboard(), 0.6, -0.5, 10, { y: 0.02, solid: false });
  });
  stage.room('patch', (r) => {
    white(r, 1.8);
    r.put(chargingNook(), -0.8, -3).put(mopAndBucket(1), 1.4, -2.4, 40).put(nestInDrawer(), 0.9, -2.9);
    r.light(-0.8, 1.7, -2, 0xffd080, 1.6, 4);
  });
}

/** What all of this was for: beds. A ring of them round the pillar with the loudspeakers, and one that is not finished */
function nursery(stage: Stage): void {
  stage.spot(22, 21.6, 0, (s) => {
    arc(s, 4.4, 0, 315, 8, (t, i) => {
      if (i === 5) t.put(nestHalfBuilt(1.5, 3), 0, 0, 180);
      else t.put(cradleNest(1.2 + (i % 3) * 0.14, i + 2), 0, 0, 180);
      if (i % 2 === 0) t.light(0, 1.6, 0.6, 0xffb060, 2.4, 6);
    });
    for (const a of [40, 160, 280]) s.put(lullabySpeaker('large'), Math.sin((a * Math.PI) / 180) * 2.3, Math.cos((a * Math.PI) / 180) * 2.3, a, { y: 4.4, solid: false, over: true });
    s.hum(stage.mended ? 'song' : 'lullaby', 0, 2.6, 1.2, 4.4);
    if (stage.mended) {
      // The whole song, with the light on, and everybody who was small has been tucked in
      arc(s, 4.4, 0, 315, 8, (t, i) => {
        t.put(blanketHeap([0x6a5a7a, 0x8a5a44, 0x4a6a6a, 0x8a7a44][i % 4], 1, i), 0, 0, i * 40, { y: 0.42, solid: false }).light(0, 1.4, 0, 0xffb868, 2.4, 6);
        if (i % 2) t.put((i % 4 === 1 ? teddyBear : plushSquid)(), 0.5, 0.6, 200, { y: 0.5, solid: false });
      });
      for (const [a, c, y] of [[20, 0xffb060, 6.6], [70, 0xe8a0a0, 7.4], [130, 0xa8c0f0, 6.8], [190, 0xffc878, 7.6], [250, 0xc0a0e8, 6.7], [310, 0xffb060, 7.2]] as const) {
        const [x, z] = [Math.sin((a * Math.PI) / 180) * 5.4, Math.cos((a * Math.PI) / 180) * 5.4];
        s.actor(paperMoon(c), x, z, a, (o, t) => void ((o.position.y = Math.sin(t * 0.5 + a) * 0.12), (o.rotation.y = Math.sin(t * 0.23 + a) * 0.6)), { y, over: true });
      }
    }
    s.put(paperRocket(0xb8573a), 1.2, 2.4, 30, { y: 6.2, solid: false, over: true });
  });
  for (const [c, r, seed, size] of [[17, 23.4, 21, 1.5], [18.6, 26, 22, 1.3], [27.6, 18.8, 23, 1.6], [21, 17.2, 24, 1.4]] as const) stage.wall(c, r, 2, (w) => w.put(cradleNest(size, seed), 0, 1.4, 180).light(0, 2, 1.6, 0xffb060, 2.6, 7));
  stage.wall(28.4, 26, 2.4, (w) => w.put(softPile(4, 8), 0, 1.1).put(suitcase('leather', 0x5a3a24, 1), 1.2, 0.8, 20));
  stage.wall(25.4, 27, 1.6, (w) => w.note('nest_horse', 0, 0.5, { wall: true, y: 1.5 }));
  stage.wall(18.6, 27.2, 1.6, (w) => w.note('nest_crane', 0, 0.5, { wall: true, y: 1.5 }));
}

/** The white halls */
function company(stage: Stage): void {
  // Reception: an island of chairs, all facing a desk with nobody behind it
  stage.spot(30, 7.4, 180, (s) => {
    for (let i = 0; i < 8; i++) s.put(companyChair(), -2 + (i % 4) * 1.3, 1 + Math.floor(i / 4) * 1.4, 180 + (i === 6 ? 40 : 0));
    s.put(companyDesk(), 0, -1.8).put(companyDeskBits(), 0, -1.8, 0, { y: 0.76, solid: false }).put(companyLamp(), 0.6, -1.8, 0, { y: 0.76, solid: false }).put(pottedPlant('monstera', 0.24, 0xb4b8ba, 1), 2.4, -1.8);
  });
  stage.wall(25.2, 4.2, 1.6, (w) => w.note('nest_form', 0, 0.3, { wall: true, y: 1.5 }));
  // Tapes that nobody labelled
  stage.wall(49, 5.8, 2, (w) => w.put(sampleDrawers(), 0, 0.5));
  stage.wall(57, 6.6, 1.6, (w) => w.note('nest_tape', 0, 0.3, { wall: true, y: 1.5 }));
  stage.spot(52, 9, 20, (s) => s.put(sealedGreyCrate(), 0, 0).put(sealedGreyCrate(), 1.3, 0.3, 12).put(sealedGreyCrate(), 0.5, 0.1, 4, { y: 0.75, solid: false }).put(nestOnDesk(2), -1.8, 0.4, 24));
  // Glass that did not hold
  stage.wall(57.2, 38.6, 2.4, (w) => w.put(brokenShell(0, 1.6), 0, 1.2));
  stage.wall(60.6, 41, 2, (w) => w.put(companyCrate(), 0, 0.8).put(companyCrate(), 0.3, 0.8, 10, { y: 0.7, solid: false }));
  stage.wall(57.4, 30, 2, (w) => w.put(companyFiling(), 0, 0.5).put(brokenFurniture(1), 1.2, 0.9));
  // Round the core: the white hall that was the middle of it all
  stage.wall(54.8, 23, 3.4, (w) => w.put(observationWindow(3.2, 2), 0, 0.3));
  stage.wall(36, 32.4, 3, (w) => {
    patchWasHere(w, -0.4, 1, 3, 'NOT ON MY LIST. MOPPED ANYWAY.');
    w.note('nest_patch', 1.3, 0.3, { wall: true, y: 1.5 });
  });
  stage.wall(48.6, 36, 2.4, (w) => w.put(pottedPlant('monstera', 0.24, 0xb4b8ba, 1), 0, 0.5).put(bootGroove(), 1, 1.1, 0, { solid: false }));
  cradle(stage, 53.6, 21, { size: 1.6, seed: 31 });
  cradle(stage, 35, 28.6, { size: 1.4, seed: 32 });
}

/** The burrows: slices of white corridor in the walls, stolen bedding, eggs */
function burrows(stage: Stage): void {
  for (const [c, r, w0] of [[3.4, 33.6, 3.4], [72, 21.4, 3.2], [66, 45, 3.2], [46.6, 61, 3.4], [33.6, 42, 3.2], [9, 9.2, 3.4]] as const) {
    stage.wall(c, r, w0, (w) => w.put(burrowCutCorridor(w0, 2.8), 0, 0.62).put(companyChair(), -0.5, 0.5, 20).light(0, 2.2, 1.4, 0xe4eefc, 2, 6));
  }
  for (const [c, r, seed, size] of [[11.4, 42, 1, 1.7], [5, 41, 2, 1.3], [14.4, 33, 3, 1.5], [68, 13, 4, 1.7], [76.6, 13.4, 5, 1.3], [66.4, 18.6, 6, 1.4], [73.6, 48, 7, 1.6], [65, 54.6, 8, 1.5], [63, 48, 9, 1.3], [36, 61, 10, 1.7], [34.4, 56, 11, 1.4], [31.6, 45, 12, 1.5], [22, 37, 13, 1.6]] as const) {
    if (seed % 3 === 0) cradle(stage, c, r, { size, seed: seed + 40 });
    else stage.wall(c, r, 2, (w) => w.put(cradleNest(size, seed + 40), 0, 0.8 + size / 2, 180).light(0, 1.8, 1.4, 0xffb060, 2.6, 7));
  }
  stage.wall(28, 35.6, 3, (w) => w.put(greatNest(2.4, 6), 0, 1.9, 180).light(0, 2.6, 2, 0xffb060, 2.6, 7));
  stage.wall(14, 40.4, 2, (w) => w.put(nestInPram(), 0, 1));
  stage.wall(70, 55, 2, (w) => w.put(nestInSuitcase(), 0, 0.9).put(suitcase('duffel', 0x4a5a3a, 2), 0.9, 0.8, 30));
  stage.wall(42.6, 61.8, 2, (w) => w.put(softPile(7, 6), 0, 1));
  for (const [c, r, k] of [[4.4, 11, 0], [13, 17.4, 1], [77, 18, 2], [5.6, 31.6, 3], [73, 53.4, 4], [44.6, 54.4, 5]] as const) stage.wall(c, r, 2, (w) => w.put(eggCluster(4 + (k % 3), k), 0, 1).put(crawlerMoult(k % 2), 1.5, 1.2, 30));
  for (const [c, r, k] of [[9, 14, 1], [10, 33, 2], [71, 17.6, 3], [68, 49.6, 4], [41, 56, 5], [26, 38.6, 6], [25.4, 23.6, 7]] as const) stage.spot(c, r, k * 60, (s) => s.put(slimePool(1.6, 1.2, k), 0, 0, 0, { solid: false }).put(resinFloor(2.8, 2, k + 2), 1.4, 0.6, 0, { solid: false }));
  stage.wall(37.4, 33.6, 2, (w) => w.put(tornHull(1.6), 0, 0.3, 0, { y: 1.6, solid: false }).put(rubbleHeap(1.6, 3), 0, 1));
  stage.wall(56, 28.4, 2, (w) => w.put(sparkingCables(3), 0, 0.3, 0, { y: 3.4, solid: false }).put(scorchMark(2), 0, 1.4, 0, { solid: false }));
  stage.spot(48, 31.4, 0).put(shellCasings(1), 0, 0, 0, { solid: false });
}

/** Lamps they carried home. Somebody down here does not like the dark. */
function nightLights(stage: Stage): void {
  const at: Array<[number, number]> = [[9, 14], [5.4, 20], [18.8, 7.6], [15.6, 17.8], [26.6, 14.6], [19, 24.6], [27, 21.4], [21.8, 25.6], [32, 24], [7.6, 27.4], [12.4, 35], [8, 39], [19.4, 39.4], [27, 38.4], [30.4, 42], [34.4, 34], [38, 6], [44.8, 7], [49.4, 15.6], [61.6, 10], [69.4, 14.6], [74.4, 18], [67.4, 25], [55, 31], [64, 43.4], [66, 51], [71, 49.4], [55, 57.6], [44.6, 57.6], [38, 57.4], [33.6, 50.6], [44.6, 47], [45.4, 38]];
  for (const [i, [c, r]] of at.entries()) stage.spot(c, r, i * 50, (s) => {
    const color = i % 4 === 3 ? 0xa080e8 : 0xffb060;
    s.put(hangingPod(1.6 + (i % 3) * 0.5, 0.42, i % 4 === 3 ? 0x8a6ad0 : 0xe08a30, i), 0, 0, 0, { y: 6.4, solid: false, over: true });
    s.light(0, 4.4, 0, color, 4, 12);
  });
  for (const [i, [c, r]] of ([[11.6, 40.6], [17.8, 25], [76, 15], [73, 50], [36.6, 60], [30.6, 36.6], [70, 12.2]] as const).entries()) stage.wall(c, r, 1.6, (w) => {
    if (i % 2) w.put(floorLamp([0xb08a4a, 0x8a5a6a][i % 2]), 0, 0.9, i * 30);
    else w.put(sideTable(0x5a3a22), 0, 0.8, i * 20).put(deskLampOf(i), 0, 0.8, i * 40, { y: 0.56, solid: false });
    w.light(0, 1.8, 1.4, 0xffc880, 3, 7);
  });
}
const deskLampOf = (i: number): Model => companyLamp(i % 3 !== 1);

const WHITE_THINGS: WallThing[] = [
  (w) => w.put(companyChair(), 0, 0.5),
  (w) => w.put(pottedPlant('monstera', 0.24, 0xb4b8ba, 1), 0, 0.5),
  (w, _x, i) => w.put(sealedGreyCrate(), 0, 0.6, (i % 3) * 3),
  (w) => w.put(companyFiling(), 0, 0.42),
  (w) => w.put(companyChair(), -0.4, 0.5).put(companyChair(), 0.5, 0.5),
];
const BURROW_THINGS: WallThing[] = [
  (w, _x, i) => w.put(cradleNest(1.1 + (i % 4) * 0.14, i + 60), 0, 1.2, 180),
  (w, _x, i) => w.put(softPile(i + 3, 5), 0, 0.9),
  (w, _x, i) => w.put(eggCluster(3 + (i % 3), i), 0, 0.9),
  (w, _x, i) => w.put(suitcase((['leather', 'shell', 'trunk'] as const)[i % 3], [0x5a3a24, 0x3a5a6a, 0x8a3a30][i % 3], i % 6), 0, 0.7, (i % 5) * 20 - 40),
  (w, _x, i) => w.put(crawlerMoult(i % 2), 0, 0.9, i * 40),
  (w, _x, i) => w.put(companyCrate(), 0, 0.8, (i % 5) * 14 - 28),
];

export const nest: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'slag', colors: [0x4c4044, 0x5a4638, 0x5c4c5a], grime: 0.4 },
    cryo: { name: 'composite', tint: 0x9aa0a4, grime: 0.25 },
    bridge: { name: 'slag', colors: [0x54484a, 0x5a4638, 0x5c4c5a] },
    sanctum: { name: 'composite', tint: 0x9aa0a4, grime: 0.25 },
  },
  edges: { face: { name: 'composite', tint: 0x8a8e92 }, cap: 0x8a9094, nosing: 0xdfe8f0, glow: 0.4 },
  rooms: ROOMS,
  dust: 0.15,
  mood: {
    hemiSky: 0xa8b0c4, hemiGround: 0x3a2c2c, hemi: 1,
    keyColor: 0xd4dcf0, key: 0.8, rimColor: 0xa890d8, rim: 0.6,
    fogColor: 0x14101a, fogDensity: 0.004, haze: 0.003,
    lampColor: 0xffb870, lampAccent: 0xc8d8f4, lamp: 0.42,
    env: { top: 0x8a94a8, side: 0x4a4048, floor: 0x1a1418, intensity: 0.5 },
    grade: { shadows: 0x120e18, highlights: 0xfff2e0, saturation: 1.04, contrast: 1.14, exposure: 1.04 },
  },
  dress(stage) {
    const { cols, rows } = stage.map;
    const inWhite = (x: number, z: number, k = 1.14): boolean => WHITE.some(([c, r, rx, ry]) => ((x / 3.2 + cols / 2 - c) / rx) ** 2 + ((z / 3.2 + rows / 2 - r) / ry) ** 2 < k * k);
    const mine = (b: WallBay): boolean => inWhite(b.x, b.z);
    companyWalls(stage, { where: mine, loose: 0.14 });
    burrowWalls(stage, { where: (b) => !mine(b), remains: 0.3 });
    rooms(stage);
    nursery(stage);
    company(stage);
    burrows(stage);
    nightLights(stage);
    stage.spot(45, 27, 0).put(speakerCluster(), 0, 0, 0, { abs: 12, solid: false, over: true });
    const over = slabCeiling(stage, { where: (x, z) => inWhite(x, z), tone: 0x6e7478, glow: 0xeaf2ff, accent: 0xa890d8, stains: 0.2 });
    burrowGrowth(stage, { where: mine, reach: 46 });
    resinCeiling(stage, { over, reach: Infinity, lamps: true, glow: 0xffa850, where: (x, z) => !inWhite(x, z, 1.02) });
    alongWalls(stage, WHITE_THINGS, { every: [2, 4], z: 0.2, where: mine });
    alongWalls(stage, BURROW_THINGS, { every: [1, 3], z: 0.5, hive: 7, where: (b) => !mine(b) });
  },
};
