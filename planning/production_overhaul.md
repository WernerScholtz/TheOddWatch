# Production overhaul

What changed on `feature/the-opus-run`, why, and where it lives. The goal: *Orcs Must Die* trap play with the
feeling of a few survivors behind automatic guns while something comes down the corridor.

## The loop
1. **Title**: lamp-lit logo over the live atrium. Continue, new game (three difficulties), deck plan, upgrades, lab, settings.
2. **Opening**: the ark in space, the empty bay, the hull giving way, Patch waking up (`src/game/cinematics.ts`).
3. **Prep**: the first wave of a sector waits for the player. Later waves count down and `G` starts them early. The coming wave's breaches are marked on the minimap, under the wave timer and at the breach itself.
4. **Wave**: minimap with hostiles and defenses, sentry round counters, adaptive score. New species and strains get a short introduction.
5. **Held**: the last kill plays in slow motion, then a report card and new gear on the deck plan.
6. **Lost**: the core failing, then "Try wave N again" with the scrap and traps you had when it started.
7. **After**: endless waves in any sector you hold.

## Systems
| Area | Files | Notes |
| --- | --- | --- |
| Light and mood | `graphics/sectorLight.ts`, `graphics/sectorMoods.ts`, `graphics/cinematicPass.ts`, `world/sectorLamps.ts` | Lamps are baked into an irradiance map every material samples; each sector has its own palette, haze and grade |
| Set dressing | `world/hiveBreach.ts`, `world/sectorDressing.ts`, `world/sectorDecor.ts`, `world/foliage.ts`, `world/consoleScreen.ts` | Hive mouths, wall equipment, trees, eggs, consoles |
| Maps | `game/maps/`, `game/sectorPlans.ts`, `game/sectors.ts`, `ui/deckPlan.ts` | 18 maps in 8 sectors. The deck plan lets the player choose; grades, best waves and traps are kept per map |
| Furniture | `world/stage/`, `world/props/`, `world/walls/`, `world/dressing/` | Every map is a place where somebody lived: rooms behind the walls, scenes, wear, posters, growth. How to do it is in `map_revamp/dressing_guide.md` |
| Notes | `game/notes/`, `world/noteSpots.ts` | Four or five letters, lists and labels per map from the First Watch, read with `F` |
| Aegis Core | `world/aegisCore.ts`, `world/coreDamage.ts` | Captive star; colour and unrest follow core health, hex shield follows `coreShield`. Damage stays: scars on the star, cracked glass, rings shedding pieces onto the plinth, burns, dead lights and smoke, all a fixed function of health so saves and retries show the same wreck. New harm shows as the alien reaches the star |
| Gates | `game/spawnGates.ts`, `world/hiveBreach.ts`, `world/breachSeal.ts`, `world/breachRelief.ts`, `world/breachSign.ts` | Numbered breaches: which wave uses which (`gates` in `game/sectors.ts`), the sealed hull and how it bursts, the solid shape taken from the drawn meshes, the warning post. Early waves use one gate, later ones alternate, the last uses all |
| Core portals | `world/corePortals.ts`, `entities/alienDraw.ts` | An alien reaching the dais is out of the game at once. A portal tears open between it and the star, lightning jumps from the star to the tear, and its middle starts sinking into a throat, slowly and then faster; then cloud streams from the tear into the star and the lightning dies away inside it. As the cloud goes, the alien is drawn through the tear vertex by vertex, nearest parts first, and the portal winds shut and follows its cloud in; the star flares red as it lands. Everything moves towards the star: anything reaching out from it reads as a tongue. The wave ends after the last one is in |
| Patch's walk | `entities/patchGait.ts`, `entities/contactShadow.ts`, `entities/player.ts` | Boots are planted in world space and two-bone legs are solved to them; long strides run a chrome rod out of the shin. About 4.5 cycles a second at full speed, because short legs cannot cover 13.8 m/s any slower without skating. Side steps land the trailing boot first so they never cross. A stop stamps the nearest boot down, a dash skims on flat boots, a jump uses the posed legs and reaches for the deck before landing. Boots and shadow follow stair treads and ramps |
| Sentries | `entities/sentryKit.ts`, `game/engine.ts` | 250-round magazines, LED counters, laser sights, `F` swaps the magazine |
| Launch traps and combos | `game/launchTraps.ts`, `game/combos.ts` | Mag plate, bulkhead ram, sealant, charges, grenade; pits kill; mixed kills pay scrap |
| Splashes | `entities/liquidSplash.ts` | Crown, jet, drops, waves and fire when a body falls into lava, water or goo; bodies sink and never call the salvage drones |
| Salvage drones | `entities/cleanupDrones.ts`, `entities/salvageDroneRig.ts`, `entities/droneKit.ts`, `world/flightSpace.ts`, `world/droneBays.ts` | Drones route around everything that is drawn, towers and the living included. Corpses hang from a winch cable as ragdolls that swing, bump and get dragged through the doorway, one load at a time, then drop down the chute. The craft is a worn amber salvage hauler with four gimballed ducts, a winch, a four-fingered grapple and a tracking sensor head, instanced per part with a merged far model past 24 m |
| Strains | `game/strains.ts` | Volatile Drone, Ghost Stalker, Alpha |
| Cutscenes | `game/cinematics.ts`, `world/exteriorSet.ts` (sky, planet, sun), `world/arkShip.ts` (the ship), `ui/cinemaHud.ts` | `Space` skips; the game is held or slowed per shot |
| Weapon sounds | `audio/gunfire.ts`, `audio/dsp.ts`, `audio/soundBank.ts` | Rendered once in code, several takes each; a sentry plays one bang for every round it fires |
| Music | `audio/music.ts` | Synthesised, step-sequenced, follows wave intensity |
| HUD | `ui/playHud.ts`, `ui/minimap.ts`, `ui/defenseMarks.ts`, `graphics/iconStudio.ts` | Icons are photographs of the real 3D rigs, taken at start-up. The minimap and the large map mark every defense by shape: barricade a solid amber square at its real footprint (dark hole when nearly broken), turret a triangle, floor trap a cross, wall or ceiling trap a hollow diamond |
| Menus | `ui/deckPlan.ts`, `ui/menus.ts`, `ui/settingsMarkup.ts`, `ui/menus.css` | Title, ship map, upgrade tree, lab, settings, pause |
| Script | `game/story.ts` | Radio lines per sector and wave; the lullaby mystery builds from sector 1 to 8 |

