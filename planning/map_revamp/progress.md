# Map revamp: where it stands and how to pick it up

Branch `feature/map-revamp`, everything pushed. Read this first, then `dressing_guide.md` (rules of play for furniture) and `world_bible.md` (who lived here, one picture per map). `handover.md` is the original brief.

Working rules from Werner: one subagent at a time at most, prefer working inline, few and small pictures. Commit and push per map. Do not merge to `main`: it deploys. The ten new maps are the main ones, the eight originals are extras (see the end of this file).

## Maps

| Map | Sector | State |
|---|---|---|
| `corner`, `hourglass`, `quarters` | commons | furnished |
| `nautilus` | cryo | furnished |
| `cryo` | cryo | furnished |
| `clover` | hydroponics | furnished |
| `hydroponics` | hydroponics | furnished |
| `horseshoe` | bridge | furnished |
| `bridge` | bridge | furnished |
| `commons` | commons | furnished |
| `atrium` | atrium | furnished |
| `dock` | airlock | furnished |
| `airlock` | airlock | furnished |
| `switchback` | smelter | furnished |
| `smelter` | smelter | furnished |
| `nest` | xenocrypt | furnished |
| `islands` | xenocrypt | furnished |
| `xenocrypt` | xenocrypt | furnished |

"Furnished" means: walls, ceiling, edges, rooms, scenes, notes, light and colour are in, `check_routes` is clean, no console errors, 80 fps or more in the pictures. All of them have been played from the first to the last wave by a script and checked in the in-app browser (see below).

## After the maps

Performance, four playable characters ([../characters.md](../characters.md)) and chapter two ([../shore_leave.md](../shore_leave.md)) are done as well. What to look at first is in [for_werner.md](for_werner.md).

What came on top of that, newest first:

- **Small life**: pigeons, sparrows, mice, moths, butterflies, crabs on the beach. Eddo's pigeon loft stands on the commons, with a note.
- **Loose things** (see below): tins, balls, cups and cones that can be kicked, on every map.
- **A review of chapter two** by a second model: eighteen findings, all real, all fixed (9fc2c11).
- **The call** on the landings: every so often all nests stand open and a pack comes for the bucket alone (`call` in a `StagePlan`).
- **The caretaker**: Patch mops round the core, or round the bucket, while somebody else is on shift (`src/entities/caretaker.ts`).
- **Auntie**, who carries the bucket home, and a last scene with her in it.
- **The list for newcomers** (`src/game/guide.ts`) and a title screen that changes once the chapter is done.

## Recipe for one map

1. Read its layout: new maps in `src/game/maps/<id>.ts`, the eight old ones in `src/game/sectorPlans.ts`. Take the plan with `tools/dressing/shots/plan.txt` (see Commands).
2. Old maps: set `decor: []` and give areas their own zones (`hive, cryo, smelter, plaza, sanctum, bridge`), because a zone is what gets its own floor.
3. Write new props in `src/world/props/<theme>.ts` with a `samples()` and register them in `props/library.ts`; look at them with `--bench`.
4. Write `src/world/dressing/<id>.ts` and add it to `DRESSINGS` in `src/world/dressing/index.ts`. Best examples to copy from: `bridge.ts`, `horseshoe.ts`, `hydroponics.ts`.
5. Write four or five notes in `src/game/notes/<id>.ts` and place each with `.note('id', …)`. Never change an `id` later.
6. Take a contact sheet, fix, `npx tsc --noEmit`, `check_routes <id>`, commit, push.

Order inside `dress`: walls, rooms, scenes, ceilings, `burrowGrowth`, `resinCeiling(stage, { over })`, `alongWalls` last.

Every map gets: one cradle nest under a lullaby loudspeaker (`cradle`), one "Patch has been busy" spot (`patchWasHere`, `chargingNook`), one paper rocket out of reach, one hidden scrap animal by Oona, one named mug where that person does not work, one trace of Alban Crane.

- Scrap animals used: quarters penguin and duck, corner cat, hourglass dachshund, nautilus heron, cryo hedgehog, clover snail, hydroponics mouse, horseshoe owl, bridge whale, dock crab, airlock giraffe, commons turtle (and ten of them on the carousel), atrium fox, switchback elephant (and the whole zoo on Oona's bench), smelter beetle, nest horse (on Crane's desk), islands octopus (drifting). Left: none; xenocrypt gets the one without a head from Oona's bench.
- Mugs used away from home: cryo Dray, clover Lou, hydroponics Mags and Eddo, horseshoe Bashir, bridge Lou.
- Calendar: it is **year 212 of 340**. The First Watch was awake in years 1 to 12, so Patch has been alone for 200 years. Earth stopped answering in year 201, eleven years ago. "328 years" is only right when somebody in year 12 looks ahead to year 340.
- Nobody comments on the cradles before Hydroponics. Patch does so there for the first time (`hydro_nest`).

