# World: terrain, furniture and what is drawn

## Terrain

- **Sector terrain is the single source of truth.** `src/game/sectorPlans.ts` paints each floor plan from curved shapes (`src/world/terrainShapes.ts`) in tile coordinates; later layers cover earlier ones. `getSectorTerrain(sector)` (`src/world/terrain.ts`) turns that into a height field used by rendering, pathfinding, collisions, aiming, camera and minimap.
- Walkers climb steps up to `MAX_STEP_UP`; anything higher needs stairs or a ramp. Floor towers need level deck.
- **Breaches are solid** (`src/world/breachRelief.ts`): a height relief sampled from the drawn meshes stops Patch, the camera and building. In `hiveBreach.ts`, add anything that should block with `solid(...)` and anything he may step over with `add(...)`. Aliens ignore it. The sealed state and its bursting live in `breachSeal.ts`; `refreshGates` in the engine keeps them in step with the wave.
- Walls, stairs, rails and tunnel roofs come from `sectorArchitecture.ts`, set dressing from `sectorDecor.ts`, ceiling-trap beams from `gantries.ts`, and the blueprint in the minimap and staging dossier from `src/ui/sectorPlanArt.ts`.
- Salvage drone doorways (`src/world/droneBays.ts`) are cut into the walls while `sectorArchitecture.ts` builds them. `fitDroneBay` measures the wall and refuses spots that are too curved, low, thin or cramped, so anything new that hangs on tall walls must check `bayOverlaps` (or `trapHitsBay` for wall traps), and anything big that reaches a wall belongs in `bayKeepOut` in `sectorDungeon.ts`. `__XENOCRYPT.droneBays()` lists them and `setDroneBaysOpenDebug(true)` opens them.
- **Salvage drones never pass through anything.** `FlightSpace` (`src/world/flightSpace.ts`) scans the meshes of the active sector and its towers into a collision grid, a few milliseconds per frame, and plans the drones' routes through it. Whatever is drawn is solid to them without further work, but something that moves or turns in place must be added as a ball or post in `chartFlightSpace` (engine). Living aliens and Patch are passed in as `movers`.

## Furniture

- **A map without furniture is not finished.** `src/world/dressing/<map>.ts` says what a map looks like: walls, rooms behind the walls, ceiling, floor coverings, edges, pits, light, and every scene in it. Read [planning/map_revamp/dressing_guide.md](../../planning/map_revamp/dressing_guide.md) for how, and [planning/map_revamp/world_bible.md](../../planning/map_revamp/world_bible.md) for who lived here and what happened, before adding or moving anything.
  - Props are functions made with `prop(...)` in `src/world/props/`, built only from the material shelf `M` (`src/world/stage/matter.ts`), placed through `Stage` (`src/world/stage/stage.ts`) and merged into chunks. Do not make a three.js material, light or mesh for a prop. Things that move are actors, and there should be few.
  - `?bench=<library>` with `deployToMap('bench')` shows one prop library; `tools/dressing/sheet_of_shots.sh` takes a contact sheet of a map.
  - Wall styles live in `src/world/walls/` (`freight`, `clinic`, `metro`, `street`, `officer`, `greenhouse`, `burrow`, `company`, `torn`, ...; `panorama` hangs a landscape of sawn hills in front of one, with a model railway), ceilings in the `ceilings*.ts` files next to them. `without` in a dressing switches off parts of the plain ship.
  - The middle of the floor is furnished last and by rule: `openFloor.ts` places the scenes that `openFloors.ts` lists for the map (built in `openScenes.ts`) wherever there is most room, always with 4.6 m free all round. Do not place islands by hand unless they belong to one spot. `r` of a scene must cover everything solid in it.
  - The floor before the start is the first thing a player sees of a map and has to stay free: `firstSteps.ts` lays one large flat thing there (crest, mosaic, compass, chess board; `src/world/props/inlays.ts`, `--bench inlays`), a little to the right, because the camera hangs over that shoulder. A new map needs one too.
  - Pictures and lettering are prints in a shared atlas: `print(key, ...)`, and a family of them through `printsBy`, or every call adds a copy until the atlas is full.
  - Furniture with `m.solid(...)` blocks Patch, shots, building and drones. Keep it off the routes, away from mounts, gates and drone bays.
  - The load over a `cargo_drop` prop is a real thing per sector (`loadOf` in `src/world/props/loads.ts`).
- Whatever is cached per map (models in `stage/model.ts`, textures in `graphics/surfaces.ts`) is dropped when the next map is built (`clearShelves`, `nextMapSurfaces`). A new cache of that kind needs the same.

## What shots and the camera meet

- **What a shot hits** (`src/world/drawnSurfaces.ts`): collisions use boxes and wall planes, but a shot is shown where it meets the triangles that are drawn, and learns what they are made of from the vertices of the stage (`Stuff`: metal, wood, glass, leaf, flesh, ...). `src/entities/surfaceHits.ts` leaves the hole and throws bits in the colour of the thing, `src/audio/hitSounds.ts` is what it sounds like. A shot goes through the empty corner of a `m.solid` box, so a box may be generous. New props need nothing for it: choose the right material from `M`. In the engine use `seen(hit, dir)` for anything that leaves a mark.
- **The camera sees what is drawn** (`seenBoom` in the engine, `DrawnSurfaces.clear`): boxes keep it out of walls and furniture, and five lines of sight against the drawn triangles keep it in front of what has no box or a smaller one (a tarpaulin, an awning, a tree crown). Leaves, glass and anything thinner than a pole do not count. `tools/play/camera_check.js` puts Patch on hundreds of places of every map and lists what still hides him: about 1 in 150 is normal.

