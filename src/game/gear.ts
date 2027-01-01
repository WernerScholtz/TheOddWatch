import type { SectorId, ShipSectorId, TowerType, WeaponId } from '../types';
import { SECTOR_MAP } from './sectors';

/**
 * Where every gun and every defense comes from. Each of them was something else before, in one sector of the ship, and is
 * found there when it makes sense: on arrival, between two waves, or when the thing happens that it is for. What is found
 * on a map has to be of use on it: whatever throws aliens belongs where there is something to throw them into.
 *
 * What is said about it is in `story.ts`: `gear_<sector>_<waves held>`, 0 on arrival.
 */
export interface Find {
  sector: ShipSectorId;
  /**
   * Waves that have to be held there first; 0: it lies ready on arrival. `coolant`: when a coolant line is burst.
   * `matriarch`: when the first of them comes, on whichever map that is.
   */
  when: number | 'coolant' | 'matriarch';
  /** What it was before, for the menus */
  from: string;
}

const lies = (sector: ShipSectorId, when: Find['when'], from: string): Find => ({ sector, when, from });

/** The guns of the ship. What somebody brought along (`personal` in `data.ts`) is not found anywhere */
export const GUNS: Partial<Record<WeaponId, Find>> = {
  pistol: lies('airlock', 0, 'Issued with the apron'),
  shotgun: lies('cryo', 0, 'From the crash locker'),
  cryo: lies('cryo', 'coolant', 'Charged from a burst coolant line'),
  plasma: lies('smelter', 0, "The night shift's cutting torch"),
  laser: lies('hydroponics', 0, "One of Bashir's sun lamps"),
  singularity: lies('xenocrypt', 'matriarch', 'Behind glass, for Matriarchs only'),
};

export const TRAPS: Record<TowerType, Find> = {
  barricade: lies('airlock', 0, 'Spare hull plating'),
  sentry: lies('airlock', 0, 'Dock security, still on duty'),
  spikes: lies('airlock', 0, 'Inverted freight clamps'),
  tar: lies('airlock', 2, 'Hull sealant that never cured'),
  cryo: lies('cryo', 0, 'Spare pod coolant vent'),
  wall_flame: lies('smelter', 0, 'Foundry ladle burner'),
  mag_plate: lies('smelter', 1, 'Used to fling pig iron up to the ladles'),
  mine: lies('smelter', 2, 'Used to blast jammed furnace doors'),
  ceil_laser: lies('hydroponics', 0, "Bashir's other sun lamp"),
  wall_blades: lies('hydroponics', 2, 'Hedge trimmers with the guards removed'),
  ceil_crusher: lies('commons', 0, 'The laundry press'),
  arc: lies('commons', 1, 'Tapped straight from the tram rail'),
  rail: lies('bridge', 0, 'Built to clear asteroids from the bow'),
  wall_ram: lies('bridge', 1, 'Spare hydraulic blast-door ram'),
};

export interface Haul {
  guns: WeaponId[];
  traps: TowerType[];
}

export function haul(want: (f: Find) => boolean): Haul {
  const those = <T extends string>(all: Partial<Record<T, Find>>): T[] => (Object.entries(all) as Array<[T, Find]>).filter(([, f]) => want(f)).map(([id]) => id);
  return { guns: those(GUNS), traps: those(TRAPS) };
}

/** Everything that lies in a sector */
export const gearOf = (sector: SectorId): Haul => haul((f) => f.sector === sector);

/** Ready on arrival. The door of the vault is the last place where the glass may still be whole */
export const readyIn = (sector: SectorId) => (f: Find): boolean => f.sector === sector && (f.when === 0 || f.when === 'matriarch');

/** Where to look for something that nobody has yet */
export const whereabouts = (f: Find | undefined): string =>
  !f ? 'Not found yet' : f.when === 'matriarch' ? 'Unlocks with the first Matriarch' : `Found in ${SECTOR_MAP[f.sector].shortName}`;

/** What was found on a map since the last deployment, and after how many waves */
export interface FoundHere extends Haul {
  after: number[];
}

export const nothingFound = (): FoundHere => ({ guns: [], traps: [], after: [] });
