import { crate } from '../props/basics';
import { brokenFurniture, rubbleHeap, scorchMark, shellCasings } from '../props/damage';
import { admiralGnome, allotmentPlot, beeSwarm, beehive, birdBath, confettiScatter, foldingChairRow, gardenGate, gardenLanterns, gardenSwing, gardenTeaTable, gramophone, hammock, jetty, mossStatue, picnicBlanket, plantInsultLabel, pottingShed, roseBench, rowingBoat, scarecrow, steppingStones, stoneWall, stuckKite, weddingArch, windChimes } from '../props/garden';
import { brokenPot, crateStack, fruitCrate, gardenTool, glasshouseArch, growRack, hoseReel, looseHose, nutrientTank, orchardLadder, pottedPlant, potStack, rainBarrel, raisedBed, sackPile, sprinkler, stepLadder, waterPump, waterTank, wateringCan, wheelbarrow } from '../props/gardenGrowing';
import { resinFloor, slimePool } from '../props/hive';
import { paperLitter } from '../props/markingsWear';
import { companyCamera, forgottenCamera } from '../props/office';
import { label } from '../props/patch';
import { crewMug, paperRocket, pimCorner } from '../props/people';
import { appleTree, apple, birch, boxHedge, compostHeap, creeperBurst, driftwood, duckweed, fallenLeaves, fern, flowerBed, flowers, glowShrooms, grassTuft, greatFig, hangingVines, hayBale, hedge, ivy, log, meadow, moss, mushrooms, reeds, rock, roseBush, stump, sunflower, topiary, tree, treeFern, waterLily, willow } from '../props/plants';
import { scrapAnimal } from '../props/scrapAnimals';
import { lanternPost, parkBench } from '../props/streetFurniture';
import { bulbString, lanternString } from '../props/streetOverhead';
import { M } from '../stage/matter';
import { Model, type V3, prop } from '../stage/model';
import { limb, oakBark } from '../props/leafKit';
import type { Spot, Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { burrowGrowth } from '../walls/burrow';
import { glassRoof, growLamp, resinCeiling } from '../walls/ceilings';
import { greenhouseWalls } from '../walls/greenhouse';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, chargingNook, cradle, homely, patchWasHere } from './scenes';

/**
 * Three domes: the garden the First Watch made for themselves, because the farm next door was for eating. A pond, a
 * hill for getting married on, and a maze that took Bashir nine years. Nobody has pruned it since year 12 but Patch,
 * who can only reach so far.
 */

type XY = [number, number];
const POND: XY = [16, 39];
const HILL: XY = [35, 14.4];
const MAZE: XY = [65, 30];
const FIG: XY = [40, 36];
const RAD = Math.PI / 180;
const at = (c: XY, r: number, deg: number): XY => [c[0] + Math.cos(deg * RAD) * r, c[1] + Math.sin(deg * RAD) * r];
const pond = (k: number, deg: number): XY => [POND[0] + Math.cos(deg * RAD) * 6.6 * k, POND[1] + Math.sin(deg * RAD) * 5.4 * k];
const inward = (d: number): number => (Math.atan2(-Math.cos(d * RAD), -Math.sin(d * RAD)) * 180) / Math.PI;

const ROOMS: RoomWish[] = [
  { id: 'orchids', at: [46.4, 40.4], w: 4.4, h: 2.4, sill: 0.4, floor: 0, depth: 4, roomW: 6, roomH: 3.2 },
  { id: 'mushrooms', at: [39.4, 50.4], w: 2.6, h: 2.4, depth: 4, roomW: 5, roomH: 2.8 },
  { id: 'jam', at: [33.4, 32.2], w: 3.6, h: 2.3, sill: 0.5, floor: 0, depth: 3.4, roomW: 5, roomH: 3 },
];

function rooms(stage: Stage): void {
  stage.room('orchids', (r) => {
    r.shell({ wall: M.paint(0x6f8a7c, { metal: 0 }), floor: M.ceramic(0x8a7a66), ceiling: M.paint(0x4a5a50, { metal: 0 }), frame: M.paint(0x2a4a3c, { wear: 0.5 }), proud: 0.3 });
    r.light(0, 2.7, -1.8, 0xf2c0d0, 2.6, 7);
    r.put(growRack(1.4, 4, 'pink', 1), -2.1, -3.5).put(growRack(1.4, 4, 'white', 2), 2.1, -3.5);
    r.put(treeFern(2.4, 2), 0, -2.9).put(fern(0.9, 3), -1, -1.4).put(fern(1, 4), 1.2, -1.5).put(pottedPlant('monstera', 0.24, undefined, 2), 0.1, -1);
    r.put(hangingVines(5, 1.4, 0xd8a0c0, 2), 0, -0.6, 0, { y: r.h - 0.02 });
  });
  stage.room('mushrooms', (r) => {
    r.shell({ wall: M.soil(0x2e2620), floor: M.soil(0x2a221c), ceiling: M.paint(0x20262a, { metal: 0 }), frame: M.paint(0x2a4a3c, { wear: 0.6 }), proud: 0.3 });
    r.light(0, 0.8, -2, 0x5fc4d4, 1.5, 5);
    for (const [x, z, k] of [[-1.7, -3.2, 1], [-0.5, -3.4, 2], [0.9, -3.2, 3], [1.8, -2.2, 4], [-1.9, -1.8, 5]] as const) r.put(raisedBed(1.1, 0.7, 0.36, 'none', k), x, z, k * 12).put(glowShrooms(0.5 + (k % 3) * 0.2, k % 2 ? 0x4fb4c4 : 0x6fc48a, 10, k), x, z, 0, { y: 0.36, solid: false });
    r.put(label('DARK ON PURPOSE. PLEASE DO NOT HELP. BASHIR', 0.6, 2), 0, -r.depth + 0.02, 0, { y: 1.9, solid: false });
  });
  stage.room('jam', (r) => {
    const w = homely(r, { wall: 0x9a8a5a, floor: M.wood(0x6a4e32), frame: 0x4a6a52, lamp: 0xffc588, proud: 0.3 });
    r.put(crateStack(4, 'apples'), -1.9, -2.8).put(crateStack(3, 'pumpkins'), -1.1, -2.9, 8).put(fruitCrate('lemons', 2), 1.9, -2.8).put(sackPile(4, 2), 1.7, -1.6, 40);
    for (let i = 0; i < 16; i++) r.put(jar([0x8a2a24, 0xb06a1c, 0x5a2a4a, 0x7a8a2a][i % 4]), -1.6 + (i % 8) * 0.22, -r.depth + 0.14, 0, { y: 1.5 + Math.floor(i / 8) * 0.4, solid: false });
    w.back(shelf, -0.83, 1.46);
    w.back(shelf, -0.83, 1.86);
    r.put(crate(0.9, 0.7, 0.6, 0x7a5a34, 1), 0.4, -2.3).put(crewMug('Lou'), 0.3, -2.3, 30, { y: 0.7, solid: false });
  });
}
const jar = prop((m, color: number) => {
  m.lathe([[0.05, 0], [0.056, 0.01], [0.056, 0.13], [0.044, 0.15], [0.044, 0.17]], M.glass(color, 0.75), { sides: 12 });
  m.cyl(0.05, 0.02, M.paint(0xb0a070), { at: [0, 0.165, 0], sides: 12 });
});
const shelf = prop((m) => m.box(1.9, 0.03, 0.22, M.wood(0x5a4028), { at: [0, 0, 0.11], bevel: 0.005 }))();