## Before a map is handed over

Everything here was found by the owner while playing, most of it on more than one map. Walk the whole map for it, not only the place you changed.

- **Everything hangs on something.** Lamps touch the ceiling, wall lights and notes touch a wall or a railing, and pillars, piers and gate posts reach the ground. Look from below and from the side.
- **Nothing sticks through a wall**, and two surfaces never lie in the same plane, or they flicker: move one or cut it away.
- **Nobody sees space, a void, the back of a breach or the inside of a wall** from where a player can stand. Breaches sit flush against the outer wall.
- **Railings stop everybody**, players and aliens. An edge or a pool without a railing stops no player: whoever walks off falls in.
- **What looks solid is solid, and what looks open is open**: bodies, shots and building alike. No invisible walls in front of a house, no walking or building inside a pillar.
- **Room for the largest**: the Matriarch's head and a drone with its load fit through every passage they use, and between a pool and a wall there is room to walk and to build. No rug or crate lies across a pool; only what floats belongs in it.
- **Wherever a trap looks as if it would fit, it can be placed.**
- **No black corners and no clutter**: where things crowd into each other, take some away.

## Building a map

- **The map that is chosen on the deck plan is built behind it**, a little in every picture (`src/world/buildAhead.ts`), so "Deploy" finds it ready. Building a map (`raiseSectorDungeon`) may therefore change nothing that the map which still stands could notice: whatever is bound to the scene, the light, the fog or the sound belongs in `raiseMap` in the engine, afterwards. What a map is built from, apart from its own files, belongs in `buildKey`.
- Building is written in steps (`src/world/steps.ts`): `yield` wherever it may rest. In a dressing (`*dress`) write `yield` before every scene; the large ones, such as `alongWalls` and most wall styles, are steps themselves and **do nothing without it**. `tools/play/deploy_times.js` times the click, `tools/play/ahead_check.js` tells whether a map built ahead is the same as one built at once.

## Things in the world

- **The lake** of Lantern hill (`src/world/lake.ts`, parts in `src/graphics/water/`): two sheets of real waves (`waves.ts`), ripples that run and come back from the banks round the camera (`ripples.ts`), a mirror made of the last picture (`mirror.ts`), and for what is not in that picture a panorama taken in slices while the game runs (`panorama.ts`). Anything that touches it calls `lake.stir(x, z, r, deep, foam)`, anything that floats asks `lake.heightAt(x, z, slope)`. A deck on arches must be named in `arches`, or the lake takes its side for a wall. The setting Water (`graphics.water`) switches `RIPPLES`, `MIRROR` and `PLAIN` in its shader: look at all three after a change.
- **The ship from outside** (`src/world/arkShip.ts`) is lofted from smooth curves with `HullBuilder` (`src/world/hullSurface.ts`): surfaces, bevelled plates and turned parts. Do not build it from stacked boxes. Plate seams and portholes are drawn in the hull shader.
- **The night sky** (`src/world/nightSky.ts`) is one Milky Way for every window, the floor windows and the films from outside. Its clouds are worked out once at start-up into a cube (`bakeNightSky`), its stars are 38000 round points at infinity. The band swings up and down on purpose, so that it crosses the windows on all four sides. A star must stay under the threshold of the bloom, which draws a square round anything that small. Never make stars from `floor(direction * n)`: that is what gives blocks. Keep window glass nearly black, or the lamps of the hall veil the sky.
- **Loose things** (`src/world/looseThings.ts`): tins, balls, cups, cones and a rubber duck that roll, float and can be kicked, shot and blown away, and three games (skittles, tins, a goal). Kinds are in `src/world/props/looseKinds.ts`, what lies where in `src/world/dressing/loose.ts`, by hand with `stage.loose(...)`. They are for fun only: they block nobody, and nothing in the game may depend on them. They sleep until touched; keep it that way.
- **Things full of air** (`src/world/balloons.ts`): an actor with `air: { up, balls }` nods on its rope when it is shot or something goes off near it (the parade over Corner of Main, `src/world/props/parade.ts`). It never stops a shot.
- **Things that run on rails** (the breakfast railway of the Crew quarters, `src/world/props/breakfastLine.ts`): a `RailPath` in metres, every wagon an actor on it, the hum `train` moves along with the engine, and `stage.keepOut` keeps the salvage drones out of its way. A new one needs only a path.
- **Small life** (`src/world/smallLife.ts`): pigeons, sparrows, mice, moths, and what lives with the hive. Birds feed on the deck while it is quiet, go up to a ledge when a wave starts or somebody runs at them, and come down when it is over. Whoever stands still for six seconds gets one on the head. Nobody can hurt them, and nothing in the game depends on them. Bodies in parts are in `src/world/props/creatures.ts` (`--bench life`), who lives on which map in `src/world/dressing/life.ts`. Ledges are found by themselves in the drones' collision grid, so new furniture needs nothing for it.
- **Snow** (`src/world/snow.ts`) falls where a dressing puts it (`stage.snows`), all the time, in one instanced draw.
- **Rain** (`src/world/rain.ts`) falls only where a dressing puts a shower (`stage.showers`), on and off, in one instanced draw.
