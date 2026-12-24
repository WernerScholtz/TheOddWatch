import type { Samples } from './library';
import { labSamples } from './medicalLab';
import { samples as ward } from './medicalWard';

/** The hospital and the laboratory, gathered from their files by theme. Dress a map from here. */
export * from './medicalWard';
export * from './medicalLab';

export const samples = (): Samples => ({ ...ward(), ...labSamples() });
