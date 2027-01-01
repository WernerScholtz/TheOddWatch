import { curve } from '../terrainShapes';
import { observationBench, plaque } from '../props/commandFittings';
import { CAST_BELL, CASTINGS, castBell, castClapper, castLetter, castingOnLine, coolingRail, flueVent, letterInSand } from '../props/castings';
import { brokenFurniture, burstPipe, fallenGirder, rubbleHeap, scorchMark, shellCasings, sparkingCables, tornHull } from '../props/damage';
import { arrivalBell, arrivalClapper } from '../props/mending';
import { anvil, foundrySign, furnace, ingots, ladle, ladleYoke, lavaCanteen, mouldCar, mouldTrack, perfectWeld, pigBed, runner, shiftBoard, tongsRack, weldScreen, workBench } from '../props/foundry';
import { cableDrum, gasRack, loadedPallet, palletStack, trafficCone, woodenCrate } from '../props/freight';
import { hookBlock, platformScale, riggingRack } from '../props/freightCranes';
import { clockingIn, firePoint, hoseReel, tripodLamp } from '../props/freightDock';
import { handTruck } from '../props/freightVehicles';
import { pottedPlant } from '../props/gardenGrowing';
import { crawlerMoult, eggCluster, resinFloor, slimePool } from '../props/hive';
import { armchair, floorLamp, rug, sideTable } from '../props/home';
import { metalDesk, officeFiling, forgottenCamera } from '../props/office';
import { broom, label, sweptHeap } from '../props/patch';
import { chargingNook, sparePartsTray } from '../props/patchNook';
import { coatHooks, crewMug, orangeGauntlets, paperRocket, partyRemains, personalBit, pimDrawing } from '../props/people';
import { ANIMALS, scrapAnimal } from '../props/scrapAnimals';
import type { Spot, Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { M } from '../stage/matter';
import { Model } from '../stage/model';
import { burrowGrowth } from '../walls/burrow';
import { highBay, resinCeiling, speakerCluster, trussCeiling } from '../walls/ceilings';
import { type FreightLook, freightWalls } from '../walls/freight';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, cradle, homely, patchWasHere, upstairs, upstairsWindows } from './scenes';

/**
 * Casting line: three terraces over the metal. The shift bell went while ladle three was pouring, and a bell is a
 * bell: they hung up their gloves and went to bed for three hundred and twenty eight years. Nobody turned it off. The
 * furnaces fill the ladle, the ladle fills the pit, the pit feeds the furnaces.
 */

type XY = [number, number];
const TOP = curve([[8, 9], [20, 11], [34, 8], [46, 10]]);
const MIDDLE = curve([[49, 28], [38, 31], [26, 28], [14, 31]]);
const BOTTOM = curve([[14, 50], [26, 52], [38, 49], [50, 51], [57, 53]]);
/** The three round piers, which are the furnaces: tile, height, and where the mouth looks */
const PIERS: Array<[XY, number, number]> = [[[32, 9], 10.5, 250], [[29, 29], 11, 70], [[27, 51.4], 11, 80]];
const LADLE: XY = [49, 41];
/** Where the new bell hangs when the big repair is done */
const BELL: XY = [54.4, 43.4];

const ROOMS: RoomWish[] = [
  { id: 'oona', at: [39.4, 5.2], w: 5.6, h: 2.8, depth: 4.4, roomW: 7.4, roomH: 3.2 },
  { id: 'boots', at: [51.6, 8.2], w: 4, h: 2.6, depth: 3.6, roomW: 5.6, roomH: 3 },
  { id: 'foreman', at: [19, 55], w: 4.6, h: 2.6, sill: 0.5, floor: 0, depth: 4, roomW: 6.4, roomH: 3 },
  { id: 'mess', at: [37, 53], w: 4.6, h: 2.6, depth: 4, roomW: 6.4, roomH: 3 },
  { id: 'patch', at: [63, 61], w: 4.4, h: 2.6, depth: 3.8, roomW: 6, roomH: 3 },
];
const UP: RoomWish[] = [upstairs('u1', 44.6, 5.8, 3.8), upstairs('u2', 26, 56, 2.8), upstairs('u3', 45, 53.6, 3.2), upstairs('u4', 3.2, 45, 3.4)];

