import { curve } from '../terrainShapes';
import { crate, jerrycan, mug } from '../props/basics';
import { brokenFurniture, collapsedCeiling, improvisedBarricade, rubbleHeap, shellCasings, scorchMark, warningTape, waterLeak } from '../props/damage';
import { suitcase } from '../props/freight';
import { pottedPlant, raisedBed, wateringCan } from '../props/gardenGrowing';
import { alienTracks, resinFloor, slimePool } from '../props/hive';
import { blanketHeap, coffeeTable, floorLamp, tableLamp } from '../props/home';
import { plateStack } from '../props/homeKitchen';
import { gutter, manhole, tramRail } from '../props/markingsDeck';
import { childChalk, hopscotch } from '../props/markingsPlay';
import { bootPrints, brokenGlass, paperLitter, stain } from '../props/markingsWear';
import { companyCamera, umbrellaStand, forgottenCamera } from '../props/office';
import type { AirBody } from '../balloons';
import { AIR, bigCat, bigDuck, bigHorse, bigMoon, bigPatch, paradeKnot, paradePoster, paradePump } from '../props/parade';
import { broom, label, longDuster, sweptHeap, wetFloorSign } from '../props/patch';
import { almostRightRepair } from '../props/patchNook';
import { crewMug, doubleBass, drumKit, eddoTrumpet, guitar, louMenuBoard, paperRocket, personalBit, pimDrawing } from '../props/people';
import { flowers, roseBush } from '../props/plantCrops';
import { admiralGnome, birdBath } from '../props/garden';
import { boxHedge, topiary, tree } from '../props/plantTrees';
import { ivy } from '../props/plantWild';
import { noticeBoard, pastedOver, posterCase, posterRow } from '../props/posters';
import { ropeBarrier } from '../props/quarters';
import { scrapAnimal } from '../props/scrapAnimals';
import { bandstand, cinemaFront, departures, dinerBooth, fountain, marketStall, popcornCart, ticketMachine, tram, tramStop, turnstiles } from '../props/shops';
import { lullabySpeaker } from '../props/speaker';
import { bicycle, bicycleRack, bollard, cafeChair, cafeChairStack, cafeTable, deliveryTrike, drinkingFountain, fingerPost, globeLamp, kerb, lanternPost, litterBin, newsStand, paperStack, parasol, parkBench, pavementBoard, phoneBooth, photoBooth, planter, platformBench, postBox, pram, roadBarrier, sortingBins, streetSign, swanLamp } from '../props/streetFurniture';
import { bulbString, bunting, lanternString, spanLamp, streetBanner } from '../props/streetOverhead';
import { M } from '../stage/matter';
import { prop } from '../stage/model';
import type { Spot, Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { STYLED } from '../walls/kit';
import { metroWalls } from '../walls/metro';
import { streetWalls } from '../walls/street';
import { burrowGrowth } from '../walls/burrow';
import { resinCeiling, skyCeiling } from '../walls/ceilings';
import type { Dressing } from './dressing';
import { type WallThing, along, alongWalls, arc, cradle, homely, patchWasHere, upstairs, upstairsWindows } from './scenes';
import { openShop, shopRoom } from './shops';

/**
 * Corner of Main: two shopping streets, a square and the metro below. The whole First Watch came here on a Saturday
 * night. The cinema still has its lights on, the tram still has its doors open, and every shop is exactly as clean
 * as the day it closed.
 */

type Tile = [number, number];
const MAIN: Tile[] = curve([[7, 13], [22, 11], [38, 14], [56, 13]]);

const SHOPFRONTS = [
  // Main street, north side
  shopRoom('crumbs', 'bakery', 10.4, 6.6),
  shopRoom('barber', 'barber', 15, 5.6),
  shopRoom('tailor', 'tailor', 27.4, 4.6),
  shopRoom('books', 'books', 31.6, 4.9),
  shopRoom('toys', 'toys', 36, 5.4),
  // South side
  shopRoom('pawn', 'pawn', 11, 19),
  shopRoom('records', 'records', 16, 18.2),
  shopRoom('flowers', 'flowers', 33.6, 19.8),
  shopRoom('sweets', 'sweets', 38.2, 20.4),
  // Station street, west side
  shopRoom('lost', 'lost', 57.5, 35),
  shopRoom('clocks', 'clocks', 57, 39.6),
  shopRoom('cobbler', 'cobbler', 60, 55.4),
  shopRoom('club', 'club', 59.6, 60.6),
  // East side
  shopRoom('travel', 'travel', 70.4, 28.4),
  shopRoom('pharmacy', 'pharmacy', 69.4, 41),
  shopRoom('hats', 'hats', 70.8, 46),
  shopRoom('cafe', 'cafe', 72.6, 51.4),
  shopRoom('diner', 'diner', 66.4, 3.8),
];

const UPSTAIRS: RoomWish[] = [
  ...[8.4, 10.4, 12.6, 15, 17.2].map((c, i) => upstairs(`n${i}`, c, 6, i % 3 === 1 ? 2.6 : 2)),
  ...[27, 30, 33, 36.2, 39.4].map((c, i) => upstairs(`a${i}`, c, 4.8, i % 3 === 2 ? 2.6 : 2)),
  ...[9, 11, 13.6, 16, 18.6, 21.4, 24].map((c, i) => upstairs(`s${i}`, c, 19, i % 3 === 0 ? 2.6 : 2)),
  ...[32.6, 34.8, 37.4, 39.6, 50, 52.4].map((c, i) => upstairs(`m${i}`, c, 20, i % 3 === 1 ? 2.6 : 2)),
  ...[34, 36, 39, 41, 54, 56.4, 59.4, 61.8].map((r, i) => upstairs(`w${i}`, 58, r, i % 3 === 1 ? 2.6 : 2)),
  ...[27.4, 29.6, 33, 36.6, 40, 42.4, 46, 49.6, 52, 56, 60].map((r, i) => upstairs(`e${i}`, 71, r, i % 3 === 2 ? 2.6 : 2)),
];

const ROOMS: RoomWish[] = [
  ...SHOPFRONTS,
  ...UPSTAIRS,
  { id: 'tickets', at: [34, 48.7], w: 6, h: 2.8, depth: 4.4, roomW: 8, roomH: 3.2 },
];

const treeTub = prop((m) => {
  m.lathe([[0.62, 0], [0.7, 0.04], [0.74, 0.42], [0.8, 0.46], [0.8, 0.54], [0.68, 0.54], [0.66, 0.46], [0, 0.46]], M.stone(0x6f6a5e, { wear: 0.5 }), { sides: 26 }).cyl(0.66, 0.02, M.soil(0x33261a), { at: [0, 0.46, 0], sides: 20, bevel: 0 }).solid(1.4, 0.54, 1.4);
});
/** Half the straight part of a walled island in the road, and the radius of its round ends */
const [ISLE_L, ISLE_R] = [8, 3.84];
/** Point on the outline of an island, `inset` in from the wall; `t` runs once round it. Returns the yaw of the outside too. */
function onIsle(t: number, inset: number): { x: number; z: number; yaw: number } {
  const r = Math.max(0, ISLE_R - inset);
  const whole = ISLE_L * 4 + Math.PI * 2 * r;
  let s = (((t % 1) + 1) % 1) * whole;
  if (s < ISLE_L * 2) return { x: -ISLE_L + s, z: r, yaw: 0 };
  s -= ISLE_L * 2;
  if (r > 0 && s < Math.PI * r) return { x: ISLE_L + Math.sin(s / r) * r, z: Math.cos(s / r) * r, yaw: (s / r) * 57.2958 };
  s -= Math.PI * r;
  if (s < ISLE_L * 2) return { x: ISLE_L - s, z: -r, yaw: 180 };
  s -= ISLE_L * 2;
  if (r <= 0) return { x: -ISLE_L, z: 0, yaw: 270 };
  return { x: -ISLE_L - Math.sin(s / r) * r, z: -Math.cos(s / r) * r, yaw: 180 + (s / r) * 57.2958 };
}
/** The lawn mound on top of a walled island in the road */
const isleLawn = prop((m, seed: number) => {
  const N = 64;
  m.surface(N, 5, (u, v) => {
    const p = onIsle(-u, 0.12 + (1 - v) * (ISLE_R - 0.12));
    return [p.x, [0.42, 0.38, 0.32, 0.24, 0.12, 0.02][Math.round(v * 5)] + Math.sin(p.x * 1.7 + seed) * 0.04 * (1 - v), p.z];
  }, M.cloth(0x3f5228, { rough: 1 }), { closeU: true });
});

/** Hedge, flowers and rose bushes planted on the island lawn */
const islePlants = prop((m, seed: number) => {
  const kinds = ['lavender', 'daisy', 'marigold', 'tulip', 'poppy'] as const;
  for (let i = 0; i < 26; i++) {
    const p = onIsle((i + 0.5) / 26, 0.62);
    if ((i * 5 + seed) % 13 !== 0) m.add(boxHedge(1.75, 0.52, (i % 4) + 1), { at: [p.x, 0.04, p.z], rot: [0, p.yaw, 0] });
    const q = onIsle((i + 0.1) / 26, 1.35);
    m.add(flowers(kinds[(i * 2 + seed) % 5], 13, 0.8, undefined, i % 3), { at: [q.x, 0.26, q.z], rot: [0, i * 40, 0], scale: 1.25 });
    if (i % 3 === seed % 3) {
      const b = onIsle((i + 0.8) / 26, 2.1);
      m.add(roseBush(0.9, [0xb0475a, 0xc8a04a, 0xc8b8a8][i % 3], i % 3), { at: [b.x, 0.3, b.z], rot: [0, i * 70, 0] });
    }
  }
});

/** Garden on top, ivy and posters down its sides, and the Admiral's gnomes, who have been moved here for safety */
function isle(s: Spot, seed: number): Spot {
  s.put(isleLawn(seed), 0, 0, 0, { y: 1.72, solid: false, mound: true });
  s.put(islePlants(seed), 0, 0, 0, { y: 1.72, solid: false });
  for (const [i, t] of [0.03, 0.12, 0.2, 0.3, 0.42, 0.52, 0.6, 0.69, 0.82, 0.93].entries()) {
    const p = onIsle(t + seed * 0.017, -0.24);
    const h = 0.8 + ((i * 7) % 4) * 0.2;
    s.put(ivy(1.5 + (i % 3) * 0.5, h, (i % 4) + 1, true), p.x, p.z, p.yaw, { y: 1.95 - h, solid: false });
  }
  for (const [i, t] of [0.075, 0.25, 0.36, 0.565, 0.75].entries()) {
    const p = onIsle(t + seed * 0.017, -0.27);
    s.put(pastedOver(i % 2 ? ['skating', 'band night'] : ['film laundry', 'vote rourke'], i + seed), p.x, p.z, p.yaw, { y: 0.35, scale: 0.8, solid: false });
  }
  // Fairy lights in swags all the way round, and what they do to the road
  const n = 15;
  for (let i = 0; i < n; i++) {
    const p = onIsle((i + 0.5) / n, -0.34);
    const [a, b] = [onIsle(i / n, -0.34), onIsle((i + 1) / n, -0.34)];
    s.put(bulbString(Math.round(Math.hypot(a.x - b.x, a.z - b.z) * 10) / 10, 0.28, i % 3), (a.x + b.x) / 2, (a.z + b.z) / 2, p.yaw, { y: 1.62, solid: false });
    if (i % 2 === 0) { const q = onIsle((i + 0.5) / n, -1); s.light(q.x, 1.3, q.z, 0xffc070, 1.5, 5); }
  }
  if (seed === 1) s.put(birdBath(), 5.6, 0.6, 0, { y: 2.05, solid: false }).put(admiralGnome(1), 4.9, 1.3, 40, { y: 2.05, solid: false }).put(admiralGnome(0), 6.4, 1.2, -30, { y: 2.05, solid: false });
  else s.put(admiralGnome(0), 6.8, 0, 90, { y: 2.05, scale: 1.3, solid: false }).put(admiralGnome(2), 6, 1, 70, { y: 2.05, solid: false }).put(admiralGnome(1), 6, -1, 110, { y: 2.05, solid: false }).put(birdBath(), -6, 0.3, 0, { y: 2.05, solid: false });
  return s;
}

/** A cafe table with its chairs pushed in, and one that is not */
function table(s: Spot, x: number, z: number, look: number, opts: { out?: number; color?: number; shade?: boolean; things?: 'cup' | 'plates' | 'flowers' } = {}): void {
  s.spot(x, z, look, (t) => {
    t.put(cafeTable(0.36), 0, 0);
    const n = opts.shade ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const pulled = i === opts.out;
      const a = (i * 360) / n;
      const d = pulled ? 0.95 : 0.52;
      t.put(cafeChair(opts.color), Math.sin((a * Math.PI) / 180) * d, Math.cos((a * Math.PI) / 180) * d, a + 180 + (pulled ? 34 : 0));
    }
    if (opts.shade) t.put(parasol(1.3, 0xb5a98c, opts.color ?? 0x4a6a62), 0, 0);
    if (opts.things === 'cup') t.put(mug(0xb8b0a0), 0.12, 0.1, 30, { y: 0.74, solid: false });
    if (opts.things === 'plates') t.put(plateStack(2), 0.1, 0, 0, { y: 0.74, solid: false });
    if (opts.things === 'flowers') t.put(pottedPlant('daisy', 0.07, 0x7a5a4a, 2), -0.12, 0.05, 0, { y: 0.74, solid: false });
  });
}

