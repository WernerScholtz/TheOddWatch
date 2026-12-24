import { chair, crate, drum, mug, stool, table } from '../props/basics';
import { podium } from '../props/band';
import { chessTable, curvedSettee, observationBench, ropeBarrier as brassRope, shipModelCase, stanchion, trophyCup, spiralStair } from '../props/commandFittings';
import { batteryBank, microphone, serverRack } from '../props/commandMachines';
import { chartBin, chartSpread, chartTable, orreryBase, periscopePlatform, sextant, starGlobe, telescope } from '../props/commandNavigation';
import { bridgeStool, consoleIsland, consoleSeated, officersChair, holoTable } from '../props/commandStations';
import { nitrogenDolly, dewarFlask, slippers, visitorChair, woolBall } from '../props/cryoDeck';
import { podTrolley, lyingPod } from '../props/cryo';
import { shellCasings } from '../props/damage';
import { anvil, deckChair, ingots, mouldCar, tongsRack, turbine, weldScreen, workBench, furnace } from '../props/foundry';
import { cableDrum, foldingBarrier, gasRack, container, hoseCoil, loadedPallet, palletStack, pallet, ropeCoil, sackPile, suitcase, trafficCone, woodenCrate, containerStack } from '../props/freight';
import { conveyor, jibCrane, platformScale } from '../props/freightCranes';
import { tripodLamp, foremanBooth } from '../props/freightDock';
import { flatTrailer, forklift, gasTrolley, handTruck, luggageBarrow, palletJack } from '../props/freightVehicles';
import { beehive, beeSwarm, birdBath, gardenSwing, gardenTeaTable, gramophone, mossStatue, picnicBlanket, roseBench, scarecrow } from '../props/garden';
import { crateStack, fruitCrate, gardenTool, looseHose, packingTable, potStack, pottedPlant, produceScales, rainBarrel, raisedBed, sackPile as soilSacks, stepLadder, sprinkler, terracottaPot, waterPump, waterTank, wateringCan, wheelbarrow, hydroRack } from '../props/gardenGrowing';
import { alienTracks, chairInResin, crateInResin, crawlerMoult, eggCluster, glowBuds, resinFloor, resinRoots, stalkerMoult, tableInResin, resinColumn } from '../props/hive';
import { cradleNest, plushSquid, softPile, teddyBear, greatNest } from '../props/hiveNests';
import { armchair, beanbag, blanketHeap, bookcase, coffeeTable, cushion as softCushion, diningTable, floorLamp, footstool, loosePillow, rug as homeRug, sideTable, sofa, tableLamp, woodChair } from '../props/home';
import { clothesHorse, ironingBoard, laundryBasket } from '../props/homeClothes';
import { bottle, breadBoard, fruitBowl, glass, kettle, plate, pot } from '../props/homeKitchen';
import { housePlant, recordPlayer, televisionSet, toyBox, vintageRadio, vinylStack } from '../props/homeRooms';
import { treeTub } from '../props/hospital';
import { confettiScatter } from '../props/garden';
import { grainDish, pigeonLoft } from '../props/loft';
import { floorHatch, floorDrain, manhole } from '../props/markingsDeck';
import { childChalk, hopscotch, rug, shuffleboard } from '../props/markingsPlay';
import { gravel, leaves, paperLitter, sawdust, stain, waterPuddle } from '../props/markingsWear';
import { anaestheticMachine, centrifuge, dentistChair, labBench, labGlassware, magazineRack, microscope, operatingTable, skeletonModel, specimenJar, vitalMonitor, waitingSeats, receptionDesk } from '../props/medicalLab';
import { bedsideCabinet, crutches, dripStand, foldingScreen, gurney, instrumentTrolley, laundryHamper, oxygenBottles, stretcher, wheelchair } from '../props/medicalWard';
import { companyChair, companyCrate, companyDesk, companyDeskBits, companyFiling, companyLamp, coatStand, deskTrays, metalDesk, officeFiling, parcelStack, teleprinter, typewriter, umbrellaStand } from '../props/office';
import { broom, dustpan, jobTag, mopAndBucket, paperRocket, polishTin, sweptHeap, vacuumCart, wetFloorSign } from '../props/patch';
import { birthdayForOne, halfBuiltFriend, lostSocksBox, almostRightRepair, sparePartsTray } from '../props/patchNook';
import { accordion, blueKnitting, eddoTrumpet, bowlingGear, crewMug, doubleBass, drumKit, guitar, jigsawPuzzle, louMenuBoard, mustardCap, parlourGame, personalBit, pimDrawing, redThermos, uprightPiano } from '../props/people';
import { flowerBed, hayBale, pumpkin, strawLitter } from '../props/plantCrops';
import { bamboo, birch, boxHedge, parlourPalm, topiary, tree, palm, appleTree } from '../props/plantTrees';
import { fern, glowShrooms, grassTuft, log, meadow, monstera, moss, mushrooms, pebbles, rock, treeFern, lawn } from '../props/plantWild';
import { advertColumn, flowerTower, kiosk, marketPavilion } from '../props/plaza';
import { type PosterName, filmStandee } from '../props/posters';
import { ropeBarrier, tableTennis, dryingCarousel } from '../props/quarters';
import { iceMachine, porterCart, skateAid, skatePair } from '../props/rink';
import { fountain, marketStall, popcornCart, barberChair, dressDummy } from '../props/shops';
import { showCard } from '../props/showdeck';
import { bicycle, bicycleRack, cafeChair, cafeTable, deliveryTrike, drinkingFountain, fingerPost, globeLamp, lanternPost, litterBin, newsStand, parasol, parkBench, pavementBoard, phoneBooth, photoBooth, planter, platformBench, postBox, pram, sortingBins } from '../props/streetFurniture';
import { brokenShell, containmentCylinder, monolithSlab, obeliskEmitter, reelTapeRecorder, sampleDrawers, sealedGreyCrate } from '../props/vault';
import { starBox, starHeap, starTable } from '../props/well';
import type { CrewName } from '../props/people';
import { bulbString, lanternString } from '../props/streetOverhead';
import { tractor } from '../props/farm';
import type { Spot } from '../stage/stage';
import { arc } from './scenes';
import type { Flat, Island } from './openFloor';

/**
 * Scenes for the middle of the floor (see `openFloor.ts`). Each says who was here and what they were doing when they
 * stopped. +Z is towards the core, and everything solid lies within `r`.
 */

const isle = (r: number, put: Island['put'], opts: Partial<Island> = {}): Island => ({ r, put, ...opts });
type Extra = (s: Spot) => void;
/** On top of something */
const on = (y: number) => ({ y, solid: false }) as const;

// ------------------------------------------------------------------ sitting down

/** Two benches back to back, a bin, and what somebody left on one of them */
export const benches = (left?: Extra, wood = 0x6b4a2c): Island =>
  isle(1.7, (s, n) => {
    s.put(parkBench(1.7, wood, n % 5), 0, 0.42).put(parkBench(1.7, wood, (n + 2) % 5), 0, -0.42, 180).put(litterBin(undefined, n % 3 === 0), 1.35, 0.1, 10);
    left?.(s);
  });

/** The same on a platform, with a lamp */
export const waitingBenches = (left?: Extra, color = 0x8a5a30): Island =>
  isle(1.9, (s) => {
    s.put(platformBench(4, color, true), 0, 0).put(globeLamp(3.4, 1), 1.55, 0);
    left?.(s);
  });

/** A tree in a round tub and four benches that look away from it */
export const roundTheTree = (height: number, season: 'green' | 'blossom' | 'gold' | 'copper', tub = 0x4a7a72, left?: Extra): Island =>
  isle(2.5, (s, n) => {
    s.put(treeTub(0.95, tub), 0, 0).put(tree(height, season, n % 5), 0, 0, n * 70, { y: 0.7, solid: false });
    for (const a of [45, 135, 225, 315]) {
      const t = (a * Math.PI) / 180;
      if ((a + n * 90) % 360 === 45) continue;
      s.put(parkBench(1.5, 0x6b4a2c, 0), Math.sin(t) * 1.75, Math.cos(t) * 1.75, a);
    }
    s.put(leaves(1.6, n, season === 'green' ? 'garden' : 'autumn'), 0.8, 1.9);
    left?.(s);
  });

/** Cafe table under a parasol. One chair is not pushed in, and that is the whole story. */
export const cafe = (chairs: number, a: number, b: number, who: CrewName, left?: Extra): Island =>
  isle(2, (s, n) => {
    s.put(cafeTable(0.36), 0, 0).put(parasol(1.25, a, b, n % 4 !== 3), 0.02, -0.02);
    s.put(cafeChair(chairs), 0.62, 0.1, -98).put(cafeChair(chairs), -0.6, -0.16, 80).put(cafeChair(chairs), 0.3, 1.1, 200);
    s.put(crewMug(who), 0.2, 0.14, 40, on(0.72)).put(plate(0.1), -0.18, 0.1, 0, on(0.72));
    s.put(louMenuBoard(n % 4, true), 1.2, -0.9, 30);
    left?.(s);
  });

