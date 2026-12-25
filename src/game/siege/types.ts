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
  /** The way of the wagon to the next act. The way back is cut once it is `cut` of the way along (0 to 1). */
  road?: Pt[];
  cut?: number;
  /** How far down the hill the lanterns burn: metres over the deck of the shore, and of the town on the far side */
  lit: { from: number; far: boolean };
  /** Height of the lake */
  lake: number;
}

/** A map that is held act by act, and given up behind you as you go */
export interface SiegePlan {
  gates: TownGate[];
  acts: ActPlan[];
}

export interface SiegeDef {
  gates: TownGate[];
  acts: Array<ActPlan & { sector: SectorDef }>;
}
