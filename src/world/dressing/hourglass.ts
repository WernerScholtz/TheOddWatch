import { crate, mug } from '../props/basics';
import { brokenFurniture, collapsedCeiling, improvisedBarricade, rubbleHeap, shellCasings, scorchMark, waterLeak } from '../props/damage';
import { luggagePile, suitcase, trafficCone } from '../props/freight';
import { pottedPlant } from '../props/gardenGrowing';
import { resinFloor, slimePool } from '../props/hive';
import { blanketHeap, cushion, floorLamp, sideTable, wingChair } from '../props/home';
import { brokenGlass, paperLitter, stain } from '../props/markingsWear';
import { companyCamera, umbrellaStand, forgottenCamera } from '../props/office';
import { broom, label, longDuster, sweptHeap, wetFloorSign } from '../props/patch';
import { dutyChart, sparePartsTray } from '../props/patchNook';
import { crewMug, farewellBanner, paperRocket, personalBit, pimCorner, pimDrawing } from '../props/people';
import { advertColumn, flowerTower, kiosk, marketPavilion } from '../props/plaza';
import { noticeBoard, posterCase } from '../props/posters';
import { TEAMS, type Team, clockLadder, clockHand, clockMiddle, greatClock, iceMachine, porterCart, rinkBoards, skateAid, skatePair, teamBanner } from '../props/rink';
import { scrapAnimal } from '../props/scrapAnimals';
import { barStool, departures, marketStall, popcornCart } from '../props/shops';
import { lullabySpeaker } from '../props/speaker';
import { cafeChair, cafeChairStack, cafeTable, drinkingFountain, globeLamp, lanternPost, litterBin, parkBench, pavementBoard, photoBooth, planter, platformBench, sortingBins, streetSign } from '../props/streetFurniture';
import { bulbString, bunting, lanternString, spanLamp } from '../props/streetOverhead';
import { skatersIn, skatersOut, skatingFloor, snowBlower, snowman, winterFir } from '../props/winter';
import type { Spot, Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { freightWalls } from '../walls/freight';
import { STYLED } from '../walls/kit';
import { type MetroPaint, metroWalls } from '../walls/metro';
import { HOUSES, streetWalls } from '../walls/street';
import { burrowGrowth } from '../walls/burrow';
import { ductCeiling, resinCeiling, skyCeiling } from '../walls/ceilings';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, cradle, patchWasHere, upstairs, upstairsWindows } from './scenes';
import { openShop, shopRoom } from './shops';

/**
 * Hourglass: the Winter Hall and the market, with a great clock over the neck between them. On the last evening the
 * whole crew brought its luggage here, and there was only one place big enough to put it: round the skating rink.
 * It is still there, in rows, sorted by Patch, first by cabin, then by colour, then by how much it would be missed.
 */

const WINTER: MetroPaint = { name: 'Winter Hall', tile: 0x9ba6a4, dado: 0x24465a, course: 0x4a2f22, enamel: '#24465a' };

const SHOPFRONTS = [
  // Round the ice
  shopRoom('skates', 'skates', 9.6, 23.4),
  shopRoom('cocoa', 'cocoa', 14, 39.6),
  shopRoom('luggage', 'luggage', 26.4, 38.8, { w: 5.6 }),
  shopRoom('tickets', 'travel', 27, 7.4),
  // In the neck
  shopRoom('bowling', 'bowling', 49.4, 19.8, { h: 2.9 }),
  shopRoom('quilts', 'quilts', 47.4, 26.2),
  // Market
  shopRoom('greens', 'greens', 70, 7.4, { h: 2.6 }),
  shopRoom('spices', 'spices', 70.6, 38.7, { h: 2.4, sill: 0.3 }),
  shopRoom('cheese', 'cheese', 87.4, 18, { h: 2.6 }),
  shopRoom('hats', 'hats', 87.4, 28, { h: 2.6 }),
  shopRoom('cobbler', 'cobbler', 82.6, 10.4, { h: 2.6 }),
  shopRoom('clocks', 'clocks', 82.6, 35.8, { h: 2.6 }),
];
const UPSTAIRS: RoomWish[] = [
  ...[45, 48, 51.4].map((c, i) => upstairs(`n${i}`, c, 19.8, i % 3 === 1 ? 2.6 : 2, 1.8)),
  ...[45, 48.4, 51.6].map((c, i) => upstairs(`s${i}`, c, 26.2, i % 3 === 0 ? 2.6 : 2, 1.8)),
  ...[[57, 16.6], [57, 29.6], [87.6, 21], [87.6, 25.4], [84.6, 11.8], [84.6, 34.6]].map(([c, r], i) => upstairs(`k${i}`, c, r, i % 3 === 2 ? 2.6 : 2)),
];