function roads(stage: Stage): void {
  // One line of rails: down the south side of Main street, round the terrace, down the west side of Station street
  const rails: Tile[] = curve([[4, 14.6], [14, 14.6], [22, 14], [34, 16.4], [46, 16.8], [54.6, 18.2], [60.4, 23.4], [61.6, 30], [60.6, 38], [62.2, 48], [62.6, 58], [61, 68]]);
  along(stage, rails, 2.8, (s) => s.put(tramRail(2.84), 0, 0, 0, { solid: false, y: 0.004 }));
  const offset = (line: Tile[], d: number): Tile[] => line.map(([c, r], i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [c - ((b[1] - a[1]) / l) * d, r + ((b[0] - a[0]) / l) * d];
  });
  const station: Tile[] = curve([[64, 66], [66.6, 54], [63, 40], [64.6, 26]]);
  const edges: Array<[Tile[], (c: number, r: number) => boolean]> = [
    [offset(MAIN, -3.35), (c) => c < 49],
    [offset(MAIN, 3.35), (c) => (c < 26.6 || c > 31.4) && (c < 41 || c > 45.6) && c < 48],
    [offset(station, -3.35), (_c, r) => (r < 28 || r > 32.4) && (r < 43 || r > 47.6) && r > 31],
    [offset(station, 3.35), (_c, r) => r > 29],
  ];
  for (const [line, ok] of edges) {
    along(stage, line, 3, (s, i) => {
      const at = s.world(0, 0, 0);
      const col = at.x / 3.2 + stage.map.cols / 2;
      const row = at.z / 3.2 + stage.map.rows / 2;
      if (!ok(col, row)) return;
      s.put(kerb(3.02), 0, 0, 0, { y: -0.07, solid: false });
      if (i % 4 === 1) s.put(gutter(2.4), 0, 0.36, 0, { y: 0.003, solid: false });
    });
  }
  // The kerb side: lamps, trees in round tubs, benches with their backs to the traffic that never comes
  const rows: Array<[Tile[], number, (c: number, r: number) => boolean]> = [
    [offset(MAIN, -4.1), 1, (c) => c > 11 && c < 20],
    [offset(MAIN, 4), -1, (c, r) => c > 9 && (c < 25.4 || c > 32) && c < 41.4 && Math.abs(r - 14) < 9],
    [offset(station, -4), -1, (_c, r) => (r > 33.5 && r < 42.4) || (r > 48.6 && r < 61)],
    [offset(station, 4), 1, (_c, r) => r > 33 && r < 63 && Math.abs(r - 38) > 1.6],
  ];
  rows.forEach(([line, side, ok], k) => along(stage, line, 5.6, (s, i) => {
    const at = s.world(0, 0, 0);
    if (!ok(at.x / 3.2 + stage.map.cols / 2, at.z / 3.2 + stage.map.rows / 2)) return;
    const z = side > 0 ? 180 : 0;
    const kind = (i + k) % 4;
    if (kind === 0 || kind === 2) s.put(kind ? swanLamp(4.4, 1.1) : lanternPost(3.8), 0, 0, z + 180);
    else if (kind === 1) s.put(treeTub(), 0, 0).put(tree(4.6 + (i % 3) * 0.5, (['gold', 'blossom', 'green', 'copper'] as const)[(i + k) % 4], i % 5), 0, 0, i * 50, { y: 0.45, solid: false });
    else {
      s.put(parkBench(1.7, 0x6b4a2c, i % 8), -0.6, 0, z).put(litterBin(0x35503f, i % 3 === 0), 0.9, 0);
      if (i % 2) s.put(personalBit((['shopping', 'letter', 'lunchbox', 'postcard'] as const)[(i >> 1) % 4]), -0.9, 0, 20, { y: 0.48, solid: false });
    }
  }));
  for (const [c, r, word] of [[12, 12, 'BALLAST'], [31, 13.6, 'TRAM'], [46, 13.4, 'WATER'], [64.4, 30.6, 'BALLAST'], [61.6, 42, 'WATER'], [68, 60, 'TRAM']] as const) stage.put(manhole(0.8, 'round', word), c, r, c * 9, { solid: false });
}

