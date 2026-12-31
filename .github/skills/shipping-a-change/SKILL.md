---
name: shipping-a-change
description: Step by step for adding a map, a defense, a spoken line, a key or a quilt patch to this game, and what to check before committing. Use when adding one of these or before opening a pull request.
---

# Shipping a change

What else a change touches is the **Maintenance matrix** in [AGENTS.md](../../../AGENTS.md); when it is finished is **Done means** there. This file is the order of work for additions.

## Add a map
The compiler catches little of this: most tables are `Partial<Record<MapId, ...>>`.

1. `src/types.ts`: add the id to `MapId`.
2. `src/game/maps/<id>.ts`: a `MapSpec` (see `maps/spec.ts`). Add it to `SPECS` in `src/game/maps/index.ts`.
3. `src/world/dressing/<id>.ts`, registered in `dressing/index.ts`. Read `planning/map_revamp/dressing_guide.md` and `world_bible.md` first.
4. An entry each in `dressing/firstSteps.ts`, `dressing/openFloors.ts`, `dressing/life.ts`, `dressing/loose.ts`.
5. A camera view for the title in `src/game/titleViews.ts`.
6. `src/game/notes/<id>.ts`, registered in `notes/index.ts`.
7. A big repair in `src/game/mending.ts` and a recording in `src/game/recordings/scenes.ts`: every newer map has one of each.
8. Radio about doors, ways round and breaches in `src/game/mapLines.ts` (`map_<id>_w<n>`), then record the voices.
9. Run the route check, `tools/play/autoplay.js`, `tools/play/interface_check.js`, `tools/play/camera_check.js`.

## Add a defense
1. `src/types.ts`: add it to `TowerType`.
2. `src/game/data.ts`: its spec. `src/game/gear.ts`: where it is found.
3. Model and behaviour in `src/entities/` and `src/game/engine.ts`; launch traps in `src/game/launchTraps.ts` and `src/entities/trapRigs.ts`.
4. Its name in the combo labels of `src/game/combos.ts`, and `src/game/orders.ts` if an odd order should allow it.
5. Look at its mark on both maps (`src/ui/defenseMarks.ts`).
6. A `gear_<sector>_<waves held>` beat in `src/game/story.ts` if Solaris should explain it, then record the voices.
7. Run `tools/play/gear_check.js`.

Search for a defense of the same mount (`grep -rn "wall_ram" src`) to find anything this list has missed.

## Add a spoken line
1. Write it where its kind lives (see the matrix). A new place that speaks must be found by `tools/voices/lines.ts`.
2. `uv run tools/voices/voices.py make` (Apple silicon, `uv`, `node`, `ffmpeg`).
3. Commit the changed audio and index files. Ask the user to listen: an agent cannot judge how it sounds.

## Add a key or player action
1. `src/game/settings.ts`: the action and its default key.
2. `DOES` in `src/game/pad/control.ts`: a button. `PAD_LIST` in `src/ui/settingsMarkup.ts`.
3. Prompts use `actionCap(kb, action)`, `mainCap()` or `awayCap()`.
4. If it is a basic action: a task in `src/game/guide.ts` and a `guide.did(...)` call.
5. Run `tools/play/pad_check.js`.

## Add a quilt patch
1. The id in `PatchId` and a line in `PATCHES`, both in `src/game/patchwork.ts`.
2. Its drawing in `src/graphics/patchMotifs.ts`.
3. One `sewing.reach(id, value)` or `sewing.add(id)` where it happens.