const at3 = (s: Spot): { x: number; z: number } => { const p = s.world(0, 0, 0); return { x: p.x, z: p.z }; };

function winterHall(stage: Stage): void {
  const mid = stage.spot(26, 23, 0);
  // The round kiosk in the middle of the ice carries the tree of the last winter party, and the whole watch skates round it
  mid.put(skatingFloor(), 0, 0, 0, { y: 7, solid: false }).put(winterFir(8.2), 0, 0, 0, { y: 7.48, solid: false });
  mid.hum('waltz', 0, 0, 1);
  const music = stage.hums[stage.hums.length - 1];
  for (const [ring, way] of [[skatersOut(), 1], [skatersIn(), -1]] as const) {
    let down = 0;
    let turn = 0;
    mid.actor(ring, 0, 0, 0, (o, _t, dt, view) => {
      // When there is shooting they go in under the floor, and the music stops
      down += Math.sign((view.alert > 0.5 ? 1 : 0) - down) * Math.min(dt * 0.4, Math.abs((view.alert > 0.5 ? 1 : 0) - down));
      turn += dt * 0.13 * way * (1 - down);
      o.rotation.y = turn;
      o.position.y = -2.4 * down * down * (3 - 2 * down);
      o.visible = down < 0.995;
      music.level = 1 - down;
    }, { y: 7.48, over: true });
  }
  stage.snows.push({ ...at3(mid), r: 31, top: 17.4, roof: { r: 6.2, y: 7.5 } });
  for (let i = 0; i < 10; i++) {
    const a = i * 36 + 12;
    const rad = (a * Math.PI) / 180;
    stage.spot(26 + Math.cos(rad) * 6.6, 23 + Math.sin(rad) * 6.6, -a).put(bulbString(25, 1.6, i % 3 === 0 ? 1 : 0, false, 0.1), 0, 0, 0, { y: 10.4, roll: -9, solid: false, over: true });
  }
  mid.light(0, 10, 4.6, 0xffc88a, 2.6, 13).light(0, 10, -4.6, 0xffc88a, 2.6, 13).light(4.6, 10, 0, 0xffc88a, 2.6, 13).light(-4.6, 10, 0, 0xffc88a, 2.6, 13);
  // Boards along the foot of the promenade, except where the stairs come down
  const words = ['Please fall quietly', '', 'Aegis Tea', '', 'Mind the children', '', 'No horses'];
  let k = 0;
  arc(mid, 26.4, 0, 352, 44, (t, _i, a) => {
    const near = (b: number, w: number): boolean => Math.abs(((a - b + 540) % 360) - 180) < w;
    if (near(170, 17) || near(290, 17) || near(70, 17) || near(0, 26)) return;
    t.put(rinkBoards(3.6, words[k++ % words.length]), 0, 0);
  });
  stage.spot(20.4, 27.4, 38, (s) => {
    s.put(iceMachine(), 0, 0).put(trafficCone(1), 2.4, 0.6);
    patchWasHere(s, -1.4, 1.9, 10, 'ICE CHECKED. STILL COLD. YEAR 331');
  });
  arc(mid, 22.6, 206, 236, 6, (t, i) => t.put(skateAid([0x8a3024, 0x2f5a6a, 0x8a7a24, 0x4a6a3a, 0x6a3a5a, 0x8a4a24][i]), 0, 0, i * 7 - 18));
  stage.spot(31.2, 28.6, 0, (s) => s.put(skateAid(0x2f5a6a), 0, 0, 200).put(skatePair(0x6a2f28), 0.8, 0.3, 40).put(personalBit('glasses'), -0.6, 0.5, 20));
  // Balcony seats: benches at the rail, looking down on the ice
  for (const [a0, a1, n] of [[200, 268, 7], [312, 330, 2], [98, 150, 5], [32, 48, 2]] as const) {
    arc(mid, 33.4, a0, a1, n, (t, i) => {
      t.put(parkBench(1.7, 0x5a4a3a, (i + n) % 8), 0, 0);
      if (i % 3 === 1) t.put(blanketHeap([0x7a3a34, 0x3f5a6a, 0x8a7a3a][i % 3], 0.6, i), 0.3, 0, 20, { y: 0.46, solid: false });
      if (i % 3 === 2) t.put(mug([0x9a4a30, 0x4a6a72][i % 2]), -0.5, 0, 0, { y: 0.48, solid: false });
    });
  }
  // Four of the watch in snow, along the boards. The last one has been made again every winter
  for (const [k, d] of [[0, 112], [1, 122], [2, 133], [3, 322]] as const) arc(mid, 24.2, d, d, 1, (t) => t.put(snowman(k), 0, 0, 8 - k * 5));
  arc(mid, 21.8, 127, 127, 1, (t) => t.note('hourglass_skaters', 0, 0, { y: 0.03 }));
  arc(mid, 24, 254, 254, 1, (t) => t.put(snowBlower(), 0, 0, 12).put(label('SNOW IS SWITCHED OFF EVERY MORNING. IT DOES NOT LISTEN. PATCH', 0.7, 1), 1.1, 0.5, 6, { y: 0.03, tip: -76, solid: false }));
  // Two seats, one blanket, nobody else that evening
  arc(mid, 34, 182, 182, 1, (t) => t.put(cushion(0x8a4a34, 'button'), 0, 0.2));
}

