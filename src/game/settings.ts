export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra' | 'custom';
export type RenderResolution = 'performance' | 'balanced' | 'quality' | 'native' | 'supersampled';
export type ShadowQuality = 'off' | 'standard' | 'high';
/** simple: moves and mirrors the shore. standard: ripples run over it as well. high: mirrors whatever is in the picture */
export type WaterQuality = 'simple' | 'standard' | 'high';
export type AimConvergenceMode = 'dynamic' | 'world' | 'clamped';

export type KeyBindAction =
  | 'moveForward'
  | 'moveBack'
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'dash'
  | 'grenade'
  | 'interact'
  | 'upgrade'
  | 'salvage'
  | 'rotate'
  | 'tacticalCam'
  | 'sendWave'
  | 'upgradeTree'
  | 'lockAim'
  | 'photo';

export type KeyBindings = Record<KeyBindAction, string>;

export interface SoundSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  gameplayVolume: number; // 0..1 (environment & gameplay SFX)
  voiceVolume: number; // 0..1
}

export interface MouseSettings {
  sensitivity: number; // 0.25..2.5
  invertY: boolean;
  pointerLockOnClick: boolean;
  scrollWeaponSwap: boolean;
}

export interface ControllerSettings {
  /** How fast the right stick turns, 0.3..2.5 */
  speed: number;
  invertY: boolean;
  /** The crosshair slows down over an alien and leans along with it */
  steady: boolean;
  rumble: boolean;
}

export interface GraphicsSettings {
  preset: GraphicsPreset;
  resolution: RenderResolution;
  shadows: ShadowQuality;
  water: WaterQuality;
  bloom: boolean;
  bloomStrength: number; // 0..0.8
  exposure: number; // 0.8..1.7
  fov: number; // 50..85
  fog: boolean;
  /** Ambient occlusion */
  cornerShade: boolean;
  /** Draws the hall a little smaller while the graphics card cannot do sixty pictures a second */
  relief: boolean;
  showFps: boolean;
}

export interface GameplaySettings {
  aimConvergence: AimConvergenceMode;
  cameraHeight: number; // 0.8..3.2 m (vertical pivot height above floor)
  cameraLift: number; // -0.8..2.2 m (extra vertical offset relative to pivot)
  cameraDistance: number; // 3.0..12.0 m (spring-arm boom distance behind character)
  cameraShoulder: number; // -2.0..2.5 m (lateral right+/left- shoulder offset)
  cameraDefaultPitch: number; // -10..25 deg (starting / neutral camera pitch angle)
  /** How much blasts and guns shake the picture, 0..1.5 */
  shake: number;
}

export interface GameSettings {
  sound: SoundSettings;
  mouse: MouseSettings;
  controller: ControllerSettings;
  keyboard: KeyBindings;
  graphics: GraphicsSettings;
  gameplay: GameplaySettings;
}

export interface KeyBindMeta {
  action: KeyBindAction;
  label: string;
  group: 'Movement' | 'Combat & Build' | 'Interface';
}

