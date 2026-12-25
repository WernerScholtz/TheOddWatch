import { galleryColumn, chessTable, curvedSettee, emergencySuit, flagStand, groupPhoto, inOutBoard, observationBench, plaque, portraitFrame, portraitPatch, safe, shipModelCase, spiralStair, suitLocker, trophyCabinet, weaponsLocker } from '../props/commandFittings';
import { clockSet, messageTubes, radioDesk, receiver, shipBell, sleeperWall, statusBoard, tapeDrive, voicePipes } from '../props/commandMachines';
import { bankersLamp, chartBin, chartDrawers, chartTable, coursePlotter, placeOrrery, sextant, starGlobe, telescope, viewingGlasses } from '../props/commandNavigation';
import { officersChair, thermos } from '../props/commandStations';
import { brokenFurniture, rubbleHeap, scorchMark, shellCasings } from '../props/damage';
import { pottedPlant } from '../props/gardenGrowing';
import { resinFloor, slimePool } from '../props/hive';
import { armchair, crewBed, floorLamp, rug, sideTable } from '../props/home';
import { paperLitter } from '../props/markingsWear';
import { cardIndexCabinet, coatStand, coffeeCorner, companyCamera, ghostHandle, libraryCorner, mapCabinet, meetingTable, shipBlueprint, umbrellaStand, woodenDesk, forgottenCamera } from '../props/office';
import { label } from '../props/patch';
import { crewMug, paperRocket, pimCorner } from '../props/people';
import { CHART, CLOCKWORK, chartWheel, chartWorks, longChart, longPendulum, polishingCradle, skyInlay, votiveShip } from '../props/longVoyage';
import { fern } from '../props/plants';
import { scrapAnimal } from '../props/scrapAnimals';
import { globeLamp, lanternPost } from '../props/streetFurniture';
import { foldedStar, starBox, starGalaxy, starHeap, starHoop, starLamp, starTable, wellRail } from '../props/well';
import { M } from '../stage/matter';
import type { Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { burrowGrowth } from '../walls/burrow';
import { globeLamp as hangingGlobes, resinCeiling, vaultCeiling } from '../walls/ceilings';
import { STYLED } from '../walls/kit';
import { officerWalls } from '../walls/officer';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, chargingNook, cradle, follow, homely, patchWasHere } from './scenes';

/**
 * The window well: where the officers walked after dinner. Two galleries of walnut and brass round a window in the
 * bottom of the ship, and over the window Ilse's paper stars. She folded eleven. Patch was asked to go on.
 */

type XY = [number, number];
const MID: XY = [36, 36];
/** Where the galaxy turns: south of the catwalk */
const GALAXY: XY = [36, 38.4];
const RAD = Math.PI / 180;
/** A place on the horseshoe, `r` tiles from its middle line. Angles as on the plan: 0 east, 90 south, 180 west. */
const bend = (r: number, deg: number, c: XY = MID): XY => [c[0] + Math.cos(deg * RAD) * r, c[1] + Math.sin(deg * RAD) * r];
const inward = (d: number): number => (Math.atan2(-Math.cos(d * RAD), -Math.sin(d * RAD)) * 180) / Math.PI;

const ROOMS: RoomWish[] = [
  { id: 'captain', at: [62, 26.2], w: 4.8, h: 2.5, sill: 0.3, floor: 0, depth: 4.4, roomW: 6.6, roomH: 3 },
  { id: 'stars', at: [10, 27.4], w: 3.6, h: 2.5, depth: 4, roomW: 5.6, roomH: 3 },
  { id: 'mess', at: bend(26, 139), w: 4.2, h: 2.5, sill: 0.4, floor: 0, depth: 4, roomW: 6, roomH: 3 },
  { id: 'lounge', at: bend(26, 41), w: 4.2, h: 2.5, sill: 0.4, floor: 0, depth: 4, roomW: 6, roomH: 3 },
];

