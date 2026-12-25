import { brokenFurniture, rubbleHeap, scorchMark, shellCasings } from '../props/damage';
import { giantPumpkin, guest, gutter, mushroomShelf, rosette, sprayBoom, tractor, vine, waterTally, weighInBoard } from '../props/farm';
import { conveyor, hoistRail } from '../props/freightCranes';
import { flatTrailer, handTruck, palletJack } from '../props/freightVehicles';
import { loadedPallet, palletStack } from '../props/freight';
import { bayNumber, clockingIn } from '../props/freightDock';
import { admiralGnome, beeSwarm, beehive, gardenTeaTable, plantInsultLabel, pottingShed, scarecrow, waterWheel } from '../props/garden';
import { brokenPot, controlCabinet, crateStack, fruitCrate, gardenTool, growRack, hoseReel, hydroRack, irrigationPipe, looseHose, nutrientTank, orchardLadder, packingTable, potStack, pottedPlant, produceScales, rainBarrel, raisedBed, sackPile, stepLadder, toolRack, waterPump, waterTank, wateringCan, wheelbarrow } from '../props/gardenGrowing';
import { resinFloor, slimePool } from '../props/hive';
import { cradleNest } from '../props/hiveNests';
import { oakBark, limb } from '../props/leafKit';
import { paperLitter } from '../props/markingsWear';
import { companyCamera } from '../props/office';
import { label } from '../props/patch';
import { crewMug, paperRocket } from '../props/people';
import { appleTree, beanCanes, compostHeap, cornRow, duckweed, fern, flowers, glowShrooms, grassTuft, hayBale, meadow, moss, mushrooms, pumpkin, pumpkinPatch, reeds, seedTray, strawLitter, sunflower, tomatoRow, type VegKind, vegRow, waterLily } from '../props/plants';
import { scrapAnimal } from '../props/scrapAnimals';
import { lanternPost } from '../props/streetFurniture';
import { bulbString } from '../props/streetOverhead';
import { M } from '../stage/matter';
import { Model, type V3, prop } from '../stage/model';
import type { Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { burrowGrowth } from '../walls/burrow';
import { ductCeiling, growLamp, resinCeiling, trussCeiling } from '../walls/ceilings';
import { type GreenhousePaint, greenhouseWalls } from '../walls/greenhouse';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, chargingNook, cradle, homely, patchWasHere } from './scenes';
import { openShop, shopRoom } from './shops';

/**
 * Hydroponics: the farm that fed sixty-four people and was laid out for four hundred. Racks, a packing line, mushrooms
 * in the dark, and in the middle a terraced hill with the pumpkin that Bashir asked Patch to water until he was back.
 * That was 200 years ago. It is going well.
 */

type XY = [number, number];
const HILL: XY = [33, 26.5];
const RAD = Math.PI / 180;
const at = (c: XY, r: number, deg: number): XY => [c[0] + Math.cos(deg * RAD) * r, c[1] + Math.sin(deg * RAD) * r];
const inward = (d: number): number => (Math.atan2(-Math.cos(d * RAD), -Math.sin(d * RAD)) * 180) / Math.PI;

const SHOPS = [shopRoom('farm-greens', 'greens', 68.4, 21.6, { h: 2.6 }), shopRoom('farm-cheese', 'cheese', 68.4, 31.4, { h: 2.6 })];
const ROOMS: RoomWish[] = [
  { id: 'seeds', at: [51.4, 16], w: 2.6, h: 2.4, depth: 3.4, roomW: 4.8, roomH: 2.8 },
  { id: 'office', at: [6.4, 21], w: 3.2, h: 1.9, sill: 0.8, floor: 0, depth: 3.2, roomW: 4.8, roomH: 2.8 },
  { id: 'climate', at: [52.6, 35.4], w: 3, h: 2.4, depth: 3.2, roomW: 5, roomH: 2.8 },
];

function rooms(stage: Stage): void {
  stage.room('seeds', (r) => {
    const w = homely(r, { wall: 0x9a9472, floor: M.wood(0x6a4e32), frame: 0x5a6a58, lamp: 0xffcf98, proud: 0.3 });
    // Every seed that came along, in drawers, in his handwriting
    const chest = new Model();
    for (let y = 0; y < 7; y++) for (let x = 0; x < 8; x++) {
      chest.box(0.27, 0.22, 0.34, M.wood((x * 3 + y) % 5 ? 0x7a5c3c : 0x8a6a44, { wear: 0.5 }), { at: [(x - 3.5) * 0.285, 0.1 + y * 0.235, 0.18 + ((x * 7 + y * 5) % 13 === 0 ? 0.12 : 0)], bevel: 0.01 });
      chest.box(0.12, 0.06, 0.004, M.paper(0xcfc6a8), { at: [(x - 3.5) * 0.285, 0.21 + y * 0.235, 0.355 + ((x * 7 + y * 5) % 13 === 0 ? 0.12 : 0)], bevel: 0 });
    }
    chest.box(2.4, 0.06, 0.42, M.wood(0x5a4028), { at: [0, 1.76, 0.2] }).box(2.4, 0.1, 0.36, M.wood(0x5a4028), { at: [0, 0, 0.18] });
    w.back(chest, 0, 0);
    r.put(sackPile(4, 3), -1.7, -1.7, 40).put(stepLadder(1.8), 1.5, -2, 30);
    for (let i = 0; i < 4; i++) r.put(seedTray(0.2 + i * 0.22, i), -0.85 + i * 0.58, -r.depth + 0.28, 0, { y: 1.82, solid: false });
    r.put(plantInsultLabel(1), 1.3, -2.8);
  });
  stage.room('office', (r) => {
    const w = homely(r, { wall: 0x7f8f7a, floor: M.wood(0x5a4630), frame: 0x5a6a58, lamp: 0xffc588, proud: 0.3 });
    r.put(produceScales(), -1.2, -1.2, 180).put(controlCabinet(0x8f9a86), 1.7, -2.6).put(rainBarrel(2), -1.9, -2.5);
    w.back(rosette('2nd', 0x8a4a3a, 0.36), -0.6, 1.7);
    w.back(rosette('Also', 0x5a6a4a, 0.36), 0, 1.75);
    w.back(rosette('Tried', 0x6a5a7a, 0.36), 0.6, 1.7);
  });
  stage.room('climate', (r) => {
    r.shell({ wall: M.paint(0x6f7f78, { metal: 0 }), floor: M.steel(0x4a5250, { wear: 0.7 }), ceiling: M.paint(0x3a4644, { metal: 0 }), frame: M.paint(0x8f9284, { wear: 0.6 }), proud: 0.3 });
    r.light(0, 2.4, -1.6, 0xe6d8c0, 1.8, 6);
    for (const [i, x] of [-1.7, -0.6, 0.5, 1.6].entries()) r.put(i === 2 ? nutrientTank(1) : controlCabinet([0x7f8f82, 0x8a8f78, 0, 0x7f8a92][i]), x, -2.7);
    r.put(label('IT IS RAINING IN RACK 4. RACK 4 LIKES IT. PATCH', 0.5, 1), -1.1, -r.depth + 0.4, 0, { y: 2, solid: false });
  });
  for (const s of SHOPS) openShop(stage, s, 0.3);
}

