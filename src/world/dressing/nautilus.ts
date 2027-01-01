import { coldRiser, coldVent, dewarFlask, floorFrost, hangingGown, iceDrift, kitShelf, knitting, memoryWall, nitrogenDolly, nitrogenTank, queueDisplay, quietSign, readThisFirst, shoeCubby, shoes, sleepConsole, slippers, sshStand, ticketMachine, visitorChair, wakeUpKit, woolBall, aisleSign, aislePaint } from '../props/cryoDeck';
import { POD, childPod, cryoPod, lyingPod, oldPod, openPod, podLift, podTrolley, crackedPod, unnamedPod } from '../props/cryo';
import { frostDoor, frozenMop, iceFloe, podOnRail, podRail, scarf, tassels, wornTrack } from '../props/coil';
import { bellBracket, bellPost, wallBell, wallClapper } from '../props/commandMachines';
import { DREAM_OF, dreamLamp, dreamShoal, dreamWhale } from '../props/dreams';
import { brokenFurniture, burstPipe, collapsedCeiling, improvisedBarricade, rubbleHeap, scorchMark, shellCasings } from '../props/damage';
import { pottedPlant } from '../props/gardenGrowing';
import { resinFloor, slimePool } from '../props/hive';
import { plushSquid, teddyBear } from '../props/hiveNests';
import { floorLamp, sideTable, wingChair } from '../props/home';
import { brokenGlass, paperLitter } from '../props/markingsWear';
import { dentistChair, eyeTestChart, filingCabinet, fumeCupboard, ingeChair, labBench, labWhiteboard, magazineRack, receptionDesk, skeletonModel, waitingSeats, waterCooler, xrayBox } from '../props/medicalLab';
import { bedsideCabinet, crutches, doctorScales, dripStand, examinationCouch, foldingScreen, gurney, heightChart, instrumentTrolley, laundryHamper, medicineCabinet, overbedTable, oxygenBottles, wheelchair } from '../props/medicalWard';
import { companyCamera, companyCrate, forgottenCamera } from '../props/office';
import { label, wetFloorSign } from '../props/patch';
import { crewMug, paperRocket, pimCorner } from '../props/people';
import { scrapAnimal } from '../props/scrapAnimals';
import { plushRabbit } from '../props/sleeper';
import { M } from '../stage/matter';
import { Model } from '../stage/model';
import type { Spot, Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { rocketMobile } from '../props/mending';
import { type BerthLook, berthTower, berthWalls } from '../walls/berths';
import { burrowGrowth } from '../walls/burrow';
import { ductCeiling, resinCeiling } from '../walls/ceilings';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, chargingNook, cradle, follow, homely, patchWasHere } from './scenes';

/**
 * The coil: forty thousand people asleep in the walls of a road that winds down into the cold. The top turn is where
 * they would wake up, and everything there is ready: slippers, numbers, tea. The second turn looks out over the cold
 * lake with its towers of berths. The last one is ice. A blue scarf runs all the way down.
 */

const CX = 34;
const CY = 28;
/** Tile at `r` tiles from the core; degrees as in the map file, clockwise from the right */
const at = (r: number, deg: number): [number, number] => [CX + Math.cos((deg * Math.PI) / 180) * r, CY + Math.sin((deg * Math.PI) / 180) * r];
/** Tile on the coil, `off` tiles outward from the middle of the lane */
const coil = (d: number, off = 0): [number, number] => at(25.4 - (9.6 * (d - 140)) / 360 + off, d);
/** Yaw of somebody at angle `d` who looks towards the core */
const inward = (d: number): number => (Math.atan2(-Math.cos((d * Math.PI) / 180), -Math.sin((d * Math.PI) / 180)) * 180) / Math.PI;

const TOP: BerthLook = { shell: POD.sand, cold: 0 };
const MIDDLE: BerthLook = { shell: POD.mint, cold: 1 };
const DEEP: BerthLook = { shell: POD.blue, cold: 2 };

/** Doors at the back of the niches */
const ROOMS: RoomWish[] = [
  { id: 'wardrobe', at: coil(172, 4.6), w: 2.6, h: 2.5, depth: 3, roomW: 4.4, roomH: 2.9 },
  { id: 'dentist', at: coil(196, 4.6), w: 2.4, h: 2.5, depth: 3.2, roomW: 4.2, roomH: 2.9 },
  { id: 'surgery', at: coil(220, 4.6), w: 3, h: 2.6, depth: 3.6, roomW: 5, roomH: 3 },
  { id: 'story', at: coil(320, 4.6), w: 3, h: 2.5, depth: 3.4, roomW: 5, roomH: 2.9 },
  { id: 'gas', at: coil(404, 4.6), w: 2.6, h: 2.5, depth: 3.2, roomW: 4.6, roomH: 2.9 },
];

