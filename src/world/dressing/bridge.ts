import { flagStand, inOutBoard, plaque, suitLocker, trophyCabinet, weaponsLocker, observationBench } from '../props/commandFittings';
import { batteryBank, breakerBoard, clockSet, fuseBoard, messageTubes, radioDesk, serverRack, sleeperWall, statusBoard, switchboard, tapeDrive, voicePipes } from '../props/commandMachines';
import { bankersLamp, chartBin, chartTable, periscope, periscopePlatform, starGlobe } from '../props/commandNavigation';
import { bridgeStool, captainsChair, consoleCurved, consoleIsland, consoleScope, consoleSeated, consoleStanding, consoleThrottle, consoleWall, helmStand, helmWheel, holoShip, holoTable, officersChair, telegraph, thermos } from '../props/commandStations';
import type { ScreenName } from '../props/commandScreens';
import { brokenFurniture, rubbleHeap, scorchMark, shellCasings } from '../props/damage';
import { pottedPlant } from '../props/gardenGrowing';
import { resinFloor, slimePool } from '../props/hive';
import { armchair, crewBed, floorLamp, rug, sideTable } from '../props/home';
import { paperLitter } from '../props/markingsWear';
import { cardIndexCabinet, coatStand, coffeeCorner, companyCamera, companyChair, companyDesk, companyLamp, keyBoard, mapCabinet, meetingTable, officeFiling, shipBlueprint, teleprinter, watchmanCabin } from '../props/office';
import { label } from '../props/patch';
import { crewMug, paperRocket } from '../props/people';
import { scrapAnimal } from '../props/scrapAnimals';
import type { Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { M } from '../stage/matter';
import { Model } from '../stage/model';
import { burrowGrowth } from '../walls/burrow';
import { ductCeiling, resinCeiling, ringLamp, vaultCeiling } from '../walls/ceilings';
import { STYLED } from '../walls/kit';
import { type OfficerPaint, officerWalls } from '../walls/officer';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, chargingNook, cradle, homely, patchWasHere } from './scenes';

/**
 * Command Bridge: where the ship was run by eleven people who all had a favourite chair. Three tiers of desks look
 * down into a theatre, and over the theatre hangs the ship herself, drawn in light: forty thousand blue sparks
 * asleep, and one amber one with a mop.
 */

type XY = [number, number];
const EYE: XY = [58, 26.5];
const RAD = Math.PI / 180;
/** Tiles from the middle of the theatre and an angle as on the plan: 180 west, 90 south */
const at = (r: number, deg: number): XY => [EYE[0] + Math.cos(deg * RAD) * r, EYE[1] + Math.sin(deg * RAD) * r];
const inward = (d: number): number => (Math.atan2(-Math.cos(d * RAD), -Math.sin(d * RAD)) * 180) / Math.PI;

/** One lens of the projector, on a squat brass foot, looking up */
const LENS = new Model()
  .lathe([[0.34, 0], [0.36, 0.05], [0.2, 0.12], [0.18, 0.5], [0.26, 0.6], [0.3, 0.78], [0.27, 0.8], [0.22, 0.72], [0, 0.7]], M.polished(0x9a7a3c, { wear: 0.4 }), { sides: 20 })
  .cyl(0.21, 0.02, M.glow(0x7fe8b8, 1.6, 'pulse'), { at: [0, 0.7, 0], sides: 20 });

const ROOMS: RoomWish[] = [
  { id: 'solaris', at: at(34.4, 192), w: 5, h: 2.6, sill: 0.3, floor: 0, depth: 4.6, roomW: 7, roomH: 3.1 },
  { id: 'signals', at: at(34.4, 168), w: 4.4, h: 2.5, sill: 0.4, floor: 0, depth: 4, roomW: 6.4, roomH: 3 },
  { id: 'rest', at: at(34.4, 145.6), w: 3, h: 2.5, depth: 4, roomW: 5.4, roomH: 2.9 },
  { id: 'ops', at: at(23.2, 181), w: 5, h: 2.5, sill: 0.4, floor: 0, depth: 4.2, roomW: 7, roomH: 3 },
  { id: 'ready', at: at(40.4, 168), w: 3.4, h: 2.5, depth: 4, roomW: 5.6, roomH: 3 },
  { id: 'galley', at: at(40.4, 192), w: 4.2, h: 2.4, sill: 0.9, floor: 0, depth: 3.6, roomW: 5.6, roomH: 2.9 },
];

