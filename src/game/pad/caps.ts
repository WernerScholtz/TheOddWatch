import { type KeyBindAction, type KeyBindings, formatKeyCode } from '../settings';
import type { PadBrand, PadButton } from './device';

/**
 * What is printed on the thing in the player's hands. Every prompt in the game asks here, so that it names the button
 * of the controller while that is in use, and the key again as soon as the keyboard or the mouse is touched.
 */
let brand: PadBrand | null = null;

export const padInHand = (): PadBrand | null => brand;

/** Returns true when the hands changed */
export function takeInHand(next: PadBrand | null): boolean {
  if (next === brand) return false;
  brand = next;
  const { body } = document;
  body.classList.toggle('pad-in-hand', next !== null);
  // For the little labels that the style sheet writes itself
  for (const b of ['lb', 'rb'] as const) body.style.setProperty(`--cap-${b}`, `'${padCap(b)}'`);
  return true;
}

const CROSS: Partial<Record<PadButton, string>> = { up: '▲', down: '▼', left: '◀\uFE0E', right: '▶\uFE0E' };

const PRINTED: Record<PadBrand, Partial<Record<PadButton, string>>> = {
  xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'View', menu: 'Menu' },
  playstation: { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', view: 'Create', menu: 'Options' },
  nintendo: { a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', view: '−', menu: '+' },
};

export const padCap = (b: PadButton, of: PadBrand = brand ?? 'xbox'): string => CROSS[b] ?? PRINTED[of][b] ?? b.toUpperCase();

/** Which button does what a key does */
const DOES: Partial<Record<KeyBindAction, PadButton>> = {
  jump: 'a',
  dash: 'b',
  interact: 'x',
  upgrade: 'y',
  grenade: 'lt',
  rotate: 'rb',
  salvage: 'down',
  upgradeTree: 'up',
  sendWave: 'up',
  tacticalCam: 'view',
};

/** Seconds the button that starts a wave has to be held, so that nobody starts one by accident */
export const HOLD_TO_START = 0.45;

export function actionCap(kb: KeyBindings, action: KeyBindAction): string {
  const b = brand && DOES[action];
  if (!b) return formatKeyCode(kb[action]);
  return action === 'sendWave' ? `Hold ${padCap(b)}` : padCap(b);
}

/** The button that fires, places and sells */
export const mainCap = (): string => (brand ? padCap('rt') : 'Click');

/** The button that puts away what is in the hand */
export const awayCap = (): string => (brand ? padCap('b') : 'Esc');