function rooms(stage: Stage): void {
  stage.room('wardrobe', (r) => {
    const w = homely(r, { wall: 0x8a9a8c, floor: M.ceramic(0x8f9a94), frame: 0x5a6a64, lamp: 0xffd4a0, proud: 0.42 });
    w.back(shoeCubby(5, 5, 3), -1.2, 0);
    w.back(kitShelf(3, 3), 1, 0);
    for (const [i, z] of [0.5, 1, 1.5, 2, 2.5].entries()) w.left(hangingGown([0x7a4a44, 0x4a6a7a, 0x8a7a44, 0x5a6a4a, 0x6a5a74][i]), z, 1.75);
    for (const [i, z] of [0.6, 1.2, 1.8].entries()) w.right(hangingGown([0x4a6a7a, 0x8a7a44, 0x7a4a44][i]), z, 1.75);
    r.put(slippers(0x8a4a3a), -0.3, -1.1, 12).put(slippers(0x4a6a7a), 0.2, -1.1, -4).put(slippers(0x8a7a44), 0.7, -1.15, 6);
  });
  stage.room('dentist', (r) => {
    const w = homely(r, { wall: 0x7f9a9a, floor: M.ceramic(0x9aa09c), frame: 0x4a6068, lamp: 0xe8f4f0, proud: 0.42, dado: null });
    r.put(dentistChair(), 0, -1.7, 24).put(skeletonModel(), 1.5, -2.5, -30).put(instrumentTrolley(1), -1.2, -1.4, 40);
    w.back(eyeTestChart(), -1.1, 1.2);
    w.back(xrayBox(true), 0.3, 1.35);
    r.put(label('IT WILL ONLY HURT FOR 340 YEARS', 0.6, 1), 0, -r.depth + 0.02, 0, { y: 2.3, solid: false });
  });
  stage.room('surgery', (r) => {
    const w = homely(r, { wall: 0x8c9a86, floor: M.wood(0x6a4e32), frame: 0x4a5a50, lamp: 0xffc588, power: 2.6, proud: 0.42 });
    r.put(ingeChair(), 1.3, -2.3, -28).put(floorLamp(0x8a7a5a), 2, -2.9).put(examinationCouch(0x3f6470), -1.7, -2, 0).put(doctorScales(), -0.6, -3.1);
    w.back(medicineCabinet(true), 0.4, 1.3);
    w.left(xrayBox(true), 1.3, 1.4);
    w.right(heightChart(), 1.1, 0);
    // She ran out of basket some time in year six
    for (const [x, z, q] of [[0.7, -2.9, 0.16], [0.95, -2.7, 0.13], [0.6, -2.6, 0.12], [0.8, -2.8, 0.15], [1.9, -1.7, 0.14], [0.2, -3, 0.17], [0.45, -3.15, 0.13]] as const) r.put(woolBall(0x3f6f9e, q), x, z);
    r.put(woolBall(0x3f6f9e, 0.14), 0.68, -2.78, 0, { y: 0.22, solid: false });
    r.put(sideTable(0x5a3f28), 0.3, -1.9).put(crewMug('Eddo'), 0.3, -1.9, 40, { y: 0.55, solid: false }).put(knitting(0x3f6f9e), 0.35, -1.75, 20, { y: 0.55, solid: false });
  });
  stage.room('story', (r) => {
    const w = homely(r, { wall: 0x6f7f9a, floor: M.wood(0x7a5a3a), frame: 0x8a6a34, lamp: 0xffc070, proud: 0.42 });
    r.put(wingChair(0x8a5a3a), 0, -2.6, 0).put(floorLamp(0x8a7a5a), 1.1, -2.9);
    for (const [x, z, y] of [[-1.1, -1.6, 140], [0.1, -1.3, 180], [1.2, -1.7, 215]] as const) r.put(pimCorner('chair'), x, z, y);
    r.put(teddyBear(), -1.9, -2.7, 40).put(plushSquid(), -1.6, -2.9, 10).put(plushRabbit(0x8a7a6a), 1.9, -2.2, -50).put(teddyBear(0x7a6a5a, 3), 1.6, -1.1, 220);
    w.back(memoryWall(3.2, 1.2, 4), -0.2, 1.5);
    r.put(label('CHAPTER ONE AGAIN. NOBODY AWAKE. READ IT ANYWAY. PATCH', 0.7, 2), -2, -r.depth + 0.02, 0, { y: 1.2, solid: false });
  });
  stage.room('gas', (r) => {
    r.note('nautilus_gas', -0.2, 0.5, { y: 0.03 });
    const w = homely(r, { wall: 0x7a8a90, floor: M.ceramic(0x7d868a), frame: 0x4a5860, lamp: 0xd8ecf4, proud: 0.42, dado: null });
    r.put(labBench(2), -0.9, -2.7).put(fumeCupboard(), 1.4, -2.6).put(filingCabinet(), -2, -1.2, 90);
    w.right(oxygenBottles(4), 1.2, 0);
    w.back(labWhiteboard(), -0.8, 1.4);
    r.put(companyCrate(1, 0.68, 0.72), 0.9, -1.1, 12);
  });
}

