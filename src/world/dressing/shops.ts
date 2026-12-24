import { mug, stool } from '../props/basics';
import { suitcase } from '../props/freight';
import { pottedPlant, wateringCan } from '../props/gardenGrowing';
import { armchair, bookcase, coffeeTable, crewBed, desk, deskLamp, floorLamp, footstool, pendantLamp, rockingChair, rug, sideTable, tableLamp, wingChair, woodChair } from '../props/home';
import { clothesRail, foldedCloth, ironingBoard, shoes, workBoots } from '../props/homeClothes';
import { cooker, extractorHood, jarRow, kitchenUnit, panRail, plateStack, pot } from '../props/homeKitchen';
import { mirrorCabinet, pictureFrame, recordPlayer, televisionSet, vinylStack, vintageRadio, wallClock, washBasin } from '../props/homeRooms';
import { label } from '../props/patch';
import { blueKnitting, bowlingGear, craneItems, crewMug, doubleBass, drumKit, eddoTrumpet, guitar, louMenuBoard, paperRocket, personalBit, pimCorner, uprightPiano } from '../props/people';
import { flowers, roseBush, sunflower } from '../props/plantCrops';
import { type PosterName, pinnedNotice } from '../props/posters';
import { ropeBarrier } from '../props/quarters';
import { bowlingLanes, skateAid, skatePair, skateRack, tagWall, teamScore } from '../props/rink';
import { barCounter, barStool, barberChair, barberPole, coffeeMachine, dinerBooth, dressDummy, jukebox, loaf, marketStall, shopBoard, shopCounter, shopShelves, till } from '../props/shops';
import { type TRADES, awning, tradeSign } from '../props/streetOverhead';
import { M, TINT } from '../stage/matter';
import { prop } from '../stage/model';
import type { RoomSpot, Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';
import { type Walls, homely } from './scenes';

/**
 * The shops of the First Watch. A map declares the rooms it wants with `shopRoom` and opens them with `openShop`;
 * name board, awning, trade sign, window glass, lamps and everything inside come with it.
 */

interface Shop {
  name: string;
  line: string;
  color: number;
  ink?: string;
  /** Awning stripes; none = a bare front */
  awn?: [number, number];
  trade?: (typeof TRADES)[number];
  wall: number;
  lamp?: number;
  power?: number;
  tiled?: boolean;
  /** Window glass, or open with a rope and this card */
  rope?: string;
  fill: (r: RoomSpot, w: Walls) => void;
}

const lamps = (r: RoomSpot, color: number, xs = [-1.6, 0, 1.6], z = -1.1): void => void r.each(pendantLamp(color, 0.7), xs.map((x): [number, number, number, number] => [x, z, 0, r.h]), { solid: false });
const poster = (w: Walls, name: PosterName, x: number, y = 1.9): void => w.back(pinnedNotice(name, 'pins'), x, y);

const hat = prop((m, color: number) => {
  m.lathe([[0.16, 0], [0.165, 0.012], [0.085, 0.02], [0.08, 0.1], [0.06, 0.12], [0, 0.115]], M.cloth(color), { sides: 16 }).cyl(0.084, 0.024, M.cloth(0x1f2226), { at: [0, 0.02, 0], sides: 16 });
});
const hatStand = prop((m, seed: number) => {
  m.lathe([[0.14, 0], [0.03, 0.05], [0.014, 0.1], [0.014, 0.9 + (seed % 3) * 0.25], [0.06, 0.92 + (seed % 3) * 0.25]], M.wood(0x4a2e1a), { sides: 12 }).add(hat([0x5a3a24, 0x2f4154, 0x6a2f28, 0x59674f][seed % 4]), { at: [0, 0.93 + (seed % 3) * 0.25, 0] });
});
const teddyShelf = prop((m, w: number) => {
  for (let k = 0; k < 4; k++) {
    m.box(w, 0.03, 0.34, M.wood(0xa87a34), { at: [0, 0.4 + k * 0.48, 0.17] });
    for (let i = 0; i < Math.floor(w / 0.3); i++) {
      const x = -w / 2 + 0.2 + i * 0.3;
      const c = [0x8a3024, 0x2f5a6a, 0xb08a24, 0x4a6a3a, 0x6a3a5a][(i + k * 2) % 5];
      const y = 0.43 + k * 0.48;
      const q = (i + k) % 4;
      if (q === 0) m.box(0.16, 0.16, 0.16, M.paint(c, { metal: 0 }), { at: [x, y, 0.18], rot: [0, i * 20, 0], bevel: 0.01 });
      else if (q === 1) m.ball(0.09, M.gloss(c), { at: [x, y + 0.09, 0.18], sides: 14 });
      else if (q === 2) m.add(paperRocket(0xc8b070), { at: [x, y + 0.02, 0.18] });
      else m.box(0.2, 0.09, 0.1, M.paint(c, { metal: 0 }), { at: [x, y + 0.03, 0.18] }).cyl(0.03, 0.11, M.gloss(0x15171a), { at: [x - 0.06, y + 0.03, 0.125], rot: [90, 0, 0], sides: 10 }).cyl(0.03, 0.11, M.gloss(0x15171a), { at: [x + 0.06, y + 0.03, 0.125], rot: [90, 0, 0], sides: 10 });
    }
  }
  for (const s of [-1, 1]) m.box(0.04, 2.1, 0.36, M.wood(0xa87a34), { at: [s * (w / 2), 0, 0.17] });
});

export const SHOPS = {
  bakery: {
    name: 'Crumbs', line: 'bread at your door by six', color: 0x7a4a24, ink: '#ecd8a0', awn: [0xb5a98c, 0x8a4a2a], trade: 'pretzel', wall: 0x9a8a64,
    fill(r, w) {
      r.put(shopCounter(3, 0x7a4a24, true, 'bread', 2), -0.9, -2.5).put(shopCounter(1.6, 0x7a4a24, true, 'cakes', 3), 1.6, -2.5).put(till(), -2.1, -2.5, 180, { y: 1.18 });
      r.put(shopShelves(3, 'bread', 0x6a4526, 4), -1, -r.depth + 0.02).put(shopShelves(1.8, 'bread', 0x6a4526, 6), 1.8, -r.depth + 0.02);
      for (let i = 0; i < 9; i++) r.put(loaf(i % 4), -2.2 + i * 0.55, -0.5, i * 40, { y: 0.62, solid: false });
      r.put(display(5, 0.6), 0, -0.5);
      lamps(r, 0x8a4a2a);
      w.right(label('BREAD IS VARNISHED. DO NOT EAT. PATCH', 0.6, 0), 1.4, 1.6);
    },
  },
  barber: {
    name: 'Short back and sides', line: 'no politics', color: 0x24384a, awn: [0xb0aa98, 0x7a2a24], trade: 'scissors', wall: 0x7f9094, tiled: true,
    fill(r, w) {
      for (const x of [-1.7, 0, 1.7]) {
        r.put(barberChair(0x6a221e, 0), x, -2.2, 180 + x * 6);
        r.put(washBasin(0xb8b6ac, false), x, -r.depth + 0.02, 0, { y: 0.05 });
        w.back(mirrorCabinet(0.9, 0x5a3a24), x, 1.35);
        r.light(x, 1.9, -r.depth + 0.4, 0xfff0d8, 0.7, 2.6);
      }
      w.left(wallClock('round', 11, 5), 1.4, 2.2);
      r.put(floorHair(), 0, -1.7, 0, { solid: false });
      r.each(woodChair(0x5a3420), [[-2.8, -1.2, 80], [-2.8, -2, 95]]);
      r.put(barberPole(), 2.86, 0.42, 0, { y: 1.4, solid: false });
      poster(w, 'days since complaint', 0.85);
    },
  },
  tailor: {
    name: 'Halloran and thread', line: 'alterations, also for robots', color: 0x3f3a4a, awn: [0xa89c80, 0x4a4a62], trade: 'scissors', wall: 0x6f6a7a,
    fill(r) {
      r.each(dressDummy(0x8f8264, 0x3a4a5c), [[-2, -1, 10], [-1.1, -0.9, -14]]).put(dressDummy(0x8f8264), 1.9, -1, -10);
      r.put(desk(0x5a3c22, 1.8, 1), 0.4, -2.6).put(foldedCloth(0.5, 0.36, 4, 0x4a5f7a), 0.1, -2.6, 10, { y: 0.76, solid: false }).put(foldedCloth(0.5, 0.36, 3, 0x7a3a34), 0.8, -2.55, -8, { y: 0.76, solid: false });
      r.put(clothesRail(2.2, 11, 6, 'suit'), -1.4, -3.9).put(ironingBoard(0x6a6a7a), 2.4, -2.9, 80);
      r.put(bookcase(1.8, 2.3, 0x4a2e1a, 'empty', 1), 1.6, -r.depth + 0.2);
      for (let i = 0; i < 14; i++) r.put(foldedCloth(0.36, 0.24, 3, [0x7a3a2a, 0x4a6a72, 0x8a7a3a, 0x5a6a4a, 0x6a4a5a][i % 5]), 1.05 + (i % 4) * 0.38, -r.depth + 0.22, 0, { y: 0.14 + Math.floor(i / 4) * 0.5, solid: false });
      lamps(r, 0x4a4a62);
    },
  },
  books: {
    name: 'The slow library', line: 'late returns forgiven after 200 years', color: 0x2a443e, trade: 'book', wall: 0x5f6a54, power: 1.5,
    fill(r, w) {
      for (const x of [-2.2, 0, 2.2]) r.put(bookcase(2.1, 2.7, 0x4a2e1a, 'books', 12 + Math.round(x)), x, -r.depth + 0.2);
      r.put(bookcase(1.6, 1.3, 0x4a2e1a, 'books', 3), -1.9, -2.2, 90).put(bookcase(1.6, 1.3, 0x4a2e1a, 'mixed', 4), 2, -2.4, -90);
      r.put(wingChair(0x5a2a22, true), 0.5, -2.3, -20).put(floorLamp(0x7a8a5a), 1.1, -2.9).put(rug(2, 2.6, 'persian'), 0, -2.2);
      r.put(sideTable(0x3a2618), -0.3, -2.2).put(crewMug('Ilse', false), -0.3, -2.2, 0, { y: 0.6, solid: false });
      r.put(display(4.6, 0.5), 0, -0.5);
      for (let i = 0; i < 11; i++) r.put(foldedBook(i % 5), -2 + i * 0.4, -0.5, i * 23, { y: 0.52, solid: false });
      w.left(label('SHHH', 0.3, 2), 1.4, 2.1);
    },
  },
  toys: {
    name: 'Up, up and away', line: 'toys, kites, small explosions', color: 0x8a3024, ink: '#f0d890', awn: [0xb8a04a, 0x2f5a6a], trade: 'rocket', wall: 0x8a9a94,
    fill(r) {
      r.put(teddyShelf(2.7), -1.5, -r.depth + 0.02).put(teddyShelf(2.7), 1.5, -r.depth + 0.02);
      r.put(shopCounter(1.8, 0x2f5a6a, false), 1.8, -2.6).put(till(0x2f5a4a), 1.6, -2.6, 180, { y: 0.99 });
      r.put(pimCorner('set'), -1.4, -1.4, 20).put(pimCorner('rocket'), 0.2, -0.9, 0).put(paperRocket(), 1, -0.8, 30);
      for (let i = 0; i < 7; i++) r.put(paperRocket([0xdad2bc, 0xc88a5a, 0x9ab0b4, 0xd0b860][i % 4]), -2.4 + i * 0.8, -1.2 - (i % 2) * 0.9, i * 50, { y: 2.3 + (i % 3) * 0.2, tip: 60, solid: false });
      lamps(r, 0xb08a24);
    },
  },
  pawn: {
    name: 'Second hands', line: 'we keep it until you wake up', color: 0x4a3a24, trade: 'key', wall: 0x6a5a44, power: 1.5,
    fill(r, w) {
      // One customer's whole life, in the order it was brought in
      r.put(display(5, 0.5), 0, -0.55);
      r.put(eddoTrumpet(), -2.1, -0.5, 20, { y: 0.52, solid: false }).put(vintageRadio(), -1.4, -0.55, -8, { y: 0.52, solid: false }).put(personalBit('watch'), -0.8, -0.45, 0, { y: 0.52, solid: false }).put(shoes(0x2a1c14, true), -0.3, -0.5, 14, { y: 0.52, solid: false }).put(pictureFrame(0.4, 0.3, 'group'), 0.4, -0.6, 0, { y: 0.7, solid: false }).put(personalBit('glasses'), 0.9, -0.45, 20, { y: 0.52, solid: false }).put(mug(0x8a9a94), 1.4, -0.5, 0, { y: 0.52, solid: false }).put(suitcase('leather', 0x6a3f22, 2), 2, -0.6, -10, { y: 0.52, solid: false });
      r.put(shopCounter(3, 0x4a3a24, true, 'none'), 0.4, -2.7).put(till(), 1.4, -2.7, 180, { y: 1.18 });
      r.put(guitar(), -2.5, -2.4, 40, { tip: -8 }).put(doubleBass(), -2.4, -3.7, 30).put(televisionSet(0x4a3020, false), 2.5, -3.8, -30).put(shopShelves(2.8, 'mixed', 0x4a3020, 9), 0.2, -r.depth + 0.02);
      for (let i = 0; i < 5; i++) w.right(wallClock((['round', 'pendulum', 'kitchen', 'sunburst', 'round'] as const)[i], 2 + i * 2, i * 11), 0.9 + (i % 3) * 0.8, i > 2 ? 2.6 : 1.8);
      r.put(clothesRail(1.4, 6, 8, 'coat'), -1, -1.8, 20);
      poster(w, 'swaps', -2);
    },
  },
  records: {
    name: 'Second groove', line: 'side B is better', color: 0x5a2a4a, ink: '#f0c890', awn: [0x4a3a5a, 0xa89c80], wall: 0x7a4a44, power: 1.6,
    fill(r, w) {
      for (const [x, z] of [[-1.9, -1.8], [0, -1.8], [1.9, -1.8], [-1, -3]] as const) r.put(coffeeTable(0x5a3c22, 1.3, 0.6), x, z).put(vinylStack(26, Math.round(x + 4)), x - 0.35, z, 90, { y: 0.42, solid: false }).put(vinylStack(26, Math.round(x + 7)), x + 0.3, z, 90, { y: 0.42, solid: false });
      r.put(shopCounter(1.8, 0x5a2a4a, false), 1.9, -3.4).put(recordPlayer(), 1.6, -3.4, 180, { y: 0.99, solid: false });
      r.put(jukebox(), -2.6, -3.9, 20).hum('jukebox', -2.4, -3.6, 0.5);
      (['band night', 'second trumpet', 'choir', 'last dance'] as const).forEach((n, i) => poster(w, n, -1.2 + i * 1.1, 2));
      lamps(r, 0x8a4a2a, [-1.4, 1.4]);
    },
  },
  flowers: {
    name: 'Noor and daughters', line: 'the daughters are roses', color: 0x3f5a34, awn: [0xb0aa98, 0x4a6a3a], wall: 0x7a8a6a, rope: 'DO NOT FEED THE FERN. PATCH',
    fill(r) {
      const kinds = ['tulip', 'poppy', 'daisy', 'marigold', 'lavender'] as const;
      for (let i = 0; i < 10; i++) r.put(bucketOf(kinds[i % 5], i), -2.4 + (i % 5) * 1.1, -1.4 - Math.floor(i / 5) * 0.8);
      r.put(shopCounter(2, 0x3f5a34, false), 0.8, -3.2).put(pottedPlant('daisy', 0.12), 0.4, -3.2, 0, { y: 0.99, solid: false }).put(till(0x3f5a34), 1.4, -3.2, 180, { y: 0.99 });
      r.put(roseBush(1.3, 0xa03a4a, 2), -2.4, -3.6).put(sunflower(1.9, 3), 2.7, -3.8, -20).put(pottedPlant('palm', 0.26, 0x9a5a38, 5), 2.7, -1.5).put(wateringCan(), -0.8, -3.1, 40);
      lamps(r, 0x4a6a3a);
    },
  },
  sweets: {
    name: 'One more', line: 'last one, promise', color: 0x8a4a5a, ink: '#f4e0c0', awn: [0xb8a898, 0x9a4a5a], wall: 0x9a8a84, tiled: true,
    fill(r, w) {
      r.put(shopCounter(3.6, 0x8a4a5a, true, 'cakes', 7), 0, -2.6).put(till(0x7a3a4a), -1.4, -2.6, 180, { y: 1.18 });
      r.put(shopShelves(2.9, 'jars', 0x9a8c74, 3), -1.5, -r.depth + 0.02).put(shopShelves(2.9, 'jars', 0x9a8c74, 5), 1.5, -r.depth + 0.02);
      r.each(stool(0x9a4a5a), [[-0.9, -1.4], [0.5, -1.5], [1.6, -1.3]]).put(display(5, 0.5), 0, -0.5);
      for (let i = 0; i < 6; i++) r.put(sweetJar(i), -2 + i * 0.8, -0.5, 0, { y: 0.52, solid: false });
      lamps(r, 0x9a4a5a);
      w.left(label('SUGAR DOES NOT EXPIRE. I CHECKED. PATCH', 0.6, 0), 1.3, 1.7);
    },
  },
  pharmacy: {
    name: 'Mortar and pest', line: 'yes, we know', color: 0x2a4a4a, trade: 'mortar', wall: 0x7a8f8a, tiled: true,
    fill(r) {
      r.put(shopShelves(2.9, 'bottles', 0x3a2618, 2), -1.5, -r.depth + 0.02).put(shopShelves(2.9, 'jars', 0x3a2618, 8), 1.5, -r.depth + 0.02);
      r.put(shopCounter(3.4, 0x2a4a4a, true), 0, -2.6).put(till(0x2a4a4a), 1.2, -2.6, 180, { y: 1.18 });
      r.each(woodChair(0x3a2618), [[-2.6, -1.4, 70], [-2.6, -2.2, 90]]);
      r.put(display(4, 0.5), 0, -0.5);
      for (const [x, c] of [[-1.2, 0x8a2a24], [0, 0x2a6a4a], [1.2, 0x2a4a8a]] as const) r.put(carboy(c), x, -0.5, 0, { y: 0.52, solid: false });
      lamps(r, 0x2a4a4a);
    },
  },
  cobbler: {
    name: 'Sole mates', line: 'both feet welcome', color: 0x5a3420, awn: [0x8a7a5a, 0x5a3420], trade: 'boot', wall: 0x7a6a50, power: 1.6,
    fill(r, w) {
      r.put(bookcase(2.8, 2.3, 0x4a2e1a, 'empty', 2), -1.4, -r.depth + 0.2).put(bookcase(2.8, 2.3, 0x4a2e1a, 'empty', 2), 1.5, -r.depth + 0.2);
      for (let i = 0; i < 28; i++) r.put(i % 4 ? shoes([0x3a2418, 0x5a2f24, 0x2a2c30, 0x7a5a34][i % 4], i % 2 === 0) : workBoots(0x4a3220, false), -2.6 + (i % 7) * 0.84, -r.depth + 0.24, 0, { y: 0.15 + Math.floor(i / 7) * 0.5, solid: false });
      r.put(desk(0x5a3c22, 1.6, 2), 1.2, -2.6, 0).put(deskLamp(0x6a3a24), 1.7, -2.7, -30, { y: 0.76 }).put(workBoots(0x3f5a40, true), 0.9, -2.6, 30, { y: 0.76, solid: false }).put(stool(0x5a3420), 1.1, -3.2);
      r.each(footstool(0x6a3a28), [[-1.4, -1.6, 0], [-0.4, -1.5, 10]]).put(armchair(0x6a3a28, true, true), -2.2, -2.3, 60);
      w.left(label('LEFT SHOES HERE. RIGHT SHOES ALSO HERE', 0.7, 2), 1.3, 1.9);
    },
  },
  hats: {
    name: 'Off the top', line: 'hats', color: 0x6a2f28, awn: [0xa89c80, 0x6a2f28], wall: 0x8a7a6a,
    fill(r, w) {
      for (let i = 0; i < 9; i++) r.put(hatStand(i), -2.4 + i * 0.6, -0.7 - (i % 2) * 0.45);
      r.put(shopCounter(2.4, 0x6a2f28, true), 0.9, -2.8).put(mirrorOnStand(), -1.8, -2.6, 30).put(wingChair(0x6a5a3a), -2.4, -3.6, 40);
      r.put(shopShelves(3, 'boxes', 0x4a2e1a, 5), 0.8, -r.depth + 0.02);
      lamps(r, 0x6a2f28);
      poster(w, 'vote vel', -2.2);
    },
  },
  travel: {
    name: 'The other end', line: 'one destination, great views', color: 0x24506a, ink: '#f0d8a0', awn: [0xb0aa98, 0x24506a], wall: 0x6a7f8a,
    fill(r, w) {
      r.put(desk(0x5a3c22, 1.6, 1), 0.4, -2.7, 180).put(personalBit('postcard'), 0.2, -2.7, 20, { y: 0.76, solid: false }).put(tableLamp(0x24506a, 'brass'), 0.9, -2.8, 0, { y: 0.76, solid: false });
      r.each(woodChair(0x5a3420), [[0, -1.8, 175], [0.9, -1.8, 185], [0.4, -3.4, 0]]);
      (['new home', 'earth', 'atrium', 'pond'] as const).forEach((n, i) => poster(w, n, -2.2 + i * 1.4, 1.8));
      r.each(suitcase('leather', 0x6a3f22, 1), [[-2, -1.4, 20], [-1.9, -1.4, -10, 0.3]]).put(suitcase('child', 0xb08a24, 2), -1.3, -1.2, 40);
      r.put(pottedPlant('palm', 0.26, 0x7a7a6a, 3), 2.6, -1.4);
      lamps(r, 0x24506a, [-1, 1]);
    },
  },
  cafe: {
    name: 'Half past', line: 'coffee, cake, gossip', color: 0x54402a, awn: [0xb5a98c, 0x54603c], trade: 'cup', wall: 0x8a7a5a, rope: 'CLOSED FOR 128 MORE YEARS. PATCH',
    fill(r, w) {
      r.put(barCounter(3.4, 0x54603c), 0.6, -3.1).put(coffeeMachine(), 0, -3.2, 0, { y: 1.09 }).put(till(), 1.7, -3.1, 180, { y: 1.09 }).each(barStool(0x54603c), [[-0.6, -2.3], [0.6, -2.3], [1.8, -2.25]]);
      r.put(shopShelves(3.4, 'jars', 0x4a2e1a, 7), 0.6, -r.depth + 0.02).put(louMenuBoard(3), -2.2, -r.depth + 0.05, 0, { y: 1.6, solid: false });
      r.put(sideTable(0x5a3420, 0.72), -2.2, -1.8).each(woodChair(0x5a3420), [[-2.2, -2.5, 0], [-1.5, -1.6, -80]]).put(crewMug('Lou'), -2.2, -1.8, 30, { y: 0.72, solid: false });
      lamps(r, 0x54603c, [-2.2, 0.4, 1.8]);
      poster(w, 'coffee', -1.1, 2.1);
    },
  },
  clocks: {
    name: 'About time', line: 'all of them are right twice a day', color: 0x2f3a44, trade: 'spectacles', wall: 0x5f6a6a, power: 1.5,
    fill(r, w) {
      const kinds = ['round', 'pendulum', 'kitchen', 'sunburst'] as const;
      for (let i = 0; i < 18; i++) w.back(wallClock(kinds[(i * 3) % 4], (i * 5) % 12, (i * 17) % 60), -2.6 + (i % 6) * 1.04, 1.35 + Math.floor(i / 6) * 0.62);
      r.put(desk(0x4a2e1a, 1.8, 2), 0, -2.8, 180).put(deskLamp(0x2f3a44), 0.6, -2.9, 160, { y: 0.76 }).put(personalBit('watch'), 0, -2.7, 0, { y: 0.76, solid: false }).put(stool(0x4a2e1a), 0, -3.5);
      r.put(display(4.4, 0.5), 0, -0.5);
      for (let i = 0; i < 5; i++) r.put(wallClock('sunburst', i * 2, i * 9), -1.8 + i * 0.9, -0.62, 0, { y: 0.8, solid: false });
      r.hum('clock', 0, -2, 1);
    },
  },
  lost: {
    name: 'Lost and found', line: 'mostly found', color: 0x7a5a1e, ink: '#f0e0b0', wall: 0x7a7458, power: 1.7, rope: 'ONE UMBRELLA PER PERSON. PATCH',
    fill(r, w) {
      r.put(shopShelves(2.9, 'boxes', 0x5a4a30, 11), -1.5, -r.depth + 0.02).put(bookcase(2.6, 2.3, 0x5a4a30, 'treasures', 7), 1.6, -r.depth + 0.2);
      r.put(shopCounter(3, 0x7a5a1e, false), 0, -2.4).put(label('IS THIS YOURS? IT WAS HERE FIRST', 0.6, 0), 0.5, -2.08, 0, { y: 0.6, solid: false });
      const cases = ['leather', 'shell', 'vanity', 'duffel', 'child', 'trunk'] as const;
      for (let i = 0; i < 8; i++) r.put(suitcase(cases[i % 6], [0x6a3f22, 0x3f5a64, 0x7a2f28, 0x54603c][i % 4], i % 5), -2.5 + (i % 4) * 0.7, -1.1 - Math.floor(i / 4) * 0.6, i * 31, { y: i === 5 ? 0.3 : 0 });
      r.put(clothesRail(1.4, 9, 12, 'coat'), 2.2, -1.6, -50).put(hatStand(2), 1.2, -1.1);
      poster(w, 'lost cat', 0.1, 2);
      lamps(r, 0x7a5a1e, [-1, 1]);
    },
  },
  diner: {
    name: 'Lou\'s', line: 'eat something', color: 0x7a2a24, ink: '#f4dca0', awn: [0xb5a98c, 0x7a2a24], wall: 0x7f948c, tiled: true, power: 2.6, lamp: 0xffd2a0,
    fill(r, w) {
      const half = r.w / 2;
      r.put(barCounter(r.w - 3, 0x3a5a5c), -0.4, -2.5).put(coffeeMachine(), -half + 2, -2.6, 0, { y: 1.09 }).put(till(), half - 2.6, -2.5, 180, { y: 1.09 });
      for (let x = -half + 1.8; x < half - 2; x += 0.95) r.put(barStool(), x, -1.75);
      r.put(cooker(0x9a9c98, true), -half + 1, -r.depth + 0.4).put(cooker(0x9a9c98), -half + 1.8, -r.depth + 0.4).put(extractorHood(0x8d9594), -half + 1.4, -r.depth + 0.2, 0, { y: 1.8 });
      r.put(kitchenUnit(2.4, 'shelves', 0x54606a, 0x9a9c98, 3), 0.4, -r.depth + 0.35).put(pot(0.2, 0.26, 0x9a9e9c), -half + 1, -r.depth + 0.4, 0, { y: 0.93 }).put(plateStack(14), 0, -r.depth + 0.4, 0, { y: 0.93 }).put(plateStack(11, 0x8fa0a0), 0.4, -r.depth + 0.4, 0, { y: 0.93 });
      w.back(panRail(2.4, 5), 0.6, 2.1);
      w.back(jarRow(9, 6), 2.8, 1.6);
      w.back(louMenuBoard(0), half - 1, 1.4);
      r.put(crewMug('Eddo'), 0.6, -2.35, 30, { y: 1.09, solid: false }).put(plateStack(1), 0.3, -2.35, 0, { y: 1.09, solid: false });
      lamps(r, 0x7a2a24, Array.from({ length: Math.floor(r.w / 1.6) }, (_, i) => -half + 1.6 + i * 1.6), -2.3);
      r.hum('fridge', half - 1, -r.depth + 0.5).hum('jukebox', 0, -1, 0.5);
    },
  },
  skates: {
    name: 'Cold feet', line: 'skates by the hour, bruises free', color: 0x24465a, awn: [0xa8a898, 0x24465a], wall: 0x6a828a, rope: 'SIZE 43 LEFT IS MISSING. SORRY. PATCH',
    fill(r, w) {
      r.put(skateRack(2.7), -1.5, -r.depth + 0.02).put(skateRack(2.7, 0.4), 1.5, -r.depth + 0.02);
      r.put(shopCounter(2.8, 0x24465a, false), 0.4, -2.7).put(till(0x24465a), 1.3, -2.7, 180, { y: 0.99 }).put(crewMug('Bashir', false), 0, -2.6, 40, { y: 0.99, solid: false });
      r.each(skatePair(), [[-0.5, -2.65, 20, 0.99], [0.6, -2.7, -30, 0.99]], { solid: false });
      r.each(skateAid(), [[-2.5, -1.2, 40]]).put(skateAid(0x2f5a6a), -1.9, -1.1, 20);
      lamps(r, 0x24465a);
      poster(w, 'skating', 0);
    },
  },
  cocoa: {
    name: 'Marshmallow', line: 'cocoa, more cocoa', color: 0x5a3420, ink: '#f0dcb8', awn: [0xb8aa90, 0x5a3420], trade: 'cup', wall: 0x8a6a50, rope: 'IT IS STILL WARM. DO NOT ASK HOW. PATCH',
    fill(r) {
      r.put(barCounter(3.6, 0x6a3a28), 0.4, -2.6).put(coffeeMachine(), -0.4, -2.7, 0, { y: 1.09 }).put(pot(0.2, 0.28, 0x9a6a3a), 0.9, -2.7, 0, { y: 1.09 }).each(barStool(0x8a4a30), [[-0.9, -1.8], [0.2, -1.8], [1.3, -1.85]]);
      r.put(shopShelves(3, 'jars', 0x4a2e1a, 4), 0.4, -r.depth + 0.02).put(plateStack(8), 1.6, -2.6, 0, { y: 1.09 });
      r.each(mug(0x9a4a30), [[0.2, -2.35, 10, 1.09], [0.45, -2.4, 80, 1.09], [1.2, -2.35, 200, 1.09]], { solid: false });
      lamps(r, 0x8a4a30);
    },
  },
  luggage: {
    name: 'Left luggage', line: 'and right luggage', color: 0x3a4a3c, ink: '#e0d2a4', trade: 'key', wall: 0x7a7a62, power: 1.8, rope: 'BRING YOUR TICKET. OR YOUR FACE. PATCH',
    fill(r, w) {
      r.put(shopCounter(4, 0x3a4a3c, false), 0, -2.3).put(craneItems('briefcase'), -1.2, -2.3, 12, { y: 0.99, solid: false }).put(label('A. CRANE. 1 OF 11. NEVER COLLECTED', 0.4, 0), -1.2, -1.98, 0, { y: 0.7, solid: false });
      w.back(tagWall(2.8), 0, 1.5);
      const cases = ['leather', 'trunk', 'shell', 'vanity', 'duffel', 'child'] as const;
      for (let i = 0; i < 16; i++) r.put(suitcase(cases[(i * 5) % 6], [0x6a3f22, 0x3f5a64, 0x7a2f28, 0x54603c, 0x3a2a20][i % 5], i % 6), -2.6 + (i % 8) * 0.74, -r.depth + 0.4 + (i > 7 ? 0.05 : 0), (i * 37) % 24 - 12, { y: i > 7 ? 0.62 : 0, solid: i < 8 });
      lamps(r, 0x3a4a3c, [-1.4, 1.4]);
    },
  },
  bowling: {
    name: 'Halfway Lanes', line: 'half of us are winning', color: 0x24384a, ink: '#e6cf94', trade: undefined, wall: 0x5a4a5a, power: 2.2, rope: 'LANE 1: SPLIT SINCE YEAR 12. DO NOT TOUCH',
    fill(r, w) {
      r.put(bowlingLanes(r.depth - 2), 0, -2);
      r.put(jukebox(), -r.w / 2 + 0.7, -1.3, 40).hum('jukebox', -r.w / 2 + 1, -1, 0.5);
      r.put(bowlingGear('trophy'), r.w / 2 - 0.6, -0.9, 0, { y: 0.92, solid: false }).put(shopCounter(1, 0x24384a, false), r.w / 2 - 0.7, -1, -90);
      r.each(bowlingGear('shoes'), [[-0.9, -0.9, 10], [0.9, -1.1, -20], [1.4, -0.9, 30]], { solid: false });
      w.left(teamScore(), 2.2, 1);
      lamps(r, 0x7a3018, [-2.4, 0, 2.4], -1.4);
      r.light(0, 2.4, -r.depth * 0.6, 0xffc890, 1.6, 6);
    },
  },
  greens: {
    name: 'Half a turnip', line: 'fresh when we left', color: 0x3f5a34, awn: [0xb5a98c, 0x4a6a3a], wall: 0x8a8a62, rope: 'THE TURNIP IS NOT FOR SALE. PATCH',
    fill(r) {
      for (const [x, k] of [[-1.7, 1], [0, 2], [1.7, 3]] as const) r.put(marketStall(k === 2 ? 'pots' : 'fruit', 0x4a6a3a, 0xb5a98c, k), x, -2.2, 0, { scale: 0.86 });
      r.put(shopShelves(3, 'boxes', 0x5a4a30, 3), 0, -r.depth + 0.02).put(till(0x3f5a34), 0, -1.2, 180, { y: 1 });
      r.put(shopCounter(1.4, 0x3f5a34, false), 0, -1.2);
      lamps(r, 0x4a6a3a);
    },
  },
  spices: {
    name: 'A pinch of everything', line: 'sneezing is a compliment', color: 0x8a4a1a, ink: '#f4dca0', awn: [0xb8a070, 0x8a4a1a], trade: 'mortar', wall: 0x8a6a3a,
    fill(r) {
      r.put(shopShelves(3, 'jars', 0x5a3420, 21), -1.5, -r.depth + 0.02).put(shopShelves(3, 'jars', 0x5a3420, 22), 1.5, -r.depth + 0.02);
      r.put(shopCounter(2.6, 0x8a4a1a, true), 0.6, -2.7).put(till(0x6a3a1a), 1.6, -2.7, 180, { y: 1.18 }).put(display(5, 0.5), 0, -0.6);
      const heaps = [0x9a5a14, 0x8a2a14, 0xa88a24, 0x5a3a1a, 0x6a7a34, 0xa89a7a, 0x7a3a2a];
      heaps.forEach((c, i) => r.put(spiceHeap(c), -2.1 + i * 0.7, -0.6, 0, { y: 0.52, solid: false }));
      lamps(r, 0x8a4a1a);
    },
  },
  cheese: {
    name: 'Hole foods', line: 'mostly air', color: 0x9a7a24, ink: '#3a2414', awn: [0xb8aa80, 0x9a7a24], wall: 0x8a8470, tiled: true,
    fill(r, w) {
      r.put(shopCounter(3.6, 0x9a7a24, true, 'none'), 0, -2.6).put(shopShelves(3.4, 'boxes', 0x6a4a24, 8), 0, -r.depth + 0.02).put(display(4.8, 0.5), 0, -0.6);
      for (let i = 0; i < 13; i++) r.put(cheeseWheel(i % 4), -2 + (i % 7) * 0.66, -0.6, i * 50, { y: 0.52 + (i > 6 ? 0.17 : 0), solid: false });
      for (let i = 0; i < 6; i++) r.put(cheeseWheel(i % 4), -1.4 + i * 0.55, -2.6, i * 40, { y: 1.18, solid: false });
      lamps(r, 0x9a7a24);
      w.left(label('NOT CHEESE ANY MORE. PATCH', 0.5, 2), 1.3, 1.7);
    },
  },
  quilts: {
    name: 'Forty winks', line: 'blankets for a long night', color: 0x4a3f5a, awn: [0xa89c8c, 0x4a3f5a], wall: 0x7a7080, power: 1.9,
    fill(r) {
      r.put(crewBed(0x54371f, 0x7a3a3a, 'made', 4), -1.3, -2.6).put(bookcase(2.4, 2.3, 0x4a2e1a, 'empty', 1), 1.6, -r.depth + 0.2);
      for (let i = 0; i < 16; i++) r.put(foldedCloth(0.44, 0.26, 4, [0x7a3a2a, 0x4a6a72, 0x8a7a3a, 0x5a6a4a, 0x6a4a5a, 0x3f6488][i % 6]), 0.75 + (i % 4) * 0.56, -r.depth + 0.22, 0, { y: 0.14 + Math.floor(i / 4) * 0.5, solid: false });
      r.put(rug(2, 2.8, 'kilim'), 1, -2).put(rockingChair(0x5a3420, 0x3f6488), 1.8, -1.9, -40).put(blueKnitting('scarf'), 1.8, -1.9, 0, { y: 0.5, solid: false }).put(floorLamp(0x8a6a8a), 2.6, -2.8);
      lamps(r, 0x4a3f5a, [-1.4, 1]);
    },
  },
  club: {
    name: 'The second trumpet', line: 'the first one is asleep', color: 0x2a2434, ink: '#f0b060', wall: 0x4a2a34, power: 1.3, lamp: 0xff9a6a, rope: 'BAND PRACTICE: THURSDAY, YEAR 340',
    fill(r, w) {
      r.put(uprightPiano(0x3f2314), -1.8, -3.6, 25).put(drumKit(), 0.4, -3.6).put(doubleBass(), 2, -3.4, -20).put(eddoTrumpet(), 1.2, -2.2, 0, { y: 0.46, solid: false }).put(woodChair(0x3a2618), 1.2, -2.3);
      r.each(sideTable(0x3a2618, 0.7), [[-2.2, -1.4], [0, -1.2], [2.3, -1.2]]).each(tableLamp(0x7a2a24, 'brass'), [[-2.2, -1.4, 0, 0.7], [0, -1.2, 0, 0.7], [2.3, -1.2, 0, 0.7]], { solid: false });
      r.each(woodChair(0x3a2618), [[-1.6, -1.2, 200], [0.6, -1, 200], [1.8, -0.9, 170]]);
      poster(w, 'second trumpet', -0.6, 2.2);
      poster(w, 'band night', 1.2, 2.2);
    },
  },
} satisfies Record<string, Shop>;

export type ShopName = keyof typeof SHOPS;

const spiceHeap = prop((m, color: number) => {
  m.lathe([[0.2, 0], [0.26, 0.12], [0.25, 0.12], [0.19, 0.03]], M.polished(TINT.brass, { rough: 0.4 }), { sides: 20 }).lathe([[0.23, 0.09], [0.16, 0.17], [0.07, 0.25], [0, 0.28]], M.soil(color), { sides: 16 }).box(0.1, 0.07, 0.006, M.paper(0xb8ac8a), { at: [0.05, 0.26, 0.05], rot: [-10, 8, 4], bevel: 0 });
});
const cheeseWheel = prop((m, k: number) => {
  const rind = M.leather([0x9a7424, 0x8a2f1e, 0x3a3226, 0xa8986a][k], { rough: 0.6, wear: 0.2 });
  m.cyl(0.2, 0.16, rind, { sides: 24, bevel: 0.03 }).cyl(0.13, 0.004, M.paper(0xb0a47c), { at: [0, 0.16, 0], sides: 18, bevel: 0 });
});

/** Low deal platform behind a shop window */
const display = prop((m, w: number, h: number) => {
  m.box(w, h, 0.7, M.wood(0x6a4a2c, { rough: 0.5 }), { bevel: 0.01 }).box(w, 0.02, 0.7, M.cloth(0x7a6a54), { at: [0, h, 0] });
});
const floorHair = prop((m) => {
  for (let i = 0; i < 26; i++) {
    const a = m.random() * 6.28;
    const x = (m.random() - 0.5) * 4;
    const z = (m.random() - 0.5) * 1.6;
    m.tube([[x, 0.004, z], [x + Math.cos(a) * 0.03, 0.012, z + Math.sin(a) * 0.03], [x + Math.cos(a + 1) * 0.06, 0.004, z + Math.sin(a + 1) * 0.06]], 0.0035, M.cloth([0x3a2416, 0x7a5a34, 0x8a3a1e][i % 3]), { sides: 4 });
  }
});
const foldedBook = prop((m, k: number) => {
  m.box(0.17, 0.035 + k * 0.006, 0.24, M.leather([0x5e2620, 0x27384e, 0x46543a, 0x7d6234, 0x5d4a5e][k]), { bevel: 0.004 }).box(0.16, 0.026, 0.236, M.paper(0xb8b09a), { at: [0.007, 0.005, 0.004], bevel: 0 });
});
const bucketOf = prop((m, kind: 'tulip' | 'poppy' | 'daisy' | 'marigold' | 'lavender', seed: number) => {
  m.lathe([[0.12, 0], [0.16, 0.3], [0.17, 0.31], [0.15, 0.28], [0.11, 0.02]], M.steel(0x7d8688, { rough: 0.5 }), { sides: 16 }).add(flowers(kind, 14, 0.34, undefined, seed), { at: [0, 0.2, 0] });
});
const sweetJar = prop((m, k: number) => {
  const c = [0x9a2f34, 0xb08a24, 0x3f7a4a, 0x7a3a6a, 0xc0a890, 0x2f5a7a][k % 6];
  for (let i = 0; i < 46; i++) m.ball(0.022, M.gloss(c), { at: [Math.cos(i * 2.4) * (0.02 + (i % 4) * 0.024), 0.03 + Math.floor(i / 9) * 0.036, Math.sin(i * 2.4) * (0.02 + (i % 4) * 0.024)], sides: 6 });
  m.lathe([[0.1, 0], [0.12, 0.03], [0.12, 0.24], [0.08, 0.29], [0.08, 0.3]], M.glass(0xc8d4d4, 0.16), { sides: 16 }).cyl(0.09, 0.04, M.polished(TINT.brass, { rough: 0.35 }), { at: [0, 0.3, 0], sides: 16 });
});
const carboy = prop((m, color: number) => {
  m.lathe([[0.02, 0], [0.13, 0.02], [0.17, 0.14], [0.13, 0.28], [0.05, 0.36], [0.045, 0.44], [0.06, 0.46]], M.glass(color, 0.6), { sides: 18 }).lathe([[0.05, 0], [0.03, 0.05], [0.06, 0.1], [0, 0.17]], M.glass(color, 0.7), { at: [0, 0.46, 0], sides: 14 });
});
const mirrorOnStand = prop((m) => {
  const wood = M.wood(0x4a2e1a);
  for (const s of [-1, 1]) m.box(0.05, 1.6, 0.05, wood, { at: [s * 0.36, 0, 0] }).box(0.06, 0.05, 0.5, wood, { at: [s * 0.36, 0, 0] });
  m.box(0.64, 1.4, 0.03, wood, { at: [0, 0.2, 0], rot: [-6, 0, 0] }).box(0.56, 1.32, 0.01, M.polished(0x8a9698, { rough: 0.05 }), { at: [0, 0.24, 0.014], rot: [-6, 0, 0], bevel: 0 });
});

/** A shop front in the wall nearest to a tile; the diner is twice as wide */
export const shopRoom = (id: string, shop: ShopName, col: number, row: number, over: Partial<RoomWish> = {}): RoomWish & { shop: ShopName } => ({ id, shop, at: [col, row], w: shop === 'diner' ? 9 : shop === 'bowling' ? 6 : 5, h: 2.8, sill: shop === 'diner' || (SHOPS[shop] as Shop).rope ? 0 : 0.45, floor: 0, depth: shop === 'bowling' ? 10 : 4.6, roomW: shop === 'diner' ? 11 : shop === 'bowling' ? 8 : 6.4, roomH: 3.4, ...over });

/** Fills and signs a shop declared with `shopRoom`. `proud` is the depth of the wall style. */
export function openShop(stage: Stage, wish: RoomWish & { shop: ShopName }, proud = 0.3): void {
  const s: Shop = SHOPS[wish.shop];
  stage.room(wish.id, (r) => {
    const floor = s.tiled ? M.ceramic(0x6f7a74, { rough: 0.3 }) : undefined;
    const walls = homely(r, { wall: s.wall, frame: s.color, floor, lamp: s.lamp, power: s.power ?? 2.2, proud: proud - 0.06, glass: s.rope || wish.shop === 'diner' ? undefined : M.glass(0x243032, 0.05) });
    s.fill(r, walls);
    const out = r.fit.front - r.fit.back + proud + 0.02;
    const top = (wish.sill ?? 0) + r.fit.openH;
    if (s.rope) r.put(ropeBarrier(Math.min(4, r.fit.openW - 0.8), s.rope), 0, -0.25);
    if (wish.shop === 'diner') for (const x of [-r.fit.openW / 2 + 1.1, r.fit.openW / 2 - 1.1]) r.put(dinerBooth(), x, out + 1.1);
    r.put(shopBoard(s.name, Math.min(r.fit.openW, 6), s.color, s.ink ?? '#d8c48c', s.line), 0, out, 0, { y: top + 0.34, solid: false });
    if (s.awn) r.put(awning(r.fit.openW, 1.25, s.awn[0], s.awn[1], wish.id.length % 3 === 0 ? 1 : 0), 0, out, 0, { y: top + 0.28, solid: false });
    if (s.trade) r.put(tradeSign(s.trade), r.fit.openW / 2 + 0.6, out, 0, { y: top + 0.6, solid: false });
    r.light(0, top - 0.3, out + 0.9, s.lamp ?? 0xffc890, 1.1, 5);
  });
}
