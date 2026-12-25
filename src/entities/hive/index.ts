import type { AlienSpeciesId, RootedId } from '../../types';
import type { TextureLibrary } from '../../graphics/textures';
import type { AlienVisualRig } from '../aliens';
import { createAuntie } from './auntie';
import { createBroodNest } from './broodNest';
import { createFirstMother } from './firstMother';
import { createHeronArm } from './heron';
import { createLash } from './lash';
import type { RootedMaker, RootedRig } from './rooted';
import { createSporeStalk } from './sporeStalk';

/** The bodies of everything that has grown where it stands */
const MAKERS: Record<RootedId, RootedMaker> = {
  brood: createBroodNest,
  stalk: createSporeStalk,
  lash: createLash,
  auntie: createAuntie,
  mother: createFirstMother,
  heron: createHeronArm,
};

export const isRooted = (species: AlienSpeciesId): species is RootedId => species in MAKERS;

export const createRooted = (species: RootedId, tex: TextureLibrary): RootedRig => MAKERS[species](tex);

/** The same body, for whoever moves it */
export const rootedRig = (rig: AlienVisualRig): RootedRig => rig as RootedRig;