function mainStreet(stage: Stage): void {
  stage.spot(10.4, 8.6, 0, (s) => {
    s.put(deliveryTrike(), -4.2, 0.2, -70).put(pavementBoard('Rolls today.\nRolls tomorrow.\nIn 128 years:\nrolls.'), 2.6, 0.4, 16);
    table(s, -1.2, 1, 20, { out: 1, things: 'cup' });
  });
  stage.spot(15.2, 7.6, 0, (s) => {
    s.put(parkBench(1.7, 0x6b4a2c, 2), 2.6, -1.2, -10).put(pavementBoard('Haircuts.\nPatch: you are\nalways welcome\nto sit.'), -2.8, 0.2, -14);
  });
  stage.spot(12.4, 17.4, 180, (s) => {
    s.put(suitcase('trunk', 0x4a3a2a, 1), 1.8, -1.2, 10).put(floorLamp(0x7a5a3a, false), 2.7, -1.1).put(coffeeTable(0x5a3c22, 1, 0.5), 0.7, -0.9, 6);
    s.put(tableLamp(0xc88a4a, 'pot', false), 0.8, -0.9, 0, { y: 0.42, solid: false });
  });
  // Main street's island block has a paper stand at its head
  stage.spot(28.6, 11.9, 90, (s) => s.put(newsStand(), 0, 0.2).put(paperStack(14, 1), 1.5, 0.8, 12).put(paperStack(9, 2), 1.4, 0.3, -8));
  stage.spot(15.6, 11.5, -90, (s) => s.put(postBox(), 0, 0.2).put(fingerPost(['Cinema', 'Tram', 'Lou\'s', 'Lost and found']), 1.3, 0.4, 30).put(litterBin(0x35503f, true), -1, 0.3));
  // Low island: a hedge with a bench on each side
  for (const [c, r, k] of [[35.4, 13.65, 1], [36.8, 13.75, 2], [38.2, 13.85, 3], [39.6, 13.95, 4]] as const) stage.spot(c, r, -5, (s) => (k % 2 ? s.put(tree(4.2, 'gold', k), 0, 0, k * 40, { y: 1.55, solid: false }) : s.put(topiary('mop'), 0, 0, 0, { y: 1.6, solid: false })));
  stage.spot(37.5, 13.8, -4.5, (s) => isle(s, 1).light(-5, 4.6, 0, 0xffc27c, 1.6, 8).light(4, 4.6, 0, 0xffc27c, 1.6, 8));
  stage.spot(41.4, 14, 90, (s) => s.put(parkBench(1.7, 0x6b4a2c, 6), 0, 0.3).put(crewMug('Tomas', false), 0.4, 0.3, 20, { y: 0.48, solid: false }));
  // Arcade: tables under the lights, one chair pulled out
  stage.spot(29.6, 5.9, 0, (s) => {
    table(s, -0.7, 0.1, 15, { color: 0x4a4a62, things: 'cup' });
    table(s, 0.8, 0, 80, { out: 1, color: 0x4a4a62, things: 'flowers' });
    s.put(planter(0, 0x7a7466, 2), -2.1, -0.4).put(planter(0, 0x7a7466, 1), 2.1, -0.4);
  });
  stage.spot(34, 6, 0, (s) => s.put(parkBench(1.7, 0x5a3a24, 5), 0, -0.3).put(personalBit('shopping'), 0.5, -0.3, 10, { y: 0.48, solid: false }).put(umbrellaStand(), 1.3, -0.5));
  stage.spot(39.4, 7, -10, (s) => {
    s.put(photoBooth(), 0, -0.4);
    s.put(pram(0x2c3a52, 1), 2.4, 0.2, 60);
  });
  // The cinema, and the queue that is still in order
  stage.wall(53, 6.6, 9.4, (w) => {
    w.put(cinemaFront(stage.mended), 0, 0.28);
    if (stage.mended) for (const x of [-3.4, 0, 3.4]) w.light(x, 3, 5.4, 0xffd08a, 1.3, 8).light(x, 8.4, 4, 0xffc070, 1, 9);
    w.put(popcornCart(), 5.9, 1.5, -24).put(ropeBarrier(3, 'QUEUE STARTS HERE. YOU ARE FIRST. PATCH'), -3.6, 2.7, 0);
    w.put(paperRocket(0xc8b070), 1.6, 1.6, 40, { y: 5.6, tip: 74, solid: false });
    w.each(personalBit('shopping'), [[-2.6, 2.1, 20], [-3.4, 2.2, -10]]);
    w.put(paperLitter(1.6, 3, 'tickets'), 0.4, 2.6).hum('projector', 0, 0.6, 0.6).hum('neon', 3, 1, 0.6);
  });
  stage.wall(47.6, 7.6, 2.4, (w) => w.put(posterCase('film horse', true, false, 0x5a2a24), 0, 0.3, 0, { solid: false, y: 0.7 }));
  // The tram stopped at the kerb with its doors open, and Patch halfway through washing it
  stage.spot(51.4, 17.6, 177, (s) => {
    s.put(tram('Garden Deck'), 0, 0);
    s.put(scrapAnimal('cat'), 2.1, -0.2, 30, { y: 3.42, solid: false });
    s.put(longDuster(3), -3.4, 1.7, 0, { tip: -9 });
    patchWasHere(s, -4.4, 1.9, 20, 'LEFT SIDE DONE. RIGHT SIDE: YEAR 331');
    s.hum('transformer', 0, 0, 0.4).note('corner_lights', 1.2, 1.5, { wall: true, y: 1.5 });
  });
  stage.spot(46.4, 18.6, 180, (s) => s.put(tramStop(), 1.4, -0.4));
}

