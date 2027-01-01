import { coldVent, dewarFlask, floorFrost, iceDrift, knitting, nitrogenDolly, nitrogenTank, quietSign, sleepConsole, sshStand, ticketMachine, visitorChair, woolBall } from '../props/cryoDeck';
import { iceFloe } from '../props/coil';
import { POD, lyingPod } from '../props/cryo';
import { brokenFurniture, collapsedCeiling, improvisedBarricade, overturnedTrolley, rubbleHeap, shellCasings } from '../props/damage';
import { resinFloor, slimePool } from '../props/hive';
import { teddyBear } from '../props/hiveNests';
import { floorLamp, sideTable } from '../props/home';
import { bornBoard, cargoXray, cot, frozenFountain, pulseWall, treeTub } from '../props/hospital';
import { brokenGlass, paperLitter } from '../props/markingsWear';
import { anaestheticMachine, autoclave, centrifuge, deconShower, eyeTestChart, filingCabinet, fumeCupboard, incineratorChute, ingeChair, labBench, labGlassware, magazineRack, microscope, operatingTable, quarantineDoor, receptionDesk, robotRepairCorner, sampleFridge, skeletonModel, specimenJar, sterileStorage, theatreLamp, vitalMonitor, waitingSeats, waterCooler, xrayBox } from '../props/medicalLab';
import { bedsideCabinet, crutches, defibrillator, doctorScales, dripStand, examinationCouch, firstAidBox, foldingScreen, gurney, heightChart, hospitalBed, instrumentTrolley, laundryHamper, medicineCabinet, overbedTable, oxygenBottles, scrubSink, stretcher, surgeonsTools, wardCurtain, wardSign, wheelchair } from '../props/medicalWard';
import { coatStand, companyCamera, companyCrate, officeFiling, woodenDesk } from '../props/office';
import { label } from '../props/patch';
import { crewMug, paperRocket, pimCorner, pimDrawing } from '../props/people';
import { tree } from '../props/plantTrees';
import { posterCase } from '../props/posters';
import { scrapAnimal } from '../props/scrapAnimals';
import { plushRabbit } from '../props/sleeper';
import { globeLamp, litterBin, parkBench } from '../props/streetFurniture';
import { M } from '../stage/matter';
import type { Spot, Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { burrowGrowth } from '../walls/burrow';
import { ductCeiling, resinCeiling, vaultCeiling } from '../walls/ceilings';
import { clinicWalls } from '../walls/clinic';
import { STYLED } from '../walls/kit';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, chargingNook, cradle, homely, patchWasHere } from './scenes';
import { openShop, shopRoom } from './shops';

/**
 * Cryo Med-Bay: the ship's hospital. Sixty-four patients at most and never more than nine at once, so it had time to
 * get personal. North, up the stairs: the wards. South, down the stairs and under a roof: theatre, laboratory and the
 * door nobody had the key for. In the middle the winter garden, where the cold got in and stopped the fountain.
 */

const CX = 32;
const CY = 26.5;
const at = (r: number, deg: number): [number, number] => [CX + Math.cos((deg * Math.PI) / 180) * r, CY + Math.sin((deg * Math.PI) / 180) * r];
const inward = (d: number): number => (Math.atan2(-Math.cos((d * Math.PI) / 180), -Math.sin((d * Math.PI) / 180)) * 180) / Math.PI;

const SHOPS = [
  shopRoom('pharmacy', 'pharmacy', ...at(12.6, 246), { h: 2.6 }),
  shopRoom('cafe', 'cafe', ...at(12.6, 294), { h: 2.6 }),
  shopRoom('flowers', 'flowers', ...at(12.6, 84), { h: 2.6 }),
];
const ROOMS: RoomWish[] = [
  { id: 'nursery', at: at(15.6, 291), w: 4.2, h: 1.5, sill: 0.95, floor: 0, depth: 3.6, roomW: 5.6, roomH: 2.9 },
  { id: 'office', at: at(23.4, 314), w: 2.6, h: 2.5, depth: 3.6, roomW: 5, roomH: 2.9 },
  { id: 'store', at: at(23.4, 124), w: 2.4, h: 2.4, depth: 3, roomW: 4.4, roomH: 2.7 },
];

