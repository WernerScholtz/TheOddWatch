import { carousel, carouselBase, foldingSeat, musicStand, podium, seatFor, trombone, tuba } from '../props/band';
import { improvisedBarricade, brokenFurniture, rubbleHeap, scorchMark, shellCasings } from '../props/damage';
import { pottedPlant } from '../props/gardenGrowing';
import { crawlerMoult, resinFloor, slimePool } from '../props/hive';
import { paperLitter } from '../props/markingsWear';
import { companyCamera } from '../props/office';
import { label } from '../props/patch';
import { bootGroove, plasticPlantCare } from '../props/patchNook';
import { accordion, crewMug, doubleBass, drumKit, eddoTrumpet, guitar, paperRocket, uprightPiano } from '../props/people';
import { posterCase } from '../props/posters';
import { scrapAnimal } from '../props/scrapAnimals';
import { popcornCart, ticketMachine, tram, tramStop } from '../props/shops';
import { bicycle, bicycleRack, cafeChair, cafeChairStack, cafeTable, drinkingFountain, fingerPost, globeLamp, lanternPost, litterBin, newsStand, parasol, parkBench, pavementBoard, planter, platformBench, postBox, pram, sortingBins, wallPhone } from '../props/streetFurniture';
import { bulbString, bunting, lanternString, spanLamp, streetBanner } from '../props/streetOverhead';
import { advertColumn, flowerTower } from '../props/plaza';
import type { Spot, Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { M } from '../stage/matter';
import { Model } from '../stage/model';
import { burrowGrowth } from '../walls/burrow';
import { ductCeiling, resinCeiling, skyCeiling } from '../walls/ceilings';
import { STYLED } from '../walls/kit';
import { type MetroPaint, metroWalls } from '../walls/metro';
import { HOUSES, streetWalls } from '../walls/street';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, chargingNook, cradle, patchWasHere, upstairs, upstairsWindows } from './scenes';
import { openShop, shopRoom } from './shops';

/**
 * Crew Commons: the square where everybody ended up in the evening. On the last one the band played three and a half
 * pieces, put the instruments on their chairs and went to bed, to finish in year 340. Two hundred seats still have
 * programmes and cushions on them. The bulbs are lit every night at eight, because that was the arrangement.
 */

type XY = [number, number];
const MID: XY = [35, 26.5];
const RAD = Math.PI / 180;
/** On the ellipse of the square: `k` 1 is its wall. 0 east, 90 south, 180 west, 270 north. */
const at = (k: number, deg: number): XY => [MID[0] + Math.cos(deg * RAD) * 14 * k, MID[1] + Math.sin(deg * RAD) * 13.4 * k];

const TUNNEL: MetroPaint = { name: 'Commons', tile: 0xa89c80, dado: 0x6a2428, course: 0x2c3a34, enamel: '#6a2428' };

const SHOPS = [
  shopRoom('club', 'club', ...at(1, 254)),
  shopRoom('toys', 'toys', ...at(1, 240)),
  shopRoom('barber', 'barber', ...at(1, 326)),
  shopRoom('records', 'records', ...at(1, 30)),
  shopRoom('diner', 'diner', ...at(1, 52)),
  shopRoom('books', 'books', ...at(1, 111)),
  shopRoom('sweets', 'sweets', ...at(1, 126)),
  shopRoom('travel', 'travel', 68.6, 22.6),
  shopRoom('flowers', 'flowers', 68.6, 30.6),
];
const UP: RoomWish[] = ([[247, 2], [318, 2], [334, 2.4], [24, 2], [38, 2.4], [60, 2], [70, 2.4], [106, 2], [118, 2.4], [132, 2]] as const).map(([d, w], i) => upstairs(`u${i}`, ...at(1, d), w));

/** Paper moon the bulbs are tied to: Oona welded it, Pim painted the smile */
const MOON = new Model()
  .ball(1.7, M.glow(0xffdca0, 1.15), { sides: 40 })
  .tube([[-0.8, -0.36, 1.52], [-0.4, -0.66, 1.56], [0, -0.75, 1.55], [0.4, -0.66, 1.56], [0.8, -0.36, 1.52]], 0.06, M.paint(0x8a4a24), { corner: 0.3 })
  .ball(0.13, M.paint(0x8a4a24), { at: [-0.55, 0.36, 1.58] })
  .ball(0.13, M.paint(0x8a4a24), { at: [0.55, 0.36, 1.58] });