/** Everything in the outer niches: `s` stands at the back wall, Z towards the core, about 6 m wide */
function niches(stage: Stage): void {
  const niche = (d: number, cb: (s: Spot) => void): void => void stage.spot(...coil(d, 4.5), inward(d), cb);
  niche(160, (s) => {
    s.put(receptionDesk(2.6), 0, 1.5).put(ticketMachine(), 2.2, 2.2, -20).put(filingCabinet(), -2.1, 0.5).put(visitorChair(0x5a6a4a, 0), 0, 0.6);
    s.put(queueDisplay(), 0, 1.6, 0, { y: 4.2, solid: false, over: true }).cable([[-0.7, 4.2, 1.6], [-0.7, 9, 0.6]], 0.02).cable([[0.7, 4.2, 1.6], [0.7, 9, 0.6]], 0.02);
    s.note('nautilus_queue', -1.5, 2.1, { y: 0.02 });
    s.put(crewMug('Mags'), 0.8, 1.5, 30, { y: 1.12, solid: false });
  });
  niche(172, (s) => s.put(waitingSeats(4, 0x5f7b72), -2.4, 1.3, 50).put(magazineRack(), -1.6, 0.4).put(laundryHamper(0x8a6a5a), 2.3, 0.8, -20).put(sshStand(), 2.2, 2.4, -10));
  niche(184, (s) => {
    s.put(memoryWall(4.4, 2.2, 1), 0, 0.02, 0, { y: 0.4 });
    s.put(visitorChair(0x7a4a3a, 1), -0.9, 1.7, 170).put(visitorChair(0x4a5a6a, 2), 0.5, 1.6, 190).put(floorLamp(0x8a7a5a), 2, 0.7);
  });
  niche(208, (s) => s.put(gurney(0x3f6470, true), -1.6, 1.2, 80).put(wheelchair(0x4a3020, 0x3f6f9e), 1.4, 1.2, -30).put(crutches(), 2.2, 0.2).put(dripStand(2), 0.2, 0.7));
  niche(220, (s) => {
    s.put(waitingSeats(3, 0x5a6a7a), 2.6, 1.6, -50).put(foldingScreen(0x7f9a8c), -2.4, 1.4, 40);
    s.put(quietSign(), -2, 0, 0, { y: 2.8, solid: false });
  });
  niche(232, (s) => {
    for (const [i, x] of [-1.7, 0, 1.7].entries()) s.put(lyingPod(i * 3 + 1, POD.sand), x, 1.5, 0).put(readThisFirst(), x + 0.5, 2.3, 20 - i * 14, { y: 0.96, solid: false });
    s.put(bedsideCabinet(0x7f8a80, true), 0.85, 0.5).put(wakeUpKit(0x7a4a44), -0.85, 2.3, 10).put(wakeUpKit(0x4a6a7a), 0.85, 2.4, -6);
  });
  niche(244, (s) => {
    s.put(kitShelf(5, 3), 0, 0.02).put(overbedTable(true), -1.5, 1.8, 30).put(waterCooler(), 2.3, 0.6, -20).put(slippers(0x8a4a3a), 0.6, 1.5, 180);
  });
  niche(256, (s) => s.put(podLift(9, 5.4, 4, POD.sand), 0, 1.4).put(podTrolley(true, 7, POD.sand), 2.1, 2.2, 60).put(wetFloorSign(4), -1.8, 2.2, 20));

  niche(296, (s) => {
    s.put(openPod(POD.mint), -1.4, 0.05).put(cryoPod(5, POD.mint), 0, 0.05).put(cryoPod(2, POD.mint), 1.4, 0.05);
    s.put(slippers(0x7a4a44), 0, 1.2).put(slippers(0x4a6a7a), 1.4, 1.2).put(sideTable(0x5a3f28), 2.4, 0.6);
  });
  niche(308, (s) => {
    pim(s);
    // Number one of the four hundred, and something to look at while one is still half asleep
    if (stage.mended) s.actor(rocketMobile(), 0, 1.2, 0, (o, t) => void (o.rotation.y = t * 0.16), { y: 4.4, over: true }).light(0, 3.4, 1.6, 0xffb860, 3, 7);
  });
  niche(332, (s) => {
    // The first one of all, and the rope one is not supposed to step over
    s.put(oldPod(6), 0, 0.3).put(sshStand(), 1.7, 1.8, -14);
    for (const x of [-1.5, 1.5]) s.put(pottedPlant('palm', 0.22, 0x4a5a64, x > 0 ? 1 : 2), x, 0.5);
    s.put(label('NUMBER ONE. STILL ASLEEP. WELL DONE. PATCH', 0.6, 3), 0, 2, 0, { y: 0.03, tip: -78, solid: false });
    s.light(0, 3.2, 2.2, 0xffd0a0, 1.6, 6, [0, -0.7, -1]);
  });
  niche(344, (s) => {
    s.put(crackedPod(POD.mint), -1.3, 0.05).put(cryoPod(8, POD.mint), 0.1, 0.05).put(burstPipe(true), 2.2, 0.2);
    s.put(brokenGlass(0.8, 2), -1.2, 1.3).put(resinFloor(2.2, 1.8, 4), -1.9, 1.6, 0, { solid: false });
  });
  niche(356, (s) => {
    s.put(unnamedPod(), 0, 0.05).put(companyCrate(1, 0.68, 0.72), 1.7, 0.6, 4).put(companyCrate(1, 0.68, 0.72), 1.72, 0.6, 1, { y: 0.68, solid: false });
    s.note('nautilus_plate', 0, 0.46, { y: 1.35, wall: true });
    s.put(companyCamera(), -1.9, 0.02, 20, { y: 3.4, solid: false });
  });
  niche(380, (s) => s.put(improvisedBarricade(2.6), -0.4, 2.2, 8).put(shellCasings(2), 0.4, 1).put(scorchMark(1.4), 1.6, 2.4).put(brokenFurniture(1), 2, 0.8, 40));
  niche(404, (s) => s.put(nitrogenDolly(), 2.3, 1, -30).put(dewarFlask(true), -2.2, 0.8).put(dewarFlask(false), -2.6, 1.5).put(oxygenBottles(4), -1.7, 0.05));
}

