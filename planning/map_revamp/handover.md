# Map revamp: handover

Written 23 December 2026 for the agent who builds this. No game code has changed yet; this folder is the whole output of the design discussion. Read `AGENTS.md` first, then this file.

## The goal

The maps feel copy-pasted. Seven of the eight fill the same 72 x 54 tile box, and six of those run left to right: gates mostly on the west side, core at the east end of the middle row, top and bottom halves close to mirrored. Werner wants maps that differ in outline, number of gates, core position and how the lanes connect.

Build **nine new maps**, all playable, so Werner can play-test each one and retire those that don't work.

| File | What it is |
|---|---|
| [sketches_1.png](sketches_1.png), [sketches_2.png](sketches_2.png), [sketches_3.png](sketches_3.png) | The sketches as Werner saw them, with descriptions |
| [sketches.ts](sketches.ts) | The same nine plans as `LayoutBuilder` code, in the format of `src/game/sectorPlans.ts` |
| [check_routes.ts](check_routes.ts) | Walks every gate to its core and prints the distance or `BLOCKED`. The run command is in the file |

## What Werner decided

- Build all nine sketches, including the two spares (hourglass and broken deck). Too many maps is better than too few.
- Every map must be play-tested. Werner decides which ones to retire.
- A six-minute walk for the Brood Matriarch is acceptable **if the map stays exciting**. A Matriarch walking alone for six minutes is not: it is too easy and boring. Long maps need other aliens on the field the whole time.
- The Atrium was proposed as "keep it", and Werner raised no objection.

## Still open

Werner was asked these and has answered. Use the default, and mention it when you hand the maps over for play-testing.

| Question | Default |
|---|---|
| Are gates that open partway through a sector fine? | Yes, this was in fact done by another agent already. |
| Keep the current Commons (its amphitheatre is worth saving)? | Yes. Keep every current map until Werner retires it. (25 December: the new maps lead, the current ones are extras.) |
| Should sizes vary more, with one really small map? | Build to the sketches first, then also add one small map. A map in a spaceship's corridors could work well. A fairly simple "hash - #" shaped map or similar, with rooms filling the walls with details, and it could produce great bottlenecking for tower defense gameplay. |

## The nine maps

Walks are from `check_routes.ts`. The Matriarch column is her time from the first gate at her base speed of 1.75 m/s, before wave speed scaling. For comparison, her walk on the current maps is about 1 to 2.5 minutes.

| Id | Sector | Tiles | Gates (first + later) | Walk to core | Matriarch |
|---|---|---|---|---|---|
| `dock` | Airlock | 122 x 38 | 1 + 1 | 384 m; later gate 235 m | 3:39 |
| `nautilus` | Cryo | 70 x 56 | 1 + 1 | 203 m by the frost door, 576 m round the coil; later gate 291 m | 1:56 or 5:29 |
| `switchback` | Smelter | 72 x 62 | 1 + 1 | 294 m by the bridges, 618 m round the bends; later gate 193 m | 2:48 or 5:53 |
| `clover` | Hydroponics | 82 x 77 | 2 + 1 | 231 to 254 m | 2:12 |
| `corner` | Commons | 80 x 75 | 2 + 1 | 210 to 225 m | 2:09 |
| `horseshoe` | Bridge | 72 x 71 | 1 + 1 | 371 m; later gate 227 m | 3:32 |
| `nest` | Xenocrypt | 80 x 65 | 2 + 3 | 117 to 143 m | 1:22 |
| `hourglass` | suits Airlock or Commons | 94 x 47 | 2 + 1 | 227 to 257 m | 2:27 |
| `islands` | suits Xenocrypt | 80 x 61 | 1 + 1 | 245 m; later gate 150 m | 2:20 |

What each map must keep to be worth having:

