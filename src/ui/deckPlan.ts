import type { HudSnapshot, SectorId, SectorSummaryHud } from '../types';
import { ALIEN_SPECIES, TOWER_MAP, WEAPON_MAP } from '../game/data';
import { DIFFICULTIES, DIFFICULTY_MAP } from '../game/difficulty';
import { renderPatchPortrait, renderSolarisPortrait } from './portraits';
import { iconImg } from './playHud';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (n: number): string => Math.round(n).toLocaleString('en-US');

/**
 * Where each sector sits on the ship, stern left: centre x, centre y and width in % of the map.
 * The airlock's left edge lies on the stern (x = 1), and rooms that share a height keep a gap between them.
 */
const PLACE: Record<SectorId, [number, number, number]> = {
  airlock: [11.5, 50, 21],
  cryo: [32.75, 21, 16.5],
  smelter: [32.75, 79, 16.5],
  hydroponics: [53, 14, 17],
  commons: [53, 86, 17],
  bridge: [77.5, 24, 17],
  xenocrypt: [77.5, 76, 17],
  atrium: [55, 50, 22],
};

const BRIEF: Record<SectorId, string> = {
  airlock: 'Where the freight comes in. Lately the freight has legs.',
  cryo: 'Forty thousand sleepers behind frosted glass. Try not to wake them.',
  smelter: "The ship's foundry. Everything in here is hot, moving, or both.",
  hydroponics: 'Dinner for forty thousand. Something else got hungry first.',
  commons: 'The bar, the arcade, the good sofas. The jukebox still works.',
  bridge: 'Nobody is steering. That is fine. Protect the thing that is.',
  xenocrypt: 'This door was welded shut for two centuries. It is open now.',
  atrium: 'The heart of the ark. If this falls, nothing behind it matters.',
};

export function deckPlanMarkup(snap: HudSnapshot, all: SectorSummaryHud[], sel: SectorSummaryHud): string {
  const open = (s: SectorSummaryHud): boolean => s.unlocked || Boolean(snap.showcaseAllSectorsUnlocked);
  const drawn = new Set<string>();
  const lines = all
    .flatMap((a) =>
      a.connections.map((id) => {
        const b = all.find((s) => s.id === id);
        const key = [a.id, id].sort().join();
        if (!b || drawn.has(key)) return '';
        drawn.add(key);
        const [ax, ay] = PLACE[a.id];
        const [bx, by] = PLACE[b.id];
        return `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" class="${a.cleared && b.cleared ? 'held' : open(a) && open(b) ? 'open' : ''}"/>`;
      })
    )
    .join('');
  const rooms = all
    .map((s) => {
      const [x, y, w] = PLACE[s.id];
      const state = s.cleared ? 'held' : open(s) ? (s.isRecommendedNext ? 'open next' : 'open') : 'shut';
      const note = s.cleared ? `Held, grade ${s.bestGrade ?? 'C'}` : open(s) ? (s.isRecommendedNext ? 'Next' : `${s.waveCount} waves`) : 'Sealed';
      return `<button class="dp-room ${state}${s.id === sel.id ? ' sel' : ''}" style="left:${x}%;top:${y}%;width:${w}%" data-select-sector="${s.id}" aria-pressed="${s.id === sel.id}"><span class="dp-art" data-plan="${s.mapId}"></span><b>${esc(s.shortName)}</b><small>${note}</small></button>`;
    })
    .join('');

  const r = snap.lastClearReport;
  const report = r
    ? `<div class="dp-report">
        <div class="dp-grade g-${r.grade}">${r.grade}</div>
        <div>
          <h3>${esc(r.sectorName)} is ours</h3>
          <p class="dp-nums"><b>${r.kills}</b> aliens <b>${Math.round(r.coreHpPct)}%</b> core left <b>${Math.floor(r.durationSec / 60)}:${String(Math.round(r.durationSec % 60)).padStart(2, '0')}</b> on the clock <b class="gold">+${num(r.bonusScrap)}</b> scrap</p>
          <div class="dp-said">${r.debriefSpeaker === 'patch' ? renderPatchPortrait('happy') : renderSolarisPortrait()}<p>${esc(r.debriefText)}</p></div>
        </div>
        ${
          r.unlockedWeapons.length + r.unlockedTowers.length > 0
            ? `<div class="dp-loot"><h4>New on the bench</h4>${[
                ...r.unlockedWeapons.map((w) => `<span>${iconImg('w:' + w)}${esc(WEAPON_MAP[w].shortName)}</span>`),
                ...r.unlockedTowers.map((t) => `<span>${iconImg(t)}${esc(TOWER_MAP[t].shortName)}</span>`),
              ].join('')}</div>`
            : ''
        }
      </div>`
    : '';

  const ready = open(sel);
  const gear = [...sel.unlocksWeapons.map((w) => [iconImg('w:' + w), WEAPON_MAP[w].shortName]), ...sel.unlocksTowers.map((t) => [iconImg(t), TOWER_MAP[t].shortName])];
  const endless = sel.cleared || snap.showcaseAllSectorsUnlocked;
  return `
    <div class="dp">
      <section class="dp-map">
        ${report}
        <div class="dp-ship">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path class="hull" d="M1 33 H4 C10 33 14 14 24 7 C34 0 60 0 72 2 C87 5 94 21 97 34 C99 43 99.5 47 99.5 50 C99.5 53 99 57 97 66 C94 79 87 95 72 98 C60 100 34 100 24 93 C14 86 10 67 4 67 H1 Z"/>
            ${lines}
          </svg>
          ${rooms}
        </div>
        <label class="dp-tour"><button type="button" class="switch${snap.showcaseAllSectorsUnlocked ? ' on' : ''}" data-act="toggle-showcase-sectors" aria-pressed="${Boolean(snap.showcaseAllSectorsUnlocked)}"><i></i></button>Open every sector (showcase)</label>
      </section>

      <aside class="dp-brief">
        <p class="dp-where">Sector ${sel.index + 1} of ${all.length}</p>
        <h2>${esc(sel.name)}</h2>
        <p class="dp-line">${BRIEF[sel.id]}</p>
        <h4>Expect</h4>
        <ul class="dp-foes">${sel.enemyPreview.map((id) => `<li>${iconImg(id)}<span>${esc(ALIEN_SPECIES[id].name)}</span></li>`).join('')}</ul>
        ${gear.length > 0 ? `<h4>You get</h4><ul class="dp-gear">${gear.map(([i, n]) => `<li>${i}<span>${esc(n)}</span></li>`).join('')}</ul>` : ''}
        <h4>In the room</h4>
        <p class="dp-props">${sel.propLabels.map((p) => esc(p.charAt(0) + p.slice(1).toLowerCase())).join(', ')}</p>
        <div class="dp-go">
          <p>${sel.waveCount} waves${sel.savedTowers > 0 ? `, ${sel.savedTowers} defenses still standing` : ''}</p>
          ${
            ready
              ? `<button class="mbtn big" data-act="deploy-selected">Deploy</button>${endless ? `<button class="mbtn" data-act="deploy-endless" title="No last wave. See how far you get.">Endless</button>` : ''}`
              : `<button class="mbtn big" disabled>Sealed</button><small>Hold the sectors next to it first.</small>`
          }
        </div>
      </aside>
    </div>`;
}

