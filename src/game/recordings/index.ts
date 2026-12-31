import type { MapId } from '../../types';
import type { RadioLine } from '../characters/lines';
import type { CrewNote } from '../notes';
import { SCENES } from './scenes';
import type { Recording } from './types';

export type { Recording } from './types';

export const RECORDINGS = Object.fromEntries(SCENES.map((r) => [r.map, r])) as Partial<Record<MapId, Recording>>;

export const nameOf = (who: string): string => who.charAt(0).toUpperCase() + who.slice(1);

/** In the collection a recording is a note like any other, under this id on every map. Never change it, saves remember it */
export const REEL_NOTE = 'reel';

/** What was said, for reading again */
export const reelNote = (map: MapId): CrewNote[] => {
  const rec = RECORDINGS[map];
  if (!rec) return [];
  return [{ id: REEL_NOTE, kind: 'recording', title: rec.title, from: 'A camera nobody ordered', when: rec.when, body: rec.lines.map(([, who, text]) => `${nameOf(who)}: ${text}`).join('\n') }];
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
