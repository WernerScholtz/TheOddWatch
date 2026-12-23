# The Odd Watch: Agent Context & Project Guide

## Vision & Requirements
- **Name**: **The Odd Watch**, first chapter **Clear the Decks**. "Xenocrypt" now names only the vault sector and the in-story company project; `XenocryptEngine` and `__XENOCRYPT` keep their old code names.
- **Long-term direction**: more playable characters (a human who wakes early, an alien hunter; free hobby project, no commercial release planned), each with their own abilities and upgrades, and later off-ship missions such as a moon with a more offensive style of play. A watch is a crew's shift on duty, and this crew is not the one on the roster.
- **Genre**: 3D 3rd-person dungeon tower defense game (inspired by *Orcs Must Die* meets *Alien* / cosmic bio-horror).
- **Current Milestone**: Build a **single breathtaking "showcase" level** first (`The Odd Watch: Showcase`), demonstrating the complete aesthetic, mechanics, enemy variety, weapons, barricades, towers, and full upgrade tree.
- **Player & Weapons**: 3rd-person M-08 maintenance robot "PATCH" with over-the-shoulder aiming, movement, dash, and progressively stronger weapons usable directly by the player (Pulse Pistol, Breach Shotgun, Plasma Rifle, Tri-Beam Laser, Cryo Frost Cannon, Singularity Nova Launcher). All weapons are switchable and inspectable in the showcase.
- **Enemies (Hyper-Realistic Aliens)**: Highly detailed procedural 3D alien species with wet chitin PBR/clearcoat materials, translucent cranial domes, sinewy anatomy, bioluminescence, articulated limbs, undulating squid tentacles, and smooth procedural animations. Escalating roster:
  1. **Skitter Drone**: fast arachnid parasite-style crawler
  2. **Xeno Stalker**: sleek elongated obsidian-domed hunter with inner jaw & bladed tail
  3. **Cephalid Mind-Squid**: hovering translucent ribbed squid horror with 6 sinuous tentacles
  4. **Bile Spitter**: bulbous acid-mortar alien with pulsing caustic sacs
  5. **Carapace Juggernaut**: heavily armored brute with siege horns & glowing weak-spot vents
  6. **Brood Matriarch**: apex boss combining crowned crest, egg-sac abdomen, scythe arms & tentacles
- **Dungeon Tower Defense (8 ship sectors)**: Cargo Airlock, Cryo Med-Bay, Magma Smelter, Hydroponics, Crew Commons, Command Bridge, Xenocrypt Vault and Starlight Atrium. Every sector has its own *Orcs Must Die*-style floor plan: curved halls and galleries, terraces joined by stairs and ramps, roofed tunnels, and lava/water/abyss crossed by decks. **No plain rectangular rooms.** No painted floor path lines or arrows: multi-field Dijkstra pathfinding splits aliens over the routes and reroutes them around barricades. If all paths are sealed, aliens attack and **break through barricades/towers**. Includes 9 floor defenses (Barricade, Gatling Sentry, Arc Stun Pylon, Cryo Slow Vent, Rail Obelisk, Spike Trap, Mag-Launch Plate, Sealant Slick, Breaching Charge) **plus 5 wall & ceiling traps** (`Wall Sawblade Ripper`, `Wall Incinerator`, `Bulkhead Ram`, `Ceiling Beam Gimbal`, `Ceiling Hydraulic Crusher`). Ceiling traps hang from weapon gantries and tunnel roofs; the Beam Gimbal also fits the ceiling itself in halls below 24 m.
- **Character Movement**: Continuous mouse-look turns both the over-the-shoulder camera and character directly (no right-click hold required), with pointer-lock on combat click and fallback unlocked delta-steering. Build mode frees the cursor to aim directly at floor tiles and wall/ceiling hardpoints.
- **Upgrade Tree**: Sensible, interconnected 3-branch upgrade tree (**Arsenal**, **Fortress**, **Command**) covering player weapons, tower evolutions, traps, and tactical/economy synergies. **The entire upgrade tree is visible in the showcase level.**
- **Tech Stack**: Three.js, TypeScript, Vite, procedural canvas PBR texture/normal synthesis, procedural Web Audio SFX, custom HTML/CSS/SVG tactical HUD. Zero runtime external asset dependencies.