function rooms(stage: Stage): void {
  // What Solaris thinks with. One rack has been taken out, neatly, and the cables are tied back with a hair ribbon.
  stage.room('solaris', (r) => {
    r.shell({ wall: M.paint(0x2c3638, { metal: 0 }), floor: M.steel(0x3a4244, { wear: 0.6 }), ceiling: M.paint(0x1e2628, { metal: 0 }), frame: M.paint(0x4a5654, { wear: 0.5 }), proud: 0.3 });
    r.light(0, 2.7, -1.6, 0xffd6a0, 1.6, 6).light(-2.4, 1.2, -2.6, 0x7fd8a8, 1, 4).light(2.4, 1.2, -2.6, 0x7fd8a8, 1, 4);
    for (const [i, x] of [-2.9, -2.1, -1.3, 1.3, 2.1, 2.9].entries()) r.put(serverRack(i === 2 ? 3 : i % 3, i, (['log', 'dream', 'sleepers', 'patience', 'domes', 'crew'] as const)[i]), x, -3.9);
    r.put(label('SOMETHING WAS HERE. SOLARIS SAYS NOTHING WAS HERE. THERE ARE FOUR SCREW HOLES. PATCH', 0.7, 0), 0, -r.depth + 0.03, 0, { y: 1.5, solid: false });
    for (const [x, sag] of [[-0.35, 0.5], [0, 0.7], [0.35, 0.4]] as const) r.cable([[x, r.h, -4.2], [x * 1.6, r.h - 0.9, -4.1], [x, 0.4 + sag, -4.2]], 0.02, M.rubber(0x1a1c1e));
    r.put(tapeDrive(0.6, 20), -2.8, -1.7, 90).put(tapeDrive(0.2, 70), 2.8, -1.7, -90);
    r.put(bridgeStool(), 0.7, -2.4).put(teleprinter(), -0.4, -2.3, 180);
  });
  stage.room('signals', (r) => {
    const w = homely(r, { wall: 0x3f4a44, floor: M.wood(0x4a3a28), frame: 0x4a5654, lamp: 0xffd2a0, power: 2.2, proud: 0.3 });
    r.put(switchboard(9), -1.9, -3.5).put(radioDesk(1), 0.4, -3.4).put(messageTubes(3, 2.9), 2.3, -3.94).put(officersChair(0x4c1712, 30), -1.7, -2.5, 180).put(officersChair(0x1f3a2c, -20), 0.4, -2.3, 180);
    w.left(clockSet(4.2, 9.7, 12), 1.4, 1.9);
  });
  stage.room('rest', (r) => {
    const w = homely(r, { wall: 0x4a4438, floor: M.wood(0x54381f), frame: 0x4a5654, lamp: 0xffc080, power: 1.5, proud: 0.3 });
    r.put(crewBed(0x4a5a58, 0x3f5a7a, 'slept in', 1), -1.8, -2.6, 90).put(crewBed(0x4a5a58, 0x7a4a3a, 'made', 3), 1.8, -2.6, -90).put(sideTable(0x4a2f1c), 0, -3.5).put(floorLamp(0xb08a4a), 0.5, -3.5);
    w.back(plaque(['Ten minutes', 'The ship will still be here'], 0.6), 0, 1.9);
  });
  stage.room('ops', (r) => {
    const w = homely(r, { wall: 0x33423e, floor: M.wood(0x3f3226), frame: 0x4a5654, lamp: 0xffd2a0, power: 2.4, proud: 0.3 });
    r.put(meetingTable(3.2), 0, -2.4).put(shipBlueprint(true), 0.2, -2.4, 0, { y: 0.79, solid: false }).put(cardIndexCabinet(), -2.9, -3.7).put(officeFiling(1), 2.9, -3.7);
    for (const x of [-1, 0, 1]) r.put(officersChair(0x1f3a2c, x * 20), x, -3.5, 0);
    w.back(statusBoard(), 0, 1.5);
  });
  stage.room('ready', (r) => {
    const w = homely(r, { wall: 0x2c3c4e, floor: M.wood(0x4a2f1c), frame: 0x4a5654, lamp: 0xffc98a, power: 2.2, proud: 0.3 });
    r.put(rug(2.4, 1.6), 0, -1.8).put(armchair(0x5a2a24, true, true), -1.4, -2.6, 40).put(armchair(0x2a3650, false, true), 1.2, -2.8, -40).put(sideTable(0x4a2f1c), 0, -3).put(thermos(), 0.05, -3, 0, { y: 0.55, solid: false }).put(chartBin(7), 2.2, -3.4);
    w.back(inOutBoard(), 0, 1.6);
  });
  stage.room('galley', (r) => {
    homely(r, { wall: 0x5a5a48, floor: M.ceramic(0x5a5a50), frame: 0x4a5654, lamp: 0xffd8a8, power: 2.4, proud: 0.3 });
    r.put(coffeeCorner(), 0, -3.1).put(label('COFFEE FOR THE NIGHT WATCH. IT IS ALWAYS THE NIGHT WATCH. I DO NOT DRINK IT. PATCH', 0.7, 1), 0, -r.depth + 0.03, 0, { y: 2.1, solid: false }).put(crewMug('Ruth'), -0.6, -0.25, 20, { y: 0.92, solid: false }).put(crewMug('Ilse'), -0.2, -0.22, 60, { y: 0.92, solid: false }).put(crewMug('Oona'), 0.5, -0.25, 200, { y: 0.92, solid: false });
  });
}

