import { crate, jerrycan, mug, stool } from '../props/basics';
import { RailPath, SIZE, TRAINS, breakfastHoist, cableAt, engine, gondola, halt, lineTimetable, mountBreakfast, signalArm, signalPost, trackBridge, trackPiece, wagon } from '../props/breakfastLine';
import { warningTape, waterLeak, rubbleHeap, brokenFurniture, scorchMark, shellCasings, sparkingCables, collapsedCeiling, improvisedBarricade } from '../props/damage';
import { planter, pottedPlant, raisedBed, wateringCan } from '../props/gardenGrowing';
import { blanketHeap, armchair, beanbag, bookcase, braidedRug, bunkBed, chestOfDrawers, coffeeTable, crewBed, curtains, cushion, desk, diningTable, floorLamp, footstool, nightstand, pendantLamp, ragRug, rockingChair, roundRug, rug, sideTable, sofa, stringLights, tableLamp, wallDesk, wallShelf, wingChair, woodChair, woodenBed, deskLamp } from '../props/home';
import { bootRow, clothesHorse, clothesRail, foldedCloth, ironingBoard, laundryBasket, slippers, wardrobe, washingLine, wellingtons, workBoots } from '../props/homeClothes';
import { chilliJar, chilliLedger, cooker, extractorHood, foodBox, fridge, jarRow, kettle, kitchenUnit, longTable, mokaPot, panRail, placeSetting, plateStack, pot, spiceRack, tinStack, utensilJar } from '../props/homeKitchen';
import { bathTowel, bathroomQueue, housePlant, mirrorCabinet, pictureFrame, recordPlayer, showerStall, televisionSet, toiletCubicle, toothbrushMug, toyBox, vintageRadio, vinylStack, wallClock, washBasin, washingMachine } from '../props/homeRooms';
import { childChalk, hopscotch, runner } from '../props/markingsPlay';
import { bootPrints, brokenGlass, paperLitter, stain } from '../props/markingsWear';
import { companyCamera, coatStand, officeBlackboard, officeFiling, pigeonholes, postStation, shipBlueprint, typewriter, umbrellaStand, forgottenCamera } from '../props/office';
import { broom, floorCloth, label, longDuster, retiredMops, sweptHeap, wetFloorSign } from '../props/patch';
import { almostRightRepair, chargingNook, dutyChart, halfBuiltFriend, lostSocksBox, plasticPlantCare, sparePartsTray, tallyWall } from '../props/patchNook';
import { admiralGnome, bashirBoots, blueKnitting, bowlingGear, cardIndex, chessBoard, coatHooks, confiscatedLocker, craneItems, crewMug, doorNote, doubleBass, drumKit, eddoTrumpet, farewellBanner, guitar, heightMarks, jigsawPuzzle, labelPrinter, louMenuBoard, mustardCap, orangeGauntlets, paperRocket, paperStar, parlourGame, partyRemains, personalBit, pimCorner, pimDrawing, redThermos, uprightPiano, woolTrail } from '../props/people';
import { fern, monstera } from '../props/plantWild';
import { pinnedNotice, posterCase, noticeBoard, posterRow } from '../props/posters';
import { parlourPalm, topiary, tree } from '../props/plantTrees';
import { dryingCarousel, playRocket, ropeBarrier, tableTennis } from '../props/quarters';
import { scrapAnimal } from '../props/scrapAnimals';
import { bicycle, litterBin, parkBench, phoneBooth, pram, streetSign } from '../props/streetFurniture';
import { candelabra, jarCandle, soupTureen } from '../props/mending';
import { bulbString, bunting, lanternString } from '../props/streetOverhead';
import { lullabySpeaker } from '../props/speaker';
import { M, TINT } from '../stage/matter';
import { prop } from '../stage/model';
import type { RoomSpot, Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { STYLED } from '../walls/kit';
import { type CabinPaint, cabinWalls } from '../walls/streetCabins';
import { burrowGrowth } from '../walls/burrow';
import { resinCeiling, skyCeiling } from '../walls/ceilings';
import type { Dressing } from './dressing';
import { type RoomLook, type WallThing, type Walls, alongWalls, arc, cradle, homely, patchWasHere, upstairs, upstairsWindows } from './scenes';

/**
 * Crew quarters: the street where the First Watch lived. Patch keeps every cabin the way it was left, hoovered,
 * with a rope across the door, like a museum with one very careful attendant. North: the families. South: washing,
 * queueing, arguing. West: the workers. East: the officers, and the man nobody knew. In the middle a table that is
 * laid again every year for sixty-four people.
 */

const cabin = (id: string, col: number, row: number, over: Partial<RoomWish> = {}): RoomWish => ({ id, at: [col, row], w: 3.6, h: 2.7, depth: 4.2, roomW: 5.6, roomH: 3, ...over });

const UP = [17.4, 19, 20.6, 22.2, 23.8, 25.4, 27, 28.6];
const UP_IN = [17.4, 19, 21, 25, 27, 28.6];
const UP_SIDE = [17.6, 19.4, 21.2, 23, 24.8, 26.6];
const UPSTAIRS: RoomWish[] = [
  ...UP.map((c, i) => upstairs(`n${i}`, c, 11, i % 3 === 1 ? 2.6 : 2)),
  ...UP.map((c, i) => upstairs(`s${i}`, c, 33.4, i % 3 === 2 ? 2.6 : 2)),
  ...UP_IN.map((c, i) => upstairs(`ni${i}`, c, 15, 2, 1.4)),
  ...UP_IN.map((c, i) => upstairs(`si${i}`, c, 29, 2, 1.4)),
  ...UP_SIDE.map((r, i) => upstairs(`w${i}`, 10.4, r)),
  ...UP_SIDE.map((r, i) => upstairs(`e${i}`, 35.6, r)),
];

const ROOMS: RoomWish[] = [
  // North street, where the families lived
  cabin('oona', 17.6, 11),
  cabin('pim', 19.6, 11, { w: 4.2 }),
  cabin('kitchen', 21.9, 11, { w: 5.2, roomW: 7.6, sill: 1 }),
  cabin('inge', 24.2, 11),
  cabin('bashir', 26.2, 11, { w: 4.2 }),
  cabin('lou', 28.3, 11),
  cabin('post', 18.2, 15, { w: 3, roomW: 4, depth: 3, sill: 1 }),
  cabin('schoolbag', 27.8, 15, { w: 3, roomW: 4, depth: 3 }),
  // South street: washing, queueing, arguing
  cabin('mags', 17.6, 33.4),
  cabin('laundry', 20, 33.4, { w: 5.4, roomW: 8 }),
  cabin('washroom', 22.8, 33.4, { w: 4.6, roomW: 7.6, depth: 4.8 }),
  cabin('eddo', 25.3, 33.4),
  cabin('left', 27.2, 33.4, { w: 3, roomW: 4.6 }),
  cabin('right', 28.8, 33.4, { w: 3, roomW: 4.6 }),
  cabin('linen', 18.2, 29, { w: 2.6, roomW: 3.6, depth: 3 }),
  cabin('tins', 27.8, 29, { w: 3, roomW: 4, depth: 3, sill: 1 }),
  // West lane: the workers
  cabin('tomas', 10.4, 17.8),
  cabin('ilse', 10.4, 19.9),
  cabin('dray', 10.4, 24.1),
  cabin('games', 10.4, 26.2, { w: 4.4, roomW: 6 }),
  // East lane: the officers, and the man nobody knew
  cabin('ruth', 35.6, 17.8, { w: 4.2, roomW: 6 }),
  cabin('reading', 35.6, 20, { w: 4.2 }),
  cabin('crane', 35.6, 24.1),
  cabin('spare', 35.6, 26.2),
  // Off the muster hall
  cabin('galley', 19.2, 18, { w: 4, roomW: 5, sill: 1, depth: 4 }),
  cabin('stage', 27, 18, { w: 4, roomW: 5, depth: 4 }),
  cabin('coats', 19.2, 26, { w: 4, roomW: 5, depth: 4 }),
  cabin('store', 27, 26, { w: 3, roomW: 4.4, depth: 4 }),
  ...UPSTAIRS,
];

/** Paper and paint of the four streets */
const FAMILY: CabinPaint[] = [
  { paper: 0x8d8258, pattern: 0, dado: 0x54371f, wood: true, trim: 0xa09678, door: 0x7c5a24, cloth: 0x74352c },
  { paper: 0x7a8464, pattern: 0, dado: 0x8f8870, wood: false, trim: 0xa39b84, door: 0x6e3425, cloth: 0xa8956a },
  { paper: 0x8f6f58, pattern: 2, dado: 0x54371f, wood: true, trim: 0xa09678, door: 0x2a443e, cloth: 0x59674f },
];
const WORKERS: CabinPaint[] = [
  { paper: 0x5f7078, pattern: 1, dado: 0x4a3020, wood: true, trim: 0x9a927c, door: 0x6e3425, cloth: 0xa8956a },
  { paper: 0x6f7862, pattern: 2, dado: 0x6d6a58, wood: false, trim: 0xa29a80, door: 0x2f4154, cloth: 0x435766 },
];
const OFFICERS: CabinPaint[] = [
  { paper: 0x3f4f5e, pattern: 2, dado: 0x3f2818, wood: true, trim: 0x9a8e72, door: 0x3a2618, cloth: 0x6a2f28 },
  { paper: 0x5a4a44, pattern: 0, dado: 0x3f2818, wood: true, trim: 0x9a8e72, door: 0x24384a, cloth: 0x8a7442 },
];

/** A cabin with a rope across its door */
function open(stage: Stage, id: string, look: RoomLook, words: string, fill: (r: RoomSpot, w: Walls) => void): void {
  stage.room(id, (r) => {
    const walls = homely(r, look);
    r.put(ropeBarrier(Math.min(3.2, r.fit.openW - 0.7), words), 0, -0.32);
    fill(r, walls);
  });
}

function northStreet(stage: Stage): void {
  open(stage, 'oona', { wall: 0x6f7a72, frame: 0x7a4a22 }, 'DO NOT TIDY. SHE KNOWS WHERE EVERYTHING IS. PATCH', (r, w) => {
    r.put(crewBed(0x8a4a24, 0xa86a2c, 'slept in', 3), -2.2, -2.9);
    r.put(desk(0x6a4a2c, 1.4, 2), 0.7, -3.75);
    r.put(orangeGauntlets(), 0.35, -3.7, 20, { y: 0.76 });
    r.put(deskLamp(0xb0641e), 1.2, -3.85, -20, { y: 0.76 });
    r.put(scrapAnimal('duck'), 0.8, -3.6, 30, { y: 0.76 });
    r.put(woodChair(0x6a3f22), 0.7, -2.95, 160);
    r.put(halfBuiltFriend(), 2.15, -2.1, -90);
    r.put(workBoots(0x4a3220, true), -1.2, -1.3, 40);
    r.put(personalBit('lunchbox'), -1.35, -2.2, 10);
    r.put(ragRug(1.3, 2, 2), -0.4, -2.1, 8);
    r.put(jarNuts, 0.05, -3.9, 0, { y: 0.76 });
    w.back(wallShelf(1.8, 0x5a3c22, 'treasures', 4), 0.7, 1.75);
    w.back(shipBlueprint(false), -1.1, 1.6);
    w.left(pinnedNotice('heating', 'tape', 4), 1.4, 1.7);
    r.put(pendantLamp(0xb0641e, 0.7), 0.2, -2, 0, { y: r.h, solid: false });
  });
  open(stage, 'pim', { wall: 0x7f8f94, frame: 0x8a5a2a, lamp: 0xffcf98 }, 'THE SMALL LIGHT STAYS ON. I PROMISED. PATCH', (r, w) => {
    r.put(bunkBed(0xb08a3a, 0x4c7a86, 0xa8583a, 'made', 'slept in', 5), -1.5, -3.6);
    r.put(toyBox(0x5c7588, true, 2), 1.1, -3.6, -8);
    r.put(pimCorner('set'), 1.9, -2.2, -40);
    r.put(roundRug(2.3), 0.3, -1.9);
    r.put(beanbag(0xa8662c, 2), -0.9, -1.5, 30);
    r.put(paperRocket(0xc8b070), 0.5, -1.6, 70);
    r.put(paperRocket(0xb0c0c4), 0.95, -2.3, 200, { tip: 80 });
    r.put(sideTable(0x7a5a34, 0.5), 0.35, -3.75);
    r.put(tableLamp(0xc88a3a, 'pot', true, 0xb0a05a), 0.35, -3.75, 0, { y: 0.5 });
    for (let i = 0; i < 9; i++) w.back(pimDrawing(i), -2.3 + (i % 5) * 0.62 + (i > 4 ? 0.3 : 0), i > 4 ? 2.55 : 2.12);
    for (let i = 0; i < 4; i++) w.right(pimDrawing(i + 9), 1.2 + i * 0.6, 1.35 + (i % 2) * 0.35);
    r.put(stringLights(5.2, 0.3, 0.4, 0xffc27a, 0.1, 3), 0, -4.05, 0, { y: 2.85, solid: false });
    for (let i = 0; i < 4; i++) {
      r.put(paperRocket([0xdad2bc, 0xc88a5a, 0x9ab0b4, 0xd0b860][i]), -0.4 + i * 0.75, -2.8 + (i % 2) * 0.9, i * 80, { y: 2.2 + (i % 3) * 0.18, tip: 60, solid: false });
      r.cable([[-0.4 + i * 0.75, 3, -2.8 + (i % 2) * 0.9], [-0.4 + i * 0.75, 2.3 + (i % 3) * 0.18, -2.8 + (i % 2) * 0.9]], 0.002, M.cloth(0xa39c86));
    }
    r.put(slippers(0x9a5a3a), -1.5, -2.8, 15);
  });
  stage.room('kitchen', (r) => {
    const w = homely(r, { wall: 0x9a9070, frame: 0x54606a, floor: M.ceramic(0x7a7460, { rough: 0.4 }), power: 2.2 });
    r.put(kitchenUnit(1.8, 'sink', 0x6f8268, 0x8f8a7a, 2), -2.4, -3.85);
    r.put(cooker(0xb8b2a0, true), -1, -3.85);
    r.put(extractorHood(0x8d9594), -1, -4.0, 0, { y: 1.75 });
    r.put(kitchenUnit(1.6, 'drawers', 0x6f8268, 0x8f8a7a, 5), 0.2, -3.85);
    r.put(fridge(0xa8a48c), 1.55, -3.8);
    r.put(kitchenUnit(1.4, 'shelves', 0x6f8268, 0x8f8a7a, 7), 2.85, -3.85);
    r.put(pot(0.15, 0.2, 0x8c3a28), -1.15, -3.8, 0, { y: 0.93 });
    r.put(kettle(0x2f6660), -0.8, -3.8, 60, { y: 0.93 });
    r.put(mokaPot(), 0.1, -3.8, 20, { y: 0.93 });
    r.put(utensilJar(0xb0a07a), 0.5, -3.9, 0, { y: 0.93 });
    w.back(panRail(1.6, 3), 0.3, 1.95);
    w.back(spiceRack(0.7), -2.5, 1.7);
    w.back(jarRow(9, 4), 2.85, 1.5);
    w.back(wallClock('kitchen', 7, 25), 1.6, 2.45);
    r.put(diningTable(2.4, 0.9, 0x7a5a36), -0.2, -1.75);
    r.each(woodChair(0x5f7a72), [[-1, -2.55, 0], [0.4, -2.5, 8], [-0.9, -1.0, 180], [1.4, -1.8, -70]]);
    r.put(crewMug('Dray'), -0.8, -1.6, 30, { y: 0.755 });
    r.put(crewMug('Inge', false), 0.3, -1.9, 100, { y: 0.755 });
    r.put(personalBit('shopping'), 0.7, -1.6, 20, { y: 0.755 });
    // Lou's hatch: the counter closes the opening
    r.put(kitchenUnit(2.4, 'doors', 0x54606a, 0x6a4a2c, 3), -1.25, -0.42, 180);
    r.put(kitchenUnit(2.4, 'doors', 0x54606a, 0x6a4a2c, 4), 1.25, -0.42, 180);
    r.put(chilliJar(), 1.6, -0.35, 0, { y: 0.93 });
    r.put(chilliLedger(), 1.05, -0.32, 0, { y: 0.93 });
    r.put(plateStack(9), -1.7, -0.4, 0, { y: 0.93 });
    r.put(plateStack(6, 0x8fa0a0), -1.35, -0.45, 0, { y: 0.93 });
    r.put(louMenuBoard(1), -0.3, -0.3, 0, { y: 0.93 });
    r.each(pendantLamp(0x2f6660, 0.75), [[-1.4, -0.6, 0, r.h], [0, -0.6, 0, r.h], [1.4, -0.6, 0, r.h]], { solid: false });
    r.hum('fridge', 1.5, -3.6);
  });
  open(stage, 'inge', { wall: 0x6d7f8c, frame: 0x54371f }, 'MIND THE WOOL. PATCH', (r, w) => {
    r.put(woodenBed(0x6a4526, 0x4a6a86, 'made', 4), -2.15, -2.95);
    r.put(blanketHeap(0x3f6488, 0.7, 3), -2.1, -2, 0, { y: 0.55 });
    r.put(wingChair(0x46627a), 0.9, -2.7, -20);
    r.put(footstool(0x46627a), 0.6, -1.75, -15);
    r.put(blueKnitting('progress'), 0.85, -2.6, -20, { y: 0.52 });
    r.put(blueKnitting('ball'), 0.2, -1.5);
    r.put(floorLamp(0xc0a070), 1.9, -3.2);
    r.put(bookcase(1.6, 2.1, 0x54371f, 'books', 6), 0.3, -4.02);
    r.put(chestOfDrawers(0x6a4526, 2, 0x3f6488), 2.45, -2, -90);
    r.put(blueKnitting('scarf'), 2.4, -1.7, -90, { y: 0.92 });
    r.put(roundRug(1.9, 'meadow'), 0.4, -1.9);
    w.back(pictureFrame(0.62, 0.46, 'sea'), 1.7, 1.75);
    w.left(pinnedNotice('knitting', 'pins', -3), 1.5, 1.6);
  });
  open(stage, 'bashir', { wall: 0x6f8268, frame: 0x54371f, lamp: 0xffe0a8 }, 'WATERED. EVEN THE PLASTIC ONE. PATCH', (r, w) => {
    r.put(crewBed(0x4a6848, 0x6a8450, 'made', 6), 2.2, -2.9);
    r.put(desk(0x6a4a2c, 1.3, 0), -0.9, -3.8);
    r.put(monstera(1.7, 3), -2.3, -3.4);
    r.put(pottedPlant('palm', 0.24, 0x9a5a38, 2), 0.6, -3.7);
    r.put(pottedPlant('rubber', 0.22, 0x7a7a6a, 3), -2.3, -1.6);
    r.put(pottedPlant('snake', 0.18, 0x9a5a38, 4), -2.35, -2.4);
    r.put(housePlant('plastic', 0x9b5336, 2), 1.2, -1.2);
    r.each(pottedPlant('cactus', 0.1, 0x9a5a38, 5), [[-1.3, -3.8, 0, 0.76], [-1.0, -3.9, 40, 0.76]]);
    r.put(pottedPlant('basil', 0.1, 0xa8a48c, 5), -0.5, -3.8, 0, { y: 0.76 });
    r.put(bashirBoots(), 1.2, -2.2, 20);
    r.put(wateringCan(0x5f7f86, true), 0.2, -1.4, 60);
    r.put(admiralGnome('salute'), -1.2, -1.1, 15);
    w.back(wallShelf(2.2, 0x5a3c22, 'mixed', 8), -0.8, 1.8);
    r.each(fern(0.7, 2), [[-1.6, -3.95, 0, 1.86], [0, -3.95, 60, 1.86]]);
    r.put(braidedRug(1.7, 2.4, 3), 0, -2.2);
    w.back(pinnedNotice('vote noor', 'pins'), 1.1, 1.7);
  });
  open(stage, 'lou', { wall: 0x8c6a4c, frame: 0x6a2f24 }, 'THE JAR IS EMPTY. I ONLY DUST THE JAR. PATCH', (r, w) => {
    r.put(woodenBed(0x5a3420, 0x8c3a28, 'slept in', 7), -2.15, -2.95);
    r.put(armchair(0x7a3428, true), 0.6, -3.1, -10);
    r.put(sideTable(0x5a3420), 1.4, -3.4);
    r.put(vintageRadio(), 1.4, -3.4, -10, { y: 0.6 });
    r.put(bookcase(1.2, 1.9, 0x5a3420, 'mixed', 9), 2.4, -2.2, -90);
    r.put(rug(1.6, 2.4, 'persian'), 0.2, -2, 6);
    r.put(louMenuBoard(2, true), -1, -1.4, 14);
    r.put(tinStack('peaches', 5), 2.3, -1.2);
    w.back(panRail(1.2, 6), -0.6, 1.9);
    w.back(pinnedNotice('chilli', 'tape', 3), 0.8, 1.9);
    w.back(jarRow(6, 9), -2, 1.5);
  });
  stage.room('post', (r) => {
    homely(r, { wall: 0x7a7458, frame: 0x7a5a24 });
    r.put(pigeonholes(2), -0.4, -2.8);
    r.put(postStation(), 1.1, -1.9, -40);
    r.put(woodChair(0x5a3c22), -0.6, -1.7, 150);
    r.put(kitchenUnit(2.8, 'doors', 0x7a5a24, 0x5a3c22, 8), 0, -0.42, 180);
    r.put(chessBoard(3), 0.8, -0.35, 12, { y: 0.93 });
    r.put(pendantLamp(0x7a5a24, 0.6), 0, -0.9, 0, { y: r.h, solid: false });
  });
  open(stage, 'schoolbag', { wall: 0x9a8c5a, frame: 0x2f6660 }, 'CLASS OF ONE. PATCH', (r, w) => {
    w.back(officeBlackboard(1.9, 1.1), 0, 1.0);
    r.put(desk(0x7a5a34, 1, 1), -0.9, -1.5, 180, { scale: 0.8 });
    r.put(woodChair(0xa87a34), -0.9, -0.95, 180, { scale: 0.75 });
    r.put(pimCorner('chair'), 0.8, -1.4, 160);
    r.put(bookcase(0.9, 1.3, 0x7a5a34, 'half', 5), 1.5, -2.7);
    r.put(paperRocket(), 0.9, -2.1, 30);
    for (let i = 0; i < 3; i++) w.left(pimDrawing(i + 13), 0.8 + i * 0.6, 1.5 + (i % 2) * 0.2);
    r.put(childChalk(2, 1.2), 0.2, -1.8);
  });

  // The wall between the doors, and what stands in the street
  stage.wall(18.6, 11, 1, (w) => w.put(heightMarks(), 0.05, 0.27, 0, { solid: false }).note('light_on', 0.55, 0.28, { wall: true, y: 1.5 }).reel(forgottenCamera(), -2.2, 4.4, [0.2, 0.8]));
  stage.wall(21.2, 15, 3, (w) => {
    w.put(parkBench(1.8, 0x6b4a2c, 1), 0, 0.75);
    w.put(pram(0x2c3a52, 1), 1.8, 0.95, 70);
    w.put(pottedPlant('palm', 0.26, 0x7a7a6a, 6), -1.5, 0.6);
    w.put(noticeBoard(1.8, ['swaps', 'lost cat', 'rocket show'], 2, 'North street'), 0, 0.27, 0, { y: 1.75, solid: false });
  });
  stage.wall(24.8, 15, 3, (w) => {
    w.put(bicycle(0, 0x7a3024), 0.3, 0.5, 90);
    w.put(bicycle(1, 0x2f5a5c), 1.9, 0.55, 96, { scale: 0.72 });
    w.put(umbrellaStand(), -1.5, 0.55);
    w.put(litterBin(), 3.1, 0.6);
  });
  stage.wall(22.9, 11, 1, (w) => w.put(housePlant('ficus', 0x5c7580, 4), -0.1, 0.65).put(doorNote(2), 0, 0.28, 0, { y: 1.6, solid: false }));
  stage.wall(25.2, 11, 1, (w) => w.put(coatStand(), 0, 0.6));
  stage.wall(27.3, 11, 1, (w) => w.put(bootRow(4, 3), 0, 0.55).put(coatHooks(1, 4), 0, 0.27, 0, { y: 1.7, solid: false }));
  stage.spot(23, 12.8, 0, (s) => {
    // Inge's thread leaves her cabin and goes for a walk
    s.put(woolTrail([[4.1, 0, -5.2], [4.6, 0, -3.4], [3.2, 0, -2.6], [2.6, 0, -0.8], [4.4, 0, 0.6], [7.4, 0, 0.2], [9.8, 0, 1.6], [13.6, 0, 1.1], [18, 0, 2.6]]), 0, 0, 0, { solid: false });
    s.put(hopscotch(1), -9.4, 0.2, 86);
    s.put(childChalk(0, 1.5), -5.6, 2.8, -20).put(childChalk(1, 1.3), 1.5, 3.2, 15);
    s.put(runner(5, 1.3), 10.5, -4, -4).put(runner(5, 1.3), -11.5, -3.6, 5);
    for (const [x, seed] of [[-13, 1], [-6.4, 2], [0.4, 3], [7.2, 4], [13.8, 5]] as const) s.put(washingLine(9.4, seed, 0.62, 0.55), x, -1.25, 90 + (seed % 3) * 4 - 4, { y: 6.3, solid: false, over: true });
    s.put(paperRocket(0xc8b070), 4.6, -3.6, 130, { y: 6.36, tip: 15, solid: false, over: true });
  });
}

/** Nuts, bolts and screws in a jam jar: Oona's idea of a vase */
const jarNuts = mug(0x6d7678);

function southStreet(stage: Stage): void {
  open(stage, 'mags', { wall: 0x5f6f78, frame: 0x8a3a24 }, 'SHE SAYS THE CUP IS FOR WINNING. IT HOLDS NO TEA. PATCH', (r, w) => {
    r.put(crewBed(0x3f5058, 0x8c3a28, 'made', 8), -2.2, -2.9);
    r.put(sofa(0x4a5a52, 2, 0x8c3a28, 3), 0.8, -3.6);
    r.put(coffeeTable(0x5a3c22), 0.8, -2.4);
    r.put(bowlingGear('set'), 2.2, -1.7, -40);
    r.each(bowlingGear('trophy'), [[-0.2, -4.0, 0, 1.62], [0.3, -4.0, 20, 1.62], [0.8, -4.0, -10, 1.62], [1.3, -4.0, 0, 1.62], [1.8, -4.0, 30, 1.62]], { solid: false });
    w.back(wallShelf(2.6, 0x5a3c22, 'empty', 2), 0.8, 1.6);
    w.back(pinnedNotice('bowling', 'pins'), -1.4, 1.9);
    r.put(crewMug('Mags'), 0.6, -2.4, 40, { y: 0.42 });
    r.put(workBoots(0x3a2a1c), -1.2, -1.4, -20);
    w.left(pinnedNotice('vote rourke', 'tape', -4), 1.3, 1.7);
  });
  stage.room('laundry', (r) => {
    const w = homely(r, { wall: 0x8a9a94, frame: 0x2f6660, floor: M.ceramic(0x808a80, { rough: 0.35 }), lamp: 0xe8f0e0, power: 2.2 });
    for (let i = 0; i < 5; i++) r.put(washingMachine([0xbbb8aa, 0xa8b0a8][i % 2], i > 2 ? 'dryer' : 'washer', i === 1), -3 + i * 0.86, -3.75);
    r.put(foldedCloth(0.4, 0.3, 5, 0x9a8a6a, 0x6a3a30), -2.1, -3.7, 0, { y: 0.9 });
    r.put(personalBit('glasses'), -0.4, -3.6, 20, { y: 0.9 });
    r.put(laundryBasket(0x9a7a4a, 0x5a7a86, true, 2), 1.8, -3.5);
    r.put(laundryBasket(0x8a9294, 0x8c5a3a, false, 5), 2.7, -3.2, 30);
    r.put(ironingBoard(0x7a8f94), 0.6, -2, 80);
    r.put(clothesHorse(0x8a6a42, 4), -2.6, -1.9, 70);
    r.put(clothesRail(1.6, 8, 5), 3, -1.7, -80);
    r.put(lostSocksBox(), 1.5, -1, -15);
    w.back(label('ODD SOCKS: 1,204. WAITING FOR THEIR FRIENDS', 0.9, 2), 1.4, 1.7);
    w.back(wallClock('kitchen', 4, 10), -0.4, 2.3);
    r.put(washingLine(7.4, 6, 0.8, 0.2), 0, -2.9, 0, { y: 2.75, solid: false });
    r.put(ropeBarrier(4.6, 'FLOOR IS CLEAN. SO ARE THE SOCKS. PATCH'), 0, -0.32);
    r.hum('water', -1, -3.4, 0.7);
  });
  stage.room('washroom', (r) => {
    const w = homely(r, { wall: 0x9aa79c, frame: 0x54606a, floor: M.ceramic(0x6f7f80, { rough: 0.3 }), lamp: 0xf0f4e4, power: 2.2 });
    r.each(showerStall(0x8fa09a, 0xa88a5a, 0.35), [[-3.2, -4.2], [-2.2, -4.2]]);
    r.put(toiletCubicle(0x5f7f7a), 2.6, -4.1).put(toiletCubicle(0x5f7f7a, true), 1.5, -4.1);
    for (let i = 0; i < 3; i++) {
      r.put(washBasin(0xb8b6ac, true), -1 + i * 0.85, -4.55);
      w.back(mirrorCabinet(0.56, 0xb5b3a6, i === 1), -1 + i * 0.85, 1.35);
      r.put(toothbrushMug([0x738e86, 0xa8642c, 0x5c7580][i], 2 + i), -0.8 + i * 0.85, -4.5, i * 50, { y: 0.86 });
    }
    r.put(bathTowel(0x8c5a3a), -3.7, -2.4, 90, { y: 1.3, solid: false });
    r.put(stool(0x5f7f7a), 0.1, -2.4);
    r.put(crewMug('Tomas', false), 0.1, -2.4, 0, { y: 0.49 });
    r.put(ropeBarrier(3.6, 'NEXT: NOBODY. TAKE YOUR TIME. PATCH'), 0, -0.32);
    r.hum('drip', 0, -4);
  });
  open(stage, 'eddo', { wall: 0x7a4a44, frame: 0x3a2618 }, 'I DO NOT TOUCH THE TRUMPET. IT TOUCHED ME ONCE. PATCH', (r, w) => {
    r.put(uprightPiano(0x3f2314), 0.9, -3.75);
    r.put(stool(0x5a1f1a), 0.9, -2.9);
    r.put(crewBed(0x3a3a40, 0x6a2f28, 'made', 9), -2.2, -2.9);
    r.put(eddoTrumpet(), 0.5, -3.7, 30, { y: 1.28 });
    r.put(recordPlayer(), 2.35, -2.5, -90).put(vinylStack(24, 3), 2.4, -1.5, -80);
    r.put(guitar(), 2.2, -3.6, -30, { tip: -10 });
    r.put(rug(1.8, 2.6, 'kilim'), 0.4, -1.9, -5);
    w.back(pinnedNotice('band night', 'pins'), -1.2, 1.8);
    w.back(pinnedNotice('second trumpet', 'one pin', 5), 2.3, 2);
    w.left(pinnedNotice('timetable', 'pins'), 1.4, 1.6);
  });
  // The feud: two rooms that mirror each other to the centimetre
  open(stage, 'left', { wall: 0x7a8a6a, frame: 0x54371f }, 'BOTH CLOCKS ARE RIGHT. PATCH', (r, w) => {
    r.put(crewBed(0x5a6a4a, 0x6a8450, 'made', 11), -1.7, -2.9).put(armchair(0x5a6e4a), 0.7, -3.2, -12);
    r.put(vintageRadio(), 1.6, -3.7, -30, { y: 0.6 }).put(sideTable(0x5a3c22), 1.6, -3.7, -30);
    w.back(wallClock('pendulum', 9, 40), 0.7, 1.7);
    w.right(doorNote(0), 1.6, 1.5);
    w.right(doorNote(1), 2.1, 1.3);
  });
  open(stage, 'right', { wall: 0x8a6a6a, frame: 0x54371f }, 'BOTH CLOCKS ARE WRONG. PATCH', (r, w) => {
    r.put(crewBed(0x6a4a4a, 0x84506a, 'made', 12), 1.7, -2.9).put(armchair(0x6e4a50), -0.7, -3.2, 12);
    r.put(vintageRadio(), -1.6, -3.7, 30, { y: 0.6 }).put(sideTable(0x5a3c22), -1.6, -3.7, 30);
    w.back(wallClock('pendulum', 9, 35), -0.7, 1.7);
    w.left(doorNote(3), 1.6, 1.5);
    w.left(doorNote(4), 2.1, 1.3);
  });
  stage.wall(28, 33.4, 1, (w) => {
    for (let i = 0; i < 6; i++) w.put(doorNote(i), ((i % 2) - 0.5) * 0.24, 0.275, 0, { y: 1.95 - Math.floor(i / 2) * 0.27, solid: false });
  });
  open(stage, 'linen', { wall: 0x8a8470, frame: 0x54371f }, 'FOLDED 340 TIMES. PATCH', (r) => {
    for (const x of [-0.9, 0.75]) {
      r.put(bookcase(1.5, 2.2, 0x6a5a3a, 'empty', 2), x, -2.8);
      for (let k = 0; k < 4; k++) for (const d of [-0.4, 0, 0.4]) r.put(foldedCloth(0.34, 0.24, 4 + ((k + Math.round(d * 5)) % 3), [0x9a9484, 0x6f8894, 0xa4745a, 0x7d8a64][(k + Math.round(d * 5 + 6)) % 4]), x + d, -2.8, 0, { y: 0.14 + k * 0.5, solid: false });
    }
    r.put(laundryBasket(0x9a7a4a, 0x9a9484, true, 7), 0.5, -1.4);
  });
  stage.room('tins', (r) => {
    const w = homely(r, { wall: 0x7a705a, frame: 0x54606a });
    r.put(bookcase(1.7, 2.2, 0x5a6468, 'empty', 3), -0.95, -2.8).put(bookcase(1.7, 2.2, 0x5a6468, 'empty', 4), 0.85, -2.8);
    const kinds = ['peas', 'peaches', 'beans', 'soup', 'custard', 'fish'] as const;
    for (let i = 0; i < 12; i++) r.put(tinStack(kinds[i % 6], 3), -1.55 + (i % 6) * 0.6, -2.75, i * 30, { y: 0.14 + Math.floor(i / 6) * 1, solid: false });
    r.each(foodBox('oats'), [[-1.3, -2.7, 0, 0.66], [-1.05, -2.7, 6, 0.66], [0.6, -2.7, -4, 0.66]], { solid: false });
    r.put(kitchenUnit(2.8, 'doors', 0x54606a, 0x5a3c22, 5), 0, -0.42, 180);
    r.put(label('ONE TIN IS MISSING. IT WAS NOT ME', 0.6, 0), 0.4, -0.12, 0, { y: 1.02, solid: false });
    w.right(pinnedNotice('swaps', 'pins'), 1.4, 1.7);
  });

  // The queue for the bathroom, and the things people brought to pass the time
  stage.wall(21.3, 33.4, 1, (w) => w.put(bathroomQueue(14), 0, 0.27, 0, { y: 1.4, solid: false }).light(0, 1.6, 0.6, 0xffb060, 0.7, 2.6));
  stage.spot(22.9, 32.4, 0, (s) => {
    s.each(woodChair(0x7a5a34), [[-3.4, 0.6, 178], [-2.6, 0.62, 184]]);
    s.put(woodChair(0x5f7a72, 'ladder'), 3.4, 0.6, 172).put(footstool(0x7a3a34), 4.2, 0.7);
    s.put(personalBit('diary'), 4.2, 0.7, 20, { y: 0.44, solid: false });
    s.put(blanketHeap(0x7a5a4a, 0.6, 2), -2.6, 0.6, 0, { y: 0.46, solid: false });
  });
  stage.wall(21.6, 29, 3, (w) => {
    w.put(clothesHorse(0x7a5a34, 2), -0.9, 0.85, 12).put(laundryBasket(0x9a7a4a, 0x8a5a3a, true, 9), 0.4, 0.75, 30);
    w.put(ironingBoard(0x9a6a4a, 0x8f9f94, false), 2, 0.7, 4);
    w.put(noticeBoard(1.6, ['heating', 'shop note', 'quiet please'], 4, 'South street'), 0, 0.27, 0, { y: 1.8, solid: false });
  });
  stage.wall(25, 29, 3, (w) => {
    w.put(sideTable(0x5a3c22, 0.7), -0.6, 0.6).put(chessBoard(5), -0.6, 0.6, 20, { y: 0.7, solid: false });
    w.each(woodChair(0x5a3420), [[-1.5, 0.7, 80], [0.35, 0.72, -86]]);
    w.put(redThermos(true), 0.35, 0.72, 30, { y: 0.46, solid: false });
    w.put(housePlant('rubber', 0x9b5336, 5), 1.8, 0.6);
  });
  stage.wall(18.8, 33.4, 1, (w) => w.put(bootRow(5, 7), 0, 0.55));
  stage.wall(24.2, 33.4, 1, (w) => w.put(crate(0.5, 0.4, 0.4, 0x5a6a60), 0, 0.6).put(vinylStack(9, 5), 0, 0.6, 20, { y: 0.4 }));
  stage.spot(23, 31.2, 0, (s) => {
    s.put(runner(5, 1.3, 'stripe'), -11, 3.6, -5).put(runner(5, 1.3, 'stripe'), 9.5, 3.9, 3);
    s.put(stain('rust', 1.4, 3), 0.5, 3.4).put(stain('coffee', 0.8, 2), -8, -3.4);
    for (const [x, seed] of [[-14, 11], [-8.2, 12], [-2.4, 13], [4.4, 14], [11.6, 15]] as const) {
      // From the wall to the railway, which goes round the cargo hook here
      const from = lineZ(x) + 0.9 - 29.44;
      s.put(washingLine(6.1 - from, seed, 0.75, 0.6), x, (6.1 + from) / 2, 90 + (seed % 3) * 4 - 4, { y: 6.2, solid: false, over: true });
    }
    patchWasHere(s, 6.4, -4.6, 1);
  });
}

function westLane(stage: Stage): void {
  open(stage, 'tomas', { wall: 0x8a7a4a, frame: 0x4a3020 }, 'ITEM 1: ROPE. ITEM 2: THIS SIGN. PATCH', (r, w) => {
    r.put(crewBed(0x6a6040, 0xa8842c, 'made', 2), -2.2, -2.9);
    r.put(desk(0x5a3c22, 1.4, 1), 0.6, -3.75).put(typewriter(), 0.5, -3.75, 0, { y: 0.76 }).put(labelPrinter(), 1.05, -3.7, -20, { y: 0.76 });
    r.put(woodChair(0x5a3c22, 'ladder'), 0.6, -3, 180);
    r.put(cardIndex(), 2.3, -3.3, -60).put(officeFiling(1), 2.45, -2, -90);
    r.put(mustardCap(), 0.05, -3.8, 20, { y: 0.76 });
    w.back(wallShelf(2, 0x5a3c22, 'files', 3), 0.6, 1.7);
    ['BED (1)', 'WALL (4)', 'LAMP (1)', 'DOOR (1)'].forEach((t, i) => w.back(label(t, 0.26, 2), [-2.2, -1.1, 1.9, 2.4][i], [1.25, 1.9, 1.5, 2.2][i]));
    w.left(pinnedNotice('vote vel', 'pins'), 1.3, 1.7);
  });
  open(stage, 'ilse', { wall: 0x3a4a5c, frame: 0x6a5a3a, lamp: 0xd8dce8, power: 1.2 }, '212 STARS. I COUNT THEM. PATCH', (r, w) => {
    r.put(woodenBed(0x4a3626, 0x2f4660, 'slept in', 3), -2.15, -2.95);
    r.put(wallDesk(0x5a4430, 4), 0.9, -4.05, 0, { y: 0.6 });
    r.put(woodChair(0x4a3626), 0.9, -3.2, 170);
    r.put(paperStar('cloud', 2), 0.3, -2.2, 0, { y: r.h - 0.05, solid: false }).put(paperStar('cloud', 5), -1.4, -1.4, 0, { y: r.h - 0.05, solid: false }).put(paperStar('cloud', 7), 1.9, -1.5, 0, { y: r.h - 0.05, solid: false });
    r.put(shipBlueprint(true), 1.6, -1.8, 20);
    r.put(crewMug('Ilse'), 1.0, -1.5, 20).put(cushion(0x4a5f7a, 'button'), 0.6, -1.7, 30);
    r.put(tableLamp(0x9ab0b8, 'brass', true), 2.3, -3.6, 0, { y: 0.56 }).put(nightstand(0x4a3626), 2.3, -3.7);
    w.right(pinnedNotice('new home', 'pins'), 1.6, 1.6);
  });
  open(stage, 'dray', { wall: 0x5f6a60, frame: 0x3a3f44 }, 'ONE PIECE MISSING. STILL LOOKING. PATCH', (r, w) => {
    r.put(crewBed(0x3a444a, 0x4a5a64, 'made', 13), 2.2, -2.9);
    r.put(confiscatedLocker(true), -2, -3.8, 10);
    r.put(diningTable(1.5, 0.9, 0x5a4430), -0.2, -2.4).put(jigsawPuzzle(3), -0.2, -2.4, 6, { y: 0.755 });
    r.put(woodChair(0x3f4a50, 'ladder'), -0.2, -3.2).put(deskLamp(0x3f5a50), 0.35, -2.7, -20, { y: 0.755 });
    w.back(pinnedNotice('jigsaw', 'pins'), -0.6, 1.8);
    w.back(coatHooks(1.1, 6), 0.7, 1.7);
    r.put(personalBit('letter'), -1.6, -1.3, 30);
  });
  open(stage, 'games', { wall: 0x6a4f3a, frame: 0x54371f, power: 1.3 }, 'IT IS ONLY THE TEST CARD. I LIKE IT. PATCH', (r, w) => {
    r.put(televisionSet(0x5c3c24, true), -0.3, -3.8).hum('radio', -0.3, -3.6, 0.4);
    r.put(sofa(0x7a5a34, 3, 0x3f6488, 6), -0.3, -1.6, 180);
    r.put(beanbag(0x4a6a5a, 4), 1.7, -2, -120);
    r.put(coffeeTable(0x4a3020), -0.3, -2.7).put(parlourGame('cards'), -0.4, -2.7, 10, { y: 0.42, solid: false });
    r.put(bookcase(1.1, 1.6, 0x5a3c22, 'half', 7), 2.3, -3.95);
    r.put(floorLamp(0xb08a4a), -2.4, -3.4);
    w.back(pinnedNotice('film laundry', 'pins'), 1.2, 1.9);
    r.put(rug(2.6, 2, 'stripe'), -0.3, -2.5);
    r.light(-0.3, 1, -3.1, 0x9ac8d8, 0.9, 4);
  });
  stage.wall(10.4, 21.2, 2, (w) => {
    w.put(phoneBooth(0x5a2a20), -0.2, 0.75);
    w.put(litterBin(0x35503f, true), 1.2, 0.6);
  });
  stage.wall(10.4, 22.8, 2, (w) => {
    w.put(parkBench(1.7, 0x5a3c22, 2), 0, 0.72).put(parlourGame('dominoes'), 0.3, 0.75, 8, { y: 0.47, solid: false });
    w.put(posterCase('film horse', true, false), 0, 0.27, 0, { y: 1.75, solid: false });
  });
  stage.wall(14.4, 18.6, 3, (w) => {
    w.put(bootRow(6, 2), 0.4, 0.55).put(coatHooks(1.4, 2), 0.4, 0.27, 0, { y: 1.7, solid: false });
    w.put(housePlant('ficus', 0x5c7580, 6), -1.4, 0.65);
  });
  stage.wall(14.4, 25.6, 3, (w) => {
    w.put(crate(0.9, 0.7, 0.7, 0x5a6a60), -0.8, 0.7).put(crate(0.6, 0.5, 0.5, 0x8a5a2a, 1), -0.7, 0.7, 14, { y: 0.7 }).put(personalBit('lunchbox'), 0.2, 0.75, 30);
    w.put(posterRow('band night', 3, true), 1.4, 0.27, 0, { y: 1.8, solid: false });
  });
  stage.spot(12.2, 22, 0, (s) => {
    s.put(bootPrints(3.4, 'mud', 2), -1.4, -6.5, 5).put(bootPrints(3.4, 'mud', 3), 1.2, 6.8, 184);
    for (const [z, seed] of [[-9, 1], [-3.2, 4], [3.6, 2], [9.4, 6]] as const) s.put(lanternString(13, 0.9, seed), 0, z, (seed % 3) * 6 - 6, { y: 7.7, solid: false, over: true });
  });
}

function eastLane(stage: Stage): void {
  open(stage, 'ruth', { wall: 0x4a3a34, frame: 0x3a2618 }, 'HER MOVE. SHE HAS HAD 200 YEARS. PATCH', (r, w) => {
    r.put(woodenBed(0x3a2618, 0x6a2f28, 'made', 6), -2.3, -2.95);
    r.put(desk(0x3a2618, 1.6, 0), 0.9, -3.75).put(redThermos(), 0.4, -3.75, 0, { y: 0.76 }).put(tableLamp(0x6a7a5a, 'brass'), 1.5, -3.8, 0, { y: 0.76 });
    r.put(wingChair(0x5a2a22, true), 0.9, -2.9, 170);
    r.put(sideTable(0x3a2618, 0.62), 2.1, -2).put(chessBoard(1), 2.1, -2, 15, { y: 0.62, solid: false });
    r.put(woodChair(0x3a2618), 2.1, -1.2, 180);
    r.put(rug(2.2, 3, 'persian'), 0.2, -2.1);
    w.back(pictureFrame(0.7, 0.48, 'group'), -0.9, 1.8);
    w.back(pictureFrame(0.62, 0.46, 'ship'), 0.9, 1.85);
    r.put(bookcase(1, 2.1, 0x3a2618, 'books', 8), 2.55, -3.4, -90);
  });
  open(stage, 'reading', { wall: 0x4f5a48, frame: 0x3a2618 }, 'PLEASE READ QUIETLY. I DO. PATCH', (r, w) => {
    for (const x of [-1.9, 0, 1.9]) r.put(bookcase(1.8, 2.5, 0x3f2818, 'books', 10 + Math.round(x)), x, -4.02);
    r.put(armchair(0x5a3a24, false, true), -1.2, -2.4, 30).put(armchair(0x5a3a24, true, true), 1.2, -2.3, -35);
    r.put(floorLamp(0x7a8a5a), 0, -3.1).put(coffeeTable(0x3f2818), 0, -1.9);
    r.put(crewMug('Bashir', false), 0.2, -1.9, 70, { y: 0.42 }).put(personalBit('glasses'), -0.2, -1.85, 10, { y: 0.42, solid: false });
    r.put(roundRug(2.6, 'persian'), 0, -2.1);
    w.left(pinnedNotice('quiet please', 'pins'), 1.4, 1.7);
  });
  // Bed made, never slept in; eleven identical suits; a light that is a little too white
  open(stage, 'crane', { wall: 0x8a8e8e, frame: 0x6a7072, floor: M.gloss(0x5f6668, { rough: 0.3 }), lamp: 0xdfe8f0, power: 1.7 }, 'NOTHING TO DUST. PATCH', (r, w) => {
    r.put(crewBed(0x8a9092, 0x7a8082, 'made', 1), -2.2, -2.9);
    r.put(wardrobe(0x74787a, 'open', 3), 0.2, -3.9).put(craneItems('suits'), 1.7, -3.9);
    r.put(craneItems('briefcase'), -1.2, -1.7);
    r.put(woodChair(0x70767a, 'ladder'), 1.8, -2.1, -90);
    w.back(companyCamera(), 2.4, 2.6);
  });
  open(stage, 'spare', { wall: 0x7a7a6a, frame: 0x54371f, power: 1.1 }, 'FOR VISITORS. PATCH', (r, w) => {
    r.put(crewBed(0x6a6a5a, 0x8a846a, 'bare', 2), -2.2, -2.9);
    r.each(crate(0.8, 0.6, 0.6, 0x6a5a3a), [[1.2, -3.7, 6], [2.1, -3.6, -4], [1.6, -3.65, 12, 0.6]]);
    r.put(plasticPlantCare(), 0.9, -1.9, -20);
    r.put(clothesRail(1.4, 3, 9), -0.3, -3.8);
    w.back(pinnedNotice('earth', 'pins'), 0.6, 2);
    w.right(tallyWall(1.8, 1.2), 1.9, 1.0);
  });
  stage.wall(35.6, 21.4, 2, (w) => {
    w.put(armchair(0x5a3a24, false, true), -0.8, 0.8, 14).put(sideTable(0x3a2618), 0.1, 0.65).put(tableLamp(0x7a5a3a, 'brass'), 0.1, 0.65, 0, { y: 0.6, solid: false });
    w.put(armchair(0x5a3a24, false, true), 1, 0.8, -14);
  });
  stage.wall(35.6, 22.9, 2, (w) => {
    w.put(bookcase(1.6, 1.4, 0x3a2618, 'mixed', 3), 0, 0.45).put(pictureFrame(0.62, 0.46, 'sea'), 0, 0.27, 0, { y: 2.2, solid: false });
    w.put(pottedPlant('palm', 0.28, 0x54606a, 9), 1.4, 0.6);
  });
  stage.wall(31.6, 18.6, 3, (w) => {
    w.put(planter(1.6, 0.5, 0.5, 0x3f4f5e, 'mixed', 3), 0, 0.6);
    w.put(posterCase('choir', true, false), 0, 0.27, 0, { y: 1.8, solid: false });
  });
  stage.wall(31.6, 25.6, 3, (w) => {
    w.put(umbrellaStand(), -1.1, 0.6).put(parkBench(1.6, 0x3f2818, 0), 0.4, 0.72);
    w.put(pinnedNotice('company sleep', 'pins'), 0.4, 0.27, 0, { y: 1.7, solid: false });
  });
  stage.spot(33.8, 22, 0, (s) => {
    s.put(runner(6, 1.5), 4.4, -9, 90).put(runner(6, 1.5), 4.4, 9, 90);
    for (const [z, seed] of [[-9.4, 3], [-3.4, 1], [3.2, 5], [9, 2]] as const) s.put(lanternString(13, 0.8, seed + 7), 0, z, (seed % 3) * 6 - 6, { y: 7.8, solid: false, over: true });
  });
}

/** One very long table, laid for sixty-four. Patch does it every year. */
function musterHall(stage: Stage): void {
  stage.spot(23, 22, 0, (s) => {
    const R = 12.2;
    const step = (2 * Math.atan(1.5 / (R + 0.6)) * 180) / Math.PI;
    for (const [half, mid] of [[0, -90], [1, 90]]) {
      arc(s, R, mid - step * 1.5, mid + step * 1.5, 4, (t, i) => {
        t.put(longTable(half * 4 + i, i === 0 ? 1 : i === 3 ? -1 : 0), 0, 0, 0, { y: i % 2 ? 0.004 : 0 });
        for (let k = 0; k < 4; k++) {
          const x = -1.125 + k * 0.75;
          const wood = [0x6a4526, 0x5a3420, 0x7a5a34, 0x5f7a72][(k + i * 3 + half) % 4];
          const out = half === 1 && i === 2 && k === 1 ? 0.5 : 0;
          t.put(woodChair(wood, (k + i) % 3 ? 'spindle' : 'ladder'), x, 0.86 + out, 180 + ((k * 7 + i * 5) % 9) - 4 - out * 60);
          t.put(woodChair(wood, (k + i) % 3 ? 'ladder' : 'spindle'), x, -0.86, ((k * 5 + i * 3) % 9) - 4);
        }
      });
    }
    // Supper: lit, and somebody there to watch it
    if (stage.mended) for (const [half, mid] of [[0, -90], [1, 90]]) arc(s, R, mid - step * 1.5, mid + step * 1.5, 4, (t, i) => {
      const y = 0.745;
      t.put(candelabra(), -0.75, 0, 0, { y, solid: false }).put(candelabra(), 0.75, 0, 12, { y, solid: false });
      for (const x of [-1.32, -0.38, 0.38, 1.32]) t.put(jarCandle(), x, 0.06 * (x > 0 ? 1 : -1), 0, { y, solid: false });
      if ((i + half) % 2) t.put(soupTureen(), 0, 0, half * 180, { y, solid: false });
      t.light(-0.75, 1.5, 0, 0xffb45c, 2.6, 5).light(0.75, 1.5, 0, 0xffa850, 2.6, 5);
    });
    // Place number sixty-five: a crate, a cushion, a plate. He put it at the end, where it does not bother anybody.
    arc(s, R, 90 + step * 2.55, 0, 1, (t) => {
      t.put(crate(0.7, 0.72, 0.6, 0x8a6a2a, 2), 0, 0).put(placeSetting('Patch', 0xc49a2c, 4), 0, 0.02, 0, { y: 0.725, solid: false });
      t.put(crate(0.42, 0.4, 0.42, 0x5a6a60), 0, 0.8, 8).put(cushion(0xb8902c, 'button'), 0, 0.8, 8, { y: 0.4, solid: false });
    });
    s.put(roundRug(5.4, 'persian'), 0, 0);
    // Bulbs from the walls to a ring over the core
    for (let i = 0; i < 10; i++) {
      const a = (i * 36 + 18) * (Math.PI / 180);
      s.put(bulbString(13.4, 0.9, 0, false, stage.mended ? 0 : 0.1), Math.cos(a) * 11.6, Math.sin(a) * 11.6, -i * 36 - 18, { y: 8.2, solid: false, over: true });
    }
    for (const [x, z, seed] of [[-8, -9.5, 1], [8, -9.5, 2], [-8, 9.5, 3], [8, 9.5, 4]] as const) s.put(bunting(12, 1, seed), x, z, x * z > 0 ? 40 : -40, { y: 7.4, solid: false, over: true });
    s.put(farewellBanner(9), -17.6, 0, 90, { y: 8.7, solid: false, over: true });
    s.put(farewellBanner(9), 17.6, 0, -90, { y: 8.7, solid: false, over: true });
    s.put(sweptHeap(0.7, 'CONFETTI. KEEPING IT.'), -10.4, 10.6, 30).put(broom(1), -10.9, 11.2, 40, { tip: 0 });
  });
  stage.room('galley', (r) => {
    const w = homely(r, { wall: 0x8a9a90, frame: 0x54606a, floor: M.ceramic(0x6f7a70, { rough: 0.35 }), power: 2 });
    r.put(cooker(0x3f4a50, true), -1.3, -3.65).put(cooker(0x3f4a50), -0.4, -3.65).put(extractorHood(0x8d9594), -0.85, -3.8, 0, { y: 1.8 });
    r.put(kitchenUnit(1.8, 'shelves', 0x54606a, 0x8d9594, 6), 1.2, -3.65);
    r.each(pot(0.24, 0.32, 0x9a9e9c), [[-1.3, -3.6, 0, 0.93], [-0.5, -3.6, 0, 0.93], [0.9, -3.6, 0, 0.93]]);
    r.each(plateStack(16), [[-1.6, -0.45, 0, 0.93], [-1.25, -0.5, 0, 0.93], [-0.9, -0.4, 0, 0.93], [-0.55, -0.5, 0, 0.93]]);
    r.put(kitchenUnit(1.9, 'doors', 0x54606a, 0x8d9594, 1), -0.95, -0.42, 180).put(kitchenUnit(1.9, 'doors', 0x54606a, 0x8d9594, 2), 0.95, -0.42, 180);
    r.put(louMenuBoard(0), 1, -0.3, -8, { y: 0.93 });
    w.back(panRail(2.4, 8), 0, 2.2);
    r.each(pendantLamp(0x7a2f28, 0.7), [[-1, -0.6, 0, r.h], [1, -0.6, 0, r.h]], { solid: false });
  });
  stage.room('stage', (r) => {
    const w = homely(r, { wall: 0x5a2a26, frame: 0x8a6a2a, power: 1.6 });
    r.put(drumKit(), 0, -2.9).put(doubleBass(), -1.8, -2.6, 20).put(eddoTrumpet(), 1.3, -1.6, -30, { y: 0.46 }).put(woodChair(0x3a2618), 1.3, -1.7, -20);
    r.put(guitar(0x7a4a24), 1.95, -2.9, -20, { tip: -9 });
    r.put(curtains(4.4, 2.8, 0x6a2a26, 0.85, 4), 0, -0.5, 0, { y: 2.9, solid: false });
    w.back(pinnedNotice('last dance', 'pins'), 0, 1.7);
    r.put(ropeBarrier(3, 'BAND BACK IN 128 YEARS. PATCH'), 0, -0.25);
  });
  open(stage, 'coats', { wall: 0x5f6a60, frame: 0x54371f }, '64 COATS. ALL BRUSHED. PATCH', (r, w) => {
    for (const y of [1.75, 2.6]) for (const x of [-1.6, 0, 1.6]) w.back(coatHooks(1.5, Math.round(x + y * 4)), x, y);
    w.left(coatHooks(1.5, 21), 2, 1.75);
    w.right(coatHooks(1.5, 22), 2, 1.75);
    r.put(bootRow(8, 11), -1, -3.6).put(bootRow(6, 12), 1.3, -3.6).put(wellingtons(0x9a7a2a, false, 0.6), 0.3, -2.8, 14);
    r.put(clothesRail(1.8, 11, 13, 'coat'), 0.6, -2, 12);
  });
  // Where Patch lives
  stage.room('store', (r) => {
    const w = homely(r, { wall: 0x6a6a58, frame: 0x8a6a1e, power: 1.1 });
    r.put(chargingNook(), -0.7, -3.98).put(retiredMops(6), 1.4, -3.6);
    r.put(dutyChart(), -2.18, -2.2, 90, { y: 1.5, solid: false });
    r.put(scrapAnimal('penguin'), 1.75, -2.1, -50, { y: 0.6 }).put(crate(0.6, 0.6, 0.5, 0x8a6a2a), 1.75, -2.1, -90);
    w.right(almostRightRepair(0), 1.2, 0.3);
    r.put(longDuster(4), 0.6, -3.7, 30, { tip: -6 });
    r.put(label('MY ROOM. PLEASE COME IN', 0.7, 2), 0, 0.33, 0, { y: 2.42, solid: false });
  });
  stage.wall(17.6, 23.9, 1, (w) => w.note('dusting_rota', 0, 0.28, { wall: true, y: 1.6 }));
  stage.wall(17.6, 20.1, 1, (w) => w.put(pimDrawing(0), 0.3, 0.27, 0, { y: 1.9, solid: false }).note('patch_portrait', 0, 0.28, { wall: true, y: 1.45 }));
}

function lobbies(stage: Stage): void {
  const bed = (col: number, row: number, cb: (s: ReturnType<Stage['spot']>) => void) => stage.spot(col, row, 0, cb);
  // Where the families meet the workers: a tree older than most of the crew
  bed(12.8, 13.4, (s) => {
    s.put(tree(6.6, 'gold', 4), 0, 0);
    s.put(treeTub(), 0, 0);
    arc(s, 2.35, 45, 315, 4, (t) => t.put(parkBench(1.7, 0x6b4a2c, 3), 0, 0, 180));
    s.put(streetSign('slow', 4), 4.2, -3.6, 40);
    s.put(cushion(0xa8583a, 'stripe'), 1.6, 1.9, 20, { y: 0.48, solid: false });
  });
  bed(33.2, 13.4, (s) => {
    s.put(playRocket(), 0, 0, 150);
    s.put(pimCorner('rocket'), 2.6, 2.4, 40).put(childChalk(3, 1.6), -2.6, 2.6, 30).put(childChalk(1, 1.4), 2.2, -3.1, -40);
    s.put(footstool(0x7a3a34), -2.4, -1.6, 10);
  });
  bed(12.8, 30.6, (s) => {
    s.put(dryingCarousel(1), 0, 0, 12);
    s.put(laundryBasket(0x9a7a4a, 0x6f8894, true, 3), 1.2, 1.5, 20).put(laundryBasket(0x8a9294, 0xa4745a, false, 4), -1.5, 0.9, 70);
    s.put(waterLeak(), 1.5, -1.6, 0, { solid: false });
  });
  bed(33.2, 30.6, (s) => {
    s.put(roundRug(4.4, 'kilim'), 0, 0);
    s.put(sofa(0x5a3a34, 3, 0x3f6488, 2), 0, 1.6, 180).put(armchair(0x4a5f5a), -1.9, -0.5, 80).put(rockingChair(0x5a3420, 0x8c3a28), 1.9, -0.6, -70);
    s.put(coffeeTable(0x5a3c22, 1.2, 0.6), 0, 0).put(jigsawPuzzle(6), 0, 0, 12, { y: 0.42, solid: false });
    s.put(floorLamp(0xc88a4a), 1.7, 1.5).put(vintageRadio(), -1.7, 1.6, 150, { y: 0.6 }).put(sideTable(0x5a3c22), -1.7, 1.6);
    s.hum('radio', -1.7, 1.6, 0.5);
  });
}

/** Tub of the lobby tree, 1.6 m across */
const treeTub = () => planter(1.9, 1.9, 0.55, 0x54606a, 'none', 2);

// ------------------------------------------------------------------ the breakfast railway

/** Height of the rails over the deck: level with the sills upstairs */
const RAIL_Y = 5.2;
/** Its circle in the muster hall */
const HALL_R = 15.5;
/**
 * Round the block, a little off the inner wall, west along the north street and back along the south one, where it
 * makes way for the cargo hook. From the east lane it turns into the muster hall, goes once round it and out again.
 */
const LINE = new RailPath([
  [19, -24.6], [0, -25.2], [-19, -24.6], [-29.6, -15.5], [-30.2, 0], [-29.6, 15.5], [-19, 24.7], [-11, 25.2], [-4.6, 28.4], [4.6, 28.4], [11, 25.2], [19, 24.7], [29.6, 15.5], [30.1, 3],
  [15.7, 3],
  ...Array.from({ length: 19 }, (_, i): [number, number] => { const a = ((18 + i * 18) * Math.PI) / 180; return [Math.cos(a) * HALL_R, Math.sin(a) * HALL_R]; }),
  [15.7, -3], [30.1, -3], [29.6, -15.5],
], 1.2);
/** Where it runs in the south street, `x` metres from the middle */
const lineZ = (x: number): number => LINE.at(LINE.near(x, 26))[1];

/** Three trains, one behind the other, a third of the way round apart. They hurry when there is trouble */
function breakfastRailway(stage: Stage): void {
  const mid = stage.spot(23, 22, 0);
  const up = 9.3 - RAIL_Y;
  const rails = { abs: RAIL_Y, solid: false, over: false };
  const n = Math.round(LINE.length / 14);
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * LINE.length, ((i + 1) / n) * LINE.length];
    const at = LINE.at((a + b) / 2);
    mid.put(trackPiece(LINE, a, b, at, up), at[0], at[1], 0, rails);
  }
  // The salvage drones wait for nobody, and neither do the trains
  for (let s = 0; s < LINE.length; s += 1) { const [x, z] = LINE.at(s); stage.keepOut.push({ x, z, r: 0.6, y0: RAIL_Y - 0.3, y1: RAIL_Y + 1.2 }); }
  // Four bridges where the streets cross
  for (const [x, z] of [[-25, -20.6], [-25, 20.6], [25, 20.6], [25, -20.6]]) {
    const s = LINE.near(x, z);
    const at = LINE.at(s);
    mid.put(trackBridge(LINE, s - 6.4, s + 6.4, at), at[0], at[1], 0, rails);
  }

  // Halts at the upstairs windows
  const stop = (k: number, col: number, row: number, dc: number, dr: number): void => {
    stage.wall(col, row, 3, (w) => {
      const p = w.world(0, 0, 0);
      const s = LINE.near(p.x, p.z);
      const [x, z] = LINE.at(s);
      w.put(halt(k, Math.hypot(x - p.x, z - p.z)), dc, dr, 0, { abs: RAIL_Y, solid: false, over: true });
    });
  };
  stop(3, 19, 15, 0, 0); stop(2, 21, 15, 0, 0); stop(1, 25, 15, 0, 0); stop(4, 27, 15, 0, 0);
  stop(5, 18.4, 29, 0, 0); stop(6, 27.6, 29, 0, 0);
  stop(7, 31.7, 25.4, 0, 0);
  stop(0, 18.5, 17.5, -1.1, 0);

  arc(mid, 19.2, -90, -90, 1, (s) => {
    s.put(mountBreakfast(HALL_R, 19.2), 0, 0, 0, rails);
    s.actor(gondola(), 0, 0, 0, (g, t, _dt, view) => {
      // Up, a rest at the hut, down again. In an alarm it stays where the soup is
      const u = view.alert ? 1 : Math.min(1, Math.max(0, 0.5 - 0.72 * Math.cos(t * 0.13)));
      g.position.set(...cableAt(u * u * (3 - 2 * u)));
      g.rotation.x = Math.sin(t * 1.7) * 0.05;
    }, rails);
  });

  // Where breakfast went up, and when
  stage.wall(18.5, 17.5, 3, (w) => w.put(breakfastHoist(2.9), 0.5, 0, 0, { abs: RAIL_Y, solid: false, over: true }));
  stage.wall(20.72, 16.4, 1, (w) => w.put(lineTimetable(), 0, 0.28, 0, { y: 1.35, solid: false }).note('quarters_railway', 0.05, 0.29, { wall: true, y: 1.1 }));

  // Breakfast comes over the start of the map just as whoever is on shift has arrived there
  let run = LINE.near(-HALL_R, 0) - 26;
  // Signals before the hall and behind it: the arm goes up when something is coming
  for (const [x, z] of [[23.4, 3], [21, -3], [-30, -8], [-16, 24.8]]) {
    const s = LINE.near(x, z);
    const [px, pz] = LINE.beside(s, 0.72);
    const [dx, dz] = LINE.way(s);
    const yaw = (Math.atan2(-dz, dx) * 180) / Math.PI - 90;
    mid.put(signalPost(), px, pz, yaw, { ...rails, abs: RAIL_Y - 0.1 });
    mid.actor(signalArm(), px, pz, yaw, (g, _t, dt) => {
      const free = TRAINS.some((_train, k) => { const d = (((s - (k / TRAINS.length) * LINE.length - run) % LINE.length) + LINE.length) % LINE.length; return d < 24 || d > LINE.length - 12; });
      g.rotation.z += ((free ? 0.8 : 0) - g.rotation.z) * Math.min(1, dt * 5);
      g.position.z = 0.03;
    }, { ...rails, abs: RAIL_Y + 0.76 });
  }

  let speed = 2.6;
  let last = -1;
  TRAINS.forEach((train, k) => {
    const lead = (k / TRAINS.length) * LINE.length;
    const hum = { kind: 'train' as const, x: 0, y: RAIL_Y, z: 0, level: 1 };
    stage.hums.push(hum);
    [engine(k), ...train.map((w) => wagon(w))].forEach((model, i) => {
      const back = i === 0 ? 0 : (0.14 + i * 1.27) * SIZE;
      const half = (i === 0 ? 0.4 : 0.32) * SIZE;
      mid.actor(model, 0, 0, 0, (g, t, dt, view) => {
        if (t !== last) {
          last = t;
          speed += ((view.alert ? 5.4 : 2.6) - speed) * Math.min(1, dt * 0.6);
          run = (run + speed * dt) % LINE.length;
        }
        const s = lead + run - back;
        const [a, b] = [LINE.at(s + half), LINE.at(s - half)];
        // Its place is measured in its own size
        g.position.set((a[0] + b[0]) / 2 / SIZE, 0, (a[1] + b[1]) / 2 / SIZE);
        g.rotation.set(Math.sin(s * 3.1 + i) * 0.012, Math.atan2(-(a[1] - b[1]), a[0] - b[0]), 0);
        if (i === 0) { [hum.x, hum.z] = LINE.at(s); hum.level = view.alert ? 0.5 : 1; }
      }, { ...rails, scale: SIZE });
    });
  });
}