/** `n` spots along a curve, `side` tiles to the right of the way it runs, looking away from it */
function beside(stage: Stage, line: number[][], side: number, from: number, to: number, n: number, cb: (s: Spot, i: number) => void): void {
  for (let i = 0; i < n; i++) {
    const t = (from + ((to - from) * i) / Math.max(1, n - 1)) * (line.length - 1);
    const k = Math.min(line.length - 2, Math.floor(t));
    const [a, b] = [line[k], line[k + 1]];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz);
    const [nx, nz] = [-dz / l, dx / l];
    const s = Math.sign(side);
    cb(stage.spot(a[0] + dx * (t - k) + nx * side, a[1] + dz * (t - k) + nz * side, (Math.atan2(nx * s, nz * s) * 180) / Math.PI), i);
  }
}

function rooms(stage: Stage): void {
  // Oona's bench, and everybody who lives on it
  stage.room('oona', (r) => {
    const w = homely(r, { wall: 0x7a5a3a, floor: M.wood(0x4a3422), frame: 0x1c1c1e, lamp: 0xffc070, power: 3.4, proud: 0.34 });
    r.put(workBench(), -1.6, -3.7).put(workBench(false), 1.2, -3.7).put(rug(2.6, 1.6, 'stripe'), 0, -1.8, 0, { solid: false });
    for (const [i, a] of ANIMALS.entries()) r.put(scrapAnimal(a), -3 + (i % 9) * 0.68, -3.62 + (i % 2) * 0.24, (i * 47) % 70 - 35, { y: i < 9 ? 0.92 : 1.92, scale: 1.3, solid: false });
    w.back(new Model().box(6.4, 0.05, 0.34, M.wood(0x5a3e26), { at: [0, 0, 0.17], bevel: 0.01 }), 0, 1.84);
    r.put(scrapAnimal('elephant'), 1.7, -1.1, -30, { scale: 3.6 }).put(armchair(0x8a4a2a, true), -2.7, -1.6, 50).put(orangeGauntlets(), 0.1, -3.5, 14, { y: 0.92, solid: false });
    r.put(crewMug('Bashir'), -0.2, -3.45, 30, { y: 0.92, solid: false }).light(0, 2.4, -2.8, 0xffd090, 2, 5);
    w.left(pimDrawing(2), 1.6, 1.6);
  });
  stage.room('boots', (r) => {
    const w = homely(r, { wall: 0x5a4a3a, floor: M.steel(0x3a3a3a, { wear: 0.7 }), frame: 0x1c1c1e, lamp: 0xffc890, power: 2.4, proud: 0.34 });
    r.put(observationBench(2), 0, -1.6, 180).put(officeFiling(2), 2, -3.2).put(personalBit('lunchbox'), 0.5, -1.6, 20, { y: 0.48, solid: false });
    w.back(coatHooks(2.4, 5), -0.6, 1.7);
  });
  // Shifts are full from year 340 on
  stage.room('foreman', (r) => {
    const w = homely(r, { wall: 0x6a6048, floor: M.wood(0x4a3420), frame: 0x1c1c1e, lamp: 0xffd0a0, power: 3, proud: 0.34 });
    w.back(shiftBoard(), 0, 1.9);
    r.put(metalDesk(0x5a6058), 0.9, -2, 180).put(officeFiling(3), -2.4, -3.5).put(pottedPlant('spider', 0.2, 0x8a5636, 3), 2.5, -3.3).light(0, 2.6, -2.6, 0xffe0b0, 2, 4);
  });
  stage.room('mess', (r) => {
    const w = homely(r, { wall: 0x7a4a34, floor: M.ceramic(0x6a6456), frame: 0x1c1c1e, lamp: 0xffc080, power: 2.8, proud: 0.34 });
    r.put(sideTable(0x5a3a22), -1.4, -2).put(armchair(0x3a5a5a, true), -2.3, -2.2, 60).put(armchair(0x7a3a2a), -0.4, -2.4, -50).put(partyRemains(3), 1.5, -2.4).put(floorLamp(0xb06a3a), 2.6, -3.4);
    w.right(plaque(['Gloves off', 'before cake'], 0.8), 1.8, 1.7);
  });
  stage.room('patch', (r) => {
    homely(r, { wall: 0x6a5a40, floor: M.wood(0x4a3420), frame: 0x3a2a20, lamp: 0xffc880, power: 2.8, proud: 0.34 });
    r.put(chargingNook(), -1, -3.2).put(sparePartsTray(), 1.4, -2.8).put(broom(1), 2.4, -3, 20).put(sweptHeap(0.9, 'ASH. TODAY.'), 1, -1.2);
  });
}

