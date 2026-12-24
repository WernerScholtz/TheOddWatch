import { observationBench, plaque, ropeBarrier } from '../props/commandFittings';
import { brokenFurniture, rubbleHeap, scorchMark, shellCasings } from '../props/damage';
import { pottedPlant } from '../props/gardenGrowing';
import { crawlerMoult, eggCluster, resinFloor, slimePool } from '../props/hive';
import { bellFrame, childrensRocket, nameSlab, orreryArm, orreryHub, pew, shipBell, watchBook, watchLamps } from '../props/memorial';
import { companyCamera, forgottenCamera } from '../props/office';
import { featherDuster, label, longDuster, polishTin } from '../props/patch';
import { cushionLadder } from '../props/patchNook';
import { crewMug, doubleBass, drumKit, eddoTrumpet, paperRocket, pimCorner, pimDrawing } from '../props/people';
import { appleTree, boxHedge, tree } from '../props/plantTrees';
import { scrapAnimal } from '../props/scrapAnimals';
import { globeLamp } from '../props/streetFurniture';
import { bunting, lanternString } from '../props/streetOverhead';
import { balloons, partyBanner, partyCake, tentString } from '../props/mending';
import { confettiScatter } from '../props/garden';
import { M } from '../stage/matter';
import { Model } from '../stage/model';
import type { Spot, Stage } from '../stage/stage';
import { burrowGrowth } from '../walls/burrow';
import { clothBanner, ductCeiling, resinCeiling, vaultCeiling } from '../walls/ceilings';
import { STYLED } from '../walls/kit';
import { type OfficerPaint, officerWalls } from '../walls/officer';
import type { Dressing } from './dressing';
import { type WallThing, alongWalls, arc, chargingNook, cradle, patchWasHere } from './scenes';

/**
 * Starlight Atrium: the square, the cathedral and the clock of the ship. Forty thousand names on sixty-four slates,
 * stars above and stars below, and over the core a clockwork sky as wide as a house that shows how far it still is.
 */

type XY = [number, number];
const MID: XY = [43.5, 35.5];
const RAD = Math.PI / 180;
/** Tiles from the core and an angle as on the plan: 0 east, 90 south */
const at = (r: number, deg: number): XY => [MID[0] + Math.cos(deg * RAD) * r, MID[1] + Math.sin(deg * RAD) * r];
const inward = (d: number): number => (Math.atan2(-Math.cos(d * RAD), -Math.sin(d * RAD)) * 180) / Math.PI;

/** Over the core: hub, three worlds on their rings, each at its own pace */
function sky(stage: Stage): void {
  const mid = stage.spot(...MID, 0);
  const y = 21;
  const k = 1.7;
  mid.put(orreryHub(12.4, 15.5), 0, 0, 0, { abs: y, scale: k, over: true });
  for (const [world, r, from, pace] of [['home', 4.4, 30, 0.05], ['giant', 7.6, 150, 0.022], ['far', 10.6, 260, 0.012]] as const) {
    mid.actor(orreryArm(r, world), 0, 0, 0, (o, t) => void (o.rotation.y = from * RAD - t * pace), { abs: y + (world === 'giant' ? 0.24 : world === 'far' ? -0.24 : 0), scale: k, over: true });
  }
  mid.put(paperRocket(0xc8b070), 1.4, 3.2, 50, { abs: y + 4.4, tip: 34, solid: false, over: true });
  for (const d of [45, 135, 225, 315]) mid.light(Math.cos(d * RAD) * 26, 14, Math.sin(d * RAD) * 26, 0xffd6a0, 4, 22);
}