## After the maps

- [x] Matriarch escorts on the old maps: spread, she is never without company for more than 12 s.
- [x] Old saves: `SAVE_VERSION` is 4 (not released before this branch) and `upgradeV3` reads the old names. A trap that no longer has its deck, wall or roof is refunded on load (`savedTowerFits` in the engine), Patch falls back to the entrance, and an alien over nothing comes in again through a gate. `__XENOCRYPT.misfitTowers()` lists standing traps that a save would refund: it must be empty.
- [x] Every map played first to last wave, twice over, by `tools/play/autoplay.js`: once with nobody at home (does everything arrive, does anything get stuck) and once with a player who buys traps and upgrades like a middling one. Results: nobody stuck, no console errors, only the last waves of the Atrium cost core health, as before the revamp. `tools/play/interface_check.js` walks through the interface of every map in a real tab: deck plan, Deploy, name on the HUD, notes and props with F, drone bays, large map, G.
- [x] Aliens that furniture holds up go round it, and after seven seconds in a corner they are let through (`watchProgress` in the engine).
- [x] Memory: prop models and surfaces are dropped after each map (`clearShelves`, `nextMapSurfaces`), so going from map to map no longer adds up.
- [x] Open floor: see below.
- [ ] Performance pass: `--perf` prints fps, calls and triangles per shot. Aim for 100 fps, watch `corner` and `clover` (over 4 M triangles in total).
- [x] Review of the whole branch by a second model: eight findings, all fixed.
- [x] AGENTS.md and `planning/production_overhaul.md` describe the maps, dressings, notes and saves.
- [x] Short list per map for Werner: `for_werner.md`.

## The middle of the floor

The walls were rich and the floor between them was bare: on most maps a third of the deck was more than five metres from anything, and the hall round the core had a clear circle of 20 m radius. `src/world/dressing/openFloor.ts` fills it after a map's own dressing is done:

- `openScenes.ts` holds about a hundred scenes of 1.5 to 4 m: a cafe table with one chair pulled out, a pallet on a jack nobody came back to, a wheelchair race, the deck opened up by Patch. `block(centre, [scenes], { lights })` puts several round one tall thing (a tree, a stack of containers, a fountain) and hangs bulbs between lamp posts.
- `openFloors.ts` says which map gets which, most important first. Each is stood where there is most room, with 4.6 m free all round, away from breaches, the core, props and the player's start. `core(...)` keeps them for the core's hall, `where: 'hive'` for the surroundings of a breach.
- Flats are things that lie on the deck (paper, stains, chalk, a lost slipper), about 6 m apart.
- Round the core lie the 340 years of the voyage in brass (`src/world/props/yearRing.ts`): polished up to 212, dull after that, with Patch's chalk beside a few of them.
- Look at them with `--bench floor-1`, `floor-2`, `floor-3`. A new scene is a line in `openScenes.ts`; `r` must cover everything solid in it.

## Loose things

Everything on the deck was nailed to it. Now 30 to 45 things per map are not: `src/world/looseThings.ts` moves them, `src/world/props/looseKinds.ts` says what they are, `src/world/dressing/loose.ts` puts them down.

- A kind is a model from the shelf with a centre of mass, rings or points it stands on, a mass, a bounce and the sound it makes. `--bench loose` shows them. `Stage.loose(kind, x, z, { yaw, y, tip })` puts one down by hand; `LOOSE_THINGS` in `dressing/loose.ts` lists the piles of a map, and two in five of those lie in the open, where feet are.
- They are pushed by Patch, aliens, shots, blasts and the breaching charge, fall off ledges, float on water, and are gone in lava. Nothing in the game depends on them: they stop nobody, hide nobody, and pathfinding does not know them.
- Three games stand by a wall near the start of 18 maps: skittles, a pyramid of tins, a goal. Win one and somebody on the radio has an opinion, and there is 40 scrap in it, once per map. When nobody is looking, somebody has set them up again.
- They sleep until touched, so a wave costs 0.06 to 0.23 ms per frame on average. What moves is redrawn as instances, one per kind.

## Small life