/** Rows of cases on the promenade: sorted, labelled, and in Patch's way every single Monday */
function luggage(stage: Stage): void {
  const kinds = ['leather', 'shell', 'duffel', 'vanity', 'trunk', 'child'] as const;
  const colors = [0x6a3f22, 0x3f5a64, 0x7a2f28, 0x54603c, 0x3a2a20, 0x8a6a24];
  /** `n` cases wide, `deep` rows, a second and third layer where the cases are flat */
  const rows = (s: Spot, n: number, deep: number, seed: number): void => {
    for (let r = 0; r < deep; r++) {
      for (let i = 0; i < n; i++) {
        const q = (i * 7 + r * 3 + seed) % 6;
        if ((i * 5 + r + seed) % 11 === 4) continue;
        const x = (i - (n - 1) / 2) * 0.88;
        const z = (r - (deep - 1) / 2) * 0.98;
        const turn = ((i * 31 + r * 17) % 16) - 8;
        s.put(suitcase(kinds[q], colors[(i + r * 2 + seed) % 6], (i + seed) % 7), x, z, turn);
        if (q === 4 || (q === 0 && (i + r) % 2)) {
          s.put(suitcase('leather', colors[(i + r + seed + 2) % 6], (i + r) % 7), x, z, turn + 9, { y: q === 4 ? 0.52 : 0.62, solid: false });
          if ((i + r) % 3 === 0) s.put(suitcase('vanity', colors[(i + seed + 4) % 6], 0), x, z, turn - 14, { y: 1.14, solid: false });
        }
      }
    }
    s.put(label(`ROW ${seed}. ALL PRESENT. PATCH`, 0.5, 0), 0, (deep / 2) * 0.98 + 0.5, 0, { y: 0.02, tip: -80, solid: false });
  };
  stage.spot(14.6, 13.8, 30, (s) => {
    rows(s, 7, 4, 1);
    s.put(porterCart(), 4.4, 0.6, 80).put(suitcase('trunk', 0x4a3a2a, 2), 4.4, 0.6, 80, { y: 0.43, solid: false }).put(suitcase('leather', 0x6a3f22, 1), 4.45, 0.5, 74, { y: 0.92, solid: false });
  });
  stage.spot(14.8, 32.6, -34, (s) => {
    rows(s, 8, 4, 3);
    s.put(scrapAnimal('dachshund'), 0.1, 2.5, 90);
    s.put(luggagePile(2), -4.8, 1, 20);
  });
  stage.spot(33.4, 14.6, 58, (s) => {
    rows(s, 7, 3, 5);
    s.put(porterCart(0x5a3a2a), -4.4, 0.4, 10).put(suitcase('shell', 0x3f5a64, 3), -4.6, 0.4, 0, { y: 0.43, solid: false }).put(suitcase('child', 0xb08a24, 1), -4.1, 0.4, 14, { y: 0.43, solid: false });
  });
  stage.spot(34.8, 31.2, -52, (s) => {
    rows(s, 7, 3, 2);
    s.put(luggagePile(4), 4.4, 0.4, -30);
    // Somebody sat down on his case to wait, and somebody else stayed with him
    s.put(suitcase('trunk', 0x3a2a20, 6), -4.6, 0.2, 14).put(personalBit('letter'), -4.6, 0.2, 30, { y: 0.5, solid: false }).put(pimCorner('plush'), -3.8, 0.6, -30);
  });
}