- **dock**: one lane that splits and rejoins in three bays, with chokes between them. The player falls back bay by bay. The later gate (a docking shuttle) opens behind the front line.
- **nautilus**: one coil dropping from 4.8 m to 0, with one short cut (the frost door). Barricading it nearly triples the walk. That choice is the map.
- **switchback**: three stacked runs with lava between them. Two crane bridges are the short cuts, and good places to throw aliens into lava.
- **clover**: three domes with a different fight in each (pond, hill, hedge maze), then a single stem as the last stand.
- **corner**: two attacks at right angles. The later metro gate feeds both streets.
- **horseshoe**: gate and core face each other over the void. Patch can take the broken catwalk; aliens cannot.
- **nest**: no front line. Attacks from every side, looping routes, short walks.
- **hourglass**: one neck to hold, with two roofed ducts that leak round it.
- **islands**: drops on every side, so launch plates and rams shine.

The nautilus and the switchback both ask "do I block the short cut?". If they feel alike in play, tell Werner instead of quietly changing one.

## Do this before building maps

### 1. Check for the gate work

Another thread was building numbered breaches with a gate schedule per wave when this was written: `src/game/spawnGates.ts`, `gates` on every wave and `openGates` on every sector. It was **uncommitted**, in the worktree of branch `t3/solid-breaches-gate-schedule`. It is exactly what "opens later" needs.

- If it has landed on `main`, merge `main` into `develop` and use it.
- If not, ask Werner. Do not build a second version, and do not edit or commit in that worktree.
- In that version the order of `spawnTiles` numbers the breaches. In `sketches.ts`, `gates` come first and `late` after, so joining them in that order works.
- It caches gates by sector id. If a sector can have more than one map (step 2), the cache key must include the map.

Without it, `spawnAlien` in `src/game/engine.ts` picks a random spawn tile, so every gate is open from wave 1.

Finished work on `integrate/gameplay-polish` and the other `t3/*` branches was not on `main` either. It touches the minimap and the engine, so merge `main` into `develop` often.

### 2. Decide where the extra maps live

This is a recommendation; Werner has not discussed it. Let each sector have **several maps**, and do not add new sectors. A new `SectorId` needs story lines, a place on the ship, moods, signs, dressing, unlock rules and waves, and changes the length of the campaign. A second map for a sector reuses all of that.

- Give each map an id, a `retired` flag, and its own size, plan, waves and ceiling height. Retiring hides a map without deleting it.
- Add a way to choose the map per sector on the deck plan (`src/ui/deckPlan.ts`), for play-testing, plus a console call beside `deployToSector`.
- Keep today's maps as the default choice until Werner has played the new ones.
- Keyed by sector id today and needs the map id too: `savedSectorTowers`, best grade, best waves and endless best in `engine.ts` and `save.ts`. Otherwise towers from one map appear on another. Bump `SAVE_VERSION`.
- `getSectorTerrain` caches by `SectorDef` object, so each map needs its own stable object.
- Room props are matched by id between `sectors.ts` and the plan's `props`, so a second map of a sector can reuse the same three or four ids.

### 3. Fix lane choice for maps that don't run west to east

The most important code problem. `src/world/pathfinding.ts` gives every alien a route preference of `shortest`, `north` or `south`, and all of it assumes a left-to-right map split into a top and bottom lane:

- `northBiasRow` and `southBiasRow` make rows in the top or bottom of the map cheaper.
- `getLaneThreat` samples fixed row bands between 25% and 72% of the columns, starting from the alien's x position.
- `getBestOpenLane` and the flanking choice in `src/game/alienAI.ts` depend on it.
- `rowWeight` feeds the same bias into the flow field.

On the L, the U, the coil and the switchback, "north" means nothing, and on the dock the aliens walk east to west. Make alternatives come from the map itself. One option: let each plan name its lanes as shapes, and make those cheaper for aliens that prefer them. Another: turn the preference off on maps with one real lane. `RoutePreference` is stored in saves.

## Building each map

The sketches are only decks, stairs, pits and roofs. A finished `SectorPlan` also needs `playerSpawnTile`, `playerStartYaw`, `skylights`, `windows`, `props` and `decor`, plus a waves list. Follow the house rules at the top of `src/game/sectorPlans.ts`.

