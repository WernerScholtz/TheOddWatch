import type { SectorMood } from '../../graphics/sectorMoods';
import type { ShipPart } from '../sectorArchitecture';
import type { Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';

/** What a map looks like: its walls, its rooms, its furniture and whatever happened there */
export interface Dressing {
  /** Rooms behind the walls, to look into. Fill them in `dress` with `stage.room(id, ...)`. */
  rooms?: RoomWish[];
  /** Parts of the plain ship this map does without, usually because `dress` brings better ones */
  without?: ShipPart[];
  /** Light, haze and colour grade where they differ from the sector's */
  mood?: Partial<SectorMood>;
  /** 0 = somebody still dusts, 1 = nobody has for two hundred years. Default 0.6. */
  dust?: number;
  dress: (stage: Stage) => void;
}