/** Columns, kiosks and trees in tubs, so that nobody ever sees the whole hall at once */
function landmarks(stage: Stage): void {
  stage.spot(12.6, 23).put(kiosk('Papers', 'yesterday\'s, mostly', 0x24465a), 0, 0, 20);
  stage.spot(22.6, 36.4).put(kiosk('Mittens', 'sold in threes', 0x6a2f28), 0, 0, 0);
  for (const [c, r, a, names] of [[21.4, 10.4, 30, ['skating', 'earth', 'last dance']], [37.6, 12.8, 200, ['pond', 'tram', 'choir']], [37.8, 33.2, 330, ['rocket show', 'atrium', 'coffee']], [16.6, 36.6, 80, ['second trumpet', 'new home', 'skating']], [57.6, 21, 90, ['film horse', 'bowling', 'atrium']], [64.4, 21.4, 60, ['dancing', 'earth', 'band night']], [64.4, 24.8, 100, ['pond', 'vote noor', 'film mop']]] as const) {
    stage.spot(c, r).put(advertColumn([...names], c < 42 ? 0x24465a : 0x2c4038), 0, 0, a);
  }
  for (const [c, r] of [[29.4, 9.8], [12.8, 28.6], [27.6, 36.8], [36.4, 17.4], [36.4, 28.8]] as const) stage.spot(c, r).put(flowerTower(Math.round(c)), 0, 0, c * 20);
}