/** Islands in the middle of the wide streets, 4.5 m clear on both sides */
function islands(stage: Stage): void {
  stage.spot(17, 13.1, 6, (s) => {
    s.put(raisedBed(3, 1, 0.5, 'mixed', 4), 0, 0).put(topiary('mop'), 0, 0, 0, { y: 0.4, scale: 0.8, solid: false });
    s.put(parkBench(1.7, 0x6b4a2c, 4), 0, 1.05).put(parkBench(1.7, 0x6b4a2c, 5), 0, -1.05, 180);
    s.put(wateringCan(0x8a5a3a), 1.8, 0.4, 130);
  });
  stage.spot(28.6, 12.9, -5, (s) => {
    s.put(diningTable(2, 0.9, 0x7a5a36), 0, 0).put(ragRug(2.6, 3.4, 5), 0, 0, 90);
    s.each(woodChair(0x9a7a34), [[-0.5, 0.85, 176], [0.55, 0.8, 190], [-0.45, -0.85, 4]]);
    s.put(pimCorner('chair'), 0.6, -0.85, 10);
    s.each(placeSetting('', 0x4a6a72, 3), [[-0.5, 0.25, 0, 0.755], [0.5, 0.25, 0, 0.755], [-0.45, -0.25, 180, 0.755]], { solid: false });
    s.put(kettle(0x8c3a28), 0.05, 0, 40, { y: 0.755, solid: false }).put(pottedPlant('daisy', 0.1, 0x7a7a6a, 3), 0.75, 0.02, 0, { y: 0.755, solid: false });
  });
  stage.spot(17, 30.9, -5, (s) => {
    s.put(tableTennis(), 0, 0);
    s.put(stool(0x8a5a2a), 0.4, 1.6).put(crewMug('Mags', false), 0.4, 1.6, 40, { y: 0.49, solid: false }).put(personalBit('watch'), 0.5, 1.5, 0, { y: 0.49, solid: false });
  });
  stage.spot(28.8, 31, 4, (s) => {
    s.put(bookcase(1.9, 1.5, 0x54371f, 'books', 21), 0, 0.17).put(bookcase(1.9, 1.5, 0x54371f, 'mixed', 22), 0, -0.17, 180);
    s.put(label('BOOK SWAP. TAKE ONE, LEAVE ONE. NOBODY HAS LEFT ONE. PATCH', 0.6, 1), 0, 0.33, 0, { y: 1.72, solid: false });
    s.put(footstool(0x7a3a34), -0.4, 1.2, 12).put(beanbag(0x4a6a5a, 7), 0.8, 1.3, 150).put(footstool(0x46627a), 0.3, -1.2, -20);
    s.put(tableLamp(0xc88a4a, 'brass'), 0.6, 0, 20, { y: 1.5, solid: false }).put(admiralGnome('standing'), -0.6, 0, 0, { y: 1.5, solid: false });
  });
  stage.spot(12.3, 17.6, 0, (s) => {
    s.put(bicycle(2, 0x5a6a34), 0, 0, 15, { roll: 180, y: 1.02, solid: false }).put(sparePartsTray(), 0.9, 0.7, 30).put(floorCloth(), 0.1, 0.8, 20, { solid: false });
    s.put(stool(0x5f7f7a), -0.9, 0.6);
  });
  stage.spot(12.3, 26, 90, (s) => {
    s.put(crate(1.2, 0.8, 0.8, 0x5a6a60, 3), -0.7, 0, 4).put(crate(1, 0.7, 0.8, 0x6a5a3a, 1), 0.6, 0.05, -5).put(crate(0.8, 0.6, 0.6, 0x7a4a2a), -0.5, 0, 12, { y: 0.8 });
    s.put(armchair(0x8a7442, true), 1.9, 0.2, -30).put(floorLamp(0x7a5a3a, false), -1.8, 0.2).put(rolledRug(), 0.4, -0.75, 90);
    s.put(label('WAITING FOR THE LIFT SINCE YEAR 12', 0.5, 0), -0.7, 0.42, 0, { y: 0.5, solid: false });
  });
  stage.spot(33.8, 17.8, 90, (s) => {
    s.put(diningTable(1.1, 0.8, 0x3f2818), 0, 0).put(chessBoard(7), 0, 0, 90, { y: 0.755, solid: false });
    s.put(woodChair(0x3a2618), 0.95, 0, -92).put(woodChair(0x3a2618), -0.95, 0, 88).put(redThermos(), 0.4, 0.28, 0, { y: 0.755, solid: false });
    s.put(rug(2.4, 3.2, 'persian'), 0, 0, 90);
  });
  stage.spot(33.8, 26.2, 0, (s) => {
    s.put(planter(1.5, 1.5, 0.6, 0x3f4f5e, 'none', 3), 0, 0).put(parlourPalm(2.4, 3), 0, 0, 0, { y: 0.5, solid: false });
    arc(s, 1.7, 0, 270, 4, (t) => t.put(footstool(0x5a2a22), 0, 0));
  });
}

