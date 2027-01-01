import type { DifficultyId, HudSnapshot, MapId, MapSummaryHud, MissionId, SectorId, SectorSummaryHud, ShipSectorId } from '../types';
import { ALIEN_SPECIES, TOWER_MAP, WEAPON_MAP } from '../game/data';
import { foundOn, notesOf } from '../game/notes';
import { DIFFICULTIES, DIFFICULTY_MAP } from '../game/difficulty';
import { GUNS, TRAPS, findWhen } from '../game/gear';
import { MEND_MAP, isMended, mendsLeft } from '../game/mending';
import { ORDERS, ORDER_MAP, stampsOn } from '../game/orders';
import { PATCH_MAP } from '../game/patchwork';
import { CHARACTERS } from '../game/characters/roster';
import { SECTORS } from '../game/sectors';
import { shiftRow } from './crewView';
import { loadoutMarkup } from './loadoutPicker';
import { renderPatchPortrait, renderSolarisPortrait } from './portraits';
import { iconImg } from './playHud';
import { patchImg } from './quiltPage';
import { MISSION_BRIEF, stageList, starChartMarkup } from './starChart';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sentence = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const num = (n: number): string => Math.round(n).toLocaleString('en-US');

/**
 * Where each sector sits on the ship, stern left: centre x, centre y and width in % of the map.
 * The airlock's left edge lies on the stern (x = 1), and rooms that share a height keep a gap between them.
 */
const PLACE: Record<ShipSectorId, [number, number, number]> = {
  airlock: [11.5, 50, 21],
  cryo: [32.75, 21, 16.5],
  smelter: [32.75, 79, 16.5],
  hydroponics: [53, 14, 17],
  commons: [53, 86, 17],
  bridge: [77.5, 24, 17],
  xenocrypt: [77.5, 76, 17],
  atrium: [55, 50, 22],
};

const isMission = (id: SectorId): id is MissionId => id in MISSION_BRIEF;

const BRIEF: Record<ShipSectorId, string> = {
  airlock: 'Where the freight comes in. Lately the freight has legs.',
  cryo: 'Forty thousand sleepers behind frosted glass. Try not to wake them.',
  smelter: "The ship's foundry. Everything in here is hot, moving, or both.",
  hydroponics: 'Dinner for forty thousand. Something else got hungry first.',
  commons: 'The bar, the arcade, the good sofas. The jukebox still works.',
  bridge: "Nobody's at the helm, and that's fine. Protect the systems that are.",
  xenocrypt: "This door was welded shut for two centuries. Now it's open.",
  atrium: 'The heart of the ark. If this falls, nothing behind it matters.',
};

/** 'Cephalid Mind-Squid' is a squid to everyone who has met one */
const shortSpecies = (name: string): string => name.split(/[ -]/).pop() ?? name;

const defenses = (n: number): string => `${n} ${n === 1 ? 'defense' : 'defenses'}`;

/** The maps of a sector, one drawing each. The pressed one is where Deploy goes, and carries its big repair */
function mapChooser(maps: MapSummaryHud[], mend: string): string {
  if (maps.length < 2) return mend;
  const row = (m: MapSummaryHud): string => {
    const facts = [
      m.bestGrade ? `<b class="g-${m.bestGrade}">Grade ${m.bestGrade}</b>` : '',
      m.savedTowers > 0 ? `<span class="stand">${defenses(m.savedTowers)}</span>` : '',
      `<span>${m.waveCount} waves</span>`,
    ];
    return `<li><button data-map="${m.id}" aria-pressed="${m.chosen}" class="${m.chosen ? 'on' : ''}">
      <span class="dp-art" data-plan="${m.id}"></span>
      <span class="dp-map-text"><strong>${esc(m.name)}</strong><span class="dp-facts">${facts.join('')}</span><span class="dp-blurb">${esc(m.blurb)}</span></span>
      ${m.chosen ? mend : ''}
    </button></li>`;
  };
  return `<h4>Choose a map</h4><ul class="dp-maps">${maps.map(row).join('')}</ul>`;
}

