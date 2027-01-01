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
    text: 'The gravity plates on this deck are out for cleaning today. 40% gravity remains in service. Hold onto hot drinks.',
    scribble: ['Patch', 'I am holding onto a hot drink.'],
    done: ['patch', 'The gravity is back in. There was some left over.'],
    means: 'Low gravity: aliens, shots, and your jumps all fly farther and fall slower.',
    pay: 1.5,
    rules: { gravity: 0.4, hp: 1.15 },
  },
  {
    id: 'wash',
    title: 'Washed too hot',
    text: 'Laundry regrets that today\'s delivery was washed on the hot cycle. Please recount all items upon arrival.',
    scribble: ['Patch', 'They are TINY now. And there are a lot more of them.'],
    done: ['patch', 'I have hung them up to dry.'],
    means: 'Aliens are half size, faster, and half as tough, with nearly twice as many per wave.',
    pay: 2,
    rules: { size: 0.58, hp: 0.5, speed: 1.2, count: 1.8, bounty: 0.6 },
  },
  {
    id: 'print',
    title: 'Large print',
    text: 'For improved visibility, all visitors to this deck are being issued in large print until further notice.',
    scribble: ['Mags', 'Yeah, I can read them from here, thanks.'],
    done: ['solaris', 'Nobody has asked for the small print.'],
    means: 'Half as many aliens, 50% larger, and more than twice as tough.',
    pay: 2,
    rules: { size: 1.5, hp: 2.2, speed: 0.9, count: 0.55, bounty: 1.8 },
  },
  {
    id: 'drill',
    title: 'Fire drill',
    text: 'This is a drill. For the duration of the drill, everything with eight legs will explode. Staff with eight legs are excused.',
    scribble: ['Oona', "Pretty thorough for a drill."],
    done: ['solaris', 'The drill is over. Attendance was excellent.'],
    means: 'Every Skitter Drone is Volatile. They chain-detonate each other and damage your defenses.',
    pay: 2,
    rules: { drones: 'volatile' },
  },
  {
    id: 'power',
    title: 'Saving electricity',
    text: 'To conserve power, all electrical equipment is shut off. Staff are reminded that springs do not require a plug.',
    scribble: ['Solaris', "I have a plug. We're not discussing it."],
    done: ['solaris', 'We have saved enough electricity to boil an egg. Not that egg.'],
    means: 'Mechanical defenses only (barricades, spikes, launch plates, sealant, charges, blades, rams, crushers), all 33% cheaper.',
    pay: 2.5,
    rules: { only: ['barricade', 'spikes', 'mag_plate', 'tar', 'mine', 'wall_blades', 'wall_ram', 'ceil_crusher'], price: 0.67 },
  },
  {
    id: 'breaks',
    title: 'Short breaks',
    text: 'Breaks are now six seconds long. Unused breaks may not be banked, combined, or remembered fondly.',
    scribble: ['Mags', 'Back in my day we had a union.'],
    done: ['patch', 'I have sat down now. It is very nice.'],
    means: 'Only 6 seconds between waves. Anything you skip building before wave 1 has to go down mid-fight.',
    pay: 2,
    rules: { breaks: 6 },
  },
  {
    id: 'reply',
    title: 'Reply to all',
    text: 'Anything sent to one recipient will be copied to everyone within five meters. Please think before sending.',
    scribble: ['Solaris', 'I did that with a lullaby once.'],
    done: ['solaris', 'Everybody has received everything. There were no questions.'],
    means: 'Nearby aliens share damage from heavy hits, but waves bring 50% more enemies.',
    pay: 1.5,
    rules: { share: 0.45, count: 1.5, hp: 1.25, bounty: 0.75 },
  },
  {
    id: 'wax',
    title: 'Fresh wax',
    text: 'This deck has just been freshly waxed. Running is not advised. Stopping is not possible.',
    scribble: ['Patch', 'I did that. I am very proud of it.'],
    done: ['patch', 'Nineteen skid marks. I will start again from the left.'],
    means: 'The entire deck is slick. Knockback sends aliens sliding way farther, and you slide too.',
    pay: 1.5,
    rules: { waxed: true, hp: 1.15 },
  },
  {
    id: 'quiet',
    title: 'Quiet hours',
    text: 'No firearms on this deck until further notice. Other loud noises remain at your discretion.',
    scribble: ['Patch', 'Do grenades count? I will ask later.'],
    done: ['solaris', 'There were no complaints. There was nobody left to complain.'],
    means: 'Your guns are locked away, and your ability recharges 5x faster.',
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