- One X,Z point has one deck height. A lane cannot pass over another lane.
- Tiles are 3.2 m. Towers reach 12.5 to 28 m and hand weapons 34 to 70 m. Lanes that should share a tower must be close; on the switchback they are too far apart for one, about 64 m from centre to centre.
- `dock` is drawn west to east and flipped by a `mirror` helper. Redraw it or keep the helper.
- Add wall traps, gantries and drone bays to the check on every map: they are fitted automatically and may find few good spots on curved or narrow walls.

Things to check that the sketches do not prove:

- **Horseshoe catwalk**: the gap is about 8 m. Patch runs at 13.8 m/s with a double jump, so it should be easy, but nobody has tried it. Make sure aliens never path or leap over it. Flying Mind-Squids will cross the void, which may be good or may ruin the map.
- **Nautilus and switchback short cuts**: confirm that a barricade sends aliens the long way round and not through the barricade.
- **Dock width**: at 122 tiles it is wider than any current map. Check the minimap, the deck plan thumbnail (fixed height, scaled to fit), the map camera (`M`), fog and frame rate.
- **Walking back**: Patch needs about 28 s to run the whole dock. If that drags, suggest something to Werner before adding a new system.

## Long maps must stay busy

> Out of date since 31 December 2026: waves have no delays any more. All species of a wave come as one mixed stream, see `src/game/waveStream.ts`. What is said here about the Matriarch still holds and is done with `lasts`.

A wave is a list of `{ species, count, interval, delay }` in `src/game/sectors.ts`. If fast aliens spawn with the Matriarch they die in the first minute and she walks alone. Base speeds and the time they need for the longest walk (618 m):

| Species | Speed | 618 m |
|---|---|---|
| Skitter Drone | 6.4 m/s | 1:37 |
| Xeno Stalker | 4.8 m/s | 2:09 |
| Mind-Squid | 3.8 m/s | 2:43 (flies, so usually shorter) |
| Bile Spitter | 3.1 m/s | 3:19 |
| Juggernaut | 2.35 m/s | 4:23 |
| Brood Matriarch | 1.75 m/s | 5:53 |

- **Spread the escort over her whole walk.** Send groups with delays up to roughly her walking time minus theirs, so something new arrives until she reaches the core.
- **Mix the pressure**: a rush, then a heavy, then flyers, with short breathers. Constant trickle is as dull as silence.
- **Use the later gate during her walk**, so the player has to choose between her and the second front. Having escorts use one gate and the Matriarch another needs a gate per wave entry; the gate work deals a wave out evenly over all its gates.
- **Plan for both walks.** On the nautilus and switchback her walk doubles or triples when the short cuts are shut. The wave must work either way.
- **Rule of thumb** (a starting point, not Werner's number): no stretch over 15 s where she is the only living alien, unless the player killed the escort early.
- She does not appear in the Airlock, Cryo or Smelter waves today; she first shows up in Hydroponics. In endless a sector repeats its own waves. So on those three maps this matters most for Juggernauts, for `Boss Showcase` (`spawnBossNow`, which sends her with two squids), and for any boss wave you add.
- More aliens means more scrap. Balance targets are in `planning/production_overhaul.md`; adjust `bountyScale`.

## Suggested order

1. The groundwork: gates, several maps per sector, lane choice.
2. `dock`, `horseshoe` and `nest`. They are the furthest from today's maps and from each other. Stop here and let Werner play them before building the rest.
3. `switchback` and `nautilus`, with the long-walk waves.
4. `clover`, `corner`, `hourglass` and `islands`.

Commit per map on `develop`. `main` deploys to GitHub Pages on every push, so merge there only when Werner says so.

## Done means, for each map

- `check_routes.ts` (pointed at the final plan) shows no `BLOCKED` gate. It uses the clearance the Matriarch needs.
- `npm run build` passes.
- Played in the T3 Code in-app browser from the first wave to the last, with no console errors. Watch a Matriarch walk from every gate, with the short cuts open and shut.
- Every gate, prop, tower mount and drone bay is reachable and makes sense. The core shows on the minimap and the thumbnail is readable.
- On long maps, one full Matriarch walk was watched and never went quiet.
- `AGENTS.md` describes any new rule, such as how a sector holds several maps.
- Werner gets a short list per map: what to try, what you are unsure about, and the console command to jump there.