/** Ruth against whoever had a minute. White has been thinking for two hundred years. */
export const chess = isle(1.5, (s) => {
  s.put(rug(2.6, 1.9, 'persian'), 0, 0).put(chessTable(), 0, 0).put(woodChair(0x5a3a24), -0.95, 0, 90).put(woodChair(0x5a3a24), 1.05, 0.2, -70);
  s.put(redThermos(true), -1.0, 0.62).put(personalBit('letter'), 1.05, 0.2, 10, on(0.47));
});

/** Cards on a crate, and the mug of whoever was winning */
export const cardsOnCrates = (who: CrewName[], left?: Extra): Island =>
  isle(1.4, (s, n) => {
    s.put(woodenCrate(0.95, 0.62, 0.7, ['Bearings', 'Not accordions', 'This way up', 'Tea, loose'][n % 4]), 0, 0, 8).put(parlourGame(n % 2 ? 'dominoes' : 'cards'), 0.05, 0, 20, on(0.625));
    s.put(stool(0x7a3a2a), -0.85, 0.2).put(stool(0x46627a), 0.8, 0.45).put(drum(0x4f6a5e), 0.35, -0.95).put(crate(0.5, 0.44, 0.4, 0x5a5f4a, 1), -0.6, -0.8, 30);
    who.forEach((w, i) => s.put(crewMug(w, i > 0), 0.34 - i * 0.62, 0.2 - i * 0.36, i * 70, on(0.625)));
    left?.(s);
  });

/** Somebody made up a bed on the luggage and slept there until it was time */
export const suitcaseBed = isle(1.5, (s) => {
  s.put(suitcase('trunk', 0x4a3424, 1), -0.55, 0, 90).put(suitcase('trunk', 0x3a4a44, 2), 0.5, 0.05, 88).put(blanketHeap(0x5a6a72, 0.9, 2), 0.45, 0.05, 20, on(0.7)).put(loosePillow(0xb0a890, 2), -0.6, 0, 80, on(0.7));
  s.put(suitcase('shell', 0x7a3a2a, 3), -1.2, 0.5, 60).put(suitcase('duffel', 0x46543a, 4), 1.1, -0.5, 20).put(slippers(0x7a4a4a), 0.1, 0.72, 15).put(personalBit('glasses'), -0.9, 0.7, 40).put(vintageRadio(), 1.2, 0.3, -30, { solid: false });
});

/** Rug, sofa, lamp: a room without the room */
export const parlour = (fabric: number, left?: Extra): Island =>
  isle(2.1, (s, n) => {
    s.put(homeRug(3.2, 2.4, n % 2 ? 'kilim' : 'persian'), 0, 0.2, 90).put(sofa(fabric, 2, 0xb0a27c, n), 0, -0.95).put(armchair(0x5f4a3a, true), -1.5, 0.45, 70);
    s.put(coffeeTable(0x5a3c22), 0, 0.2).put(floorLamp(0xb08a4a), 1.4, -0.95).put(fruitBowl(), 0.22, 0.2, 0, on(0.42)).put(crewMug('Ruth', false), -0.2, 0.3, 60, on(0.42));
    left?.(s);
  });

export const settees = (left?: Extra): Island =>
  isle(2.2, (s) => {
    s.put(rug(3.4, 3.4, 'modern', 0x26384a, 0xa9823c), 0, 0).put(curvedSettee(1.4, 150), 0, -0.1).put(sideTable(0x4a2e1a), 0, 0.1).put(tableLamp(0xb08a4a, 'brass'), 0, 0.1, 0, on(0.6));
    s.light(0, 1.1, 0.1, 0xffc27a, 1.2, 4.5);
    left?.(s);
  });

// ------------------------------------------------------------------ Patch, working

/** The deck is open, the lamp is on, he will be right back */
export const deckUp = (tag = 'LEAK. MINE.'): Island =>
  isle(1.9, (s, n) => {
    s.put(floorHatch(1.3, 1.3, 0x5a646a, 105), 0, 0).put(tripodLamp(true), 1.35, -0.7, -60).put(foldingBarrier('Patch at work'), 0, 1.35, 0).put(trafficCone(n % 4), -1.2, 0.9).put(trafficCone((n + 1) % 4), 1.25, 0.8, 40);
    s.put(sparePartsTray(), -1.15, -0.1, 80).put(hoseCoil(0.4, 0x3a3f44), -1.1, -1, 0).put(jobTag(tag), -0.72, 0.62, 20, { y: 0.02, tip: -88 }).put(crewMug('Pim', false), 0.95, 0.35, 30);
    s.light(0.2, 0.3, 0, 0xffe0b0, 0.9, 3);
  });

/** Half a floor perfectly clean */
export const mopping = isle(1.2, (s, n) => {
  s.put(mopAndBucket(n % 3), 0, 0, 30).put(wetFloorSign(n % 8), 0.9, 0.6, -20).put(wetFloorSign((n + 3) % 8), -0.9, -0.7, 150).put(waterPuddle(2.4, 1.7, n), 0.2, 0.1).put(sweptHeap(0.8, 'DUST. MINE. SORTED.'), -1.1, 0.7);
});
export const hoovering = isle(1.3, (s) => {
  s.put(vacuumCart(), 0, 0, 40).put(broom(0), 0.9, -0.5, 0, { tip: 86, y: 0.05 }).put(dustpan(), 1.0, 0.4, 30).put(looseHose(1.2, 0x33393f, 2), -0.8, 0.8);
});
/** Two of everything he tried to repair, and one he is building himself */
export const mendingDay = isle(1.6, (s) => {
  s.put(halfBuiltFriend(), 0, -0.3).put(sparePartsTray(), 0.9, 0.7, 20).put(almostRightRepair(0), -1.15, 0.5, 40).put(polishTin(1, true), 0.35, 0.9).put(tripodLamp(true), 1.3, -0.6, -70);
});
export const birthday = isle(1.4, (s) => void s.put(birthdayForOne(), 0, 0).put(confettiScatter(1.8), 0, 0.6));
export const lostThings = isle(1.5, (s) => {
  s.put(table(1.5, 0.8, 0x7a6a4a), 0, 0).put(lostSocksBox(), -0.4, 0, 6, on(0.76)).put(teddyBear(0x6a4a2c, 2), 0.35, 0.1, -20, on(0.76)).put(mustardCap(), 0.62, -0.15, 30, on(0.76)).put(personalBit('glasses'), 0.1, 0.24, 20, on(0.76));
  s.put(pavementBoard('Lost things.\nTake yours.\nThey miss you.'), 1.15, 0.35, -15).put(umbrellaStand(), -1.1, 0, 0);
});

// ------------------------------------------------------------------ travel and freight

/** A barrow of luggage and the three cases that fell off it */
export const barrow = isle(1.6, (s, n) => {
  s.put(luggageBarrow(true), 0, 0, 25).put(suitcase('leather', 0x6a3f24, n % 5), 1.0, 0.55, 50, { roll: 86, y: 0.12 }).put(suitcase('child', 0xa8842e, 2), -0.9, 0.8, 20).put(suitcase('vanity', 0x7a4a52, 1), 1.15, -0.4, 80);
  s.put(paperLitter(0.9, n, 'tickets'), 0.9, 0.9);
});
/** Still standing in line, although nobody is */
export const stillInLine = isle(2.3, (s) => {
  for (const z of [-1.2, 0, 1.2]) s.put(brassRope(3.4), 0, z);
  s.put(suitcase('leather', 0x5a3a24, 1), -1.2, -0.6, 85).put(suitcase('shell', 0x3a5a6a, 3), -0.5, -0.62, 95).put(suitcase('duffel', 0x5a4a2c, 2), 0.3, -0.55, 80).put(teddyBear(0x5e4128, 3), 0.95, -0.6, 90).put(suitcase('child', 0x8a3a30, 4), 1.4, -0.55, 60).put(suitcase('trunk', 0x46543a, 2), 0.4, 0.62, -92);
});
export const lostChild = isle(1.6, (s) => {
  s.put(fingerPost(['Wait here', 'Somebody', 'will come'], '7'), -0.6, -0.4, 10).put(stool(0xa8842e), 0.3, 0.1).put(teddyBear(0x6a4a2c, 5), 0.32, 0.1, 10, on(0.49)).put(toyBox(0x5c7588, true, 3), 0.95, -0.4, -20).put(childChalk(1, 1.5), 0.2, 1.1);
});
export const weighIn = isle(1.7, (s) => {
  s.put(platformScale(), 0, 0).put(suitcase('trunk', 0x4a3424, 3), 0, 0.1, 8, { y: 0.16 }).put(woodenCrate(0.8, 0.6, 0.6, 'Books, all of them'), 1.1, -0.2, 14).put(woodenCrate(0.6, 0.5, 0.5, ''), 1.05, -0.2, -10, { y: 0.6 }).put(pavementBoard('One case each.\nNo, Lou.'), -1.05, 0.55, 20).put(handTruck(0x8a3a28), -1.1, -0.5, 60);
});
/** A load on its way to somewhere, on a jack nobody came back to */
export const palletStop = (load: 'cartons' | 'sacks' | 'drums' | 'crates' | 'tins' | 'company'): Island =>
  isle(2.0, (s, n) => {
    s.put(loadedPallet(load, n, n % 2 === 0), -0.35, 0, 6).put(palletJack(0xb8862a), -0.35, 1.35, 186).put(pallet(1), 1.15, -0.5, 80).put(pallet(0), 1.17, -0.48, 74, { y: 0.14 }).put(ropeCoil(0.35, 0x8a7a54), 1.15, -0.5, 0, on(0.29));
    s.put(sawdust(0.9, n), 0.9, 0.7);
  });