/** Grass, meadow and stones over a ring of ground, left to themselves; `keep` says where nothing should grow */
function wild(stage: Stage, c: XY, r0: number, r1: number, n: number, keep: (deg: number, r: number) => boolean = () => false): void {
  for (let i = 0; i < n; i++) {
    const deg = (i * 137.508) % 360;
    const r = Math.sqrt(r0 * r0 + ((r1 * r1 - r0 * r0) * (i + 0.5)) / n);
    if (keep(deg, r)) continue;
    const [col, row] = at(c, r, deg);
    const p = stage.spot(col, row).world(0, 0, 0);
    if (!stage.terrain.isWalkable(p.x, p.z)) continue;
    const s = stage.spot(col, row, (i * 71) % 360);
    const k = i % 17;
    if (k === 3 || k === 10) s.put(meadow(1.6, 0.6, i % 5), 0, 0, 0, { solid: false });
    else if (k === 8) s.put(flowers((['daisy', 'poppy', 'lavender'] as const)[i % 3], 7, 0.7, undefined, i % 6), 0, 0, 0, { solid: false });
    else if (k === 12) s.put(rock(0.35 + (i % 4) * 0.12, 0.6, undefined, i % 6), 0, 0, 0, { solid: false });
    else if (k === 15) s.put(fallenLeaves(1.6, i % 2 ? 'green' : 'autumn', i % 4), 0, 0, 0, { solid: false });
    else s.put(grassTuft(0.18 + (i % 5) * 0.05, [0x5f8338, 0x6f8a3a, 0x557a34][i % 3], i % 7), 0, 0, 0, { solid: false });
  }
}

/** Bashir's rain: pipes under the three domes, and everything that had been waiting for it */
function rain(stage: Stage): void {
  const pipe = M.polished(0x9a7a3c, { wear: 0.4 });
  for (const [c, r] of [[POND, 11.4], [[35, 14] as XY, 11.4], [MAZE, 11.6]] as const) {
    const s = stage.spot(...c, 0);
    const p = s.world(0, 0, 0);
    stage.showers.push({ x: p.x, z: p.z, r: r * 3.2, top: 10.6 });
    for (const [q, n] of [[0.32, 10], [0.62, 18], [0.9, 26]] as const) {
      const R = r * 3.2 * q;
      const m = new Model().tube(Array.from({ length: 48 }, (_, i): V3 => [Math.cos((i / 48) * Math.PI * 2) * R, 0, Math.sin((i / 48) * Math.PI * 2) * R]), 0.045, pipe, { closed: true, sides: 6, segments: 64 });
      for (let i = 0; i < n; i++) m.lathe([[0.02, 0], [0.07, -0.08], [0.075, -0.1], [0, -0.1]].reverse() as Array<[number, number]>, pipe, { at: [Math.cos((i / n) * Math.PI * 2) * R, -0.03, Math.sin((i / n) * Math.PI * 2) * R], sides: 8 });
      s.put(m, 0, 0, 0, { abs: 10.7, solid: false, over: true });
    }
    for (let a = 0; a < 360; a += 60) s.cable([[Math.cos(a * RAD) * r * 1, 10.7, Math.sin(a * RAD) * r * 1], [Math.cos(a * RAD) * r * 2.9, 10.7, Math.sin(a * RAD) * r * 2.9]], 0.04, pipe);
    for (const a of [30, 150, 270]) s.hum('rain', Math.cos(a * RAD) * r * 1.7, Math.sin(a * RAD) * r * 1.7, 0.001, 3);
    for (const a of [0, 72, 144, 216, 288]) s.light(Math.cos(a * RAD) * r * 1.9, 5, Math.sin(a * RAD) * r * 1.9, 0xffe0b0, 3, 15);
  }
  // Flowers wherever there is room for one
  const kinds = ['poppy', 'daisy', 'tulip', 'lavender', 'marigold'] as const;
  const bloom = (c: XY, r0: number, r1: number, n: number, k0: number): void => {
    for (let i = 0; i < n; i++) {
      const deg = (i * 137.508 + 40) % 360;
      const r = Math.sqrt(r0 * r0 + ((r1 * r1 - r0 * r0) * (i + 0.5)) / n);
      const [col, row] = at(c, r, deg);
      const p = stage.spot(col, row).world(0, 0, 0);
      if (!stage.terrain.isWalkable(p.x, p.z) || stage.terrain.wallDistance(p.x, p.z) < 0.6) continue;
      stage.spot(col, row, i * 71).put(flowers(kinds[(Math.floor(deg / 50) + k0 + (i % 5 === 0 ? 2 : 0)) % 5], 8 + (i % 3) * 3, 0.9, undefined, i % 6), 0, 0, 0, { solid: false });
    }
  };
  bloom(POND, 7, 12.2, 260, 0);
  bloom(HILL, 1.6, 5.7, 90, 2);
  bloom([35, 14], 9.2, 12, 150, 1);
  bloom(MAZE, 5.4, 7.4, 60, 3);
  bloom(MAZE, 8.8, 12.2, 190, 4);
  for (let i = 0; i < 22; i++) {
    const d = (i * 137.5 + 63) % 360;
    const [c, r] = pond(0.42 + ((i * 5) % 9) * 0.06, d);
    if (Math.abs((c - 8) * 0.53 - (r - 33.6) * 0.85) < 2.3) continue;
    stage.spot(c, r, i * 47).put(waterLily(1.1 + (i % 3) * 0.3, [0xe0a8c0, 0xf0e4c8, 0xd87a9a][i % 3], i % 5), 0, 0, 0, { y: -1.47, solid: false });
  }
}

