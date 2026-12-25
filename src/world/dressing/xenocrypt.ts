import { observationBench } from '../props/commandFittings';
import { openPod } from '../props/cryo';
import { rubbleHeap, shellCasings, sparkingCables, tornHull } from '../props/damage';
import { eggCradleGreat, greatEgg, hornPost, tinMobile } from '../props/egg';
import { pottedPlant } from '../props/gardenGrowing';
import { crawlerMoult, eggCluster, resinFloor, slimePool, stalkerMoult } from '../props/hive';
import { cradleNest, greatNest, softPile } from '../props/hiveNests';
import { tinStack } from '../props/homeKitchen';
import { companyCamera, companyChair, companyCrate, companyDesk, companyDeskBits, companyFiling, companyLamp } from '../props/office';
import { mopAndBucket } from '../props/patch';
import { bootGroove, chargingNook, halfBuiltFriend } from '../props/patchNook';
import { crewMug, paperRocket, pimDrawing } from '../props/people';
import { lullabySpeaker } from '../props/speaker';
import { brokenShell, floorLightChannel, monolithSlab, obeliskEmitter, observationWindow, reelTapeRecorder, sampleDrawers, sealedGreyCrate } from '../props/vault';
import type { RoomSpot, Stage, WallBay } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { M } from '../stage/matter';
import { burrowGrowth, burrowWalls } from '../walls/burrow';
import { resinCeiling, slabCeiling } from '../walls/ceilings';
import { companyWalls } from '../walls/company';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, cradle, patchWasHere } from './scenes';

/**
 * Xenocrypt Vault: the hall of the egg. It hangs open over the drop, still warm. Sixteen loudspeakers are turned
 * towards it, and above it turns a mobile that a man with nothing else to do cut out of tins.
 */

type XY = [number, number];
const MID: XY = [35.5, 26.5];
const RAD = Math.PI / 180;
/** Outer wall of the terrace at an angle as on the plan: 0 east, 90 south */
const out = (deg: number, r = 19.9): XY => [MID[0] + Math.cos(deg * RAD) * r, MID[1] + Math.sin(deg * RAD) * r];

const ROOMS: RoomWish[] = [
  { id: 'bed', at: out(250), w: 5, h: 2.8, depth: 3.6, roomW: 6.4, roomH: 3.2 },
  { id: 'watch', at: out(265), w: 5.4, h: 2.4, sill: 0.8, floor: 0, depth: 3.4, roomW: 6.8, roomH: 3.2 },
  { id: 'files', at: out(108), w: 4.6, h: 2.7, depth: 3.4, roomW: 6, roomH: 3.2 },
  { id: 'patch', at: out(82), w: 4.2, h: 2.6, depth: 3.4, roomW: 5.6, roomH: 3 },
  { id: 'tins', at: out(140), w: 4.4, h: 2.6, depth: 3.4, roomW: 5.8, roomH: 3 },
];

const clean = (color: number): ReturnType<typeof M.ceramic> => M.ceramic(color, { rough: 0.3, wear: 0.02 });
function white(r: RoomSpot, power = 1.8): void {
  r.shell({ wall: clean(0x868c92), floor: clean(0x6c7278), ceiling: clean(0x8c9298), frame: clean(0x7a8086), proud: 0.2 });
  r.light(0, r.h - 0.3, -r.depth * 0.45, 0xe4ecff, power, 7);
}

