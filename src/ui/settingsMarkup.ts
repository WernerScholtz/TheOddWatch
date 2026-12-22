import type { HudSnapshot } from '../types';
import { TOWERS, WEAPONS } from '../game/data';
import { KEY_BIND_LIST, formatKeyCode, type KeyBindAction } from '../game/settings';

export type SettingsTab = 'sound' | 'controls' | 'graphics' | 'gameplay';

export interface SettingsView {
  tab: SettingsTab;
  rebinding: KeyBindAction | null;
  showFps: boolean;
}

const TABS: Array<[SettingsTab, string]> = [
  ['sound', 'Sound'],
  ['controls', 'Controls'],
  ['graphics', 'Graphics'],
  ['gameplay', 'Camera and cheats'],
];

const row = (label: string, note: string, control: string, off = false): string =>
  `<div class="st-row${off ? ' off' : ''}"><div><b>${label}</b><p>${note}</p></div><div class="st-ctl">${control}</div></div>`;

const slider = (key: string, min: number, max: number, step: number, value: number, shown: string, disabled = false): string =>
  `<input type="range" min="${min}" max="${max}" step="${step}" value="${Math.round(value)}" data-range="${key}"${disabled ? ' disabled' : ''}><output data-val="${key}">${shown}</output>`;

const toggle = (attr: string, on: boolean, label: string): string =>
  `<button type="button" class="switch${on ? ' on' : ''}" ${attr} role="switch" aria-checked="${on}" aria-label="${label}"><i></i></button>`;

const pick = (attr: string, options: Array<[string | number, string]>, current: string | number): string =>
  `<div class="st-pick">${options.map(([v, l]) => `<button type="button" class="${v === current ? 'on' : ''}" data-${attr}="${v}">${l}</button>`).join('')}</div>`;

const pct = (v: number): string => `${Math.round(v * 100)}%`;
const signed = (v: number): string => `${v > 0 ? '+' : ''}${v.toFixed(2)} m`;

function sound(snap: HudSnapshot): string {
  const s = snap.settings.sound;
  return (
    row('Overall volume', 'Everything at once.', slider('masterVolume', 0, 100, 1, s.masterVolume * 100, pct(s.masterVolume))) +
    row('Music', 'The score follows the fight, so it is quiet between waves.', slider('musicVolume', 0, 100, 1, s.musicVolume * 100, pct(s.musicVolume))) +
    row('Guns, aliens and ship', 'Combat, traps, footsteps and the hull creaking.', slider('gameplayVolume', 0, 100, 1, s.gameplayVolume * 100, pct(s.gameplayVolume))) +
    row('Mute', 'Your levels are kept.', `<button type="button" class="mbtn" data-act="sound-test">Play a test sound</button>${toggle('data-act="toggle-mute"', Boolean(snap.muted), 'Mute')}`)
  );
}

function controls(snap: HudSnapshot, view: SettingsView): string {
  const m = snap.settings.mouse;
  const keys = (['Movement', 'Combat & Build', 'Interface'] as const)
    .map(
      (group) =>
        `<h3>${group === 'Combat & Build' ? 'Fighting and building' : group}</h3><div class="st-keys">${KEY_BIND_LIST.filter((k) => k.group === group)
          .map(
            (k) =>
              `<span>${k.label}<button type="button" class="${view.rebinding === k.action ? 'wait' : ''}" data-rebind="${k.action}">${view.rebinding === k.action ? 'Press a key' : formatKeyCode(snap.settings.keyboard[k.action])}</button></span>`
          )
          .join('')}</div>`
    )
    .join('');
  return (
    row('Mouse speed', 'Applies with and without the cursor captured.', slider('mouseSensitivity', 25, 250, 5, m.sensitivity * 100, `${m.sensitivity.toFixed(2)}×`)) +
    row('Invert vertical look', 'Push the mouse away to look down.', toggle('data-toggle="invertY"', m.invertY, 'Invert vertical look')) +
    row('Capture the cursor when you fire', 'Lets you turn without running out of screen.', toggle('data-toggle="pointerLockOnClick"', m.pointerLockOnClick, 'Capture the cursor')) +
    row('Mouse wheel changes weapon', 'While building, the wheel turns the trap instead.', toggle('data-toggle="scrollWeaponSwap"', m.scrollWeaponSwap, 'Mouse wheel changes weapon')) +
    `${keys}
    <h3>Fixed keys</h3>
    <p class="st-fixed"><kbd>1</kbd> to <kbd>6</kbd> weapons, <kbd>Z</kbd> to <kbd>N</kbd> floor traps, <kbd>7</kbd> to <kbd>0</kbd> wall and ceiling traps, <kbd>Esc</kbd> pause, <kbd>F3</kbd> frame rate</p>
    <p class="st-fixed">Click a key to change it. If it is already used, the two swap. <button type="button" class="mbtn" data-act="reset-keys">Reset keys</button></p>`
  );
}