/** The lower ring: slates all the way round, trees behind the low screens */
function nave(stage: Stage): void {
  const mid = stage.spot(...MID, 0);
  let n = 0;
  for (const q of [0, 90, 180, 270]) {
    for (const [a, b] of [[14, 36], [54, 76]] as const) {
      arc(mid, 61.4, q + a, q + b, 8, (s) => {
        const pim = n === 21;
        s.put(nameSlab(n, pim), 0, 0);
        if (pim) s.put(pimCorner('chair'), -0.8, 1.1, 160).put(label('HIS NAME. HE ASKED FOR THE LOW ROW, SO THAT HE CAN READ IT. PATCH', 0.5, 1), -0.62, 0.32, 0, { y: 0.24, solid: false });
        n++;
      });
      // Someone to sit with
      arc(mid, 57.4, q + a + 5, q + b - 5, 2, (s, i) => s.put(pew(2.4, n + i), 0, 0, 180));
    }
    for (const d of [q + 22, q + 68]) {
      arc(mid, 51.8, d - 4, d + 4, 2, (s, i) => s.put(tree(5.4 + ((n + i) % 3) * 0.7, (['blossom', 'green'] as const)[(q / 90) % 2], n + i), 0, 0, i * 70).put(pottedPlant('fern', 0.36, 0x6a6048, i), 1.4, 0, 30));
      arc(mid, 47.4, d - 5, d + 5, 5, (s, i) => s.put(boxHedge(1.9, 0.5, i), 0, 0, 0, { y: 1.6, solid: false }));
      arc(mid, 45, d, d, 1, (s) => s.put(observationBench(2.4), 0, 0).light(0, 2.8, 0.4, 0xffd8a0, 1.5, 6));
    }
    for (const d of [q + 39, q + 51]) stage.spot(...at(18.4, d), inward(d)).put(globeLamp(4.4, 5, 0x4a3a22), 0, 0);
  }
  stage.spot(...at(17.9, 196), inward(196)).note('atrium_names', 0, 0, { y: 0.03 });
  // The slate where one name is missing, and who was watching
  stage.spot(...at(17.9, 336), inward(336)).note('atrium_count', 0.4, 2.6, { y: 0.03 });
  stage.wall(...at(24.8, 332), 1.4, (w) => w.put(companyCamera(), 0, 0.3, 0, { y: 3.4, solid: false }));
  // Slate day: he does eight every morning
  stage.spot(...at(18.1, 122), inward(122), (s) => {
    s.put(cushionLadder(), 0.6, 0, 200).put(longDuster(3), -0.7, -0.6, 0, { tip: -8 }).put(polishTin(1), -0.3, 0.4).put(featherDuster(0x3a6a8a), 0, 0.5, 30);
    patchWasHere(s, -2, 0.6, 1, 'POLISHED UP TO "NOOR". PLEASE DO NOT TOUCH NOOR YET.');
  });
}

/** Four chapels off the upper ring, each for something one could not put anywhere else */
function chapels(stage: Stage): void {
  const pews = (d: number, rows: number): void => {
    for (let i = 0; i < rows; i++) for (const k of [-6.2, 6.2]) stage.spot(...at(31 + i * 0.75, d + k * (1 - i * 0.05)), inward(d) + 180).put(pew(2.8, i + d), 0, 0);
  };
  // South-east: for if the big ship breaks
  stage.spot(...at(34.3, 45), inward(45), (s) => {
    s.put(childrensRocket(), 0, 0, 12).put(ropeBarrier(2), 0, 2, 0).put(pimCorner('rocket'), 1.9, 0.6, -20).put(pimDrawing(7), -1.7, 0.9, 20, { y: 0.02, tip: -88, solid: false }).put(scrapAnimal('fox'), -1.4, -0.4, 60);
    s.light(0, 5, 2.4, 0xffd8a8, 3, 9).light(-2, 1.4, 1.2, 0xffb070, 1.2, 4).note('atrium_rocket', 1.4, 1.8, { y: 0.03 });
  });
  // South-west: the bell
  stage.spot(...at(34, 135), inward(135), (s) => {
    s.put(bellFrame(), 0, 0).actor(shipBell(), 0, 0, 0, (o, t) => void (o.rotation.z = Math.sin(t * 0.6) * 0.012), { y: 3.3 });
    s.put(crewMug('Tomas'), 1.35, 0.6, 20, { y: 0.2, solid: false }).put(plaque(['For good news', 'And for the other kind'], 0.7), -2.2, -0.2, 20, { y: 0.03, tip: -70, solid: false });
    s.light(0, 4.6, 2.2, 0xffd8a8, 3, 9).note('atrium_bell', 1.9, 1, { y: 0.03 });
  });
  pews(135, 2);
  // North-west: sixty-four lamps, one lit
  stage.spot(...at(34.4, 225), inward(225), (s) => {
    s.put(watchLamps(), 0, 0).put(watchBook(), 2.6, 1.2, -20).put(plaque(['The First Watch', 'Awake so that others could sleep'], 0.9), 0, -0.9, 0, { y: 2.1, solid: false });
    s.light(0, 4.6, 2.4, 0xa8c8e8, 1.6, 9);
  });
  pews(225, 2);
  // North-east: the first apple tree, and a seat round it
  stage.spot(...at(33.6, 315), inward(315), (s) => {
    s.put(appleTree(5, 3), 0, 0).light(0, 5.4, 2, 0xffe0b0, 3, 9);
    arc(s, 2.6, 20, 160, 3, (t) => t.put(observationBench(1.8), 0, 0, 180));
    s.put(label('BASHIR SAYS IT IS NOT IN THE WAY. IT IS A TREE. PATCH', 0.5, 2), 1.4, 2.2, 0, { y: 0.03, tip: -70, solid: false });
  });
}