function rooms(stage: Stage): void {
  // The only berth on board with nobody in it
  stage.room('bed', (r) => {
    white(r);
    r.put(openPod(0x8a9094), 0, -2, 90).put(pottedPlant('monstera', 0.24, 0xb4b8ba, 1), 2.5, -2.8).put(mopAndBucket(1), -2.4, -2.4, 30).put(companyChair(), 2, -1.4, -40);
    r.light(0, 1.8, -1.6, 0xffd8a8, 1.4, 4);
  });
  stage.room('watch', (r) => {
    white(r, 1.4);
    r.put(companyDesk(), 0, -1.4).put(companyDeskBits(), 0, -1.4, 0, { y: 0.76, solid: false }).put(reelTapeRecorder(), -0.9, -1.4, 0, { y: 0.76, solid: false }).put(companyChair(), 0, -2.2).put(companyFiling(), 2.6, -2.9).put(companyFiling(), -2.6, -2.9).put(crewMug('Pim'), 0.7, -1.2, 40, { y: 0.76, solid: false }).put(companyLamp(), 1.1, -1.4, 0, { y: 0.76, solid: false });
  });
  stage.room('files', (r) => {
    white(r, 1.6);
    r.put(sampleDrawers(), -1.6, -2.8).put(companyFiling(), 0.4, -2.9).put(companyFiling(), 1.4, -2.9).put(companyCrate(), 1.9, -1.4, 14).put(companyCamera(), -2.6, -3, 30, { y: 2.6, solid: false });
  });
  stage.room('patch', (r) => {
    white(r, 1.4);
    r.put(chargingNook(), -1, -2.8).put(halfBuiltFriend(), 1.3, -2.7).light(-1, 1.7, -1.8, 0xffd080, 1.8, 4);
  });
  // Where the mobile was made
  stage.room('tins', (r) => {
    white(r, 1.2);
    r.put(companyDesk(), 0.4, -1.8, 180).put(companyLamp(), 1, -1.8, 180, { y: 0.76, solid: false }).put(companyChair(), 0.4, -2.6);
    for (let i = 0; i < 12; i++) r.put(tinStack((['beans', 'soup', 'peaches'] as const)[i % 3], 2 + ((i * 5) % 5)), -2.4 + (i % 6) * 0.34, -3.1 + Math.floor(i / 6) * 0.3, i * 37, { solid: false });
    r.put(pimDrawing(1), 1.9, -3.36, 0, { y: 1.6, solid: false }).light(0.6, 1.7, -1.8, 0xffd090, 1.8, 4);
  });
}

function egg(stage: Stage): void {
  const s = stage.spot(...MID, 0);
  const at = 14.6;
  const hang = { abs: at, solid: false, over: true };
  s.put(greatEgg(5, 13), 0, 0, 40, hang).put(eggCradleGreat(5, 13, 14.6), 0, 0, 0, hang);
  s.actor(tinMobile(5.4), 0, 0, 0, (o, t) => void (o.rotation.y = t * 0.09), { abs: 27.6, over: true });
  s.light(0, 24, 0, 0xffc890, 5, 14).light(0, 3.4, 0, 0xffb068, 3, 10);
  s.put(paperRocket(0xb8573a), 3.4, -2, 60, { abs: 14.4, solid: false, over: true });
  // Everybody down here was turned towards it
  arc(s, 36.6, 8, 352, 16, (t, i) => {
    if (!stage.terrain.isWalkable(t.world(0, 0, 0).x, t.world(0, 0, 0).z)) return;
    t.put(hornPost(3.6), 0, -0.4).put(lullabySpeaker('large'), 0, 0.1, 0, { y: 3.4, scale: 1.7, tip: -14, solid: false, over: true });
    if (i % 2 === 0) t.hum('lullaby', 0, 0, 0.8, 3.4);
    t.light(0, 3.6, 1, 0xffb868, 2, 7);
  });
  // Shell that came down
  for (const [a, r, k] of [[60, 13.4, 1.8], [190, 14, 1.4], [318, 13.6, 1.6]] as const) s.put(brokenShell(k > 1.5 ? 0 : 1, k), Math.cos(a * RAD) * r, Math.sin(a * RAD) * r, a);
  stage.spot(39.6, 24, 0).note('xenocrypt_quiet', 0, 0, { y: 0.03 });
}