function square(stage: Stage): void {
  stage.spot(58.6, 26.2, 60, (s) => {
    s.put(bandstand(), 0, 0);
    const y = 0.62;
    s.put(drumKit(), 0, -1.1, 0, { y }).put(doubleBass(), -1.5, -0.4, 30, { y }).put(guitar(0x7a4a24), 1.5, -0.6, -30, { y, tip: -8 }).put(eddoTrumpet(), 0.6, 0.9, 20, { y: y + 0.46 }).put(cafeChair(0x6a2f28), 0.6, 0.9, 10, { y });
    s.put(label('EDDO: IT IS TUNED. I THINK. PATCH', 0.6, 1), 0, 2.72, 0, { y: 0.24, solid: false });
    s.light(0, 3, 0, 0xffc27c, 2.4, 9).reel(forgottenCamera(), 5.4, 7.6, [0, 2.6]);
  });
  stage.spot(61.2, 27.8, 60, (s) => {
    for (const [x, z, a] of [[0, 1.6, 180], [1.4, 1.7, 190], [2.7, 1.2, 205]] as const) s.put(cafeChair(0x6a2f28), x, z, a);
  });
  // Lou's terrace: two tables round the back, kept for people who are late
  stage.spot(62.4, 7.2, 0, (s) => {
    table(s, 0, 0, 30, { out: 2, color: 0x7a2a24, shade: true, things: 'plates' });
    s.note('corner_lou', 0.12, 0.16, { y: 0.75 });
  });
  stage.spot(74, 11, 90, (s) => {
    table(s, -2.2, -0.6, 0, { color: 0x7a2a24, things: 'flowers' });
    // One trace of Crane: he booked, every Friday, and nobody ever saw him come
    s.spot(1.6, -0.6, 0, (t) => {
      t.put(cafeTable(0.36), 0, 0).put(cafeChair(0x7a2a24), 0, 0.55, 180).put(pottedPlant('daisy', 0.07, 0x7a5a4a, 3), -0.1, -0.1, 0, { y: 0.74, solid: false });
      t.put(label('RESERVED: MR CRANE, FRIDAYS, ONE PERSON', 0.34, 0), 0, 0.32, 0, { y: 0.79, solid: false, tip: -14 });
    });
  });
  stage.spot(58.7, 8.7, 0, (s) => s.put(phoneBooth(), 0, 0, 30).put(bicycle(0, 0x7a3024), 1.9, 0.3, 12));
  stage.spot(70.2, 22.2, -60, (s) => s.put(bicycleRack(4), 0, 0).put(bicycle(1, 0x35564e), 0.5, 0.1, 90).put(sortingBins(), 2.6, 0));
  for (const [c, r] of [[56, 21.6], [61.8, 20], [69, 26.4], [54.2, 8.9]] as const) stage.put(globeLamp(), c, r);
  // Kerbside bollards round the foot of the stairs
  for (const [c, r] of [[54.4, 16.6], [55.5, 17.2], [62.4, 25], [62.9, 26.2]] as const) stage.put(bollard(), c, r);
}