/** The picture of this map: ladle three, pouring since the night the shift ended */
function pour(stage: Stage): void {
  stage.spot(...LADLE, 33, (s) => {
    s.put(ladleYoke(3.8, 9.6), 0, 0, 0, { abs: 8.4, solid: false, over: true });
    s.put(runner(13, 8.2, !stage.mended), 0.75, 0, 0, { abs: 8.4 + 5.7, solid: false, over: true });
    if (stage.mended) {
      // Poured out and hung up straight. What it was for hangs beside it, and nobody has rung it yet.
      s.put(ladle(3.8), 0, 0, 0, { abs: 8.4, solid: false, over: true });
      s.light(3, 5, 5, 0xffb070, 5, 14).light(-5, 4, 6, 0xffa050, 4, 14).light(4, 14, 4, 0x9ac0e0, 2.4, 14);
      return;
    }
    const metal = s.pour(3.8, 8.4, [0.75, 5.5]);
    s.actor(ladle(3.8), 0, 0, 0, (o) => void (o.rotation.z = -metal.tilt), { abs: 8.4, over: true });
    s.light(3, 9.5, 5, 0xffb070, 5, 14).light(-5, 4, 6, 0xff8a3a, 4, 14).light(4, 14, 4, 0x9ac0e0, 2.4, 14);
    s.hum('pour', 7.8, 0, 1, 2);
    // What comes off the metal: out of the mouth, off the stream, and from where it lands
    s.light(2.4, 12.8, 0, 0xffb050, 7, 9).light(7, 7.4, 0, 0xff9a40, 7, 13).light(7.8, 1.6, 0, 0xffa040, 9, 14);
  });
  if (stage.mended) stage.spot(...BELL, 20, (s) => {
    s.put(hookBlock(5.4, 1.6), 0, 0, 0, { abs: 18.4, solid: false, over: true }).cable([[0, 26, 0], [0, 18.2, 0]], 0.09, M.steel(0x4a4e50), 0);
    s.bell(arrivalBell(2.7), arrivalClapper(2.7), 0, 0, 0, { drop: 5.2, mouth: 2.7, play: 0.38 }, { abs: 12.6, over: true });
    for (const [x, y, z] of [[4.6, 9, 3], [-4.6, 9, 3], [0, 9, -4.6], [0, 13.4, 4.4]] as const) s.light(x, y, z, 0xffd090, 7, 15);
  });
  // The pendant hangs where the crane driver let go of it
  stage.spot(45.6, 47.1, 180, (s) => {
    s.put(tripodLamp(false), 1.2, 0.4, 20).note('switchback_ladle', 0, 0, { y: 0.03 });
    stage.spot(45.6, 48.3).reel(forgottenCamera(), -3, 4.2, [0, 0.6]);
    s.put(paperRocket(0xb8573a), 14, 9, 40, { abs: 12.6, solid: false, over: true });
  });
}

/** Casting beds down the middle of the terraces, and the track for the mould cars along the edge */
function track(stage: Stage): void {
  for (const [c, r, yaw, n, lit] of [[25.6, 10.6, 14, 11, true], [40.6, 8.8, -12, 9, false], [36, 30.4, 6, 11, false], [21, 28.8, 18, 9, true], [19.6, 51, -12, 9, false], [45, 50.4, -10, 9, false]] as const) stage.spot(c, r, yaw).put(pigBed(n, lit, c), 0, 0, 0, { solid: false });
  for (const [curveOf, side, a, b, n] of [[TOP, 3.3, 0.14, 0.94, 32], [MIDDLE, 3.25, 0.12, 0.9, 30], [BOTTOM, -3.3, 0.08, 0.84, 34]] as const) beside(stage, curveOf, side, a, b, n, (s) => s.put(mouldTrack(3.3), 0, 0, 0, { solid: false }));
}

