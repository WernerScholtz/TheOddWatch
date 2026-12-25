import type { WalkingId } from '../../types';

/**
 * A mission off the ship. It is a map like any other, but its waves are stages: each is prepared for, started with G,
 * can be tried again, and is saved. What there is to do in one is written down here; `mission.ts` runs it.
 */

/** Column and row, may be in between tiles */
export type Spot = [number, number];

export interface NestPlan {
  at: Spot;
  /** What comes out when it opens, one litter after the other, round and round */
  litters: WalkingId[][];
  /** Seconds from closing to opening again. Default 6.5 */
  every?: number;
  /** Most of its young that are about at once. Default 9 */
  most?: number;
  /** Share of the usual health. Default 1 */
  tough?: number;
}

export interface MarkPlan {
  at: Spot;
  /** Degrees it is turned: 0 = facing south */
  yaw?: number;
  /** What crawls out of the ground round it when somebody starts on it */
  wakes?: WalkingId[];
}

/**
 * `nests`: destroy all of them. `plant`: set a charge at every mark. `tune`: stand at every mark until it is in tune.
 * `walk`: take the bucket down the road. `boss`: make her hold still.
 */
export type StageGoal = 'nests' | 'plant' | 'tune' | 'walk' | 'boss';

export interface StagePlan {
  title: string;
  goal: StageGoal;
  /** What to do, as one sentence for the HUD */
  task: string;
  /** Where the bucket stands meanwhile */
  camp: Spot;
  /** `walk`: the way from the camp before to where it is going, corner by corner */
  road?: Spot[];
  nests: NestPlan[];
  stalks?: Spot[];
  lashes?: Spot[];
  marks?: MarkPlan[];
  /** Auntie comes for the bucket: seconds until the first time, and from one time to the next */
  auntie?: { first: number; every: number };
  /**
   * The hive calls: all nests open at once and send a pack that wants the bucket and nothing else. `pack` is what
   * comes while every nest lives; with fewer of them, fewer come.
   */
  call?: { first: number; every: number; pack: WalkingId[] };
  /** Doors that give way when this stage comes up; they stay open */
  opens?: string[];
  hp: number;
  speed?: number;
  bounty?: number;
}

export interface DoorPlan {
  id: string;
  at: Spot;
  /** Degrees; at 0 one walks through it going north or south */
  yaw: number;
  /** Width and height of the hole it shuts, metres */
  w: number;
  h: number;
  look: 'valve' | 'thorns';
}

/** One look at the place on arrival; tiles and metres over the deck */
export interface ArrivalShot {
  from: [number, number, number];
  to: [number, number, number];
  look: [number, number, number];
  dur: number;
  line: string;
}

export interface MissionDef {
  arrival: ArrivalShot[];
  /** Where one is, for the star chart */
  place: string;
  /** What a mark is called: 'hook', 'harp', 'loudspeaker' */
  markName: string;
  markLook: 'hook' | 'harp' | 'speaker';
  /** Where Crumb sleeps in the end, and Auntie with a lamp beside him */
  crib?: Spot;
  doors: DoorPlan[];
  stages: StagePlan[];
}

/** What the HUD and the maps show of a mission */
export interface MissionHud {
  title: string;
  task: string;
  goal: StageGoal;
  stage: number;
  stages: number;
  /** Steps of the task: how many there are, how many are done, and how far the present one is (0 to 1) */
  total: number;
  done: number;
  progress: number;
  /** What a step is called, for 'Nests 1 of 3' */
  step: string;
  /** Somebody is after the bucket, or has it. `far`: metres until she is home with it */
  auntie: { has: boolean; far: number } | null;
  /** The hive has called. `open`: its nests are open still. `left`: how many of the pack are about, `far`: metres from the nearest of them to the bucket */
  call: { open: boolean; left: number; far: number } | null;
  /** The bucket is still on its way to the camp */
  moving: boolean;
  marks: MissionMark[];
}

export interface MissionMark {
  kind: 'nest' | 'stalk' | 'lash' | 'auntie' | 'goal' | 'bucket' | 'heart' | 'door';
  x: number;
  y: number;
  z: number;
  /** Part of what has to be done now */
  wanted: boolean;
  /** Belongs to the stage that is coming, not to one that runs */
  asleep: boolean;
  /** How far a goal is, 0 to 1 */
  progress?: number;
}