`src/world/smallLife.ts` moves them, `src/world/props/creatures.ts` is what they look like (parts, joints, size), `src/world/dressing/life.ts` who lives where.

- **Flocks** feed on open, level deck 7 to 24 m from the player, take off when somebody runs at them, when a shot falls or when a wave starts, and sit on a ledge until it is quiet again. Ledges are looked up in the drones' collision grid (`FlightSpace.topBelow`): stall roofs, banners, string lights, the tractor. A flight is a curve that is tested against the same grid before it is taken.
- **What runs** (mice, lampbugs, crabs) has a piece of furniture to hide under and never goes further than 4 m from it.
- **What flutters** circles a low lamp or a plant.
- Standing still for 5.5 s without shooting or building brings a bird to the head of whoever is on shift (`crownWorldPos` of the rig).
- All of it is instanced per part and costs 0.03 to 0.11 ms a frame. They are drawn within 75, 34 and 26 m.

## Shots and the scenery

- Until 25 December nearly every bullet hole on a dressed wall was lost behind the panelling, and in front of furniture they hung in the air. `DrawnSurfaces` finds the triangle a shot really meets (about 0.03 to 0.1 ms, sorted into columns the first time somebody is near) and reads material and colour from the stage's vertices.
- Eight kinds of hole and eleven kinds of flying bits, all in two draw calls. Bullets used to cost two meshes and two materials each.
- Shots pass through the empty part of a `m.solid` box. Sentries still take the whole box as cover when they choose a target.

## The souvenir camera (photo mode)

- `P`, or "Take a photo" in the pause menu. Move with the walking keys, `Q` and `E` for down and up, drag to look, click what should be sharp, hold `T` to let time run at a quarter, `H` hides the controls, `Enter` takes it. It stays within 17 m of the player and out of the furniture (`FlightSpace`).
- Six films, four frames with a caption, whoever is on shift can look into the lens (Patch smiles).
- The last five pictures hang on a line over Patch's charging nook on fifteen maps, developed by the time the next map is built. Until there are any, his own first tries hang there.
- If the slow time brings the end of a wave, a defeat or a cutscene, the camera is put away by itself.

## First steps

- `src/world/dressing/firstSteps.ts`: the first picture of every map was a wide bare floor. It has to stay free, so what lies there is flat: the ship's crest that Patch was halfway through mopping (airlock), a nautilus with a chamber for every ten years (nautilus), a cast plate with the hands of the first shift (smelter), a sunflower (hydroponics), a compass (horseshoe, atrium), a chess board for night shift against day shift (hourglass), a zebra crossing (corner), and so on. To look at all of them: deploy, skip the arrival, `snap`.

## Odd orders

- Nine slips from the company's scheduler: gravity out for cleaning, washed too hot (small ones, many), large print, fire drill (every drone volatile), saving electricity (springs and weights only), short breaks, reply to all (hits are shared), fresh wax, quiet hours (no gun, ability five times as fast).
- Open on every held map of the ship. Clean deck, the defenses of the plain shift are untouched, everything built is paid back at the end. Pays 1.5 to 2.5 times what holding the sector pays (counted as 1,700 at most), half of that the second time on the same map.
- Stamps are kept apart from the run (`oddwatch.orders.v1`), so they stay when a new game is started.
- `tools/play/autoplay.js` takes `order: 'print'`.
- On the way: the size of a strain was overwritten by the animation in every frame, so an Alpha was no larger than anybody else. It is now (1.3), and so is the volatile drone (1.14).

## The quilt

- Thirty patches at first, thirty-six now (`src/game/patchwork.ts`): the sixth row is about the odd orders, the big repairs, the grey cameras and Lantern hill. `from` hides a patch until its sector is open. Drawn as flat shapes and sewn by `src/graphics/embroidery.ts` in about 4 ms each. Story: Inge Halloran drew a pattern for everything worth a patch and the First Watch never got round to most of them.
- Some are there to make people play differently: a wave without a single defense, a wave without a shot, five different things on one alien, a sector with each of the four.
- To look at all of them at once: `import('/src/graphics/embroidery.ts')` in a `tools/shoot.mjs` script, `sew(MOTIFS[id])` for each.
- On the way: a fall into a pit was counted as the last hit of whoever threw (`hitKey`), so a plain fall paid as "Skeet shot" and two-part falls paid nothing. Its key is `pit` now.
- The report of a held sector has a second row for whoever joins and what is new on the quilt. With four new things, a new face and patches in one row it had fallen to pieces.

## Controller