/** A vine that finds its own way over the ground along a line of tiles, down terraces too */
function creep(stage: Stage, line: XY[], size: number, seed: number): void {
  const a = stage.spot(...line[0], 0);
  const o = a.world(0, 0, 0);
  const pts: V3[] = [];
  let last = o.y;
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const n = Math.max(1, Math.round((Math.hypot(q[0] - p[0], q[1] - p[1]) * 3.2) / 0.62));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const w = stage.spot(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, 0).world(0, 0, 0);
      const h: V3 = [w.x - o.x, w.y - o.y, w.z - o.z];
      // Over an edge: along the top first, then down the face
      if (Math.abs(w.y - last) > 0.8) pts.push([h[0], last - o.y, h[2]], [h[0], (last + w.y) / 2 - o.y, h[2]]);
      pts.push(h);
      last = w.y;
    }
  }
  a.put(vine(pts, size, seed), 0, 0, 0, { solid: false });
}

const CROPS: VegKind[] = ['lettuce', 'cabbage', 'chard', 'red cabbage', 'lettuce', 'leek', 'beetroot', 'potato', 'cabbage'];

function hill(stage: Stage): void {
  // Rows of vegetables round and round the lower terrace, clear of the stairs and of the walk between them
  const busy = (d: number, r: number): boolean => {
    const off = (a: number): number => Math.abs(((d - a + 540) % 360) - 180);
    if (r > 6.9 && (off(179) < 26 || off(352) < 17 || off(45) < 17)) return true;
    return off(286) < 46 || (r < 7 && off(204) < 14);
  };
  for (const [k, r] of [4.86, 5.26, 7.3, 7.7, 8.08].entries()) {
    const n = Math.floor((r * 3.2 * Math.PI * 2) / 2.1);
    for (let i = 0; i < n; i++) {
      const d = (i / n) * 360;
      if (busy(d, r)) continue;
      const kind = CROPS[(Math.floor(d / 40) + k * 2) % CROPS.length];
      stage.spot(...at(HILL, r, d), inward(d)).put(vegRow(kind, 2, (i + k * 3) % 3), 0, 0, 0, { solid: false });
    }
  }
  const top = stage.spot(...HILL, 0);
  const pump = stage.spot(HILL[0], HILL[1], 40);
  pump.put(giantPumpkin(), 0, 0, 0, { y: 4.8 });
  // The rocket that landed on it. He has a ladder, and he has left it there.
  pump.put(paperRocket(0xb8c4d0), 0.9, 0.4, 30, { y: 8.75, tip: 70, solid: false });
  // Twelve guests round the edge
  for (let i = 0; i < 11; i++) {
    const d = -16 + i * 23;
    top.spot(Math.cos(d * RAD) * 12.3, Math.sin(d * RAD) * 12.3, inward(d) + ((i * 7) % 5) * 5 - 10, (s) => s.put(guest([3, 10, 0, 6, 7, 5, 4, 2, 8, 9, 1][i]), 0, 0));
  }
  arc(top, 12.4, 262, 262, 1, (s) => s.put(guest(11), 0, 0, 180).note('hydro_guests', 0.7, 0.3, { y: 0.03 }));
  arc(top, 9.6, 38, 38, 1, (s) => s.put(gardenTeaTable(), 0, 0, 20).put(crateStack(2, 'apples'), 1.3, 0.2, 14).put(strawLitter(2, 1), 0.4, 0.8, 0, { solid: false }));
  arc(top, 10.4, 8, 8, 1, (s) => s.put(weighInBoard(), 0, 0, 180).put(rosette('1st', 0x3f5f86, 0.42), 0.45, -0.12, 180, { y: 1.5, solid: false }).put(pumpkin(0.34, undefined, 2), -0.9, 0.2, 30).put(pumpkin(0.26, 0x9a9a50, 3), -1.2, 0.5));
  for (const [i, d] of [70, 118, 150, 205].entries()) arc(top, 10, d, d, 1, (s) => s.put(hayBale(i), -0.6, 0, i * 20).put(hayBale(i + 2), 0.7, 0.2, 80 + i * 9).put(strawLitter(1.8, i), 0, 0.8, 0, { solid: false }));
  arc(top, 7.4, 190, 190, 1, (s) => s.put(wateringCan(0x5f7f86, true), 0, 0, 40).put(wateringCan(0xb08a2a, true), 0.5, 0.2, 80).put(wateringCan(0x5c7a3a, false), -0.4, 0.4, -30).put(looseHose(2, 0x5c7a3a, 2), 1.2, 1, 0, { solid: false }).note('hydro_pumpkin', 0.05, 0.4, { y: 0.03 }));
  // Lanterns from pole to pole over the party
  const poles = [20, 92, 164, 236, 332];
  for (const [i, d] of poles.entries()) {
    stage.put(lanternPost(4.4, 0x4a5a4c), ...at(HILL, 4.12, d));
    const [a, b] = [at(HILL, 4.12, d), at(HILL, 4.12, poles[(i + 1) % poles.length])];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * 3.2;
    stage.spot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI).put(bulbString(len, 0.9), 0, 0, 0, { y: 4.2, solid: false, over: true });
  }
  // Lamps on long wires over the rows, pink for leaves and white for everything that has to look nice
  for (let i = 0; i < 13; i++) {
    const d = i * 27.7 + 6;
    const y = 10 + (i % 3) * 0.6;
    stage.spot(...at(HILL, 6.7, d), inward(d)).put(growLamp(2.6, 1, 'lit', i % 3 ? 0xf2b6dc : 0xffe0b8), 0, 0, 0, { y, solid: false, over: true }).cable([[0, y - 0.1, 0], [0, 27, 0]], 0.014).light(0, y - 3, 0, i % 3 ? 0xf0b4e0 : 0xffdcb0, 3.2, 13);
  }
  for (const d of [30, 150, 270]) stage.spot(...at(HILL, 2.6, d), 0).put(growLamp(2.6, 1, 'lit', 0xffe0b8), 0, 0, d, { y: 13.4, solid: false, over: true }).cable([[0, 13.3, 0], [0, 27, 0]], 0.014).light(0, 10.6, 0, 0xffd8a8, 4, 14);
  // Eighty-eight blackboards are too many for one wall. These are the last six.
  for (const [i, d] of [22, 62, 88, 114, 142, 228].entries()) stage.spot(...at(HILL, 4.5, d), inward(d) + 180, (s) => s.put(waterTally(i === 0), 0, 0.02, 0, { y: 1.25, solid: false }));
  creep(stage, [at(HILL, 1, 50), at(HILL, 2, 58), at(HILL, 4.4, 74), at(HILL, 5.7, 70), at(HILL, 8.5, 76), at(HILL, 9.4, 88), at(HILL, 9.2, 108)], 1, 1);
  creep(stage, [at(HILL, 1, 120), at(HILL, 2.2, 128), at(HILL, 4.4, 130), at(HILL, 8.5, 122), at(HILL, 9.3, 132), at(HILL, 9.2, 145)], 0.95, 2);
  creep(stage, [at(HILL, 1, 340), at(HILL, 2, 346), at(HILL, 4.4, 12), at(HILL, 6, 18), at(HILL, 8.5, 20), at(HILL, 9.2, 26)], 1, 3);
  creep(stage, [at(HILL, 1, 230), at(HILL, 2.4, 222), at(HILL, 4.4, 218), at(HILL, 8.5, 222), at(HILL, 9.4, 234), at(HILL, 9.4, 256), at(HILL, 9.7, 274)], 1.05, 4);
  creep(stage, [at(HILL, 1, 178), at(HILL, 2.6, 176), at(HILL, 4.1, 170)], 0.9, 5);
  // Smaller ones that set along the way
  for (const [r, d, k] of [[2.3, 62, 0.7], [5.8, 72, 0.9], [9.1, 96, 0.6], [2.8, 128, 0.5], [9.2, 138, 0.8], [5.9, 16, 0.6], [6.2, 221, 0.8], [9.5, 246, 0.9], [3.2, 344, 0.55]] as const) stage.spot(...at(HILL, r, d), d * 3).put(pumpkin(k, d % 2 ? 0xc07a26 : 0xb8681e, d % 5), 0, 0, 0, { solid: false });
}