/** The big repair of a map: what it costs, or what everybody has of it */
function mendLine(map: MapId): string {
  const job = MEND_MAP[map];
  if (!job) return '';
  if (isMended(map)) return `<span class="dp-mend done"><b>Repaired: ${esc(job.name)}</b><span>${esc(job.brief)}</span></span>`;
  const wait = job.last && mendsLeft() > 0 ? `Unlocks after the other ${mendsLeft() === 1 ? 'repair is' : `${mendsLeft()} repairs are`} finished` : `${num(job.cost)} scrap. ${esc(job.brief)}`;
  return `<span class="dp-mend"><b>Repair: ${esc(job.name)}</b><span>${wait}</span></span>`;
}

export interface DeckResetUi {
  confirmMap: MapId | null;
  notice: { mapId: MapId; text: string } | null;
}

/** `orders` is the panel that takes the place of the briefing, as long as it is open */
export function deckPlanMarkup(
  snap: HudSnapshot,
  everything: SectorSummaryHud[],
  sel: SectorSummaryHud,
  orders: string | null = null,
  pickingSecondary = false,
  resetUi: DeckResetUi = { confirmMap: null, notice: null }
): string {
  const all = everything.filter((s) => !isMission(s.id));
  const missions = everything.filter((s) => isMission(s.id));
  const away = isMission(sel.id);
  const open = (s: SectorSummaryHud): boolean => s.unlocked || Boolean(snap.showcaseAllSectorsUnlocked);
  const drawn = new Set<string>();
  const lines = all
    .flatMap((a) =>
      a.connections.map((id) => {
        const b = all.find((s) => s.id === id);
        const key = [a.id, id].sort().join();
        if (!b || drawn.has(key)) return '';
        drawn.add(key);
        const [ax, ay] = PLACE[a.id as ShipSectorId];
        const [bx, by] = PLACE[b.id as ShipSectorId];
        return `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" class="${a.cleared && b.cleared ? 'held' : open(a) && open(b) ? 'open' : ''}"/>`;
      })
    )
    .join('');
  const rooms = all
    .map((s) => {
      const [x, y, w] = PLACE[s.id as ShipSectorId];
      const state = s.cleared ? 'held' : open(s) ? 'open' : 'shut';
      const held = s.bestGrade ? `Cleared, grade ${s.bestGrade}` : s.maps.length > 1 ? 'Cleared on another map' : 'Cleared';
      const note = s.cleared ? held : open(s) ? (s.inProgress ? 'In progress' : 'Ready to play') : 'Sealed';
      const sheets = s.maps.length > 2 ? ' pile' : s.maps.length > 1 ? ' pair' : '';
      return `<button class="dp-room ${state}${sheets}${s.id === sel.id ? ' sel' : ''}" style="left:${x}%;top:${y}%;width:${w}%" data-select-sector="${s.id}" aria-pressed="${s.id === sel.id}"><span class="dp-art" data-plan="${s.mapId}"></span><b>${esc(s.shortName)}</b><small>${note}</small></button>`;
    })
    .join('');

  const several = (id: SectorId): boolean => (all.find((s) => s.id === id)?.maps.length ?? 0) > 1;
  const r = snap.lastClearReport;
  const joiner = r?.joined ? CHARACTERS.find((c) => c.id === r.joined) : undefined;
  const report = r
    ? `<div class="dp-report">
        <div class="dp-grade g-${r.grade}">${r.grade}</div>
        <div>
          <h3>${r.order ? `${esc(ORDER_MAP[r.order].title)}: completed` : `${esc(r.sectorName)} cleared`}${several(r.sectorId) && r.mapName ? `<small>${esc(r.mapName)}</small>` : ''}</h3>
          <p class="dp-nums"><b>${r.kills}</b> aliens <b>${Math.round(r.coreHpPct)}%</b> core left <b>${Math.floor(r.durationSec / 60)}:${String(Math.round(r.durationSec % 60)).padStart(2, '0')}</b> time <b class="gold">+${num(r.bonusScrap)}</b> scrap</p>
          <div class="dp-said">${r.debriefSpeaker === 'patch' ? renderPatchPortrait('happy') : renderSolarisPortrait()}<p>${esc(r.debriefText)}</p></div>
        </div>
        ${
          r.unlockedWeapons.length + r.unlockedTowers.length > 0
            ? `<div class="dp-loot"><h4>Unlocked</h4>${[
                ...r.unlockedWeapons.map((w) => `<span title="${esc(GUNS[w]?.from ?? '')}">${iconImg('w:' + w)}${esc(WEAPON_MAP[w].shortName)}</span>`),
                ...r.unlockedTowers.map((t) => `<span title="${esc(TRAPS[t].from)}">${iconImg(t)}${esc(TOWER_MAP[t].shortName)}</span>`),
              ].join('')}</div>`
            : ''
        }
        ${joiner || r.sewn?.length
          ? `<div class="dp-more${joiner || r.unlockedWeapons.length + r.unlockedTowers.length > 0 ? '' : ' lone'}">${
              joiner ? `<div class="dp-joins" style="--c:${joiner.color}">${iconImg(`face:${joiner.id}`)}<p><b>${esc(joiner.shortName)} joins the watch</b>${esc(joiner.arrives)}</p></div>` : ''
            }${
              r.sewn?.length
                ? `<button class="dp-sewn" data-staging-tab="quilt" title="Look at the quilt"><small>New on the quilt</small>${r.sewn.slice(-5).map((id) => `<span title="${esc(PATCH_MAP[id].name)}">${patchImg(id)}</span>`).join('')}</button>`
                : ''
            }</div>`
          : ''}
      </div>`
    : '';

  // The second page is there as soon as there is a way to it
  const next = missions.find((m) => m.isRecommendedNext) ?? missions[0];
  const pages =
    missions.some(open) || away
      ? `<nav class="dp-pages" aria-label="Chapter"><button class="${away ? '' : 'on'}" data-select-sector="atrium" aria-pressed="${!away}">Clear the decks<small>The ark</small></button><button class="${away ? 'on' : ''}" data-select-sector="${next.id}" aria-pressed="${away}">Shore leave<small>Chapter two</small></button></nav>`
      : '';

  const ready = open(sel);
  const gear = [
    ...sel.guns.map((w) => ({ pic: iconImg('w:' + w), name: WEAPON_MAP[w].shortName, from: GUNS[w]!.from, when: findWhen(GUNS[w]!.when) })),
    ...sel.traps.map((t) => ({ pic: iconImg(t), name: TOWER_MAP[t].shortName, from: TRAPS[t].from, when: findWhen(TRAPS[t].when) })),
  ];
  const endless = !away && (sel.cleared || snap.showcaseAllSectorsUnlocked);
  const map = sel.maps.find((m) => m.chosen);
  const canReset = ready && (sel.savedTowers > 0 || sel.inProgress);
  const confirmingReset = canReset && resetUi.confirmMap === sel.mapId;
  const resetNotice = resetUi.notice?.mapId === sel.mapId ? resetUi.notice.text : null;
  const resetPrompt =
    sel.savedTowers > 0
      ? `Clear ${defenses(sel.savedTowers)}${sel.savedTowerScrap > 0 ? ` (+${num(sel.savedTowerScrap)} scrap)` : ''} and start fresh?`
      : `Reset this map back to ${away ? 'stage' : 'wave'} 1?`;
  const resetRow = confirmingReset
    ? `<div class="dp-reset-row armed"><span>${resetPrompt}</span><button type="button" class="mbtn danger" data-act="confirm-reset-map">Reset map</button><button type="button" class="mbtn" data-act="cancel-reset-map">Cancel</button></div>`
    : canReset
      ? `<div class="dp-reset-row"><button type="button" class="mbtn dp-reset" data-act="arm-reset-map" title="Clear placed defenses and refund their scrap so you can play this map from the start">Reset map</button></div>`
      : '';
  // The chooser already lists these for every map
  const facts = [
    sel.maps.length > 1 || away ? '' : `${sel.waveCount} waves`,
    sel.maps.length > 1 || sel.savedTowers === 0 ? '' : `${defenses(sel.savedTowers)} still standing`,
    notesOf(sel.mapId).length > 0 ? `${foundOn(sel.mapId)} of ${notesOf(sel.mapId).length} crew notes found` : '',
    map && map.endlessBest > 0 ? `endless record wave ${map.endlessBest}` : '',
  ].filter(Boolean);
  return `
    <div class="dp">
      <section class="dp-map">
        ${report}
        ${pages}
        ${away ? starChartMarkup(missions, sel.id, open) : `<div class="dp-ship">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path class="hull" d="M1 33 H4 C10 33 14 14 24 7 C34 0 60 0 72 2 C87 5 94 21 97 34 C99 43 99.5 47 99.5 50 C99.5 53 99 57 97 66 C94 79 87 95 72 98 C60 100 34 100 24 93 C14 86 10 67 4 67 H1 Z"/>
            ${lines}
          </svg>
          ${rooms}
        </div>`}
        <div class="dp-foot">${shiftRow(snap)}<label class="dp-tour"><button type="button" class="switch${snap.showcaseAllSectorsUnlocked ? ' on' : ''}" data-act="toggle-showcase-sectors" aria-pressed="${Boolean(snap.showcaseAllSectorsUnlocked)}"><i></i></button>Open every sector (showcase)</label></div>
      </section>

      ${orders ?? `<aside class="dp-brief">
        <h2>${esc(sel.name)}</h2>
        <p class="dp-line">${isMission(sel.id) ? MISSION_BRIEF[sel.id] : BRIEF[sel.id]}</p>
        ${isMission(sel.id) ? stageList(sel.id) : mapChooser(sel.maps, open(sel) ? mendLine(sel.mapId) : '')}
        <div class="dp-kit">
          <section><h4>Expect</h4><ul class="dp-foes">${sel.enemyPreview.filter((id) => !ALIEN_SPECIES[id].rooted).map((id) => `<li title="${esc(ALIEN_SPECIES[id].name)}">${iconImg(id)}<span>${esc(shortSpecies(ALIEN_SPECIES[id].name))}</span></li>`).join('')}</ul></section>
          ${gear.length > 0 ? `<section><h4>Gear to unlock</h4><ul class="dp-gear">${gear.map((g) => `<li title="${esc(`${g.name} (${g.when}). ${g.from}`)}">${g.pic}<span>${esc(g.name)}</span></li>`).join('')}</ul></section>` : ''}
        </div>
        ${sel.propLabels.length > 0 ? `<p class="dp-props"><span>Room features</span> ${esc(sentence(sel.propLabels.join(', ').toLowerCase()))}</p>` : ''}
        ${loadoutMarkup(snap, pickingSecondary)}
        <div class="dp-go">
          ${resetNotice ? `<p class="dp-reset-done">${esc(resetNotice)}</p>` : ''}
          ${facts.length > 0 ? `<p>${sentence(facts.join(', '))}</p>` : ''}
          ${
            ready
              ? `<button class="mbtn big" data-act="deploy-selected">Deploy</button>${endless ? `<button class="mbtn" data-act="deploy-endless" title="Endless waves. See how long you can last.">Endless</button><button class="mbtn" data-orders="open" title="Replay this map with special mutator rules">Odd orders${stampsOn(sel.mapId) > 0 ? ` ${stampsOn(sel.mapId)}/${ORDERS.length}` : ''}</button>` : ''}${resetRow}`
              : `<button class="mbtn big" disabled>${away ? 'Out of reach' : 'Sealed'}</button><small>${away ? 'Complete the previous landing to unlock this route.' : 'Clear an adjacent sector first.'}</small>`
          }
        </div>
      </aside>`}
    </div>`;
}

