import type { AlienStrain, MapId, TowerType } from '../types';

/**
 * Odd orders. The company's scheduler still prints the orders for the day, and nobody has ever found the switch.
 * An order is a held map played again under rules of its own: a clean deck, everything built for it is paid back when it
 * is over, and there is something extra in it. What an order changes is a value in `OrderRules`; the engine never asks
 * which order it is.
 */
export type OrderId = 'plates' | 'wash' | 'print' | 'drill' | 'power' | 'breaks' | 'reply' | 'wax' | 'quiet';

export interface OrderRules {
  /** Of everything that is thrown, kicked or jumps */
  gravity: number;
  /** The aliens: how large, how tough, how fast, how many, and what each pays */
  size: number;
  hp: number;
  speed: number;
  count: number;
  bounty: number;
  /** Every drone is one of these */
  drones: AlienStrain | null;
  /** Seconds between waves, instead of the usual */
  breaks: number | null;
  /** The only defenses there are, and what they cost */
  only: TowerType[] | null;
  price: number;
  /** Part of every hit that everybody close by gets as well */
  share: number;
  /** A floor to slide on */
  waxed: boolean;
  /** The gun stays in the locker, and the ability comes back this much faster */
  unarmed: boolean;
  recharge: number;
}

export const PLAIN: OrderRules = { gravity: 1, size: 1, hp: 1, speed: 1, count: 1, bounty: 1, drones: null, breaks: null, only: null, price: 1, share: 0, waxed: false, unarmed: false, recharge: 1 };

export interface OrderDef {
  id: OrderId;
  title: string;
  /** As the scheduler prints it */
  text: string;
  /** Written on it by hand afterwards */
  scribble: [who: 'Patch' | 'Solaris' | 'Mags' | 'Oona', line: string];
  /** What is said about it in the report */
  done: [who: 'patch' | 'solaris', line: string];
  /** What it means for whoever has to do it */
  means: string;
  /** Times what holding the sector pays */
  pay: number;
  rules: Partial<OrderRules>;
}

