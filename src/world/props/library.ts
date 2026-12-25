import { samples as life } from './creatures';
import { samples as loft } from './loft';
import { samples as loose } from './looseKinds';
import type { Model } from '../stage/model';
import type { Spot, Stage } from '../stage/stage';
import type { Steps } from '../steps';
import { openSamples } from '../dressing/openSamples';
import * as berths from '../walls/berths';
import * as burrow from '../walls/burrow';
import * as ceilings from '../walls/ceilings';
import * as clinic from '../walls/clinic';
import * as metro from '../walls/metro';
import * as freightWalls from '../walls/freight';
import * as greenhouse from '../walls/greenhouse';
import * as officer from '../walls/officer';
import * as streetWalls from '../walls/street';
import * as cabins from '../walls/streetCabins';
import { samples as basics } from './basics';
import { samples as command } from './command';
import { samples as plaza } from './plaza';
import { samples as rink } from './rink';
import { samples as shops } from './shops';
import * as coil from './coil';
import * as farm from './farm';
import * as hospital from './hospital';
import { samples as sleepers } from './cryo';
import { samples as damage } from './damage';
import { samples as freight } from './freight';
import { samples as garden } from './garden';
import { samples as hive } from './hive';
import { samples as hiveNests } from './hiveNests';
import { samples as home } from './home';
import { samples as markings } from './markings';
import { samples as medical } from './medical';
import { samples as office } from './office';
import { samples as patch } from './patch';
import { samples as people } from './people';
import { samples as plants } from './plants';
import { samples as posters } from './posters';
import { samples as quarters } from './quarters';
import { samples as scraps } from './scrapAnimals';
import { samples as speakers } from './speaker';
import { samples as street } from './street';
import { samples as vault } from './vault';
import { samples as memorial } from './memorial';
import { samples as egg } from './egg';
import { samples as foundry } from './foundry';
import { samples as castings } from './castings';
import { samples as loads } from './loads';
import { samples as lostStreet } from './lostStreet';
import { samples as showdeck } from './showdeck';
import { samples as harbour } from './harbour';
import { samples as longVoyage } from './longVoyage';
import { samples as embarkation } from './embarkation';
import { samples as dreams } from './dreams';
import { samples as breakfastLine } from './breakfastLine';
import { samples as parade } from './parade';
import { samples as winter } from './winter';
import { samples as littleOnes } from './littleOnes';
import { samples as swallowed } from './swallowed';
import { samples as tender } from './tender';
import { samples as underKeel } from './underKeel';
import { samples as well } from './well';
import { samples as band } from './band';
import { samples as guest } from './guest';
import { samples as shore } from './shore';
import { samples as nursery } from './nursery';
import { samples as boarding } from './boarding';
import { samples as inlays } from './inlays';
import { samples as mending } from './mending';
import { samples as hillWorks } from './hillWorks';
import { samples as hillTown } from './hillTown';
import { samples as hillLife } from './hillLife';

/** What a prop file shows on the workbench: single props by name, or a small scene. `width` in metres for scenes. */
export type Samples = Record<string, Model | { width: number; build: (s: Spot) => void }>;

export interface Library {
  samples?: () => Samples;
  /** Dresses the walls of the bench hall */
  walls?: (stage: Stage) => void | Steps;
  /** Metres in a row on the bench: less for small things, so that the camera comes closer */
  row?: number;
}

/** Everything the workbench can show, by the name in the address. Add your file here. */
export const LIBRARIES: Record<string, Library> = {
  basics: { samples: basics },
  command: { samples: command },
  damage: { samples: damage },
  hive: { samples: () => ({ ...hiveNests(), ...hive() }) },
  home: { samples: home },
  guest: { samples: guest },
  shore: { samples: shore },
  nursery: { samples: nursery },
  medical: { samples: medical },
  office: { samples: office },
  patch: { samples: patch },
  people: { samples: people },
  quarters: { samples: quarters },
  scraps: { samples: scraps },
  plaza: { samples: plaza },
  rink: { samples: rink },
  shops: { samples: shops },
  sleepers: { samples: sleepers },
  speaker: { samples: speakers },
  vault: { samples: vault },
  garden: { samples: garden },
  plants: { samples: plants },
  freight: { samples: freight },
  street: { samples: street },
  posters: { samples: posters },
  'walls-street': { samples: streetWalls.samples, walls: streetWalls.streetWalls },
  'walls-cabins': { samples: cabins.samples, walls: cabins.cabinWalls },
  'walls-officer': { samples: officer.samples, walls: officer.officerWalls },
  'walls-metro': { samples: metro.samples, walls: metro.metroWalls },
  'walls-clinic': { samples: clinic.samples, walls: clinic.clinicWalls },
  'walls-freight': { samples: freightWalls.samples, walls: freightWalls.walls },
  'walls-greenhouse': { samples: greenhouse.samples, walls: greenhouse.greenhouseWalls },
  ceilings: { samples: ceilings.samples, walls: ceilings.walls },
  coil: { samples: coil.samples },
  farm: { samples: farm.samples },
  hospital: { samples: hospital.samples },
  memorial: { samples: memorial },
  egg: { samples: egg },
  foundry: { samples: foundry },
  loads: { samples: loads },
  loose: { samples: loose, row: 1.7 },
  life: { samples: life, row: 1.7 },
  loft: { samples: loft },
  showdeck: { samples: showdeck },
  harbour: { samples: harbour },
  'long-voyage': { samples: longVoyage },
  embarkation: { samples: embarkation },
  dreams: { samples: dreams },
  parade: { samples: parade },
  'breakfast-line': { samples: breakfastLine },
  winter: { samples: winter },
  'little-ones': { samples: littleOnes },
  swallowed: { samples: swallowed },
  tender: { samples: tender },
  'under-keel': { samples: underKeel },
  'lost-street': { samples: lostStreet },
  well: { samples: well },
  band: { samples: band },
  boarding: { samples: boarding },
  inlays: { samples: inlays },
  mending: { samples: mending },
  castings: { samples: castings },
  'hill-works': { samples: hillWorks },
  'hill-town': { samples: hillTown },
  'hill-life': { samples: hillLife },
  'walls-berths': { samples: berths.samples },
  'walls-burrow': { samples: burrow.samples, walls: burrow.walls },
  markings: { samples: markings },
  'floor-1': { samples: () => openSamples(0) },
  'floor-2': { samples: () => openSamples(1) },
  'floor-3': { samples: () => openSamples(2) },
};