/** The upper ring, where people walked round and round and called it going out */
function cloister(stage: Stage): void {
  for (const d of [22, 30, 60, 68, 112, 120, 150, 158, 202, 210, 240, 248, 292, 300, 330, 338]) {
    stage.wall(...at(24.8, d), 3, (w) => {
      w.put(d % 4 ? observationBench(2.2) : pew(2.4, d), 0, 0.75).put(pottedPlant((['palm', 'fern', 'monstera'] as const)[d % 3], 0.3, 0x5a4a34, d % 4), 1.7, 0.7);
      w.light(0, 3, 1.6, 0xffd6a0, 1.5, 7);
    });
  }
  for (const d of [26, 64, 116, 154, 206, 244, 296, 334]) stage.wall(...at(30.4, d), 2.4, (w) => w.put(clothBanner(1.8, 6.4, d % 4 ? 0x1f3a5a : 0x6a2a2a, 0xb08a3c, 1), 0, 0.5, 0, { y: Math.min(w.height - 0.6, 9.6), solid: false }).put(globeLamp(3.8, 3, 0x4a3a22), 0, 0.9));
  // The seat of the acting mayor
  stage.wall(...at(24.8, 78), 2, (w) => w.put(chargingNook(), 0, 0.5).light(0, 2.4, 1.2, 0xffb871, 1.4, 5));
  stage.spot(...at(7.2, 45), inward(45)).note('atrium_clock', 0, 0, { y: 0.03 });
  for (const d of [22, 68, 112, 158, 202, 248, 292, 338]) stage.spot(...at(7.5, d), inward(d)).put(globeLamp(3.6, 1, 0x4a3a22), 0, 0);
  stage.spot(...at(12.6, 0), inward(0)).reel(forgottenCamera(), 5.4, 7, [0, 2.4]);
}