/** Three furnaces, and the line of moulds that runs from one to the next along the edge */
function line(stage: Stage): void {
  for (const [i, [[c, r], h, yaw]] of PIERS.entries()) stage.spot(c, r, yaw).put(furnace(4.5, h, i !== 1), 0, 0, 0, { abs: [4.8, 2.4, 0][i], solid: false });
  track(stage);
  beside(stage, TOP, 3.3, 0.2, 0.92, 9, (s, i) => {
    // Gaps for the crane bridge and for the lever of the hanging load
    if (![1, 2, 6].includes(i)) s.put(mouldCar(5, i + 2), 0, 0);
  });
  beside(stage, MIDDLE, 3.25, 0.14, 0.84, 8, (s, i) => {
    if (![5, 6].includes(i)) s.put(i % 3 === 2 ? ingots(4, 0x6a6c6c) : mouldCar(5, i + 20), 0, 0).put(ingots(3, 0x7a6a58), 2.9, 0, 8);
  });
  beside(stage, BOTTOM, -3.3, 0.16, 0.8, 8, (s, i) => {
    if (i !== 4 && i !== 5) s.put(mouldCar(4, i + 40), 0, 0).put(ingots(2 + (i % 4), i % 2 ? 0x8a6a3a : 0x6a6c6c), 2.6, 0, -6);
  });
  for (const [c, r] of [[28.4, 11.6], [35.4, 12]] as const) stage.spot(c, r).light(0, 4, 0, 0xffa050, 3.4, 11);
  // A raft for four, over the best kitchen fire on board
  stage.spot(34.4, 35.7, 0, (s) => {
    s.put(lavaCanteen(15), 0, 0, 0, { abs: 2.4, solid: false, over: true }).light(0, 2.6, -1.4, 0xffd090, 4, 8);
    s.put(foundrySign('dip'), -1.6, 2.05, 0, { abs: 3.2, solid: false, over: true });
  });
  stage.spot(33.4, 33.7, 180, (s) => s.put(foundrySign('dip'), 0, 0.1, 0, { y: 1.1, solid: false }).note('switchback_canteen', 1.3, 0.3, { y: 0.03 }));
}

/**
 * The cooling line over every run: what was cast that week goes round on it until it can be touched. Over the last one
 * hangs the sign for the arrival hall, ordered 328 years early. The last letter was poured on the last evening.
 */
function coolingLine(stage: Stage): void {
  const rods = (s: Spot, from: number, to: number): void => void s.cable([[0, from, 0], [0, to, 0]], 0.045, M.steel(0x4a4e50), 0);
  for (const [run, side, a, b, n, deck, up, seed] of [[TOP, -2.25, 0.2, 0.97, 30, 4.8, 7.6, 0], [MIDDLE, -2.2, 0.06, 0.94, 31, 2.4, 7.4, 3]] as const) {
    beside(stage, run, side, a, b, n, (s, i) => {
      s.put(coolingRail(4.5), 0, 0, 0, { abs: deck + up, solid: false, over: true });
      if (i % 3 === 0) rods(s, up + 0.3, 17);
      // Nobody has filled up the gaps since
      if (i % 2 || i % 11 === 6) return;
      const k = (i >> 1) + seed;
      const [what, hot, drop, yaw] = [CASTINGS[(k * 3) % CASTINGS.length], k % 5 === 2, 1.1 + (k % 3) * 0.25, 180 + ((k * 23) % 40) - 20];
      s.put(castingOnLine(what, hot, drop), 0, 0, yaw, { abs: deck + up, solid: false, over: true });
      if (what === 'bell') s.bell(castBell(hot), castClapper(), 0, 0, yaw, CAST_BELL, { abs: deck + up - drop - 0.1, over: true });
    });
  }
  beside(stage, BOTTOM, -0.9, 0.82, 0.34, 23, (s, i) => {
    s.put(coolingRail(4.5), 0, 0, 0, { abs: 12.2, solid: false, over: true });
    if (i % 3 === 0) rods(s, 12.5, 20);
  });
  const words = 'WELCOME HOME';
  beside(stage, BOTTOM, -0.9, 0.78, 0.4, words.length, (s, i) => {
    if (words[i] === ' ' || (i === words.length - 1 && !stage.mended)) return;
    s.put(castLetter(words[i], 2.7, 1.4 + (i % 2) * 0.12), 0, 0, ((i * 7) % 9) - 4, { abs: 12.2, solid: false, over: true });
  });
  // The E wants two days in the sand
  stage.spot(33.4, 50, 96, (s) => {
    s.put(letterInSand('E', 2.7, !stage.mended), 0, 0, 0, { solid: false }).note('switchback_letters', 2.3, 0.4, { y: 0.03 });
    const { x, z } = s.world(0, 0, 0);
    stage.keepSeen.push({ x, z, r: 6 });
  });
}