function terrace(stage: Stage): void {
  for (const a of [206, 220, 234, 276, 340, 356, 12, 66, 96, 124, 154]) stage.wall(...out(a), 2, (w) => {
    if (a % 3 === 0) w.put(monolithSlab(1.4, 3.1), 0, 0.4);
    else w.put(obeliskEmitter(3), 0, 0.7);
  });
  for (const a of [212, 290, 350, 74, 130]) stage.wall(...out(a, 19.8), 3.4, (w) => w.put(floorLightChannel(3, a % 4 === 2), 0, 2.2, 0, { solid: false }));
  stage.wall(...out(296), 3.4, (w) => w.put(observationWindow(3.2, 2), 0, 0.3));
  stage.wall(...out(240), 1.6, (w) => w.note('xenocrypt_bed', 0, 0.3, { wall: true, y: 1.5 }));
  stage.wall(...out(282), 1.6, (w) => w.note('xenocrypt_plate', 0, 0.3, { wall: true, y: 1.5 }));
  stage.wall(...out(116), 1.6, (w) => w.note('xenocrypt_solaris', 0, 0.3, { wall: true, y: 1.5 }));
  stage.wall(...out(148), 1.6, (w) => w.note('xenocrypt_mobile', 0, 0.3, { wall: true, y: 1.5 }));
  stage.wall(...out(90), 2.4, (w) => { patchWasHere(w, -0.4, 1, 0, 'I AM KEEPING THE MUSIC ON.'); });
  stage.wall(...out(230), 3, (w) => w.put(observationBench(2), 0, 0.7).put(bootGroove(), 0, 1.7, 0, { solid: false }));
  for (const [a, k] of [[200, 0], [348, 1], [58, 2], [166, 3]] as const) stage.wall(...out(a), 2.4, (w) => w.put(sealedGreyCrate(), 0, 0.7).put(sealedGreyCrate(), 0.4, 0.7, 8, { y: 0.75, solid: false }).put(companyCrate(), -1.1, 0.8, k * 12));
}

function hive(stage: Stage): void {
  for (const [c, r, seed, size, great] of [[9, 16.4, 1, 1.8, false], [8.6, 26.6, 2, 1.6, false], [10.6, 46.6, 3, 1.7, false], [48.4, 7.6, 4, 1.5, false], [57, 45.4, 5, 1.8, false], [17, 12, 6, 2.6, true], [61, 34, 7, 2.4, true], [20.4, 48.2, 8, 1.5, false]] as const) {
    if (great) stage.wall(c, r, 2.6, (w) => w.put(greatNest(size, seed), 0, 1.9, 180).light(0, 2.4, 2, 0xffb060, 3, 8));
    else cradle(stage, c, r, { size, seed: seed + 70 });
  }
  for (const [c, r, k] of [[4, 16, 0], [2.6, 27, 1], [15.4, 48, 2], [41.6, 5, 3], [56.4, 40.6, 4], [10, 36.4, 5], [54.4, 9.4, 6]] as const) stage.wall(c, r, 2, (w) => w.put(eggCluster(4 + (k % 3), k), 0, 1).put(k % 2 ? crawlerMoult(k % 2) : stalkerMoult(0), 1.6, 1.2, 30));
  for (const [c, r, k] of [[8, 13, 1], [6.4, 31, 2], [14.6, 43.6, 3], [46, 7, 4], [59.6, 41, 5]] as const) stage.spot(c, r, k * 60, (s) => s.put(slimePool(1.6, 1.2, k), 0, 0, 0, { solid: false }).put(resinFloor(2.8, 2, k + 2), 1.4, 0.6, 0, { solid: false }).light(0, 4, 0, k % 2 ? 0xffb060 : 0xa080e8, 4, 12));
  stage.wall(...out(320), 2, (w) => w.put(softPile(4, 7), 0, 1));
  stage.wall(...out(188), 2, (w) => w.put(tornHull(1.8), 0, 0.3, 0, { y: 1.6, solid: false }).put(rubbleHeap(1.8, 3), 0, 1));
  stage.wall(...out(28), 2, (w) => w.put(sparkingCables(3), 0, 0.3, 0, { y: 3.4, solid: false }));
  stage.spot(44, 31, 0).put(shellCasings(1), 0, 0, 0, { solid: false });
  for (const [c, r] of [[13, 13], [11, 33.6], [22, 45.8], [53, 10.6], [58, 37.4], [21, 17], [20, 32], [30.4, 41], [50.6, 18], [52, 31]] as const) stage.spot(c, r).light(0, 5, 0, 0xffb870, 3, 12);
}