export const drums = isle(1.6, (s, n) => {
  s.put(gasRack(5, n), 0, -0.6).put(drum(0x7a4526), -0.7, 0.25).put(drum(0x3f5a58), -0.1, 0.35).put(drum(0xa8842e), -0.4, 0.3, 0, { y: 0.9 }).put(drum(0x55585a), 0.95, 0.3, 0, { tip: 90, y: 0.3 }).put(stain('oil', 1.8, n), 0.8, 0.9);
});
export const cableDrums = isle(1.8, (s) => {
  s.put(cableDrum(0.75, 0.8, 0x2b2f33), -0.5, 0, 20).put(cableDrum(0.55, 0.6, 0x7a3a24, true), 0.95, 0.35).put(stool(0x6a6a5a), 0.8, -0.85).put(mug(0xb8b09a), 1.0, 0.35, 0, on(0.6)).put(palletStack(4, 2), 0.2, -1.2, 5);
});
/** A whole container set down in the open, doors to the core */
export const boxInTheOpen = (livery: number, doors: 'closed' | 'ajar' | 'open', left?: Extra): Island =>
  isle(3.4, (s, n) => {
    s.put(container(6, livery, doors, n), 0, 0, 0).put(woodenCrate(0.9, 0.7, 0.7, 'Next'), 2.1, 1.75, 14).put(trafficCone(1), -2.6, 1.6);
    left?.(s);
  }, { yaw: 62 });
export const forkliftStop = (color: number, number: string): Island =>
  isle(2.3, (s, n) => {
    s.put(forklift(color, number, 0.5), 0, -0.3, 12).put(loadedPallet('crates', n), 0.32, 1.42, 12, { y: 0.44 }).put(trafficCone(3), 1.5, -0.8).put(stain('oil', 1.4, 2), -0.2, -1.2);
  });
export const trailer = isle(2.6, (s) => {
  s.put(flatTrailer(3.4, 0x5f4a2a), 0, -0.5).put(sackPile(4, 0x8a7a5a, 2), 0, -0.4, 90, { y: 0.8 }).put(suitcase('trunk', 0x3a4a5a, 1), 0.05, 0.75, 85, { y: 0.8 }).put(chair(0x6a5a3a), -1.35, 0.8, 60).put(crewMug('Mags', false), -1.4, 0.8, 0, on(0.46));
}, { yaw: 40 });
export const beltToNowhere = isle(2.4, (s) => {
  s.put(conveyor(3.6, 'roller'), 0, 0, 0).put(crate(0.6, 0.5, 0.5, 0x7a5a34, 2), -0.9, 0, 6, { y: 0.78 }).put(crate(0.5, 0.4, 0.45, 0x5f6a4a, 1), 0.4, 0, -8, { y: 0.78 }).put(suitcase('leather', 0x5a2f26, 2), 1.3, 0, 90, { y: 0.78, roll: 88, solid: false }).put(stool(0x4f6a5e), -0.3, 0.95).put(foldingBarrier('Back in 5'), 1.7, 0.95, -20);
}, { yaw: 70 });

// ------------------------------------------------------------------ workshop

export const weldingSpot = isle(2, (s) => {
  s.put(weldScreen(), -0.2, -0.9).put(gasTrolley(), 1.15, -0.4, -30).put(anvil(), 0.05, 0.25, 15).put(stool(0x5a4a3a), -0.95, 0.3).put(sparePartsTray(), 0.8, 0.85, 20).put(shellCasings(1), 0.1, 0.9);
});
export const benchIsland = isle(1.8, (s) => {
  s.put(workBench(true), 0, -0.45, 180).put(workBench(false), 0, 0.5).put(stool(0x7a3a2a), 0.5, 1.4).put(crewMug('Oona'), -0.75, 0.6, 20, on(0.93)).put(sawdust(1, 2), -0.5, 1.4);
});
export const ingotStack = isle(1.6, (s, n) => {
  s.put(ingots(5, 0x8a8478), -0.55, 0, 4).put(ingots(3, 0x7a5a3a), 0.75, 0.2, -8).put(tongsRack(n), 0.1, -1.1).put(handTruck(0x5a5f62), 0.9, 1.1, 200);
});
export const mouldTrain = isle(1.9, (s) => void s.put(mouldCar(4, 2), 0, 0).put(broom(0), 0.7, 0.85, 40, { tip: 86, y: 0.05 }).put(gravel(1, 3), -0.8, 1), { yaw: 80 });
export const craneAtRest = isle(2.05, (s) => {
  s.put(jibCrane(3.8, 2.4, 0.6, 1.5), -0.7, -0.6, -20).put(woodenCrate(1.0, 0.8, 0.8, 'Do not drop again'), 0.85, -0.35, 30).put(palletStack(3, 1), 0.3, 1.1, 10).put(foldingBarrier(''), -1.1, 0.95, 30);
});
export const spareTurbine = isle(3.9, (s) => {
  s.put(turbine(6, 0x3f5a58, 3), 0, -0.2).put(stepLadder(1.8), 2.2, 2.0, 160).put(foldingBarrier('Spare. Do not feed'), -1.6, 2.4, 10).put(tripodLamp(true), -3.2, 1.7, 130);
}, { yaw: 75 });
export const teaBreak = (who: CrewName): Island =>
  isle(1.8, (s) => {
    s.put(crate(0.8, 0.5, 0.6, 0x5a5f4a, 1), 0, 0, 10).put(kettle(0x8a3a28), -0.15, 0, 40, on(0.5)).put(crewMug(who), 0.2, 0.1, 30, on(0.5)).put(crewMug('Tomas', false), 0.18, -0.16, 100, on(0.5));
    s.put(deckChair(), -1.0, 0.1, 70).put(deckChair(0x2f5a58, 0xb8ae94), 1.05, 0.15, -60).put(personalBit('lunchbox'), 0.5, 0.85, 20).put(redThermos(), -0.6, 0.85);
  });

// ------------------------------------------------------------------ hospital and sleep

export const gurneyStop = isle(1.8, (s, n) => {
  s.put(gurney(0x4a6a72, n % 2 === 0), 0, 0, 12).put(dripStand(2), 0.62, -0.6).put(instrumentTrolley(n % 3), -0.95, 0.35, 80).put(crutches(), 1.2, 0.8, 30, { tip: 82, y: 0.1 });
}, { yaw: 70 });
export const waitingRow = isle(1.9, (s, n) => {
  s.put(waitingSeats(3), 0, 0.35).put(waitingSeats(3, 0x7a6a4a), 0, -0.4, 180).put(magazineRack(), 1.35, 0, 90).put(housePlant('plastic', 0x9b5336, n), -1.2, 0, 0).put(personalBit('diary'), 0.4, 0.4, 20, on(0.46)).put(softCushion(0x5a7a8a), -0.5, 0.36, 10, on(0.46));
});
/** Chalk start line, two wheelchairs, a list of times. The doctor holds the record. */
export const wheelchairRace = isle(2.0, (s) => {
  s.put(wheelchair(0x4a2a24, 0x5a7a8a), -0.7, -0.3).put(wheelchair(0x2f3a44, 0x8a6a4a), 0.7, -0.2, 6).put(shuffleboard(4.2, 1.7), 0, 2.2, 90).put(pavementBoard('Corridor record:\nInge 14.2 s\nEddo 14.3 s'), 1.6, 0.8, -20);
});
export const laundryRound = isle(1.6, (s) => {
  s.put(laundryHamper(0x7a8a8c), -0.6, 0, 10).put(laundryHamper(0x5f7a72), 0.1, -0.35, -20).put(laundryBasket(0x8a6a44, 0xb8b2a0), 0.9, 0.3, 30).put(blanketHeap(0x8fa0a4, 0.9, 1), 0.2, 0.8).put(slippers(0x5a7a8a), -0.9, 0.9, 40);
});
export const checkUp = isle(2.0, (s) => {
  s.put(dentistChair(), 0, 0).put(foldingScreen(0x7f9a96), -1.1, -0.9, 30).put(instrumentTrolley(1), 0.95, 0.3, -70).put(vitalMonitor(true), -0.9, 0.5, 60).put(stool(0x4b747a), 0.7, -0.75).put(plushSquid(), 0, 0.12, 0, on(0.62));
});
/** The skeleton is the only one who sat through the whole first-aid course */
export const firstAidClass = isle(2.1, (s) => {
  s.put(skeletonModel(), 0, -1.1).put(podium(), 0, -1.1, 0, { solid: false }).put(blueKnitting('scarf'), 0.05, -1.05, 0, on(1.35));
  s.each(visitorChair(0x4b747a, 0), [[-0.9, 0.3, 180], [0, 0.4, 180], [0.9, 0.3, 180]]).put(visitorChair(0x4b747a, 1), -0.45, 1.3, 172).put(visitorChair(0x7a5a4a, 0), 0.5, 1.4, 200).put(stretcher(false), 1.75, -0.2, 0);
});
export const knittingCircle = isle(1.7, (s) => {
  arc(s, 1.05, 0, 288, 5, (t, i) => i !== 3 && t.put(visitorChair([0x4b747a, 0x7a5a4a, 0x5a6a4a, 0, 0x6a4a5a][i], i === 0 ? 2 : 0), 0, 0));
  s.put(laundryBasket(0x8a6a44, 0x3a5a8a, true, 3), 0, 0).put(woolBall(0x3f6a9a, 0.12), 0.45, 0.4).put(woolBall(0x35608c, 0.09), -0.5, 0.35).put(blueKnitting('progress'), 0.8, -0.6, 30, on(0.47));
});
export const coldStore = isle(1.5, (s) => {
  s.put(nitrogenDolly(), -0.4, 0, 20).put(dewarFlask(true), 0.5, 0.2).put(dewarFlask(false), 0.8, -0.5, 40).put(dewarFlask(false), 0.1, -0.8).put(oxygenBottles(3), -0.5, -0.95).put(trafficCone(1), 1.1, 0.9);
});
/** One berth on its way, still warm inside */
export const berthOnTheWay = (who: number, color = 0x5a7a86): Island =>
  isle(1.9, (s) => void s.put(podTrolley(true, who, color), 0, 0).put(visitorChair(0x4b747a, 1), 1.05, 0.5, -70).put(bedsideCabinet(0x7f9a96, true), 1.0, -0.6, -60).put(slippers(0x7a4a4a), -0.8, 0.9, 10), { yaw: 80 });