/** The low beds between the paths */
function beds(stage: Stage): void {
  stage.spot(28.2, 13.4, 20, (s) => {
    s.put(appleTree(4.6, 1), -2.6, 0.6).put(appleTree(4.2, 2), 2.4, -0.4, 60).put(appleTree(3.8, 3), 0.2, 2.6, 120);
    s.put(orchardLadder(3), 1, 0.6, -40).put(fruitCrate('apples', 1), -0.6, -0.9, 14).put(fruitCrate('apples', 2), 0.1, -1.4, 60).put(meadow(2.6, 0.45, 2), -1, 1.4, 0, { solid: false }).put(meadow(2.2, 0.4, 3), 3, 1.2, 0, { solid: false });
    s.put(admiralGnome(2), -4.2, 0.8, -60);
    for (let i = 0; i < 26; i++) s.put(grassTuft(0.22, 0x6f8a3a, i % 6), Math.sin(i * 2.4) * 4.2, Math.cos(i * 1.7) * 3, 0, { solid: false });
  });
  stage.spot(39.4, 39.9, -14, (s) => {
    s.put(pumpkinPatch(3, 1), -2.2, 0, 0, { solid: false }).put(pumpkinPatch(3, 2), 1.4, 0.8, 70, { solid: false }).put(pumpkinPatch(2.4, 3), 4.6, 0.4, 30, { solid: false }).put(pumpkinPatch(2.2, 4), 0.2, -2.2, 10, { solid: false });
    s.put(scarecrow(), -0.4, -0.6, 160).put(plantInsultLabel(2), 2.8, -1.6, 180).put(label('THESE DID NOT WIN. THEY KNOW. I STILL WATER THEM. PATCH', 0.6, 0), -3.4, 2, 0, { y: 0.4, tip: -20, solid: false });
  });
  stage.spot(29.4, 38.4, 0, (s) => {
    for (let i = 0; i < 4; i++) arc(s, 1.9, i * 90 + 40, i * 90 + 40, 1, (t) => t.put(beehive(i % 3), 0, 0, 180));
    for (let i = 0; i < 9; i++) arc(s, 3.5, i * 40, i * 40, 1, (t) => t.put(flowers((['lavender', 'daisy', 'poppy', 'lavender'] as const)[i % 4], 9, 0.8, undefined, i % 5), 0, 0, 0, { solid: false }));
    for (const i of [0, 1]) s.actor(beeSwarm(12), i ? 1.4 : -1.2, i ? 0.6 : -0.9, 0, (o, t) => {
      o.rotation.y = t * (0.9 + i * 0.5);
      o.position.y = 1.9 + Math.sin(t * 1.3 + i * 2) * 0.12;
    }, { y: 1.9, solid: false });
  });
  stage.spot(42.3, 14.3, 84, (s) => {
    for (const [i, x] of [-4.4, -2.2, 0, 2.2, 4.4].entries()) s.put(i % 2 ? tomatoRow(2, i) : beanCanes(2, i), x, Math.abs(x) * 0.18 - 0.3, x * 3, { solid: false });
  });
  // Maize one cannot see through, and does not want to
  for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) {
    const x = 14.3 + i * 0.36 - Math.pow((k - 2) / 2, 2) * 0.35 + 0.1;
    stage.spot(x, 29.6 + k * 1.22, 90).put(cornRow(3.7, 2.2 + ((i * 3 + k) % 4) * 0.12, (i + k * 2) % 4), 0, 0, 0, { solid: false });
  }
}

