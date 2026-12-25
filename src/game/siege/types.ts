import type { ArrivalShot, MissionMark } from '../missions/types';
import type { MapLane, SectorDef } from '../sectors';
import type { Pt, SectorLayout } from '../../world/terrainShapes';

/** A great door of the town */
export interface TownGate {
  id: string;
  at: Pt;
  /** Which way one walks through it to get in, degrees on the plan: 0 = east, 90 = south */
  inward: number;
  /** Metres */
  w: number;
  h: number;
}

/**
 * One act of a siege. What the ground is like, where the heart stands, and which way it leaves when the place cannot
 * be held any longer.
 */
export interface ActPlan {
  title: string;
  /** Its first wave */
  from: number;
  layout: SectorLayout;
  heart: Pt;
  /** Where whoever is on shift stands on arrival, and which way they look */
  start: Pt;
  startYaw: number;
  lanes: MapLane[];
  /** Doors that stand open */
  open: string[];
  /** The way of the wagon to the next act */
  road?: Pt[];
  /** Which lanterns burn: up to so many tiles from the middle of the hill, and up to so many metres */
  lit: [number, number];
  /** What whoever is on shift does with their own hands to end the act, and where */
  work?: { at: Pt; label: string; step: string };
  /** Height of the lake */
  lake: number;
}

/** What lives in the lake, and what it cannot bear to look at */
export interface HeronPlan {
  /** Where its head comes up in the end */
  head: Pt;
  /** Open water, where an arm is seen now and then */
  deep: Pt[];
  /** The big lantern, and the height of its light */
  lantern: Pt;
  light: number;
}

/** A map that is held act by act, and given up behind you as you go */
export interface SiegePlan {
  /** What is seen of the place on the first visit */
  arrival: ArrivalShot[];
  /** The ground the map is drawn from: the first act without what falls down later, which the siege puts there itself */
  built: SectorLayout;
  gates: TownGate[];
  heron: HeronPlan;
  acts: ActPlan[];
}

/** What the HUD and the maps show of a siege */
export interface SiegeHud {
  /** 1 to 4 */
  act: number;
  title: string;
  /** The place cannot be held any longer. `progress`: 0 to 1, of the time until the heart leaves, or of its way */
  leaving: { title: string; task: string; step: string; progress: number } | null;
  marks: MissionMark[];
}

export interface SiegeDef {
  arrival: ArrivalShot[];
  built: SectorDef;
  gates: TownGate[];
  heron: HeronPlan;
  acts: Array<ActPlan & { sector: SectorDef }>;
}