function stationStreet(stage: Stage): void {
  stage.spot(63.9, 43.4, 0, (s) => {
    s.put(fountain(true), 0, 0);
    arc(s, 3.4, 20, 290, 4, (t, i) => t.put(parkBench(1.7, 0x6b4a2c, i + 1), 0, 0));
    s.put(label('WISHES: 4,112. ALL COUNTED. PATCH', 0.6, 1), 0, 2.3, 0, { y: 0.32, solid: false });
  });
  for (const [c, r, k] of [[63.3, 34.7, 2], [63.3, 36, 5], [63.2, 37.3, 3], [63.2, 38.5, 6]] as const) stage.spot(c, r, 90, (s) => (k > 4 ? s.put(topiary('mop'), 0, 0, 0, { y: 1.6, solid: false }) : s.put(tree(3.9, 'blossom', k), 0, 0, k * 50, { y: 1.55, solid: false })));
  stage.spot(63.3, 36.5, 87, (s) => isle(s, 2).light(-4, 4.4, 0, 0xffb87c, 1.6, 8).light(5, 4.4, 0, 0xffb87c, 1.6, 8));
  // Saturday market along the block in the middle
  stage.spot(63.7, 50.6, -93, (s) => s.put(marketStall('fruit'), 0, 0).put(crate(0.6, 0.35, 0.4, 0x7a5a34, 1), 1.7, 0.4, 20));
  stage.spot(64.2, 54.4, -90, (s) => s.put(marketStall('books', 0x3f5a6a), 0, 0).put(crate(0.6, 0.35, 0.4, 0x7a5a34, 2), -1.7, 0.3, -12));
  stage.spot(68, 51, 88, (s) => s.put(marketStall('cloth', 0x6a4a6a), 0, 0));
  stage.spot(68.4, 55.2, 92, (s) => s.put(marketStall('closed', 0x4a5a3a), 0, 0).put(cafeChairStack(5), 1.9, 0));
  stage.spot(70.9, 51.4, 90, (s) => {
    table(s, 2.6, 0.2, 10, { color: 0x54603c, things: 'cup' });
    table(s, -2.6, 0.3, -20, { out: 0, color: 0x54603c, things: 'plates' });
    s.put(pavementBoard('Cake.\nHalf price\nafter midnight.\nIt is after\nmidnight.'), 0, 0.8, 8);
  });
  stage.spot(69.4, 32.4, 90, (s) => s.put(postBox(), 0, -0.9).put(parkBench(1.7, 0x6b4a2c, 7), -1.8, -0.9).put(paperRocket(0x9ab0b4), 1, -0.6, 40));
  stage.spot(58.8, 37.3, -90, (s) => s.note('corner_lost', 1.6, -0.2, { y: 0.02 }).put(umbrellaStand(), -0.8, -0.2).put(umbrellaStand(), 0, -0.1).put(suitcase('child', 0xb08a24, 1), 0.8, 0, 20));
  stage.spot(61.4, 64, 0, (s) => s.put(roadBarrier(1.6, 'Closed'), 0, 0, 10).put(warningTape(3), 2.2, -0.2, 6));
  stage.wall(71, 57.4, 2.4, (w) => w.put(noticeBoard(2.2, ['lost cat', 'swaps', 'choir', 'bowling'], 5, 'Station Street'), 0, 0.3, 0, { y: 1.5, solid: false }));
  for (const [c, r] of [[60.2, 33], [67.4, 36.4], [60.4, 41.4], [68.4, 47], [62.2, 57.4], [70.2, 59]] as const) stage.put(lanternPost(3.8), c, r);
}