const fieldNumber = (n: string) => bayNumber(n, '#b8b8a0');

/** Trestle with what was ripe that day, 2.6 m */
const produceStand = prop((m) => {
  m.add(packingTable(2.6)).add(crateStack(4, 'lemons'), { at: [1.9, 0, 0.1] }).add(crateStack(2, 'pumpkins'), { at: [-1.9, 0, 0.1], rot: [0, 9, 0] });
  m.solid(4.6, 1.1, 0.9);
});

/** What stands about on the working floor: against the foot of the hill, and in the wide places between two walks */
function floor(stage: Stage): void {
  // Beds along the foot of the hill, wherever no stair comes down
  const foot = [66, 74, 84, 94, 104, 114, 124, 134, 144, 222, 232, 242, 252, 262, 272, 282, 292, 302, 312, 322, 330, 12, 22];
  for (const [i, d] of foot.entries()) stage.spot(...at(HILL, 8.72, d), inward(d) + 180, (s) => {
    const k = (i * 5) % 8;
    if (k === 1) s.put(crateStack(3 + (i % 3), (['apples', 'lemons', 'pumpkins'] as const)[i % 3]), -0.5, 0, 6).put(fruitCrate('apples', i % 3), 0.5, 0.1, -12);
    else if (k === 3) s.put(rainBarrel(i % 4), -0.6, 0).put(wateringCan(undefined, i % 2 === 0), 0.3, 0.1, i * 30).put(looseHose(1.6, 0x5c7a3a, i % 3), 1, 0.6, 0, { solid: false });
    else if (k === 5) s.put(sackPile(5, i % 4), 0, 0.1, i * 7);
    else if (k === 7) s.put(gardenTool('rake'), 0.6, -0.12, 0, { tip: -7 }).put(gardenTool('spade'), 0.9, -0.12, 0, { tip: -7 }).put(potStack(6, 0.14), -0.4, 0);
    else s.put(raisedBed(3.4, 0.8, 0.5, ['strawberry', 'chard', 'marigold', 'lettuce'][i % 4], i % 5), 0, 0);
  });
  // The harvest cart, still loaded
  stage.spot(35.4, 13.9, 14, (s) => {
    s.put(flatTrailer(4.4, 0x5f7a5a), 0, 0);
    for (const [x, z, k] of [[-1.5, -0.4, 0.8], [-1.4, 0.45, 0.6], [-0.6, 0, 0.95], [0.2, 0.42, 0.6], [0.3, -0.42, 0.7], [1.1, 0.1, 0.85], [1.7, -0.4, 0.5]] as const) s.put(pumpkin(k, k > 0.75 ? 0xb8681e : 0xc07a26, Math.round(k * 10) % 5), x, z, x * 60, { y: 0.72, solid: false });
    s.put(crateStack(3, 'apples'), 3.1, 0.6, 20).put(fruitCrate('pumpkins', 2), 3.2, -0.5, -20).put(strawLitter(2.4, 3), 2.2, 1.2, 0, { solid: false });
  });
  stage.spot(24.4, 39.4, -30, (s) => s.put(loadedPallet('sacks', 2), 0, 0).put(loadedPallet('crates', 4), 1.6, 0.1, 5).put(handTruck(0x5a6a58), -1.3, 0.4, 60).put(strawLitter(1.6, 1), 0.4, 1.3, 0, { solid: false }));
  stage.spot(50, 26.5, 0, (s) => s.put(produceStand(), 0, -9.6).put(produceStand(), 0, 9.6, 180));
  stage.spot(17.6, 13.2, 40, (s) => s.put(waterPump(0x5a6a4a), 0, 0).put(irrigationPipe(3, 0.12), 2, 0, 0, { solid: false }).put(rainBarrel(3), -1.2, 0.2));
  stage.spot(39.6, 18, -20, (s) => s.put(wheelbarrow(0x4a6b4c, 'leaves', 3), 0, 0).put(looseHose(2.2, 0x5c7a3a, 2), 1.6, 0.6, 0, { solid: false }));
  // Numbers one can read from the top of the hill
  for (const [c, r, yaw, n, i] of [[18, 17.4, 90, '1', 0], [15.8, 26.4, 90, '2', 1], [31.4, 10.6, 0, '3', 2], [47.4, 27.4, 90, '4', 3], [33.2, 43.4, 180, '5', 4]] as const) stage.spot(c, r).lay(fieldNumber(n), 0, 0, 4.4, yaw + i * 0);
}