function rooms(stage: Stage): void {
  // The captain's cabin. Everything is where she left it, and the safe is open.
  stage.room('captain', (r) => {
    const w = homely(r, { wall: 0x2c3c4e, floor: M.wood(0x4a2f1c), frame: 0x3a2618, lamp: 0xffc98a, power: 2.4, proud: 0.3 });
    r.put(rug(2.8, 1.9, 'persian'), -0.2, -2);
    r.put(woodenDesk(1.5), 1.6, -2.3, -90).put(officersChair(0x4c1712, 40), 0.7, -2.2, 90).put(bankersLamp(), 1.7, -2.8, -60, { y: 0.78, solid: false }).put(thermos(), 1.6, -1.8, 0, { y: 0.78, solid: false });
    r.put(crewBed(0x3a4a5a, 0x5a2a24, 'made', 2), -2.1, -2.9, 90).put(safe(true), 0.1, -3.8);
    r.put(sideTable(0x4a2f1c), -0.9, -3.8).put(sextant(), -0.9, -3.8, 20, { y: 0.56, solid: false });
    w.back(portraitPatch(), -1.7, 1.75);
    w.back(groupPhoto(), 1.6, 1.8);
    r.put(shipModelTiny(), 2.6, -3.7, 0);
    r.note('horseshoe_safe', 0.1, 0.5, { y: 0.03 });
  });
  // Where the stars come from
  stage.room('stars', (r) => {
    const w = homely(r, { wall: 0x3a3a54, floor: M.wood(0x54381f), frame: 0x4a3020, lamp: 0xffcf98, power: 2.6, proud: 0.3 });
    r.put(starTable(), 0, -2.3, 180).put(officersChair(0x2a2a44, -20), 0.1, -3.1, 0);
    for (const [i, [x, z]] of ([[-2.1, -3.3], [-2, -2.3], [-1.3, -3.4], [2, -3.3], [1.9, -2.3], [-2.1, -1.3]] as const).entries()) r.put(starBox(['STARS', 'STARS', 'MORE STARS', 'STARS', 'ALSO STARS', 'STARS'][i], i), x, z, i * 23);
    for (const [i, [x, z]] of ([[-2.1, -3.3], [2, -3.3]] as const).entries()) r.put(starBox(i ? 'STARS (GOLD)' : 'STARS', i + 7), x, z, 10, { y: 0.44, solid: false });
    r.put(starHeap(1.5, 110, 2), 1.3, -1.2, 0, { solid: false }).put(starHeap(0.9, 50, 3), -0.8, -0.8, 0, { solid: false });
    for (let i = 0; i < 9; i++) r.cable([[-2.2 + i * 0.55, r.h, -1.6 - (i % 3) * 0.7], [-2.2 + i * 0.55, r.h - 0.5 - (i % 4) * 0.2, -1.6 - (i % 3) * 0.7]], 0.002, M.cloth(0x8a8f98)).put(foldedStar(0.16, i), -2.2 + i * 0.55, -1.6 - (i % 3) * 0.7, 0, { y: r.h - 0.62 - (i % 4) * 0.2, tip: 90, solid: false });
    w.back(portraitFrame('brandt'), 0, 1.75);
    r.note('horseshoe_stars', 0.4, 0.5, { y: 0.03 });
  });
  stage.room('mess', (r) => {
    const w = homely(r, { wall: 0x4a2c26, floor: M.wood(0x4a2f1c), frame: 0x3a2618, lamp: 0xffc588, power: 2.6, proud: 0.3 });
    r.put(meetingTable(3.2), 0, -2.3);
    for (const x of [-1, 0, 1]) r.put(officersChair(0x1f3a2c, x * 20), x, -1.3, 180).put(officersChair(0x1f3a2c, x * -30), x, -3.3, 0);
    r.put(coffeeCorner(), 2.4, -3.6);
    w.back(plaque(['Officers eat last', 'If there is pudding, officers eat first'], 0.9), 0, 2);
  });
  stage.room('lounge', (r) => {
    const w = homely(r, { wall: 0x2f4438, floor: M.wood(0x54381f), frame: 0x3a2618, lamp: 0xffc588, power: 2.4, proud: 0.3 });
    r.put(armchair(0x5a2a24, true, true), -1.4, -2.6, 40).put(armchair(0x2f4a3a, false, true), 1, -2.8, -40).put(sideTable(0x4a2f1c), -0.2, -2.9).put(floorLamp(0xb08a4a), 2.2, -3.4).put(libraryCorner(2.2), -1.2, -3.7);
    r.put(rug(2.4, 1.6, 'persian'), -0.2, -2);
    w.back(portraitFrame('vel'), 1.2, 1.75);
  });
}
const shipModelTiny = () => pottedPlant('fern', 0.2, 0x3a4a5a, 2);