const rolledRug = prop((m) => {
  m.cyl(0.13, 2.1, M.cloth(0x7a3a30), { at: [0, 0.13, -1.05], rot: [90, 0, 0], sides: 14 }).cyl(0.1, 2.11, M.cloth(0xa08a5a), { at: [0, 0.13, -1.055], rot: [90, 0, 0], sides: 12 });
  for (const z of [-0.5, 0.5]) m.tube(Array.from({ length: 13 }, (_, i): [number, number, number] => [Math.cos((i * Math.PI) / 6) * 0.136, 0.13 + Math.sin((i * Math.PI) / 6) * 0.136, z]), 0.008, M.cloth(0xb0a078), { sides: 5 });
});

/** What stands between the doors of people who have run out of cupboards */
const HALLWAY: WallThing[] = [
  (w) => w.put(housePlant('fern', 0x9b5336, 3), 0, 0.35),
  (w) => w.put(housePlant('rubber', 0x5c7580, 4), 0, 0.35).put(wateringCan(0x5f7f86), 0.42, 0.5, 100),
  (w, _x, i) => w.put(sideTable(0x5a3c22), 0, 0.32).put(tableLamp([0xc0a070, 0x7a8a5a, 0xa86a3a][i % 3], i % 2 ? 'pot' : 'brass'), 0, 0.32, 0, { y: 0.6, solid: false }),
  (w, _x, i) => w.put(woodChair([0x5f7a72, 0x7a5a34, 0x8a4a2a][i % 3], i % 2 ? 'ladder' : 'spindle'), 0, 0.36, (i * 37) % 30).put(foldedCloth(0.32, 0.26, 3, 0x8a7a5a, 0x6a3a30), 0, 0.36, 5, { y: 0.46, solid: false }),
  (w, _x, i) => w.put(workBoots(0x4a3220, i % 2 === 0), -0.2, 0.32, 10).put(slippers(0x7a4a5a), 0.25, 0.3, -8),
  (w) => w.put(wellingtons(0x3f5a40), -0.15, 0.3, 4).put(wellingtons(0x9a7a2a, true, 0.6), 0.28, 0.4, 40),
  (w, _x, i) => w.put(laundryBasket(0x9a7a4a, [0x6f8894, 0xa4745a, 0x7d8a64][i % 3], i % 2 === 0, i % 5), 0, 0.38, i * 20),
  (w) => w.put(crate(0.55, 0.36, 0.36, 0x6a5a3a), 0, 0.3, 3).put(vinylStack(9, 5), -0.05, 0.3, 14, { y: 0.36, solid: false }),
  (w) => w.put(umbrellaStand(), 0, 0.32),
  (w) => w.put(chestOfDrawers(0x6a4a2c, 1, 0x7a5a4a), 0, 0.3).put(vintageRadio(), -0.15, 0.3, 8, { y: 0.9, solid: false }).hum('radio', 0, 0.3, 0.3),
  (w) => w.put(toyBox(0x8a5a3a, true, 4), 0, 0.36, -6).put(paperRocket(0xc88a5a), 0.55, 0.7, 60),
  (w) => w.put(broom(0), -0.2, 0.16, 0, { tip: 7 }).put(litterBin(), 0.25, 0.36),
  (w) => w.put(pottedPlant('monstera', 0.22, 0x7a7a6a, 5), 0, 0.4),
  (w) => w.put(footstool(0x7a3a34), -0.1, 0.34).put(blueKnitting('ball'), 0.35, 0.4).put(woolBasket(), -0.1, 0.34, 0, { y: 0.44, solid: false }),
  (w) => w.put(jerrycan(0x5a6a60), -0.2, 0.3, 12).put(crate(0.42, 0.42, 0.36, 0x54606a, 1), 0.25, 0.3, -6),
  (w) => w.put(suitcase(0x7a4a2a), -0.1, 0.3, 4).put(suitcase(0x4a5a64), 0.05, 0.3, -8, { y: 0.24, scale: 0.8, solid: false }),
];
const woolBasket = () => foldedCloth(0.3, 0.24, 2, 0x3f6488);
const suitcase = prop((m, color: number) => {
  m.box(0.7, 0.24, 0.44, M.leather(color, { wear: 0.7 }), { bevel: 0.03 });
  for (const x of [-0.2, 0.2]) m.box(0.04, 0.246, 0.446, M.leather(0x3a2618, { wear: 0.7 }), { at: [x, -0.001, 0], bevel: 0.003 }).box(0.05, 0.05, 0.01, M.polished(TINT.brass), { at: [x, 0.13, 0.222] });
  m.tube([[-0.08, 0.12, 0.22], [-0.07, 0.13, 0.26], [0.07, 0.13, 0.26], [0.08, 0.12, 0.22]], 0.012, M.leather(0x3a2618), { sides: 7, corner: 0.02 });
});