export const KEY_BIND_LIST: KeyBindMeta[] = [
  { action: 'moveForward', label: 'Move forward', group: 'Movement' },
  { action: 'moveBack', label: 'Move backward', group: 'Movement' },
  { action: 'moveLeft', label: 'Strafe left', group: 'Movement' },
  { action: 'moveRight', label: 'Strafe right', group: 'Movement' },
  { action: 'jump', label: 'Jump / double jump', group: 'Movement' },
  { action: 'dash', label: 'Thruster dash', group: 'Movement' },
  { action: 'grenade', label: 'Throw grenade (or right mouse)', group: 'Combat & Build' },
  { action: 'interact', label: 'Rearm sentry / use prop / read note', group: 'Combat & Build' },
  { action: 'upgrade', label: 'Upgrade defense', group: 'Combat & Build' },
  { action: 'salvage', label: 'Sell defense', group: 'Combat & Build' },
  { action: 'rotate', label: 'Rotate defense', group: 'Combat & Build' },
  { action: 'sendWave', label: 'Start next wave', group: 'Combat & Build' },
  { action: 'tacticalCam', label: 'Large map', group: 'Interface' },
  { action: 'upgradeTree', label: 'Upgrade tree', group: 'Interface' },
  { action: 'lockAim', label: 'Capture mouse', group: 'Interface' },
  { action: 'photo', label: 'Take a photo', group: 'Interface' },
];

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  moveForward: 'KeyW',
  moveBack: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  jump: 'Space',
  dash: 'ShiftLeft',
  grenade: 'KeyQ',
  interact: 'KeyF',
  upgrade: 'KeyE',
  salvage: 'KeyY',
  rotate: 'KeyR',
  tacticalCam: 'KeyM',
  sendWave: 'KeyG',
  upgradeTree: 'KeyU',
  lockAim: 'KeyL',
  photo: 'KeyP',
};

/** `scale` is the rendered width and height as a share of what the display can show */
export const RESOLUTION_STEPS: { id: RenderResolution; label: string; scale: number }[] = [
  { id: 'performance', label: 'Performance', scale: 0.5 },
  { id: 'balanced', label: 'Balanced', scale: 0.7 },
  { id: 'quality', label: 'Quality', scale: 0.85 },
  { id: 'native', label: 'Native', scale: 1 },
  { id: 'supersampled', label: 'Supersampled', scale: 1.5 },
];

/** More rendered pixels per CSS pixel than this costs far more than it shows */
const MAX_PIXEL_RATIO = 2;

/** Supersampling is only worth offering on displays with room left under the cap */
export function resolutionSteps(devicePixelRatio: number): typeof RESOLUTION_STEPS {
  return RESOLUTION_STEPS.filter((s) => s.id !== 'supersampled' || devicePixelRatio < 1.5);
}

export function renderPixelRatio(resolution: RenderResolution, devicePixelRatio: number): number {
  const native = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);
  const scale = RESOLUTION_STEPS.find((s) => s.id === resolution)?.scale ?? 1;
  return Math.min(native * scale, MAX_PIXEL_RATIO);
}

/** On a dense (Retina) display, half of native already matches a standard display's pixel count */
const DENSE_DISPLAY = window.devicePixelRatio >= 1.5;
const EVERYDAY_RESOLUTION: RenderResolution = DENSE_DISPLAY ? 'performance' : 'native';
const HIGH_RESOLUTION: RenderResolution = DENSE_DISPLAY ? 'balanced' : 'native';

export const GRAPHICS_PRESETS: Record<
  Exclude<GraphicsPreset, 'custom'>,
  Omit<GraphicsSettings, 'preset' | 'showFps' | 'fov' | 'exposure' | 'relief'>