function neck(stage: Stage): void {
  stage.spot(44, 23, 90, (s) => {
    s.put(greatClock(21, 4.6, stage.mended), 0, 0, 0, { y: 6.4, solid: false });
    // Runs with the clock on the wall of whoever is playing, eleven minutes late
    if (stage.mended) for (const side of [-1, 1]) for (const small of [true, false]) {
      s.actor(clockHand(4.6, small), 0, side * (small ? 0.6 : 0.65), 0, (o) => {
        const now = new Date();
        const m = now.getHours() * 60 + now.getMinutes() - 11 + Math.floor(now.getSeconds() / 5) / 12;
        o.rotation.z = -side * Math.PI * 2 * (small ? m / 720 : m / 60);
      }, { y: 6.4 + clockMiddle(4.6), over: false });
    }
  });
  stage.wall(45.9, 26.2, 1, (w) => {
    if (stage.mended) {
      w.put(clockLadder(7), 0.4, 0.75, 0).put(sparePartsTray(), 1.3, 0.9, 20).put(label('TRY 213. IT WAS THE SMALL HAND', 0.6, 1), -1, 0.32, 0, { y: 1.6, solid: false });
      w.note('hourglass_clock', -1, 0.32, { wall: true, y: 1.3 });
      return;
    }
    w.put(clockLadder(7), 0, 2, 0).put(sparePartsTray(), 1, 0.9, 20).put(label('TRY 212. MAYBE THE BIG HAND FIRST', 0.6, 1), -1, 0.32, 0, { y: 1.6, solid: false });
    w.note('hourglass_clock', -1, 0.32, { wall: true, y: 1.3 });
  });
  stage.wall(53.4, 26.2, 2.4, (w) => w.put(photoBooth(), 0, 0.95).put(barStool(0x3d5c60), 1.6, 0.6).note('hourglass_booth', -1.4, 0.32, { wall: true, y: 1.5 }));
  stage.wall(54.4, 19.8, 1.6, (w) => w.put(posterCase('dancing', true), 0, 0.3, 0, { y: 0.7, solid: false }));
  stage.wall(43.6, 19.8, 2, (w) => w.put(noticeBoard(2, ['bowling', 'swaps', 'lost cat'], 3, 'Halfway'), 0, 0.3, 0, { y: 1.45, solid: false }).note('hourglass_teams', 1.5, 0.32, { wall: true, y: 1.5 }));
  stage.spot(55.4, 20.6, 0, (s) => s.put(streetSign('slow', 5), 0, 0, -90));
  stage.spot(56, 23, 90, (s) => s.put(bunting(20, 1.6, 4), 0, 0, 0, { y: 7.2, solid: false, over: true }));
  stage.spot(50.6, 23, 90, (s) => s.put(lanternString(20, 1.4, 2), 0, 0, 0, { y: 6.6, solid: false, over: true }));
}