- `src/game/pad/`. Sticks have a round dead middle, the right one turns finer near the middle and quicker after 0.4 s right at the edge. "Steady hand" slows the crosshair to 42 % over an alien it can see and lets it lean along with it (`underCrosshair` in the engine, 0.03 ms).
- Whoever touches the mouse or a key has put the pad down; made-up keys do not count (`isTrusted`). Pulling the plug in a fight pauses the game.
- Rumble follows `recoilShake`: whatever shakes the picture shakes the hands, so a new blast needs nothing.
- Tested with a made-up pad only (`tools/play/pad_check.js`, on commons and smelter, and every page at 1280 x 720). Nobody has held a real one yet: turning speed and the feel of the steady hand are guesses.
- On the way: `Esc put away` in the build prompt was not true, it paused the game. It puts away now, and pauses with empty hands.

## Big repairs (`src/game/mending.ts`)

One per new map, 2,600 to 6,000 scrap, and the party in the atrium for 10,000 when the other ten are done. It is what scrap is for once the upgrade tree is finished, and it is the same story as the maps: this ship was looked after.

- The map is built again with `stage.mended`, so the good version can change anything: the crane's parlour stands on the floor, the picture house is lit, the hall of hills has all its colours, the clock shows the real time (minus eleven minutes).
- What it costs in frames: clover 150 to 127, atrium 105 to 86 (1600 x 900, this Mac), the others nothing.
- The order stands on the large map and the minimap as a small sheet, the deck plan says what is to be mended, and Patch mentions it once on the radio as soon as there is enough scrap.

## Recordings (`src/game/recordings/`)

Eleven short scenes, 30 to 62 s, one per new map and one in the atrium. The notes say what people wrote; these show them.

- First tried as ghosts in the open that the player walks round. The figures were too small, the radio talked over them and nobody stood where one looked. As a film through the lens it works at once, so that version was taken out again.
- The lens frames by itself: it looks at whoever talks a little more than at the others, and turns up so far that no head is cut off. The black bars are part of the sum (`BARS`).
- To look at one: `node tools/shoot.mjs --map nest --hud --script <file>` with `X.playRecording()` in the file, then `snap(...)` at the seconds you want (`E.reel.time`).

## Waves on the new maps

The ways are up to twice as long as on the originals, so a defense had twice as long to shoot and nothing came near the core after the second sector. `LONG_WAY` in `src/game/maps/spec.ts` sends more of them, makes them tougher and pays less for each, per sector, and leaves the originals alone.

**One crowd instead of groups (31 December 2026).** A wave used to be a list of groups of one kind, each with its own delay and its own breach, up to two minutes apart. It played like several small waves in one, and the number on the screen said nothing of it. Now a wave is only who and how many through which breaches, and `src/game/waveStream.ts` sends all of them as one mixed stream through all breaches at once.

- About two a second, 60 s at most. On the newer maps the last one used to come out after 88 s on average, now after 33 s. The waves of a Matriarch last as long as her walk needs: 126 s before, 90 s now.
- Drones walk nearly three times as fast as juggernauts. Sent all at once, or drawn from a hat, they sort themselves on the way and arrive kind by kind. So the slow ones leave early. On the longest ways (dock, casting line) the small first waves still come in order of speed.
- `check_routes.ts --waves` says for every wave how long it sends, how many are out at once and when the slowest is home if nobody shoots.

## Commands

```sh
npx vite --port 5190 --strictPort                      # the dev server the scripts expect
zsh tools/dressing/sheet_of_shots.sh bridge tools/dressing/shots/bridge.txt 3 1800 --perf
node tools/shoot.mjs --url http://localhost:5190/ --map dock --out shots/_s --shots tools/dressing/shots/plan.txt   # shots/_s/plan.png
node tools/shoot.mjs --url http://localhost:5190/ --bench farm --out shots/farm                                       # one prop library
npx esbuild planning/map_revamp/check_routes.ts --bundle --platform=node --outfile=/tmp/cr.cjs --log-level=error && node /tmp/cr.cjs bridge --waves
```

A shot is `name=col,row,height>col,row,height` in tiles, height in metres above y = 0 (not above the deck).

## Things that cost time before