function pondDome(stage: Stage): void {
  const onBridge = (deg: number): boolean => Math.abs(((deg - 217 + 540) % 360) - 180) < 15 || Math.abs(((deg - 32 + 540) % 360) - 180) < 15;
  // Everything that likes wet feet
  for (let d = 0; d < 360; d += 9) {
    if (onBridge(d) || (d > 78 && d < 100) || (d > 284 && d < 300)) continue;
    const s = stage.spot(...pond(0.955, d), d * 3);
    s.put(reeds(1.3, 1.5 + (d % 4) * 0.25, d % 7), 0, 0, 0, { y: -1.5, solid: false });
    stage.spot(...pond(1.03, d + 2), d * 5).put(rock(0.7 + (d % 4) * 0.22, 0.75, undefined, d % 6), 0, 0, 0, { solid: false }).put(rock(0.5, 0.6, undefined, (d + 2) % 6), 0.8, 0.2, 40, { solid: false });
    if (d % 2 === 0) stage.spot(...pond(1.075, d + 5), d).put(reeds(1.1, 1.3, d % 6), 0, 0, 0, { y: -0.1, solid: false }).put(fern(0.9, d % 5), 0.9, 0.3, 0, { solid: false });
  }
  for (let i = 0; i < 26; i++) {
    const d = (i * 137.5) % 360;
    const k = 0.35 + ((i * 7) % 11) * 0.05;
    const [c, r] = pond(k, d);
    // Not under the bridge
    if (Math.abs((c - 8) * 0.53 - (r - 33.6) * 0.85) < 2.3) continue;
    const s = stage.spot(c, r, i * 63);
    if (i % 3) s.put(waterLily(1.4 + (i % 3) * 0.3, [0xd8b4c0, 0xe0dcc4, null][i % 3], i % 5), 0, 0, 0, { y: -1.48, solid: false });
    else s.put(duckweed(2.2), 0, 0, 0, { y: -1.485, solid: false });
  }
  for (const [d, h, k] of [[250, 7.4, 1], [330, 6.4, 2], [150, 7, 3], [68, 6, 4]] as const) stage.spot(...pond(1.17, d), d).put(willow(h, k), 0, 0);
  // The boat. Two cushions, one parasol, and a record that has been playing since before the launch
  stage.spot(18.6, 36.7, 24, (s) => {
    s.actor(boat, 0, 0, 0, (o, t) => {
      o.position.y = Math.sin(t * 0.7) * 0.035;
      o.rotation.z = Math.sin(t * 0.53) * 0.022;
      o.rotation.x = Math.sin(t * 0.41 + 1) * 0.018;
    }, { y: -1.44, solid: false });
    s.hum('jukebox', 0, 0, 0.5, 0);
    s.light(0, 0.6, 0, 0xffc080, 1.6, 6);
  });
  stage.spot(...pond(0.86, 292), inward(292) - 90, (s) => s.put(jetty(4.2, 1.7), 0, 0, 0, { y: -0.32, solid: false }).put(wateringCan(0x5f7f86, true), -1, 0.4, 40, { y: 0, solid: false }));
  // Fishing, on a lily pad, in the exact middle of the deep end
  stage.spot(12.6, 41.6, 40, (s) => s.put(waterLily(2.4, null, 3), 0, 0, 0, { y: -1.47, solid: false }).put(admiralGnome(1), 0, 0, 0, { y: -1.42, solid: false }));

  const wall = (d: number, r: number, cb: (s: Spot) => void): void => void stage.spot(...at(POND, r, d), inward(d), cb);
  wall(300, 11.4, (s) => {
    for (const [i, x] of [-1.4, 0, 1.4].entries()) s.put(beehive(i), x, 0, i * 9 - 8);
    for (const [i, x] of [-1.4, 0.9].entries()) s.actor(beeSwarm(11), x, 0.8, 0, (o, t) => {
      o.rotation.y = t * (1.1 + i * 0.4);
      o.position.y = 1.2 + Math.sin(t * 1.7 + i) * 0.16;
    }, { solid: false });
    s.put(flowerBed(4.4, 0.9, 'lavender', undefined, 2), 0, 1.5).hum('fan', 0, 0.6, 0.25, 1);
  });
  wall(324, 10.9, (s) => s.put(picnicBlanket(), 0, 0, 12).put(apple(0x9c2f22, true), 1, 0.5, 0, { solid: false }).put(pimCorner('rocket'), -1.1, 0.4, 60));
  wall(270, 11.6, (s) => s.put(roseBench(), 0, 0));
  wall(98, 11.6, (s) => s.put(roseBench(), 0, 0));
  wall(82, 11.2, (s) => s.put(hammock(), 0, 0, 8).put(crewMug('Ruth', false), 1.2, 0.5, 40, { solid: false }));
  wall(112, 11.2, (s) => s.put(stump(0.34, 0.46, 2), 0, 0).put(stump(0.28, 0.4, 3), 1.1, 0.4).put(log(2, 0.2, 2), -1.8, 0.2, 12).put(mushrooms('red', 7, 1), -1.4, 0.6, 0, { solid: false }));
  wall(128, 11, (s) => patchWasHere(s, 0, 0, 5));
  wall(142, 11.3, (s) => s.put(rainBarrel(1), 0, 0).put(hoseReel(), 1.4, 0.2).put(looseHose(1.8, undefined, 2), 2, 1.6, 0, { solid: false }).put(wateringCan(), 0.6, 0.8, -30));
  wall(208, 11.2, (s) => s.put(driftwood(1.8, 2), 0, 0.4, 14, { solid: false }).put(mossStatue(), 1.4, 0));
  for (const [d, h, k] of [[286, 6.6, 1], [312, 7.4, 2], [350, 7, 3], [58, 6.8, 4], [122, 7.6, 5], [196, 7, 6]] as const) wall(d, 11.7, (s) => s.put(birch(h, k), 0, 0));
  wild(stage, POND, 0, 12.2, 900, (deg, r) => {
    const [c, w] = at(POND, r, deg);
    const e = Math.hypot((c - POND[0]) / 6.6, (w - POND[1]) / 5.4);
    return e < 1.03 || (Math.hypot((c - POND[0]) / 9.4, (w - POND[1]) / 8.2) < 1.02 && Math.hypot((c - POND[0]) / 7.8, (w - POND[1]) / 6.6) > 0.98);
  });
  for (const d of [20, 110, 180, 245, 340]) stage.put(lanternPost(3.4, 0x2a4a3c), ...pond(1.33, d));
}
const boat = prop((m) => {
  m.add(rowingBoat()).add(gramophone(), { at: [-1, 0.32, 0], rot: [0, 70, 0] });
})();