function market(stage: Stage): void {
  // North quarter, under the great window: the Saturday market, eleven rows of nothing for sale
  const stalls: Array<[number, number, number, 'fruit' | 'books' | 'cloth' | 'pots' | 'closed', number]> = [
    [70.4, 11.2, 0, 'fruit', 0x7a3428], [71.6, 11.2, 0, 'cloth', 0x3f5a6a], [72.8, 11.2, 0, 'pots', 0x6a5a2a], [74, 11.2, 0, 'books', 0x4a6a3a],
    [70.4, 12.4, 180, 'closed', 0x5a4a6a], [71.6, 12.4, 180, 'fruit', 0x4a6a3a], [72.8, 12.4, 180, 'cloth', 0x8a5a24], [74, 12.4, 180, 'pots', 0x7a3428],
    [78.6, 10.6, 14, 'fruit', 0x6a5a2a], [80, 11.6, 28, 'books', 0x3f5a6a], [66.6, 14.8, -60, 'cloth', 0x4a6a3a],
    // South quarter
    [66.8, 32.4, -120, 'books', 0x7a3428], [70.4, 31.4, 180, 'pots', 0x3f5a6a], [71.8, 31.2, 180, 'fruit', 0x6a5a2a], [80, 34, 160, 'closed', 0x4a6a3a],
  ];
  stalls.forEach(([c, r, yaw, kind, color], i) => stage.spot(c, r, yaw, (s) => {
    s.put(marketStall(kind, color, 0xa89c80, i + 1), 0, 0);
    if (i % 2) s.put(crate(0.6, 0.35, 0.4, 0x7a5a34, i % 4), 1.75, 0.2, i * 17).put(crate(0.6, 0.35, 0.4, 0x7a5a34, (i + 1) % 4), 1.75, 0.2, i * 11, { y: 0.35, solid: false });
    else s.put(barStool(0x5a3a24), -1.7, -0.5).put(pavementBoard(['Two for one.\nOr one for none.', 'Everything\nmust stay.', 'Back in\n128 years.\nPlease queue.'][i % 3]), 1.8, 0.7, 12);
  }));
  stage.spot(72.2, 11.8).put(marketPavilion(16.2, 8.4), 0, 0);
  stage.spot(75.2, 36.2).put(marketPavilion(12.6, 6.4, 'Tea and sitting down', 0x6a2f28), 0, 0);
  // South quarter: tables, popcorn, and the banner nobody could bring themselves to take down
  stage.spot(75.2, 36.4, 0, (s) => {
    for (const [x, z, a, out] of [[-2.6, 0, 10, 1], [0.6, 0.6, 50, -1], [3.6, -0.4, 80, 0]] as const) {
      s.spot(x, z, a, (t) => {
        t.put(cafeTable(0.36), 0, 0);
        for (let i = 0; i < 3; i++) {
          const q = (i * Math.PI * 2) / 3;
          const d = i === out ? 1 : 0.54;
          t.put(cafeChair(0x4a5a3a), Math.sin(q) * d, Math.cos(q) * d, i * 120 + 180 + (i === out ? 30 : 0));
        }
        t.put(mug(0xb8b0a0), 0.14, 0.1, 30, { y: 0.74, solid: false });
      });
    }
  });
  stage.wall(75, 40, 5, (w) => w.put(farewellBanner(5), 0, 0.42, 0, { y: 3.1, solid: false }).put(popcornCart(), 3.4, 1.2, -12).put(cafeChairStack(5), -3.6, 0.7));
  // Behind the core terrace: where people waited to say goodbye
  stage.wall(87.8, 23, 3, (w) => {
    w.put(platformBench(4, 0x7a4a2a), 0, 0.7).put(wingChair(0x5a3a34), 3.2, 1, -30).put(sideTable(0x3a2618), 2.3, 0.7).put(floorLamp(0x7a5a3a), 4.1, 0.6);
    w.put(crewMug('Mags'), 2.3, 0.7, 30, { y: 0.6, solid: false }).put(pimDrawing(2), 0, 0.32, 0, { y: 1.8, solid: false });
    w.note('hourglass_goodbye', 1, 0.7, { y: 0.48 }).reel(forgottenCamera(), 3.6, 5.4, [-0.6, 3]);
  });
  for (const [c, r] of [[65.4, 17.6], [65.4, 28.4], [66.6, 12.2], [66.6, 33.8], [82, 14.4], [82, 31.8]] as const) stage.put(globeLamp(), c, r);
  for (const [c, r, k] of [[62.6, 18.4, 0], [62.6, 27.6, 1]] as const) stage.spot(c, r, 90, (s) => s.put(parkBench(1.7, 0x6b4a2c, k + 2), 0, 0.5).put(parkBench(1.7, 0x6b4a2c, k + 4), 0, -0.5, 180).put(planter(0, 0x7a7466, 2), 1.5, 0).put(planter(0, 0x7a7466, 1), -1.5, 0));
  stage.spot(62.4, 23, 90, (s) => s.put(bulbString(48, 3, 1, false, 0.1), 0, 0, 0, { y: 9.6, solid: false, over: true }));
  stage.spot(66.4, 23, 90, (s) => s.put(bunting(56, 3, 7), 0, 0, 0, { y: 8.8, solid: false, over: true }));
  stage.spot(61.6, 23, -90, (s) => s.put(departures(true), 0, 0, 0, { y: 6.8, solid: false, over: true }).cable([[-1.6, 6.8, 0], [-1.6, 16, 0]], 0.03).cable([[1.6, 6.8, 0], [1.6, 16, 0]], 0.03));
}

function colours(stage: Stage): void {
  // West supported one bowling team, east the other, and it shows
  const hang = (team: Team, spots: Array<[number, number]>): void => spots.forEach(([c, r]) => void stage.wall(c, r, 1.6, (w) => w.put(teamBanner(team, 3), 0, 0.32, 0, { y: 8, solid: false })));
  hang('rink', [[9.4, 20.6], [9.4, 25.6], [17, 40], [30, 37.6], [30.6, 8.8], [14, 6.8], [40.4, 17]]);
  hang('market', [[56, 17.6], [56, 28.4], [61.6, 10.8], [61.6, 35.8], [87.2, 16], [87.2, 30]]);
  stage.wall(40.6, 28.6, 2, (w) => w.put(label(`${TEAMS.market.name}: WASH YOUR FEET BEFORE ENTERING`, 0.8, 2), 0, 0.3, 0, { y: 1.7, solid: false }));
  // Paper rocket on the clock bridge
  stage.spot(44, 20.8).put(paperRocket(0xc8b070), 0.2, 0, 50, { y: 6.62, tip: 80, solid: false });
}