/** Two rows of racks to walk between, one against the far wall, and strawberries over everybody's heads */
function racks(stage: Stage): void {
  for (const [row, k] of [[20.7, 0], [23.5, 1]] as const) for (let i = 0; i < 3; i++) {
    const s = stage.spot(13.9 + i * 1.12, row, 0);
    s.put(hydroRack(k === 1 && i === 1 ? 'white' : 'pink', i + k), 0, 0.52, 0, { solid: false }).put(hydroRack(k === 0 && i === 2 ? 'white' : 'pink', i + k + 2), 0, -0.52, 180, { solid: false });
  }
  for (const [c, r, i] of [[52.7, 19.2, 0], [53.6, 21, 1], [53, 32.6, 2], [53.2, 34, 3]] as const) if (i < 3) stage.wall(c, r, 3.5, (w) => w.put(hydroRack(i === 1 ? 'white' : 'pink', i), 0, 0.75));
  const rows: Array<[number, number, number, number]> = [
    // column, row, yaw, how many in line
    [15, 22.1, 0, 3], [15, 19, 0, 3], [33.4, 10.6, 0, 4], [33.4, 12.4, 0, 4], [36, 14.2, 0, 3], [49.6, 22, 90, 3], [51, 22, 90, 3], [49.6, 31.6, 90, 3], [51, 31.6, 90, 3], [33, 41.6, 0, 4], [34, 43, 0, 3], [24, 30, 70, 2],
  ];
  for (const [n, [c, r, yaw, count]] of rows.entries()) {
    const [dx, dz] = [Math.cos(yaw * RAD) * 1.3, -Math.sin(yaw * RAD) * 1.3];
    for (let i = 0; i < count; i++) {
      const k = i - (count - 1) / 2;
      const s = stage.spot(c + dx * k, r + dz * k, yaw);
      const y = 6.4 + (n % 3) * 0.5;
      s.put(gutter(4, Math.max(3, stage.map.ceilingHeight - y - 1.4), (n + i) % 5 === 4 ? 'off' : (n + i) % 4 === 2 ? 'white' : 'pink', (n + i) % 3), 0, 0, 0, { y, solid: false, over: true });
    }
  }
  // Booms that still go up and down, with nothing in them since the filter was last changed
  for (const [i, [c, r, yaw, len]] of ([[19.6, 21.4, 90, 9], [48, 27, 0, 11], [31, 40.6, 0, 9]] as const).entries()) {
    const s = stage.spot(c, r, yaw);
    s.put(hoistRail(20, 10), 0, -len * 0.3, 0, { y: 15, solid: false, over: true });
    s.actor(sprayBoom(len, 4.6), 0, 0, 90, (o, t) => {
      o.position.x = Math.sin(t * 0.09 + i * 2) * 7;
    }, { y: 15, solid: false, over: true });
  }
}

/** Down the west corridor: what the racks grew, on its way to Lou */
function packing(stage: Stage): void {
  const line: Array<[number, number]> = [[7.3, 18], [5.9, 23.2], [5.6, 25.6], [5.6, 27.8], [6.2, 30.6], [7.6, 34]];
  for (const [i, [c, r]] of line.entries()) {
    stage.wall(c - 1, r, 3.2, (w) => {
      if (i === 2) return void w.put(packingTable(2.6), 0, 1).put(crateStack(5, 'lemons'), 1.9, 0.7).put(crateStack(4, 'apples'), -1.9, 0.8, 8);
      w.put(conveyor(3, i % 2 ? 'roller' : 'belt'), 0, 1.2);
      for (let k = 0; k < 3; k++) if ((i + k) % 4 !== 3) w.put(fruitCrate((['apples', 'tomatoes', 'lemons', 'pumpkins'] as const)[(i + k) % 4] as 'apples', k + i), -1 + k, 1.2, ((i * k * 7) % 9) - 4, { y: 0.76, solid: false });
      if (i === 1) w.put(produceScales(), 1.9, 1.1);
      if (i === 4) w.put(crateStack(6, 'pumpkins'), 1.95, 0.8, -6).put(crewMug('Mags'), 1.2, 1.1, 40, { y: 0.78, solid: false });
      w.light(0, 2.6, 1.4, 0xffd8a8, 1.3, 5.5);
    });
  }
  stage.wall(5, 26.6, 1.2, (w) => w.note('hydro_line', 0, 1.1, { y: 0.96 }));
  stage.wall(8, 36.6, 1.4, (w) => w.put(clockingIn(), 0, 0.3));
  stage.spot(8.6, 19.6, 0, (s) => s.put(palletJack(0x9a5a2a), 0, 0, 160));
  stage.spot(8.4, 31.6, 0, (s) => s.put(loadedPallet('crates', 1), 0, 0, 12).put(handTruck(0x5a6a58), 1.4, 0.6, -40));
  stage.wall(9.2, 24.4, 2, (w) => w.put(palletStack(6, 1), 0, 0.9));
  stage.wall(9, 28.6, 1.6, (w) => w.put(sackPile(6, 2), 0, 0.8).put(scrapAnimal('mouse'), 0.95, 0.5, 60, { solid: false }));
}