/** Pim's berth. The deck in front of it is worn right through the varnish, in the width of one small robot. */
function pim(s: Spot): void {
  s.put(childPod(9, 0xb08a34, true), 0, 0.05);
  s.put(cryoPod(3, POD.mint), -1.45, 0.05).put(cryoPod(4, POD.mint), 1.45, 0.05);
  s.put(pimCorner('chair'), 0.75, 1.35, 160).put(plushRabbit(0x8a7a6a), 0.78, 1.32, 175, { y: 0.32, solid: false });
  s.put(pimCorner('rocket'), -0.8, 1.3, 30);
  // Small standing easel beside the pod so Pim's drawing sits on timber instead of air
  const easel = new Model();
  const pine = M.wood(0x8a6842, { wear: 0.55 });
  for (const x of [-0.26, 0.26]) {
    easel.box(0.036, 1.62, 0.036, pine, { at: [x, 0.02, 0], bevel: 0.005 });
    easel.box(0.05, 0.034, 0.36, pine, { at: [x, 0, 0], bevel: 0.006 });
  }
  easel.box(0.74, 0.58, 0.022, M.wood(0x9a7a52, { wear: 0.65, rough: 0.9 }), { at: [0, 0.98, 0], bevel: 0.004 });
  for (const y of [0.96, 1.56]) easel.box(0.78, 0.032, 0.04, pine, { at: [0, y, 0.005], bevel: 0.005 });
  easel.box(0.56, 0.24, 0.02, pine, { at: [0, 0.54, 0], bevel: 0.005 });
  easel.box(0.08, 0.028, 0.032, M.steel(0x8a9092), { at: [0, 1.53, 0.016], bevel: 0.004 });
  easel.solid(0.76, 1.62, 0.36);
  s.spot(0.78, 0.68, -16, (e) => {
    e.put(easel, 0, 0);
    // CrewNotes adds +0.05 along the normal, so -0.034 puts the sheet flush on the +0.011 board face
    e.note('nautilus_pim', 0, -0.034, { y: 1.27, wall: true });
    e.put(label('VISITING HOURS: ALL OF THEM', 0.46, 0), 0, 0.012, 0, { y: 0.66, solid: false });
  });
  s.reel(forgottenCamera(), -3.3, 4.7, [0.3, 2.3]);
  s.light(0, 2.4, 1.6, 0xffc070, 1.5, 4.5);
  for (let i = 0; i < 9; i++) s.lay(wornTrack, Math.sin(i * 0.24) * 0.5, 1.5 + i * 1.12, 0.66, (Math.atan(Math.cos(i * 0.24) * 0.12) * 180) / Math.PI);
}

/** Inge's scarf, from her door to the core: one row for every sleeper */
function theScarf(stage: Stage): void {
  const line: Array<[number, number]> = [coil(220, 5.2), coil(220.6, 4.2), coil(222, 3.2)];
  for (let d = 225; d <= 598; d += 1.5) line.push(coil(d, 2 + 0.45 * Math.sin(d * 0.21) + 0.3 * Math.sin(d * 0.53)));
  line.push(at(11.9, 252), at(10.6, 264), at(8.4, 272), at(7.2, 268), at(6.9, 256), at(6.8, 244), at(6.9, 232), at(7.2, 224));
  follow(stage, line, 0.9, ({ s, len, climb, i, n }) => {
    const stairs = Math.abs(climb) > 2;
    // Where it has been kicked, or where somebody small has lifted it to mop under it
    const ripple = !stairs && (i * 37) % 11 === 3 ? 0.1 : 0;
    s.put(scarf(Number(len.toFixed(1)), ripple), 0, 0, 0, { y: stairs ? 0.09 : 0, roll: climb, solid: false });
    if (i === n - 1) s.put(tassels(), len, 0, 0, { solid: false });
  });
}

/** The rail that carried forty thousand berths to their places, with the last few still on it */
function rail(stage: Stage): void {
  const line: Array<[number, number]> = [];
  for (let d = 150; d <= 594; d += 3) line.push(coil(d, -1.1));
  const UP = 8.4;
  follow(stage, line, 3, ({ s, len, climb, i }) => {
    const p = s.world(0, 0, 0);
    const level = Math.abs(climb) < 1 && i % 2 === 0;
    s.put(podRail(Number(len.toFixed(1)), level ? Number((17.2 - UP - p.y).toFixed(1)) : 0), 0, 0, 0, { y: UP, roll: climb, solid: false, over: true });
    if (level && i % 4 === 2) s.put(podOnRail(i % 7, p.y > 3.6 ? POD.sand : p.y > 1.2 ? POD.mint : POD.blue), 1.2, 0, (i * 29) % 40 - 20, { y: UP, solid: false, over: true });
  });
}