/** Ilse's galaxy over the window, on hoops, turning about as fast as a real one looks */
function galaxy(stage: Stage): void {
  const s = stage.spot(...GALAXY, 0);
  const y = 7.5;
  const top = stage.map.ceilingHeight - y - 2.4;
  const lit = stage.mended;
  s.actor(starGalaxy(820, 34, top, 2, 1, lit), 0, 0, 0, (o, t) => void (o.rotation.y = t * 0.02), { y, over: true });
  s.actor(starGalaxy(520, 37, top, 2, 2, lit), 0, 0, 90, (o, t) => void (o.rotation.y = Math.PI / 2 + t * 0.016), { y: y + 0.4, over: true });
  for (const [r, h] of [[7, 0.2], [17, 0.6], [29, 1]] as const) s.put(starHoop(r, 2.6 - h), 0, 0, r * 7, { y: y + top + h - 0.6, solid: false, over: true });
  if (lit) {
    s.put(starLamp(top), 0, 0, 0, { y, solid: false, over: true });
    for (let i = 0; i < 12; i++) s.light(Math.cos(i * 0.524) * (i % 2 ? 24 : 12), y - 1, Math.sin(i * 0.524) * (i % 2 ? 24 : 12), i % 3 ? 0xffdca0 : 0xb8d0f0, 2.2, 18);
  }
  // One that is not a star. Pim threw it from the upper gallery, and it is still up there.
  s.put(paperRocket(0xc8785a), 9, -6, 60, { y: y + 2.6, tip: 40, solid: false, over: true });
  // Loose ones that never made it to the middle
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996;
    const r = 10 + ((i * 29) % 34);
    s.put(foldedStar(0.2 + (i % 4) * 0.05, i), Math.cos(a) * r, Math.sin(a) * r * 0.9, i * 50, { y: 10.5 + ((i * 7) % 10), tip: 90, solid: false, over: true });
  }
  for (const [x, z, k] of [[0, 0, 7], [18, 4, 4], [-18, -4, 4], [4, 18, 4], [-4, -18, 4]] as const) s.light(x, y, z, 0xd8c8a0, k, 20);
}

/** Brass all the way round the drop, and along the catwalk that no longer goes across */
function brass(stage: Stage): void {
  const rail = (tiles: XY[], len = 2.4): void => follow(stage, tiles, len, ({ s, len: l, climb }) => s.spot(l / 2, 0).put(wellRail(l), 0, 0, 0, { roll: climb, solid: false }));
  const R = 15.16;
  const south = Array.from({ length: 37 }, (_, i): XY => bend(R, 180 - i * 5));
  rail([[MID[0] - R, 11.6], [MID[0] - R, 25.2]]);
  rail([[MID[0] - R, 28.8], ...south, [MID[0] + R, 28.8]]);
  rail([[MID[0] + R, 25.2], [MID[0] + R, 14.2]]);
  for (const z of [25.36, 28.64]) {
    rail([[20.9, z], [33, z]]);
    rail([[39, z], [51.1, z]]);
  }
  for (const [c, r, yaw] of [[33.6, 25.5, -20], [33.7, 28.5, 24], [38.4, 25.5, 200], [38.3, 28.5, 160]] as const) stage.spot(c, r, yaw).put(wellRail(2.2, 1), 0, 0, 0, { solid: false });
  // Upper gallery, where it looks down on the lower one
  const ledge = (a0: number, a1: number): void => rail(Array.from({ length: 6 }, (_, i): XY => bend(20.2, a0 + ((a1 - a0) * i) / 5)));
  ledge(179, 166);
  ledge(102, 78);
  ledge(14, 1);
  rail([[15.8, 11.4], [15.8, 19.3]]);
  rail([[15.8, 32.7], [15.8, 36]]);
  rail([[56.2, 32.7], [56.2, 36]]);
}