function glades(stage: Stage): void {
  // Clementine
  stage.spot(12.6, 10.4, -80, (s) => s.put(tractor(), 0, 0).put(looseHose(1.8, 0x5c7a3a, 3), 2, 0.4, 0, { solid: false }).note('hydro_tractor', 0.42, 1.8, { y: 0.03 }).put(crewMug('Eddo'), 0.24, -1.02, 70, { y: 1.03, solid: false }));
  stage.wall(8.4, 6.6, 3, (w) => {
    for (const [x, y, z, k] of [[-1, 0, 0.8, 0], [0.1, 0, 0.8, 1], [1.2, 0, 0.9, 2], [-0.4, 0.46, 0.8, 3], [0.7, 0.46, 0.85, 1], [0.1, 0.92, 0.8, 2]] as const) w.put(hayBale(k), x, z, 90 + k * 4, { y });
    w.put(strawLitter(2.4, 2), 0, 1.8, 0, { solid: false }).put(gardenTool('fork'), 2.2, 0.35, 0, { tip: -7 });
  });
  stage.wall(12.8, 7.2, 2.4, (w) => w.put(toolRack(), 0, 0.3).put(wheelbarrow(0x4a6b4c, 'pumpkins', 1), 1.9, 1.2, 60));
  // The other end: what goes back into the ground
  stage.wall(8.6, 46.4, 3.6, (w) => w.put(compostHeap(2), 0, 1.3).put(gardenTool('spade'), 1.9, 0.5, 0, { tip: -8 }).put(label('PRIZE HEAP LIVES NEXT DOOR. THIS ONE WORKS FOR A LIVING. BASHIR', 0.6, 0), 0, 0.3, 0, { y: 1.9, solid: false }));
  stage.wall(12.6, 45.6, 2.4, (w) => w.put(rainBarrel(1), -0.8, 0.7).put(rainBarrel(3), 0.3, 0.7).put(wheelbarrow(0x7a4a2a, 'soil', 2), 1.8, 1.2, -50));
  stage.wall(3, 39, 2, (w) => w.put(rubbleHeap(1.6, 2), 0, 1).put(brokenPot(0.3, 1), 1.4, 1.5));
  // Pumps in the south chamber, crates in the north one, both well back from the breach
  stage.wall(38.4, 45, 2.4, (w) => w.put(waterTank(3, 0.8), -0.7, 0.9).put(waterPump(), 0.8, 0.8, 6));
  stage.wall(28.4, 45, 2.4, (w) => w.put(nutrientTank(0), -0.8, 0.8).put(nutrientTank(1), 0.7, 0.8));
  stage.wall(28.2, 8, 2.4, (w) => w.put(loadedPallet('crates', 3, true), 0, 1, 6));
  stage.wall(38.2, 8.6, 2, (w) => w.put(crateStack(5, 'apples'), -0.4, 0.8).put(crateStack(3, 'lemons'), 0.5, 0.8, 10));
}

/** Under the roofs: mushrooms on the north side, everything that is still small on the south side */
function tunnels(stage: Stage): void {
  for (const [i, [c, r]] of ([[43, 5], [45.6, 4.4], [48.4, 4.8], [51.2, 5.8], [54, 7.4], [56.6, 10], [58.4, 13]] as const).entries()) stage.wall(c, r, 2.3, (w) => {
    w.put(mushroomShelf(i, i % 3 === 1 ? 0x6fc48a : 0x6fc4d4), 0, 0.72);
    w.put(glowShrooms(0.5, i % 2 ? 0x6fc4d4 : 0x6fc48a, 8, i % 4), 1.5, 0.7, 0, { solid: false });
  });
  for (const [i, [c, r]] of ([[44.4, 9], [49, 8.8], [53.2, 11.6], [56, 15]] as const).entries()) stage.wall(c, r, 1.6, (w) => w.put(raisedBed(1.5, 0.7, 0.4, 'none', i), 0, 0.8).put(mushrooms(i % 2 ? 'pale' : 'brown', 11, i), 0, 0.8, 0, { y: 0.4, solid: false }).put(glowShrooms(0.4, 0x6fc4d4, 7, i), 0.4, 0.7, 0, { y: 0.4, solid: false }));
  stage.wall(41.6, 5.2, 1, (w) => w.put(label('LIGHTS OFF. THEY ARE SHY. BASHIR', 0.7, 0), 0, 0.32, 0, { y: 1.8, solid: false }));
  for (const [i, [c, r]] of ([[43, 48.2], [45.6, 48.8], [48.4, 48.4], [51.2, 47.4], [54, 45.8], [56.6, 43.2], [58.4, 40.2]] as const).entries()) stage.wall(c, r, 1.6, (w) => w.put(growRack(1.4, 4, i % 3 === 1 ? 'white' : 'pink', i), 0, 0.72));
  for (const [i, [c, r]] of ([[44.4, 44.2], [49, 44.4], [53.2, 41.8], [56, 38]] as const).entries()) stage.wall(c, r, 2, (w) => {
    w.put(raisedBed(2, 0.8, 0.5, 'none', i), 0, 0.85);
    for (let k = 0; k < 6; k++) w.put(seedTray(0.15 + ((k + i) % 5) * 0.2, k), -0.62 + (k % 3) * 0.62, 0.68 + Math.floor(k / 3) * 0.34, 0, { y: 0.5, solid: false });
    w.put(growLamp(1.8, 0.4), 0, 0.85, 0, { y: 2.6, solid: false });
    w.light(0, 1.6, 1, 0xf0b0d0, 1, 4);
  });
}