- The atlas of prints overflows quietly except for a console warning. A family of prints made by a function must go through `printsBy`, or every call adds a copy.
- Inside a print, never call `g.setTransform`: it throws away the place in the atlas. Use `save` and `restore`.
- `stage.spot` over a pit or a wall uses deck 0. Give an absolute `y` there.
- An actor's `o.position` is an offset from where it was put, in the actor's own scale; its `rotation` replaces the yaw.
- Rooms do not open under a big window (`windows` of the plan). Move one of them.
- Low solids get the wall style too. Leave them out with `where` when a tree, a hedge or a pumpkin stands there.
- The colour grade pushes dark colours to teal. Water and soil want warmer, lighter values than they look on paper.
- A dark dressing usually needs `hemi` about 0.6 and lamps with real `light(...)` over the open floor, not only along the walls.
- `pits` in a dressing: `rails: false`, `water: {...}` for other water, `window: {...}` for a floor window that looks out into space (`src/world/floorWindow.ts`).

## The new maps are the main ones

Werner, 25 December: "Use the new maps in the game. Don't worry about the original maps." Until then every sector opened on its
original map and a new game began on the old freight yard. Now `mapsOf` lists the newer maps first and `mainMap(sector)` is the
one a sector opens on. A run saved in the middle of an original map stays there. Spend no more time on the originals.

- Radio: each new map has lines of its own (`src/game/mapLines.ts`) about its frost door, bridges, metro and so on. The plot lines of a wave with a Matriarch were dropped (on the new maps she comes earlier, so `nest`, `islands` and `horseshoe` lost some); they are said after hers now.
- `tools/play/autoplay.js` with `campaign: true` plays the maps as one new game, with only the scrap and gear a player has by then.
- Broken deck was the emptiest of the new maps: 17 m of striped panel all round. It has its landscape now (`walls/panorama.ts`).

## Lantern hill (`hill`), the finale

Werner, 25 December: "Since it's where the finale happens on the ship, make it super ambitious! Huge! Consider sections of the
map unlocking as it progresses! Perhaps unbeatable first sections where the player must fall back to other sections."

- The rules of the siege are in AGENTS.md. Code: `src/game/siege/`, plan `src/game/maps/hill.ts`, dressing `src/world/dressing/hill.ts` (walls, roofs, works) and `hillQuarters.ts` (the scenes, quarter by quarter, and the party), props `hillWorks.ts`, `hillTown.ts`, `hillLife.ts` (`--bench hill-works`, `hill-town`, `hill-life`), the lake `src/world/lake.ts`, the sky full of lanterns `src/world/skyLanterns.ts`.
- 5.0 million triangles, 1308 baked lights. At 1600 x 900 on this Mac 71 to 162 frames a second in the fights, 68 at worst in a wide view from the air. The ground of a later act and the ways over it are worked out beforehand, a few milliseconds a frame (`layAhead` in the engine), so a change of act takes 4 to 20 ms instead of 1 s.
- What went wrong on the way: a big alien pushed against the foot of a wall stood in a cell of the nav grid whose middle lies on the deck above, and tried to walk through the wall for ever. `footing` and `wayBack` in `pathfinding.ts` look after that now, on every map.
- Tested: saving and loading between waves, in a wave and on the road; losing in a wave, on the road and at the very end; endless (stays on the square); odd orders; the pad; the camera in all four acts.

## Corner of Main, a small thing

- The two walled islands in the road had a green mat on top and blank walls. They are gardens now (`isle` and `isleGarden` in `src/world/dressing/corner.ts`): a hedge, flowers and roses at the height of one's eyes, ivy, posters and fairy lights down the sides, and the Admiral's gnomes.

## The burrows, second visit

- It was the emptiest of the main maps: white boxes on bare ground, and the egg that the whole sector is about was only to be seen on the old vault map. Everything new is in `src/world/props/underKeel.ts` (`--bench under-keel`), placed in `src/world/dressing/nest.ts`.
- **The egg behind the door** (`egg`): the hall in the east ends in a round vault door that stands open, and behind it lies a well 26 m across and 23 m deep with the great egg of the old vault in it. It is a room like any other (`well` in `ROOMS`), only very large. In front of the door the chair of the man who read to it, and a trail of small wet feet from the door to Patch's mop bucket.
- **The mobile** in the west burrow (four bars and a cross, five actors): the hive has seen the one over the egg. The drones fly round it (`MOBILE_AT`, a post in `chartFlightSpace`).
- **The tree of beds** in the nursery, and **skies** in five places (`SKIES`): threads with drops of light. `resinCeiling` has `glowAt` for burrows with other light than amber.
- **Reception**: `This deck does not exist. Please take a seat.` A plan of the ship with a red dot beside it, and a number to take.
- The company's crates have lids, latches, ribs and skids now; they were plain boxes on every map.
- Trap for later: an outline that just touches a line of the terrain grid leaves a sliver of wall 1.6 m long that is dressed twice. Every map has a few. It only matters where a big opening is cut: move the hall by 0.06 of a tile. And `at` of a room must lie in front of the wall, never behind it.