export const emptyBerth = isle(2.05, (s) => void s.put(lyingPod(5, 0x6a6a72), 0, 0).put(ropeBarrier(2.2, 'NOT EMPTY. RESTING. PATCH'), 0, 1.45).put(housePlant('fern', 0x8a5a44, 3), 1.05, -0.8), { yaw: 75 });
export const theatreOverflow = isle(1.9, (s) => {
  s.put(operatingTable(8), 0, 0, 90).put(anaestheticMachine(), -1.3, -0.4, 60).put(instrumentTrolley(2), 0.3, 1.05, 180).put(plushSquid(), 0.1, 0, 90, on(0.92)).put(foldingScreen(0x9aa8a0), 0.2, -1.2);
});

// ------------------------------------------------------------------ garden

export const beehives = isle(1.7, (s) => {
  s.put(beehive(0), -0.8, 0, 10).put(beehive(1), 0.1, -0.3, -6).put(beehive(2), 0.95, 0.1, 14).put(beeSwarm(9), 0.1, 0.4, 0, { y: 1.5 }).put(meadow(1.6, 0.6, 3), 0.1, 0.9).put(pavementBoard('Knock first'), -1.0, 1.0, 20);
});
export const harvest = (n0: number): Island =>
  isle(1.9, (s) => {
    s.put(packingTable(2.2), 0, -0.4).put(produceScales(), 0.6, -0.4, 0, on(0.86)).put(fruitCrate('tomatoes', n0), -0.55, -0.35, 4, on(0.86)).put(crateStack(4, 'apples'), -1.2, 0.6, 12).put(crateStack(3, 'carrots'), -0.45, 0.75, -6).put(fruitCrate('lettuce', 2), 0.35, 0.8, 18).put(fruitCrate('cabbages', 3), 1.05, 0.65, -20);
  });
export const strawMan = isle(1.6, (s, n) => {
  s.put(scarecrow(), 0, -0.2, 0).put(hayBale(n), -0.95, 0.4, 20).put(hayBale(n + 1), 0.95, 0.35, -40).put(strawLitter(1.8, n), 0, 0.7).put(pumpkin(0.42, undefined, 2), 0.3, 0.85);
});
export const beds = (crop: 'cabbage' | 'carrot' | 'lettuce' | 'chard'): Island =>
  isle(2.2, (s, n) => {
    s.put(raisedBed(2.4, 0.9, 0.42, crop, n), 0, -0.85).put(raisedBed(2.4, 0.9, 0.42, 'strawberry', n + 1), 0, 0.85).put(wateringCan(undefined, true), 0.9, 0.05, 40).put(gardenTool('fork'), -1.35, 0.1, 0, { roll: 8 }).put(sprinkler(), -0.4, 0);
  }, { yaw: 0 });
export const pottingDay = isle(2, (s) => {
  s.put(table(1.6, 0.8, 0x6a5232), 0, -0.2).put(potStack(6), -0.5, -0.2, 0, on(0.76)).put(pottedPlant('fern', 0.14), 0.2, -0.15, 0, on(0.76)).put(terracottaPot(0.13), 0.55, -0.1, 0, on(0.76)).put(soilSacks(4, 2), -0.9, 0.85, 10).put(wheelbarrow(undefined, 'soil', 1), 0.8, 0.95, 60).put(personalBit('shopping'), 0, 0, 20, on(0.76));
});
export const waterWorks = isle(1.7, (s) => {
  s.put(waterTank(2.4, 0.65), -0.5, -0.3).put(waterPump(), 0.75, 0.1, 20).put(rainBarrel(2), 0.6, -0.85).put(looseHose(1.8, 0x5c7a3a, 2), 0.2, 1.1).put(waterPuddle(1.6, 1.2, 4), 0.9, 0.9);
});
export const picnic = (left?: Extra): Island =>
  isle(1.4, (s, n) => {
    s.put(picnicBlanket(), 0, 0, 10).put(grassTuft(0.25, undefined, 2), 1.2, 0.6).put(flowerBed(1.6, 0.6, 'mixed', undefined, n), 0, -1.25);
    left?.(s);
  });
/** Rocks, ferns, a log and what lives on it */
export const wildCorner = (big = false): Island =>
  isle(big ? 2.4 : 1.8, (s, n) => {
    s.put(rock(big ? 1.6 : 1.1, 0.6, undefined, n), -0.6, -0.2, n * 40).put(rock(0.6, 0.5, undefined, n + 1), 0.5, 0.6, 20).put(log(1.8, 0.2, n), 0.5, -0.5, 30).put(mushrooms('brown', 7, n), 0.3, -0.1).put(fern(1.1, n), -0.2, 0.7).put(fern(0.8, n + 1), 1.2, 0.2).put(moss(1.2, undefined, n), 0.1, 0.2).put(pebbles(1.4, 18, n), -1, 0.9);
    if (big) s.put(birch(6, n), -1.2, -1.0, n * 50).put(birch(5, n + 2), 1.2, -1.1, n * 90).put(treeFern(2.2, n), 0.2, -1.6);
  });
export const clipped = (shape: 'mop' | 'robot' | 'swan' | 'ball' | 'spiral'): Island =>
  isle(1.9, (s) => {
    s.put(topiary(shape), 0, 0).put(boxHedge(2, 0.4, 1), 0, 1.25).put(boxHedge(2, 0.4, 2), 0, -1.25).put(stepLadder(1.8), 1.3, -0.1, 80).put(leaves(1, 3, 'garden'), 0.9, 0.7);
  });
export const swing = isle(1.8, (s) => void s.put(gardenSwing(), 0, 0).put(meadow(1.8, 0.35, 2), 0, -0.9).put(softCushion(0x8a4a3a), 0.4, 0, 0, on(0.5)));
/** The tram driver's other line */
export const loft = (note?: string): Island =>
  isle(2, (s) => {
    s.put(pigeonLoft(), 0, -0.2).put(grainDish(), 0.5, 1.15).put(grainDish(false), -0.5, 1.3).put(sackPile(2, 0xa08a5c), -1.35, -0.1, 80).put(stepLadder(1.3, 0x7a8a78), 1.45, 0.35, -110).put(eddoTrumpet(), -1.35, 0.55, 30, { solid: false }).put(sweptHeap(), 1.1, 1.3, 20);
    if (note) s.note(note, -0.15, 0.95, { y: 0.03 });
  });
export const birdTable = isle(1.6, (s, n) => void s.put(birdBath(), 0, 0).put(flowerBed(2, 0.7, 'mixed', undefined, n), 0, -1.0).put(flowerBed(2, 0.7, 'lavender', undefined, n), 0, 1.0).put(pebbles(1.2, 16, n), 0.9, 0));
export const teaInTheGreen = isle(1.7, (s) => {
  s.put(gardenTeaTable(), 0, 0).put(cafeChair(0xb0aa98), 0.85, 0.2, -100).put(cafeChair(0xb0aa98), -0.8, -0.25, 75).put(gramophone(), 1.1, -0.8, -40).put(sideTable(0x5a3c22, 0.5), 1.1, -0.8).put(rug(2.6, 2, 'braided', 0x5a6a4a, 0xa89a6a), 0, 0);
});
export const greenRoom = (left?: Extra): Island =>
  isle(2.0, (s, n) => {
    s.put(planter(0, 0x7a7466, 1), -1.3, -0.3).put(planter(1, 0x7a7466, 2), 0, -1.35).put(planter(2, 0x7a7466, 3), 1.35, -0.4).put(monstera(1.2, n), -1.2, -1.2).put(parlourPalm(2, n), 1.2, -1.3).put(parkBench(1.7, 0x6b4a2c, 3), 0, -0.3);
    left?.(s);
  });