function rooms(stage: Stage): void {
  stage.room('nursery', (r) => {
    const w = homely(r, { wall: 0x8fa79a, floor: M.wood(0x7a5a3a), frame: 0xa39a80, lamp: 0xffd0a0, power: 2.4, proud: 0.28 });
    // Four cots, and only one of them was ever used
    for (const [i, x] of [-1.8, -0.6, 0.6, 1.8].entries()) r.put(cot([0x8fb0bc, 0xb08a7a, 0xc8a84a, 0x8a9a7a][i], i === 2), x, -1.2, 180);
    w.back(bornBoard(), 0, 1.8);
    w.left(pimDrawing(1), 1.4, 1.5);
    r.put(teddyBear(), 2.4, -3, -20).put(floorLamp(0xb08a4a), -2.3, -3.1).put(pimCorner('chair'), -1.4, -2.8, 20);
  });
  stage.room('office', (r) => {
    const w = homely(r, { wall: 0x7f927f, floor: M.wood(0x6a4e32), frame: 0x4a5a50, lamp: 0xffc588, power: 2.4, proud: 0.28 });
    r.put(woodenDesk(1.5), 0.6, -2.4, 180).put(ingeChair(), -1.4, -2.4, 30).put(officeFiling(1), 2, -3.1).put(coatStand(), -2.1, -3.2);
    r.put(knitting(0x3f6f9e), 0.3, -2.3, 30, { y: 0.78, solid: false }).put(woolBall(0x3f6f9e, 0.12), 0.9, -2.2, 0, { y: 0.78, solid: false }).put(crewMug('Tomas'), 1.1, -2.6, 20, { y: 0.78, solid: false });
    for (const [x, z] of [[-0.4, -1.4], [-0.2, -1.6], [-0.55, -1.7]] as const) r.put(woolBall(0x3f6f9e, 0.13), x, z);
    w.back(cargoXray(), -0.3, 1.6);
    w.back(eyeTestChart(), 1.2, 1.3);
    r.note('cryo_cargo', 0.4, 0.5, { y: 0.03 });
  });
  stage.room('store', (r) => {
    homely(r, { wall: 0x6f7d80, floor: M.ceramic(0x767f80), frame: 0x4a5860, lamp: 0xc8e0ea, power: 1.3, proud: 0.28, dado: null });
    // Somebody's private deliveries, stacked with a ruler
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - i; k++) r.put(companyCrate(1, 0.68, 0.72), -1.2 + k * 1.1 + i * 0.3, -2.4, 0, { y: i * 0.68, solid: false });
    r.put(companyCamera(), 1.6, -r.depth + 0.02, 0, { y: 2.3, solid: false });
  });
}

/** Bay on the outside of an arc: a spot in its middle, and its wall 6 m away all round. Angle 0 looks out of the bay's back wall. */
const NICHE = 6.08;
const inNiche = (stage: Stage, d: number, cb: (s: Spot) => void): void => void stage.spot(...at(21.4, d), inward(d), cb);
/** `n` spots along the wall of a niche from angle `a0` to `a1` (0 = its back), `off` metres from the wall, each facing its middle */
function round(s: Spot, a0: number, a1: number, n: number, off: number, cb: (t: Spot, i: number) => void): void {
  arc(s, NICHE - off, a0 - 90, a1 - 90, n, (t, i) => cb(t, i));
}

/** Ward: beds round the wall with their heads to it, a curtain between every two */
function beds(s: Spot, a0: number, a1: number, states: Array<'made' | 'unmade' | 'bare' | 'curtain'>, cloths: number[]): void {
  round(s, a0, a1, states.length, 0.55, (t, i) => {
    const shut = states[i] === 'curtain';
    const cloth = cloths[i % cloths.length];
    t.put(hospitalBed(shut ? 'made' : (states[i] as 'made'), 0xa6aca2, cloth, i % 4), 0, 1.12).put(bedsideCabinet(0x7f9a8c, i % 2 === 0), 0.82, 0.3);
    t.light(0, 2, 0.8, 0xffd8a8, 0.8, 3.4);
    if (shut) {
      t.put(wardCurtain(2, 0.05, cloths[(i + 1) % cloths.length], 0), 0, 2.4, 0, { solid: false });
      t.spot(-1.05, 1.3, 90).put(wardCurtain(2.2, 0.1, cloths[(i + 1) % cloths.length], 0), 0, 0, 0, { solid: false });
    }
    if (i < states.length - 1) t.spot(1.45, 1.3, 80).put(wardCurtain(2.4, 0.25 + (i % 3) * 0.3, 0x7f9a8c, 0), 0, 0, 0, { solid: false });
    if (i % 3 === 1) t.put(dripStand(1 + (i % 2)), -0.75, 0.5);
    if (i % 3 === 2) t.put(overbedTable(i % 2 === 0), 0, 1.7, 90);
    if (i % 3 === 0) t.put(visitorChair([0x7a4a3a, 0x4a5a6a, 0x5a6a4a][i % 3], i % 4), -0.95, 1.3, 60);
  });
}