function metro(stage: Stage): void {
  stage.room('tickets', (r) => {
    const w = homely(r, { wall: 0x4a6a6a, floor: M.ceramic(0x6f7a74, { rough: 0.3 }), frame: 0x2f4a4c, lamp: 0xfff0d0, power: 2 });
    r.put(turnstiles(3), 0, -0.7).each(ticketMachine(), [[-2.6, -3.6, 40], [2.6, -3.6, -40]]);
    r.put(platformBench(4), 0, -3.7);
    w.back(posterRow('mind the doors', 3), 0, 1.7);
    r.put(suitcase('leather', 0x6a3f22, 3), 1.5, -3.4, 20);
  });
  stage.spot(34, 41.6, 0, (s) => {
    s.put(departures(true), 0, -2, 0, { y: 6.6, solid: false, over: true });
    s.cable([[-1.6, 6.6, -2], [-1.6, 11, -2]], 0.03).cable([[1.6, 6.6, -2], [1.6, 11, -2]], 0.03);
    s.put(alienTracks(4, 0), 2, 5, 80, { solid: false }).put(slimePool(1.6, 1.1, 3), -4, 5, 0, { solid: false });
  });
  for (const a of [150, 205, 335]) {
    const rad = (a * Math.PI) / 180;
    stage.spot(34 + Math.cos(rad) * 5.6, 42 + Math.sin(rad) * 5.6, 270 - a, (s) => s.put(platformBench(4, 0x8a5a30), 0, 0).put(litterBin(), 1.6, 0));
  }
  stage.spot(37.6, 47, 200, (s) => s.put(streetSign('gap'), 0, 0).put(wetFloorSign(1), 1.6, 0.4, 20));
}

function alleys(stage: Stage): void {
  // The back way to the metro: bins, bicycles and a cook's chair for cigarettes nobody was allowed
  stage.wall(25, 24, 2, (w) => w.put(sortingBins(), 0, 0.75).put(crate(0.7, 0.5, 0.5, 0x6a5a3a), 1.5, 0.6, 9));
  stage.wall(31, 27, 2, (w) => w.put(bicycle(2, 0x5a6a34), 0, 0.55, 90).put(jerrycan(0x5a6a60), 1.2, 0.5));
  stage.wall(50, 44.6, 2, (w) => w.put(cafeChairStack(6), 0, 0.6).put(cafeChairStack(4), 0.8, 0.65, 8).put(broom(0), 1.5, 0.35, 0, { tip: 7 }));
  stage.wall(53, 50, 2, (w) => w.put(crate(1.1, 0.7, 0.7, 0x5a6a60, 3), 0, 0.7, 4).put(crate(0.8, 0.6, 0.6, 0x7a4a2a), 0.1, 0.7, -7, { y: 0.7 }).put(personalBit('lunchbox'), 1, 0.6, 20));
  stage.wall(47, 21.6, 2, (w) => w.put(raisedBed(1.8, 0.5, 0.45, 'mixed', 3), 0, 0.6).put(wateringCan(), 1.3, 0.6, 70));
  stage.wall(44, 27.4, 2, (w) => w.put(almostRightRepair(1), 0, 0.3, 0, { solid: false, y: 0.4 }));
  stage.spot(52, 28.4, 10, (s) => s.put(hopscotch(), 0, 0, 78).put(childChalk(2, 1.8), 3.4, 1.4, 20));
  stage.spot(28, 27.6, 0, (s) => s.put(stain('oil', 1.4, 3), 0, 0).put(waterLeak(), -2.4, 0.6, 0, { solid: false }));
  stage.spot(50, 47.4, 0, (s) => s.put(stain('coffee', 1.6, 5), 0, 0));
}

