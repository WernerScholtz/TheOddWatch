# Performance: how it works now, and how to measure it

Goal: never below 60 pictures a second at 2560 x 1440 on an Apple M5, without giving up any of the look. The older
[perf_optimization_handoff.md](perf_optimization_handoff.md) is history: most of what it describes has been replaced.

## Where it stands (26 December 2026)

The same scripted fight, last wave, 26 defenses, 1500 pictures at 2560 x 1440, preset High, as fast as the card can go
(`frame_times.js`). Before is 25 December (`88ca57d`). Milliseconds a picture.

| Map | Mean before | Mean now | Slowest 1 % before | now | Over 16.7 ms before | now |
|---|---:|---:|---:|---:|---:|---:|
| Long dock | 11.7 | 9.0 | 26.9 | 14.5 | 174 | 4 |
| The coil | 16.8 | 12.5 | 34.9 | 21.9 | 763 | 118 |
| Casting line | 12.5 | 9.8 | 28.7 | 18.1 | 212 | 18 |
| Three domes | 13.2 | 9.4 | 28.6 | 16.2 | 249 | 9 |
| Corner of Main | 13.7 | 10.7 | 25.7 | 15.3 | 212 | 8 |
| Hourglass | 12.5 | 10.0 | 24.6 | 14.1 | 100 | 3 |
| Crew quarters | 13.0 | 10.1 | 26.5 | 15.8 | 101 | 7 |
| Window well | 12.8 | 10.7 | 32.0 | 21.7 | 212 | 83 |
| The burrows | 11.6 | 8.7 | 24.1 | 14.2 | 59 | 8 |
| Broken deck | 13.0 | 10.4 | 29.7 | 18.0 | 211 | 23 |
| Lantern hill | 13.5 | 10.6 | 28.3 | 18.8 | 273 | 27 |
| The harps | 9.7 | 8.8 | 39.7 | 18.3 | 74 | 18 |

At a steady 60 a second (without `--perf`) the coil used to miss 87 pictures of 1500. Now each of the eleven newer maps on board misses 0 or 1 (the eight old ones were not measured).
Going back to the game from a pause took up to 107 ms and takes about 20.
The first alien, defense or drone of a kind after a new version stopped the game for 60 to 280 ms, now nearly always for
less than 40, if the title was open for eight or nine seconds (after two seconds some of it is still to come).

## Deploying

"Deploy" used to stand still for 3 to 7 seconds. From the click to steady pictures, in milliseconds, 2560 x 1440:

| Map | Before | Clicked at once | After 4 s on the deck plan |
|---|---:|---:|---:|
| Long dock | 4217 | 2533 | 181 |
| The coil | 5029 | 2848 | 251 |
| Casting line | 3300 | 2382 | 350 |
| Three domes | 7021 | 4086 | 1417 (after 8 s: 229) |
| Corner of Main | 5214 | 3388 | 335 |
| Hourglass | 4284 | 2963 | 216 |
| Crew quarters | 3954 | 2707 | 265 |
| Window well | 3086 | 2646 | 280 |
| The burrows | 4172 | 4164 | 493 |
| Broken deck | 2760 | 3018 | 194 |
| Lantern hill | 7040 | 6275 | 3300 (after 8 s: 602) |

- **`src/world/buildAhead.ts`** builds the chosen map while the player looks at the deck plan: 30 ms of every picture while
  nobody touches anything, 9 ms while somebody does. Deploying earlier waits for the rest only. One map at a time.
- **`bakeShade`** looks no further than the nearest thing that hides the light, and not at all where nothing stands high
  enough. The result is the same to the last bit.
- What is left of it: single steps of up to 0.3 s in the first seconds on the deck plan (a glass roof, a maze), during
  which a button lights up late. Split the scene with `yield` if one gets longer.

## What does it

- **`src/graphics/outOfSight.ts`** leaves out what stands behind walls. The depth of every picture is shrunk to 160 x 96
  tiles and read back a picture or two later. Anything that casts no shadow and is drawn with depth is looked at by
  itself. A see-through sheet that writes depth has to say so (`material.userData.clearSheet`, like the lake: how many metres its waves go up and down), or what
  lies behind it disappears. Run `hidden_check.js` after changing it, after adding water or glass that writes depth, or
  after shaders that move the corners of things far out of their boxes.
- **The lake** (`src/world/lake.ts`) costs what the setting Water says. At 2560 x 1440, waiting for the card, against the
  same picture without a lake (31 December 2026): High 1.7 to 2.4 ms, Standard 0.8 to 1.3, Simple 0.6 to 1.2, and up to
  0.4 more while ripples run. The flat sheet it had before cost 1.4 to 2.5. Its mirror looks through a small copy of the
  last depth, never the full one, and the panorama is taken one picture a frame.
- **`src/graphics/framePace.ts`** keeps the game from running ahead of the card. Browsers let nine pictures pile up and
  then stand still for a tenth of a second.
- **`src/graphics/relief.ts`** draws the hall at 87, 76 or 67 % when the card cannot do 60 a second, and goes back up by
  itself. `CinematicPass` enlarges it along the edges it finds. The switch is "Keep it smooth" in the settings. Anything
  measured in dots asks `pictureHeight(renderer)` and never the canvas, which may be larger than the picture.
- **`src/graphics/rehearsal.ts`** compiles and draws everything a fight may bring while the title is open: one `Act` per
  species, strain, defense and effect (`rehearseFight` in the engine). New species, defenses and drones are found by
  themselves; a new kind of effect belongs in `effectsAct`.
- **`src/graphics/sectorLight.ts` and `lightPool.ts`**: where baked light comes from is worked out once for the map, and
  lamps that are dark cost nothing. A lamp of the pool counts only while it shines.
- **`CHUNK` in `src/world/stage/stage.ts`** (16 m) is how large a piece of map is. Smaller means more draw calls, larger
  means more triangles that nobody sees.
- **Workers** render the sounds and the deck plans. Whatever takes long on the main thread is cut into slices: the ground
  of the later acts of Lantern hill, its small map, the collision grid of the drones.

## Measuring

Build, serve with `npx vite preview --port 5191`, and have nothing else use the card. Each script says at its top how to
call it.

| Question | Tool |
|---|---|
| How long does every picture of a fight take? | `tools/play/frame_times.js` with `shoot.mjs --perf` |
| Does it hold 60? | the same without `--perf` |
| What does one thing cost? | its option `probe` |
| Which single action stops the game? | `tools/play/hitch_check.js` |
| And after a new version, without any shader kept? | the same with `--before tools/play/cold_shaders.js` |
| Which function takes the time? | `shoot.mjs --profile`, with a build made by `npx vite build --minify false` |
| How long does "Deploy" take? | `tools/play/deploy_times.js` |
| Is a map built ahead the same as one built at once? | `tools/play/ahead_check.js` |
| Is anything left out that can be seen? | `tools/play/hidden_check.js` |

Compare against an old version by keeping its `dist` and serving it on another port, and measure both in turn: the card
gets slower when it is warm.

## Tried, and not worth it

- Leaving out pictures while the card is busy: it clocks down as soon as it idles, and everything gets slower.
- Reading the depth back later, from more buffers, or in one long queue: the browser asks its other process every time.
  What helps is asking between two pictures, for one that is certainly finished.
- Two targets or two shadow maps in turn: no overlap on the card.
- Fewer samples for the edges: all 4 together cost about 1.5 ms, too little to pay for with jagged edges.
- What is left for the card at full size is mostly the light on every dot and the corners of what is in view. Twice as
  fast on average would need fewer dots: "Balanced" in the settings is about a fifth faster again and looks close.