/** North arc, seven bays from the stairs to the core */
function wards(stage: Stage): void {
  const niche = (d: number, cb: (s: Spot) => void): void => void stage.spot(...at(22.9, d), inward(d), cb);
  const sign = (s: Spot, words: string, small: string): void => {
    s.put(wardSign(words, small), 0, 5.4, 0, { y: 4.4, solid: false, over: true }).cable([[-0.6, 4.6, 5.4], [-0.6, 12, 5.4]], 0.015).cable([[0.6, 4.6, 5.4], [0.6, 12, 5.4]], 0.015);
  };
  niche(236, (s) => {
    sign(s, 'Waiting room', 'You are next, more or less');
    s.put(waitingSeats(4, 0x5f7b72), -2.6, 1.6, 60).put(waitingSeats(4, 0x5f7b72), 2.6, 1.6, -60).put(waitingSeats(3, 0x7a5a44), 0, 0.8);
    // Has been waiting longest
    s.put(skeletonModel(), 1.6, 0.9, -10).put(magazineRack(), -1.7, 0.4).put(waterCooler(), 3.3, 0.6, -40).put(ticketMachine(), 3.6, 3.4, -60);
    s.put(sideTable(0x5a3f28), 0, 2.4).put(crewMug('Dray'), 0.1, 2.4, 0, { y: 0.55, solid: false });
    s.lay(floorFrost(1), 3, 4, 1.6);
  });
  inNiche(stage, 236, (s) => {
    round(s, -118, -62, 3, 0.9, (t, i) => t.put(waitingSeats(3, [0x5f7b72, 0x7a5a44, 0x5a6a7a][i]), 0, 0));
    round(s, -16, -16, 1, 0.27, (t) => t.note('cryo_magazines', 0, 0, { y: 1.9, wall: true }));
  });
  niche(249, (s) => {
    sign(s, "Children's ward", 'Beds may be jumped on until nine');
  });
  inNiche(stage, 249, (s) => {
    beds(s, -78, 50, ['unmade', 'made', 'unmade', 'curtain'], [0xc8a84a, 0x7a9aa0, 0xb07a6a, 0x8a9a7a]);
    round(s, 74, 74, 1, 0.12, (t) => t.put(heightChart(), 0, 0));
    round(s, -14, 12, 2, 0.27, (t, i) => t.put(pimDrawing(i ? 3 : 0), 0, 0, 0, { y: 1.35, solid: false }));
    s.put(pimCorner('set'), 1.2, 0.4, -60).put(plushRabbit(0x8a7a6a), -0.6, -0.2, 40).put(teddyBear(), 0.2, 1, 170);
  });
  niche(262, (s) => sign(s, 'Ward 1', 'Cuts, scrapes and pride'));
  inNiche(stage, 262, (s) => {
    beds(s, -80, 80, ['made', 'curtain', 'made', 'unmade', 'made'], [0x7a9aa0, 0xa08a6a, 0x8a9a7a, 0x9a7a72]);
    s.put(scrapAnimal('hedgehog'), 3.4, -2.2, -60).put(instrumentTrolley(1), 0.4, 0.3, 30);
  });
  niche(275, (s) => {
    sign(s, 'Ward 2', 'Bowling injuries');
  });
  inNiche(stage, 275, (s) => {
    beds(s, -80, 80, ['made', 'unmade', 'made', 'made', 'curtain'], [0x9a7a72, 0x7a9aa0, 0xa08a6a, 0x8a9a7a]);
    round(s, -22, -22, 1, 0.1, (t) => t.put(crutches(), 0, 0).put(crutches(), 0.35, 0.04, 8));
    round(s, 0, 0, 1, 0.27, (t) => t.put(label('MAGS: 11 TIMES. ALWAYS THE SAME TOE. PATCH', 0.6, 1), 0, 0, 0, { y: 1.3, solid: false }));
    s.put(wheelchair(0x4a3020, 0x3f6f9e), -0.4, 0.4, 14).put(wheelchair(0x23282c, 0x8a4a3a), 0.9, 0.9, -50);
  });
  niche(288, (s) => {
    sign(s, 'Maternity', 'Please hush');
    s.put(visitorChair(0x7a4a3a, 0), -2.7, 1, 40).put(visitorChair(0x4a5a6a, 2), 2.7, 1, -40).put(quietSign(), 3, 0.02, 0, { y: 2.6, solid: false });
    s.lay(floorFrost(0), -2, 4.6, 1.8);
  });
  inNiche(stage, 288, (s) => {
    beds(s, -70, 20, ['curtain', 'made', 'made'], [0xb08a7a, 0x8fb0bc, 0xc8a84a]);
    round(s, 50, 78, 2, 0.7, (t, i) => t.put(cot([0x8fb0bc, 0xc8a84a][i], false), 0, 0));
    // Where a cleaning robot once stood still for a night
    round(s, -34, -34, 1, 0.27, (t) => t.note('cryo_born', 0, 0, { y: 1.5, wall: true }));
  });
  niche(301, (s) => {
    sign(s, 'Robot ward', 'One bed, one patient');
    s.put(robotRepairCorner(), -2.3, 0.7).put(hospitalBed('made', 0xa6aca2, 0xc8a040, 2), 1.2, 1.2).put(bedsideCabinet(0x7f9a8c, true), 2.1, 0.4).put(wardCurtain(2.6, 0.7, 0xc8a040, 0), 1.2, 2.6, 0, { solid: false });
    s.note('cryo_bed8', 1.2, 2.34, { y: 0.62 });
    s.light(1.2, 2.2, 1, 0xffc070, 1.2, 4);
  });
  inNiche(stage, 301, (s) => {
    beds(s, 45, 80, ['bare', 'bare'], [0x7a9aa0]);
    round(s, -76, -76, 1, 0.5, (t) => t.put(sterileStorage(), 0, 0));
    round(s, 14, 14, 1, 0.27, (t) => t.put(label('BED 8. BOOKED EVERY TUESDAY. NEVER LATE. PATCH', 0.6, 0), 0, 0, 0, { y: 1.8, solid: false }));
  });
  // Middle of the corridor: where the nurses sat, and something green between them
  const desk = (d: number, i: number): void =>
    void stage.spot(...at(18.3, d), inward(d), (s) => {
      s.put(receptionDesk(2.6), 0, 0.9).put(receptionDesk(2.6), 0, -0.9, 180).put(filingCabinet(), 1.9, 0, 90).put(floorLamp([0xb08a4a, 0x7a9a8a, 0xa06a5a][i]), -1.8, 0);
      s.put(crewMug((['Ilse', 'Lou', 'Bashir'] as const)[i], i !== 1), 0.5, 0.9, 30, { y: 1.12, solid: false });
      s.light(0, 3, 0, 0xffd8a8, 1.5, 6.5);
    });
  const green = (d: number, seed: number): void =>
    void stage.spot(...at(18.4, d), inward(d), (s) => {
      s.put(treeTub(0.95, [0x4a7a72, 0x7a5a44, 0x3f5f7a][seed % 3]), 0, 0).put(tree(4.2, 'green', seed), 0, 0, 0, { y: 0.7, solid: false });
      for (const a of [0, 120, 240]) arc(s, 1.75, a + seed * 20, a + seed * 20, 1, (t) => t.put(visitorChair([0x7a4a3a, 0x4a5a6a, 0x5a6a4a][(a / 120 + seed) % 3], (seed + a / 120) % 4), 0, 0, 180));
    });
  [243, 281, 307].forEach(desk);
  [231, 256, 294, 326].forEach((d, i) => green(d, i + 11));
  niche(314, (s) => s.put(visitorChair(0x5a6a4a, 1), -2.4, 0.9, 30).put(doctorScales(), 2.4, 0.5, -20).put(sshStand(), 2.2, 2.4, -20));
}