export const mossyKing = isle(1.6, (s) => void s.put(mossStatue(), 0, 0).put(fern(0.9, 1), 0.9, 0.5).put(fern(0.7, 2), -0.8, 0.6).put(paperRocket(2), 0.02, 0.1, 40, { y: 2.42, tip: 20 }));
export const roseSeat = isle(1.7, (s) => void s.put(roseBench(), 0, -0.3).put(boxHedge(1.6, 0.4, 3), 0, 1.1).put(personalBit('letter'), 0.4, -0.25, 10, on(0.47)));
export const canes = isle(1.7, (s, n) => void s.put(bamboo(1.4, 4.6, n), 0, -0.3).put(rock(0.9, 0.5, undefined, 3), 0.9, 0.5).put(gravel(1.8, 4, 0x8a8678), 0, 0.5).put(lanternPost(1.6, 0x33393f), -1, 0.6, 0));

// ------------------------------------------------------------------ street

export const papers = isle(1.8, (s) => {
  s.put(newsStand(), 0, 0).put(pavementBoard('Today: nothing.\nYesterday:\nsee today.'), 1.2, 0.5, -18).put(paperLitter(1.2, 2, 'newspaper'), 0.4, 1.2).put(stool(0x46627a), -1.1, 0.1);
});
export const column = (names: PosterName[], color: number): Island => isle(1.5, (s, n) => void s.put(advertColumn(names, color), 0, 0).put(paperLitter(1, n, 'newspaper'), 1.4, 0.8).put(bicycle(n % 3, 0x3f5a50), -1.15, 0.5, 80));
export const callHome = isle(1.6, (s) => {
  s.put(phoneBooth(undefined, 1), -0.55, 0).put(postBox(), 0.6, -0.1, 10).put(litterBin(), 1.2, 0.2).put(suitcase('leather', 0x5a3a24, 2), 0.1, 0.8, 30);
  s.light(-0.55, 2.0, 0, 0xffd9a0, 1, 3.5);
});
export const smile = isle(1.8, (s) => void s.put(photoBooth(), 0, -0.3).put(stool(0x7a2f2a), 1.2, 0.4).put(paperLitter(0.7, 3, 'tickets'), 0.4, 0.8).put(filmStandee(), -1.35, 0.3, 25));
export const bikes = isle(1.8, (s) => {
  s.put(bicycleRack(5), 0, 0).put(bicycle(0, 0x7a3024), -0.8, 0.1, 90).put(bicycle(1, 0x3f5a6a), -0.2, 0.1, 90).put(bicycle(2, 0xa8842e), 0.8, 0.15, 90).put(bicycle(0, 0x4a6a4a), 1.4, 0.9, 60, { roll: 78, y: 0.12 });
});
export const flowersForSale = isle(1.9, (s) => {
  s.put(flowerTower(3), 0, -0.2).put(pavementBoard('Flowers.\nReal ones.\nSmell them.'), 1.45, 0.8, -20).put(wateringCan(0x8a5a30), -1.4, 0.7, 60).put(leaves(1, 5, 'garden'), 0.8, 1.4);
});
export const bakersTrike = isle(1.7, (s) => void s.put(deliveryTrike(), 0, 0, 20).put(crate(0.5, 0.3, 0.4, 0x8a6a3a, 0), 1.1, 0.7, 10).put(breadBoard(), 1.1, 0.7, 20, on(0.31)).put(sawdust(0.7, 1), 0.9, 0.9));
/** One hat, a few coins, everything he knows by heart */
export const busker = isle(1.5, (s) => {
  s.put(stool(0x7a3a2a), 0, -0.2).put(accordion(0x8b3328), 0, -0.2, 0, on(0.49)).put(guitar(), -0.7, -0.1, 30, { tip: -18 }).put(mustardCap(), 0.1, 0.8, 10).put(paperLitter(0.6, 4, 'tickets'), 0.1, 0.85).put(vintageRadio(), 0.85, 0.1, -30, { solid: false });
  s.hum('radio', 0.85, 0.1, 0.5);
});
export const trio = isle(2.2, (s) => {
  s.put(rug(3.6, 2.6, 'persian'), 0, 0).put(drumKit(), 0, -0.8).put(doubleBass(), -1.4, 0, 20).put(uprightPiano(), 1.35, 0.35, -65).put(stool(0x5a3a24), 0.6, 0.7).put(microphone(), 0, 0.9, 0, { solid: false }).put(crewMug('Eddo'), 1.4, 0.4, 0, on(1.3));
});
export const pingPong = isle(2.0, (s) => void s.put(tableTennis(), 0, 0).put(pavementBoard('Winner stays on.\nEddo has stayed on\nfor two hundred years.'), 1.5, 1.1, -30).put(stool(0x46627a), -1.55, 1.0), { yaw: 30 });
export const pramStop = isle(1.6, (s) => void s.put(pram(0x2c3a52, 0), 0.8, 0.3, 30).put(parkBench(1.7, 0x6b4a2c, 1), -0.4, -0.3).put(blueKnitting('progress'), -0.6, -0.3, 20, on(0.47)).put(teddyBear(0x5e4128, 1), 0.4, 0.95, 160));
export const popcorn = isle(1.7, (s, n) => void s.put(popcornCart(), 0, 0, 10).put(stool(0x8a3a30), -1.1, 0.3).put(paperLitter(1.2, n, 'tickets'), 0.5, 1).put(litterBin(undefined, true), 1.2, -0.3));
export const stall = (kind: 'fruit' | 'books' | 'cloth' | 'pots' | 'closed', a = 0x7a3428): Island => isle(1.9, (s, n) => void s.put(marketStall(kind, a, 0xa89c80, n), 0, 0).put(crateStack(3, 'empty'), 1.5, -0.4, 20).put(pavementBoard(['Two for one.\nOne for two.', 'Please haggle', 'Ask Tomas.\nThen ask again.'][n % 3]), -1.4, 0.8, 20));
export const smallFountain = isle(2.5, (s) => void s.put(fountain(false), 0, 0).hum('water', 0, 0, 0.8));
export const hairOutside = isle(1.6, (s) => void s.put(barberChair(), 0, 0, 15).put(dressDummy(), -1.05, -0.5, 30).put(table(0.8, 0.45, 0x6a4a2c), 0.95, 0, -80).put(bottle('spirit'), 0.95, 0.15, 0, on(0.76)).put(pavementBoard('Any style,\nas long as it is\nthis one'), -0.9, 0.95, 20));
export const kioskIsland = (name: string, line: string, color: number): Island => isle(2.2, (s) => void s.put(kiosk(name, line, color), 0, 0).put(stanchion(1), 1.8, 0.9).put(paperLitter(1, 1, 'tickets'), 1.2, 1.6));
export const waterStop = isle(1.7, (s, n) => void s.put(drinkingFountain(), 0, 0).put(planter(1, 0x7a7466, n % 3), -1, 0).put(planter(1, 0x7a7466, (n + 1) % 3), 1, 0).put(waterPuddle(1, 0.8, n), 0.2, 0.8));
export const recycling = isle(1.3, (s) => void s.put(sortingBins(), 0, 0).put(sortingBins(), 0, -0.5, 180).put(paperLitter(1, 6, 'office'), 0.6, 0.8).put(bottle('beer'), 0.9, 0.35).put(bottle('wine'), -0.8, 0.5, 20, { tip: 90, y: 0.05 }));
export const skaters = isle(1.6, (s) => void s.put(skateAid(), -0.4, 0, 20).put(skateAid(0x2f5a6a), 0.5, -0.4, -30).put(parkBench(1.5, 0x6b4a2c), 0.2, 0.9, 180).put(skatePair(), 0.6, 0.85, 20, on(0.47)).put(skatePair(0x4a3a34), -0.5, 1.2, 60));
export const iceRest = isle(2.2, (s) => void s.put(iceMachine(), 0, 0, 70).put(foldingBarrier('Eddo, no'), 0.6, 1.6, 10).put(waterPuddle(2, 1.4, 5), -0.8, 1.2));
export const porter = isle(1.7, (s) => void s.put(porterCart(), 0, 0, 20).put(suitcase('leather', 0x6a3f24, 2), 1.1, 0.4, 30).put(suitcase('shell', 0x4a5a6a, 1), -1.05, 0.6, 80).put(suitcase('child', 0x8a3a30, 3), 0.9, 0.95, -20));

// ------------------------------------------------------------------ home

