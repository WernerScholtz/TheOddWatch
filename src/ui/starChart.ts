import type { MissionId, SectorSummaryHud } from '../types';
import { MISSIONS } from '../game/missions';

/** The second page of the deck plan: voyage cross-section from under the keel to the dusk world */

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Interactive button overlay boxes in % of the 1000 x 440 stage */
const ZONE_BOX: Record<MissionId, [left: number, top: number, width: number, height: number]> = {
  guest: [5.5, 42.5, 30.5, 43.0],
  shore: [42.5, 41.5, 31.2, 50.0],
  nursery: [75.8, 46.8, 19.6, 43.2],
};

export const MISSION_BRIEF: Record<MissionId, string> = {
  guest: "It's been clinging to the ship's hull for years, and it isn't well. Someone has to head down there with a mop.",
  shore: "A black beach stuck in permanent dusk. The harps are out of tune, and the tide won't stay out forever.",
  nursery: 'Ten thousand cradles and one grieving mother. Wipe your feet, keep your voice down, and return the child.',
};

/** Same stars every time */
const DOTS = Array.from({ length: 110 }, (_, i) => {
  const f = (k: number): number => {
    const v = Math.sin((i + 41) * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return `<circle cx="${(f(1) * 1000).toFixed(1)}" cy="${(f(2) * 440).toFixed(1)}" r="${(0.55 + f(3) * f(3) * 1.45).toFixed(2)}" fill="#e8ecea" opacity="${(0.18 + f(4) * 0.5).toFixed(2)}"/>`;
}).join('');

function missionStatus(s: SectorSummaryHud, isOpen: boolean): string {
  if (s.cleared) return s.bestGrade ? `Done, grade ${s.bestGrade}` : 'Done';
  if (isOpen) return s.inProgress ? 'In progress' : 'Ready to play';
  return 'Out of reach';
}

export function starChartMarkup(all: SectorSummaryHud[], selected: string, open: (s: SectorSummaryHud) => boolean): string {
  const guest = all.find((s) => s.id === 'guest');
  const shore = all.find((s) => s.id === 'shore');
  const nursery = all.find((s) => s.id === 'nursery');
  const away = guest?.cleared ?? false;

  const stateOf = (s?: SectorSummaryHud): string => {
    if (!s) return 'shut';
    const base = s.cleared ? 'held' : open(s) ? 'open' : 'shut';
    return `${base}${s.id === selected ? ' sel' : ''}`;
  };

  // Before Biscuit is freed, it clings closely to Aegis-IX's keel; afterwards it glides forward with Patch's star sticker
  const biscuitX = away ? 206 : 194;
  const biscuitY = away ? 260 : 216;
  const biscuitRot = away ? -5 : 0;

  const buttons = all
    .map((s) => {
      const id = s.id as MissionId;
      const [left, top, width, height] = ZONE_BOX[id];
      const isOpen = open(s);
      const state = s.cleared ? 'held' : isOpen ? 'open' : 'shut';
      const sel = s.id === selected;
      const status = missionStatus(s, isOpen);
      const sub = id === 'guest' && away ? `${status} · Biscuit` : status;
      return `<button type="button" class="dp-zone dp-zone-m dp-zone-${id} ${state}${sel ? ' sel' : ''}" style="left:${left}%;top:${top}%;width:${width}%;height:${height}%" data-select-sector="${s.id}" aria-pressed="${sel}" aria-label="${esc(`${s.shortName}, ${status}`)}"><b>${esc(s.shortName)}</b><small>${esc(sub)}</small></button>`;
    })
    .join('');

  return `<div class="dp-ship dp-stars">
    <div class="dp-stage">
      <svg class="dp-svg" viewBox="0 0 1000 440" aria-hidden="true">
        <defs>
          <radialGradient id="sc-sun" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stop-color="#ffe1b0"/>
            <stop offset="32%" stop-color="#eb6942" stop-opacity="0.88"/>
            <stop offset="68%" stop-color="#b23224" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#7a1b1b" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="sc-cliff" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2e1d24"/>
            <stop offset="55%" stop-color="#1d1319"/>
            <stop offset="100%" stop-color="#120c11"/>
          </linearGradient>
          <radialGradient id="sc-tide" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stop-color="#63dfd6" stop-opacity="0.48"/>
            <stop offset="100%" stop-color="#63dfd6" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="sc-heart" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stop-color="#ffd098"/>
            <stop offset="55%" stop-color="#ff8c52" stop-opacity="0.65"/>
            <stop offset="100%" stop-color="#ff6b3a" stop-opacity="0"/>
          </radialGradient>
        </defs>

        <g>${DOTS}</g>

        <!-- Low red dusk sun -->
        <circle cx="688" cy="86" r="138" fill="url(#sc-sun)"/>
        <circle cx="688" cy="86" r="36" fill="#ffba7c" opacity="0.92"/>

        <!-- USV Aegis-IX miniature profile holding above Biscuit -->
        <g transform="translate(36 52) scale(0.46)">
          <path d="M50 112 L346 112 C394 112 430 68 520 68 C580 68 622 90 634 122 C622 154 580 176 520 176 C430 176 394 132 346 132 L50 132 Z" fill="#1e272a" stroke="#8b9898" stroke-width="3.4"/>
          <path d="M72 112 L42 54 L64 52 L116 112 Z M72 132 L42 190 L64 192 L116 132 Z" fill="#182024" stroke="#768486" stroke-width="2.4"/>
          <rect x="166" y="54" width="26" height="136" rx="7" fill="#232e32" stroke="#8b9898" stroke-width="2.8"/>
          <rect x="232" y="54" width="26" height="136" rx="7" fill="#232e32" stroke="#8b9898" stroke-width="2.8"/>
          <rect x="298" y="54" width="26" height="136" rx="7" fill="#232e32" stroke="#8b9898" stroke-width="2.8"/>
          <line x1="378" y1="122" x2="604" y2="122" stroke="#d48a34" stroke-width="3.4"/>
          <path d="M474 72 C482 40 532 40 540 74 Z" fill="#77c2b6" opacity="0.45"/>
        </g>
        <text class="dp-chart-note" x="62" y="64">USV Aegis-IX</text>

        <!-- Plotted course from Biscuit across the glowing tide into the Nursery shaft -->
        <path class="course" d="M332 ${away ? 268 : 242} C388 272 414 256 462 254 M712 222 C736 222 746 240 762 258"/>

        <!-- 1. The Guest (Biscuit): organic living ship cutaway -->
        <g class="dp-ch dp-ch-guest ${stateOf(guest)}" transform="translate(${biscuitX} ${biscuitY}) rotate(${biscuitRot})">
          <!-- Anchor tendrils reaching up to the ark's keel while still latched -->
          ${away ? '' : '<path d="M-70 -26 C-84 -62 -70 -84 -54 -98 M-14 -38 C-16 -70 0 -86 14 -96 M48 -36 C60 -66 78 -80 94 -94" fill="none" stroke="#8a4b63" stroke-width="2.8" stroke-linecap="round"/>'}
          <!-- Living leviathan hull -->
          <path class="dp-ch-fill" d="M-136 16 C-110 -4 -72 -32 -14 -39 C52 -46 114 -30 146 -4 C156 6 152 20 136 26 C104 39 36 45 -28 36 C-74 29 -108 32 -136 16 Z"/>
          <!-- Dorsal fin feelers & ribs -->
          <path d="M-92 -12 C-102 -32 -88 -45 -72 -52 M-28 -36 C-32 -55 -16 -62 0 -58 M46 -36 C58 -52 78 -52 88 -39 M-58 29 C-72 45 -58 55 -39 55"
            fill="none" stroke="#6298a4" stroke-width="1.8" opacity="0.65" stroke-linecap="round"/>
          <path d="M-65 -20 Q-55 6 -65 26 M-26 -30 Q-14 3 -26 31 M20 -33 Q32 3 16 34 M65 -28 Q75 3 62 31"
            fill="none" stroke="#7d4158" stroke-width="2.4"/>
          <!-- Glowing gullet vein -->
          <path d="M-104 13 C-55 3 -13 16 33 3 C65 -6 91 3 111 6" fill="none" stroke="#6ce5ee" stroke-width="2.6" opacity="0.75"/>
          <!-- Heart chamber -->
          <circle cx="94" cy="5" r="24" fill="url(#sc-heart)" opacity="${away ? '0.95' : '0.45'}"/>
          <circle cx="94" cy="5" r="14" fill="rgba(255, 148, 96, 0.25)" stroke="#ff9f6b" stroke-width="1.6"/>
          <circle cx="94" cy="5" r="6.5" fill="${away ? '#ffcb90' : '#a85a4c'}"/>
          <circle cx="124" cy="-6" r="3.4" fill="#c7f6ff"/>
          <circle cx="133" cy="2" r="2.2" fill="#c7f6ff"/>
          <!-- Patch's gold star sticker once Biscuit is freed -->
          ${away ? '<polygon points="28,-22 30.8,-16.2 37,-15.5 32.4,-11.2 33.6,-5 28,-8.2 22.4,-5 23.6,-11.2 19,-15.5 25.2,-16.2" fill="#ffd25a" stroke="#5c420e" stroke-width="1"/>' : ''}
        </g>

        <!-- Unified dusk-world landmass & subterranean cliff profile -->
        <path d="M394 374 C446 332 500 296 566 276 C638 254 696 232 746 194 L970 194 L970 416 L394 416 Z" fill="url(#sc-cliff)" stroke="#5c3e45" stroke-width="1.6"/>
        <ellipse cx="486" cy="356" rx="110" ry="20" fill="url(#sc-tide)"/>
        <path d="M394 374 C454 344 524 340 594 352" fill="none" stroke="#63dfd6" stroke-width="4" opacity="0.72"/>

        <!-- 2. Low Tide: contoured coastal cutaway with queen ribs & hunter harps -->
        <g class="dp-ch dp-ch-shore ${stateOf(shore)}">
          <path class="dp-ch-fill" d="M428 344 C484 302 542 280 612 262 C664 248 702 226 734 202 L734 328 C664 346 548 356 428 344 Z"/>
          <!-- Towering hunter harps & arched queen ribs silhouetted on the beach -->
          <g fill="none" opacity="0.92">
            <path d="M500 294 L506 202 L524 208 L518 288" stroke="#e09270" stroke-width="2.2"/>
            <line x1="507" y1="212" x2="507" y2="282" stroke="#ffb45a" stroke-width="1.1"/>
            <line x1="514" y1="214" x2="514" y2="282" stroke="#ffb45a" stroke-width="1.1"/>
            <path d="M598 266 L606 184 L626 190 L618 262" stroke="#e09270" stroke-width="2.2"/>
            <line x1="607" y1="195" x2="607" y2="254" stroke="#ffb45a" stroke-width="1.1"/>
            <line x1="615" y1="197" x2="615" y2="254" stroke="#ffb45a" stroke-width="1.1"/>
            <path d="M674 238 L680 174 L696 179 L690 234" stroke="#e09270" stroke-width="2"/>
            <line x1="683" y1="184" x2="683" y2="228" stroke="#ffb45a" stroke-width="1"/>
            <path d="M542 296 Q558 236 580 278" stroke="#9b8890" stroke-width="3"/>
            <path d="M556 290 Q570 250 588 278" stroke="#85747c" stroke-width="2"/>
          </g>
        </g>

        <!-- 3. The Nursery: subterranean spiral gallery shaft beneath the coastal ridge -->
        <g class="dp-ch dp-ch-nursery ${stateOf(nursery)}">
          <path class="dp-ch-fill" d="M760 202 L944 202 L932 400 L772 400 Z"/>
          <g stroke="#8a5e56" stroke-width="1.8" stroke-dasharray="9 6" opacity="0.72">
            <line x1="778" y1="252" x2="926" y2="252"/>
            <line x1="782" y1="286" x2="922" y2="286"/>
            <line x1="786" y1="320" x2="918" y2="320"/>
          </g>
          <!-- Warm cradle specks along the ledges -->
          <g fill="#ffb478" opacity="0.55">
            <circle cx="796" cy="248" r="2"/><circle cx="826" cy="248" r="2"/><circle cx="878" cy="248" r="2"/><circle cx="908" cy="248" r="2"/>
            <circle cx="804" cy="282" r="2"/><circle cx="848" cy="282" r="2"/><circle cx="894" cy="282" r="2"/>
            <circle cx="816" cy="316" r="2"/><circle cx="882" cy="316" r="2"/>
          </g>
          <!-- The First Mother's sanctuary at the bottom of the shaft -->
          <circle cx="852" cy="356" r="18" fill="rgba(224, 128, 92, 0.22)" stroke="#c27d6c" stroke-width="1.6"/>
          <circle cx="852" cy="356" r="6" fill="#e89c78" opacity="0.75"/>
        </g>
      </svg>
      ${buttons}
    </div>
  </div>`;
}

/** The stages of a mission, for its page */
export function stageList(id: string): string {
  const stages = MISSIONS.find((m) => m.id === id)?.mission?.stages ?? [];
  return `<ol class="dp-stages">${stages.map((s) => `<li><b>${esc(s.title)}</b>${esc(s.task)}</li>`).join('')}</ol>`;
}
