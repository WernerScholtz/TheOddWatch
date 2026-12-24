import type { Model } from '../stage/model';
import type { Spot, Stage } from '../stage/stage';
import * as clinic from '../walls/clinic';
import * as greenhouse from '../walls/greenhouse';
import * as officer from '../walls/officer';
import * as street from '../walls/street';
import * as cabins from '../walls/streetCabins';
import { samples as basics } from './basics';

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
  'walls-street': { samples: street.samples, walls: street.streetWalls },
  'walls-cabins': { samples: cabins.samples, walls: cabins.cabinWalls },
  'walls-officer': { samples: officer.samples, walls: officer.officerWalls },
  'walls-clinic': { samples: clinic.samples, walls: clinic.clinicWalls },
  'walls-greenhouse': { samples: greenhouse.samples, walls: greenhouse.greenhouseWalls },
};