export const washDay = isle(2.3, (s, n) => void s.put(dryingCarousel(n), 0, 0).put(laundryBasket(0x8a6a44, 0xb8b2a0, true, n), 1.7, 0.9, 20).put(slippers(0x7a4a4a), -1.5, 1.1, 60));
export const ironing = isle(1.6, (s) => void s.put(ironingBoard(0x6a7a7c), 0, 0, 10).put(clothesHorse(0x7a5a34, 2), -0.4, -0.95).put(laundryBasket(0x8a6a44, 0x7f8f98), 1.0, 0.5, 40).put(vintageRadio(), 0.9, -0.6, -20, { solid: false }).hum('radio', 0.9, -0.6, 0.4));
export const toysOut = isle(1.5, (s, n) => {
  s.put(rug(2.8, 2.2, 'modern', 0x3a5a6a, 0xa8842e), 0, 0).put(toyBox(0x5c7588, true, n), -0.8, -0.5, 25).put(teddyBear(0x6a4a2c, n), 0.3, -0.4, -10).put(paperRocket(1, 0.4), 0.7, 0.3).put(beanbag(0x8a5a3a, n), 0.9, -0.7).put(pimDrawing(n % 6, true), -0.1, 0.5, 30, { y: 0.02 }).put(pimDrawing((n + 2) % 6, true), 0.4, 0.7, -20, { y: 0.02 });
});
export const records = isle(1.6, (s) => {
  s.put(homeRug(2.6, 1.9, 'stripe'), 0, 0.1, 90).put(sideTable(0x5a3c22, 0.6), 0, -0.4).put(recordPlayer(), 0, -0.4, 0, on(0.6)).put(vinylStack(16, 1), 0.7, -0.4, 10).put(vinylStack(9, 2), 0.6, 0.35, 60).put(beanbag(0x4a6a5a, 2), -0.95, 0.4, 60).put(floorLamp(0xb06a3a), -0.75, -0.85);
  s.light(-0.75, 1.4, -0.85, 0xffb870, 1.2, 4).hum('jukebox', 0, 0, 0.3);
});
export const shelves = isle(1.5, (s, n) => void s.put(bookcase(1.2, 1.5, 0x5a3c22, 'books', n), 0, 0.17).put(bookcase(1.2, 1.5, 0x5a3c22, 'mixed', n + 1), 0, -0.17, 180).put(footstool(0x7a3a34), 0.85, 0.7, 10).put(softCushion(0x5a6a72), -0.5, 0.95).put(personalBit('diary'), 0.85, 0.7, 20, on(0.42)));
export const jigsaw = isle(1.5, (s) => void s.put(diningTable(1.5, 0.9, 0x5a4430), 0, 0).put(jigsawPuzzle(4), 0, 0, 6, on(0.755)).put(woodChair(0x5f7a72), -0.4, 0.8, 175).put(woodChair(0x5f7a72), 0.6, -0.75, 10).put(crewMug('Dray'), 0.58, 0.2, 0, on(0.755)));
export const dinner = isle(1.7, (s) => {
  s.put(diningTable(1.5, 0.9, 0x4a3020), 0, 0).put(pot(0.12, 0.16, 0x7a3428), 0.1, 0, 0, on(0.755));
  for (const [x, z, yaw] of [[-0.4, 0.8, 180], [0.4, 0.82, 172], [-0.4, -0.8, 0], [0.5, -1.0, -14]] as const) s.put(woodChair(0x6a4a2c, 'ladder'), x, z, yaw);
  for (const [x, z] of [[-0.4, 0.28], [0.4, 0.28], [-0.4, -0.28], [0.4, -0.28]] as const) s.put(plate(), x, z, 0, on(0.757)).put(glass('tumbler'), x + 0.2, z, 0, on(0.757));
});
export const telly = isle(1.9, (s) => {
  s.put(rug(2.6, 2.6, 'braided', 0x6a4a34, 0x9a8a5c), 0, 0.2).put(televisionSet(0x5c3c24, true), 0, -1.2).put(sofa(0x5a6a4a, 2, 0x8a5a3a, 2), 0, 0.95, 180).put(footstool(0x46627a), 0.3, 0.0, 10).put(bottle('beer'), 1.25, 0.8);
  s.light(0, 0.9, -0.7, 0x9ab8d0, 0.8, 3.5);
});

// ------------------------------------------------------------------ officers, company, vault

export const globe = isle(1.7, (s) => void s.put(starGlobe(40), 0, 0).put(brassRope(1.8), 0, 1.25).put(brassRope(1.8), 0, -1.25).put(starHeap(0.6, 12, 2), 0.9, 0.2));
export const shipInGlass = isle(2.1, (s) => void s.put(shipModelCase(), 0, 0).put(brassRope(3), 0, 1.35).put(brassRope(3), 0, -1.35).put(stool(0x4c1f17), 1.65, 0.6), { yaw: 20 });
export const lookout = isle(1.7, (s) => void s.put(telescope(38), 0, 0).put(observationBench(1.6), 0, -1.2).put(chartSpread(1, 0.9), 0.4, -1.2, 10, on(0.47)).put(starBox('STARS', 2), 1.15, 0, -30), { yaw: 160 });
export const charts = isle(2.0, (s) => void s.put(chartTable(), 0, 0).put(bridgeStool(), -0.6, 1.0, 180).put(bridgeStool(), 0.7, -1.0).put(chartBin(9), 1.4, 0.2).put(sextant(), 0.5, 0.1, 40, on(1.0)).put(redThermos(), -0.7, -0.3, 0, on(1.0)));
export const deskRing = isle(2.0, (s) => void s.put(consoleIsland(), 0, 0).each(bridgeStool(), [[1.45, 0.2, -90], [-1.4, -0.3, 90], [0.3, 1.5, 180]]).put(crewMug('Ilse'), 0.5, 0.7, 0, on(1.0)));
export const spareConsole = isle(1.8, (s) => void s.put(consoleSeated('hull', 'sleepers', 'patience', 4), 0, 0.2).put(officersChair(0x4c1712, 30), 0.1, 1.2, 160).put(serverRack(1, 3), -0.7, -0.85).put(serverRack(2, 5), 0.1, -0.85).put(batteryBank(5), 1.1, -0.7));
export const clockwork = isle(1.9, (s) => void s.put(orreryBase(), 0, 0).put(brassRope(2), 0, 1.5).put(brassRope(2), 0, -1.5).put(starHeap(0.7, 14, 1), 1.2, 0.5));
export const periscopeSpot = isle(2, (s) => void s.put(periscopePlatform(), 0, 0).put(officersChair(0x1f3a2c, -20), 1.4, 0.8, -140));
export const starsToFold = isle(1.7, (s) => void s.put(starTable(), 0, 0).put(bridgeStool(), -0.4, 0.9, 180).put(starBox('STARS. FOLDED', 1), 1.25, 0.1, 10).put(starHeap(1.2, 60, 3), -1.1, -0.4));
export const paperwork = isle(1.8, (s) => void s.put(metalDesk(), 0, 0).put(typewriter(), -0.2, 0, 0, on(0.75)).put(deskTrays(), 0.42, 0, 0, on(0.75)).put(chair(0x5a4a3a), -0.15, -0.75, 10).put(officeFiling(2), 1.2, -0.3, -20).put(officeFiling(0, 0x6a6a5a), 1.25, 0.35, -90).put(parcelStack(), -1.15, 0.2, 20).put(paperLitter(1.3, 2, 'office'), 0.3, 1.1));
export const telex = isle(1.4, (s) => void s.put(teleprinter(), 0, 0).put(paperLitter(1.2, 5, 'office'), 0.1, 0.8).put(stool(0x46627a), -0.7, 0.4).put(coatStand(), 0.85, -0.4));
export const prizes = isle(1.4, (s) => void s.put(sideTable(0x4a2e1a, 0.75), 0, 0).put(trophyCup(0), 0, 0, 0, on(0.75)).put(brassRope(1.6), 0, 1).put(trophyCup(1), -0.7, 0.1).put(bowlingGear('set'), 0.75, 0.1));