export const ORDERS: OrderDef[] = [
  {
    id: 'plates',
    title: 'Gravity out for cleaning',
    text: 'The gravity plates on this deck will be cleaned today. Forty per cent remain in service. Hold on to hot drinks.',
    scribble: ['Patch', 'I am holding on to a hot drink.'],
    done: ['patch', 'The gravity is back in. There was some left over.'],
    means: 'Everything flies further and comes down later: aliens, balls, and you.',
    pay: 1.5,
    rules: { gravity: 0.4, hp: 1.15 },
  },
  {
    id: 'wash',
    title: 'Washed too hot',
    text: 'The laundry regrets that a delivery was washed at the wrong temperature. Please check the number of items.',
    scribble: ['Patch', 'They are SMALL now. There are a lot more of them.'],
    done: ['patch', 'I have hung them up to dry.'],
    means: 'Aliens are half the size, half as tough and quicker, and there are nearly twice as many.',
    pay: 2,
    rules: { size: 0.58, hp: 0.5, speed: 1.2, count: 1.8, bounty: 0.6 },
  },
  {
    id: 'print',
    title: 'Large print',
    text: 'For better legibility, visitors to this deck are issued in large print until further notice.',
    scribble: ['Mags', 'I can read them from here, thank you.'],
    done: ['solaris', 'Nobody has asked for the small print.'],
    means: 'Half as many aliens, half as large again, and more than twice as tough.',
    pay: 2,
    rules: { size: 1.5, hp: 2.2, speed: 0.9, count: 0.55, bounty: 1.8 },
  },
  {
    id: 'drill',
    title: 'Fire drill',
    text: 'This is a drill. For the duration of the drill, everything with eight legs will explode. Staff with eight legs are excused.',
    scribble: ['Oona', 'For a drill it is very thorough.'],
    done: ['solaris', 'The drill is over. Attendance was excellent.'],
    means: 'Every drone is a volatile one. They set each other off, and your defenses with them.',
    pay: 2,
    rules: { drones: 'volatile' },
  },
  {
    id: 'power',
    title: 'Saving electricity',
    text: 'To save electricity, everything with a plug is switched off. Staff are reminded that a spring does not need a plug.',
    scribble: ['Solaris', 'I have a plug. We are not discussing it.'],
    done: ['solaris', 'We have saved enough electricity to boil an egg. Not that egg.'],
    means: 'Only barricades, spikes, plates, sealant, charges, blades, rams and crushers. They cost a third less.',
    pay: 2.5,
    rules: { only: ['barricade', 'spikes', 'mag_plate', 'tar', 'mine', 'wall_blades', 'wall_ram', 'ceil_crusher'], price: 0.67 },
  },
  {
    id: 'breaks',
    title: 'Short breaks',
    text: 'A break is six seconds. Breaks may not be saved up, added together or remembered fondly.',
    scribble: ['Mags', 'In my day we had a union.'],
    done: ['patch', 'I have sat down now. It is very nice.'],
    means: 'Six seconds between waves. What is not built before the first one has to be built in the middle of it.',
    pay: 2,
    rules: { breaks: 6 },
  },
  {
    id: 'reply',
    title: 'Reply to all',
    text: 'Whatever is sent to one of them is sent to everybody within five metres. Please think before you send.',
    scribble: ['Solaris', 'I once did this with a lullaby.'],
    done: ['solaris', 'Everybody has received everything. There were no questions.'],
    means: 'Aliens that stand close together share every hard hit. There are half as many again.',
    pay: 1.5,
    rules: { share: 0.45, count: 1.5, hp: 1.25, bounty: 0.75 },
  },
  {
    id: 'wax',
    title: 'Fresh wax',
    text: 'The floor of this deck has been waxed. Running is not advised. Stopping is not possible.',
    scribble: ['Patch', 'That was me. I am very proud of it.'],
    done: ['patch', 'Nineteen skid marks. I will start again from the left.'],
    means: 'Everybody slides. Hits push aliens much further, over the edge if there is one, and you too.',
    pay: 1.5,
    rules: { waxed: true, hp: 1.15 },
  },
  {
    id: 'quiet',
    title: 'Quiet hours',
    text: 'No hand weapons on this deck until further notice. Other noises are at your own discretion.',
    scribble: ['Patch', 'Does a grenade count? I will ask afterwards.'],
    done: ['solaris', 'There were no complaints. There was nobody left to complain.'],
    means: 'Your gun is in the locker. Your ability comes back five times as fast.',
    pay: 2,
    rules: { unarmed: true, recharge: 5 },
  },
];

export const ORDER_MAP = Object.fromEntries(ORDERS.map((o) => [o.id, o])) as Record<OrderId, OrderDef>;
export const isOrder = (id: unknown): id is OrderId => typeof id === 'string' && id in ORDER_MAP;
export const rulesOf = (id: OrderId | null): OrderRules => (id ? { ...PLAIN, ...ORDER_MAP[id].rules } : PLAIN);

// ---------- Which have been carried out, and where: a keepsake, apart from the run ----------

const STORE = 'oddwatch.orders.v1';
let stamped: Set<string> | null = null;

function stamps(): Set<string> {
  if (stamped) return stamped;
  stamped = new Set();
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(STORE) ?? '[]');
    if (Array.isArray(kept)) for (const k of kept) if (typeof k === 'string') stamped.add(k);
  } catch {
    // No storage: nothing has been stamped
  }
  return stamped;
}

export const isStamped = (id: OrderId, map: MapId): boolean => stamps().has(`${id}/${map}`);
export const stampsOn = (map: MapId): number => ORDERS.filter((o) => isStamped(o.id, map)).length;

export function stamp(id: OrderId, map: MapId): void {
  stamps().add(`${id}/${map}`);
  try {
    window.localStorage.setItem(STORE, JSON.stringify([...stamps()]));
  } catch {
    // Until the page is closed
  }
}
