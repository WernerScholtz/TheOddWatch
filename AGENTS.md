# The Odd Watch: agent guide

**The Odd Watch** (first chapter: **Clear the Decks**) is a 3D third-person tower defense game in the browser, *Orcs Must Die* meets *Alien*, written in TypeScript with Three.js and Vite. PATCH, a maintenance robot, holds a sleeping ship against what comes through the hull. A watch is a crew's shift on duty, and this crew is not the one on the roster. "Xenocrypt" now names only the vault sector and the company project in the story; `XenocryptEngine` and `__XENOCRYPT` keep their old code names.

A free hobby project, licensed for noncommercial use only (`LICENSE.md`): anything added from elsewhere must allow that, and commercial licensing by the owner. `main` is online on GitHub Pages.

## Read before you touch
Each folder has its own rules. Read the file for what you are about to change, also when you only search there. A new rule goes into the file of its folder: this one stays short.

| Working on | Read |
|---|---|
| Maps, waves, gates, story, radio, films, gear, saves, orders, patches, repairs, recordings, characters, the title | [src/game/AGENTS.md](src/game/AGENTS.md) |
| Lantern hill, including `maps/hill.ts` and `dressing/hill.ts` | [src/game/siege/AGENTS.md](src/game/siege/AGENTS.md) |
| The landings of chapter two | [src/game/missions/AGENTS.md](src/game/missions/AGENTS.md) |
| Terrain, furniture, props, walls, drone flight, lake, sky, small life, what shots and the camera hit, building a map | [src/world/AGENTS.md](src/world/AGENTS.md) |
| Walking, weapons, shots, splashes, sentries, the drone bodies | [src/entities/AGENTS.md](src/entities/AGENTS.md) |
| Rendering, frame rate, icons | [src/graphics/AGENTS.md](src/graphics/AGENTS.md) |
| Music and sounds | [src/audio/AGENTS.md](src/audio/AGENTS.md) |
| Keys, mouse, controller, HUD, large map, photo mode | [src/ui/AGENTS.md](src/ui/AGENTS.md) |

Step by step for adding a map, defense, spoken line, key or patch: [.github/skills/shipping-a-change](.github/skills/shipping-a-change/SKILL.md). Browser security: [.github/skills/browser-security](.github/skills/browser-security/SKILL.md). Reviewer prompts: [.github/agents/](.github/agents/).

## Rules everywhere
- **No em dashes** (the U+2014 character, or its HTML entity and escape forms) anywhere: game text, UI, tab title, code comments, docs and commit messages. Use a colon, comma, full stop or parentheses instead.
- **Every player action is explicit.** Show what an input will affect before it is pressed, and act only on that. Aiming marks a target; the key or click then acts on it. Never keep a hidden or leftover selection: placing something does not select it, and no key may fall back to "the last one" or "the nearest one" without marking it on screen first. With no target, do nothing and say why. Anything that spends or sells ignores key repeat (`!e.repeat`). In the engine, `updateAimedTower` marks the target and `aimedTowerId` holds it.
- **Never write the name of a key into a prompt**: `actionCap(kb, action)`, `mainCap()` and `awayCap()` give the key or the button, whichever the player holds.
- **Never use cone-like lighting.** No light beam, shaft, searchlight, marker column, engine plume or flame may be a plain transparent cone or cylinder (`MeshBasicMaterial` + `opacity`): its silhouette and cutoff show as hard edges. Light must look natural, with no hard edges. The glow in the air round lamps and lit doorways comes from `AirPass` (`src/graphics/airPass.ts`), which walks through the baked light grid: nothing has to be drawn for it. Where a beam of its own is needed (a searchlight, an engine), use `createSoftBeamMaterial` from `src/graphics/softLight.ts` on open-ended geometry, and ground downward light with a `createSoftLightPoolTexture` floor pool.
- Never assume the floor is at `y = 0`: use `terrain.heightAt(x, z)`. `alien.pos.y` and a floor tower's `pos.y` are the deck height; `alien.hoverY` is the height above it.
- Never use a sector id as a map id: ask `mainMap` or `mapFor`. Anything that belongs to a layout is keyed by `MapId`, never by `SectorId`.
- The hidden old decks on the title stay secret: no hint of them anywhere in the game.
- The game must hold 60 pictures a second at 2560 x 1440, and nothing may be built, compiled or drawn for the first time in the middle of a fight.
- No external asset is loaded at run time, with one exception: the recorded voices in `public/voices`.
- Test in the T3 Code in-app browser: console errors, the look of the dungeon, aliens up close, combat, placing and upgrading towers, the upgrade tree.
- Commit completed work with sensible, descriptive git commits unless the user specifically says not to.