## Long dock, second visit

- The two trenches were holes with grey walls and boxes far down that nobody saw. Now a tender lies in each: `src/world/props/tender.ts` (`--bench tender`), `ships` and `trench` in `src/world/dressing/dock.ts`. Puffin is whole and lit, her mast and flags show from the far end of the bay. Curlew has a broken back with resin coming up through the middle. Tyres, lamps, rungs and depths on the walls.
- What is thrown into a pit lands on what lies there (`pitFloor` in the engine): a ship's deck, the roof of a house on the Broken deck. It bursts there instead of falling through.
- `tools/shoot.mjs` keeps its page awake (focus emulation): a page that is not looked at stands still. Do not attach a second debugger to a running bot, that puts it to sleep.

## Broken deck, second visit

- The plates were well furnished, but the gaps held only chairs and lamps. Now the show street hangs in them: `src/world/props/lostStreet.ts` (`--bench lost-street`), placed by `STREET` in `src/world/dressing/islands.ts`. Six times the house that is painted on the hills, lawn and fence and washing included. One near the core has its lights on, one hangs upside down under the sky; both move a little. Once the scenery is painted (the big repair) the lights are on in all of them.
- Front doors in the air between the home plate and the lit house, a deck chair with a sign to wave from, a note, and the town on a table (scale 1:400) with a bite out of it.
- `stage.keepSeen` only worked on siege maps; it works everywhere now.

## Casting line, second visit

- It was the darkest and barest of the main maps. The three furnaces stood sunk in the deck (`stage.spot` on a solid tile uses deck 0): give an absolute height there. They have peep holes and cracks that glow all round now.
- `src/world/props/castings.ts` (`--bench castings`): a cooling rail over every run with what was cast that week, flues that burn high up in the walls, and WELCOME HOM in brass over the last run. The E is still in the sand; it hangs once ladle three is mended. There is a note beside it (`switchback_letters`).
- Lights over the lava (`glow` in the dressing) cost nothing at run time and light the walls a long way up. Worth trying wherever there is a pit of something that shines.
- `stage.keepSeen` keeps the scenes of the open floor off a place that wants to be seen.

## The Guest, second visit

- The three maps off the ship had a strong mood and very little in them, and the Guest was the emptiest. Everything new is in `src/world/props/swallowed.ts` (`--bench swallowed`), placed by `post`, `kept`, `terminus` and `caught` in `src/world/dressing/gullet.ts`.
- **The post.** Solaris says on the ship that Earth has not answered in eleven years. The aerial there blew down, so they wrote: a rocket on the first of every month, a hundred and thirty-two, and the Guest has eaten all of them. Heaps of letters along the whole way, rockets in the roof, in a pillar and in the lake, three letters to read, and the radio talks about it after the first stage.
- **Class 4b** has drawn the janitor twenty-six times. Whoever has read their letter finds number seventeen in a frame over Patch's charging nook from the next map on (`isFound` in `chargingNook`).
- **What it has kept**: a merry-go-round that still turns, on a lap of flesh above the lake; the boat with supplies the keeper of the lighthouse was waiting for, fifty metres from him; a stone head with three eyes; a board from a road.
- **Terminus**: the people of tram number seven walked as far as the heart and looked after it for nineteen years. The places where they mended it with seats and coats (`darn`) are all over the map. Then it let them out on a beach.
- The mouth has a tongue (`tongue`). It is 17 cm high at most, so boots only sink in.

## Low Tide, second visit

- The beach had the sky, the bones and the harps, and a great deal of bare sand. Everything new is in `src/world/props/harbour.ts` (`--bench harbour`), placed by `harbour` and `farOut` in `src/world/dressing/lowtide.ts`.
- **Harbour.** The tram inside the Guest says `7 Harbour` on its front. Its people got off here, so this is Harbour: three houses of driftwood under bows of bone (one with the lamp still on), a tram stop, a pier, an empty slip with a sign for whoever just missed the boat, lamps of glass floats in the water along every way.
- **The far light**: across the sea stands another lighthouse, and it shows every six seconds. Solaris has been counting. They made it.
- **Four painted stones** by the hunters: queens, harp, a very large mouth with people and an umbrella coming out of it, and everybody waving. Walks-After explains them to Solaris (`lowtide_stones`).
- Three backs of something large go round in the bay, one big and two small. Shells as large as sheds, flowers that are animals.