/** The metal lights the walls over it, a long way up */
function glow(stage: Stage): void {
  const pools = [[...curve([[12, 20.8], [18, 21], [32, 18.6], [42, 19.4]])], [...curve([[20, 40.6], [32, 40.4], [44, 39.8], [59, 41]])]];
  for (const [i, pool] of pools.entries()) for (const side of [-4.6, 0, 4.6]) beside(stage, pool, side, 0.02, 0.98, i ? 9 : 8, (s) => s.light(0, 2.4, 0, 0xff7430, side ? 4 : 2.2, 17));
  let n = 0;
  stage.eachWall((b, w) => {
    if (b.w < 2.6 || b.hive < 9 || b.topY < b.baseY + 13 || b.taken.some(([y0, y1]) => y0 < b.baseY + 13 && y1 > b.baseY + 7.6)) return;
    if (n++ % 5 === 2) w.put(flueVent(2.2, 1.4), 0, 0.3, 0, { y: 8.6, solid: false });
  });
}

function works(stage: Stage): void {
  stage.wall(14, 7.2, 5, (w) => w.put(tongsRack(1), -1.4, 0.5).put(anvil(), 0.4, 1.1, 20).put(ingots(5), 1.9, 0.9, 4).put(foundrySign('gloves'), 0.3, 0.36, 0, { y: 2, solid: false }));
  stage.wall(24, 6.8, 5, (w) => w.put(gasRack(5), -1.4, 0.5).put(weldScreen(), 0.9, 1.4, 10).put(foundrySign('water'), 1.3, 0.36, 0, { y: 2.2, solid: false }));
  stage.wall(36, 4.4, 1.6, (w) => w.note('switchback_zoo', 0, 0.38, { wall: true, y: 1.6 }));
  stage.wall(47.6, 6.4, 3, (w) => w.put(clockingIn(), -0.4, 0.36, 0, { y: 1.45, solid: false }).put(loadedPallet('drums', 1), 1.2, 1));
  stage.wall(57.6, 14, 3, (w) => w.put(riggingRack(2), 0, 0.5));
  stage.wall(57, 25, 2, (w) => w.put(firePoint(), 0, 0.5));
  // Neater than anybody on this ship
  stage.wall(43.4, 53.4, 4, (w) => {
    w.put(perfectWeld(), 0, 0.36, 0, { y: 1.5, solid: false }).put(weldScreen(0x4a4e4a), 2.6, 1.2, -24).light(0, 2.4, 2, 0xe4eef4, 1, 5);
    w.note('switchback_weld', -1.7, 0.38, { wall: true, y: 1.6 });
  });
  stage.wall(30.6, 55, 5, (w) => w.put(tongsRack(3), -1, 0.5).put(anvil(), 1, 1, -30).put(platformScale(), 2.4, 1.1));
  stage.wall(50, 54.8, 3, (w) => w.put(hoseReel(), -0.6, 0.4, 0, { y: 1.2, solid: false }).put(palletStack(6, 2), 0.9, 0.9));
  stage.wall(3, 36, 3, (w) => w.put(burstPipe(), 0, 0.4, 0, { solid: false }).put(scorchMark(2.4), 0, 1.6, 0, { solid: false }));
  stage.wall(8, 52.6, 4, (w) => w.put(cableDrum(0.8, 0.7, 0x5a3a24), -1, 1).put(handTruck(0x8a3a28), 0.8, 0.8, 14));
  stage.wall(11, 26.6, 4, (w) => w.put(foundrySign('hot'), 0, 0.36, 0, { y: 2.2, solid: false }).put(gasRack(4), -1, 0.5).put(ingots(5, 0x7a6a58), 1.2, 0.9));

  // The core, where the ash is swept
  stage.wall(68.6, 57.4, 3, (w) => {
    patchWasHere(w, -0.6, 1, 1, 'THE ASH IS WINNING. TODAY.');
    w.put(sweptHeap(1.1, 'ASH. YESTERDAY.'), 1.2, 1.2).note('switchback_patch', 0.5, 0.38, { wall: true, y: 1.6 });
  });
  stage.wall(57.8, 58.6, 2.6, (w) => w.put(observationBench(2), 0, 0.8).put(label('ONE OF US IS NOT TIRED. SIT ANYWAY.', 0.5, 2), 0, 0.36, 0, { y: 1.4, solid: false }));
  stage.wall(66, 47.8, 3, (w) => w.put(foundrySign('line'), 0, 0.36, 0, { y: 2.2, solid: false }).put(ingots(6, 0xa8823c), -0.9, 0.9).put(ingots(4, 0xa8823c), 0.6, 0.9, 6));

  // Both doors
  stage.wall(12, 13.6, 2, (w) => w.put(brokenFurniture(1), 0, 1.1, 20).put(rubbleHeap(1.8, 2), 1.6, 1));
  stage.wall(4, 13, 2, (w) => w.put(tornHull(1.6), 0, 0.4, 0, { y: 1.5, solid: false }).put(fallenGirder(2.6), 0.8, 0.9, 12));
  stage.wall(58.4, 33, 2, (w) => w.put(sparkingCables(3), 0, 0.4, 0, { y: 3.4, solid: false }).put(rubbleHeap(1.8, 5), 0, 1.1));
  cradle(stage, 9, 4, { size: 1.9, seed: 5 });
  cradle(stage, 55.4, 33, { size: 1.5, seed: 9 });
  stage.wall(12.6, 5.6, 2, (w) => w.put(eggCluster(4, 2), 0, 1).put(crawlerMoult(1), 1.4, 1.2, 30));
  for (const [c, r, k] of [[12.4, 10.2, 1], [54, 29.4, 2]] as const) stage.spot(c, r, k * 60, (s) => s.put(slimePool(1.6, 1.2, k), 0, 0, 0, { solid: false }).put(resinFloor(2.4, 1.8, k + 2), 1.3, 0.6, 0, { solid: false }));
  stage.spot(52.6, 49.6, 0).put(shellCasings(2), 0, 0, 0, { solid: false });
}

