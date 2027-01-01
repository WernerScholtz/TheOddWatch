import type { MapId } from '../../types';
import type { RadioLine } from '../characters/lines';
import type { CrewNote } from '../notes';
import { SCENES } from './scenes';
import type { Cue, Recording } from './types';

export type { Recording } from './types';

export const RECORDINGS = Object.fromEntries(SCENES.map((r) => [r.map, r])) as Partial<Record<MapId, Recording>>;

export const nameOf = (who: string): string => who.charAt(0).toUpperCase() + who.slice(1);

/** Before the next one opens their mouth. Not less than `SAID` of the films, or the picture would fall behind the people */
const BREATH = 0.8;

/**
 * The same recording at the pace of its voices. Where somebody takes longer than the scene had meant for them, all that
 * comes afterwards waits, what is done as well as what is said. `seconds` is 0 for what can only be read.
 */
export function paced(rec: Recording, seconds: (who: string, text: string) => number): Recording {
  const waits: Array<{ at: number; by: number }> = [];
  const later = (t: number): number => waits.reduce((sum, w) => (t >= w.at ? sum + w.by : sum), t);
  const lines: Recording['lines'] = [];
  const until = (at: number): void => {
    const last = lines.at(-1);
    const by = last?.[3] ? last[0] + last[3] + BREATH - later(at) : 0;
    if (by > 0) waits.push({ at, by });
  };
  for (const [at, who, text] of rec.lines) {
    until(at);
    lines.push([later(at), who, text, seconds(who, text)]);
  }
  until(rec.seconds);
  const cast = Object.fromEntries(Object.entries(rec.cast).map(([name, c]) => [name, c.enters === undefined ? c : { ...c, enters: later(c.enters) }]));
  return { ...rec, lines, cast, cues: rec.cues.map((c) => [later(c[0]), ...c.slice(1)] as Cue), seconds: later(rec.seconds) };
}

/** In the collection a recording is a note like any other, under this id on every map. Never change it, saves remember it */
export const REEL_NOTE = 'reel';

/** What was said, for reading again */
export const reelNote = (map: MapId): CrewNote[] => {
  const rec = RECORDINGS[map];
  if (!rec) return [];
  return [{ id: REEL_NOTE, kind: 'recording', title: rec.title, from: 'Unlisted camera', when: rec.when, body: rec.lines.map(([, who, text]) => `${nameOf(who)}: ${text}`).join('\n') }];
};

/** Said when one is over, and when the first of them is found */
export const REEL_LINES: Record<string, RadioLine[]> = {
  reel_first: [
    ['solaris', 'That camera over there. It is not one of mine.'],
    ['patch', 'It is very clean.', 'idle'],
    ['solaris', 'Yes. That is how I know.'],
  ],
  reel_marks: [
    ['solaris', 'Now that I know what to look for, I can see the other ones. Ten more. None of them are on any list.'],
    ['patch', 'Can you put them on my map?', 'idle'],
    ['solaris', 'I have. In grey. It seemed right.'],
  ],
  ...Object.fromEntries(SCENES.map((r) => [`reel_${r.map}`, r.after])),
};