function graphics(snap: HudSnapshot, view: SettingsView): string {
  const g = snap.settings.graphics;
  return (
    row('Quality', 'Start here if the game runs slowly.', pick('preset', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], g.preset)) +
    row('Resolution', 'The biggest single effect on frame rate.', pick('scale', [[0.5, '50%'], [0.75, '75%'], [1, '100%'], [1.5, '150%'], [2, '200%']], g.pixelRatioScale)) +
    row('Shadows', 'Cast by you, the aliens and your traps.', pick('shadow', [['off', 'Off'], ['standard', 'Standard'], ['high', 'High']], g.shadows)) +
    row('Brightness', 'Raise it if the corridors are too dark to read.', slider('exposure', 80, 170, 2, g.exposure * 100, g.exposure.toFixed(2))) +
    row('Field of view', 'Wider shows more of the room.', slider('fov', 50, 85, 1, g.fov, `${Math.round(g.fov)}°`)) +
    row('Glow and film look', 'Light bloom, grain and colour grading.', toggle('data-toggle="bloom"', g.bloom, 'Glow and film look')) +
    row('Glow strength', 'How far bright things bleed into the dark.', slider('bloomStrength', 0, 80, 2, g.bloomStrength * 100, pct(g.bloomStrength), !g.bloom), !g.bloom) +
    row('Haze', 'Thickens the air with distance.', toggle('data-toggle="fog"', g.fog, 'Haze')) +
    row('Frame rate counter', 'Top right corner. F3 does the same.', toggle('data-toggle="showFps"', view.showFps, 'Frame rate counter'))
  );
}

function gameplay(snap: HudSnapshot): string {
  const g = snap.settings.gameplay;
  const aimNote = {
    world: 'Shots meet walls and floor. Aliens crossing in front never pull your aim.',
    clamped: 'Shots meet aliens too, but not ones right next to you.',
    dynamic: 'Shots meet whatever is under the crosshair, aliens first.',
  }[g.aimConvergence];
  const weapons = snap.unlockedWeapons?.length ?? 0;
  const towers = snap.unlockedTowers?.length ?? 0;
  const cheat = (act: string, done: boolean, label: string): string =>
    `<button type="button" class="mbtn" data-act="${act}"${done ? ' disabled' : ''}>${done ? 'Unlocked' : label}</button>`;
  return (
    row('Where shots land', aimNote, pick('aim-mode', [['world', 'Surfaces'], ['clamped', 'Careful'], ['dynamic', 'Nearest']], g.aimConvergence)) +
    row('Camera height', 'The point you look around.', slider('cameraHeight', 80, 320, 5, g.cameraHeight * 100, `${g.cameraHeight.toFixed(2)} m`)) +
    row('Camera lift', 'Added on top of the height.', slider('cameraLift', -80, 220, 5, g.cameraLift * 100, signed(g.cameraLift))) +
    row('Camera distance', 'How far it trails behind PATCH.', slider('cameraDistance', 300, 1200, 10, g.cameraDistance * 100, `${g.cameraDistance.toFixed(1)} m`)) +
    row('Shoulder', 'Left, centred or right.', slider('cameraShoulder', -200, 250, 5, g.cameraShoulder * 100, signed(g.cameraShoulder))) +
    row('Starting tilt', 'The angle when you enter a room.', slider('cameraDefaultPitch', -10, 25, 1, g.cameraDefaultPitch, `${Math.round(g.cameraDefaultPitch)}°`)) +
    `<p class="st-fixed"><button type="button" class="mbtn" data-act="gameplay-reset-camera">Reset camera</button></p>
    <h3>Showcase cheats</h3>` +
    row('Every sector open', 'Walk straight into any room of the ship.', toggle('data-act="toggle-showcase-sectors"', Boolean(snap.showcaseAllSectorsUnlocked), 'Every sector open')) +
    row('Weapons', `${weapons} of ${WEAPONS.length} carried.`, cheat('gameplay-unlock-weapons', weapons >= WEAPONS.length, 'Unlock weapons')) +
    row('Traps', `${towers} of ${TOWERS.length} available.`, cheat('gameplay-unlock-towers', towers >= TOWERS.length, 'Unlock traps')) +
    row('Upgrades', `${snap.totalUpgradeRanks} of ${snap.maxUpgradeRanks} ranks. Tops you up to 3,000 scrap.`, cheat('unlock-all', Boolean(snap.allUpgradesUnlocked), 'Unlock upgrades'))
  );
}

export function settingsMarkup(snap: HudSnapshot, view: SettingsView): string {
  const body = view.tab === 'sound' ? sound(snap) : view.tab === 'controls' ? controls(snap, view) : view.tab === 'graphics' ? graphics(snap, view) : gameplay(snap);
  return `
    <div class="st">
      <nav role="tablist">
        ${TABS.map(([id, label]) => `<button type="button" role="tab" aria-selected="${view.tab === id}" class="${view.tab === id ? 'on' : ''}" data-settings-tab="${id}">${label}</button>`).join('')}
        <button type="button" class="st-reset" data-act="settings-reset-all">Reset everything</button>
      </nav>
      <div class="st-body">${body}</div>
    </div>`;
}