export function titleMarkup(snap: HudSnapshot, picking: boolean): string {
  const save = snap.savedGame;
  // Each tube strikes at its own moment; the A never quite settles
  const strike = [0.15, 0.95, 0.55, 1.25, 0.15, 1.6, 0.95, 0.55, 1.25, 0.15, 1.6];
  let lamp = 0;
  const logo = ['THE', 'ODD', 'WATCH']
    .map((word) => {
      const letters = [...word].map((c) => `<span${c === 'A' ? ' class="faulty"' : ''} style="--d:${strike[lamp++]}s">${c}</span>`);
      return `<span class="tt-word" aria-hidden="true">${letters.join('')}</span>`;
    })
    .join('');
  const body = picking
    ? `<div class="tt-pick">
        <h2>How bad is it out there?</h2>
        ${DIFFICULTIES.map((d) => `<button data-new-game="${d.id}" style="--c:${d.color}"><b>${d.name}</b><span>${d.blurb}</span></button>`).join('')}
        ${save ? '<p>Starting over replaces your saved run.</p>' : ''}
        <button class="tt-back" data-title-view="main">Back</button>
      </div>`
    : `<nav class="tt-menu">
        ${save ? `<button class="lead" data-act="continue-game">Continue<small>${esc(save.sectorShortName)}, wave ${save.wave}</small></button>` : ''}
        <button class="${save ? '' : 'lead'}" data-title-view="new">New game</button>
        <button data-act="open-staging">Deck plan</button>
        <button data-act="open-tree">Upgrades</button>
        <button data-act="open-lab">Specimen lab</button>
        <button data-title-settings>Settings</button>
      </nav>`;
  return `
    <div class="tt interactive">
      <h1 class="tt-logo" aria-label="The Odd Watch">${logo}</h1>
      ${body}
    </div>`;
}

export const difficultyName = (snap: HudSnapshot): string => DIFFICULTY_MAP[snap.difficulty].name;
