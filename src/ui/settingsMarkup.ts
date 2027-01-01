import type { HudSnapshot } from '../types';
import { TOWERS, WEAPONS } from '../game/data';
import { HOLD_TO_START, padCap } from '../game/pad/caps';
import type { PadButton } from '../game/pad/device';
import { KEY_BIND_LIST, formatKeyCode, type KeyBindAction, renderPixelRatio, resolutionSteps, type RenderResolution } from '../game/settings';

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
  ['gameplay', 'Gameplay & camera'],
];

/** A gauge beside a setting's name that says, on hover or focus, what it costs */
const speedHint = (text: string): string =>
  `<span class="st-speed" tabindex="0" aria-label="${text}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 15a8 8 0 1 1 14 0M10 12l4-4"/></svg><span aria-hidden="true">${text}</span></span>`;

const row = (label: string, note: string, control: string, off = false, speed = ''): string =>
  `<div class="st-row${off ? ' off' : ''}"><div><b>${label}</b>${speed ? speedHint(speed) : ''}<p>${note}</p></div><div class="st-ctl">${control}</div></div>`;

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
    row('Master volume', 'Controls all game audio at once.', slider('masterVolume', 0, 100, 1, s.masterVolume * 100, pct(s.masterVolume))) +
    row('Voices', 'Radio chatter and cutscene dialogue. Captions are always shown on screen.', slider('voiceVolume', 0, 100, 1, s.voiceVolume * 100, pct(s.voiceVolume))) +
    row('Music', 'Adapts to combat and stays quiet between waves.', slider('musicVolume', 0, 100, 1, s.musicVolume * 100, pct(s.musicVolume))) +
    row('Sound effects', 'Weapons, traps, aliens, footsteps, and ship ambience.', slider('gameplayVolume', 0, 100, 1, s.gameplayVolume * 100, pct(s.gameplayVolume))) +
    row('Mute', 'Mutes all audio without changing your volume sliders.', `<button type="button" class="mbtn" data-act="sound-test">Play test sound</button>${toggle('data-act="toggle-mute"', Boolean(snap.muted), 'Mute')}`)
  );
}

/** What every button of a controller does. Fixed: they are where hands expect them */
const PAD_LIST: Array<[PadButton[], string]> = [
  [['rt'], 'Shoot, place, sell'],
  [['lt'], 'Ability'],
  [['a'], 'Jump'],
  [['b'], 'Dash, or cancel build'],
  [['x'], 'Interact, reload sentry, read'],
  [['y'], 'Upgrade defense'],
  [['lb', 'rb'], 'Switch weapon, or rotate defense'],
  [['left', 'right'], 'Select defense'],
  [['down'], 'Sell mode'],
  [['up'], `Upgrades. Hold ${HOLD_TO_START.toFixed(1)} s to start wave`],
  [['view'], 'Large map'],
  [['menu'], 'Pause'],
];

function controller(snap: HudSnapshot): string {
  const c = snap.settings.controller;
  const list = PAD_LIST.map(([on, does]) => `<span>${does}<i>${on.map((b) => `<kbd>${padCap(b, snap.pad ?? 'xbox')}</kbd>`).join('')}</i></span>`).join('');
  return (
    `<h3>Controller</h3><p class="st-fixed">${snap.pad ? 'Controller active. Move the mouse or press any key to switch back.' : 'Connect a gamepad and press any button to use it in gameplay and menus.'}</p>` +
    row('Look speed', 'Right stick turn sensitivity.', slider('controllerSpeed', 30, 250, 5, c.speed * 100, `${c.speed.toFixed(2)}×`)) +
    row('Aim assist', 'Gently slows aim over targets without snapping or auto-aiming.', toggle('data-toggle="steady"', c.steady, 'Aim assist')) +
    row('Invert right stick Y', 'Push up to look down.', toggle('data-toggle="padInvertY"', c.invertY, 'Invert right stick Y')) +
    row('Rumble', 'Vibration on explosions, hits, and gunfire.', toggle('data-toggle="rumble"', c.rumble, 'Rumble')) +
    `<div class="st-keys st-pad">${list}</div>`
  );
}