/** The stage: a band without players round the fountain, and the rows that listened */
function concert(stage: Stage): void {
  const mid = stage.spot(...MID, 0);
  mid.put(MOON, 0, 0, 90, { abs: 13.6, solid: false, over: true });
  mid.light(0, 11, 0, 0xffd08a, 4, 17);
  for (let i = 0; i < 14; i++) {
    const a = (i * 360) / 14 + 6;
    stage.spot(MID[0] + Math.cos(a * RAD) * 6.5, MID[1] + Math.sin(a * RAD) * 6.5, -a, (s) => {
      s.put(bulbString(39, 1.8, i % 4 === 1 ? 1 : 0, false, 0.06), 0, 0, 0, { abs: 11, roll: -9, solid: false, over: true });
    });
  }

  arc(mid, 8.6, 268, 268, 1, (s) => s.put(podium(), 0, 0, 180).light(0, 2.6, 0, 0xffd8a0, 1.6, 5));
  const inFront = (s: Spot, i: number): void => void s.put(musicStand(i), 0, 0.86).light(0, 1.6, 0.5, 0xffd8a0, 0.7, 3);
  arc(mid, 11.8, 238, 298, 6, (s, i) => {
    s.put(foldingSeat(i % 2 ? 0 : 3), 0, 0, i * 5 - 12);
    inFront(s, i);
    if (i === 0) s.put(eddoTrumpet(), 0, 0, 20, { y: 0.47, solid: false });
    if (i === 1 || i === 4) s.put(trombone(), 0.1, 0.1, 24, { y: 0.46, solid: false });
    if (i === 3) s.put(accordion(0x6a2428), 0, 0, 10, { y: 0.46, solid: false });
    if (i === 5) s.put(guitar(0x7a4a24), 0.5, -0.1, -20, { tip: -10 });
  });
  arc(mid, 15.4, 234, 294, 6, (s, i) => {
    if (i === 2) return void s.put(drumKit(), 0, 0);
    if (i === 5) return void s.put(uprightPiano(0x3f2314), 0, 0, 20).put(foldingSeat(2), 0, 1, 200).put(crewMug('Inge'), 0.4, 0, 40, { y: 1.32, solid: false });
    s.put(foldingSeat(0), 0, 0, i * 4 - 8);
    if (i % 2) s.put(tuba(), 0.62, 0.1, 20);
    else s.put(doubleBass(), 0.7, -0.1, -16);
    inFront(s, i + 1);
  });
  // The smallest stand, with a box in front of it so that one can see over
  arc(mid, 11.4, 226, 226, 1, (s) => {
    s.put(musicStand(3), 0, 0.7, 0, { scale: 0.7 }).put(new Model().box(0.6, 0.2, 0.5, M.wood(0x6a4a2c, { wear: 0.7 }), { bevel: 0.01 }), 0, 0).put(seatFor('Patch'), 0.1, 0, 0, { y: 0.2, solid: false });
    s.put(new Model().tube([[-0.09, 0, 0], [0.09, 0, 0], [0, 0.155, 0]], 0.006, M.polished(0xb0b4b8), { closed: true, corner: 0.02 }), 0, 0.68, 0, { y: 0.98, solid: false });
    s.note('commons_triangle', 0.6, 0.5, { y: 0.03 });
  });

  // Two hundred seats. Everybody left something, so that it would still be theirs.
  let n = 0;
  const rows = (r: number, a: number, b: number): void => {
    const count = Math.round((((b - a) * RAD) * r) / 0.66);
    arc(mid, r, a, b, count, (s, i) => {
      n++;
      const on = (n * 7) % 11;
      if (on === 9) return;
      s.put(foldingSeat(on < 4 ? 1 : on < 6 ? 2 : on === 6 ? 4 : 0, 0x6a4a2c + (n % 3)), 0, 0, ((n * 13) % 9) - 4);
      if (r > 29 && r < 30 && i === 8) s.put(seatFor(['Mags', 'Lou', 'Oona'][n % 3]), 0, 0, 0, { y: 0.46, solid: false });
    });
  };
  rows(26.6, 36, 55);
  rows(26.6, 122, 142);
  for (const r of [29.5, 32.4]) {
    rows(r, 38, 72);
    rows(r, 108, 142);
  }
  arc(mid, 29.5, 106, 106, 1, (s) => s.note('commons_programme', 0, 0, { y: 0.03 }));
  // One more, by itself
  arc(mid, 36, 148, 148, 1, (s) => s.put(foldingSeat(0), 0, 0).put(seatFor('Reserved'), 0, 0, 0, { y: 0.46, solid: false }).note('commons_seat', 0.6, 0.3, { y: 0.03 }));
  stage.wall(...at(1, 146), 1.4, (w) => w.put(companyCamera(), 0, 0.3, 0, { y: 4.4, solid: false }));

  // On the low walls between the tiers
  for (const [a, b] of [[64, 84], [276, 296]] as const) arc(mid, 25.6, a, b, 5, (s, i) => s.put(pottedPlant((['daisy', 'fern', 'spider'] as const)[i % 3], 0.2, 0x7a4a2c, i), 0, 0, 0, { y: 0.6, solid: false }));
  for (const [a, b] of [[131, 149], [211, 229]] as const) arc(mid, 41, a, b, 5, (s, i) => s.put(pottedPlant((['monstera', 'fern', 'daisy'] as const)[i % 3], 0.3, 0x7a4a2c, i), 0, 0, 0, { y: 1.6, solid: false }));
  arc(mid, 7.6, 40, 40, 1, (s) => s.put(scrapAnimal('turtle'), 0, 0, 160, { scale: 1.3 }));
  mid.put(paperRocket(0x8ab0c4), 1.2, 0.4, 60, { abs: 15.2, tip: 60, solid: false, over: true });
}

