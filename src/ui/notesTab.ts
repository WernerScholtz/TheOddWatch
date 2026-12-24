import { MAP_MAP, mapsOf } from '../game/maps';
import { type CrewNote, foundOn, isFound, mapsWithNotes, notesOf } from '../game/notes';
import { MISSIONS } from '../game/missions';
import { SECTORS } from '../game/sectors';
import type { MapId } from '../types';
import { KIND_NAME, noteMarkup } from './noteSheet';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const noteKey = (map: MapId, id: string): string => `${map}/${id}`;

/** 'Notes 3/21', or nothing to count while no map has any */
export function notesTabLabel(): string {
  const maps = mapsWithNotes();
  const all = maps.reduce((n, m) => n + notesOf(m).length, 0);
  return all > 0 ? `Notes ${maps.reduce((n, m) => n + foundOn(m), 0)}/${all}` : 'Notes';
}

/** Changes whenever the tab would look different */
export const notesSignature = (): string => notesTabLabel();

export function noteByKey(key: string | null): CrewNote | null {
  if (!key) return null;
  const [map, id] = key.split('/') as [MapId, string];
  return isFound(map, id) ? (notesOf(map).find((n) => n.id === id) ?? null) : null;
}

/** Everything the crew left behind: slips by sector on the left, the one being read on the right */
export function notesTabMarkup(open: string | null): string {
  const maps = mapsWithNotes();
  const slip = (map: MapId, n: CrewNote): string => {
    const place = esc(MAP_MAP[map].mapName);
    const key = noteKey(map, n.id);
    return isFound(map, n.id)
      ? `<li><button class="ns-slip ns-${n.kind}${n.screen === 'green' ? ' green' : ''}" data-note="${key}" aria-pressed="${key === open}"><b>${esc(n.title)}</b><span>${place}</span></button></li>`
      : `<li><div class="ns-slip ns-blank"><span>${place}</span></div></li>`;
  };
  const sections = [...SECTORS, ...MISSIONS].map((s) => {
    const here = maps.filter((m) => MAP_MAP[m].id === s.id);
    if (here.length === 0) return '';
    const got = here.reduce((n, m) => n + foundOn(m), 0);
    const all = here.reduce((n, m) => n + notesOf(m).length, 0);
    return `<section><h3>${esc(s.shortName)}<small class="${got === all ? 'all' : ''}">${got} of ${all} found</small></h3><ul class="ns-slips">${here.flatMap((m) => notesOf(m).map((n) => slip(m, n))).join('')}</ul></section>`;
  }).join('');

  const note = noteByKey(open);
  const at = note && open ? (open.split('/')[0] as MapId) : null;
  const anyFound = maps.some((m) => foundOn(m) > 0);
  const pane = note && at
    ? `<div class="ns-slot">${noteMarkup(note)}<p class="ns-where">${KIND_NAME[note.kind]}, found in ${esc(MAP_MAP[at].shortName)}${mapsOf(MAP_MAP[at].id).length > 1 ? `: ${esc(MAP_MAP[at].mapName)}` : ''}</p></div>`
    : `<div class="ns-empty"><h2>${anyFound ? 'Pick one to read it again' : 'Nothing found yet'}</h2><p>${
        anyFound
          ? 'Patch keeps every one of them, flat and in order, in the drawer meant for spare filters.'
          : 'The crew went to sleep and left things lying about. Look by the doors, the benches and the walls of every map. What you find stays yours, even if the run does not.'
      }</p></div>`;
  return `<div class="ns"><div class="ns-list">${sections || '<p class="ns-none">No notes on board so far.</p>'}</div><aside class="ns-read">${pane}</aside></div>`;
}
