import type { HudSnapshot, WeaponId } from '../types';
import { CHARACTER_MAP } from '../game/characters/roster';
import { WEAPON_MAP, loadout } from '../game/data';
import { SECTORS } from '../game/sectors';
import { iconImg } from './playHud';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Pre-deploy weapon loadout strip with inline secondary armory picker.
 * Slot 1 (Primary) is always locked to the active character's personal weapon.
 * Slot 2 (Secondary) lets the player pick any unlocked ship weapon before deploying.
 */
export function loadoutMarkup(snap: HudSnapshot, pickingSecondary: boolean): string {
  const me = CHARACTER_MAP[snap.character];
  const primary = me.weapon;
  const [, rawSecondary] = snap.preferredLoadout;
  const pSpec = WEAPON_MAP[primary];
  const unlocked = new Set<WeaponId>(snap.unlockedWeapons && snap.unlockedWeapons.length > 0 ? snap.unlockedWeapons : [me.weapon]);
  const shipWeapons = loadout(me.weapon).slice(1);
  const unlockedShip = shipWeapons.filter((w) => unlocked.has(w.id));
  const hasSecondary = unlockedShip.length > 0;
  const secondary = rawSecondary && rawSecondary !== primary && unlocked.has(rawSecondary) ? rawSecondary : unlockedShip[0]?.id ?? null;
  const sSpec = secondary ? WEAPON_MAP[secondary] : null;
  const open = pickingSecondary && hasSecondary;

  let tray = '';
  if (open) {
    const items = shipWeapons
      .map((w) => {
        const got = unlocked.has(w.id);
        const isCurrent = w.id === secondary;
        const from = SECTORS.find((s) => s.unlocksWeaponsOnEnter.includes(w.id));
        const lockNote = from ? `Found in ${from.shortName}` : 'Not found yet';
        const badge = isCurrent ? '<i class="dp-badge s">Equipped</i>' : '';
        const tip = !got ? `${w.name}. ${lockNote}` : w.name;
        return `<button type="button" class="dp-armory-item${got ? '' : ' shut'}${isCurrent ? ' on' : ''}" data-pick-weapon="${w.id}"${got ? '' : ' disabled'} title="${esc(tip)}">
          ${badge}
          <span class="dp-armory-img">${iconImg('hero:' + w.id)}</span>
          <b>${esc(w.shortName)}</b>
          <small>${esc(got ? w.role : lockNote)}</small>
        </button>`;
      })
      .join('');

    tray = `<div class="dp-armory" role="region" aria-label="Choose secondary weapon">
      <div class="dp-armory-head">
        <span>Choose secondary weapon</span>
        <button type="button" data-loadout-close>Close</button>
      </div>
      <div class="dp-armory-grid">${items}</div>
    </div>`;
  }

  const secondaryCard = sSpec
    ? `<button type="button" class="dp-slot pickable${open ? ' pick' : ''}" data-loadout-secondary aria-expanded="${open}">
        <span class="dp-slot-top"><kbd>2</kbd><span class="dp-slot-tag s">Secondary</span><span class="dp-slot-act">${open ? 'Close' : 'Change'}</span></span>
        <span class="dp-slot-img">${iconImg('hero:' + sSpec.id)}</span>
        <strong>${esc(sSpec.shortName)}</strong>
        <small>${esc(sSpec.role)}</small>
      </button>`
    : `<div class="dp-slot empty" aria-label="Secondary weapon locked">
        <span class="dp-slot-top"><kbd>2</kbd><span class="dp-slot-tag s">Secondary</span></span>
        <span class="dp-slot-empty">Locked</span>
        <strong>No secondary yet</strong>
        <small>Unlocks in next sector</small>
      </div>`;

  return `<section class="dp-loadout" aria-label="Weapon loadout">
    <div class="dp-loadout-head">
      <h4>Loadout</h4>
      <span>${snap.runActive ? 'Locks in on deploy' : 'Locked in for the map'}</span>
    </div>
    <div class="dp-loadout-slots">
      <div class="dp-slot fixed" title="${esc(`${pSpec.name}, personal weapon for ${me.shortName}`)}">
        <span class="dp-slot-top"><kbd>1</kbd><span class="dp-slot-tag p">Primary</span><span class="dp-slot-note">Personal</span></span>
        <span class="dp-slot-img">${iconImg('hero:' + pSpec.id)}</span>
        <strong>${esc(pSpec.shortName)}</strong>
        <small>${esc(pSpec.role)}</small>
      </div>
      ${secondaryCard}
    </div>
    ${tray}
  </section>`;
}
