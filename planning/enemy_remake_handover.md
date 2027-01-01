# The enemy remake: where it stands

The owner asked for every enemy to reach at least the Stiltmoth, with fine detail, flowing movement, several rounds of refinement, and reviews by Opus 5.6 High subagents (two at a time at most). How the bodies are made and photographed is in [src/entities/AGENTS.md](../src/entities/AGENTS.md), under "Enemies: grown, not put together".

## Done, on `feature/more-improvements`
- **The six that walk** (`src/entities/beasts/`): grown anew, two rounds of reviews worked in. Last scores for looks and movement: drone 7.5 and 6.5, Stiltmoth 8.5 and 6, squid 7.5 and 6, spitter 8 and 7, juggernaut 7 and 6.5, matriarch 7.5 and 6.5. After that came three blows for each, drawn back first, and limp bodies, which nobody has reviewed yet.
- **The rooted ones** (`src/entities/hive/`): brood nest, spore stalk, lash, the Heron's arms and head, Auntie, the First Mother. Seen in the game in all three landings and on Lantern hill. Nobody has reviewed them yet.
- **Cost** at 2560 x 1440, old against new, milliseconds from picture to picture: corner 10.9 and 11.1, nest 8.9 and 9.1, gullet 7.8 and 8.3, low tide 9.5 and 10.4, cradles 9.3 and 11.7, hill with the Heron's head and seven arms 13.7 and 15.5.

## Open, in this order
1. **A third pair of reviews**: one for the walkers, one for the rooted ones, Opus 5.6 at high effort. Give them the pictures, the files and the scores above. Then work in what they find.
2. **Play scripts** not run since the last changes: `autoplay.js` with `campaign: true`, `crew_check.js`. `mission_play.js` played all three landings to the end without console errors, `npm run build` is clean, and `hitch_check.js` shows no late shader once the rehearsal is through (give it `--wait 30000` and nothing else on the graphics card).
3. **Icons** (`src/graphics/iconStudio.ts`): in the list of the lab the First Mother had no icon a few seconds after opening it, and the other rooted ones are tiny and dark. Find out whether hers only comes late, and frame them closer.
4. **Not looked at again**: the rooted ones on the lab's turntable, the title, slung corpses. Seen and good: squid and matriarch in the lab; volatile drone and alpha squid. The ghost Stiltmoth was set up by hand there and stood solid, so look at a real one in a fight.
   Only on the bench so far: the drone's sting, the squid's slam, the spitter's thorn roots, the threads on the matriarch's hem.
5. `tools/hive/` is an older bench that `tools/enemies/` replaces. It can go.

## What the owner may want to overrule
Colours are deeper and cooler than before. The rooted enemies were remade although the message did not name them. Auntie is a governess in wine and ivory, the First Mother sits in her own clutch under petals. The lamp over the First Mother hangs at 21 m instead of 14 m, because it burned her head white.

Nobody has listened to the sounds against the new blows, and nobody has judged the movement by eye at full speed: it was checked as rows of still pictures.
