import { createBroodNest } from './broodNest';
import type { RootedMaker } from './rooted';

/** Stands in until she has a body of her own */
export const createFirstMother: RootedMaker = (tex) => {
  const rig = createBroodNest(tex);
  rig.root.scale.setScalar(2.4);
  return { ...rig, species: 'mother' };
};
