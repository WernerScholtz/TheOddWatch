# The enemy remake: where it stands

The owner asked for every enemy to reach at least the Stiltmoth, with fine detail, flowing movement, several rounds of refinement, and reviews by Opus 5.6 High subagents (two at a time at most). How the bodies are made and photographed is in [src/entities/AGENTS.md](../src/entities/AGENTS.md), under "Enemies: grown, not put together".

## Done, on `feature/more-improvements`
- **The six that walk** (`src/entities/beasts/`): grown anew, two rounds of reviews worked in. Last scores for looks and movement: drone 7.5 and 6.5, Stiltmoth 8.5 and 6, squid 7.5 and 6, spitter 8 and 7, juggernaut 7 and 6.5, matriarch 7.5 and 6.5. After that came three blows for each, drawn back first, and limp bodies, which nobody has reviewed yet.
- **The rooted ones** (`src/entities/hive/`): brood nest, spore stalk, lash, the Heron's arms and head, Auntie, the First Mother. Seen in the game in all three landings and on Lantern hill. Nobody has reviewed them yet.
- **Cost** at 2560 x 1440, old against new, milliseconds from picture to picture: corner 10.9 and 11.1, nest 8.9 and 9.1, gullet 7.8 and 8.3, low tide 9.5 and 10.4, cradles 9.3 and 11.7, hill with the Heron's head and seven arms 13.7 and 15.5.

## Open, in this order
1. **A third pair of reviews**: one for the walkers, one for the rooted ones, Opus 5.6 at high effort. Give them the pictures, the files and the scores above. Then work in what they find.
2. **Play scripts** not seen through to the end since the last changes: `mission_play.js`, `autoplay.js` with `campaign: true`, `crew_check.js`.
3. **Places where enemies also show up**, not looked at again: the lab (treadmill and rooted specimens, `src/graphics/specimenLab.ts`), icons (`iconStudio.ts`), the title, slung corpses.
4. **Only on the bench so far**: the drone's sting, the squid's slam, the spitter's thorn roots, the threads on the matriarch's hem, and the strains (volatile, ghost, alpha) on the new bodies.
5. `tools/hive/` is an older bench that `tools/enemies/` replaces. It can go.

## What the owner may want to overrule
Colours are deeper and cooler than before. The rooted enemies were remade although the message did not name them. Auntie is a governess in wine and ivory, the First Mother sits in her own clutch under petals. The lamp over the First Mother hangs at 21 m instead of 14 m, because it burned her head white.

Nobody has listened to the sounds against the new blows, and nobody has judged the movement by eye at full speed: it was checked as rows of still pictures.