/** The wall across the window: the whole crossing in brass, the works that drive it, and the plank it is polished from */
function chart(stage: Stage): void {
  const FOOT = 5.2;
  stage.spot(35.8, 8, 0, (s) => {
    const flat = { solid: false, over: true } as const;
    s.put(longChart(), 0, 0.24, 0, { ...flat, abs: FOOT });
    const [x, y] = [-13.4, 1.1];
    s.put(chartWorks(), x, 0.4, 0, { ...flat, abs: FOOT + y });
    // One tooth a second, and a moment to think in between
    const ticks = (t: number): number => Math.floor(t) + Math.min(1, (t % 1) * 7);
    CLOCKWORK.forEach((w, i) => s.actor(chartWheel(i), x + w.x, 0.62, 0, (o, t) => void (o.rotation.z = -ticks(t) * w.ratio * 0.262), { ...flat, abs: FOOT + y + w.y }));
    s.actor(longPendulum(9.6), x, 1.1, 0, (o, t) => void (o.rotation.z = Math.sin(t * 1.01) * 0.13), { ...flat, abs: FOOT + y + 0.3 });
    // The bob comes past in front of the dark part of the wall
    const deck = s.world(0, 0, 0).y;
    s.light(x, -1.5 - deck, 3.4, 0xffd49a, 3, 8, [0, -0.1, -1]).light(x, 3 - deck, 3, 0xffd49a, 1.6, 7, [0, -0.3, -1]);
    s.put(polishingCradle(CHART.h - 3), 12.2, 1.7, 0, { ...flat, abs: FOOT + 3.4 }).hum('clock', x, 3, 1);
  });
}

/** The eight that had the name before, over the upper gallery in the order in which they sailed, and a hook */
function namesakes(stage: Stage): void {
  const ABOVE = 6.4;
  const LARGE = 1.45;
  const hang = (k: number, c: number, r: number, yaw: number): void => void stage.spot(c, r, yaw).put(votiveShip(k, Number(((21.6 - ABOVE) / LARGE).toFixed(1))), 0, 0, 54, { abs: ABOVE, scale: LARGE, solid: false, over: true });
  hang(0, 13, 18.4, 90);
  hang(1, 13, 25.6, 90);
  [157, 135, 113, 91, 69, 47, 25].forEach((d, i) => hang(i + 2, ...bend(23, d), inward(d)));
}

/** By year nine nothing up there looked like itself any more, so the night watch began again */
function newSky(stage: Stage): void {
  for (const [k, d, r] of [[0, 6, 17.2], [1, 29, 17], [2, 48, 17.2], [3, 68, 16.5], [4, 112, 16.5], [5, 132, 17.2], [6, 150, 17], [7, 165, 17.2]] as const) stage.spot(...bend(r, d), 180 - d).put(skyInlay(k, 5.2), 0, 0, 0, { solid: false });
}

