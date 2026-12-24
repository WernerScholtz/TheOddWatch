import type { MapId } from '../types';
import { MAP_MAP, mapsOf } from './maps';
import { MISSIONS } from './missions';
import { SECTORS } from './sectors';
import { NOTES } from './notes/index';

/**
 * Things the crew left behind that Patch can read. The texts of a map live in `notes/<mapId>.ts`; where they
 * lie comes from `noteSpots` in `world/noteSpots.ts` or from the dressing of the map, matched by id.
 */
export type NoteKind = 'paper' | 'datapad' | 'sticky' | 'drawing' | 'printout' | 'recording';

/** What a child can draw with four crayons. The first is the biggest */
export type CrayonMotif = 'patch' | 'family' | 'ship' | 'cat' | 'flower' | 'house' | 'sun' | 'stars' | 'monster';

export interface CrewNote {
  /** Unique within the map, and never changed afterwards: it is what the player's collection remembers */
  id: string;
  kind: NoteKind;
  /** Shown in the prompt after 'Read:', so a name for the thing, not a first line */
  title: string;
  from: string;
  when?: string;
  /**
   * Up to about 90 words. A line break starts a new line, an empty line a new paragraph. In a recording,
   * lines that open with 'Name:' are set as speech.
   */
  body: string;
  /** For drawings: what is on it, up to three things */
  picture?: CrayonMotif[];
  /** For datapads: amber is the ship's issue, green an instrument's */
  screen?: 'amber' | 'green';
}

export { NOTES };

export const notesOf = (map: MapId): CrewNote[] => NOTES[map] ?? [];
export const findNote = (map: MapId, id: string): CrewNote | null => notesOf(map).find((n) => n.id === id) ?? null;

/** Maps that have notes, in deck plan order. A retired map stays while the player still owns something from it */
export function mapsWithNotes(): MapId[] {
  const aboard = SECTORS.flatMap((s) => [...new Set([...mapsOf(s.id).map((m) => m.mapId), ...(Object.keys(NOTES) as MapId[]).filter((id) => MAP_MAP[id].id === s.id && foundOn(id) > 0)])]).filter(
    (id) => notesOf(id).length > 0
  );
  // Nobody is told of a place before they have been there
  return [...aboard, ...MISSIONS.map((m) => m.mapId).filter((id) => foundOn(id) > 0)];
}

// ---------- What the player has found: keepsakes, kept apart from the run ----------

const STORE = 'oddwatch.notes.v1';
let found: Set<string> | null = null;

function collection(): Set<string> {
  if (found) return found;
  found = new Set();
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORE) ?? '[]');
    if (Array.isArray(saved)) for (const key of saved) if (typeof key === 'string') found.add(key);
  } catch {
    // No storage, or something else wrote to it: start with an empty box
  }
  return found;
}

export const isFound = (map: MapId, id: string): boolean => collection().has(`${map}/${id}`);

export function markFound(map: MapId, id: string): void {
  if (isFound(map, id)) return;
  collection().add(`${map}/${id}`);
  try {
    window.localStorage.setItem(STORE, JSON.stringify([...collection()]));
  } catch {
    // Still found until the page closes
  }
}

/** How much of what lies about on the ship has been read */
export function readAboard(): { read: number; all: number } {
  const ids = SECTORS.flatMap((s) => mapsOf(s.id).map((m) => m.mapId));
  return { read: ids.reduce((n, m) => n + foundOn(m), 0), all: ids.reduce((n, m) => n + notesOf(m).length, 0) };
}

export const foundOn = (map: MapId): number => notesOf(map).filter((n) => isFound(map, n.id)).length;
