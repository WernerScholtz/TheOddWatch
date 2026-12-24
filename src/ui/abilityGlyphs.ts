import type { AbilityId, DashKind } from '../game/characters/roster';

/** Filled pictograms, 24 x 24, for what `Q`, `Shift` and a second jump do */
const PATHS: Record<AbilityId | DashKind | 'jump', string> = {
  grenade: 'M10 3h5l3 3-1.400 1.400L15 6v1.300a7.200 7.200 0 1 1-5 0z',
  // Two forks into the deck, and the deck gives
  slam: 'M7 1h3v13h4V1h3v13h2.500v2.600H4.500V14H7zM1 20l4.500-1.800L8 21l4-3 4 3 2.500-2.800L23 20v2.500H1z',
  // A small dog with a key in its back
  scrapling: 'M3 8.500 5 5l2.500 1.800H9V10h6.500V6.500h-2a2 2 0 1 1 1.200-2h2.600a2 2 0 1 1 0 2V10H20l2-2v5.500h-1.500V20H17v-4H10v4H6.500v-7H3z',
  // Head, shaft and line
  harpoon: 'M22 2l-2.200 8.600-1.900-1.900L8.200 18.400a3.700 3.700 0 1 1-2.600-2.600L15.300 6.100l-1.900-1.900zM4.700 17.600a1.700 1.700 0 1 0 .1 3.400 1.700 1.700 0 0 0-.1-3.400',
  dash: 'm13 4 8 8-8 8v-5H9V9h4zM3 9h4v6H3z',
  // The forks go first
  ram: 'M1 9h2.500v6H1zM5 9h2.500v6H5zM9 6h5.500l2 2.700H23v2.200h-6v2.200h6v2.200h-6.500L14.500 18H9z',
  step: 'm4 4 8 8-8 8H1l5.500-8L1 4zm10 0 8 8-8 8h-3l5.500-8L11 4z',
  jump: 'm12 2 7 7h-4.500v4h-5V9H5zM5 16l7-3 7 3-7 6z',
};

export const abilityGlyph = (id: AbilityId | DashKind | 'jump'): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[id]}"/></svg>`;