function hillDome(stage: Stage): void {
  // On top: the wedding. The chairs still stand the way they were left when somebody shouted that there was cake
  stage.spot(35, 10.6, 0, (s) => {
    s.put(tree(8.4, 'blossom', 6), 0, -2).put(weddingArch(), 0, 1).put(fallenLeaves(3, 'blossom', 2), 0.6, -0.6, 0, { solid: false }).put(fallenLeaves(2.6, 'blossom', 3), -1.6, 0.8, 0, { solid: false });
    s.light(0, 2.4, 2, 0xffc890, 1.7, 7).reel(forgottenCamera(), -1.3, 7.4, [0.2, 2.4]);
  });
  stage.spot(35, 14.8, 180, (s) => {
    for (let k = 0; k < 4; k++) for (const x of [-4.3, 4.3]) s.put(foldingChairRow(5), x, 0.2 - k * 1.35 + 1.4, (k * 7 + x * 3) % 5 - 2);
    for (const [x, z] of [[0, 3.4], [0.4, 1.8], [-0.5, 0.2], [0.3, -1.4], [-0.2, -3], [1.8, 4.2], [-1.9, 4]] as const) s.put(confettiScatter(1.9), x, z, x * 90, { solid: false });
    s.note('clover_confetti', -2.9, 0.1, { y: 0.52 }).note('clover_wedding', 2.8, 1.5, { y: 0.5 });
  });
  for (const d of [20, 105, 150, 250, 300, 340]) stage.spot(...at(HILL, 5.5, d), inward(d), (s) => s.put(d % 20 ? roseBush(1.1, 0xd9a3a8, d % 5) : lanternPost(2.8, 0x2a4a3c), 0, 0).put(flowers('daisy', 9, 0.8, undefined, d % 5), 0.9, 0.2, 0, { solid: false }));
  stage.spot(...at(HILL, 4.4, 128), 20, (s) => s.put(gardenTeaTable(), 0, 0).put(crewMug('Ilse'), 0.3, 0.2, 0, { y: 0.74, solid: false }));
  wild(stage, HILL, 0, 5.8, 300, (deg, r) => r < 3.4 && deg > 20 && deg < 160);

  // Foot of the hill: beds, stones, and ivy that wants to go to the wedding too
  for (let d = 4; d < 360; d += 14) {
    if (Math.abs(d - 200) < 24 || Math.abs(d - 60) < 24) continue;
    stage.spot(...at(HILL, 6.24, d), inward(d) + 180, (s) => {
      if (d % 4 === 0) s.put(ivy(3.4, 2.3, d % 5), 0, 0.02, 0, { solid: false });
      s.put(flowerBed(3, 1, (['mixed', 'tulip', 'marigold', 'poppy'] as const)[d % 4], undefined, d % 6), 0, 1.6);
      if (d % 3 === 0) s.put(rock(1.1, 0.7, undefined, d % 5), 1.4, 0.7);
      if (d % 5 === 0) s.put(fern(1.1, d % 6), -1.3, 0.7, 0, { solid: false });
    });
  }
  const ring = (d: number, r: number, cb: (s: Spot) => void): void => void stage.spot(...at([35, 14], r, d), inward(d), cb);
  // Twelve plots, twelve fences, twelve ideas of what a vegetable is
  let owner = 0;
  for (let d = 96; d <= 152; d += 7.6) ring(d, 11.1, (s) => s.put(allotmentPlot(owner++), 0, 0));
  for (let d = 6; d <= 34; d += 8.4) ring(d, 11.1, (s) => s.put(allotmentPlot(owner++), 0, 0));
  ring(103, 10.2, (s) => s.put(scrapAnimal('snail'), 1.4, 0.4, 50).put(wheelbarrow(undefined, 'pumpkins', 1), -1.6, 0.3, 120));
  ring(126, 10, (s) => s.put(gardenTool('fork'), 0, 0.2, 0, { tip: 6 }).put(sprinkler(), 1.8, 0.2));
  ring(20, 10, (s) => s.put(scarecrow(), 0, 0.3, 10).put(fruitCrate('carrots', 2), 1.5, 0.2, 30));
  ring(300, 11, (s) => {
    s.put(pottingShed(), 0, 0);
    s.put(plantInsultLabel(0), 2.2, 1.1, -10).put(plantInsultLabel(1), 2.7, 0.8, 6).put(plantInsultLabel(3), -2.2, 1.2, 8);
    s.put(potStack(7, 0.13), 2, 0.2).put(potStack(4, 0.12, true), 2.8, 0.2, 30).put(gardenTool('spade'), -1.9, 0.1, 0, { tip: -7 }).put(sackPile(5, 1), -2.7, 0.2, 14);
    s.note('clover_admiral', 1.1, 1.42, { y: 1.6, wall: true });
    s.light(0, 2, 2, 0xffc080, 1.4, 5);
  });
  ring(278, 11.2, (s) => s.put(compostHeap(1), 0, 0).put(wheelbarrow(undefined, 'leaves', 2), 1.8, 0.8, 60).note('clover_compost', 0.95, 0.92, { y: 0.78, wall: true }));
  ring(318, 11.3, (s) => s.put(waterTank(2.6, 0.7), 0, 0).put(waterPump(), 1.4, 0.2, 20).put(looseHose(1.6), 1.2, 1.6, 0, { solid: false }));
  for (const [d, k] of [[354, 1], [44, 2], [182, 3], [196, 4], [214, 5]] as const) {
    ring(d, 10.8, (s) => {
      s.put(appleTree(4.6, k, k % 2 ? 0xa83a26 : 0xb08a2a), 0, 0);
      if (k % 2) s.put(orchardLadder(3), 0.7, 0.5, 30, { tip: -14 }).put(fruitCrate('apples', k), 1.5, 0.8, k * 20);
      else s.put(hayBale(k), 1.5, 0.4, k * 30).put(apple(), 0.9, 1.2, 0, { solid: false }).put(apple(0xa8863a), -0.7, 1, 0, { solid: false });
    });
  }
  for (const [d, k] of [[90, 1], [156, 2], [38, 3]] as const) ring(d, 11.4, (s) => s.put(sunflower(2.3, k), 0, 0).put(sunflower(1.9, k + 1, true), 0.6, 0.2).put(sunflower(2.1, k + 2), -0.6, 0.1));
  // Out of reach, in the crown of the wedding tree
  stage.spot(35.6, 9.6, 40, (s) => s.put(admiralGnome(3), 0, 0, 0, { y: 6.9, solid: false }).put(paperRocket(0xd8c070), 1.3, 0.8, 60, { y: 6.4, solid: false }));
  stage.spot(41.8, 6.6).put(stuckKite(), 0, 0, 30, { y: 6.6, solid: false });
  wild(stage, [35, 14], 9.4, 12.1, 480);
}