/** South arc, two metres and a half lower and under a roof */
function downstairs(stage: Stage): void {
  const niche = (d: number, cb: (s: Spot) => void): void => void stage.spot(...at(22.9, d), inward(d), cb);
  niche(46, (s) => {
    s.put(sterileStorage(), -2.4, 0.4).put(sterileStorage(), -0.8, 0.2).put(laundryHamper(0x7a8a90), 1, 0.8, 20).put(laundryHamper(0x8a6a5a), 1.9, 1.2, -10).put(incineratorChute(), 2.7, 0.3, -20);
  });
  niche(59, (s) => s.put(autoclave(), -1.6, 0.7).put(autoclave(), 0.2, 0.6).put(scrubSink(3), 2.4, 0.4, -14).put(instrumentTrolley(2), 0.9, 2, 30));
  niche(72, (s) => {
    // Theatre. The patient is a rabbit. The operation went well.
    s.put(operatingTable(), 0, 2.2, 90).put(theatreLamp(1.9), 0, 2.1, 0, { y: 4.1, solid: false, over: true });
    s.put(plushRabbit(0x8a7a6a), 0.1, 2.2, 90, { y: 0.92, solid: false }).put(surgeonsTools(), -0.55, 2.15, 80, { y: 0.92, solid: false });
    s.put(anaestheticMachine(), -1.9, 1.2, 40).put(vitalMonitor(), 1.9, 1.3, -40).put(instrumentTrolley(1), 1.3, 3, -20).put(scrubSink(2), -3.1, 0.6, 30);
  });
  inNiche(stage, 72, (s) => round(s, 0, 0, 1, 0.27, (t) => t.put(label('PATIENT: MR RABBIT. EAR: BACK ON. SURGEON: PIM. NURSE: PATCH', 0.7, 2), 0, 0, 0, { y: 1.7, solid: false })));
  niche(85, (s) => {
    s.put(xrayBox(true), -1.4, 0.02, 0, { y: 1.5, solid: false }).put(xrayBox(false), 0.2, 0.02, 0, { y: 1.5, solid: false }).put(examinationCouch(0x3f6470), 1.9, 1.3).put(foldingScreen(0x7f9a8c), 3.1, 1.6, -50).put(stretcher(true), -3, 0.2);
  });
  niche(98, (s) => {
    s.put(labBench(2.2), -1.7, 0.6).put(labBench(2.2), 1, 0.5).put(fumeCupboard(), 3.2, 0.8, -24).put(sampleFridge(), -3.5, 0.9, 24);
    s.put(microscope(), -1.3, 0.8, 0, { y: 0.92, solid: false }).put(centrifuge(), 0.6, 0.6, 0, { y: 0.92, solid: false }).put(labGlassware(), 1.5, 0.6, 0, { y: 0.92, solid: false }).put(specimenJar('squid'), 0.1, 0.55, 0, { y: 0.92, solid: false });
  });
  niche(111, (s) => {
    s.put(quarantineDoor(), 0, 0.1).put(deconShower(), 2.6, 1).put(companyCrate(1, 0.68, 0.72), -2.2, 0.9, 2).put(companyCamera(), -1.6, 0.02, 0, { y: 3, solid: false });
    s.put(label('LOCKED SINCE YEAR 2. I KNOCK SOMETIMES. PATCH', 0.6, 3), 1.2, 0.03, 0, { y: 1.5, solid: false });
  });
  inNiche(stage, 46, (s) => round(s, -84, -52, 2, 0.45, (t) => t.put(sterileStorage(), 0, 0)));
  inNiche(stage, 59, (s) => round(s, -80, -50, 2, 0.7, (t, i) => t.put(i ? autoclave() : laundryHamper(0x7a8a90), 0, 0)));
  inNiche(stage, 72, (s) => {
    round(s, -84, -58, 2, 0.45, (t) => t.put(sterileStorage(), 0, 0));
    round(s, 60, 84, 2, 0.4, (t, i) => t.put(i ? oxygenBottles(4) : sampleFridge(), 0, 0));
    // Seats for whoever wanted to watch
    for (const x of [-1.5, 1.5]) s.put(waitingSeats(3, 0x5a6a7a), x, 1.6, 180);
  });
  inNiche(stage, 85, (s) => {
    round(s, 20, 80, 3, 1.3, (t, i) => t.put(i === 1 ? hospitalBed('bare', 0xa6aca2, 0x7a9aa0, 1) : examinationCouch([0x3f6470, 0x6a4a3a][i >> 1]), 0, 0));
    round(s, -80, -80, 1, 0.5, (t) => t.put(filingCabinet(), 0, 0).put(filingCabinet(0x6a7a7f, false), 0.6, 0));
  });
  inNiche(stage, 98, (s) => {
    round(s, -86, -86, 1, 0.6, (t) => t.put(labBench(2.2), 0, 0).put(specimenJar('plant'), 0.6, 0, 0, { y: 0.92, solid: false }));
    round(s, 80, 80, 1, 0.6, (t) => t.put(labBench(2.2), 0, 0).put(labGlassware(), -0.5, 0, 0, { y: 0.92, solid: false }));
  });
  // Middle of the lower corridor: trolleys on their way to somewhere, for quite some time now
  const cart = (d: number, i: number): void =>
    void stage.spot(...at(18.6, d), inward(d), (s) => {
      s.put(gurney(0x3f6470, i % 2 === 0), 0, 0, 74 + i * 12).put(instrumentTrolley(i % 4), 1.7, 0.4, i * 40).put(dripStand(1), -1.5, 0.3);
      if (i % 2) s.put(nitrogenTank(3), 0.2, -1.6);
      else s.put(laundryHamper([0x7a8a90, 0x8a6a5a][i % 2]), 0.3, -1.3, 30);
      s.lay(floorFrost((i % 2) as 0 | 1), 0, 0, 2.8, i * 50);
    });
  [32, 53, 78, 104, 130].forEach(cart);
  cradle(stage, ...at(23.3, 132), { size: 2, seed: 5, y: 3.4 });
}

