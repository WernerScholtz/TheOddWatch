import type { HudSnapshot, WeaponId } from '../types';
import { CHARACTER_MAP } from '../game/characters/roster';
import { WEAPON_MAP, loadout } from '../game/data';
import { SECTORS } from '../game/sectors';
import { iconImg } from './playHud';

export type LoadoutSlot = 0 | 1;

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Pre-deploy Primary and Secondary weapon loadout strip with inline weapon picker.
 * Shown in the Deck Plan briefing (ship sectors and Shore Leave) and in Odd Orders.
 */
export function loadoutMarkup(snap: HudSnapshot, pickingSlot: LoadoutSlot | null): string {
  const me = CHARACTER_MAP[snap.character];
  const [primary, secondary] = snap.preferredLoadout;
  const pSpec = WEAPON_MAP[primary];
  const sSpec = secondary ? WEAPON_MAP[secondary] : null;
  const unlocked = new Set<WeaponId>(snap.unlockedWeapons && snap.unlockedWeapons.length > 0 ? snap.unlockedWeapons : [me.weapon]);

  let tray = '';
  if (pickingSlot !== null) {
    const items = loadout(me.weapon)
      .map((w) => {
        const got = unlocked.has(w.id);
        const isP = w.id === primary;
        const isS = w.id === secondary;
        const isCurrent = (pickingSlot === 0 && isP) || (pickingSlot === 1 && isS);
        const willSwap = (pickingSlot === 0 && isS) || (pickingSlot === 1 && isP && secondary !== null);
        const disabled = !got || (pickingSlot === 1 && isP && secondary === null);
        const from = SECTORS.find((s) => s.unlocksWeaponsOnEnter.includes(w.id));
        const lockNote = from ? `Found in ${from.shortName}` : 'Not found yet';
        const badge = isP
          ? '<i class="dp-badge p">1 Primary</i>'
          : isS
            ? '<i class="dp-badge s">2 Secondary</i>'
            : '';
        const tip = !got
          ? `${w.name}. ${lockNote}`
          : willSwap
            ? `Swap ${w.shortName} into ${pickingSlot === 0 ? 'primary' : 'secondary'} slot`
            : w.name;
        return `<button type="button" class="dp-armory-item${got ? '' : ' shut'}${isCurrent ? ' on' : ''}" data-pick-weapon="${w.id}"${disabled ? ' disabled' : ''} title="${esc(tip)}">
          ${badge}
          <span class="dp-armory-img">${iconImg('hero:' + w.id)}</span>
          <b>${esc(w.shortName)}</b>
          <small>${esc(got ? w.role : lockNote)}</small>
        </button>`;
      })
      .join('');

    tray = `<div class="dp-armory" role="region" aria-label="Choose ${pickingSlot === 0 ? 'primary' : 'secondary'} weapon">
      <div class="dp-armory-head">
        <span>Choose ${pickingSlot === 0 ? 'primary' : 'secondary'} weapon</span>
        <button type="button" data-loadout-close>Close</button>
      </div>
      <div class="dp-armory-grid">${items}</div>
    </div>`;
  }

  return `<section class="dp-loadout" aria-label="Weapon loadout">
    <div class="dp-loadout-head">
      <h4>Loadout</h4>
      <span>${snap.runActive ? 'Locks in on deploy' : 'Locked in for the map'}</span>
    </div>
    <div class="dp-loadout-slots">
      <button type="button" class="dp-slot${pickingSlot === 0 ? ' pick' : ''}" data-loadout-slot="0" aria-expanded="${pickingSlot === 0}">
        <span class="dp-slot-top"><kbd>1</kbd><span class="dp-slot-tag p">Primary</span></span>
        <span class="dp-slot-img">${iconImg('hero:' + pSpec.id)}</span>
        <strong>${esc(pSpec.shortName)}</strong>
        <small>${esc(pSpec.role)}</small>
      </button>
      <button type="button" class="dp-slot${sSpec ? '' : ' empty'}${pickingSlot === 1 ? ' pick' : ''}" data-loadout-slot="1" aria-expanded="${pickingSlot === 1}">
        <span class="dp-slot-top"><kbd>2</kbd><span class="dp-slot-tag s">Secondary</span></span>
        ${
          sSpec
            ? `<span class="dp-slot-img">${iconImg('hero:' + sSpec.id)}</span><strong>${esc(sSpec.shortName)}</strong><small>${esc(sSpec.role)}</small>`
            : '<span class="dp-slot-empty">Empty</span><strong>No second weapon</strong><small>Unlock another on the ship</small>'
        }
      </button>
    </div>
    ${tray}
  </section>`;
}