function lamps(stage: Stage): void {
  for (const [i, [c, r]] of [[14, 10], [23, 10.6], [40, 8.6], [47.4, 10.6], [54.6, 17], [51, 27], [42, 30], [34.4, 29.6], [21, 28.8], [12.4, 31.6], [5, 40], [11, 49], [20, 51.4], [35, 49.6], [45.4, 50.4], [53, 52], [63, 50.6], [63, 57.4]].entries()) {
    const s = stage.spot(c, r, c * 30);
    const cold = i % 5 === 3;
    const glow = cold ? 0xa8ccf0 : 0xffb870;
    s.put(highBay(3.4, i === 9 ? 'dead' : i === 4 ? 'faulty' : 'lit', 0x2c2a2a, glow), 0, 0, 0, { abs: 14.6, solid: false, over: true });
    s.light(0, 6, 0, cold ? 0x84b4e8 : glow, i === 9 ? 0.6 : 3, 12);
  }
  stage.spot(38, 28.6, 0).put(speakerCluster(), 0, 0, 0, { abs: 14, solid: false, over: true });
  stage.spot(16.4, 53, 180).put(trafficCone(1), 0, 0).put(woodenCrate(0.9, 0.8, 0.8, 'Sand'), 1.4, 0.2);
}

const THINGS: WallThing[] = [
  (w, _x, i) => w.put(ingots(3 + (i % 4), [0x6a6c6c, 0x8a6a3a, 0x7a6a58][i % 3]), 0, 0.85, (i % 5) * 4 - 8),
  (w, _x, i) => w.put(tongsRack(i + 4), 0, 0.5),
  (w, _x, i) => w.put(gasRack(3, i), 0, 0.4).put(trafficCone(i % 3), 0.9, 0.7),
  (w, _x, i) => w.put(mouldCar(3, i + 60), 0, 0.8),
  (w, _x, i) => w.put(anvil(), 0, 0.8, (i % 5) * 20 - 40),
  (w, _x, i) => w.put(loadedPallet((['sacks', 'drums', 'crates'] as const)[i % 3], i, false), 0, 0.85, (i % 5) * 4 - 8),
  (w, _x, i) => w.put(handTruck([0x8a3a28, 0x4a4a48][i % 2]), 0, 0.5, 10).put(ingots(2, 0x6a6c6c), 0.8, 0.8, 12),
  (w, _x, i) => w.put(foundrySign((['hot', 'gloves', 'water', 'line'] as const)[i % 4]), 0, 0.12, 0, { y: 2.1, solid: false }).put(palletStack(2 + (i % 4), i), 0, 0.8),
  (w, _x, i) => w.put(cableDrum(0.6, 0.6, [0x5a3a24, 0x4a3a2c][i % 2]), 0, 0.7, (i % 4) * 20),
];