> = {
  low: {
    resolution: DENSE_DISPLAY ? 'performance' : 'balanced',
    shadows: 'off',
    water: 'simple',
    bloom: false,
    bloomStrength: 0,
    fog: false,
    cornerShade: false,
  },
  medium: {
    resolution: EVERYDAY_RESOLUTION,
    shadows: 'standard',
    water: 'standard',
    bloom: true,
    bloomStrength: 0.16,
    fog: true,
    cornerShade: true,
  },
  high: {
    resolution: HIGH_RESOLUTION,
    shadows: 'high',
    water: 'high',
    bloom: true,
    bloomStrength: 0.22,
    fog: true,
    cornerShade: true,
  },
  ultra: {
    resolution: 'native',
    shadows: 'high',
    water: 'high',
    bloom: true,
    bloomStrength: 0.3,
    fog: true,
    cornerShade: true,
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  sound: {
    masterVolume: 0.75,
    musicVolume: 0.6,
    gameplayVolume: 0.85,
    voiceVolume: 0.9,
  },
  mouse: {
    sensitivity: 1.0,
    invertY: false,
    pointerLockOnClick: true,
    scrollWeaponSwap: true,
  },
  controller: { speed: 1, invertY: false, steady: true, rumble: true },
  keyboard: { ...DEFAULT_KEY_BINDINGS },
  graphics: {
    preset: 'high',
    resolution: HIGH_RESOLUTION,
    shadows: 'high',
    water: 'high',
    bloom: true,
    bloomStrength: 0.22,
    exposure: 1.24,
    fov: 60,
    fog: true,
    cornerShade: true,
    relief: true,
    showFps: false,
  },
  gameplay: {
    aimConvergence: 'world',
    cameraHeight: 1.55,
    cameraLift: 0.2,
    cameraDistance: 6.8,
    cameraShoulder: 1.2,
    cameraDefaultPitch: 5,
    shake: 1,
  },
};

const STORAGE_KEY = 'oddwatch.settings.v1';
const FPS_LEGACY_KEY = 'oddwatch.showFps';
/** Bumped when a default key binding changes, so stored copies of the old default follow along */
const KEYMAP_REV = 2;

function clamp(v: number, min: number, max: number): number {
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
}

export function cloneSettings(s: GameSettings): GameSettings {
  return {
    sound: { ...s.sound },
    mouse: { ...s.mouse },
    controller: { ...s.controller },
    keyboard: { ...s.keyboard },
    graphics: { ...s.graphics },
    gameplay: { ...s.gameplay },
  };
}

export function loadSettings(): GameSettings {
  const base = cloneSettings(DEFAULT_SETTINGS);
  try {
    if (window.localStorage.getItem(FPS_LEGACY_KEY) === '1') {
      base.graphics.showFps = true;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<GameSettings> & { keymapRev?: number };

    if (parsed.sound) {
      if (typeof parsed.sound.masterVolume === 'number') {
        base.sound.masterVolume = clamp(parsed.sound.masterVolume, 0, 1);
      }
      if (typeof parsed.sound.musicVolume === 'number') {
        base.sound.musicVolume = clamp(parsed.sound.musicVolume, 0, 1);
      }
      if (typeof parsed.sound.gameplayVolume === 'number') {
        base.sound.gameplayVolume = clamp(parsed.sound.gameplayVolume, 0, 1);
      }
      if (typeof parsed.sound.voiceVolume === 'number') {
        base.sound.voiceVolume = clamp(parsed.sound.voiceVolume, 0, 1);
      }
    }

    if (parsed.mouse) {
      if (typeof parsed.mouse.sensitivity === 'number') {
        base.mouse.sensitivity = clamp(parsed.mouse.sensitivity, 0.25, 2.5);
      }
      if (typeof parsed.mouse.invertY === 'boolean') base.mouse.invertY = parsed.mouse.invertY;
      if (typeof parsed.mouse.pointerLockOnClick === 'boolean') {
        base.mouse.pointerLockOnClick = parsed.mouse.pointerLockOnClick;
      }
      if (typeof parsed.mouse.scrollWeaponSwap === 'boolean') {
        base.mouse.scrollWeaponSwap = parsed.mouse.scrollWeaponSwap;
      }
    }

    if (parsed.controller) {
      const c = parsed.controller;
      if (typeof c.speed === 'number') base.controller.speed = clamp(c.speed, 0.3, 2.5);
      for (const k of ['invertY', 'steady', 'rumble'] as const) if (typeof c[k] === 'boolean') base.controller[k] = c[k];
    }

    if (parsed.keyboard) {
      for (const meta of KEY_BIND_LIST) {
        const val = parsed.keyboard[meta.action];
        if (typeof val === 'string' && val.length > 0 && val !== 'Escape') {
          base.keyboard[meta.action] = val;
        }
      }
      // Rev 2 moved the large map from T to M
      if (!parsed.keymapRev && parsed.keyboard.tacticalCam === 'KeyT' && !Object.values(parsed.keyboard).includes('KeyM')) {
        base.keyboard.tacticalCam = 'KeyM';
      }
      // Q used to salvage; it throws grenades now
      if (!parsed.keyboard.grenade && parsed.keyboard.salvage === 'KeyQ') base.keyboard.salvage = 'KeyY';
    }

    if (parsed.graphics) {
      const g = parsed.graphics;
      if (g.preset === 'low' || g.preset === 'medium' || g.preset === 'high' || g.preset === 'ultra' || g.preset === 'custom') {
        base.graphics.preset = g.preset;
      }
      const step = RESOLUTION_STEPS.find((s) => s.id === g.resolution);
      if (step) base.graphics.resolution = step.id;
      if (g.shadows === 'off' || g.shadows === 'standard' || g.shadows === 'high') {
        base.graphics.shadows = g.shadows;
      }
      if (g.water === 'simple' || g.water === 'standard' || g.water === 'high') base.graphics.water = g.water;
      // Saved before there was a choice: as the chosen quality has it
      else if (base.graphics.preset !== 'custom') base.graphics.water = GRAPHICS_PRESETS[base.graphics.preset].water;
      if (typeof g.bloom === 'boolean') base.graphics.bloom = g.bloom;
      if (typeof g.bloomStrength === 'number') {
        base.graphics.bloomStrength = clamp(g.bloomStrength, 0, 0.8);
      }
      if (typeof g.exposure === 'number') {
        base.graphics.exposure = clamp(g.exposure, 0.8, 1.7);
      }
      if (typeof g.fov === 'number') {
        base.graphics.fov = clamp(g.fov, 50, 85);
      }
      if (typeof g.fog === 'boolean') base.graphics.fog = g.fog;
      if (typeof g.cornerShade === 'boolean') base.graphics.cornerShade = g.cornerShade;
      if (typeof g.relief === 'boolean') base.graphics.relief = g.relief;
      if (typeof g.showFps === 'boolean') base.graphics.showFps = g.showFps;
    }

    if (parsed.gameplay) {
      const mode = parsed.gameplay.aimConvergence;
      if (mode === 'dynamic' || mode === 'world' || mode === 'clamped') {
        base.gameplay.aimConvergence = mode;
      }
      if (typeof parsed.gameplay.cameraHeight === 'number') {
        base.gameplay.cameraHeight = clamp(parsed.gameplay.cameraHeight, 0.8, 3.2);
      }
      if (typeof parsed.gameplay.cameraLift === 'number') {
        base.gameplay.cameraLift = clamp(parsed.gameplay.cameraLift, -0.8, 2.2);
      }
      if (typeof parsed.gameplay.cameraDistance === 'number') {
        base.gameplay.cameraDistance = clamp(parsed.gameplay.cameraDistance, 3.0, 12.0);
      }
      if (typeof parsed.gameplay.cameraShoulder === 'number') {
        base.gameplay.cameraShoulder = clamp(parsed.gameplay.cameraShoulder, -2.0, 2.5);
      }
      if (typeof parsed.gameplay.cameraDefaultPitch === 'number') {
        base.gameplay.cameraDefaultPitch = clamp(parsed.gameplay.cameraDefaultPitch, -10, 25);
      }
      if (typeof parsed.gameplay.shake === 'number') base.gameplay.shake = clamp(parsed.gameplay.shake, 0, 1.5);
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return base;
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, keymapRev: KEYMAP_REV }));
    window.localStorage.setItem(FPS_LEGACY_KEY, settings.graphics.showFps ? '1' : '0');
  } catch {
    // Ignore storage write errors in restricted environments
  }
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  const map: Record<string, string> = {
    Space: 'SPACE',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Tab: 'TAB',
    Enter: 'ENTER',
    Backspace: 'BKSP',
    Backquote: '`',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    Backslash: '\\',
    Escape: 'ESC',
  };
  return map[code] ?? code.toUpperCase();
}
