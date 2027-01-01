import type { RadioMessage, SectorId } from '../types';
import { MAP_MAP } from './maps';
import { MISSIONS } from './missions';
import { SECTORS } from './sectors';
import { STORY_BEATS } from './story';

/**
 * What was heard on the radio and in the films, sorted by the place it belongs to, so that nobody has to have caught it
 * while things were on fire. Shown on the notes page. Remarks in passing (a prop, a kick at a ball, an alarm) are left out.
 */
export interface Heard {
  beat: string;
  film: boolean;
  lines: RadioMessage[];
}

const FILMS: Record<string, SectorId> = { film_intro: 'airlock', film_mags: 'airlock', film_oona: 'smelter', film_hunter: 'hydroponics', film_finale: 'atrium', film_crumb: 'atrium', film_guest: 'guest', film_shore: 'shore', film_nursery: 'nursery' };
const PLACES = [...SECTORS, ...MISSIONS].map((s) => s.id);
const place = PLACES.join('|');
/** Everything whose name says which sector it is about */
const NAMED = [new RegExp(`^sector_(${place})_(?:intro|w3|song|finale_wave7)$`), new RegExp(`^gear_(${place})_\\d$`), new RegExp(`^[a-z]+_(?:in|talk)_(${place})$`), new RegExp(`^[a-z]+_(${place})_s\\d$`), new RegExp(`^(${place})_won_\\d$`)];

export function placeOf(beat: string): SectorId | null {
  if (FILMS[beat]) return FILMS[beat];
  if (/^[a-z]+_siege_/.test(beat)) return 'atrium';
  const map = /^(?:reel_([a-z]+)|map_([a-z]+)_intro)$/.exec(beat);
  if (map) return MAP_MAP[(map[1] ?? map[2]) as keyof typeof MAP_MAP]?.id ?? null;
  for (const re of NAMED) {
    const m = re.exec(beat);
    if (m) return m[1] as SectorId;
  }
  return null;
}

/** In the order in which it was heard */
export function heardIn(sector: SectorId, log: readonly string[]): Heard[] {
  return log.flatMap((beat) => (placeOf(beat) === sector && STORY_BEATS[beat] ? [{ beat, film: beat.startsWith('film_'), lines: STORY_BEATS[beat] }] : []));
}
