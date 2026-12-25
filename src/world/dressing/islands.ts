import { forgottenCamera } from '../props/office';
import { PLATES } from '../../game/maps/islands';
import { sectorGridToWorld } from '../../game/sectors';
import { chair, stool } from '../props/basics';
import { observationBench, wallFlag } from '../props/commandFittings';
import { telescope } from '../props/commandNavigation';
import { brokenFurniture, rubbleHeap, shellCasings, sparkingCables, warningTape } from '../props/damage';
import { deckChair, engineersBath } from '../props/foundry';
import { luggagePile, suitcase } from '../props/freight';
import { foldingSeat } from '../props/band';
import { birdBath, gramophone } from '../props/garden';
import { pottedPlant } from '../props/gardenGrowing';
import { crawlerMoult, eggCluster, resinFloor, slimePool } from '../props/hive';
import { cradleNest, teddyBear } from '../props/hiveNests';
import { cot } from '../props/hospital';
import { armchair, bookcase, floorLamp, rug, sideTable, sofa, tableLamp } from '../props/home';
import { wardrobe } from '../props/homeClothes';
import { cooker, fridge, kitchenUnit, kitchenette } from '../props/homeKitchen';
import { label, mopAndBucket } from '../props/patch';
import { chargingNook, notABridge } from '../props/patchNook';
import { lostHome, modelTown, strayDoor, waveSign } from '../props/lostStreet';
import { crewMug, paperRocket, uprightPiano } from '../props/people';
import { birch, hedge, tree } from '../props/plantTrees';
import { scrapAnimal } from '../props/scrapAnimals';
import { ticketMachine, turnstiles } from '../props/shops';
import { deckChunk, halfTable, showCard, showHouse, tornEdge, wallStub } from '../props/showdeck';
import { lullabySpeaker } from '../props/speaker';
import { bicycle, globeLamp, parasol, parkBench, pavementBoard, pram } from '../props/streetFurniture';
import { ropeBarrier } from '../props/commandFittings';
import type { Model } from '../stage/model';
import type { Spot, Stage } from '../stage/stage';
import { burrowGrowth } from '../walls/burrow';
import { resinCeiling, skyCeiling } from '../walls/ceilings';
import { companyWalls } from '../walls/company';
import { STYLED } from '../walls/kit';
import { panorama } from '../walls/panorama';
import type { Dressing } from './dressing';
import { patchWasHere } from './scenes';

/**
 * Broken deck: the show deck, where one could walk through the house that waits at the other end. A painted sky with a
 * painted summer evening, rubber chicken, books without pages. Then something turned over underneath it, and the
 * show deck became seven decks with stars in between.
 */

const spin = (o: { position: { y: number }; rotation: { x: number; y: number; z: number } }, t: number, k: number): void => {
  o.position.y = Math.sin(t * 0.22 + k * 2) * 0.5;
  o.rotation.y = t * (0.05 + (k % 3) * 0.02);
  o.rotation.x = Math.sin(t * 0.13 + k) * 0.5 + k;
  o.rotation.z = Math.sin(t * 0.17 + k * 3) * 0.4;
};

