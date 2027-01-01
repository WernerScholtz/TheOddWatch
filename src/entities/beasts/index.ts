import type { TextureLibrary } from '../../graphics/textures';
import type { AlienSpeciesId } from '../../types';
import type { AlienVisualRig } from '../aliens';
import { Beast } from './beast';
import type { Kind } from './kind';
import { makeJuggernaut } from './juggernaut';
import { makeMatriarch } from './matriarch';
import { makeMoth } from './moth';
import { makeSkitter } from './skitter';
import { makeSpitter } from './spitter';
import { makeSquid } from './squid';

export { Beast, setBeastEye } from './beast';

const MAKERS: Partial<Record<AlienSpeciesId, (tex: TextureLibrary) => Kind>> = {
  drone: makeSkitter,
  stalker: makeMoth,
  squid: makeSquid,
  spitter: makeSpitter,
  juggernaut: makeJuggernaut,
  matriarch: makeMatriarch,
};

const kinds = new Map<AlienSpeciesId, Kind>();

export const isBeast = (species: AlienSpeciesId): boolean => species in MAKERS;

/** A new one of a species. The first of its kind takes a while: all its skin and hair is made then. */
export function raiseBeast(species: AlienSpeciesId, tex: TextureLibrary): AlienVisualRig {
  let kind = kinds.get(species);
  if (!kind) kinds.set(species, (kind = MAKERS[species]!(tex)));
  return new Beast(kind).rig;
}