/** What stands in the middle of the road: never wider than 3 m, so that anything can pass on both sides */
function islands(stage: Stage): void {
  const isle = (d: number, cb: (s: Spot) => void): void => void stage.spot(...coil(d, -0.2), inward(d), cb);
  const seats = (s: Spot, color: number): void => {
    s.put(waitingSeats(4, color), 0, 0.55).put(waitingSeats(4, color), 0, -0.55, 180);
    s.put(pottedPlant('palm', 0.24, 0x6a5a44, 3), 1.9, 0).put(pottedPlant('spider', 0.2, 0x4a5a64, 5), -1.9, 0);
  };
  const ward = (s: Spot, shell: number, n: number): void => {
    for (let i = 0; i < 3; i++) s.put(lyingPod((n * 5 + i * 4) % 12, shell), (i - 1) * 1.7, 0, i % 2 ? 180 : 0);
    s.put(sleepConsole(), 3.2, 0, 90).put(visitorChair([0x7a4a3a, 0x4a5a6a, 0x5a6a4a][n % 3], n % 4), -3, 0.4, 100);
    s.put(aisleSign(n, ['Early risers', 'Families', 'Snorers', 'Light sleepers', 'Do not disturb', 'Bakers, up at four'][n % 6]), 0, 0, 0, { y: 6.2, solid: false, over: true });
    s.light(0, 5.2, 0, 0xcfeaf6, 1.6, 8);
  };
  const cold = (s: Spot, n: number): void => {
    s.put(nitrogenTank(n % 2 ? 4 : 5), -1.1, 0, n * 40).put(nitrogenTank(n % 2 ? 5.5 : 3), 0.8, 0.2, n * 70).put(coldVent(1.6, 0.9), 2.7, 0).put(nitrogenDolly(), -2.6, 0.5, n * 50);
    for (const [x, z, w] of [[-1, 0.8, 3], [0.8, -0.9, 2.4], [2.8, 0.2, 2.6]] as const) s.lay(floorFrost((n % 2) as 0 | 1), x, z, w, n * 60);
    s.vent(2.7, 0.1, 0);
    s.light(2.7, 0.5, 0, 0x8fd4ff, 1.2, 5).light(0, 3, 1.4, 0xbfe4f6, 1.2, 6);
  };
  const lone = (s: Spot, n: number, shell: number): void => {
    s.put(podTrolley(n % 2 === 0, n, shell), 0, 0, 70 + n * 23).put(laundryHamper([0x8a6a5a, 0x5a6a7a][n % 2]), 2.2, 0.4, n * 40).put(dripStand(1 + (n % 2)), -1.9, 0.6);
    if (n % 2) s.put(gurney(0x3f6470, true), 0.2, -1.2, 84);
  };
  /** Number of the ward on the deck, as large as a car */
  const number = (d: number, n: number): void => void stage.spot(...coil(d, 0), inward(d)).lay(aislePaint(n), 0, 0, 3.4, 90, { tint: 0xa8b4b0 });
  [160, 172, 199, 226, 247, 266].forEach((d, i) => number(d, i + 1));
  [303, 322, 345, 372, 408].forEach((d, i) => number(d, i + 7));
  [440, 462, 486, 515, 546, 573].forEach((d, i) => number(d, i + 12));
  isle(152, (s) => seats(s, 0x5f7b72));
  isle(166, (s) => ward(s, POD.bone, 0));
  isle(192, (s) => lone(s, 4, POD.sand));
  isle(222, (s) => ward(s, POD.sand, 6));
  isle(314, (s) => lone(s, 3, POD.mint));
  isle(366, (s) => lone(s, 6, POD.mint));
  isle(180, (s) => ward(s, POD.sand, 1));
  isle(236, (s) => seats(s, 0x7a5a44));
  isle(254, (s) => ward(s, POD.bone, 5));
  isle(296, (s) => ward(s, POD.mint, 2));
  isle(330, (s) => ward(s, POD.mint, 3));
  isle(352, (s) => ward(s, POD.bone, 4));
  isle(402, (s) => s.put(brokenFurniture(2), 0, 0, 30).put(lyingPod(6, POD.mint), 1.6, 0.2, 24).put(rubbleHeap(1.6, 3), -1.4, 0.2));
  [452, 478, 508, 538, 566].forEach((d, i) => isle(d, (s) => cold(s, i)));
  isle(522, (s) => {
    s.put(frozenMop(), 0, 0).put(wetFloorSign(1), 1, 0.4, -20);
    s.lay(floorFrost(0), 0, 0, 3);
    s.put(label('WET FLOOR. CORRECTION: HARD FLOOR', 0.6, 2), 1.05, 0.9, -20, { y: 0.02, tip: -80, solid: false });
  });
}

