import type { DifficultyId } from '../types';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  blurb: string;
  hp: number;
  coreDamage: number;
  playerDamage: number;
  scrap: number;
  prep: number;
  /** Extra aliens per wave */
  count: number;
  color: string;
}

/** What the ship has for its crew in the bank when a watch begins */
export const FIRST_SCRAP = 1300;
/**
 * Share of everything that is paid aboard: for a kill, a streak, a wave, a sector held and a sector begun. One number to
 * turn if there is too much or too little scrap. The landings of chapter two have accounts of their own.
 */
export const PAY = 0.65;

export const DIFFICULTIES: DifficultyDef[] = [
  { id: 'cadet', name: 'Cadet', blurb: 'More scrap, softer aliens. For the story and the scenery.', hp: 0.72, coreDamage: 0.7, playerDamage: 0.6, scrap: 1.25, prep: 1.4, count: 0.85, color: '#7dffb3' },
  { id: 'custodian', name: 'Custodian', blurb: 'How Solaris remembers it. Build smart or lose the deck.', hp: 1, coreDamage: 1, playerDamage: 1, scrap: 1, prep: 1, count: 1, color: '#ffb84d' },
  { id: 'nightmare', name: 'Nightmare', blurb: 'Bigger swarms, thicker chitin, short breaks. Nobody can hear you mop.', hp: 1.45, coreDamage: 1.5, playerDamage: 1.5, scrap: 0.9, prep: 0.7, count: 1.35, color: '#ff4c5e' },
];

export const DIFFICULTY_MAP = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d])) as Record<DifficultyId, DifficultyDef>;
