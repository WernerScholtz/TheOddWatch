import type { FloorWindowLook } from '../floorWindow';
import type { SectorDef } from '../../game/sectors';
import type { SurfaceLook } from '../../graphics/surfaces';
import type { TextureLibrary } from '../../graphics/textures';
import type { SectorMood } from '../../graphics/sectorMoods';
import type { LakeLook } from '../lake';
import type { ShipPart } from '../sectorArchitecture';
import type { SpaceExteriorSystem } from '../spaceExterior';
import type { Stage } from '../stage/stage';
import type { RoomWish } from '../stage/wallRuns';

/** Retaining walls below terraces and the fronts of steps */
export interface EdgeLook {
  face: SurfaceLook;
  /** Coping stone along the top */
  cap: number;
  /** Strip along the edge of every step and terrace: brass, painted wood, iron */
  nosing: number;
  /** Light the strip gives by itself, 0 = none. A little helps to read stairs in a dark hall. */
  glow?: number;
}

/** Water, lava or nothing at all below the edge, where it should not look like the sector's own */
export interface PitLook {
  /** Colours of the water: far down, where it catches the light, and what it throws on the walls */
  water?: { deep: number; bright: number; glow: number; flow: number };
  /** The same for goo */
  goo?: { deep: number; bright: number; glow: number; flow: number };
  /** An abyss that is a window in the bottom of the ship */
  window?: FloorWindowLook;
  /** The exterior draws the water, inside the map as well as outside, and the banks that run down into it */
  sea?: boolean;
  /** One dark lake under everything instead, which can rise; see `lake.ts` */
  lake?: LakeLook;
  /** False for banks one can see are banks. Pits still stop everybody who should be stopped. */
  rails?: boolean;
}

/** What a map looks like: its walls, its rooms, its furniture and whatever happened there */
export interface Dressing {
  /** Rooms behind the walls, to look into. Fill them in `dress` with `stage.room(id, ...)`. */
  rooms?: RoomWish[];
  /** Parts of the plain ship this map does without, usually because `dress` brings better ones */
  without?: ShipPart[];
  /** Floor coverings by deck zone (the first argument of `LayoutBuilder.floor`); `bridge` also covers ramps and stairs */
  decks?: Partial<Record<'hive' | 'cryo' | 'smelter' | 'plaza' | 'sanctum' | 'bridge', SurfaceLook>>;
  /** The bare wall behind all wall modules, and the underside of tunnel roofs and ceilings */
  wall?: SurfaceLook;
  ceiling?: SurfaceLook;
  /** Terrace walls and steps; without it they are the ship's dark steel with light strips */
  edges?: EdgeLook;
  pits?: PitLook;
  /** Light, haze and colour grade where they differ from the sector's */
  mood?: Partial<SectorMood>;
  /** What is beyond the walls, instead of space: a sky, a sea */
  exterior?: (tex: TextureLibrary, map: SectorDef) => SpaceExteriorSystem;
  /** Colour of the paper lanterns (linear light), on a map where they are lit in the course of it. The emergency beacons go without. */
  lanterns?: number;
  /** 0 = somebody still dusts, 1 = nobody has for two hundred years. Default 0.6. */
  dust?: number;
  /**
   * Puts it all there. Written as steps (`*dress`) it rests after every scene, so that the map can be built behind the
   * deck plan (`buildAhead.ts`). Write `yield` before each of them: the large ones, such as the walls, come in steps of
   * their own and are only begun by it.
   */
  dress: (stage: Stage) => void | Generator<unknown, void>;
}