function trouble(stage: Stage): void {
  cradle(stage, 12, 7.6, { size: 2.2, seed: 9, y: 4.6 });
  stage.spot(10.4, 14.6, 20, (s) => s.put(luggagePile(5), 0, 0).put(suitcase('leather', 0x6a3f22, 2), 1.6, 0.6, 70, { tip: 80 }).put(resinFloor(2.6, 1.8, 3), 0.6, -1.8, 0, { solid: false }));
  stage.spot(11, 33, 0, (s) => s.put(improvisedBarricade(2.4), 0, 0, 40).put(shellCasings(3), 0.6, -1.2).put(scorchMark(1.5), -1, 1.4));
  stage.spot(22.4, 9, 0, (s) => s.put(slimePool(1.6, 1.2, 2), 0, 0, 0, { solid: false }).put(brokenGlass(0.9, 4), 2.4, 0.4));
  for (const [c, r, k] of [[7.8, 13, 1], [7.8, 33.6, 2], [23.6, 6.4, 3]] as const) stage.wall(c, r, 2, (w) => w.put(rubbleHeap(1.4, k), 0, 0.9, k * 60).put(brokenFurniture(k % 3), 1.5, 1, k * 40));
  stage.spot(47, 6.2, 0, (s) => s.put(stain('oil', 1.4, 2), 0, 0).put(waterLeak(), -2, 1.4, 0, { solid: false }));
  stage.spot(48, 39.6, 0, (s) => s.put(stain('rust', 1.6, 4), 0, 0));
  stage.wall(40, 6.6, 2, (w) => w.put(collapsedCeiling(1.8), 0, 1.1));
}

/** What stands along the walls of the Winter Hall */
const WINTER_THINGS: WallThing[] = [
  (w, _x, i) => w.put(suitcase((['leather', 'trunk', 'duffel', 'shell'] as const)[i % 4], [0x6a3f22, 0x3f5a64, 0x54603c][i % 3], i % 6), 0, 0.45, i * 23),
  (w, _x, i) => w.put(platformBench(3, [0x7a4a2a, 0x3a5a6a][i % 2]), 0, 0.55),
  (w, _x, i) => w.put(luggagePile(i % 5), 0, 0.75, i * 40),
  (w) => w.put(litterBin(0x24465a), 0, 0.4),
  (w) => w.put(umbrellaStand(), 0, 0.36),
  (w, _x, i) => w.put(pottedPlant('palm', 0.24, 0x24465a, i % 5), 0, 0.45),
  (w) => w.put(skatePair(), 0, 0.4, 20).put(skatePair(0x33261c), 0.35, 0.45, -30),
  (w) => w.put(sweptHeap(), 0.2, 0.5).put(broom(0), -0.2, 0.2, 0, { tip: 7 }),
];
const MARKET_THINGS: WallThing[] = [
  (w, _x, i) => w.put(crate(0.6, 0.35, 0.4, 0x7a5a34, i % 4), 0, 0.42, 4).put(crate(0.6, 0.35, 0.4, 0x7a5a34, (i + 2) % 4), 0.05, 0.42, -6, { y: 0.35, solid: false }),
  (w, _x, i) => w.put(planter(i % 3, i % 3 === 1 ? 0x6b4a2c : 0x7a7466, i % 4), 0, 0.42),
  (w) => w.put(sortingBins(), 0, 0.5),
  (w) => w.put(drinkingFountain(0x7a4a34), 0, 0.36),
  (w, _x, i) => w.put(cafeChairStack(3 + (i % 3), 0x4a5a3a), 0, 0.42, i * 9),
  (w, _x, i) => w.put(parkBench(1.5, 0x6b4a2c, i % 8), 0, 0.5),
  (w) => w.put(longDuster(4), 0, 0.3, 0, { tip: -6 }).put(wetFloorSign(2), 0.5, 0.6, 20),
];