## Showcase Features
- Live animated title backdrop inside the active dungeon.
- Playable 3rd-person combat with pointer-lock AND fallback cursor/drag aiming (smoothly usable in embedded browsers).
- Pre-built showcase killbox demonstrating barricades, traps, and every tower type in action, plus live placement/upgrade/selling.
- Dedicated **Specimen Lab** turntable inspector inside the live 3D scene to examine all 6 alien species up close with animation and lighting toggles.
- Full interactive **Upgrade Tree** overlay (`U` / `Tab`) with live stat effects and a Showcase "Unlock All" toggle.
- Tactical overview map camera (`M`), HUD minimap with live hostiles, placed defenses and portal-breach flash, and wave escalation controls (`Send Next Wave`, `Boss Showcase`, `All-Species Surge`).

## How it plays now
- See [planning/production_overhaul.md](planning/production_overhaul.md) for the full map of systems, interface rules and balance targets.
- **Sentries** hold 250 rounds, show them on an LED counter, and reload themselves; standing next to one and pressing `F` swaps the magazine at once. `F` also uses room props.
- **Keys**: `Q` or right mouse throws a grenade, `E` upgrades the defense you aim at, `Y` turns sell mode on and off (aim at a defense and click to sell it), `G` starts the wave, `M` map, `U`/`Tab` upgrades, `Space` skips a cutscene. All of them are rebindable except `Space` in cutscenes.
- **Map marks** (`src/ui/defenseMarks.ts`): the minimap and the large map (with a key on the left) tell defenses apart by shape, not colour alone: barricade a solid amber square at its real footprint, turret a triangle, floor trap a cross, wall or ceiling trap a hollow diamond.
- **Launch traps** throw aliens into walls and pits. Mixed kills (`src/game/combos.ts`) pay bonus scrap.
- **Splashes** (`src/entities/liquidSplash.ts`): a body that falls into lava, water or goo throws up a crown, a jet, drops, spray and waves on the surface (lava also burns), then sinks and is cleared away by itself. It never counts as a corpse for the salvage drones: `swallow` sets `corpseDeposited` and `sinking`. The abyss is not a liquid and has no splash. All of it runs in shaders from pooled instances, so add effects by writing instances there, not by making materials or lights per splash.
- **Strains** (`src/game/strains.ts`): Volatile Drone, Ghost Stalker, Alpha. **Difficulty** (`src/game/difficulty.ts`): Cadet, Custodian, Nightmare. **Endless** opens in any held sector.
- **Gates**: every hive breach of a sector has a number, and each wave lists the breaches it comes through (`gates` in `src/game/sectors.ts`), the same on every run. A breach is sealed with buckled hull and resin until its first wave tears it open; after that it may rest. A post beside it and the minimap show which are sealed, next, open or quiet.
- The first wave of a sector waits for the player. Losing costs the wave, not the run (`retryWave`).
- **Cutscenes** are shot lists in `src/game/cinematics.ts` played by `Director`; captions are drawn by `src/ui/cinemaHud.ts`.
- **The ship from outside** (`src/world/arkShip.ts`) is lofted from smooth curves with `HullBuilder` (`src/world/hullSurface.ts`): surfaces, bevelled plates and turned parts. Do not build it from stacked boxes. Plate seams and portholes are drawn in the hull shader.
- **Music** (`src/audio/music.ts`) is synthesised and follows `updateSoundscape` in the engine.
- **Hand weapons** are built in `src/entities/weaponRigs.ts` from the parts bin in `weaponKit.ts` (bevelled profiles, turned tubes, worn paint edges, stencils). They share one grip at the origin, because one hand on Patch's arm holds them all; each has an `update` that works its action (slide, pump, rotor, coils).
- **Patch's walk** (`src/entities/patchGait.ts`) plants each boot in world space and solves the legs to reach it, so a boot on the deck never slides. The cycle runs on his real ground velocity: hips turn part of the way into the step, side steps are a shuffle, back steps are real back steps, and the body and gun keep the aim. Do not animate the leg joints directly: move the boots. Boots stand on `terrain.treadHeightAt` (stairs as drawn), the body follows `heightAt`. `rig.onFootPlant` fires on every footfall (sound, dust). The soft contact shadow is `src/entities/contactShadow.ts`. Keep the boot rims dim: a bright rim reads as a light he hovers on.
- **Icons** are photographed from the real 3D rigs at start-up (`src/graphics/iconStudio.ts`), so a changed model updates its own icon.