/** Company white is meant to be looked at in company light */
const USED = 0x8f949a;
/** Grey boxes, no labels, one chair */
export const greyBoxes = isle(1.7, (s) => {
  s.put(sealedGreyCrate(), -0.6, 0, 3, { tint: USED }).put(sealedGreyCrate(), -0.58, 0, 1, { y: 0.74, tint: USED }).put(sealedGreyCrate(), 0.75, -0.1, -2, { tint: USED }).put(companyCrate(), 0.7, -1.0, 0, { tint: USED }).put(companyChair(), 0.55, 0.95, 190).put(companyLamp(), 0.75, -0.1, 0, on(0.74));
  s.light(0.75, 1.2, 0, 0xdfe8f0, 1.1, 4);
});
/** Two chairs, a table, a tape that is still turning */
export const interview = isle(1.5, (s) => {
  s.put(table(0.9, 0.6, 0x7a7e80), 0, 0).put(reelTapeRecorder(), 1.0, -0.5, -40).put(companyChair(), -0.9, 0, 90).put(companyChair(), 0.85, 0.35, -110).put(companyDeskBits(), -0.1, 0, 90, on(0.76)).put(companyLamp(), 0.25, -0.12, 0, on(0.76));
  s.light(0, 1.6, 0, 0xe4ecf2, 1.4, 4.5);
});
export const greyOffice = isle(1.8, (s) => {
  s.put(companyDesk(), 0, 0).put(companyChair(), 0, -0.8, 4).put(companyFiling(), 1.25, -0.1, -8).put(companyFiling(), 1.25, 0.5, -90).put(companyDeskBits(), -0.3, 0, 0, on(0.76)).put(companyLamp(), 0.5, -0.1, 0, on(0.76)).put(housePlant('plastic', 0x8a8f90, 2), -1.2, -0.3);
  s.light(0.4, 1.3, 0.1, 0xdfe8f0, 1.1, 4);
});
export const labTable = isle(2.1, (s) => void s.put(labBench(2.2), 0, 0).put(microscope(), -0.6, 0.1, 0, on(0.92)).put(centrifuge(), 0.2, 0.05, 0, on(0.92)).put(specimenJar('squid'), 0.7, 0.1, 0, on(0.92)).put(labGlassware(), -0.15, 0.15, 0, on(0.92)).put(stool(0x8a8f90), 0.4, 0.95).put(sampleDrawers(), -1.0, -0.9, 30));
export const tank = (state: 'whole' | 'cracked' | 'empty'): Island => isle(2.4, (s) => void s.put(containmentCylinder(state), 0, 0, 0, { tint: USED }).put(stool(0x8a8f90), 1.9, 1.0).put(companyDeskBits(), 1.9, 1.0, 0, on(0.49)));
export const stones = isle(1.7, (s) => void s.put(monolithSlab(1.2, 2.6), -0.7, -0.3, 20).put(monolithSlab(1.0, 1.8), 0.8, 0.1, -30).put(brokenShell(1, 0.6), 0.2, 0.9, 40));
export const emitters = isle(1.6, (s) => void s.put(obeliskEmitter(3), 0, 0).put(batteryBank(4), 1.0, -0.3, -80).put(reelTapeRecorder(), -0.95, 0.2, 50));

// ------------------------------------------------------------------ what moved in

const hive = { where: 'hive' as const };
/** Shed skins that have lain about go dull */
const DRIED = 0x8c7a6c;
export const swallowed = isle(2.1, (s, n) => {
  s.put(crateInResin(1.1, 0.8, 0.8, 0x6a5a3a, n), -0.4, 0, 14).put(chairInResin(0x5a6a72, n), 0.95, 0.4, 40).put(resinFloor(3.4, 2.8, n), 0, 0).put(eggCluster(3, n, 0.3), 0.5, -0.7).put(glowBuds(1.4, 5, undefined, n), -0.9, 0.8);
}, hive);
export const oldSkin = isle(1.6, (s, n) => {
  s.put(n % 2 ? stalkerMoult(n % 3) : crawlerMoult(n % 3), 0, 0, 30, { tint: DRIED }).put(resinRoots(1.8, 6, n), -0.3, -0.4).put(alienTracks(2.6, n % 3), 0.7, 1.0, 40);
}, hive);
export const dinnerInResin = isle(1.8, (s, n) => {
  s.put(tableInResin(1.4, 0.8, 0x6a5232, n), 0, 0).put(chairInResin(0x7a4a3a, n + 1), -0.2, 0.95, 180).put(resinFloor(3, 2.4, n + 2), 0.2, 0.1).put(plate(), 0.3, 0.1, 0, on(0.8));
}, hive);
/** Only a small one, for something small */
export const littleNest = isle(1.6, (s, n) => {
  s.put(cradleNest(1.5, n + 3), 0, 0).put(softPile(0.8, n), 1.0, -0.5).put(teddyBear(0x6a4a2c, n), 0.05, 0.1, 10, on(0.32)).put(alienTracks(2, 1), -1, 0.9, 60);
  s.light(0, 1, 0, 0xc06a78, 0.6, 3);
}, hive);

export const showSet = (title: string, line: string, put: Extra, r = 2): Island =>
  isle(r, (s) => {
    put(s);
    s.put(showCard(title, line), r - 0.35, 0.9, -15);
  });

// ------------------------------------------------------------------ on the deck itself

const flat = (r: number, put: Flat['put'], where?: Flat['where']): Flat => ({ r, put, where });
/** One thing somebody lost */
const lost: Array<(s: Spot, n: number) => void> = [
  (s) => s.put(teddyBear(0x5e4128, 2), 0, 0, 0, { tip: -70, y: 0.08 }),
  (s) => s.put(slippers(0x5a7a8a), 0, 0),
  (s) => s.put(suitcase('leather', 0x6a3f24, 2), 0, 0, 0, { roll: 88, y: 0.12, solid: false }).put(paperLitter(0.8, 3, 'office'), 0.6, 0.3),
  (s, n) => s.put(paperRocket(n % 3), 0, 0, 0, { tip: 84, y: 0.05 }),
  (s) => s.put(personalBit('watch'), 0, 0).put(personalBit('letter'), 0.3, 0.2, 40),
  (s) => s.put(woolBall(0x3f6a9a, 0.09), 0, 0).cable([[0, 0.02, 0], [0.6, 0.015, 0.4], [1.1, 0.015, 0.1], [1.9, 0.015, 0.5]], 0.006),
  (s) => s.put(mustardCap(), 0, 0),
  (s, n) => s.put(crewMug((['Lou', 'Bashir', 'Oona', 'Inge', 'Mags'] as const)[n % 5], false), 0, 0, 0, { tip: 88, y: 0.045 }).put(stain('coffee', 0.8, n), 0.3, 0.1),
  (s) => s.put(bowlingGear('ball'), 0, 0),
  (s) => s.put(redThermos(false), 0, 0, 30, { tip: 88, y: 0.05 }),
  (s, n) => s.put(softCushion([0x7a4a3a, 0x46627a, 0x8a7a4a][n % 3]), 0, 0),
  (s) => s.put(personalBit('postcard'), 0, 0).put(personalBit('glasses'), 0.25, 0.15, 60),
];
export const lostThing = flat(0.6, (s, n) => lost[n % lost.length](s, n));
export const lostToo = flat(0.6, (s, n) => lost[(n + 5) % lost.length](s, n + 2));

export const litter = (style: 'office' | 'tickets' | 'newspaper'): Flat => flat(1.1, (s, n) => void s.put(paperLitter(1 + (n % 3) * 0.25, n % 4, style), 0, 0));
export const spill = (kind: 'coffee' | 'oil' | 'rust' | 'paint', size = 1.4, color?: number): Flat => flat(size / 2, (s, n) => void s.put(stain(kind, size * (0.8 + (n % 3) * 0.2), n % 3, color), 0, 0));
export const chalked = flat(0.9, (s, n) => void s.put(childChalk(n % 4, 1.7), 0, 0));
export const hops = flat(1.6, (s, n) => void s.put(hopscotch(n % 2), 0, 0));
export const drain = flat(0.7, (s, n) => void s.put(n % 2 ? floorDrain(1.4, 0.3) : floorDrain(0.5, 0.5, 'square'), 0, 0));
export const cover = (label = 'BALLAST'): Flat => flat(0.6, (s, n) => void s.put(manhole(0.8, n % 2 ? 'square' : 'round', label), 0, 0));
export const puddle = flat(1.1, (s, n) => {
  s.put(waterPuddle(1.8 + (n % 2) * 0.6, 1.3, n % 4), 0, 0);
  if (n % 3 === 0) s.put(wetFloorSign(n % 8), 1.1, 0.5, -20);
});
export const dryLeaves = (palette: 'garden' | 'autumn'): Flat => flat(1.0, (s, n) => void s.put(leaves(1.1 + (n % 3) * 0.3, n % 4, palette), 0, 0));
export const grit = (color?: number): Flat => flat(1, (s, n) => void s.put(gravel(1 + (n % 2) * 0.4, n % 4, color), 0, 0));
export const shavings = flat(0.8, (s, n) => void s.put(sawdust(0.9, n % 3), 0, 0));
export const tracksHere: Flat = flat(1.4, (s, n) => void s.put(alienTracks(2.8, n % 3), 0, 0), 'hive');
export const shedSkin: Flat = flat(0.9, (s, n) => void s.put(crawlerMoult(n % 3), 0, 0, 0, { solid: false, tint: DRIED }), 'hive');
export const buds: Flat = flat(0.9, (s, n) => void s.put(glowBuds(1.4, 5, undefined, n % 4), 0, 0), 'hive');
export const tufts = flat(0.7, (s, n) => void s.put(grassTuft(0.24, undefined, n % 4), 0, 0).put(grassTuft(0.18, undefined, (n + 1) % 4), 0.35, 0.2).put(moss(0.7, undefined, n % 3), 0.1, -0.2));
export const shroomPatch = flat(0.7, (s, n) => void s.put(n % 2 ? glowShrooms(0.3, undefined, 7, n % 3) : mushrooms('brown', 7, n % 3), 0, 0).put(moss(0.8, undefined, n % 3), 0, 0));
export const oldRug = (colors: number[]): Flat => flat(1.6, (s, n) => void s.put(rug(2.6, 1.7, (['persian', 'braided', 'stripe'] as const)[n % 3], colors[n % colors.length]), 0, 0));
export const strewnStars = flat(0.8, (s, n) => void s.put(starHeap(0.8, 9, n % 3), 0, 0));
export const confetti = flat(1, (s) => void s.put(confettiScatter(2), 0, 0));
export const straw = flat(0.9, (s, n) => void s.put(strawLitter(1.6, n % 3), 0, 0));