export const hourglass: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'terrazzo', colors: [0x6f7a7c, 0x3f5a64] },
    cryo: { name: 'ice' },
    plaza: { name: 'cobbles' },
    smelter: { name: 'grating' },
    bridge: { name: 'paving', colors: [0x6a675e, 0x5a5850, 0x77736a] },
    sanctum: { name: 'encaustic' },
  },
  edges: { face: { name: 'glazed', colors: [0x24465a] }, cap: 0x7c7a70, nosing: 0x9a7a3a, glow: 0.12 },
  rooms: [...SHOPFRONTS, ...UPSTAIRS],
  dust: 0.3,
  mood: {
    hemiSky: 0x7088a8, hemiGround: 0x2a2630, hemi: 0.46,
    keyColor: 0xb0c8ea, key: 0.55, rimColor: 0xffa060, rim: 0.3,
    fogColor: 0x141c28, fogDensity: 0.0044, haze: 0.007,
    lampColor: 0xffcf98, lampAccent: 0xffa050, lamp: 0.44,
    env: { top: 0x8a9ec0, side: 0x6a5a50, floor: 0x1c1e24, intensity: 0.44 },
    grade: { shadows: 0x0a1424, highlights: 0xffe8cc, saturation: 1.06, contrast: 1.1, exposure: 1 },
  },
  *dress(stage) {
    const col = (b: { x: number }): number => b.x / 3.2 + stage.map.cols / 2;
    const row = (b: { z: number }): number => b.z / 3.2 + stage.map.rows / 2;
    const duct = (b: { x: number; z: number }): boolean => col(b) > 35.6 && col(b) < 57.6 && (row(b) < 12.4 || row(b) > 34);
    const west = (b: { x: number; z: number }): boolean => col(b) < 42.4 && !duct(b);
    yield metroWalls(stage, { where: west, paint: WINTER });
    yield freightWalls(stage, { where: duct, words: [] });
    yield streetWalls(stage, { where: (b) => !west(b) && !duct(b), houses: HOUSES, galleries: 0.35, lamps: [3, 5] });
    for (const wish of SHOPFRONTS) yield openShop(stage, wish);
    yield upstairsWindows(stage, UPSTAIRS, 0.3);
    yield winterHall(stage);
    yield luggage(stage);
    yield landmarks(stage);
    yield neck(stage);
    yield market(stage);
    yield colours(stage);
    yield trouble(stage);
    for (const [c, r] of [[17.4, 10.6], [30.4, 11.4], [11.6, 19], [11.8, 27.4], [18.6, 37.4], [31, 34.4]] as const) stage.put(lanternPost(3.8, 0x24465a), c, r);
    for (const [c, r, yaw] of [[44, 5.4, 90], [51, 5.6, 90], [44, 40.6, 90], [51, 40.4, 90]] as const) stage.spot(c, r, yaw).put(spanLamp(11, 0.4), 0, 0, 0, { y: 4.6, solid: false, over: true });
    stage.wall(41, 25.2, 1, (w) => w.put(companyCamera(), 0, 0.3, 0, { y: 4.2, solid: false }));
    stage.wall(16, 5.8, 1, (w) => w.put(lullabySpeaker('small'), 0, 0.3, 0, { y: 4, solid: false }));
    stage.wall(22, 40.4, 1.6, (w) => w.put(dutyChart(), 0, 0.3, 0, { y: 1.5, solid: false }).note('hourglass_luggage', 1, 0.32, { wall: true, y: 1.5 }));
    stage.spot(60, 23).put(paperLitter(1.6, 5, 'tickets'), 0, 0);
    const under = (x: number, z: number): boolean => duct({ x, z });
    yield ductCeiling(stage, { where: under, level: 'roofs' });
    const over = skyCeiling(stage, { mood: 'night' });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, WINTER_THINGS, { every: [1, 2], z: 0.26, where: west });
    yield alongWalls(stage, MARKET_THINGS, { every: [1, 3], z: 0.3, where: (b) => col(b) > 42.4 && !duct(b) });
  },
};
