import type { SectorDef } from '../sectors';
import { guest } from './guest';
import { shore } from './shore';

/** Chapter two, in the order it is told. Each needs the one before it; the first needs the atrium. */
export const MISSIONS: SectorDef[] = [guest, shore];

/** Whether a sector is a landing of chapter two rather than a part of the ship. */
export const isMission = (id: string): boolean => MISSIONS.some((m) => m.id === id);