/** The evening of the party. Everything hangs or stands by a wall: the hall still has to be a hall */
function party(stage: Stage): void {
  const chord = (r: number, n: number, y: number, from: number, what: (len: number, i: number) => Model): void => {
    const len = 2 * r * 3.2 * Math.sin(Math.PI / n);
    for (let i = 0; i < n; i++) {
      const d = from + ((i + 0.5) * 360) / n;
      stage.spot(...at(r * Math.cos(Math.PI / n), d), inward(d)).put(what(Number(len.toFixed(1)), i), 0, 0, 0, { abs: y, solid: false, over: true });
      const [c, q] = at(r, from + (i * 360) / n);
      stage.spot(c, q).put(new Model().tube([[0, y, 0], [0, stage.map.ceilingHeight + 2, 0]], 0.012, M.steel(0x5a6062), { sides: 4 }), 0, 0, 0, { abs: 0, solid: false, over: true });
    }
  };
  // A big top of lamps, from the works of the sky down to the pillars, and paper lanterns from pillar to pillar
  const R = 15.6;
  for (let i = 0; i < 24; i++) {
    const [c, q] = at(3.4, i * 15);
    stage.spot(c, q, -i * 15).put(tentString((R - 3.4) * 3.2, 9.4, 1.9, i), 0, 0, 0, { abs: 19.8, solid: false, over: true });
  }
  chord(R, 12, 10.4, 15, (len, i) => new Model().add(lanternString(len / 1.9, 1, i + 3), { scale: 1.9 }));
  chord(R, 12, 9.6, 0, (len, i) => new Model().add(bunting(len / 1.5, 1.6, i + 1, 0), { scale: 1.5 }));
  for (const d of [90, 270]) stage.spot(...at(17.4, d), d === 90 ? 0 : 180).put(partyBanner(11), 0, 0, 0, { y: 8.2, solid: false, over: true });
  for (let d = 0; d < 360; d += 30) stage.spot(...at(12.6, d + 10), 0).light(0, 5, 0, d % 60 ? 0xffc070 : 0xffa888, 4, 14);
  // Confetti, wherever feet have been
  for (let i = 0; i < 80; i++) {
    const s = stage.spot(...at(7.8 + ((i * 7) % 12) * 0.72, i * 137.5), i * 50);
    const p = s.world(0, 0, 0);
    if (stage.terrain.isWalkable(p.x, p.z) && stage.terrain.edgeDistance(p.x, p.z) > 1.4) s.put(confettiScatter(1.5 + (i % 3) * 0.5), 0, 0, 0, { solid: false });
  }
  for (const [i, d] of [22, 68, 112, 158, 202, 248, 292, 338].entries()) stage.spot(...at(8.1, d), 0).put(balloons(5 + (i % 3), i + 1), 0, 0, 0, { solid: false });
  // The cake, the soup and the band
  stage.spot(...at(12.2, 112), inward(112), (s) => {
    s.put(partyCake(), 0, 0).put(balloons(7, 3), -1.6, -0.5, 0, { solid: false }).put(balloons(6, 5), 1.7, -0.4, 0, { solid: false });
    for (const [x, z] of [[-2.5, 1.1], [0.5, 2.3], [2.5, 0.9], [-1.1, 2.2]] as const) stage.guests.push(guest(s, x, z));
  });
  stage.spot(...at(12.2, 68), inward(68), (s) => {
    s.put(drumKit(), 0, -0.4).put(doubleBass(), -1.7, 0, 24).put(eddoTrumpet(), 1.4, 0.3, -20, { y: 0.02, solid: false }).put(crewMug('Eddo'), 1.1, 0.9, 30, { solid: false });
    s.hum('jukebox', 0, 0, 1.6, 1.4).light(0, 3, 1, 0xffb870, 2.6, 8);
  });
}
/** Somewhere to stand and look at the cake */
const guest = (s: Spot, x: number, z: number): { x: number; y: number; z: number; yaw: number } => {
  const p = s.world(x, 0, z);
  const q = s.world(0, 0, 0);
  return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(q.x - p.x, q.z - p.z) };
};

function gates(stage: Stage): void {
  cradle(stage, 9.6, 30.2, { size: 2, seed: 4 });
  cradle(stage, 77.4, 41, { size: 1.8, seed: 7 });
  stage.wall(38, 3, 2, (w) => w.put(eggCluster(4, 3), 0, 1.1).put(crawlerMoult(0), 1.6, 1.2));
  stage.wall(49, 68.2, 2, (w) => w.put(rubbleHeap(1.6, 2), 0, 1.1).put(brokenFurniture(2), 1.8, 1.1, 30));
  for (const [c, r, k] of [[12, 35.4, 1], [75, 35.6, 2], [43.4, 9.4, 3], [43.6, 61.6, 4]] as const) stage.spot(c, r, k * 40, (s) => s.put(slimePool(1.7, 1.2, k), 0.8, 0.6, 0, { solid: false }).put(resinFloor(2.6, 2, k + 2), -1.4, -0.6, 0, { solid: false }).put(scorchMark(1.6), 2, -1.6, 0, { solid: false }).put(shellCasings(k), -2.4, 1.6, 0, { solid: false }));
}