function square(stage: Stage): void {
  // Every animal Oona ever made for somebody, once more, large enough to sit on
  stage.spot(28.3, 20.2, 0, (s) => {
    s.put(carouselBase(), 0, 0).actor(carousel(), 0, 0, 0, (o, t) => void (o.rotation.y = t * 0.16));
    s.put(label('ONE RIDE EACH. THEN I STOP IT AND WAVE. PATCH', 0.6, 0), 3.9, 1.6, 60, { y: 0.02, tip: -70, solid: false }).hum('neon', 0, 0, 0.3);
  });
  stage.spot(24.2, 26.5, 90).put(streetBanner('Tonight: the last dance', 13, 1.5, 0x6a2428), 0, 0, 0, { y: 8.4, solid: false, over: true });
  stage.spot(...at(0.92, 262), 0).put(popcornCart(), 0, 0, 30);
  stage.spot(...at(0.92, 100), 180).put(newsStand(), 0, 0);
  stage.spot(...at(0.93, 160), 40).put(advertColumn(['band night', 'last dance', 'second trumpet'], 0x6a2428), 0, 0);
  stage.spot(...at(0.93, 200), 40).put(advertColumn(['dancing', 'rocket show', 'choir'], 0x2c4a44), 0, 0);
  for (const d of [234, 312, 345, 20, 44, 68, 118, 140]) stage.spot(...at(0.95, d), -d).put(globeLamp(3.6, d % 4 ? 3 : 5, 0x2c3a34), 0, 0);
  stage.wall(...at(1, 335), 2, (w) => w.put(postBox(), -0.4, 0.6).put(wallPhone(), 0.8, 0.3, 0, { y: 1.35, solid: false }));
}

/** Boards above the roofs: tables in the best light, and Patch's other window */
function promenade(stage: Stage): void {
  for (const [i, [c, r]] of [[47.6, 7.4], [50.6, 6.6], [54.4, 7.2], [57.8, 9.6]].entries()) stage.wall(c, r, 3, (w) => {
    w.put(cafeTable(), 0, 1.1).put(parasol(1.15, 0xb5a98c, [0x8a3a30, 0x2c4a44][i % 2]), 0, 1.1).put(cafeChair(0x3a4a44), -0.75, 1.1, 90).put(cafeChair(0x3a4a44), 0.75, 1.2, -80).light(0, 2.2, 1.2, 0xffc88a, 1.1, 5);
  });
  stage.wall(52.6, 11.6, 2.4, (w) => w.put(flowerTower(), 0, 1.1));
  stage.wall(47.6, 12.4, 2, (w) => w.put(cafeChairStack(5), 0, 0.6).put(pavementBoard('Sunset daily\nat eight.\nBring a\njumper.'), 1.1, 0.9, 10));
  stage.wall(60.4, 13.4, 2, (w) => w.put(bootGroove(), 0, 1).put(chargingNook(), 1.6, 0.6));
  for (const [c, r, yaw] of [[48.4, 9.4, 70], [53, 8.8, 100], [58, 13, 130]] as const) stage.spot(c, r, yaw).put(lanternString(15, 0.8), 0, 0, 0, { y: 4.6, solid: false, over: true });
}