## Commands
- `npm ci`, then `npm run dev` (http://127.0.0.1:5173). `npm run build` type-checks and builds.
- The scripts in `tools/play/` expect a server of their own: `npx vite --port 5190 --strictPort`. The header of each says how to run it. There is no unit test suite: these scripts are the tests.
- Routes and waves, without a browser: `npx esbuild planning/map_revamp/check_routes.ts --bundle --platform=node --outfile=node_modules/.cache/check_routes.cjs --log-level=error && node node_modules/.cache/check_routes.cjs --waves [map]`. It exits 0 even when a route is blocked: read it for `BLOCKED` and `!`. All maps take a minute or two.
- In the console, `__XENOCRYPT.setCameraDebug(x, y, z, lookX, lookY, lookZ)` / `clearCameraDebug()` place a free camera, `deployToSector(id)` jumps between sectors and `deployToMap('nautilus')` to one map (`listMaps()` names them all).

## Maintenance matrix
Tables keyed `Partial<Record<MapId, ...>>` compile with a map missing, so a green build says nothing about them.

| When you change | Also update or run |
|---|---|
| A spoken text (`src/game/story.ts`, `mapLines.ts`, `filmTalk.ts`, `characters/lines.ts`, `missions/talk.ts`, `siege/talk.ts`) | `uv run tools/voices/voices.py make`, then commit `public/voices`, `src/audio/voiceIndex.json`, `tools/voices/script.json`, `tools/voices/direction.json` |
| A layout or wave (`src/game/maps/`, `sectorPlans.ts`, `sectors.ts`) | Route check, `tools/play/autoplay.js`, `tools/play/interface_check.js` |
| Furniture (`src/world/dressing/`, `src/world/props/`) | Route check, `tools/play/camera_check.js` |
| A mission's layout, doors or furniture | `tools/play/mission_routes.js`, `tools/play/mission_play.js` |
| Lantern hill (`src/game/maps/hill.ts`, `dressing/hill.ts`) | Route check for `hill`, `tools/play/bridge_check.js` |
| A key or a player action | `src/game/settings.ts`, `DOES` in `src/game/pad/control.ts`, `PAD_LIST` in `src/ui/settingsMarkup.ts`, `src/game/guide.ts` if basic, `tools/play/pad_check.js` |
| What a map is built from outside its own files | `buildKey` in `src/game/engine.ts`, `tools/play/ahead_check.js` |
| A panel on the large map | `src/game/overview.ts` |
| Rendering, effects or pathfinding | `tools/play/frame_times.js`, `tools/play/hitch_check.js` |
| The shape of a saved game (`src/game/save.ts`) | `isValidSaveData` in the same file, `SAVE_VERSION` if old saves cannot be read |

## Done means
- `npm run build` exits 0.
- `git grep --untracked -nI "$(printf '\342\200\224')"` prints nothing (no em dashes).
- Changed a layout, wave or furniture: the route check of that map prints no `BLOCKED` and no `!`.
- Changed a spoken text: `uv run tools/voices/voices.py status` reports `0 without a recording, 0 left over`.

## Never merges without a human
A person has to have **read this diff** before it lands. Telling an agent "merge it when you're done" is approving a goal, not this change, so it does not count for anything on this list. Everywhere else it counts fine.

- Any merge or push into `main`: it publishes the game to GitHub Pages
- Anything under `.github/workflows/`
- A change to `SAVE_VERSION` in `src/game/save.ts`: it throws away every player's saved run
- Renaming or removing something a player's browser remembers: an `oddwatch.` or `odd-watch-` storage key, the `id` of a note or patch, `REEL_NOTE`
- `tools/voices/cast.json`: who sounds like what, and only a person can hear it
- `LICENSE.md`, and the license and contribution terms in `README.md`

## Where to read more
- [planning/production_overhaul.md](planning/production_overhaul.md): the map of the systems, interface rules and balance targets.
- [planning/map_revamp/world_bible.md](planning/map_revamp/world_bible.md): the people of the First Watch, the calendar (it is year 212 of 340; Patch has been alone for 200 years) and the picture behind every map.
- [planning/story_and_vertical_slice_plan.md](planning/story_and_vertical_slice_plan.md): the original plan, which the code has moved past. It holds the approved storyline.
- There is no docs site and none is needed. `CHANGELOG.md` gets a line for what a player would notice.