## The Nursery, second visit

- It was one colour from top to bottom, and the shaft in the middle was only honey. Everything new is in `src/world/props/littleOnes.ts` (`--bench little-ones`), placed by `shaft` and `school` in `src/world/dressing/cradle.ts`.
- **Towers of cradles** stand in the honey from the bottom to the roof (`combTower`), every cradle made up with something else. **The washing** hangs between them: blankets of deck four, single socks, and rompers with six sleeves. **Night lights** in jars, in the colour each of them asked for.
- **Somebody who has not stopped growing** lies in a cradle seven metres long, is rocked all the same, and wears a night cap.
- **A mobile fifteen metres across** turns over the First Mother and over the one empty cradle: bicycles, parasols, a tuba, moons and stars.
- **Lessons**: slabs of wax with drawings. On the first, right at the top, Patch is the monster that comes for those who do not tidy up. On the last, by the door of her hall, somebody small has drawn him with a heart. This belongs together with the twenty-six drawings of class 4b inside the Guest.
- `tube` of a `Model` makes five segments for every point unless `segments` or `corner` is given: count before using it a thousand times.

## Window well, second visit

- The galleries were furnished, but the wall across the window (80 x 20 m, the first thing everybody sees over the void) was blank panels. Everything new is in `src/world/props/longVoyage.ts` (`--bench long-voyage`), placed by `chart`, `namesakes` and `newSky` in `src/world/dressing/horseshoe.ts`.
- **The long chart**: the crossing in brass and enamel, a lamp for every year, 212 of 340 lit, clockwork behind a window with a pendulum of ten metres that swings over the glass, and the plank Patch polishes it from. The picture of the other end never came, so he has painted one.
- **The eight ships called Aegis before this one** hang over the upper gallery in the order in which they sailed, with a board each, and a ninth hook that is empty.
- **Eight new constellations** in brass in the floor of the lower gallery, because by year 9 the old ones had come apart. Three notes (`horseshoe_ships`, `horseshoe_sky`, `horseshoe_chart`).
- A decal wins against anything less than about 1 cm above it: brass on a print has to stand 2 cm proud, or it only shows in flakes.

## Long dock, second visit

- The first map anybody plays had the barest floors and nothing in the air. Everything new is in `src/world/props/embarkation.ts` (`--bench embarkation`), placed by `embarked` in `src/world/dressing/dock.ts`. It is the day forty thousand people came aboard.
- **The board** over the stairs is the first thing a new player reads. One line turns every seven seconds (Puffin: ready, still ready, any Tuesday), and the line under Arrivals changes from `Nobody expected` to `Several. No tickets.` while a wave runs. An actor may read `view.alert` for that.
- **Signal flags** across the bays are the real international ones and can be read with the table on the wall of bay one: MIND THE STEP, ONE CASE EACH, TOMAS OWES ME TEN, I MEAN IT TOMAS, SEE YOU THERE, WIPE YOUR FEET.
- **The queue** on the floor reads differently from both ends. Three desks, a frame a case had to fit in, streamers, confetti that is still coming down.
- **Too large**: piano, four-poster, swan, bath, clock, and a giraffe of plush. Two notes (`dock_flags`, `dock_large`).
- `stage.keepSeen` with `high: true` also keeps the lamps of the truss ceiling out of the way.

## The coil, second visit

- The walls were full of sleepers and the air was empty. Everything new is in `src/world/props/dreams.ts` (`--bench dreams`), placed by `dreams` in `src/world/dressing/nautilus.ts`: a lamp in every ward that draws in lines of light what its people dream, a whale round the towers in the lake, a shoal over the core. What it means is in `world_bible.md`.
- The dreams are actors that sway and shiver while a wave runs. The path of the whale (`swim`) is a long loop in tiles and degrees round the core; it was tested against the ground plan so that it never touches a wall, a tower or the pod rail. Test it again if the lake changes. (It did swim through the towers for a while: the `scale` of an actor stretches its `position` as well, so a path in metres has to be divided by it. Measured again in the running game: eight laps, nothing touched.)
- 120 to 220 fps in the pictures, routes 203, 206 and 274 m not blocked, interface check clean, 6 notes.

## Corner of Main, second visit

