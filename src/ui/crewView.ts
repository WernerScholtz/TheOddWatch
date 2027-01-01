import type { HudSnapshot } from '../types';
import { WEAPON_MAP } from '../game/data';
import { CHARACTERS, CHARACTER_MAP, heroStats, type CharacterId } from '../game/characters/roster';
import { SECTOR_MAP } from '../game/sectors';
import type { UpgradeState } from '../game/upgrades';
import { ICONS, photographCrew } from '../graphics/iconStudio';
import { abilityGlyph } from './abilityGlyphs';
import { iconImg } from './playHud';
import { renderPatchPortrait } from './portraits';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const joins = (id: CharacterId): string => `Joins after ${SECTOR_MAP[CHARACTER_MAP[id].joinsAfter!].shortName}`;

const LOCKED_INFO: Record<Exclude<CharacterId, 'patch'>, { status: string; story: string }> = {
  mags: {
    status: 'Still in cryo',
    story: 'The dock boss left her forklift rigged to a personal alarm. Whatever breaches the cargo bay is about to wake someone in a very bad mood.',
  },
  oona: {
    status: 'Still in cryo',
    story: "Someone smudged a name off the shift board beside Engineering. Even now, Solaris keeps checking one pod like she's tempted to break protocol and wake her.",
  },
  hunter: {
    status: 'Outside the hull',
    story: "Solaris keeps picking up an extra heartbeat outside the hull. She's run the scan four times now, and it still doesn't match anyone on the manifest.",
  },
};

function pictures(): void {
  if (!ICONS.has('body:hunter')) photographCrew();
}

/** The quick choice under the ship: four faces, the pressed one is on shift */
export function shiftRow(snap: HudSnapshot): string {
  pictures();
  const face = (id: CharacterId): string => (id === 'patch' ? renderPatchPortrait('idle') : `<span class="cw-face">${iconImg(`face:${id}`)}</span>`);
  return `<div class="cw-row" role="group" aria-label="On shift"><span>On shift</span>${CHARACTERS.map((c) => {
    const here = snap.joined.includes(c.id);
    const on = snap.character === c.id;
    return `<button data-shift="${c.id}" class="${on ? 'on' : ''}${here ? '' : ' shut'}" aria-pressed="${on}" title="${here ? `${esc(c.name)}. ${esc(c.job)}` : joins(c.id)}">${face(c.id)}<b>${here ? esc(c.shortName) : 'Not yet'}</b></button>`;
  }).join('')}</div>`;
}

/** Everybody on the watch, side by side and to scale, and the story of the one that is picked */
export function crewMarkup(snap: HudSnapshot, pick: CharacterId, upgrades: UpgradeState): string {
  pictures();
  const c = CHARACTER_MAP[pick];
  const here = snap.joined.includes(pick);
  const line = CHARACTERS.map((x) => {
    const got = snap.joined.includes(x.id);
    const state = `${x.id === pick ? ' sel' : ''}${got ? '' : ' shut'}${x.id === snap.character ? ' duty' : ''}`;
    return `<button class="cw-body${state}" data-crew="${x.id}" aria-pressed="${x.id === pick}" style="--c:${x.color}">
      ${iconImg(`body:${x.id}`)}
      <b>${got ? esc(x.shortName) : 'Somebody'}</b><small>${x.id === snap.character ? 'On shift' : got ? esc(x.job) : joins(x.id)}</small>
    </button>`;
  }).join('');

  const s = heroStats(pick, (id) => upgrades.getRank(id));
  const gun = WEAPON_MAP[c.weapon];
  const kit = [
    [iconImg(`w:${c.weapon}`), gun.name, gun.description],
    [abilityGlyph(c.ability.id), c.ability.name, `${c.ability.does}.`],
    [abilityGlyph(c.dash.kind), c.dash.name, `${c.dash.does}.`],
  ];
  const bar = (label: string, k: number, text: string): string => `<li><span>${label}</span><i style="--v:${Math.min(1, k).toFixed(3)}"></i><b>${text}</b></li>`;
  return `
    <div class="cw">
      <section class="cw-line">${line}</section>
      <aside class="cw-card" style="--c:${c.color}">
        ${
          here
            ? `<h2>${esc(c.name)}</h2>
        <p class="cw-job">${esc(c.job)}</p>
        <p class="cw-story">${esc(c.story)}</p>
        <ul class="cw-plays">${c.plays.map((p) => `<li>${esc(p)}</li>`).join('')}<li>${esc(c.knack)}</li></ul>
        <ul class="cw-bars">${bar('Health', s.health / 340, String(s.health))}${bar('Speed', s.speed / 17, `${s.speed.toFixed(1)} m/s`)}</ul>
        <ul class="cw-kit">${kit.map(([pic, name, does]) => `<li>${pic}<div><b>${esc(name)}</b><span>${esc(does)}</span></div></li>`).join('')}</ul>`
            : (() => {
                const info = LOCKED_INFO[pick as Exclude<CharacterId, 'patch'>];
                return `<h2>Somebody else</h2><p class="cw-job">${esc(info.status)}</p><p class="cw-story">${esc(info.story)}</p>`;
              })()
        }
        <div class="cw-go">${
          !here
            ? `<button class="mbtn big" disabled>${joins(pick)}</button>`
            : pick === snap.character
              ? '<button class="mbtn big" disabled>On shift</button>'
              : `<button class="mbtn big" data-shift="${pick}">Give ${esc(c.shortName)} the shift</button>`
        }<button class="mbtn" data-act="open-tree">Personal upgrades</button></div>
      </aside>
    </div>`;
}