/** The ship in light over the theatre, and the places everybody looked at it from */
function theatre(stage: Stage): void {
  const over = stage.spot(...EYE, 0);
  // Built once by Ilse on a table, and once by Oona as large as the hall would take
  over.actor(holoShip(2.3), 0, 0, 65, (o, t) => {
    o.rotation.y = (65 * Math.PI) / 180 - t * 0.045;
    o.position.y = Math.sin(t * 0.3) * 0.02;
  }, { abs: 11.4, scale: 8.6, over: true });
  for (const [x, z] of [[-9, 0], [0, 0], [9, 0]] as const) over.light(x, 11, z, 0x7fe0b0, 3.4, 17);
  // The projector under it: a ring of lenses on the edge of the stage
  for (let i = 0; i < 8; i++) arc(over, 21.5, i * 45 + 22, i * 45 + 22, 1, (s) => s.put(LENS, 0, 0));

  // Captain, helm and telegraph, in the order in which things are decided
  stage.spot(65.1, 26.5, 90, (s) => s.put(captainsChair(), 0, 0).light(0, 2.6, 0.6, 0xffcf98, 1.6, 5).note('bridge_apology', 0.9, 0.6, { y: 0.03 }));
  stage.spot(68.7, 26.5, 90, (s) => {
    s.put(helmStand(false), 0, 0).put(telegraph(5), 1.5, 0.1, 180).put(consoleThrottle(), -1.7, 0.3, 180).light(0, 2.6, 0, 0xffcf98, 1.4, 5);
    s.note('bridge_helm', 0.7, -0.9, { y: 0.03 }).put(crewMug('Lou'), 1.5, 0.1, 30, { y: 1.2, solid: false });
  });
  stage.spot(68.7, 26.5, 90).actor(helmWheel(), 0, 0.33, 180, (o, t) => void (o.rotation.z = Math.sin(t * 0.17) * 0.22 + Math.sin(t * 0.43) * 0.05), { y: 1.16 });
  stage.spot(52.6, 31.6, 30, (s) => s.put(holoTable(), 0, 0).light(0, 2, 0, 0x8fe0c0, 1.6, 6));
  stage.spot(52.6, 21.4, -30, (s) => s.put(consoleIsland(), 0, 0));
  for (const [d, a, b, c] of [[52, 'stars', 'course', 'radio'], [-52, 'hull', 'power', 'doors'], [24, 'domes', 'sleepers', 'tram'], [-24, 'crew', 'log', 'dream']] as const) stage.spot(...at(11.3, d), inward(d), (s) => s.put(consoleCurved(a, b, c, Math.abs(d)), 0, 0, 0).put(officersChair(d > 0 ? 0x1f3a2c : 0x4c1712, d), 0, 1.4, 180).light(0, 1.7, 0.8, 0x8fe0b0, 0.9, 4));
  stage.spot(...at(10.8, 90), 180, (s) => s.put(periscopePlatform(), 0, 0).put(periscope(9), 0, 0));
  stage.spot(...at(10.8, 270), 0, (s) => s.put(consoleScope(), -0.8, 0).put(consoleScope(), 0.8, 0).put(bridgeStool(), 0.1, 0.9));
  stage.spot(...at(11.2, 106), inward(106)).put(observationBench(2), 0, 0);
  stage.spot(58.4, 31.2, 0, (s) => s.note('bridge_spark', 0, 0, { y: 0.03 }));
  // A paper rocket has reached the ship
  over.put(paperRocket(0xc8785a), 3, 7, 40, { abs: 15.6, tip: 30, solid: false, over: true });
}