function deadEnds(stage: Stage): void {
  // Top of the west lane: the last dance. The record still turns when the power dips.
  stage.spot(13.6, 3.6, 0, (s) => {
    s.put(partyRemains(2), -2.4, -0.6, 20).put(partyRemains(4), 2.6, 0.8, -40);
    s.put(diningTable(1.6, 0.8, 0x6a4a2c), 0, -3.4).put(recordPlayer(), -0.4, -3.4, 8, { y: 0.755 }).put(vinylStack(18, 2), 0.4, -3.4, -10, { y: 0.755 });
    for (const [z, k] of [[-2.6, 1], [0.4, 2], [3.4, 3]] as const) s.put(bulbString(11.6, 0.8, k, true, 0.12), 0, z, k * 8 - 16, { y: 6.2, solid: false, over: true });
    s.put(paperLitter(1.4, 2, 'tickets'), 0.6, 1.8);
    s.hum('jukebox', -0.4, -3.4, 0.5);
  });
  stage.wall(13.6, 1.6, 3, (w) => w.put(farewellBanner(4.6), 0, 0.4, 0, { y: 4, solid: false }));
  // East end of north street: what the hive made of people's bedding
  cradle(stage, 44.6, 14.4, { size: 2.9, great: true, seed: 4, y: 5 });
  stage.spot(42.4, 14.4, 0, (s) => {
    s.put(blanketHeap(0x6a5a7a, 0.9, 4), -1.6, 2.4).put(blanketHeap(0x7a4a34, 0.8, 5), 0.2, -3.2, 40).put(cushion(0x8a8a5a, 'stripe'), -2.6, 0.6, 50);
    s.put(brokenFurniture(1), -3.4, -3.4, 30).put(brokenGlass(0.9, 3), -2.6, -2.6);
  });
  // West end of south street: a barricade somebody very polite has built
  stage.spot(5.2, 29.4, 0, (s) => {
    s.put(improvisedBarricade(2.6), -1, -1.4, 80).put(warningTape(3), 0.4, 2, 70);
    s.put(wetFloorSign(3), 1.4, 0.2, 90);
    s.put(shellCasings(3), 0.8, -0.6).put(scorchMark(1.6), -3, 0.6, 30);
  });
  // Foot of the east lane: the ceiling came down
  stage.spot(32.4, 40.4, 0, (s) => {
    s.put(collapsedCeiling(2.8), 0, 1.2, 10).put(rubbleHeap(1.8, 3), -2.6, 2, 40).put(rubbleHeap(1.3, 5), 2.4, 0.6, 80);
    s.put(brokenFurniture(2), 2.2, -1.8, -30).put(paperLitter(1.4, 5, 'newspaper'), -1, -1.8);
    s.put(sparkingCables(2.8), -1.4, 1, 0, { y: 6.6, solid: false });
  });
  // Rubbish the hive pushed aside at the four gates
  for (const [col, row, seed] of [[6.8, 12.2, 1], [38.8, 31.6, 2], [11.2, 37.4, 3], [35, 6.4, 4]] as const) {
    stage.wall(col, row, 2, (w) => w.put(rubbleHeap(1.5, seed), 0, 0.8, seed * 70).put(brokenFurniture(seed % 3), 1.6, 0.9, seed * 50).put(blanketHeap(0x6a5a5a, 0.7, seed), -1.3, 1, 20));
  }
}

