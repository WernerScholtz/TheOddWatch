# The enemy remake: where it stands

The owner asked for every enemy to reach at least the Stiltmoth, with fine detail, flowing movement, several rounds of refinement, and reviews by Opus 5.6 High subagents (two at a time at most). How the bodies are made and photographed is in [src/entities/AGENTS.md](../src/entities/AGENTS.md), under "Enemies: grown, not put together".

## Done, on `feature/more-improvements`
- **The six that walk** (`src/entities/beasts/`): grown anew, two rounds of reviews worked in. Last scores for looks and movement: drone 7.5 and 6.5, Stiltmoth 8.5 and 6, squid 7.5 and 6, spitter 8 and 7, juggernaut 7 and 6.5, matriarch 7.5 and 6.5. After that came three blows for each, drawn back first, and limp bodies, which nobody has reviewed yet.
- **The rooted ones** (`src/entities/hive/`): brood nest, spore stalk, lash, the Heron's arms and head, Auntie, the First Mother. Seen in the game in all three landings and on Lantern hill. Nobody has reviewed them yet.
- **Cost** at 2560 x 1440, old against new, milliseconds from picture to picture: corner 10.9 and 11.1, nest 8.9 and 9.1, gullet 7.8 and 8.3, low tide 9.5 and 10.4, cradles 9.3 and 11.7, hill with the Heron's head and seven arms 13.7 and 15.5.

## Open, in this order
1. **Reviews**: the rooted ones have been reviewed (`planning/enemy_review_rooted.md`): nest 8 and 6.5, stalk 8 and 7.5, lash 8.5 and 7, Heron 8 and 7, Auntie 8 and 6, First Mother 7.5 and 7.
   Worked in: her scythes, arm plates, careful arms, fringe and the pause after a blow; Auntie's walk, bow and lamp; the rebound of the Heron and the lash; the deaths of nest, stalk and lash; the Heron's lights; the nests were orange in the landings because a lamp hung inside them.
   The leaves at the foot of the stalk are uneven, torn and veined now. A Heron arm in the lake has foam and running water round its foot.
   **The six that walk** have been reviewed in four rounds. Scores for looks and movement after the third round (`planning/enemy_review_walkers.md`): drone 8 and 7, Stiltmoth 8.5 and 6.5, squid 8 and 7, spitter 8.5 and 8, juggernaut 8 and 7.5, matriarch 8 and 6.5. The fourth gave, before its points were worked in: drone 8 and 7.5, Stiltmoth 8.5 and 7.5, squid 8 and 8, spitter 8.5 and 8, juggernaut 8.5 and 8, matriarch 8 and 7.
   Worked in: all 15 points of the third list, and of the fourth the clasp of the Stiltmoth (its wings beat backwards), the matriarch's blades in her lap and her pause after a blow, her hollow sac, the grab and the bite of the drone, its tail, the squid's slam and burst that came late, the juggernaut's open shell and its ball on the back, and three different deaths for the spitter.
   After it, against Patch himself (`tools/enemies/against_patch.js`): every blow used to fall along the lane and half a metre to a metre short of him. They turn to him now, lunge and stoop. Against a barricade they lunge as well, and nothing goes through it (`at_barricade.js`).
   **Found on the way, not touched**: salvage drones jam on the Coil, and the enemy bodies are not the cause. `tools/enemies/cleared_away.js` shows it: a drone that flies home empty gets caught at the bay door near (-85.6, 12.3, 47.4) and stays there (77 s), and the others queue behind it. In `cleanupDrones.ts`, state `returning`, only a drone with a load frees itself (`d.stuck > 5.0 && d.sling`).
   **Left from the fourth**: a dead Stiltmoth on its back keeps one corner of a wing up, and the arms of a falling squid stand up like spikes for a moment.
2. **Not run on purpose**: the owner plays it through by hand, and asked for no automated playthrough. `frame_times.js` and `hitch_check.js` are still to do once nobody plays on the same graphics card.
   **Play scripts** not run since the last changes: `autoplay.js` with `campaign: true`, `crew_check.js`. `mission_play.js` played all three landings to the end without console errors, `npm run build` is clean, and `hitch_check.js` shows no late shader once the rehearsal is through (give it `--wait 30000` and nothing else on the graphics card).
   State on 1 January 2027, 17:40: `npm run build` passes at `49fb6d4` and `crew_check.js` ran without console errors, on a build from before the review fixes. The campaign (`{ campaign: true, walk: false }`) gave **no result**: stopped after two hours, with only "deployed to dock in 2656 ms" in its output, though the script logs a line for every map it finishes. Cause not looked for. Play the dock alone first, in the foreground.
3. **Icons**: done. The walkers were plain white and the First Mother empty, because the studio took their skins off and measured too large. `tools/enemies/icons.js` photographs all eleven.
4. **Not looked at again**: the rooted ones on the lab's turntable, the title, slung corpses. Seen and good: squid and matriarch in the lab; volatile drone and alpha squid. The ghost Stiltmoth was set up by hand there and stood solid, so look at a real one in a fight.
   Only on the bench so far: the drone's sting, the squid's slam, the spitter's thorn roots, the threads on the matriarch's hem.
5. `claude -p "/usage" < /dev/null` says how much of the 5 hours is used.

## What the owner may want to overrule
Colours are deeper and cooler than before. The rooted enemies were remade although the message did not name them. Auntie is a governess in wine and ivory, the First Mother sits in her own clutch under petals. The lamp over the First Mother hangs at 21 m instead of 14 m, because it burned her head white.

Nobody has listened to the sounds against the new blows, and nobody has judged the movement by eye at full speed: it was checked as rows of still pictures.