/** Desks along the low walls on the lower tier, boards and instruments on the high ones above */
function tiers(stage: Stage): void {
  const names: ScreenName[] = ['stars', 'hull', 'power', 'tram', 'sleepers', 'dream', 'domes', 'patience', 'radio', 'course', 'crew', 'log', 'chess', 'doors'];
  let k = 0;
  const next = (): ScreenName => names[k++ % names.length];
  for (const [a0, a1] of [[151.4, 158.6], [175.6, 184.4], [201.4, 208.6]] as const) {
    const n = a1 - a0 > 8 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const d = a0 + ((a1 - a0) * i) / (n - 1);
      stage.spot(...at(20.86, d), inward(d) + 180, (s) => {
        s.put(consoleSeated(next(), next(), next(), i + k), 0, 0).put(officersChair(i % 2 ? 0x1f3a2c : 0x4c1712, i * 37 - 40), 0, 1.25, 180).put(bankersLamp(i % 3 !== 1), 0.7, 0.1, 0, { y: 1.05, solid: false });
        s.light(0, 1.9, 0.7, 0x9fe0b8, 0.8, 3.6);
        // On top of the wall behind them, everything that did not fit on a desk
        s.put(i % 2 ? pottedPlant('spider', 0.14, 0x9a5a38, i) : pottedPlant('daisy', 0.13, 0x5a6a5a, i), 0.4, -1.3, 0, { y: 1.42, solid: false });
      });
    }
  }
  stage.spot(...at(20, 180), 0).put(scrapAnimal('whale'), 0.3, 0.5, 100, { y: 1.42, scale: 1.4, solid: false });
  // Boards one can read from the far side of the hall
  for (const [d, i] of [[154, 0], [181, 1], [208, 2]] as const) {
    stage.spot(...at(30.78, d), inward(d), (s) => {
      if (i === 1) s.put(sleeperWall(6, 2.4, 3), 0, 0.02, 0, { y: 2, solid: false }).put(plaque(['Sleepers', 'One lamp for every ten. Do not tap the glass.'], 0.9), 0, 0.02, 0, { y: 0.62, solid: false });
      else s.put(statusBoard(i ? 'Hull' : 'Ship'), -1.4, 0.02, 0, { y: 1.5, solid: false }).put(consoleWall(2.2, next(), i), 1.5, 0.02);
      s.light(0, 3, 1.4, 0xffd8a8, 1.4, 6);
    });
    stage.spot(...at(32.02, d), inward(d) + 180, (s) => {
      s.put(consoleWall(2.6, next(), i + 4), -1.6, 0.02).put(consoleStanding(next(), next(), i), 1.2, 0.5).put(bridgeStool(), 1.1, 1.3);
      s.light(0, 2.8, 1.4, 0x9fe0b8, 1.1, 5);
    });
  }
  // Along the outside of the lower tier
  stage.wall(...at(23.2, 160), 3, (w) => w.put(consoleWall(2.6, next(), 9), 0, 0.3));
  stage.wall(...at(23.2, 204), 3, (w) => w.put(breakerBoard(5, [3]), -0.6, 0.5).put(fuseBoard(), 1.2, 0.32, 0, { y: 1.1, solid: false }));
  stage.wall(...at(23.2, 148.6), 2.4, (w) => w.put(voicePipes(5, 5), 0, 0.32));
  stage.wall(...at(23.2, 212), 2.4, (w) => w.put(batteryBank(8), 0, 0.5));
  for (const d of [138, 222, 151, 209, 172, 188]) stage.spot(...at(17.4, d), inward(d) + 180, (s) => s.put(d % 2 ? consoleStanding(next(), next(), d) : observationBench(1.8), 0, 0));
  // The desk that is not on the drawing
  stage.wall(...at(28.4, 156), 3, (w) => {
    w.put(companyDesk(), 0, 0.9).put(companyChair(), 0, 1.9, 180).put(companyLamp(), 0.5, 0.8, 0, { y: 0.76, solid: false }).put(companyCamera(), 0, 0.32, 0, { y: 3.2, solid: false }).light(0, 2.2, 1.2, 0xdfe8ee, 1.2, 4);
    w.note('bridge_observer', 1.2, 1.4, { y: 0.03 });
  });
  stage.wall(...at(28.4, 206), 3, (w) => w.put(chartTable(), 0, 1).put(starGlobe(80), 1.9, 0.9).put(chartBin(9), -1.6, 0.6));
  stage.wall(...at(28.4, 181), 3, (w) => w.put(watchmanCabin(), 0, 1).put(keyBoard(), 1.8, 0.32, 0, { y: 1.5, solid: false }));
}