function controls(snap: HudSnapshot, view: SettingsView): string {
  const m = snap.settings.mouse;
  const keys = (['Movement', 'Combat & Build', 'Interface'] as const)
    .map(
      (group) =>
        `<h3>${group === 'Combat & Build' ? 'Combat & building' : group}</h3><div class="st-keys">${KEY_BIND_LIST.filter((k) => k.group === group)
          .map(
            (k) =>
              `<span>${k.label}<button type="button" class="${view.rebinding === k.action ? 'wait' : ''}" data-rebind="${k.action}">${view.rebinding === k.action ? 'Press a key' : formatKeyCode(snap.settings.keyboard[k.action])}</button></span>`
          )
          .join('')}</div>`
    )
    .join('');
  return (
    (snap.pad ? controller(snap) + '<h3>Mouse</h3>' : '') +
    row('Mouse sensitivity', 'Applies with and without pointer lock.', slider('mouseSensitivity', 25, 250, 5, m.sensitivity * 100, `${m.sensitivity.toFixed(2)}×`)) +
    row('Invert vertical look', 'Push the mouse forward to look down.', toggle('data-toggle="invertY"', m.invertY, 'Invert vertical look')) +
    row('Lock cursor during play', 'Lets you turn freely without hitting the screen edge.', toggle('data-toggle="pointerLockOnClick"', m.pointerLockOnClick, 'Lock cursor during play')) +
    row('Scroll wheel swaps weapon', 'While building, scrolling rotates the defense instead.', toggle('data-toggle="scrollWeaponSwap"', m.scrollWeaponSwap, 'Scroll wheel swaps weapon')) +
    `${keys}
    <h3>Fixed keys</h3>
    <p class="st-fixed"><kbd>1</kbd> and <kbd>2</kbd> primary and secondary weapons, <kbd>Z</kbd> to <kbd>N</kbd> floor traps, <kbd>7</kbd> to <kbd>0</kbd> wall and ceiling traps, <kbd>Esc</kbd> pause, <kbd>F3</kbd> FPS counter</p>
    <p class="st-fixed">Click any key to rebind it. If it's already in use, the two swap. <button type="button" class="mbtn" data-act="reset-keys">Reset keys</button></p>` +
    (snap.pad ? '' : controller(snap))
  );
}

/** Named steps, with the pixel counts they work out to in this window */
function resolution(current: RenderResolution): string {
  const dpr = window.devicePixelRatio || 1;
  const steps = resolutionSteps(dpr);
  // A step this display does not offer renders the same as native
  const shown = steps.some((s) => s.id === current) ? current : 'native';
  const size = (ratio: number): string => `${Math.floor(window.innerWidth * ratio)} × ${Math.floor(window.innerHeight * ratio)}`;
  return row(
    'Resolution',
    `Renders at ${size(renderPixelRatio(shown, dpr))}, displayed at ${size(dpr)}.`,
    pick('resolution', steps.map((s): [RenderResolution, string] => [s.id, s.label]), shown),
    false,
    'Higher is slower'
  );
}

function graphics(snap: HudSnapshot, view: SettingsView): string {
  const g = snap.settings.graphics;
  return (
    row('Quality preset', 'Start here if frame rate feels sluggish.', pick('preset', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], g.preset), false, 'Higher is slower') +
    resolution(g.resolution) +
    row('Shadows', 'Cast by you, aliens, and your defenses.', pick('shadow', [['off', 'Off'], ['standard', 'Standard'], ['high', 'High']], g.shadows), false, 'Higher is slower') +
    row('Water', 'High reflects everything in view. Simple disables ripples and reflects only the shoreline.', pick('water', [['simple', 'Simple'], ['standard', 'Standard'], ['high', 'High']], g.water), false, 'Higher is slower') +
    row('Brightness', 'Adjust overall scene brightness.', slider('exposure', 80, 170, 2, g.exposure * 100, g.exposure.toFixed(2)), false, 'No effect on speed') +
    row('Field of view', 'Wider shows more of the room around you.', slider('fov', 50, 85, 1, g.fov, `${Math.round(g.fov)}°`), false, 'Wider is slightly slower') +
    row('Bloom & film look', 'Light bloom, film grain, and color grading.', toggle('data-toggle="bloom"', g.bloom, 'Bloom & film look'), false, 'On is slower') +
    row('Bloom strength', 'How far bright lights glow into the dark.', slider('bloomStrength', 0, 80, 2, g.bloomStrength * 100, pct(g.bloomStrength), !g.bloom), !g.bloom, 'No effect on speed') +
    row('Haze', 'Volumetric air haze and soft light glow around lamps.', toggle('data-toggle="fog"', g.fog, 'Haze'), false, 'On is slightly slower') +
    row('Contact shadows', 'Soft shading in corners and where objects meet the floor.', toggle('data-toggle="cornerShade"', g.cornerShade, 'Contact shadows'), false, 'On is slightly slower') +
    row('Dynamic resolution', 'Temporarily lowers render scale whenever frame rate dips below 60 FPS.', toggle('data-toggle="relief"', g.relief, 'Dynamic resolution'), false, 'Only when needed') +
    row('FPS counter', 'Shown in the top-right corner. You can also toggle it with F3.', toggle('data-toggle="showFps"', view.showFps, 'FPS counter'), false, 'No effect on speed')
  );
}