## Interface rules
- Amber = ship systems, phosphor green = instruments, red = trouble.
- Sentence case, no all-caps labels, no text under about 13 px at 1600 x 900. Everything scales with the window.
- Say it plainly and let Solaris and Patch be funny.

## Balance targets (Custodian)
Measured with a scripted player: 24 traps placed roughly along the route, 150 damage a second from Patch, no ceiling or wall traps.
- Scrap on hand stays between 1,000 and 6,000 until the upgrade tree is finished, around sector 5.
- Every sector from the smelter on leaks into the shield; the script loses in the atrium around wave 5.
- Newer maps, measured with `tools/play/autoplay.js` (`campaign`, `traps: 18, more: 1`): scrap at the start of each sector 1,800, 4,500, 6,500, 7,500, 7,500, 7,000 to 10,000, 21,000 and 34,000, all 60 upgrades by the end of the commons. What is left over is meant for the big repairs (about 52,000 with the party).
- Since January 2027 everything aboard pays 65 % (`PAY` in `game/difficulty.ts`) and a watch begins with 1,300 scrap, because the owner never had to choose between two things. The same scripted player, with the same traps: scrap at the start of each of the seven maps from the dock to the islands 1,300, 2,900, 4,100, 4,800, 4,600, 4,400 and 5,700, and 8, 18, 28, 41, 48, 54 and 59 upgrades at the end of them (before: 13, 26, 41, 53 and all of them by the commons). On Corner of Main the core now loses half in the second wave to somebody who does not fight himself.
- This player has every trap standing exactly where the aliens walk, so on most of the newer maps nobody reaches the core. The casting line and the atrium let 5 to 60 % of a wave through to the shield, depending on the run. Making the aliens tougher hardly changes that (four times the hit points did not get anybody through the gardens): what goes into a pit or the water is dead with any number of hit points. To make a map harder, send more at once (`crowd` in `LONG_WAY`) or open another breach. 109 alive at once cost no more frames than 60 (2560 x 1440, `frame_times.js` on hourglass and corner, wave 5).
- Since every wave comes as one mixed stream (`game/waveStream.ts`), the same scripted player needs a quarter less time for the seven maps before Lantern hill: 61 to 254 s a wave instead of 75 to 302 s. What gets through is much as it was (nothing before the casting line but 6 % of one wave on Corner of Main), the core loses nothing, and scrap is a tenth lower at the end. So counts, hit points and pay were left alone.
- `hpScale` and `bountyScale` per wave are in `game/sectors.ts`, what the newer maps change about them in `LONG_WAY` (`game/maps/spec.ts`); upgrade prices per tier in `game/upgrades.ts`.

## Ideas not built
- Weak-point dismemberment, co-op, a second playable custodian, a level-specific boss for each sector.