## Planning & Story Roadmap
- See [planning/story_and_vertical_slice_plan.md](planning/story_and_vertical_slice_plan.md) for the approved storyline (written under the working title **XENOCRYPT: *The Last Custodian***, heartwarming & witty sci-fi tone aboard **USV *Aegis-IX***), the **M-08 "PATCH"** robot redesign, the **3-wing persistent expanding spaceship** vertical slice around the high-ceiling **Grand Aegis Atrium**, all **6 interactive tactical room props** (`KeyF`, keeping `KeyE` for upgrading towers), the **`SOLARIS` + `PATCH` radio comms** system, and the 5-milestone implementation/verification plan.

## Conventions & Architecture
- **No em dashes** (the U+2014 character, or its HTML entity and escape forms) anywhere: game text, UI, tab title, code comments, docs and commit messages. Use a colon, comma, full stop or parentheses instead.
- Keep modules cleanly separated under `src/`:
  - `src/graphics/`: procedural PBR textures, normal maps, studio PMREM environment, soft volumetric light
  - `src/audio/`: procedural Web Audio synthesizer
  - `src/world/`: grid dungeon builder, dynamic A* pathfinding, props, lighting, particles
  - `src/entities/`: aliens, PATCH, weapons, towers/traps, projectiles & VFX
  - `src/game/`: state, upgrade tree DAG, wave definitions, main simulation engine
  - `src/ui/`: HUD, weapon wheel/bar, build dock, upgrade tree SVG overlay, specimen lab UI