function winterGarden(stage: Stage): void {
  const mid = stage.spot(CX, CY, 0);
  mid.put(frozenFountain(), 0, 0);
  arc(mid, 8.6, 20, 340, 6, (s, i) => {
    if (i === 2 || i === 3) return;
    s.put(parkBench(1.7, 0x5a6a4a, i), 0, 0, 180);
  });
  // Blossom in tubs, under lamps that have kept it in the same week of May since year 212
  const tub = (r: number, d: number, h: number, seed: number): void =>
    void stage.spot(...at(r, d), seed * 50, (s) => {
      s.put(treeTub(0.95, [0x4a7a72, 0x3f5f7a, 0x7a5a44][seed % 3]), 0, 0).put(tree(h, 'blossom', seed), 0, 0, 0, { y: 0.7, solid: false });
      s.light(0.9, 1, 0.9, 0xffc8a0, 1.1, 5);
    });
  for (const [d, h, seed] of [[22, 5.2, 1], [40, 4.4, 2], [142, 5, 3], [160, 4.4, 4], [203, 5.2, 5], [222, 4.4, 6], [306, 5, 7], [334, 5.4, 8]] as const) tub(8.6, d, h, seed);
  for (const d of [32, 74, 104, 151, 212, 240, 286, 322]) stage.spot(...at(11.7, d), inward(d)).put(globeLamp(), 0, 0);
  for (const [d, k] of [[30, 1], [80, 2], [96, 3], [150, 4], [212, 5], [320, 6]] as const) {
    stage.spot(...at(9, d), inward(d), (s) => {
      s.put(parkBench(1.7, 0x6b4a2c, k), 0, 0);
      if (k % 2) s.put(wheelchair(0x4a3020, [0x3f6f9e, 0x8a6a3a, 0x7a4a5a][k % 3]), 1.7, 0.1, 10);
    });
  }
  // The pond round the island froze from the middle outwards
  for (let i = 0; i < 44; i++) {
    const d = (i * 137.5) % 360;
    const r = 4.1 + ((i * 29) % 34) * 0.1;
    if (Math.abs(Math.sin((d * Math.PI) / 180) * r) < 2.3 || (d > 246 && d < 290)) continue;
    stage.spot(...at(r, d), i * 71).put(iceFloe([0.9, 1.5, 2.1][i % 3], i % 9), 0, 0, 0, { y: -1.6, solid: false });
  }
  // Ice drifts on the island and along the quay walls
  for (const d of [30, 62, 118, 150, 200, 320]) stage.spot(...at(3.3, d), inward(d)).lay(floorFrost((d % 2) as 0 | 1), 0, 0, 2.4);
  for (const d of [230, 312, 128]) stage.spot(...at(11.6, d), inward(d)).put(coldVent(1.4, 0.7), 0, 0).vent(0, 0.1, 0);
  stage.wall(...at(12.6, 282), 1, (w) => w.put(litterBin(0x4a6a64), 0, 0.6));
  stage.spot(...at(9.4, 233), inward(233), (s) => patchWasHere(s, 0, 0, 3));
}