function lake(stage: Stage): void {
  const W = -1.6;
  for (const [i, d] of [304, 328, 352, 376].entries()) {
    stage.spot(...at(14.4 - i * 0.35, d), 0, (s) => {
      s.put(berthTower(6, [POD.blue, POD.mint, POD.blue, POD.bone][i], i + 1, stage.mended), 0, 0, i * 20, { y: W - 0.1 });
      s.light(0, W + 1.2, 3, 0x58c8ff, 1.4, 7).light(0, W + 1.2, -3, 0x58c8ff, 1.4, 7);
      // Over the lake to the core go the lines that keep them all asleep
      const to = stage.spot(CX, CY).world(0, 0, 0);
      const from = s.world(0, 0, 0);
      const [dx, dz] = [from.x - to.x, from.z - to.z];
      const far = Math.hypot(dx, dz);
      /** `r` metres from the core on the line to this tower, `side` metres off it, in the axes of the spot */
      const on = (r: number, side: number, y: number): [number, number, number] => [(dx / far) * r - (dz / far) * side - dx, y, (dz / far) * r + (dx / far) * side - dz];
      for (const k of [-0.6, 0.6]) {
        const skin = k * (i % 2 ? 1 : -1) > 0 ? M.stone(0xa9bcc6, { rough: 0.9 }) : M.rubber(0x30363a);
        s.cable([on(far, k, 16.2), on((far + 9.4) / 2, k, 15.2), on(9.4, k * 1.6, 16.6)], 0.12, skin);
        s.cable([on(9.4, k * 1.6, 16.6), on(7.4, k * 1.8, 9.5), on(5.6, k * 1.6, 3.4), on(4.5, k, 0.5)], 0.12, skin);
      }
      if (i === 1) s.put(paperRocket(0xd8c070), 2.45, 0.4, 60, { y: W - 0.1 + 2.6 + 4 * 2.36 + 0.03, solid: false });
    });
  }
  // The heron stands where a heron would
  stage.spot(...at(10.2, 318), inward(318) + 60, (s) => s.put(scrapAnimal('heron'), 0, 0, 0, { y: W, scale: 1.5, solid: false }));
  for (let i = 0; i < 34; i++) {
    const south = i % 4 === 3;
    const d = south ? 72 + ((i * 47) % 46) : 298 + ((i * 53) % 88);
    const r = south ? 9.6 + ((i * 29) % 20) * 0.14 : 10 + ((i * 31) % 26) * 0.25;
    stage.spot(...at(r, d), i * 67).put(iceFloe([0.7, 1.1, 1.6][i % 3], i % 9), 0, 0, 0, { y: W, solid: false });
  }
}

function heart(stage: Stage): void {
  const mid = stage.spot(CX, CY, 0);
  arc(mid, 14.4, 26, 122, 4, (s, i) => {
    s.put(sleepConsole(), 0, 0, i % 2 ? 8 : -8);
    if (i === 1) s.put(knitting(0x3f6f9e), 0.3, 0.1, 30, { y: 1.06, solid: false });
    if (i % 2) s.put(visitorChair(0x4a5a6a, 0), 0.2, 1.2, 175);
  });
  // Chairs at the water, looking out over everybody
  arc(mid, 23.6, 316, 352, 5, (s, i) => {
    s.put(visitorChair([0x7a4a3a, 0x5a6a4a, 0x4a5a6a][i % 3], i === 2 ? 3 : 0), 0, 0, 180 + ((i * 17) % 20) - 10);
    if (i === 3) s.put(sideTable(0x5a3f28), 0.9, 0).put(crewMug('Inge', false), 0.9, 0, 20, { y: 0.55, solid: false });
  });
  for (const a of [22, 58, 128, 152]) arc(mid, 24.4, a, a, 1, (s) => s.put(nitrogenTank(a % 4 ? 5 : 6), 0, 0, a).put(coldRiser(3, 0.09), 1.1, -0.2));
  arc(mid, 17, 300, 300, 1, (s) => {
    s.put(bellPost(), 0, 0).put(bellBracket(), 0, 0.066, 0, { y: 1.25, solid: false });
    s.bell(wallBell(), wallClapper(), 0, 0.266, 0, { drop: 0.31, mouth: 0.155, play: 0.15 }, { y: 1.62 });
    s.put(label('RING WHEN WE ARE THERE. NOT BEFORE. I HAVE POLISHED IT 10 400 TIMES. PATCH', 0.8, 1), 0.9, 0.3, 0, { y: 0.03, tip: -76, solid: false });
  });
  stage.wall(...at(11, 204), 2.6, (w) => {
    w.put(chargingNook(), 0, 0.5);
    w.note('nautilus_scarf', 1.3, 0.5, { y: 1.4, wall: true });
    w.light(0, 2.6, 1.6, 0xffb871, 1.4, 5);
  });
}

/**
 * What they dream, drawn in the air over the walk by a lamp in every ward. The drawings sway, and they shiver as long as
 * there is shooting: forty thousand people hear it in their sleep.
 */