/** Front steps of the core: the last house on the square */
function steps(stage: Stage): void {
  stage.wall(63.6, 17.8, 3, (w) => w.put(parkBench(1.7, 0x6b4a2c, 2), 0, 0.7).put(pottedPlant('palm', 0.28, 0x6a2428, 1), 1.4, 0.7));
  stage.wall(63.6, 35.4, 3, (w) => w.put(parkBench(1.7, 0x6b4a2c, 3), 0, 0.7).put(pram(0x2c3a52, 0), 1.7, 0.9, 20));
  stage.wall(57, 34.6, 2, (w) => patchWasHere(w, -0.4, 1.1, 2, 'SWEPT. PLEASE KEEP DANCING.'));
  stage.wall(68.8, 26.6, 2.4, (w) => w.put(plasticPlantCare(), 0, 0.9));
  for (const r of [21.4, 31.6]) stage.spot(55.4, r).put(globeLamp(3.8, 5, 0x2c3a34), 0, 0);
}

/** Below: the number 12 at the end of its line */
function tramway(stage: Stage): void {
  stage.wall(40.6, 42.4, 10.4, (w) => {
    w.put(tram('Good night'), 0, 1.75).put(tramStop(), 6, 1.2).light(-2.4, 1.9, 1.75, 0xffd8a0, 2, 5).light(2.4, 1.9, 1.75, 0xffd8a0, 2, 5).light(0, 1.6, 4, 0xffd8a0, 1.6, 6);
    w.hum('transformer', 0, 1.6, 0.4).note('commons_tram', 5.4, 2, { y: 0.03 });
  });
  stage.wall(33, 48, 5, (w) => w.put(platformBench(4), -0.8, 0.7).put(ticketMachine(), 1.4, 0.6).put(litterBin(1), 2.4, 0.6));
  stage.wall(43, 47.4, 4, (w) => w.put(posterCase('tram', true, false, 0x6a2428), -1, 0.3, 0, { y: 0.7, solid: false }).put(platformBench(3), 1, 0.7));
  stage.wall(27.4, 47.6, 3, (w) => w.put(bicycleRack(4), 0, 0.9).put(bicycle(2, 0x8a7030), 0.5, 0.9, 90));
}

/** Back streets to the three gates, where the evening ended first */
function alleys(stage: Stage): void {
  for (const [c, r, a, len] of [[16.4, 9.6, 60, 12], [18.6, 16, 10, 12], [12.6, 26.5, 90, 14], [18.4, 26.5, 90, 14], [18, 38, 0, 12], [16, 44, 120, 12], [10.8, 17.6, 0, 10], [10.8, 35.4, 0, 10], [36, 11.6, 0, 14]] as const) stage.spot(c, r, a, (s) => {
    s.put(c === 12.6 || c === 36 ? bunting(len, 0.3) : spanLamp(len, 0.4), 0, 0, 0, { y: 5, solid: false, over: true }).light(0, 4.2, 0, 0xffc47c, 2.6, 10);
  });
  stage.spot(10.2, 23.4, 0).put(fingerPost(), 0, 0, 20);
  stage.wall(18.6, 23.6, 3, (w) => w.put(bicycle(0, 0x2c4a44), 0, 0.7, 4).put(sortingBins(), 2, 0.6));
  stage.wall(18.6, 29.4, 3, (w) => w.put(cafeTable(), 0, 0.9).put(cafeChair(0x6a2f28), -0.8, 0.9, 90).put(cafeChair(0x6a2f28), 0.8, 0.9, -90));
  stage.wall(21.2, 18.4, 2, (w) => w.put(drinkingFountain(0x7a4a34), 0, 0.5));
  stage.spot(15.2, 28.4, 90, (s) => s.put(improvisedBarricade(2), 0, 0, 30).put(shellCasings(2), 1.4, -0.8, 0, { solid: false }));

  cradle(stage, 38.8, 3.2, { size: 1.9, seed: 6 });
  cradle(stage, 9.6, 6.4, { size: 1.6, seed: 2 });
  stage.wall(3.6, 46.4, 2, (w) => w.put(brokenFurniture(1), 0, 1, 40).put(crawlerMoult(1), 1.6, 1.1));
  stage.wall(12.4, 5.8, 2, (w) => w.put(rubbleHeap(1.5, 2), 0, 1));
  for (const [c, r, k] of [[8.6, 13, 1], [9, 39.6, 2], [33.6, 8.6, 3]] as const) stage.spot(c, r, k * 50, (s) => s.put(slimePool(1.5, 1.1, k), 0, 0, 0, { solid: false }).put(resinFloor(2.2, 1.7, k + 3), 1.3, 0.6, 0, { solid: false }));
  stage.spot(22.4, 26, 0).put(scorchMark(1.5), 0, 0, 0, { solid: false }).put(paperLitter(1.4, 2, 'tickets'), 1, 1, 0, { solid: false });
  stage.wall(21, 24.2, 1.6, (w) => w.put(label('THE BAND PLAYS IN 128 YEARS. PLEASE BE PATIENT. PATCH', 0.7, 2), 0, 0.3, 0, { y: 1.7, solid: false }));
  for (const [c, r] of [[14.6, 23.8], [14.6, 29.3], [21.6, 20.6], [21, 33]] as const) stage.put(lanternPost(3.8, 0x2c3a34), c, r);
}