/** What stands under the name: the menu, the choice of difficulty, or the decks that nothing lists */
export type TitlePage = 'main' | 'new' | 'old';

/** The original maps. Nothing says how to get here: it takes a knock on the name */
function oldDecks(): string {
  const decks = SECTORS.map(
    (m) => `<li><button data-old-deck="${m.mapId}"><span class="dp-art" data-plan="${m.mapId}"></span><span><b>${esc(m.mapName)}</b><small>${esc(m.shortName)}, ${m.waves.length} waves</small></span></button></li>`
  ).join('');
  return `<div class="tt-old">
      <h2>Old decks</h2>
      <p>The original deck layouts. Nobody has swept down here in a long time.</p>
      <ul>${decks}</ul>
      <button class="tt-back" data-title-view="main">Back</button>
    </div>`;
}

/** `lit`: seconds since the lamps of the title were switched on. The page is written anew, they do not start over */
export function titleMarkup(snap: HudSnapshot, page: TitlePage, lit: number, picked: DifficultyId = 'custodian'): string {
  const save = snap.savedGame;
  const chosen = DIFFICULTY_MAP[picked] ?? DIFFICULTY_MAP.custodian;
  // Each tube strikes at its own moment; the A never quite settles
  const strike = [0.15, 0.95, 0.55, 1.25, 0.15, 1.6, 0.95, 0.55, 1.25, 0.15, 1.6];
  let lamp = 0;
  const logo = ['THE', 'ODD', 'WATCH']
    .map((word) => {
      const letters = [...word].map((c) => `<span${c === 'A' ? ' class="faulty"' : ''} style="--d:${(strike[lamp++] - lit).toFixed(2)}s">${c}</span>`);
      return `<span class="tt-word" aria-hidden="true">${letters.join('')}</span>`;
    })
    .join('');
  const body = page === 'old'
    ? oldDecks()
    : page === 'new'
    ? `<div class="tt-pick">
        <h2>How bad is it out there?</h2>
        <div class="tt-choices" role="radiogroup" aria-label="Difficulty">
          ${DIFFICULTIES.map((d) => {
            const on = d.id === chosen.id;
            return `<button type="button" role="radio" class="tt-choice${on ? ' on' : ''}" data-pick-difficulty="${d.id}" aria-checked="${on}" aria-pressed="${on}" style="--c:${d.color}"><i class="tt-dot" aria-hidden="true"></i><b>${d.name}</b></button>`;
          }).join('')}
        </div>
        <p class="tt-desc" style="--c:${chosen.color}">${chosen.blurb}</p>
        ${save ? '<p class="tt-warn">Starting over replaces your saved run.</p>' : ''}
        <div class="tt-pick-actions">
          <button type="button" class="tt-start" data-start-watch>Begin the watch</button>
          <button type="button" class="tt-back" data-title-view="main">Back</button>
        </div>
      </div>`
    : `<nav class="tt-menu">
        ${save ? `<button class="lead" data-act="continue-game">Continue<small>${esc(save.placeName)}, ${isMission(save.sectorId) ? 'stage' : 'wave'} ${save.wave}</small></button>` : ''}
        <button class="${save ? '' : 'lead'}" data-title-view="new">New game</button>
        <button data-act="open-staging">Deck plan</button>
        <button data-act="open-tree">Upgrades</button>
        <button data-title-settings>Settings</button>
      </nav>`;
  return `
    <div class="tt interactive">
      <h1 class="tt-logo" aria-label="The Odd Watch">${logo}</h1>
      ${body}
    </div>`;
}

export const difficultyName = (snap: HudSnapshot): string => DIFFICULTY_MAP[snap.difficulty].name;