/** Lower gallery: benches, glasses and quiet corners along the rail, the ship's collections along the back */
function lower(stage: Stage): void {
  for (const [i, d] of [170, 146, 128, 104, 76, 52, 34, 10].entries()) stage.spot(...bend(15.62, d), inward(d), (s) => {
    if (i % 3 === 1) s.put(viewingGlasses(i === 4), 0, 0, 180);
    else s.put(observationBench(2.2), 0, 0);
  });
  // The chess game, by the glass
  stage.spot(...bend(15.9, 90), inward(90), (s) => {
    s.put(rug(3, 2.2, 'persian'), 0, -0.3).put(chessTable(), 0, -0.2).put(officersChair(0x1f3a2c, 20), -0.95, -0.2, 90).put(officersChair(0x4c1712, -30), 0.95, -0.2, -90).put(floorLamp(0xb08a4a), 1.7, -0.9);
    s.note('horseshoe_chess', 0.55, 0.5, { y: 0.03 }).reel(forgottenCamera(), -3.4, 0.8, [0, 1.4]);
  });
  for (const [r, i] of [[17.4, 0], [22.4, 1], [31, 2], [34.4, 3]] as const) stage.spot(21.3, r, 90, (s) => (i % 2 ? s.put(observationBench(2.2), 0, 0) : s.put(viewingGlasses(false), 0, 0, 180)));
  for (const [r, i] of [[23.4, 1], [31, 0], [34.4, 1]] as const) stage.spot(50.7, r, -90, (s) => (i % 2 ? s.put(observationBench(2.2), 0, 0) : s.put(viewingGlasses(true), 0, 0, 180)));
  // West: everybody who mattered, in oils
  const faces = ['strand', 'vel', 'marchetti', 'rourke', 'winters', 'brandt'] as const;
  faces.forEach((who, i) => stage.wall(17, 21.4 + i * 2, 1.4, (w) => {
    w.put(portraitFrame(who), 0, 0.31, 0, { y: 1.75, solid: false }).light(0, 2.4, 0.7, 0xffd8a0, 0.7, 2.6);
    if (i === 2) w.put(plaque(['The First Watch', 'Awake so that you did not have to be'], 0.8), 0, 0.31, 0, { y: 1.12, solid: false });
  }));
  stage.wall(17, 33.6, 2.6, (w) => w.put(curvedSettee(), 0, 1.4));
  // East: charts, and the one that stops
  stage.wall(55, 23, 2, (w) => w.put(chartDrawers(2), 0, 0.75).put(sextant(), 0.2, 0.75, 30, { y: 1, solid: false }));
  stage.wall(55, 25, 2, (w) => w.put(coursePlotter(), 0, 0.9).light(0, 2.4, 1.2, 0xffd8a0, 1.3, 4));
  stage.wall(55, 27.2, 2, (w) => w.put(libraryCorner(2.2), 0, 0.5).put(scrapAnimal('owl'), 0.7, 0.42, 20, { y: 2.32, scale: 1.3, solid: false }));
  stage.wall(55, 29.2, 1.6, (w) => w.put(chartBin(9), -0.4, 0.6).put(chartBin(6), 0.4, 0.7));
  stage.wall(55, 31, 2, (w) => w.put(cardIndexCabinet(), -0.4, 0.6).put(starGlobe(120), 1, 1));
  // Behind the bend, against the foot of the upper gallery
  for (const [d, k] of [[139, 0], [131, 1], [49, 2], [41, 3]] as const) stage.spot(...bend(19.2, d), inward(d), (s) => {
    if (k === 0) s.put(shipModelCase(), 0, 0.2);
    if (k === 1) s.put(mapCabinet(), 0, -0.1).put(bankersLamp(), 0.4, -0.1, 0, { y: 1.02, solid: false }).note('horseshoe_sky', -0.25, 0, { y: 1.05, yaw: 12 });
    if (k === 2) s.put(curvedSettee(), 0, 0.4);
    if (k === 3) s.put(trophyCabinet(), 0, -0.2);
  });
  stage.spot(...bend(19.4, 98), inward(98)).put(libraryCorner(2.2), 0, -0.3);
  stage.spot(...bend(19.4, 82), inward(82)).put(libraryCorner(2.2), 0, -0.3);
  stage.spot(...bend(18.9, 90), inward(90), (s) => s.put(rug(3.4, 2.4, 'persian'), 0, 0.6).put(armchair(0x5a2a24, true, true), -1.2, 0.2, 20).put(armchair(0x2f4a3a, false, true), 1.2, 0.2, -20).put(sideTable(0x4a2f1c), 0, 0).put(crewMug('Bashir'), 0.05, 0, 30, { y: 0.55, solid: false }));
}

/** What stands in the middle of the two walks, where people turned round */
function islands(stage: Stage): void {
  const group = (c: number, r: number, yaw: number, k: number): void => void stage.spot(c, r, yaw, (s) => {
    s.put(rug(3.4, 2.4, k % 2 ? 'persian' : 'kilim'), 0, 0);
    if (k === 0) s.put(shipModelCase(), 0, 0);
    if (k === 1) s.put(observationBench(2), 0, 0.42).put(observationBench(2), 0, -0.42, 180).put(pottedPlant('monstera', 0.28, 0x2c3a4a, 1), 1.5, 0).put(pottedPlant('fern', 0.28, 0x2c3a4a, 2), -1.5, 0);
    if (k === 2) s.put(starGlobe(60), 0, 0).put(armchair(0x5a2a24, false, true), -1.3, 0.3, 70).put(armchair(0x2a3650, true, true), 1.3, 0.2, -70);
    if (k === 3) s.put(chartTable(), 0, 0).put(bankersLamp(), 0.6, -0.2, 0, { y: 0.92, solid: false }).put(officersChair(0x1f3a2c, 30), -0.4, 1.1, 180);
    if (k === 4) s.put(galleryColumn(2.2), 0, 0).put(pottedPlant('fern', 0.3, 0x7a4a2c, 3), 0, 0, 0, { y: 2.2, solid: false }).put(starHeap(1.6, 80, 4), 0.2, 0.4, 0, { solid: false });
    s.light(0, 2.2, 0, 0xffd2a0, 1, 5);
  });
  for (const [d, k] of [[140, 2], [124, 1], [100, 4], [80, 0], [56, 3], [40, 1], [174, 4]] as const) group(...bend(17.3, d), inward(d), k);
  for (const [c, r, k] of [[18.8, 21, 0], [18.8, 33.4, 2], [53.2, 30.8, 1], [53.2, 35, 4]] as const) group(c, r, 90, k);
  for (const [d, k] of [[146, 4], [135, 1], [101, 2], [79, 1], [45, 3], [34, 0]] as const) group(...bend(23.2, d), inward(d), k);
  for (const [c, r, k] of [[13, 23, 1], [13, 32.4, 0], [59, 29.6, 2]] as const) group(c, r, 90, k);
}