function mazeDome(stage: Stage): void {
  // Two rings of hedge over the low walls of the plan
  const ring = (r: number, a0: number, a1: number, seed: number): void => {
    const len = ((a1 - a0) * RAD * r * 3.2);
    const n = Math.round(len / 3.7);
    for (let i = 0; i < n; i++) {
      const d = a0 + ((i + 0.5) * (a1 - a0)) / n;
      stage.spot(...at(MAZE, r, d), inward(d)).put(hedge(Number((len / n + 0.25).toFixed(1)), 2.5, (i + seed) % 5 === 2 ? 0xd9a3a8 : null, 0, (i + seed) % 6, 1.55), 0, 0, 0, { solid: false });
    }
  };
  ring(8, 104, 232, 0);
  ring(8, 284, 412, 3);
  ring(4.7, 200, 340, 1);
  ring(4.7, 20, 160, 4);
  // The heart of it, for whoever gets there: one tree, one bench, no way of telling how long it took
  stage.spot(...MAZE, 0, (s) => {
    s.put(tree(9.5, 'gold', 4), 0, 0, 0, { y: 0.9, solid: false });
    for (const a of [40, 160, 280]) arc(s, 4.5, a, a, 1, (t) => t.put(parkBench(1.7, 0x5a4a34, a % 7), 0, 0, 180));
    for (let a = 0; a < 360; a += 30) arc(s, 3.62, a, a, 1, (t) => t.put(a % 60 ? fern(0.9, a % 5) : flowers('marigold', 9, 0.7, undefined, a % 5), 0, 0.1, 0, { solid: false }));
    s.put(label('YOU ARE HERE. WELL DONE. THE WAY OUT IS THE SAME. PATCH', 0.7, 1), 0, 3.66, 0, { y: 0.6, solid: false });
    s.light(2.4, 2.4, 2.4, 0xffc880, 1.6, 7).light(-2.8, 2.4, -1.6, 0xffc880, 1.3, 7);
  });
  // What Patch did with the shears
  for (const [d, r, what] of [[98, 9.4, 'robot'], [240, 9.4, 'swan'], [276, 9.4, 'mop'], [58, 9.4, 'spiral'], [172, 6.4, 'ball'], [186, 6.4, 'ball'], [350, 6.4, 'spiral'], [6, 6.4, 'spiral']] as const) stage.spot(...at(MAZE, r, d), inward(d) + 180).put(topiary(what), 0, 0);
  // Not lost. Observing.
  stage.spot(...at(MAZE, 8, 142), inward(142) + 180).put(admiralGnome(2), 0, 0, 0, { y: 2.56, solid: false });

  const wall = (d: number, r: number, cb: (s: Spot) => void): void => void stage.spot(...at(MAZE, r, d), inward(d), cb);
  for (const [d, c] of [[60, 0xb0475a], [84, 0xd9a3a8], [112, 0xe0d4b0], [138, 0xb0475a], [196, 0xd9a3a8], [214, 0xe0d4b0], [292, 0xb0475a], [306, 0xd9a3a8], [20, 0xe0d4b0], [38, 0xb0475a]] as const) wall(d, 11.9, (s) => s.put(roseBush(1.5, c, d % 6), 0, 0).put(roseBush(1.2, c, (d + 2) % 6), 1.4, 0.2).put(flowers('lavender', 11, 1, undefined, d % 5), -1.2, 0.4, 0, { solid: false }));
  wall(74, 11.6, (s) => s.put(roseBench(), 0, 0));
  wall(124, 11.6, (s) => s.put(roseBench(), 0, 0));
  wall(204, 11.5, (s) => s.put(birdBath(), 0, 0.2).put(steppingStones(5), 0, 1.6, 90, { solid: false }));
  wall(300, 11.5, (s) => s.put(gardenSwing(), 0, 0));
  wall(48, 11.4, (s) => s.put(stepLadder(2), 0, 0, 30).put(looseHose(1.4, undefined, 3), 0.6, 1.2, 0, { solid: false }).put(wheelbarrow(0x7a4a34, 'leaves', 3), -1.6, 0.3, 40));
  wall(100, 11.6, (s) => s.put(mossStatue(), 0, 0));
  for (const [d, h, k] of [[66, 7, 1], [92, 7.6, 2], [130, 6.6, 3], [226, 7.4, 4], [312, 7, 5], [28, 7.2, 6]] as const) wall(d, 11.8, (s) => s.put(birch(h, k), 0, 0));
  for (const d of [80, 158, 256, 330, 34]) stage.put(lanternPost(3.4, 0x2a4a3c), ...at(MAZE, 9.7, d));
  wild(stage, MAZE, 10.5, 12.3, 380);
}