function core(stage: Stage): void {
  // Intensive care: one patient, twenty metres of cable
  stage.wall(69.4, 26.5, 5.6, (w) => {
    w.put(pulseWall(), 0, 0.3, 0, { y: 4.6, solid: false });
    w.put(receptionDesk(2.6), -3.4, 2.2, 24).put(filingCabinet(), -4.4, 1.2);
    w.put(sleepConsole(), 3.2, 1.8, -20).put(visitorChair(0x5a6a4a, 2), 4.4, 2, -40);
  });
  const mid = stage.spot(61, CY, 0);
  for (const [a, k] of [[80, 0], [100, 1], [262, 2], [282, 3]] as const) {
    arc(mid, 22.4, a, a, 1, (s) => {
      s.put(lyingPod((k * 4 + 1) % 9, POD.mint), 0, 0.4).put(vitalMonitor(), 1.1, -0.2, 10);
      s.light(0, 2.2, 0.6, 0xffd8a8, 0.9, 4);
    });
  }
  for (const [a0, a1] of [[64, 116], [244, 296]] as const) {
    arc(mid, 14.6, a0, a1, 3, (s, i) => {
      s.put(sleepConsole(), 0, 0).put(visitorChair([0x7a4a3a, 0x4a5a6a, 0x5a6a4a][i], (i + 1) % 4), 0.2, 1.25, 170);
      s.cable([[0.4, 0.05, -0.3], [0.9, 0.03, 2.6], [0.2, 0.03, 6]], 0.035, M.rubber(0x24292c));
    });
  }
  for (const [a, seed] of [[36, 21], [144, 22], [216, 23], [324, 24]] as const) {
    arc(mid, 23.4, a, a, 1, (s) => s.put(treeTub(0.95, 0x4a7a72), 0, 0).put(tree(4.6, 'blossom', seed), 0, 0, 0, { y: 0.7, solid: false }).light(0.8, 1, 0.8, 0xffc8a0, 1, 5));
  }
  arc(mid, 23, 60, 60, 1, (s) => s.put(oxygenBottles(4), 0, 0).put(defibrillator(), 1.2, -0.4, 0, { y: 1.5, solid: false }));
  stage.wall(56.6, 20.2, 2.4, (w) => {
    w.put(chargingNook(), 0, 0.5);
    w.put(label('NIGHT NURSE. RING FOR PATCH', 0.5, 0), 1.3, 0.3, 0, { y: 1.6, solid: false });
    w.light(0, 2.6, 1.4, 0xffb871, 1.2, 4.6);
  });
  stage.spot(50.6, 23.6, 90).put(wardSign('Intensive care', 'One patient. She sings.'), 0, 0, 0, { y: 5.6, solid: false, over: true });
}