/** Two halves of a walk across. The middle left through the window in year 9 and nobody got the blame. */
function catwalk(stage: Stage): void {
  stage.spot(31.6, 27, 90, (s) => {
    s.put(telescope(-18), 0, 0.6, 0).put(starBox('STARS', 3), 1.9, -0.6, 20).put(rug(3, 2.2, 'persian'), 0, -0.4);
    s.put(label('PLEASE DO NOT JUMP. I DID. IT WAS FINE. PLEASE DO NOT. PATCH', 0.6, 0), -2.6, 1.6, 0, { y: 0.9, solid: false });
  });
  stage.spot(30, 25.36, 0).note('horseshoe_chart', 0, 0.1, { y: 0.92, wall: true });
  stage.spot(41, 27, -90, (s) => s.put(starGlobe(20), 0, 0.6).put(observationBench(2), 0, -1.8));
  for (const [c, yaw] of [[24.6, 0], [47.4, 0]] as const) for (const r of [25.66, 28.34]) stage.spot(c, r, yaw).put(lanternPost(3.2, 0x2a3444), 0, 0);
}

/** Upper gallery: people who were on duty */
function upper(stage: Stage): void {
  // Signals: still switched on
  stage.wall(62, 33, 6, (w) => {
    w.put(radioDesk(0), -1.9, 0.8).put(radioDesk(0), 0.2, 0.8).put(tapeDrive(0.7, 10), 1.7, 0.6).put(tapeDrive(0.3, 60), 2.45, 0.6).put(messageTubes(3, 4), -3.3, 0.3);
    w.put(officersChair(0x1f3a2c, 160), -1.9, 1.7, 180).put(officersChair(0x4c1712, 0), 0.2, 1.8, 180);
    // His is the one with a cushion
    w.put(label('SUNDAY', 0.24, 2), 0.2, 2.09, 0, { y: 0.92, solid: false }).put(pottedPlant('plastic', 0.13, 0x4a6a7a, 1), 1, 0.6, 0, { y: 0.76, solid: false });
    w.put(clockSet(), -0.8, 0.32, 0, { y: 2.6, solid: false }).hum('radio', 0, 0.8, 0.8, 1).light(0, 2.4, 1.6, 0xffd0a0, 1.5, 5);
    w.note('horseshoe_sunday', 0.9, 1.7, { y: 0.03 });
  });
  stage.wall(62, 22.6, 2.6, (w) => w.put(shipBell(), 0, 0.3, 0, { y: 1.9, solid: false }).put(label('I RING IT ON SUNDAYS. NOBODY COMES. IT IS A GOOD BELL. PATCH', 0.5, 1), 0.9, 0.31, 0, { y: 1.5, solid: false }));
  stage.wall(...bend(26, 8), 3, (w) => w.put(statusBoard(), -0.8, 0.32, 0, { y: 1.5, solid: false }).put(voicePipes(4, 4), 1.1, 0.32));
  stage.wall(...bend(26, 20), 3, (w) => w.put(suitLocker(3), 0, 0.6));
  stage.wall(...bend(26, 31.5), 3, (w) => w.put(sleeperWall(3, 1.8, 2), 0, 0.32, 0, { y: 1.8, solid: false }).put(plaque(['Forty thousand', 'One lamp for every ten. Say good night.'], 0.8), 0, 0.32, 0, { y: 0.85, solid: false }));
  stage.wall(...bend(26, 66), 3, (w) => w.put(inOutBoard(), -0.8, 0.32, 0, { y: 1.7, solid: false }).put(coatStand(), 0.7, 0.7).put(umbrellaStand(), 1.3, 0.6).note('horseshoe_ships', 0.12, 0.34, { y: 1.45, wall: true }));
  stage.wall(...bend(26, 114), 3, (w) => w.put(weaponsLocker(), 0, 0.6));
  stage.wall(...bend(26, 131), 2, (w) => w.put(shipBlueprint(false), 0, 0.34, 0, { y: 1.8, solid: false }));
  // Navigation school
  stage.wall(10, 20, 4, (w) => {
    w.put(chartTable(), 0, 1).put(bankersLamp(), 0.6, 0.8, 0, { y: 0.92, solid: false }).put(chartBin(8), -1.6, 0.6).put(starGlobe(200), 1.9, 1);
    w.put(pimCorner('chair'), -2.6, 1, 30).light(0, 2.5, 1.4, 0xffd0a0, 1.5, 5);
  });
  stage.wall(10, 36, 3, (w) => w.put(telescope(26), 0, 1.4, 150).put(flagStand(), 1.7, 0.6));
  stage.wall(10, 24.6, 2, (w) => w.put(ghostHandle(), 0, 0.32, 0, { y: 1.05, solid: false }).note('horseshoe_door', 0.35, 0.33, { y: 1.35, wall: true }).put(companyCamera(), 0, 0.32, 0, { y: 3.6, solid: false }));
  // Lamps along the outer rail and hanging over both walks
  for (const r of [14, 22, 30]) for (const c of [15.2, 56.8]) if (!(c > 50 && r < 21)) stage.put(globeLamp(3.4, 3, 0x2a3444), c, r);
  for (const d of [173, 135, 90, 45, 7]) stage.put(globeLamp(3.4, 3, 0x2a3444), ...bend(20.7, d));
  const hang = (c: number, r: number, y: number): void => void stage.spot(c, r, 0).put(hangingGlobes(1.4, 5), 0, 0, 0, { y, solid: false, over: true }).cable([[0, y - 0.05, 0], [0, 22, 0]], 0.02).light(0, y - 2.2, 0, 0xffcf98, 2.6, 11);
  for (const d of [168, 146, 124, 102, 80, 58, 36, 14]) hang(...bend(23.4, d), 11);
  for (const d of [156, 134, 112, 90, 68, 46, 24]) hang(...bend(17.4, d), 8.6);
  for (const r of [15, 22, 29]) {
    hang(13, r, 11);
    hang(18.6, r + 2, 8.6);
    if (r > 20) hang(59, r, 11);
    if (r > 20) hang(53.4, r + 2, 8.6);
  }
}

