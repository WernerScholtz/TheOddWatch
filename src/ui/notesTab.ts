import { MAP_MAP, mapsOf } from '../game/maps';
import { type CrewNote, foundOn, isFound, mapsWithNotes, notesOf } from '../game/notes';
import { MISSIONS } from '../game/missions';
import { heardIn } from '../game/radioLog';
import { SECTORS } from '../game/sectors';
import type { MapId, SectorId } from '../types';
import { KIND_NAME, noteMarkup } from './noteSheet';
import { speakerName } from './portraits';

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

/** 'radio/<sector>': what was said there */
const radioKey = (sector: SectorId): string => `radio/${sector}`;
export const isRadioKey = (key: string | null | undefined): boolean => Boolean(key?.startsWith('radio/'));

/** What was heard in one place, every exchange a button that plays it again */
function heardMarkup(sector: SectorId, name: string, log: readonly string[], playing: string | null): string {
  const talks = heardIn(sector, log).map(
    ({ beat, film, lines }) =>
      `<button class="hr-talk" data-say="${beat}" aria-pressed="${beat === playing}">${film ? '<em>In a film</em>' : ''}${lines.map((l) => `<span class="${l.speaker}"><b>${esc(speakerName(l.speaker))}</b> ${esc(l.text)}</span>`).join('')}</button>`
  );
  return `<div class="hr"><header><h2>${esc(name)}</h2><p>Heard on the radio. Pick a talk to hear it again.</p></header><div class="hr-list">${talks.join('')}</div></div>`;
}

/** Everything the crew left behind: slips by sector on the left, the one being read on the right. `log`: what was heard on the radio, `playing`: what is heard again right now */
export function notesTabMarkup(open: string | null, log: readonly string[], playing: string | null): string {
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
    const heard = heardIn(s.id, log).length;
    if (here.length === 0 && heard === 0) return '';
    const radio = heard > 0 ? `<li><button class="ns-slip ns-radio" data-note="${radioKey(s.id)}" aria-pressed="${radioKey(s.id) === open}"><b>Heard on the radio</b><span>${heard === 1 ? 'One talk' : `${heard} talks`}</span></button></li>` : '';
    const got = here.reduce((n, m) => n + foundOn(m), 0);
    const all = here.reduce((n, m) => n + notesOf(m).length, 0);
    return `<section><h3>${esc(s.shortName)}${all > 0 ? `<small class="${got === all ? 'all' : ''}">${got} of ${all} found</small>` : ''}</h3><ul class="ns-slips">${radio}${here.flatMap((m) => notesOf(m).map((n) => slip(m, n))).join('')}</ul></section>`;
  }).join('');

  const note = noteByKey(open);
  const at = note && open ? (open.split('/')[0] as MapId) : null;
  const anyFound = maps.some((m) => foundOn(m) > 0);
  const spoken = isRadioKey(open) ? [...SECTORS, ...MISSIONS].find((s) => radioKey(s.id) === open) : undefined;
  const pane = spoken
    ? heardMarkup(spoken.id, spoken.shortName, log, playing)
    : note && at
    ? `<div class="ns-slot">${noteMarkup(note)}<p class="ns-where">${KIND_NAME[note.kind]}, found in ${esc(MAP_MAP[at].shortName)}${mapsOf(MAP_MAP[at].id).length > 1 ? `: ${esc(MAP_MAP[at].mapName)}` : ''}</p></div>`
    : `<div class="ns-empty"><h2>${anyFound ? 'Pick one to read it again' : 'Nothing found yet'}</h2><p>${
        anyFound
          ? 'Patch keeps every one of them, flat and in order, in the drawer meant for spare filters.'
          : 'The crew went to sleep and left things lying about. Look by the doors, the benches and the walls of every map. What you find stays yours, even if the run does not.'
      }</p></div>`;
  return `<div class="ns"><div class="ns-list">${sections || '<p class="ns-none">No notes on board so far.</p>'}</div><aside class="ns-read">${pane}</aside></div>`;
}