const PAVEMENT: WallThing[] = [
  (w, _x, i) => w.put(planter(i % 3, i % 3 === 1 ? 0x6b4a2c : 0x7a7466, i % 4), 0, 0.5),
  (w, _x, i) => w.put(parkBench(1.5, 0x6b4a2c, i % 8), 0, 0.55),
  (w, _x, i) => w.put(cafeTable(), 0, 0.7).put(cafeChair([0x6a2f28, 0x3a4a44][i % 2]), 0.7, 0.7, -90),
  (w, _x, i) => w.put(bicycle(i % 3, [0x7a3024, 0x35564e, 0x8a7030][i % 3]), 0, 0.5, 3),
  (w) => w.put(litterBin(0), 0, 0.45),
  (w, _x, i) => w.put(pottedPlant((['palm', 'monstera', 'daisy'] as const)[i % 3], 0.26, [0x6a2428, 0x7a4a2c][i % 2], i % 4), 0, 0.5),
  (w, _x, i) => w.put(foldingSeat(4), 0, 0.3).put(foldingSeat(4, 0x6a4a2d), 0.12, 0.42, 6).put(foldingSeat(i % 3), 0.8, 0.6, -20),
  (w, _x, i) => w.put(pavementBoard(['Dancing on\ntables is at\nyour own risk.', 'The soup\nwas good.', 'Lost:\none glove,\nleft.'][i % 3]), 0, 0.7, 8),
];

export const commons: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    plaza: { name: 'paving', colors: [0x7a705c, 0x6a6250, 0x867a64] },
    sanctum: { name: 'encaustic' },
    smelter: { name: 'cobbles' },
    bridge: { name: 'boards', colors: [0x6a4a2e] },
  },
  edges: { face: { name: 'glazed', colors: [0x6a2428] }, cap: 0x8a8068, nosing: 0xb08a42, glow: 0.2 },
  pits: { water: { deep: 0x0e2a30, bright: 0x5a8a80, glow: 0xffc88a, flow: 0.2 } },
  rooms: [...SHOPS, ...UP],
  dust: 0.2,
  mood: {
    hemiSky: 0x8a86a8, hemiGround: 0x4a3426, hemi: 0.44,
    keyColor: 0xffc898, key: 0.55, rimColor: 0x9a88d0, rim: 0.4,
    fogColor: 0x241c26, fogDensity: 0.0028, haze: 0.0018,
    lampColor: 0xffc47c, lampAccent: 0xff9a5a, lamp: 0.34,
    env: { top: 0x8a80a8, side: 0x8a6048, floor: 0x241c1c, intensity: 0.48 },
    grade: { shadows: 0x160f1e, highlights: 0xffe6c0, saturation: 1.09, contrast: 1.18, exposure: 0.96 },
  },
  *dress(stage) {
    const col = (b: { x: number }): number => b.x / 3.2 + stage.map.cols / 2;
    const row = (b: { z: number }): number => b.z / 3.2 + stage.map.rows / 2;
    const below = (b: { x: number; z: number }): boolean => row(b) > 41 && col(b) > 24.4 && col(b) < 51.4;
    yield metroWalls(stage, { where: below, paint: TUNNEL });
    yield streetWalls(stage, { where: (b) => !below(b), houses: HOUSES, galleries: 0.3, lamps: [3, 5] });
    for (const wish of SHOPS) yield openShop(stage, wish);
    yield upstairsWindows(stage, UP, 0.3);
    yield concert(stage);
    yield square(stage);
    yield promenade(stage);
    yield steps(stage);
    yield tramway(stage);
    yield alleys(stage);
    yield ductCeiling(stage, { level: 'roofs', paint: 0x5a5444, duct: 0x8a7a5a, pipes: [0x6a2428, 0x2c3a34], glow: 0xffd8a0, tubes: true });
    const over = skyCeiling(stage, { mood: 'evening' });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, PAVEMENT, { every: [1, 3], z: 0.3 });
  },
};