function trouble(stage: Stage): void {
  // West end: what is left of the last party before the long sleep, and what moved in
  cradle(stage, 8.6, 7.8, { size: 2.2, seed: 6, y: 4.6 });
  stage.spot(6.6, 16.6, 30, (s) => {
    s.put(improvisedBarricade(2.6), 0, 0).put(cafeChairStack(3), 1.9, 0.2, 30).put(shellCasings(2), 0.4, -1).put(scorchMark(1.6), -1.6, -1.4);
  });
  stage.spot(10, 12.6, 0, (s) => s.put(brokenGlass(1, 2), 0.6, -1).put(resinFloor(3, 2, 4), -3, 1, 10, { solid: false }));
  stage.spot(68.4, 68.4, -40, (s) => {
    s.put(collapsedCeiling(2.4), 0, 0).put(rubbleHeap(1.6, 3), -2.2, 0.6, 40).put(brokenFurniture(1), 1.8, -1.6, 20);
  });
  stage.spot(60.2, 66.2, 30, (s) => s.put(blanketHeap(0x6a5a7a, 0.9, 3), 0, 0).put(suitcase('duffel', 0x54603c, 2), 1.2, -0.4, 30).put(rubbleHeap(1.3, 6), -1.6, 0.4));
  for (const [c, r, k] of [[5.4, 9.4, 1], [68.6, 65.6, 2], [30.4, 47, 3]] as const) stage.wall(c, r, 2, (w) => w.put(rubbleHeap(1.4, k), 0, 0.9, k * 60).put(brokenFurniture(k % 3), 1.5, 1, k * 40));
}

function overhead(stage: Stage): void {
  const cross = (col: number, row: number, yaw: number, y: number, model: Parameters<Spot['put']>[0]): void => void stage.spot(col, row, yaw).put(model, 0, 0, 0, { y, solid: false, over: true });
  // Strings across Main street, wall to wall
  cross(12.6, 12.6, 94, 8.4, bulbString(36, 2.4, 1, false, 0.12));
  cross(18.4, 11.6, 90, 8, bunting(36, 2, 2));
  cross(31, 12.6, 80, 9.4, bulbString(38, 2.6, 2, false, 0.1));
  cross(41.6, 14.2, 88, 8.6, bunting(32, 2, 4));
  cross(47.4, 13.2, 92, 9, bulbString(34, 2.4, 3, false, 0.15));
  cross(50.4, 12.4, 96, 10.4, streetBanner('See you at the other end', 9, 1.1));
  // The square: a star of lights over the crossing
  cross(60.6, 21.6, 40, 11, bulbString(40, 3, 1, true, 0.2));
  cross(60.6, 21.6, -20, 11.6, bulbString(44, 3.2, 1, false, 0.1));
  // Station street
  cross(64.4, 30.8, 2, 8.6, lanternString(36, 2, 3));
  cross(63.6, 41, 0, 9, bulbString(35, 2.4, 4, false, 0.1));
  cross(64, 45.6, -4, 8.4, bunting(38, 2, 6));
  cross(66, 53, -3, 9.2, lanternString(38, 2.2, 5));
  cross(65.6, 60, 4, 8.6, bulbString(36, 2.4, 2, false, 0.3));
  // The night the picture house opened again
  if (stage.mended) {
    cross(53, 9.6, 0, 7.6, bulbString(22, 1.6, 2, true, 0));
    cross(53, 12.4, 4, 7.8, lanternString(26, 1.8, 7));
    cross(56.8, 15.4, -8, 8.4, bulbString(30, 2, 1, false, 0));
    cross(58.6, 26.2, 60, 8, lanternString(24, 1.6, 8));
    cross(58.6, 26.2, -30, 8.4, bulbString(26, 1.8, 3, true, 0));
  }
  // Work lamps on wires in the alleys
  for (const [c, r, yaw] of [[27.4, 25.6, 0], [28.6, 20, 0], [46, 24.4, 20], [52, 28.6, 70], [51, 47, 90], [56, 46.6, 90]] as const) cross(c, r, yaw, 5.4, spanLamp(13, 0.5));
}

/**
 * The parade of the last Saturday, still tied to the roofs and the islands. They pull at their ropes, and pull harder
 * as long as there is shooting. The cat looks at the tram all day: the real one lies on the roof of it.
 */
function parade(stage: Stage): void {
  const fly = (col: number, row: number, yaw: number, foot: number, up: number, k: number, model: Parameters<Spot['put']>[0], air: (up: number) => AirBody, glow: Array<[number, number, number]>): void => void stage.spot(col, row, yaw, (s) => {
    const { x: wx, y: deck, z: wz } = s.world(0, 0, 0);
    stage.keepSeen.push({ x: wx, z: wz, r: 8.5, high: 'only' });
    s.actor(model, 0, 0, 0, (g, t, _dt, view) => {
      const pull = 1 + view.alert * 0.7;
      g.rotation.x = (Math.sin(t * 0.31 + k * 2.1) * 0.035 + Math.sin(t * 0.83 + k) * 0.012) * pull;
      g.rotation.z = (Math.sin(t * 0.27 + k * 1.3) * 0.04 + Math.sin(t * 0.71 + k * 3) * 0.012) * pull;
      g.rotation.y = Math.sin(t * 0.17 + k) * 0.07;
      g.position.y = Math.sin(t * 0.43 + k * 1.9) * 0.08;
    }, { abs: foot, over: true, air: air(up) });
    for (const [x, y, z] of glow) s.light(x, foot + up + y - deck, z, 0xffd6a0, 3.2, 11);
  });
  const knot = (col: number, row: number, foot: number): void => void stage.spot(col, row).put(paradeKnot(), 0, 0, 0, { abs: foot, solid: false });
  fly(22, 11, -4, 5, 6.2, 1, bigDuck(6.2), AIR.duck, [[1, -3.6, 4.6], [-1, -3.6, -4.6], [6, 1, 4]]);
  fly(37.5, 13.8, -5, 1.75, 9.6, 2, bigCat(9.6), AIR.cat, [[1, -4, 6], [-1, -4, -6]]);
  fly(66, 50.6, 90, 5, 6, 3, bigHorse(6), AIR.horse, [[1, -3.4, 4], [2, -3.4, -4], [6.4, 1.4, 1]]);
  fly(63.3, 36.5, 180, 1.75, 8.6, 5, bigPatch(8.6), AIR.patch, [[2.4, -3, 6.4], [-2.6, -3, 6.4], [0, 0, -6]]);
  // This one got away
  fly(56.4, 19.4, 80, 6.6, 9, 4, bigMoon(9), AIR.moon, [[3.4, 0.6, 2.4], [3.4, -1, -2.4]]);
  knot(22, 11, 5);
  knot(66, 50.6, 5);
  stage.wall(21.4, 18.4, 3, (w) => {
    w.put(paradePoster(), 0.4, 0.42, 4).put(paradePump(), 2, 0.7, -8);
    w.note('corner_parade', 1.25, 0.95, { y: 0.02 });
  });
}