/** The corridor in front of it all, where people hung up their coats and became officers */
function corridor(stage: Stage): void {
  stage.wall(...at(40.4, 161), 3, (w) => w.put(suitLocker(4), 0, 0.6));
  stage.wall(...at(40.4, 199), 3, (w) => w.put(weaponsLocker(), -0.8, 0.6).put(coatStand(), 0.9, 0.7));
  stage.wall(...at(45.6, 160), 3, (w) => w.put(trophyCabinet(), 0, 0.6));
  stage.wall(...at(45.6, 200), 3, (w) => w.put(mapCabinet(), 0, 0.7).put(bankersLamp(), 0.4, 0.7, 0, { y: 1.02, solid: false }));
  for (const d of [170, 190]) stage.wall(...at(45.6, d), 2.4, (w) => w.put(observationBench(2), 0, 0.7).put(plaque(d > 180 ? ['Wipe your boots', 'Then wipe them again'] : ['Quiet please', 'Somebody is steering'], 0.8), 0, 0.32, 0, { y: 1.9, solid: false }));
  stage.wall(18.4, 9.8, 1.6, (w) => w.put(flagStand(), 0, 0.6));
  stage.wall(18.4, 43.2, 1.6, (w) => w.put(flagStand(), 0, 0.6));
  // Lamps down the length of it and over every tier
  const hang = (c: number, r: number, y: number, size: number, glow = 0xffd2a0): void => void stage.spot(c, r, 0).put(ringLamp(1.6, size, 'lit', glow, 0x2c3a38), 0, 0, 0, { y, solid: false, over: true }).cable([[0, y, 0], [0, 21.5 - stage.spot(c, r).world(0, 0, 0).y, 0]], 0.02).light(0, y - 2.6, 0, glow, 2.6, 11);
  for (const d of [152, 166, 180, 194, 208]) hang(...at(43, d), 9, 1.1);
  for (const d of [136, 147, 162, 174, 186, 198, 213, 224]) hang(...at(31.4, d), 9, 1.3);
  for (const d of [122, 135, 148, 161, 174, 187, 200, 213, 226, 238]) hang(...at(20, d), 8.4, 1.3, 0xffdcb0);
}

function office(stage: Stage): void {
  // His own desk is under the captain's window: a crate, a cushion, and the good view
  stage.wall(...at(12.4, 68), 2, (w) => {
    w.put(chargingNook(), 0, 0.5).light(0, 2.4, 1.2, 0xffb871, 1.4, 5);
    w.put(label('ACTING CAPTAIN. ACTING HELM. ACTING COFFEE. PATCH', 0.6, 3), 1.2, 0.32, 0, { y: 1.5, solid: false });
  });
  stage.wall(...at(12.4, -66), 1.6, (w) => patchWasHere(w, -0.4, 1.1, 2, 'WIPED 212 SCREENS. THREE OF THEM WERE WINDOWS.'));
  cradle(stage, 35.4, 48.6, { size: 2.2, seed: 7 });
  stage.wall(46.6, 45.6, 2, (w) => w.put(brokenFurniture(2), 0, 1.1, 30).put(paperLitter(1.4, 3), 0.8, 1.8));
  stage.wall(14.4, 9, 2, (w) => w.put(rubbleHeap(1.5, 1), 0, 1));
  stage.spot(13.8, 27.8, 20, (s) => s.put(slimePool(1.6, 1.2, 1), 0, 0, 0, { solid: false }).put(resinFloor(2, 1.6, 2), -1.4, -0.7, 0, { solid: false }));
  stage.spot(30, 46, 0, (s) => s.put(shellCasings(2), 0, 0).put(scorchMark(1.6), 1.2, 0.4));
}

