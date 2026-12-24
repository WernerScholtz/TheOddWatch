import type { CharacterId } from '../../game/characters/roster';
import type { PatchGround } from '../patchGait';
import { createPlayerRig, type PlayerVisualRig } from '../player';
import { createHunter } from './hunter';
import { createMags } from './mags';
import { createOona } from './oona';

/** The body of whoever is on shift */
export function createCharacterRig(who: CharacterId, ground: () => PatchGround | null): PlayerVisualRig {
  switch (who) {
    case 'mags':
      return createMags(ground);
    case 'oona':
      return createOona(ground);
    case 'hunter':
      return createHunter(ground);
    default:
      return createPlayerRig(ground);
  }
}