/** What stands between two shop doors */
const PAVEMENT: WallThing[] = [
  (w, _x, i) => w.put(planter(i % 3, i % 3 === 1 ? 0x6b4a2c : 0x7a7466, i % 4), 0, 0.42),
  (w) => w.put(litterBin(), 0, 0.4),
  (w, _x, i) => w.put(parkBench(1.5, 0x6b4a2c, i % 8), 0, 0.5),
  (w, _x, i) => w.put(bicycle(i % 3, [0x7a3024, 0x35564e, 0x8a6a24][i % 3]), 0, 0.45, 90),
  (w) => w.put(drinkingFountain(), 0, 0.36),
  (w, _x, i) => w.put(cafeChairStack(3 + (i % 3)), 0, 0.42, i * 9),
  (w, _x, i) => w.put(paperStack(8 + (i % 5), i % 3), 0, 0.4, 8).put(paperStack(5, (i + 1) % 3), 0.4, 0.5, -20),
  (w, _x, i) => w.put(crate(0.6, 0.4, 0.4, 0x7a5a34, i % 4), 0, 0.4, 5).put(pottedPlant('spider', 0.13, 0x9a5a38, i % 5), 0, 0.4, 0, { y: 0.4, solid: false }),
  (w, _x, i) => w.put(housePalm(i), 0, 0.45),
  (w) => w.put(sweptHeap(), 0.2, 0.5).put(broom(0), -0.2, 0.2, 0, { tip: 7 }),
  (w) => w.put(postBox(), 0, 0.4),
];
const housePalm = (i: number): ReturnType<typeof pottedPlant> => pottedPlant('palm', 0.24, 0x7a7466, i % 5);

export const corner: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    cryo: { name: 'paving', colors: [0x6a675e, 0x5a5850, 0x77736a] },
    plaza: { name: 'asphalt' },
    hive: { name: 'cobbles' },
    smelter: { name: 'hex' },
    bridge: { name: 'paving', colors: [0x6e6455, 0x5f574b, 0x7c7060] },
    sanctum: { name: 'encaustic' },
  },
  edges: { face: { name: 'firebrick' }, cap: 0x7a7466, nosing: 0x9a7a3a, glow: 0.12 },
  rooms: ROOMS,
  dust: 0.3,
  mood: {
    hemiSky: 0x5a6ea0, hemiGround: 0x2a2030, hemi: 0.42,
    keyColor: 0x9ab4ea, key: 0.5, rimColor: 0xff9460, rim: 0.3,
    fogColor: 0x121628, fogDensity: 0.0046, haze: 0.007,
    lampColor: 0xffc284, lampAccent: 0xff9a50, lamp: 0.42,
    env: { top: 0x7a8cc0, side: 0x7a5648, floor: 0x1a1a22, intensity: 0.42 },
    grade: { shadows: 0x0a1028, highlights: 0xffe4c4, saturation: 1.07, contrast: 1.12, exposure: 1 },
  },
  *dress(stage) {
    // The hall round the metro is a station, everything else is a street
    const station = (b: { x: number; z: number }): boolean => Math.hypot(b.x / 3.2 + 40 - 34, b.z / 3.2 + 37.5 - 42) < 7.4;
    yield streetWalls(stage, { galleries: 0.3, lamps: [3, 5], where: (b) => !station(b) });
    yield metroWalls(stage, { where: station });
    for (const wish of SHOPFRONTS) yield openShop(stage, wish);
    yield upstairsWindows(stage, UPSTAIRS, 0.3);
    yield roads(stage);
    yield mainStreet(stage);
    yield square(stage);
    yield stationStreet(stage);
    yield metro(stage);
    yield alleys(stage);
    yield trouble(stage);
    yield overhead(stage);
    yield parade(stage);
    stage.wall(57.4, 24.4, 1, (w) => w.put(companyCamera(), 0, 0.3, 0, { y: 4.2, solid: false }).put(lullabySpeaker('small'), 1.6, 0.3, 0, { y: 4, solid: false }));
    stage.wall(24, 18.2, 1.2, (w) => w.put(pimDrawing(1), 0, 0.3, 0, { y: 1.5, solid: false }).note('corner_saturday', 0, 0.3, { wall: true, y: 1.6 }));
    stage.wall(57.6, 32.6, 1.2, (w) => w.put(louMenuBoard(2), 0, 0.3, 0, { y: 1.5, solid: false }));
    stage.spot(55.6, 19.8).put(bootPrints(5), 0, 0, 40, { solid: false });
    stage.spot(61.6, 9.6).put(dinerBooth(), -1.6, -3.2, 0);
    const over = skyCeiling(stage, { mood: 'night' });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, PAVEMENT, { every: [1, 3], z: 0.3 });
  },
};
