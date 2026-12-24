import type { SectorDef } from '../sectors';
import { guest } from './guest';

/** Chapter two, in the order it is told. Each needs the one before it; the first needs the atrium. */
export const MISSIONS: SectorDef[] = [guest];
