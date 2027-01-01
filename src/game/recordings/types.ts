import type { Build, PoseName } from '../../entities/lightPeople';
import type { HumKind } from '../../world/stage/stage';
import type { MapId } from '../../types';
import type { RadioLine } from '../characters/lines';

/** Metres in the frame of the place in the dressing, degrees: 0 looks along +Z of it */
export interface CastMember {
  build: Build;
  at: [x: number, z: number, yaw: number];
  pose?: PoseName;
  /** Off the floor: a ladder, a bandstand, the tips of one's toes */
  up?: number;
  /** Comes in later. Otherwise there from the start */
  enters?: number;
}

/** Something somebody does, from the given second on */
export type Cue =
  | [t: number, who: string, act: 'do', pose: PoseName]
  | [t: number, who: string, act: 'go', x: number, z: number, speed?: number]
  | [t: number, who: string, act: 'turn', yaw: number]
  | [t: number, who: string, act: 'look', at: string | null]
  /** Round a point, so many degrees a second, facing it; a runner looks where he is going */
  | [t: number, who: string, act: 'round', x: number, z: number, speed: number]
  | [t: number, who: string, act: 'up', y: number]
  /** Puts away or leaves behind what was in the hand */
  | [t: number, who: string, act: 'drops']
  | [t: number, who: string, act: 'in' | 'out', seconds?: number];

/**
 * What one of the cameras nobody ordered has seen. The company put them up before the launch and never told the crew;
 * it is the only film there is of the First Watch. Nobody in it knows. Only one man ever looks into the lens.
 */
export interface Recording {
  map: MapId;
  title: string;
  when: string;
  /** Seconds, without the fading out */
  seconds: number;
  cast: Record<string, CastMember>;
  cues: Cue[];
  /** `who` is a key of the cast; its name is written with a capital. `voice`: seconds it takes to say, put in by `paced` */
  lines: Array<[t: number, who: string, text: string, voice?: number]>;
  tune?: HumKind;
  /** The last thing on the tape: cut instead of fading */
  cut?: boolean;
  /** Said on the radio when it is over */
  after: RadioLine[];
}