/** Round the core: the end of the farm where people sat down */
function yard(stage: Stage): void {
  stage.spot(65.4, 32.6, 214, (s) => s.put(pottingShed(), 0, 0).put(potStack(7, 0.14), 2.2, 0.4).put(admiralGnome(0), -2, 1.2, 20));
  stage.wall(66.6, 20.4, 2.6, (w) => w.put(waterTank(2.8, 0.75), 0, 0.9).put(wateringCan(), 1.2, 0.9, 40));
  stage.wall(69, 26.6, 4, (w) => {
    w.put(sunflower(2.4, 1), -2.6, 0.6, 0, { solid: false }).put(sunflower(2.1, 2), -2.1, 0.5, 0, { solid: false }).put(sunflower(2.5, 3), 2.3, 0.6, 0, { solid: false }).put(sunflower(2, 1, true), 2.8, 0.5, 0, { solid: false });
    w.put(raisedBed(3.4, 0.8, 0.5, 'marigold', 1), 0, 0.7);
  });
  for (const [c, r, i] of [[56.6, 21.4, 0], [56.6, 31.6, 1]] as const) stage.wall(c, r, 2.4, (w) => w.put(hayBale(i), -0.5, 0.8).put(hayBale(i + 2), 0.6, 0.8, 8).put(hayBale(i + 1), 0, 0.8, 4, { y: 0.46 }).put(pumpkin(0.5, undefined, i), 0.1, 0.8, 0, { y: 0.92, solid: false }).put(cornRow(1, 2, i), -1.4, 0.5, 0, { solid: false }));
  stage.wall(62.2, 34.8, 2.6, (w) => {
    w.put(chargingNook(), 0, 0.5);
    w.put(pottedPlant('daisy', 0.2, 0x4a6a7a, 2), 1.3, 0.7).put(label('ONE CAN A DAY. I USE A BIGGER CAN NOW. PATCH', 0.6, 3), 1.3, 0.3, 0, { y: 1.5, solid: false });
    w.light(0, 2.6, 1.4, 0xffb871, 1.4, 5);
  });
  const mid: XY = [61.4, 26.5];
  for (const [i, d] of [148, 212, 300, 60].entries()) {
    const [a, b] = [at(mid, 7, d), at(mid, 7, d + (i % 2 ? 60 : -60))];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * 3.2;
    stage.spot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI).put(bulbString(len, 1.4), 0, 0, 0, { y: 6.6, solid: false, over: true });
  }
  stage.wall(56.4, 23.4, 1.4, (w) => w.put(companyCamera(), 0, 0.3, 0, { y: 3.4, solid: false }));
}

/** What grows along the channels, and what turns in them */
function water(stage: Stage): void {
  const banks: Array<[number, number, number]> = [[23.6, 9.6, 1], [22.2, 12.4, 2], [21.6, 14.8, 3], [23.4, 21, 4], [21.4, 23.6, 5], [18.4, 29.4, 6], [20.6, 32, 7], [18, 39.8, 8], [19.6, 42, 9], [21.6, 44.4, 10], [45.4, 13.4, 11], [47, 16.2, 12], [46.8, 21.4, 13], [45.2, 23.6, 14], [46.4, 29.4, 15], [47.8, 32.2, 16], [46.4, 37.6, 17], [44.4, 40.6, 18]];
  for (const [c, r, i] of banks) {
    const s = stage.spot(c, r, i * 47);
    for (const [x, z] of [[-1.9, 0.6], [1.6, -1], [0.4, 1.9]] as const) s.put(reeds(1.1, 1.5 + (i % 4) * 0.2, i % 6), x, z, 0, { y: -1.5, solid: false });
    s.put(i % 2 ? waterLily(1.5, i % 3 ? 0xd8b4c0 : null, i % 5) : duckweed(2), 0, 0, 0, { y: -1.47, solid: false });
  }
  stage.spot(24.4, 10.2, 58, (s) => s.put(waterWheel(), 0, 0, 0, { y: -1.1, solid: false }));
}

function trouble(stage: Stage): void {
  cradle(stage, 26, 42, { size: 2.3, seed: 3 }).note('hydro_nest', 1.8, 1.6, { y: 0.03 });
  // They are in the canopy too: two more, hung from the girders on their own thread
  for (const [c, r, y, k] of [[17.6, 14.6, 11, 1], [47.6, 38, 12, 2]] as const) stage.spot(c, r, k * 70, (s) => {
    s.put(cradleNest(2.4, k + 4), 0, 0, 0, { y, solid: false, over: true });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const m = new Model();
      limb(m, [[Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5], [Math.cos(a) * 1.3, 2.4, Math.sin(a) * 1.3], [Math.cos(a + 1) * 0.5, 7, Math.sin(a + 1) * 0.5], [Math.cos(a) * 1.8, 27.6 - y, Math.sin(a) * 1.8]], 0.12, 0.2, { color: 0x4a3034, sides: 6, kind: oakBark, grain: 1.6, smooth: 3 });
      s.put(m, 0, 0, 0, { y, solid: false, over: true });
    }
    s.light(0, y + 1, 0, 0xc06a78, 1.2, 7);
  });
  stage.spot(9, 13.4, 30, (s) => s.put(slimePool(1.6, 1.2, 2), 0, 0, 0, { solid: false }).put(resinFloor(2.2, 1.8, 1), 1.4, -0.8, 0, { solid: false }));
  stage.spot(17.4, 11.4, 0, (s) => s.put(brokenPot(0.3, 2), 0, 0).put(paperLitter(1.2, 2), 0.8, 0.6).put(shellCasings(2), 1.8, 0.4).put(scorchMark(1.6), 2.2, -0.6));
  stage.wall(20, 41, 2, (w) => w.put(brokenFurniture(1), 0, 1.2, 30).put(moss(1.4, undefined, 2), 1.2, 1, 0, { solid: false }));
  stage.wall(24.8, 40.6, 1.6, (w) => patchWasHere(w, -1, 1.2, 1, 'I MOPPED THE POLLEN. IT CAME BACK. WE ARE TALKING.'));
}