function gameplay(snap: HudSnapshot): string {
  const g = snap.settings.gameplay;
  const aimNote = {
    world: 'Shots converge on walls and floors so passing aliens never yank your aim.',
    clamped: 'Shots converge on aliens too, ignoring ones right next to you.',
    dynamic: 'Shots converge on whatever sits under the crosshair, aliens first.',
  }[g.aimConvergence];
  const weapons = snap.unlockedWeapons?.length ?? 0;
  const towers = snap.unlockedTowers?.length ?? 0;
  const cheat = (act: string, done: boolean, label: string): string =>
    `<button type="button" class="mbtn" data-act="${act}"${done ? ' disabled' : ''}>${done ? 'Unlocked' : label}</button>`;
  return (
    row('Aim convergence', aimNote, pick('aim-mode', [['world', 'Surfaces'], ['clamped', 'Careful'], ['dynamic', 'Nearest']], g.aimConvergence)) +
    row('Camera height', 'Vertical pivot height above the deck.', slider('cameraHeight', 80, 320, 5, g.cameraHeight * 100, `${g.cameraHeight.toFixed(2)} m`)) +
    row('Camera lift', 'Extra vertical offset above the pivot.', slider('cameraLift', -80, 220, 5, g.cameraLift * 100, signed(g.cameraLift))) +
    row('Camera distance', 'How far behind you the camera sits.', slider('cameraDistance', 300, 1200, 10, g.cameraDistance * 100, `${g.cameraDistance.toFixed(1)} m`)) +
    row('Shoulder offset', 'Left, centered, or right shoulder view.', slider('cameraShoulder', -200, 250, 5, g.cameraShoulder * 100, signed(g.cameraShoulder))) +
    row('Screen shake', 'Intensity of camera shake from explosions, gunfire, and heavy impacts.', slider('shake', 0, 150, 5, g.shake * 100, pct(g.shake))) +
    row('Default pitch', 'Starting camera angle when entering a sector.', slider('cameraDefaultPitch', -10, 25, 1, g.cameraDefaultPitch, `${Math.round(g.cameraDefaultPitch)}°`)) +
    row('Controls checklist', 'Shows a beginner controls checklist on screen. Turning it on resets the list.', toggle('data-act="toggle-guide"', snap.guideOn, 'Controls checklist')) +
    `<p class="st-fixed"><button type="button" class="mbtn" data-act="gameplay-reset-camera">Reset camera</button></p>
    <h3>Showcase cheats</h3>` +
    row('Unlock all sectors', 'Deploy directly to any sector on the deck plan.', toggle('data-act="toggle-showcase-sectors"', Boolean(snap.showcaseAllSectorsUnlocked), 'Unlock all sectors')) +
    row('Weapons', `${weapons} of ${WEAPONS.length} unlocked.`, cheat('gameplay-unlock-weapons', weapons >= WEAPONS.length, 'Unlock weapons')) +
    row('Traps', `${towers} of ${TOWERS.length} unlocked.`, cheat('gameplay-unlock-towers', towers >= TOWERS.length, 'Unlock traps')) +
    row('Upgrades', `${snap.totalUpgradeRanks} of ${snap.maxUpgradeRanks} ranks installed. Also grants up to 3,000 scrap.`, cheat('unlock-all', Boolean(snap.allUpgradesUnlocked), 'Unlock upgrades'))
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