const THINGS: WallThing[] = [
  (w, _x, i) => w.put(pottedPlant((['palm', 'fern', 'monstera'] as const)[i % 3], 0.3, [0x5a4a34, 0x2c3a4a][i % 2], i % 4), 0, 0.6),
  (w, _x, i) => w.put(pew(1.9, i), 0, 0.6),
  (w) => w.put(ropeBarrier(1.4), 0, 0.7),
  (w, _x, i) => w.put(boxHedge(1.6, 0.6, i), 0, 0.6),
  (w, _x, i) => w.put(observationBench(1.7), 0, 0.6).put(pimDrawing(i % 12), 0.3, 0.6, 20, { y: 0.47, tip: -88, solid: false }),
];

/** Pale stone and old gold; only the friezes are blue */
const PAINT: OfficerPaint[] = [
  { navy: 0x8a8370, walnut: 0x42332a, brass: 0xb08a3c, plinth: 0x4a4944, frieze: 0x24364c, banner: 0x1f3a5a },
  { navy: 0x80796a, walnut: 0x3e3028, brass: 0xa88438, plinth: 0x46463f, frieze: 0x2a3a4a, banner: 0x6a2a2a },
];

export const atrium: Dressing = {
  without: [...STYLED, 'machines', 'worklights', 'ceiling ribs'],
  decks: {
    plaza: { name: 'marble', colors: [0x8c8674, 0x5a5a56, 0xa8843c] },
    sanctum: { name: 'terrazzo', colors: [0x2c3a4c, 0x8a8674, 0x1a2430, 0x6a5a3a, 0xb08a3c] },
    hive: { name: 'marble', colors: [0x6a665a, 0x4a4a48, 0x8a6c34] },
    cryo: { name: 'marble', colors: [0x5c6670, 0x424a52, 0x8a6c34] },
    smelter: { name: 'marble', colors: [0x70604e, 0x4c423a, 0x8a6c34] },
    bridge: { name: 'marble', colors: [0x7c7666, 0x54544e, 0xa8843c] },
  },
  edges: { face: { name: 'panelling', colors: [0x7a7464] }, cap: 0x9a927c, nosing: 0xb08a3c, glow: 0.35 },
  pits: { window: { center: [0, 0], radius: 37, dust: [0x24406a, 0x5a3a6a], rib: 0x6a5228, glow: 0.9 } },
  dust: 0.1,
  mood: {
    hemiSky: 0x92a4c4, hemiGround: 0x4a3e2c, hemi: 0.6,
    keyColor: 0xffe4b8, key: 0.8, rimColor: 0x7cb0f0, rim: 0.5,
    fogColor: 0x182234, fogDensity: 0.0026, haze: 0.0016,
    lampColor: 0xffd49a, lampAccent: 0x8cc4f0, lamp: 0.5,
    env: { top: 0x8a9cc0, side: 0x8a7450, floor: 0x201e1c, intensity: 0.55 },
    grade: { shadows: 0x0a1428, highlights: 0xffefd0, saturation: 1.06, contrast: 1.14, exposure: 1 },
  },
  dress(stage) {
    officerWalls(stage, { palettes: PAINT, lamps: [2, 4], galleries: 0 });
    sky(stage);
    nave(stage);
    chapels(stage);
    cloister(stage);
    gates(stage);
    ductCeiling(stage, { level: 'roofs', paint: 0x5a5444, duct: 0x8a7a5a, pipes: [0xa8843c, 0x3a4a5a], glow: 0xffd8a0, tubes: false });
    const over = vaultCeiling(stage, { field: 0x1c2c4e, frame: 0x7a725c, brass: 0xb08a3c, stars: true, glow: 0xffcf90 });
    if (stage.mended) party(stage);
    burrowGrowth(stage);
    resinCeiling(stage, { over });
    alongWalls(stage, THINGS, { every: [2, 3], z: 0.3 });
  },
};
