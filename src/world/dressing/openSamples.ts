import type { Samples } from '../props/library';
import type { Island } from './openFloor';
import * as o from './openScenes';

/** Every scene of `openScenes.ts` on the workbench, in three parts: `--bench floor-1` to `floor-3` */
export function openSamples(part: number): Samples {
  const made: Record<string, Island> = {
    benches: o.benches(), 'waiting benches': o.waitingBenches(), 'round the tree': o.roundTheTree(4.6, 'blossom'), cafe: o.cafe(0x3f5f57, 0xb8a987, 0x4a6a62, 'Lou'),
    'cards on crates': o.cardsOnCrates(['Mags', 'Tomas']), parlour: o.parlour(0x5a6a4a), settees: o.settees(), 'deck up': o.deckUp(), 'pallet cartons': o.palletStop('cartons'), 'pallet drums': o.palletStop('drums'),
    'forklift stop': o.forkliftStop(0x3f6a6a, '12'), 'tea break': o.teaBreak('Mags'), 'berth on the way': o.berthOnTheWay(12), harvest: o.harvest(1), beds: o.beds('cabbage'), picnic: o.picnic(), 'wild corner': o.wildCorner(), clipped: o.clipped('robot'),
    'green room': o.greenRoom(), column: o.column(['atrium', 'pond', 'skating'], 0x2c4038), stall: o.stall('books'), kiosk: o.kioskIsland('Questions', 'answers from year 340', 0x6a3a24), tank: o.tank('cracked'),
  };
  for (const [name, i] of Object.entries(o)) if (typeof i === 'object' && 'put' in i && 'r' in i && i.r > 1.15) made[name] = i as Island;
  const all = Object.entries(made);
  const n = Math.ceil(all.length / 3);
  return Object.fromEntries(all.slice(part * n, part * n + n).map(([name, i], k) => [name, { width: Math.max(5, i.r * 2), build: (s) => i.put(s, k) }]));
}