function dreams(stage: Stage): void {
  const uneasy = (t: number, k: number): number => Math.sin(t * 9 + k) * 0.05 + Math.sin(t * 23 + k * 2) * 0.025;
  /** Dream `k` in ward `d`, `up` metres over the deck, its lamp at `lamp`. Both look down the coil, to whoever comes up */
  const dream = (k: number, d: number, up: number, lamp: number, color: number, o: { off?: number; turn?: number; card?: number; lampOff?: number } = {}): void => {
    stage.spot(...coil(d, o.off ?? 1.1), -d + (o.turn ?? 0), (s) => {
      s.actor(DREAM_OF[k](), 0, 0, 0, (g, t, _dt, view) => {
        const fear = view.alert * uneasy(t, k);
        g.rotation.y = Math.sin(t * 0.21 + k * 1.7) * 0.42 + fear;
        g.rotation.z = Math.sin(t * 0.33 + k) * 0.05 + fear * 0.6;
        g.position.y = Math.sin(t * 0.5 + k * 2.3) * 0.28 + fear;
      }, { y: up, over: true, scale: 1.3 });
      s.light(0, up + 2, 0, color, 1.5, 9);
    });
    stage.spot(...coil(lamp, o.lampOff ?? -0.2), -lamp + (o.card ?? 0), (s) => s.put(dreamLamp(k), 0, 0));
  };
  dream(0, 173.5, 4.4, 170, 0xffb0a0);
  dream(1, 199, 5.2, 195.4, 0xc4e8ff);
  dream(2, 243.5, 4.8, 239, 0xffb0b8);
  dream(3, 263, 4.6, 258.4, 0xffbe62);
  dream(4, 322, 4.2, 318, 0xffbe62);
  dream(5, 342, 4.6, 347.6, 0xbca4ff, { card: 180 });
  dream(6, 411, 4.2, 405.6, 0x86c4ff, { off: 0.9 });
  dream(8, 463, 4.8, 456.5, 0xffa8b8);
  dream(9, 576, 4.6, 570.5, 0xffbe62, { off: 0.6 });

  // Where the night nurse sits, with the book
  stage.spot(...coil(318, -0.2), -318, (s) => {
    s.put(visitorChair(0x4a5a6a, 1), -1.5, -0.2, 20).put(sideTable(0x5a3f28), -2.3, 0.1).put(crewMug('Inge', false), -2.42, -0.06, 30, { y: 0.55, solid: false });
    s.note('nautilus_dreams', -2.2, 0.2, { y: 0.56 });
  });

  // The whale swims round the towers of berths: out along the water before the core, home along the walk
  const mid = stage.spot(CX, CY, 0);
  const SIZE = 1.2;
  const swim = (u: number): [number, number] => {
    // A long loop with round ends, in tiles from the core and degrees round it
    const [near, far, from, to] = [11.3, 16.2, 302, 376];
    const [r0, q] = [(near + far) / 2, (far - near) / 2];
    const straight = (((to - from) * Math.PI) / 180) * r0;
    const turn = Math.PI * q;
    let s = (((u % 1) + 1) % 1) * 2 * (straight + turn);
    const place = (along: number, r: number): [number, number] => {
      const a = (from * Math.PI) / 180 + along / r0;
      // The towers stand a little nearer to the core one after the other, and so does the loop round them
      const out = (r + ((straight / 2 - along) / straight) * 1.02) * 3.2;
      return [Math.cos(a) * out, Math.sin(a) * out];
    };
    if (s < straight) return place(s, near);
    s -= straight;
    if (s < turn) return place(straight + Math.sin(s / q) * q, r0 - Math.cos(s / q) * q);
    s -= turn;
    if (s < straight) return place(straight - s, far);
    s -= straight;
    return place(-Math.sin(s / q) * q, r0 + Math.cos(s / q) * q);
  };
  mid.actor(dreamWhale(), 0, 0, 0, (g, t, _dt, view) => {
    const u = t / 95;
    const [x, z] = swim(u);
    const [x2, z2] = swim(u + 0.012);
    // The scale of an actor also stretches the way it moves: without this the whale swims right through the towers
    g.position.set(x / SIZE, Math.sin(t * 0.37) * 0.9 + view.alert * uneasy(t, 7), z / SIZE);
    // It is drawn with its nose along X
    g.rotation.set(Math.sin(t * 0.3) * 0.08, Math.atan2(-(z2 - z), x2 - x), Math.cos(t * 0.37) * 0.09, 'YXZ');
  }, { abs: 7.2, over: true, scale: SIZE });
  mid.actor(dreamShoal(14.5, 58), 0, 0, 0, (g, t, dt, view) => {
    g.rotation.y -= dt * (view.alert ? 0.34 : 0.09);
    g.position.y = Math.sin(t * 0.4) * 0.4;
  }, { abs: 10.6, over: true });
  arc(mid, 23.2, 359, 359, 1, (s) => s.put(dreamLamp(7), 0, 0));
}

function trouble(stage: Stage): void {
  cradle(stage, ...coil(368, 4.6), { size: 2.2, seed: 6 });
  stage.wall(16.4, 49, 2, (w) => w.put(collapsedCeiling(2), 0, 1.2).put(brokenFurniture(0), 1.8, 1.4, 50));
  stage.wall(12, 51.6, 2, (w) => w.put(rubbleHeap(1.6, 2), 0, 1.1));
  stage.spot(13, 43.4, 0, (s) => s.put(slimePool(1.6, 1.2, 3), 0, 0, 0, { solid: false }).put(paperLitter(1.4, 3), 2, 1));
  stage.wall(61, 44.6, 2, (w) => w.put(rubbleHeap(1.6, 5), 0, 1).put(brokenFurniture(2), 1.8, 1.3, 20));
  stage.spot(57.6, 38, 0, (s) => s.put(slimePool(1.4, 1, 5), 0, 0, 0, { solid: false }));
}