export const hiveFlats: Flat[] = [tracksHere, shedSkin, buds];

// ------------------------------------------------------------------ whole corners

/**
 * Several scenes round one tall thing: big enough to see from the far end of a hall, close enough together that it
 * reads as a place. Patch walks through it, the lane goes round it. `turn` in degrees shifts the ring of scenes.
 */
export const block = (centre: Island, round: Island[], opts: { gap?: number; turn?: number; lights?: 'bulbs' | 'lanterns' | 'lamps'; floor?: Extra; where?: Island['where'] } = {}): Island => {
  const gap = opts.gap ?? 0.7;
  const widest = Math.max(...round.map((i) => i.r));
  // Neighbours on the ring must not touch each other either
  const reach = Math.max(centre.r + gap + widest, (widest + 0.25) / Math.sin(Math.PI / Math.max(3, round.length)));
  const r = reach + widest;
  return isle(r, (s, n) => {
    opts.floor?.(s);
    centre.put(s.spot(0, 0, (opts.turn ?? 0) + (centre.yaw ?? 0)), n);
    round.forEach((i, k) => {
      const a = (opts.turn ?? 0) + ((k + 0.5) * 360) / round.length;
      const t = (a * Math.PI) / 180;
      i.put(s.spot(Math.sin(t) * reach, Math.cos(t) * reach, a), n * 3 + k);
    });
    if (!opts.lights) return;
    // Posts between the scenes, and light from post to post
    const h = 3.9;
    const m = round.length;
    const at = (k: number): [number, number] => {
      const a = (((opts.turn ?? 0) + (k * 360) / m) * Math.PI) / 180;
      return [Math.sin(a) * reach, Math.cos(a) * reach];
    };
    for (let k = 0; k < m; k++) {
      const [x, z] = at(k);
      const [x2, z2] = at(k + 1);
      s.put(lanternPost(h - 0.4, 0x2c3236, opts.lights === 'lamps' && k % 3 === 2 ? 0 : 1), x, z, (k * 360) / m);
      if (opts.lights === 'lamps') continue;
      const len = Math.hypot(x2 - x, z2 - z);
      const yaw = (Math.atan2(-(z2 - z), x2 - x) * 180) / Math.PI;
      s.put(opts.lights === 'bulbs' ? bulbString(len, 0.5, n % 2, false, 0.12) : lanternString(len, 0.6, n + k), (x + x2) / 2, (z + z2) / 2, yaw, { y: h, solid: false });
    }
  }, { where: opts.where, yaw: opts.lights ? 0 : undefined });
};

/** The same scenes, but kept for the hall of the core, where everybody ends up looking */
export const core = (...list: Island[]): Island[] => list.map((i) => ({ ...i, where: 'core' }));

const plain = (r: number, put: Island['put']): Island => isle(r, put);
export const boxes = (high: number, seed: number): Island => plain(3.3, (s) => void s.put(containerStack(6, high, seed), 0, 0));
export const dockOffice = plain(2.4, (s) => void s.put(foremanBooth(0, true), 0, 0).light(0, 1.9, 1.6, 0xffc080, 1.8, 6));
export const bigTree = (height: number, season: 'green' | 'blossom' | 'gold' | 'copper', tub = 0x54606a): Island =>
  plain(1.3, (s, n) => void s.put(treeTub(1.2, tub), 0, 0).put(tree(height, season, n % 5), 0, 0, n * 70, { y: 0.7, solid: false }).put(leaves(2.2, n, season === 'green' ? 'garden' : 'autumn'), 0.4, 1.2).light(0.9, 1.1, 0.9, 0xffd0a0, 1.2, 6));
export const palmHouse = plain(1.8, (s, n) => void s.put(planter(0, 0x7a7466, 0), 0, 0, 0, { scale: 1.6 }).put(palm(4.6, n), 0, 0, n * 40, { y: 0.9, solid: false }).put(monstera(1.2, n), 1.1, 0.5).put(fern(1.1, n), -1, 0.7).put(monstera(1, n + 1), -0.6, -1.1));
export const nurses = plain(2.0, (s) => {
  s.put(receptionDesk(2.4), 0, 0.75).put(receptionDesk(2.4), 0, -0.75, 180).put(officeFiling(1, 0x7d8a84), 1.3, 0, 90).put(chair(0x5f7a72), -0.3, 0, 20).put(globeLamp(3.6, 3, 0x4a6a66), -1.4, 0);
  s.light(0, 2.4, 0, 0xffe6c8, 1.8, 7);
});
export const waterTower = plain(1.2, (s) => void s.put(waterTank(3.4, 0.95), 0, 0).put(stepLadder(1.8), 0.9, 0.5, 60));
export const rackRow = plain(2.0, (s, n) => void s.put(hydroRack(n % 2 ? 'pink' : 'white', n % 4), 0, 0.1).light(0, 1.6, 1.4, n % 2 ? 0xe0a0c8 : 0xf0e6d0, 1.4, 5));
export const oldApple = plain(1.5, (s, n) => void s.put(appleTree(4.4, n % 5), 0, 0, n * 60).put(lawn(3.2, 3.2, n % 3), 0, 0).put(fruitCrate('apples', 2), 1.1, 0.6, 20));
export const field = plain(2.3, (s) => void s.put(tractor(), 0, 0, 20).put(strawLitter(2.2, 1), 0.6, 0.8));
export const hallOfPrints = (names: PosterName[], color: number): Island => plain(1.05, (s) => void s.put(advertColumn(names, color), 0, 0));
export const pavilion = (name: string, color: number): Island => plain(4.4, (s) => {
  s.put(marketPavilion(7.4, 5, name, color), 0, 0).put(marketStall('fruit', 0x7a3428, 0xa89c80, 2), -1.6, -1, 0).put(marketStall('cloth', 0x3f5a50, 0xa89c80, 3), 1.7, -1, 0).put(crateStack(3, 'pumpkins'), 0, 1.2, 20);
  s.light(0, 2.8, 0, 0xffc88a, 2, 8);
});
export const turbineHeart = plain(3.6, (s) => void s.put(turbine(5.6, 0x3f5a58, 3), 0, 0));
export const kilnStack = plain(1.8, (s) => {
  s.put(waterTank(3, 0.8, 0x4a4f4c), -0.6, 0).put(jibCrane(4.2, 2.6, 0.7, 1.4), 0.9, -0.4, 30).put(drum(0x7a4526), 0.8, 0.8).put(drum(0x55585a), 1.4, 0.5);
});
export const glowingFurnace = plain(3.9, (s) => {
  s.put(furnace(2.0, 6, true), 0, 0);
  s.light(0, 1.6, 3.2, 0xff9040, 2.4, 9).hum('fire', 0, 1, 0.8);
});
export const holoRound = plain(1.5, (s) => void s.put(holoTable(), 0, 0).light(0, 2, 0, 0x8fc8e0, 1.8, 7));
export const orrery = plain(1.3, (s) => void s.put(orreryBase(), 0, 0).light(0, 2.2, 0.6, 0xffc88a, 1.3, 5));
export const stairToNothing = plain(1.1, (s) => void s.put(spiralStair(4.2, 400), 0, 0).put(ropeBarrier(1.5, 'MIND THE LAST STEP. IT IS THE LAST STEP. PATCH'), 0, 1.1));
export const threeTanks = plain(2.0, (s) => void s.put(containmentCylinder('whole', 4.8), 0, 0, 0, { tint: USED }));
export const pillarOfTapes = plain(1.2, (s) => {
  for (const a of [0, 90, 180, 270]) s.put(serverRack(a / 90, a / 30 + 1), Math.sin((a * Math.PI) / 180) * 0.62, Math.cos((a * Math.PI) / 180) * 0.62, a);
  s.hum('server', 0, 0, 0.7);
});
export const fountainHeart = plain(2.3, (s) => void s.put(fountain(false), 0, 0).hum('water', 0, 0, 0.8));
export const greatNestHere = plain(1.9, (s, n) => {
  s.put(greatNest(3.2, n + 2), 0, 0).put(teddyBear(0x6a4a2c, 4), 0.3, 0.2, 20, on(0.45));
  s.light(0, 1.6, 0, 0xc06a78, 1.1, 5);
});
export const columnOfResin = plain(1.3, (s, n) => void s.put(resinColumn(4.6, 0.8, n), 0, 0).put(resinRoots(2, 7, n), 0, 0).put(glowBuds(1.6, 7, undefined, n), 0.6, 0.8));