export const quarters: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: { plaza: { name: 'hotel', colors: [0x24383c, 0x8a6a34, 0x5a241f, 0x7c7660] }, sanctum: { name: 'parquet', colors: [0x6e4a2a] }, hive: { name: 'lino' } },
  rooms: ROOMS,
  dust: 0.25,
  mood: {
    hemiSky: 0x6a7ea6, hemiGround: 0x2a2434, hemi: 0.46,
    keyColor: 0xa8c0ea, key: 0.5, rimColor: 0xffa860, rim: 0.3,
    fogColor: 0x141826, fogDensity: 0.005, haze: 0.007,
    lampColor: 0xffc284, lampAccent: 0xffa050, lamp: 0.42,
    env: { top: 0x8a9cc0, side: 0x7a5a44, floor: 0x1c1a22, intensity: 0.42 },
    grade: { shadows: 0x0c1226, highlights: 0xffe6c8, saturation: 1.04, contrast: 1.1, exposure: 1 },
  },
  *dress(stage) {
    const side = (b: { x: number; z: number }): CabinPaint[] => {
      const col = b.x / 3.2 + 23;
      return col < 15 ? WORKERS : col > 31 ? OFFICERS : FAMILY;
    };
    for (const paints of [FAMILY, WORKERS, OFFICERS]) yield cabinWalls(stage, { paints, where: (b) => side(b) === paints, galleries: 0.35, lamps: [3, 5], doors: [2, 5] });
    yield northStreet(stage);
    yield southStreet(stage);
    yield westLane(stage);
    yield eastLane(stage);
    yield musterHall(stage);
    yield lobbies(stage);
    yield breakfastRailway(stage);
    yield islands(stage);
    yield deadEnds(stage);
    yield upstairsWindows(stage, UPSTAIRS);
    stage.wall(29.8, 11.2, 1.2, (w) => w.put(lullabySpeaker('small'), 0, 0.3, 0, { y: 3, solid: false }));
    const over = skyCeiling(stage, { mood: 'dusk', fall: 0.35 });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, HALLWAY, { every: [1, 2] });
  },
};