function hub(stage: Stage): void {
  const mid = stage.spot(...FIG, 0);
  mid.put(greatFig(17, 2), 0, 0, 0, { solid: false, mound: true });
  for (let a = 0; a < 360; a += 24) arc(mid, 4.6, a, a, 1, (s) => s.put([fern(1.2, a % 5), rock(0.9, 0.8, undefined, a % 5), moss(1.2, undefined, a % 4), mushrooms('brown', 7, a % 3)][(a / 24) % 4], 0, 0, a, { solid: false }));
  for (const a of [15, 75, 135, 195, 255, 315]) arc(mid, 6.1, a, a, 1, (s) => s.put(parkBench(1.8, 0x5a4a34, a % 8), 0, 0, 180));
  arc(mid, 5.4, 105, 105, 1, (s) => s.put(label('PLANTED BY ALL 64. HOLDS UP THE ROOF NOW. PLEASE DO NOT TELL ENGINEERING. PATCH', 0.8, 0), 0, 0.6, 180, { y: 0.6, tip: 0, solid: false }));
  for (const [a, y] of [[30, 7.4], [150, 7.8], [270, 7.2]] as const) arc(mid, 7.6, a, a, 1, (s) => s.put(windChimes(), 0, 0, 0, { y, solid: false, over: true }));
  // Lanterns from the crown to the walls
  for (let a = 10; a < 360; a += 45) {
    const c = Math.cos(a * RAD);
    const q = Math.sin(a * RAD);
    stage.spot(FIG[0] + (c * 14) / 3.2, FIG[1] + (q * 14) / 3.2, -a).put(lanternString(17, 1.6), 0, 0, 0, { y: 8.6, solid: false, over: true });
  }
  for (const a of [40, 130, 220, 320]) arc(mid, 13, a, a, 1, (s) => s.light(0, 6.6, 0, 0xffb870, 2.2, 10));
  stage.wall(33.6, 41.4, 2.4, (w) => w.put(sackPile(6, 3), 0, 0.8).put(crateStack(3, 'lettuce'), 1.6, 0.6));
  stage.wall(46.6, 31, 2.4, (w) => w.put(nutrientTank(0), 0, 0.9).put(nutrientTank(1), 1.5, 0.9).put(companyCamera(), -1.6, 0.3, 0, { y: 3.8, solid: false }));
}