const THINGS: WallThing[] = [
  (w, _x, i) => w.put(raisedBed(1.7, 0.65, 0.42, ['lettuce', 'chard', 'strawberry', 'carrot', 'leek'][i % 5], i % 4), 0, 0.45),
  (w, _x, i) => w.put(tomatoRow(1.6, i % 4), 0, 0.4, 0, { solid: false }),
  (w, _x, i) => w.put(sackPile(3 + (i % 3), i % 4), 0, 0.55),
  (w, _x, i) => w.put(potStack(5 + (i % 3), 0.13), -0.2, 0.3).put(wateringCan(undefined, i % 2 === 0), 0.4, 0.5, i * 40),
  (w, _x, i) => w.put(hoseReel(), 0, 0.02).put(looseHose(1.2, 0x5c7a3a, i % 3), 0.3, 0.8, 0, { solid: false }),
  (w, _x, i) => w.put(crateStack(3 + (i % 3), (['apples', 'lemons', 'pumpkins'] as const)[i % 3]), 0, 0.5, (i % 5) * 4 - 8),
  (w, _x, i) => w.put(waterPump(i % 2 ? 0x3f5f78 : 0x5a6a4a), 0, 0.5).put(irrigationPipe(1.8, 0.9), 0, 0.2, 0, { solid: false }),
  (w, _x, i) => w.put(fern(1, i % 6), 0, 0.4, 0, { solid: false }).put(moss(1, undefined, i % 4), 0.5, 0.6, 0, { solid: false }),
  (w, _x, i) => w.put(gardenTool((['spade', 'rake', 'hoe'] as const)[i % 3]), 0, 0.12, 0, { tip: -6 }).put(brokenPot(0.18, i % 4), 0.5, 0.6),
  (w, _x, i) => w.put(beanCanes(1.4, i % 4), 0, 0.45, 0, { solid: false }),
];

/** Cream iron, gone green at the feet: a farm, not a garden */
const PAINT: GreenhousePaint[] = [
  { iron: 0x9a9c88, foot: 0x5f6a58, stone: 0x8a8874, wood: 0x6a5a40, pipe: 0x9c623a, pot: 0x8e4a30, brick: false },
  { iron: 0x8a917e, foot: 0x6a5040, stone: 0x86806c, wood: 0x5c5038, pipe: 0x5f7f8c, pot: 0x86442c, brick: true },
  { iron: 0x6f8274, foot: 0x646456, stone: 0x8c8472, wood: 0x6a5038, pipe: 0x9c623a, pot: 0x7c462e, brick: false },
];

export const hydroponics: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'concrete', colors: [0x6a6c60, 0x565a50] },
    cryo: { name: 'soil' },
    plaza: { name: 'lawn', colors: [0x44641f, 0x86a04a, 0x4a3a23] },
    smelter: { name: 'moss' },
    sanctum: { name: 'quarry' },
    bridge: { name: 'boards', colors: [0x7a6648] },
  },
  edges: { face: { name: 'boards', colors: [0x6a5238] }, cap: 0x7a6a4c, nosing: 0x8a7444, glow: 0.05 },
  pits: { rails: false, water: { deep: 0x10261c, bright: 0x5a8a6a, glow: 0x24503c, flow: 0.4 } },
  rooms: ROOMS.concat(SHOPS),
  dust: 0.3,
  mood: {
    hemiSky: 0xc8b8d0, hemiGround: 0x3a4030, hemi: 0.62,
    keyColor: 0xffd8b8, key: 1, rimColor: 0xd88ad0, rim: 0.36,
    fogColor: 0x2a2030, fogDensity: 0.003, haze: 0.003,
    lampColor: 0xffd0a0, lampAccent: 0xe89ad8, lamp: 0.55,
    env: { top: 0xb8a0c0, side: 0x6a5a6a, floor: 0x2a3020, intensity: 0.45 },
    grade: { shadows: 0x1a1424, highlights: 0xffe8d0, saturation: 1.12, contrast: 1.14, exposure: 1 },
  },
  *dress(stage) {
    // The pillar in the middle is a pumpkin
    const wall = (b: { x: number; z: number }): boolean => Math.hypot(b.x / 3.2 + stage.map.cols / 2 - HILL[0], b.z / 3.2 + stage.map.rows / 2 - HILL[1]) > 3;
    yield greenhouseWalls(stage, { palettes: PAINT, lamps: [1, 3], where: wall });
    yield rooms(stage);
    yield hill(stage);
    yield beds(stage);
    yield floor(stage);
    yield racks(stage);
    yield packing(stage);
    yield glades(stage);
    yield tunnels(stage);
    yield yard(stage);
    yield water(stage);
    yield trouble(stage);
    const over = trussCeiling(stage, { gap: 9, paint: 0x8f9284, roof: 0x4a5248, glow: 0xf0c0e0, rooflights: 0.07, hoists: 0, signs: ['Rack 1', 'Rack 2', 'Rack 3, sulking', 'Rack 4', 'Salad', 'More salad'] });
    yield;
    yield ductCeiling(stage, { level: 'roofs', paint: 0x5a6258, duct: 0x8a8f80, pipes: [0x5f7f8c, 0x9c623a, 0x6f8274], glow: 0xffe0c8, tubes: true, where: (_x, z) => z > 0 });
    yield ductCeiling(stage, { level: 'roofs', paint: 0x3a4640, duct: 0x6f7a70, pipes: [0x5f7f8c, 0x9c623a, 0x6f8274], glow: 0x7fb8b8, tubes: false, where: (_x, z) => z < 0 });
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, THINGS, { every: [1, 2], z: 0.3, where: wall });
  },
};