function lobbies(stage: Stage): void {
  stage.wall(7.6, 8.8, 3, (w) => w.put(receptionDesk(2.6), 0, 1.6, 12).put(filingCabinet(), -2.2, 0.6).put(paperLitter(1.8, 4), 1.8, 2));
  stage.wall(11.4, 10.6, 2, (w) => w.put(waitingSeats(4, 0x5f7b72), 0, 0.7).put(brokenFurniture(1), 2.2, 1.2, 40));
  stage.wall(3, 18, 2, (w) => w.put(collapsedCeiling(2), 0, 1.2));
  stage.spot(8.6, 17.4, 0, (s) => s.put(slimePool(1.6, 1.2, 3), 0, 0, 0, { solid: false }).put(brokenGlass(0.8, 1), 1.6, 0.6));
  // Ambulance bay
  stage.wall(7, 44.2, 3, (w) => w.put(gurney(0x3f6470, true), -1.4, 1.3, 84).put(stretcher(false), 1.2, 1, 80).put(stretcher(true), 2.6, 0.2));
  stage.wall(11.6, 42, 2, (w) => w.put(overturnedTrolley(), 0, 1.1, 30).put(rubbleHeap(1.4, 2), 1.9, 1));
  stage.spot(9, 36, 0, (s) => s.put(resinFloor(2.4, 1.8, 5), 0, 0, 0, { solid: false }).put(shellCasings(2), 2, 1));
  stage.wall(8.6, 26.5, 2, (w) => w.put(posterCase('knitting', true, false, 0x4a7a72, 'This week'), 0, 0.3).put(firstAidBox(true), 1.9, 0.3, 0, { y: 1.5, solid: false }));
  stage.spot(16.4, 25.2, 90, (s) => s.put(improvisedBarricade(2.2), 0, 0, 14));
  stage.spot(15, 26.5, 90).put(wardSign('Hospital', 'Come in. Mind the ice.'), 0, 0, 0, { y: 5, solid: false, over: true });
}

