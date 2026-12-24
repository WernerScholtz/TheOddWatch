import type { Model } from '../stage/model';
import type { Spot, Stage } from '../stage/stage';
import { samples as basics } from './basics';
import { samples as damage } from './damage';
import { samples as hive } from './hive';
import { samples as hiveNests } from './hiveNests';
import { samples as patch } from './patch';
import { samples as vault } from './vault';

/** What a prop file shows on the workbench: single props by name, or a small scene. `width` in metres for scenes. */
export type Samples = Record<string, Model | { width: number; build: (s: Spot) => void }>;

export interface Library {
  samples?: () => Samples;
  /** Dresses the walls of the bench hall */
  walls?: (stage: Stage) => void;
}

/** Everything the workbench can show, by the name in the address. Add your file here. */
export const LIBRARIES: Record<string, Library> = {
  basics: { samples: basics },
  damage: { samples: damage },
  hive: { samples: () => ({ ...hiveNests(), ...hive() }) },
  patch: { samples: patch },
  vault: { samples: vault },
};