/** The end of the walk: the core, and the clockwork the officers showed to visitors */
function salon(stage: Stage): void {
  const s = stage.spot(51.8, 6.4, 0);
  placeOrrery(s, 0, 0);
  s.light(0, 3, 0, 0xffcf90, 2.4, 9);
  stage.wall(56, 2.6, 5, (w) => w.put(galleryColumn(4.4), -3.4, 0.7).put(galleryColumn(4.4), 3.4, 0.7).put(flagStand('ensign'), -2.4, 0.7).put(flagStand('ensign'), 2.4, 0.7).put(plaque(['USV Aegis-IX', 'Mind the step, mind the stars, mind each other'], 1.2), 0, 0.33, 0, { y: 2, solid: false }));
  stage.wall(63.4, 9, 3, (w) => {
    w.put(chargingNook(), 0, 0.5).light(0, 2.6, 1.4, 0xffb871, 1.4, 5);
    w.put(label('WATCH OFFICER: ME. DEPUTY: ALSO ME. PATCH', 0.6, 3), 1.2, 0.32, 0, { y: 1.5, solid: false });
  });
  stage.wall(61.4, 4.8, 2, (w) => w.put(spiralStair(5, 420), 0, 1.3));
  stage.wall(62.4, 12.4, 1.6, (w) => patchWasHere(w, -0.4, 1.1, 0, 'POLISHED THE BRASS. ALL OF IT. IT TOOK A YEAR. IT NEEDS DOING AGAIN.'));
  stage.wall(49.4, 6.4, 1.4, (w) => w.put(pottedPlant('monstera', 0.3, 0x2c3a4a, 2), 0, 0.7));
}

function trouble(stage: Stage): void {
  cradle(stage, ...bend(26, 156), { size: 2.2, seed: 6, y: 5 });
  stage.wall(20, 4.6, 2, (w) => w.put(brokenFurniture(1), 0, 1.1, 30).put(paperLitter(1.4, 2), 0.8, 1.8));
  stage.wall(11.4, 11, 2, (w) => w.put(rubbleHeap(1.5, 2), 0, 1));
  stage.spot(16.6, 11.4, 20, (s) => s.put(slimePool(1.5, 1.1, 2), 0, 0, 0, { solid: false }).put(resinFloor(2, 1.6, 1), -1.4, -0.7, 0, { solid: false }));
  stage.spot(30, 60, 0, (s) => s.put(shellCasings(3), 0, 0).put(scorchMark(1.7), 1.2, 0.4).put(paperLitter(1.3, 4), -1, 0.6));
  stage.wall(33, 62.6, 1.4, (w) => w.put(emergencySuit(), 0, 0.4, 0, { y: 1.9, solid: false }));
}