function stem(stage: Stage): void {
  const line: XY[] = [[41, 43.6], [42.2, 46.4], [42.6, 49], [42.2, 52], [41.2, 54.6]];
  line.forEach(([c, r], i) => {
    stage.spot(c, r, 0, (s) => {
      s.put(bulbString(20, 1.8, i % 2, false, 0.1), 0, 0, 0, { y: 6.8, solid: false, over: true });
      for (const x of [-8.6, 8.6]) s.put(i % 2 ? tree(5.6, 'gold', i + (x > 0 ? 3 : 0)) : birch(6.4, i + (x > 0 ? 3 : 0)), x, 0);
      for (const x of [-7.4, 7.4]) s.put(boxHedge(5, 0.5, i % 4), x, 0, 90);
    });
  });
  stage.spot(41.2, 42.4, 0, (s) => s.put(gardenGate(), -7, 0, 0).put(stoneWall(3), 7.4, 0));
  // Roots of the fig, down along both walls to where it is warm
  const root = (side: number, r: number, k: number): void => {
    const s = stage.spot(...FIG, 0);
    const pts: XY[] = [[40 + side * 1.1, 37], [40.4 + side * 3, 41.4], [42 + side * 3.05, 45], [42.6 + side * 3.05, 49], [42 + side * 3, 52.6], [40.8 + side * 2.9, 55.6]];
    s.put(bough(pts.map(([c, w], i) => [(c - FIG[0]) * 3.2 + Math.sin(i * 2.3 + k) * 0.35, 0.12 + r * 0.5 + 0.12 * Math.sin(i * 1.7 + k), (w - FIG[1]) * 3.2]), r * 0.8, r * 0.36), 0, 0, 0, { solid: false, mound: true });
  };
  root(-1, 0.3, 0);
  root(-1.07, 0.17, 1);
  root(1, 0.28, 2);
  root(1.08, 0.18, 3);
  const under = stage.spot(40, 67.6, 0);
  for (let i = 0; i < 9; i++) {
    const a = 200 + i * 17.5;
    const [c, q] = [Math.cos(a * RAD), Math.sin(a * RAD)];
    const w = 27 - (i % 3);
    // Over the roof and down to the core, as if to hear it better
    under.put(bough([[c * w, 3 + (i % 3) * 2, q * w * 0.74], [c * w * 0.92, 12 + (i % 2) * 2, q * w * 0.7], [c * w * 0.55, 16, q * w * 0.42], [c * w * 0.22, 11, 4.6 + q * 5], [c * 5.2, 5.6 + (i % 3), 4.6 + q * 4.6]], 0.24 + (i % 3) * 0.09, 0.08), 0, 0, 0, { solid: false, over: true });
  }
}
/** One root through points, thick to thin, with the bark of the fig */
const bough = (pts: V3[], r0: number, r1: number): Model => {
  const m = new Model();
  limb(m, pts, r0, r1, { color: 0x857560, sides: 9, kind: oakBark, grain: 2.2, smooth: 5 });
  return m;
};

function rootChamber(stage: Stage): void {
  const mid = stage.spot(40, 67.6, 0);
  const spots: Array<[number, (s: Spot) => void]> = [
    [160, (s) => s.put(waterTank(3, 0.8), 0, 0).put(waterPump(), 1.6, 0.4, 14)],
    [178, (s) => s.put(nutrientTank(0), -0.9, 0).put(nutrientTank(2), 0.7, 0.1)],
    [20, (s) => s.put(waterTank(2.6, 0.7), 0, 0).put(nutrientTank(1), 1.7, 0.2)],
    [2, (s) => s.put(growRack(1.4, 4, 'pink', 5), -0.8, 0).put(growRack(1.4, 4, 'white', 6), 0.8, 0)],
    [128, (s) => s.put(glowShrooms(0.8, undefined, 12, 1), 0, 0, 0, { solid: false }).put(treeFern(3, 2), 1.4, 0.2)],
    [52, (s) => s.put(glowShrooms(0.9, 0x6fc48a, 12, 2), 0, 0, 0, { solid: false }).put(treeFern(2.8, 3), -1.4, 0.2)],
    [90, (s) => s.put(creeperBurst(2.4, 2.8, undefined, 2), 0, -0.6)],
    [108, (s) => s.put(glowShrooms(0.6, undefined, 9, 3), 0, 0, 0, { solid: false }).put(rock(1.2, 0.9, undefined, 2), 0.9, 0.2)],
    [72, (s) => s.put(glowShrooms(0.7, undefined, 9, 4), 0, 0, 0, { solid: false }).put(rock(1, 0.9, undefined, 3), -0.9, 0.2)],
  ];
  for (const [d, cb] of spots) {
    const x = Math.cos(d * RAD) * 9.4 * 3.2 * 0.94;
    const z = Math.sin(d * RAD) * 7 * 3.2 * 0.93;
    mid.spot(x, z, inward(d), cb);
  }
  for (const [d, c] of [[128, 0x5fc4d4], [52, 0x7fd49a], [90, 0x5fc4d4]] as const) mid.spot(Math.cos(d * RAD) * 24, Math.sin(d * RAD) * 17.6).light(0, 1, 0, c, 1.6, 7);
  stage.wall(33, 71, 2.6, (w) => {
    w.put(chargingNook(), 0, 0.5);
    w.put(pottedPlant('plastic', 0.2, 0x4a6a7a, 1), 1.2, 0.7).put(wateringCan(0xb08a2a, true), 1.6, 1.1, -40);
    w.put(label('WATERED TODAY. IT IS PLASTIC. IT STILL LIKES IT. PATCH', 0.6, 3), 1.3, 0.3, 0, { y: 1.5, solid: false });
    w.light(0, 2.6, 1.4, 0xffb871, 1.4, 5);
  });
  stage.wall(47, 72, 2, (w) => w.put(gardenTool('broom'), 0, 0.3, 0, { tip: -8 }).put(brokenPot(0.2, 1), 0.9, 0.8).note('clover_order', -0.6, 0.6, { y: 0.02 }));
}

function trouble(stage: Stage): void {
  cradle(stage, 27.6, 8, { size: 2.2, seed: 8, y: 4.6 });
  stage.spot(7.4, 46.4, 20, (s) => s.put(slimePool(1.6, 1.2, 3), 0, 0, 0, { solid: false }).put(brokenFurniture(0), 1.8, -0.6, 40).put(resinFloor(2.2, 1.8, 2), -0.8, -1, 0, { solid: false }));
  stage.spot(28, 7, 0, (s) => s.put(brokenPot(0.24, 2), 0, 0).put(shellCasings(2), 1.6, 1.2).put(scorchMark(1.6), 2.4, -0.4));
  stage.wall(74, 21, 2, (w) => w.put(rubbleHeap(1.5, 2), 0, 1).put(brokenPot(0.26, 3), 1.6, 1.4));
  stage.wall(2.6, 40, 2, (w) => w.put(rubbleHeap(1.6, 4), 0, 1.1));
  stage.spot(51, 33.6).put(paperLitter(1.2, 4), 0, 0);
}