const WHITE_THINGS: WallThing[] = [
  (w) => w.put(companyChair(), 0, 0.5),
  (w) => w.put(pottedPlant('monstera', 0.24, 0xb4b8ba, 1), 0, 0.5),
  (w, _x, i) => w.put(sealedGreyCrate(), 0, 0.6, (i % 3) * 3),
  (w) => w.put(companyFiling(), 0, 0.42),
];
const BURROW_THINGS: WallThing[] = [
  (w, _x, i) => w.put(cradleNest(1.2 + (i % 4) * 0.14, i + 80), 0, 1.2, 180),
  (w, _x, i) => w.put(softPile(i + 3, 5), 0, 0.9),
  (w, _x, i) => w.put(eggCluster(3 + (i % 3), i), 0, 0.9),
];

export const xenocrypt: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'slag', colors: [0x4c4044, 0x5a4638, 0x5c4c5a], grime: 0.4 },
    plaza: { name: 'composite', tint: 0x7c8288, grime: 0.25 },
    cryo: { name: 'composite', tint: 0x686e76, grime: 0.2 },
    bridge: { name: 'composite', tint: 0x868c92 },
    sanctum: { name: 'composite', tint: 0x9096a0, grime: 0.15 },
  },
  edges: { face: { name: 'composite', tint: 0x5c6268 }, cap: 0x7a8086, nosing: 0xe4ecff, glow: 0.5 },
  pits: { window: { center: [-1.6, -1.6], radius: 34, dust: [0x3a2c6a, 0x6a3a5a], rib: 0x3a4048, glow: 0.8 } },
  rooms: ROOMS,
  dust: 0.12,
  mood: {
    hemiSky: 0x9aa4c0, hemiGround: 0x4a3430, hemi: 0.72,
    keyColor: 0xc8d0f0, key: 0.62, rimColor: 0xa080e0, rim: 0.7,
    fogColor: 0x14101c, fogDensity: 0.0034, haze: 0.003,
    lampColor: 0xffb870, lampAccent: 0xa890e8, lamp: 0.42,
    env: { top: 0x7a84a0, side: 0x4a4050, floor: 0x1a1420, intensity: 0.5 },
    grade: { shadows: 0x100c1a, highlights: 0xfff0dc, saturation: 1.06, contrast: 1.15, exposure: 1.04 },
  },
  *dress(stage) {
    const dug = (b: WallBay): boolean => b.hive < 17;
    yield companyWalls(stage, { where: (b) => !dug(b), tone: 0x757b82, upper: 0x4c525a, loose: 0.08 });
    yield burrowWalls(stage, { where: dug, remains: 0.35 });
    yield rooms(stage);
    yield egg(stage);
    yield terrace(stage);
    yield hive(stage);
    const over = slabCeiling(stage, { tone: 0x4a5058, glow: 0xd8e0ff, accent: 0xa890d8, stains: 0.2 });
    yield;
    yield burrowGrowth(stage, { where: (b) => !dug(b), reach: 34 });
    yield resinCeiling(stage, { over, lamps: true, glow: 0xffa850, reach: 26 });
    yield alongWalls(stage, WHITE_THINGS, { every: [2, 4], z: 0.2, where: (b) => !dug(b) });
    yield alongWalls(stage, BURROW_THINGS, { every: [1, 3], z: 0.5, hive: 7, where: dug });
  },
};
