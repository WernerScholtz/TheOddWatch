import { chair, crate, drum, mug, stool, table, books, clock, cageLamp, jerrycan } from '../props/basics';
import { M, TINT } from '../stage/matter';
import type { Dressing } from './dressing';

export const quarters: Dressing = {
  decks: { plaza: { name: 'lino' }, sanctum: { name: 'boards' }, hive: { name: 'tread' } },
  rooms: [{ id: 'test', at: [18, 11.5], w: 2.6, h: 2.7, depth: 3 }],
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
    stage.room('test', (r) => {
      r.shell({ wall: M.paint(0x8a7f68), floor: M.wood(0x5a4028), ceiling: M.paint(0x5a5a52), frame: M.paint(TINT.oxide) });
      r.put(crate(1.2, 0.8, 0.8, TINT.amber), 0.4, -2);
      r.light(0, 2.4, -1.4, 0xffc890, 2, 7);
    });
  },
};
