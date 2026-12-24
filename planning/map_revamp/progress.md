# Map revamp: where it stands and how to pick it up

Branch `feature/map-revamp`, everything pushed. Read this first, then `dressing_guide.md` (rules of play for furniture) and `world_bible.md` (who lived here, one picture per map). `handover.md` is the original brief.

Working rules from Werner: one subagent at a time at most, prefer working inline, few and small pictures. Commit and push per map. Do not merge to `main`: it deploys. Today's eight maps stay the default.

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
| `commons` | commons | **to do** |
| `atrium` | atrium | **to do** |
| `dock` | airlock | **to do** (layout and waves are in) |
| `airlock` | airlock | **to do** |
| `switchback` | smelter | **to do** (layout and waves are in) |
| `smelter` | smelter | **to do** |
| `nest` | xenocrypt | **to do** (layout and waves are in) |
| `islands` | xenocrypt | **to do** (layout and waves are in) |
| `xenocrypt` | xenocrypt | **to do** |

"Furnished" means: walls, ceiling, edges, rooms, scenes, notes, light and colour are in, `check_routes` is clean, no console errors, 80 fps or more in the pictures. **No map has been played in the in-app browser yet.**

## Recipe for one map

1. Read its layout: new maps in `src/game/maps/<id>.ts`, the eight old ones in `src/game/sectorPlans.ts`. Take the plan with `tools/dressing/shots/plan.txt` (see Commands).
2. Old maps: set `decor: []` and give areas their own zones (`hive, cryo, smelter, plaza, sanctum, bridge`), because a zone is what gets its own floor.
3. Write new props in `src/world/props/<theme>.ts` with a `samples()` and register them in `props/library.ts`; look at them with `--bench`.
4. Write `src/world/dressing/<id>.ts` and add it to `DRESSINGS` in `src/world/dressing/index.ts`. Best examples to copy from: `bridge.ts`, `horseshoe.ts`, `hydroponics.ts`.
5. Write four or five notes in `src/game/notes/<id>.ts` and place each with `.note('id', …)`. Never change an `id` later.
6. Take a contact sheet, fix, `npx tsc --noEmit`, `check_routes <id>`, commit, push.

Order inside `dress`: walls, rooms, scenes, ceilings, `burrowGrowth`, `resinCeiling(stage, { over })`, `alongWalls` last.

Every map gets: one cradle nest under a lullaby loudspeaker (`cradle`), one "Patch has been busy" spot (`patchWasHere`, `chargingNook`), one paper rocket out of reach, one hidden scrap animal by Oona, one named mug where that person does not work, one trace of Alban Crane.

- Scrap animals used: quarters penguin and duck, corner cat, hourglass dachshund, nautilus heron, cryo hedgehog, clover snail, hydroponics mouse, horseshoe owl, bridge whale. Left: giraffe, crab, turtle, fox, beetle, horse, octopus, elephant.
- Mugs used away from home: cryo Dray, clover Lou, hydroponics Mags and Eddo, horseshoe Bashir, bridge Lou.
- Calendar: it is **year 212 of 340**. The First Watch was awake in years 1 to 12, so Patch has been alone for 200 years. Earth stopped answering in year 201, eleven years ago. "328 years" is only right when somebody in year 12 looks ahead to year 340.
- Nobody comments on the cradles before Hydroponics. Patch does so there for the first time (`hydro_nest`).

## Ideas already chosen for the maps to do

- **commons**: promenade with a row of shops, the amphitheatre with Eddo's brass band laid out (`trumpet` is in `props/farm.ts`), the tram standing at its stop with the doors open. Dray's note in the wrong logbook exists on the bridge already.
- **atrium**: town square and cathedral. Forty thousand names on the walls in very small letters, Pim's with a sticker next to it. The launch monument. Gardens and balconies.
- **dock**: gantry crane stopped in mid-lift with a container that holds Mags' living room. Duchess the forklift under a tarpaulin. A chalked bowling alley in bay three. Bay numbers as tall as a house. Sodium light in blue haze. Walls `freightWalls`, ceiling `trussCeiling`, props in `freight*.ts`.
- **airlock**: the outer hatch torn inwards, suits, decontamination, Patch's cupboard beside the player's start.
- **switchback**: a ladle the size of a house stopped in mid-pour with a frozen fall of metal. Oona's bench with a zoo of scrap animals. The canteen balcony ("do not dip"). A neat weld she did not make. The shift board with holidays for year 340. Needs foundry props and a foundry look for the walls (start from `freightWalls` looks, `trussCeiling({ foundry: true })`, decks `slag`, `firebrick`, `iron`).
- **smelter**: engineering: turbines, control room, the same foundry walls.
- **nest**: a perfect white company corridor cut open like a cake by a burrow. Dozens of cradles. A waiting room with forms. Crane's real office: camp bed, two hundred cans, a wall of tallies that stops, a drawing by Pim. Walls `burrowWalls`, `resinCeiling(stage, { reach: Infinity })`, deck `composite`, props in `vault.ts` and `office.ts` (company pieces).
- **islands**: a kitchen cut in half by the gap with the table still laid on both sides. A piano on the edge. Doors onto the drop. Patch's rope bridge "NOT A BRIDGE". Things still floating.
- **xenocrypt**: the hall of the egg. Crane's bed was never slept in.

## After the maps

- [ ] Matriarch escorts on the eight old maps, spread so that the field is never quiet (new maps use `ownWaves`; check with `check_routes <id> --waves`).
- [ ] Bump `SAVE_VERSION` in `src/game/save.ts`: furniture and new layouts strand saved towers.
- [ ] Play every map first to last wave in the in-app browser: `__XENOCRYPT.deployToMap('id')`. Check the core on the minimap, the thumbnail, every gate, prop, mount and drone bay.
- [ ] Performance pass: `--perf` prints fps, calls and triangles per shot. Aim for 100 fps, watch `corner` and `clover` (over 4 M triangles in total).
- [ ] `npm run build`, then a review of the whole branch.
- [ ] AGENTS.md and `planning/production_overhaul.md`: several maps per sector, stage, props, dressings, edges, pits, ceilings, `printsBy`, `ownWaves`, notes (panels over the large map are listed in `src/game/overview.ts`; anything new on `F` goes through `updateInteractTarget`; name a map with `placeName`).
- [ ] Short list per map for Werner: what to try, what is uncertain, the console command, which defaults were used. Tell him whether `nautilus` and `switchback` feel too much alike.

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