const THINGS: WallThing[] = [
  (w, _x, i) => w.put(pottedPlant((['fern', 'monstera', 'plastic'] as const)[i % 3], 0.22, [0x2c3a4a, 0x7a4a2c, 0x3a4a3c][i % 3], i % 4), 0, 0.55),
  (w, _x, i) => w.put(armchair([0x5a2a24, 0x2f4a3a, 0x2a3650][i % 3], i % 2 === 0, true), 0, 0.75, (i % 5) * 8 - 16),
  (w, _x, i) => w.put(observationBench(1.6), 0, 0.6).put(paperLitter(0.6, i % 5), 0.4, 1.2),
  (w, _x, i) => w.put(sideTable(0x4a2f1c), 0, 0.5).put(i % 2 ? receiver(i) : bankersLamp(), 0, 0.5, 0, { y: 0.55, solid: false }),
  (w, _x, i) => w.put(starBox(i % 3 ? 'STARS' : 'STARS, SPARE', i), 0, 0.6, i * 31).put(starHeap(0.7, 30, i), 0.7, 0.8, 0, { solid: false }),
  (w, _x, i) => w.put(starGlobe(i * 40), 0, 0.8),
  (w) => w.put(flagStand(), 0, 0.5),
  (w, _x, i) => w.put(cardIndexCabinet(), 0, 0.55).put(fern(0.4, i % 5), 0.1, 0.5, 0, { y: 1.3, solid: false }),
];

export const horseshoe: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    plaza: { name: 'parquet', colors: [0x6a4628] },
    cryo: { name: 'hotel', colors: [0x1e2c40, 0x8a6c38, 0xa8884c, 0x2c3c54] },
    hive: { name: 'marble', colors: [0x55595c, 0x8a8c8a, 0x2a3038, 0x9a7a3c] },
    sanctum: { name: 'marble', colors: [0x8f9090, 0x5f6468, 0x2a3a50, 0xa8843c] },
    bridge: { name: 'boards', colors: [0x5a3a22] },
  },
  edges: { face: { name: 'panelling', colors: [0x4a2f1c] }, cap: 0x4a2f1c, nosing: 0xb08a42, glow: 0.16 },
  pits: {
    rails: false,
    window: {
      center: [(MID[0] - 36) * 3.2, (36 - 35.5) * 3.2], radius: 47,
      bodies: [
        { at: [-26, -92, 16], radius: 42, day: 0xb07c4a, night: 0x24304a, ring: 0x7a684c },
        { at: [-214, -66, 250], radius: 40, day: 0x6f9ab8, night: 0x182438 },
      ],
      dust: [0x1a3a58, 0x46285a], rib: 0x6a5228,
    },
  },
  rooms: ROOMS,
  dust: 0.2,
  mood: {
    hemiSky: 0x9aa8c8, hemiGround: 0x3a4460, hemi: 0.58,
    keyColor: 0xffd8a8, key: 0.75, rimColor: 0x7f9cd8, rim: 0.4,
    fogColor: 0x161c2c, fogDensity: 0.0026, haze: 0.0028,
    lampColor: 0xffdab0, lampAccent: 0x9fc0f0, lamp: 0.5,
    env: { top: 0x7a8ab0, side: 0x6a5a48, floor: 0x1a2438, intensity: 0.5 },
    grade: { shadows: 0x0c1428, highlights: 0xffe8c8, saturation: 1.08, contrast: 1.12, exposure: 1 },
  },
  *dress(stage) {
    yield officerWalls(stage, { lamps: [1, 3] });
    yield rooms(stage);
    yield galaxy(stage);
    yield brass(stage);
    yield chart(stage);
    yield namesakes(stage);
    yield newSky(stage);
    yield lower(stage);
    yield islands(stage);
    yield catwalk(stage);
    yield upper(stage);
    yield salon(stage);
    yield trouble(stage);
    const over = vaultCeiling(stage, { field: 0x22304a, frame: 0x54381f, brass: 0xa8843c, glow: 0xffcf90 });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, THINGS, { every: [2, 3], z: 0.3 });
  },
};
