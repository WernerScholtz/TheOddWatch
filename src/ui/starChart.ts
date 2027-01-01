import type { MissionId, SectorSummaryHud } from '../types';
import { MISSIONS } from '../game/missions';

/** The second page of the deck plan: the way from under the keel to the place where the queens come from */

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Middle and width of each place, in % of the chart */
const PLACE: Record<MissionId, [number, number, number]> = {
  guest: [21, 66, 21],
  shore: [57, 38, 21],
  nursery: [80, 68, 19],
};

export const MISSION_BRIEF: Record<MissionId, string> = {
  guest: "It's been clinging to the ship's hull for years, and it isn't well. Someone has to head down there with a mop.",
  shore: "A black beach stuck in permanent dusk. The harps are out of tune, and the tide won't stay out forever.",
  nursery: 'Ten thousand cradles and one grieving mother. Wipe your feet, keep your voice down, and return the child.',
};

/** Same dots every time */
const dots = Array.from({ length: 130 }, (_, i) => {
  const f = (k: number): number => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return `<circle cx="${(f(1) * 1000).toFixed(0)}" cy="${(f(2) * 560).toFixed(0)}" r="${(0.6 + f(3) * f(3) * 1.8).toFixed(1)}" opacity="${(0.25 + f(4) * 0.6).toFixed(2)}"/>`;
}).join('');

export function starChartMarkup(all: SectorSummaryHud[], selected: string, open: (s: SectorSummaryHud) => boolean): string {
  const away = all.find((s) => s.id === 'guest')?.cleared ?? false;
  const nodes = all
    .map((s) => {
      const [x, y, w] = PLACE[s.id as MissionId];
      const state = s.cleared ? 'held' : open(s) ? (s.isRecommendedNext ? 'open next' : 'open') : 'shut';
      const note = s.cleared ? (s.bestGrade ? `Done, grade ${s.bestGrade}` : 'Done') : open(s) ? (s.isRecommendedNext ? 'Next' : `${s.waveCount} stages`) : 'Out of reach';
      return `<button class="dp-room ${state}${s.id === selected ? ' sel' : ''}" style="left:${x}%;top:${y}%;width:${w}%" data-select-sector="${s.id}" aria-pressed="${s.id === selected}"><span class="dp-art" data-plan="${s.mapId}"></span><b>${esc(s.shortName)}</b><small>${note}</small></button>`;
    })
    .join('');
  return `<div class="dp-ship dp-stars">
    <svg viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <radialGradient id="sc-sun"><stop offset="0" stop-color="#ffd9a8"/><stop offset="0.34" stop-color="#ff7a4a"/><stop offset="0.4" stop-color="#d8482e" stop-opacity="0.4"/><stop offset="1" stop-color="#7a1c1c" stop-opacity="0"/></radialGradient>
        <radialGradient id="sc-world" cx="0.72" cy="0.2" r="0.95"><stop offset="0" stop-color="#8a4438"/><stop offset="0.4" stop-color="#43232e"/><stop offset="0.75" stop-color="#191320"/><stop offset="1" stop-color="#0e0d14"/></radialGradient>
        <radialGradient id="sc-sea" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#5fd8d0" stop-opacity="0.35"/><stop offset="1" stop-color="#5fd8d0" stop-opacity="0"/></radialGradient>
      </defs>
      <g fill="#e8ecea">${dots}</g>
      <circle cx="930" cy="60" r="190" fill="url(#sc-sun)"/>
      <circle cx="770" cy="470" r="330" fill="url(#sc-world)"/>
      <ellipse cx="590" cy="330" rx="120" ry="46" fill="url(#sc-sea)" transform="rotate(-38 590 330)"/>
      <path d="M484 306 A330 330 0 0 1 1000 236" fill="none" stroke="#c4694a" stroke-width="2" opacity="0.7"/>
      <!-- The ark -->
      <path d="M60 120 H75 C100 120 118 84 158 72 C200 60 292 62 330 76 C372 92 392 122 392 140 C392 158 372 188 330 204 C292 218 200 220 158 208 C118 196 100 160 75 160 H60 Z" fill="#1b2224" stroke="#8c9693" stroke-width="2"/>
      <g fill="#ffcf88" opacity="0.8">${Array.from({ length: 16 }, (_, i) => `<rect x="${140 + i * 14}" y="${112 + (i % 3) * 18}" width="6" height="3"/>`).join('')}</g>
      <!-- What is holding on to it, or, once it has been seen to, showing the way -->
      <g transform="${away ? 'translate(182 -34) rotate(-14 210 260)' : ''}" fill="#4a2334" stroke="#59d8e6" stroke-width="2">
        <path d="M96 268 C90 226 150 204 214 208 C290 212 334 236 330 270 C326 306 262 324 204 318 C146 314 100 304 96 268 Z"/>
        <path d="M120 236 C104 210 118 190 128 176 M172 214 C160 192 176 180 174 170 M246 212 C258 190 246 180 254 168 M304 230 C326 206 310 190 318 174" fill="none"/>
        <circle cx="140" cy="256" r="6" fill="#bff4ff" stroke="none"/><circle cx="156" cy="246" r="4" fill="#bff4ff" stroke="none"/>
        ${away ? '<path d="M112 282 C124 298 146 300 160 290" fill="none"/>' : ''}
      </g>
      <path class="course" d="M250 320 C360 430 420 210 560 236 C680 258 700 330 790 372"/>
    </svg>
    ${nodes}
  </div>`;
}

/** The stages of a mission, for its page */
export function stageList(id: string): string {
  const stages = MISSIONS.find((m) => m.id === id)?.mission?.stages ?? [];
  return `<ol class="dp-stages">${stages.map((s) => `<li><b>${esc(s.title)}</b>${esc(s.task)}</li>`).join('')}</ol>`;
}