const WARM_THINGS: WallThing[] = [
  (w, _x, i) => w.put(visitorChair([0x7a4a3a, 0x4a5a6a, 0x5a6a4a][i % 3], i % 4), 0, 0.42, i * 9 - 10),
  (w, _x, i) => w.put(gurney(0x3f6470, i % 2 === 0), 0, 0.5, 90),
  (w) => w.put(waterCooler(), 0, 0.3),
  (w, _x, i) => w.put(laundryHamper([0x8a6a5a, 0x5a6a7a][i % 2]), 0, 0.42, i * 31),
  (w, _x, i) => w.put(shoes([0x5a3a24, 0x23282c, 0x7a3a34][i % 3], i % 3), -0.2, 0.3, 170).put(shoes([0x4a5a6a, 0x6a5a34][i % 2], (i + 1) % 3), 0.2, 0.32, 186),
  (w) => w.put(magazineRack(), 0, 0.3),
  (w, _x, i) => w.put(instrumentTrolley(1 + (i % 3)), 0, 0.42, i * 13),
  (w) => w.put(wheelchair(0x4a3020, 0x8a6a3a), 0, 0.55, 14),
];
const COOL_THINGS: WallThing[] = [
  (w, _x, i) => w.put(visitorChair([0x7a4a3a, 0x4a5a6a, 0x5a6a4a][i % 3], i % 4), 0, 0.42, i * 9 - 10),
  (w, _x, i) => w.put(oxygenBottles(2 + (i % 3)), 0, 0.02),
  (w) => w.put(nitrogenDolly(), 0, 0.5, 24),
  (w, _x, i) => w.put(dewarFlask(i % 3 === 0), -0.3, 0.4).put(dewarFlask(false), 0.32, 0.36),
  (w) => w.put(dripStand(1), 0, 0.4),
  (w, _x, i) => w.put(slippers([0x8a4a3a, 0x4a6a7a, 0x8a7a44][i % 3]), 0, 0.3, 4),
];
const COLD_THINGS: WallThing[] = [
  (w, _x, i) => w.put(iceDrift(2.2, 0.5, i % 5), 0, 0),
  (w, _x, i) => w.put(iceDrift(1.6, 0.8, i % 5), 0, 0).put(dewarFlask(false), 0.7, 0.5),
  (w, _x, i) => w.put(dewarFlask(i % 2 === 0), -0.3, 0.42).put(dewarFlask(false), 0.36, 0.4),
  (w) => w.put(nitrogenDolly(), 0, 0.55, -20),
  (w, _x, i) => w.put(iceDrift(2.6, 0.35, i % 5), 0, 0),
];

export const nautilus: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'checker', colors: [0x2f4a56, 0x8f9a96] },
    plaza: { name: 'lino', colors: [0x7d8a80, 0x8d968a] },
    cryo: { name: 'terrazzo', colors: [0x6f8288, 0x3f5a64] },
    smelter: { name: 'ice' },
    sanctum: { name: 'hex', colors: [0x7f949c, 0x274450] },
    bridge: { name: 'tread' },
  },
  edges: { face: { name: 'glazed', colors: [0x3f5f6c] }, cap: 0x8a979c, nosing: 0x9aa6aa, glow: 0.16 },
  rooms: ROOMS,
  dust: 0.2,
  mood: {
    hemiSky: 0x7ea6c4, hemiGround: 0x223440, hemi: 0.38,
    keyColor: 0xbfe2fa, key: 0.45, rimColor: 0x4cb4ff, rim: 0.3,
    fogColor: 0x101e28, fogDensity: 0.0052, haze: 0.006,
    lampColor: 0xcfeaf6, lampAccent: 0xffb871, lamp: 0.42,
    env: { top: 0x7fa4b8, side: 0x42606e, floor: 0x141e26, intensity: 0.44 },
    grade: { shadows: 0x081a26, highlights: 0xfff0dc, saturation: 1.02, contrast: 1.12, exposure: 1 },
  },
  *dress(stage) {
    const row = (b: { baseY: number }): BerthLook => (b.baseY > 3.6 ? TOP : b.baseY > 1.2 ? MIDDLE : DEEP);
    yield berthWalls(stage, { look: stage.mended ? (b) => ({ ...row(b), lit: true }) : row });
    yield rooms(stage);
    yield niches(stage);
    stage.spot(...at(21.5, 205), inward(205) + 180, (s) => s.put(frostDoor(12.6), 0, 0));
    yield rail(stage);
    yield islands(stage);
    yield lake(stage);
    yield heart(stage);
    yield dreams(stage);
    yield trouble(stage);
    stage.spot(...coil(490, 2.4), inward(490), (s) => patchWasHere(s, 0, 0, 1));
    yield theScarf(stage);
    const over = ductCeiling(stage, { level: 'hall', paint: 0x26313a, duct: 0x8398a4, pipes: [0x9fb2bc, 0x5f7480, 0xb0c0c8], glow: 0xcfeaf6 });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, WARM_THINGS, { every: [2, 4], z: 0.44, where: (b) => b.baseY > 3.6 });
    yield alongWalls(stage, COOL_THINGS, { every: [2, 4], z: 0.44, where: (b) => b.baseY > 1.2 && b.baseY < 3.6 });
    yield alongWalls(stage, COLD_THINGS, { every: [1, 2], z: 0.44, where: (b) => b.baseY <= 1.2 });
  },
};
