import { chair, crate, drum, mug, stool, table, books, clock, cageLamp, jerrycan } from '../props/basics';
import { M, TINT } from '../stage/matter';
import type { RoomWish } from '../stage/wallRuns';
import type { Dressing } from './dressing';

/** Upstairs windows: shallow, lit, curtains half drawn */
const upstairs = (id: string, col: number, row: number, w = 2, depth = 2.2): RoomWish => ({ id, at: [col, row], w, h: 1.7, sill: 5.1, floor: 4.5, roomW: w + 1.2, roomH: 2.7, depth });
const cabin = (id: string, col: number, row: number, over: Partial<RoomWish> = {}): RoomWish => ({ id, at: [col, row], w: 3.6, h: 2.7, depth: 4.2, roomW: 5.6, roomH: 3, ...over });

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
  cabin('gym', 10.4, 26.2, { w: 4.4, roomW: 6 }),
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
  // Upstairs
  ...[17.4, 19, 20.6, 22.2, 23.8, 25.4, 27, 28.6].map((c, i) => upstairs(`n${i}`, c, 11, i % 3 === 1 ? 2.6 : 2)),
  ...[17.4, 19, 20.6, 22.2, 23.8, 25.4, 27, 28.6].map((c, i) => upstairs(`s${i}`, c, 33.4, i % 3 === 2 ? 2.6 : 2)),
  ...[17.4, 19, 21, 25, 27, 28.6].map((c, i) => upstairs(`ni${i}`, c, 15, 2, 1.4)),
  ...[17.4, 19, 21, 25, 27, 28.6].map((c, i) => upstairs(`si${i}`, c, 29, 2, 1.4)),
  ...[17.6, 19.4, 21.2, 23, 24.8, 26.6].map((r, i) => upstairs(`w${i}`, 10.4, r)),
  ...[17.6, 19.4, 21.2, 23, 24.8, 26.6].map((r, i) => upstairs(`e${i}`, 35.6, r)),
];

export const quarters: Dressing = {
  decks: { plaza: { name: 'lino' }, sanctum: { name: 'boards' }, hive: { name: 'tread' } },
  rooms: ROOMS,
  dress(stage) {
    stage.spot(18, 14, 0, (s) => {
      s.put(table(1.4, 0.8, 0xb9b09a), 0, 0);
      s.each(chair(0xb0632c), [[-0.4, 0.75, 180], [0.4, 0.8, 165], [-0.4, -0.75, 10], [0.7, -0.7, -40]]);
      s.put(mug(0xd8d2c0), 0.3, 0.1, 40, { y: 0.755 });
      s.put(books(0.6, 3), -0.3, 0, 20, { y: 0.755 });
      s.put(crate(1.2, 0.8, 0.8, TINT.teal), 2.5, 0, 20);
      s.put(crate(0.8, 0.6, 0.6, TINT.oxide, 1), 2.5, 0, 50, { y: 0.8 });
      s.put(drum(TINT.navy), 3.8, 0.2);
      s.put(jerrycan(TINT.olive), 3.6, 0.8, 30);
      s.put(stool(0x5a2a1c), 1.3, 0.9);
    });
    stage.wall(20, 12, 1, (w) => {
      w.put(clock(3, 12), 0, 0.02, 0, { y: 2.6 });
      w.put(cageLamp(0xffb870, 3), 1.6, 0, 0, { y: 2.2 });
    });
    ROOMS.forEach((room, i) => {
      stage.room(room.id, (r) => {
        const up = (room.sill ?? 0) > 3;
        r.shell({ wall: M.paint([0x8a7f68, 0x6f8268, 0x7f6a5c, 0x5f7378][i % 4]), floor: M.wood(0x5a4028), ceiling: M.paint(0x5a5a52), frame: M.paint(up ? TINT.cream : TINT.oxide), glass: up || i % 2 ? M.glass() : undefined });
        r.light(0, up ? 1.9 : 2.5, -r.depth / 2, 0xffc890, up ? 1.4 : 2, up ? 5 : 7);
      });
    });
  },
};