const THINGS: WallThing[] = [
  (w, _x, i) => w.put(pottedPlant((['fern', 'spider', 'monstera'] as const)[i % 3], 0.2, [0x3a4a48, 0x7a4a2c, 0x5a5a4a][i % 3], i % 4), 0, 0.5),
  (w, _x, i) => w.put(consoleStanding('power', 'log', i % 4), 0, 0.5),
  (w, _x, i) => w.put(officeFiling(i % 4), 0, 0.5).put(paperLitter(0.7, i % 5), 0.5, 1),
  (w, _x, i) => w.put(officersChair(i % 2 ? 0x1f3a2c : 0x4c1712, i * 40), 0, 0.7),
  (w, _x, i) => w.put(tapeDrive(0.2 + (i % 4) * 0.2, i * 30), 0, 0.55),
  (w, _x, i) => w.put(serverRack(i % 3, i % 6, 'hull'), 0, 0.6),
  (w, _x, i) => w.put(teleprinter(), 0, 0.6, (i % 3) * 8 - 8),
  (w, _x, i) => w.put(cardIndexCabinet(), 0, 0.5).put(i % 2 ? thermos(0x3a5a4a) : bankersLamp(), 0, 0.5, 0, { y: 1.28, solid: false }),
];

/** Enamel the green of old instruments, steel instead of walnut: people worked here */
const PAINT: OfficerPaint[] = [
  { navy: 0x2f423e, walnut: 0x3a2e24, brass: 0xa8883c, plinth: 0x1f2624, frieze: 0x24322f, banner: 0x1a2c44 },
  { navy: 0x35463f, walnut: 0x42342a, brass: 0xa07f38, plinth: 0x23292a, frieze: 0x2a3834, banner: 0x3a2024 },
  { navy: 0x2a3a40, walnut: 0x382c24, brass: 0xa8883c, plinth: 0x1e2426, frieze: 0x202e34, banner: 0x1e3e3c },
];

export const bridge: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    plaza: { name: 'studs', colors: [0x3a4a46] },
    cryo: { name: 'carpet', colors: [0x24403a, 0x3a5a50] },
    hive: { name: 'grating' },
    sanctum: { name: 'terrazzo', colors: [0x33443f, 0x7f9088, 0x1a2420, 0x8a7a50, 0xa8883c] },
    bridge: { name: 'studs', colors: [0x2c3836] },
  },
  edges: { face: { name: 'rivets', colors: [0x3a4a46] }, cap: 0x4a5a54, nosing: 0xb08a42, glow: 0.3 },
  rooms: ROOMS,
  dust: 0.2,
  mood: {
    hemiSky: 0x9ab4b0, hemiGround: 0x2c3834, hemi: 0.64,
    keyColor: 0xffe0b8, key: 0.7, rimColor: 0x7fd8b0, rim: 0.4,
    fogColor: 0x101c1c, fogDensity: 0.0026, haze: 0.003,
    lampColor: 0xffd6a4, lampAccent: 0x8fe8c0, lamp: 0.52,
    env: { top: 0x7a9890, side: 0x5a6258, floor: 0x182422, intensity: 0.5 },
    grade: { shadows: 0x081814, highlights: 0xffecd0, saturation: 1.06, contrast: 1.14, exposure: 1 },
  },
  *dress(stage) {
    yield officerWalls(stage, { palettes: PAINT, lamps: [2, 4], galleries: 0.2 });
    yield rooms(stage);
    yield theatre(stage);
    yield tiers(stage);
    yield corridor(stage);
    yield office(stage);
    yield ductCeiling(stage, { level: 'roofs', paint: 0x33423e, duct: 0x6a7a74, pipes: [0x5a6a64, 0xa07f38], glow: 0xffd8a8, tubes: true });
    const over = vaultCeiling(stage, { field: 0x223230, frame: 0x3a4a46, brass: 0xa07f38, stars: false, glow: 0xffd2a0 });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, THINGS, { every: [1, 2], z: 0.3 });
  },
};