const UP_THINGS: WallThing[] = [
  (w, _x, i) => w.put(visitorChair([0x7a4a3a, 0x4a5a6a, 0x5a6a4a][i % 3], i % 4), 0, 0.42, i * 9 - 10),
  (w, _x, i) => w.put(gurney(0x3f6470, i % 2 === 0), 0, 0.5, 90),
  (w) => w.put(waterCooler(), 0, 0.3),
  (w, _x, i) => w.put(laundryHamper([0x8a6a5a, 0x5a6a7a][i % 2]), 0, 0.42, i * 31),
  (w, _x, i) => w.put(instrumentTrolley(1 + (i % 3)), 0, 0.42, i * 13),
  (w) => w.put(wheelchair(0x4a3020, 0x8a6a3a), 0, 0.55, 14),
  (w) => w.put(medicineCabinet(false), 0, 0.02, 0, { y: 1.2, solid: false }).put(sideTable(0x5a3f28), 0, 0.35),
  (w) => w.put(litterBin(0x4a6a64), 0, 0.36),
];
const DOWN_THINGS: WallThing[] = [
  (w, _x, i) => w.put(oxygenBottles(2 + (i % 3)), 0, 0.02),
  (w) => w.put(nitrogenDolly(), 0, 0.5, 24),
  (w, _x, i) => w.put(dewarFlask(i % 3 === 0), -0.3, 0.4).put(dewarFlask(false), 0.32, 0.36),
  (w, _x, i) => w.put(iceDrift(2.2, 0.35, i % 5), 0, 0),
  (w, _x, i) => w.put(gurney(0x3f6470, i % 2 === 0), 0, 0.5, 90),
  (w) => w.put(dripStand(2), 0, 0.4),
];

export const cryo: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    hive: { name: 'checker', colors: [0x3f5a5c, 0x9a9c90] },
    plaza: { name: 'lino', colors: [0x7f9484, 0x8f9f8f] },
    smelter: { name: 'quarry', colors: [0x5f7078, 0x6a7a80] },
    cryo: { name: 'encaustic' },
    sanctum: { name: 'terrazzo', colors: [0x7d8f8c, 0x3f6a6a] },
    bridge: { name: 'terrazzo', colors: [0x8a8f86, 0x4a6a64] },
  },
  edges: { face: { name: 'glazed', colors: [0x4f7a72] }, cap: 0x9c9a88, nosing: 0x9a7a3a, glow: 0.12 },
  rooms: [...SHOPS, ...ROOMS],
  dust: 0.25,
  mood: {
    hemiSky: 0x9cb8c0, hemiGround: 0x3a3a34, hemi: 0.46,
    keyColor: 0xd4ecf4, key: 0.55, rimColor: 0x7fd0f0, rim: 0.28,
    fogColor: 0x1a282e, fogDensity: 0.0048, haze: 0.006,
    lampColor: 0xffe2b8, lampAccent: 0x9fe0ee, lamp: 0.46,
    env: { top: 0xa8c0c4, side: 0x6a6e60, floor: 0x20282a, intensity: 0.48 },
    grade: { shadows: 0x0a2028, highlights: 0xfff0d8, saturation: 1.02, contrast: 1.1, exposure: 1 },
  },
  *dress(stage) {
    yield clinicWalls(stage, { lamps: [2, 3] });
    for (const wish of SHOPS) yield openShop(stage, wish);
    yield rooms(stage);
    yield wards(stage);
    yield downstairs(stage);
    yield winterGarden(stage);
    yield core(stage);
    yield lobbies(stage);
    // Somebody very small once threw it from the wards, over the garden
    stage.spot(...at(12.9, 252), 40).put(paperRocket(0xc8b070), 0, 0, 0, { y: 7.44, solid: false });
    for (const d of [22, 36]) stage.spot(...at(15.2, d + 180), 0).put(nitrogenTank(3), 0, 0);
    yield ductCeiling(stage, { level: 'roofs', paint: 0x3a4a4c, duct: 0x8a9a9c, pipes: [0x9fb2bc, 0x7f9a8c, 0xb08a4a], glow: 0xd8f0f0, tubes: true });
    const over = vaultCeiling(stage, { field: 0x4a6a68, frame: 0x8f8a74, brass: 0xa8843c, glow: 0xffd8a0 });
    yield;
    yield burrowGrowth(stage);
    yield resinCeiling(stage, { over });
    yield alongWalls(stage, UP_THINGS, { every: [2, 4], z: 0.28, where: (b) => b.baseY > -1 });
    yield alongWalls(stage, DOWN_THINGS, { every: [1, 3], z: 0.28, where: (b) => b.baseY < -1.8 });
  },
};