/** Beams, pipes and boards along every edge that was torn off */
function edges(stage: Stage): void {
  const { map, terrain } = stage;
  let n = 0;
  for (const p of PLATES) {
    const mid = p.at.reduce(([a, b], [c, r]) => [a + c / p.at.length, b + r / p.at.length], [0, 0]);
    for (let i = 0; i < p.at.length; i++) {
      const [a, b] = [p.at[i], p.at[(i + 1) % p.at.length]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let [nx, nz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      if (nx * ((a[0] + b[0]) / 2 - mid[0]) + nz * ((a[1] + b[1]) / 2 - mid[1]) < 0) [nx, nz] = [-nx, -nz];
      const count = Math.max(1, Math.floor((l - 0.8) / 0.95));
      for (let k = 0; k < count; k++) {
        const t = (0.4 + ((k + 0.5) * (l - 0.8)) / count) / l;
        const [c0, r0] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        // The drawn edge is rounder and wider than the outline: walk out to where the deck stops. No drop there = a bridge.
        let out = -0.5;
        const on = (d: number): [number, number] => sectorGridToWorld(map, c0 + nx * d, r0 + nz * d);
        while (out < 2.2 && terrain.heightAt(...on(out)) > -4) out += 0.08;
        if (out >= 2.2) continue;
        const [c, r] = [c0 + nx * (out - 0.06), r0 + nz * (out - 0.06)];
        stage.spot(c, r, (Math.atan2(nx, nz) * 180) / Math.PI).put(tornEdge(3, n++ % 9), 0, 0.02, 0, { abs: p.y - 0.02, solid: false, over: true });
      }
    }
  }
}

/**
 * The show street, adrift: the same house over and over, lawn and all, wherever the plates left room. Tile, height of
 * the lawn, which way it faces, how it hangs, lit windows. They keep under or over the lines of fire.
 */
const STREET: Array<{ at: [number, number]; y: number; yaw: number; tip: number; roll: number; lamps: number; moves?: boolean }> = [
  { at: [69.4, 22.6], y: 0.6, yaw: -28, tip: 7, roll: -9, lamps: 9, moves: true },
  { at: [43.4, 20.6], y: 23.2, yaw: 40, tip: 168, roll: 12, lamps: 4, moves: true },
  { at: [55.4, 29.4], y: -11.4, yaw: 150, tip: -14, roll: 16, lamps: 0 },
  { at: [52.6, 47.6], y: -6.4, yaw: 38, tip: 22, roll: 24, lamps: 2 },
  { at: [23.4, 21], y: -8.6, yaw: 70, tip: 12, roll: -26, lamps: 0 },
  { at: [27, 41.4], y: -10.6, yaw: -60, tip: -18, roll: -12, lamps: 3 },
];

function street(stage: Stage): void {
  for (const [k, { at, y, yaw, tip, roll, lamps, moves }] of STREET.entries()) {
    const lit = stage.mended ? Math.max(lamps, 7) : lamps;
    const model = lostHome(k + 1, lit, k < 2);
    const pose = { abs: y, tip, roll, solid: false, over: true };
    stage.spot(...at, 0, (s) => {
      if (!moves) return void s.put(model, 0, 0, yaw, pose);
      s.actor(model, 0, 0, yaw, (o, t) => {
        o.position.y = Math.sin(t * 0.16 + k * 2.4) * 0.4;
        o.rotation.x = Math.sin(t * 0.11 + k) * 0.026;
        o.rotation.z = Math.sin(t * 0.13 + k * 1.7) * 0.022;
      }, pose);
      // An actor brings no light of its own
      const up = Math.abs(tip) < 90 ? 1 : -1;
      const a = (yaw * Math.PI) / 180;
      for (const [x, h, z] of [[-2.4, 2, 3.4], [2.4, 2, 3.4], [0, 4.4, 3.6], [5, 3, -1.6]] as const) if (lit > 3) s.light(Math.cos(a) * x + Math.sin(a) * z, y + up * h, Math.cos(a) * z - Math.sin(a) * x, 0xffc478, 1.1, 9);
    });
  }
  // The front doors went their own way: from the edge of the home plate towards the house that is still lit
  const doors: Array<[number, number, number, number, number]> = [[70.6, 30.2, 2.9, 20, 0], [71.2, 28.7, 4.1, -14, 62], [69.8, 27.8, 2.2, 34, 0], [72.2, 27.1, 5.6, -30, 0], [66.4, 28.6, 0.8, 50, 24], [73, 25.2, 3.4, -52, 78], [65.2, 26.2, 3.8, 64, 0]];
  const colors = [0x8a3a2c, 0x3f5e66, 0xb0842c, 0x5a6b38, 0x6a4460, 0xa85a2c, 0x2f4a6a];
  for (const [i, [c, r, y, yaw, open]] of doors.entries()) stage.spot(c, r).put(strayDoor(colors[i], open, i + 1), 0, 0, yaw, { abs: y, tip: (i % 3) * 8 - 8, roll: ((i * 5) % 7) * 5 - 14, solid: false, over: true });
}

/** Furniture that nobody will get back: it drifts between the plates, and it does not fall */
function drifting(stage: Stage): void {
  const { map, terrain, rnd } = stage;
  const things: Array<() => Model> = [
    () => chair(0x6a4a2c), () => suitcase('leather', 0x5a3a24, 1), () => tableLamp(0x9a7a4a), () => teddyBear(0x5e4128, 3), () => stool(0x7a3a2a), () => suitcase('shell', 0x3a5a6a, 3), () => bookcase(1, 1.8, 0x4a2f1c, 'half', 3),
    () => deckChunk(0.9, 4), () => pottedPlant('fern', 0.22, 0x7a4a2c, 2), () => armchair(0x7a3a2c), () => deckChunk(1.5, 7, 0x4a5a34), () => sideTable(0x5a3a22), () => wallStub(1.8, 1.9, 0x7a5a5a, 0x866464, 'none', 0, 4), () => crewMug('Ilse'), () => bicycle(1, 0x3a5a6a), () => deckChunk(0.6, 9), () => sofa(0x8a3a30, 2), () => wallStub(3.4, 2.8, 0x4a6a62, 0x557870, 'door', 0, 6), () => deckChunk(2.4, 11, 0x4a5a34), () => birch(5, 3), () => wardrobe(0x4a2f1c, 'open'), () => engineersBath(), () => globeLamp(3.4, 3, 0x2c4038), () => hedge(2.4, 1.2, 0xd9a3a8, 0, 4), () => cooker(0x8a8a7a),
  ];
  let placed = 0;
  for (let i = 0; i < 1400 && placed < 96; i++) {
    const [c, r] = [6 + rnd() * 66, 6 + rnd() * 46];
    const [x, z] = sectorGridToWorld(map, c, r);
    if (terrain.heightAt(x, z) > -4) continue;
    let close = STREET.some(({ at }) => Math.hypot(c - at[0], r - at[1]) < 4.6);
    for (let a = 0; a < 6.2; a += 0.8) close ||= terrain.isWalkable(x + Math.cos(a) * 3.4, z + Math.sin(a) * 3.4);
    if (close) continue;
    const y = -4 + rnd() * 12;
    stage.spot(c, r, rnd() * 360).put(things[placed % things.length](), 0, 0, 0, { abs: y, tip: rnd() * 90 - 45, roll: rnd() * 120 - 60, solid: false, over: true });
    placed++;
  }
  // A few that turn while one looks
  for (const [k, [c, r, y, model]] of ([[43, 20, 4, armchair(0x8a4a2a, true)], [31, 23, 3, pram(0x2c3a52, 1)], [57, 28, 6.4, parasol(1.3, 0xb8a987, 0x8a3a30)], [22, 18, 4.6, paperRocket(0xb8573a)], [53, 42, 3.4, scrapAnimal('octopus')], [25, 44, 2.4, wardrobe(0x5a3a22, 'open')]] as Array<[number, number, number, Model]>).entries()) {
    stage.spot(c, r).actor(model, 0, 0, k * 60, (o, t) => spin(o, t, k), { abs: y, over: true, scale: k === 3 ? 3 : k === 4 ? 2.4 : 1 }).light(0, y, 0, 0xffd8a8, 1.6, 6);
  }
}

/** One house in two halves, thirty-seven metres apart, with the table laid in both */
function house(stage: Stage): void {
  const floor2 = { y: 3.1, solid: false };
  stage.spot(37.2, 8.6, 88, (s) => {
    s.put(showHouse(9, 2), 0, 0);
    s.put(kitchenette(0x4a6a5a, 0x9aa79c, 'tidy'), -2.7, -3.5, 0, { y: 0.1 }).put(cooker(0x8a8a7a), -0.8, -3.5, 0, { y: 0.1 }).put(halfTable(1), -2.2, -1.1, -90, { y: 0.1 });
    s.put(sofa(0x7a4a3a, 2), 2.4, -3.3, 0, { y: 0.1 }).put(floorLamp(0xb08a4a), 3.8, -3.3, 0, { y: 0.1 }).put(rug(2.6, 1.7, 'persian'), 2.3, -1.6, 0, { y: 0.1, solid: false });
    s.put(bunk(0x3a5a6a), -2.6, -3, 0, floor2).put(wardrobe(0x5a3a22, 'ajar'), -0.7, -3.4, 0, floor2).put(bookcase(1.2, 1.9, 0x4a2f1c, 'books', 4), 3.6, -3.7, 0, floor2).put(armchair(0x8a4a2a), 2, -2.8, 20, floor2).put(tableLamp(0xb08a4a), 1, -3.4, 0, { y: 3.7, solid: false }).put(sideTable(0x5a3a22), 1, -3.4, 0, floor2);
    s.put(crewMug('Dray'), -0.8, -3.4, 20, { y: 1.02, solid: false }).put(showCard('House 1', 'Yours in year 340'), 4.6, 1.2, 10).light(0, 3, 3.4, 0xffc890, 3, 9).reel(forgottenCamera(), -4.3, 4.7, [0.6, 1.9]);
  });
  stage.spot(34.6, 10.4, 60).note('islands_chicken', 0, 0, { y: 0.03 });
  stage.spot(49.2, 9, -84, (s) => {
    s.put(showHouse(9, 3, 0x8a5a44, [0x5a7a80, 0x8a7a4a, 0x5a6a4a, 0x7a4a5a]), 0, 0);
    s.put(kitchenUnit(1.8, 'shelves', 0x4a6a5a), 2.9, -3.5, 0, { y: 0.1 }).put(fridge(0x8a9a94), 1.2, -3.4, 0, { y: 0.1 }).put(halfTable(2), 2.2, -1.1, -90, { y: 0.1 });
    s.put(gramophone(), -3.4, -3.2, 20, { y: 0.1 }).put(armchair(0x3a5a4e), -1.8, -3, -10, { y: 0.1 }).put(bookcase(1.2, 1.9, 0x4a2f1c, 'half', 6), -0.8, -3.7, 0, { y: 0.1 });
    s.put(bunk(0x8a4a3a), 2.6, -3, 0, floor2).put(teddyBear(0x5e4128, 4), 1.2, -1, 20, floor2).put(wardrobe(0x5a3a22, 'open'), -1, -3.4, 0, floor2).put(chair(0x6a4a2c), -3, -2.6, 30, floor2);
    s.light(0, 3, 3.4, 0xffc890, 3, 9);
  });
  // Rooms that were only ever a wall
  stage.spot(27.4, 17, -130, (s) => {
    s.put(wallStub(4.4, 3.2, 0x8a7a4a, 0x9a8a58, 'door', 0.5, 7), 0, 0, 180);
    s.put(showCard('Bedroom 2', 'Coming soon'), -1, -1.1, 180).note('islands_door', 0.6, -0.7, { y: 0.03 }).light(0, 2.4, -1.4, 0xffd8a0, 2.4, 7);
  });
  stage.spot(28.6, 7.4, 20, (s) => s.put(birch(6, 5), 0, 0).put(hedge(4, 1.2, 0xd9a3a8, 0, 8), 2, 0.4).put(globeLamp(3.4, 3, 0x2c4038), 5, 0.6).light(5, 3.3, 0.6, 0xffd090, 3.2, 10));
  stage.spot(58, 9.4, 14, (s) => s.put(tree(7, 'green', 9), 0, 0).put(parkBench(1.7), -2.6, 0.6).light(-1, 4, 1.6, 0xffd8a0, 3, 9));
  stage.spot(61.6, 15.4, -76, (s) => {
    s.put(wallStub(5, 3.4, 0x6a5a6a, 0x766676, 'window', 0, 11), 0, 0).put(sofa(0x7a4a3a, 2), 0, 0.9).put(showCard('Snug', 'Cushions not included'), 1.9, 1.3).light(0, 2.4, 1.4, 0xffc890, 2.4, 7);
  });
  stage.spot(52, 20.6, 40, (s) => {
    s.put(wallStub(3.4, 3, 0x6a5a6a, 0x766676, 'none', 0, 12), 0, 0, 180).put(lullabySpeaker('large'), 0, -0.14, 180, { y: 2.2, solid: false }).put(cradleNest(1.5, 5), 0, -1.5, 0).hum('lullaby', 0, -0.8, 1, 2.2).light(0, 2, -1.4, 0xffb868, 2, 6);
  });
}
const bunk = (blanket: number): Model => cot(blanket, true);

/** Lawn from a roll, a real tree (the only thing on this deck that was not a model), and a bicycle for the photographs */
function garden(stage: Stage): void {
  stage.spot(13.2, 34.8, 60, (s) => {
    s.put(tree(8.6, 'green', 4), 0, 0).put(parkBench(1.7), 0, 1.7).light(0, 5.4, 1.4, 0xffe0a8, 3.4, 9);
    s.put(birdBath(), 2.4, 1);
  });
  stage.spot(12.2, 30.2, 40).put(birch(6.4, 2), 0, 0);
  stage.spot(11.6, 32.4, 96).put(hedge(4.4, 1.5, 0xd9a3a8, 0.1, 3), 0, 0, 0);
  stage.spot(17.4, 38.4, 176).put(hedge(4.4, 1.5, null, 0.1, 5), 0, 0, 0).put(showCard('Garden', 'Grass arrives later'), 0.4, 1.4);
  stage.spot(23.6, 36, -110, (s) => s.put(bicycle(0, 0x7a3024), 0, 0.6, 80).put(globeLamp(3.6, 3, 0x2c4038), 1.4, 0).light(1.4, 3.4, 0, 0xffd090, 3, 9));
  stage.spot(18.6, 26, 20, (s) => s.put(globeLamp(3.6, 3, 0x2c4038), 0, 0).light(0, 3.4, 0, 0xffd090, 3, 9).put(parkBench(1.7, 0x6b4a2c, 1), 1.8, 0.2, 0));
}

/** Best room: parquet, a concert, and a piano that got as far as the edge */
function parlour(stage: Stage): void {
  stage.spot(36.9, 36.9, 18, (s) => {
    s.put(uprightPiano(0x3f2314, true), 0, -0.4, 0, { tip: -6, y: 0.03 }).put(stool(0x7a3a2a), 0, 0.9).put(tableLamp(0xb08a4a, 'brass'), 0.5, -0.4, 0, { y: 1.28, solid: false });
    s.light(0.4, 2.2, 0.8, 0xffc880, 3.6, 9).put(showCard('Piano', 'For decoration'), -1.6, 0.6, 20);
    for (let i = 0; i < 18; i++) s.put(sheetOf(), Math.sin(i * 2.1) * 1.8, -1.6 - i * 0.7, i * 47, { abs: 1 + i * 0.36, tip: i * 37, roll: i * 23, solid: false, over: true });
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) if ((i * 3 + row) % 7 !== 4) s.put(foldingSeat(0, 0x7a3a2a), (i - 2.5) * 0.8, 3 + row * 1.1, 180 + (i - 2.5) * -6);
  });
  stage.spot(45, 26.8, -14, (s) => {
    s.put(wallStub(5.4, 3.6, 0x4a6a62, 0x557870, 'window', 0, 14), 0, 0).put(sofa(0x8a3a30, 3), 0, 1).put(gramophone(), -2, 0.8).put(floorLamp(0xb08a4a), 1.9, 0.8).light(0, 2.6, 1.6, 0xffc890, 3.2, 8);
  });
  stage.spot(35.8, 35, 110, (s) => s.put(bookcase(1.6, 2.2, 0x4a2f1c, 'books', 4), 0, 0.2, 180).put(armchair(0x3a5a4e), 1.6, -0.3, 200).put(label('THE BOOKS ARE EMPTY. I CHECKED.', 0.44, 1), 0, -0.02, 180, { y: 1.5, solid: false }));
  stage.spot(42, 32.4, 20).put(rug(5, 3.4, 'persian'), 0, 0, 0, { solid: false });
}

/** Where the tours began, and the bathroom, which has always been the way out */
function doors(stage: Stage): void {
  stage.spot(13.6, 7.2, -40, (s) => s.put(ticketMachine(), 0, 0).put(turnstiles(2), -2, 0.8, 0).put(ropeBarrier(1.6), 1.6, 0.6).light(0, 3, 1, 0xffd8a0, 2.4, 7).note('islands_brochure', 0.6, 1.4, { y: 0.03 }));
  stage.spot(14.6, 13.4, -80, (s) => s.put(pavementBoard('Show deck\nMind your head\nMind your step'), 0, 0.4).put(luggagePile(3), 1.4, 0.2));
  stage.spot(10.6, 6.4, 0, (s) => s.put(wallStub(4.4, 3.2, 0x5a6a7a, 0x667686, 'none', 0, 17), 0, 0).put(wallFlag('watch'), 0, 0.14, 0, { y: 2, solid: false }).put(observationBench(2), 0, 0.9));
  stage.spot(11.6, 16.8, 200, (s) => s.put(brokenFurniture(2), 0, 0).put(rubbleHeap(1.6, 2), 1.4, 0.2));
  stage.spot(5.4, 14.6, 80, (s) => s.put(eggCluster(4, 1), 0, 0.4).put(crawlerMoult(0), 1.4, 0.8, 30).put(lullabySpeaker('large'), -1.6, -0.2, 0, { y: 2.6, solid: false }).put(cradleNest(1.6, 9), -1.6, 0.9).light(-1.6, 2, 1, 0xffb868, 2, 6));
  stage.spot(33, 47.8, 0, (s) => {
    s.put(wallStub(5, 3, 0x5a7a80, 0x64868c, 'window', -0.8, 21), 0, 0).put(engineersBath(), -0.4, 1.1).put(showCard('Bathroom', 'Water not included'), 1.7, 1).light(0, 2.4, 1.2, 0xffe0b8, 2.6, 7);
  });
  stage.spot(40.4, 51.6, -90, (s) => s.put(eggCluster(5, 3), 0, 0.2).put(crawlerMoult(1), 1.4, 0.4, 60).put(sparkingCables(2), -1.4, 0));
  for (const [c, r, k] of [[8, 11, 1], [35, 50, 2], [15.6, 29.6, 3]] as const) stage.spot(c, r, k * 60, (s) => s.put(slimePool(1.6, 1.2, k), 0, 0, 0, { solid: false }).put(resinFloor(2.4, 1.8, k + 2), 1.3, 0.6, 0, { solid: false }));
}

/** Round the core: the living room of house number one, where Patch lives in the evenings */
function home(stage: Stage): void {
  stage.spot(72.1, 40, -90, (s) => {
    s.put(showHouse(10, 5, 0x7a4a3a, [0x7a4a3a, 0x8a7a4a, 0x5a7a80, 0x5a6a4a]), 0, 0);
    s.put(chargingNook(), -2.6, -3.2, 0, { y: 0.1 }).put(sideTable(0x5a3a22), -1, -3.2, 0, { y: 0.1 }).put(tableLamp(0x9a7a4a), -1, -3.2, 0, { y: 0.66, solid: false }).put(rug(2.6, 1.7, 'kilim'), -2.4, -1.5, 0, { y: 0.1, solid: false });
    s.put(bookcase(1.5, 2.2, 0x4a2f1c, 'books', 7), 1.2, -3.7, 0, { y: 0.1 }).put(armchair(0x3a5a6a, true), 2.8, -2.8, -10, { y: 0.1 }).put(floorLamp(0xb06a3a), 4, -3.2, 0, { y: 0.1 });
    s.put(bunk(0x8a4a3a), -2.8, -3, 0, { y: 3.1, solid: false }).put(sofa(0x5a6a4a, 2), 2.6, -3.2, 0, { y: 3.1, solid: false }).put(mopAndBucket(2), 0.8, -1.4, 30, { y: 3.1, solid: false }).light(0, 3, 3, 0xffc080, 3, 9);
  });
  stage.spot(65.6, 33.4, 16, (s) => s.put(wallStub(4.4, 3.2, 0x7a4a3a, 0x865444, 'none', 0, 27), 0, 0).put(sofa(0x5a6a4a, 2), 0, 0.9).note('islands_log', 1.6, 0.9, { y: 0.03 }).light(0, 2.4, 1.6, 0xffc890, 2.4, 7));
  stage.spot(62, 46.2, 170, (s) => { patchWasHere(s, 0, 0, 1); });
  // A chair of his own, on a piece of deck of his own
  stage.spot(66.4, 48.1, 0, (s) => {
    s.put(notABridge(3.2), 0, 2, 0, { solid: false }).put(label('GRAVITY ENDS HERE', 0.6, 2), -1.2, 0.3, 0, { y: 0.9, solid: false }).put(warningTape(2.4), -2, 0.1);
    s.note('islands_line', -1.6, -0.6, { y: 0.03 });
    const at = { abs: 2.4, solid: false, over: true };
    s.put(deckChunk(2.1, 5), 0, 5.8, 0, { abs: 2.38, solid: false, over: true }).put(armchair(0x8a4a2a, true), 0.2, 6, 10, at).put(telescope(24), -1, 6.4, 20, at).put(tableLamp(0xb08a4a, 'brass'), 1.1, 5.6, 0, at).put(mopAndBucket(0), 1.2, 6.6, 0, at);
    s.light(0.8, 4, 5.6, 0xffc880, 3, 7);
  });
  // The whole town they were promised, on a table
  stage.spot(70.1, 35.4, -62, (s) => s.put(modelTown(), 0, 0).put(label('SOMETHING ATE THE STATION.', 0.42, 1), 1.7, 1.66, 45, { y: 0.62, solid: false }).put(stool(0x7a3a2a), -2.7, 0.9, 30));
  // The best view of house number one, the one with its lights on
  stage.spot(67.2, 33.3, 176, (s) => {
    s.put(deckChair(), 0, 0, 0).put(crewMug('Pim', false), 0.6, 0.1, 30).put(mopAndBucket(0), -1, -0.1, 20).put(waveSign(), 1.3, 0.3, 188);
    s.note('islands_lights', 0.9, 0.7, { y: 0.03 });
  });
  stage.spot(61.6, 41.8, 90).put(rug(4, 2.8, 'kilim'), 1, 0, 0, { solid: false });
  stage.spot(58, 37.4, 0).put(shellCasings(2), 0, 0, 0, { solid: false });
}

const sheetOf = (): Model => label('la la la', 0.24, 3);

/** Street lamps where the bridges start, so that one sees where the deck goes on */
function lamps(stage: Stage): void {
  const at: Array<[number, number]> = [[16, 9.6], [25.4, 11], [36.2, 15.6], [49.6, 17], [59.6, 21], [61.6, 35], [12.4, 19.4], [35, 19.4], [36.6, 28.8], [35, 34], [47.4, 31], [60.6, 44], [29.4, 47], [39.6, 48.6]];
  const lamp = (s: Spot, i: number): void => void s.put(globeLamp(3.4, 1 + (i % 2) * 2, 0x2c4038, i % 5 === 3 ? 0 : 1), 0, 0).light(0, 3.3, 0, 0xffd090, i % 5 === 3 ? 0.4 : 3.2, 10);
  for (const [i, [c, r]] of at.entries()) {
    const [x, z] = sectorGridToWorld(stage.map, c, r);
    if (stage.terrain.isWalkable(x, z)) stage.spot(c, r, i * 40, (s) => lamp(s, i));
  }
}

export const islands: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'hotel', colors: [0x4a2c2a, 0x8a6a3a, 0x2c3a3c], grime: 0.3 },
    cryo: { name: 'checker', colors: [0x9a9684, 0x33424a], grime: 0.25 },
    smelter: { name: 'lawn' },
    plaza: { name: 'parquet' },
    sanctum: { name: 'boards', grime: 0.2 },
    bridge: { name: 'tread', colors: [0x4a4c50] },
  },
  edges: { face: { name: 'corrugated', colors: [0x3a3e44] }, cap: 0x5a5648, nosing: 0xe0a860, glow: 0.7 },
  pits: { rails: false, window: { center: [0, 0], radius: 118, dust: [0x3a2c6a, 0x6a3a5a], rib: 0x2c3038, glow: 0.7, bodies: [{ at: [60, -420, 30], radius: 90, day: 0xb08a6a, night: 0x241a2a, ring: 0x8a7a6a }] } },
  dust: 0.2,
  mood: {
    hemiSky: 0xe0c0a0, hemiGround: 0x3a3060, hemi: 0.62,
    keyColor: 0xffdcb0, key: 0.7, rimColor: 0x9a80d8, rim: 0.7,
    fogColor: 0x241c30, fogDensity: 0.0026, haze: 0.0022,
    lampColor: 0xffcf90, lampAccent: 0xa890d8, lamp: 0.42,
    env: { top: 0xc09a80, side: 0x5a4a60, floor: 0x1a1630, intensity: 0.6 },
    grade: { shadows: 0x141026, highlights: 0xffecd0, saturation: 1.08, contrast: 1.12, exposure: 1.03 },
  },
  *dress(stage) {
    yield companyWalls(stage, { tone: 0x4a5a3c, upper: 0x7a8c94, bands: [0x5a6a50, 0x6a7a70, 0x8a8078, 0x9a7a78, 0xa87a70, 0xb4806c, 0xbe8a6c], loose: 0.07, looseFrom: 16 });
    yield panorama(stage, { sun: [7, 35], sign: [68, 12], mill: [43, 2], ...(stage.mended ? { done: [19, 49.6] } : { bare: [[14, 47], [24, 51]] }) });
    yield edges(stage);
    yield house(stage);
    yield garden(stage);
    yield parlour(stage);
    yield doors(stage);
    yield home(stage);
    yield lamps(stage);
    yield street(stage);
    yield drifting(stage);
    const over = skyCeiling(stage, { mood: 'evening', fall: 0.5, faults: 0.34, rooftops: false });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
  },
};