const THINGS: WallThing[] = [
  (w, _x, i) => w.put(fern(1.2, i % 6), 0, 0.4, 0, { solid: false }).put(fern(0.8, (i + 2) % 6), 0.8, 0.5, 0, { solid: false }),
  (w, _x, i) => w.put(raisedBed(1.6, 0.6, 0.4, ['tulip', 'mixed', 'marigold', 'strawberry'][i % 4], i % 5), 0, 0.42),
  (w, _x, i) => w.put(potStack(5 + (i % 3), 0.13), -0.2, 0.3).put(pottedPlant(['fern', 'daisy', 'tulip'][i % 3], 0.16, undefined, i % 4), 0.3, 0.4),
  (w, _x, i) => w.put(roseBush(1.2, [0xb0475a, 0xd9a3a8, 0xe0d4b0][i % 3], i % 5), 0, 0.5, 0, { solid: false }),
  (w, _x, i) => w.put(gardenTool((['spade', 'rake', 'hoe'] as const)[i % 3]), 0, 0.12, 0, { tip: -6 }).put(wateringCan(undefined, i % 2 === 0), 0.5, 0.5, i * 40),
  (w, _x, i) => w.put(ivy(2.6, 3.4, i % 5), 0, 0.02, 0, { solid: false }),
  (w, _x, i) => w.put(ivy(2.2, 4, (i + 2) % 5), 0, 0.02, 0, { solid: false }).put(fern(1, i % 6), 0.4, 0.5, 0, { solid: false }),
  (w, _x, i) => w.put(sunflower(2, i % 4), 0, 0.4, 0, { solid: false }).put(sunflower(1.6, (i + 1) % 4, true), 0.5, 0.5, 0, { solid: false }),
  (w, _x, i) => w.put(rock(0.9, 0.8, undefined, i % 5), 0, 0.5).put(mushrooms('pale', 6, i % 3), 0.6, 0.7, 0, { solid: false }),
];

export const clover: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'lawn', colors: [0x3a5a20, 0x7a9642, 0x4a3a23] },
    cryo: { name: 'lawn', colors: [0x44641f, 0x86a04a, 0x4a3a23] },
    smelter: { name: 'soil' },
    plaza: { name: 'cobbles', colors: [0x6f6a5c, 0x5f5a4e] },
    sanctum: { name: 'moss' },
    bridge: { name: 'boards', colors: [0x6a5238] },
  },
  edges: { face: { name: 'firebrick', colors: [0x6a5a4a] }, cap: 0x8a8470, nosing: 0x7a6238, glow: 0.05 },
  pits: { rails: false, water: { deep: 0x1c1c0c, bright: 0x66683a, glow: 0x24402c, flow: 0.25 } },
  rooms: ROOMS,
  dust: 0.3,
  mood: {
    hemiSky: 0xd8c4a0, hemiGround: 0x35402a, hemi: 0.48,
    keyColor: 0xffc890, key: 0.8, rimColor: 0xff9a60, rim: 0.3,
    fogColor: 0x2c2c22, fogDensity: 0.003, haze: 0.0036,
    lampColor: 0xffcf90, lampAccent: 0xffa860, lamp: 0.46,
    env: { top: 0xd8b48a, side: 0x7a6a4a, floor: 0x28301e, intensity: 0.5 },
    grade: { shadows: 0x14200f, highlights: 0xffe6b8, saturation: 1.12, contrast: 1.14, exposure: 1 },
  },
  *dress(stage) {
    // The low walls of the maze are hedges and the pillar in the hub is a tree
    const near = (b: { x: number; z: number }, c: XY, r: number): boolean => Math.hypot(b.x / 3.2 + stage.map.cols / 2 - c[0], b.z / 3.2 + stage.map.rows / 2 - c[1]) < r;
    yield greenhouseWalls(stage, { where: (b) => !near(b, FIG, 2.4) && !(near(b, MAZE, 9.4) && !near(b, MAZE, 2)) });
    yield rooms(stage);
    yield pondDome(stage);
    yield hillDome(stage);
    yield mazeDome(stage);
    yield hub(stage);
    yield stem(stage);
    yield rootChamber(stage);
    yield trouble(stage);
    // Along the garden walks from dome to dome
    for (const [c, r, yaw] of [[13.6, 25, 0], [15.6, 20.8, 40], [20, 18, 70], [49, 11, 90], [54.6, 12.4, 120], [58.6, 16, 140]] as const) {
      stage.spot(c, r, yaw, (s) => s.put(glasshouseArch(8, 5.2), 0, 0, 0, { solid: false, over: true }).put(gardenLanterns(6), 0, 1.4, 0, { y: 1.6, solid: false, over: true }));
    }
    for (const [c, r, y, len] of [[16, 30.4, 11, 2.6], [25, 40, 11, 2.6], [8, 41, 11, 2.6], [42, 16, 11, 2.6], [28, 17, 11, 2.6], [58, 33, 11, 2.6], [72, 29, 11, 2.6], [65, 38, 11, 2.6], [36, 68, 9, 2.4], [45, 66, 9, 2.4]] as const) stage.spot(c, r, (c * 37) % 180).put(growLamp(len, 1), 0, 0, 0, { y, solid: false, over: true }).cable([[0, y - 0.1, 0], [0, y + 9, 0]], 0.02).hum('neon', 0, 0, 0.3, 4);
    if (stage.mended) yield rain(stage);
    const over = glassRoof(stage, { iron: 0x2a4a3c, dusk: [0xffb070, 0x5a6a90], sun: [-1, -0.4], broken: 0.12, vines: true });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, THINGS, { every: [1, 2], z: 0.3 });
  },
};
