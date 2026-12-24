import type { CharacterId } from '../../game/characters/roster';
import type { PatchGround } from '../patchGait';
import { createPlayerRig, type PlayerVisualRig } from '../player';
import { createOona } from './oona';

/** The body of whoever is on shift */
export function createCharacterRig(who: CharacterId, ground: () => PatchGround | null): PlayerVisualRig {
  switch (who) {
    case 'oona':
      return createOona(ground);
    default:
      return createPlayerRig(ground);
  }
}