/** Black iron, firebrick and what the metal left on both */
const LOOKS: FreightLook[] = [
  { paint: 0x3a3634, old: 0x6a3a2a, upper: 0x2a2624, frame: 0x18181a, accent: 0xb07020 },
  { paint: 0x6a3a2a, old: 0x3a3634, upper: 0x2c2826, frame: 0x1c1a1a, accent: 0xb07020 },
  { paint: 0x4a4440, old: 0x5a2e22, upper: 0x2a2624, frame: 0x18181a, accent: 0x9a4f24 },
];

export const switchback: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'slag', grime: 0.3 },
    smelter: { name: 'iron', grime: 0.3 },
    plaza: { name: 'firebrick', grime: 0.4 },
    bridge: { name: 'tread', colors: [0x3a3836] },
    sanctum: { name: 'epoxy', colors: [0x3c3a38, 0x8a5a28], grime: 0.3 },
  },
  edges: { face: { name: 'firebrick' }, cap: 0x2c2a2a, nosing: 0xb07020, glow: 0.35 },
  rooms: [...ROOMS, ...UP],
  dust: 0.2,
  mood: {
    hemiSky: 0x8a98ac, hemiGround: 0x5a3018, hemi: 0.95,
    keyColor: 0xb8ccec, key: 0.85, rimColor: 0xff9a50, rim: 0.6,
    fogColor: 0x1a1416, fogDensity: 0.0032, haze: 0.0028,
    lampColor: 0xffb060, lampAccent: 0x80a8d8, lamp: 0.44,
    env: { top: 0x5a6c84, side: 0x5c4030, floor: 0x3a1c10, intensity: 0.5 },
    grade: { shadows: 0x0e1018, highlights: 0xffecd0, saturation: 1.06, contrast: 1.14, exposure: 1.02 },
  },
  *dress(stage) {
    const { cols, rows } = stage.map;
    const pier = (b: { x: number; z: number }): boolean => PIERS.some(([[c, r]]) => Math.hypot(b.x / 3.2 + cols / 2 - c, b.z / 3.2 + rows / 2 - r) < 2.4);
    yield freightWalls(stage, { where: (b) => !pier(b), looks: LOOKS, words: ['CASTING LINE', 'NO WATER', 'HOT', 'LADLE THREE'] });
    yield rooms(stage);
    yield upstairsWindows(stage, UP, 0.34);
    yield pour(stage);
    yield line(stage);
    yield coolingLine(stage);
    yield glow(stage);
    yield works(stage);
    yield lamps(stage);
    const over = trussCeiling(stage, { paint: 0x2e2a28, roof: 0x221e1e, glow: 0xffb060, rooflights: 0.02, hoists: 3, signs: ['Ladle three', 'Casting line', 'Mind the metal'], foundry: true });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, THINGS, { every: [1, 2], z: 0.3, where: (b) => !pier(b) });
  },
};