- The parade over both streets: five balloons in `src/world/props/parade.ts` (`--bench parade`), placed by `parade` in `src/world/dressing/corner.ts`. What it means is in `world_bible.md`. They are tied to roofs and islands, so they cost no floor.
- **Things full of air**: give an actor `air: { up, balls }` and it nods on its rope and quivers when it is shot (`src/world/balloons.ts`, `pokeBalloons` in the engine, sound `hit_balloon`). The shot flies on, so nothing depends on it. A balloon is built round its knot, `up` metres below its middle.
- `stage.keepSeen` with `high: 'only'` keeps the lamps of the sky and truss ceilings away from something that hangs, and lets scenes stand below it.
- 125 to 250 fps in the pictures, routes 211 to 221 m not blocked, interface check clean, 5 notes, 2 of 700 places hide the camera.

## Hourglass, second visit

- The winter party in the Winter Hall: `src/world/props/winter.ts` (`--bench winter`), placed by `winterHall` in `src/world/dressing/hourglass.ts`. What it means is in `world_bible.md`.
- **Snow** (`src/world/snow.ts`): `stage.snows.push({ x, z, r, top, roof })`. Always on, a few flakes to a proper fall and back in two minutes, one instanced draw.
- **A tune that belongs to a thing**: the hum `waltz` in `src/audio/ambience.ts`. An actor may change the `level` of its hum, which is how the clock falls silent in a wave.
- 150 to 300 fps in the pictures, routes 224 to 257 m not blocked, interface check clean, 6 notes.

## Crew quarters, second visit

- The breakfast railway: `src/world/props/breakfastLine.ts` (`--bench breakfast-line`), placed by `breakfastRailway` in `src/world/dressing/quarters.ts`. What it means is in `world_bible.md`. The rails hang at 5.2 m, so it costs no floor.
- **A line for things that run**: `RailPath` takes corners in metres, rounds them off, and answers `at(s)`, `way(s)`, `beside(s, off)` and `near(x, z)`. `trackPiece` and `trackBridge` draw it. The way is `LINE` in the dressing: round the block, round the cargo hook in the south street and once round the muster hall.
- Every wagon is an actor. An actor with a `scale` measures its place in its own size, so divide by it.
- An actor may move its hum about: `train` in `src/audio/ambience.ts` follows the engines.
- `stage.keepOut` is air that the salvage drones keep out of because something runs through it (posts in world metres).
- 137 to 200 fps in the pictures, nothing solid was added, interface check clean, 7 notes, camera check shows only older furniture.

## The title

- Behind the menu stood the old atrium. Now it is the map of the saved run (repairs included), or Corner of Main without one: `titleMap` and `VIEWS` in `src/game/titleViews.ts`. Every map has a view, Lantern hill (in the act of the run), the landings (without the mission: no nests, no aliens) and the originals too. After chapter two it is still the two ships from outside.
- To look at one: `--map NAME`, then `X.setMode('title')` and set `E.elapsed` (one drift there and back takes 70 s).
- The start takes as long as before (8.1 s against 7.8 s on the built game, headless, page load included).
- "Continue" takes the map over as it stands: 0.2 to 0.4 s to the first frame, against 3.7 s (Long dock), 4.9 s (Corner of Main) and 8.5 s (Lantern hill) when it was built a second time. It no longer opens on the pause menu. A run taken over and one built anew were compared on all maps (pathfinder, obstacles, gates, loose things, lights, puppets): the same.

## Lantern hill, the aqueducts

- Rebuilt after feedback: true arches with a vault that is one surface (nothing lies in the same plane, so nothing flickers), solid piers that stand on the ground or in the lake, parapets that end where the bridge ends, iron lamps below, because the paper lanterns are dark in the first act. Parts are `aqueductArch`, `aqueductPiers`, `aqueductParapet`, `aqueductPost`, `aqueductLamp` in `src/world/props/hillTown.ts` (`--bench hill-town`), placed by `aqueducts` in `src/world/dressing/hill.ts`.
- Both run on until their last corner is under the paving of the round town. The south one has a landing of its own with the steps to the terrace beside it. Too short a landing closes the way west for a Matriarch: `check_routes.ts hill --waves` shows it as a way of gate 7 that is 50 m longer.
- **A bridge can be walked on from above** (`bridgeTop`, `overheadAt`, `deckBelow` in `terrain.ts`), also in the acts in which the street below is the terrain. The light bake has air on top of it, railings leave its mouths open by themselves (`besideBridges` in `stage/ledges.ts`), and a ceiling trap below it hangs from the drawn arch.
- `tools/play/bridge_check.js` walks over both with real keys in every act, there and back, along the middle and the parapets, and tries to get into every pier and to put traps there.