- **Sector terrain is the single source of truth.** `src/game/sectorPlans.ts` paints each floor plan from curved shapes (`src/world/terrainShapes.ts`) in tile coordinates; later layers cover earlier ones. `getSectorTerrain(sector)` (`src/world/terrain.ts`) turns that into a height field used by rendering, pathfinding, collisions, aiming, camera and minimap.
  - To change a map, edit its plan. Spawns, core, props, pre-built towers and lights in `src/game/sectors.ts` must stay on walkable deck.
  - Never assume the floor is at `y = 0`: use `terrain.heightAt(x, z)`. `alien.pos.y` and a floor tower's `pos.y` are the deck height; `alien.hoverY` is the height above it.
  - **Order matters in `spawnTiles`**: tiles close together form one breach, and the first cluster is gate 1. `src/game/spawnGates.ts` turns them into numbered gates and works out their state from the sector and the wave alone, so nothing about gates is saved. `openGates` lists breaches that are torn before the first wave.
  - **Breaches are solid** (`src/world/breachRelief.ts`): a height relief sampled from the drawn meshes stops Patch, the camera and building. In `hiveBreach.ts`, add anything that should block with `solid(...)` and anything he may step over with `add(...)`. Aliens ignore it. The sealed state and its bursting live in `breachSeal.ts`, the warning post in `breachSign.ts`; `refreshGates` in the engine keeps them in step with the wave.
  - Walkers climb steps up to `MAX_STEP_UP`; anything higher needs stairs or a ramp. Floor towers need level deck.
  - Walls, stairs, rails and tunnel roofs come from `sectorArchitecture.ts`, set dressing from `sectorDecor.ts`, ceiling-trap beams from `gantries.ts`, and the blueprint in the minimap and staging dossier from `src/ui/sectorPlanArt.ts`.
  - Salvage drone doorways (`src/world/droneBays.ts`) are cut into the walls while `sectorArchitecture.ts` builds them. `fitDroneBay` measures the wall and refuses spots that are too curved, low, thin or cramped, so anything new that hangs on tall walls must check `bayOverlaps` (or `trapHitsBay` for wall traps), and anything big that reaches a wall belongs in `bayKeepOut` in `sectorDungeon.ts`. `__XENOCRYPT.droneBays()` lists them and `setDroneBaysOpenDebug(true)` opens them.
  - **Salvage drones never pass through anything.** `FlightSpace` (`src/world/flightSpace.ts`) scans the meshes of the active sector and its towers into a collision grid, a few milliseconds per frame, and plans the drones' routes through it. Whatever is drawn is solid to them without further work, but something that moves or turns in place must be added as a ball or post in `chartFlightSpace` (engine). Living aliens and Patch are passed in as `movers`.
  - The drone itself is built in `src/entities/salvageDroneRig.ts` from the parts bin in `droneKit.ts` (bevelled plates, turned tubes, hoses, wear and stencil atlas). `cleanupDrones.ts` only flies it and hands the rig a `DronePose` per frame; tilt, sag, claw, winch and lamps all follow from that pose. Everything is instanced per moving part and must stay inside `DRONE_RADIUS`. Beyond 24 m a drone swaps to one merged far mesh, so a change to the outline belongs in `buildFar` too.
  - A carried corpse hangs from a winch cable as a loose body (`slingAlien` and `stepSlungAlien` in `aliens.ts`): it swings, bumps into the same `FlightSpace`, is dragged over the sill of the doorway and falls down the chute behind the hangar deck. Do not pin or lerp its position. A body that stays snagged folds up (`squeeze`), and only as a last resort slips through.
  - In the console, `__XENOCRYPT.setCameraDebug(x, y, z, lookX, lookY, lookZ)` / `clearCameraDebug()` place a free camera, and `deployToSector(id)` jumps between maps.
  - Bump `SAVE_VERSION` in `src/game/save.ts` when a layout change would strand saved towers or the player.
- **Interface**: amber is the ship, phosphor green is instruments, red is trouble. Sentence case, no all-caps labels, no glass cards, nothing under about 13 px. The play HUD (`src/ui/play.css`) and menus (`src/ui/menus.css`) are drawn for 1600 x 900 and scaled with the window.
- **Every player action is explicit.** Show what an input will affect before it is pressed, and act only on that. Aiming marks a target; the key or click then acts on it. Never keep a hidden or leftover selection: placing something does not select it, and no key may fall back to "the last one" or "the nearest one" without marking it on screen first. With no target, do nothing and say why. Anything that spends or sells ignores key repeat (`!e.repeat`). In the engine, `updateAimedTower` marks the target and `aimedTowerId` holds it.
- **Never use cone-like lighting.** No light beam, shaft, searchlight, marker column, engine plume or flame may be a plain transparent cone or cylinder (`MeshBasicMaterial` + `opacity`): its silhouette and cutoff show as hard edges. Light must look natural, with no hard edges. Use `createSoftBeamMaterial` from `src/graphics/softLight.ts` on open-ended geometry, and ground downward light with a `createSoftLightPoolTexture` floor pool.
- Use clean, readable TypeScript with strict typing (`npx tsc --noEmit` should pass).
- Verify builds with `npm run build`.
- Test thoroughly in the T3 Code in-app browser (checking console errors, visuals of the dungeon, close-ups of aliens, combat shooting, tower placement/upgrades, and the full upgrade tree).
- Make sensible, descriptive git commits as each milestone is completed.
